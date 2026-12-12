import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { DEMO_USER_EMAIL, SUPER_ADMIN_EMAIL } from '@/lib/constants';
import { createAdminClient } from '@/lib/supabase/admin';
import { checkDistributedRateLimit, extractClientIp } from '@/lib/ai-optimizer';
import { getNextSantiagoMonthStartIso } from '@/lib/santiago-date';
import { updateOrganizationSaasConfig } from '@/lib/saas-storage';
import { generateLockedOrgInviteSentinel } from '@/lib/invitations';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const RegisterOwnerSchema = z.object({
  companyName: z.string().trim().min(2, 'El nombre de tu empresa es obligatorio').max(100),
  email: z.string().trim().email('Correo electrónico inválido'),
  password: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres').max(128),
  fullName: z.string().trim().max(100).optional(),
  acceptLegalTerms: z.literal(true, {
    error: 'Debes aceptar los Términos de Servicio y la Política de Privacidad.',
  }),
  termsVersion: z.string().trim().max(24).optional().default('2026-12'),
});

function slugify(input: string) {
  return (
    input
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'empresa'
  );
}

export async function POST(req: NextRequest) {
  try {
    const clientIp = extractClientIp(req.headers);
    const allowed = await checkDistributedRateLimit(`register_owner:${clientIp}`, 5, 3600);
    if (!allowed) {
      return NextResponse.json(
        { error: 'Demasiados intentos de registro desde esta red. Intenta más tarde.' },
        { status: 429 }
      );
    }

    const rawBody = await req.json();
    const parsed = RegisterOwnerSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Datos de registro inválidos' },
        { status: 400 }
      );
    }

    const { companyName, email, password, fullName, termsVersion } = parsed.data;
    const normalizedEmail = email.toLowerCase();

    if (
      normalizedEmail === SUPER_ADMIN_EMAIL.toLowerCase() ||
      normalizedEmail === DEMO_USER_EMAIL.toLowerCase()
    ) {
      return NextResponse.json(
        { error: 'Si el correo es válido y no está registrado, recibirás instrucciones de verificación en tu bandeja.' },
        { status: 400 }
      );
    }

    const admin = createAdminClient();

    // 1. Verificar que no exista el usuario previamente (sin exponer oráculo explícito de enumeración)
    const { data: existingProfile } = await admin
      .from('profiles')
      .select('id')
      .eq('email', normalizedEmail)
      .maybeSingle();

    if (existingProfile) {
      return NextResponse.json(
        { error: 'No pudimos completar el registro con ese correo. Si ya tienes cuenta, inicia sesión o recupera tu contraseña.' },
        { status: 400 }
      );
    }

    // 2. Crear organización privada en estado onboarding_completed = false y plan free
    const slug = `${slugify(companyName)}-${crypto.randomBytes(4).toString('hex')}`;
    const inviteCode = generateLockedOrgInviteSentinel();

    const baseOrgInsert = {
      name: companyName,
      slug,
      invite_code: inviteCode,
      legal_name: companyName,
      contact_email: normalizedEmail,
      is_demo: false,
      is_active: true,
      bank_info: {},
    };

    let { data: newOrg, error: orgError } = await admin
      .from('organizations')
      .insert({
        ...baseOrgInsert,
        require_mfa: true,
        onboarding_completed: false,
      } as any)
      .select('*')
      .single();

    if (
      orgError &&
      (orgError.code === '42703' ||
        orgError.code === 'PGRST204' ||
        /require_mfa|onboarding_completed/i.test(orgError.message || ''))
    ) {
      const retry = await admin
        .from('organizations')
        .insert(baseOrgInsert as any)
        .select('*')
        .single();
      newOrg = retry.data;
      orgError = retry.error;
    }

    if (orgError || !newOrg) {
      throw orgError || new Error('No se pudo crear la organización.');
    }

    // Estampar configuración SaaS inicial (onboarding pendiente + 2FA obligatorio + evidencia legal Ley 21.719)
    await updateOrganizationSaasConfig(newOrg.id, {
      industry_type: 'eventos_banqueteria',
      theme_preset: 'obsidian_gold',
      operation_mode: 'project',
      onboarding_completed: false,
      is_exempt: false,
      subscription_tier: 'free',
      subscription_status: 'active',
      selected_modules: [],
      current_period_start: null,
      current_period_end: null,
      ai_calls_used: 0,
      ai_calls_reset_at: getNextSantiagoMonthStartIso(),
      require_mfa: true,
      terms_accepted_at: new Date().toISOString(),
      terms_version: termsVersion,
      terms_accepted_by: normalizedEmail,
    });

    const allowTestAutoConfirm =
      process.env.ALLOW_TEST_AUTO_CONFIRM === '1' && process.env.NODE_ENV !== 'production';

    // 3. Crear usuario en Supabase Auth exigiendo verificación de correo en producción
    const { data: authData, error: authError } = await admin.auth.admin.createUser({
      email: normalizedEmail,
      password,
      email_confirm: allowTestAutoConfirm,
      user_metadata: {
        full_name: fullName || companyName,
      },
    });

    if (authError || !authData.user) {
      await admin.from('organizations').delete().eq('id', newOrg.id);
      return NextResponse.json(
        { error: 'No se pudo crear la cuenta de usuario. Verifica tus datos.' },
        { status: 400 }
      );
    }

    // 4. Vincular perfil como propietario activo de su nueva empresa (con rollback compensatorio si falla)
    const { error: profileError } = await admin
      .from('profiles')
      .upsert(
        {
          id: authData.user.id,
          email: normalizedEmail,
          full_name: fullName || null,
          role: 'owner',
          status: 'active',
          organization_id: newOrg.id,
          is_super_admin: false,
        } as any,
        { onConflict: 'id' }
      );

    if (profileError) {
      try {
        await admin.auth.admin.deleteUser(authData.user.id);
      } catch {
        // ignore rollback error
      }
      try {
        await admin.from('organizations').delete().eq('id', newOrg.id);
      } catch {
        // ignore rollback error
      }
      throw profileError;
    }

    return NextResponse.json({
      success: true,
      organizationId: newOrg.id,
      requiresEmailVerification: !allowTestAutoConfirm,
    });
  } catch (err: any) {
    console.error('Error POST /api/auth/register-owner:', err);
    return NextResponse.json(
      { error: 'Error interno al crear tu empresa.' },
      { status: 500 }
    );
  }
}

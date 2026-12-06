import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  checkDistributedRateLimit,
  checkSlidingWindowLimit,
  extractClientIp,
} from '@/lib/ai-optimizer';
import { DEMO_USER_EMAIL, FIGURA_HQ_ORG_SLUG, SUPER_ADMIN_EMAIL } from '@/lib/constants';
import { isDuoProducciones, resolveOrgEntitlements } from '@/lib/entitlements';
import { fetchPlansAndAddonsServer, hydrateOrganizationSaas } from '@/lib/saas-storage';
import { logAudit } from '@/lib/audit';
import {
  claimSingleUseInvitationAtomically,
  finalizeClaimedInvitation,
  previewInvitationByToken,
  rollbackClaimedInvitation,
} from '@/lib/invitations';
import type { Organization } from '@/types/database';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const RedeemInviteSchema = z.object({
  token: z
    .string()
    .trim()
    .regex(
      /^FINV-[0-9A-F]{48}$/i,
      'Token de invitación inválido. Solicite un enlace personal de un solo uso.'
    ),
  email: z.string().trim().email('Correo electrónico inválido.').max(180),
  password: z
    .string()
    .min(8, 'La contraseña debe tener al menos 8 caracteres.')
    .max(128),
  fullName: z.string().trim().max(100).optional(),
  acceptLegalTerms: z.literal(true, {
    error: 'Debes aceptar los Términos de Servicio y la Política de Privacidad.',
  }),
  termsVersion: z.string().trim().max(24).optional().default('2026-12'),
});

export async function GET(req: NextRequest) {
  try {
    const clientIp = extractClientIp(req.headers);
    const memAllowed = checkSlidingWindowLimit(`invite_preview:${clientIp}`, 12, 15 * 60_000);
    const distAllowed = await checkDistributedRateLimit(`invite_preview:${clientIp}`, 15, 15 * 60);
    if (!memAllowed || !distAllowed) {
      return NextResponse.json(
        { valid: false, error: 'Demasiadas validaciones desde esta red. Intenta más tarde.' },
        { status: 429 }
      );
    }

    const token = req.nextUrl.searchParams.get('token') || '';
    const admin = createAdminClient();
    const preview = await previewInvitationByToken({ admin, rawToken: token });

    if (!preview.valid) {
      return NextResponse.json(
        {
          valid: false,
          reason: preview.reason,
          error:
            preview.reason === 'invalid_format'
              ? 'Formato de token inválido. Los códigos heredados fueron deshabilitados por seguridad.'
              : 'El token de invitación no es válido, expiró o ya fue utilizado.',
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      valid: true,
      organizationName: preview.organizationName,
      maskedEmail: preview.maskedEmail,
      role: preview.role,
      expiresAt: preview.expiresAt,
    });
  } catch (err: any) {
    console.error('Error GET /api/auth/redeem-invite:', err);
    return NextResponse.json(
      { valid: false, error: 'No se pudo validar la invitación.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const clientIp = extractClientIp(req.headers);
    const ipMemAllowed = checkSlidingWindowLimit(`invite_redeem_ip:${clientIp}`, 5, 15 * 60_000);
    const ipDistAllowed = await checkDistributedRateLimit(`invite_redeem_ip:${clientIp}`, 8, 15 * 60);
    if (!ipMemAllowed || !ipDistAllowed) {
      return NextResponse.json(
        { error: 'Demasiados intentos desde esta red. Intenta más tarde.' },
        { status: 429 }
      );
    }

    const rawBody = await req.json().catch(() => ({}));
    const parsed = RedeemInviteSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Datos de invitación inválidos.' },
        { status: 400 }
      );
    }

    const { token, email, password, fullName } = parsed.data;
    const normalizedEmail = email.toLowerCase();

    const emailAllowed = checkSlidingWindowLimit(
      `invite_redeem_email:${normalizedEmail}`,
      5,
      15 * 60_000
    );
    if (!emailAllowed) {
      return NextResponse.json(
        { error: 'Demasiados intentos para este correo. Intenta más tarde.' },
        { status: 429 }
      );
    }

    if (
      normalizedEmail === SUPER_ADMIN_EMAIL.toLowerCase() ||
      normalizedEmail === DEMO_USER_EMAIL.toLowerCase()
    ) {
      return NextResponse.json(
        { error: 'No pudimos completar el registro con ese correo electrónico.' },
        { status: 400 }
      );
    }

    const admin = createAdminClient();

    const { data: existingProfile } = await admin
      .from('profiles')
      .select('id')
      .eq('email', normalizedEmail)
      .maybeSingle();

    if (existingProfile) {
      return NextResponse.json(
        {
          error:
            'No pudimos completar el registro con ese correo. Si ya tienes cuenta, inicia sesión o recupera tu contraseña.',
        },
        { status: 400 }
      );
    }

    const claim = await claimSingleUseInvitationAtomically({
      admin,
      rawToken: token,
      email: normalizedEmail,
    });

    if (!claim.ok) {
      return NextResponse.json({ error: claim.error }, { status: claim.statusCode });
    }

    const { invitation, storageMode } = claim;

    // Validar organización destino y cupo de usuarios antes de crear cuenta
    const { data: orgRaw } = await admin
      .from('organizations')
      .select('*')
      .eq('id', invitation.organization_id)
      .single();

    if (
      !orgRaw ||
      orgRaw.is_active === false ||
      orgRaw.is_demo ||
      orgRaw.slug === FIGURA_HQ_ORG_SLUG
    ) {
      await rollbackClaimedInvitation({
        admin,
        invitationId: invitation.id,
        storageMode,
      }).catch(() => {});
      return NextResponse.json(
        { error: 'La organización de esta invitación no está disponible.' },
        { status: 403 }
      );
    }

    const targetOrg = hydrateOrganizationSaas(orgRaw as Organization)!;
    const { plans, addons } = await fetchPlansAndAddonsServer();
    const entitlements = resolveOrgEntitlements(targetOrg, plans, addons);

    if (!isDuoProducciones(targetOrg) && entitlements.maxUsers !== null) {
      const { count: activeCount } = await admin
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .eq('organization_id', targetOrg.id)
        .eq('status', 'active')
        .eq('is_super_admin', false);

      if ((activeCount || 0) >= entitlements.maxUsers) {
        await rollbackClaimedInvitation({
          admin,
          invitationId: invitation.id,
          storageMode,
        }).catch(() => {});
        return NextResponse.json(
          {
            error:
              'La empresa alcanzó el límite de usuarios activos de su plan actual. Solicite al administrador ampliar los cupos.',
          },
          { status: 403 }
        );
      }
    }

    const allowTestAutoConfirm =
      process.env.ALLOW_TEST_AUTO_CONFIRM === '1' && process.env.NODE_ENV !== 'production';

    const { data: authData, error: authError } = await admin.auth.admin.createUser({
      email: normalizedEmail,
      password,
      email_confirm: allowTestAutoConfirm,
      user_metadata: {
        full_name: fullName || normalizedEmail.split('@')[0],
      },
    });

    if (authError || !authData.user) {
      await rollbackClaimedInvitation({
        admin,
        invitationId: invitation.id,
        storageMode,
      }).catch(() => {});
      return NextResponse.json(
        { error: 'No se pudo crear la cuenta de usuario. Verifica tus datos.' },
        { status: 400 }
      );
    }

    const { error: profileError } = await admin.from('profiles').upsert(
      {
        id: authData.user.id,
        email: normalizedEmail,
        full_name: fullName || null,
        role: invitation.role,
        status: 'active',
        organization_id: invitation.organization_id,
        is_super_admin: false,
      } as any,
      { onConflict: 'id' }
    );

    if (profileError) {
      await admin.auth.admin.deleteUser(authData.user.id).catch(() => {});
      await rollbackClaimedInvitation({
        admin,
        invitationId: invitation.id,
        storageMode,
      }).catch(() => {});
      throw profileError;
    }

    await finalizeClaimedInvitation({
      admin,
      invitationId: invitation.id,
      userId: authData.user.id,
      storageMode,
    });

    await logAudit({
      action: 'approve_user',
      entityType: 'profile',
      entityId: authData.user.id,
      entityLabel: normalizedEmail,
      before: null,
      after: {
        role: invitation.role,
        status: 'active',
        via: 'single_use_invitation',
        token_hint: invitation.token_hint,
      },
      organizationId: invitation.organization_id,
      actor: {
        id: authData.user.id,
        email: normalizedEmail,
        role: invitation.role,
      },
      ipAddress: clientIp,
    });

    return NextResponse.json({
      success: true,
      requiresEmailVerification: !allowTestAutoConfirm,
      organizationName: targetOrg.name,
      role: invitation.role,
    });
  } catch (err: any) {
    console.error('Error POST /api/auth/redeem-invite:', err);
    return NextResponse.json(
      { error: 'Error interno al canjear la invitación.' },
      { status: 500 }
    );
  }
}

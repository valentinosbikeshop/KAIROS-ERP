import { NextRequest, NextResponse } from 'next/server';
import { checkDistributedRateLimit, extractClientIp } from '@/lib/ai-optimizer';
import { logAudit } from '@/lib/audit';
import { LEGAL_ENTITY_CONFIG } from '@/lib/constants';
import { getSantiagoDateString } from '@/lib/santiago-date';
import { isSiiEmissionReady } from '@/lib/sii-dte-provider';
import { hydrateOrganizationSaas, updateOrganizationSaasConfig } from '@/lib/saas-storage';
import { createAdminClient, getAuthenticatedContext } from '@/lib/supabase/admin';
import {
  extractTaxFieldErrors,
  isValidDte33Profile,
  normalizeTaxProfile,
  resolveEffectiveTaxProfile,
  TaxProfileSchema,
} from '@/lib/tax-profile';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const READ_ROLES = new Set(['owner', 'admin', 'finanzas', 'contador_lectura']);
const WRITE_ROLES = new Set(['owner', 'admin', 'finanzas']);

export async function GET(req: NextRequest) {
  try {
    const ctx = await getAuthenticatedContext(req, { allowLocalDemo: false });
    if (!ctx || !ctx.profile?.organization_id || !ctx.organization) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    if (ctx.profile.status !== 'active' || ctx.organization.is_active === false) {
      return NextResponse.json({ error: 'Cuenta o empresa inactiva.' }, { status: 403 });
    }

    if (ctx.organization.is_demo) {
      return NextResponse.json(
        { error: 'La sesión de prueba no posee perfil tributario de facturación.' },
        { status: 400 }
      );
    }

    if (!ctx.profile.is_super_admin && !READ_ROLES.has(ctx.profile.role)) {
      return NextResponse.json(
        { error: 'Acceso restringido a administración, finanzas o contabilidad.' },
        { status: 403 }
      );
    }

    const hydrated = hydrateOrganizationSaas(ctx.organization);
    const taxProfile = resolveEffectiveTaxProfile(hydrated);

    return NextResponse.json({
      taxProfile,
      siiEmissionReady: isSiiEmissionReady(),
      legalEntity: {
        isConstituted: LEGAL_ENTITY_CONFIG.isConstituted,
        legalName: LEGAL_ENTITY_CONFIG.legalName,
        rut: LEGAL_ENTITY_CONFIG.rut,
      },
    });
  } catch (err) {
    console.error('Error GET /api/billing/tax-profile:', err);
    return NextResponse.json(
      { error: 'No se pudo obtener el perfil tributario.' },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const ctx = await getAuthenticatedContext(req, { allowLocalDemo: false });
    if (!ctx || !ctx.profile?.organization_id || !ctx.organization) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    if (ctx.profile.status !== 'active' || ctx.organization.is_active === false) {
      return NextResponse.json({ error: 'Cuenta o empresa inactiva.' }, { status: 403 });
    }

    if (ctx.organization.is_demo) {
      return NextResponse.json(
        { error: 'La sesión de prueba no permite guardar datos tributarios.' },
        { status: 400 }
      );
    }

    if (!ctx.profile.is_super_admin && !WRITE_ROLES.has(ctx.profile.role)) {
      return NextResponse.json(
        { error: 'Solo administración o finanzas pueden modificar los datos de facturación.' },
        { status: 403 }
      );
    }

    const orgId = ctx.organization.id;
    const withinOrgLimit = await checkDistributedRateLimit(`tax_profile_update:${orgId}`, 15, 3600);
    if (!withinOrgLimit) {
      return NextResponse.json(
        { error: 'Demasiados cambios de perfil tributario en la última hora.' },
        { status: 429 }
      );
    }

    const rawBody = await req.json().catch(() => null);
    const parsed = TaxProfileSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || 'Datos tributarios inválidos.',
          fieldErrors: extractTaxFieldErrors(parsed.error.issues),
        },
        { status: 400 }
      );
    }

    const hydratedPrev = hydrateOrganizationSaas(ctx.organization);
    const prevProfile = resolveEffectiveTaxProfile(hydratedPrev);
    const normalized = normalizeTaxProfile(parsed.data);

    // Límite diario estricto (máx 2/día por org) al modificar el correo de facturación
    const prevEmail = (prevProfile.billing_email || '').toLowerCase();
    const nextEmail = (normalized.billing_email || '').toLowerCase();
    if (nextEmail && nextEmail !== prevEmail) {
      const santiagoToday = getSantiagoDateString();
      const emailAllowed = await checkDistributedRateLimit(
        `billing_email_change_org:${orgId}:${santiagoToday}`,
        2,
        86400
      );
      if (!emailAllowed) {
        return NextResponse.json(
          {
            error:
              'Por seguridad, solo se permiten hasta 2 cambios diarios del correo de facturación.',
            fieldErrors: {
              billing_email: 'Límite de 2 cambios diarios alcanzado.',
            },
          },
          { status: 429 }
        );
      }
    }

    await updateOrganizationSaasConfig(orgId, {
      ...normalized,
      tax_profile: normalized,
    });

    // Sincronizar DTEs de venta aún pendientes en cola SII (nunca toca emitidos ni DTE 46)
    try {
      const admin = createAdminClient();
      const nextDteType: 33 | 39 = isValidDte33Profile(normalized) ? 33 : 39;
      await (admin as any)
        .from('saas_dte_queue')
        .update({
          dte_type: nextDteType,
          counterparty_rut: normalized.billing_rut || '66.666.666-6',
          counterparty_name:
            normalized.billing_legal_name ||
            ctx.organization.legal_name ||
            ctx.organization.name,
          counterparty_giro: normalized.billing_giro ?? null,
          counterparty_address: normalized.billing_address ?? null,
          counterparty_comuna: normalized.billing_comuna ?? null,
          counterparty_email:
            normalized.billing_email || ctx.organization.contact_email || null,
          updated_at: new Date().toISOString(),
        })
        .eq('organization_id', orgId)
        .eq('direction', 'sale')
        .eq('status', 'pending_sii');
    } catch {
      // Non-blocking si la tabla aún no fue migrada
    }

    await logAudit({
      action: 'policy_change',
      entityType: 'organization',
      entityId: orgId,
      entityLabel: 'Perfil Tributario Facturación',
      before: prevProfile as unknown as Record<string, unknown>,
      after: normalized as unknown as Record<string, unknown>,
      organizationId: orgId,
      actor: {
        id: ctx.userId,
        email: ctx.email,
        role: ctx.profile.role,
      },
      ipAddress: extractClientIp(req.headers),
    });

    return NextResponse.json({
      taxProfile: normalized,
      siiEmissionReady: isSiiEmissionReady(),
      message: 'Perfil tributario de facturación actualizado.',
    });
  } catch (err) {
    console.error('Error PUT /api/billing/tax-profile:', err);
    return NextResponse.json(
      { error: 'No se pudo actualizar el perfil tributario.' },
      { status: 500 }
    );
  }
}

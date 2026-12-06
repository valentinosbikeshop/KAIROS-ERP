import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient, getAuthenticatedContext } from '@/lib/supabase/admin';
import { DUO_ORG_SLUG, FIGURA_HQ_ORG_SLUG, SUPER_ADMIN_EMAIL } from '@/lib/constants';
import {
  calculateCheckoutAmountClp,
  DEFAULT_UF_BASELINE_CLP,
  isSameSubscriptionSelection,
  SUBSCRIPTION_RENEWAL_RULE,
} from '@/lib/entitlements';
import {
  fetchPlansAndAddonsServer,
  hydrateOrganizationSaas,
  updateOrganizationSaasConfig,
} from '@/lib/saas-storage';
import type { Organization } from '@/types/database';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function isAuthorizedSuperAdmin(ctx: Awaited<ReturnType<typeof getAuthenticatedContext>>) {
  if (!ctx || !ctx.profile || ctx.profile.status !== 'active') return false;
  return Boolean(ctx.profile.is_super_admin) || ctx.email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();
}

const UpdatePlanSchema = z.object({
  kind: z.literal('plan'),
  id: z.enum(['free', 'essential', 'growth', 'scale']),
  name: z.string().trim().min(2).max(80).optional(),
  tagline: z.string().trim().min(2).max(160).optional(),
  description: z.string().trim().min(4).max(500).optional(),
  price_clp: z.number().int().min(0).max(5000000).optional(),
  is_recommended: z.boolean().optional(),
  badge_text: z.string().trim().max(32).nullable().optional(),
  max_projects: z.number().int().min(1).nullable().optional(),
  max_costs: z.number().int().min(1).nullable().optional(),
  max_users: z.number().int().min(1).nullable().optional(),
  ai_calls_limit: z.number().int().min(0).max(100000).optional(),
  features: z.array(z.string().trim().min(2).max(200)).max(12).optional(),
});

const UpdateAddonSchema = z.object({
  kind: z.literal('addon'),
  id: z.enum([
    'base_custom',
    'mod_unlimited_projects',
    'mod_pdf_quotes',
    'mod_transactions_sii',
    'mod_consolidation_retail',
    'mod_ai_suite',
    'mod_analytics_excel',
    'mod_team_branding',
  ]),
  name: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().min(4).max(400).optional(),
  price_clp: z.number().int().min(0).max(5000000).optional(),
  ai_calls_bonus: z.number().int().min(0).max(50000).optional(),
  is_active: z.boolean().optional(),
});

const UpdateOrgSubscriptionSchema = z.object({
  kind: z.literal('organization_subscription'),
  organization_id: z.string().uuid(),
  subscription_tier: z.enum(['free', 'essential', 'growth', 'scale', 'custom']).optional(),
  subscription_status: z.enum(['active', 'past_due', 'canceled']).optional(),
  selected_modules: z
    .array(
      z.enum([
        'mod_unlimited_projects',
        'mod_pdf_quotes',
        'mod_transactions_sii',
        'mod_consolidation_retail',
        'mod_ai_suite',
        'mod_analytics_excel',
        'mod_team_branding',
      ])
    )
    .optional(),
  is_exempt: z.boolean().optional(),
  extend_days: z.number().int().min(0).max(3650).optional(),
  subscription_annual_anchor_at: z.string().datetime().nullable().optional(),
  subscription_uf_baseline: z.number().positive().max(500000).nullable().optional(),
  subscription_locked_price_clp: z.number().int().min(0).max(5000000).nullable().optional(),
  reset_annual_anchor: z.boolean().optional(),
});

const PatchBodySchema = z.discriminatedUnion('kind', [
  UpdatePlanSchema,
  UpdateAddonSchema,
  UpdateOrgSubscriptionSchema,
]);

export async function PATCH(req: NextRequest) {
  try {
    const ctx = await getAuthenticatedContext(req);
    if (!isAuthorizedSuperAdmin(ctx)) {
      return NextResponse.json({ error: 'Acceso restringido al Super Administrador.' }, { status: 403 });
    }

    const body = await req.json();
    const parsed = PatchBodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Payload inválido.' },
        { status: 400 }
      );
    }

    const payload = parsed.data;
    const admin = createAdminClient();

    if (payload.kind === 'plan') {
      const { kind: _k, id, ...updates } = payload;
      if (updates.is_recommended) {
        await admin.from('subscription_plans').update({ is_recommended: false }).neq('id', id);
      }
      const { data, error } = await admin
        .from('subscription_plans')
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select('*')
        .single();

      if (error) {
        return NextResponse.json(
          {
            error:
              'Para editar planes en vivo, asegúrate de haber ejecutado la migración SQL 20261124_saas_industries_khipu_billing.sql en Supabase.',
            detail: error.message,
          },
          { status: 400 }
        );
      }

      const fresh = await fetchPlansAndAddonsServer();
      return NextResponse.json({
        plan: data,
        plans: fresh.plans,
        addons: fresh.addons,
        renewalRule: SUBSCRIPTION_RENEWAL_RULE,
        ufReferenceClp: DEFAULT_UF_BASELINE_CLP,
      });
    }

    if (payload.kind === 'addon') {
      const { kind: _k, id, ...updates } = payload;
      const { data, error } = await admin
        .from('subscription_addons')
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select('*')
        .single();

      if (error) {
        return NextResponse.json(
          {
            error:
              'Para editar módulos en vivo, asegúrate de haber ejecutado la migración SQL 20261124_saas_industries_khipu_billing.sql en Supabase.',
            detail: error.message,
          },
          { status: 400 }
        );
      }

      const fresh = await fetchPlansAndAddonsServer();
      return NextResponse.json({
        addon: data,
        plans: fresh.plans,
        addons: fresh.addons,
        renewalRule: SUBSCRIPTION_RENEWAL_RULE,
        ufReferenceClp: DEFAULT_UF_BASELINE_CLP,
      });
    }

    // Actualización de suscripción o exención de una organización
    const { organization_id, extend_days, reset_annual_anchor, ...orgUpdates } = payload;

    // Proteger exención inmutable de DUO Producciones
    const { data: targetOrgRaw } = await admin
      .from('organizations')
      .select('*')
      .eq('id', organization_id)
      .single();

    const targetOrg = hydrateOrganizationSaas((targetOrgRaw as Organization) || null);

    if (
      (targetOrg?.slug === DUO_ORG_SLUG || targetOrg?.slug === FIGURA_HQ_ORG_SLUG) &&
      orgUpdates.is_exempt === false
    ) {
      return NextResponse.json(
        { error: 'Esta organización está protegida como organización exenta.' },
        { status: 400 }
      );
    }

    const periodPatch: Record<string, unknown> = { ...orgUpdates };
    const now = new Date();
    const nowIso = now.toISOString();
    const nextTier = orgUpdates.subscription_tier ?? targetOrg?.subscription_tier ?? 'free';
    const nextModules = orgUpdates.selected_modules ?? targetOrg?.selected_modules ?? [];
    const isTierOrModuleSwitch = Boolean(
      targetOrg &&
        !isSameSubscriptionSelection(
          targetOrg.subscription_tier,
          targetOrg.selected_modules,
          nextTier,
          nextModules
        )
    );
    const defaultUf =
      orgUpdates.subscription_uf_baseline ??
      (targetOrg?.uf_rate_clp && targetOrg.uf_rate_clp > 1
        ? targetOrg.uf_rate_clp
        : DEFAULT_UF_BASELINE_CLP);

    if (nextTier === 'free') {
      periodPatch.current_period_end = null;
      periodPatch.subscription_annual_anchor_at = null;
      periodPatch.subscription_uf_baseline = null;
      periodPatch.subscription_locked_price_clp = null;
    } else if (
      isTierOrModuleSwitch ||
      reset_annual_anchor ||
      !targetOrg?.subscription_locked_price_clp
    ) {
      if (orgUpdates.subscription_locked_price_clp === undefined) {
        const { plans, addons } = await fetchPlansAndAddonsServer();
        periodPatch.subscription_locked_price_clp = calculateCheckoutAmountClp(
          nextTier,
          nextModules,
          plans,
          addons
        );
      }
      if (isTierOrModuleSwitch || reset_annual_anchor) {
        if (orgUpdates.subscription_annual_anchor_at === undefined) {
          periodPatch.subscription_annual_anchor_at = nowIso;
        }
        if (orgUpdates.subscription_uf_baseline === undefined) {
          periodPatch.subscription_uf_baseline = defaultUf;
        }
      }
    }

    if (typeof extend_days === 'number') {
      periodPatch.current_period_start = nowIso;
      if (extend_days === 0) {
        // Expirar intencionalmente para validar Soft-Lock
        periodPatch.current_period_end = new Date(now.getTime() - 60 * 1000).toISOString();
        periodPatch.subscription_status = 'past_due';
      } else {
        periodPatch.current_period_end = new Date(
          now.getTime() + extend_days * 24 * 60 * 60 * 1000
        ).toISOString();
        periodPatch.subscription_status = 'active';
        if (
          nextTier !== 'free' &&
          (reset_annual_anchor ||
            isTierOrModuleSwitch ||
            !targetOrg?.subscription_annual_anchor_at ||
            !targetOrg?.subscription_uf_baseline)
        ) {
          periodPatch.subscription_annual_anchor_at = nowIso;
          periodPatch.subscription_uf_baseline = defaultUf;
        }
      }
    } else if (reset_annual_anchor && nextTier !== 'free') {
      periodPatch.subscription_annual_anchor_at = nowIso;
      periodPatch.subscription_uf_baseline = defaultUf;
    }

    const updatedOrg = await updateOrganizationSaasConfig(organization_id, periodPatch as any);
    return NextResponse.json({
      organization: updatedOrg,
      renewalRule: SUBSCRIPTION_RENEWAL_RULE,
      ufReferenceClp: DEFAULT_UF_BASELINE_CLP,
    });
  } catch (err: any) {
    console.error('Error PATCH /api/admin/plans:', err);
    return NextResponse.json({ error: err.message || 'Error al actualizar configuración.' }, { status: 500 });
  }
}

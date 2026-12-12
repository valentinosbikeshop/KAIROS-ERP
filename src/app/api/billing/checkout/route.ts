import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAuthenticatedContext } from '@/lib/supabase/admin';
import { checkDistributedRateLimit, extractClientIp } from '@/lib/ai-optimizer';
import {
  calculateAnnualUfRenewalClp,
  calculateCheckoutAmountClp,
  DEFAULT_UF_BASELINE_CLP,
  getAnnualRenewalWindow,
  isDuoProducciones,
  isSameSubscriptionSelection,
  SUBSCRIPTION_RENEWAL_RULE,
} from '@/lib/entitlements';
import {
  fetchPlansAndAddonsServer,
  hydrateOrganizationSaas,
  recordBillingPayment,
  updateOrganizationSaasConfig,
} from '@/lib/saas-storage';
import { createKhipuPayment, isKhipuConfigured } from '@/lib/khipu';
import { getDailyFxRates } from '@/lib/fx-rates';
import { SUPER_ADMIN_EMAIL } from '@/lib/constants';
import { createAdminClient } from '@/lib/supabase/admin';
import { recordKhipuBillingAccounting } from '@/lib/saas-hq-storage';
import {
  extractTaxFieldErrors,
  normalizeTaxProfile,
  resolveEffectiveTaxProfile,
  TaxProfileSchema,
} from '@/lib/tax-profile';
import type { ModuleKey } from '@/types/database';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const CheckoutSchema = z.object({
  tier: z.enum(['free', 'essential', 'growth', 'scale', 'custom']),
  selectedModules: z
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
    .optional()
    .default([]),
  simulateSuperAdminPayment: z.boolean().optional().default(false),
  billingCycle: z.enum(['monthly', 'annual']).optional().default('monthly'),
  taxProfile: TaxProfileSchema.optional(),
});

export async function POST(req: NextRequest) {
  try {
    const ctx = await getAuthenticatedContext(req);
    if (!ctx || !ctx.profile?.organization_id || !ctx.organization) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    if (ctx.profile.status !== 'active' || ctx.organization.is_active === false) {
      return NextResponse.json({ error: 'Cuenta o empresa inactiva.' }, { status: 403 });
    }

    if (ctx.profile.role !== 'admin' && ctx.profile.role !== 'owner' && !ctx.profile.is_super_admin) {
      return NextResponse.json(
        { error: 'Solo el administrador de la empresa puede gestionar la suscripción.' },
        { status: 403 }
      );
    }

    const clientIp = req.headers ? extractClientIp(req.headers) : 'local';
    const rlOk = await checkDistributedRateLimit(
      `billing_checkout:${ctx.organization.id}:${clientIp}`,
      12,
      600
    );
    if (!rlOk) {
      return NextResponse.json(
        { error: 'Demasiados intentos de pago en pocos minutos. Intente nuevamente en unos instantes.' },
        { status: 429 }
      );
    }

    if (ctx.organization.is_demo) {
      return NextResponse.json(
        { error: 'La sesión de prueba no requiere pagos ni suscripciones.' },
        { status: 400 }
      );
    }

    if (isDuoProducciones(ctx.organization)) {
      return NextResponse.json({
        exempt: true,
        message: 'DUO Producciones cuenta con exención total de cobros y acceso completo.',
      });
    }

    const body = await req.json();
    const parsed = CheckoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || 'Datos de suscripción inválidos.',
          fieldErrors: extractTaxFieldErrors(parsed.error.issues),
        },
        { status: 400 }
      );
    }

    const { tier, selectedModules, simulateSuperAdminPayment, billingCycle, taxProfile } =
      parsed.data;
    const isAnnualCycle = billingCycle === 'annual';

    // 1. Si baja a Plan Gratuito ("Semilla"): expirar órdenes pending previas y activar sin borrar datos
    if (tier === 'free') {
      try {
        const admin = createAdminClient();
        await admin
          .from('billing_payments')
          .update({ status: 'expired' } as any)
          .eq('organization_id', ctx.organization.id)
          .eq('status', 'pending');
      } catch {
        // Non-blocking
      }

      const updated = await updateOrganizationSaasConfig(ctx.organization.id, {
        subscription_tier: 'free',
        subscription_status: 'active',
        selected_modules: [],
        current_period_end: null,
        subscription_annual_anchor_at: null,
        subscription_uf_baseline: null,
        subscription_locked_price_clp: null,
      });

      return NextResponse.json({
        activated: true,
        tier: 'free',
        organization: updated,
        message: 'Plan Semilla gratuito activado. Tus datos históricos permanecen intactos.',
      });
    }

    // 2. Calcular monto exacto EN EL SERVIDOR filtrando módulos activos reales y regla anual UF observada
    const { plans, addons } = await fetchPlansAndAddonsServer();
    const activeModuleIds = new Set(
      addons.filter((a) => a.category === 'module' && a.is_active !== false).map((a) => a.id)
    );
    const uniqueModules = Array.from(new Set(selectedModules)).filter((m) =>
      activeModuleIds.has(m)
    ) as ModuleKey[];

    const catalogAmountClp = calculateCheckoutAmountClp(
      tier,
      uniqueModules,
      plans,
      addons,
      billingCycle
    );

    if (catalogAmountClp <= 0) {
      return NextResponse.json({ error: 'Monto de suscripción inválido.' }, { status: 400 });
    }

    const hydratedOrg = hydrateOrganizationSaas(ctx.organization) || ctx.organization;
    const effectiveTaxProfile = taxProfile
      ? normalizeTaxProfile(taxProfile)
      : resolveEffectiveTaxProfile(hydratedOrg);

    if (taxProfile) {
      await updateOrganizationSaasConfig(ctx.organization.id, {
        ...effectiveTaxProfile,
        tax_profile: effectiveTaxProfile,
      });
    }

    const now = new Date();
    const nowIso = now.toISOString();
    // Siempre usar la UF oficial observada del Banco Central (NUNCA la UF configurable de cotizaciones del cliente)
    const fxRates = await getDailyFxRates().catch(() => null);
    const currentUfRate =
      fxRates?.ufClp && fxRates.ufClp > 1 ? fxRates.ufClp : DEFAULT_UF_BASELINE_CLP;
    const isPlanOrModuleChange = !isSameSubscriptionSelection(
      hydratedOrg.subscription_tier,
      hydratedOrg.selected_modules,
      tier,
      uniqueModules
    );
    const annualWindow = getAnnualRenewalWindow(hydratedOrg.subscription_annual_anchor_at, now);
    const hasValidBaseline = Boolean(
      hydratedOrg.subscription_uf_baseline && hydratedOrg.subscription_uf_baseline > 1
    );
    const isAnnualUfAdjustment = Boolean(
      !isPlanOrModuleChange &&
        annualWindow.hasAnchor &&
        annualWindow.isAnnualAdjustmentDue &&
        hasValidBaseline
    );
    const currentCycleBaseClp =
      !isPlanOrModuleChange &&
      !isAnnualCycle &&
      hydratedOrg.subscription_locked_price_clp &&
      hydratedOrg.subscription_locked_price_clp > 0
        ? hydratedOrg.subscription_locked_price_clp
        : catalogAmountClp;

    const amountClp = isAnnualUfAdjustment
      ? calculateAnnualUfRenewalClp(
          currentCycleBaseClp,
          hydratedOrg.subscription_uf_baseline as number,
          currentUfRate
        )
      : currentCycleBaseClp;

    const shouldResetAnnualCycle =
      isPlanOrModuleChange ||
      !annualWindow.hasAnchor ||
      annualWindow.isAnnualAdjustmentDue ||
      !hasValidBaseline;
    const nextAnnualAnchorAt = shouldResetAnnualCycle
      ? nowIso
      : hydratedOrg.subscription_annual_anchor_at!;
    const nextUfBaseline = shouldResetAnnualCycle
      ? currentUfRate
      : (hydratedOrg.subscription_uf_baseline as number);
    const nextLockedPriceClp = isAnnualCycle ? null : amountClp;

    const planName =
      tier === 'custom'
        ? `Plan A tu Medida (${uniqueModules.length} módulos)`
        : plans.find((p) => p.id === tier)?.name || tier;

    const cycleTag = isAnnualCycle ? 'ANNUAL-' : '';
    const transactionId = `FIGURA-${cycleTag}${ctx.organization.id.slice(0, 8).toUpperCase()}-${Date.now()}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, '');
    if (process.env.NODE_ENV === 'production' && (!configuredSiteUrl || !configuredSiteUrl.startsWith('https://'))) {
      return NextResponse.json(
        { error: 'Configuración de dominio público (NEXT_PUBLIC_SITE_URL) inválida en el servidor.' },
        { status: 500 }
      );
    }
    const origin = configuredSiteUrl || req.nextUrl.origin;
    const returnUrl = `${origin}/billing?payment=success&tx=${encodeURIComponent(transactionId)}`;
    const cancelUrl = `${origin}/billing?payment=canceled&tx=${encodeURIComponent(transactionId)}`;
    const notifyUrl = `${origin}/api/webhooks/khipu`;

    const isSuperAdmin =
      Boolean(ctx.profile.is_super_admin) ||
      ctx.email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();

    // 3. Simulación controlada exclusiva para SuperAdmin cuando aún no hay llave Khipu en .env
    if (!isKhipuConfigured()) {
      if (simulateSuperAdminPayment && isSuperAdmin) {
        const periodDays = isAnnualCycle ? 365 : 30;
        const periodEnd = new Date(now.getTime() + periodDays * 24 * 60 * 60 * 1000);

        const recordedSim = await recordBillingPayment({
          organization_id: ctx.organization.id,
          khipu_payment_id: null,
          transaction_id: transactionId,
          tier,
          selected_modules: uniqueModules,
          amount_clp: amountClp,
          currency: 'CLP',
          status: 'paid',
          payment_url: null,
          payer_email: effectiveTaxProfile.billing_email || ctx.email,
          period_start: nowIso,
          period_end: periodEnd.toISOString(),
          tax_profile: effectiveTaxProfile,
          paid_at: nowIso,
        });

        const updated = await updateOrganizationSaasConfig(ctx.organization.id, {
          subscription_tier: tier,
          subscription_status: 'active',
          selected_modules: uniqueModules,
          current_period_start: nowIso,
          current_period_end: periodEnd.toISOString(),
          subscription_annual_anchor_at: nextAnnualAnchorAt,
          subscription_uf_baseline: nextUfBaseline,
          subscription_locked_price_clp: nextLockedPriceClp,
        });

        void recordKhipuBillingAccounting(recordedSim, updated || hydratedOrg);

        return NextResponse.json({
          activated: true,
          simulated: true,
          amountClp,
          lockedPriceClp: nextLockedPriceClp,
          renewalRule: SUBSCRIPTION_RENEWAL_RULE,
          ufBaselineClp: nextUfBaseline,
          annualUfAdjusted: isAnnualUfAdjustment,
          organization: updated,
          message: `Suscripción "${planName}" activada en modo verificación SuperAdmin.`,
        });
      }

      return NextResponse.json(
        {
          khipuConfigured: false,
          error: isSuperAdmin
            ? 'La pasarela Khipu aún no tiene configurada la variable KHIPU_API_KEY en el servidor. Configura KHIPU_API_KEY y KHIPU_WEBHOOK_SECRET en Vercel.'
            : 'Los pagos en línea están temporalmente en mantenimiento. Contacta a soporte para activar tu plan.',
          amountClp,
          planName,
          renewalRule: SUBSCRIPTION_RENEWAL_RULE,
        },
        { status: 503 }
      );
    }

    // Expirar órdenes pending anteriores de la organización antes de crear una nueva orden Khipu
    try {
      const admin = createAdminClient();
      await admin
        .from('billing_payments')
        .update({ status: 'expired' } as any)
        .eq('organization_id', ctx.organization.id)
        .eq('status', 'pending');
    } catch {
      // Non-blocking
    }

    // 4. Crear orden de pago real en Khipu API v3 y registrar en ledger sin silenciar errores
    const khipuRes = await createKhipuPayment({
      amountClp,
      subject: `FIGURA — Suscripción ${isAnnualCycle ? 'Anual (-15%)' : 'Mensual'}: ${planName}`,
      body: `Suscripción ${isAnnualCycle ? 'anual prepago (-15% bonificado, 365 días)' : 'mensual'} (${ctx.organization.name}) · Plan ${planName}. CLP fijo 12 meses con renovación anual ajustada por UF observada (Ref. UF $${currentUfRate.toLocaleString('es-CL')}). Acceso inmediato tras confirmación bancaria Khipu.`,
      transactionId,
      returnUrl,
      cancelUrl,
      notifyUrl,
      payerEmail: ctx.email,
    });

    await recordBillingPayment({
      organization_id: ctx.organization.id,
      khipu_payment_id: khipuRes.payment_id,
      transaction_id: transactionId,
      tier,
      selected_modules: uniqueModules,
      amount_clp: amountClp,
      currency: 'CLP',
      status: 'pending',
      payment_url: khipuRes.payment_url,
      payer_email: effectiveTaxProfile.billing_email || ctx.email,
      period_start: null,
      period_end: null,
      tax_profile: effectiveTaxProfile,
      paid_at: null,
    });

    return NextResponse.json({
      paymentId: khipuRes.payment_id,
      paymentUrl: khipuRes.payment_url,
      transactionId,
      amountClp,
      lockedPriceClp: nextLockedPriceClp,
      planName,
      renewalRule: SUBSCRIPTION_RENEWAL_RULE,
      ufBaselineClp: nextUfBaseline,
      annualUfAdjusted: isAnnualUfAdjustment,
    });
  } catch (err: any) {
    console.error('Error POST /api/billing/checkout:', err);
    return NextResponse.json(
      { error: 'No se pudo iniciar el proceso de pago en línea.' },
      { status: 500 }
    );
  }
}

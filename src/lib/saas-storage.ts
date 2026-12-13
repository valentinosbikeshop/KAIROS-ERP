import { createAdminClient } from '@/lib/supabase/admin';
import { DEFAULT_UF_RATE_CLP, DEFAULT_USD_RATE_CLP } from './constants';
import { getNextSantiagoMonthStartIso } from './santiago-date';
import { recordKhipuBillingAccounting } from './saas-hq-storage';
import {
  DEFAULT_ADDONS,
  DEFAULT_PLANS,
  DEFAULT_UF_BASELINE_CLP,
  getAnnualRenewalWindow,
  isSameSubscriptionSelection,
  SUBSCRIPTION_RENEWAL_RULE,
} from './entitlements';
import type {
  BillingPayment,
  ModuleKey,
  Organization,
  OrganizationBankInfo,
  OrganizationSaasConfig,
  SubscriptionAddon,
  SubscriptionPlan,
  SubscriptionTier,
} from '@/types/database';

let plansDbTimeoutCooldownUntil = 0;

/**
 * Lee planes y módulos desde Supabase. Si las tablas aún no han sido migradas
 * en el entorno remoto o la base está pausada, retorna el catálogo oficial por defecto sin bloquear.
 */
export async function fetchPlansAndAddonsServer(): Promise<{
  plans: SubscriptionPlan[];
  addons: SubscriptionAddon[];
  usingDatabaseTables: boolean;
}> {
  if (process.env.NODE_ENV !== 'test' && Date.now() < plansDbTimeoutCooldownUntil) {
    return {
      plans: DEFAULT_PLANS,
      addons: DEFAULT_ADDONS,
      usingDatabaseTables: false,
    };
  }
  try {
    const admin = createAdminClient();
    let timeoutHandle: ReturnType<typeof setTimeout> | null = null;
    const dbFetchPromise = Promise.all([
      admin.from('subscription_plans').select('*').order('sort_order', { ascending: true }),
      admin.from('subscription_addons').select('*').order('sort_order', { ascending: true }),
    ]);
    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutHandle = setTimeout(() => {
        if (process.env.NODE_ENV !== 'test') {
          plansDbTimeoutCooldownUntil = Date.now() + 60_000;
        }
        reject(new Error('Plans DB fetch timeout'));
      }, 2500);
      if (typeof (timeoutHandle as any)?.unref === 'function') {
        (timeoutHandle as any).unref();
      }
    });
    const [plansRes, addonsRes] = await Promise.race([dbFetchPromise, timeoutPromise]).finally(
      () => {
        if (timeoutHandle) clearTimeout(timeoutHandle);
      }
    );

    if (!plansRes.error && !addonsRes.error && plansRes.data?.length && addonsRes.data?.length) {
      let plans = plansRes.data as SubscriptionPlan[];
      let addons = addonsRes.data as SubscriptionAddon[];

      // Auto-sync one-time si Supabase conserva catálogos legados (v1, v2 o v3 $34.990/$69.990/$119.990/$14.990)
      const freeDb = plans.find((p) => p.id === 'free');
      const growthDb = plans.find((p) => p.id === 'growth');
      const essentialDb = plans.find((p) => p.id === 'essential');
      const scaleDb = plans.find((p) => p.id === 'scale');
      const baseDb = addons.find((a) => a.id === 'base_custom');
      const isLegacyV1Catalog =
        (growthDb?.price_clp === 49990 || growthDb?.price_clp === 99990) &&
        (baseDb?.price_clp === 11990 || baseDb?.price_clp === 29990);
      const isLegacyV2Catalog =
        essentialDb?.price_clp === 34990 &&
        growthDb?.price_clp === 59990 &&
        scaleDb?.price_clp === 109990 &&
        baseDb?.price_clp === 19990;
      const isLegacyV3Catalog =
        essentialDb?.price_clp === 34990 &&
        growthDb?.price_clp === 69990 &&
        scaleDb?.price_clp === 119990 &&
        baseDb?.price_clp === 14990;

      if (isLegacyV1Catalog || isLegacyV2Catalog || isLegacyV3Catalog) {
        await Promise.all([
          admin.from('subscription_plans').upsert(
            DEFAULT_PLANS.map((p) => ({
              id: p.id,
              name: p.name,
              tagline: p.tagline,
              description: p.description,
              price_clp: p.price_clp,
              is_recommended: p.is_recommended,
              badge_text: p.badge_text,
              max_projects: p.max_projects,
              max_costs: p.max_costs,
              max_users: p.max_users,
              ai_calls_limit: p.ai_calls_limit,
              included_modules: p.included_modules,
              features: p.features,
              sort_order: p.sort_order,
              is_active: p.is_active,
            })),
            { onConflict: 'id' }
          ),
          admin.from('subscription_addons').upsert(
            DEFAULT_ADDONS.map((a) => ({
              id: a.id,
              name: a.name,
              description: a.description,
              price_clp: a.price_clp,
              category: a.category,
              ai_calls_bonus: a.ai_calls_bonus,
              sort_order: a.sort_order,
              is_active: a.is_active,
            })),
            { onConflict: 'id' }
          ),
        ]);
        plans = DEFAULT_PLANS;
        addons = DEFAULT_ADDONS;
      } else if (
        freeDb?.max_costs === 12 ||
        (essentialDb?.ai_calls_limit === 0 &&
          growthDb?.ai_calls_limit === 200 &&
          scaleDb?.ai_calls_limit === 600)
      ) {
        // Actualización estratégica no-destructiva de cuotas/módulos preservando precios editados manualmente en vivo
        await Promise.all([
          ...DEFAULT_PLANS.map((p) =>
            admin
              .from('subscription_plans')
              .update({
                max_projects: p.max_projects,
                max_costs: p.max_costs,
                max_users: p.max_users,
                ai_calls_limit: p.ai_calls_limit,
                included_modules: p.included_modules,
                features: p.features,
                tagline: p.tagline,
                description: p.description,
              })
              .eq('id', p.id)
          ),
          admin
            .from('subscription_addons')
            .update({
              name: DEFAULT_ADDONS.find((a) => a.id === 'mod_ai_suite')!.name,
              description: DEFAULT_ADDONS.find((a) => a.id === 'mod_ai_suite')!.description,
              ai_calls_bonus: 180,
            })
            .eq('id', 'mod_ai_suite'),
        ]);
        plans = plans.map((p) => {
          const def = DEFAULT_PLANS.find((d) => d.id === p.id);
          return def
            ? {
                ...p,
                max_projects: def.max_projects,
                max_costs: def.max_costs,
                max_users: def.max_users,
                ai_calls_limit: def.ai_calls_limit,
                included_modules: def.included_modules,
                features: def.features,
                tagline: def.tagline,
                description: def.description,
              }
            : p;
        });
        addons = addons.map((a) =>
          a.id === 'mod_ai_suite'
            ? {
                ...a,
                name: DEFAULT_ADDONS.find((d) => d.id === 'mod_ai_suite')!.name,
                description: DEFAULT_ADDONS.find((d) => d.id === 'mod_ai_suite')!.description,
                ai_calls_bonus: 180,
              }
            : a
        );
      }

      return {
        plans: plans.map((p) => ({
          ...p,
          renewal_rule: p.renewal_rule || SUBSCRIPTION_RENEWAL_RULE,
        })),
        addons: addons.map((a) => ({
          ...a,
          renewal_rule: a.renewal_rule || SUBSCRIPTION_RENEWAL_RULE,
        })),
        usingDatabaseTables: true,
      };
    }
  } catch {
    // Fallback silencioso a catálogo en memoria
  }

  return {
    plans: DEFAULT_PLANS,
    addons: DEFAULT_ADDONS,
    usingDatabaseTables: false,
  };
}

/**
 * Hidrata los campos SaaS de una organización leyendo primero columnas nativas SQL
 * y haciendo fallback transparente a bank_info.__saas_config si la migración SQL
 * todavía no se ejecutó en Supabase.
 */
export function hydrateOrganizationSaas(org: Organization | null): Organization | null {
  if (!org) return null;
  const fallback = org.bank_info?.__saas_config;

  return {
    ...org,
    industry_type: org.industry_type || fallback?.industry_type || 'eventos_banqueteria',
    theme_preset: org.theme_preset || fallback?.theme_preset || 'obsidian_gold',
    operation_mode: org.operation_mode || fallback?.operation_mode || 'project',
    custom_terminology: org.custom_terminology ?? fallback?.custom_terminology ?? {},
    onboarding_completed:
      org.onboarding_completed !== undefined
        ? org.onboarding_completed
        : fallback?.onboarding_completed ?? (org.slug === 'duo-producciones' || org.is_demo),
    is_exempt:
      org.is_exempt !== undefined
        ? org.is_exempt
        : fallback?.is_exempt ?? org.slug === 'duo-producciones',
    subscription_tier: org.subscription_tier || fallback?.subscription_tier || 'free',
    subscription_status: org.subscription_status || fallback?.subscription_status || 'active',
    selected_modules:
      org.selected_modules !== undefined
        ? org.selected_modules
        : fallback?.selected_modules ?? [],
    current_period_start:
      org.current_period_start !== undefined
        ? org.current_period_start
        : fallback?.current_period_start ?? null,
    current_period_end:
      org.current_period_end !== undefined
        ? org.current_period_end
        : fallback?.current_period_end ?? null,
    khipu_subscription_id:
      org.khipu_subscription_id !== undefined
        ? org.khipu_subscription_id
        : fallback?.khipu_subscription_id ?? null,
    subscription_annual_anchor_at:
      org.subscription_annual_anchor_at !== undefined
        ? org.subscription_annual_anchor_at
        : fallback?.subscription_annual_anchor_at ?? null,
    subscription_uf_baseline:
      org.subscription_uf_baseline !== undefined
        ? org.subscription_uf_baseline
        : fallback?.subscription_uf_baseline ?? null,
    subscription_locked_price_clp:
      org.subscription_locked_price_clp !== undefined
        ? org.subscription_locked_price_clp
        : fallback?.subscription_locked_price_clp ?? null,
    ai_calls_used: org.ai_calls_used ?? fallback?.ai_calls_used ?? 0,
    ai_calls_reset_at:
      org.ai_calls_reset_at ??
      fallback?.ai_calls_reset_at ??
      getNextSantiagoMonthStartIso(),
    min_margin_pct: org.min_margin_pct ?? fallback?.min_margin_pct ?? 15,
    uf_rate_clp: org.uf_rate_clp ?? fallback?.uf_rate_clp ?? DEFAULT_UF_RATE_CLP,
    usd_rate_clp: org.usd_rate_clp ?? fallback?.usd_rate_clp ?? DEFAULT_USD_RATE_CLP,
    honorarios_retention_policy:
      org.honorarios_retention_policy ??
      fallback?.honorarios_retention_policy ??
      'contractor',
    tax_regime: org.tax_regime ?? fallback?.tax_regime ?? 'afecto_iva',
    white_label_footer:
      org.white_label_footer !== undefined
        ? org.white_label_footer
        : fallback?.white_label_footer ??
          (org.bank_info?.white_label_footer as string | null | undefined) ??
          null,
    hide_figura_branding:
      org.hide_figura_branding !== undefined
        ? org.hide_figura_branding
        : fallback?.hide_figura_branding ?? Boolean(org.bank_info?.hide_figura_branding),
    require_mfa:
      org.require_mfa !== undefined
        ? Boolean(org.require_mfa)
        : Boolean(fallback?.require_mfa),
    secondary_accounts:
      org.secondary_accounts !== undefined
        ? org.secondary_accounts
        : fallback?.secondary_accounts ?? org.bank_info?.secondary_accounts ?? [],
    billing_doc_type:
      org.billing_doc_type ||
      fallback?.billing_doc_type ||
      fallback?.tax_profile?.billing_doc_type ||
      'dte_39',
    billing_rut:
      org.billing_rut !== undefined
        ? org.billing_rut
        : fallback?.billing_rut ?? fallback?.tax_profile?.billing_rut ?? null,
    billing_legal_name:
      org.billing_legal_name !== undefined
        ? org.billing_legal_name
        : fallback?.billing_legal_name ?? fallback?.tax_profile?.billing_legal_name ?? null,
    billing_giro:
      org.billing_giro !== undefined
        ? org.billing_giro
        : fallback?.billing_giro ?? fallback?.tax_profile?.billing_giro ?? null,
    billing_address:
      org.billing_address !== undefined
        ? org.billing_address
        : fallback?.billing_address ?? fallback?.tax_profile?.billing_address ?? null,
    billing_comuna:
      org.billing_comuna !== undefined
        ? org.billing_comuna
        : fallback?.billing_comuna ?? fallback?.tax_profile?.billing_comuna ?? null,
    billing_email:
      org.billing_email !== undefined
        ? org.billing_email
        : fallback?.billing_email ?? fallback?.tax_profile?.billing_email ?? null,
    tax_profile: {
      billing_doc_type:
        org.billing_doc_type ||
        fallback?.billing_doc_type ||
        fallback?.tax_profile?.billing_doc_type ||
        'dte_39',
      billing_rut:
        org.billing_rut !== undefined
          ? org.billing_rut
          : fallback?.billing_rut ?? fallback?.tax_profile?.billing_rut ?? null,
      billing_legal_name:
        org.billing_legal_name !== undefined
          ? org.billing_legal_name
          : fallback?.billing_legal_name ?? fallback?.tax_profile?.billing_legal_name ?? null,
      billing_giro:
        org.billing_giro !== undefined
          ? org.billing_giro
          : fallback?.billing_giro ?? fallback?.tax_profile?.billing_giro ?? null,
      billing_address:
        org.billing_address !== undefined
          ? org.billing_address
          : fallback?.billing_address ?? fallback?.tax_profile?.billing_address ?? null,
      billing_comuna:
        org.billing_comuna !== undefined
          ? org.billing_comuna
          : fallback?.billing_comuna ?? fallback?.tax_profile?.billing_comuna ?? null,
      billing_email:
        org.billing_email !== undefined
          ? org.billing_email
          : fallback?.billing_email ?? fallback?.tax_profile?.billing_email ?? null,
    },
  };
}

export type OrganizationSaasConfigWithLegal = OrganizationSaasConfig & {
  terms_accepted_at?: string;
  terms_version?: string;
  terms_accepted_by?: string;
};

const NATIVE_ORGANIZATION_SAAS_COLUMNS = new Set<string>([
  'industry_type',
  'theme_preset',
  'operation_mode',
  'custom_terminology',
  'onboarding_completed',
  'is_exempt',
  'subscription_tier',
  'subscription_status',
  'selected_modules',
  'current_period_start',
  'current_period_end',
  'khipu_subscription_id',
  'subscription_annual_anchor_at',
  'subscription_uf_baseline',
  'subscription_locked_price_clp',
  'ai_calls_used',
  'ai_calls_reset_at',
  'honorarios_retention_policy',
  'tax_regime',
  'min_margin_pct',
  'uf_rate_clp',
  'usd_rate_clp',
  'white_label_footer',
  'hide_figura_branding',
  'require_mfa',
  'secondary_accounts',
  'billing_doc_type',
  'billing_rut',
  'billing_legal_name',
  'billing_giro',
  'billing_address',
  'billing_comuna',
  'billing_email',
]);

export function mergeSaasConfig(
  currentOrg: Organization,
  patch: Partial<OrganizationSaasConfigWithLegal>
): OrganizationSaasConfigWithLegal {
  const prevFallback = currentOrg.bank_info?.__saas_config as
    | OrganizationSaasConfigWithLegal
    | undefined;
  const termsAcceptedAt = patch.terms_accepted_at ?? prevFallback?.terms_accepted_at;
  const termsVersion = patch.terms_version ?? prevFallback?.terms_version;
  const termsAcceptedBy = patch.terms_accepted_by ?? prevFallback?.terms_accepted_by;

  return {
    industry_type: patch.industry_type ?? currentOrg.industry_type ?? 'eventos_banqueteria',
    theme_preset: patch.theme_preset ?? currentOrg.theme_preset ?? 'obsidian_gold',
    operation_mode: patch.operation_mode ?? currentOrg.operation_mode ?? 'project',
    custom_terminology: patch.custom_terminology ?? currentOrg.custom_terminology ?? {},
    onboarding_completed: patch.onboarding_completed ?? currentOrg.onboarding_completed ?? false,
    is_exempt: patch.is_exempt ?? currentOrg.is_exempt ?? false,
    subscription_tier: patch.subscription_tier ?? currentOrg.subscription_tier ?? 'free',
    subscription_status: patch.subscription_status ?? currentOrg.subscription_status ?? 'active',
    selected_modules: patch.selected_modules ?? currentOrg.selected_modules ?? [],
    current_period_start:
      patch.current_period_start !== undefined
        ? patch.current_period_start
        : currentOrg.current_period_start ?? null,
    current_period_end:
      patch.current_period_end !== undefined
        ? patch.current_period_end
        : currentOrg.current_period_end ?? null,
    khipu_subscription_id:
      patch.khipu_subscription_id !== undefined
        ? patch.khipu_subscription_id
        : currentOrg.khipu_subscription_id ?? null,
    subscription_annual_anchor_at:
      patch.subscription_annual_anchor_at !== undefined
        ? patch.subscription_annual_anchor_at
        : currentOrg.subscription_annual_anchor_at ?? null,
    subscription_uf_baseline:
      patch.subscription_uf_baseline !== undefined
        ? patch.subscription_uf_baseline
        : currentOrg.subscription_uf_baseline ?? null,
    subscription_locked_price_clp:
      patch.subscription_locked_price_clp !== undefined
        ? patch.subscription_locked_price_clp
        : currentOrg.subscription_locked_price_clp ?? null,
    ai_calls_used: patch.ai_calls_used ?? currentOrg.ai_calls_used ?? 0,
    ai_calls_reset_at:
      patch.ai_calls_reset_at ??
      currentOrg.ai_calls_reset_at ??
      getNextSantiagoMonthStartIso(),
    honorarios_retention_policy:
      patch.honorarios_retention_policy ??
      currentOrg.honorarios_retention_policy ??
      prevFallback?.honorarios_retention_policy ??
      'contractor',
    tax_regime:
      patch.tax_regime ??
      currentOrg.tax_regime ??
      prevFallback?.tax_regime ??
      'afecto_iva',
    min_margin_pct: patch.min_margin_pct ?? currentOrg.min_margin_pct ?? 15,
    uf_rate_clp: patch.uf_rate_clp ?? currentOrg.uf_rate_clp ?? DEFAULT_UF_RATE_CLP,
    usd_rate_clp: patch.usd_rate_clp ?? currentOrg.usd_rate_clp ?? DEFAULT_USD_RATE_CLP,
    white_label_footer:
      patch.white_label_footer !== undefined
        ? patch.white_label_footer
        : currentOrg.white_label_footer ?? null,
    hide_figura_branding:
      patch.hide_figura_branding !== undefined
        ? patch.hide_figura_branding
        : currentOrg.hide_figura_branding ?? false,
    require_mfa:
      patch.require_mfa !== undefined
        ? Boolean(patch.require_mfa)
        : Boolean(currentOrg.require_mfa ?? prevFallback?.require_mfa ?? false),
    secondary_accounts:
      patch.secondary_accounts !== undefined
        ? patch.secondary_accounts
        : currentOrg.secondary_accounts ?? [],
    billing_doc_type:
      patch.billing_doc_type ??
      patch.tax_profile?.billing_doc_type ??
      currentOrg.billing_doc_type ??
      'dte_39',
    billing_rut:
      patch.billing_rut !== undefined
        ? patch.billing_rut
        : patch.tax_profile?.billing_rut !== undefined
        ? patch.tax_profile.billing_rut
        : currentOrg.billing_rut ?? null,
    billing_legal_name:
      patch.billing_legal_name !== undefined
        ? patch.billing_legal_name
        : patch.tax_profile?.billing_legal_name !== undefined
        ? patch.tax_profile.billing_legal_name
        : currentOrg.billing_legal_name ?? null,
    billing_giro:
      patch.billing_giro !== undefined
        ? patch.billing_giro
        : patch.tax_profile?.billing_giro !== undefined
        ? patch.tax_profile.billing_giro
        : currentOrg.billing_giro ?? null,
    billing_address:
      patch.billing_address !== undefined
        ? patch.billing_address
        : patch.tax_profile?.billing_address !== undefined
        ? patch.tax_profile.billing_address
        : currentOrg.billing_address ?? null,
    billing_comuna:
      patch.billing_comuna !== undefined
        ? patch.billing_comuna
        : patch.tax_profile?.billing_comuna !== undefined
        ? patch.tax_profile.billing_comuna
        : currentOrg.billing_comuna ?? null,
    billing_email:
      patch.billing_email !== undefined
        ? patch.billing_email
        : patch.tax_profile?.billing_email !== undefined
        ? patch.tax_profile.billing_email
        : currentOrg.billing_email ?? null,
    tax_profile: {
      billing_doc_type:
        patch.billing_doc_type ??
        patch.tax_profile?.billing_doc_type ??
        currentOrg.billing_doc_type ??
        'dte_39',
      billing_rut:
        patch.billing_rut !== undefined
          ? patch.billing_rut
          : patch.tax_profile?.billing_rut !== undefined
          ? patch.tax_profile.billing_rut
          : currentOrg.billing_rut ?? null,
      billing_legal_name:
        patch.billing_legal_name !== undefined
          ? patch.billing_legal_name
          : patch.tax_profile?.billing_legal_name !== undefined
          ? patch.tax_profile.billing_legal_name
          : currentOrg.billing_legal_name ?? null,
      billing_giro:
        patch.billing_giro !== undefined
          ? patch.billing_giro
          : patch.tax_profile?.billing_giro !== undefined
          ? patch.tax_profile.billing_giro
          : currentOrg.billing_giro ?? null,
      billing_address:
        patch.billing_address !== undefined
          ? patch.billing_address
          : patch.tax_profile?.billing_address !== undefined
          ? patch.tax_profile.billing_address
          : currentOrg.billing_address ?? null,
      billing_comuna:
        patch.billing_comuna !== undefined
          ? patch.billing_comuna
          : patch.tax_profile?.billing_comuna !== undefined
          ? patch.tax_profile.billing_comuna
          : currentOrg.billing_comuna ?? null,
      billing_email:
        patch.billing_email !== undefined
          ? patch.billing_email
          : patch.tax_profile?.billing_email !== undefined
          ? patch.tax_profile.billing_email
          : currentOrg.billing_email ?? null,
    },
    pending_payments:
      patch.pending_payments !== undefined
        ? patch.pending_payments
        : prevFallback?.pending_payments,
    ...(termsAcceptedAt !== undefined ? { terms_accepted_at: termsAcceptedAt } : {}),
    ...(termsVersion !== undefined ? { terms_version: termsVersion } : {}),
    ...(termsAcceptedBy !== undefined ? { terms_accepted_by: termsAcceptedBy } : {}),
  };
}

export function buildNativeOrganizationPatch(
  patch: Partial<OrganizationSaasConfigWithLegal>
): Record<string, unknown> {
  const nativePatch: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(patch)) {
    if (value !== undefined && NATIVE_ORGANIZATION_SAAS_COLUMNS.has(key)) {
      nativePatch[key] = value;
    }
  }
  if (patch.tax_profile) {
    nativePatch.billing_doc_type = patch.tax_profile.billing_doc_type;
    nativePatch.billing_rut = patch.tax_profile.billing_rut ?? null;
    nativePatch.billing_legal_name = patch.tax_profile.billing_legal_name ?? null;
    nativePatch.billing_giro = patch.tax_profile.billing_giro ?? null;
    nativePatch.billing_address = patch.tax_profile.billing_address ?? null;
    nativePatch.billing_comuna = patch.tax_profile.billing_comuna ?? null;
    nativePatch.billing_email = patch.tax_profile.billing_email ?? null;
  }
  return nativePatch;
}

/**
 * Actualiza campos SaaS en organizations con fallback automático a bank_info.__saas_config
 * cuando las columnas SQL nuevas aún no existen en el esquema remoto.
 * Nunca incluye columnas JSONB-only (terms_*, pending_payments, tax_profile) en el UPDATE nativo.
 */
export async function updateOrganizationSaasConfig(
  organizationId: string,
  patch: Partial<OrganizationSaasConfigWithLegal>
): Promise<Organization | null> {
  const admin = createAdminClient();
  const { data: currentOrgRaw } = await admin
    .from('organizations')
    .select('*')
    .eq('id', organizationId)
    .single();

  if (!currentOrgRaw) return null;
  const currentOrg = hydrateOrganizationSaas(currentOrgRaw as Organization)!;
  const mergedSaas = mergeSaasConfig(currentOrg, patch);

  const nextBankInfo: OrganizationBankInfo = {
    ...(currentOrg.bank_info || {}),
    __saas_config: mergedSaas,
  };

  // Intento 1: actualizar columnas SQL nativas (filtradas por allowlist) + espejo en bank_info
  const nativePatch = buildNativeOrganizationPatch(patch);
  const { data: updatedNative, error: nativeError } = await admin
    .from('organizations')
    .update({
      ...nativePatch,
      bank_info: nextBankInfo,
    } as any)
    .eq('id', organizationId)
    .select('*')
    .single();

  if (!nativeError && updatedNative) {
    return hydrateOrganizationSaas(updatedNative as Organization);
  }

  // Intento 1b (esquema parcial): preservar require_mfa en SQL si fue enviado
  if (nativePatch.require_mfa !== undefined) {
    const { data: updatedMfaFallback, error: mfaFallbackError } = await admin
      .from('organizations')
      .update({
        require_mfa: nativePatch.require_mfa,
        bank_info: nextBankInfo,
      } as any)
      .eq('id', organizationId)
      .select('*')
      .single();

    if (!mfaFallbackError && updatedMfaFallback) {
      return hydrateOrganizationSaas(updatedMfaFallback as Organization);
    }
  }

  // Intento 2 (si faltan columnas SQL aún): persistir limpiamente en bank_info.__saas_config
  const { data: updatedFallback, error: fallbackError } = await admin
    .from('organizations')
    .update({ bank_info: nextBankInfo } as any)
    .eq('id', organizationId)
    .select('*')
    .single();

  if (fallbackError) {
    throw fallbackError;
  }

  return hydrateOrganizationSaas(updatedFallback as Organization);
}

export type BillingPaymentRecord = BillingPayment & { source: 'table' | 'fallback' };

/**
 * Registra una orden de pago en billing_payments o en el ledger fallback de la organización.
 * Nunca silencia errores reales para evitar redirigir al usuario a Khipu con una orden huérfana.
 */
export async function recordBillingPayment(
  input: Omit<BillingPayment, 'id' | 'created_at'>
): Promise<BillingPaymentRecord> {
  const admin = createAdminClient();
  let { data, error } = await admin
    .from('billing_payments')
    .insert(input as any)
    .select('*')
    .single();

  if (
    error &&
    (error.code === '42703' ||
      error.code === 'PGRST204' ||
      error.message?.toLowerCase().includes('tax_profile'))
  ) {
    const { tax_profile: _ignored, ...withoutTaxProfile } = input;
    const retry = await admin
      .from('billing_payments')
      .insert(withoutTaxProfile as any)
      .select('*')
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (!error && data) {
    return {
      ...(data as BillingPayment),
      tax_profile: (data as BillingPayment).tax_profile ?? input.tax_profile ?? null,
      source: 'table',
    };
  }

  const isMissingTable =
    error?.code === '42P01' ||
    error?.code === 'PGRST205' ||
    error?.message?.toLowerCase().includes('billing_payments');

  if (!isMissingTable) {
    throw new Error(`No se pudo registrar la orden de pago: ${error?.message || 'error desconocido'}`);
  }

  const { data: orgRaw } = await admin
    .from('organizations')
    .select('*')
    .eq('id', input.organization_id)
    .single();

  if (!orgRaw) {
    throw new Error('Organización no encontrada al registrar pago.');
  }

  const org = hydrateOrganizationSaas(orgRaw as Organization)!;
  const existing = org.bank_info?.__saas_config?.pending_payments || [];
  const newRow: BillingPayment = {
    ...input,
    id: crypto.randomUUID(),
    created_at: new Date().toISOString(),
  };

  await updateOrganizationSaasConfig(input.organization_id, {
    pending_payments: [newRow, ...existing].slice(0, 25),
  });

  return { ...newRow, source: 'fallback' };
}

export async function findBillingPayment(params: {
  paymentId?: string;
  transactionId?: string;
  organizationId?: string;
}): Promise<BillingPaymentRecord | null> {
  const admin = createAdminClient();
  if (params.paymentId || params.transactionId) {
    let query = admin.from('billing_payments').select('*');
    if (params.organizationId) {
      query = query.eq('organization_id', params.organizationId);
    }
    if (params.paymentId) {
      query = query.eq('khipu_payment_id', params.paymentId);
    }
    if (params.transactionId) {
      query = query.eq('transaction_id', params.transactionId);
    }

    const { data, error } = await query.maybeSingle();
    if (!error && data) {
      return { ...(data as BillingPayment), source: 'table' };
    }
  }

  // Buscar en ledger fallback si la tabla aún no existe o no tuvo match
  if (params.organizationId) {
    const { data: orgRaw } = await admin
      .from('organizations')
      .select('bank_info')
      .eq('id', params.organizationId)
      .single();
    const list: BillingPayment[] = (orgRaw as any)?.bank_info?.__saas_config?.pending_payments || [];
    const match = list.find(
      (p) =>
        (params.paymentId && p.khipu_payment_id === params.paymentId) ||
        (params.transactionId && p.transaction_id === params.transactionId)
    );
    return match ? { ...match, source: 'fallback' } : null;
  }

  const { data: allOrgs } = await admin.from('organizations').select('id, bank_info');
  for (const org of (allOrgs || []) as any[]) {
    const list: BillingPayment[] = org?.bank_info?.__saas_config?.pending_payments || [];
    const match = list.find(
      (p) =>
        (params.paymentId && p.khipu_payment_id === params.paymentId) ||
        (params.transactionId && p.transaction_id === params.transactionId)
    );
    if (match) {
      return { ...match, source: 'fallback' };
    }
  }

  return null;
}

function resolveAnnualAnchorPatch(
  org: Organization | null,
  paymentRow: Pick<BillingPayment, 'tier' | 'selected_modules' | 'amount_clp' | 'transaction_id'>,
  now: Date,
  nowIso: string,
  officialUfClp?: number | null
): {
  subscription_annual_anchor_at: string | null;
  subscription_uf_baseline: number | null;
  subscription_locked_price_clp: number | null;
} {
  if (paymentRow.tier === 'free') {
    return {
      subscription_annual_anchor_at: null,
      subscription_uf_baseline: null,
      subscription_locked_price_clp: null,
    };
  }

  const isAnnualPrepay = String(paymentRow.transaction_id || '').includes('-ANNUAL-');
  const existingAnchor = org?.subscription_annual_anchor_at;
  const existingBaseline = org?.subscription_uf_baseline;
  const existingLockedPrice = org?.subscription_locked_price_clp;
  const annualWindow = getAnnualRenewalWindow(existingAnchor, now);
  const hasValidBaseline = Boolean(existingBaseline && existingBaseline > 1);
  const isPlanOrModuleChange =
    !org ||
    !isSameSubscriptionSelection(
      org.subscription_tier,
      org.selected_modules,
      paymentRow.tier,
      paymentRow.selected_modules
    );
  const currentUf =
    officialUfClp && officialUfClp > 1 ? officialUfClp : DEFAULT_UF_BASELINE_CLP;

  if (
    isPlanOrModuleChange ||
    !annualWindow.hasAnchor ||
    annualWindow.isAnnualAdjustmentDue ||
    !hasValidBaseline
  ) {
    return {
      subscription_annual_anchor_at: nowIso,
      subscription_uf_baseline: currentUf,
      // En prepago anual (-15%) el monto pagado cubre 12 meses completos; no se guarda como tarifa mensual
      subscription_locked_price_clp: isAnnualPrepay ? null : paymentRow.amount_clp,
    };
  }

  return {
    subscription_annual_anchor_at: existingAnchor!,
    subscription_uf_baseline: existingBaseline!,
    subscription_locked_price_clp: isAnnualPrepay
      ? null
      : existingLockedPrice && existingLockedPrice > 0
      ? existingLockedPrice
      : paymentRow.amount_clp,
  };
}

/**
 * Reclama atómicamente una orden 'pending' (eliminando TOCTOU) y activa el plan mensual.
 */
export async function claimAndActivateBillingPayment(
  paymentRow: BillingPaymentRecord,
  rawWebhook?: unknown
): Promise<{ alreadyProcessed: boolean; periodEnd?: string }> {
  const admin = createAdminClient();
  const now = new Date();
  const isAnnualPrepay = String(paymentRow.transaction_id || '').includes('-ANNUAL-');
  const periodDays = isAnnualPrepay ? 365 : 30;
  const periodEnd = new Date(now.getTime() + periodDays * 24 * 60 * 60 * 1000).toISOString();
  const nowIso = now.toISOString();

  if (paymentRow.source === 'table') {
    const { data: claimed, error } = await admin
      .from('billing_payments')
      .update({
        status: 'paid',
        period_start: nowIso,
        period_end: periodEnd,
        paid_at: nowIso,
        ...(rawWebhook ? { raw_webhook: rawWebhook } : {}),
      } as any)
      .eq('id', paymentRow.id)
      .eq('status', 'pending')
      .select('id, tax_profile')
      .maybeSingle();

    if (error) {
      throw error;
    }
    if (!claimed) {
      return { alreadyProcessed: true };
    }

    const { data: orgRaw } = await admin
      .from('organizations')
      .select('*')
      .eq('id', paymentRow.organization_id)
      .single();
    const org = hydrateOrganizationSaas((orgRaw as Organization) || null);

    // Prevenir downgrade accidental por conciliación tardía de una orden antigua si ya existe una orden más reciente pagada
    const sameSelection = Boolean(
      org &&
        isSameSubscriptionSelection(
          org.subscription_tier,
          org.selected_modules,
          paymentRow.tier,
          paymentRow.selected_modules
        )
    );
    const existingEndMs = org?.current_period_end ? new Date(org.current_period_end).getTime() : 0;
    const effectivePeriodStartMs =
      sameSelection && existingEndMs > now.getTime() ? existingEndMs : now.getTime();
    const computedPeriodEnd = new Date(
      effectivePeriodStartMs + periodDays * 24 * 60 * 60 * 1000
    ).toISOString();

    const { getDailyFxRates } = await import('@/lib/fx-rates');
    const fxRates = await getDailyFxRates().catch(() => null);
    const annualPatch = resolveAnnualAnchorPatch(org, paymentRow, now, nowIso, fxRates?.ufClp);

    await updateOrganizationSaasConfig(paymentRow.organization_id, {
      subscription_tier: paymentRow.tier as SubscriptionTier,
      subscription_status: 'active',
      selected_modules: (paymentRow.selected_modules as ModuleKey[]) || [],
      current_period_start: nowIso,
      current_period_end: computedPeriodEnd,
      khipu_subscription_id: paymentRow.khipu_payment_id || null,
      ...annualPatch,
    });

    void recordKhipuBillingAccounting(
      {
        ...paymentRow,
        tax_profile: (claimed as any)?.tax_profile ?? paymentRow.tax_profile ?? null,
        status: 'paid',
        paid_at: nowIso,
      } as BillingPayment,
      org
    );

    return { alreadyProcessed: false, periodEnd: computedPeriodEnd };
  }

  // Fallback JSONB
  const { data: orgRaw } = await admin
    .from('organizations')
    .select('*')
    .eq('id', paymentRow.organization_id)
    .single();

  if (!orgRaw) {
    throw new Error('Organización no encontrada.');
  }

  const org = hydrateOrganizationSaas(orgRaw as Organization)!;
  const list = org.bank_info?.__saas_config?.pending_payments || [];
  const target = list.find((p) => p.transaction_id === paymentRow.transaction_id);
  if (!target || target.status !== 'pending') {
    return { alreadyProcessed: true };
  }

  const nextList = list.map((p) =>
    p.transaction_id === paymentRow.transaction_id
      ? { ...p, status: 'paid' as const, period_start: nowIso, period_end: periodEnd, paid_at: nowIso }
      : p
  );
  const annualPatch = resolveAnnualAnchorPatch(org, paymentRow, now, nowIso);

  await updateOrganizationSaasConfig(paymentRow.organization_id, {
    subscription_tier: paymentRow.tier as SubscriptionTier,
    subscription_status: 'active',
    selected_modules: (paymentRow.selected_modules as ModuleKey[]) || [],
    current_period_start: nowIso,
    current_period_end: periodEnd,
    khipu_subscription_id: paymentRow.khipu_payment_id || null,
    pending_payments: nextList,
    ...annualPatch,
  });

  return { alreadyProcessed: false, periodEnd };
}

export async function markBillingPaymentFailed(
  paymentRow: BillingPaymentRecord,
  rawWebhook?: unknown
): Promise<void> {
  const admin = createAdminClient();
  if (paymentRow.source === 'table') {
    await admin
      .from('billing_payments')
      .update({
        status: 'failed',
        ...(rawWebhook ? { raw_webhook: rawWebhook } : {}),
      } as any)
      .eq('id', paymentRow.id)
      .eq('status', 'pending');
    return;
  }

  const { data: orgRaw } = await admin
    .from('organizations')
    .select('*')
    .eq('id', paymentRow.organization_id)
    .single();
  if (!orgRaw) return;
  const org = hydrateOrganizationSaas(orgRaw as Organization)!;
  const list = org.bank_info?.__saas_config?.pending_payments || [];
  const nextList = list.map((p) =>
    p.transaction_id === paymentRow.transaction_id && p.status === 'pending'
      ? { ...p, status: 'failed' as const }
      : p
  );
  await updateOrganizationSaasConfig(paymentRow.organization_id, {
    pending_payments: nextList,
  });
}

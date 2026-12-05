import { DEFAULT_UF_RATE_CLP, DEFAULT_USD_RATE_CLP } from './constants';
import type { Organization } from '@/types/database';

/**
 * Helper puro seguro para cliente (sin imports de servidor) para hidratar
 * la configuración SaaS desde columnas nativas o desde bank_info.__saas_config.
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
    ai_calls_reset_at: org.ai_calls_reset_at ?? fallback?.ai_calls_reset_at,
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
    secondary_accounts:
      org.secondary_accounts !== undefined
        ? org.secondary_accounts
        : fallback?.secondary_accounts ?? org.bank_info?.secondary_accounts ?? [],
  };
}

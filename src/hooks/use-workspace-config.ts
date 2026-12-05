'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useUser } from './use-user';
import { useFxRates } from './use-fx-rates';
import {
  DEFAULT_ADDONS,
  DEFAULT_PLANS,
  isDuoProducciones,
  resolveOrgEntitlements,
} from '@/lib/entitlements';
import { brandingCapabilities } from '@/lib/plan-guards';
import { can as canRbac, hasGranularRbac, type Permission } from '@/lib/rbac';
import {
  getIndustryBlueprint,
  THEME_PRESETS,
  type IndustryTerminology,
} from '@/lib/industries';
import type { QuoteCurrency, SubscriptionAddon, SubscriptionPlan } from '@/types/database';

let cachedPlans: SubscriptionPlan[] | null = null;
let cachedAddons: SubscriptionAddon[] | null = null;

export function useWorkspaceConfig() {
  const { profile, organization, role, isOwner, isAdmin, isSuperAdmin, isDemo, loading } = useUser();
  const [plans, setPlans] = useState<SubscriptionPlan[]>(cachedPlans || DEFAULT_PLANS);
  const [addons, setAddons] = useState<SubscriptionAddon[]>(cachedAddons || DEFAULT_ADDONS);
  const [khipuReady, setKhipuReady] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/plans')
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        if (Array.isArray(data?.plans) && data.plans.length > 0) {
          cachedPlans = data.plans;
          setPlans(data.plans);
        }
        if (Array.isArray(data?.addons) && data.addons.length > 0) {
          cachedAddons = data.addons;
          setAddons(data.addons);
        }
        setKhipuReady(Boolean(data?.khipuReady));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const isDuoExempt = useMemo(() => isDuoProducciones(organization), [organization]);

  const entitlements = useMemo(
    () => resolveOrgEntitlements(organization, plans, addons),
    [organization, plans, addons]
  );

  const industry = useMemo(
    () => getIndustryBlueprint(entitlements.industryType),
    [entitlements.industryType]
  );

  const terms: IndustryTerminology = useMemo(() => {
    // DUO Producciones conserva su terminología original intacta
    if (isDuoExempt) {
      return getIndustryBlueprint('eventos_banqueteria').terminology;
    }
    const custom = organization?.custom_terminology || {};
    return {
      ...industry.terminology,
      ...(custom.projectSingular ? { projectSingular: custom.projectSingular, newProjectCta: `Nuevo ${custom.projectSingular}` } : {}),
      ...(custom.projectPlural ? { projectPlural: custom.projectPlural } : {}),
      ...(custom.clientLabel ? { clientLabel: custom.clientLabel } : {}),
      ...(custom.catalogLabel ? { catalogLabel: custom.catalogLabel } : {}),
      ...(custom.locationLabel ? { locationLabel: custom.locationLabel } : {}),
    };
  }, [industry, organization?.custom_terminology, isDuoExempt]);

  const theme = useMemo(
    () => THEME_PRESETS[entitlements.themePreset] || THEME_PRESETS.obsidian_gold,
    [entitlements.themePreset]
  );

  const brandingCaps = useMemo(() => brandingCapabilities(entitlements), [entitlements]);
  const granularRbacEnabled = useMemo(() => hasGranularRbac(entitlements), [entitlements]);
  const can = useCallback(
    (permission: Permission) => canRbac(profile, permission, entitlements),
    [profile, entitlements]
  );

  const {
    ufClp,
    usdClp,
    date: fxDate,
    source: fxSource,
    stale: fxStale,
    loading: fxLoading,
    refreshing: fxRefreshing,
    refresh: refreshDailyFx,
  } = useFxRates({
    fallbackUf: organization?.uf_rate_clp,
    fallbackUsd: organization?.usd_rate_clp,
  });

  const dailyFx = useMemo(
    () => ({
      ufClp,
      usdClp,
      date: fxDate,
      source: fxSource,
      stale: fxStale,
    }),
    [ufClp, usdClp, fxDate, fxSource, fxStale]
  );

  const effectiveCurrencyRates = useMemo(
    () => ({ uf: ufClp, usd: usdClp }),
    [ufClp, usdClp]
  );

  return {
    loading,
    profile,
    organization,
    role,
    isOwner,
    isAdmin,
    isSuperAdmin,
    isDemo,
    isDuoExempt,
    entitlements,
    industry,
    terms,
    theme,
    plans,
    addons,
    khipuReady,
    brandingCaps,
    hasGranularRbac: granularRbacEnabled,
    can,
    defaultCurrency: 'CLP' as QuoteCurrency,
    dailyFx,
    fxLoading,
    fxRefreshing,
    refreshDailyFx,
    effectiveCurrencyRates,
  };
}

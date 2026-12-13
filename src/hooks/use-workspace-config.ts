'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useUser } from './use-user';
import { useFxRates } from './use-fx-rates';
import { FIGURA_HQ_ORG_SLUG } from '@/lib/constants';
import { isLocalDemoModeClient } from '@/lib/supabase/local-demo-client';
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

const PLANS_SESSION_CACHE_KEY = 'figura_plans_catalog_v4';
const PLANS_SESSION_TTL_MS = 5 * 60 * 1000;

let cachedPlans: SubscriptionPlan[] | null = null;
let cachedAddons: SubscriptionAddon[] | null = null;
let cachedKhipuReady = false;
let inFlightPlansPromise: Promise<{
  plans: SubscriptionPlan[];
  addons: SubscriptionAddon[];
  khipuReady: boolean;
} | null> | null = null;

function readPlansSessionCache(): {
  plans: SubscriptionPlan[];
  addons: SubscriptionAddon[];
  khipuReady: boolean;
} | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(PLANS_SESSION_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      ts?: number;
      plans?: SubscriptionPlan[];
      addons?: SubscriptionAddon[];
      khipuReady?: boolean;
    };
    if (
      typeof parsed?.ts === 'number' &&
      Date.now() - parsed.ts < PLANS_SESSION_TTL_MS &&
      Array.isArray(parsed.plans) &&
      parsed.plans.length > 0 &&
      Array.isArray(parsed.addons) &&
      parsed.addons.length > 0
    ) {
      return {
        plans: parsed.plans,
        addons: parsed.addons,
        khipuReady: Boolean(parsed.khipuReady),
      };
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function writePlansSessionCache(payload: {
  plans: SubscriptionPlan[];
  addons: SubscriptionAddon[];
  khipuReady: boolean;
}): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(
      PLANS_SESSION_CACHE_KEY,
      JSON.stringify({ ...payload, ts: Date.now() })
    );
  } catch {
    // ignore storage errors
  }
}

function loadPlansAndAddonsOnce() {
  if (typeof window !== 'undefined' && isLocalDemoModeClient()) {
    return Promise.resolve({
      plans: DEFAULT_PLANS,
      addons: DEFAULT_ADDONS,
      khipuReady: false,
    });
  }
  if (cachedPlans && cachedAddons) {
    return Promise.resolve({
      plans: cachedPlans,
      addons: cachedAddons,
      khipuReady: cachedKhipuReady,
    });
  }
  const fromSession = readPlansSessionCache();
  if (fromSession) {
    cachedPlans = fromSession.plans;
    cachedAddons = fromSession.addons;
    cachedKhipuReady = fromSession.khipuReady;
    return Promise.resolve(fromSession);
  }
  if (!inFlightPlansPromise) {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 4000) : null;
    inFlightPlansPromise = fetch('/api/plans', controller ? { signal: controller.signal } : undefined)
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data?.plans) && data.plans.length > 0) {
          cachedPlans = data.plans;
        }
        if (Array.isArray(data?.addons) && data.addons.length > 0) {
          cachedAddons = data.addons;
        }
        cachedKhipuReady = Boolean(data?.khipuReady);
        const resolved = {
          plans: cachedPlans || DEFAULT_PLANS,
          addons: cachedAddons || DEFAULT_ADDONS,
          khipuReady: cachedKhipuReady,
        };
        if (cachedPlans && cachedAddons) {
          writePlansSessionCache(resolved);
        }
        return resolved;
      })
      .catch(() => null)
      .finally(() => {
        if (timer) clearTimeout(timer);
        inFlightPlansPromise = null;
      });
  }
  return inFlightPlansPromise;
}

export function useWorkspaceConfig() {
  const { profile, organization, role, isOwner, isAdmin, isSuperAdmin, isDemo, loading } = useUser();
  const [plans, setPlans] = useState<SubscriptionPlan[]>(cachedPlans || DEFAULT_PLANS);
  const [addons, setAddons] = useState<SubscriptionAddon[]>(cachedAddons || DEFAULT_ADDONS);
  const [khipuReady, setKhipuReady] = useState(cachedKhipuReady);

  useEffect(() => {
    if (isDemo) return;
    let active = true;
    loadPlansAndAddonsOnce().then((res) => {
      if (!active || !res) return;
      setPlans(res.plans);
      setAddons(res.addons);
      setKhipuReady(res.khipuReady);
    });
    return () => {
      active = false;
    };
  }, [isDemo]);

  const isDuoExempt = useMemo(() => isDuoProducciones(organization), [organization]);
  const isHqMode = useMemo(
    () => Boolean(isSuperAdmin && !isDemo && (!organization || organization.slug === FIGURA_HQ_ORG_SLUG)),
    [isSuperAdmin, isDemo, organization]
  );
  const isTenantInspectionMode = useMemo(
    () => Boolean(isSuperAdmin && !isDemo && organization && organization.slug !== FIGURA_HQ_ORG_SLUG),
    [isSuperAdmin, isDemo, organization]
  );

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
    isHqMode,
    isTenantInspectionMode,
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

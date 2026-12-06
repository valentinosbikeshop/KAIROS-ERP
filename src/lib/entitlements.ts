import { DEFAULT_UF_RATE_CLP, DUO_ORG_SLUG, FIGURA_HQ_ORG_SLUG } from './constants';
import type {
  ModuleKey,
  Organization,
  SubscriptionAddon,
  SubscriptionPlan,
  SubscriptionTier,
} from '@/types/database';
import type { ResolvedEntitlements } from '@/types';

export const SUBSCRIPTION_RENEWAL_RULE = 'CLP_FIXED_ANNUAL_UF_OBSERVADA' as const;
export const DEFAULT_UF_BASELINE_CLP = DEFAULT_UF_RATE_CLP;
export const ANNUAL_CYCLE_DAYS = 365;
export const ANNUAL_PREPAY_DISCOUNT_PCT = 15 as const;

export type BillingCycle = 'monthly' | 'annual';

export const ALL_MODULE_KEYS: ModuleKey[] = [
  'mod_unlimited_projects',
  'mod_pdf_quotes',
  'mod_transactions_sii',
  'mod_consolidation_retail',
  'mod_ai_suite',
  'mod_analytics_excel',
  'mod_team_branding',
];

export const DEFAULT_PLANS: SubscriptionPlan[] = [
  {
    id: 'free',
    name: 'Semilla',
    tagline: 'Para validar tu estructura inicial sin costo',
    description:
      'Organiza tus primeros presupuestos con cálculo neto/IVA SII automático. Ideal para probar la plataforma antes de escalar.',
    price_clp: 0,
    is_recommended: false,
    badge_text: 'Gratis',
    max_projects: 2,
    max_costs: 25,
    max_users: 1,
    ai_calls_limit: 0,
    included_modules: [],
    features: [
      'Hasta 2 proyectos activos en simultáneo',
      'Hasta 25 ítems o tarifas en catálogo maestro',
      '1 usuario administrador',
      'Cálculo automático Neto, IVA 19%, Exento y Margen real',
      'Resguardo histórico garantizado (nunca pierdes datos)',
    ],
    sort_order: 1,
    is_active: true,
    renewal_rule: SUBSCRIPTION_RENEWAL_RULE,
  },
  {
    id: 'essential',
    name: 'Operación Esencial',
    tagline: 'Cotizador PDF con tu Logo, consolidación, caja SII y Suite IA Inicial',
    description:
      'Pensado para empresas en marcha que necesitan emitir propuestas PDF con su logo y datos bancarios, Orden Operativa de terreno, agrupar partidas padre/hijo, controlar abonos/F29 e iniciar con IA y OCR. CLP fijo 12 meses con renovación anual según UF observada.',
    price_clp: 39990,
    is_recommended: false,
    badge_text: 'Inicial',
    max_projects: 20,
    max_costs: 150,
    max_users: 2,
    ai_calls_limit: 30,
    included_modules: [
      'mod_pdf_quotes',
      'mod_transactions_sii',
      'mod_consolidation_retail',
      'mod_ai_suite',
    ],
    features: [
      'Hasta 20 proyectos nuevos al mes y 150 tarifas',
      '2 usuarios + Cotizador PDF con tu Logo y datos bancarios',
      'Portal /q con Radar de lectura, WhatsApp B2B y Orden de Terreno PDF',
      'Consolidación padre/hijo, recetas y prorrateo por unidad',
      'Abonos, Gastos Reales SII, F29 y 30 consultas IA + OCR/mes',
    ],
    sort_order: 2,
    is_active: true,
    renewal_rule: SUBSCRIPTION_RENEWAL_RULE,
  },
  {
    id: 'growth',
    name: 'Crecimiento Inteligente IA',
    tagline: 'Ilimitado + IA Pro + OCR + Analítica P&L y Logo propio',
    description:
      'La opción más rentable: automatiza cotizaciones desde PDF/Excel/Fotos con IA, domina tu IVA F29 con conciliador bancario/RCV, luce tu logo y protege tu margen neto. CLP fijo 12 meses con renovación anual según UF observada.',
    price_clp: 79990,
    is_recommended: true,
    badge_text: 'Recomendado',
    max_projects: null,
    max_costs: null,
    max_users: 5,
    ai_calls_limit: 250,
    included_modules: [
      'mod_unlimited_projects',
      'mod_pdf_quotes',
      'mod_transactions_sii',
      'mod_consolidation_retail',
      'mod_ai_suite',
      'mod_analytics_excel',
    ],
    features: [
      'Proyectos y catálogo maestro ILIMITADOS',
      'Hasta 5 usuarios + Logo corporativo en Portal interactivo /q y PDF',
      'Suite IA Pro (250 consultas/mes): Chatbots CFO y Borradores + OCR',
      'Puente 1-clic Especialidad → Cotización y Memoria Comercial por Cliente',
      'Conciliador Cartola/RCV SII, Analítica P&L y Excel contable F29',
    ],
    sort_order: 3,
    is_active: true,
    renewal_rule: SUBSCRIPTION_RENEWAL_RULE,
  },
  {
    id: 'scale',
    name: 'Corporativo & Escala',
    tagline: 'Equipo ilimitado, RBAC, auditoría, Marca Blanca 100% y 800 IA',
    description:
      'Para productoras, constructoras, consultoras y operaciones consolidadas que exigen roles granulares, auditoría, aprobación de márgenes y Marca Blanca 100%. CLP fijo 12 meses con renovación anual según UF observada.',
    price_clp: 139990,
    is_recommended: false,
    badge_text: 'Enterprise',
    max_projects: null,
    max_costs: null,
    max_users: null,
    ai_calls_limit: 800,
    included_modules: [
      'mod_unlimited_projects',
      'mod_pdf_quotes',
      'mod_transactions_sii',
      'mod_consolidation_retail',
      'mod_ai_suite',
      'mod_analytics_excel',
      'mod_team_branding',
    ],
    features: [
      'Todo lo de Crecimiento Inteligente IA incluido',
      'Usuarios ILIMITADOS con roles granulares (RBAC) y auditoría',
      '800 consultas IA/mes con prioridad CFO y control de margen mínimo',
      'Marca Blanca 100% (sin huella FIGURA, pie legal y multi-cuenta)',
      'Gobernanza avanzada, centros de costo y soporte prioritario',
    ],
    sort_order: 4,
    is_active: true,
    renewal_rule: SUBSCRIPTION_RENEWAL_RULE,
  },
];

export const DEFAULT_ADDONS: SubscriptionAddon[] = [
  {
    id: 'base_custom',
    name: 'Plataforma Activa Base',
    description:
      'Acceso base al ERP personalizado para tu rubro: hasta 8 proyectos activos, 60 tarifas maestras y 1 usuario.',
    price_clp: 16990,
    category: 'base',
    ai_calls_bonus: 0,
    sort_order: 0,
    is_active: true,
    renewal_rule: SUBSCRIPTION_RENEWAL_RULE,
  },
  {
    id: 'mod_pdf_quotes',
    name: 'Cotizador PDF Ejecutivo & Portal Cliente',
    description:
      'Genera propuestas comerciales en PDF y enlaces de aprobación web (/q) con tus datos bancarios.',
    price_clp: 11990,
    category: 'module',
    ai_calls_bonus: 0,
    sort_order: 1,
    is_active: true,
    renewal_rule: SUBSCRIPTION_RENEWAL_RULE,
  },
  {
    id: 'mod_transactions_sii',
    name: 'Flujo de Caja, Abonos, Gastos Reales y F29',
    description:
      'Control de abonos de clientes, gastos reales rendidos, retención boletas 15,25% y cálculo automático F29.',
    price_clp: 11990,
    category: 'module',
    ai_calls_bonus: 0,
    sort_order: 2,
    is_active: true,
    renewal_rule: SUBSCRIPTION_RENEWAL_RULE,
  },
  {
    id: 'mod_consolidation_retail',
    name: 'Consolidación, Recetas y Modo Retail',
    description:
      'Agrupa ítems padre/hijo, escandallos y prorrateo unitario ocultando el desglose interno al cliente.',
    price_clp: 14990,
    category: 'module',
    ai_calls_bonus: 0,
    sort_order: 3,
    is_active: true,
    renewal_rule: SUBSCRIPTION_RENEWAL_RULE,
  },
  {
    id: 'mod_unlimited_projects',
    name: 'Proyectos y Catálogo Ilimitados',
    description:
      'Elimina los topes de proyectos activos y tarifas maestras en tu organización.',
    price_clp: 21990,
    category: 'module',
    ai_calls_bonus: 0,
    sort_order: 4,
    is_active: true,
    renewal_rule: SUBSCRIPTION_RENEWAL_RULE,
  },
  {
    id: 'mod_analytics_excel',
    name: 'Conciliador Cartola/RCV, Analítica P&L & Excel F29',
    description:
      'Cruce bancario/RCV SII, dashboards de rentabilidad neta mensual, distribución de costos y descarga de libro Excel + F29.',
    price_clp: 21990,
    category: 'module',
    ai_calls_bonus: 0,
    sort_order: 5,
    is_active: true,
    renewal_rule: SUBSCRIPTION_RENEWAL_RULE,
  },
  {
    id: 'mod_ai_suite',
    name: 'Suite IA + OCR Documental (180 créditos/mes)',
    description:
      'Asistente de borradores, desglose automático de costos, optimizador de márgenes, asesor CFO y OCR de PDF/Excel/Fotos.',
    price_clp: 29990,
    category: 'module',
    ai_calls_bonus: 180,
    sort_order: 6,
    is_active: true,
    renewal_rule: SUBSCRIPTION_RENEWAL_RULE,
  },
  {
    id: 'mod_team_branding',
    name: 'Equipo Multi-Usuario, RBAC & Marca Blanca 100%',
    description:
      'Habilita hasta 8 usuarios con roles, auditoría y documentos 100% Marca Blanca sin huella externa.',
    price_clp: 34990,
    category: 'module',
    ai_calls_bonus: 0,
    sort_order: 7,
    is_active: true,
    renewal_rule: SUBSCRIPTION_RENEWAL_RULE,
  },
];

export function calculateCustomPriceClp(
  selectedModules: ModuleKey[],
  addons: SubscriptionAddon[] = DEFAULT_ADDONS
): number {
  const baseAddon = addons.find((a) => a.id === 'base_custom');
  const basePrice = baseAddon?.price_clp ?? 16990;
  // Evita doble cobro si 'base_custom' llega accidentalmente en selectedModules
  const uniqueModules = Array.from(new Set(selectedModules)).filter(
    (modId) => (modId as string) !== 'base_custom'
  );
  const modulesTotal = uniqueModules.reduce((sum, modId) => {
    const addon = addons.find(
      (a) => a.id === modId && a.category === 'module' && a.is_active !== false
    );
    return sum + (addon?.price_clp ?? 0);
  }, 0);
  return basePrice + modulesTotal;
}

export function calculateEffectiveMonthlyPriceClp(
  monthlyPriceClp: number,
  billingCycle: BillingCycle = 'monthly'
): number {
  if (!Number.isFinite(monthlyPriceClp) || monthlyPriceClp <= 0) return 0;
  if (billingCycle === 'annual') {
    return Math.round(monthlyPriceClp * (1 - ANNUAL_PREPAY_DISCOUNT_PCT / 100));
  }
  return Math.round(monthlyPriceClp);
}

export function calculateAnnualTotalClp(monthlyPriceClp: number): number {
  if (!Number.isFinite(monthlyPriceClp) || monthlyPriceClp <= 0) return 0;
  return calculateEffectiveMonthlyPriceClp(monthlyPriceClp, 'annual') * 12;
}

export function calculateAnnualSavingsClp(monthlyPriceClp: number): number {
  if (!Number.isFinite(monthlyPriceClp) || monthlyPriceClp <= 0) return 0;
  return Math.max(0, Math.round(monthlyPriceClp) * 12 - calculateAnnualTotalClp(monthlyPriceClp));
}

export function calculateCheckoutAmountClp(
  tier: SubscriptionTier,
  selectedModules: ModuleKey[],
  plans: SubscriptionPlan[] = DEFAULT_PLANS,
  addons: SubscriptionAddon[] = DEFAULT_ADDONS,
  billingCycle: BillingCycle = 'monthly'
): number {
  const monthlyBase =
    tier === 'custom'
      ? calculateCustomPriceClp(selectedModules, addons)
      : plans.find((p) => p.id === tier)?.price_clp ?? 0;

  if (monthlyBase <= 0) return 0;
  if (billingCycle === 'annual') {
    return calculateAnnualTotalClp(monthlyBase);
  }
  return monthlyBase;
}

/**
 * Calcula el precio mensual en CLP al cumplirse la renovación anual según la variación
 * de la UF observada del Banco Central de Chile respecto de la UF base de contratación.
 * Durante los 12 meses de cada ciclo anual el valor en CLP permanece fijo.
 */
export function calculateAnnualUfRenewalClp(
  basePriceClp: number,
  baselineUf: number,
  renewalUf: number
): number {
  if (!Number.isFinite(basePriceClp) || basePriceClp <= 0) {
    return 0;
  }
  if (
    !Number.isFinite(baselineUf) ||
    baselineUf <= 0 ||
    !Number.isFinite(renewalUf) ||
    renewalUf <= 0
  ) {
    return Math.round(basePriceClp);
  }
  return Math.round(basePriceClp * (renewalUf / baselineUf));
}

export function normalizeSelectedModulesForTier(
  tier: SubscriptionTier | undefined | null,
  selectedModules?: ModuleKey[] | null
): ModuleKey[] {
  if (tier !== 'custom' || !Array.isArray(selectedModules)) {
    return [];
  }
  return Array.from(new Set(selectedModules))
    .filter((modId) => (modId as string) !== 'base_custom')
    .sort();
}

export function isSameSubscriptionSelection(
  currentTier: SubscriptionTier | undefined | null,
  currentModules: ModuleKey[] | undefined | null,
  targetTier: SubscriptionTier,
  targetModules: ModuleKey[] | undefined | null
): boolean {
  if (!currentTier || currentTier !== targetTier) {
    return false;
  }
  if (targetTier !== 'custom') {
    return true;
  }
  const a = normalizeSelectedModulesForTier(currentTier, currentModules);
  const b = normalizeSelectedModulesForTier(targetTier, targetModules);
  return a.length === b.length && a.every((mod, idx) => mod === b[idx]);
}

export function getAnnualRenewalWindow(
  anchorAt?: string | null,
  now: Date = new Date()
): {
  hasAnchor: boolean;
  anchorDate: string | null;
  nextAnnualAdjustmentAt: string | null;
  isAnnualAdjustmentDue: boolean;
  daysUntilAnnualAdjustment: number | null;
} {
  if (!anchorAt) {
    return {
      hasAnchor: false,
      anchorDate: null,
      nextAnnualAdjustmentAt: null,
      isAnnualAdjustmentDue: false,
      daysUntilAnnualAdjustment: null,
    };
  }

  const anchorMs = new Date(anchorAt).getTime();
  if (!Number.isFinite(anchorMs)) {
    return {
      hasAnchor: false,
      anchorDate: null,
      nextAnnualAdjustmentAt: null,
      isAnnualAdjustmentDue: false,
      daysUntilAnnualAdjustment: null,
    };
  }

  const effectiveNow = Number.isFinite(now.getTime()) ? now : new Date();
  const nextDate = new Date(anchorMs);
  const anchorUtcMonth = nextDate.getUTCMonth();
  nextDate.setUTCFullYear(nextDate.getUTCFullYear() + 1);
  if (nextDate.getUTCMonth() !== anchorUtcMonth) {
    nextDate.setUTCDate(0);
  }
  const nextMs = nextDate.getTime();
  const diffMs = nextMs - effectiveNow.getTime();
  const daysRemaining = Math.ceil(diffMs / (24 * 60 * 60 * 1000));

  return {
    hasAnchor: true,
    anchorDate: new Date(anchorMs).toISOString(),
    nextAnnualAdjustmentAt: nextDate.toISOString(),
    isAnnualAdjustmentDue: effectiveNow.getTime() >= nextMs,
    daysUntilAnnualAdjustment: Math.max(0, daysRemaining),
  };
}

export function buildModulesRecord(enabled: ModuleKey[]): Record<ModuleKey, boolean> {
  const set = new Set(enabled);
  return {
    mod_unlimited_projects: set.has('mod_unlimited_projects'),
    mod_pdf_quotes: set.has('mod_pdf_quotes'),
    mod_transactions_sii: set.has('mod_transactions_sii'),
    mod_consolidation_retail: set.has('mod_consolidation_retail'),
    mod_ai_suite: set.has('mod_ai_suite'),
    mod_analytics_excel: set.has('mod_analytics_excel'),
    mod_team_branding: set.has('mod_team_branding'),
  };
}

export function isFounderOrg(org?: Pick<Organization, 'slug'> | Partial<Organization> | null): boolean {
  if (!org) return false;
  return org.slug === DUO_ORG_SLUG;
}

export function isDuoProducciones(org?: Partial<Organization> | null): boolean {
  if (!org) return false;
  return (
    org.slug === FIGURA_HQ_ORG_SLUG ||
    org.slug === DUO_ORG_SLUG ||
    Boolean(org.is_exempt) ||
    Boolean(org.bank_info?.__saas_config?.is_exempt)
  );
}

/**
 * Resuelve los permisos efectivos de una organización aplicando:
 * 1) Exención total para DUO Producciones (y organizaciones con is_exempt=true).
 * 2) Cuotas de Sandbox para Demo.
 * 3) Soft-Lock automático si la suscripción pagada venció o está inactiva (nunca borra datos).
 */
export function resolveOrgEntitlements(
  org: Organization | null | undefined,
  plans: SubscriptionPlan[] = DEFAULT_PLANS,
  addons: SubscriptionAddon[] = DEFAULT_ADDONS
): ResolvedEntitlements {
  const saas = org?.bank_info?.__saas_config;
  const industryType = org?.industry_type || saas?.industry_type || 'eventos_banqueteria';
  const themePreset = org?.theme_preset || saas?.theme_preset || 'obsidian_gold';
  const operationMode = org?.operation_mode || saas?.operation_mode || 'project';
  const aiCallsUsed = org?.ai_calls_used ?? saas?.ai_calls_used ?? 0;

  // 1. DUO Producciones o empresa exenta: acceso total sin límites
  if (isDuoProducciones(org)) {
    return {
      tier: 'scale',
      effectiveTier: 'scale',
      status: 'active',
      isExempt: true,
      isDemo: false,
      isExpiredLock: false,
      maxProjects: null,
      maxCosts: null,
      maxUsers: null,
      aiCallsLimit: 999999,
      aiCallsUsed,
      aiCallsRemaining: 999999,
      modules: buildModulesRecord(ALL_MODULE_KEYS),
      currentPeriodEnd: null,
      industryType,
      themePreset,
      operationMode,
    };
  }

  // 2. Entorno Demo Sandbox: respeta el plan seleccionado para evaluar ('free' | 'essential' | 'growth' | 'scale')
  //    preservando topes seguros de sandbox (proyectos, catálogo progresivo por plan, 1 usuario y tope de IA demo).
  if (org?.is_demo) {
    const requestedTier = org.subscription_tier || saas?.subscription_tier;
    const validDemoTiers = ['free', 'essential', 'growth', 'scale'] as const;
    const demoTier: Exclude<SubscriptionTier, 'custom'> = validDemoTiers.includes(
      requestedTier as Exclude<SubscriptionTier, 'custom'>
    )
      ? (requestedTier as Exclude<SubscriptionTier, 'custom'>)
      : 'growth';

    const defaultDemoPlan =
      DEFAULT_PLANS.find((p) => p.id === demoTier) || DEFAULT_PLANS[2];
    const dbDemoPlan = plans.find((p) => p.id === demoTier);
    const demoPlan = dbDemoPlan || defaultDemoPlan;
    const demoModules =
      demoTier === 'free'
        ? dbDemoPlan?.included_modules || defaultDemoPlan.included_modules
        : Array.from(
            new Set([
              ...(dbDemoPlan?.included_modules || []),
              ...defaultDemoPlan.included_modules,
            ])
          );

    const sandboxMaxProjects = org.max_demo_events ?? 10;
    const baseSandboxCosts = org.max_demo_costs ?? 25;
    // Asegura progresión real de catálogo al subir de Semilla (25) a Esencial (60) o Crecimiento/Escala (120),
    // respetando topes explícitos <= 0 (ej. max_demo_costs: 0).
    const sandboxMaxCosts =
      baseSandboxCosts <= 0
        ? 0
        : demoTier === 'free'
        ? baseSandboxCosts
        : demoTier === 'essential'
        ? Math.max(baseSandboxCosts, 60)
        : Math.max(baseSandboxCosts, 120);
    const effectiveAiLimit =
      demoTier === 'free'
        ? 0
        : Math.max(demoPlan.ai_calls_limit || 0, defaultDemoPlan.ai_calls_limit);
    const demoAiCap = Math.min(effectiveAiLimit, 30);

    return {
      tier: demoTier,
      effectiveTier: demoTier,
      status: 'active',
      isExempt: false,
      isDemo: true,
      isExpiredLock: false,
      maxProjects:
        demoPlan.max_projects === null
          ? sandboxMaxProjects
          : Math.min(demoPlan.max_projects, sandboxMaxProjects),
      maxCosts:
        demoPlan.max_costs === null
          ? sandboxMaxCosts
          : Math.min(demoPlan.max_costs, sandboxMaxCosts),
      maxUsers: 1,
      aiCallsLimit: demoAiCap,
      aiCallsUsed,
      aiCallsRemaining: Math.max(0, demoAiCap - aiCallsUsed),
      modules: buildModulesRecord(demoModules),
      currentPeriodEnd: null,
      industryType,
      themePreset,
      operationMode,
    };
  }

  const tier: SubscriptionTier = org?.subscription_tier || saas?.subscription_tier || 'free';
  const status = org?.subscription_status || saas?.subscription_status || 'active';
  const currentPeriodEnd = org?.current_period_end ?? saas?.current_period_end ?? null;
  const selectedModules: ModuleKey[] = org?.selected_modules || saas?.selected_modules || [];

  // Verificar si un plan de pago está vencido, sin fecha de término o impago -> Soft-Lock a 'free'
  const isPaidTier = tier !== 'free';
  const periodEndMs = currentPeriodEnd ? new Date(currentPeriodEnd).getTime() : NaN;
  const isPeriodExpired =
    isPaidTier &&
    (!currentPeriodEnd || Number.isNaN(periodEndMs) || periodEndMs < Date.now());
  const isExpiredLock = isPaidTier && (status !== 'active' || isPeriodExpired);

  const effectiveTier: SubscriptionTier = isExpiredLock ? 'free' : tier;

  if (effectiveTier === 'custom') {
    const mods = buildModulesRecord(selectedModules);
    const aiAddon = addons.find((a) => a.id === 'mod_ai_suite');
    const aiLimit =
      mods.mod_ai_suite && aiAddon?.is_active !== false
        ? aiAddon?.ai_calls_bonus ?? 180
        : 0;
    return {
      tier,
      effectiveTier,
      status: isExpiredLock ? 'past_due' : status,
      isExempt: false,
      isDemo: false,
      isExpiredLock,
      maxProjects: mods.mod_unlimited_projects ? null : 8,
      maxCosts: mods.mod_unlimited_projects ? null : 60,
      maxUsers: mods.mod_team_branding ? 8 : 1,
      aiCallsLimit: aiLimit,
      aiCallsUsed,
      aiCallsRemaining: Math.max(0, aiLimit - aiCallsUsed),
      modules: mods,
      currentPeriodEnd,
      industryType,
      themePreset,
      operationMode,
    };
  }

  const defaultPlan =
    DEFAULT_PLANS.find((p) => p.id === effectiveTier) || DEFAULT_PLANS[0];
  const dbPlan = plans.find((p) => p.id === effectiveTier);
  const plan = dbPlan || defaultPlan;
  const resolvedModules =
    effectiveTier === 'free'
      ? dbPlan?.included_modules || defaultPlan.included_modules
      : Array.from(
          new Set([
            ...(dbPlan?.included_modules || []),
            ...defaultPlan.included_modules,
          ])
        );
  const resolvedAiLimit =
    effectiveTier === 'free'
      ? plan.ai_calls_limit
      : Math.max(plan.ai_calls_limit || 0, defaultPlan.ai_calls_limit);
  const mods = buildModulesRecord(resolvedModules);

  return {
    tier,
    effectiveTier,
    status: isExpiredLock ? 'past_due' : status,
    isExempt: false,
    isDemo: false,
    isExpiredLock,
    maxProjects: plan.max_projects,
    maxCosts: plan.max_costs,
    maxUsers: plan.max_users,
    aiCallsLimit: resolvedAiLimit,
    aiCallsUsed,
    aiCallsRemaining: Math.max(0, resolvedAiLimit - aiCallsUsed),
    modules: mods,
    currentPeriodEnd,
    industryType,
    themePreset,
    operationMode,
  };
}

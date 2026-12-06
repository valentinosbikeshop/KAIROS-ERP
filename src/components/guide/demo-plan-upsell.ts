import { DEFAULT_PLANS } from '@/lib/entitlements';
import type { DemoPlanTier } from '@/lib/supabase/local-demo-client';
import type { SubscriptionPlan, SubscriptionTier } from '@/types/database';

export interface DemoPlanGapFeature {
  title: string;
  requiredTier: DemoPlanTier;
  requiredPlanName: string;
  targetSelector?: string;
}

export interface SectionPlanGapSummary {
  sectionKey: 'dashboard' | 'costs' | 'events' | 'event-detail' | 'treasury' | 'analytics';
  currentTier: DemoPlanTier;
  currentPlanName: string;
  isTopPlan: boolean;
  nextTier: DemoPlanTier | null;
  nextPlanName: string | null;
  nextPlanPriceClp: number | null;
  missingFeatures: DemoPlanGapFeature[];
  upgradeBenefits: string[];
  targetSelectors: string[];
}

function normalizeTier(tier: SubscriptionTier): DemoPlanTier {
  if (tier === 'free' || tier === 'essential' || tier === 'growth' || tier === 'scale') {
    return tier;
  }
  return 'growth';
}

function resolveSectionKey(
  pathname: string
): SectionPlanGapSummary['sectionKey'] {
  if (pathname.startsWith('/costs')) return 'costs';
  if (pathname.startsWith('/treasury')) return 'treasury';
  if (pathname.startsWith('/analytics')) return 'analytics';
  if (
    pathname.startsWith('/events/') &&
    !pathname.startsWith('/events/new') &&
    !pathname.startsWith('/events/trash')
  ) {
    return 'event-detail';
  }
  if (pathname.startsWith('/events')) return 'events';
  return 'dashboard';
}

const NEXT_TIER_MAP: Record<DemoPlanTier, DemoPlanTier | null> = {
  free: 'essential',
  essential: 'growth',
  growth: 'scale',
  scale: null,
};

export function getSectionPlanGapSummary(
  pathname: string,
  currentTier: SubscriptionTier,
  plans: SubscriptionPlan[] = DEFAULT_PLANS
): SectionPlanGapSummary {
  const catalog = plans.length > 0 ? plans : DEFAULT_PLANS;
  const tier = normalizeTier(currentTier);
  const sectionKey = resolveSectionKey(pathname || '/dashboard');
  const nextTier = NEXT_TIER_MAP[tier];

  const getPlan = (id: DemoPlanTier) =>
    catalog.find((p) => p.id === id) || DEFAULT_PLANS.find((p) => p.id === id)!;

  const currentPlan = getPlan(tier);
  const nextPlan = nextTier ? getPlan(nextTier) : null;
  const essentialName = getPlan('essential').name;
  const growthName = getPlan('growth').name;
  const scaleName = getPlan('scale').name;

  if (tier === 'scale') {
    return {
      sectionKey,
      currentTier: tier,
      currentPlanName: currentPlan.name,
      isTopPlan: true,
      nextTier: null,
      nextPlanName: null,
      nextPlanPriceClp: null,
      missingFeatures: [],
      upgradeBenefits: [],
      targetSelectors: [],
    };
  }

  let missingFeatures: DemoPlanGapFeature[] = [];
  let upgradeBenefits: string[] = [];

  if (sectionKey === 'dashboard') {
    if (tier === 'free') {
      missingFeatures = [
        {
          title: 'Tesorería, flujo 30/60/90d y proyección F29 SII completa',
          requiredTier: 'essential',
          requiredPlanName: essentialName,
          targetSelector: '[data-tour-id="quick-invoice-btn"]',
        },
        {
          title: 'Analítica P&L histórica y libro Excel F29 descargable',
          requiredTier: 'growth',
          requiredPlanName: growthName,
          targetSelector: '[data-tour-id="dashboard-quick-actions"]',
        },
        {
          title: 'Cotizador PDF comercial, Portal /q y 30 créditos IA/OCR',
          requiredTier: 'essential',
          requiredPlanName: essentialName,
          targetSelector: '[data-tour-id="simulate-action-btn"]',
        },
      ];
      upgradeBenefits = [
        'Sube de 2 proyectos activos a 20/mes con Cotizador PDF y Portal /q',
        'Activa Tesorería, F29, Consolidación Padre/Hijo y 30 créditos IA/mes',
      ];
    } else if (tier === 'essential') {
      missingFeatures = [
        {
          title: 'Analítica P&L consolidada y exportación Excel contable F29',
          requiredTier: 'growth',
          requiredPlanName: growthName,
          targetSelector: '[data-tour-id="dashboard-quick-actions"]',
        },
        {
          title: 'Logo propio en PDF/Portal y proyectos + catálogo ilimitados',
          requiredTier: 'growth',
          requiredPlanName: growthName,
        },
        {
          title: '250 créditos IA/OCR mensuales (vs 30 en Esencial)',
          requiredTier: 'growth',
          requiredPlanName: growthName,
        },
      ];
      upgradeBenefits = [
        'Desbloquea Analítica P&L completa, libro Excel F29 y Logo propio en PDF',
        'Elimina topes mensuales de proyectos/tarifas y multiplica a 250 IA/mes',
      ];
    } else {
      missingFeatures = [
        {
          title: 'Roles RBAC granulares por área y piso de margen protegido',
          requiredTier: 'scale',
          requiredPlanName: scaleName,
        },
        {
          title: 'Bitácora de auditoría inmutable y Marca Blanca 100% sin huella',
          requiredTier: 'scale',
          requiredPlanName: scaleName,
        },
      ];
      upgradeBenefits = [
        'Usuarios ilimitados con RBAC por área y aprobación gerencial de margen',
        'Marca Blanca 100% en PDF/Portal y 800 créditos IA CFO',
      ];
    }
  } else if (sectionKey === 'costs') {
    if (tier === 'free') {
      missingFeatures = [
        {
          title: 'Catálogo ampliado (hasta 150 en Esencial o ilimitado en Crecimiento IA)',
          requiredTier: 'essential',
          requiredPlanName: essentialName,
          targetSelector: '[data-tour-id="costs-actions"]',
        },
        {
          title: 'Lectura IA/OCR de listas de proveedores y facturas',
          requiredTier: 'essential',
          requiredPlanName: essentialName,
          targetSelector: '[data-tour-id="costs-actions"]',
        },
      ];
      upgradeBenefits = [
        'Amplía tu catálogo de 25 a 150 tarifas y activa 30 créditos IA/OCR',
        'Habilita consolidación de insumos y cálculo avanzado de IVA Crédito',
      ];
    } else if (tier === 'essential') {
      missingFeatures = [
        {
          title: 'Catálogo maestro de tarifas 100% ilimitado',
          requiredTier: 'growth',
          requiredPlanName: growthName,
          targetSelector: '[data-tour-id="costs-actions"]',
        },
        {
          title: '250 créditos IA/OCR mensuales y exportación contable en Excel',
          requiredTier: 'growth',
          requiredPlanName: growthName,
          targetSelector: '[data-tour-id="costs-kpis"]',
        },
      ];
      upgradeBenefits = [
        'Elimina el límite de 150 tarifas del maestro de costos',
        'Sube a 250 créditos IA/OCR para importar proveedores en segundos',
      ];
    } else {
      missingFeatures = [
        {
          title: 'Control de edición de tarifas por rol RBAC y bitácora de cambios',
          requiredTier: 'scale',
          requiredPlanName: scaleName,
          targetSelector: '[data-tour-id="costs-table"]',
        },
      ];
      upgradeBenefits = [
        'Protege costos base frente a vendedores con permisos RBAC granulares',
        'Auditoría completa de modificaciones de precios y márgenes',
      ];
    }
  } else if (sectionKey === 'events') {
    if (tier === 'free') {
      missingFeatures = [
        {
          title: 'Tope de 2 proyectos activos (sube a 20/mes en Esencial)',
          requiredTier: 'essential',
          requiredPlanName: essentialName,
          targetSelector: '[data-tour-id="events-new-btn"]',
        },
        {
          title: 'Cotizador PDF comercial, Portal /q y consolidación Padre/Hijo',
          requiredTier: 'essential',
          requiredPlanName: essentialName,
          targetSelector: '[data-tour-id="events-grid"]',
        },
      ];
      upgradeBenefits = [
        'Crea hasta 20 proyectos/mes y envía cotizaciones PDF + Portal /q',
        'Activa consolidación Padre/Hijo, datos bancarios y 30 IA/mes',
      ];
    } else if (tier === 'essential') {
      missingFeatures = [
        {
          title: 'Proyectos ilimitados sin tope mensual',
          requiredTier: 'growth',
          requiredPlanName: growthName,
          targetSelector: '[data-tour-id="events-new-btn"]',
        },
        {
          title: 'Logo propio en Portal /q y aprendizaje de estilo con 250 IA',
          requiredTier: 'growth',
          requiredPlanName: growthName,
        },
      ];
      upgradeBenefits = [
        'Opera proyectos y cotizaciones ilimitadas cada mes',
        'Inserta tu logotipo propio en Portal /q y activa 250 IA/OCR + RCV',
      ];
    } else {
      missingFeatures = [
        {
          title: 'Aprobación gerencial de margen mínimo y Marca Blanca 100%',
          requiredTier: 'scale',
          requiredPlanName: scaleName,
          targetSelector: '[data-tour-id="events-grid"]',
        },
      ];
      upgradeBenefits = [
        'Bloquea envíos bajo margen mínimo sin autorización de gerencia',
        'Equipos ilimitados por proyecto y PDFs sin huella FIGURA',
      ];
    }
  } else if (sectionKey === 'event-detail') {
    if (tier === 'free') {
      missingFeatures = [
        {
          title: 'Asistente IA de Costos y lectura OCR de PDF/Excel/Fotos',
          requiredTier: 'essential',
          requiredPlanName: essentialName,
          targetSelector: '[data-tour-id="feature-lock-card"]',
        },
        {
          title: 'Cotizador PDF comercial, Portal /q y datos bancarios de transferencia',
          requiredTier: 'essential',
          requiredPlanName: essentialName,
          targetSelector: '[data-tour-id="event-pdf-actions"]',
        },
        {
          title: 'Registro de abonos, gastos reales y proyección F29 por proyecto',
          requiredTier: 'essential',
          requiredPlanName: essentialName,
          targetSelector: '[data-tour-id="event-tabs"]',
        },
      ];
      upgradeBenefits = [
        'Desbloquea el Asistente IA/OCR en Borrador y el Cotizador PDF + Portal /q',
        'Registra abonos, gastos reales con factura/boleta y consolidación Padre/Hijo',
      ];
    } else if (tier === 'essential') {
      missingFeatures = [
        {
          title: 'Logo propio de empresa en enlace interactivo Portal /q',
          requiredTier: 'growth',
          requiredPlanName: growthName,
          targetSelector: '[data-tour-id="event-pdf-actions"]',
        },
        {
          title: '250 créditos IA/OCR mensuales y optimización avanzada de margen',
          requiredTier: 'growth',
          requiredPlanName: growthName,
          targetSelector: '[data-tour-id="event-ai-assistant"]',
        },
      ];
      upgradeBenefits = [
        'Luce el logotipo oficial de tu empresa también en el Portal interactivo /q',
        'Multiplica de 30 a 250 créditos IA/OCR y activa Analítica P&L + Excel F29',
      ];
    } else {
      missingFeatures = [
        {
          title: 'Marca Blanca 100%, pie legal editable y múltiples cuentas bancarias',
          requiredTier: 'scale',
          requiredPlanName: scaleName,
          targetSelector: '[data-tour-id="event-pdf-actions"]',
        },
        {
          title: 'Bloqueo por piso de margen y auditoría por usuario',
          requiredTier: 'scale',
          requiredPlanName: scaleName,
        },
      ];
      upgradeBenefits = [
        'Elimina la marca FIGURA en PDF/Portal y agrega cuentas secundarias/USD',
        'Gobernanza RBAC y aprobación de márgenes para equipos comerciales',
      ];
    }
  } else if (sectionKey === 'treasury') {
    if (tier === 'free') {
      missingFeatures = [
        {
          title: 'Módulo de Tesorería, Flujo 30/60/90d, Cartola RCV y F29 SII',
          requiredTier: 'essential',
          requiredPlanName: essentialName,
          targetSelector: '[data-tour-id="feature-lock-card"]',
        },
        {
          title: 'Exportación Excel F29 y Libro Contable para tu contador',
          requiredTier: 'growth',
          requiredPlanName: growthName,
        },
      ];
      upgradeBenefits = [
        'Activa Tesorería 30/60/90d, conciliación Cartola/RCV SII y proyección F29',
        'Centraliza cuentas por cobrar y topes de agenda multi-proyecto',
      ];
    } else if (tier === 'essential') {
      missingFeatures = [
        {
          title: 'Descarga directa de Excel F29 y Libro Contable por período',
          requiredTier: 'growth',
          requiredPlanName: growthName,
          targetSelector: '[data-tour-id="treasury-f29-excel"]',
        },
        {
          title: '250 créditos IA para conciliación y análisis tributario',
          requiredTier: 'growth',
          requiredPlanName: growthName,
        },
      ];
      upgradeBenefits = [
        'Descarga en 1 clic el Excel F29 + Cuentas por Cobrar para tu contador',
        'Activa Analítica P&L completa y proyectos/tarifas ilimitadas',
      ];
    } else {
      missingFeatures = [
        {
          title: 'Acceso segmentado para Contador/Finanzas (RBAC) y bitácora SII',
          requiredTier: 'scale',
          requiredPlanName: scaleName,
          targetSelector: '[data-tour-id="treasury-f29"]',
        },
      ];
      upgradeBenefits = [
        'Habilita usuario Contador dedicado sin exponer datos comerciales',
        'Auditoría financiera completa y soporte para múltiples cuentas bancarias',
      ];
    }
  } else {
    // analytics
    if (tier === 'free' || tier === 'essential') {
      missingFeatures = [
        {
          title: 'Analítica P&L consolidada y Libro Contable Excel F29',
          requiredTier: 'growth',
          requiredPlanName: growthName,
          targetSelector: '[data-tour-id="feature-lock-card"]',
        },
        {
          title: 'Comparativa mensual de crecimiento, estacionalidad y centros de costo',
          requiredTier: 'growth',
          requiredPlanName: growthName,
        },
      ];
      upgradeBenefits = [
        'Desbloquea P&L neto ex-IVA, centros de costo y exportación Excel F29',
        'Incluye Logo propio en PDF, proyectos ilimitados y 250 créditos IA/mes',
      ];
    } else {
      missingFeatures = [
        {
          title: 'Reportes ejecutivos multi-equipo, RBAC y Marca Blanca 100%',
          requiredTier: 'scale',
          requiredPlanName: scaleName,
          targetSelector: '[data-tour-id="analytics-controls"]',
        },
      ];
      upgradeBenefits = [
        'Separa visibilidad de márgenes por rol y audita toda la operación',
        '800 créditos IA mensuales con motor CFO corporativo',
      ];
    }
  }

  const targetSelectors = Array.from(
    new Set(
      missingFeatures
        .map((m) => m.targetSelector)
        .filter((s): s is string => Boolean(s))
    )
  );

  return {
    sectionKey,
    currentTier: tier,
    currentPlanName: currentPlan.name,
    isTopPlan: false,
    nextTier,
    nextPlanName: nextPlan?.name ?? null,
    nextPlanPriceClp: nextPlan?.price_clp ?? null,
    missingFeatures,
    upgradeBenefits,
    targetSelectors,
  };
}

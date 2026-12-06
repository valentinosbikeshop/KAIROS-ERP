'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useWorkspaceConfig } from '@/hooks/use-workspace-config';
import { canUseAnalytics, canUseTreasury } from '@/lib/plan-guards';

export type TourPlacement = 'top' | 'bottom' | 'left' | 'right';

export interface TourStep {
  id: string;
  targetSelector: string;
  title: string;
  message: string;
  placement: TourPlacement;
  requireAction?: boolean;
  actionLabel?: string;
  isDemoSetupStep?: boolean;
}

export interface NextSectionLink {
  href: string;
  label: string;
}

export const FIGURA_TOUR_STORAGE_KEY = 'figura_tour_completed';

interface FiguraTourContextValue {
  isActive: boolean;
  currentStepIndex: number;
  steps: TourStep[];
  isCompleted: boolean;
  isCelebrating: boolean;
  currentStep: TourStep | null;
  sectionLabel: string;
  nextSection: NextSectionLink | null;
  skipTour: () => void;
  nextStep: () => void;
  prevStep: () => void;
  restartTour: () => void;
  finishCelebration: () => void;
  goToNextSection: () => void;
  centerCurrentTarget: () => void;
}

const FiguraTourContext = createContext<FiguraTourContextValue | null>(null);

export function FiguraTourProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { industry, terms, entitlements, isDemo, isHqMode } = useWorkspaceConfig();
  const isGuideSuppressed =
    isHqMode ||
    pathname.startsWith('/saas-hq') ||
    pathname.startsWith('/governance') ||
    pathname.startsWith('/security');

  const [isActive, setIsActive] = useState(false);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [isCompleted, setIsCompleted] = useState(false);
  const [isCelebrating, setIsCelebrating] = useState(false);
  const hasAutoStarted = useRef(false);

  const { steps, sectionLabel, nextSection } = useMemo<{
    steps: TourStep[];
    sectionLabel: string;
    nextSection: NextSectionLink | null;
  }>(() => {
    const indName = industry.shortName;
    const projPlural = terms.projectPlural;
    const projSingular = terms.projectSingular;
    const catalogLabel = terms.catalogLabel;
    const treasuryLocked = !canUseTreasury(entitlements);
    const analyticsLocked = !canUseAnalytics(entitlements);

    if (pathname.startsWith('/costs')) {
      return {
        sectionLabel: catalogLabel,
        nextSection: { href: '/events', label: `Explorar ${projPlural}` },
        steps: [
          {
            id: 'costs-kpis',
            targetSelector: '[data-tour-id="costs-kpis"]',
            title: `Radiografía Tributaria de ${catalogLabel}`,
            message: `Visualice al instante cuántas tarifas recuperan 19% de IVA Crédito (Facturas) versus Boletas de Honorarios y su margen promedio en ${indName}.`,
            placement: 'bottom',
          },
          {
            id: 'costs-actions',
            targetSelector: '[data-tour-id="costs-actions"]',
            title: 'Plantillas Listas y Tarifas Propias',
            message: `Cargue plantillas especializadas de ${indName} o agregue nuevos servicios y cuadrillas con cálculo automático de retención.`,
            placement: 'bottom',
          },
          {
            id: 'costs-table',
            targetSelector: '[data-tour-id="costs-table"]',
            title: 'Edición de Márgenes en Tiempo Real',
            message: 'Edite cualquier tarifa: FIGURA recalcula automáticamente el valor neto, IVA 19% y utilidad neta antes de que usted envíe una cotización.',
            placement: 'top',
          },
        ],
      };
    }

    if (
      pathname.startsWith('/events/') &&
      !pathname.startsWith('/events/new') &&
      !pathname.startsWith('/events/trash')
    ) {
      return {
        sectionLabel: `Ficha de ${projSingular}`,
        nextSection: { href: '/treasury', label: 'Explorar Tesorería & F29' },
        steps: [
          {
            id: 'event-tabs',
            targetSelector: '[data-tour-id="event-tabs"]',
            title: 'Flujo Completo en 4 Pestañas',
            message: `Pase desde el Borrador de Costos (con IA y OCR) al Presupuesto Oficial, y controle Abonos vs. Gastos Reales en Finanzas.`,
            placement: 'bottom',
          },
          {
            id: 'event-pdf-actions',
            targetSelector: '[data-tour-id="event-pdf-actions"]',
            title: 'Cotización PDF, Portal /q y Cierre Ejecutivo',
            message: 'Genere propuestas comerciales en PDF y enlaces interactivos /q para su cliente, protegiendo su rentabilidad desde el primer contacto.',
            placement: 'bottom',
          },
        ],
      };
    }

    if (pathname.startsWith('/events')) {
      return {
        sectionLabel: projPlural,
        nextSection: { href: '/treasury', label: 'Explorar Tesorería & F29' },
        steps: [
          {
            id: 'events-new-btn',
            targetSelector: '[data-tour-id="events-new-btn"]',
            title: `${terms.newProjectCta} o Cotización Express`,
            message: `Cree un nuevo ${projSingular.toLowerCase()} desde cero o use las plantillas Express de ${indName} para cotizar en menos de 2 minutos.`,
            placement: 'bottom',
          },
          {
            id: 'events-filters',
            targetSelector: '[data-tour-id="events-filters"]',
            title: 'Filtros por Estado Operativo',
            message: 'Filtre rápidamente entre cotizaciones en Planificación, Aprobadas en ejecución o Cerradas para auditoría.',
            placement: 'bottom',
          },
          {
            id: 'events-grid',
            targetSelector: '[data-tour-id="events-grid"]',
            title: 'Duplica Cotizaciones en 1 Clic',
            message: `Use el ícono de copiar en cualquier tarjeta para clonar un ${projSingular.toLowerCase()} exitoso con todas sus partidas en segundos.`,
            placement: 'top',
          },
        ],
      };
    }

    if (pathname.startsWith('/treasury')) {
      return {
        sectionLabel: 'Tesorería & F29',
        nextSection: { href: '/analytics', label: `Ver ${terms.analyticsLabel}` },
        steps: treasuryLocked
          ? [
              {
                id: 'treasury-locked',
                targetSelector: '[data-tour-id="feature-lock-card"]',
                title: 'Tesorería, Flujo 30/60/90d y F29',
                message:
                  'Este módulo se desbloquea desde Operación Esencial. Puede cambiar de plan aquí mismo para probarlo en vivo o avanzar al siguiente módulo.',
                placement: 'bottom',
              },
            ]
          : [
              {
                id: 'treasury-kpis',
                targetSelector: '[data-tour-id="treasury-kpis"]',
                title: 'Cuentas por Cobrar, Caja Real y F29',
                message:
                  'Monitoree saldo confirmado por cobrar, caja neta realizada y proyección mensual del Formulario 29 del SII en un solo vistazo.',
                placement: 'bottom',
              },
              {
                id: 'treasury-tabs',
                targetSelector: '[data-tour-id="treasury-tabs"]',
                title: 'Flujo 30/60/90d, Cartola RCV y Agenda',
                message:
                  'Alterne entre flujo de caja proyectado, conciliación de cartola bancaria / RCV SII y detector de topes de fecha.',
                placement: 'bottom',
              },
              {
                id: 'treasury-f29',
                targetSelector: '[data-tour-id="treasury-f29"]',
                title: 'Consolidado SII F29 Global',
                message:
                  'Revise IVA Débito, IVA Crédito y retención 15,25% de honorarios por mes; desde Crecimiento IA descargue el Excel F29 listo para su contador.',
                placement: 'top',
              },
            ],
      };
    }

    if (pathname.startsWith('/analytics')) {
      return {
        sectionLabel: terms.analyticsLabel,
        nextSection: { href: '/dashboard', label: 'Volver al Dashboard' },
        steps: analyticsLocked
          ? [
              {
                id: 'analytics-locked',
                targetSelector: '[data-tour-id="feature-lock-card"]',
                title: `${terms.analyticsLabel} & Excel F29`,
                message:
                  'La analítica P&L consolidada y el libro contable en Excel se desbloquean desde el Plan Crecimiento Inteligente IA. Pruebe el plan para verla en acción.',
                placement: 'bottom',
              },
            ]
          : [
              {
                id: 'analytics-controls',
                targetSelector: '[data-tour-id="analytics-controls"]',
                title: 'Filtros de Período y Excel Contable',
                message: 'Filtre por año o mes y descargue el libro contable en Excel con desglose de ventas, costos e IVA Débito para su contador.',
                placement: 'bottom',
              },
              {
                id: 'analytics-kpis',
                targetSelector: '[data-tour-id="analytics-kpis"]',
                title: 'Indicadores P&L Consolidados',
                message: `Monitoree ingresos brutos, facturación neta, utilidad real y margen promedio frente a la meta de ${industry.targetMarginPct}% de ${indName}.`,
                placement: 'bottom',
              },
              {
                id: 'analytics-charts',
                targetSelector: '[data-tour-id="analytics-charts"]',
                title: 'Crecimiento, Caídas y Centros de Costo',
                message: 'Detecte meses peak, bajas estacionales y qué categorías consumen mayor presupuesto en su empresa.',
                placement: 'top',
              },
            ],
      };
    }

    if (pathname.startsWith('/especialidad')) {
      return {
        sectionLabel: 'Sección de Especialidad',
        nextSection: { href: '/dashboard', label: 'Volver al Dashboard' },
        steps: [
          {
            id: 'especialidad-header',
            targetSelector: '[data-tour-id="especialidad-header"]',
            title: `Su Módulo Exclusivo de ${indName}`,
            message: `La sexta sección de FIGURA se adapta a su rubro: herramientas operativas propias de ${indName} que complementan Dashboard, Tarifas, ${projPlural}, Tesorería y Consolidación.`,
            placement: 'bottom',
          },
          {
            id: 'especialidad-workspace',
            targetSelector: '[data-tour-id="especialidad-workspace"]',
            title: 'Calculadoras y Planillas en Vivo',
            message: 'Modifique cantidades, jornadas o porcentajes: el módulo recalcula costos y márgenes al instante y guarda su espacio de trabajo por rubro.',
            placement: 'top',
          },
          {
            id: 'especialidad-push',
            targetSelector: '[data-tour-id="especialidad-push"]',
            title: `Envíe Partidas a su ${projSingular}`,
            message: `Con un clic, traspase las partidas calculadas a un ${projSingular.toLowerCase()} existente o nuevo y continúe hacia la cotización oficial.`,
            placement: 'top',
          },
        ],
      };
    }

    if (pathname.startsWith('/account')) {      return {
        sectionLabel: 'Administración de Cuenta',
        nextSection: { href: '/dashboard', label: 'Volver al Dashboard' },
        steps: [
          {
            id: 'account-overview',
            targetSelector: 'main',
            title: 'Identidad, Datos Bancarios y Estilo IA',
            message:
              'Configure su logo corporativo, datos de facturación y ejemplos de cotizaciones previas para que la IA respete su tono y estructura habitual.',
            placement: 'top',
          },
        ],
      };
    }

    // Default: /dashboard
    return {
      sectionLabel: 'Dashboard Ejecutivo',
      nextSection: { href: '/costs', label: `Explorar ${catalogLabel}` },
      steps: [
        isDemo
          ? {
              id: 'welcome-ebitda',
              targetSelector: '[data-tour-id="demo-banner"]',
              title: `Paso 1 · Elija Plan y Rubro arriba (${indName})`,
              message:
                'Seleccione directamente desde las listas desplegadas en la barra superior el Plan y Rubro que desea evaluar en vivo.',
              placement: 'bottom',
              isDemoSetupStep: true,
            }
          : {
              id: 'welcome-ebitda',
              targetSelector: '[data-tour-id="kpi-ebitda"]',
              title: `Bienvenido a FIGURA · ${indName}`,
              message: `Aquí monitorea ingresos cerrados, utilidad neta y margen real de su empresa de ${indName} en tiempo real, sin sorpresas de IVA a fin de mes.`,
              placement: 'bottom',
            },
        {
          id: 'dashboard-trend',
          targetSelector: '[data-tour-id="dashboard-trend"]',
          title: 'Evolución Mensual de Ventas y Costos',
          message: 'Visualice meses de crecimiento y caídas estacionales para anticipar su caja y ajustar precios antes de perder margen.',
          placement: 'top',
        },
        ...(isDemo
          ? [
              {
                id: 'demo-scenarios',
                targetSelector: '[data-tour-id="demo-scenarios"]',
                title: `Casos Reales de ${indName}`,
                message: `Explore un ${projSingular.toLowerCase()} cerrado con conciliación F29, uno con insumos prorrateados y un borrador listo para optimizar con IA.`,
                placement: 'top' as const,
              },
              {
                id: 'demo-industry-switcher',
                targetSelector: '[data-tour-id="demo-industry-switcher"]',
                title: 'Adapte el ERP a su Rubro en Vivo',
                message:
                  'Puede cambiar de rubro o plan en cualquier momento para ver cómo FIGURA transforma terminología, tarifas y permisos al instante.',
                placement: 'bottom' as const,
              },
            ]
          : []),
      ],
    };
  }, [pathname, industry, terms, entitlements, isDemo]);

  // Hydrate completion state from localStorage on client mount
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (isGuideSuppressed) {
      setIsActive(false);
      setIsCelebrating(false);
      return;
    }
    const stored = window.localStorage.getItem(FIGURA_TOUR_STORAGE_KEY) === 'true';
    setIsCompleted(stored);

    if (!stored && !hasAutoStarted.current) {
      hasAutoStarted.current = true;
      const timer = window.setTimeout(() => {
        setIsActive(true);
        setCurrentStepIndex(0);
      }, 650);
      return () => window.clearTimeout(timer);
    }
  }, [isGuideSuppressed]);

  const markCompleted = useCallback(() => {
    setIsCompleted(true);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(FIGURA_TOUR_STORAGE_KEY, 'true');
    }
  }, []);

  const skipTour = useCallback(() => {
    setIsActive(false);
    setIsCelebrating(false);
    markCompleted();
  }, [markCompleted]);

  const nextStep = useCallback(() => {
    setCurrentStepIndex((prev) => {
      if (prev + 1 >= steps.length) {
        setIsCelebrating(true);
        markCompleted();
        return prev;
      }
      return prev + 1;
    });
  }, [steps.length, markCompleted]);

  const prevStep = useCallback(() => {
    setCurrentStepIndex((prev) => Math.max(0, prev - 1));
  }, []);

  const restartTour = useCallback(() => {
    if (isGuideSuppressed) return;
    setIsCelebrating(false);
    setCurrentStepIndex(0);
    setIsActive(true);
  }, [isGuideSuppressed]);

  const finishCelebration = useCallback(() => {
    setIsCelebrating(false);
    setIsActive(false);
  }, []);

  const goToNextSection = useCallback(() => {
    if (!nextSection) return;
    setIsCelebrating(false);
    setCurrentStepIndex(0);
    setIsActive(true);
    router.push(nextSection.href);
  }, [nextSection, router]);

  useEffect(() => {
    setCurrentStepIndex(0);
    setIsCelebrating(false);
  }, [pathname]);

  useEffect(() => {
    const handleOpenGuide = () => {
      restartTour();
    };
    window.addEventListener('figura:open-guide', handleOpenGuide);
    return () => window.removeEventListener('figura:open-guide', handleOpenGuide);
  }, [restartTour]);

  useEffect(() => {
    if (!isActive) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        skipTour();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isActive, skipTour]);

  const currentStep = useMemo(
    () => (isActive && steps[currentStepIndex] ? steps[currentStepIndex] : null),
    [isActive, steps, currentStepIndex]
  );

  const centerCurrentTarget = useCallback(() => {
    if (!currentStep) return;
    const target = document.querySelector<HTMLElement>(currentStep.targetSelector);
    if (!target) return;
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
      block: 'center',
      inline: 'nearest',
    });
  }, [currentStep]);

  // Mantener siempre la última versión de centerCurrentTarget sin re-disparar el scroll
  // cuando el memo de pasos se recalcula (cambio de rubro/plan/entitlements en demo).
  const centerCurrentTargetRef = useRef(centerCurrentTarget);
  useEffect(() => {
    centerCurrentTargetRef.current = centerCurrentTarget;
  }, [centerCurrentTarget]);

  const currentStepId = currentStep?.id ?? null;
  const isDemoSetupActive = Boolean(
    isDemo && isActive && !isCelebrating && currentStep?.isDemoSetupStep
  );

  // Notifica a DemoBanner para desplegar automáticamente las listas de la barra superior en Paso 1
  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.dispatchEvent(
      new CustomEvent('figura:demo-step1-active', {
        detail: { active: isDemoSetupActive },
      })
    );
  }, [isDemoSetupActive]);

  // Centrar SOLO cuando cambia: tour activo, ruta o paso actual.
  useEffect(() => {
    if (!isActive || !currentStepId || isCelebrating) return;
    const timer = window.setTimeout(() => {
      centerCurrentTargetRef.current();
    }, 80);
    return () => window.clearTimeout(timer);
  }, [isActive, pathname, currentStepId, isCelebrating]);

  useEffect(() => {
    if (!isActive || !currentStep || isCelebrating || !currentStep.requireAction) return;

    const target = document.querySelector<HTMLElement>(currentStep.targetSelector);
    if (!target) return;

    const handleTargetInteraction = () => {
      window.setTimeout(() => nextStep(), 150);
    };
    target.addEventListener('click', handleTargetInteraction, { once: true });
    return () => {
      target.removeEventListener('click', handleTargetInteraction);
    };
  }, [isActive, currentStep, isCelebrating, nextStep]);
  const value = useMemo<FiguraTourContextValue>(
    () => ({
      isActive,
      currentStepIndex,
      steps,
      isCompleted,
      isCelebrating,
      currentStep,
      sectionLabel,
      nextSection,
      skipTour,
      nextStep,
      prevStep,
      restartTour,
      finishCelebration,
      goToNextSection,
      centerCurrentTarget,
    }),
    [
      isActive,
      currentStepIndex,
      steps,
      isCompleted,
      isCelebrating,
      currentStep,
      sectionLabel,
      nextSection,
      skipTour,
      nextStep,
      prevStep,
      restartTour,
      finishCelebration,
      goToNextSection,
      centerCurrentTarget,
    ]
  );

  return (
    <FiguraTourContext.Provider value={value}>
      {children}
    </FiguraTourContext.Provider>
  );
}

export function useFiguraTour(): FiguraTourContextValue {
  const ctx = useContext(FiguraTourContext);
  if (!ctx) {
    throw new Error('useFiguraTour debe utilizarse dentro de FiguraTourProvider');
  }
  return ctx;
}

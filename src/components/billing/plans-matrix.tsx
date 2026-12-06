'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  Sparkles,
  Layers,
  CreditCard,
  Loader2,
  ShieldCheck,
  Zap,
  ArrowRight,
  Sliders,
  Eye,
  Lock,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { AnimatedNumber } from '@/components/ui/motion-primitives';
import { PlanDetailModal } from './plan-detail-modal';
import { cn, formatCLP } from '@/lib/utils';
import {
  ALL_MODULE_KEYS,
  ANNUAL_PREPAY_DISCOUNT_PCT,
  calculateAnnualSavingsClp,
  calculateAnnualTotalClp,
  calculateCustomPriceClp,
  calculateEffectiveMonthlyPriceClp,
  DEFAULT_UF_BASELINE_CLP,
  type BillingCycle,
} from '@/lib/entitlements';
import { formatMoney } from '@/lib/finance-core';
import type { IndustryBlueprint } from '@/lib/industries';
import type {
  ModuleKey,
  SubscriptionAddon,
  SubscriptionPlan,
  SubscriptionTier,
} from '@/types/database';

function getMissingHighlights(plan: SubscriptionPlan): string[] {
  const included = new Set(plan.included_modules || []);
  const items: string[] = [];

  if (plan.id === 'essential' && plan.max_projects !== null) {
    items.push(
      `Tope de ${plan.max_projects} proyectos al mes y ${plan.ai_calls_limit} consultas IA`
    );
  } else if (plan.id === 'growth' && plan.max_users !== null) {
    items.push(`Hasta ${plan.max_users} usuarios colaboradores`);
  }

  if (!included.has('mod_pdf_quotes')) {
    items.push('Sin Cotizador PDF comercial ni Portal /q');
  }
  if (!included.has('mod_transactions_sii')) {
    items.push('Sin control de abonos ni IVA F29');
  }
  if (!included.has('mod_ai_suite')) {
    items.push('Sin Suite IA ni lectura OCR');
  }
  if (!included.has('mod_analytics_excel') && plan.id !== 'free') {
    items.push('Sin Analítica P&L ni Excel Contable F29');
  }
  if (!included.has('mod_team_branding') && plan.id !== 'free') {
    items.push('Sin RBAC granular, auditoría ni Marca Blanca 100%');
  }

  return items.slice(0, 3);
}

const INDUSTRY_ROI_BENCHMARKS: Record<string, string> = {
  eventos_banqueteria:
    'ROI inmediato: evitando un 6% de merma en 1 barra de 100 PAX o 1 flete no cobrado recupera todo el mes.',
  marketing_audiovisual:
    'ROI inmediato: cobrando 1 sola ronda extra de edición (scope-creep) o separando pauta pass-through paga el plan.',
  construccion_arquitectura:
    'ROI inmediato: evitando 1 error de IVA Crédito (/ 1,19) en $600.000 de materiales recupera $95.798, superando la mensualidad completa.',
  catering_foodservice:
    'ROI inmediato: controlando 2,5% de merma bruto-a-cocido en un contrato de 800 raciones recupera ~$84.000 y financia toda la suscripción.',
  ferias_stands_b2b:
    'ROI inmediato: detectando a tiempo 1 recargo eléctrico o cuadrilla nocturna en montaje protege más de $180.000.',
  maestranza_muebles:
    'ROI inmediato: optimizando el despunte en 2 planchas de acero/melamina y HH de taller recupera el mes completo.',
  ingenieria_hvac:
    'ROI inmediato: 1 contrato preventivo SLA trimestral bien costeado con protocolo vacío/N2 cubre todo el año.',
  consultoria_juridico:
    'ROI inmediato: facturando 2,2 UF de horas fuera de bolsa mensual (burn-rate) recupera ~$91.000 y financia el 100% del plan.',
  turismo_mice:
    'ROI inmediato: prorrateando 1 Tour Leader liberado y liquidando exención USD sin errores recupera el plan en 1 grupo.',
};

function getPlanRoiNudge(
  plan: SubscriptionPlan,
  fullCustomClp: number,
  industry?: IndustryBlueprint
): string {
  if (plan.id === 'free') {
    return 'Ideal para validar cálculo neto/IVA, retención 15,25% y márgenes sin tarjeta antes de escalar.';
  }
  if (plan.id === 'essential') {
    const daily = Math.round(plan.price_clp / 30);
    return `Emite PDF con su Logo y datos bancarios, Orden Operativa y F29 por ~${formatCLP(daily)}/día.`;
  }
  if (plan.id === 'growth') {
    if (industry?.id && INDUSTRY_ROI_BENCHMARKS[industry.id]) {
      return INDUSTRY_ROI_BENCHMARKS[industry.id];
    }
    return 'Protegiendo 4,5% de margen en un proyecto de $1,6M recupera el valor mensual completo.';
  }
  if (plan.id === 'scale') {
    const savings = Math.max(0, fullCustomClp - plan.price_clp);
    return `Ahorra ${formatCLP(savings)}/mes frente a módulos sueltos, con equipo ilimitado, RBAC y Marca Blanca 100%.`;
  }
  return plan.tagline;
}

interface PlansMatrixProps {
  plans: SubscriptionPlan[];
  addons: SubscriptionAddon[];
  currentTier?: SubscriptionTier;
  preselectedTier?: SubscriptionTier;
  initialBillingCycle?: BillingCycle;
  currentModules?: ModuleKey[];
  industry?: IndustryBlueprint;
  industryName?: string;
  khipuReady?: boolean;
  isSuperAdmin?: boolean;
  isOnboarding?: boolean;
  surface?: 'light' | 'obsidian';
  onSelectCheckout: (
    tier: SubscriptionTier,
    selectedModules: ModuleKey[],
    simulateSuperAdminPayment?: boolean,
    billingCycle?: BillingCycle
  ) => Promise<void>;
  loadingTier?: string | null;
}

export function PlansMatrix({
  plans,
  addons,
  currentTier,
  preselectedTier,
  initialBillingCycle = 'monthly',
  currentModules = [],
  industry,
  industryName,
  khipuReady = false,
  isSuperAdmin = false,
  isOnboarding = false,
  surface = 'light',
  onSelectCheckout,
  loadingTier = null,
}: PlansMatrixProps) {
  const [selectedModules, setSelectedModules] = useState<ModuleKey[]>(currentModules);
  const [billingCycle, setBillingCycle] = useState<BillingCycle>(initialBillingCycle);
  const [detailPlan, setDetailPlan] = useState<SubscriptionPlan | null>(null);
  const [carouselIndex, setCarouselIndex] = useState(0);
  const [visibleCount, setVisibleCount] = useState(3);
  const isObsidian = surface === 'obsidian';
  const isAnnual = billingCycle === 'annual';
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    setBillingCycle(initialBillingCycle);
  }, [initialBillingCycle]);

  useEffect(() => {
    const updateVisible = () => {
      if (typeof window === 'undefined') return;
      const w = window.innerWidth;
      if (w < 768) setVisibleCount(1);
      else if (w < 1024) setVisibleCount(2);
      else setVisibleCount(3);
    };
    updateVisible();
    window.addEventListener('resize', updateVisible);
    return () => window.removeEventListener('resize', updateVisible);
  }, []);

  const maxCarouselIndex = Math.max(0, plans.length - visibleCount);
  const clampedIndex = Math.min(carouselIndex, maxCarouselIndex);

  useEffect(() => {
    if (carouselIndex > maxCarouselIndex) {
      setCarouselIndex(maxCarouselIndex);
    }
  }, [carouselIndex, maxCarouselIndex]);

  const currentModulesKey = currentModules.join(',');
  useEffect(() => {
    setSelectedModules(currentModules);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentModulesKey]);

  const baseAddon = useMemo(
    () => addons.find((a) => a.id === 'base_custom'),
    [addons]
  );
  const selectableAddons = useMemo(
    () => addons.filter((a) => a.category === 'module' && a.is_active !== false),
    [addons]
  );

  const customTotalClp = useMemo(
    () => calculateCustomPriceClp(selectedModules, addons),
    [selectedModules, addons]
  );

  const fullCustomClp = useMemo(
    () => calculateCustomPriceClp(ALL_MODULE_KEYS, addons),
    [addons]
  );

  const essentialPlan = useMemo(
    () => plans.find((p) => p.id === 'essential'),
    [plans]
  );
  const recommendedPlan = useMemo(
    () => plans.find((p) => p.is_recommended) || plans.find((p) => p.id === 'growth'),
    [plans]
  );
  const scalePlan = useMemo(
    () => plans.find((p) => p.id === 'scale'),
    [plans]
  );

  const essentialModulesSet = useMemo(
    () => new Set(essentialPlan?.included_modules || []),
    [essentialPlan]
  );
  const recommendedModulesSet = useMemo(
    () => new Set(recommendedPlan?.included_modules || []),
    [recommendedPlan]
  );

  const smartBundleNudge = useMemo(() => {
    if (selectedModules.length === 0) return null;

    const effectiveCustomMonthly = calculateEffectiveMonthlyPriceClp(customTotalClp, billingCycle);
    const customAnnualTotal = calculateAnnualTotalClp(customTotalClp);
    const coversAllInEssential = selectedModules.every((m) => essentialModulesSet.has(m));
    const coversAllInRecommended = selectedModules.every((m) => recommendedModulesSet.has(m));
    const hasTeamBranding = selectedModules.includes('mod_team_branding');

    const formatCycleSuffix = (baseMonthlyDiff: number, targetMonthlyPrice: number) => {
      if (!isAnnual) return '';
      const annualDiff = Math.abs(
        customAnnualTotal - calculateAnnualTotalClp(targetMonthlyPrice)
      );
      return annualDiff > 0 ? ` (${formatCLP(annualDiff)}/año)` : '';
    };

    // 1. Supera Corporativo & Escala ($139.990/mes)
    if (scalePlan && scalePlan.price_clp > 0 && customTotalClp > scalePlan.price_clp) {
      const targetMonthly = calculateEffectiveMonthlyPriceClp(scalePlan.price_clp, billingCycle);
      const savingsMonthly = Math.max(0, effectiveCustomMonthly - targetMonthly);
      return {
        tone: 'emerald' as const,
        targetPlan: scalePlan,
        ctaLabel: `Cambiar a ${scalePlan.name} en 1 clic`,
        headline: '¡Le conviene Corporativo & Escala!',
        message: `Por ${formatCLP(targetMonthly)}/mes${isAnnual ? ' (facturado anual)' : ''} obtiene TODOS los módulos, usuarios ilimitados, RBAC, Marca Blanca 100% y ${scalePlan.ai_calls_limit} IA/mes. Ahorra ${formatCLP(savingsMonthly)}/mes${formatCycleSuffix(savingsMonthly, scalePlan.price_clp)}.`,
      };
    }

    // 2. Iguala o supera Crecimiento Inteligente IA ($79.990/mes)
    if (
      recommendedPlan &&
      recommendedPlan.price_clp > 0 &&
      customTotalClp >= recommendedPlan.price_clp
    ) {
      if (hasTeamBranding && scalePlan && scalePlan.price_clp > 0) {
        const targetMonthly = calculateEffectiveMonthlyPriceClp(scalePlan.price_clp, billingCycle);
        const diffMonthly = Math.max(0, targetMonthly - effectiveCustomMonthly);
        return {
          tone: 'emerald' as const,
          targetPlan: scalePlan,
          ctaLabel: `Subir a ${scalePlan.name} en 1 clic`,
          headline: 'Cobertura total con RBAC y Marca Blanca 100%',
          message:
            diffMonthly === 0
              ? `Por el mismo valor (${formatCLP(targetMonthly)}/mes), ${scalePlan.name} le entrega TODOS los módulos, usuarios ilimitados y ${scalePlan.ai_calls_limit} IA/mes.`
              : `Por +${formatCLP(diffMonthly)}/mes (${formatCLP(targetMonthly)}/mes en total) sube a ${scalePlan.name} con TODOS los módulos, usuarios ilimitados y ${scalePlan.ai_calls_limit} IA/mes.`,
        };
      }

      const targetMonthly = calculateEffectiveMonthlyPriceClp(recommendedPlan.price_clp, billingCycle);
      const savingsMonthly = Math.max(0, effectiveCustomMonthly - targetMonthly);
      return {
        tone: 'gold' as const,
        targetPlan: recommendedPlan,
        ctaLabel: `Cambiar a ${recommendedPlan.name} en 1 clic`,
        headline:
          savingsMonthly > 0
            ? `¡Ahorre ${formatCLP(savingsMonthly)}/mes con ${recommendedPlan.name}!`
            : `Mismo precio, mucho más poder con ${recommendedPlan.name}`,
        message:
          savingsMonthly > 0
            ? `Por ${formatCLP(targetMonthly)}/mes obtiene ${recommendedPlan.name} con proyectos y tarifas ilimitadas, Logo en Portal /q, RCV + P&L/F29, ${recommendedPlan.ai_calls_limit} IA/mes y ahorra ${formatCLP(savingsMonthly)}/mes${formatCycleSuffix(savingsMonthly, recommendedPlan.price_clp)}.`
            : `Por exactamente ${formatCLP(targetMonthly)}/mes, ${recommendedPlan.name} desbloquea proyectos ilimitados, Logo en Portal /q, RCV + P&L/F29 y ${recommendedPlan.ai_calls_limit} créditos IA/mes.`,
      };
    }

    // 3. Supera Operación Esencial ($39.990/mes) y es < Crecimiento IA ($79.990/mes)
    if (
      essentialPlan &&
      essentialPlan.price_clp > 0 &&
      customTotalClp > essentialPlan.price_clp
    ) {
      if (coversAllInEssential) {
        const targetMonthly = calculateEffectiveMonthlyPriceClp(essentialPlan.price_clp, billingCycle);
        const savingsMonthly = Math.max(0, effectiveCustomMonthly - targetMonthly);
        return {
          tone: 'blue' as const,
          targetPlan: essentialPlan,
          ctaLabel: `Cambiar a ${essentialPlan.name} en 1 clic`,
          headline: `¡Ahorra ${formatCLP(savingsMonthly)}/mes con ${essentialPlan.name}!`,
          message: `Sus módulos seleccionados ya están incluidos por ${formatCLP(targetMonthly)}/mes (ahorra ${formatCLP(savingsMonthly)}/mes${formatCycleSuffix(savingsMonthly, essentialPlan.price_clp)}), sumando hasta ${essentialPlan.max_projects} proyectos/mes, ${essentialPlan.max_users} usuarios, Logo en PDF y ${essentialPlan.ai_calls_limit} IA/mes.`,
        };
      }

      if (coversAllInRecommended && recommendedPlan && recommendedPlan.price_clp > 0) {
        const targetMonthly = calculateEffectiveMonthlyPriceClp(recommendedPlan.price_clp, billingCycle);
        const diffMonthly = Math.max(0, targetMonthly - effectiveCustomMonthly);
        return {
          tone: 'gold' as const,
          targetPlan: recommendedPlan,
          ctaLabel: `Subir a ${recommendedPlan.name} en 1 clic`,
          headline: `Ya superó Esencial: dé el salto a ${recommendedPlan.name}`,
          message: `Por +${formatCLP(diffMonthly)}/mes (${formatCLP(targetMonthly)}/mes en total) desbloquea todos sus módulos más proyectos ilimitados, Logo en Portal /q, RCV + P&L/F29 y ${recommendedPlan.ai_calls_limit} IA/mes.`,
        };
      }

      if (hasTeamBranding && scalePlan && scalePlan.price_clp > 0) {
        const targetMonthly = calculateEffectiveMonthlyPriceClp(scalePlan.price_clp, billingCycle);
        return {
          tone: 'emerald' as const,
          targetPlan: scalePlan,
          ctaLabel: `Explorar ${scalePlan.name} en 1 clic`,
          headline: `Marca Blanca 100% + Suite completa`,
          message: `Si necesita operación completa junto a RBAC y Marca Blanca 100%, ${scalePlan.name} (${formatCLP(targetMonthly)}/mes) incluye los 7 módulos, usuarios ilimitados y ${scalePlan.ai_calls_limit} IA/mes.`,
        };
      }
    }

    // 4. Cercano al valor de Operación Esencial con módulos cubiertos
    if (
      essentialPlan &&
      essentialPlan.price_clp > 0 &&
      coversAllInEssential &&
      customTotalClp >= essentialPlan.price_clp - 500
    ) {
      const targetMonthly = calculateEffectiveMonthlyPriceClp(essentialPlan.price_clp, billingCycle);
      return {
        tone: 'blue' as const,
        targetPlan: essentialPlan,
        ctaLabel: `Cambiar a ${essentialPlan.name} en 1 clic`,
        headline: `Mejor relación precio-valor en ${essentialPlan.name}`,
        message: `Por ${formatCLP(targetMonthly)}/mes, ${essentialPlan.name} incluye sus módulos + Consolidación, ${essentialPlan.ai_calls_limit} IA/mes, Logo en PDF y ${essentialPlan.max_users} usuarios.`,
      };
    }

    return null;
  }, [
    selectedModules,
    customTotalClp,
    billingCycle,
    isAnnual,
    essentialModulesSet,
    recommendedModulesSet,
    scalePlan,
    recommendedPlan,
    essentialPlan,
  ]);

  const goPrev = () => setCarouselIndex((prev) => Math.max(0, Math.min(prev, maxCarouselIndex) - 1));
  const goNext = () => setCarouselIndex((prev) => Math.min(maxCarouselIndex, prev + 1));

  useEffect(() => {
    if (maxCarouselIndex <= 0 || detailPlan) return;
    const onWindowKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable ||
          target.closest('[role="tablist"], [role="dialog"]'))
      ) {
        return;
      }
      if (e.key === 'ArrowLeft') {
        setCarouselIndex((prev) => Math.max(0, Math.min(prev, maxCarouselIndex) - 1));
      } else if (e.key === 'ArrowRight') {
        setCarouselIndex((prev) => Math.min(maxCarouselIndex, prev + 1));
      }
    };
    window.addEventListener('keydown', onWindowKey);
    return () => window.removeEventListener('keydown', onWindowKey);
  }, [maxCarouselIndex, detailPlan]);

  const handleCarouselKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      e.stopPropagation();
      goPrev();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      e.stopPropagation();
      goNext();
    }
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchStartX.current === null) return;
    const delta = (e.changedTouches[0]?.clientX ?? touchStartX.current) - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) < 48) return;
    if (delta < 0) goNext();
    else goPrev();
  };

  const toggleModule = (modId: ModuleKey) => {
    setSelectedModules((prev) =>
      prev.includes(modId) ? prev.filter((m) => m !== modId) : [...prev, modId]
    );
  };

  return (
    <div className="space-y-8">
      {/* Selector de Modalidad: Pago Mensual vs Pago Anual Prepago (-15%) */}
      <div
        data-testid="billing-cycle-toggle"
        className={cn(
          'flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border px-4 py-3',
          isObsidian
            ? 'border-white/10 bg-white/[0.03]'
            : 'border-slate-200/85 bg-white/80 shadow-2xs'
        )}
      >
        <div className="space-y-0.5">
          <p className={cn('text-xs font-semibold', isObsidian ? 'text-[#EEF1F6]' : 'text-slate-900')}>
            Modalidad de Facturación en CLP Fijo (IVA Incluido)
          </p>
          <p className={cn('text-[11px]', isObsidian ? 'text-[#96A1B5]' : 'text-slate-600')}>
            {isAnnual
              ? `Pago único por 12 meses con ${ANNUAL_PREPAY_DISCOUNT_PCT}% de descuento directo (equivale a casi 2 meses bonificados).`
              : 'Cargo mensual predecible en pesos chilenos fijos durante 12 meses, o ahorre 15% pagando el año.'}
          </p>
        </div>

        <div
          role="group"
          aria-label="Frecuencia de facturación"
          className={cn(
            'inline-flex items-center rounded-full p-1 border self-start sm:self-auto shrink-0',
            isObsidian ? 'border-white/12 bg-[#06070A]/80' : 'border-slate-200 bg-slate-100/90'
          )}
        >
          <button
            type="button"
            aria-pressed={!isAnnual}
            onClick={() => setBillingCycle('monthly')}
            className={cn(
              'px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer',
              !isAnnual
                ? isObsidian
                  ? 'bg-[#D8C39E] text-[#06070A] shadow-xs'
                  : 'bg-[#0F172A] text-[#EDE0C8] shadow-xs'
                : isObsidian
                ? 'text-[#96A1B5] hover:text-[#EEF1F6]'
                : 'text-slate-600 hover:text-slate-900'
            )}
          >
            Mensual
          </button>
          <button
            type="button"
            aria-pressed={isAnnual}
            onClick={() => setBillingCycle('annual')}
            className={cn(
              'inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer',
              isAnnual
                ? isObsidian
                  ? 'bg-[#D8C39E] text-[#06070A] shadow-xs'
                  : 'bg-[#0F172A] text-[#EDE0C8] shadow-xs'
                : isObsidian
                ? 'text-[#96A1B5] hover:text-[#EEF1F6]'
                : 'text-slate-600 hover:text-slate-900'
            )}
          >
            <span>Anual</span>
            <span
              className={cn(
                'rounded-full px-1.5 py-0.5 text-[10px] font-bold tracking-tight',
                isAnnual
                  ? isObsidian
                    ? 'bg-[#06070A]/15 text-[#06070A]'
                    : 'bg-[#4FA88B]/25 text-[#A9E0CD]'
                  : isObsidian
                  ? 'bg-[#4FA88B]/15 text-[#7FD3B6]'
                  : 'bg-emerald-100 text-emerald-800'
              )}
            >
              -{ANNUAL_PREPAY_DISCOUNT_PCT}%
            </span>
          </button>
        </div>
      </div>

      {/* Carrusel animado de planes: 1 (móvil) · 2 (tablet) · 3 (desktop) tarjetas visibles */}
      <div
        className="space-y-4 rounded-3xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8C6F42]/60"
        role="region"
        aria-roledescription="carrusel"
        aria-label="Planes de suscripción (use las flechas izquierda y derecha del teclado)"
        tabIndex={0}
        onKeyDown={handleCarouselKeyDown}
      >
        {(
          <div className="flex items-center justify-between gap-3 px-1">
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  'text-xs font-medium tabular-nums',
                  isObsidian ? 'text-[#96A1B5]' : 'text-slate-600'
                )}
              >
                Mostrando{' '}
                <strong className={isObsidian ? 'text-[#EEF1F6]' : 'text-slate-900'}>
                  {clampedIndex + 1}–{Math.min(plans.length, clampedIndex + visibleCount)}
                </strong>{' '}
                de {plans.length} planes
              </span>
              {maxCarouselIndex > 0 && (
                <div className="flex items-center gap-1.5 ml-2">
                  {Array.from({ length: maxCarouselIndex + 1 }).map((_, dotIdx) => {
                    const activeDot = dotIdx === clampedIndex;
                    return (
                      <button
                        key={dotIdx}
                        type="button"
                        aria-label={`Ver vista ${dotIdx + 1} de planes`}
                        aria-current={activeDot ? 'true' : undefined}
                        onClick={() => setCarouselIndex(dotIdx)}
                        className={cn(
                          'h-2 rounded-full transition-all duration-300',
                          activeDot
                            ? isObsidian
                              ? 'w-7 bg-[#D8C39E]'
                              : 'w-7 bg-[#0F172A]'
                            : isObsidian
                            ? 'w-2 bg-white/25 hover:bg-white/45'
                            : 'w-2 bg-slate-300 hover:bg-slate-400'
                        )}
                      />
                    );
                  })}
                </div>
              )}
            </div>
            {maxCarouselIndex > 0 && clampedIndex < maxCarouselIndex && (
              <button
                type="button"
                onClick={goNext}
                className={cn(
                  'hidden sm:inline-flex items-center gap-1 text-xs font-semibold transition-colors',
                  isObsidian ? 'text-[#D8C39E] hover:text-[#EDE0C8]' : 'text-[#8C6F42] hover:text-slate-900'
                )}
              >
                Ver {plans.length - (clampedIndex + visibleCount)} plan{plans.length - (clampedIndex + visibleCount) > 1 ? 'es' : ''} más
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}

        <div className="relative">
          {maxCarouselIndex > 0 && clampedIndex > 0 && (
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Planes anteriores"
              onClick={goPrev}
              className={cn(
                'absolute left-1.5 md:-left-5 top-1/2 -translate-y-1/2 z-20 h-12 w-12 rounded-full tactile-press transition-all duration-200 backdrop-blur-xl shadow-xl hover:scale-105',
                isObsidian
                  ? 'border-[#D8C39E]/55 bg-[#0B0E15]/90 text-[#EDE0C8] hover:bg-[#D8C39E] hover:text-[#06070A] shadow-[0_12px_32px_rgba(0,0,0,0.65)]'
                  : 'border-[#0F172A]/20 bg-white/95 text-[#0F172A] hover:bg-[#0F172A] hover:text-[#EDE0C8] shadow-[0_12px_32px_rgba(15,23,42,0.18)]'
              )}
            >
              <ChevronLeft className="h-6 w-6 stroke-[2.25]" />
            </Button>
          )}

          {maxCarouselIndex > 0 && clampedIndex < maxCarouselIndex && (
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Siguientes planes"
              onClick={goNext}
              className={cn(
                'absolute right-1.5 md:-right-5 top-1/2 -translate-y-1/2 z-20 h-12 w-12 rounded-full tactile-press transition-all duration-200 backdrop-blur-xl shadow-xl hover:scale-105',
                isObsidian
                  ? 'border-[#D8C39E]/70 bg-[#D8C39E] text-[#06070A] hover:bg-[#EDE0C8] shadow-[0_12px_32px_rgba(216,195,158,0.4)]'
                  : 'border-[#0F172A] bg-[#0F172A] text-[#EDE0C8] hover:bg-[#1E293B] shadow-[0_12px_32px_rgba(15,23,42,0.28)]'
              )}
            >
              <ChevronRight className="h-6 w-6 stroke-[2.25]" />
            </Button>
          )}

          <div
            className="overflow-hidden py-3 px-1 -mx-1 touch-pan-y"
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
          <div
            className="flex gap-5 transition-transform duration-500 will-change-transform motion-reduce:transition-none"
            style={{
              transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
              transform: `translate3d(calc(-${clampedIndex} * (${100 / visibleCount}% + ${20 / visibleCount}px)), 0, 0)`,
            }}
          >
            {plans.map((plan, planIdx) => {
              const isCurrent = Boolean(currentTier && currentTier === plan.id && !isOnboarding);
              const isPreselected = Boolean(preselectedTier && preselectedTier === plan.id && !isCurrent);
              const isRec = Boolean(plan.is_recommended);
              const isBusy = loadingTier === plan.id;
              const missingHighlights = getMissingHighlights(plan);
              const roiNudge = getPlanRoiNudge(plan, fullCustomClp, industry);
              const displayMonthlyClp = calculateEffectiveMonthlyPriceClp(plan.price_clp, billingCycle);
              const annualTotalClp = calculateAnnualTotalClp(plan.price_clp);
              const annualSavingsClp = calculateAnnualSavingsClp(plan.price_clp);

              return (
                <div
                  key={plan.id}
                  onClick={() => setDetailPlan(plan)}
                  onFocusCapture={() => {
                    if (planIdx < clampedIndex) {
                      setCarouselIndex(planIdx);
                    } else if (planIdx >= clampedIndex + visibleCount) {
                      setCarouselIndex(Math.min(maxCarouselIndex, planIdx - visibleCount + 1));
                    }
                  }}
                  style={{
                    flex: `0 0 calc((100% - ${(visibleCount - 1) * 20}px) / ${visibleCount})`,
                  }}
                  className={cn(
                    'group relative rounded-3xl p-5 flex flex-col justify-between transition-all duration-300 cursor-pointer text-left',
                    isObsidian
                      ? isRec
                        ? 'obsidian-glass-luxury obsidian-shimmer text-[#EEF1F6]'
                        : 'obsidian-glass obsidian-spotlight text-[#EEF1F6] hover:-translate-y-1'
                      : isRec
                      ? 'glass-luxury hairline-shimmer text-foreground ring-1 ring-[#8C7148]/35'
                      : 'glass-card spotlight-card text-foreground hover:-translate-y-1'
                  )}
                >
              <div>
                {plan.badge_text && (
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <Badge
                      className={cn(
                        'text-[10px] font-semibold tracking-[0.12em] uppercase px-2.5 py-0.5',
                        isObsidian
                          ? isRec
                            ? 'bg-[#D8C39E]/15 text-[#EDE0C8] border border-[#D8C39E]/35'
                            : plan.id === 'free'
                            ? 'bg-white/8 text-[#96A1B5] border border-white/12'
                            : 'bg-[#5E89E8]/12 text-[#A7C0F7] border border-[#5E89E8]/25'
                          : isRec
                          ? 'bg-[#467366]/15 text-[#2E5248] border border-[#467366]/30'
                          : plan.id === 'free'
                          ? 'bg-slate-200/70 text-slate-700 border border-slate-300/70'
                          : 'bg-[#4A607A]/12 text-[#3B4F66] border border-[#4A607A]/25'
                      )}
                    >
                      {isRec && <Sparkles className="h-3 w-3 mr-1 inline" />}
                      {plan.badge_text}
                    </Badge>
                    {(isCurrent || isPreselected) && (
                      <Badge
                        variant="outline"
                        className={cn(
                          'text-[10px]',
                          isObsidian
                            ? 'border-[#4FA88B]/40 text-[#4FA88B] bg-[#4FA88B]/10'
                            : 'border-[#467366]/35 text-[#34594E] bg-[#467366]/10'
                        )}
                      >
                        {isCurrent ? 'Plan Actual' : 'Preseleccionado'}
                      </Badge>
                    )}
                  </div>
                )}

                <div className="space-y-3">
                  <div>
                    <h3 className={cn('text-xl font-semibold tracking-tight', isObsidian ? 'text-[#EEF1F6]' : 'text-foreground')}>
                      {plan.name}
                    </h3>
                    <p className={cn('text-xs mt-1 leading-relaxed', isObsidian ? 'text-[#96A1B5]' : 'text-muted-foreground')}>
                      {plan.tagline}
                    </p>
                  </div>

                  <div className={cn('pt-2 pb-3 border-b', isObsidian ? 'border-white/10' : 'border-slate-200/80')}>
                    <div className="flex items-baseline gap-1.5 flex-wrap">
                      {isAnnual && plan.price_clp > 0 && (
                        <span className={cn('text-sm line-through tabular-nums', isObsidian ? 'text-[#646F84]' : 'text-slate-400')}>
                          {formatCLP(plan.price_clp)}
                        </span>
                      )}
                      <span
                        className={cn(
                          'text-3xl font-semibold tabular-nums tracking-tight',
                          isObsidian
                            ? isRec
                              ? 'text-[#EDE0C8]'
                              : 'text-[#EEF1F6]'
                            : isRec
                            ? 'text-[#3B4F66]'
                            : 'text-foreground'
                        )}
                      >
                        {plan.price_clp === 0 ? '$0' : formatCLP(displayMonthlyClp)}
                      </span>
                      <span className={cn('text-xs font-medium', isObsidian ? 'text-[#96A1B5]' : 'text-muted-foreground')}>
                        {plan.price_clp === 0
                          ? '/ mes'
                          : `/ mes · IVA incl. (~${formatMoney(displayMonthlyClp, 'UF', DEFAULT_UF_BASELINE_CLP)})`}
                      </span>
                    </div>
                    {plan.price_clp > 0 && (
                      isAnnual ? (
                        <p
                          className={cn(
                            'text-[11px] font-semibold mt-1.5',
                            isObsidian ? 'text-[#7FD3B6]' : 'text-[#245A4C]'
                          )}
                        >
                          Facturado anual: {formatCLP(annualTotalClp)} · Ahorra {formatCLP(annualSavingsClp)}/año
                        </p>
                      ) : (
                        <p
                          className={cn(
                            'text-[10px] font-semibold tracking-[0.04em] mt-1.5',
                            isObsidian ? 'text-[#D8C39E]' : 'text-[#7A5F36]'
                          )}
                        >
                          CLP fijo 12 meses · Renovación anual según UF observada
                        </p>
                      )
                    )}
                    <p className={cn('text-[11px] mt-2 leading-relaxed', isObsidian ? 'text-[#96A1B5]' : 'text-muted-foreground')}>
                      {plan.description}
                    </p>
                  </div>

                  <ul className="space-y-2 pt-1 text-xs">
                    {(plan.features || []).map((feat, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <Check className={cn('h-4 w-4 shrink-0 mt-0.5', isObsidian ? 'text-[#4FA88B]' : 'text-[#467366]')} />
                        <span className={isObsidian ? 'text-[#EEF1F6]/88' : 'text-foreground/85'}>{feat}</span>
                      </li>
                    ))}
                    {industry?.planSpecialtyFeatures?.[plan.id]?.length ? (
                      <li
                        className={cn(
                          'rounded-xl border px-2.5 py-2 space-y-1',
                          isObsidian
                            ? 'bg-[#D8C39E]/[0.08] border-[#D8C39E]/25'
                            : 'bg-[#1261E0]/[0.06] border-[#1261E0]/15'
                        )}
                      >
                        <span
                          className={cn(
                            'text-[10px] uppercase tracking-wider font-bold flex items-center gap-1.5',
                            isObsidian ? 'text-[#EDE0C8]' : 'text-[#0F4FB8]'
                          )}
                        >
                          <Sparkles
                            className={cn(
                              'h-3 w-3 shrink-0',
                              isObsidian ? 'text-[#D8C39E]' : 'text-[#1261E0]'
                            )}
                          />
                          Diferencial para {industry.shortName}
                        </span>
                        <ul
                          className={cn(
                            'space-y-1 text-[11px] leading-snug',
                            isObsidian ? 'text-[#EEF1F6]/90' : 'text-[#0F4FB8]'
                          )}
                        >
                          {industry.planSpecialtyFeatures[plan.id].map((specFeat, sIdx) => (
                            <li key={`spec-${sIdx}`} className="flex items-start gap-1.5">
                              <span className="mt-1.5 h-1 w-1 rounded-full bg-current shrink-0 opacity-75" />
                              <span>{specFeat}</span>
                            </li>
                          ))}
                        </ul>
                      </li>
                    ) : null}
                  </ul>

                  {missingHighlights.length > 0 && (
                    <div className={cn('pt-2 border-t space-y-1.5', isObsidian ? 'border-white/10' : 'border-slate-200/70')}>
                      <span className={cn('text-[10px] uppercase tracking-wider font-semibold block', isObsidian ? 'text-[#96A1B5]' : 'text-muted-foreground')}>
                        Qué le falta en este nivel
                      </span>
                      <ul className={cn('space-y-1 text-[11px]', isObsidian ? 'text-[#96A1B5]' : 'text-muted-foreground')}>
                        {missingHighlights.map((missing, mIdx) => (
                          <li key={mIdx} className="flex items-start gap-1.5">
                            <Lock className={cn('h-3 w-3 shrink-0 mt-0.5', isObsidian ? 'text-[#646F84]' : 'text-slate-400')} />
                            <span>{missing}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {roiNudge && (
                    <div
                      className={cn(
                        'p-2.5 rounded-xl border text-[11px] leading-snug',
                        isObsidian
                          ? 'bg-white/[0.04] border-white/10 text-[#96A1B5]'
                          : 'bg-slate-100/75 border-slate-200/80 text-slate-700'
                      )}
                    >
                      {roiNudge}
                    </div>
                  )}
                </div>
              </div>

              <div
                className={cn('pt-5 mt-6 border-t space-y-2', isObsidian ? 'border-white/10' : 'border-slate-200/80')}
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => setDetailPlan(plan)}
                  className={cn(
                    'w-full flex items-center justify-center gap-1.5 text-[11px] font-medium py-1.5 rounded-lg transition-colors',
                    isObsidian
                      ? 'text-[#D8C39E] hover:bg-white/6'
                      : 'text-[#4A607A] hover:bg-[#4A607A]/10'
                  )}
                >
                  <Eye className="h-3.5 w-3.5" />
                  Ver detalle completo y qué incluye
                </button>

                <Button
                  type="button"
                  disabled={Boolean(loadingTier) || (!isOnboarding && isCurrent && plan.id === 'free')}
                  onClick={() => onSelectCheckout(plan.id, [], false, billingCycle)}
                  variant={plan.id === 'free' ? 'outline' : 'default'}
                  className={cn(
                    'w-full tactile-press font-semibold gap-2',
                    isObsidian
                      ? isRec
                        ? 'bg-[#D8C39E] hover:bg-[#EDE0C8] text-[#06070A] shadow-[0_10px_28px_-10px_rgba(216,195,158,0.5)]'
                        : plan.id === 'free'
                        ? 'border-white/15 bg-white/5 text-[#EEF1F6] hover:bg-white/10 hover:text-white'
                        : 'bg-white/12 hover:bg-white/20 text-[#EEF1F6] border border-white/15 shadow-none'
                      : isRec && 'bg-[#467366] hover:bg-[#3A6155] text-white'
                  )}
                >
                  {isBusy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : plan.price_clp === 0 ? (
                    <ArrowRight className="h-4 w-4" />
                  ) : (
                    <CreditCard className="h-4 w-4" />
                  )}
                  {isOnboarding && plan.price_clp === 0
                    ? 'Comenzar con Plan Gratis'
                    : isOnboarding && plan.price_clp > 0
                    ? 'Activar con Khipu'
                    : isCurrent
                    ? plan.price_clp === 0
                      ? 'Plan Activo'
                      : 'Renovar con Khipu'
                    : plan.price_clp === 0
                    ? 'Comenzar Gratis'
                    : 'Suscribir con Khipu'}
                </Button>

                {!khipuReady && isSuperAdmin && plan.price_clp > 0 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={Boolean(loadingTier)}
                    onClick={() => onSelectCheckout(plan.id, [], true, billingCycle)}
                    className={cn(
                      'w-full text-[11px] h-7',
                      isObsidian
                        ? 'text-[#D8C39E] hover:bg-white/6'
                        : 'text-[#4A607A] hover:bg-[#4A607A]/10'
                    )}
                  >
                    Simular Activación (SuperAdmin)
                  </Button>
                )}
              </div>
            </div>
          );
        })}
          </div>
          </div>
        </div>
      </div>

      {/* Configurador Modular "Paga lo que usas" */}
      <div
        className={cn(
          'rounded-3xl p-6 sm:p-8 space-y-6',
          isObsidian ? 'obsidian-glass text-[#EEF1F6]' : 'glass-card text-foreground'
        )}
      >
        <div
          className={cn(
            'flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b pb-6',
            isObsidian ? 'border-white/10' : 'border-slate-200/80'
          )}
        >
          <div className="space-y-1.5">
            <div
              className={cn(
                'inline-flex items-center gap-2 px-3 py-1 rounded-full border text-[10px] font-semibold tracking-[0.12em] uppercase',
                isObsidian
                  ? 'bg-[#D8C39E]/10 text-[#EDE0C8] border-[#D8C39E]/25'
                  : 'bg-[#4A607A]/12 text-[#3B4F66] border-[#4A607A]/25'
              )}
            >
              <Sliders className={cn('h-3.5 w-3.5', isObsidian ? 'text-[#D8C39E]' : 'text-[#4A607A]')} />
              Modalidad Flexible · Paga lo que usas
            </div>
            <h3 className="text-2xl font-semibold tracking-tight">
              Arma tu propio ERP{' '}
              <span className={cn('editorial-italic', isObsidian ? 'text-[#D8C39E]' : 'text-[#4A607A]')}>
                a medida
              </span>
            </h3>
            <p className={cn('text-sm max-w-2xl', isObsidian ? 'text-[#96A1B5]' : 'text-muted-foreground')}>
              Parte con la <strong className={isObsidian ? 'text-[#EEF1F6]' : ''}>{baseAddon?.name || 'Plataforma Activa Base'}</strong> (
              <span className={cn('font-semibold tabular-nums', isObsidian ? 'text-[#EDE0C8]' : 'text-foreground')}>
                {formatCLP(baseAddon?.price_clp ?? 16990)}
              </span>
              /mes) y enciende exclusivamente los módulos que su operación necesita hoy. Si arma un paquete grande, le avisamos cuando le conviene más un plan cerrado.
            </p>
          </div>

          <div
            className={cn(
              'rounded-2xl p-5 min-w-[280px] max-w-sm space-y-3',
              isObsidian ? 'obsidian-glass-luxury' : 'glass-luxury'
            )}
          >
            <div className={cn('flex items-center justify-between text-xs', isObsidian ? 'text-[#96A1B5]' : 'text-muted-foreground')}>
              <span>Tu inversión mensual</span>
              <span className="tabular-nums font-medium">{selectedModules.length} módulos</span>
            </div>
            <div className={cn('text-3xl font-semibold tabular-nums', isObsidian ? 'text-[#EDE0C8]' : 'text-[#3B4F66]')}>
              <AnimatedNumber
                value={calculateEffectiveMonthlyPriceClp(customTotalClp, billingCycle)}
                format="clp"
                duration={360}
              />
              <span className={cn('text-xs font-normal ml-1.5', isObsidian ? 'text-[#96A1B5]' : 'text-muted-foreground')}>
                / mes{isAnnual ? ` (-${ANNUAL_PREPAY_DISCOUNT_PCT}% anual)` : ''}
              </span>
            </div>
            {isAnnual && (
              <p className={cn('text-[11px] font-semibold', isObsidian ? 'text-[#7FD3B6]' : 'text-[#245A4C]')}>
                Total anual: {formatCLP(calculateAnnualTotalClp(customTotalClp))} · Ahorra {formatCLP(calculateAnnualSavingsClp(customTotalClp))}/año
              </p>
            )}

            {smartBundleNudge && (
              <div
                data-testid="smart-bundle-nudge"
                className={cn(
                  'p-3.5 rounded-xl border text-[11px] leading-snug space-y-2',
                  smartBundleNudge.tone === 'emerald'
                    ? isObsidian
                      ? 'bg-[#4FA88B]/14 border-[#4FA88B]/35 text-[#A9E0CD]'
                      : 'bg-[#467366]/12 border-[#467366]/35 text-[#1F4238]'
                    : smartBundleNudge.tone === 'gold'
                    ? isObsidian
                      ? 'bg-[#D8C39E]/14 border-[#D8C39E]/35 text-[#EDE0C8]'
                      : 'bg-amber-50/90 border-amber-300/80 text-slate-900'
                    : isObsidian
                    ? 'bg-[#5E89E8]/14 border-[#5E89E8]/35 text-[#D4E2FC]'
                    : 'bg-blue-50/90 border-blue-200 text-blue-950'
                )}
              >
                <div className="space-y-1">
                  <div className="font-bold flex items-center gap-1.5">
                    <Zap className="h-3.5 w-3.5 shrink-0" />
                    <span>{smartBundleNudge.headline}</span>
                  </div>
                  <p>{smartBundleNudge.message}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <Button
                    type="button"
                    size="sm"
                    data-testid="smart-bundle-nudge-btn"
                    disabled={Boolean(loadingTier)}
                    onClick={() =>
                      onSelectCheckout(smartBundleNudge.targetPlan.id, [], false, billingCycle)
                    }
                    className={cn(
                      'h-7 px-3 text-[11px] font-semibold gap-1.5 tactile-press',
                      isObsidian
                        ? 'bg-[#D8C39E] text-[#06070A] hover:bg-[#EDE0C8]'
                        : 'bg-[#0F172A] text-[#EDE0C8] hover:bg-[#1E293B]'
                    )}
                  >
                    <Sparkles className="h-3 w-3" />
                    {smartBundleNudge.ctaLabel}
                  </Button>
                  <button
                    type="button"
                    onClick={() => setDetailPlan(smartBundleNudge.targetPlan)}
                    className="underline font-semibold text-[11px] cursor-pointer"
                  >
                    Ver detalle
                  </button>
                </div>
              </div>
            )}

            <Button
              type="button"
              disabled={Boolean(loadingTier)}
              onClick={() => onSelectCheckout('custom', selectedModules, false, billingCycle)}
              className={cn(
                'w-full font-semibold gap-2 tactile-press',
                isObsidian && 'bg-[#D8C39E] text-[#06070A] hover:bg-[#EDE0C8]'
              )}
            >
              {loadingTier === 'custom' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CreditCard className="h-4 w-4" />
              )}
              Contratar a Medida con Khipu
            </Button>

            {!khipuReady && isSuperAdmin && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={Boolean(loadingTier)}
                onClick={() => onSelectCheckout('custom', selectedModules, true, billingCycle)}
                className={cn(
                  'w-full text-[11px] h-7',
                  isObsidian ? 'text-[#D8C39E] hover:bg-white/6' : 'text-[#4A607A] hover:bg-[#4A607A]/10'
                )}
              >
                Simular Custom (SuperAdmin)
              </Button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {selectableAddons.map((addon) => {
            const modId = addon.id as ModuleKey;
            const active = selectedModules.includes(modId);

            return (
              <button
                key={addon.id}
                type="button"
                aria-pressed={active}
                onClick={() => toggleModule(modId)}
                className={cn(
                  'text-left rounded-2xl p-4 border transition-all duration-200 tactile-press flex flex-col justify-between gap-3 backdrop-blur-md',
                  isObsidian
                    ? active
                      ? 'bg-[#D8C39E]/[0.11] text-[#EEF1F6] border-[#D8C39E]/45 shadow-sm'
                      : 'bg-white/[0.03] hover:bg-white/[0.06] text-[#EEF1F6] border-white/10 hover:border-white/20'
                    : active
                    ? 'bg-white/95 text-foreground border-[#4A607A]/50 shadow-sm ring-1 ring-[#4A607A]/20'
                    : 'bg-white/55 hover:bg-white/80 text-foreground border-slate-200/80 hover:border-slate-300'
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Layers
                        className={cn(
                          'h-4 w-4 shrink-0',
                          isObsidian
                            ? active
                              ? 'text-[#D8C39E]'
                              : 'text-[#96A1B5]'
                            : active
                            ? 'text-[#4A607A]'
                            : 'text-muted-foreground'
                        )}
                      />
                      <span className="font-semibold text-sm leading-tight">{addon.name}</span>
                    </div>
                    <p className={cn('text-xs leading-relaxed', isObsidian ? 'text-[#96A1B5]' : 'text-muted-foreground')}>
                      {addon.description}
                    </p>
                  </div>
                  <div
                    className={cn(
                      'h-5 w-5 rounded-md border flex items-center justify-center shrink-0 mt-0.5',
                      isObsidian
                        ? active
                          ? 'bg-[#D8C39E] border-[#D8C39E] text-[#06070A]'
                          : 'border-white/20 bg-white/5'
                        : active
                        ? 'bg-[#467366] border-[#467366] text-white'
                        : 'border-slate-300 bg-white/80'
                    )}
                  >
                    {active && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
                  </div>
                </div>

                <div
                  className={cn(
                    'flex items-center justify-between pt-2 border-t text-xs',
                    isObsidian ? 'border-white/10' : 'border-slate-200/70'
                  )}
                >
                  <span className={isObsidian ? 'text-[#96A1B5]' : 'text-muted-foreground'}>
                    Cargo mensual adicional
                  </span>
                  <span
                    className={cn(
                      'font-semibold tabular-nums',
                      isObsidian
                        ? active
                          ? 'text-[#EDE0C8]'
                          : 'text-[#EEF1F6]'
                        : active
                        ? 'text-[#4A607A]'
                        : 'text-foreground'
                    )}
                  >
                    +{formatCLP(addon.price_clp)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        <div className={cn('flex flex-wrap items-center justify-between gap-3 pt-2 text-xs', isObsidian ? 'text-[#96A1B5]' : 'text-muted-foreground')}>
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className={cn('h-4 w-4 shrink-0', isObsidian ? 'text-[#4FA88B]' : 'text-[#467366]')} />
            {khipuReady ? (
              <>
                Pagos en CLP fijo 12 meses vía <strong className={isObsidian ? 'text-[#EEF1F6]' : ''}>Khipu</strong>; renovación anual según UF observada (Banco Central).
              </>
            ) : (
              <>
                Pasarela <strong className={isObsidian ? 'text-[#EEF1F6]' : ''}>Khipu</strong> pendiente de configuración de llaves en el servidor (puede usar Plan Semilla $0 o solicitar activación).
              </>
            )}
          </span>
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>Si decide pausar su pago, su historial nunca se elimina (Soft-Lock).</span>
            <Link
              href="/terms"
              className={cn(
                'underline underline-offset-2 font-medium',
                isObsidian ? 'text-[#D8C39E] hover:text-[#EDE0C8]' : 'text-slate-700 hover:text-slate-950'
              )}
            >
              Términos
            </Link>
            <span>·</span>
            <Link
              href="/privacy"
              className={cn(
                'underline underline-offset-2 font-medium',
                isObsidian ? 'text-[#D8C39E] hover:text-[#EDE0C8]' : 'text-slate-700 hover:text-slate-950'
              )}
            >
              Privacidad
            </Link>
          </span>
        </div>
      </div>

      {/* Modal de Detalle Extendido por Plan */}
      <PlanDetailModal
        plan={detailPlan}
        plans={plans}
        addons={addons}
        billingCycle={billingCycle}
        industry={industry}
        industryName={industryName}
        isCurrent={Boolean(detailPlan && currentTier === detailPlan.id && !isOnboarding)}
        isOnboarding={isOnboarding}
        loadingTier={loadingTier}
        surface={surface}
        onClose={() => setDetailPlan(null)}
        onSelectPlan={(tier) => {
          setDetailPlan(null);
          onSelectCheckout(tier, [], false, billingCycle);
        }}
        onSwitchToRecommended={
          recommendedPlan
            ? () => setDetailPlan(recommendedPlan)
            : undefined
        }
      />
    </div>
  );
}

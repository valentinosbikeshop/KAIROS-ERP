'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  CalendarClock,
  FlaskConical,
  Lock,
  Receipt,
} from 'lucide-react';
import { INDUSTRY_BLUEPRINTS, INDUSTRY_LIST } from '@/lib/industries';
import { DEFAULT_ADDONS, DEFAULT_PLANS } from '@/lib/entitlements';
import { PlansMatrix } from '@/components/billing/plans-matrix';
import { PublicSiteShell, useSiteTheme } from './public-site-shell';
import { FaqSection } from './faq-section';
import { Reveal } from '@/components/ui/motion-primitives';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn, formatCLP } from '@/lib/utils';
import type {
  IndustryType,
  ModuleKey,
  SubscriptionAddon,
  SubscriptionPlan,
  SubscriptionTier,
} from '@/types/database';

interface PlanesPageClientProps {
  initialPlans: SubscriptionPlan[];
  initialAddons: SubscriptionAddon[];
  initialIndustry?: IndustryType;
}

export function PlanesPageClient({
  initialPlans,
  initialAddons,
  initialIndustry = 'eventos_banqueteria',
}: PlanesPageClientProps) {
  return (
    <PublicSiteShell>
      <PlanesContent
        initialPlans={initialPlans}
        initialAddons={initialAddons}
        initialIndustry={initialIndustry}
      />
    </PublicSiteShell>
  );
}

function PlanesContent({
  initialPlans,
  initialAddons,
  initialIndustry = 'eventos_banqueteria',
}: PlanesPageClientProps) {
  const router = useRouter();
  const { isDark } = useSiteTheme();
  const [selectedIndustry, setSelectedIndustry] = useState<IndustryType>(initialIndustry);

  const plans = initialPlans.length > 0 ? initialPlans : DEFAULT_PLANS;
  const addons = initialAddons.length > 0 ? initialAddons : DEFAULT_ADDONS;
  const blueprint = INDUSTRY_BLUEPRINTS[selectedIndustry] ?? INDUSTRY_BLUEPRINTS.eventos_banqueteria;

  const { freePlan, essentialPlan, recommendedPlan, scalePlan, baseAddon } = useMemo(() => {
    const free = plans.find((p) => p.id === 'free') || DEFAULT_PLANS[0];
    const essential = plans.find((p) => p.id === 'essential') || DEFAULT_PLANS[1];
    const recommended =
      plans.find((p) => p.is_recommended) ||
      plans.find((p) => p.id === 'growth') ||
      DEFAULT_PLANS[2];
    const scale = plans.find((p) => p.id === 'scale') || DEFAULT_PLANS[3];
    const base = addons.find((a) => a.id === 'base_custom') || DEFAULT_ADDONS[0];
    return {
      freePlan: free,
      essentialPlan: essential,
      recommendedPlan: recommended,
      scalePlan: scale,
      baseAddon: base,
    };
  }, [plans, addons]);

  const handleSelectPlanBeforeRegister = async (
    tier: SubscriptionTier,
    selectedModules: ModuleKey[],
    _simulateSuperAdmin?: boolean,
    billingCycle?: 'monthly' | 'annual'
  ) => {
    const params = new URLSearchParams();
    params.set('plan', tier);
    params.set('industry', blueprint.id);
    if (billingCycle === 'annual') {
      params.set('cycle', 'annual');
    }
    if (selectedModules.length > 0) {
      params.set('modules', selectedModules.join(','));
    }
    router.push(`/register?${params.toString()}`);
  };

  return (
    <div>
      <section id="planes" className="py-10 sm:py-14 px-4 sm:px-8">
        <div className="max-w-7xl mx-auto space-y-9">
          {/* Header */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-3xl space-y-3">
              <Badge
                className={cn(
                  'text-[10px] tracking-[0.14em] uppercase border',
                  isDark
                    ? 'bg-[#D8C39E]/12 text-[#EDE0C8] border-[#D8C39E]/25'
                    : 'bg-[#8C7148]/10 text-[#6F5835] border-[#8C7148]/25'
                )}
              >
                Catálogo Transparente CLP · IVA Incluido vía Khipu
              </Badge>
              <h1
                className={cn(
                  'text-3xl sm:text-5xl font-semibold tracking-[-0.03em] leading-[1.08]',
                  isDark ? 'text-[#EEF1F6]' : 'text-slate-950'
                )}
              >
                Invierta según su etapa o{' '}
                <span className={cn('editorial-italic font-normal', isDark ? 'text-[#D8C39E]' : 'text-[#7A5F36]')}>
                  arme su ERP
                </span>{' '}
                a medida.
              </h1>
              <p className={cn('text-sm sm:text-base leading-relaxed', isDark ? 'text-[#A3AFC2]' : 'text-slate-600')}>
                Planes calibrados para{' '}
                <strong className={isDark ? 'text-[#EEF1F6]' : 'text-slate-900'}>
                  {blueprint.shortName}
                </strong>
                : desde <strong>{freePlan.name} ({formatCLP(freePlan.price_clp)})</strong>,{' '}
                <strong>{essentialPlan.name} ({formatCLP(essentialPlan.price_clp)})</strong>,{' '}
                <strong>{recommendedPlan.name} ({formatCLP(recommendedPlan.price_clp)})</strong> y{' '}
                <strong>{scalePlan.name} ({formatCLP(scalePlan.price_clp)})</strong>, hasta configuración modular desde{' '}
                <strong>{formatCLP(baseAddon.price_clp)}</strong> base.
              </p>
            </div>

            <Link href={`/demo?industry=${blueprint.id}`} className="shrink-0">
              <Button
                variant="outline"
                className={cn(
                  'gap-2 font-semibold tactile-press',
                  isDark
                    ? 'border-white/15 bg-white/[0.04] text-[#EEF1F6] hover:bg-white/[0.1] hover:text-[#EDE0C8]'
                    : 'border-slate-300 bg-white/85 text-slate-900 hover:bg-white'
                )}
              >
                <FlaskConical className={cn('h-4 w-4', isDark ? 'text-[#D8C39E]' : 'text-[#7A5F36]')} />
                Evaluar {blueprint.shortName} en Demo
              </Button>
            </Link>
          </div>

          {/* Clean Industry Context Selector (Zero Percentages) */}
          <div
            className={cn(
              'rounded-2xl border p-4 sm:p-5 space-y-3 transition-colors duration-300',
              isDark
                ? 'bg-gradient-to-br from-[#D8C39E]/[0.10] via-[#0D1119]/90 to-[#0B0E15]/95 border-[#D8C39E]/35 shadow-[0_16px_38px_-18px_rgba(216,195,158,0.28)] ring-1 ring-[#D8C39E]/15'
                : 'bg-gradient-to-br from-[#FBF7EF] via-white to-[#F6EFE2]/80 border-[#8C6F42]/35 shadow-[0_12px_32px_-16px_rgba(140,111,66,0.28)] ring-1 ring-[#8C6F42]/12'
            )}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <span
                className={cn(
                  'inline-flex items-center gap-2 text-xs uppercase tracking-[0.14em] font-bold',
                  isDark ? 'text-[#EDE0C8]' : 'text-[#6A522D]'
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'h-2 w-2 rounded-full animate-pulse',
                    isDark ? 'bg-[#D8C39E]' : 'bg-[#8C6F42]'
                  )}
                />
                Personalizar diferenciales por rubro
              </span>
              <Link
                href={`/rubros?industry=${blueprint.id}`}
                className={cn(
                  'text-xs font-semibold underline underline-offset-4 transition-colors',
                  isDark ? 'text-[#D8C39E] hover:text-[#EDE0C8]' : 'text-[#6A522D] hover:text-slate-950'
                )}
              >
                Ver detalle técnico de {blueprint.shortName}
              </Link>
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Rubro para comparar planes">
              {INDUSTRY_LIST.map((ind) => {
                const active = ind.id === blueprint.id;
                return (
                  <button
                    key={ind.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedIndustry(ind.id)}
                    className={cn(
                      'inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs sm:text-[13px] font-medium border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8C6F42] cursor-pointer',
                      isDark
                        ? active
                          ? 'bg-[#D8C39E] text-[#06070A] border-[#EDE0C8] font-semibold animate-rubro-pulse-dark'
                          : 'bg-white/[0.04] text-[#A3AFC2] border-white/12 hover:text-[#EEF1F6] hover:border-[#D8C39E]/45 hover:bg-white/[0.08]'
                        : active
                        ? 'bg-[#0F172A] text-[#EDE0C8] border-[#0F172A] font-semibold animate-rubro-pulse'
                        : 'bg-white/95 text-slate-700 border-slate-300/80 hover:border-[#8C7148]/60 hover:text-slate-950 hover:bg-white'
                    )}
                  >
                    {active && (
                      <span
                        aria-hidden="true"
                        className={cn(
                          'h-1.5 w-1.5 rounded-full animate-pulse',
                          isDark ? 'bg-[#06070A]' : 'bg-[#D8C39E]'
                        )}
                      />
                    )}
                    {ind.shortName}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Restored 3-Card Animated Carousel + Arma tu ERP Configurator */}
          <PlansMatrix
            plans={plans}
            addons={addons}
            currentModules={blueprint.recommendedModules}
            industry={blueprint}
            industryName={blueprint.shortName}
            surface={isDark ? 'obsidian' : 'light'}
            onSelectCheckout={handleSelectPlanBeforeRegister}
          />
        </div>
      </section>

      {/* UF Annual Lock Rule & Billing Governance */}
      <section
        className={cn(
          'py-14 px-4 sm:px-8 border-t transition-colors duration-300',
          isDark ? 'border-white/[0.07]' : 'border-slate-200/75'
        )}
      >
        <div className="max-w-7xl mx-auto space-y-8">
          <Reveal>
            <div className="max-w-2xl space-y-2">
              <span
                className={cn(
                  'text-[11px] uppercase tracking-[0.16em] font-semibold block',
                  isDark ? 'text-[#D8C39E]' : 'text-[#7A5F36]'
                )}
              >
                Regla Contractual CLP / UF Anual
              </span>
              <h2
                className={cn(
                  'text-2xl sm:text-3xl font-semibold tracking-tight',
                  isDark ? 'text-[#EEF1F6]' : 'text-slate-950'
                )}
              >
                Previsibilidad presupuestaria durante todo el año comercial
              </h2>
            </div>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              {
                icon: Receipt,
                title: '12 Meses en CLP Fijo (IVA Incl.)',
                body: 'Su suscripción mensual se cobra en pesos chilenos fijos con IVA (19%) incluido vía Khipu durante 365 días, eliminando variaciones mes a mes.',
              },
              {
                icon: CalendarClock,
                title: 'Reajuste Único Anual por UF Observada',
                body: 'Únicamente al cumplirse cada aniversario de 12 meses, el valor base en CLP se actualiza conforme a la variación anual de la UF observada del Banco Central de Chile.',
              },
              {
                icon: Lock,
                title: 'Resguardo Histórico Soft-Lock',
                body: 'Si decide pausar su plan pagado o volver a Semilla ($0), sus proyectos, clientes y respaldos tributarios se conservan íntegros en modo consulta.',
              },
            ].map((rule, idx) => {
              const Icon = rule.icon;
              return (
                <Reveal key={rule.title} delay={idx * 60}>
                  <div
                    className={cn(
                      'rounded-2xl border p-6 h-full space-y-3',
                      isDark
                        ? 'obsidian-glass border-white/[0.08]'
                        : 'bg-white/85 border-slate-200/85 shadow-2xs'
                    )}
                  >
                    <div
                      className={cn(
                        'h-9 w-9 rounded-xl border flex items-center justify-center',
                        isDark
                          ? 'border-[#D8C39E]/25 bg-[#D8C39E]/10 text-[#EDE0C8]'
                          : 'border-[#8C7148]/25 bg-[#8C7148]/10 text-[#7A5F36]'
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <h3 className={cn('text-base font-semibold', isDark ? 'text-[#EEF1F6]' : 'text-slate-950')}>
                      {rule.title}
                    </h3>
                    <p className={cn('text-xs sm:text-sm leading-relaxed', isDark ? 'text-[#A3AFC2]' : 'text-slate-600')}>
                      {rule.body}
                    </p>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* Concise FAQs */}
      <FaqSection isDark={isDark} />
    </div>
  );
}

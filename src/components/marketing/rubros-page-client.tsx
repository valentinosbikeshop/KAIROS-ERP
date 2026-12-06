'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BarChart3,
  Calculator,
  CheckCircle2,
  Clapperboard,
  FileSpreadsheet,
  FlaskConical,
  FolderKanban,
  HardHat,
  LayoutDashboard,
  LayoutGrid,
  PartyPopper,
  Plane,
  Scale,
  Sparkles,
  UtensilsCrossed,
  Wallet,
  Wind,
  Wrench,
} from 'lucide-react';
import {
  INDUSTRY_BLUEPRINTS,
  INDUSTRY_LIST,
  type IndustryIconName,
} from '@/lib/industries';
import type { IndustryType } from '@/types/database';
import { getVerticalModuleIcon, getVerticalModuleMeta } from '@/lib/vertical-modules';
import { PublicSiteShell, useSiteTheme } from './public-site-shell';
import { VERTICAL_SPECIALTY_SPOTLIGHTS } from './marketing-data';
import { Reveal, SpotlightCard } from '@/components/ui/motion-primitives';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

const INDUSTRY_ICONS: Record<IndustryIconName, typeof PartyPopper> = {
  PartyPopper,
  Clapperboard,
  HardHat,
  UtensilsCrossed,
  LayoutGrid,
  Wrench,
  Wind,
  Scale,
  Plane,
};

interface RubrosPageClientProps {
  initialIndustry?: IndustryType;
}

export function RubrosPageClient({ initialIndustry = 'eventos_banqueteria' }: RubrosPageClientProps) {
  return (
    <PublicSiteShell>
      <RubrosContent initialIndustry={initialIndustry} />
    </PublicSiteShell>
  );
}

function RubrosContent({ initialIndustry }: { initialIndustry: IndustryType }) {
  const { isDark } = useSiteTheme();
  const [selectedIndustry, setSelectedIndustry] = useState<IndustryType>(initialIndustry);

  const blueprint = INDUSTRY_BLUEPRINTS[selectedIndustry] ?? INDUSTRY_BLUEPRINTS.eventos_banqueteria;
  const specialty = VERTICAL_SPECIALTY_SPOTLIGHTS[blueprint.id];
  const verticalMeta = getVerticalModuleMeta(blueprint.id);
  const VerticalSpecialtyIcon = getVerticalModuleIcon(blueprint.id);
  const SelectedIcon = INDUSTRY_ICONS[blueprint.iconName] || PartyPopper;

  const planesHref = `/planes?industry=${blueprint.id}`;
  const registerHref = `/register?industry=${blueprint.id}`;
  const demoHref = `/demo?industry=${blueprint.id}`;
  const specialtyDemoHref = `/demo?industry=${blueprint.id}&next=/especialidad`;

  const coreBaseModules = [
    {
      num: '01',
      route: '/dashboard',
      name: 'Dashboard Ejecutivo',
      context: 'Pulso operacional',
      description: `Visión consolidada de ${blueprint.terminology.projectPlural.toLowerCase()} en curso, utilidad neta ex-IVA, cobros pendientes e indicadores tributarios del mes.`,
      icon: LayoutDashboard,
    },
    {
      num: '02',
      route: '/costs',
      name: 'Tarifas & Catálogo',
      context: blueprint.terminology.catalogLabel,
      description: `Maestro de costos netos, proveedores afectos o a honorarios y categorías calibradas (${blueprint.categories.slice(0, 3).join(', ')}).`,
      icon: Calculator,
    },
    {
      num: '03',
      route: '/events',
      name: blueprint.terminology.projectPlural,
      context: `PDF con Logo, Radar /q & Orden Terreno`,
      description: `Propuestas PDF con su logo desde Esencial, memoria comercial de ${blueprint.terminology.clientLabel.toLowerCase()}, envío WhatsApp B2B, radar de apertura en /q y Orden Operativa en PDF sin precios para terreno.`,
      icon: FolderKanban,
    },
    {
      num: '04',
      route: '/treasury',
      name: 'Tesorería & SII F29',
      context: 'Caja y cumplimiento',
      description: `Control de anticipos recibidos frente a gastos reales rendidos, extracción exacta de IVA Crédito (/ 1,19), retenciones y conciliación bancaria/RCV.`,
      icon: Wallet,
    },
    {
      num: '05',
      route: '/analytics',
      name: 'Consolidación & P&L',
      context: blueprint.terminology.analyticsLabel,
      description: `Agrupación padre/hijo de sub-partidas reservando su estructura interna de costos, prorrateo unitario, estado de resultados ex-IVA y libro Excel contable.`,
      icon: BarChart3,
    },
  ];

  return (
    <div className="py-10 sm:py-14 px-4 sm:px-8">
      <div className="max-w-7xl mx-auto space-y-12">
        {/* Page Header */}
        <div className="max-w-3xl space-y-3">
          <span
            className={cn(
              'text-[11px] uppercase tracking-[0.16em] font-semibold block',
              isDark ? 'text-[#D8C39E]' : 'text-[#7A5F36]'
            )}
          >
            9 Verticales Especializadas · Chile
          </span>
          <h1
            className={cn(
              'text-3xl sm:text-5xl font-semibold tracking-[-0.03em] leading-[1.08]',
              isDark ? 'text-[#EEF1F6]' : 'text-slate-950'
            )}
          >
            Un núcleo financiero común y una{' '}
            <span className={cn('editorial-italic font-normal', isDark ? 'text-[#D8C39E]' : 'text-[#7A5F36]')}>
              sección especialista
            </span>{' '}
            para cada industria.
          </h1>
          <p className={cn('text-sm sm:text-base leading-relaxed', isDark ? 'text-[#A3AFC2]' : 'text-slate-600')}>
            Seleccione su rubro para revisar cómo FIGURA adapta vocabulario, catálogo inicial, reglas tributarias SII y su 6ª sección operativa exclusiva.
          </p>
        </div>

        {/* Clean 9-Vertical Selector — ZERO percentages above or inside rubros */}
        <section aria-label="Selector de los 9 rubros" className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-9 gap-2.5">
            {INDUSTRY_LIST.map((ind) => {
              const active = ind.id === blueprint.id;
              const Icon = INDUSTRY_ICONS[ind.iconName] || PartyPopper;
              return (
                <button
                  key={ind.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedIndustry(ind.id)}
                  className={cn(
                    'group text-left rounded-2xl p-3 border transition-all duration-200 tactile-press flex flex-col justify-between gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8C6F42]',
                    isDark
                      ? active
                        ? 'border-[#D8C39E]/75 bg-gradient-to-br from-[#EDE0C8] via-[#D8C39E] to-[#C2A677] text-[#06070A] shadow-md'
                        : 'bg-white/[0.03] text-[#EEF1F6] border-white/[0.08] hover:border-[#D8C39E]/35 hover:bg-white/[0.06]'
                      : active
                      ? 'border-[#0F172A] bg-[#0F172A] text-[#EEF1F6] shadow-md'
                      : 'bg-white/85 text-slate-900 border-slate-200/90 hover:border-[#8C7148]/50 hover:bg-white'
                  )}
                >
                  <span
                    className={cn(
                      'h-8 w-8 rounded-xl flex items-center justify-center transition-colors',
                      isDark
                        ? active
                          ? 'bg-[#06070A]/12 text-[#06070A]'
                          : 'bg-white/[0.06] text-[#D8C39E] group-hover:bg-[#D8C39E]/15'
                        : active
                        ? 'bg-white/12 text-[#D8C39E]'
                        : 'bg-slate-900/[0.05] text-[#7A5F36] group-hover:bg-[#8C7148]/15'
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span
                    className={cn(
                      'text-xs font-semibold leading-snug line-clamp-2',
                      isDark
                        ? active
                          ? 'text-[#06070A]'
                          : 'text-[#EEF1F6]'
                        : active
                        ? 'text-[#EEF1F6]'
                        : 'text-slate-900'
                    )}
                  >
                    {ind.shortName}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Active Industry Overview + 6th Exclusive Specialty Spotlight */}
        <section key={blueprint.id} className="space-y-8 animate-reveal-up">
          <div
            className={cn(
              'rounded-3xl border p-6 sm:p-8 space-y-6',
              isDark ? 'obsidian-glass border-white/[0.08]' : 'bg-white/80 border-slate-200/85 shadow-2xs'
            )}
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-2.5 max-w-2xl">
                <div className="inline-flex items-center gap-2">
                  <span
                    className={cn(
                      'h-7 w-7 rounded-lg flex items-center justify-center border',
                      isDark
                        ? 'border-[#D8C39E]/30 bg-[#D8C39E]/10 text-[#EDE0C8]'
                        : 'border-[#8C7148]/25 bg-[#8C7148]/10 text-[#7A5F36]'
                    )}
                  >
                    <SelectedIcon className="h-3.5 w-3.5" />
                  </span>
                  <span
                    className={cn(
                      'text-xs uppercase tracking-[0.14em] font-semibold',
                      isDark ? 'text-[#D8C39E]' : 'text-[#7A5F36]'
                    )}
                  >
                    Configuración Vertical Activa
                  </span>
                </div>
                <h2 className={cn('text-2xl sm:text-3xl font-semibold tracking-tight', isDark ? 'text-[#EEF1F6]' : 'text-slate-950')}>
                  {blueprint.name}
                </h2>
                <p className={cn('text-sm leading-relaxed', isDark ? 'text-[#A3AFC2]' : 'text-slate-600')}>
                  {blueprint.tagline} {blueprint.ownerPainPoint}
                </p>
                <p
                  className={cn(
                    'text-xs font-semibold pt-1',
                    isDark ? 'text-[#7FD3B6]' : 'text-[#245A4C]'
                  )}
                >
                  ✓ Incluye conexión 1-clic desde su 6° módulo especialista hacia Presupuesto Oficial + Orden de Terreno sin precios.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <Link href={registerHref}>
                  <Button
                    className={cn(
                      'font-semibold gap-2 tactile-press',
                      isDark
                        ? 'bg-[#D8C39E] text-[#06070A] hover:bg-[#EDE0C8]'
                        : 'bg-[#0F172A] text-[#EDE0C8] hover:bg-[#1E293B]'
                    )}
                  >
                    Crear Cuenta en {blueprint.shortName}
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link href={planesHref}>
                  <Button
                    variant="outline"
                    className={cn(
                      'font-semibold tactile-press',
                      isDark
                        ? 'border-white/15 bg-white/[0.04] text-[#EEF1F6] hover:bg-white/[0.09]'
                        : 'border-slate-300 bg-white text-slate-900 hover:border-[#8C7148]/50'
                    )}
                  >
                    Planes para {blueprint.shortName}
                  </Button>
                </Link>
                <Link href={demoHref}>
                  <Button
                    variant="outline"
                    className={cn(
                      'gap-1.5 font-medium tactile-press',
                      isDark
                        ? 'border-white/12 bg-transparent text-[#D8C39E] hover:bg-white/[0.05]'
                        : 'border-slate-200 bg-white/70 text-[#7A5F36] hover:bg-white'
                    )}
                  >
                    <FlaskConical className="h-3.5 w-3.5" />
                    Demo
                  </Button>
                </Link>
              </div>
            </div>

            {/* Clean Terminology Adaptation Strip (Zero Percentages) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-border/40">
              {[
                { label: 'Unidad de Proyecto', value: blueprint.terminology.projectPlural },
                { label: 'Catálogo Maestro', value: blueprint.terminology.catalogLabel },
                { label: 'Contraparte Comercial', value: blueprint.terminology.clientLabel },
                { label: 'Foco Analítico', value: blueprint.terminology.analyticsLabel },
              ].map((spec) => (
                <div
                  key={spec.label}
                  className={cn(
                    'rounded-2xl p-3.5',
                    isDark ? 'obsidian-glass-subtle' : 'glass-subtle'
                  )}
                >
                  <span
                    className={cn(
                      'text-[10px] uppercase tracking-wider block',
                      isDark ? 'text-[#96A1B5]' : 'text-slate-500'
                    )}
                  >
                    {spec.label}
                  </span>
                  <strong
                    className={cn(
                      'text-xs sm:text-sm mt-0.5 block truncate',
                      isDark ? 'text-[#EEF1F6]' : 'text-slate-900'
                    )}
                  >
                    {spec.value}
                  </strong>
                </div>
              ))}
            </div>
          </div>

          {/* Spotlight Card: 6th Exclusive Specialty Section (/especialidad) */}
          <SpotlightCard
            variant={isDark ? 'obsidian-luxury' : 'light'}
            className={cn(
              'rounded-3xl p-6 sm:p-9 space-y-6',
              !isDark && 'glass-luxury ring-1 ring-[#8C7148]/30'
            )}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Badge
                className={cn(
                  'text-[10px] uppercase tracking-[0.14em] font-semibold border px-3 py-1',
                  isDark
                    ? 'bg-[#D8C39E]/15 text-[#EDE0C8] border-[#D8C39E]/35'
                    : 'bg-[#8C7148]/12 text-[#6F5835] border-[#8C7148]/30'
                )}
              >
                <Sparkles className="h-3 w-3 mr-1.5" />
                {specialty.badge}
              </Badge>
              <span
                className={cn(
                  'font-mono text-xs font-medium',
                  isDark ? 'text-[#7FD3B6]' : 'text-[#245A4C]'
                )}
              >
                Empuje en 1 clic a {blueprint.terminology.projectSingular}
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
              <div className="lg:col-span-5 space-y-3.5">
                <div className="flex items-center gap-2.5">
                  <span
                    className={cn(
                      'h-9 w-9 rounded-xl flex items-center justify-center border shrink-0',
                      isDark
                        ? 'border-[#D8C39E]/35 bg-[#D8C39E]/12 text-[#EDE0C8]'
                        : 'border-[#8C7148]/30 bg-[#8C7148]/10 text-[#7A5F36]'
                    )}
                  >
                    <VerticalSpecialtyIcon className="h-4 w-4" />
                  </span>
                  <h3
                    className={cn(
                      'text-2xl sm:text-3xl font-semibold tracking-tight',
                      isDark ? 'text-[#EEF1F6]' : 'text-slate-950'
                    )}
                  >
                    {verticalMeta.navLabel}
                  </h3>
                </div>
                <p className={cn('text-sm leading-relaxed', isDark ? 'text-[#A3AFC2]' : 'text-slate-600')}>
                  {specialty.summary}
                </p>
                <div
                  className={cn(
                    'rounded-2xl border p-4 text-xs leading-relaxed',
                    isDark
                      ? 'border-white/10 bg-white/[0.03] text-[#C5CEDB]'
                      : 'border-slate-200/90 bg-white/80 text-slate-700'
                  )}
                >
                  <span
                    className={cn(
                      'font-semibold block mb-1 uppercase tracking-wider text-[10px]',
                      isDark ? 'text-[#D8C39E]' : 'text-[#7A5F36]'
                    )}
                  >
                    Criterio Tributario SII del Rubro
                  </span>
                  {specialty.taxNote}
                </div>
                <div className="pt-1">
                  <Link href={specialtyDemoHref}>
                    <Button
                      size="sm"
                      variant="outline"
                      className={cn(
                        'gap-2 font-semibold tactile-press',
                        isDark
                          ? 'border-[#D8C39E]/40 bg-[#D8C39E]/10 text-[#EDE0C8] hover:bg-[#D8C39E]/20'
                          : 'border-[#8C7148]/40 bg-white/90 text-[#0F172A] hover:bg-white'
                      )}
                    >
                      <FlaskConical className="h-3.5 w-3.5" />
                      Probar {verticalMeta.navLabel} en Demo
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-7 grid grid-cols-1 gap-3">
                {specialty.capabilities.map((cap, idx) => (
                  <div
                    key={cap}
                    className={cn(
                      'rounded-2xl border p-4 flex items-start gap-3.5',
                      isDark
                        ? 'border-white/[0.08] bg-[#06070A]/55'
                        : 'border-slate-200/85 bg-white/90'
                    )}
                  >
                    <span
                      className={cn(
                        'font-mono text-[11px] font-semibold h-6 w-6 rounded-full flex items-center justify-center shrink-0 mt-0.5',
                        isDark
                          ? 'bg-[#D8C39E]/15 text-[#EDE0C8]'
                          : 'bg-[#0F172A] text-[#EDE0C8]'
                      )}
                    >
                      0{idx + 1}
                    </span>
                    <p className={cn('text-xs sm:text-sm leading-relaxed', isDark ? 'text-[#EEF1F6]' : 'text-slate-800')}>
                      {cap}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </SpotlightCard>

          {/* 5 Core Base Modules */}
          <div className="space-y-5">
            <Reveal>
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div className="space-y-1">
                  <span
                    className={cn(
                      'text-[11px] uppercase tracking-[0.16em] font-semibold block',
                      isDark ? 'text-[#D8C39E]' : 'text-[#7A5F36]'
                    )}
                  >
                    5 Módulos Base Universales
                  </span>
                  <h3 className={cn('text-xl sm:text-2xl font-semibold tracking-tight', isDark ? 'text-[#EEF1F6]' : 'text-slate-950')}>
                    Arquitectura troncal compartida en {blueprint.shortName}
                  </h3>
                </div>
                <span className={cn('text-xs inline-flex items-center gap-1.5', isDark ? 'text-[#96A1B5]' : 'text-slate-500')}>
                  <FileSpreadsheet className="h-3.5 w-3.5" />5 Módulos Base + 1 Sección Especialista (/especialidad)
                </span>
              </div>
            </Reveal>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
              {coreBaseModules.map((mod) => {
                const ModIcon = mod.icon;
                return (
                  <div
                    key={mod.route}
                    className={cn(
                      'rounded-2xl border p-5 flex flex-col justify-between gap-4',
                      isDark
                        ? 'obsidian-glass border-white/[0.08]'
                        : 'bg-white/85 border-slate-200/85 shadow-2xs'
                    )}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span
                          className={cn(
                            'font-mono text-[11px] font-semibold',
                            isDark ? 'text-[#D8C39E]' : 'text-[#7A5F36]'
                          )}
                        >
                          {mod.num} · {mod.route}
                        </span>
                        <ModIcon className={cn('h-4 w-4', isDark ? 'text-[#EDE0C8]' : 'text-slate-700')} />
                      </div>
                      <div>
                        <h4 className={cn('text-sm font-semibold', isDark ? 'text-[#EEF1F6]' : 'text-slate-950')}>
                          {mod.name}
                        </h4>
                        <span className={cn('text-[11px] block mt-0.5', isDark ? 'text-[#96A1B5]' : 'text-slate-500')}>
                          {mod.context}
                        </span>
                      </div>
                      <p className={cn('text-xs leading-relaxed', isDark ? 'text-[#A3AFC2]' : 'text-slate-600')}>
                        {mod.description}
                      </p>
                    </div>

                    <div
                      className={cn(
                        'pt-3 border-t flex items-center gap-1.5 text-[11px] font-medium',
                        isDark ? 'border-white/[0.07] text-[#7FD3B6]' : 'border-slate-200/70 text-[#245A4C]'
                      )}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      Integrado al flujo SII
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bottom Scoped Conversion Strip */}
          <div
            className={cn(
              'rounded-3xl border p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-5',
              isDark ? 'obsidian-glass border-white/10' : 'bg-white/90 border-slate-200/90'
            )}
          >
            <div className="space-y-1">
              <p className={cn('text-base sm:text-lg font-semibold', isDark ? 'text-[#EEF1F6]' : 'text-slate-950')}>
                ¿Listo para operar {blueprint.shortName} con estructura formal?
              </p>
              <p className={cn('text-xs sm:text-sm', isDark ? 'text-[#A3AFC2]' : 'text-slate-600')}>
                Revise los planes calibrados a su industria, cree su cuenta corporativa o explore la Demo precargada.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Link href={planesHref}>
                <Button
                  className={cn(
                    'font-semibold gap-2 tactile-press',
                    isDark
                      ? 'bg-[#D8C39E] text-[#06070A] hover:bg-[#EDE0C8]'
                      : 'bg-[#0F172A] text-[#EDE0C8] hover:bg-[#1E293B]'
                  )}
                >
                  Ver Planes de {blueprint.shortName}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href={registerHref}>
                <Button
                  variant="outline"
                  className={cn(
                    'font-semibold tactile-press',
                    isDark
                      ? 'border-white/15 bg-white/[0.04] text-[#EEF1F6] hover:bg-white/[0.09]'
                      : 'border-slate-300 bg-white text-slate-900'
                  )}
                >
                  Crear Cuenta
                </Button>
              </Link>
              <Link href={demoHref}>
                <Button
                  variant="outline"
                  className={cn(
                    'gap-1.5 font-medium tactile-press',
                    isDark
                      ? 'border-white/12 text-[#D8C39E] hover:bg-white/[0.05]'
                      : 'border-slate-200 text-[#7A5F36] hover:bg-white'
                  )}
                >
                  <FlaskConical className="h-3.5 w-3.5" />
                  Abrir Demo
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

'use client';

import Link from 'next/link';
import {
  ArrowRight,
  Bot,
  Building2,
  ClipboardCheck,
  Eye,
  FilePlus2,
  FlaskConical,
  KeyRound,
  Layers,
  ListTree,
  Lock,
  Receipt,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { PublicSiteShell, useSiteTheme } from './public-site-shell';
import { ArchitecturalFlowCanvas } from './architectural-flow-canvas';
import { Reveal, SpotlightCard } from '@/components/ui/motion-primitives';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const THREE_PILLARS = [
  {
    num: '01',
    eyebrow: 'Arquitectura Operativa',
    title: 'Plataforma, Motor SII & Copilotos IA',
    description:
      'Cotizador PDF y Portal /q con aprobación por RUT, consolidación padre/hijo, motor F29 (/ 1,19 y 15,25%), chatbots Asesor CFO + Borradores IA y gobernanza RBAC.',
    href: '/plataforma',
    cta: 'Explorar Plataforma',
    icon: Layers,
  },
  {
    num: '02',
    eyebrow: '9 Verticales en Chile',
    title: 'Rubros & Módulo Especialista',
    description:
      'Cinco módulos base universales acompañados de una 6ª sección exclusiva por industria (/especialidad): PAX y barra, EDP de obra, escandallos, BTU, corte u horas UF.',
    href: '/rubros',
    cta: 'Explorar los 9 Rubros',
    icon: Building2,
  },
  {
    num: '03',
    eyebrow: 'Inversión Predecible',
    title: 'Planes en CLP Fijo Anual',
    description:
      'Cuatro niveles claros desde Plan Semilla ($0) hasta Corporativo & Escala ($139.990/mes IVA incl.), más configurador modular Arma tu ERP sin volatilidad mensual de UF.',
    href: '/planes',
    cta: 'Revisar Planes y Precios',
    icon: Receipt,
  },
] as const;

const AI_COPILOTS = [
  {
    badge: 'Pestaña Presupuesto Oficial',
    role: 'Analista Financiero Senior · SII Chile',
    title: 'Chatbot Asesor Financiero IA (CFO)',
    body: 'Audita en tiempo real la utilidad neta ex-IVA del proyecto, proyecta el impacto en Formulario 29 (IVA Débito vs IVA Crédito / 1,19 y retención 15,25%), detecta partidas con margen débil y advierte costos hundidos u omisiones típicas de su rubro.',
    promptExample: '«¿Qué partida debilita mi margen ex-IVA y cuánto IVA neto proyecta este presupuesto en el F29?»',
    icon: Bot,
  },
  {
    badge: 'Pestaña Borrador de Costos',
    role: 'Estructuración & OCR Multimodal',
    title: 'Chatbot Asistente de Borradores IA',
    body: 'Organiza presupuestos complejos mediante instrucciones directas: consolida insumos bajo partidas madre padre/hijo, desagrupa ítems, reordena de mayor a menor costo, ajusta tarifas e ingesta facturas PDF, Excel o fotografías de proveedores.',
    promptExample: '«Agrupa los insumos técnicos bajo una partida madre comercial y ordena el borrador por costo»',
    icon: ListTree,
  },
] as const;

const OPERATIONAL_VALUE_DRIVERS = [
  {
    badge: 'Conexión /especialidad → Cotización',
    title: 'Cálculo Técnico a Propuesta en 1 Clic',
    body: 'Cubique barras por PAX, estados de pago (EDP), escandallos gastronómicos, stands en m², carga BTU u horas en UF e inyecte las partidas directo a un presupuesto real con IVA 19% y retención 15,25% exactos.',
    roi: 'Ahorra horas de doble digitación y elimina errores de traspaso desde Excel.',
    icon: FilePlus2,
  },
  {
    badge: 'Cierre Comercial Acelerado',
    title: 'Radar de Lectura /q + WhatsApp B2B',
    body: 'Despache su propuesta ejecutiva con un mensaje formal pre-redactado por WhatsApp corporativo, visualice en vivo cuántas veces el cliente abrió el enlace /q y reciba su aceptación firmada con RUT.',
    roi: 'Sepa el momento exacto para hacer seguimiento y acelere el abono inicial.',
    icon: Eye,
  },
  {
    badge: 'Ejecución Confidencial en Terreno',
    title: 'Orden Operativa PDF (Sin Precios)',
    body: 'Descargue en 1 clic la hoja de ejecución para su jefe de obra, chef, maestro de taller o productor técnico con cantidades, especificaciones y checklist, ocultando precios de venta y márgenes.',
    roi: 'Delegue a terreno con precisión total sin exponer la rentabilidad de su empresa.',
    icon: ClipboardCheck,
  },
  {
    badge: 'Retención & Marca Propia',
    title: 'Memoria de Clientes + Logo desde Esencial',
    body: 'Autocompletado inteligente de clientes frecuentes mostrando proyectos aprobados y margen neto histórico logrado con cada cuenta, más emisión de PDF con su propio logo corporativo desde Operación Esencial.',
    roi: 'Protege su margen histórico cliente a cliente y proyecta autoridad institucional.',
    icon: TrendingUp,
  },
] as const;

const INSTITUTIONAL_GUARANTEES = [
  {
    title: 'Precisión SII & Ley 21.133',
    body: 'Extracción matemática de IVA Crédito (/ 1,19), soporte para partidas exentas y reembolsables (Art. 16 DL 825), y retención de honorarios 15,25% proyectada directo en F29.',
    icon: Receipt,
  },
  {
    title: 'Aislamiento Multi-Tenant RLS',
    body: 'Segregación por organización mediante políticas Row-Level Security en PostgreSQL, bitácora de auditoría y resguardo histórico en modo lectura (Soft-Lock).',
    icon: Lock,
  },
  {
    title: 'Autenticación 2FA TOTP',
    body: 'Verificación en dos pasos estándar TOTP (nivel AAL2) para proteger accesos gerenciales, márgenes comerciales y configuración financiera.',
    icon: KeyRound,
  },
  {
    title: 'Claridad Anual en CLP',
    body: 'Tarifa mensual fija en pesos chilenos con IVA incluido durante los 12 meses del ciclo; reajuste únicamente anual según variación de la UF observada del Banco Central.',
    icon: ShieldCheck,
  },
] as const;

export function HomePageClient() {
  return (
    <PublicSiteShell>
      <HomeContent />
    </PublicSiteShell>
  );
}

function HomeContent() {
  const { isDark } = useSiteTheme();

  return (
    <div className="divide-y divide-transparent">
      {/* Executive Hero + Interactive Architectural Flow Canvas */}
      <section className="pt-10 pb-16 sm:pt-14 sm:pb-20 px-4 sm:px-8">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div
              className={cn(
                'inline-flex items-center gap-2.5 rounded-full border px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.15em]',
                isDark
                  ? 'border-[#D8C39E]/30 bg-white/[0.03] text-[#EDE0C8]'
                  : 'border-[#8C7148]/30 bg-white/80 text-[#6F5835]'
              )}
            >
              <span
                className={cn('h-1.5 w-1.5 rounded-full', isDark ? 'bg-[#D8C39E]' : 'bg-[#8C6F42]')}
                aria-hidden="true"
              />
              Arquitectura Financiera Multi-Rubro · Chile
            </div>

            <h1
              className={cn(
                'text-3xl sm:text-5xl lg:text-[3.35rem] font-semibold tracking-[-0.035em] leading-[1.06]',
                isDark ? 'text-[#EEF1F6]' : 'text-slate-950'
              )}
            >
              Cotice con rigor técnico, proteja su{' '}
              <span className={cn('editorial-italic font-normal', isDark ? 'text-[#D8C39E]' : 'text-[#7A5F36]')}>
                margen ex-IVA
              </span>{' '}
              y gobierne su F29 en vivo.
            </h1>

            <p
              className={cn(
                'text-base sm:text-lg leading-relaxed max-w-xl',
                isDark ? 'text-[#A3AFC2]' : 'text-slate-600'
              )}
            >
              FIGURA integra propuestas ejecutivas en PDF y Portal <code className="text-[0.92em]">/q</code>, cálculo especialista para 9 industrias chilenas, conciliación de tesorería y motor tributario SII en una plataforma sobria y trazable.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link href="/register">
                <Button
                  size="lg"
                  className={cn(
                    'font-semibold gap-2 px-6 tactile-press',
                    isDark
                      ? 'obsidian-shimmer bg-[#D8C39E] text-[#06070A] hover:bg-[#EDE0C8] shadow-[0_14px_34px_-12px_rgba(216,195,158,0.5)]'
                      : 'hairline-shimmer bg-[#0F172A] text-[#EDE0C8] hover:bg-[#1E293B] shadow-md'
                  )}
                >
                  Crear Cuenta
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/rubros">
                <Button
                  size="lg"
                  variant="outline"
                  className={cn(
                    'font-semibold gap-2 tactile-press',
                    isDark
                      ? 'border-white/15 bg-white/[0.04] text-[#EEF1F6] hover:bg-white/[0.09] hover:border-[#D8C39E]/40 hover:text-[#EDE0C8]'
                      : 'border-slate-300/90 bg-white/85 text-slate-900 hover:bg-white hover:border-[#8C7148]/50'
                  )}
                >
                  Explorar los 9 Rubros
                </Button>
              </Link>
              <Link
                href="/demo"
                className={cn(
                  'inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8C6F42]',
                  isDark ? 'text-[#D8C39E] hover:text-[#EDE0C8]' : 'text-[#7A5F36] hover:text-slate-950'
                )}
              >
                <FlaskConical className="h-3.5 w-3.5" />
                Evaluar en Demo aislada
              </Link>
            </div>

            <div
              className={cn(
                'pt-3 border-t flex flex-wrap items-center gap-x-6 gap-y-2 text-xs',
                isDark ? 'border-white/[0.08] text-[#96A1B5]' : 'border-slate-200/80 text-slate-600'
              )}
            >
              <span>Plan Semilla en $0</span>
              <span aria-hidden="true">·</span>
              <span>Logo en PDF desde Esencial · -15% Anual</span>
              <span aria-hidden="true">·</span>
              <Link
                href="/login"
                className={cn(
                  'font-semibold underline underline-offset-4',
                  isDark ? 'text-[#EDE0C8] hover:text-white' : 'text-slate-900 hover:text-[#7A5F36]'
                )}
              >
                ¿Ya tiene cuenta? Iniciar Sesión
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <ArchitecturalFlowCanvas isDark={isDark} />
          </div>
        </div>
      </section>

      {/* 3-Pillar Architectural Overview */}
      <section
        className={cn(
          'py-16 px-4 sm:px-8 border-t transition-colors duration-300',
          isDark ? 'border-white/[0.07]' : 'border-slate-200/75'
        )}
      >
        <div className="max-w-7xl mx-auto space-y-10">
          <Reveal>
            <div className="max-w-2xl space-y-2.5">
              <span
                className={cn(
                  'text-[11px] uppercase tracking-[0.16em] font-semibold block',
                  isDark ? 'text-[#D8C39E]' : 'text-[#7A5F36]'
                )}
              >
                Estructura del Ecosistema
              </span>
              <h2
                className={cn(
                  'text-2xl sm:text-4xl font-semibold tracking-tight',
                  isDark ? 'text-[#EEF1F6]' : 'text-slate-950'
                )}
              >
                Tres pilares para controlar cada proyecto desde la{' '}
                <span className={cn('editorial-italic font-normal', isDark ? 'text-[#D8C39E]' : 'text-[#7A5F36]')}>
                  propuesta hasta la caja
                </span>
              </h2>
            </div>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {THREE_PILLARS.map((pillar, idx) => {
              const Icon = pillar.icon;
              return (
                <Reveal key={pillar.href} delay={idx * 60}>
                  <SpotlightCard
                    variant={isDark ? 'obsidian' : 'light'}
                    className="p-6 sm:p-7 h-full flex flex-col justify-between gap-6"
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <span
                          className={cn(
                            'font-mono text-xs font-semibold tracking-widest',
                            isDark ? 'text-[#D8C39E]' : 'text-[#7A5F36]'
                          )}
                        >
                          {pillar.num}
                        </span>
                        <span
                          className={cn(
                            'h-10 w-10 rounded-2xl border flex items-center justify-center',
                            isDark
                              ? 'border-white/10 bg-white/[0.04] text-[#EDE0C8]'
                              : 'border-slate-200/90 bg-slate-900/[0.03] text-slate-900'
                          )}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        <p
                          className={cn(
                            'text-[11px] uppercase tracking-[0.14em] font-medium',
                            isDark ? 'text-[#96A1B5]' : 'text-slate-500'
                          )}
                        >
                          {pillar.eyebrow}
                        </p>
                        <h3
                          className={cn(
                            'text-xl font-semibold tracking-tight',
                            isDark ? 'text-[#EEF1F6]' : 'text-slate-950'
                          )}
                        >
                          {pillar.title}
                        </h3>
                      </div>
                      <p className={cn('text-sm leading-relaxed', isDark ? 'text-[#A3AFC2]' : 'text-slate-600')}>
                        {pillar.description}
                      </p>
                    </div>

                    <Link
                      href={pillar.href}
                      className={cn(
                        'inline-flex items-center gap-2 text-xs font-semibold tracking-wide group/cta focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8C6F42] rounded',
                        isDark ? 'text-[#EDE0C8] hover:text-white' : 'text-slate-900 hover:text-[#7A5F36]'
                      )}
                    >
                      {pillar.cta}
                      <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover/cta:translate-x-1" />
                    </Link>
                  </SpotlightCard>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* Dual AI Copilots Spotlight (CRO -> Crecimiento Inteligente IA) */}
      <section
        className={cn(
          'py-16 px-4 sm:px-8 border-t transition-colors duration-300',
          isDark ? 'border-white/[0.07]' : 'border-slate-200/75'
        )}
      >
        <div className="max-w-7xl mx-auto space-y-10">
          <Reveal>
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
              <div className="max-w-2xl space-y-2.5">
                <span
                  className={cn(
                    'inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.16em] font-semibold',
                    isDark ? 'text-[#D8C39E]' : 'text-[#7A5F36]'
                  )}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Copilotos Conversacionales IA · Suite Pro
                </span>
                <h2
                  className={cn(
                    'text-2xl sm:text-4xl font-semibold tracking-tight',
                    isDark ? 'text-[#EEF1F6]' : 'text-slate-950'
                  )}
                >
                  Dos chatbots expertos integrados{' '}
                  <span className={cn('editorial-italic font-normal', isDark ? 'text-[#D8C39E]' : 'text-[#7A5F36]')}>
                    dentro de cada proyecto
                  </span>
                </h2>
                <p className={cn('text-sm sm:text-base leading-relaxed', isDark ? 'text-[#A3AFC2]' : 'text-slate-600')}>
                  Calibrados para los 9 rubros y la tributación chilena. Disponibles desde Operación Esencial (30 consultas/mes) y desplegados a máxima capacidad en{' '}
                  <strong className={isDark ? 'text-[#EEF1F6]' : 'text-slate-900'}>
                    Crecimiento Inteligente IA (250 consultas/mes + OCR + Excel F29)
                  </strong>.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <Link href="/demo?plan=growth&next=/events">
                  <Button
                    className={cn(
                      'font-semibold gap-2 tactile-press',
                      isDark
                        ? 'bg-[#D8C39E] text-[#06070A] hover:bg-[#EDE0C8]'
                        : 'bg-[#0F172A] text-[#EDE0C8] hover:bg-[#1E293B]'
                    )}
                  >
                    <FlaskConical className="h-3.5 w-3.5" />
                    Probar Chatbots IA en Demo
                  </Button>
                </Link>
                <Link href="/planes">
                  <Button
                    variant="outline"
                    className={cn(
                      'font-semibold gap-1.5 tactile-press',
                      isDark
                        ? 'border-white/15 bg-white/[0.04] text-[#EEF1F6] hover:bg-white/[0.09]'
                        : 'border-slate-300 bg-white/85 text-slate-900 hover:bg-white'
                    )}
                  >
                    Ver Crecimiento IA
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </div>
            </div>
          </Reveal>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {AI_COPILOTS.map((bot, idx) => {
              const BotIcon = bot.icon;
              return (
                <Reveal key={bot.title} delay={idx * 70}>
                  <SpotlightCard
                    variant={isDark ? 'obsidian-luxury' : 'light'}
                    className={cn(
                      'rounded-3xl p-6 sm:p-7 h-full flex flex-col justify-between gap-5',
                      !isDark && 'glass-luxury ring-1 ring-[#8C7148]/20'
                    )}
                  >
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={cn(
                            'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold',
                            isDark
                              ? 'border-[#D8C39E]/30 bg-[#D8C39E]/10 text-[#EDE0C8]'
                              : 'border-[#8C7148]/30 bg-[#FBF7EF] text-[#6A522D]'
                          )}
                        >
                          <Sparkles className="h-3 w-3" />
                          {bot.badge}
                        </span>
                        <span
                          className={cn(
                            'h-10 w-10 rounded-2xl border flex items-center justify-center',
                            isDark
                              ? 'border-white/12 bg-white/[0.04] text-[#EDE0C8]'
                              : 'border-slate-200/90 bg-slate-900/[0.03] text-slate-900'
                          )}
                        >
                          <BotIcon className="h-4 w-4" />
                        </span>
                      </div>

                      <div className="space-y-1">
                        <p
                          className={cn(
                            'text-[11px] uppercase tracking-[0.14em] font-medium',
                            isDark ? 'text-[#96A1B5]' : 'text-slate-500'
                          )}
                        >
                          {bot.role}
                        </p>
                        <h3
                          className={cn(
                            'text-xl font-semibold tracking-tight',
                            isDark ? 'text-[#EEF1F6]' : 'text-slate-950'
                          )}
                        >
                          {bot.title}
                        </h3>
                      </div>

                      <p className={cn('text-sm leading-relaxed', isDark ? 'text-[#A3AFC2]' : 'text-slate-600')}>
                        {bot.body}
                      </p>
                    </div>

                    <div
                      className={cn(
                        'rounded-2xl border px-4 py-3 text-xs leading-relaxed font-medium',
                        isDark
                          ? 'border-white/10 bg-[#06070A]/70 text-[#EDE0C8]'
                          : 'border-slate-200/90 bg-slate-50/90 text-slate-800'
                      )}
                    >
                      <span
                        className={cn(
                          'block text-[10px] uppercase tracking-[0.14em] mb-1 font-semibold',
                          isDark ? 'text-[#96A1B5]' : 'text-slate-500'
                        )}
                      >
                        Consulta de ejemplo en vivo
                      </span>
                      {bot.promptExample}
                    </div>
                  </SpotlightCard>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* High-Value Operational Loop & Retention Showcase */}
      <section
        className={cn(
          'py-16 px-4 sm:px-8 border-t transition-colors duration-300',
          isDark ? 'border-white/[0.07] bg-[#080A10]/60' : 'border-slate-200/75 bg-[#F8F6F1]/75'
        )}
      >
        <div className="max-w-7xl mx-auto space-y-10">
          <Reveal>
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
              <div className="max-w-2xl space-y-2.5">
                <span
                  className={cn(
                    'text-[11px] uppercase tracking-[0.16em] font-semibold block',
                    isDark ? 'text-[#D8C39E]' : 'text-[#7A5F36]'
                  )}
                >
                  Valor Operativo Real · De la Cotización al Terreno
                </span>
                <h2
                  className={cn(
                    'text-2xl sm:text-4xl font-semibold tracking-tight',
                    isDark ? 'text-[#EEF1F6]' : 'text-slate-950'
                  )}
                >
                  Herramientas que convencen a su cliente y{' '}
                  <span className={cn('editorial-italic font-normal', isDark ? 'text-[#D8C39E]' : 'text-[#7A5F36]')}>
                    blindan su operación diaria
                  </span>
                </h2>
                <p className={cn('text-sm sm:text-base leading-relaxed', isDark ? 'text-[#A3AFC2]' : 'text-slate-600')}>
                  Cada función de FIGURA resuelve fricciones reales de empresas chilenas: cerrar más rápido, delegar a terreno sin filtrar precios y resguardar la utilidad ex-IVA.
                </p>
              </div>
              <Link href="/demo?plan=growth&next=/especialidad" className="shrink-0">
                <Button
                  variant="outline"
                  className={cn(
                    'font-semibold gap-2 tactile-press',
                    isDark
                      ? 'border-[#D8C39E]/35 bg-white/[0.04] text-[#EDE0C8] hover:bg-white/[0.09]'
                      : 'border-[#8C6F42]/35 bg-white text-slate-900 hover:bg-[#FBF7EF]'
                  )}
                >
                  <FlaskConical className="h-3.5 w-3.5" />
                  Probar Flujo Completo en Demo
                </Button>
              </Link>
            </div>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {OPERATIONAL_VALUE_DRIVERS.map((item, idx) => {
              const DriverIcon = item.icon;
              return (
                <Reveal key={item.title} delay={idx * 60}>
                  <div
                    className={cn(
                      'rounded-3xl border p-6 sm:p-7 h-full flex flex-col justify-between gap-4 transition-colors',
                      isDark
                        ? 'obsidian-glass border-white/[0.09] hover:border-[#D8C39E]/35'
                        : 'bg-white/95 border-slate-200/90 shadow-2xs hover:border-[#8C7148]/40'
                    )}
                  >
                    <div className="space-y-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={cn(
                            'text-[10px] uppercase tracking-[0.14em] font-bold px-2.5 py-1 rounded-full border',
                            isDark
                              ? 'border-[#D8C39E]/25 bg-[#D8C39E]/10 text-[#EDE0C8]'
                              : 'border-[#8C7148]/25 bg-[#FBF7EF] text-[#6A522D]'
                          )}
                        >
                          {item.badge}
                        </span>
                        <span
                          className={cn(
                            'h-9 w-9 rounded-xl border flex items-center justify-center shrink-0',
                            isDark
                              ? 'border-white/10 bg-white/[0.04] text-[#D8C39E]'
                              : 'border-slate-200 bg-slate-50 text-[#7A5F36]'
                          )}
                        >
                          <DriverIcon className="h-4 w-4" />
                        </span>
                      </div>

                      <h3 className={cn('text-lg sm:text-xl font-semibold tracking-tight', isDark ? 'text-[#EEF1F6]' : 'text-slate-950')}>
                        {item.title}
                      </h3>
                      <p className={cn('text-sm leading-relaxed', isDark ? 'text-[#A3AFC2]' : 'text-slate-600')}>
                        {item.body}
                      </p>
                    </div>

                    <div
                      className={cn(
                        'pt-3 border-t text-xs font-semibold flex items-center gap-2',
                        isDark ? 'border-white/[0.08] text-[#7FD3B6]' : 'border-slate-200/80 text-[#245A4C]'
                      )}
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-current shrink-0" aria-hidden="true" />
                      <span>{item.roi}</span>
                    </div>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* Sober Institutional Guarantees */}
      <section
        className={cn(
          'py-16 px-4 sm:px-8 border-t transition-colors duration-300',
          isDark ? 'border-white/[0.07] bg-[#0B0D13]/40' : 'border-slate-200/75 bg-white/45'
        )}
      >
        <div className="max-w-7xl mx-auto space-y-10">
          <Reveal>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="max-w-2xl space-y-2">
                <span
                  className={cn(
                    'text-[11px] uppercase tracking-[0.16em] font-semibold block',
                    isDark ? 'text-[#D8C39E]' : 'text-[#7A5F36]'
                  )}
                >
                  Garantías Institucionales
                </span>
                <h2
                  className={cn(
                    'text-2xl sm:text-3xl font-semibold tracking-tight',
                    isDark ? 'text-[#EEF1F6]' : 'text-slate-950'
                  )}
                >
                  Ingeniería verificable en tributación chilena y resguardo operacional
                </h2>
              </div>
              <Link
                href="/empresa"
                className={cn(
                  'inline-flex items-center gap-1.5 text-xs font-semibold shrink-0',
                  isDark ? 'text-[#D8C39E] hover:text-[#EDE0C8]' : 'text-[#7A5F36] hover:text-slate-950'
                )}
              >
                Ver arquitectura de seguridad e institucionalidad
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </Reveal>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {INSTITUTIONAL_GUARANTEES.map((item, idx) => {
              const Icon = item.icon;
              return (
                <Reveal key={item.title} delay={idx * 50}>
                  <div
                    className={cn(
                      'rounded-2xl border p-5 h-full space-y-3',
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
                    <h3 className={cn('text-sm font-semibold', isDark ? 'text-[#EEF1F6]' : 'text-slate-900')}>
                      {item.title}
                    </h3>
                    <p className={cn('text-xs leading-relaxed', isDark ? 'text-[#A3AFC2]' : 'text-slate-600')}>
                      {item.body}
                    </p>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* Executive Conversion Strip */}
      <section className="py-14 px-4 sm:px-8">
        <div className="max-w-5xl mx-auto">
          <SpotlightCard
            variant={isDark ? 'obsidian-luxury' : 'light'}
            className={cn(
              'rounded-3xl p-7 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6',
              !isDark && 'glass-luxury ring-1 ring-[#8C7148]/25'
            )}
          >
            <div className="space-y-2 max-w-xl">
              <p
                className={cn(
                  'text-[11px] uppercase tracking-[0.15em] font-semibold',
                  isDark ? 'text-[#D8C39E]' : 'text-[#7A5F36]'
                )}
              >
                Implementación Inmediata
              </p>
              <h2 className={cn('text-xl sm:text-2xl font-semibold tracking-tight', isDark ? 'text-[#EEF1F6]' : 'text-slate-950')}>
                Configure su espacio real o inspeccione su rubro antes de decidir
              </h2>
              <p className={cn('text-xs sm:text-sm leading-relaxed', isDark ? 'text-[#A3AFC2]' : 'text-slate-600')}>
                Inicie sin costo en el Plan Semilla ($0), acceda a su cuenta corporativa o recorra los 9 rubros especializados.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link href="/register">
                <Button
                  size="lg"
                  className={cn(
                    'font-semibold gap-2 tactile-press',
                    isDark
                      ? 'bg-[#D8C39E] text-[#06070A] hover:bg-[#EDE0C8]'
                      : 'bg-[#0F172A] text-[#EDE0C8] hover:bg-[#1E293B]'
                  )}
                >
                  Crear Cuenta
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/planes">
                <Button
                  size="lg"
                  variant="outline"
                  className={cn(
                    'font-semibold tactile-press',
                    isDark
                      ? 'border-white/15 bg-white/[0.04] text-[#EEF1F6] hover:bg-white/[0.1]'
                      : 'border-slate-300 bg-white/85 text-slate-900 hover:bg-white'
                  )}
                >
                  Ver Planes CLP
                </Button>
              </Link>
            </div>
          </SpotlightCard>
        </div>
      </section>
    </div>
  );
}

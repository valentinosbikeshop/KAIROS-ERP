'use client';

import { useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  FileText,
  FlaskConical,
  Layers,
  ListTree,
  Receipt,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { PublicSiteShell, useSiteTheme } from './public-site-shell';
import { SpotlightCard } from '@/components/ui/motion-primitives';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface PlatformCapabilityTab {
  id: string;
  shortLabel: string;
  eyebrow: string;
  title: string;
  availability: string;
  summary: string;
  bullets: [string, string, string];
  schematicTitle: string;
  schematicRows: Array<{ label: string; spec: string; detail: string }>;
  icon: typeof FileText;
}

const PLATFORM_TABS: PlatformCapabilityTab[] = [
  {
    id: 'cotizador-portal',
    shortLabel: 'Cotizador PDF, Radar /q & Terreno',
    eyebrow: '01 · Cierre Comercial B2B & Ejecución',
    title: 'Cotizador PDF con Logo, Radar en Portal /q, WhatsApp B2B y Orden de Terreno',
    availability: 'Logo en PDF + Orden Terreno + Radar /q desde Operación Esencial ($39.990/mes) · Logo en Portal /q desde Crecimiento IA ($79.990/mes)',
    summary:
      'Transforma presupuestos técnicos en propuestas PDF con su propio logo, enlaces interactivos /q/[token] con radar de apertura en vivo, envío ejecutivo por WhatsApp B2B y hojas operativas sin precios para su equipo de terreno.',
    bullets: [
      'Propuesta PDF A4 con su Logo corporativo y datos bancarios desde Operación Esencial, más Orden Operativa en PDF ocultando precios y márgenes para obra, cocina o montaje.',
      'Portal /q/[token] con Radar Comercial en tiempo real («Visto por cliente»), despacho en 1 clic por WhatsApp B2B y aceptación formal con RUT.',
      'Memoria Comercial automática por cliente (historial de cierre y margen neto promedio) y Marca Blanca 100% en Corporativo & Escala.',
    ],
    schematicTitle: 'Ciclo de Emisión, Radar, Cierre y Terreno',
    schematicRows: [
      {
        label: '1. PDF con Logo + WhatsApp B2B',
        spec: 'Logo desde Esencial · 1-clic WA',
        detail: 'Despacho formal con montos CLP/UF/USD e instrucciones bancarias de abono.',
      },
      {
        label: '2. Radar /q & Firma con RUT',
        spec: 'Contador de aperturas + Fecha/RUT',
        detail: 'Notifica lecturas del cliente en vivo y registra su aceptación trazable.',
      },
      {
        label: '3. Orden Operativa de Terreno',
        spec: 'PDF interno · $0 precios visibles',
        detail: 'Entrega cantidades, partidas e hitos al equipo técnico sin filtrar su margen.',
      },
    ],
    icon: FileText,
  },
  {
    id: 'consolidacion-padre-hijo',
    shortLabel: 'Consolidación Padre/Hijo',
    eyebrow: '02 · Resguardo de Estructura de Costos',
    title: 'Consolidación Padre/Hijo, Recetas y Prorrateo Unitario',
    availability: 'Incluido desde Operación Esencial ($39.990/mes) o módulo individual',
    summary:
      'Agrupa sub-partidas de insumos, cuadrillas, traslados o equipos bajo una partida madre comercial, ocultando sus costos unitarios frente al cliente y manteniendo trazabilidad interna.',
    bullets: [
      'Jerarquía padre/hijo para armar APU de obra, escandallos gastronómicos, riders audiovisuales o paquetes por pasajero.',
      'Ocultamiento selectivo del desglose interno en el PDF comercial y en el Portal /q mostrando únicamente el ítem consolidado.',
      'Prorrateo automático por unidad comercial (PAX, m², ración u Orden de Trabajo) al escalar cantidades.',
    ],
    schematicTitle: 'Arquitectura de Partida Compuesta',
    schematicRows: [
      {
        label: 'Sub-partida Hija A (Interna)',
        spec: 'Factura afecta · IVA 19% recuperable',
        detail: 'Insumos, materiales o equipamiento arrendado con costo neto exacto.',
      },
      {
        label: 'Sub-partida Hija B (Interna)',
        spec: 'Boleta honorarios · Retención 15,25%',
        detail: 'Especialistas, staff técnico o cuadrilla con política de retención definida.',
      },
      {
        label: 'Partida Madre (Vista Cliente)',
        spec: '1 línea consolidada en PDF y /q',
        detail: 'Expone descripción ejecutiva y valor total sin revelar márgenes ni proveedores.',
      },
    ],
    icon: Layers,
  },
  {
    id: 'motor-sii-f29',
    shortLabel: 'Motor Tributario SII & F29',
    eyebrow: '03 · Ingeniería Tributaria Chilena',
    title: 'Motor SII: IVA 19%, Exento, Retención 15,25% y Proyección F29',
    availability: 'Cálculo base en todos los planes · Flujo de caja SII y F29 desde Operación Esencial',
    summary:
      'Separa con rigor contable el flujo de caja bancario (con impuestos) de la utilidad operacional real (ex-IVA), evitando los errores clásicos de planillas manuales en Chile.',
    bullets: [
      'Extracción matemática de IVA Crédito desde montos brutos de factura (/ 1,19) en lugar de multiplicar por 0,19 sobre el total.',
      'Soporte nativo para ventas afectas (19%), partidas exentas, Sociedades de Profesionales (Art. 12 E N°8), Exportación (Art. 12 E N°17) y gastos reembolsables (Art. 16 DL 825).',
      'Aplicación de retención de Boletas de Honorarios Ley 21.133 (15,25% vigente) configurable: retenida al prestador, asumida por la empresa (gross-up / 0,8475) o compartida 50/50.',
    ],
    schematicTitle: 'Reglas de Liquidación Tributaria Verificables',
    schematicRows: [
      {
        label: 'IVA Crédito en Facturas',
        spec: 'Neto = Bruto / 1,19',
        detail: 'Evita inflar el crédito fiscal y distorsionar el saldo a pagar del F29.',
      },
      {
        label: 'Retención Ley 21.133',
        spec: 'Tasa 15,25% configurable',
        detail: 'Integra la retención de terceros directamente en la provisión mensual F29.',
      },
      {
        label: 'Exentos & Pass-Through',
        spec: 'Art. 12 E · Art. 16 DL 825',
        detail: 'No contamina el IVA Débito con suplidos notariales ni pauta reembolsable.',
      },
    ],
    icon: Receipt,
  },
  {
    id: 'suite-ia-ocr',
    shortLabel: 'Copilotos IA & OCR',
    eyebrow: '04 · Copilotos Conversacionales & Back-Office IA',
    title: 'Chatbots Asesor CFO + Borradores IA, OCR Documental y RCV',
    availability: '30 consultas/mes en Esencial · 250 consultas/mes + Prioridad CFO en Crecimiento IA ($79.990/mes) · 800 en Escala',
    summary:
      'Integra dos chatbots especializados directamente dentro de cada proyecto —un Analista CFO para auditar márgenes e impacto F29 y un Asistente de Borradores para estructurar partidas—, junto con lectura OCR multimodal de proveedores y conciliación RCV.',
    bullets: [
      'Chatbot Asesor Financiero IA (Analista CFO) en Presupuesto Oficial: evalúa utilidad neta ex-IVA, exposición F29 (IVA / 1,19 y retención 15,25%) y alerta partidas con margen débil u omisiones del rubro.',
      'Chatbot Asistente de Borradores IA en Borrador de Costos: consolida/desagrupa jerarquías padre-hijo, reordena costos, ajusta tarifas por instrucción escrita e ingesta PDF, Excel o fotos.',
      'Desglose automático de costos por industria, conciliador de cartola bancaria / RCV SII y exportación de reportes P&L y libro F29 en Excel.',
    ],
    schematicTitle: 'Arquitectura Dual de Copilotos + OCR',
    schematicRows: [
      {
        label: '1. Asistente de Borradores IA',
        spec: 'Pestaña Borrador · Acciones en vivo',
        detail: 'Agrupa partidas padre/hijo, reordena costos y extrae facturas PDF/XLSX/Fotos conversando.',
      },
      {
        label: '2. Asesor Financiero IA (CFO)',
        spec: 'Pestaña Presupuesto Oficial · SII',
        detail: 'Audita rentabilidad ex-IVA, IVA Crédito/Débito, honorarios 15,25% y riesgos de margen.',
      },
      {
        label: '3. Cierre RCV & Excel F29',
        spec: '250 créditos/mes en Crecimiento IA',
        detail: 'Cruce con Registro de Compras y Ventas SII y respaldo contable listo para declaración.',
      },
    ],
    icon: Sparkles,
  },
  {
    id: 'gobernanza-rbac',
    shortLabel: 'Gobernanza RBAC',
    eyebrow: '05 · Control Interno Corporativo',
    title: 'Gobernanza RBAC, Piso de Margen y Auditoría',
    availability: 'Disponible en Corporativo & Escala ($139.990/mes) o módulo Equipo & Gobernanza',
    summary:
      'Permite delegar la operación comercial y de terreno sin exponer tesorería global, costos confidenciales ni permitir descuentos bajo el umbral mínimo definido por gerencia.',
    bullets: [
      'Seis perfiles granulares (RBAC): Propietario, Administrador, Comercial, Operaciones/Terreno, Finanzas y Contador en modo solo lectura.',
      'Regla de piso de margen mínimo con bloqueo o requerimiento de visación gerencial antes de emitir propuestas con baja rentabilidad.',
      'Bitácora de auditoría sobre modificaciones críticas de costos, estados de proyecto, usuarios y parámetros tributarios.',
    ],
    schematicTitle: 'Matriz de Segregación de Funciones',
    schematicRows: [
      {
        label: 'Dirección / Finanzas',
        spec: 'Visibilidad 360° + Tesorería y F29',
        detail: 'Gobierno completo de márgenes, cuentas bancarias, usuarios y auditoría.',
      },
      {
        label: 'Comercial / Operaciones',
        spec: 'Cotización y ejecución acotada',
        detail: 'Opera proyectos y partidas respetando el piso de margen autorizado.',
      },
      {
        label: 'Contabilidad Externa',
        spec: 'Acceso de solo lectura tributaria',
        detail: 'Consulta respaldos, conciliación RCV y descargas F29 sin alterar datos.',
      },
    ],
    icon: ShieldCheck,
  },
];

export function PlataformaPageClient() {
  return (
    <PublicSiteShell>
      <PlataformaContent />
    </PublicSiteShell>
  );
}

function PlataformaContent() {
  const { isDark } = useSiteTheme();
  const reduceMotion = useReducedMotion();
  const [activeIdx, setActiveIdx] = useState(0);
  const current = PLATFORM_TABS[activeIdx];
  const CurrentIcon = current.icon;

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      setActiveIdx((prev) => (prev + 1) % PLATFORM_TABS.length);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setActiveIdx((prev) => (prev - 1 + PLATFORM_TABS.length) % PLATFORM_TABS.length);
    }
  };

  return (
    <div className="py-10 sm:py-14 px-4 sm:px-8">
      <div className="max-w-7xl mx-auto space-y-12">
        {/* Header */}
        <div className="max-w-3xl space-y-3">
          <span
            className={cn(
              'text-[11px] uppercase tracking-[0.16em] font-semibold block',
              isDark ? 'text-[#D8C39E]' : 'text-[#7A5F36]'
            )}
          >
            Arquitectura de Producto
          </span>
          <h1
            className={cn(
              'text-3xl sm:text-5xl font-semibold tracking-[-0.03em] leading-[1.08]',
              isDark ? 'text-[#EEF1F6]' : 'text-slate-950'
            )}
          >
            Cinco motores integrados para operar con{' '}
            <span className={cn('editorial-italic font-normal', isDark ? 'text-[#D8C39E]' : 'text-[#7A5F36]')}>
              exactitud financiera
            </span>
          </h1>
          <p className={cn('text-sm sm:text-base leading-relaxed', isDark ? 'text-[#A3AFC2]' : 'text-slate-600')}>
            Inspeccione cada capa técnica de FIGURA: desde la emisión comercial en PDF y Portal <code className="text-[0.92em]">/q</code> hasta la liquidación tributaria SII y el gobierno por roles.
          </p>
        </div>

        {/* Interactive Tabbed Showcase */}
        <section className="space-y-6">
          <div
            role="tablist"
            aria-label="Capas de la plataforma FIGURA"
            onKeyDown={handleTabKeyDown}
            className={cn(
              'flex flex-wrap items-center gap-1.5 rounded-2xl p-1.5 border',
              isDark ? 'border-white/[0.08] bg-white/[0.03]' : 'border-slate-200/85 bg-white/75'
            )}
          >
            {PLATFORM_TABS.map((tab, idx) => {
              const active = idx === activeIdx;
              const TabIcon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  id={`plat-tab-${tab.id}`}
                  aria-selected={active}
                  aria-controls={`plat-panel-${tab.id}`}
                  tabIndex={active ? 0 : -1}
                  onClick={() => setActiveIdx(idx)}
                  className={cn(
                    'relative px-3.5 py-2.5 rounded-xl text-xs sm:text-[13px] font-semibold transition-colors flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8C6F42]',
                    active
                      ? isDark
                        ? 'text-[#06070A]'
                        : 'text-[#EDE0C8]'
                      : isDark
                      ? 'text-[#A3AFC2] hover:text-[#EEF1F6]'
                      : 'text-slate-600 hover:text-slate-950'
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="plataforma-tab-pill"
                      className={cn(
                        'absolute inset-0 rounded-xl',
                        isDark ? 'bg-[#D8C39E]' : 'bg-[#0F172A]'
                      )}
                      transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 400, damping: 34 }}
                      aria-hidden="true"
                    />
                  )}
                  <TabIcon className="relative z-10 h-3.5 w-3.5 shrink-0" />
                  <span className="relative z-10">{tab.shortLabel}</span>
                </button>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={current.id}
              role="tabpanel"
              id={`plat-panel-${current.id}`}
              aria-labelledby={`plat-tab-${current.id}`}
              initial={reduceMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            >
              <SpotlightCard
                variant={isDark ? 'obsidian-luxury' : 'light'}
                className={cn(
                  'rounded-3xl p-6 sm:p-10',
                  !isDark && 'glass-luxury ring-1 ring-[#8C7148]/25'
                )}
              >
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
                  {/* Left: Specification */}
                  <div className="lg:col-span-7 space-y-5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span
                        className={cn(
                          'h-9 w-9 rounded-xl border flex items-center justify-center',
                          isDark
                            ? 'border-[#D8C39E]/30 bg-[#D8C39E]/12 text-[#EDE0C8]'
                            : 'border-[#8C7148]/25 bg-[#8C7148]/10 text-[#7A5F36]'
                        )}
                      >
                        <CurrentIcon className="h-4 w-4" />
                      </span>
                      <span
                        className={cn(
                          'text-xs uppercase tracking-[0.15em] font-semibold',
                          isDark ? 'text-[#D8C39E]' : 'text-[#7A5F36]'
                        )}
                      >
                        {current.eyebrow}
                      </span>
                    </div>

                    <h2
                      className={cn(
                        'text-2xl sm:text-3xl font-semibold tracking-tight leading-snug',
                        isDark ? 'text-[#EEF1F6]' : 'text-slate-950'
                      )}
                    >
                      {current.title}
                    </h2>

                    <p className={cn('text-sm sm:text-base leading-relaxed', isDark ? 'text-[#A3AFC2]' : 'text-slate-600')}>
                      {current.summary}
                    </p>

                    <ul className="space-y-3 pt-1">
                      {current.bullets.map((b) => (
                        <li key={b} className="flex items-start gap-2.5 text-xs sm:text-sm leading-relaxed">
                          <CheckCircle2
                            className={cn(
                              'h-4 w-4 shrink-0 mt-0.5',
                              isDark ? 'text-[#7FD3B6]' : 'text-[#245A4C]'
                            )}
                          />
                          <span className={isDark ? 'text-[#EEF1F6]' : 'text-slate-800'}>{b}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="pt-2">
                      <Badge
                        className={cn(
                          'text-[11px] font-medium border px-3 py-1 whitespace-normal text-left',
                          isDark
                            ? 'bg-white/[0.04] text-[#C5CEDB] border-white/12'
                            : 'bg-slate-900/[0.04] text-slate-700 border-slate-200'
                        )}
                      >
                        {current.availability}
                      </Badge>
                    </div>
                  </div>

                  {/* Right: Verifiable Architectural Schematic */}
                  <div
                    className={cn(
                      'lg:col-span-5 rounded-2xl border p-5 sm:p-6 space-y-4',
                      isDark
                        ? 'border-white/10 bg-[#06070A]/75'
                        : 'border-slate-200/90 bg-white/90 shadow-2xs'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2 pb-3 border-b border-border/40">
                      <span
                        className={cn(
                          'text-[11px] uppercase tracking-[0.14em] font-semibold',
                          isDark ? 'text-[#EDE0C8]' : 'text-slate-900'
                        )}
                      >
                        {current.schematicTitle}
                      </span>
                      <span
                        className={cn(
                          'font-mono text-[10px]',
                          isDark ? 'text-[#96A1B5]' : 'text-slate-500'
                        )}
                      >
                        SII · CLP
                      </span>
                    </div>

                    <div className="space-y-3">
                      {current.schematicRows.map((row) => (
                        <div
                          key={row.label}
                          className={cn(
                            'rounded-xl border p-3.5 space-y-1',
                            isDark
                              ? 'border-white/[0.07] bg-white/[0.02]'
                              : 'border-slate-200/80 bg-slate-50/75'
                          )}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <span
                              className={cn(
                                'text-xs font-semibold',
                                isDark ? 'text-[#EEF1F6]' : 'text-slate-900'
                              )}
                            >
                              {row.label}
                            </span>
                            <code
                              className={cn(
                                'text-[10px] font-mono px-2 py-0.5 rounded-md',
                                isDark
                                  ? 'bg-[#D8C39E]/12 text-[#EDE0C8]'
                                  : 'bg-[#8C7148]/12 text-[#6F5835]'
                              )}
                            >
                              {row.spec}
                            </code>
                          </div>
                          <p className={cn('text-xs leading-relaxed', isDark ? 'text-[#A3AFC2]' : 'text-slate-600')}>
                            {row.detail}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </SpotlightCard>
            </motion.div>
          </AnimatePresence>
        </section>

        {/* Always-Visible Dual AI Chatbots Architecture Strip */}
        <section
          className={cn(
            'rounded-3xl border p-6 sm:p-8 space-y-6',
            isDark
              ? 'bg-gradient-to-br from-[#D8C39E]/[0.08] via-[#0D1119]/90 to-[#0B0E15]/95 border-[#D8C39E]/30'
              : 'bg-gradient-to-br from-[#FBF7EF] via-white to-[#F6EFE2]/75 border-[#8C6F42]/30 shadow-xs'
          )}
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <span
                className={cn(
                  'inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.15em] font-bold',
                  isDark ? 'text-[#D8C39E]' : 'text-[#6A522D]'
                )}
              >
                <Sparkles className="h-3.5 w-3.5" />
                Copilotos Conversacionales Activos por Proyecto
              </span>
              <h2 className={cn('text-xl sm:text-2xl font-semibold tracking-tight', isDark ? 'text-[#EEF1F6]' : 'text-slate-950')}>
                ¿Dónde operan los chatbots IA dentro del flujo operativo?
              </h2>
              <p className={cn('text-xs sm:text-sm leading-relaxed', isDark ? 'text-[#A3AFC2]' : 'text-slate-600')}>
                Al abrir cualquier proyecto en FIGURA, dispone de dos asistentes flotantes especializados según la etapa presupuestaria, potenciados al máximo en{' '}
                <strong className={isDark ? 'text-[#EEF1F6]' : 'text-slate-900'}>Crecimiento Inteligente IA ($79.990/mes)</strong>.
              </p>
            </div>
            <Link href="/demo?plan=growth&next=/events" className="shrink-0">
              <Button
                className={cn(
                  'font-semibold gap-2 tactile-press',
                  isDark
                    ? 'bg-[#D8C39E] text-[#06070A] hover:bg-[#EDE0C8]'
                    : 'bg-[#0F172A] text-[#EDE0C8] hover:bg-[#1E293B]'
                )}
              >
                <FlaskConical className="h-3.5 w-3.5" />
                Abrir Proyecto Demo con Chatbots IA
              </Button>
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div
              className={cn(
                'rounded-2xl border p-5 space-y-2.5',
                isDark ? 'border-white/10 bg-[#06070A]/75' : 'border-slate-200/90 bg-white/95'
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-sm font-semibold">
                  <ListTree className={cn('h-4 w-4', isDark ? 'text-[#D8C39E]' : 'text-[#7A5F36]')} />
                  <span className={isDark ? 'text-[#EEF1F6]' : 'text-slate-950'}>1. Asistente de Borradores IA</span>
                </span>
                <code
                  className={cn(
                    'text-[10px] font-mono px-2 py-0.5 rounded-md',
                    isDark ? 'bg-white/[0.06] text-[#EDE0C8]' : 'bg-slate-100 text-slate-700'
                  )}
                >
                  Pestaña Borrador de Costos
                </code>
              </div>
              <p className={cn('text-xs leading-relaxed', isDark ? 'text-[#A3AFC2]' : 'text-slate-600')}>
                Ejecuta acciones directas sobre la planilla preliminar: agrupa sub-partidas en ítems madre padre/hijo, desarma grupos, ordena costos, modifica montos y extrae ítems desde PDF, Excel o fotos de proveedores.
              </p>
            </div>

            <div
              className={cn(
                'rounded-2xl border p-5 space-y-2.5',
                isDark ? 'border-white/10 bg-[#06070A]/75' : 'border-slate-200/90 bg-white/95'
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-sm font-semibold">
                  <Bot className={cn('h-4 w-4', isDark ? 'text-[#D8C39E]' : 'text-[#7A5F36]')} />
                  <span className={isDark ? 'text-[#EEF1F6]' : 'text-slate-950'}>2. Asesor Financiero IA (Analista CFO)</span>
                </span>
                <code
                  className={cn(
                    'text-[10px] font-mono px-2 py-0.5 rounded-md',
                    isDark ? 'bg-white/[0.06] text-[#EDE0C8]' : 'bg-slate-100 text-slate-700'
                  )}
                >
                  Pestaña Presupuesto Oficial
                </code>
              </div>
              <p className={cn('text-xs leading-relaxed', isDark ? 'text-[#A3AFC2]' : 'text-slate-600')}>
                Revisa las partidas aprobadas con criterio CFO chileno: calcula utilidad neta real ex-IVA, saldo estimado en F29 (IVA Débito vs Crédito / 1,19 y retención 15,25%) y sugiere ajustes sobre márgenes débiles.
              </p>
            </div>
          </div>
        </section>

        {/* 5-Step End-to-End Value Chain Strip */}
        <section
          className={cn(
            'rounded-3xl border p-6 sm:p-8 space-y-5',
            isDark ? 'obsidian-glass border-white/10' : 'bg-white/90 border-slate-200/85 shadow-2xs'
          )}
        >
          <div className="space-y-1 max-w-2xl">
            <span
              className={cn(
                'text-[11px] uppercase tracking-[0.15em] font-semibold block',
                isDark ? 'text-[#D8C39E]' : 'text-[#7A5F36]'
              )}
            >
              Trazabilidad Continua de Punta a Punta
            </span>
            <h2 className={cn('text-xl sm:text-2xl font-semibold tracking-tight', isDark ? 'text-[#EEF1F6]' : 'text-slate-950')}>
              Del cálculo técnico especialista al Formulario 29 sin salir de la plataforma
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {[
              {
                step: '01',
                title: 'Especialidad 1-Clic',
                desc: 'Calcule PAX, EDP, escandallo, m² u horas UF e inyecte las partidas al proyecto.',
              },
              {
                step: '02',
                title: 'Borrador IA + Memoria',
                desc: 'Autocomplete clientes con margen histórico, lea PDF/Excel con OCR y agrupe ítems.',
              },
              {
                step: '03',
                title: 'CFO IA + PDF con Logo',
                desc: 'Audite margen ex-IVA con el Asesor CFO y emita propuesta PDF con su logo.',
              },
              {
                step: '04',
                title: 'Radar /q & Orden Terreno',
                desc: 'Envíe por WhatsApp B2B, monitoree aperturas, firme con RUT e imprima hoja sin precios.',
              },
              {
                step: '05',
                title: 'Tesorería, RCV & F29',
                desc: 'Concilie abonos y facturas (/ 1,19 + 15,25%) y descargue su cierre contable en Excel.',
              },
            ].map((item) => (
              <div
                key={item.step}
                className={cn(
                  'rounded-2xl border p-4 space-y-1.5',
                  isDark ? 'border-white/[0.08] bg-white/[0.02]' : 'border-slate-200/80 bg-slate-50/70'
                )}
              >
                <span
                  className={cn(
                    'font-mono text-[11px] font-bold',
                    isDark ? 'text-[#D8C39E]' : 'text-[#7A5F36]'
                  )}
                >
                  PASO {item.step}
                </span>
                <h3 className={cn('text-sm font-semibold', isDark ? 'text-[#EEF1F6]' : 'text-slate-950')}>
                  {item.title}
                </h3>
                <p className={cn('text-xs leading-relaxed', isDark ? 'text-[#A3AFC2]' : 'text-slate-600')}>
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Bottom Navigation Bridge */}
        <section
          className={cn(
            'rounded-3xl border p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-5',
            isDark ? 'obsidian-glass border-white/10' : 'bg-white/85 border-slate-200/85'
          )}
        >
          <div className="space-y-1 max-w-xl">
            <h2 className={cn('text-lg sm:text-xl font-semibold', isDark ? 'text-[#EEF1F6]' : 'text-slate-950')}>
              Combine la plataforma troncal con la especialidad de su industria
            </h2>
            <p className={cn('text-xs sm:text-sm', isDark ? 'text-[#A3AFC2]' : 'text-slate-600')}>
              Revise las 9 configuraciones sectoriales o compare los planes en pesos chilenos fijos.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link href="/rubros">
              <Button
                className={cn(
                  'font-semibold gap-2 tactile-press',
                  isDark
                    ? 'bg-[#D8C39E] text-[#06070A] hover:bg-[#EDE0C8]'
                    : 'bg-[#0F172A] text-[#EDE0C8] hover:bg-[#1E293B]'
                )}
              >
                Ver los 9 Rubros
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/planes">
              <Button
                variant="outline"
                className={cn(
                  'font-semibold tactile-press',
                  isDark
                    ? 'border-white/15 bg-white/[0.04] text-[#EEF1F6] hover:bg-white/[0.09]'
                    : 'border-slate-300 bg-white text-slate-900'
                )}
              >
                Ver Planes CLP
              </Button>
            </Link>
            <Link href="/demo">
              <Button
                variant="outline"
                className={cn(
                  'gap-1.5 font-medium tactile-press',
                  isDark
                    ? 'border-white/15 bg-white/[0.04] text-[#D8C39E] hover:bg-white/[0.09]'
                    : 'border-slate-200 bg-white text-[#7A5F36] hover:bg-slate-50'
                )}
              >
                <FlaskConical className="h-3.5 w-3.5" />
                Demo
              </Button>
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}

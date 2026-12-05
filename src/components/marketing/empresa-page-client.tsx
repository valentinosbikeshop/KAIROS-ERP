'use client';

import Link from 'next/link';
import {
  ArrowRight,
  Database,
  FileCheck2,
  KeyRound,
  Lock,
  Receipt,
  Scale,
  ShieldCheck,
} from 'lucide-react';
import { PublicSiteShell, useSiteTheme } from './public-site-shell';
import { Reveal, SpotlightCard } from '@/components/ui/motion-primitives';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const SECURITY_PILLARS = [
  {
    icon: Lock,
    title: 'Aislamiento Multi-Tenant con RLS',
    body: 'Cada organización opera sobre particiones lógicas protegidas por políticas Row-Level Security (RLS) a nivel de motor PostgreSQL, impidiendo lecturas o escrituras cruzadas entre empresas.',
  },
  {
    icon: KeyRound,
    title: 'Segundo Factor TOTP (Nivel AAL2)',
    body: 'Autenticación reforzada compatible con aplicaciones estándar RFC 6238 (Authenticator) validada en middleware antes de autorizar rutas operativas o APIs sensibles.',
  },
  {
    icon: FileCheck2,
    title: 'Bitácora de Auditoría y RBAC',
    body: 'Segregación de funciones en seis perfiles corporativos y registro trazable de eventos críticos sobre presupuestos, usuarios, cuentas bancarias y configuraciones.',
  },
  {
    icon: Database,
    title: 'Soberanía de Datos y Soft-Lock',
    body: 'La información comercial y tributaria pertenece exclusivamente a su empresa, con exportación estructurada a Excel y conservación en modo lectura ante pausas de suscripción.',
  },
] as const;

const SII_ENGINEERING_SPECS = [
  {
    code: 'DL 825 · IVA 19%',
    title: 'Extracción Exacta de Crédito Fiscal',
    description:
      'Descompone facturas brutas de proveedores mediante división exacta (/ 1,19), separando el costo neto operacional del IVA Crédito recuperable.',
  },
  {
    code: 'Ley 21.133 · 15,25%',
    title: 'Retención de Boletas de Honorarios',
    description:
      'Calcula la retención vigente y permite definir por partida si es retenida al prestador, asumida por la empresa (gross-up) o compartida.',
  },
  {
    code: 'Art. 12 E N°8 y N°17',
    title: 'Regímenes Exentos y Exportación',
    description:
      'Contempla Sociedades de Profesionales exentas (Ley 21.420), partidas exentas por naturaleza y exportación de servicios turísticos.',
  },
  {
    code: 'Art. 16 DL 825',
    title: 'Gastos Reembolsables (Pass-Through)',
    description:
      'Aísla suplidos por cuenta del mandante (derechos notariales, CBR o pauta de terceros) para no distorsionar ingresos propios ni IVA Débito.',
  },
] as const;

export function EmpresaPageClient() {
  return (
    <PublicSiteShell>
      <EmpresaContent />
    </PublicSiteShell>
  );
}

function EmpresaContent() {
  const { isDark } = useSiteTheme();

  return (
    <div className="py-10 sm:py-14 px-4 sm:px-8">
      <div className="max-w-7xl mx-auto space-y-16">
        {/* Institutional Hero */}
        <section className="max-w-3xl space-y-4">
          <span
            className={cn(
              'text-[11px] uppercase tracking-[0.16em] font-semibold inline-flex items-center gap-1.5',
              isDark ? 'text-[#D8C39E]' : 'text-[#7A5F36]'
            )}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Institucionalidad, Seguridad & Soberanía Operacional
          </span>
          <h1
            className={cn(
              'text-3xl sm:text-5xl font-semibold tracking-[-0.03em] leading-[1.08]',
              isDark ? 'text-[#EEF1F6]' : 'text-slate-950'
            )}
          >
            Software financiero diseñado para la{' '}
            <span className={cn('editorial-italic font-normal', isDark ? 'text-[#D8C39E]' : 'text-[#7A5F36]')}>
              realidad tributaria y contractual
            </span>{' '}
            de Chile.
          </h1>
          <p className={cn('text-sm sm:text-base leading-relaxed', isDark ? 'text-[#A3AFC2]' : 'text-slate-600')}>
            FIGURA ERP nace con un mandato técnico preciso: reemplazar planillas frágiles en empresas que viven por proyecto mediante trazabilidad contable ex-IVA, aislamiento de datos por organización y reglas comerciales transparentes en pesos chilenos.
          </p>
        </section>

        {/* Security Architecture */}
        <section className="space-y-7">
          <Reveal>
            <div className="max-w-2xl space-y-2">
              <span
                className={cn(
                  'text-[11px] uppercase tracking-[0.16em] font-semibold block',
                  isDark ? 'text-[#D8C39E]' : 'text-[#7A5F36]'
                )}
              >
                Arquitectura de Resguardo
              </span>
              <h2 className={cn('text-2xl sm:text-3xl font-semibold tracking-tight', isDark ? 'text-[#EEF1F6]' : 'text-slate-950')}>
                Controles de seguridad y propiedad íntegra de sus registros
              </h2>
            </div>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {SECURITY_PILLARS.map((pillar, idx) => {
              const Icon = pillar.icon;
              return (
                <Reveal key={pillar.title} delay={idx * 50}>
                  <SpotlightCard
                    variant={isDark ? 'obsidian' : 'light'}
                    className="p-6 sm:p-7 h-full space-y-3.5"
                  >
                    <div
                      className={cn(
                        'h-10 w-10 rounded-xl border flex items-center justify-center',
                        isDark
                          ? 'border-[#D8C39E]/30 bg-[#D8C39E]/10 text-[#EDE0C8]'
                          : 'border-[#8C7148]/25 bg-[#8C7148]/10 text-[#7A5F36]'
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <h3 className={cn('text-lg font-semibold', isDark ? 'text-[#EEF1F6]' : 'text-slate-950')}>
                      {pillar.title}
                    </h3>
                    <p className={cn('text-xs sm:text-sm leading-relaxed', isDark ? 'text-[#A3AFC2]' : 'text-slate-600')}>
                      {pillar.body}
                    </p>
                  </SpotlightCard>
                </Reveal>
              );
            })}
          </div>
        </section>

        {/* Chilean SII Tax Engineering */}
        <section
          className={cn(
            'rounded-3xl border p-6 sm:p-10 space-y-7',
            isDark ? 'obsidian-glass-luxury border-white/10' : 'glass-luxury border-slate-200/85'
          )}
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2">
              <span
                className={cn(
                  'text-[11px] uppercase tracking-[0.16em] font-semibold inline-flex items-center gap-1.5',
                  isDark ? 'text-[#D8C39E]' : 'text-[#7A5F36]'
                )}
              >
                <Receipt className="h-3.5 w-3.5" />
                Ingeniería Tributaria SII
              </span>
              <h2 className={cn('text-2xl sm:text-3xl font-semibold tracking-tight', isDark ? 'text-[#EEF1F6]' : 'text-slate-950')}>
                Separación estricta entre caja bancaria y resultado operacional
              </h2>
            </div>
            <Link
              href="/plataforma"
              className={cn(
                'inline-flex items-center gap-1.5 text-xs font-semibold shrink-0',
                isDark ? 'text-[#EDE0C8] hover:text-white' : 'text-slate-900 hover:text-[#7A5F36]'
              )}
            >
              Inspeccionar motor en /plataforma
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {SII_ENGINEERING_SPECS.map((spec) => (
              <div
                key={spec.code}
                className={cn(
                  'rounded-2xl border p-5 space-y-2',
                  isDark ? 'border-white/[0.08] bg-[#06070A]/65' : 'border-slate-200/85 bg-white/90'
                )}
              >
                <code
                  className={cn(
                    'text-[11px] font-mono font-semibold px-2.5 py-0.5 rounded-md inline-block',
                    isDark ? 'bg-[#D8C39E]/12 text-[#EDE0C8]' : 'bg-[#8C7148]/12 text-[#6F5835]'
                  )}
                >
                  {spec.code}
                </code>
                <h3 className={cn('text-sm sm:text-base font-semibold', isDark ? 'text-[#EEF1F6]' : 'text-slate-950')}>
                  {spec.title}
                </h3>
                <p className={cn('text-xs sm:text-sm leading-relaxed', isDark ? 'text-[#A3AFC2]' : 'text-slate-600')}>
                  {spec.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Legal Framework & Direct Access */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div
            className={cn(
              'lg:col-span-6 rounded-3xl border p-6 sm:p-8 flex flex-col justify-between gap-6',
              isDark ? 'obsidian-glass border-white/10' : 'bg-white/85 border-slate-200/85'
            )}
          >
            <div className="space-y-2.5">
              <div className="inline-flex items-center gap-2">
                <Scale className={cn('h-4 w-4', isDark ? 'text-[#D8C39E]' : 'text-[#7A5F36]')} />
                <span
                  className={cn(
                    'text-[11px] uppercase tracking-[0.15em] font-semibold',
                    isDark ? 'text-[#D8C39E]' : 'text-[#7A5F36]'
                  )}
                >
                  Marco Legal y Privacidad
                </span>
              </div>
              <h2 className={cn('text-xl sm:text-2xl font-semibold', isDark ? 'text-[#EEF1F6]' : 'text-slate-950')}>
                Documentación contractual pública
              </h2>
              <p className={cn('text-xs sm:text-sm leading-relaxed', isDark ? 'text-[#A3AFC2]' : 'text-slate-600')}>
                Consulte las condiciones de servicio, reglas de facturación anual en CLP, tratamiento de datos y resguardo de confidencialidad aplicables en Chile.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Link href="/terms">
                <Button
                  variant="outline"
                  className={cn(
                    'font-semibold tactile-press',
                    isDark
                      ? 'border-white/15 bg-white/[0.04] text-[#EEF1F6] hover:bg-white/[0.09]'
                      : 'border-slate-300 bg-white text-slate-900'
                  )}
                >
                  Términos y Condiciones
                </Button>
              </Link>
              <Link href="/privacy">
                <Button
                  variant="outline"
                  className={cn(
                    'font-semibold tactile-press',
                    isDark
                      ? 'border-white/15 bg-white/[0.04] text-[#EEF1F6] hover:bg-white/[0.09]'
                      : 'border-slate-300 bg-white text-slate-900'
                  )}
                >
                  Política de Privacidad
                </Button>
              </Link>
            </div>
          </div>

          <div
            className={cn(
              'lg:col-span-6 rounded-3xl border p-6 sm:p-8 flex flex-col justify-between gap-6',
              isDark ? 'obsidian-glass border-white/10' : 'bg-white/85 border-slate-200/85'
            )}
          >
            <div className="space-y-2.5">
              <span
                className={cn(
                  'text-[11px] uppercase tracking-[0.15em] font-semibold block',
                  isDark ? 'text-[#D8C39E]' : 'text-[#7A5F36]'
                )}
              >
                Acceso Corporativo
              </span>
              <h2 className={cn('text-xl sm:text-2xl font-semibold', isDark ? 'text-[#EEF1F6]' : 'text-slate-950')}>
                Ingrese a su organización o registre una nueva cuenta
              </h2>
              <p className={cn('text-xs sm:text-sm leading-relaxed', isDark ? 'text-[#A3AFC2]' : 'text-slate-600')}>
                Las sesiones productivas operan completamente separadas del entorno de demostración para garantizar integridad contable.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Link href="/login">
                <Button
                  className={cn(
                    'font-semibold gap-2 tactile-press',
                    isDark
                      ? 'bg-[#D8C39E] text-[#06070A] hover:bg-[#EDE0C8]'
                      : 'bg-[#0F172A] text-[#EDE0C8] hover:bg-[#1E293B]'
                  )}
                >
                  Iniciar Sesión
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/register">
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
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, CalendarClock, FileText, Scale, ShieldCheck } from 'lucide-react';
import { FiguraLogo } from '@/components/ui/figura-logo';

export const metadata: Metadata = {
  title: 'Términos de Servicio | FIGURA ERP',
  description:
    'Condiciones comerciales, precios fijos en CLP por 12 meses, renovación anual por UF observada, alcance SII y resguardo de datos de FIGURA ERP.',
};

const SECTIONS = [
  {
    id: 'objeto',
    title: '1. Objeto y Naturaleza del Servicio SaaS',
    content: [
      'FIGURA ERP es una plataforma de software como servicio (SaaS) orientada a empresas, productoras, constructoras, consultoras y operaciones multi-rubro en Chile para la gestión de catálogos de costos, presupuestos, cotizaciones PDF, portales de aprobación comercial (/q), tesorería operativa y proyecciones financieras.',
      'El acceso se otorga bajo modalidad modular o planes de suscripción mensuales vigentes al momento de la contratación, sujetos a las capacidades, límites de usuarios y cuotas de Inteligencia Artificial definidas para cada nivel.',
    ],
  },
  {
    id: 'precios-uf',
    title: '2. Precios en CLP Fijos por 12 Meses y Renovación Anual según UF Observada',
    content: [
      'Todos los planes pagos y la modalidad modular "A tu Medida" se expresan y cobran mensualmente en Pesos Chilenos (CLP) con el Impuesto al Valor Agregado (IVA 19%) incluido, sin cobros ocultos de habilitación o puesta en marcha.',
      'Garantía de tarifa fija por ciclo anual: el valor mensual en CLP contratado por el cliente permanece fijo durante los 12 meses consecutivos (365 días) contados desde la fecha ancla de inicio del ciclo anual (subscription_annual_anchor_at), evitando variaciones mes a mes derivadas de fluctuaciones diarias de la Unidad de Fomento.',
      'Regla de renovación anual por UF observada (CLP_FIXED_ANNUAL_UF_OBSERVADA): al cumplirse cada período anual de 12 meses, la tarifa mensual en CLP se ajusta exclusivamente según la variación experimentada por la UF observada publicada por el Banco Central de Chile entre la UF base de inicio del ciclo (subscription_uf_baseline) y la UF observada vigente en la fecha de renovación anual, conforme a la fórmula: Precio_Renovación_CLP = Math.round(Precio_Base_CLP × (UF_Renovación / UF_Inicio)).',
      'El cliente puede consultar en todo momento su fecha ancla anual, la UF base de contratación, la fecha estimada del próximo ajuste y el monto proyectado en su panel de Suscripción y Facturación (/billing).',
    ],
  },
  {
    id: 'khipu-softlock',
    title: '3. Pagos mediante Khipu, Cancelación y Resguardo Histórico (Soft-Lock)',
    content: [
      'Los pagos de suscripción se procesan en línea mediante transferencia bancaria electrónica certificada a través de Khipu (en CLP). El servicio se habilita por períodos mensuales de 30 días una vez confirmada la conciliación bancaria.',
      'En caso de no renovación, cancelación o descenso voluntario al Plan Semilla ($0), FIGURA activa un estado de resguardo histórico (Soft-Lock): las cotizaciones, catálogos, proyectos y registros financieros del cliente no se eliminan automáticamente, permaneciendo disponibles para consulta mientras la cuenta siga activa.',
    ],
  },
  {
    id: 'alcance-sii',
    title: '4. Alcance Tributario SII (Proyección F29 vs. Emisión DTE)',
    content: [
      'FIGURA incorpora motores de cálculo referencial ajustados a la práctica tributaria chilena: extracción de IVA Crédito desde montos brutos de factura (/ 1,19), tratamiento de partidas exentas (Art. 12 E N°8 y N°17), exclusión de gastos reembolsables (Art. 16 DL 825), retención vigente de Boletas de Honorarios (15,25% Ley N° 21.133 para 2026) y proyección referencial de Formulario 29.',
      'Aclaración expresa: FIGURA no es un software emisor de Documentos Tributarios Electrónicos (DTE) ni realiza declaraciones o presentaciones directas ante el Servicio de Impuestos Internos (SII). La emisión oficial de facturas/boletas y la validación contable final ante el SII son de exclusiva responsabilidad del cliente y su asesor tributario.',
    ],
  },
  {
    id: 'demo-sandbox',
    title: '5. Entorno Demo Sandbox (/demo)',
    content: [
      'El entorno interactivo /demo funciona como caja de arena aislada con datos ficticios precargados y almacenamiento local en el navegador del usuario (localStorage), permitiendo evaluar las capacidades de cada plan y rubro sin tarjeta de crédito.',
      'La información ingresada en el entorno Demo es temporal, puede restablecerse o expirar en cualquier momento y no constituye almacenamiento productivo ni obligación contractual de custodia.',
    ],
  },
  {
    id: 'ia-ocr',
    title: '6. Módulos de Inteligencia Artificial (OCR y Estilo de Cotización) y Marca Blanca',
    content: [
      'Las herramientas de IA —incluyendo lectura OCR de documentos (PDF, Excel/CSV, imágenes), estimación de partidas y personalización de tono y estructura a partir de ejemplos de cotizaciones cargados por el cliente— tienen carácter estrictamente asistivo.',
      'El cliente debe revisar y validar montos, glosas, impuestos y condiciones comerciales antes de emitir cualquier propuesta definitiva a terceros. En planes con Marca Blanca, el cliente asume la responsabilidad por los logos, razones sociales y datos bancarios que configure para exhibición en documentos PDF o portales /q.',
    ],
  },
  {
    id: 'propiedad-ley',
    title: '7. Propiedad de los Datos, Propiedad Intelectual y Jurisdicción',
    content: [
      'Toda la información comercial, catálogos, clientes y documentos ingresados o cargados en el espacio de trabajo son de propiedad exclusiva del cliente. El código fuente, interfaz, arquitectura, marcas y modelos de FIGURA pertenecen exclusivamente a sus titulares.',
      'Estos Términos se rigen por las leyes de la República de Chile. Cualquier controversia derivada de su interpretación o ejecución se someterá a la competencia de los Tribunales Ordinarios de Justicia de la ciudad de Santiago.',
    ],
  },
];

export default function TermsPage() {
  return (
    <div className="min-h-screen alabaster-canvas alabaster-grid bg-grain text-slate-900 relative overflow-x-clip">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-40 -left-32 h-[440px] w-[440px] rounded-full bg-[#B59666]/[0.11] blur-[130px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -bottom-40 -right-32 h-[440px] w-[440px] rounded-full bg-[#4A607A]/[0.09] blur-[130px]"
      />

      <header className="sticky top-0 z-40 border-b border-white/85 bg-white/80 backdrop-blur-2xl">
        <div className="max-w-5xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <Link href="/welcome" aria-label="Volver a inicio de FIGURA ERP">
            <FiguraLogo size="md" surface="light" subtitle="Marco Legal & Contractual" />
          </Link>
          <nav className="flex items-center gap-2 sm:gap-3 text-xs font-medium">
            <Link
              href="/welcome"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-slate-200 bg-white/75 text-slate-700 hover:text-slate-950 hover:bg-white transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Inicio
            </Link>
            <Link
              href="/privacy"
              className="px-3 py-1.5 rounded-full border border-slate-200 bg-white/75 text-slate-700 hover:text-slate-950 hover:bg-white transition-colors"
            >
              Privacidad
            </Link>
            <Link
              href="/register"
              className="px-3.5 py-1.5 rounded-full bg-[#0F172A] text-[#EDE0C8] hover:bg-[#1E293B] font-semibold transition-colors"
            >
              Crear Cuenta
            </Link>
          </nav>
        </div>
      </header>

      <main className="relative z-10 max-w-4xl mx-auto px-4 sm:px-8 py-10 sm:py-14 space-y-6">
        <section className="glass-luxury rounded-3xl p-6 sm:p-8 space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7A5F36]">
            <Scale className="h-3.5 w-3.5" />
            <span>Documentación Contractual · República de Chile · Noviembre 2026</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-950">
            Términos de Servicio{' '}
            <span className="editorial-italic text-[#7A5F36]">y Condiciones Comerciales</span>
          </h1>
          <p className="text-sm leading-relaxed text-slate-700">
            Condiciones aplicables al uso de la plataforma <strong>FIGURA ERP</strong>, incluyendo la garantía de precio fijo en Pesos Chilenos (CLP con IVA 19% incluido) durante cada ciclo anual de 12 meses y la regla transparente de renovación anual ajustada según la variación de la <strong>UF observada</strong> del Banco Central de Chile.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <div className="rounded-2xl border border-slate-200/80 bg-white/75 p-3.5 text-xs space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                <CalendarClock className="h-3.5 w-3.5 text-[#7A5F36]" />
                CLP fijo 12 meses
              </div>
              <p className="text-slate-600 leading-snug">
                Sin alzas mensuales por variación diaria de la UF durante tu año contratado.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white/75 p-3.5 text-xs space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                <FileText className="h-3.5 w-3.5 text-[#4A607A]" />
                Renovación UF observada
              </div>
              <p className="text-slate-600 leading-snug">
                Reajuste anual único basado en la UF observada del Banco Central de Chile.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white/75 p-3.5 text-xs space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                <ShieldCheck className="h-3.5 w-3.5 text-[#467366]" />
                Resguardo Soft-Lock
              </div>
              <p className="text-slate-600 leading-snug">
                Tus datos y cotizaciones históricas nunca se eliminan si pausas tu plan.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            {SECTIONS.map((sec) => (
              <a
                key={sec.id}
                href={`#${sec.id}`}
                className="text-[11px] font-medium px-2.5 py-1 rounded-full border border-slate-200/90 bg-white/70 text-slate-700 hover:bg-white hover:text-slate-950 transition-colors"
              >
                {sec.title}
              </a>
            ))}
          </div>
        </section>

        <div className="space-y-4">
          {SECTIONS.map((section) => (
            <section
              key={section.id}
              id={section.id}
              className="glass-card rounded-3xl p-6 sm:p-8 space-y-3 scroll-mt-24"
            >
              <h2 className="text-lg sm:text-xl font-semibold text-slate-950">{section.title}</h2>
              <div className="space-y-2.5 text-sm leading-relaxed text-slate-700">
                {section.content.map((paragraph, idx) => (
                  <p key={idx}>{paragraph}</p>
                ))}
              </div>
            </section>
          ))}
        </div>
      </main>

      <footer className="relative z-10 border-t border-slate-200/70 bg-white/60 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 sm:px-8 py-6 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600">
          <span>© 2026 FIGURA · Arquitectura Financiera Multi-Rubro · Chile</span>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/welcome" className="hover:text-slate-950 transition-colors">
              Landing
            </Link>
            <Link href="/demo" className="hover:text-slate-950 transition-colors">
              Demo Interactiva
            </Link>
            <Link href="/privacy" className="hover:text-slate-950 transition-colors font-medium">
              Política de Privacidad
            </Link>
            <Link href="/login" className="hover:text-slate-950 transition-colors">
              Iniciar Sesión
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, Database, Lock, ShieldCheck, UserCheck } from 'lucide-react';
import { FiguraLogo } from '@/components/ui/figura-logo';

export const metadata: Metadata = {
  title: 'Política de Privacidad | FIGURA ERP',
  description:
    'Tratamiento de datos personales y empresariales en FIGURA ERP conforme a la Ley N° 19.628 y principios de la Ley N° 21.719 de Chile.',
};

const SECTIONS = [
  {
    id: 'marco-legal',
    title: '1. Marco Normativo Aplicable en Chile',
    content: [
      'FIGURA ERP trata los datos personales y corporativos de sus usuarios en estricto cumplimiento de la Ley N° 19.628 sobre Protección de la Vida Privada de la República de Chile y en alineación progresiva con los estándares de la Ley N° 21.719 (licitud, finalidad determinada, proporcionalidad, calidad, responsabilidad proactiva, seguridad y portabilidad).',
    ],
  },
  {
    id: 'categorias-datos',
    title: '2. Categorías de Datos Recopilados',
    content: [
      'Datos de Cuenta y Empresa: nombre completo, correo electrónico corporativo, rol dentro de la organización (RBAC), Razón Social, RUT tributario, giro comercial, logotipo empresarial y datos bancarios opcionales configurados en el panel de cuenta. Los datos bancarios y de facturación solo se incorporan en cotizaciones o documentos PDF cuando el usuario marca explícitamente la casilla opcional correspondiente.',
      'Datos Operativos y Documentales: proyectos, presupuestos, catálogos de costos, clientes, registros de abonos/gastos, cartolas o archivos RCV cargados y ejemplos de cotizaciones previas (PDF, Excel/CSV, imágenes o texto) adjuntados voluntariamente para personalizar el estilo de la IA en su espacio.',
      'Datos de Pago y Seguridad: identificadores de transacción de Khipu (payment_id, transaction_id, monto CLP, estado). FIGURA nunca solicita ni almacena claves bancarias ni credenciales financieras del usuario. Asimismo se registran logs técnicos de acceso y bitácora inmutable de auditoría (audit_logs) para trazabilidad empresarial.',
    ],
  },
  {
    id: 'finalidades',
    title: '3. Finalidades del Tratamiento',
    content: [
      'Los datos se utilizan exclusivamente para: (a) operar el ERP multi-rubro, emitir cotizaciones PDF y habilitar portales de aprobación /q; (b) calcular proyecciones financieras y de Formulario 29 referenciales; (c) procesar documentos mediante OCR o generación asistida por IA cuando el usuario lo solicita expresamente; (d) gestionar suscripciones CLP/UF y conciliación Khipu; y (e) prevenir accesos no autorizados o abuso de la plataforma.',
      'Los ejemplos de cotizaciones y documentos comerciales cargados por cada organización se emplean únicamente para asistir y personalizar las propuestas de esa misma organización, sin comercializar ni compartir bases de clientes entre distintos usuarios.',
    ],
  },
  {
    id: 'seguridad-subencargados',
    title: '4. Aislamiento Multi-Tenant, Seguridad y Proveedores Tecnológicos',
    content: [
      'Cada empresa opera lógicamente aislada mediante políticas de seguridad a nivel de fila (Row-Level Security, RLS) en PostgreSQL asociadas a su organization_id, cifrado en tránsito TLS/HTTPS, controles de acceso por rol (RBAC) y autenticación de doble factor (2FA TOTP) para perfiles administrativos.',
      'Para entregar el servicio en la nube, FIGURA se apoya en proveedores de infraestructura y procesamiento tecnológico esenciales: Supabase (base de datos y almacenamiento de archivos), Vercel (cómputo y distribución web), Google Gemini API (procesamiento OCR y asistencia IA bajo solicitud) y Khipu (procesamiento certificado de pagos bancarios en Chile).',
    ],
  },
  {
    id: 'demo-cookies',
    title: '5. Entorno Demo Sandbox, Cookies y Almacenamiento Local',
    content: [
      'FIGURA utiliza exclusivamente cookies técnicas necesarias de sesión/preferencia y almacenamiento local del navegador (localStorage para el modo /demo y preferencias visuales en /welcome, además de cookies técnicas como figura_local_demo_mode y figura_demo_plan).',
      'No utilizamos cookies de rastreo publicitario ni vendemos perfiles de navegación a redes de anuncios de terceros.',
    ],
  },
  {
    id: 'conservacion-arco',
    title: '6. Plazo de Conservación y Derechos ARCO+',
    content: [
      'Los datos permanecen resguardados mientras la cuenta esté activa o en modo lectura Soft-Lock tras pausar una suscripción paga, hasta que el titular o representante legal de la organización solicite su eliminación o exportación.',
      'De acuerdo con la Ley N° 19.628 y Ley N° 21.719, todo titular puede ejercer sus derechos de Acceso, Rectificación, Cancelación/Supresión, Oposición y Portabilidad (exportación directa de datos en Excel y PDF dentro de la plataforma o mediante solicitud formal al canal oficial de privacidad de su cuenta administrativa: privacidad@figura-erp.cl).',
    ],
  },
];

export default function PrivacyPage() {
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
            <FiguraLogo size="md" surface="light" subtitle="Privacidad & Resguardo" />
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
              href="/terms"
              className="px-3 py-1.5 rounded-full border border-slate-200 bg-white/75 text-slate-700 hover:text-slate-950 hover:bg-white transition-colors"
            >
              Términos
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
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#467366]">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Ley N° 19.628 & Estándares Ley N° 21.719 · Chile · Noviembre 2026</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-950">
            Política de Privacidad{' '}
            <span className="editorial-italic text-[#7A5F36]">y Protección de Datos</span>
          </h1>
          <p className="text-sm leading-relaxed text-slate-700">
            Transparencia total sobre cómo <strong>FIGURA ERP</strong> resguarda, aísla y procesa la información financiera, comercial y documental de su empresa bajo estándares chilenos de privacidad y seguridad multi-tenant.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <div className="rounded-2xl border border-slate-200/80 bg-white/75 p-3.5 text-xs space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                <Database className="h-3.5 w-3.5 text-[#4A607A]" />
                Aislamiento RLS
              </div>
              <p className="text-slate-600 leading-snug">
                Segregación estricta por empresa mediante Row-Level Security en base de datos.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white/75 p-3.5 text-xs space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                <Lock className="h-3.5 w-3.5 text-[#7A5F36]" />
                Sin claves bancarias
              </div>
              <p className="text-slate-600 leading-snug">
                Pagos vía Khipu y datos bancarios en cotizaciones solo bajo activación explícita.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white/75 p-3.5 text-xs space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                <UserCheck className="h-3.5 w-3.5 text-[#467366]" />
                Derechos ARCO+
              </div>
              <p className="text-slate-600 leading-snug">
                Acceso, rectificación, eliminación y portabilidad Excel/PDF garantizados.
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
            <Link href="/terms" className="hover:text-slate-950 transition-colors font-medium">
              Términos de Servicio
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

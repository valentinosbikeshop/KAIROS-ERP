import type { Metadata } from 'next';
import {
  LegalDocumentView,
  type LegalHighlight,
  type LegalSection,
} from '@/components/legal/legal-document-view';
import { LEGAL_ENTITY_CONFIG } from '@/lib/constants';

export const metadata: Metadata = {
  title: 'Política de Privacidad | FIGURA ERP',
  description:
    'Tratamiento de datos personales y empresariales en FIGURA ERP conforme a la Ley N° 19.628 y principios de la Ley N° 21.719 de Chile.',
};

const HIGHLIGHTS: LegalHighlight[] = [
  {
    icon: 'database',
    tone: 'slate',
    title: 'Aislamiento RLS',
    description:
      'Segregación estricta por empresa mediante Row-Level Security en base de datos.',
  },
  {
    icon: 'lock',
    tone: 'champagne',
    title: 'Sin claves bancarias',
    description:
      'Pagos vía Khipu y datos bancarios en cotizaciones solo bajo activación explícita.',
  },
  {
    icon: 'user-check',
    tone: 'emerald',
    title: 'Derechos ARCO+',
    description:
      'Acceso, rectificación, eliminación y portabilidad Excel/PDF garantizados.',
  },
];

const SECTIONS: LegalSection[] = [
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
      'En cumplimiento del principio de transparencia y responsabilidad proactiva de la Ley N° 21.719, para entregar el servicio en la nube FIGURA se apoya únicamente en subencargados de infraestructura y procesamiento tecnológico esenciales: Supabase (base de datos y almacenamiento privado de archivos), Vercel (cómputo y distribución web), Google Gemini API (procesamiento OCR y asistencia IA bajo solicitud), Khipu (procesamiento certificado de pagos bancarios en Chile), Resend (despacho transaccional seguro de notificaciones, alertas e invitaciones con protección anti-spam SPF/DKIM/DMARC) y proveedores certificados de facturación electrónica SII (cuando se habilite la emisión comercial de DTE por suscripciones SaaS).',
    ],
  },
  {
    id: 'demo-cookies',
    title: '5. Entorno Demo Sandbox, Cookies y Almacenamiento Local',
    content: [
      'FIGURA utiliza exclusivamente cookies técnicas necesarias de sesión/preferencia y almacenamiento local del navegador (localStorage para el modo /demo y preferencias visuales del sitio público, además de cookies técnicas como figura_local_demo_mode, figura_demo_plan y figura_cookie_consent_v1).',
      'No utilizamos cookies de rastreo publicitario ni vendemos perfiles de navegación a redes de anuncios de terceros.',
    ],
  },
  {
    id: 'conservacion-arco',
    title: '6. Plazo de Conservación y Derechos ARCO+',
    content: [
      'Los datos permanecen resguardados mientras la cuenta esté activa o en modo lectura Soft-Lock tras pausar una suscripción paga, hasta que el titular o representante legal de la organización solicite su eliminación o exportación.',
      `De acuerdo con la Ley N° 19.628 y Ley N° 21.719, todo titular puede ejercer sus derechos de Acceso, Rectificación, Cancelación/Supresión, Oposición y Portabilidad (exportación directa de datos en Excel y PDF dentro de la plataforma o mediante solicitud formal al canal oficial de privacidad: ${LEGAL_ENTITY_CONFIG.privacyEmail}).`,
    ],
  },
];

export default function PrivacyPage() {
  return (
    <LegalDocumentView
      eyebrowIcon="shield"
      eyebrowTone="emerald"
      eyebrowText={`Ley N° 19.628 & Ley N° 21.719 · ${LEGAL_ENTITY_CONFIG.legalName} (${LEGAL_ENTITY_CONFIG.rut})`}
      titleLead="Política de Privacidad"
      titleAccent="y Protección de Datos"
      leadDescription={
        <>
          Transparencia total sobre cómo <strong>FIGURA ERP</strong> resguarda, aísla y procesa la información
          financiera, comercial y documental de su empresa bajo estándares chilenos de privacidad y seguridad
          multi-tenant.
        </>
      }
      highlights={HIGHLIGHTS}
      sections={SECTIONS}
      footerContactLabel="Delegado de Privacidad"
      footerContactEmail={LEGAL_ENTITY_CONFIG.privacyEmail}
      crossLinkHref="/terms"
      crossLinkLabel="Ver Términos de Servicio"
    />
  );
}

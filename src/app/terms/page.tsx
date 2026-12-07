import type { Metadata } from 'next';
import {
  LegalDocumentView,
  type LegalHighlight,
  type LegalSection,
} from '@/components/legal/legal-document-view';
import { LEGAL_ENTITY_CONFIG } from '@/lib/constants';

export const metadata: Metadata = {
  title: 'Términos de Servicio | FIGURA ERP',
  description:
    'Condiciones comerciales, precios fijos en CLP por 12 meses, renovación anual por UF observada, alcance SII y resguardo de datos de FIGURA ERP.',
};

const HIGHLIGHTS: LegalHighlight[] = [
  {
    icon: 'calendar',
    tone: 'champagne',
    title: 'CLP fijo 12 meses',
    description:
      'Sin alzas mensuales por variación diaria de la UF durante tu año contratado.',
  },
  {
    icon: 'file',
    tone: 'slate',
    title: 'Renovación UF observada',
    description:
      'Reajuste anual único basado en la UF observada del Banco Central de Chile.',
  },
  {
    icon: 'shield',
    tone: 'emerald',
    title: 'Resguardo Soft-Lock',
    description:
      'Tus datos y cotizaciones históricas nunca se eliminan si pausas tu plan.',
  },
];

const SECTIONS: LegalSection[] = [
  {
    id: 'objeto',
    title: '1. Objeto y Naturaleza del Servicio SaaS',
    content: [
      'FIGURA ERP es una plataforma de software como servicio (SaaS) orientada a empresas, productoras, constructoras, consultoras y operaciones multi-rubro en Chile para la gestión de catálogos de costos, presupuestos, cotizaciones PDF, portales de aprobación comercial (/q), tesorería operativa y proyecciones financieras.',
      'El acceso se otorga bajo modalidad modular o planes de suscripción mensuales o anuales vigentes al momento de la contratación, sujetos a las capacidades, límites de usuarios y cuotas de Inteligencia Artificial definidas para cada nivel.',
    ],
  },
  {
    id: 'precios-uf',
    title: '2. Precios en CLP Fijos por 12 Meses y Renovación Anual según UF Observada',
    content: [
      'Todos los planes pagos y la modalidad modular "A tu Medida" se expresan y cobran en Pesos Chilenos (CLP) con el Impuesto al Valor Agregado (IVA 19%) incluido, sin cobros ocultos de habilitación o puesta en marcha. El ciclo de facturación anual prepago otorga un descuento del 15% sobre la tarifa mensual equivalente.',
      'Garantía de tarifa fija por ciclo anual: el valor mensual en CLP contratado por el cliente permanece fijo durante los 12 meses consecutivos (365 días) contados desde la fecha ancla de inicio del ciclo anual (subscription_annual_anchor_at), evitando variaciones mes a mes derivadas de fluctuaciones diarias de la Unidad de Fomento.',
      'Regla de renovación anual por UF observada (CLP_FIXED_ANNUAL_UF_OBSERVADA): al cumplirse cada período anual de 12 meses, la tarifa mensual en CLP se ajusta exclusivamente según la variación experimentada por la UF observada publicada por el Banco Central de Chile entre la UF base de inicio del ciclo (subscription_uf_baseline) y la UF observada vigente en la fecha de renovación anual, conforme a la fórmula: Precio_Renovación_CLP = Math.round(Precio_Base_CLP × (UF_Renovación / UF_Inicio)).',
      'El cliente puede consultar en todo momento su fecha ancla anual, la UF base de contratación, la fecha estimada del próximo ajuste y el monto proyectado en su panel de Suscripción y Facturación (/billing).',
    ],
  },
  {
    id: 'khipu-softlock',
    title: '3. Pagos mediante Khipu, Cancelación y Resguardo Histórico (Soft-Lock)',
    content: [
      'Los pagos de suscripción se procesan en línea mediante transferencia bancaria electrónica certificada a través de Khipu (en CLP). El servicio se habilita por períodos mensuales de 30 días o ciclos anuales prepago de 365 días (-15% bonificado), según la modalidad seleccionada por el cliente, una vez confirmada la conciliación bancaria.',
      'En caso de no renovación, cancelación o descenso voluntario al Plan Semilla ($0), FIGURA activa un estado de resguardo histórico (Soft-Lock): las cotizaciones, catálogos, proyectos y registros financieros del cliente no se eliminan automáticamente, permaneciendo disponibles para consulta mientras la cuenta siga activa.',
    ],
  },
  {
    id: 'alcance-sii',
    title: '4. Alcance Tributario SII (Proyección F29 vs. Emisión DTE)',
    content: [
      'FIGURA incorpora motores de cálculo referencial ajustados a la práctica tributaria chilena: extracción de IVA Crédito desde montos brutos de factura (/ 1,19), tratamiento de partidas exentas (Art. 12 E N°8 y N°17), exclusión de gastos reembolsables (Art. 16 DL 825), retención vigente de Boletas de Honorarios (15,25% Ley N° 21.133 para 2026) y proyección referencial de Formulario 29.',
      'Aclaración expresa: los módulos ERP de FIGURA para empresas clientes operan exclusivamente como herramientas de gestión referencial y proyección de Formulario 29, sin actuar como emisor ni timbrador de Documentos Tributarios Electrónicos (DTE) ni presentar declaraciones ante el SII en representación de las operaciones comerciales de cada cliente; la emisión oficial de facturas/boletas de sus ventas y la validación contable final ante el SII son de exclusiva responsabilidad del cliente y su asesor tributario. Por su parte, los documentos tributarios por las suscripciones SaaS contratadas directamente con FIGURA se emiten conforme a la normativa tributaria chilena una vez activa la facturación comercial oficial.',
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
    <LegalDocumentView
      eyebrowIcon="scale"
      eyebrowTone="champagne"
      eyebrowText={`Documentación Contractual · ${LEGAL_ENTITY_CONFIG.legalName} (${LEGAL_ENTITY_CONFIG.rut}) · República de Chile`}
      titleLead="Términos de Servicio"
      titleAccent="y Condiciones Comerciales"
      leadDescription={
        <>
          Condiciones aplicables al uso de la plataforma <strong>FIGURA ERP</strong>, incluyendo la garantía de precio
          fijo en Pesos Chilenos (CLP con IVA 19% incluido) durante cada ciclo anual de 12 meses y la regla transparente
          de renovación anual ajustada según la variación de la <strong>UF observada</strong> del Banco Central de Chile.
        </>
      }
      highlights={HIGHLIGHTS}
      sections={SECTIONS}
      footerContactLabel="Consultas legales"
      footerContactEmail={LEGAL_ENTITY_CONFIG.legalEmail}
      crossLinkHref="/privacy"
      crossLinkLabel="Ver Política de Privacidad"
    />
  );
}

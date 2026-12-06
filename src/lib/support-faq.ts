export type SupportFaqCategory =
  | 'all'
  | 'pagos_khipu'
  | 'dte_sii'
  | 'planes_limites'
  | 'f29_tributario'
  | 'equipo_2fa';

export interface SupportFaqItem {
  id: string;
  category: Exclude<SupportFaqCategory, 'all'>;
  question: string;
  answer: string;
  keywords: string[];
  actionLink?: {
    label: string;
    href: string;
  };
}

export const SUPPORT_FAQ_CATEGORIES: Array<{ id: SupportFaqCategory; label: string }> = [
  { id: 'all', label: 'Todo' },
  { id: 'pagos_khipu', label: 'Pagos Khipu' },
  { id: 'dte_sii', label: 'Facturas & DTE' },
  { id: 'planes_limites', label: 'Planes' },
  { id: 'f29_tributario', label: 'IVA & F29' },
  { id: 'equipo_2fa', label: 'Equipo & 2FA' },
];

export const SUPPORT_FAQ_ITEMS: SupportFaqItem[] = [
  {
    id: 'khipu-activation',
    category: 'pagos_khipu',
    question: 'Pagué mi plan por Khipu, pero todavía no se activa',
    answer:
      'Las transferencias Khipu se concilian automáticamente en segundos. Si el banco demoró en notificar, presione el botón "Verificar mi pago Khipu" en este mismo panel: consultaremos directamente la API de Khipu y activaremos su suscripción al instante si el pago figura confirmado.',
    keywords: ['khipu', 'pago', 'transferencia', 'activar', 'plan', 'no se refleja', 'pendiente'],
    actionLink: { label: 'Ir a Suscripción', href: '/billing' },
  },
  {
    id: 'expired-soft-lock',
    category: 'pagos_khipu',
    question: '¿Pierdo mis proyectos o datos si vence mi suscripción?',
    answer:
      'Nunca. Si una suscripción paga vence, FIGURA aplica un resguardo de solo lectura sobre los módulos avanzados (Soft-Lock) manteniendo el 100% de sus proyectos, cotizaciones, clientes e historial intactos. Al renovar en Suscripción, todo se desbloquea de inmediato.',
    keywords: ['vencida', 'expirada', 'bloqueo', 'soft-lock', 'datos', 'renovar', 'impago'],
    actionLink: { label: 'Renovar plan', href: '/billing' },
  },
  {
    id: 'dte-33-vs-39',
    category: 'dte_sii',
    question: '¿Cómo recibo Factura Electrónica (DTE 33) en vez de Boleta (DTE 39)?',
    answer:
      'En la sección Suscripción & Estilo puede configurar su Perfil Tributario seleccionando Factura Afecta (DTE 33) e ingresando RUT empresa válido (Módulo 11), Razón Social, Giro, Dirección, Comuna y correo de facturación. Los pagos posteriores emitirán y enviarán el PDF al correo configurado.',
    keywords: ['factura', 'boleta', 'dte', '33', '39', 'rut', 'razon social', 'giro', 'pdf', 'sii'],
    actionLink: { label: 'Configurar Perfil Tributario', href: '/billing' },
  },
  {
    id: 'dte-credit-note',
    category: 'dte_sii',
    question: 'Necesito corregir el RUT de una factura ya emitida',
    answer:
      'Los documentos tributarios ya emitidos ante el SII no pueden editarse retroactivamente. Actualice primero su Perfil Tributario en Suscripción para futuras renovaciones; si requiere anular un DTE emitido mediante Nota de Crédito, debe gestionarse como ajuste contable formal.',
    keywords: ['corregir', 'anular', 'nota de credito', 'emitida', 'rut equivocado', 'factura'],
    actionLink: { label: 'Ver Facturación', href: '/billing' },
  },
  {
    id: 'plans-comparison',
    category: 'planes_limites',
    question: '¿Cuáles son los límites de cada plan y qué incluye el Soporte IA?',
    answer:
      'Plan Semilla ($0): 2 proyectos activos, 25 tarifas, 1 usuario y Centro de Ayuda estático. Operación Esencial ($39.990/mes): 20 proyectos nuevos/mes, 150 tarifas, 2 usuarios, PDF con logo, Tesorería/F29 y 30 créditos IA/mes. Crecimiento IA ($79.990/mes): proyectos y tarifas ilimitadas, 5 usuarios, 250 créditos IA, Conciliador RCV y Analítica P&L. Escala ($139.990/mes): usuarios ilimitados, RBAC granular, Marca Blanca 100% y 800 créditos IA. Todos los planes pagos activos incluyen 30 consultas/día dedicadas al Agente IA de Soporte sin descontar créditos comerciales.',
    keywords: ['planes', 'semilla', 'esencial', 'crecimiento', 'escala', 'limites', 'cuota', 'precio', 'soporte ia'],
    actionLink: { label: 'Comparar planes', href: '/billing' },
  },
  {
    id: 'module-locked',
    category: 'planes_limites',
    question: '¿Por qué me aparece un candado en Tesorería, Analítica o IA?',
    answer:
      'Un módulo muestra candado por tres posibles causas: (1) su plan actual no incluye ese módulo (Tesorería/F29 parte en Esencial; Analítica P&L y Excel F29 en Crecimiento IA), (2) su suscripción está vencida, o (3) su rol interno RBAC no tiene permiso asignado por el administrador de su empresa.',
    keywords: ['candado', 'bloqueado', 'modulo', 'tesoreria', 'analitica', 'ia', 'permiso', 'rbac'],
    actionLink: { label: 'Revisar mi plan', href: '/billing' },
  },
  {
    id: 'f29-iva-honorarios',
    category: 'f29_tributario',
    question: '¿Cómo calcula FIGURA el IVA 19%, Boletas de Honorarios y el F29?',
    answer:
      'FIGURA separa automáticamente las compras con Factura (recuperan 19% de IVA Crédito Fiscal) de las compras Exentas o con Boleta de Honorarios (no generan IVA Crédito). Para honorarios aplica la retención legal vigente de la Ley N° 21.133 (15,25% en 2026; 16% en 2027; 17% desde 2028) según su política de retención configurada en Mi Cuenta.',
    keywords: ['f29', 'iva', '19%', 'honorarios', 'retencion', '15,25', '21133', 'credito', 'debito', 'impuestos'],
    actionLink: { label: 'Abrir Tesorería & F29', href: '/treasury' },
  },
  {
    id: 'pdf-portal-branding',
    category: 'planes_limites',
    question: '¿Cómo agrego el logo de mi empresa y datos bancarios en las cotizaciones PDF?',
    answer:
      'Ingrese a Mi Cuenta / Empresa para subir su logo corporativo y completar su cuenta bancaria de transferencia. Desde Operación Esencial aparecen en las cotizaciones PDF y Orden Operativa; desde Crecimiento IA el logo también luce en el Portal Interactivo /q, y en Escala puede activar Marca Blanca 100%.',
    keywords: ['logo', 'pdf', 'cotizacion', 'banco', 'transferencia', 'portal', 'marca blanca'],
    actionLink: { label: 'Configurar Mi Empresa', href: '/account' },
  },
  {
    id: 'team-invitations',
    category: 'equipo_2fa',
    question: '¿Cómo agrego usuarios a mi empresa o apruebo cuentas pendientes?',
    answer:
      'Un usuario con rol Owner o Admin puede crear colaboradores o aprobar solicitudes pendientes desde Equipo y Accesos (/governance). El número máximo de usuarios depende de su plan (1 en Semilla, 2 en Esencial, 5 en Crecimiento IA, ilimitados en Escala).',
    keywords: ['equipo', 'usuario', 'invitar', 'invitacion', 'pendiente', 'aprobar', 'rol', 'admin'],
    actionLink: { label: 'Ir a Equipo y Accesos', href: '/governance' },
  },
  {
    id: 'security-mfa-2fa',
    category: 'equipo_2fa',
    question: '¿Cómo activo o configuro la verificación en dos pasos (2FA)?',
    answer:
      'En el menú superior de su cuenta abra "Seguridad y 2FA" (/security). Puede vincular una aplicación autenticadora TOTP (Google Authenticator, Authy o 1Password) o utilizar el código de verificación complementario por correo. Si su organización exige 2FA obligatorio, deberá mantener un factor verificado activo.',
    keywords: ['2fa', 'mfa', 'seguridad', 'totp', 'codigo', 'autenticador', 'clave', 'contrasena'],
    actionLink: { label: 'Ir a Seguridad y 2FA', href: '/security' },
  },
];

function normalizeSearchText(input: string): string {
  return String(input || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function searchSupportFaq(
  query: string,
  category: SupportFaqCategory = 'all'
): SupportFaqItem[] {
  const normalizedQuery = normalizeSearchText(query);
  const tokens = normalizedQuery ? normalizedQuery.split(/\s+/).filter(Boolean) : [];

  return SUPPORT_FAQ_ITEMS.filter((item) => {
    if (category !== 'all' && item.category !== category) {
      return false;
    }
    if (tokens.length === 0) return true;
    const haystack = normalizeSearchText(
      `${item.question} ${item.answer} ${item.keywords.join(' ')}`
    );
    return tokens.every((token) => haystack.includes(token));
  });
}

export const PLATFORM_NAME = 'FIGURA';
export const PLATFORM_FULL_NAME = 'FIGURA · Arquitectura Financiera';
export const SUPER_ADMIN_EMAIL = 'valentinosbikeshop@gmail.com';
export const FIGURA_HQ_ORG_SLUG = 'figura-hq';
export const DUO_ORG_SLUG = 'duo-producciones';
export const DEMO_ORG_SLUG = 'demo-sandbox';
export const DEMO_USER_EMAIL = 'demo@duoproducciones-erp.cl';

// Tasa legal vigente de retención Boleta de Honorarios en Chile (Ley N° 21.133)
// 2026: 15,25% · 2027: 16,00% · 2028+: 17,00%
export const CHILE_HONORARIOS_RETENTION_2026 = 0.1525;

export function getChileHonorariosRetentionRate(year: number = new Date().getFullYear()): number {
  if (year <= 2026) return 0.1525;
  if (year === 2027) return 0.16;
  return 0.17;
}

export const CHILE_IVA_RATE = 0.19;
export const DEFAULT_UF_RATE_CLP = 41426.11;
export const DEFAULT_USD_RATE_CLP = 1037.91;

// Datos societarios pendientes de constitución oficial SpA ante SII / Registro de Empresas
export const LEGAL_ENTITY_CONFIG = {
  isConstituted: false,
  brandName: 'FIGURA',
  legalName: 'FIGURA Chile (Sociedad en Constitución)',
  rut: 'En trámite SII',
  address: 'Santiago, Región Metropolitana, Chile',
  privacyEmail: 'privacidad@figura.cl',
  legalEmail: 'legal@figura.cl',
} as const;

export const DEMO_MAX_EVENTS = 10;
export const DEMO_MAX_COSTS = 25;
export const DEMO_MAX_ITEMS = 120;
export const DEMO_RETENTION_HOURS = 24;

export const EVENT_STATUS_LABELS: Record<string, string> = {
  planning: 'En Planificación',
  approved: 'Aprobado',
  completed: 'Completado',
};

export const EVENT_STATUS_COLORS: Record<string, string> = {
  planning: 'bg-yellow-100 text-yellow-800',
  approved: 'bg-blue-100 text-blue-800',
  completed: 'bg-green-100 text-green-800',
};

export const COST_CATEGORIES: Record<string, string> = {
  'Solista': 'Música',
  'DUO': 'Música',
  'Trío': 'Música',
  'Cuarteto': 'Música',
  'Sexteto Fiamma': 'Música',
  'Orquesta Fiamma': 'Música',
  'Canciones especiales': 'Música',
  'Cuarteto de Cuerdas Gala': 'Música',
  'Banda Live Corporativa (6 músicos)': 'Música',
  'DJ & VJ Profesional': 'Música',
  'Amplificación GESTSER': 'Mobiliario',
  'Sillas DUO': 'Mobiliario',
  'Mobiliario Lounge VIP': 'Mobiliario',
  'Sonido Line Array (300 pax)': 'Mobiliario',
  'Iluminación Robótica & Pantalla LED': 'Mobiliario',
  'Fotografía': 'Audiovisual',
  'Cobertura Fotográfica + Reel 4K': 'Audiovisual',
  'Animador': 'Personal',
  'Animador Bilingüe Corporativo': 'Personal',
  'Promotor': 'Personal',
  'Pintacaritas': 'Personal',
  'Actores': 'Personal',
  'Maquillaje profesional': 'Personal',
  'Staff Anfitrionas & Acreditación': 'Personal',
};

import type { IndustryType } from '@/types/database';

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export const PUBLIC_FAQS: FaqItem[] = [
  {
    id: 'excel-migration',
    question: '¿Cómo migro mis cotizaciones y listas de costos desde Excel sin partir desde cero?',
    answer:
      'Cada uno de los 9 rubros incluye un catálogo inicial calibrado en CLP y plantillas Express de carga inmediata. Desde Operación Esencial puede subir planillas Excel, cotizaciones PDF o fotografías de facturas para que la Suite IA OCR estructure ítems, costos netos e IVA Crédito automáticamente.',
  },
  {
    id: 'sii-f29-accuracy',
    question: '¿Cómo calcula FIGURA el IVA F29, las partidas exentas y la retención de honorarios (15,25%)?',
    answer:
      'El motor financiero extrae el 19% de IVA Crédito desde montos brutos de factura (/ 1,19) sin sobreestimar créditos, respeta partidas exentas, regímenes de Sociedad de Profesionales (Art. 12 E N°8) y Exportación Turística (Art. 12 E N°17), excluye gastos reembolsables (Art. 16 DL 825) y aplica la retención Ley 21.133 vigente en 2026 (15,25%) según quién la asuma (prestador, empresa o 50/50).',
  },
  {
    id: 'pricing-clp-uf-lock',
    question: '¿Los planes se cobran en UF variable mes a mes o en pesos chilenos fijos?',
    answer:
      'Todos los planes se cobran mensualmente en CLP fijos con IVA (19%) incluido vía Khipu durante los 12 meses de cada ciclo anual. Únicamente al cumplir cada aniversario anual (mes 12), la tarifa base en CLP se reajusta según la variación de la UF observada publicada por el Banco Central de Chile.',
  },
  {
    id: 'demo-isolation',
    question: '¿Puedo evaluar la plataforma en mi rubro sin tarjeta ni afectar mi sesión real?',
    answer:
      'Sí. El entorno Demo opera en un sandbox aislado por navegador con proyectos, catálogo, módulo especialista y proyección F29 precargados para cualquiera de los 9 rubros, sin tarjeta de crédito ni contaminación de cuentas productivas.',
  },
  {
    id: 'soft-lock-data',
    question: '¿Qué ocurre con mi información histórica si pauso mi suscripción o paso al Plan Semilla?',
    answer:
      'Sus registros pertenecen íntegramente a su organización. Ante una pausa o retorno al Plan Semilla ($0), se activa el resguardo histórico en modo lectura (Soft-Lock): sus cotizaciones, clientes y respaldos tributarios permanecen intactos y consultables.',
  },
  {
    id: 'security-rbac',
    question: '¿Es posible restringir la visibilidad de márgenes y tesorería según el rol del equipo?',
    answer:
      'Sí. En Corporativo & Escala dispone de control de acceso basado en roles (RBAC de 6 perfiles: Propietario, Administrador, Comercial, Operaciones/Terreno, Finanzas y Contador solo lectura), validación de margen mínimo y bitácora de auditoría.',
  },
];

export interface VerticalSpecialtySpotlight {
  title: string;
  badge: string;
  summary: string;
  capabilities: [string, string, string];
  taxNote: string;
}

export const VERTICAL_SPECIALTY_SPOTLIGHTS: Record<IndustryType, VerticalSpecialtySpotlight> = {
  eventos_banqueteria: {
    title: 'Barra, PAX & Minutero',
    badge: '6ª Sección Exclusiva · /especialidad',
    summary:
      'Escalador en vivo por invitados (PAX) con cálculo exacto de botellas, hielo, cristalería, dotación de garzones y bartenders, minutero de producción y envío en 1 clic a la cotización.',
    capabilities: [
      'Cálculo automático de botellas, kilos de hielo y reposición de cristalería por PAX y horas de servicio',
      'Dimensionamiento de staff en sala y barra (ratio 1:12) con gross-up de retención 15,25% en boletas',
      'Minutero cronológico de montaje, servicio y cierre conectado a las partidas del evento',
    ],
    taxNote:
      'Facturas de banquetería y técnica recuperan 19% IVA Crédito (/ 1,19); boletas de DJs y garzones integran retención Ley 21.133 (15,25%) directo en F29.',
  },
  marketing_audiovisual: {
    title: 'Call Sheet & Entregables',
    badge: '6ª Sección Exclusiva · /especialidad',
    summary:
      'Planificación de jornadas de rodaje, cálculo de horas extra y honorarios de crew (15,25%), checklist técnico de equipos y control de rondas de revisión contra alcance aprobado.',
    capabilities: [
      'Liquidación de jornadas técnicas, recargo por horas extra y retención 15,25% por integrante de crew',
      'Checklist de cámara, óptica, iluminación y sonido listo para consolidar en presupuesto de producción',
      'Control de entregables y rondas de postproducción separando pauta digital reembolsable (pass-through)',
    ],
    taxNote:
      'Aísla pauta publicitaria reembolsable (Art. 16 DL 825) sin distorsionar el IVA Débito ni el margen de agencia.',
  },
  construccion_arquitectura: {
    title: 'Estados de Pago (EDP)',
    badge: '6ª Sección Exclusiva · /especialidad',
    summary:
      'Control de avance físico por partida y m² (anterior vs. actual), amortización proporcional de anticipos, retención de garantía contractual y certificado resumen en CLP y UF.',
    capabilities: [
      'Cálculo diferencial de avance acumulado vs. período anterior por partida constructiva y m²',
      'Descuento automático de amortización de anticipo y fondo de garantía (5%–10%) sobre neto a facturar',
      'Resumen ejecutivo de Estado de Pago en CLP/UF con traspaso directo al proyecto en ejecución',
    ],
    taxNote:
      'Cruza facturas afectas de materiales (/ 1,19) con subcontratos y tratos con retención 15,25% para resguardar la utilidad de obra.',
  },
  catering_foodservice: {
    title: 'Escandallo & Food Cost',
    badge: '6ª Sección Exclusiva · /especialidad',
    summary:
      'Ficha técnica gastronómica con rendimiento crudo-a-cocido por merma real, costo exacto por ración incluyendo envases y despacho, y lista de abastecimiento bruto en kilos.',
    capabilities: [
      'Ajuste de costo efectivo por ingrediente considerando porcentaje de merma de limpieza y cocción',
      'Cálculo unitario por ración sumando gramajes, packaging individual y prorrateo de transporte refrigerado',
      'Generación de orden de compra en peso bruto total para contratos de alimentación y casinos',
    ],
    taxNote:
      'Distingue insumos afectos a 19% IVA Crédito de compras exentas para evitar descalces en la proyección F29.',
  },
  ferias_stands_b2b: {
    title: 'Configurador Stand m²',
    badge: '6ª Sección Exclusiva · /especialidad',
    summary:
      'Dimensionamiento arquitectónico frente × fondo por tipología de stand (isla, península, esquina o pasillo), cálculo de potencia eléctrica en kW, puntos de rigging y ventana de montaje.',
    capabilities: [
      'Cubicación automática de superficie, perímetro de muros y gráfica según apertura del stand en recinto',
      'Estimación de carga eléctrica total en kW (iluminación, pantallas LED y equipos) y puntos de colgado',
      'Planificación de cuadrillas en horarios de montaje y desmontaje ferial con empuje directo a cotización',
    ],
    taxNote:
      'Consolida facturas de carpintería, gráfica y arriendo audiovisual con boletas de montaje nocturno (15,25%).',
  },
  maestranza_muebles: {
    title: 'Orden de Taller & Corte',
    badge: '6ª Sección Exclusiva · /especialidad',
    summary:
      'Cubicación de planchas y perfiles estructurales con factor de despunte, separación de horas-hombre de fabricación vs. terreno y seguimiento de etapas de Orden de Trabajo.',
    capabilities: [
      'Cálculo de tableros y barras de 6 m requeridos incorporando porcentaje real de retazo y consumibles',
      'Costeo diferenciado de horas de maestro en taller, pintura electrostática e instalación en obra',
      'Trazabilidad de flujo productivo (Diseño → Corte → Armado → Pintura → Despacho) vinculado al presupuesto',
    ],
    taxNote:
      'Extrae el 19% IVA Crédito real de acero, tableros y quincallería sin mezclar impuestos en el margen de fabricación.',
  },
  ingenieria_hvac: {
    title: 'Carga BTU & Mantención',
    badge: '6ª Sección Exclusiva · /especialidad',
    summary:
      'Dimensionamiento térmico en BTU/h y toneladas de refrigeración (TR) según recinto, altura, zona solar y carga interna, junto a programación preventiva SLA y checklist de puesta en marcha.',
    capabilities: [
      'Cálculo técnico de carga térmica (BTU/h y TR) por m², orientación, ocupantes y disipación de equipos',
      'Estructuración de contratos anuales de mantención preventiva por número de equipos y frecuencia de visitas',
      'Protocolo de commissioning (vacío, presurización y parámetros eléctricos) integrable a la orden técnica',
    ],
    taxNote:
      'Trazabilidad completa entre facturas de importadores/distribuidores (19% IVA Crédito) y facturación B2B a 30 días OC/HES.',
  },
  consultoria_juridico: {
    title: 'Bolsa de Horas & UF',
    badge: '6ª Sección Exclusiva · /especialidad',
    summary:
      'Control mensual de consumo de retainers en UF, tasa de realización por categoría profesional (Socio, Senior, Asociado) y separación estricta de gastos notariales o registrales exentos.',
    capabilities: [
      'Monitoreo de horas consumidas frente a bolsa pactada en UF con detección temprana de sobrecarga de alcance',
      'Cálculo de tarifa efectiva ponderada (blended rate) y margen real por perfil senior y analista',
      'Desglose independiente de suplidos y derechos exentos (notaría, Conservador, receptores) sin IVA Débito',
    ],
    taxNote:
      'Compatible tanto con sociedades afectas a 19% IVA como con Sociedades de Profesionales exentas (Ley 21.420 / Art. 12 E N°8).',
  },
  turismo_mice: {
    title: 'Rooming & Liquidación PAX',
    badge: '6ª Sección Exclusiva · /especialidad',
    summary:
      'Distribución hotelera Single/Double/Triple con prorrateo de liberados (Tour Leader), simulador tributario IVA Nacional vs. Exportación Exenta en USD y liquidación unitaria por pasajero.',
    capabilities: [
      'Cálculo de rooming list, suplemento Single y absorción de costos fijos y liberados entre pasajeros pagados',
      'Comparador operativo entre venta nacional afecta (CLP + IVA) y Factura de Exportación Exenta (Art. 12 E N°17)',
      'Hoja de liquidación por PAX lista para emitir propuesta comercial y enlace de aprobación grupal /q',
    ],
    taxNote:
      'Soporta régimen de exportación turística (Art. 12 E N°17), proveedores hoteleros afectos y retención 15,25% en guías.',
  },
};

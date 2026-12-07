import {
  Wine,
  Clapperboard,
  HardHat,
  ChefHat,
  Ruler,
  Wrench,
  Wind,
  Scale,
  Plane,
  type LucideIcon,
} from 'lucide-react';
import type { IndustryType, Organization } from '@/types/database';

export type VerticalIconKey =
  | 'Wine'
  | 'Clapperboard'
  | 'HardHat'
  | 'ChefHat'
  | 'Ruler'
  | 'Wrench'
  | 'Wind'
  | 'Scale'
  | 'Plane';

export interface VerticalModuleMeta {
  industryType: IndustryType;
  /** Exact dynamic label shown in Sidebar & /especialidad */
  navLabel: string;
  shortTitle: string;
  iconKey: VerticalIconKey;
  tagline: string;
  executiveSummary: string;
  featurePills: [string, string, string];
  defaultProjectTitle: string;
  accentBadgeClass: string;
}

export const VERTICAL_ICON_MAP: Record<VerticalIconKey, LucideIcon> = {
  Wine,
  Clapperboard,
  HardHat,
  ChefHat,
  Ruler,
  Wrench,
  Wind,
  Scale,
  Plane,
};

export const VERTICAL_MODULE_CATALOG: Record<IndustryType, VerticalModuleMeta> = {
  eventos_banqueteria: {
    industryType: 'eventos_banqueteria',
    navLabel: 'Barra, PAX & Minutero',
    shortTitle: 'Cubicación de Barra, Dotación 1:12 y Minutero',
    iconKey: 'Wine',
    tagline:
      'Escala tragos, botellas 750ml, hielo, cristalería y brigada de garzones/bartenders en vivo según PAX + minutero minuto a minuto.',
    executiveSummary:
      'Calcula botellas con 8% de merma, hielo (0,75 kg/PAX), cristalería, dotación 1:12 con gross-up SII 15,25% y cronograma operativo.',
    featurePills: ['Escala PAX en vivo', 'Ratio Staff 1:12 + SII', 'Minutero Run-of-Show'],
    defaultProjectTitle: 'Propuesta Banquetería & Barra Abierta',
    accentBadgeClass: 'bg-[#1261E0]/10 text-[#0F4FB8] border-[#1261E0]/25',
  },
  marketing_audiovisual: {
    industryType: 'marketing_audiovisual',
    navLabel: 'Call Sheet & Entregables',
    shortTitle: 'Jornadas de Rodaje, Equipos & Control Scope-Creep',
    iconKey: 'Clapperboard',
    tagline:
      'Calcula crew por jornada (10h), horas extra 1,5x con retención 15,25%, checklist de cámara/iluminación y rondas de revisión.',
    executiveSummary:
      'Protege el Margen AGI separando pauta pass-through, cuantifica fugas por rondas extra de feedback y valoriza el rental técnico.',
    featurePills: ['Crew + Overtime 1,5x', 'Checklist Rental 4K', 'Alerta Scope-Creep'],
    defaultProjectTitle: 'Presupuesto Rodaje & Entregables Campaña',
    accentBadgeClass: 'bg-[#2544D8]/10 text-[#1D35AD] border-[#2544D8]/25',
  },
  construccion_arquitectura: {
    industryType: 'construccion_arquitectura',
    navLabel: 'Estados de Pago (EDP)',
    shortTitle: 'Avance Físico de Partidas, Retenciones & Certificado UF/CLP',
    iconKey: 'HardHat',
    tagline:
      'Controla avance anterior vs. actual por partida/m², amortización de anticipo y retención de garantía (5%–10%) en CLP y UF.',
    executiveSummary:
      'Emite el resumen ejecutivo de Estado de Pago con delta del período, obras extraordinarias, IVA 19% y equivalencia exacta en UF.',
    featurePills: ['Avance Ant. vs Actual', 'Retención 5%–10%', 'Certificado CLP / UF'],
    defaultProjectTitle: 'Estado de Pago Obra — Avance Período',
    accentBadgeClass: 'bg-[#0D8A72]/10 text-[#0A6C59] border-[#0D8A72]/25',
  },
  catering_foodservice: {
    industryType: 'catering_foodservice',
    navLabel: 'Escandallo & Food Cost',
    shortTitle: 'Rendimiento Bruto-a-Cocido, Merma % & Lista de Compras',
    iconKey: 'ChefHat',
    tagline:
      'Costea recetas exactas por gramaje y % de merma, fija precio según Food Cost objetivo y genera la orden de compra mayorista.',
    executiveSummary:
      'Extrae IVA Crédito de insumos con factura, incorpora packaging y cadena de frío por ración y calcula kilos brutos a abastecer.',
    featurePills: ['Rendimiento & Merma %', 'Food Cost Objetivo', 'Abastecimiento en kg'],
    defaultProjectTitle: 'Contrato Alimentación & Escandallo Corporativo',
    accentBadgeClass: 'bg-slate-600/10 text-slate-800 border-slate-400/30',
  },
  ferias_stands_b2b: {
    industryType: 'ferias_stands_b2b',
    navLabel: 'Configurador Stand m²',
    shortTitle: 'Planta Frente×Fondo, Potencia kW, Rigging & Montaje',
    iconKey: 'Ruler',
    tagline:
      'Configura superficie m², muros gráficos según tipología de stand, carga eléctrica kW, puntos rigging y ventanas de montaje.',
    executiveSummary:
      'Detecta requerimiento de empalme trifásico (>6 kW), dimensiona pantalla LED y cuadrillas nocturnas con recargo y honorarios.',
    featurePills: ['Geometría Frente×Fondo', 'Cálculo kW & Rigging', 'Ventana Nocturna'],
    defaultProjectTitle: 'Proyecto Stand Ferial Llave en Mano',
    accentBadgeClass: 'bg-[#0284C7]/10 text-[#0369A1] border-[#0284C7]/25',
  },
  maestranza_muebles: {
    industryType: 'maestranza_muebles',
    navLabel: 'Orden de Taller & Corte',
    shortTitle: 'Cubicación BOM con Despunte %, HH Planta & Flujo OT',
    iconKey: 'Wrench',
    tagline:
      'Calcula planchas y tiras de 6m con % de despunte real, consumibles, pintura al horno, HH taller vs. terreno y avance de OT.',
    executiveSummary:
      'Monitorea cada Orden de Trabajo en 5 estaciones (Diseño → Corte → Armado → Pintura → Despacho) cuidando el aprovechamiento.',
    featurePills: ['BOM Planchas & Perfiles', 'HH Taller vs Terreno', 'Kanban 5 Etapas OT'],
    defaultProjectTitle: 'Orden de Trabajo Fabricación & Montaje',
    accentBadgeClass: 'bg-slate-600/10 text-slate-800 border-slate-400/30',
  },
  ingenieria_hvac: {
    industryType: 'ingenieria_hvac',
    navLabel: 'Carga BTU & Mantención',
    shortTitle: 'Cálculo Térmico BTU/h & TR, Plan SLA & Puesta en Marcha',
    iconKey: 'Wind',
    tagline:
      'Dimensiona BTU/h y Toneladas de Refrigeración por recinto, proyecta contratos anuales SLA y valida protocolo de vacío/N2.',
    executiveSummary:
      'Integra factor solar/sala crítica, altura, ocupantes y disipación eléctrica en Watts junto al checklist técnico de entrega.',
    featurePills: ['Carga BTU/h & TR', 'Contrato Preventivo SLA', 'Protocolo Vacío/N2'],
    defaultProjectTitle: 'Proyecto Climatización HVAC & Plan Preventivo',
    accentBadgeClass: 'bg-[#0D8A72]/10 text-[#0A6C59] border-[#0D8A72]/25',
  },
  consultoria_juridico: {
    industryType: 'consultoria_juridico',
    navLabel: 'Bolsa de Horas & UF',
    shortTitle: 'Burn-Rate de Retainer UF, Realización HH & Gastos Exentos',
    iconKey: 'Scale',
    tagline:
      'Monitorea consumo mensual de bolsa de horas en UF, realización por Socio/Senior/Asociado, margen blended y trámites exentos.',
    executiveSummary:
      'Alerta desviaciones sobre 80% y 100% del retainer, valoriza horas adicionales en UF del día y separa gastos notariales/CBR.',
    featurePills: ['Burn-Rate Retainer UF', 'Realización Socio/Asoc.', 'Suplidos Exentos CBR'],
    defaultProjectTitle: 'Propuesta Honorarios UF & Bolsa Mensual',
    accentBadgeClass: 'bg-[#0284C7]/10 text-[#0369A1] border-[#0284C7]/25',
  },
  turismo_mice: {
    industryType: 'turismo_mice',
    navLabel: 'Rooming & Liquidación PAX',
    shortTitle: 'Distribución SGL/DBL/TPL, TC Liberados & Simulador Exportación USD',
    iconKey: 'Plane',
    tagline:
      'Liquida habitaciones Single/Double/Triple, prorratea Tour Leaders liberados y compara IVA Nacional 19% vs. Exportación Exenta USD.',
    executiveSummary:
      'Calcula suplemento Single, absorbe costos grupales entre pasajeros pagados y simula Factura de Exportación Art. 12 E N°17.',
    featurePills: ['Rooming SGL/DBL/TPL', 'Prorrateo TC Liberados', 'IVA 19% vs Exenta USD'],
    defaultProjectTitle: 'Programa Corporativo MICE — Liquidación Grupo',
    accentBadgeClass: 'bg-[#1261E0]/10 text-[#0F4FB8] border-[#1261E0]/25',
  },
};

export function getVerticalModuleMeta(industryType?: IndustryType | string | null): VerticalModuleMeta {
  if (industryType && industryType in VERTICAL_MODULE_CATALOG) {
    return VERTICAL_MODULE_CATALOG[industryType as IndustryType];
  }
  return VERTICAL_MODULE_CATALOG.eventos_banqueteria;
}

export function getVerticalModuleIcon(industryType?: IndustryType | string | null): LucideIcon {
  const meta = getVerticalModuleMeta(industryType);
  return VERTICAL_ICON_MAP[meta.iconKey] || Wine;
}

/**
 * Calcula la ganancia neta unitaria necesaria para alcanzar un margen comercial sobre venta neta:
 * Margen Venta % = Ganancia / (CostoNeto + Ganancia) => VentaNeta = CostoNeto / (1 - Margen%)
 */
export function computeGainForTargetMargin(costoNetoUnit: number, targetMarginPct: number): number {
  const safeCost = Math.max(0, Math.round(Number(costoNetoUnit) || 0));
  const clampedMargin = Math.min(85, Math.max(0, Number(targetMarginPct) || 0));
  if (safeCost === 0 || clampedMargin === 0) return 0;
  const targetNetSale = Math.round(safeCost / (1 - clampedMargin / 100));
  return Math.max(0, targetNetSale - safeCost);
}

/**
 * Línea presupuestaria lista para insertar en `event_items` con paridad exacta `finance-core`.
 */
export interface CalculatedQuoteLineItem {
  key: string;
  servicio: string;
  detalle: string;
  tipo_evento: string;
  cantidad: number;
  /** Costo unitario de compra en CLP (con IVA si es factura, bruto/líquido según documento si es boleta) */
  costoUnit: number;
  /** Ganancia neta comercial por unidad en CLP */
  gananciaUnit: number;
  tipo_doc_costo: 'factura' | 'boleta';
  /** Si la venta final al cliente es exenta de IVA (ej. suplidos notariales o factura exportación turismo) */
  es_exento?: boolean;
  /** Si corresponde a gasto reembolsable / pass-through sin margen agencia */
  is_pass_through?: boolean;
}

// ============================================================================
// 1. EVENTOS & BANQUETERÍA — Barra, PAX & Minutero
// ============================================================================
export interface EventosMinuteroCue {
  id: string;
  hora: string;
  hito: string;
  responsable: string;
  completado: boolean;
}

export interface EventosWorkspaceState {
  pax: number;
  horasBarra: number;
  perfilConsumo: 'corporativo' | 'celebracion';
  costoMenuPorPaxFactura: number;
  costoBotella750Factura: number;
  costoBolsaHielo5kgFactura: number;
  costoArriendoCristaleriaUnitFactura: number;
  pagoLiquidoGarzonTurno: number;
  pagoLiquidoBartenderTurno: number;
  margenObjetivoPct: number;
  cues: EventosMinuteroCue[];
  updatedAt?: string;
}

// ============================================================================
// 2. MARKETING & AUDIOVISUAL — Call Sheet & Entregables
// ============================================================================
export interface MarketingCrewMember {
  id: string;
  rol: string;
  jornadas: number;
  horasJornadaReal: number;
  tarifaLiquidaJornada10h: number;
  modalidad: 'boleta' | 'factura';
}

export interface MarketingGearItem {
  id: string;
  equipo: string;
  dias: number;
  costoDiaFactura: number;
  checked: boolean;
}

export interface MarketingDeliverableItem {
  id: string;
  pieza: string;
  formato: string;
  cantidad: number;
  rondasIncluidas: number;
  rondasEjecutadas: number;
  horasPorRondaExtra: number;
}

export interface MarketingWorkspaceState {
  llamadoHora: string;
  locacionSet: string;
  costoHoraEdicionNeto: number;
  pautaPassThroughFactura: number;
  margenObjetivoAgiPct: number;
  crew: MarketingCrewMember[];
  gear: MarketingGearItem[];
  deliverables: MarketingDeliverableItem[];
  updatedAt?: string;
}

// ============================================================================
// 3. CONSTRUCCIÓN & ARQUITECTURA — Estados de Pago (EDP)
// ============================================================================
export interface ConstruccionEdpPartida {
  id: string;
  partida: string;
  unidad: string;
  cantidad: number;
  costoUnitFactura: number;
  precioVentaUnitNeto: number;
  avanceAnteriorPct: number;
  avanceActualPct: number;
}

export interface ConstruccionWorkspaceState {
  numeroEdp: number;
  mandante: string;
  anticipoPactadoPct: number;
  retencionGarantiaPct: number;
  obrasExtraordinariasNeto: number;
  costoObrasExtraFactura: number;
  partidas: ConstruccionEdpPartida[];
  updatedAt?: string;
}

// ============================================================================
// 4. CATERING & FOOD SERVICE — Escandallo & Food Cost
// ============================================================================
export interface CateringIngredientRow {
  id: string;
  insumo: string;
  gramajeNetoPorcionG: number;
  precioCompraKgFactura: number;
  mermaPct: number;
}

export interface CateringWorkspaceState {
  nombreReceta: string;
  racionesContrato: number;
  foodCostObjetivoPct: number;
  costoPackagingUnitFactura: number;
  costoDespachoLoteFactura: number;
  rutasDespacho: number;
  ingredientes: CateringIngredientRow[];
  updatedAt?: string;
}

// ============================================================================
// 5. FERIAS & STANDS B2B — Configurador Stand m²
// ============================================================================
export type StandLayoutType = 'isla' | 'peninsula' | 'esquina' | 'pasillo';

export interface FeriasWorkspaceState {
  frenteM: number;
  fondoM: number;
  alturaMuroM: number;
  tipoStand: StandLayoutType;
  pantallaLedM2: number;
  potenciaEquiposExtraW: number;
  requiereRiggingAereo: boolean;
  turnoMontajeNocturno: boolean;
  jornadasMontajeDesmontaje: number;
  costoTarimaAlfombraM2Factura: number;
  costoGraficaMuroM2Factura: number;
  costoLedM2Factura: number;
  costoPuntoRiggingFactura: number;
  pagoLiquidoMontajistaJornada: number;
  margenObjetivoPct: number;
  updatedAt?: string;
}

// ============================================================================
// 6. MAESTRANZA & MUEBLES — Orden de Taller & Corte
// ============================================================================
export type OtProductionStage = 'diseno' | 'corte' | 'armado' | 'pintura' | 'despacho';

export interface MaestranzaBomSheet {
  id: string;
  material: string;
  tipo: 'plancha' | 'perfil_6m';
  areaPlanchaM2: number;
  consumoNeto: number; // m² para plancha, metros lineales para perfil_6m
  despuntePct: number;
  costoUnidadFactura: number;
}

export interface MaestranzaWorkspaceState {
  codigoOt: string;
  etapaActual: OtProductionStage;
  unidadesFabricar: number;
  horasTallerMaestro: number;
  horasInstalacionTerreno: number;
  tarifaHoraTallerLiquida: number;
  tarifaHoraTerrenoLiquida: number;
  superficiePinturaHornoM2: number;
  costoPinturaM2Factura: number;
  porcentajeConsumiblesPct: number;
  margenObjetivoPct: number;
  materiales: MaestranzaBomSheet[];
  notasPlanta: string;
  updatedAt?: string;
}

// ============================================================================
// 7. INGENIERÍA & HVAC — Carga BTU & Mantención
// ============================================================================
export type HvacZoneType = 'estandar' | 'alta_radiacion' | 'sala_servidores';
export type HvacSlaFrequency = 'mensual' | 'bimestral' | 'trimestral' | 'semestral';

export interface HvacZoneRow {
  id: string;
  recinto: string;
  areaM2: number;
  alturaM: number;
  perfilZona: HvacZoneType;
  ocupantes: number;
  potenciaEquiposW: number;
}

export interface HvacCommissioningCheck {
  id: string;
  protocolo: string;
  estandar: string;
  aprobado: boolean;
}

export interface HvacWorkspaceState {
  frecuenciaSla: HvacSlaFrequency;
  equiposBajoContratoSla: number;
  costoVisitaEquipoFactura: number;
  costoBase12kBtuInstaladoFactura: number;
  jornadasCuadrillaInstalacion: number;
  pagoLiquidoCuadrillaJornada: number;
  margenObjetivoPct: number;
  zonas: HvacZoneRow[];
  commissioning: HvacCommissioningCheck[];
  updatedAt?: string;
}

// ============================================================================
// 8. CONSULTORÍA & JURÍDICO — Bolsa de Horas & UF
// ============================================================================
export interface ConsultoriaRoleRow {
  id: string;
  categoria: string;
  horasPresupuestadas: number;
  horasEjecutadas: number;
  tarifaEstandarUfHora: number;
  costoInternoClpHora: number;
  modalidadCosto: 'boleta' | 'factura';
}

export interface ConsultoriaSuplidoRow {
  id: string;
  concepto: string;
  montoExentoClp: number;
}

export interface ConsultoriaWorkspaceState {
  nombreMandato: string;
  bolsaHorasMensual: number;
  feeRetainerMensualUf: number;
  recargoHoraExcesoPct: number;
  roles: ConsultoriaRoleRow[];
  suplidosExentos: ConsultoriaSuplidoRow[];
  updatedAt?: string;
}

// ============================================================================
// 9. TURISMO & MICE — Rooming & Liquidación PAX
// ============================================================================
export interface TurismoWorkspaceState {
  nombreGrupo: string;
  noches: number;
  habSingle: number;
  habDouble: number;
  habTriple: number;
  tourLeadersLiberados: number;
  tarifaNocheSingleFactura: number;
  tarifaNocheDoubleFactura: number;
  tarifaNocheTripleFactura: number;
  costoTransporteGrupalFactura: number;
  costoGuiasBilinguesLiquido: number;
  costoExperienciaPorPaxFactura: number;
  regimenTributarioSimulado: 'nacional_afecto' | 'exportacion_exenta_usd';
  margenObjetivoPct: number;
  updatedAt?: string;
}

export interface VerticalWorkspaceMap {
  eventos_banqueteria: EventosWorkspaceState;
  marketing_audiovisual: MarketingWorkspaceState;
  construccion_arquitectura: ConstruccionWorkspaceState;
  catering_foodservice: CateringWorkspaceState;
  ferias_stands_b2b: FeriasWorkspaceState;
  maestranza_muebles: MaestranzaWorkspaceState;
  ingenieria_hvac: HvacWorkspaceState;
  consultoria_juridico: ConsultoriaWorkspaceState;
  turismo_mice: TurismoWorkspaceState;
}

export function getDefaultVerticalWorkspaceState<K extends IndustryType>(
  industryType: K
): VerticalWorkspaceMap[K] {
  const defaults: VerticalWorkspaceMap = {
    eventos_banqueteria: {
      pax: 150,
      horasBarra: 5,
      perfilConsumo: 'celebracion',
      costoMenuPorPaxFactura: 26500,
      costoBotella750Factura: 11900,
      costoBolsaHielo5kgFactura: 2800,
      costoArriendoCristaleriaUnitFactura: 490,
      pagoLiquidoGarzonTurno: 45000,
      pagoLiquidoBartenderTurno: 65000,
      margenObjetivoPct: 35,
      cues: [
        { id: 'cue-1', hora: '18:30', hito: 'Cierre montaje técnico, prueba Line Array y frío en barras', responsable: 'Productor General', completado: true },
        { id: 'cue-2', hora: '19:30', hito: 'Recepción invitados + Cóctel bienvenida & espumante', responsable: 'Maitre & Jefa Barra', completado: true },
        { id: 'cue-3', hora: '21:00', hito: 'Ingreso a salón, discurso corporativo y servicio cena', responsable: 'Brigada Garzones (1:12)', completado: false },
        { id: 'cue-4', hora: '23:00', hito: 'Apertura Barra Abierta Destilados & DJ Set Central', responsable: 'Equipo Mixología + DJ', completado: false },
        { id: 'cue-5', hora: '02:30', hito: 'Última ronda, estación consomé/trasnoche y cierre barra', responsable: 'Jefe Operaciones', completado: false },
      ],
    },
    marketing_audiovisual: {
      llamadoHora: '07:30',
      locacionSet: 'Estudio B · Huechuraba / Locación Exterior',
      costoHoraEdicionNeto: 28000,
      pautaPassThroughFactura: 950000,
      margenObjetivoAgiPct: 42,
      crew: [
        { id: 'cr-1', rol: 'Director/a de Fotografía (DoP)', jornadas: 1, horasJornadaReal: 12, tarifaLiquidaJornada10h: 320000, modalidad: 'boleta' },
        { id: 'cr-2', rol: 'Gaffer & Jefe Eléctrico', jornadas: 1, horasJornadaReal: 12, tarifaLiquidaJornada10h: 190000, modalidad: 'boleta' },
        { id: 'cr-3', rol: 'Sonidista Directo + Microfonía', jornadas: 1, horasJornadaReal: 10, tarifaLiquidaJornada10h: 165000, modalidad: 'boleta' },
        { id: 'cr-4', rol: 'Productor/a de Set & Arte', jornadas: 1, horasJornadaReal: 11, tarifaLiquidaJornada10h: 180000, modalidad: 'boleta' },
      ],
      gear: [
        { id: 'gr-1', equipo: 'Cuerpo Cinema 4K + Set Lentes Prime PL', dias: 1, costoDiaFactura: 290000, checked: true },
        { id: 'gr-2', equipo: 'Móvil Iluminación Aputure 600d / Tubos Astera', dias: 1, costoDiaFactura: 210000, checked: true },
        { id: 'gr-3', equipo: ' Estabilizador Ronin RS4 Pro + Video Assist Inalámbrico', dias: 1, costoDiaFactura: 95000, checked: true },
        { id: 'gr-4', equipo: 'Catering Set, Van Técnica & Generador Insonoro', dias: 1, costoDiaFactura: 165000, checked: true },
      ],
      deliverables: [
        { id: 'dl-1', pieza: 'Spot Hero Master Comercial 30s', formato: '16:9 4K ProRes', cantidad: 1, rondasIncluidas: 2, rondasEjecutadas: 3, horasPorRondaExtra: 5 },
        { id: 'dl-2', pieza: 'Cápsulas Performance Reels / TikTok', formato: '9:16 Subtitulado', cantidad: 6, rondasIncluidas: 2, rondasEjecutadas: 2, horasPorRondaExtra: 3 },
        { id: 'dl-3', pieza: 'Cutdowns Bumper Ads 6s', formato: '1:1 + 9:16', cantidad: 4, rondasIncluidas: 1, rondasEjecutadas: 2, horasPorRondaExtra: 2 },
      ],
    },
    construccion_arquitectura: {
      numeroEdp: 2,
      mandante: 'Inmobiliaria & Oficinas Cordillera S.A.',
      anticipoPactadoPct: 20,
      retencionGarantiaPct: 5,
      obrasExtraordinariasNeto: 420000,
      costoObrasExtraFactura: 345000,
      partidas: [
        { id: 'edp-1', partida: 'Demolición, trazado y retiro escombros certificado', unidad: 'gl', cantidad: 1, costoUnitFactura: 680000, precioVentaUnitNeto: 820000, avanceAnteriorPct: 100, avanceActualPct: 100 },
        { id: 'edp-2', partida: 'Tabiquería acústica Metalcon + Volcanita 15mm', unidad: 'm²', cantidad: 85, costoUnitFactura: 24500, precioVentaUnitNeto: 31500, avanceAnteriorPct: 40, avanceActualPct: 90 },
        { id: 'edp-3', partida: 'Porcelanato rectificado alto tráfico + nivelación', unidad: 'm²', cantidad: 110, costoUnitFactura: 22900, precioVentaUnitNeto: 29800, avanceAnteriorPct: 15, avanceActualPct: 70 },
        { id: 'edp-4', partida: 'Canalización, tablero eléctrico SEC y luminarias LED', unidad: 'gl', cantidad: 1, costoUnitFactura: 1450000, precioVentaUnitNeto: 1890000, avanceAnteriorPct: 20, avanceActualPct: 65 },
        { id: 'edp-5', partida: 'Pintura esmalte al agua, guardapolvos y entrega final', unidad: 'm²', cantidad: 190, costoUnitFactura: 6900, precioVentaUnitNeto: 9400, avanceAnteriorPct: 0, avanceActualPct: 35 },
      ],
    },
    catering_foodservice: {
      nombreReceta: 'Almuerzo Ejecutivo: Plateada al Jugo c/ Puré Rústico & Ensalada',
      racionesContrato: 600,
      foodCostObjetivoPct: 32,
      costoPackagingUnitFactura: 490,
      costoDespachoLoteFactura: 38000,
      rutasDespacho: 12,
      ingredientes: [
        { id: 'ing-1', insumo: 'Plateada / Posta vacuna seleccionada', gramajeNetoPorcionG: 180, precioCompraKgFactura: 9800, mermaPct: 22 },
        { id: 'ing-2', insumo: 'Papas seleccionadas + mantequilla y leche (Puré)', gramajeNetoPorcionG: 220, precioCompraKgFactura: 1650, mermaPct: 16 },
        { id: 'ing-3', insumo: 'Mix hojas verdes, tomate cherry y dressing', gramajeNetoPorcionG: 110, precioCompraKgFactura: 3200, mermaPct: 12 },
        { id: 'ing-4', insumo: 'Postre artesanal + pan amasado individual', gramajeNetoPorcionG: 130, precioCompraKgFactura: 3900, mermaPct: 5 },
      ],
    },
    ferias_stands_b2b: {
      frenteM: 6,
      fondoM: 3,
      alturaMuroM: 2.8,
      tipoStand: 'esquina',
      pantallaLedM2: 6,
      potenciaEquiposExtraW: 1800,
      requiereRiggingAereo: true,
      turnoMontajeNocturno: true,
      jornadasMontajeDesmontaje: 2,
      costoTarimaAlfombraM2Factura: 38000,
      costoGraficaMuroM2Factura: 21500,
      costoLedM2Factura: 85000,
      costoPuntoRiggingFactura: 78000,
      pagoLiquidoMontajistaJornada: 58000,
      margenObjetivoPct: 38,
    },
    maestranza_muebles: {
      codigoOt: 'OT-2026-084',
      etapaActual: 'armado',
      unidadesFabricar: 12,
      horasTallerMaestro: 3.2,
      horasInstalacionTerreno: 1,
      tarifaHoraTallerLiquida: 12500,
      tarifaHoraTerrenoLiquida: 14500,
      superficiePinturaHornoM2: 2.2,
      costoPinturaM2Factura: 11900,
      porcentajeConsumiblesPct: 8,
      margenObjetivoPct: 35,
      materiales: [
        { id: 'bm-1', material: 'Plancha Melamina Roble/Grafito 18mm (1,83×2,50m)', tipo: 'plancha', areaPlanchaM2: 4.575, consumoNeto: 3.8, despuntePct: 14, costoUnidadFactura: 39900 },
        { id: 'bm-2', material: 'Perfil Acero Estructural 40×40×2mm (Tira 6m)', tipo: 'perfil_6m', areaPlanchaM2: 6, consumoNeto: 7.8, despuntePct: 10, costoUnidadFactura: 21500 },
        { id: 'bm-3', material: 'Plancha Acero Laminado 1,5mm Bandejas (1,00×3,00m)', tipo: 'plancha', areaPlanchaM2: 3.0, consumoNeto: 0.8, despuntePct: 15, costoUnidadFactura: 44500 },
      ],
      notasPlanta: 'Soldadura MIG pulida invisible en uniones frontales; despacho paletizado con film alveolar.',
    },
    ingenieria_hvac: {
      frecuenciaSla: 'trimestral',
      equiposBajoContratoSla: 14,
      costoVisitaEquipoFactura: 29500,
      costoBase12kBtuInstaladoFactura: 410000,
      jornadasCuadrillaInstalacion: 3,
      pagoLiquidoCuadrillaJornada: 115000,
      margenObjetivoPct: 36,
      zonas: [
        { id: 'zn-1', recinto: 'Planta Libre Operaciones', areaM2: 72, alturaM: 2.8, perfilZona: 'alta_radiacion', ocupantes: 18, potenciaEquiposW: 3200 },
        { id: 'zn-2', recinto: 'Sala Servidores & Rack', areaM2: 14, alturaM: 2.6, perfilZona: 'sala_servidores', ocupantes: 1, potenciaEquiposW: 4500 },
        { id: 'zn-3', recinto: 'Directorio & Sala Reuniones', areaM2: 28, alturaM: 2.7, perfilZona: 'estandar', ocupantes: 10, potenciaEquiposW: 900 },
      ],
      commissioning: [
        { id: 'cm-1', protocolo: 'Barrido y presurización con Nitrógeno seco (400 PSI / 24h)', estandar: '0 caída presión', aprobado: true },
        { id: 'cm-2', protocolo: 'Vacío profundo con vacuómetro digital certificado', estandar: '< 500 micrones', aprobado: true },
        { id: 'cm-3', protocolo: 'Medición de recalentamiento, subenfriamiento y amperaje', estandar: 'Placa fabricante', aprobado: false },
        { id: 'cm-4', protocolo: 'Prueba hidráulica de drenaje condensado y aislación elastomérica', estandar: 'Sin filtración', aprobado: false },
      ],
    },
    consultoria_juridico: {
      nombreMandato: 'Asesoría Permanente Directorio, Compliance & Contratos',
      bolsaHorasMensual: 45,
      feeRetainerMensualUf: 95,
      recargoHoraExcesoPct: 15,
      roles: [
        { id: 'rl-1', categoria: 'Socio / Director Práctica', horasPresupuestadas: 10, horasEjecutadas: 12, tarifaEstandarUfHora: 3.8, costoInternoClpHora: 58000, modalidadCosto: 'boleta' },
        { id: 'rl-2', categoria: 'Abogado / Consultor Senior', horasPresupuestadas: 20, horasEjecutadas: 24, tarifaEstandarUfHora: 2.4, costoInternoClpHora: 36000, modalidadCosto: 'boleta' },
        { id: 'rl-3', categoria: 'Asociado / Analista Especialista', horasPresupuestadas: 15, horasEjecutadas: 16, tarifaEstandarUfHora: 1.5, costoInternoClpHora: 21000, modalidadCosto: 'boleta' },
      ],
      suplidosExentos: [
        { id: 'sp-1', concepto: 'Inscripciones Conservador de Bienes Raíces (CBR) y copias', montoExentoClp: 92000 },
        { id: 'sp-2', concepto: 'Derechos notariales escrituras y protocolizaciones', montoExentoClp: 68000 },
      ],
    },
    turismo_mice: {
      nombreGrupo: 'Incentivo Corporativo Valle de Colchagua 3D/2N',
      noches: 2,
      habSingle: 6,
      habDouble: 9,
      habTriple: 0,
      tourLeadersLiberados: 1,
      tarifaNocheSingleFactura: 112000,
      tarifaNocheDoubleFactura: 138000,
      tarifaNocheTripleFactura: 168000,
      costoTransporteGrupalFactura: 490000,
      costoGuiasBilinguesLiquido: 240000,
      costoExperienciaPorPaxFactura: 46000,
      regimenTributarioSimulado: 'nacional_afecto',
      margenObjetivoPct: 28,
    },
  };

  return structuredClone(defaults[industryType]);
}

// ============================================================================
// PERSISTENCE HELPERS (Demo localStorage per industry + Real org bank_info)
// ============================================================================
export const VERTICAL_DEMO_STORAGE_PREFIX = 'figura_vertical_demo_ws_v1:';
export const VERTICAL_ORG_STORAGE_PREFIX = 'figura_vertical_org_ws_v1:';

export function getDemoVerticalStorageKey(industryType: IndustryType): string {
  return `${VERTICAL_DEMO_STORAGE_PREFIX}${industryType}`;
}

export function getOrgVerticalStorageKey(orgId: string, industryType: IndustryType): string {
  return `${VERTICAL_ORG_STORAGE_PREFIX}${orgId}:${industryType}`;
}

export function mergeWithDefaultVerticalState<K extends IndustryType>(
  industryType: K,
  rawState: unknown
): VerticalWorkspaceMap[K] {
  const base = getDefaultVerticalWorkspaceState(industryType);
  if (!rawState || typeof rawState !== 'object') {
    return base;
  }
  return {
    ...base,
    ...(rawState as Partial<VerticalWorkspaceMap[K]>),
  };
}

export function extractOrgVerticalState<K extends IndustryType>(
  organization: Organization | null | undefined,
  industryType: K
): Partial<VerticalWorkspaceMap[K]> | null {
  const container = organization?.bank_info?.__vertical_workspace;
  if (!container || typeof container !== 'object') return null;
  const candidate = (container as Record<string, unknown>)[industryType];
  if (!candidate || typeof candidate !== 'object') return null;
  return candidate as Partial<VerticalWorkspaceMap[K]>;
}

export interface VerticalWorkspaceTableRow {
  state_json?: unknown;
  updated_at?: string | null;
}

export async function readVerticalWorkspaceRow<K extends IndustryType>(
  supabase: any,
  organizationId: string,
  industryType: K
): Promise<{ state_json: Partial<VerticalWorkspaceMap[K]> | null; updated_at: string | null } | null> {
  if (!supabase || !organizationId) return null;
  try {
    const { data, error } = await supabase
      .from('vertical_workspaces')
      .select('state_json, updated_at')
      .eq('organization_id', organizationId)
      .eq('industry_type', industryType)
      .maybeSingle();

    if (error || !data || !data.state_json || typeof data.state_json !== 'object') {
      return null;
    }

    return {
      state_json: data.state_json as Partial<VerticalWorkspaceMap[K]>,
      updated_at: typeof data.updated_at === 'string' ? data.updated_at : null,
    };
  } catch {
    return null;
  }
}

function extractTableVerticalState<K extends IndustryType>(
  row: VerticalWorkspaceTableRow | null | undefined
): Partial<VerticalWorkspaceMap[K]> | null {
  if (!row || !row.state_json || typeof row.state_json !== 'object') return null;
  const raw = row.state_json as Record<string, unknown>;
  if (!raw.updatedAt && row.updated_at) {
    return {
      ...(raw as Partial<VerticalWorkspaceMap[K]>),
      updatedAt: row.updated_at,
    } as Partial<VerticalWorkspaceMap[K]>;
  }
  return raw as Partial<VerticalWorkspaceMap[K]>;
}

function pickFresherVerticalState<K extends IndustryType>(
  primary: Partial<VerticalWorkspaceMap[K]> | null,
  fallback: Partial<VerticalWorkspaceMap[K]> | null
): Partial<VerticalWorkspaceMap[K]> | null {
  if (primary && fallback) {
    const primaryTs = (primary as { updatedAt?: string }).updatedAt
      ? Date.parse(String((primary as { updatedAt?: string }).updatedAt))
      : 0;
    const fallbackTs = (fallback as { updatedAt?: string }).updatedAt
      ? Date.parse(String((fallback as { updatedAt?: string }).updatedAt))
      : 0;
    return fallbackTs > primaryTs ? fallback : primary;
  }
  return primary || fallback;
}

export function readHydratedVerticalState<K extends IndustryType>(
  industryType: K,
  options: {
    isDemo: boolean;
    organization?: Organization | null;
    verticalWorkspaceRow?: VerticalWorkspaceTableRow | null;
  }
): VerticalWorkspaceMap[K] {
  const { isDemo, organization, verticalWorkspaceRow } = options;
  const fromTable = extractTableVerticalState<K>(verticalWorkspaceRow);
  const fromOrg = extractOrgVerticalState(organization, industryType);
  const fromRemote = pickFresherVerticalState(fromTable, fromOrg);

  if (typeof window === 'undefined') {
    return mergeWithDefaultVerticalState(industryType, fromRemote);
  }

  try {
    if (isDemo) {
      const rawLocal = localStorage.getItem(getDemoVerticalStorageKey(industryType));
      if (rawLocal) {
        return mergeWithDefaultVerticalState(industryType, JSON.parse(rawLocal));
      }
      return mergeWithDefaultVerticalState(industryType, fromRemote);
    }

    const orgId = organization?.id;
    const rawOrgLocal = orgId
      ? localStorage.getItem(getOrgVerticalStorageKey(orgId, industryType))
      : null;

    if (rawOrgLocal && fromRemote) {
      const parsedLocal = JSON.parse(rawOrgLocal) as { updatedAt?: string };
      const localTs = parsedLocal?.updatedAt ? Date.parse(parsedLocal.updatedAt) : 0;
      const remoteTs = (fromRemote as { updatedAt?: string })?.updatedAt
        ? Date.parse(String((fromRemote as { updatedAt?: string }).updatedAt))
        : 0;
      return mergeWithDefaultVerticalState(
        industryType,
        localTs > remoteTs ? parsedLocal : fromRemote
      );
    }

    if (fromRemote) {
      return mergeWithDefaultVerticalState(industryType, fromRemote);
    }

    if (rawOrgLocal) {
      return mergeWithDefaultVerticalState(industryType, JSON.parse(rawOrgLocal));
    }
  } catch {
    // Fallback to defaults if JSON parsing fails
  }

  return mergeWithDefaultVerticalState(industryType, fromRemote);
}

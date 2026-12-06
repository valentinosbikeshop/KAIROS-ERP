'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EventItem, Event, QuoteCurrency } from '@/types';
import { useUser } from '@/hooks/use-user';
import { useWorkspaceConfig } from '@/hooks/use-workspace-config';
import { isFounderOrg } from '@/lib/entitlements';
import { createClient } from '@/lib/supabase/client';
import {
  computeItemFinancials,
  formatMoney,
  isBudgetLineItem,
  type CurrencyRates,
} from '@/lib/finance-core';
import { brandingCapabilities } from '@/lib/plan-guards';
import { canRenderOrgLogo, drawOrgLogoInPdf } from '@/lib/pdf-logo';
import { evaluateMarginPolicy } from '@/lib/rbac';
import { logAudit } from '@/lib/audit';
import {
  PAYMENT_TERM_PRESETS,
  PaymentTermPreset,
  parsePaymentTerms,
  serializePaymentTerms,
} from '@/components/events/project-helpers';
import {
  formatCLP,
  formatCurrencyAmount,
  formatDateCL,
  formatPercentageCL,
  formatRutCL,
} from '@/lib/utils';
import {
  formatSantiagoLocaleDate,
  getSantiagoDateString,
} from '@/lib/santiago-date';
import {
  mergeQuoteStyleProfiles,
  type QuoteDaySummaryRow,
  type QuoteMultiOptionRow,
  type QuotePdfMetadata,
  type QuotePricingMode,
  type QuoteScheduleRow,
  type QuoteTechSpecRow,
} from '@/lib/quote-style';
import {
  getDemoQuoteExamplesLocal,
  getOrganizationQuoteExamples,
  getOrganizationRepresentative,
} from '@/lib/quote-examples-store';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ChileanNumberInput } from '@/components/ui/chilean-number-input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogBody,
} from '@/components/ui/dialog';
import {
  FileText,
  Download,
  Loader2,
  Video,
  Building2,
  Clock,
  Plus,
  Trash2,
  AlertTriangle,
  Lock,
  Landmark,
  Sparkles,
  LayoutTemplate,
  Wrench,
  UserCheck,
} from 'lucide-react';

interface ClientQuotePdfDialogProps {
  event: Event;
  items: EventItem[];
  triggerButton?: React.ReactNode;
  onEventUpdated?: (updated: Event) => void;
}

interface VideoPreset {
  id: string;
  title: string;
  url: string;
}

const DEFAULT_VIDEO_PRESETS: VideoPreset[] = [
  {
    id: 'duo-cuerdas',
    title: 'Dúo de Cuerdas (Violín & Chelo) - Ceremonias y Cóctel',
    url: 'https://www.youtube.com/watch?v=sample-duo-cuerdas',
  },
  {
    id: 'solista-violin',
    title: 'Solista Violín Clásico & Pop - Show en Vivo',
    url: 'https://www.youtube.com/watch?v=sample-solista-violin',
  },
  {
    id: 'cuarteto-gala',
    title: 'Cuarteto de Cuerdas de Gala - Eventos Corporativos',
    url: 'https://www.youtube.com/watch?v=sample-cuarteto-gala',
  },
  {
    id: 'trio-jazz',
    title: 'Trío Jazz & Bossa Nova - Recepciones y Cenas',
    url: 'https://www.youtube.com/watch?v=sample-trio-jazz',
  },
];

const LAYOUT_OPTIONS: Array<{
  id: QuotePricingMode;
  label: string;
  desc: string;
}> = [
  {
    id: 'itemized',
    label: 'Desglose por ítem',
    desc: 'Tabla detallada por servicio/equipo con Cantidad o Duración y nota al pie.',
  },
  {
    id: 'consolidated',
    label: 'Consolidado',
    desc: 'Propuesta global sin desglose por ítem (Neto, IVA 19% y Total).',
  },
  {
    id: 'multi_option',
    label: 'Multi-opción c/dcto',
    desc: 'Alternativas comparables (A–E) con columna opcional de % descuento.',
  },
  {
    id: 'narrative_schedule',
    label: 'Narrativo + Cronograma',
    desc: 'Relato, cronograma minuto a minuto y resumen por días/jornadas.',
  },
];

function formatPdfMoney(
  amountClp: number,
  currency: QuoteCurrency,
  rates: CurrencyRates
): string {
  return currency === 'CLP'
    ? formatCLP(amountClp)
    : formatMoney(amountClp, currency, rates);
}

export function sanitizeHttpUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.href;
  } catch {
    return null;
  }
}

export function resolveClientQuotePdfFooterLine(params: {
  customFooter?: string | null;
  isWhiteLabelOrFounder: boolean;
  includeCompanyBankDetails: boolean;
  orgLegalName: string;
  orgName: string;
  orgLocation: string;
}): string {
  const trimmedCustom = params.customFooter?.trim();
  if (trimmedCustom) return trimmedCustom;
  const footerEntityName = params.includeCompanyBankDetails
    ? params.orgLegalName
    : params.orgName;
  return params.isWhiteLabelOrFounder
    ? `${footerEntityName} • ${params.orgLocation}`
    : `${footerEntityName} • ${params.orgLocation} • Emitido vía FIGURA ERP`;
}

function buildDefaultTechSpecs(
  isEventos: boolean,
  industryShortName: string,
  sections?: string[]
): QuoteTechSpecRow[] {
  if (sections && sections.length > 0) {
    return sections.slice(0, 8).map((sec) => ({
      label: sec,
      value: isEventos
        ? `Provisión y coordinación integral de ${sec.toLowerCase()} según pauta acordada.`
        : `Especificación técnica de ${sec.toLowerCase()} bajo estándar ${industryShortName}.`,
    }));
  }

  if (isEventos) {
    return [
      {
        label: 'Músicos / Personal',
        value: 'Intérpretes profesionales y staff técnico de montaje debidamente acreditados.',
      },
      {
        label: 'Equipo de sonido',
        value: 'Amplificación profesional propia e inalámbrica dimensionada a la acústica del recinto.',
      },
      {
        label: 'Atriles y mobiliario',
        value: 'Atriles profesionales de concierto, banquetas e iluminación autónoma de partituras.',
      },
      {
        label: 'Vestimenta',
        value: 'Etiqueta formal institucional acorde a la solemnidad de la actividad.',
      },
    ];
  }

  return [
    {
      label: 'Equipo profesional',
      value: `Especialistas acreditados y supervisión asignada bajo estándares de ${industryShortName}.`,
    },
    {
      label: 'Alcance e insumos',
      value: 'Provisión integral de materiales, equipamiento y recursos conforme a partidas.',
    },
    {
      label: 'Supervisión y calidad',
      value: 'Coordinación operativa continua, control de cumplimiento y trazabilidad en terreno.',
    },
    {
      label: 'Respaldo tributario',
      value: 'Documentación tributaria SII vigente y cumplimiento normativo.',
    },
  ];
}

export function ClientQuotePdfDialog({
  event,
  items,
  triggerButton,
  onEventUpdated,
}: ClientQuotePdfDialogProps) {
  const { organization, profile } = useUser();
  const { entitlements, industry, terms, plans, isDemo } = useWorkspaceConfig();
  const isFounder = isFounderOrg(organization);
  const caps = brandingCapabilities(entitlements);
  const allowLogoInPdf = canRenderOrgLogo(entitlements);
  const planName = (tier: string) => plans.find((p) => p.id === tier)?.name || tier;

  const orgName = organization?.name || 'FIGURA';
  const orgLegalName = organization?.legal_name || orgName;
  const orgSubtitle =
    organization?.subtitle || `PROPUESTA COMERCIAL — ${industry.shortName.toUpperCase()}`;
  const orgRut = organization?.rut || '';
  const orgLocation = organization?.location || 'Chile';
  const orgEmail = organization?.contact_email || '';
  const orgPhone = organization?.contact_phone || '';
  const bankInfo = organization?.bank_info || {};
  const secondaryAccounts = Array.isArray(organization?.secondary_accounts)
    ? organization.secondary_accounts
    : [];
  const orgRep = useMemo(() => getOrganizationRepresentative(organization), [organization]);

  // Learned QuoteStyleProfile from saved examples
  const savedExamples = useMemo(() => {
    const fromOrg = getOrganizationQuoteExamples(organization);
    if (fromOrg.length > 0) return fromOrg;
    if (isDemo && typeof window !== 'undefined') {
      return getDemoQuoteExamplesLocal();
    }
    return [];
  }, [organization, isDemo]);

  const learnedStyle = useMemo(
    () => mergeQuoteStyleProfiles(savedExamples),
    [savedExamples]
  );

  const [isOpen, setIsOpen] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [savingTerms, setSavingTerms] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const isEventosMusic = isFounder || industry.id === 'eventos_banqueteria';
  const effectiveTaxRegime = event.tax_regime || organization?.tax_regime || 'afecto_iva';
  const appliesIva =
    effectiveTaxRegime !== 'sociedad_profesionales' &&
    effectiveTaxRegime !== 'exportacion_turismo';

  const initialParsedTerms = useMemo(
    () => parsePaymentTerms(event.payment_terms),
    [event.payment_terms]
  );

  const savedMeta = useMemo(
    () => (event.quote_metadata || null) as Partial<QuotePdfMetadata> | null,
    [event.quote_metadata]
  );

  // Partidas cotizables
  const nonInsumoItems = useMemo(
    () =>
      items.filter(
        (it) =>
          !it.parent_id &&
          !it.es_insumo &&
          isBudgetLineItem(it) &&
          Number(it.valor_total || 0) > 0
      ),
    [items]
  );

  const detectedDiscountFromEvent = useMemo(() => {
    const text = `${event.name || ''} ${event.description || ''}`;
    const match = text.match(/(?:^|\s)(\d{1,2})\s*%\s*(?:de\s*)?(?:dcto\.?|descuento)/i);
    if (!match) return 0;
    const pct = Number(match[1]);
    return Number.isFinite(pct) && pct > 0 && pct <= 90 ? pct : 0;
  }, [event.name, event.description]);

  const buildSeededMultiOptions = useCallback((): QuoteMultiOptionRow[] => {
    if (nonInsumoItems.length === 0) {
      return [
        {
          id: 'opt-a',
          code: 'Opción A',
          title: 'Formato Estándar',
          detail: 'Servicio base según alcance acordado',
          netClp: 350000,
        },
        {
          id: 'opt-b',
          code: 'Opción B',
          title: 'Formato Extendido',
          detail: 'Servicio ampliado con equipo adicional',
          netClp: 520000,
        },
      ];
    }
    const codes = ['Opción A', 'Opción B', 'Opción C', 'Opción D', 'Opción E'];
    return nonInsumoItems.slice(0, 5).map((it, idx) => {
      const fin = computeItemFinancials(it, { taxRegime: effectiveTaxRegime });
      return {
        id: it.id || `opt-${idx}`,
        code: codes[idx] || `Opción ${idx + 1}`,
        title: it.servicio || `Alternativa ${idx + 1}`,
        detail: it.detalle || 'Servicio integral según ficha técnica',
        netClp: Math.round(fin.ventaNeta),
      };
    });
  }, [nonInsumoItems, effectiveTaxRegime]);

  const buildSeededDaySummaries = useCallback((): QuoteDaySummaryRow[] => {
    if (nonInsumoItems.length === 0) {
      return [
        { label: 'Día 1', detail: 'Jornada inicial de ejecución', netClp: 450000 },
        { label: 'Día 2', detail: 'Segunda jornada / cierre', netClp: 450000 },
      ];
    }
    return nonInsumoItems.map((it, idx) => {
      const fin = computeItemFinancials(it, { taxRegime: effectiveTaxRegime });
      return {
        label: it.servicio?.slice(0, 24) || `Día ${idx + 1}`,
        detail: it.detalle || `Jornada ${idx + 1}`,
        netClp: Math.round(fin.ventaNeta),
      };
    });
  }, [nonInsumoItems, effectiveTaxRegime]);

  // Header & Style state
  const [quoteLayout, setQuoteLayout] = useState<QuotePricingMode>(
    savedMeta?.quoteLayout || learnedStyle?.pricingMode || 'itemized'
  );
  const [quoteTitle, setQuoteTitle] = useState<string>(
    savedMeta?.quoteTitle || learnedStyle?.titlePattern || `Cotización ${orgName}`
  );
  const [discountSubtitle, setDiscountSubtitle] = useState<string>(
    savedMeta?.discountSubtitle || learnedStyle?.discountSubtitle || ''
  );
  const [discountPct, setDiscountPct] = useState<number | null>(() => {
    if (savedMeta?.discountPct !== undefined) return savedMeta.discountPct;
    if (learnedStyle?.discountSubtitle) {
      const sub = learnedStyle.discountSubtitle;
      if (/(?:^|\s)\d{3,}\s*%/.test(sub)) return 0;
      const pctMatch = sub.match(/(?:^|\s)(\d{1,2})\s*%/);
      const pct = pctMatch ? Number(pctMatch[1]) : 10;
      return Number.isFinite(pct) && pct > 0 && pct < 100 ? pct : 0;
    }
    return detectedDiscountFromEvent;
  });
  const [greetingSalutation, setGreetingSalutation] = useState<string>(
    savedMeta?.greetingSalutation ||
      learnedStyle?.greetingStyle ||
      `Estimado/a ${event.client_company || event.name || terms.clientLabel},`
  );
  const [greetingBody, setGreetingBody] = useState<string>(
    savedMeta?.greetingBody ||
      `Agradecemos la oportunidad de presentar nuestra propuesta técnica y económica para "${event.name}". Ponemos a su disposición nuestro equipo y compromiso de excelencia para asegurar un resultado impecable:`
  );

  // Tabla 1: Datos del evento (all editable)
  const [clientName, setClientName] = useState(event.client_company || event.name || '');
  const [clientRut, setClientRut] = useState('');
  const [eventType, setEventType] = useState(
    savedMeta?.eventType || event.project_type || terms.projectSingular
  );
  const [eventDate, setEventDate] = useState(
    savedMeta?.eventDateText || (event.event_date ? formatDateCL(event.event_date) : '')
  );
  const [eventDuration, setEventDuration] = useState(
    savedMeta?.eventDuration ||
      (isEventosMusic ? '2 horas de servicio musical' : 'Según cronograma acordado')
  );
  const [eventLocation, setEventLocation] = useState(
    savedMeta?.eventLocation || event.location || orgLocation
  );
  const [eventSchedule, setEventSchedule] = useState(
    savedMeta?.eventSchedule ||
      (isEventosMusic
        ? 'Horario a coordinar según pauta'
        : 'Coordinación de inicio según pauta del cliente')
  );
  const [eventCalltime, setEventCalltime] = useState(
    savedMeta?.eventCalltime ||
      (isEventosMusic
        ? 'Llegada previa 45-60 min para montaje y prueba de sonido'
        : 'Coordinación logística previa según planificación operativa')
  );
  const [eventGuests, setEventGuests] = useState(
    savedMeta?.eventGuests ||
      (event.base_quantity
        ? `${event.base_quantity} PAX / Repertorio personalizado`
        : isEventosMusic
        ? 'Repertorio personalizado y selección de estilos según la ocasión'
        : 'Alcance técnico y partidas detalladas según propuesta económica')
  );

  // Tabla 2: Ficha técnica adaptable
  const [techSpecs, setTechSpecs] = useState<QuoteTechSpecRow[]>(
    savedMeta?.techSpecs && savedMeta.techSpecs.length > 0
      ? savedMeta.techSpecs
      : buildDefaultTechSpecs(isEventosMusic, industry.shortName, learnedStyle?.technicalSections)
  );
  const [weatherNote, setWeatherNote] = useState<string>(
    savedMeta?.weatherNote ||
      (isEventosMusic
        ? 'Nota climática y técnica: En locaciones exteriores, se requiere espacio protegido de lluvia o sol directo y punto eléctrico 220V a menos de 15 m.'
        : 'Nota técnica: Las condiciones operativas y accesos al recinto deben encontrarse habilitados al horario de llegada.')
  );

  // Mode-specific editors
  const [unitColumnMode, setUnitColumnMode] = useState<'cantidad' | 'duracion'>(
    savedMeta?.unitColumnMode || 'cantidad'
  );
  const [itemDurations, setItemDurations] = useState<Record<string, string>>(
    savedMeta?.itemDurations || {}
  );
  const [tableFootnote, setTableFootnote] = useState<string>(
    savedMeta?.tableFootnote || ''
  );

  const multiOptionsEditedRef = useRef(Boolean(savedMeta?.multiOptions && savedMeta.multiOptions.length > 0));
  const [multiOptions, setMultiOptions] = useState<QuoteMultiOptionRow[]>(() =>
    savedMeta?.multiOptions && savedMeta.multiOptions.length > 0
      ? savedMeta.multiOptions
      : buildSeededMultiOptions()
  );

  const [narrativeText, setNarrativeText] = useState<string>(
    savedMeta?.narrativeText ||
      `Propuesta diseñada por bloques operativos para ${event.name}, integrando coordinación técnica continua y cumplimiento por jornada.`
  );
  const [scheduleRows, setScheduleRows] = useState<QuoteScheduleRow[]>(
    savedMeta?.scheduleRows && savedMeta.scheduleRows.length > 0
      ? savedMeta.scheduleRows
      : [
          { time: '09:00', activity: 'Montaje y pruebas', detail: 'Llegada de equipo y chequeo técnico' },
          { time: '10:00', activity: 'Bloque principal', detail: 'Ejecución de programa / intervención' },
          { time: '12:00', activity: 'Cierre y desmontaje', detail: 'Término de jornada y retiro ordenado' },
        ]
  );
  const daySummariesEditedRef = useRef(Boolean(savedMeta?.daySummaries && savedMeta.daySummaries.length > 0));
  const [daySummaries, setDaySummaries] = useState<QuoteDaySummaryRow[]>(() =>
    savedMeta?.daySummaries && savedMeta.daySummaries.length > 0
      ? savedMeta.daySummaries
      : buildSeededDaySummaries()
  );

  useEffect(() => {
    if (!multiOptionsEditedRef.current && (!savedMeta?.multiOptions || savedMeta.multiOptions.length === 0)) {
      setMultiOptions(buildSeededMultiOptions());
    }
  }, [buildSeededMultiOptions, savedMeta?.multiOptions]);

  useEffect(() => {
    if (!daySummariesEditedRef.current && (!savedMeta?.daySummaries || savedMeta.daySummaries.length === 0)) {
      setDaySummaries(buildSeededDaySummaries());
    }
  }, [buildSeededDaySummaries, savedMeta?.daySummaries]);

  // Unchecked-by-default corporate billing & bank details opt-in
  const [includeCompanyBankDetails, setIncludeCompanyBankDetails] = useState<boolean>(
    Boolean(event.include_company_bank_details)
  );

  // Representative sign-off
  const [representativeName, setRepresentativeName] = useState<string>(
    savedMeta?.representativeName || orgRep.name || profile?.full_name || orgName
  );
  const [representativeRole, setRepresentativeRole] = useState<string>(
    savedMeta?.representativeRole || orgRep.role || 'Dirección Comercial'
  );
  const [closingNote, setClosingNote] = useState<string>(
    savedMeta?.closingNote ||
      learnedStyle?.closingSignature ||
      `Quedamos a su entera disposición para resolver cualquier duda o ajustar detalles de esta propuesta. Atentamente, ${orgName}.`
  );

  // Payment terms & validity state (ChileanNumberInput numeric state)
  const [paymentPresetId, setPaymentPresetId] = useState<PaymentTermPreset['id']>(
    initialParsedTerms.presetId
  );
  const [depositPctInput, setDepositPctInput] = useState<number | null>(
    Math.round(initialParsedTerms.depositPct * 100)
  );
  const [paymentClausesText, setPaymentClausesText] = useState<string>(
    initialParsedTerms.clauses.join('\n')
  );
  const [validityDaysInput, setValidityDaysInput] = useState<number | null>(
    initialParsedTerms.validityDays || 7
  );

  useEffect(() => {
    const parsed = parsePaymentTerms(event.payment_terms);
    setPaymentPresetId(parsed.presetId);
    setDepositPctInput(Math.round(parsed.depositPct * 100));
    setPaymentClausesText(parsed.clauses.join('\n'));
    setValidityDaysInput(parsed.validityDays || 7);
  }, [event.payment_terms]);

  useEffect(() => {
    setIncludeCompanyBankDetails(Boolean(event.include_company_bank_details));
  }, [isOpen, event.include_company_bank_details]);

  const handleDialogOpenChange = useCallback(
    (nextOpen: boolean) => {
      setIncludeCompanyBankDetails(Boolean(event.include_company_bank_details));
      setIsOpen(nextOpen);
    },
    [event.include_company_bank_details]
  );

  const validityDays = Math.max(1, Math.min(90, Math.round(validityDaysInput ?? 7)));
  const depositPctNum = Math.max(0, Math.min(100, Math.round(depositPctInput ?? 0)));
  const effectiveDiscountPct = Math.max(0, Math.min(90, discountPct ?? 0));

  // Política de margen unificada
  const marginPolicy = useMemo(
    () => evaluateMarginPolicy(event, organization, items, profile, entitlements),
    [event, organization, items, profile, entitlements]
  );
  const isMarginBlocked = marginPolicy.blockedForUser;
  const minMarginFloor = marginPolicy.minMarginPct;
  const currentProjectMargin = marginPolicy.currentMarginPct;

  const [selectedItemIds, setSelectedItemIds] = useState<string[]>(() =>
    nonInsumoItems.map((it) => it.id).filter(Boolean) as string[]
  );
  const knownItemIdsRef = useRef<Set<string>>(
    new Set(nonInsumoItems.map((it) => it.id).filter(Boolean) as string[])
  );

  useEffect(() => {
    const currentIds = nonInsumoItems.map((it) => it.id).filter(Boolean) as string[];
    const currentSet = new Set(currentIds);
    const newlyAdded = currentIds.filter((id) => !knownItemIdsRef.current.has(id));

    setSelectedItemIds((prev) => {
      const stillValid = prev.filter((id) => currentSet.has(id));
      const merged = new Set([...stillValid, ...newlyAdded]);
      return Array.from(merged);
    });

    knownItemIdsRef.current = currentSet;
  }, [nonInsumoItems]);

  // Enlaces / anexos digitales opcionales
  const [includeVideos, setIncludeVideos] = useState(false);
  const [selectedVideoIds, setSelectedVideoIds] = useState<string[]>([
    'duo-cuerdas',
    'solista-violin',
  ]);
  const [customVideos, setCustomVideos] = useState<{ title: string; url: string }[]>([]);
  const [newCustomTitle, setNewCustomTitle] = useState('');
  const [newCustomUrl, setNewCustomUrl] = useState('');

  const handleApplyLearnedStyle = useCallback(() => {
    if (!learnedStyle) return;
    setQuoteLayout(learnedStyle.pricingMode);
    if (learnedStyle.titlePattern) setQuoteTitle(learnedStyle.titlePattern);
    if (learnedStyle.discountSubtitle) {
      setDiscountSubtitle(learnedStyle.discountSubtitle);
      const pctMatch = learnedStyle.discountSubtitle.match(/(\d+)\s*%/);
      if (pctMatch) setDiscountPct(Number(pctMatch[1]));
    }
    if (learnedStyle.greetingStyle) setGreetingSalutation(learnedStyle.greetingStyle);
    if (learnedStyle.technicalSections.length > 0) {
      setTechSpecs(
        buildDefaultTechSpecs(
          isEventosMusic,
          industry.shortName,
          learnedStyle.technicalSections
        )
      );
    }
    if (typeof learnedStyle.depositClausePct === 'number') {
      setDepositPctInput(learnedStyle.depositClausePct);
      setPaymentPresetId(learnedStyle.depositClausePct === 50 ? '50_50' : 'custom');
    }
    if (learnedStyle.closingSignature) {
      setClosingNote(learnedStyle.closingSignature);
    }
    setStatusNote('Estilo aprendido de ejemplos aplicado a esta cotización.');
    setTimeout(() => setStatusNote(null), 2600);
  }, [learnedStyle, isEventosMusic, industry.shortName]);

  const handleSeedOptionsFromItems = () => {
    if (quoteSummary.selected.length === 0) return;
    const codes = ['Opción A', 'Opción B', 'Opción C', 'Opción D', 'Opción E'];
    const seeded = quoteSummary.selected.slice(0, 5).map((it, idx) => {
      const fin = computeItemFinancials(it, { taxRegime: effectiveTaxRegime });
      return {
        id: it.id || `opt-${idx}`,
        code: codes[idx] || `Opción ${idx + 1}`,
        title: it.servicio || `Alternativa ${idx + 1}`,
        detail: it.detalle || 'Servicio integral según ficha técnica',
        netClp: Math.round(fin.ventaNeta),
      };
    });
    setMultiOptions(seeded);
  };

  const handleSelectPreset = (presetId: PaymentTermPreset['id']) => {
    setPaymentPresetId(presetId);
    const preset = PAYMENT_TERM_PRESETS.find((p) => p.id === presetId);
    if (preset) {
      setDepositPctInput(Math.round(preset.depositPct * 100));
      setPaymentClausesText(preset.clauses.join('\n'));
    }
  };

  const buildSerializedTerms = () => {
    const clauses = paymentClausesText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    return serializePaymentTerms({
      presetId: paymentPresetId,
      depositPct: depositPctNum / 100,
      clauses:
        clauses.length > 0
          ? clauses
          : ['Condiciones de pago según acuerdo comercial entre las partes.'],
      validityDays,
      customText: paymentPresetId === 'custom' ? paymentClausesText.trim() : undefined,
    });
  };

  const buildQuoteMetadata = (): QuotePdfMetadata => ({
    quoteLayout,
    quoteTitle: quoteTitle.trim() || `Cotización ${orgName}`,
    ...(discountSubtitle.trim() ? { discountSubtitle: discountSubtitle.trim() } : {}),
    discountPct: effectiveDiscountPct,
    greetingSalutation: greetingSalutation.trim(),
    greetingBody: greetingBody.trim(),
    eventType: eventType.trim(),
    eventLocation: eventLocation.trim(),
    eventDateText: eventDate.trim(),
    eventDuration: eventDuration.trim(),
    eventSchedule: eventSchedule.trim(),
    eventCalltime: eventCalltime.trim(),
    eventGuests: eventGuests.trim(),
    techSpecs: techSpecs.filter((r) => r.label.trim() || r.value.trim()),
    weatherNote: weatherNote.trim(),
    unitColumnMode,
    itemDurations,
    tableFootnote: tableFootnote.trim(),
    multiOptions,
    narrativeText: narrativeText.trim(),
    scheduleRows: scheduleRows.filter((r) => r.time.trim() || r.activity.trim()),
    daySummaries,
    representativeName: representativeName.trim(),
    representativeRole: representativeRole.trim(),
    closingNote: closingNote.trim(),
  });

  const persistQuoteConfigIfNeeded = async () => {
    const serialized = buildSerializedTerms();
    const metadata = buildQuoteMetadata();
    setSavingTerms(true);
    try {
      const supabase = createClient();
      const updatePayload: Record<string, unknown> = {
        payment_terms: serialized,
        include_company_bank_details: includeCompanyBankDetails,
        quote_metadata: metadata,
      };
      let { error } = await (supabase.from('events') as any)
        .update(updatePayload)
        .eq('id', event.id);

      if (
        error &&
        (error.code === 'PGRST204' ||
          error.message?.includes('include_company_bank_details') ||
          error.message?.includes('quote_metadata'))
      ) {
        const retry = await (supabase.from('events') as any)
          .update({ payment_terms: serialized })
          .eq('id', event.id);
        error = retry.error;
      }

      if (!error) {
        onEventUpdated?.({
          ...event,
          payment_terms: serialized,
          include_company_bank_details: includeCompanyBankDetails,
          quote_metadata: metadata as unknown as Record<string, unknown>,
        });
        setStatusNote('Configuración y condiciones guardadas en el proyecto.');
        setTimeout(() => setStatusNote(null), 2600);
        await logAudit('update', 'event', {
          entityId: event.id,
          before: { payment_terms: event.payment_terms || null },
          after: {
            payment_terms: serialized,
            include_company_bank_details: includeCompanyBankDetails,
            quote_layout: quoteLayout,
          },
          metadata: { source: 'client_quote_pdf_dialog' },
        });
      }
    } catch {
      // No bloquear la exportación del PDF si falla el guardado secundario
    } finally {
      setSavingTerms(false);
    }
  };

  const handleAddCustomVideo = () => {
    if (!newCustomTitle.trim() || !newCustomUrl.trim()) return;
    const safeUrl = sanitizeHttpUrl(newCustomUrl);
    if (!safeUrl) {
      setStatusNote(
        'URL de enlace inválida: solo se permiten URLs válidas con protocolo http:// o https://.'
      );
      return;
    }
    setStatusNote(null);
    setCustomVideos((prev) => [
      ...prev,
      { title: newCustomTitle.trim(), url: safeUrl },
    ]);
    setNewCustomTitle('');
    setNewCustomUrl('');
  };

  const handleRemoveCustomVideo = (index: number) => {
    setCustomVideos((prev) => prev.filter((_, idx) => idx !== index));
  };

  const toggleItemSelection = (id: string) => {
    setSelectedItemIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleAllItems = () => {
    if (selectedItemIds.length === nonInsumoItems.length) {
      setSelectedItemIds([]);
    } else {
      setSelectedItemIds(nonInsumoItems.map((it) => it.id).filter(Boolean) as string[]);
    }
  };

  const toggleVideoPreset = (id: string) => {
    setSelectedVideoIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  // Totales en vivo de los ítems seleccionados
  const quoteSummary = useMemo(() => {
    const selected = nonInsumoItems.filter((it) => it.id && selectedItemIds.includes(it.id));
    let subtotalAfectoNeto = 0;
    let subtotalExentoNeto = 0;
    let subtotalReembolsable = 0;
    let totalIva = 0;

    selected.forEach((it) => {
      const fin = computeItemFinancials(it, { taxRegime: effectiveTaxRegime });
      if (fin.isPassthrough) {
        subtotalReembolsable += fin.ventaNeta;
      } else if (fin.isExemptSale) {
        subtotalExentoNeto += fin.ventaNeta;
      } else {
        subtotalAfectoNeto += fin.ventaNeta;
      }
      totalIva += fin.ivaDebito;
    });

    const subtotalNeto = subtotalAfectoNeto + subtotalExentoNeto + subtotalReembolsable;
    const totalGeneral = subtotalNeto + totalIva;

    return {
      selected,
      subtotalAfectoNeto,
      subtotalExentoNeto,
      subtotalReembolsable,
      subtotalNeto,
      totalIva,
      totalGeneral,
    };
  }, [nonInsumoItems, selectedItemIds, effectiveTaxRegime]);

  const currency: QuoteCurrency = event.currency || 'CLP';
  const exchangeRate = Number(event.exchange_rate || 1);
  const hasForeignCurrency = currency !== 'CLP' && exchangeRate > 1;
  const currencyRates: CurrencyRates = useMemo(
    () => ({
      uf: currency === 'UF' ? exchangeRate : organization?.uf_rate_clp,
      usd: currency === 'USD' ? exchangeRate : organization?.usd_rate_clp,
    }),
    [currency, exchangeRate, organization?.uf_rate_clp, organization?.usd_rate_clp]
  );

  // Active total for deposit banner & summary (supports multi_option & narrative_schedule)
  const effectiveQuoteTotals = useMemo<{
    neto: number;
    iva: number;
    total: number;
    minTotal?: number;
    maxTotal?: number;
  }>(() => {
    if (quoteLayout === 'multi_option' && multiOptions.length > 0) {
      const discFactor = 1 - effectiveDiscountPct / 100;
      const validOptions = multiOptions.filter((o) => Number(o.netClp || 0) > 0);
      const sourceOptions = validOptions.length > 0 ? validOptions : multiOptions;
      const optionTotals = sourceOptions.map((opt) => {
        const net = Math.round(Math.max(0, Number(opt.netClp || 0)) * discFactor);
        const iva = appliesIva ? Math.round(net * 0.19) : 0;
        return { neto: net, iva, total: net + iva };
      });
      const sorted = [...optionTotals].sort((a, b) => a.total - b.total);
      const minOpt = sorted[0];
      const maxOpt = sorted[sorted.length - 1];
      return {
        neto: minOpt.neto,
        iva: minOpt.iva,
        total: minOpt.total,
        minTotal: minOpt.total,
        maxTotal: maxOpt.total,
      };
    }
    if (quoteLayout === 'narrative_schedule' && daySummaries.length > 0) {
      const neto = daySummaries.reduce((s, d) => s + Math.max(0, d.netClp || 0), 0);
      const iva = appliesIva ? Math.round(neto * 0.19) : 0;
      return { neto, iva, total: neto + iva };
    }
    return {
      neto: quoteSummary.subtotalNeto,
      iva: quoteSummary.totalIva,
      total: quoteSummary.totalGeneral,
    };
  }, [quoteLayout, multiOptions, effectiveDiscountPct, daySummaries, appliesIva, quoteSummary]);

  const handleGeneratePDF = async () => {
    setGenerating(true);
    try {
      await persistQuoteConfigIfNeeded();

      const { jsPDF } = await import('jspdf');
      const doc = new jsPDF('p', 'mm', 'letter');
      const pageWidth = 215.9;
      const marginX = 16;
      const contentWidth = pageWidth - marginX * 2;
      const todayStr = formatSantiagoLocaleDate(new Date(), 'long-month');

      let currentY = 16;

      const checkPageBreak = (neededHeight: number) => {
        if (currentY + neededHeight > 258) {
          doc.addPage();
          currentY = 20;
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(8);
          doc.setTextColor(140, 140, 140);
          doc.text(`${orgName} • Propuesta comercial: ${clientName}`, marginX, 12);
          doc.text(`Página ${doc.getNumberOfPages()}`, marginX + contentWidth - 15, 12);
          doc.setDrawColor(220, 225, 230);
          doc.line(marginX, 14, marginX + contentWidth, 14);
        }
      };

      // 1. HEADER CON LOGO EN ESQUINA SUPERIOR IZQUIERDA (aspect-ratio) + TÍTULO CENTRADO
      if (allowLogoInPdf) {
        await drawOrgLogoInPdf(doc, organization?.logo_url, marginX, currentY - 4, 28, 14);
      }

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(18, 28, 48);
      doc.text(
        (quoteTitle.trim() || `Cotización ${orgName}`).slice(0, 52),
        pageWidth / 2,
        currentY + 2,
        { align: 'center' }
      );

      if (discountSubtitle.trim()) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(16, 110, 72);
        doc.text(discountSubtitle.trim().slice(0, 72), pageWidth / 2, currentY + 7.5, {
          align: 'center',
        });
      } else {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(90, 105, 125);
        doc.text(orgSubtitle.toUpperCase().slice(0, 62), pageWidth / 2, currentY + 7, {
          align: 'center',
        });
      }

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 115, 130);
      doc.text(`Fecha: ${todayStr}`, marginX + contentWidth, currentY + 1, { align: 'right' });
      doc.text(`Validez: ${validityDays} días hábiles`, marginX + contentWidth, currentY + 5.5, {
        align: 'right',
      });

      currentY += 15;
      doc.setDrawColor(200, 210, 220);
      doc.setLineWidth(0.6);
      doc.line(marginX, currentY, marginX + contentWidth, currentY);
      currentY += 7;

      // 2. SALUDO Y APERTURA FORMAL Y CERCANA (es-CL)
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(24, 34, 54);
      const salutation =
        greetingSalutation.trim() ||
        `Estimado/a ${clientName || terms.clientLabel}${clientRut ? ` (RUT ${formatRutCL(clientRut)})` : ''},`;
      doc.text(salutation, marginX, currentY);
      currentY += 5;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(60, 75, 95);
      const greetingLines = doc.splitTextToSize(greetingBody.trim(), contentWidth);
      doc.text(greetingLines, marginX, currentY);
      currentY += greetingLines.length * 4.2 + 4;

      // 3. TABLA 1: DATOS DEL EVENTO / PROYECTO (2 columnas estructuradas)
      const eventRows: Array<[string, string]> = [
        [`Tipo de ${terms.projectSingular}`, eventType || terms.projectSingular],
        ['Cliente / Empresa', `${clientName || 'Por definir'}${clientRut ? ` · RUT ${formatRutCL(clientRut)}` : ''}`],
        ['Fecha', eventDate || 'Por definir'],
        ['Duración', eventDuration || 'Según cronograma acordado'],
        [terms.locationLabel, eventLocation || orgLocation],
        ['Horario de evento', eventSchedule || 'A coordinar según pauta'],
        ['Horario de llegada del equipo', eventCalltime || '45-60 min previo al inicio'],
        [isEventosMusic ? 'Invitados / Repertorio' : 'Alcance / Referencia', eventGuests || 'Según pauta'],
      ];

      checkPageBreak(12 + eventRows.length * 6);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(26, 38, 57);
      doc.text(`DATOS DEL ${terms.projectSingular.toUpperCase()}`, marginX, currentY);
      currentY += 3;

      eventRows.forEach(([k, v], idx) => {
        const valLines = doc.splitTextToSize(v, contentWidth - 58);
        const rh = Math.max(6, valLines.length * 4 + 2);
        checkPageBreak(rh + 2);
        doc.setFillColor(idx % 2 === 0 ? 248 : 255, idx % 2 === 0 ? 250 : 255, idx % 2 === 0 ? 252 : 255);
        doc.setDrawColor(222, 229, 238);
        doc.rect(marginX, currentY, contentWidth, rh, 'FD');
        doc.line(marginX + 52, currentY, marginX + 52, currentY + rh);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(35, 48, 68);
        doc.text(k, marginX + 3, currentY + 4.2);

        doc.setFont('helvetica', 'normal');
        doc.setTextColor(60, 75, 95);
        doc.text(valLines, marginX + 55, currentY + 4.2);
        currentY += rh;
      });
      currentY += 5;

      // 4. TABLA 2: FICHA TÉCNICA ADAPTABLE + NOTA EXPOSICIÓN CLIMÁTICA
      const validTechRows = techSpecs.filter((r) => r.label.trim() || r.value.trim());
      if (validTechRows.length > 0) {
        checkPageBreak(16 + validTechRows.length * 6);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        doc.setTextColor(26, 38, 57);
        doc.text('FICHA TÉCNICA Y REQUERIMIENTOS OPERATIVOS', marginX, currentY);
        currentY += 3;

        validTechRows.forEach((row, idx) => {
          const valLines = doc.splitTextToSize(row.value || '—', contentWidth - 54);
          const rh = Math.max(6, valLines.length * 4 + 2);
          checkPageBreak(rh + 2);
          doc.setFillColor(idx % 2 === 0 ? 250 : 255, idx % 2 === 0 ? 252 : 255, 255);
          doc.setDrawColor(222, 229, 238);
          doc.rect(marginX, currentY, contentWidth, rh, 'FD');
          doc.line(marginX + 48, currentY, marginX + 48, currentY + rh);

          doc.setFont('helvetica', 'bold');
          doc.setFontSize(8);
          doc.setTextColor(35, 48, 68);
          doc.text((row.label || 'Ítem').slice(0, 26), marginX + 3, currentY + 4.2);

          doc.setFont('helvetica', 'normal');
          doc.setTextColor(65, 80, 100);
          doc.text(valLines, marginX + 51, currentY + 4.2);
          currentY += rh;
        });

        if (weatherNote.trim()) {
          currentY += 2.5;
          const wnLines = doc.splitTextToSize(weatherNote.trim(), contentWidth - 4);
          checkPageBreak(wnLines.length * 4 + 3);
          doc.setFont('helvetica', 'italic');
          doc.setFontSize(7.8);
          doc.setTextColor(95, 105, 120);
          doc.text(wnLines, marginX + 2, currentY + 2);
          currentY += wnLines.length * 3.8 + 2;
        }
        currentY += 4;
      }

      // 5. BLOQUE ECONÓMICO (4 MODALIDADES DUO PRODUCCIONES)
      checkPageBreak(28);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(18, 28, 48);
      doc.text('PROPUESTA ECONÓMICA', marginX, currentY);
      currentY += 4;

      if (quoteLayout === 'consolidated') {
        // Variante A: Consolidado sin desglose por ítem
        doc.setFillColor(26, 38, 57);
        doc.rect(marginX, currentY, contentWidth, 7, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(255, 255, 255);
        doc.text('Servicio Integral Consolidado', marginX + 4, currentY + 4.8);
        doc.text('Valor Neto', marginX + 122, currentY + 4.8, { align: 'right' });
        doc.text('IVA (19%)', marginX + 150, currentY + 4.8, { align: 'right' });
        doc.text(
          hasForeignCurrency ? `Valor Total (${currency})` : 'Valor Total',
          marginX + contentWidth - 4,
          currentY + 4.8,
          { align: 'right' }
        );
        currentY += 7;

        const summaryConcept = `${event.name} — Propuesta integral (${quoteSummary.selected.length} componente(s) incluidos)`;
        const conceptLines = doc.splitTextToSize(summaryConcept, 88);
        const rh = Math.max(9, conceptLines.length * 4 + 4);
        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(220, 228, 238);
        doc.rect(marginX, currentY, contentWidth, rh, 'FD');

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.2);
        doc.setTextColor(35, 48, 68);
        doc.text(conceptLines, marginX + 4, currentY + 4.8);
        doc.text(
          formatPdfMoney(quoteSummary.subtotalNeto, currency, currencyRates),
          marginX + 122,
          currentY + 5,
          { align: 'right' }
        );
        doc.text(
          quoteSummary.totalIva > 0
            ? formatPdfMoney(quoteSummary.totalIva, currency, currencyRates)
            : 'Exento',
          marginX + 150,
          currentY + 5,
          { align: 'right' }
        );
        doc.setFont('helvetica', 'bold');
        doc.text(
          formatPdfMoney(quoteSummary.totalGeneral, currency, currencyRates),
          marginX + contentWidth - 4,
          currentY + 5,
          { align: 'right' }
        );
        currentY += rh + 4;
      } else if (quoteLayout === 'multi_option') {
        // Variante B: Multi-opción con comparación y descuento opcional
        const hasDiscount = effectiveDiscountPct > 0;
        doc.setFillColor(26, 38, 57);
        doc.rect(marginX, currentY, contentWidth, 7.5, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.8);
        doc.setTextColor(255, 255, 255);
        doc.text('Opción', marginX + 3, currentY + 5);
        doc.text('Servicio / Detalle', marginX + 26, currentY + 5);

        if (hasDiscount) {
          doc.text('Sin descuento', marginX + 135, currentY + 5, { align: 'right' });
          doc.text(
            `Con ${formatPercentageCL(effectiveDiscountPct, 0)} dcto`,
            marginX + contentWidth - 4,
            currentY + 5,
            { align: 'right' }
          );
        } else {
          doc.text('Valor Neto', marginX + 126, currentY + 5, { align: 'right' });
          doc.text('IVA (19%)', marginX + 152, currentY + 5, { align: 'right' });
          doc.text('Valor Total', marginX + contentWidth - 4, currentY + 5, { align: 'right' });
        }
        currentY += 7.5;

        multiOptions.forEach((opt, idx) => {
          const baseNet = Math.max(0, Math.round(opt.netClp || 0));
          const baseIva = appliesIva ? Math.round(baseNet * 0.19) : 0;
          const baseTotal = baseNet + baseIva;
          const discFactor = 1 - effectiveDiscountPct / 100;
          const discNet = Math.round(baseNet * discFactor);
          const discIva = appliesIva ? Math.round(discNet * 0.19) : 0;
          const discTotal = discNet + discIva;

          const detailLines = doc.splitTextToSize(`${opt.title} — ${opt.detail}`, 72);
          const rh = Math.max(11, detailLines.length * 3.8 + 4);
          checkPageBreak(rh + 2);

          doc.setFillColor(idx % 2 === 0 ? 255 : 248, idx % 2 === 0 ? 255 : 250, idx % 2 === 0 ? 255 : 252);
          doc.setDrawColor(225, 232, 240);
          doc.rect(marginX, currentY, contentWidth, rh, 'FD');

          doc.setFont('helvetica', 'bold');
          doc.setFontSize(8);
          doc.setTextColor(30, 41, 59);
          doc.text((opt.code || `Opción ${idx + 1}`).slice(0, 12), marginX + 3, currentY + 5);

          doc.setFont('helvetica', 'normal');
          doc.setTextColor(55, 70, 90);
          doc.text(detailLines, marginX + 26, currentY + 4.5);

          if (hasDiscount) {
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(7.8);
            doc.setTextColor(100, 115, 130);
            doc.text(
              `Total: ${formatPdfMoney(baseTotal, currency, currencyRates)}`,
              marginX + 135,
              currentY + 4.5,
              { align: 'right' }
            );
            doc.setFontSize(7);
            doc.text(
              `Neto: ${formatPdfMoney(baseNet, currency, currencyRates)}`,
              marginX + 135,
              currentY + 8.5,
              { align: 'right' }
            );

            doc.setFont('helvetica', 'bold');
            doc.setFontSize(8.2);
            doc.setTextColor(16, 110, 72);
            doc.text(
              `Total c/IVA: ${formatPdfMoney(discTotal, currency, currencyRates)}`,
              marginX + contentWidth - 4,
              currentY + 4.5,
              { align: 'right' }
            );
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(7.2);
            doc.setTextColor(65, 80, 100);
            doc.text(
              `Neto: ${formatPdfMoney(discNet, currency, currencyRates)}`,
              marginX + contentWidth - 4,
              currentY + 8.5,
              { align: 'right' }
            );
          } else {
            doc.setFontSize(8);
            doc.text(
              formatPdfMoney(baseNet, currency, currencyRates),
              marginX + 126,
              currentY + 5.5,
              { align: 'right' }
            );
            doc.text(
              appliesIva ? formatPdfMoney(baseIva, currency, currencyRates) : 'Exento',
              marginX + 152,
              currentY + 5.5,
              { align: 'right' }
            );
            doc.setFont('helvetica', 'bold');
            doc.text(
              formatPdfMoney(baseTotal, currency, currencyRates),
              marginX + contentWidth - 4,
              currentY + 5.5,
              { align: 'right' }
            );
          }
          currentY += rh;
        });
        currentY += 4;
      } else if (quoteLayout === 'narrative_schedule') {
        // Variante D: Propuesta narrativa + cronograma minuto a minuto + resumen por días
        if (narrativeText.trim()) {
          const narLines = doc.splitTextToSize(narrativeText.trim(), contentWidth);
          checkPageBreak(narLines.length * 4.2 + 4);
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(8.5);
          doc.setTextColor(50, 65, 85);
          doc.text(narLines, marginX, currentY + 1);
          currentY += narLines.length * 4.2 + 4;
        }

        const validSchedule = scheduleRows.filter((r) => r.time.trim() || r.activity.trim());
        if (validSchedule.length > 0) {
          checkPageBreak(20 + validSchedule.length * 6);
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(8.5);
          doc.setTextColor(26, 38, 57);
          doc.text('CRONOGRAMA MINUTO A MINUTO', marginX, currentY + 3.5);
          currentY += 5.5;

          doc.setFillColor(26, 38, 57);
          doc.rect(marginX, currentY, contentWidth, 6.5, 'F');
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(7.8);
          doc.setTextColor(255, 255, 255);
          doc.text('Horario', marginX + 3, currentY + 4.5);
          doc.text('Actividad / Bloque', marginX + 28, currentY + 4.5);
          doc.text('Detalle Operativo', marginX + 86, currentY + 4.5);
          currentY += 6.5;

          validSchedule.forEach((row, idx) => {
            const detLines = doc.splitTextToSize(row.detail || '—', contentWidth - 90);
            const rh = Math.max(6.5, detLines.length * 3.8 + 2.5);
            checkPageBreak(rh + 2);
            doc.setFillColor(idx % 2 === 0 ? 255 : 248, idx % 2 === 0 ? 255 : 250, 252);
            doc.setDrawColor(225, 232, 240);
            doc.rect(marginX, currentY, contentWidth, rh, 'FD');

            doc.setFont('helvetica', 'bold');
            doc.setFontSize(7.8);
            doc.setTextColor(30, 41, 59);
            doc.text(row.time.slice(0, 12), marginX + 3, currentY + 4.2);
            doc.text(row.activity.slice(0, 28), marginX + 28, currentY + 4.2);

            doc.setFont('helvetica', 'normal');
            doc.setTextColor(65, 80, 100);
            doc.text(detLines, marginX + 86, currentY + 4.2);
            currentY += rh;
          });
          currentY += 4;
        }

        // Tabla resumen por días / unidades
        if (daySummaries.length > 0) {
          checkPageBreak(24 + daySummaries.length * 7);
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(8.5);
          doc.setTextColor(26, 38, 57);
          doc.text('RESUMEN POR DÍAS / JORNADAS', marginX, currentY + 3.5);
          currentY += 5.5;

          doc.setFillColor(26, 38, 57);
          doc.rect(marginX, currentY, contentWidth, 7, 'F');
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(7.8);
          doc.setTextColor(255, 255, 255);
          doc.text('Jornada / Bloque', marginX + 3, currentY + 4.8);
          doc.text('Detalle', marginX + 38, currentY + 4.8);
          doc.text('Valor Neto', marginX + 125, currentY + 4.8, { align: 'right' });
          doc.text('IVA 19%', marginX + 150, currentY + 4.8, { align: 'right' });
          doc.text('TOTAL', marginX + contentWidth - 4, currentY + 4.8, { align: 'right' });
          currentY += 7;

          daySummaries.forEach((d, idx) => {
            const net = Math.max(0, Math.round(d.netClp || 0));
            const iva = appliesIva ? Math.round(net * 0.19) : 0;
            const tot = net + iva;
            checkPageBreak(8);
            doc.setFillColor(idx % 2 === 0 ? 255 : 248, idx % 2 === 0 ? 255 : 250, 252);
            doc.setDrawColor(225, 232, 240);
            doc.rect(marginX, currentY, contentWidth, 7, 'FD');

            doc.setFont('helvetica', 'bold');
            doc.setFontSize(8);
            doc.setTextColor(30, 41, 59);
            doc.text(d.label.slice(0, 18), marginX + 3, currentY + 4.8);
            doc.setFont('helvetica', 'normal');
            doc.text((d.detail || '—').slice(0, 36), marginX + 38, currentY + 4.8);
            doc.text(formatPdfMoney(net, currency, currencyRates), marginX + 125, currentY + 4.8, {
              align: 'right',
            });
            doc.text(
              appliesIva ? formatPdfMoney(iva, currency, currencyRates) : 'Exento',
              marginX + 150,
              currentY + 4.8,
              { align: 'right' }
            );
            doc.setFont('helvetica', 'bold');
            doc.text(
              formatPdfMoney(tot, currency, currencyRates),
              marginX + contentWidth - 4,
              currentY + 4.8,
              { align: 'right' }
            );
            currentY += 7;
          });
          currentY += 2;
        }
      } else {
        // Variante C: Desglose por ítem/equipo (Cantidad o Duración + footnote)
        doc.setFillColor(26, 38, 57);
        doc.rect(marginX, currentY, contentWidth, 7, 'F');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.8);
        doc.setTextColor(255, 255, 255);
        doc.text('N°', marginX + 3, currentY + 4.8);
        doc.text('Partida / Servicio', marginX + 10, currentY + 4.8);
        doc.text(unitColumnMode === 'duracion' ? 'Duración' : 'Cant.', marginX + 94, currentY + 4.8, {
          align: 'center',
        });
        doc.text('Unit. Neto', marginX + 120, currentY + 4.8, { align: 'right' });
        doc.text('Valor Neto', marginX + 143, currentY + 4.8, { align: 'right' });
        doc.text('IVA 19%', marginX + 162, currentY + 4.8, { align: 'right' });
        doc.text(
          hasForeignCurrency ? `Total (${currency})` : 'Valor Total',
          marginX + contentWidth - 4,
          currentY + 4.8,
          { align: 'right' }
        );
        currentY += 7;

        quoteSummary.selected.forEach((item, index) => {
          checkPageBreak(12);
          const fin = computeItemFinancials(item, { taxRegime: effectiveTaxRegime });
          const cleanDetalle =
            item.detalle &&
            item.detalle.trim() &&
            item.detalle.trim() !== 'Extraído automáticamente (modo respaldo local)'
              ? item.detalle.trim()
              : '';
          const rowHeight = hasForeignCurrency || cleanDetalle ? 10.5 : 7.5;

          doc.setFillColor(
            index % 2 === 0 ? 255 : 248,
            index % 2 === 0 ? 255 : 250,
            index % 2 === 0 ? 255 : 252
          );
          doc.rect(marginX, currentY, contentWidth, rowHeight, 'F');
          doc.setDrawColor(235, 240, 245);
          doc.line(marginX, currentY + rowHeight, marginX + contentWidth, currentY + rowHeight);

          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7.8);
          doc.setTextColor(40, 50, 65);

          const title = `${item.servicio || 'Servicio'}${
            fin.isPassthrough ? ' [Reemb.]' : fin.isExemptSale ? ' [Exento]' : ''
          }`;
          const extractedDuration = cleanDetalle.match(
            /(\d{1,3}\s*(?:horas?|hrs?|minutos?|min|d[ií]as?))/i
          )?.[1];
          const col3Val =
            unitColumnMode === 'duracion'
              ? (item.id && itemDurations[item.id]) || extractedDuration || `${fin.cantidad} un.`
              : String(fin.cantidad);

          doc.text(String(index + 1), marginX + 3, currentY + 4.8);
          doc.text(title.substring(0, 38), marginX + 10, currentY + 4.8);
          if (cleanDetalle) {
            doc.setFontSize(6.6);
            doc.setTextColor(105, 115, 130);
            doc.text(cleanDetalle.substring(0, 56), marginX + 10, currentY + 8.6);
            doc.setFontSize(7.8);
            doc.setTextColor(40, 50, 65);
          }
          doc.text(col3Val.slice(0, 14), marginX + 94, currentY + 4.8, { align: 'center' });
          doc.text(
            formatPdfMoney(fin.ventaNetaUnit, currency, currencyRates),
            marginX + 120,
            currentY + 4.8,
            { align: 'right' }
          );
          doc.text(
            formatPdfMoney(fin.ventaNeta, currency, currencyRates),
            marginX + 143,
            currentY + 4.8,
            { align: 'right' }
          );
          doc.text(
            fin.ivaDebito > 0
              ? formatPdfMoney(fin.ivaDebito, currency, currencyRates)
              : 'Exento',
            marginX + 162,
            currentY + 4.8,
            { align: 'right' }
          );
          doc.setFont('helvetica', 'bold');
          doc.text(
            formatPdfMoney(fin.ventaTotal, currency, currencyRates),
            marginX + contentWidth - 4,
            currentY + 4.8,
            { align: 'right' }
          );

          if (hasForeignCurrency) {
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(6.6);
            doc.setTextColor(110, 120, 135);
            doc.text(`Ref: ${formatCLP(fin.ventaTotal)}`, marginX + contentWidth - 4, currentY + 8.5, {
              align: 'right',
            });
          }

          currentY += rowHeight;
        });

        if (tableFootnote.trim()) {
          currentY += 2.5;
          const fnLines = doc.splitTextToSize(`* ${tableFootnote.trim()}`, contentWidth);
          checkPageBreak(fnLines.length * 4);
          doc.setFont('helvetica', 'italic');
          doc.setFontSize(7.6);
          doc.setTextColor(95, 105, 120);
          doc.text(fnLines, marginX + 2, currentY + 2);
          currentY += fnLines.length * 3.8 + 2;
        }
      }

      // Cuadro de Totales (para itemized, consolidated y narrative_schedule)
      if (quoteLayout !== 'multi_option') {
        currentY += 3;
        const showMixedBreakdown =
          quoteLayout === 'itemized' &&
          quoteSummary.subtotalAfectoNeto > 0 &&
          (quoteSummary.subtotalExentoNeto > 0 || quoteSummary.subtotalReembolsable > 0);
        const boxLines =
          (showMixedBreakdown ? 2 : 0) + (hasForeignCurrency ? 1 : 0) + 3;
        const boxHeight = 8 + boxLines * 5.6;

        checkPageBreak(boxHeight + 8);
        const totalsBoxWidth = 98;
        const totalsBoxX = marginX + contentWidth - totalsBoxWidth;

        doc.setFillColor(245, 248, 252);
        doc.setDrawColor(215, 225, 235);
        doc.roundedRect(totalsBoxX, currentY, totalsBoxWidth, boxHeight, 2, 2, 'FD');

        let ty = currentY + 6;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(60, 75, 95);

        if (showMixedBreakdown) {
          doc.text('Neto Afecto:', totalsBoxX + 5, ty);
          doc.text(
            formatPdfMoney(quoteSummary.subtotalAfectoNeto, currency, currencyRates),
            totalsBoxX + totalsBoxWidth - 5,
            ty,
            { align: 'right' }
          );
          ty += 5.4;

          doc.text('Exento / Reembolsable:', totalsBoxX + 5, ty);
          doc.text(
            formatPdfMoney(
              quoteSummary.subtotalExentoNeto + quoteSummary.subtotalReembolsable,
              currency,
              currencyRates
            ),
            totalsBoxX + totalsBoxWidth - 5,
            ty,
            { align: 'right' }
          );
          ty += 5.4;
        }

        doc.text('Total Neto:', totalsBoxX + 5, ty);
        doc.text(
          formatPdfMoney(effectiveQuoteTotals.neto, currency, currencyRates),
          totalsBoxX + totalsBoxWidth - 5,
          ty,
          { align: 'right' }
        );
        ty += 5.6;

        doc.text(
          effectiveQuoteTotals.iva > 0 ? 'IVA Débito (19%):' : 'IVA (Exento SII):',
          totalsBoxX + 5,
          ty
        );
        doc.text(
          formatPdfMoney(effectiveQuoteTotals.iva, currency, currencyRates),
          totalsBoxX + totalsBoxWidth - 5,
          ty,
          { align: 'right' }
        );
        ty += 6.6;

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(18, 28, 48);
        doc.text(`VALOR TOTAL (${currency}):`, totalsBoxX + 5, ty);
        doc.setTextColor(16, 120, 70);
        doc.text(
          formatPdfMoney(effectiveQuoteTotals.total, currency, currencyRates),
          totalsBoxX + totalsBoxWidth - 5,
          ty,
          { align: 'right' }
        );

        if (hasForeignCurrency) {
          ty += 5.8;
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7.8);
          doc.setTextColor(74, 96, 122);
          const eqText = `Ref: ${formatCLP(effectiveQuoteTotals.total)} (1 ${currency} = ${formatCLP(
            exchangeRate
          )})`;
          doc.text(eqText, totalsBoxX + totalsBoxWidth - 5, ty, { align: 'right' });
        }

        currentY += boxHeight + 6;
      }

      // 6. CLÁUSULA DE RESERVA Y CONDICIONES DE PAGO
      const parsedClauses = paymentClausesText
        .split('\n')
        .map((c) => c.trim())
        .filter(Boolean);
      const depositAmountClp = Math.round(effectiveQuoteTotals.total * (depositPctNum / 100));
      const conditionsToRender = [
        ...parsedClauses.map((c, idx) => `${idx + 1}. ${c}`),
        `${parsedClauses.length + 1}. Reserva de Fecha: Para confirmar disponibilidad y asegurar agenda se solicita abono del ${depositPctNum}%${
          quoteLayout !== 'multi_option' && depositPctNum > 0
            ? ` (${formatPdfMoney(depositAmountClp, currency, currencyRates)})`
            : ''
        }.`,
        `${parsedClauses.length + 2}. Validez de Oferta: Valores vigentes por ${validityDays} días hábiles desde su emisión.`,
      ];

      checkPageBreak(14 + conditionsToRender.length * 5);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(18, 28, 48);
      doc.text('RESERVA DE FECHA Y CONDICIONES DE PAGO', marginX, currentY);
      currentY += 4.5;

      conditionsToRender.forEach((cond) => {
        const lines = doc.splitTextToSize(cond, contentWidth - 4);
        checkPageBreak(lines.length * 4.2 + 2);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.5);
        doc.setTextColor(60, 75, 95);
        doc.text(lines, marginX + 2, currentY);
        currentY += lines.length * 4.2;
      });
      currentY += 4;

      // 7. BLOQUE OPCIONAL DE DATOS DE FACTURACIÓN Y PAGO (SOLO SI EL USUARIO LO MARCA EXPLÍCITAMENTE)
      if (includeCompanyBankDetails) {
        checkPageBreak(36);
        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(195, 210, 228);
        doc.setLineWidth(0.4);
        doc.roundedRect(marginX, currentY, contentWidth, 22, 2, 2, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(18, 28, 48);
        doc.text('DATOS DE FACTURACIÓN DE LA EMPRESA', marginX + 5, currentY + 5.5);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(50, 65, 85);
        doc.text(`• Razón Social: ${orgLegalName}`, marginX + 5, currentY + 11);
        doc.text(
          `• RUT: ${orgRut ? formatRutCL(orgRut) : '—'}`,
          marginX + 5,
          currentY + 16
        );
        doc.text(`• Giro: ${orgSubtitle.slice(0, 44)}`, marginX + 95, currentY + 11);
        if (quoteLayout !== 'multi_option') {
          doc.text(
            `• Valor Neto / Total: ${formatPdfMoney(
              effectiveQuoteTotals.neto,
              currency,
              currencyRates
            )} / ${formatPdfMoney(effectiveQuoteTotals.total, currency, currencyRates)}`,
            marginX + 95,
            currentY + 16
          );
        }
        currentY += 25;

        if (caps.bankInfo) {
          const accountsToPrint = [
            {
              label: 'Cuenta Principal',
              banco: bankInfo.banco,
              tipo_cuenta: bankInfo.tipo_cuenta,
              numero_cuenta: bankInfo.numero_cuenta,
              titular: bankInfo.titular || orgLegalName,
              rut: bankInfo.rut || orgRut,
              email: bankInfo.email || orgEmail,
            },
            ...(caps.multipleBankAccounts
              ? secondaryAccounts.map((acc, idx) => ({
                  label: `Cuenta Adicional ${idx + 1}`,
                  banco: acc.banco,
                  tipo_cuenta: acc.tipo_cuenta,
                  numero_cuenta: acc.numero_cuenta,
                  titular: acc.titular || orgLegalName,
                  rut: acc.rut || orgRut,
                  email: acc.email || orgEmail,
                }))
              : []),
          ];

          accountsToPrint.forEach((acc, accIdx) => {
            checkPageBreak(28);
            doc.setFillColor(250, 250, 252);
            doc.setDrawColor(200, 215, 230);
            doc.setLineWidth(0.4);
            doc.roundedRect(marginX, currentY, contentWidth, 24, 2, 2, 'FD');

            doc.setFont('helvetica', 'bold');
            doc.setFontSize(8.5);
            doc.setTextColor(18, 28, 48);
            const bankHeading =
              accIdx === 0
                ? `DATOS PARA TRANSFERENCIA BANCARIA${
                    depositPctNum > 0 && quoteLayout !== 'multi_option'
                      ? ` (ABONO ${depositPctNum}%: ${formatPdfMoney(
                          depositAmountClp,
                          currency,
                          currencyRates
                        )})`
                      : ''
                  }`
                : `${acc.label.toUpperCase()} PARA TRANSFERENCIA`;
            doc.text(bankHeading, marginX + 5, currentY + 5.5);

            doc.setFontSize(8);
            doc.setFont('helvetica', 'normal');
            doc.setTextColor(50, 65, 85);

            doc.text(`• Banco: ${acc.banco || 'Por definir'}`, marginX + 5, currentY + 11);
            doc.text(
              `• Tipo de Cuenta: ${acc.tipo_cuenta || 'Cuenta Corriente'}`,
              marginX + 5,
              currentY + 16
            );
            doc.text(
              `• N° de Cuenta: ${acc.numero_cuenta || 'Por definir'}`,
              marginX + 5,
              currentY + 21
            );

            doc.text(`• Titular: ${acc.titular || orgLegalName}`, marginX + 90, currentY + 11);
            doc.text(
              `• RUT: ${acc.rut ? formatRutCL(acc.rut) : orgRut ? formatRutCL(orgRut) : '—'}`,
              marginX + 90,
              currentY + 16
            );
            doc.text(
              `• Correo comprobantes: ${acc.email || orgEmail || '—'}`,
              marginX + 90,
              currentY + 21
            );

            currentY += 28;
          });
        }
      }

      // 8. ANEXOS DIGITALES / REFERENCIAS OPCIONALES
      if (includeVideos) {
        const activePresets = isFounder
          ? DEFAULT_VIDEO_PRESETS.filter((vp) => selectedVideoIds.includes(vp.id))
          : [];
        const allVideosToInclude = [
          ...activePresets.map((p) => ({ title: p.title, url: p.url })),
          ...customVideos,
        ]
          .map((video) => {
            const safeUrl = sanitizeHttpUrl(video.url);
            return safeUrl ? { title: video.title, url: safeUrl } : null;
          })
          .filter((video): video is { title: string; url: string } => video !== null);

        if (allVideosToInclude.length > 0) {
          checkPageBreak(20 + allVideosToInclude.length * 5.5);
          doc.setFillColor(243, 246, 252);
          doc.setDrawColor(200, 215, 240);
          doc.roundedRect(
            marginX,
            currentY,
            contentWidth,
            8 + allVideosToInclude.length * 5.5,
            2,
            2,
            'FD'
          );

          doc.setFont('helvetica', 'bold');
          doc.setFontSize(8.5);
          doc.setTextColor(26, 54, 93);
          doc.text(
            isEventosMusic
              ? 'REGISTRO AUDIOVISUAL & MUESTRAS DEMOSTRATIVAS'
              : 'ANEXOS DIGITALES & REFERENCIAS TÉCNICAS',
            marginX + 5,
            currentY + 5
          );

          let videoY = currentY + 10.5;
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(8);

          allVideosToInclude.forEach((video) => {
            doc.setTextColor(40, 60, 90);
            doc.text(`▶ ${video.title.substring(0, 38)}:`, marginX + 6, videoY);
            doc.setTextColor(20, 80, 180);
            doc.textWithLink(video.url.substring(0, 55), marginX + 85, videoY, { url: video.url });
            videoY += 5.5;
          });

          currentY = videoY + 4;
        }
      }

      // 9. CIERRE CON CONTACTO DEL REPRESENTANTE, AGRADECIMIENTO Y FIRMA DE LA EMPRESA
      const closingLines = doc.splitTextToSize(closingNote.trim(), contentWidth);
      checkPageBreak(26 + closingLines.length * 4.2);
      currentY += 2;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(50, 65, 85);
      doc.text(closingLines, marginX, currentY);
      currentY += closingLines.length * 4.2 + 5;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(18, 28, 48);
      doc.text(representativeName.trim() || orgName, marginX, currentY);
      currentY += 4.2;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(80, 95, 115);
      doc.text(
        `${representativeRole.trim() || 'Dirección Comercial'} · ${orgName}`,
        marginX,
        currentY
      );
      currentY += 4;
      doc.text(
        `Contacto: ${orgEmail || '—'}${orgPhone ? ` | ${orgPhone}` : ''} · ${orgLocation}`,
        marginX,
        currentY
      );
      currentY += 7;

      // Pie legal (respeta Marca Blanca Corporativo & Escala)
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(7.8);
      doc.setTextColor(120, 130, 145);
      const isWhiteLabel = caps.whiteLabel && organization?.hide_figura_branding !== false;
      const customFooter = caps.customLegalFooter
        ? organization?.white_label_footer?.trim()
        : '';

      const footerLine = resolveClientQuotePdfFooterLine({
        customFooter,
        isWhiteLabelOrFounder: isWhiteLabel || isFounder,
        includeCompanyBankDetails,
        orgLegalName,
        orgName,
        orgLocation,
      });
      doc.text(footerLine, marginX + contentWidth / 2, currentY, { align: 'center' });

      const sanitizedName = (clientName || 'Cliente').replace(/[^a-zA-Z0-9_-]/g, '_');
      const orgPrefix = (orgName || 'FIGURA').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 16);
      doc.save(
        `Cotizacion_${orgPrefix}_${sanitizedName}_${getSantiagoDateString()}.pdf`
      );
      setIsOpen(false);
    } catch (err: any) {
      console.error('Error al generar PDF de cotización:', err);
      setStatusNote(`Error al generar el PDF: ${err?.message || 'Revise los datos.'}`);
    } finally {
      setGenerating(false);
    }
  };

  return (
    <>
      {triggerButton ? (
        <span onClick={() => handleDialogOpenChange(true)} className="cursor-pointer inline-flex">
          {triggerButton}
        </span>
      ) : (
        <Button
          type="button"
          onClick={() => handleDialogOpenChange(true)}
          variant="default"
          size="sm"
          className="h-8 gap-1.5 text-xs bg-[#4A607A] hover:bg-[#3F536B] text-white shadow-xs font-medium cursor-pointer"
        >
          <FileText className="h-3.5 w-3.5" />
          Cotización Formal (PDF)
        </Button>
      )}

      <Dialog open={isOpen} onOpenChange={handleDialogOpenChange} className="max-w-3xl max-h-[90vh]">
        <DialogHeader>
          <div className="flex items-center justify-between gap-2 flex-wrap pr-6">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-[#4A607A]/12 border border-[#4A607A]/25 text-[#3B4F66]">
                <FileText className="h-4 w-4" />
              </div>
              <div>
                <DialogTitle className="text-base font-bold text-foreground">
                  Generador de Cotización Formal para {terms.clientLabel}
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                  Emite un PDF formal de {orgName} en {currency} (
                  {quoteLayout === 'multi_option' &&
                  effectiveQuoteTotals.minTotal !== undefined &&
                  effectiveQuoteTotals.maxTotal !== undefined &&
                  effectiveQuoteTotals.minTotal !== effectiveQuoteTotals.maxTotal
                    ? `${formatPdfMoney(effectiveQuoteTotals.minTotal, currency, currencyRates)} – ${formatPdfMoney(effectiveQuoteTotals.maxTotal, currency, currencyRates)}`
                    : formatPdfMoney(effectiveQuoteTotals.total, currency, currencyRates)}
                  ) ocultando costos y márgenes internos.
                </DialogDescription>
              </div>
            </div>
            {learnedStyle && (
              <div className="flex items-center gap-1.5">
                <Badge variant="secondary" className="text-[10px] gap-1">
                  <Sparkles className="h-3 w-3 text-[#4A607A]" />
                  Estilo IA ({savedExamples.length})
                </Badge>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleApplyLearnedStyle}
                  className="h-7 text-[11px]"
                >
                  Aplicar estilo guardado
                </Button>
              </div>
            )}
          </div>
        </DialogHeader>

        <DialogBody className="space-y-4 pt-3">
          {/* Aviso de capacidades de branding según plan */}
          {(!allowLogoInPdf || !caps.bankInfo || !caps.whiteLabel) && (
            <div className="rounded-lg border border-border/70 bg-muted/30 px-3 py-2 text-[11px] text-muted-foreground flex flex-wrap items-center gap-2">
              <Lock className="h-3.5 w-3.5 shrink-0 text-amber-600" />
              <span>
                Branding activo:
                {!caps.bankInfo &&
                  ` Datos bancarios desde ${planName(caps.requiredPlanForBankInfo)}.`}
                {!allowLogoInPdf && ` Logotipo propio desde ${planName(caps.requiredPlanForLogo)}.`}
                {!caps.whiteLabel &&
                  ` Marca blanca sin sello FIGURA en ${planName(caps.requiredPlanForWhiteLabel)}.`}
              </span>
            </div>
          )}

          {/* Bloque 0: Selector de Modalidad de Estructura Económica (4 modos DUO PDF) */}
          <div className="border border-border/70 rounded-xl p-4 space-y-3 bg-muted/20">
            <h4 className="text-xs font-semibold text-foreground uppercase tracking-wider flex items-center gap-1.5">
              <LayoutTemplate className="h-3.5 w-3.5 text-primary" />
              Estructura de Propuesta Económica y Encabezado
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {LAYOUT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setQuoteLayout(opt.id)}
                  className={`text-left p-2.5 rounded-lg border transition-colors ${
                    quoteLayout === opt.id
                      ? 'bg-primary/10 border-primary text-foreground'
                      : 'bg-background border-border/70 text-muted-foreground hover:bg-muted/40'
                  }`}
                >
                  <p className="text-xs font-semibold text-foreground">{opt.label}</p>
                  <p className="text-[10px] leading-snug mt-0.5">{opt.desc}</p>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <div className="sm:col-span-2">
                <Label className="text-[11px] text-muted-foreground">Título Centrado del PDF</Label>
                <Input
                  value={quoteTitle}
                  onChange={(e) => setQuoteTitle(e.target.value)}
                  placeholder={`Cotización ${orgName}`}
                  className="h-8 text-xs mt-1"
                />
              </div>
              <div>
                <Label className="text-[11px] text-muted-foreground">Descuento Promocional %</Label>
                <ChileanNumberInput
                  decimals={0}
                  min={0}
                  max={90}
                  value={discountPct}
                  onValueChange={setDiscountPct}
                  className="h-8 text-xs mt-1"
                />
              </div>
              <div className="sm:col-span-3">
                <Label className="text-[11px] text-muted-foreground">
                  Subtítulo Opcional (ej. Cotización Cyber: valores con 10% de descuento)
                </Label>
                <Input
                  value={discountSubtitle}
                  onChange={(e) => setDiscountSubtitle(e.target.value)}
                  placeholder="Dejar vacío para usar giro comercial"
                  className="h-8 text-xs mt-1"
                />
              </div>
            </div>
          </div>

          {/* Bloque 1: Saludo y Tabla 1 Datos del Evento (Todos editables) */}
          <div className="bg-muted/30 border border-border/70 rounded-xl p-4 space-y-3">
            <h4 className="text-xs font-semibold text-foreground uppercase tracking-wider flex items-center gap-1.5">
              <Building2 className="h-3.5 w-3.5 text-primary" />
              Saludo y Datos del {terms.projectSingular} (Tabla 1)
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-[11px] text-muted-foreground">Saludo Inicial</Label>
                <Input
                  value={greetingSalutation}
                  onChange={(e) => setGreetingSalutation(e.target.value)}
                  className="h-8 text-xs mt-1"
                />
              </div>
              <div>
                <Label className="text-[11px] text-muted-foreground">
                  Tipo de {terms.projectSingular}
                </Label>
                <Input
                  value={eventType}
                  onChange={(e) => setEventType(e.target.value)}
                  className="h-8 text-xs mt-1"
                />
              </div>
              <div className="sm:col-span-2">
                <Label className="text-[11px] text-muted-foreground">Párrafo de Apertura</Label>
                <textarea
                  rows={2}
                  value={greetingBody}
                  onChange={(e) => setGreetingBody(e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-xs mt-1 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                />
              </div>
              <div>
                <Label className="text-[11px] text-muted-foreground">
                  Nombre {terms.clientLabel} / Empresa
                </Label>
                <Input
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  className="h-8 text-xs mt-1"
                />
              </div>
              <div>
                <Label className="text-[11px] text-muted-foreground">RUT Cliente (Opcional)</Label>
                <Input
                  value={clientRut}
                  onChange={(e) => setClientRut(e.target.value)}
                  placeholder="76.123.456-7"
                  className="h-8 text-xs mt-1"
                />
              </div>
              <div>
                <Label className="text-[11px] text-muted-foreground">Fecha</Label>
                <Input
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  placeholder="15 de Diciembre de 2026"
                  className="h-8 text-xs mt-1"
                />
              </div>
              <div>
                <Label className="text-[11px] text-muted-foreground">Duración</Label>
                <Input
                  value={eventDuration}
                  onChange={(e) => setEventDuration(e.target.value)}
                  className="h-8 text-xs mt-1"
                />
              </div>
              <div>
                <Label className="text-[11px] text-muted-foreground">{terms.locationLabel}</Label>
                <Input
                  value={eventLocation}
                  onChange={(e) => setEventLocation(e.target.value)}
                  className="h-8 text-xs mt-1"
                />
              </div>
              <div>
                <Label className="text-[11px] text-muted-foreground">Horario de Evento</Label>
                <Input
                  value={eventSchedule}
                  onChange={(e) => setEventSchedule(e.target.value)}
                  className="h-8 text-xs mt-1"
                />
              </div>
              <div>
                <Label className="text-[11px] text-muted-foreground">
                  Horario de Llegada del Equipo
                </Label>
                <Input
                  value={eventCalltime}
                  onChange={(e) => setEventCalltime(e.target.value)}
                  className="h-8 text-xs mt-1"
                />
              </div>
              <div>
                <Label className="text-[11px] text-muted-foreground">
                  {isEventosMusic ? 'Invitados / Repertorio' : 'Alcance / Participantes'}
                </Label>
                <Input
                  value={eventGuests}
                  onChange={(e) => setEventGuests(e.target.value)}
                  className="h-8 text-xs mt-1"
                />
              </div>
            </div>
          </div>

          {/* Bloque 2: Tabla 2 Ficha Técnica Adaptable */}
          <div className="bg-muted/30 border border-border/70 rounded-xl p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-semibold text-foreground uppercase tracking-wider flex items-center gap-1.5">
                <Wrench className="h-3.5 w-3.5 text-primary" />
                Ficha Técnica Adaptable (Tabla 2)
              </h4>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  setTechSpecs((prev) => [...prev, { label: '', value: '' }])
                }
                className="h-7 text-[11px] gap-1"
              >
                <Plus className="h-3 w-3" />
                Agregar Fila
              </Button>
            </div>
            <div className="space-y-2">
              {techSpecs.map((spec, idx) => (
                <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                  <Input
                    value={spec.label}
                    onChange={(e) =>
                      setTechSpecs((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, label: e.target.value } : r))
                      )
                    }
                    placeholder="Sección (ej. Sonido)"
                    className="sm:col-span-4 h-8 text-xs"
                  />
                  <Input
                    value={spec.value}
                    onChange={(e) =>
                      setTechSpecs((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, value: e.target.value } : r))
                      )
                    }
                    placeholder="Descripción técnica..."
                    className="sm:col-span-7 h-8 text-xs"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      setTechSpecs((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="sm:col-span-1 h-8 px-2 text-destructive"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
            </div>
            <div>
              <Label className="text-[11px] text-muted-foreground">
                Nota de Exposición Climática / Requisitos del Recinto
              </Label>
              <Input
                value={weatherNote}
                onChange={(e) => setWeatherNote(e.target.value)}
                className="h-8 text-xs mt-1"
              />
            </div>
          </div>

          {/* Bloque 2B: Editores específicos de variante Multi-Opción o Narrativo + Cronograma */}
          {quoteLayout === 'multi_option' && (
            <div className="border border-border/70 rounded-xl p-4 space-y-2.5 bg-muted/20">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h4 className="text-xs font-semibold text-foreground uppercase tracking-wider">
                  Opciones Comparativas (Bloques A–E)
                </h4>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleSeedOptionsFromItems}
                    className="h-7 text-[11px]"
                  >
                    Cargar desde partidas
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={multiOptions.length >= 6}
                    onClick={() => {
                      multiOptionsEditedRef.current = true;
                      setMultiOptions((prev) => [
                        ...prev,
                        {
                          id: `opt-${Date.now()}`,
                          code: `Opción ${String.fromCharCode(65 + prev.length)}`,
                          title: '',
                          detail: '',
                          netClp: 0,
                        },
                      ]);
                    }}
                    className="h-7 text-[11px] gap-1"
                  >
                    <Plus className="h-3 w-3" />
                    Agregar Opción
                  </Button>
                </div>
              </div>
              {multiOptions.map((opt, idx) => (
                <div
                  key={opt.id}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center p-2 rounded-lg border bg-background"
                >
                  <Input
                    value={opt.code}
                    onChange={(e) => {
                      multiOptionsEditedRef.current = true;
                      setMultiOptions((prev) =>
                        prev.map((o, i) => (i === idx ? { ...o, code: e.target.value } : o))
                      );
                    }}
                    placeholder="Opción A"
                    className="sm:col-span-2 h-8 text-xs"
                  />
                  <Input
                    value={opt.title}
                    onChange={(e) => {
                      multiOptionsEditedRef.current = true;
                      setMultiOptions((prev) =>
                        prev.map((o, i) => (i === idx ? { ...o, title: e.target.value } : o))
                      );
                    }}
                    placeholder="Servicio"
                    className="sm:col-span-3 h-8 text-xs"
                  />
                  <Input
                    value={opt.detail}
                    onChange={(e) => {
                      multiOptionsEditedRef.current = true;
                      setMultiOptions((prev) =>
                        prev.map((o, i) => (i === idx ? { ...o, detail: e.target.value } : o))
                      );
                    }}
                    placeholder="Detalle / Músicos"
                    className="sm:col-span-4 h-8 text-xs"
                  />
                  <div className="sm:col-span-2">
                    <ChileanNumberInput
                      decimals={0}
                      min={0}
                      value={opt.netClp}
                      onValueChange={(val) => {
                        multiOptionsEditedRef.current = true;
                        setMultiOptions((prev) =>
                          prev.map((o, i) => (i === idx ? { ...o, netClp: val ?? 0 } : o))
                        );
                      }}
                      className="h-8 text-xs"
                    />
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      multiOptionsEditedRef.current = true;
                      setMultiOptions((prev) => prev.filter((_, i) => i !== idx));
                    }}
                    className="sm:col-span-1 h-8 px-2 text-destructive"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          )}

          {quoteLayout === 'narrative_schedule' && (
            <div className="border border-border/70 rounded-xl p-4 space-y-3 bg-muted/20">
              <h4 className="text-xs font-semibold text-foreground uppercase tracking-wider">
                Narrativa, Cronograma Minuto a Minuto y Resumen por Días
              </h4>
              <div>
                <Label className="text-[11px] text-muted-foreground">Propuesta Narrativa</Label>
                <textarea
                  rows={2}
                  value={narrativeText}
                  onChange={(e) => setNarrativeText(e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-xs mt-1"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-[11px] font-semibold">Cronograma Minuto a Minuto</Label>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setScheduleRows((prev) => [...prev, { time: '', activity: '', detail: '' }])
                    }
                    className="h-7 text-[11px] gap-1"
                  >
                    <Plus className="h-3 w-3" />
                    Hito
                  </Button>
                </div>
                {scheduleRows.map((row, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <Input
                      value={row.time}
                      onChange={(e) =>
                        setScheduleRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, time: e.target.value } : r))
                        )
                      }
                      placeholder="10:00"
                      className="col-span-2 h-8 text-xs"
                    />
                    <Input
                      value={row.activity}
                      onChange={(e) =>
                        setScheduleRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, activity: e.target.value } : r))
                        )
                      }
                      placeholder="Actividad"
                      className="col-span-4 h-8 text-xs"
                    />
                    <Input
                      value={row.detail}
                      onChange={(e) =>
                        setScheduleRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, detail: e.target.value } : r))
                        )
                      }
                      placeholder="Detalle / curso"
                      className="col-span-5 h-8 text-xs"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        setScheduleRows((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="col-span-1 h-8 px-1 text-destructive"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
              </div>

              <div className="space-y-1.5 pt-2 border-t">
                <div className="flex items-center justify-between">
                  <Label className="text-[11px] font-semibold">Resumen por Días / Unidades (Neto CLP)</Label>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      daySummariesEditedRef.current = true;
                      setDaySummaries((prev) => [
                        ...prev,
                        { label: `Día ${prev.length + 1}`, detail: '', netClp: 0 },
                      ]);
                    }}
                    className="h-7 text-[11px] gap-1"
                  >
                    <Plus className="h-3 w-3" />
                    Día
                  </Button>
                </div>
                {daySummaries.map((d, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <Input
                      value={d.label}
                      onChange={(e) => {
                        daySummariesEditedRef.current = true;
                        setDaySummaries((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, label: e.target.value } : r))
                        );
                      }}
                      placeholder="Día 1"
                      className="col-span-3 h-8 text-xs"
                    />
                    <Input
                      value={d.detail}
                      onChange={(e) => {
                        daySummariesEditedRef.current = true;
                        setDaySummaries((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, detail: e.target.value } : r))
                        );
                      }}
                      placeholder="Descripción jornada"
                      className="col-span-5 h-8 text-xs"
                    />
                    <div className="col-span-3">
                      <ChileanNumberInput
                        decimals={0}
                        min={0}
                        value={d.netClp}
                        onValueChange={(val) => {
                          daySummariesEditedRef.current = true;
                          setDaySummaries((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, netClp: val ?? 0 } : r))
                          );
                        }}
                        className="h-8 text-xs"
                      />
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        daySummariesEditedRef.current = true;
                        setDaySummaries((prev) => prev.filter((_, i) => i !== idx));
                      }}
                      className="col-span-1 h-8 px-1 text-destructive"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Bloque 3: Partidas a Incluir + Opciones de Desglose */}
          <div className="border border-border/70 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h4 className="text-xs font-semibold text-foreground uppercase tracking-wider">
                Partidas a Incluir ({selectedItemIds.length}/{nonInsumoItems.length})
              </h4>
              <div className="flex items-center gap-3">
                {quoteLayout === 'itemized' && (
                  <div className="flex items-center gap-1 text-[11px]">
                    <span className="text-muted-foreground">Columna 3:</span>
                    <button
                      type="button"
                      onClick={() =>
                        setUnitColumnMode((m) => (m === 'cantidad' ? 'duracion' : 'cantidad'))
                      }
                      className="px-2 py-0.5 rounded border bg-background text-foreground font-medium"
                    >
                      {unitColumnMode === 'duracion' ? 'Duración' : 'Cantidad'}
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={toggleAllItems}
                  className="text-[11px] text-primary hover:underline font-medium"
                >
                  {selectedItemIds.length === nonInsumoItems.length
                    ? 'Deseleccionar todos'
                    : 'Seleccionar todos'}
                </button>
              </div>
            </div>

            {nonInsumoItems.length === 0 ? (
              <p className="text-xs text-muted-foreground italic py-2">
                No hay partidas aprobadas en el presupuesto oficial. Apruébelas desde Borrador.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {nonInsumoItems.map((item) => {
                  const isSelected = item.id ? selectedItemIds.includes(item.id) : false;
                  const fin = computeItemFinancials(item, { taxRegime: effectiveTaxRegime });
                  return (
                    <div
                      key={item.id}
                      className={`flex items-center justify-between gap-2 p-2 rounded-lg border text-xs transition-colors ${
                        isSelected
                          ? 'bg-primary/5 border-primary/30 text-foreground'
                          : 'bg-background border-border/60 text-muted-foreground hover:bg-muted/40'
                      }`}
                    >
                      <label className="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => item.id && toggleItemSelection(item.id)}
                          className="h-3.5 w-3.5 rounded border-gray-300 text-primary focus:ring-primary"
                        />
                        <div className="truncate">
                          <span className="font-semibold text-foreground">{item.servicio}</span>
                          {fin.cantidad > 1 && (
                            <span className="text-[11px] text-muted-foreground ml-1.5">
                              × {fin.cantidad}
                            </span>
                          )}
                        </div>
                      </label>
                      {quoteLayout === 'itemized' && unitColumnMode === 'duracion' && item.id && (
                        <Input
                          value={itemDurations[item.id] || ''}
                          onChange={(e) =>
                            setItemDurations((prev) => ({
                              ...prev,
                              [item.id!]: e.target.value,
                            }))
                          }
                          placeholder="Ej: 2 hrs"
                          className="h-6 w-24 text-[11px]"
                        />
                      )}
                      <div className="text-right shrink-0 ml-2">
                        <span className="font-semibold text-foreground font-mono">
                          {hasForeignCurrency
                            ? `${formatMoney(fin.ventaNeta, currency, currencyRates)} (${formatCLP(fin.ventaNeta)})`
                            : formatCLP(fin.ventaNeta)}
                          {fin.isPassthrough
                            ? ' (Reemb.)'
                            : fin.isExemptSale
                              ? ' (Exento)'
                              : ' + IVA'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {quoteLayout === 'itemized' && (
              <Input
                value={tableFootnote}
                onChange={(e) => setTableFootnote(e.target.value)}
                placeholder="Nota al pie de la tabla (opcional, ej. Incluye traslado dentro de Santiago)"
                className="h-8 text-xs"
              />
            )}

            {quoteSummary.selected.length > 0 && (
              <div className="pt-2 border-t border-border/60 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-muted-foreground">
                  Neto:{' '}
                  <strong className="text-foreground">
                    {formatPdfMoney(effectiveQuoteTotals.neto, currency, currencyRates)}
                  </strong>{' '}
                  · IVA:{' '}
                  <strong className="text-foreground">
                    {formatPdfMoney(effectiveQuoteTotals.iva, currency, currencyRates)}
                  </strong>
                </span>
                <span className="font-bold text-foreground font-mono">
                  Total: {formatPdfMoney(effectiveQuoteTotals.total, currency, currencyRates)}
                  {hasForeignCurrency && ` (${formatCLP(effectiveQuoteTotals.total)})`}
                </span>
              </div>
            )}
          </div>

          {/* Bloque 4: Condiciones de Pago, Reserva 50% y Casilla Opcional de Empresa/Banco */}
          <div className="bg-muted/30 border border-border/70 rounded-xl p-4 space-y-3">
            <h4 className="text-xs font-semibold text-foreground uppercase tracking-wider flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-primary" />
              Reserva de Fecha, Validez y Datos de Facturación
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-[11px] text-muted-foreground">Validez de Oferta (Días)</Label>
                <ChileanNumberInput
                  decimals={0}
                  min={1}
                  max={90}
                  value={validityDaysInput}
                  onValueChange={setValidityDaysInput}
                  className="h-8 text-xs mt-1"
                />
              </div>
              <div>
                <Label className="text-[11px] text-muted-foreground">Anticipo / Reserva (%)</Label>
                <ChileanNumberInput
                  decimals={0}
                  min={0}
                  max={100}
                  value={depositPctInput}
                  onValueChange={(val) => {
                    setDepositPctInput(val);
                    setPaymentPresetId('custom');
                  }}
                  className="h-8 text-xs mt-1 text-right font-mono"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {PAYMENT_TERM_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset.id)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                    paymentPresetId === preset.id
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-background border-border text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <textarea
              rows={2}
              value={paymentClausesText}
              onChange={(e) => {
                setPaymentClausesText(e.target.value);
                setPaymentPresetId('custom');
              }}
              placeholder="Una cláusula por línea..."
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            />

            {/* Casilla opcional desmarcada por defecto */}
            <label
              htmlFor="pdf_include_company_bank_details"
              className="flex items-start gap-3 p-3 rounded-lg border bg-background cursor-pointer"
            >
              <input
                type="checkbox"
                id="pdf_include_company_bank_details"
                checked={includeCompanyBankDetails}
                onChange={(e) => setIncludeCompanyBankDetails(e.target.checked)}
                className="h-4 w-4 mt-0.5 rounded border-gray-300 text-primary focus:ring-primary"
              />
              <div className="space-y-0.5">
                <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <Landmark className="h-3.5 w-3.5 text-primary" />
                  Incluir datos de facturación y cuenta bancaria de {orgName} en este PDF
                </span>
                <p className="text-[11px] text-muted-foreground">
                  Desmarcado por defecto. Al activarlo se añaden Razón Social ({orgLegalName}), RUT, Giro y datos de transferencia bancaria.
                </p>
              </div>
            </label>
          </div>

          {/* Bloque 5: Cierre y Representante */}
          <div className="border border-border/70 rounded-xl p-4 space-y-3 bg-muted/20">
            <h4 className="text-xs font-semibold text-foreground uppercase tracking-wider flex items-center gap-1.5">
              <UserCheck className="h-3.5 w-3.5 text-primary" />
              Cierre y Firma del Representante
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-[11px] text-muted-foreground">Representante</Label>
                <Input
                  value={representativeName}
                  onChange={(e) => setRepresentativeName(e.target.value)}
                  className="h-8 text-xs mt-1"
                />
              </div>
              <div>
                <Label className="text-[11px] text-muted-foreground">Cargo</Label>
                <Input
                  value={representativeRole}
                  onChange={(e) => setRepresentativeRole(e.target.value)}
                  className="h-8 text-xs mt-1"
                />
              </div>
              <div className="sm:col-span-2">
                <Label className="text-[11px] text-muted-foreground">Mensaje de Cierre</Label>
                <Input
                  value={closingNote}
                  onChange={(e) => setClosingNote(e.target.value)}
                  className="h-8 text-xs mt-1"
                />
              </div>
            </div>
          </div>

          {/* Bloque 6: Anexos / Enlaces Demostrativos (Opcional) */}
          <div className="border border-border/70 rounded-xl p-4 space-y-3 bg-muted/20">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Video className="h-4 w-4 text-blue-600" />
                <div>
                  <h4 className="text-xs font-semibold text-foreground">
                    {isEventosMusic
                      ? 'Enlaces a Videos Demostrativos'
                      : 'Anexos Digitales y Portafolio'}
                  </h4>
                  <p className="text-[11px] text-muted-foreground">
                    {isEventosMusic
                      ? 'Adjunte muestras audiovisuales de referencia directamente en el PDF.'
                      : 'Adjunte fichas técnicas, portafolio o enlaces de referencia en el PDF.'}
                  </p>
                </div>
              </div>
              <label
                className="relative inline-flex items-center cursor-pointer"
                data-testid="pdf-videos-toggle"
              >
                <input
                  type="checkbox"
                  checked={includeVideos}
                  onChange={(e) => setIncludeVideos(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-gray-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
              </label>
            </div>

            {includeVideos && (
              <div className="pt-2 space-y-3">
                {isFounder && (
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-medium text-foreground">
                      Muestras del catálogo institucional:
                    </span>
                    {DEFAULT_VIDEO_PRESETS.map((preset) => (
                      <label
                        key={preset.id}
                        className="flex items-center justify-between p-2 rounded-md border border-border/60 bg-background text-xs cursor-pointer hover:bg-muted/40"
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={selectedVideoIds.includes(preset.id)}
                            onChange={() => toggleVideoPreset(preset.id)}
                            className="h-3.5 w-3.5 rounded border-gray-300 text-blue-600"
                          />
                          <span className="font-medium text-foreground">{preset.title}</span>
                        </div>
                        <span className="text-[10px] text-blue-600 underline truncate max-w-[200px]">
                          {preset.url}
                        </span>
                      </label>
                    ))}
                  </div>
                )}

                {customVideos.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <span className="text-[11px] font-medium text-foreground">
                      Enlaces adicionales adjuntos:
                    </span>
                    {customVideos.map((cv, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between p-2 rounded-md border border-border/60 bg-background text-xs"
                      >
                        <span className="font-medium text-foreground">{cv.title}</span>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] text-blue-600 underline truncate max-w-[180px]">
                            {cv.url}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveCustomVideo(idx)}
                            className="text-red-500 hover:text-red-700 p-1"
                            aria-label="Eliminar enlace"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="pt-2 border-t border-border/50">
                  <span className="text-[11px] font-medium text-muted-foreground mb-1.5 block">
                    + Adjuntar enlace personalizado:
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                    <Input
                      placeholder={
                        isEventosMusic
                          ? 'Título (Ej: Formato Cuarteto)'
                          : 'Título (Ej: Ficha Técnica / Portafolio)'
                      }
                      value={newCustomTitle}
                      onChange={(e) => setNewCustomTitle(e.target.value)}
                      className="sm:col-span-2 h-7 text-xs"
                    />
                    <Input
                      placeholder="URL (Drive / Web / YouTube)"
                      value={newCustomUrl}
                      onChange={(e) => setNewCustomUrl(e.target.value)}
                      className="sm:col-span-2 h-7 text-xs"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleAddCustomVideo}
                      disabled={!newCustomTitle.trim() || !newCustomUrl.trim()}
                      className="h-7 text-xs gap-1"
                    >
                      <Plus className="h-3 w-3" />
                      Agregar
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {statusNote && (
            <div className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-900">
              {statusNote}
            </div>
          )}
        </DialogBody>

        {isMarginBlocked && (
          <div className="mx-6 mb-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
            <span>
              Margen actual ({currentProjectMargin.toFixed(1)}%) está bajo el piso mínimo (
              {minMarginFloor}%). Un Administrador debe aprobar la excepción antes de exportar el
              PDF.
            </span>
          </div>
        )}

        <DialogFooter className="mt-auto flex sm:justify-between items-center gap-2 border-t border-border/50 pt-4">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => handleDialogOpenChange(false)}
            className="text-xs text-muted-foreground"
          >
            Cancelar
          </Button>
          <Button
            type="button"
            variant="default"
            size="sm"
            onClick={handleGeneratePDF}
            disabled={
              generating ||
              savingTerms ||
              (quoteLayout === 'itemized' && selectedItemIds.length === 0) ||
              (quoteLayout === 'consolidated' && selectedItemIds.length === 0) ||
              isMarginBlocked
            }
            className="h-9 px-4 text-xs font-semibold bg-[#4A607A] hover:bg-[#3F536B] text-white gap-2 shadow-sm"
          >
            {generating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            Generar y Descargar Cotización PDF
          </Button>
        </DialogFooter>
      </Dialog>
    </>
  );
}

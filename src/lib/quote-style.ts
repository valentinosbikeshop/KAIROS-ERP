/**
 * Pure TypeScript module for Chilean quote style extraction, merging,
 * prompt context serialization, and DUO Producciones 4-layout PDF metadata.
 * Zero `@/` server dependencies so it runs safely in browser, Next.js API routes, and Node tests.
 */

export type QuotePricingMode =
  | 'consolidated'
  | 'multi_option'
  | 'itemized'
  | 'narrative_schedule';

export type QuoteExampleFileType = 'pdf' | 'excel' | 'image' | 'text';

export interface QuoteStyleProfile {
  greetingStyle: string;
  titlePattern: string;
  discountSubtitle?: string;
  pricingMode: QuotePricingMode;
  technicalSections: string[];
  depositClausePct: number;
  closingSignature: string;
  tone: string;
  rawNotes: string;
}

export interface QuoteExampleRecord {
  id: string;
  name: string;
  fileType: QuoteExampleFileType;
  rawText: string;
  styleProfile: QuoteStyleProfile;
  createdAt: string;
  fallbackMode?: boolean;
}

export interface QuoteTechSpecRow {
  label: string;
  value: string;
}

export interface QuoteMultiOptionRow {
  id: string;
  code: string;
  title: string;
  detail: string;
  netClp: number;
}

export interface QuoteScheduleRow {
  time: string;
  activity: string;
  detail: string;
}

export interface QuoteDaySummaryRow {
  label: string;
  detail: string;
  netClp: number;
}

export interface QuotePdfMetadata {
  quoteLayout: QuotePricingMode;
  quoteTitle: string;
  discountSubtitle?: string;
  discountPct?: number;
  greetingSalutation: string;
  greetingBody: string;
  eventType: string;
  eventLocation: string;
  eventDateText: string;
  eventDuration: string;
  eventSchedule: string;
  eventCalltime: string;
  eventGuests: string;
  techSpecs: QuoteTechSpecRow[];
  weatherNote: string;
  unitColumnMode: 'cantidad' | 'duracion';
  itemDurations: Record<string, string>;
  tableFootnote: string;
  multiOptions: QuoteMultiOptionRow[];
  narrativeText: string;
  scheduleRows: QuoteScheduleRow[];
  daySummaries: QuoteDaySummaryRow[];
  representativeName: string;
  representativeRole: string;
  closingNote: string;
}

const KNOWN_TECHNICAL_SECTIONS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\bm[uú]sic[oa]s?\b|\bcuerdas\b|\bviol[ií]n|\bchelo|\bbanda\b/i, label: 'Músicos' },
  { pattern: /\bsonido\b|\bamplificaci[oó]n\b|\bmicr[oó]fono|\bline array/i, label: 'Equipo de sonido' },
  { pattern: /\biluminaci[oó]n\b|\befectos\b|\bfocos\b|\bluces\b/i, label: 'Iluminación y efectos' },
  { pattern: /\banimador\b|\blocutor\b|\bmaestro de ceremonias/i, label: 'Animador' },
  { pattern: /\baudiovisual\b|\bpantalla\b|\bled\b|\bvideo\b|\bfotograf/i, label: 'Audiovisual' },
  { pattern: /\batril(?:es)?\b|\bpartituras\b/i, label: 'Atriles' },
  { pattern: /\bmobiliario\b|\bsillas\b|\bmesas\b|\bcarpa\b/i, label: 'Mobiliario' },
  { pattern: /\bbanqueter[ií]a\b|\bc[oó]ctel\b|\bcatering\b|\bmen[uú]\b/i, label: 'Banquetería' },
  { pattern: /\btransporte\b|\bflete\b|\btraslado\b|\bmovilizaci[oó]n/i, label: 'Transporte' },
  { pattern: /\bvestimenta\b|\betiqueta\b|\btenida\b|\buniforme/i, label: 'Vestimenta' },
  { pattern: /\blluvia\b|\bsol directo\b|\bclim[aá]tic|\bintemperie|\bsombra\b/i, label: 'Exposición climática' },
  { pattern: /\bcronograma\b|\bminuto a minuto\b|\bpauta\b/i, label: 'Cronograma minuto a minuto' },
];

function normalizeTextForMatch(input: string): string {
  return String(input || '')
    .replace(/\r\n/g, '\n')
    .trim();
}

export function extractQuoteStyleDeterministic(
  rawText: string,
  fileName?: string,
  orgName?: string
): QuoteStyleProfile {
  const clean = normalizeTextForMatch(rawText);
  const combined = `${fileName || ''}\n${clean}`;
  const lines = clean
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  // 1. Greeting detection (Chilean Spanish)
  let greetingStyle = 'Estimado/a cliente,';
  const greetingLine = lines.find((l) =>
    /^(estimad[oa]s?|hola|junto con saludar|de nuestra consideraci[oó]n|sres\.?)/i.test(l)
  );
  if (greetingLine) {
    greetingStyle = greetingLine.slice(0, 120);
  }

  // 2. Title pattern detection
  let titlePattern = orgName ? `Cotización ${orgName}` : 'Cotización Formal';
  const titleLine = lines.find((l) =>
    /^(cotizaci[oó]n|propuesta\s+(comercial|t[eé]cnica|econ[oó]mica))/i.test(l)
  );
  if (titleLine) {
    titlePattern = titleLine.slice(0, 120);
  } else if (fileName) {
    const cleanFileTitle = fileName.replace(/\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' ').trim();
    if (/cotizaci[oó]n/i.test(cleanFileTitle)) {
      titlePattern = cleanFileTitle.slice(0, 120);
    }
  }

  // 3. Discount subtitle detection (e.g. "Cotización Cyber: valores con 10% de descuento")
  let discountSubtitle: string | undefined;
  const discountLine = lines.find((l) =>
    /(cyber|descuento|dcto\.?|promo(?:ci[oó]n)?).{0,40}\d+\s*%/i.test(l) ||
    /\d+\s*%\s*(de\s+)?(descuento|dcto)/i.test(l)
  );
  if (discountLine) {
    discountSubtitle = discountLine.slice(0, 140);
  } else if (/cyber/i.test(combined) && /10\s*%/i.test(combined)) {
    discountSubtitle = 'Cotización Cyber: valores con 10% de descuento';
  }

  // 4. Pricing mode detection across the 4 DUO Producciones PDF patterns
  let pricingMode: QuotePricingMode = 'itemized';
  const hasSchedule =
    /minuto a minuto|cronograma|intervenci[oó]n|d[ií]a\s*1\b[\s\S]*\bd[ií]a\s*2\b/i.test(combined) ||
    (/\b\d{1,2}:\d{2}\b/.test(clean) && /\b(curso|jornada|d[ií]a\s*1|bloque)\b/i.test(combined));
  const hasMultiOption =
    /(opci[oó]n\s*[a-e1-5]|sin descuento|con\s+\d+\s*%\s*dcto|alternativas?\s+de\s+servicio|3\s+opciones|bloques?\s+a\s*[-–]\s*e)/i.test(
      combined
    ) ||
    (clean.match(/opci[oó]n\s*[a-e1-5]/gi) || []).length >= 2 ||
    (clean.match(/alternativa\s*[a-e1-5]/gi) || []).length >= 2;
  const hasItemizedColumns =
    /(valor\s+unitario|valor\s+unit\.?|cantidad|duraci[oó]n).{0,60}(valor\s+neto|iva\s*19%|valor\s+total)/i.test(
      combined
    ) || (clean.match(/\$\s*\d{1,3}(?:\.\d{3})+/g) || []).length >= 4;
  const hasConsolidatedCue =
    /(consolidado|valor\s+total\s+del\s+servicio|paquete\s+completo|servicio\s+integral)/i.test(
      combined
    ) ||
    ((clean.match(/\$\s*\d{1,3}(?:\.\d{3})+/g) || []).length <= 3 &&
      /neto/i.test(combined) &&
      /total/i.test(combined) &&
      !hasItemizedColumns);

  if (hasSchedule) {
    pricingMode = 'narrative_schedule';
  } else if (hasMultiOption) {
    pricingMode = 'multi_option';
  } else if (hasConsolidatedCue && !hasItemizedColumns) {
    pricingMode = 'consolidated';
  } else {
    pricingMode = 'itemized';
  }

  // 5. Technical sections detection
  const technicalSections: string[] = [];
  for (const sec of KNOWN_TECHNICAL_SECTIONS) {
    if (sec.pattern.test(combined) && !technicalSections.includes(sec.label)) {
      technicalSections.push(sec.label);
    }
  }
  if (technicalSections.length === 0) {
    technicalSections.push('Equipo profesional', 'Equipamiento técnico', 'Logística y coordinación');
  }

  // 6. Deposit clause percentage (e.g. Reserva 50%)
  let depositClausePct = 50;
  const depositMatch = combined.match(
    /(?:abono|reserva|anticipo)[^.\n]{0,45}?(\d{1,3})\s*%|(\d{1,3})\s*%[^.\n]{0,35}?(?:abono|reserva|anticipo|confirmar\s+fecha)/i
  );
  if (depositMatch) {
    const num = Number(depositMatch[1] || depositMatch[2]);
    if (Number.isFinite(num) && num >= 0 && num <= 100) {
      depositClausePct = num;
    }
  }

  // 7. Closing signature
  let closingSignature = orgName ? `Atentamente, Equipo ${orgName}` : 'Atentamente,';
  const closingLines = lines.slice(-6);
  const sigLine = closingLines.find((l) =>
    /(atentamente|saludos\s+cordiales|quedo\s+atent[oa]|representante|director|productora)/i.test(l)
  );
  if (sigLine) {
    const idx = lines.lastIndexOf(sigLine);
    closingSignature = lines.slice(idx, idx + 2).join(' — ').slice(0, 140);
  }

  // 8. Tone classification
  const isFormalClose =
    /gracias|agradecemos|compromiso|cordiales|gusto|placer|disposici[oó]n/i.test(clean);
  const tone = isFormalClose
    ? 'Formal y cercano en español de Chile (orientado a confianza y claridad económica)'
    : 'Ejecutivo B2B directo en español de Chile';

  const rawNotes = [
    `Formato detectado: ${pricingMode}`,
    discountSubtitle ? `Subtítulo descuento: ${discountSubtitle}` : '',
    `Reserva/Abono: ${depositClausePct}%`,
    `Secciones técnicas: ${technicalSections.slice(0, 6).join(', ')}`,
  ]
    .filter(Boolean)
    .join(' · ');

  return {
    greetingStyle,
    titlePattern,
    ...(discountSubtitle ? { discountSubtitle } : {}),
    pricingMode,
    technicalSections,
    depositClausePct,
    closingSignature,
    tone,
    rawNotes,
  };
}

const VALID_PRICING_MODES: ReadonlySet<QuotePricingMode> = new Set([
  'consolidated',
  'multi_option',
  'itemized',
  'narrative_schedule',
]);

export function isValidQuotePricingMode(value: unknown): value is QuotePricingMode {
  return typeof value === 'string' && VALID_PRICING_MODES.has(value as QuotePricingMode);
}

export function sanitizeTechnicalSections(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const sec of value) {
    if (typeof sec !== 'string') continue;
    const trimmed = sec.trim();
    if (trimmed && !seen.has(trimmed)) {
      seen.add(trimmed);
      out.push(trimmed);
    }
  }
  return out;
}

export function mergeQuoteStyleProfiles(
  examples: Array<QuoteExampleRecord | QuoteStyleProfile>
): QuoteStyleProfile | null {
  if (!Array.isArray(examples) || examples.length === 0) return null;

  const profiles: QuoteStyleProfile[] = [];
  for (const item of examples) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    if ('styleProfile' in item) {
      const sp = (item as QuoteExampleRecord).styleProfile;
      if (sp && typeof sp === 'object' && !Array.isArray(sp)) {
        profiles.push(sp);
      }
    } else {
      profiles.push(item as QuoteStyleProfile);
    }
  }
  if (profiles.length === 0) return null;

  const latest = profiles[profiles.length - 1];

  const techSet = new Set<string>();
  for (const p of profiles) {
    for (const sec of sanitizeTechnicalSections(p.technicalSections)) {
      techSet.add(sec);
    }
  }

  const discountSubtitle = [...profiles]
    .reverse()
    .map((p) => (typeof p.discountSubtitle === 'string' ? p.discountSubtitle.trim() : ''))
    .find(Boolean);

  return {
    greetingStyle:
      typeof latest.greetingStyle === 'string' && latest.greetingStyle.trim()
        ? latest.greetingStyle.trim()
        : 'Estimado/a cliente,',
    titlePattern:
      typeof latest.titlePattern === 'string' && latest.titlePattern.trim()
        ? latest.titlePattern.trim()
        : 'Cotización Formal',
    ...(discountSubtitle ? { discountSubtitle } : {}),
    pricingMode: isValidQuotePricingMode(latest.pricingMode) ? latest.pricingMode : 'itemized',
    technicalSections: Array.from(techSet).slice(0, 14),
    depositClausePct:
      typeof latest.depositClausePct === 'number' && Number.isFinite(latest.depositClausePct)
        ? Math.min(100, Math.max(0, latest.depositClausePct))
        : 50,
    closingSignature:
      typeof latest.closingSignature === 'string' && latest.closingSignature.trim()
        ? latest.closingSignature.trim()
        : 'Atentamente,',
    tone:
      typeof latest.tone === 'string' && latest.tone.trim()
        ? latest.tone.trim()
        : 'Formal y cercano en español de Chile',
    rawNotes: profiles
      .map((p) => (typeof p.rawNotes === 'string' ? p.rawNotes.trim() : ''))
      .filter(Boolean)
      .slice(-3)
      .join(' | ')
      .slice(0, 320),
  };
}

export function buildQuoteStylePromptContext(
  source:
    | QuoteStyleProfile
    | QuoteExampleRecord[]
    | null
    | undefined,
  maxChars = 1400
): string {
  if (!source) return '';
  const merged = Array.isArray(source) ? mergeQuoteStyleProfiles(source) : source;
  if (!merged) return '';

  const modeLabels: Record<QuotePricingMode, string> = {
    consolidated: 'Consolidado sin desglose por ítem',
    multi_option: 'Multi-opción con comparación y descuento',
    itemized: 'Desglose detallado por ítem/equipo con Neto, IVA 19% y Total',
    narrative_schedule: 'Propuesta narrativa + cronograma minuto a minuto + resumen por días',
  };

  const lines = [
    'ESTILO HABITUAL DE COTIZACIONES DEL USUARIO (APRENDIDO DE EJEMPLOS PREVIOS):',
    `- Encabezado/Título: ${merged.titlePattern}`,
    merged.discountSubtitle ? `- Subtítulo promoción/descuento: ${merged.discountSubtitle}` : '',
    `- Saludo y tono: ${merged.greetingStyle} (${merged.tone})`,
    `- Estructura económica preferida: ${modeLabels[merged.pricingMode] || merged.pricingMode}`,
    merged.technicalSections.length > 0
      ? `- Secciones de Ficha Técnica habituales: ${merged.technicalSections.join(', ')}`
      : '',
    `- Cláusula de reserva habitual: Abono del ${merged.depositClausePct}% para confirmar fecha.`,
    `- Cierre / Firma: ${merged.closingSignature}`,
  ]
    .filter(Boolean)
    .join('\n');

  return lines.length > maxChars ? `${lines.slice(0, maxChars - 3)}...` : lines;
}

export async function extractQuoteStyleWithAiFallback(
  rawText: string,
  fileName?: string,
  orgName?: string,
  aiExtractor?: (prompt: string) => Promise<Partial<QuoteStyleProfile> | null>
): Promise<{ profile: QuoteStyleProfile; fallbackMode: boolean }> {
  const base = extractQuoteStyleDeterministic(rawText, fileName, orgName);
  if (!aiExtractor || !rawText.trim()) {
    return { profile: base, fallbackMode: true };
  }

  try {
    const prompt = `Analiza esta cotización chilena y extrae JSON estricto con greetingStyle, titlePattern, discountSubtitle, pricingMode ('consolidated'|'multi_option'|'itemized'|'narrative_schedule'), technicalSections (array), depositClausePct (number 0-100), closingSignature, tone.\nARCHIVO: ${fileName || 'texto'}\nCONTENIDO:\n${rawText.slice(0, 6000)}`;
    const aiRes = await aiExtractor(prompt);
    if (!aiRes) {
      return { profile: base, fallbackMode: true };
    }
    const validModes: QuotePricingMode[] = [
      'consolidated',
      'multi_option',
      'itemized',
      'narrative_schedule',
    ];
    const merged: QuoteStyleProfile = {
      greetingStyle: String(aiRes.greetingStyle || base.greetingStyle).slice(0, 140),
      titlePattern: String(aiRes.titlePattern || base.titlePattern).slice(0, 140),
      ...(aiRes.discountSubtitle || base.discountSubtitle
        ? {
            discountSubtitle: String(
              aiRes.discountSubtitle || base.discountSubtitle
            ).slice(0, 140),
          }
        : {}),
      pricingMode: validModes.includes(aiRes.pricingMode as QuotePricingMode)
        ? (aiRes.pricingMode as QuotePricingMode)
        : base.pricingMode,
      technicalSections:
        Array.isArray(aiRes.technicalSections) && aiRes.technicalSections.length > 0
          ? Array.from(
              new Set([
                ...base.technicalSections,
                ...aiRes.technicalSections.map((s) => String(s).trim()).filter(Boolean),
              ])
            ).slice(0, 14)
          : base.technicalSections,
      depositClausePct:
        typeof aiRes.depositClausePct === 'number' &&
        aiRes.depositClausePct >= 0 &&
        aiRes.depositClausePct <= 100
          ? Math.round(aiRes.depositClausePct)
          : base.depositClausePct,
      closingSignature: String(aiRes.closingSignature || base.closingSignature).slice(0, 140),
      tone: String(aiRes.tone || base.tone).slice(0, 140),
      rawNotes: base.rawNotes,
    };
    return { profile: merged, fallbackMode: false };
  } catch {
    return { profile: base, fallbackMode: true };
  }
}

import {
  mergeQuoteStyleProfiles,
  type QuoteExampleRecord,
  type QuoteStyleProfile,
} from '@/lib/quote-style';
import type { Organization } from '@/types/database';

export const MAX_QUOTE_EXAMPLES = 12;
export const MAX_QUOTE_RAW_TEXT = 12000;
export const DEMO_QUOTE_STYLE_COOKIE = 'figura_demo_quote_style';
const DEMO_STORAGE_KEY = 'figura_real_erp_demo_v4';

export interface OrganizationRepresentative {
  name: string;
  role: string;
}

function normalizeExampleRecord(raw: unknown): QuoteExampleRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  if (typeof item.id !== 'string' || typeof item.name !== 'string') return null;
  const sp = (item.styleProfile || {}) as Record<string, unknown>;
  const pricingMode =
    sp.pricingMode === 'consolidated' ||
    sp.pricingMode === 'multi_option' ||
    sp.pricingMode === 'itemized' ||
    sp.pricingMode === 'narrative_schedule'
      ? sp.pricingMode
      : 'itemized';

  return {
    id: item.id,
    name: item.name,
    fileType:
      item.fileType === 'pdf' ||
      item.fileType === 'excel' ||
      item.fileType === 'image' ||
      item.fileType === 'text'
        ? item.fileType
        : 'text',
    rawText: String(item.rawText || '').slice(0, MAX_QUOTE_RAW_TEXT),
    styleProfile: {
      greetingStyle: String(sp.greetingStyle || 'Estimado/a cliente,'),
      titlePattern: String(sp.titlePattern || 'Cotización Formal'),
      ...(typeof sp.discountSubtitle === 'string' && sp.discountSubtitle
        ? { discountSubtitle: sp.discountSubtitle }
        : {}),
      pricingMode,
      technicalSections: Array.isArray(sp.technicalSections)
        ? sp.technicalSections.map((s) => String(s)).filter(Boolean)
        : [],
      depositClausePct:
        typeof sp.depositClausePct === 'number' ? sp.depositClausePct : 50,
      closingSignature: String(sp.closingSignature || 'Atentamente,'),
      tone: String(sp.tone || 'Formal y cercano en español de Chile'),
      rawNotes: String(sp.rawNotes || ''),
    },
    createdAt:
      typeof item.createdAt === 'string'
        ? item.createdAt
        : new Date().toISOString(),
    ...(typeof item.fallbackMode === 'boolean'
      ? { fallbackMode: item.fallbackMode }
      : {}),
  };
}

export function getOrganizationQuoteExamples(
  org: Partial<Organization> | null | undefined
): QuoteExampleRecord[] {
  if (!org) return [];
  const saasExamples = (org.bank_info?.__saas_config as Record<string, unknown> | undefined)
    ?.quote_examples;
  const topExamples = org.bank_info?.quote_examples;
  const rawList = Array.isArray(saasExamples)
    ? saasExamples
    : Array.isArray(topExamples)
    ? topExamples
    : [];
  return rawList
    .map(normalizeExampleRecord)
    .filter((item): item is QuoteExampleRecord => item !== null)
    .slice(0, MAX_QUOTE_EXAMPLES);
}

export function getOrganizationRepresentative(
  org: Partial<Organization> | null | undefined
): OrganizationRepresentative {
  if (!org) return { name: '', role: '' };
  const bank = (org.bank_info || {}) as Record<string, unknown>;
  const saas = (bank.__saas_config || {}) as Record<string, unknown>;
  const name =
    typeof bank.representative_name === 'string'
      ? bank.representative_name
      : typeof saas.representative_name === 'string'
      ? saas.representative_name
      : '';
  const role =
    typeof bank.representative_role === 'string'
      ? bank.representative_role
      : typeof saas.representative_role === 'string'
      ? saas.representative_role
      : '';
  return { name, role };
}

export function capQuoteExamplesList(
  examples: QuoteExampleRecord[]
): QuoteExampleRecord[] {
  const deduped = new Map<string, QuoteExampleRecord>();
  for (const ex of examples) {
    const normalized = normalizeExampleRecord(ex);
    if (!normalized) continue;
    deduped.set(normalized.id, normalized);
  }
  const list = Array.from(deduped.values());
  if (list.length <= MAX_QUOTE_EXAMPLES) return list;
  return list.slice(list.length - MAX_QUOTE_EXAMPLES);
}

export function serializeDemoQuoteStyleCookie(
  profile: QuoteStyleProfile | null
): string {
  if (!profile) return '';
  const compact: QuoteStyleProfile = {
    greetingStyle: profile.greetingStyle.slice(0, 100),
    titlePattern: profile.titlePattern.slice(0, 100),
    ...(profile.discountSubtitle
      ? { discountSubtitle: profile.discountSubtitle.slice(0, 100) }
      : {}),
    pricingMode: profile.pricingMode,
    technicalSections: profile.technicalSections.slice(0, 10),
    depositClausePct: profile.depositClausePct,
    closingSignature: profile.closingSignature.slice(0, 100),
    tone: profile.tone.slice(0, 100),
    rawNotes: profile.rawNotes.slice(0, 160),
  };
  return encodeURIComponent(JSON.stringify(compact));
}

export function parseDemoQuoteStyleCookie(
  cookieValue?: string | null
): QuoteStyleProfile | null {
  if (!cookieValue || typeof cookieValue !== 'string') return null;
  try {
    const decoded = decodeURIComponent(cookieValue);
    const parsed = JSON.parse(decoded) as Partial<QuoteStyleProfile>;
    if (!parsed || typeof parsed !== 'object') return null;
    const pricingMode =
      parsed.pricingMode === 'consolidated' ||
      parsed.pricingMode === 'multi_option' ||
      parsed.pricingMode === 'itemized' ||
      parsed.pricingMode === 'narrative_schedule'
        ? parsed.pricingMode
        : 'itemized';
    return {
      greetingStyle: String(parsed.greetingStyle || 'Estimado/a cliente,'),
      titlePattern: String(parsed.titlePattern || 'Cotización Formal'),
      ...(parsed.discountSubtitle
        ? { discountSubtitle: String(parsed.discountSubtitle) }
        : {}),
      pricingMode,
      technicalSections: Array.isArray(parsed.technicalSections)
        ? parsed.technicalSections.map((s) => String(s)).filter(Boolean)
        : [],
      depositClausePct:
        typeof parsed.depositClausePct === 'number' ? parsed.depositClausePct : 50,
      closingSignature: String(parsed.closingSignature || 'Atentamente,'),
      tone: String(parsed.tone || 'Formal y cercano en español de Chile'),
      rawNotes: String(parsed.rawNotes || ''),
    };
  } catch {
    return null;
  }
}

export function syncDemoQuoteStyleCookie(examples: QuoteExampleRecord[]): void {
  if (typeof document === 'undefined') return;
  const merged = mergeQuoteStyleProfiles(examples);
  if (!merged) {
    document.cookie = `${DEMO_QUOTE_STYLE_COOKIE}=; path=/; max-age=0; SameSite=Lax`;
    return;
  }
  const encoded = serializeDemoQuoteStyleCookie(merged);
  document.cookie = `${DEMO_QUOTE_STYLE_COOKIE}=${encoded}; path=/; max-age=86400; SameSite=Lax`;
}

export function getDemoQuoteExamplesLocal(): QuoteExampleRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { organization?: Organization };
    return getOrganizationQuoteExamples(parsed.organization);
  } catch {
    return [];
  }
}

export function saveDemoQuoteExamplesLocal(
  examples: QuoteExampleRecord[]
): QuoteExampleRecord[] {
  const capped = capQuoteExamplesList(examples);
  if (typeof window === 'undefined') return capped;

  try {
    const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { organization?: Organization };
      if (parsed?.organization) {
        const mergedProfile = mergeQuoteStyleProfiles(capped);
        const currentBank = (parsed.organization.bank_info || {}) as Record<
          string,
          unknown
        >;
        const currentSaas = (currentBank.__saas_config || {}) as Record<
          string,
          unknown
        >;
        parsed.organization = {
          ...parsed.organization,
          bank_info: {
            ...currentBank,
            quote_examples: capped,
            quote_style_profile: mergedProfile,
            __saas_config: {
              ...currentSaas,
              quote_examples: capped,
              quote_style_profile: mergedProfile,
            } as any,
          },
        };
        window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(parsed));
      }
    }
    syncDemoQuoteStyleCookie(capped);
    window.dispatchEvent(new Event('figura:org-updated'));
    window.dispatchEvent(new Event('figura:local-db-changed'));
  } catch {
    // Ignore storage quota errors cleanly
  }
  return capped;
}

export function addDemoQuoteExamplesLocal(
  newItems: QuoteExampleRecord[]
): QuoteExampleRecord[] {
  const existing = getDemoQuoteExamplesLocal();
  return saveDemoQuoteExamplesLocal([...existing, ...newItems]);
}

export function deleteDemoQuoteExampleLocal(id: string): QuoteExampleRecord[] {
  const existing = getDemoQuoteExamplesLocal();
  const next = existing.filter((ex) => ex.id !== id);
  return saveDemoQuoteExamplesLocal(next);
}

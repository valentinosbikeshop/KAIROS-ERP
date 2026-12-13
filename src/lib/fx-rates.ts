import { DEFAULT_UF_RATE_CLP, DEFAULT_USD_RATE_CLP } from '@/lib/constants';
import { getSantiagoDateString } from '@/lib/santiago-date';

export { getSantiagoDateString };

export type FxSource = 'mindicador' | 'fallback-secondary' | 'cache' | 'default';

export interface DailyFxRates {
  ufClp: number;
  usdClp: number;
  date: string; // YYYY-MM-DD en America/Santiago
  source: FxSource;
  stale: boolean;
}

export interface GetDailyFxRatesOptions {
  forceRefresh?: boolean;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  now?: Date;
}

const CACHE_TTL_MS = 3 * 60 * 60 * 1000; // 3 horas
const DEFAULT_TIMEOUT_MS = 4000;

let cachedEntry: {
  rates: DailyFxRates;
  cachedAtMs: number;
  santiagoDate: string;
} | null = null;

let lastKnownGood: DailyFxRates | null = null;
let failureCooldownUntilMs = 0;

export function resetFxCacheForTests(): void {
  cachedEntry = null;
  lastKnownGood = null;
  failureCooldownUntilMs = 0;
}

function isValidUf(n: number): boolean {
  return Number.isFinite(n) && n > 1000 && n < 500000;
}

function isValidUsd(n: number): boolean {
  return Number.isFinite(n) && n > 100 && n < 10000;
}

function roundRate(n: number): number {
  return Math.round(n * 100) / 100;
}

async function fetchJsonWithTimeout(
  url: string,
  fetchImpl: typeof fetch,
  timeoutMs: number
): Promise<Record<string, unknown> | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data && typeof data === 'object' ? (data as Record<string, unknown>) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function extractMindicadorDate(data: Record<string, unknown>, fallbackDate: string): string {
  const raw = data?.fecha;
  if (typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}/.test(raw)) {
    return raw.slice(0, 10);
  }
  return fallbackDate;
}

function extractSerieValor(data: Record<string, unknown> | null): number {
  if (!data) return NaN;
  const serie = data.serie;
  if (!Array.isArray(serie) || serie.length === 0) return NaN;
  const first = serie[0];
  if (!first || typeof first !== 'object') return NaN;
  return Number((first as Record<string, unknown>).valor);
}

export async function getDailyFxRates(
  options: GetDailyFxRatesOptions = {}
): Promise<DailyFxRates> {
  const now = options.now ?? new Date();
  const nowMs = now.getTime();
  const santiagoToday = getSantiagoDateString(now);
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  if (
    !options.forceRefresh &&
    cachedEntry &&
    cachedEntry.santiagoDate === santiagoToday &&
    nowMs - cachedEntry.cachedAtMs < CACHE_TTL_MS
  ) {
    return cachedEntry.rates;
  }

  const canUseCooldown = !options.forceRefresh && !options.fetchImpl && !options.now;
  if (canUseCooldown && nowMs < failureCooldownUntilMs) {
    if (lastKnownGood) {
      return { ...lastKnownGood, source: 'cache', stale: true };
    }
    return {
      ufClp: DEFAULT_UF_RATE_CLP,
      usdClp: DEFAULT_USD_RATE_CLP,
      date: santiagoToday,
      source: 'default',
      stale: true,
    };
  }

  // 1. Fuente primaria: mindicador.cl/api (UF Observada + Dólar Observado Banco Central)
  let primaryUf = NaN;
  let primaryUsd = NaN;
  let resolvedDate = santiagoToday;

  const primaryData = await fetchJsonWithTimeout('https://mindicador.cl/api', fetchImpl, timeoutMs);
  if (primaryData) {
    const ufObj = primaryData.uf as Record<string, unknown> | undefined;
    const dolarObj = primaryData.dolar as Record<string, unknown> | undefined;
    const ufVal = Number(ufObj?.valor);
    const usdVal = Number(dolarObj?.valor);
    if (isValidUf(ufVal)) primaryUf = roundRate(ufVal);
    if (isValidUsd(usdVal)) primaryUsd = roundRate(usdVal);
    resolvedDate = extractMindicadorDate(primaryData, santiagoToday);

    if (isValidUf(primaryUf) && isValidUsd(primaryUsd)) {
      const result: DailyFxRates = {
        ufClp: primaryUf,
        usdClp: primaryUsd,
        date: resolvedDate,
        source: 'mindicador',
        stale: false,
      };
      cachedEntry = { rates: result, cachedAtMs: nowMs, santiagoDate: santiagoToday };
      lastKnownGood = result;
      return result;
    }
  }

  // 2. Respaldo secundario: endpoints individuales + open.er-api.com
  const [ufFallbackData, erUsdData, mindDolarData] = await Promise.all([
    isValidUf(primaryUf)
      ? Promise.resolve(null)
      : fetchJsonWithTimeout('https://mindicador.cl/api/uf', fetchImpl, timeoutMs),
    isValidUsd(primaryUsd)
      ? Promise.resolve(null)
      : fetchJsonWithTimeout('https://open.er-api.com/v6/latest/USD', fetchImpl, timeoutMs),
    isValidUsd(primaryUsd)
      ? Promise.resolve(null)
      : fetchJsonWithTimeout('https://mindicador.cl/api/dolar', fetchImpl, timeoutMs),
  ]);

  const secondaryUf = isValidUf(primaryUf)
    ? primaryUf
    : roundRate(extractSerieValor(ufFallbackData));

  let secondaryUsd = isValidUsd(primaryUsd) ? primaryUsd : NaN;
  if (!isValidUsd(secondaryUsd)) {
    const erRates = erUsdData?.rates as Record<string, unknown> | undefined;
    const erClp = Number(erRates?.CLP);
    const mindDolar = extractSerieValor(mindDolarData);
    if (isValidUsd(mindDolar)) {
      secondaryUsd = roundRate(mindDolar);
    } else if (isValidUsd(erClp)) {
      secondaryUsd = roundRate(erClp);
    }
  }

  if (isValidUf(secondaryUf) && isValidUsd(secondaryUsd)) {
    const result: DailyFxRates = {
      ufClp: secondaryUf,
      usdClp: secondaryUsd,
      date: resolvedDate,
      source: 'fallback-secondary',
      stale: false,
    };
    cachedEntry = { rates: result, cachedAtMs: nowMs, santiagoDate: santiagoToday };
    lastKnownGood = result;
    return result;
  }

  // 3. Respaldo en memoria ante caída total de red externa
  if (canUseCooldown) {
    failureCooldownUntilMs = nowMs + 60_000;
  }
  if (lastKnownGood) {
    return {
      ...lastKnownGood,
      source: 'cache',
      stale: true,
    };
  }

  // 4. Respaldo seguro por defecto (nunca lanza excepción)
  return {
    ufClp: DEFAULT_UF_RATE_CLP,
    usdClp: DEFAULT_USD_RATE_CLP,
    date: santiagoToday,
    source: 'default',
    stale: true,
  };
}

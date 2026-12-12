/**
 * Utilidades canónicas para parseo y formateo numérico en formato chileno (es-CL):
 * - Separador de miles: punto (.)
 * - Separador decimal: coma (,)
 *
 * Dependencias mínimas: solo constantes leaf (@/lib/constants) y tipos puros (@/types/database).
 */

import { DEFAULT_UF_RATE_CLP, DEFAULT_USD_RATE_CLP } from '@/lib/constants';
import type { QuoteCurrency } from '@/types/database';

export interface FormatChileanNumberOptions {
  minDecimals?: number;
  maxDecimals?: number;
}

/**
 * Parsea un número en formato chileno ('.' miles, ',' decimales), con tolerancia a
 * prefijos/símbolos monetarios (`$`, `US$`, `USD`, `CLP`, `UF`, `%`), negativos con
 * signo `-` o paréntesis `(150.000)`, y valores JS/US programáticos (`1234.56`, `0.500`).
 *
 * Retorna `NaN` si la entrada no representa un número válido.
 */
export function parseChileanNumber(raw: string | number | null | undefined): number {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) return NaN;
    return raw === 0 ? 0 : raw;
  }

  if (raw === null || raw === undefined) return NaN;

  let s = String(raw).replace(/\u00a0/g, ' ').trim();
  if (!s) return NaN;

  let isNegative = false;

  // Paréntesis contables negativos: (150.000) o ($ 150.000)
  if (s.startsWith('(') && s.endsWith(')')) {
    isNegative = true;
    s = s.slice(1, -1).trim();
  }

  // Quitar prefijos/sufijos de moneda, porcentaje y espacios
  s = s
    .replace(/(?:US\$|USD|CLP|UF)/gi, '')
    .replace(/[$%\s]/g, '');

  if (!s) return NaN;

  // Extraer signo ANTES de analizar intPart.length (crítico para '-150.000' -> -150000)
  if (s.startsWith('-')) {
    isNegative = true;
    s = s.slice(1);
  } else if (s.startsWith('+')) {
    s = s.slice(1);
  }

  if (!s || !/^[0-9.,]+$/.test(s) || !/\d/.test(s)) {
    return NaN;
  }

  const dotCount = (s.match(/\./g) || []).length;
  const commaCount = (s.match(/,/g) || []).length;

  let normalized = s;

  if (dotCount > 0 && commaCount > 0) {
    const lastDot = s.lastIndexOf('.');
    const lastComma = s.lastIndexOf(',');
    if (lastComma > lastDot) {
      // Formato chileno: 1.250.000,50 o 41.426,11
      if (commaCount > 1) return NaN;
      const [thousandsPart, decPart] = s.split(',');
      if (!/^\d{1,3}(\.\d{3})+$/.test(thousandsPart) || !/^\d*$/.test(decPart)) {
        return NaN;
      }
      normalized = s.replace(/\./g, '').replace(',', '.');
    } else {
      // Formato US: 1,234.56
      if (dotCount > 1) return NaN;
      const [thousandsPart, decPart] = s.split('.');
      if (!/^\d{1,3}(,\d{3})+$/.test(thousandsPart) || !/^\d*$/.test(decPart)) {
        return NaN;
      }
      normalized = s.replace(/,/g, '');
    }
  } else if (commaCount > 0) {
    if (commaCount > 1) {
      // Miles US: 1,234,567
      if (!/^\d{1,3}(,\d{3})+$/.test(s)) return NaN;
      normalized = s.replace(/,/g, '');
    } else {
      // Decimal chileno: 15,25 o 41426,11
      normalized = s.replace(',', '.');
    }
  } else if (dotCount > 0) {
    if (dotCount > 1) {
      // Miles chilenos múltiples: 1.250.000
      if (!/^\d{1,3}(\.\d{3})+$/.test(s)) return NaN;
      normalized = s.replace(/\./g, '');
    } else {
      const [intPart, decPart] = s.split('.');
      if (
        decPart.length === 3 &&
        intPart.length >= 1 &&
        intPart.length <= 3 &&
        Number(intPart) !== 0
      ) {
        // Miles chilenos de un grupo: 1.234, 929.500, 150.000, 41.426
        normalized = `${intPart}${decPart}`;
      } else {
        // Decimal JS/estándar: 1234.56, 41426.11, 1037.91, 0.500, 15.2
        normalized = s;
      }
    }
  }

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) return NaN;
  if (parsed === 0) return 0;
  return isNegative ? -parsed : parsed;
}

/**
 * Igual que `parseChileanNumber`, pero retorna `0` cuando la entrada es inválida o vacía.
 */
export function parseChileanNumberOrZero(raw: string | number | null | undefined): number {
  const parsed = parseChileanNumber(raw);
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Formatea un número usando configuración regional chilena (`es-CL`):
 * punto (.) para miles y coma (,) para decimales.
 */
export function formatChileanNumber(
  value: number,
  decimals = 0,
  options?: FormatChileanNumberOptions
): string {
  const raw = Number.isFinite(value) && value !== 0 ? value : 0;
  const minDecimals = Math.max(0, options?.minDecimals ?? decimals);
  const maxDecimals = Math.max(minDecimals, options?.maxDecimals ?? decimals);
  return new Intl.NumberFormat('es-CL', {
    minimumFractionDigits: minDecimals,
    maximumFractionDigits: maxDecimals,
  }).format(raw);
}

/**
 * Formatea un porcentaje en formato chileno con coma decimal (ej. `15,3%` o `15,25%`).
 */
export function formatPercentageCL(value: number, decimals = 1): string {
  const raw = Number.isFinite(value) && value !== 0 ? value : 0;
  return `${formatChileanNumber(raw, decimals)}%`;
}

export interface ChileanInputOptions {
  decimals?: number;
  allowNegative?: boolean;
  min?: number;
  max?: number;
}

export interface ChileanInputResolution {
  draft: string;
  value: number | null;
  mode: 'paste' | 'sanitize' | 'empty';
}

export function clampAndRoundChilean(
  val: number,
  decimals: number,
  min?: number,
  max?: number
): number {
  let next = val;
  if (typeof min === 'number' && Number.isFinite(min)) {
    next = Math.max(min, next);
  }
  if (typeof max === 'number' && Number.isFinite(max)) {
    next = Math.min(max, next);
  }
  const factor = Math.pow(10, Math.max(0, decimals));
  const rounded = Math.round(next * factor) / factor;
  return rounded === 0 ? 0 : rounded;
}

export function sanitizeChileanDraft(
  raw: string,
  decimals: number,
  allowNegative: boolean
): string {
  let out = '';
  let hasComma = false;

  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch >= '0' && ch <= '9') {
      out += ch;
    } else if (ch === '.') {
      out += ch;
    } else if (ch === ',' && decimals > 0 && !hasComma) {
      hasComma = true;
      out += ch;
    } else if (ch === '-' && allowNegative && out.length === 0) {
      out += ch;
    }
  }

  return out;
}

export function parseChileanInputDraft(draft: string, decimals: number): number {
  const trimmed = draft.trim();
  if (!trimmed || trimmed === '-') return NaN;

  // En inputs enteros (decimals === 0), '.' es estrictamente separador de miles
  // (ej. al borrar el último dígito de '150.000' -> '150.00' debe interpretarse como 15000, no 150)
  if (decimals === 0 && !trimmed.includes(',') && /^-?[0-9.]+$/.test(trimmed) && /\d/.test(trimmed)) {
    const noDots = trimmed.replace(/\./g, '');
    const num = Number(noDots);
    if (!Number.isFinite(num)) return NaN;
    return num === 0 ? 0 : num;
  }

  // En inputs decimales (decimals > 0) con coma presente, '.' antes de ',' es separador de miles
  // aunque el usuario esté editando/borrando dígitos enteros (ej. '41.42,11' -> 4142.11, '41.426,' -> 41426)
  if (
    decimals > 0 &&
    trimmed.includes(',') &&
    /^-?[0-9.]+,[0-9]*$/.test(trimmed) &&
    /\d/.test(trimmed)
  ) {
    const normalized = trimmed.replace(/\./g, '').replace(',', '.');
    const num = Number(normalized);
    if (!Number.isFinite(num)) return NaN;
    return num === 0 ? 0 : num;
  }

  return parseChileanNumber(trimmed);
}

export function processChileanInputChange(
  rawInput: string,
  options?: ChileanInputOptions
): ChileanInputResolution {
  const decimals = options?.decimals ?? 0;
  const allowNegative = options?.allowNegative ?? false;
  const commaCount = (rawInput.match(/,/g) || []).length;

  // Cuando decimals === 0, sanitizeChileanDraft nunca emite ',', por lo que
  // cualquier ',' en rawInput proviene de pegado/autocompletado sin importar la longitud previa.
  const looksLikeCurrencyPaste =
    /[$()a-zA-Z]/.test(rawInput) ||
    (decimals === 0 && rawInput.includes(',')) ||
    commaCount > 1;

  if (looksLikeCurrencyPaste) {
    const parsedPaste = parseChileanNumber(rawInput);
    if (Number.isFinite(parsedPaste)) {
      let adjusted = parsedPaste;
      if (!allowNegative && adjusted < 0) adjusted = Math.abs(adjusted);
      adjusted = clampAndRoundChilean(adjusted, decimals, options?.min, options?.max);
      return {
        draft: formatChileanNumber(adjusted, decimals),
        value: adjusted,
        mode: 'paste',
      };
    }
  }

  const sanitized = sanitizeChileanDraft(rawInput, decimals, allowNegative);
  const trimmed = sanitized.trim();
  if (trimmed === '' || trimmed === '-') {
    return { draft: sanitized, value: null, mode: 'empty' };
  }

  const parsed = parseChileanInputDraft(trimmed, decimals);
  return {
    draft: sanitized,
    value: Number.isFinite(parsed) ? parsed : null,
    mode: 'sanitize',
  };
}

export function processChileanInputPaste(
  pastedText: string,
  prevDraft: string,
  selectionStart: number | null,
  selectionEnd: number | null,
  options?: ChileanInputOptions
): ChileanInputResolution | null {
  const decimals = options?.decimals ?? 0;
  const allowNegative = options?.allowNegative ?? false;
  const selStart = Math.max(0, Math.min(prevDraft.length, selectionStart ?? 0));
  const selEnd = Math.max(selStart, Math.min(prevDraft.length, selectionEnd ?? prevDraft.length));
  const isFullReplace = prevDraft.length === 0 || (selStart === 0 && selEnd >= prevDraft.length);
  const combinedRaw = prevDraft.slice(0, selStart) + pastedText + prevDraft.slice(selEnd);

  const commaCount = (pastedText.match(/,/g) || []).length;
  const hasCurrencyOrLetters = /[$()a-zA-Z]/.test(pastedText);
  const prevCommaIndex = prevDraft.indexOf(',');
  const selectionCoversPrevComma =
    prevCommaIndex !== -1 && selStart <= prevCommaIndex && selEnd > prevCommaIndex;
  const isPartialFormattedDecimalPaste =
    pastedText.includes(',') && prevCommaIndex !== -1 && !selectionCoversPrevComma;
  const isFormattedPaste =
    hasCurrencyOrLetters ||
    (decimals === 0 && pastedText.includes(',')) ||
    commaCount > 1 ||
    isPartialFormattedDecimalPaste;

  if (isFormattedPaste) {
    let parsed = NaN;
    if (isFullReplace || hasCurrencyOrLetters || isPartialFormattedDecimalPaste) {
      parsed = parseChileanNumber(pastedText);
    } else {
      parsed = parseChileanNumber(combinedRaw);
      if (!Number.isFinite(parsed)) {
        parsed = parseChileanNumber(pastedText);
      }
    }
    if (!Number.isFinite(parsed)) return null;
    let adjusted = parsed;
    if (!allowNegative && adjusted < 0) adjusted = Math.abs(adjusted);
    adjusted = clampAndRoundChilean(adjusted, decimals, options?.min, options?.max);
    return {
      draft: formatChileanNumber(adjusted, decimals),
      value: adjusted,
      mode: 'paste',
    };
  }

  if (isFullReplace) {
    if (pastedText.trim() === '') {
      return { draft: '', value: null, mode: 'empty' };
    }
    const parsed = parseChileanNumber(pastedText);
    if (!Number.isFinite(parsed)) return null;
    let adjusted = parsed;
    if (!allowNegative && adjusted < 0) adjusted = Math.abs(adjusted);
    adjusted = clampAndRoundChilean(adjusted, decimals, options?.min, options?.max);
    return {
      draft: formatChileanNumber(adjusted, decimals),
      value: adjusted,
      mode: 'paste',
    };
  }

  return processChileanInputChange(combinedRaw, options);
}

export interface CurrencyRates {
  uf?: number | null;
  usd?: number | null;
}

function resolveEffectiveRate(currency: QuoteCurrency, rates?: CurrencyRates | number): number {
  if (typeof rates === 'number') {
    if (currency === 'UF') return Number.isFinite(rates) && rates > 1 ? rates : DEFAULT_UF_RATE_CLP;
    if (currency === 'USD') return Number.isFinite(rates) && rates > 1 ? rates : DEFAULT_USD_RATE_CLP;
    return 1;
  }
  if (currency === 'UF') {
    return rates?.uf && Number.isFinite(rates.uf) && rates.uf > 1 ? rates.uf : DEFAULT_UF_RATE_CLP;
  }
  if (currency === 'USD') {
    return rates?.usd && Number.isFinite(rates.usd) && rates.usd > 1 ? rates.usd : DEFAULT_USD_RATE_CLP;
  }
  return 1;
}

/**
 * Convierte un monto en CLP hacia 'CLP', 'UF' o 'USD' con tasas configuradas o por defecto.
 */
export function convertCurrency(
  montoClp: number,
  targetCurrency: QuoteCurrency,
  rates?: CurrencyRates | number
): number {
  const raw = Number(montoClp);
  const clp = Number.isFinite(raw) && raw !== 0 ? raw : 0;
  if (targetCurrency === 'CLP') return Math.round(clp);
  const rate = resolveEffectiveRate(targetCurrency, rates);
  return clp / rate;
}

/**
 * Convierte un monto en 'CLP', 'UF' o 'USD' hacia pesos chilenos (CLP).
 */
export function convertToClp(
  monto: number,
  sourceCurrency: QuoteCurrency,
  rates?: CurrencyRates | number
): number {
  const raw = Number(monto);
  const val = Number.isFinite(raw) && raw !== 0 ? raw : 0;
  if (sourceCurrency === 'CLP') return Math.round(val);
  const rate = resolveEffectiveRate(sourceCurrency, rates);
  return Math.round(val * rate);
}

/**
 * Formatea un monto CLP en la moneda objetivo ('CLP' | 'UF' | 'USD') usando tasas seguras.
 * Nunca divide UF/USD por 1 cuando `rates` no fue informado.
 */
export function formatMoney(
  amountClp: number,
  currency: QuoteCurrency = 'CLP',
  rates?: CurrencyRates | number
): string {
  const raw = Number(amountClp);
  const safeClp = Number.isFinite(raw) && raw !== 0 ? raw : 0;
  if (currency === 'UF') {
    const uf = convertCurrency(safeClp, 'UF', rates);
    return `UF ${uf.toLocaleString('es-CL', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  if (currency === 'USD') {
    const usd = convertCurrency(safeClp, 'USD', rates);
    return `US$ ${usd.toLocaleString('es-CL', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  return new Intl.NumberFormat('es-CL', {
    style: 'currency',
    currency: 'CLP',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.round(safeClp));
}

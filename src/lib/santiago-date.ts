/**
 * Canonical date/time helpers for Chile (America/Santiago).
 * Pure isomorphic TypeScript with zero external/Next/React/Node-only imports.
 */

export const SANTIAGO_TIMEZONE = 'America/Santiago';

export interface SantiagoDateParts {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
}

const DATE_PARTS_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: SANTIAGO_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const DATETIME_PARTS_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: SANTIAGO_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

const DISPLAY_DATE_SHORT_FORMATTER = new Intl.DateTimeFormat('es-CL', {
  timeZone: SANTIAGO_TIMEZONE,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

const DISPLAY_DATE_LONG_FORMATTER = new Intl.DateTimeFormat('es-CL', {
  timeZone: SANTIAGO_TIMEZONE,
  day: '2-digit',
  month: 'long',
  year: 'numeric',
});

const DATE_ONLY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const NAIVE_DATETIME_RE =
  /^(\d{4})-(\d{2})-(\d{2})[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/;
const HAS_TZ_RE = /(?:Z|[+-]\d{2}(?::?\d{2})?)$/i;

function extractParts(
  formatter: Intl.DateTimeFormat,
  date: Date
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const part of formatter.formatToParts(date)) {
    if (part.type !== 'literal') {
      out[part.type] = Number(part.value);
    }
  }
  return out;
}

/**
 * Parses a date-only string ('YYYY-MM-DD') or naive datetime without timezone shift.
 * Never calls `new Date('YYYY-MM-DD')` (which interprets as UTC midnight).
 */
export function parseDateOnlySafe(dateStr: string): SantiagoDateParts {
  if (!dateStr) return { year: 0, month: 0, day: 0 };
  const clean = String(dateStr).trim().split('T')[0].split(' ')[0];
  const m = clean.match(DATE_ONLY_RE);
  if (!m) return { year: 0, month: 0, day: 0 };
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (!year || month < 1 || month > 12 || day < 1 || day > 31) {
    return { year: 0, month: 0, day: 0 };
  }
  const check = new Date(Date.UTC(year, month - 1, day));
  check.setUTCFullYear(year);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return { year: 0, month: 0, day: 0 };
  }
  return { year, month, day };
}

/**
 * Extracts calendar { year, month, day } in America/Santiago:
 * - Date / number / ISO instant with 'Z' or '±HH(:MM)' -> converted to America/Santiago.
 * - Date-only 'YYYY-MM-DD' or naive datetime (no TZ suffix) -> literal calendar date.
 */
export function getSantiagoDateParts(
  input: Date | string | number = new Date()
): SantiagoDateParts {
  if (input === null || input === undefined) {
    return { year: 0, month: 0, day: 0 };
  }
  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed) return { year: 0, month: 0, day: 0 };
    if (
      DATE_ONLY_RE.test(trimmed) ||
      (NAIVE_DATETIME_RE.test(trimmed) && !HAS_TZ_RE.test(trimmed))
    ) {
      return parseDateOnlySafe(trimmed);
    }
    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) {
      return parseDateOnlySafe(trimmed);
    }
    const p = extractParts(DATE_PARTS_FORMATTER, parsed);
    return { year: p.year || 0, month: p.month || 0, day: p.day || 0 };
  }

  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return { year: 0, month: 0, day: 0 };
  const p = extractParts(DATE_PARTS_FORMATTER, d);
  return { year: p.year || 0, month: p.month || 0, day: p.day || 0 };
}

/** Returns 'YYYY-MM-DD' in America/Santiago (or '' if invalid). */
export function getSantiagoDateString(
  input: Date | string | number = new Date()
): string {
  const { year, month, day } = getSantiagoDateParts(input);
  if (!year || !month || !day) return '';
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function getSantiagoYear(d: Date = new Date()): number {
  return getSantiagoDateParts(d).year;
}

export function getSantiagoMonth(d: Date = new Date()): number {
  return getSantiagoDateParts(d).month; // 1..12
}

/**
 * Exact calendar-day difference (target - from) in America/Santiago,
 * using Date.UTC on calendar parts so DST 23h/25h transitions never skew day counts.
 */
export function diffSantiagoDays(
  targetInput: Date | string | number,
  fromInput: Date | string | number = new Date()
): number | null {
  const t = getSantiagoDateParts(targetInput);
  const f = getSantiagoDateParts(fromInput);
  if (!t.year || !t.month || !t.day || !f.year || !f.month || !f.day) return null;
  const targetUtc = Date.UTC(t.year, t.month - 1, t.day);
  const fromUtc = Date.UTC(f.year, f.month - 1, f.day);
  return Math.round((targetUtc - fromUtc) / 86_400_000);
}

function formatIsoDate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Computes the exact first UTC epoch millisecond whose calendar date in
 * America/Santiago is (year, month, day).
 * Handles DST fall-back (25h days) and spring-forward (23h days where 00:00..00:59
 * does not exist, e.g. 2026-09-06 starts at 01:00 GMT-3 = 04:00:00.000Z).
 */
export function santiagoDayStartUtcMs(
  year: number,
  month: number, // 1..12
  day: number
): number {
  const targetStr = formatIsoDate(year, month, day);
  const targetMidnightAsUtc = Date.UTC(year, month - 1, day, 0, 0, 0, 0);
  let candidate = targetMidnightAsUtc;
  for (let i = 0; i < 2; i++) {
    const p = extractParts(DATETIME_PARTS_FORMATTER, new Date(candidate));
    const observedAsUtc = Date.UTC(
      p.year,
      p.month - 1,
      p.day,
      p.hour % 24,
      p.minute,
      p.second
    );
    const delta = targetMidnightAsUtc - observedAsUtc;
    if (delta === 0) break;
    candidate += delta;
  }

  if (
    getSantiagoDateString(candidate) === targetStr &&
    getSantiagoDateString(candidate - 1) !== targetStr
  ) {
    return candidate;
  }

  const noonMs = Date.UTC(year, month - 1, day, 12, 0, 0, 0);
  const targetDayUtc = Date.UTC(year, month - 1, day);
  let lo = noonMs - 16 * 3_600_000;
  let hi = noonMs;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    const p = getSantiagoDateParts(mid);
    const midDayUtc = Date.UTC(p.year, p.month - 1, p.day);
    if (midDayUtc >= targetDayUtc) {
      hi = mid;
    } else {
      lo = mid + 1;
    }
  }
  return lo;
}

/**
 * Converts a wall-clock date/time in America/Santiago to UTC epoch ms (DST-safe).
 * If the requested wall-clock falls inside a spring-forward DST gap, advances past
 * the gap rather than stepping back into the previous calendar day.
 */
export function santiagoWallClockToUtcMs(
  year: number,
  month: number, // 1..12
  day: number,
  hour = 0,
  minute = 0,
  second = 0,
  ms = 0
): number {
  const targetAsUtc = Date.UTC(year, month - 1, day, hour, minute, second);
  let candidate = targetAsUtc;
  for (let i = 0; i < 2; i++) {
    const p = extractParts(DATETIME_PARTS_FORMATTER, new Date(candidate));
    const observedAsUtc = Date.UTC(
      p.year,
      p.month - 1,
      p.day,
      p.hour % 24,
      p.minute,
      p.second
    );
    const delta = targetAsUtc - observedAsUtc;
    if (delta === 0) break;
    candidate += delta;
  }

  const check = extractParts(DATETIME_PARTS_FORMATTER, new Date(candidate));
  const checkHour = check.hour % 24;
  if (
    check.year !== year ||
    check.month !== month ||
    check.day !== day ||
    checkHour !== hour ||
    check.minute !== minute ||
    check.second !== second
  ) {
    const dayStart = santiagoDayStartUtcMs(year, month, day);
    const shifted = candidate + 3_600_000;
    const shiftedParts = getSantiagoDateParts(shifted);
    if (
      shifted >= dayStart &&
      shiftedParts.year === year &&
      shiftedParts.month === month &&
      shiftedParts.day === day
    ) {
      candidate = shifted;
    } else {
      candidate = dayStart;
    }
  }

  return candidate + ms;
}

/**
 * Returns the exact UTC ISO string for 00:00:00.000 on the 1st of next month
 * in America/Santiago (e.g., 2026-11-30T21:58-03:00 -> 2026-12-01T03:00:00.000Z).
 */
export function getNextSantiagoMonthStartIso(now: Date = new Date()): string {
  const { year, month } = getSantiagoDateParts(now);
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  return new Date(santiagoDayStartUtcMs(nextYear, nextMonth, 1)).toISOString();
}

/**
 * Converts a 'YYYY-MM-DD' filter date into exact UTC start/end ISO bounds
 * for that Chilean calendar day ([startOfDay(D), startOfDay(D + 1) - 1]),
 * accurately spanning 25h on fall-back days and 23h on spring-forward days.
 */
export function santiagoDayRangeUtc(
  dateStr: string
): { startIso: string; endIso: string; startMs: number; endMs: number } | null {
  const { year, month, day } = parseDateOnlySafe(dateStr);
  if (!year || !month || !day) return null;
  const nextDate = new Date(Date.UTC(year, month - 1, day + 1));
  if (year < 100) {
    nextDate.setUTCFullYear(year + (month === 12 && day === 31 ? 1 : 0));
  }
  const startMs = santiagoDayStartUtcMs(year, month, day);
  const nextStartMs = santiagoDayStartUtcMs(
    nextDate.getUTCFullYear(),
    nextDate.getUTCMonth() + 1,
    nextDate.getUTCDate()
  );
  const endMs = nextStartMs - 1;
  return {
    startMs,
    endMs,
    startIso: new Date(startMs).toISOString(),
    endIso: new Date(endMs).toISOString(),
  };
}

/** Checks whether two instants/dates fall in the same America/Santiago calendar year & month. */
export function isSameSantiagoMonth(
  a: Date | string | number,
  b: Date | string | number = new Date()
): boolean {
  const pa = getSantiagoDateParts(a);
  const pb = getSantiagoDateParts(b);
  return pa.year > 0 && pa.year === pb.year && pa.month === pb.month;
}

/** Formats a Date/timestamp/date-string in 'es-CL' pinned to America/Santiago. */
export function formatSantiagoLocaleDate(
  input: Date | string | number = new Date(),
  style: 'short' | 'long-month' = 'short'
): string {
  if (input === null || input === undefined) return 'Fecha inválida';
  if (typeof input === 'string' && DATE_ONLY_RE.test(input.trim())) {
    const { year, month, day } = parseDateOnlySafe(input);
    if (!year || !month || !day) return 'Fecha inválida';
    const noonUtc = new Date(Date.UTC(year, month - 1, day, 15, 0, 0));
    return (
      style === 'long-month'
        ? DISPLAY_DATE_LONG_FORMATTER
        : DISPLAY_DATE_SHORT_FORMATTER
    ).format(noonUtc);
  }
  if (typeof input === 'string' && !input.trim()) return 'Fecha inválida';
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return 'Fecha inválida';
  return (
    style === 'long-month'
      ? DISPLAY_DATE_LONG_FORMATTER
      : DISPLAY_DATE_SHORT_FORMATTER
  ).format(d);
}

export function formatSantiagoLocaleDateTime(
  input: Date | string | number,
  options: Intl.DateTimeFormatOptions = {
    dateStyle: 'short',
    timeStyle: 'short',
  }
): string {
  if (input === null || input === undefined) return 'Fecha inválida';
  if (typeof input === 'string' && !input.trim()) return 'Fecha inválida';
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return 'Fecha inválida';
  return new Intl.DateTimeFormat('es-CL', {
    ...options,
    timeZone: SANTIAGO_TIMEZONE,
  }).format(d);
}

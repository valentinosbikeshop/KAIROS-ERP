import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const srcRootUrl = pathToFileURL(path.resolve('src')).href;

const loaderSource = `
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const SRC_ROOT = ${JSON.stringify(srcRootUrl)};

function tryResolveTs(baseUrl) {
  const candidates = [
    baseUrl,
    baseUrl + '.ts',
    baseUrl + '.tsx',
    baseUrl + '/index.ts',
    baseUrl + '/index.tsx',
  ];
  for (const candidate of candidates) {
    try {
      const p = fileURLToPath(candidate);
      if (fs.existsSync(p) && fs.statSync(p).isFile()) {
        return candidate;
      }
    } catch {
      // ignore invalid file urls
    }
  }
  return baseUrl;
}

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('@/')) {
    const target = tryResolveTs(SRC_ROOT + '/' + specifier.slice(2));
    return nextResolve(target, context);
  }
  if (
    (specifier.startsWith('./') || specifier.startsWith('../')) &&
    context.parentURL?.startsWith('file://')
  ) {
    const target = tryResolveTs(new URL(specifier, context.parentURL).href);
    return nextResolve(target, context);
  }
  if (specifier === 'next/server') {
    try {
      return await nextResolve(specifier, context);
    } catch {
      return nextResolve('next/server.js', context);
    }
  }
  return nextResolve(specifier, context);
}
`;

register(`data:text/javascript,${encodeURIComponent(loaderSource)}`, import.meta.url);

const {
  parseChileanNumber,
  parseChileanNumberOrZero,
  formatChileanNumber,
  formatPercentageCL,
  clampAndRoundChilean,
  sanitizeChileanDraft,
  parseChileanInputDraft,
  processChileanInputChange,
  processChileanInputPaste,
} = await import('../../src/lib/chilean-number.ts');

const {
  DEFAULT_UF_RATE_CLP,
  DEFAULT_USD_RATE_CLP,
} = await import('../../src/lib/constants.ts');

const {
  formatPercentage,
  formatCLP,
  calculateFinancials,
  calculateFinancialsFromMargin,
  calculateGananciaFromTotal,
} = await import('../../src/lib/utils.ts');

const {
  formatMoney,
  extractIvaFromGross,
  computeItemFinancials,
  computeProjectFinancials,
  convertCurrency,
  convertToClp,
} = await import('../../src/lib/finance-core.ts');

const {
  getDailyFxRates,
  resetFxCacheForTests,
} = await import('../../src/lib/fx-rates.ts');

const { GET: getFxRoute } = await import('../../src/app/api/fx/route.ts');
const { NextRequest } = await import('next/server.js');

describe('M1 — Chilean Number Parsing & Formatting', () => {
  it('parses Chilean thousands, comma decimals, currency prefixes, and negatives accurately', () => {
    assert.equal(parseChileanNumber('-150.000'), -150000);
    assert.equal(parseChileanNumber('1.250.000,50'), 1250000.5);
    assert.equal(parseChileanNumber('$ 929.500'), 929500);
    assert.equal(parseChileanNumber('US$ 1.234,56'), 1234.56);
    assert.equal(parseChileanNumber('UF 41.426,11'), 41426.11);
    assert.equal(parseChileanNumber('41.426,11'), 41426.11);
    assert.equal(parseChileanNumber('15,25'), 15.25);
    assert.equal(parseChileanNumber('15,25%'), 15.25);
    assert.equal(parseChileanNumber('1234.56'), 1234.56);
    assert.equal(parseChileanNumber('0.500'), 0.5);
    assert.equal(parseChileanNumber('0.19'), 0.19);
    assert.equal(parseChileanNumber('1.234'), 1234);
    assert.equal(parseChileanNumber('(500.000)'), -500000);
    assert.equal(parseChileanNumber('-1.250,50'), -1250.5);
    assert.equal(parseChileanNumber(41426.11), 41426.11);

    assert.ok(Number.isNaN(parseChileanNumber('')));
    assert.ok(Number.isNaN(parseChileanNumber('   ')));
    assert.ok(Number.isNaN(parseChileanNumber('abc')));
    assert.ok(Number.isNaN(parseChileanNumber(null)));
    assert.ok(Number.isNaN(parseChileanNumber(undefined)));
    assert.ok(Number.isNaN(parseChileanNumber(Number.NaN)));

    assert.equal(parseChileanNumberOrZero(''), 0);
    assert.equal(parseChileanNumberOrZero('abc'), 0);
    assert.equal(parseChileanNumberOrZero('($ 45.000)'), -45000);
  });

  it('formats numbers and percentages in es-CL locale', () => {
    assert.equal(formatChileanNumber(1250000.5, 2), '1.250.000,50');
    assert.equal(formatChileanNumber(41426.11, 2), '41.426,11');
    assert.equal(formatChileanNumber(-150000, 0), '-150.000');
    assert.equal(formatPercentageCL(15.25, 1), '15,3%');
    assert.equal(formatPercentageCL(15.25, 2), '15,25%');
    assert.equal(formatPercentage(15.3), '15,3%');
    assert.ok(!formatPercentage(15.3).includes('.'));
  });

  it('rejects malformed multi-dot, multi-comma, mixed-separator, and non-finite inputs as NaN', () => {
    const malformedInputs = [
      '1.23.4',
      '1.234.56',
      '1234.567.890',
      '1..000',
      '1.23,45',
      '1.234,56,78',
      '1,23.45',
      '1,2,3',
      '1,,2',
      '1.23.456,78',
      '12-34',
      '$.',
      'UF ,',
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
    ];

    for (const raw of malformedInputs) {
      assert.ok(
        Number.isNaN(parseChileanNumber(raw)),
        `Expected NaN for malformed input: ${String(raw)}`
      );
      assert.equal(parseChileanNumberOrZero(raw), 0);
    }

    assert.ok(Object.is(parseChileanNumber('-0'), 0));
    assert.ok(Object.is(parseChileanNumber(-0), 0));
  });

  it('handles processChileanInputPaste full and selection-range replacements without corrupting decimals or thousands', () => {
    // Full selection replacement of '100.000' with '500,00' (integer CLP mode)
    const pasteInt = processChileanInputPaste('500,00', '100.000', 0, 7, { decimals: 0 });
    assert.deepEqual(pasteInt, { draft: '500', value: 500, mode: 'paste' });

    // Full selection replacement of '100.000' with '500,00' (2-decimal UF/USD mode)
    const pasteDec = processChileanInputPaste('500,00', '100.000', 0, 7, { decimals: 2 });
    assert.deepEqual(pasteDec, { draft: '500,00', value: 500, mode: 'paste' });

    // Full selection replacement with Chilean formatted currency & decimals
    const pasteCurrency = processChileanInputPaste('$ 1.500.000', '100.000', 0, 7, { decimals: 0 });
    assert.deepEqual(pasteCurrency, { draft: '1.500.000', value: 1500000, mode: 'paste' });

    const pasteUf = processChileanInputPaste('UF 1.250,75', '100,00', 0, 6, { decimals: 2 });
    assert.deepEqual(pasteUf, { draft: '1.250,75', value: 1250.75, mode: 'paste' });

    // Partial selection-range replacement: replace '100' in '100.000' with '500' -> '500.000'
    const partialPrefix = processChileanInputPaste('500', '100.000', 0, 3, { decimals: 0 });
    assert.deepEqual(partialPrefix, { draft: '500.000', value: 500000, mode: 'sanitize' });

    // Partial selection-range replacement: replace ',00' in '100,00' with ',75' -> 100.75
    const partialDecimal = processChileanInputPaste(',75', '100,00', 3, 6, { decimals: 2 });
    assert.deepEqual(partialDecimal, { draft: '100,75', value: 100.75, mode: 'sanitize' });

    // Partial formatted decimal paste over integer portion does NOT merge trailing ',11' onto ',56'
    const partialFormattedDecimal = processChileanInputPaste(
      '1.234,56',
      '41.426,11',
      0,
      6,
      { decimals: 2 }
    );
    assert.deepEqual(partialFormattedDecimal, {
      draft: '1.234,56',
      value: 1234.56,
      mode: 'paste',
    });

    const partialFormattedNoDots = processChileanInputPaste(
      '500,25',
      '41.426,11',
      0,
      6,
      { decimals: 2 }
    );
    assert.deepEqual(partialFormattedNoDots, {
      draft: '500,25',
      value: 500.25,
      mode: 'paste',
    });

    // Invalid non-numeric paste preserves existing draft by returning null
    assert.equal(processChileanInputPaste('abc', '100.000', 0, 7, { decimals: 0 }), null);

    // Empty/whitespace full-selection paste clears input cleanly
    assert.deepEqual(processChileanInputPaste('   ', '100.000', 0, 7, { decimals: 0 }), {
      draft: '',
      value: null,
      mode: 'empty',
    });

    // Respects allowNegative and max bounds on paste
    const clampedPaste = processChileanInputPaste('-2.500', '100', 0, 3, {
      decimals: 0,
      allowNegative: false,
      max: 1000,
    });
    assert.deepEqual(clampedPaste, { draft: '1.000', value: 1000, mode: 'paste' });
  });

  it('prevents silent mis-scaling on backspace draft edges such as 150.00 in integer mode', () => {
    // Backspacing '150.000' -> '150.00' must stay 15000, never silently shrink to 150
    assert.equal(parseChileanInputDraft('150.00', 0), 15000);
    assert.equal(parseChileanInputDraft('1.500.00', 0), 150000);
    assert.equal(parseChileanInputDraft('150.', 0), 150);
    assert.equal(parseChileanInputDraft('-150.00', 0), -15000);

    // Process input change during live typing/backspace preserves draft and parsed numeric value
    const changeBackspace = processChileanInputChange('150.00', { decimals: 0 });
    assert.deepEqual(changeBackspace, { draft: '150.00', value: 15000, mode: 'sanitize' });

    // In 2-decimal mode, comma decimal editing does not mis-scale
    assert.equal(parseChileanInputDraft('41.426,1', 2), 41426.1);
    assert.equal(parseChileanInputDraft('150,0', 2), 150);

    // Backspacing integer digits in >= 1.000 decimal drafts (e.g. UF '41.426,11' -> '41.42,11')
    // treats '.' before ',' as thousands separator without relaxing strict parseChileanNumber
    assert.equal(parseChileanInputDraft('41.42,11', 2), 4142.11);
    assert.equal(parseChileanInputDraft('1.03,91', 2), 103.91);
    assert.equal(parseChileanInputDraft('1.25,5', 1), 125.5);
    assert.equal(parseChileanInputDraft('41.426,', 2), 41426);
    assert.equal(parseChileanInputDraft('-41.42,11', 2), -4142.11);
    assert.ok(Number.isNaN(parseChileanInputDraft('.,', 2)));
    assert.ok(Number.isNaN(parseChileanNumber('1.23,45')));

    const decimalBackspaceChange = processChileanInputChange('41.42,11', { decimals: 2 });
    assert.deepEqual(decimalBackspaceChange, {
      draft: '41.42,11',
      value: 4142.11,
      mode: 'sanitize',
    });

    // Empty or lone minus drafts return NaN / empty mode
    assert.ok(Number.isNaN(parseChileanInputDraft('', 0)));
    assert.ok(Number.isNaN(parseChileanInputDraft('-', 0)));
    assert.deepEqual(processChileanInputChange('-', { decimals: 0, allowNegative: true }), {
      draft: '-',
      value: null,
      mode: 'empty',
    });

    // Sanitize & clamp helpers
    assert.equal(sanitizeChileanDraft('abc1.234,56,78', 2, false), '1.234,5678');
    assert.equal(clampAndRoundChilean(-5.678, 2, 0, 100), 0);
  });
});

describe('M1 — Finance Core Multi-Currency & SII F29 Integer CLP Integrity', () => {
  it('exposes updated Chilean default FX constants', () => {
    assert.equal(DEFAULT_UF_RATE_CLP, 41426.11);
    assert.equal(DEFAULT_USD_RATE_CLP, 1037.91);
  });

  it('formats CLP, UF, and USD strictly with es-CL separators', () => {
    assert.equal(formatMoney(929500, 'CLP'), '$929.500');
    assert.equal(formatCLP(929500), '$929.500');
    assert.equal(formatMoney(4142611, 'UF', 41426.11), 'UF 100,00');
    assert.equal(formatMoney(1037910, 'USD', 1037.91), 'US$ 1.000,00');
    assert.equal(formatMoney(1280736, 'USD', { usd: 1037.91 }), 'US$ 1.233,96');
    assert.ok(!formatMoney(1037910, 'USD', 1037.91).includes('1,000.00'));
  });

  it('guards formatMoney, formatChileanNumber, formatPercentageCL, and converters against Infinity, NaN, and invalid FX rates', () => {
    for (const nonFinite of [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NaN, -0]) {
      assert.equal(formatMoney(nonFinite, 'CLP'), '$0');
      assert.equal(formatMoney(nonFinite, 'UF', 41426.11), 'UF 0,00');
      assert.equal(formatMoney(nonFinite, 'USD', 1037.91), 'US$ 0,00');
      assert.equal(formatChileanNumber(nonFinite, 2), '0,00');
      assert.equal(formatPercentageCL(nonFinite, 1), '0,0%');
      assert.ok(Object.is(convertCurrency(nonFinite, 'UF', 41426.11), 0));
      assert.ok(Object.is(convertToClp(nonFinite, 'USD', 1037.91), 0));
    }

    // Invalid/non-finite FX rates safely fall back to DEFAULT_UF_RATE_CLP / DEFAULT_USD_RATE_CLP
    assert.equal(formatMoney(41426.11, 'UF', Number.POSITIVE_INFINITY), 'UF 1,00');
    assert.equal(formatMoney(41426.11, 'UF', { uf: Number.NaN }), 'UF 1,00');
    assert.equal(formatMoney(1037.91, 'USD', Number.NaN), 'US$ 1,00');
    assert.equal(formatMoney(1037.91, 'USD', { usd: 0 }), 'US$ 1,00');
  });

  it('preserves exact SII IVA 19% Math.round and integer CLP ledgers without drift', () => {
    // DUO PDF 1: $929.500 neto -> $1.106.105 total c/IVA
    const pdf1 = extractIvaFromGross(1106105);
    assert.deepEqual(pdf1, { net: 929500, iva: 176605 });

    // DUO PDF 6: $20.000 neto -> $23.800 total c/IVA
    const pdf6 = extractIvaFromGross(23800);
    assert.deepEqual(pdf6, { net: 20000, iva: 3800 });

    const itemFin = computeItemFinancials({
      cantidad: 2,
      costo: 119000.4,
      ganancia: 50000.4,
      tipo_doc_costo: 'factura',
      iva_incluido: true,
    });
    assert.equal(Number.isInteger(itemFin.costoBruto), true);
    assert.equal(Number.isInteger(itemFin.ivaCredito), true);
    assert.equal(Number.isInteger(itemFin.ventaNeta), true);
    assert.equal(Number.isInteger(itemFin.ivaDebito), true);
    assert.equal(Number.isInteger(itemFin.ventaTotal), true);
    assert.equal(itemFin.ventaNeta + itemFin.ivaDebito, itemFin.ventaTotal);

    const projectFin = computeProjectFinancials([
      {
        id: '1',
        cantidad: 1,
        costo: 119000,
        ganancia: 100000,
        tipo_doc_costo: 'factura',
        iva_incluido: true,
        approved: true,
      },
    ]);
    assert.equal(projectFin.facturacionNeta, 200000);
    assert.equal(projectFin.ivaDebito, 38000);
    assert.equal(projectFin.ivaCredito, 19000);
    assert.equal(projectFin.ivaNetoF29, 19000);
    assert.equal(projectFin.utilidadNeta, 100000);

    const utilsCalc = calculateFinancials(119000.4, 50000.4, 'factura', true, false);
    assert.equal(utilsCalc.costoNeto, 100000);
    assert.equal(utilsCalc.ivaCredito, 19000);
    assert.equal(utilsCalc.valorNeto, 150000);
    assert.equal(utilsCalc.ivaDebito, 28500);
    assert.equal(utilsCalc.valorTotal, 178500);

    const marginCalc = calculateFinancialsFromMargin(119000.2, 50, 'factura', true, false);
    assert.equal(marginCalc.valorTotal, 178500);

    const totalCalc = calculateGananciaFromTotal(119000, 178500.2, 'factura', true, false);
    assert.equal(totalCalc.ganancia, 50000);

    // Currency conversion round-trip stays integer CLP
    const usdVal = convertCurrency(1037910, 'USD', { usd: 1037.91 });
    assert.ok(Math.abs(usdVal - 1000) < 1e-9);
    assert.equal(convertToClp(usdVal, 'USD', { usd: 1037.91 }), 1037910);
  });
});

describe('M1 — Daily Live UF & USD FX Engine + /api/fx Route', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    resetFxCacheForTests();
  });

  afterEach(() => {
    resetFxCacheForTests();
    globalThis.fetch = originalFetch;
  });

  it('fetches primary mindicador.cl rates, caches within Santiago day, and refreshes on forceRefresh or day rollover', async () => {
    let calls = 0;
    const mockFetch = async (url) => {
      calls += 1;
      assert.equal(url, 'https://mindicador.cl/api');
      return new Response(
        JSON.stringify({
          fecha: '2026-11-28T21:00:00.000Z',
          uf: { valor: 41500.25 },
          dolar: { valor: 1042.5 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const day1 = new Date('2026-11-28T15:00:00-03:00');
    const first = await getDailyFxRates({ fetchImpl: mockFetch, now: day1 });
    assert.deepEqual(first, {
      ufClp: 41500.25,
      usdClp: 1042.5,
      date: '2026-11-28',
      source: 'mindicador',
      stale: false,
    });
    assert.equal(calls, 1);

    // Cached hit
    const cached = await getDailyFxRates({ fetchImpl: mockFetch, now: day1 });
    assert.equal(cached.ufClp, 41500.25);
    assert.equal(calls, 1);

    // Forced refresh hits network
    await getDailyFxRates({ fetchImpl: mockFetch, now: day1, forceRefresh: true });
    assert.equal(calls, 2);

    // Santiago date rollover invalidates cache
    const day2 = new Date('2026-11-29T09:00:00-03:00');
    await getDailyFxRates({ fetchImpl: mockFetch, now: day2 });
    assert.equal(calls, 3);
  });

  it('falls back to secondary endpoints when primary times out via AbortController', async () => {
    const mockFetch = async (url, init) => {
      if (url === 'https://mindicador.cl/api') {
        return new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('Aborted', 'AbortError'));
          });
        });
      }
      if (url === 'https://mindicador.cl/api/uf') {
        return new Response(
          JSON.stringify({ serie: [{ valor: 41499.9 }] }),
          { status: 200 }
        );
      }
      if (url === 'https://open.er-api.com/v6/latest/USD') {
        return new Response(
          JSON.stringify({ rates: { CLP: 1041.25 } }),
          { status: 200 }
        );
      }
      return new Response(null, { status: 503 });
    };

    const res = await getDailyFxRates({ fetchImpl: mockFetch, timeoutMs: 25 });
    assert.equal(res.source, 'fallback-secondary');
    assert.equal(res.stale, false);
    assert.equal(res.ufClp, 41499.9);
    assert.equal(res.usdClp, 1041.25);
  });

  it('falls back to stale memory cache and then default constants without throwing', async () => {
    // 1. Cold-start total failure -> default constants
    const failingFetch = async () => {
      throw new Error('Network unreachable');
    };
    const fallbackDefault = await getDailyFxRates({
      fetchImpl: failingFetch,
      now: new Date('2026-11-28T12:00:00-03:00'),
    });
    assert.equal(fallbackDefault.source, 'default');
    assert.equal(fallbackDefault.stale, true);
    assert.equal(fallbackDefault.ufClp, DEFAULT_UF_RATE_CLP);
    assert.equal(fallbackDefault.usdClp, DEFAULT_USD_RATE_CLP);

    // 2. Seed good value, then fail -> stale cache
    await getDailyFxRates({
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            fecha: '2026-11-28T15:00:00.000Z',
            uf: { valor: 41600.12 },
            dolar: { valor: 1050.75 },
          }),
          { status: 200 }
        ),
      now: new Date('2026-11-28T12:00:00-03:00'),
    });

    const staleCache = await getDailyFxRates({
      fetchImpl: failingFetch,
      forceRefresh: true,
      now: new Date('2026-11-28T13:00:00-03:00'),
    });
    assert.equal(staleCache.source, 'cache');
    assert.equal(staleCache.stale, true);
    assert.equal(staleCache.ufClp, 41600.12);
    assert.equal(staleCache.usdClp, 1050.75);
  });

  it('GET /api/fx returns HTTP 200 JSON even when external network fails', async () => {
    globalThis.fetch = async () => {
      throw new Error('Simulated offline');
    };

    const req = new NextRequest('http://localhost:3000/api/fx?refresh=1');
    const response = await getFxRoute(req);
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.ufClp, DEFAULT_UF_RATE_CLP);
    assert.equal(body.usdClp, DEFAULT_USD_RATE_CLP);
    assert.equal(body.source, 'default');
    assert.equal(body.stale, true);
    assert.match(body.date, /^\d{4}-\d{2}-\d{2}$/);
  });

  it('rejects malformed or out-of-range mindicador.cl payloads, expires cache after 3h TTL, and formats fallback defaults in es-CL', async () => {
    let fetchCount = 0;
    const mockMalformedThenValid = async (url) => {
      fetchCount += 1;
      if (fetchCount <= 4) {
        // Primary & all secondary return invalid/out-of-range payloads on first attempt
        return new Response(
          JSON.stringify({
            fecha: '2026-11-29T12:00:00.000Z',
            uf: { valor: 0 },
            dolar: { valor: -10 },
            serie: [{ valor: 50 }],
            rates: { CLP: 'NaN' },
          }),
          { status: 200 }
        );
      }
      if (url === 'https://mindicador.cl/api') {
        return new Response(
          JSON.stringify({
            fecha: '2026-11-29T13:00:00.000Z',
            uf: { valor: 41450.33 },
            dolar: { valor: 1039.45 },
          }),
          { status: 200 }
        );
      }
      return new Response(null, { status: 500 });
    };

    const t0 = new Date('2026-11-29T09:00:00-03:00');
    const defaulted = await getDailyFxRates({ fetchImpl: mockMalformedThenValid, now: t0 });
    assert.equal(defaulted.source, 'default');
    assert.equal(defaulted.stale, true);
    assert.equal(defaulted.ufClp, 41426.11);
    assert.equal(defaulted.usdClp, 1037.91);
    assert.equal(formatChileanNumber(defaulted.ufClp, 2), '41.426,11');
    assert.equal(formatChileanNumber(defaulted.usdClp, 2), '1.037,91');

    // Next call gets valid mindicador.cl payload and caches it for < 3 hours
    const t1 = new Date('2026-11-29T10:00:00-03:00');
    const live = await getDailyFxRates({ fetchImpl: mockMalformedThenValid, now: t1 });
    assert.equal(live.source, 'mindicador');
    assert.equal(live.ufClp, 41450.33);
    const countAfterLive = fetchCount;

    const withinTtl = await getDailyFxRates({
      fetchImpl: mockMalformedThenValid,
      now: new Date('2026-11-29T12:30:00-03:00'),
    });
    assert.equal(withinTtl.ufClp, 41450.33);
    assert.equal(fetchCount, countAfterLive);

    // After 3-hour TTL within the same Santiago day, cache expires and re-fetches
    const afterTtl = await getDailyFxRates({
      fetchImpl: mockMalformedThenValid,
      now: new Date('2026-11-29T13:05:00-03:00'),
    });
    assert.equal(afterTtl.source, 'mindicador');
    assert.equal(fetchCount, countAfterLive + 1);
  });
});

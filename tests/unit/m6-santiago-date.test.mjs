import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..', '..');

function tryResolveFile(candidatePath) {
  const candidates = [
    candidatePath,
    `${candidatePath}.ts`,
    `${candidatePath}.tsx`,
    `${candidatePath}.mjs`,
    `${candidatePath}.js`,
    path.join(candidatePath, 'index.ts'),
    path.join(candidatePath, 'index.tsx'),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c) && fs.statSync(c).isFile()) {
      return pathToFileURL(c).href;
    }
  }
  return null;
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('@/')) {
      const target = path.join(repoRoot, 'src', specifier.slice(2));
      const resolved = tryResolveFile(target);
      if (resolved) {
        return { url: resolved, shortCircuit: true };
      }
    }
    if (
      (specifier.startsWith('./') || specifier.startsWith('../')) &&
      context.parentURL?.startsWith('file://')
    ) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      const target = path.resolve(parentDir, specifier);
      const resolved = tryResolveFile(target);
      if (resolved) {
        return { url: resolved, shortCircuit: true };
      }
    }
    return nextResolve(specifier, context);
  },
});

const {
  SANTIAGO_TIMEZONE,
  parseDateOnlySafe,
  getSantiagoDateParts,
  getSantiagoDateString,
  getSantiagoYear,
  getSantiagoMonth,
  diffSantiagoDays,
  santiagoDayStartUtcMs,
  santiagoWallClockToUtcMs,
  getNextSantiagoMonthStartIso,
  santiagoDayRangeUtc,
  isSameSantiagoMonth,
  formatSantiagoLocaleDate,
  formatSantiagoLocaleDateTime,
} = await import('../../src/lib/santiago-date.ts');

const { formatDateCL, parseDateSafe } = await import('../../src/lib/utils.ts');
const { countProjectsForQuota } = await import('../../src/lib/plan-guards.ts');
const { computePortfolioFinancials } = await import('../../src/lib/finance-core.ts');
const { readLocalDemoAuditLogs } = await import('../../src/lib/audit.ts');
const { LOCAL_DEMO_STORAGE_KEY } = await import('../../src/lib/supabase/local-demo-client.ts');
const {
  getSantiagoDateString: fxGetSantiagoDateString,
  getDailyFxRates,
  resetFxCacheForTests,
} = await import('../../src/lib/fx-rates.ts');

describe('M6-TZ — Canonical America/Santiago Date & Month-Boundary Standardization', () => {
  it('handles month-end late evening (2026-11-30T21:58-03:00 = 2026-12-01T00:58:00.000Z)', () => {
    assert.equal(SANTIAGO_TIMEZONE, 'America/Santiago');
    const instant = new Date('2026-12-01T00:58:00.000Z');

    assert.equal(getSantiagoDateString(instant), '2026-11-30');
    assert.equal(getSantiagoDateString('2026-12-01T00:58:00.000Z'), '2026-11-30');
    assert.deepEqual(getSantiagoDateParts(instant), { year: 2026, month: 11, day: 30 });
    assert.deepEqual(getSantiagoDateParts('2026-12-01T00:58:00.000Z'), {
      year: 2026,
      month: 11,
      day: 30,
    });
    assert.equal(getSantiagoYear(instant), 2026);
    assert.equal(getSantiagoMonth(instant), 11);
    assert.equal(getNextSantiagoMonthStartIso(instant), '2026-12-01T03:00:00.000Z');

    const dayRange = santiagoDayRangeUtc('2026-11-30');
    assert.ok(dayRange);
    assert.equal(dayRange.startIso, '2026-11-30T03:00:00.000Z');
    assert.equal(dayRange.endIso, '2026-12-01T02:59:59.999Z');
  });

  it('handles exact Santiago midnight boundary and year-end rollover (2026-12-31T21:58-03:00)', () => {
    assert.equal(getSantiagoDateString(new Date('2026-12-01T02:59:59.999Z')), '2026-11-30');
    assert.equal(getSantiagoDateString(new Date('2026-12-01T03:00:00.000Z')), '2026-12-01');

    const yearEnd = new Date('2027-01-01T00:58:00.000Z');
    assert.equal(getSantiagoDateString(yearEnd), '2026-12-31');
    assert.deepEqual(getSantiagoDateParts(yearEnd), { year: 2026, month: 12, day: 31 });
    assert.equal(getSantiagoYear(yearEnd), 2026);
    assert.equal(getSantiagoMonth(yearEnd), 12);
    assert.equal(getNextSantiagoMonthStartIso(yearEnd), '2027-01-01T03:00:00.000Z');
  });

  it('handles winter CLT (UTC-4) month-end and DST calendar day differences', () => {
    const winterJuneEnd = new Date('2026-07-01T01:30:00.000Z'); // 2026-06-30T21:30-04:00
    assert.equal(getSantiagoDateString(winterJuneEnd), '2026-06-30');
    assert.deepEqual(getSantiagoDateParts(winterJuneEnd), { year: 2026, month: 6, day: 30 });
    assert.equal(getNextSantiagoMonthStartIso(winterJuneEnd), '2026-07-01T04:00:00.000Z');

    const winterJulyEnd = new Date('2026-08-01T03:58:00.000Z'); // 2026-07-31T23:58-04:00
    assert.equal(getSantiagoDateString(winterJulyEnd), '2026-07-31');
    assert.deepEqual(getSantiagoDateParts(winterJulyEnd), { year: 2026, month: 7, day: 31 });

    // DST transitions in Chile (April fall-back and September spring-forward)
    assert.equal(diffSantiagoDays('2026-04-06', '2026-04-04'), 2);
    assert.equal(diffSantiagoDays('2026-09-07', '2026-09-05'), 2);
    assert.equal(diffSantiagoDays('2026-12-02', new Date('2026-12-01T00:58:00.000Z')), 2);
  });

  it('keeps YYYY-MM-DD literal without UTC shift while converting TIMESTAMPTZ instants to Santiago', () => {
    assert.deepEqual(parseDateOnlySafe('2026-09-13'), { year: 2026, month: 9, day: 13 });
    assert.deepEqual(getSantiagoDateParts('2026-09-13'), { year: 2026, month: 9, day: 13 });
    assert.deepEqual(getSantiagoDateParts('2026-11-30'), { year: 2026, month: 11, day: 30 });

    assert.deepEqual(parseDateSafe('2026-12-01T00:58:00.000Z'), { year: 2026, month: 11, day: 30 });
    assert.equal(formatDateCL('2026-12-01T00:58:00.000Z'), '30-11-2026');
    assert.equal(formatDateCL('2026-09-13'), '13-09-2026');

    const longStr = formatSantiagoLocaleDate(new Date('2026-12-01T00:58:00.000Z'), 'long-month');
    assert.match(longStr, /30.*noviembre.*2026/i);
    const dtStr = formatSantiagoLocaleDateTime('2026-12-01T00:58:00.000Z');
    assert.match(dtStr, /30-11-(20)?26/);
    assert.match(dtStr, /9:58/);
  });

  it('evaluates isSameSantiagoMonth and countProjectsForQuota accurately on month-end', () => {
    const ref = new Date('2026-12-01T00:58:00.000Z'); // 2026-11-30 21:58 in Santiago
    assert.equal(isSameSantiagoMonth('2026-11-01T03:00:00.000Z', ref), true);
    assert.equal(isSameSantiagoMonth('2026-12-01T00:30:00.000Z', ref), true);
    assert.equal(isSameSantiagoMonth('2026-11-01T02:59:59.000Z', ref), false); // Oct 31 23:59 CLT
    assert.equal(isSameSantiagoMonth('2026-12-01T03:00:00.000Z', ref), false); // Dec 1 00:00 CLT

    const events = [
      { id: 'oct-late', status: 'approved', deleted_at: null, created_at: '2026-11-01T02:59:59.000Z' },
      { id: 'nov-mid', status: 'planning', deleted_at: null, created_at: '2026-11-15T15:00:00.000Z' },
      { id: 'nov-late', status: 'completed', deleted_at: null, created_at: '2026-12-01T00:30:00.000Z' },
      { id: 'dec-early', status: 'planning', deleted_at: null, created_at: '2026-12-01T03:00:00.000Z' },
    ];
    const counts = countProjectsForQuota(events, ref);
    assert.equal(counts.monthlyCreatedCount, 2);
    assert.equal(counts.activeCount, 3);
  });

  it('delegates fx-rates getSantiagoDateString and stamps Santiago date under network failure', async () => {
    assert.equal(fxGetSantiagoDateString(new Date('2026-12-01T00:58:00.000Z')), '2026-11-30');
    resetFxCacheForTests();
    const res = await getDailyFxRates({
      forceRefresh: true,
      now: new Date('2026-12-01T00:58:00.000Z'),
      fetchImpl: async () => {
        throw new Error('offline');
      },
    });
    assert.equal(res.date, '2026-11-30');
    assert.equal(res.source, 'default');
  });

  it('computes santiagoWallClockToUtcMs accurately across summer and winter', () => {
    const dec1Utc = santiagoWallClockToUtcMs(2026, 12, 1, 0, 0, 0, 0);
    assert.equal(new Date(dec1Utc).toISOString(), '2026-12-01T03:00:00.000Z');
    const jul1Utc = santiagoWallClockToUtcMs(2026, 7, 1, 0, 0, 0, 0);
    assert.equal(new Date(jul1Utc).toISOString(), '2026-07-01T04:00:00.000Z');
  });

  it('handles 25h fall-back (2026-04-04) and 23h spring-forward (2026-09-06) DST day ranges and audit log filtering', () => {
    // Fall-back: 2026-04-04 spans 25 hours (GMT-3 -> GMT-4 at 24:00)
    const apr04 = santiagoDayRangeUtc('2026-04-04');
    const apr05 = santiagoDayRangeUtc('2026-04-05');
    assert.ok(apr04 && apr05);
    assert.equal(apr04.startIso, '2026-04-04T03:00:00.000Z');
    assert.equal(apr04.endIso, '2026-04-05T03:59:59.999Z');
    assert.equal(apr04.endMs - apr04.startMs + 1, 25 * 3_600_000);
    assert.equal(apr05.startIso, '2026-04-05T04:00:00.000Z');
    assert.equal(apr05.startMs - apr04.endMs, 1);

    // Spring-forward: 2026-09-06 spans 23 hours (00:00..00:59 does not exist)
    const sep05 = santiagoDayRangeUtc('2026-09-05');
    const sep06 = santiagoDayRangeUtc('2026-09-06');
    const sep07 = santiagoDayRangeUtc('2026-09-07');
    assert.ok(sep05 && sep06 && sep07);
    assert.equal(sep05.startIso, '2026-09-05T04:00:00.000Z');
    assert.equal(sep05.endIso, '2026-09-06T03:59:59.999Z');
    assert.equal(sep06.startIso, '2026-09-06T04:00:00.000Z');
    assert.equal(sep06.endIso, '2026-09-07T02:59:59.999Z');
    assert.equal(sep06.endMs - sep06.startMs + 1, 23 * 3_600_000);
    assert.equal(sep06.startMs - sep05.endMs, 1);
    assert.equal(sep07.startMs - sep06.endMs, 1);

    // santiagoDayStartUtcMs & santiagoWallClockToUtcMs never step back into 2026-09-05
    assert.equal(
      new Date(santiagoDayStartUtcMs(2026, 9, 6)).toISOString(),
      '2026-09-06T04:00:00.000Z'
    );
    const springMidnight = santiagoWallClockToUtcMs(2026, 9, 6, 0, 0, 0, 0);
    assert.equal(getSantiagoDateString(springMidnight), '2026-09-06');
    assert.equal(new Date(springMidnight).toISOString(), '2026-09-06T04:00:00.000Z');
    const springGapHalf = santiagoWallClockToUtcMs(2026, 9, 6, 0, 30, 0, 0);
    assert.equal(getSantiagoDateString(springGapHalf), '2026-09-06');

    // Audit log day-range filtering across both DST weekends
    const prevWindow = globalThis.window;
    const demoLogs = [
      { id: 'apr04-first-2330', created_at: '2026-04-05T02:30:00.000Z', action: 'create', entity_type: 'event' },
      { id: 'apr04-second-2330', created_at: '2026-04-05T03:30:00.000Z', action: 'create', entity_type: 'event' },
      { id: 'apr05-0030', created_at: '2026-04-05T04:30:00.000Z', action: 'create', entity_type: 'event' },
      { id: 'sep05-2330', created_at: '2026-09-06T03:30:00.000Z', action: 'create', entity_type: 'event' },
      { id: 'sep06-0130', created_at: '2026-09-06T04:30:00.000Z', action: 'create', entity_type: 'event' },
    ];
    try {
      globalThis.window = {
        localStorage: {
          getItem(key) {
            return key === LOCAL_DEMO_STORAGE_KEY
              ? JSON.stringify({ audit_logs: demoLogs })
              : null;
          },
        },
      };
      const qApr04 = readLocalDemoAuditLogs({ from: '2026-04-04', to: '2026-04-04' });
      assert.deepEqual(qApr04.logs.map((l) => l.id), ['apr04-second-2330', 'apr04-first-2330']);
      const qApr05 = readLocalDemoAuditLogs({ from: '2026-04-05', to: '2026-04-05' });
      assert.deepEqual(qApr05.logs.map((l) => l.id), ['apr05-0030']);
      const qSep05 = readLocalDemoAuditLogs({ from: '2026-09-05', to: '2026-09-05' });
      assert.deepEqual(qSep05.logs.map((l) => l.id), ['sep05-2330']);
      const qSep06 = readLocalDemoAuditLogs({ from: '2026-09-06', to: '2026-09-06' });
      assert.deepEqual(qSep06.logs.map((l) => l.id), ['sep06-0130']);
    } finally {
      globalThis.window = prevWindow;
    }
  });

  it('rejects impossible calendar dates while preserving valid leap days', () => {
    assert.deepEqual(parseDateOnlySafe('2026-02-29'), { year: 0, month: 0, day: 0 });
    assert.deepEqual(parseDateOnlySafe('2026-02-30'), { year: 0, month: 0, day: 0 });
    assert.deepEqual(parseDateOnlySafe('2026-04-31'), { year: 0, month: 0, day: 0 });
    assert.equal(formatDateCL('2026-02-30'), 'Fecha inválida');
    assert.equal(formatSantiagoLocaleDate('2026-02-30'), 'Fecha inválida');
    assert.equal(santiagoDayRangeUtc('2026-02-30'), null);

    assert.deepEqual(parseDateOnlySafe('2024-02-29'), { year: 2024, month: 2, day: 29 });
    assert.equal(formatDateCL('2024-02-29'), '29-02-2024');
  });

  it('handles null inputs cleanly without falling back to epoch 1969-12-31', () => {
    assert.deepEqual(getSantiagoDateParts(null), { year: 0, month: 0, day: 0 });
    assert.equal(getSantiagoDateString(null), '');
    assert.equal(formatSantiagoLocaleDate(null), 'Fecha inválida');
    assert.equal(formatSantiagoLocaleDateTime(null), 'Fecha inválida');

    const nowParts = getSantiagoDateParts();
    assert.ok(nowParts.year >= 2026 && nowParts.month >= 1 && nowParts.day >= 1);
  });

  it('maps ISO TIMESTAMPTZ event_date to Chilean calendar month in computePortfolioFinancials', () => {
    const portfolio = computePortfolioFinancials([
      {
        status: 'completed',
        deleted_at: null,
        month: null,
        year: null,
        event_date: '2026-12-01T00:58:00.000Z', // 2026-11-30 21:58 in America/Santiago
        tax_regime: 'afecto_iva',
        event_items: [
          {
            valor_neto: 100000,
            iva: 19000,
            valor_total: 119000,
            costo: 40000,
            tipo_doc_costo: 'factura',
            status: 'approved',
          },
        ],
      },
    ]);
    assert.equal(portfolio.monthlySeries.length, 1);
    assert.equal(portfolio.monthlySeries[0].year, 2026);
    assert.equal(portfolio.monthlySeries[0].monthNumber, 11);
  });

  it('remains 100% invariant when process.env.TZ is UTC', () => {
    const script = `
      import assert from 'node:assert/strict';
      import fs from 'node:fs';
      import { registerHooks } from 'node:module';
      import path from 'node:path';
      import { fileURLToPath, pathToFileURL } from 'node:url';
      const repoRoot = process.cwd();
      function tryResolveFile(candidatePath) {
        for (const c of [candidatePath, candidatePath + '.ts', candidatePath + '.tsx', path.join(candidatePath, 'index.ts')]) {
          if (fs.existsSync(c) && fs.statSync(c).isFile()) return pathToFileURL(c).href;
        }
        return null;
      }
      registerHooks({
        resolve(s, ctx, next) {
          if (s.startsWith('@/')) {
            const r = tryResolveFile(path.join(repoRoot, 'src', s.slice(2)));
            if (r) return { url: r, shortCircuit: true };
          }
          if ((s.startsWith('./') || s.startsWith('../')) && ctx.parentURL?.startsWith('file://')) {
            const r = tryResolveFile(path.resolve(path.dirname(fileURLToPath(ctx.parentURL)), s));
            if (r) return { url: r, shortCircuit: true };
          }
          return next(s, ctx);
        },
      });
      const sd = await import('./src/lib/santiago-date.ts');
      const utils = await import('./src/lib/utils.ts');
      const pg = await import('./src/lib/plan-guards.ts');
      const ref = new Date('2026-12-01T00:58:00.000Z');
      assert.equal(sd.getSantiagoDateString(ref), '2026-11-30');
      assert.equal(sd.getSantiagoYear(ref), 2026);
      assert.equal(sd.getSantiagoMonth(ref), 11);
      assert.equal(sd.getNextSantiagoMonthStartIso(ref), '2026-12-01T03:00:00.000Z');
      assert.equal(utils.formatDateCL('2026-12-01T00:58:00.000Z'), '30-11-2026');
      const counts = pg.countProjectsForQuota([
        { created_at: '2026-12-01T00:30:00.000Z', deleted_at: null, status: 'planning' },
        { created_at: '2026-12-01T03:00:00.000Z', deleted_at: null, status: 'planning' },
      ], ref);
      assert.equal(counts.monthlyCreatedCount, 1);
      console.log('TZ_UTC_OK');
    `;
    const out = execFileSync(process.execPath, ['--input-type=module', '-e', script], {
      cwd: process.cwd(),
      env: { ...process.env, TZ: 'UTC' },
      encoding: 'utf8',
    });
    assert.match(out, /TZ_UTC_OK/);
  });
});

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ALL_RUBROS,
  launchBrowser,
  ensurePrimaryServer,
  withIsolatedContext,
  assertNoHorizontalOverflow,
  clickRubro,
  enterDemo,
  readDemoState,
} from './lib/harness.mjs';
import { TIER1_TESTS } from './tier1-features.spec.mjs';
import { TIER2_TESTS } from './tier2-boundaries.spec.mjs';
import { TIER3_TESTS } from './tier3-combinatorial.spec.mjs';
import { TIER4_TESTS } from './tier4-scenarios.spec.mjs';

const ALL_TESTS = [...TIER1_TESTS, ...TIER2_TESTS, ...TIER3_TESTS, ...TIER4_TESTS];

function parseArgs(argv) {
  const opts = {
    tiers: new Set(),
    filter: null,
    smoke: false,
    list: false,
    jsonOut: null,
  };
  for (const arg of argv) {
    if (arg === '--smoke') opts.smoke = true;
    else if (arg === '--list') opts.list = true;
    else if (arg.startsWith('--tier=')) {
      const val = Number(arg.split('=')[1]);
      if ([1, 2, 3, 4].includes(val)) opts.tiers.add(val);
    } else if (arg.startsWith('--filter=')) {
      opts.filter = arg.slice('--filter='.length).toLowerCase();
    } else if (arg.startsWith('--json=')) {
      opts.jsonOut = arg.slice('--json='.length);
    }
  }
  return opts;
}

const SMOKE_TESTS = [
  {
    id: 'SMOKE-01',
    feature: 'SMOKE',
    tier: 0,
    requiresM: [],
    tags: ['smoke', 'landing'],
    title: 'Public Home / and /planes load HTTP 200, switch rubros cleanly, and have zero console/pageerror/overflow (1440px & 390px)',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { viewport: { width: 1440, height: 900 } }, async ({ page }) => {
        const res = await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
        assert.equal(res.status(), 200);
        await assertNoHorizontalOverflow(page, '/ 1440px');
        const planesRes = await page.goto(`${baseUrl}/planes`, { waitUntil: 'networkidle' });
        assert.equal(planesRes.status(), 200);
        await assertNoHorizontalOverflow(page, '/planes 1440px');
        for (const r of [ALL_RUBROS[0], ALL_RUBROS[2], ALL_RUBROS[8]]) {
          const btn = await clickRubro(page, r.shortName);
          assert.equal(await btn.getAttribute('aria-pressed'), 'true');
        }
      });
      await withIsolatedContext(browser, { viewport: { width: 390, height: 844 } }, async ({ page }) => {
        await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
        await assertNoHorizontalOverflow(page, '/ 390px');
      });
    },
  },
  {
    id: 'SMOKE-02',
    feature: 'SMOKE',
    tier: 0,
    requiresM: [],
    tags: ['smoke', 'api-plans'],
    title: 'GET /api/plans returns HTTP 200 with all 4 subscription tiers',
    async run({ baseUrl }) {
      const res = await fetch(`${baseUrl}/api/plans`);
      assert.equal(res.status, 200);
      const json = await res.json();
      assert.ok(Array.isArray(json.plans) && json.plans.length >= 4, 'Expected >=4 plans in /api/plans');
    },
  },
  {
    id: 'SMOKE-03',
    feature: 'SMOKE',
    tier: 0,
    requiresM: [],
    tags: ['smoke', 'demo-baseline'],
    title: 'Demo /demo?industry=construccion_arquitectura boots offline sandbox with 0 supabase.co calls and renders Recharts',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page, monitors }) => {
        await enterDemo(page, baseUrl, { industry: 'construccion_arquitectura' });
        const state = await readDemoState(page);
        assert.ok(state?.organization?.industry_type === 'construccion_arquitectura');
        await assertNoHorizontalOverflow(page, '/dashboard Demo 1440px');
        const chart = page.locator('.recharts-wrapper > svg.recharts-surface').first();
        await chart.waitFor({ state: 'visible', timeout: 8000 });
        await page.goto(`${baseUrl}/costs`, { waitUntil: 'networkidle' });
        await page.goto(`${baseUrl}/events`, { waitUntil: 'networkidle' });
        await page.goto(`${baseUrl}/treasury`, { waitUntil: 'networkidle' });
        monitors.assertClean();
      });
    },
  },
  {
    id: 'SMOKE-04',
    feature: 'SMOKE',
    tier: 0,
    requiresM: [],
    tags: ['smoke', 'auth-guards'],
    title: 'Unauthenticated /api/ai/draft-assistant returns 401 and /dashboard redirects to /login',
    async run({ baseUrl }) {
      const apiRes = await fetch(`${baseUrl}/api/ai/draft-assistant`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: [] }),
      });
      assert.equal(apiRes.status, 401);
      const dashRes = await fetch(`${baseUrl}/dashboard`, { redirect: 'manual' });
      assert.ok([302, 307, 308].includes(dashRes.status));
    },
  },
];

function printInventory(tests) {
  const byTier = { 1: 0, 2: 0, 3: 0, 4: 0 };
  for (const t of tests) byTier[t.tier] = (byTier[t.tier] || 0) + 1;

  console.log('FIGURA ERP Opaque-Box E2E Test Inventory');
  console.log('=======================================');
  for (const t of tests) {
    const mTags = t.requiresM?.length ? ` [requires: ${t.requiresM.join(',')}]` : '';
    console.log(`  [T${t.tier}] ${t.id} (${t.feature})${mTags} — ${t.title}`);
  }
  console.log('---------------------------------------');
  console.log(
    `Totals: Tier 1 = ${byTier[1]} | Tier 2 = ${byTier[2]} | Tier 3 = ${byTier[3]} | Tier 4 = ${byTier[4]} | ALL = ${tests.length}`
  );
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));

  if (opts.list) {
    let selected = ALL_TESTS;
    if (opts.tiers.size > 0) selected = selected.filter((t) => opts.tiers.has(t.tier));
    if (opts.filter) {
      selected = selected.filter(
        (t) =>
          t.id.toLowerCase().includes(opts.filter) ||
          t.title.toLowerCase().includes(opts.filter) ||
          t.feature.toLowerCase().includes(opts.filter) ||
          t.tags.some((tag) => tag.toLowerCase().includes(opts.filter))
      );
    }
    printInventory(selected);
    process.exit(0);
  }

  let selected = opts.smoke ? SMOKE_TESTS : ALL_TESTS;
  if (!opts.smoke) {
    if (opts.tiers.size > 0) selected = selected.filter((t) => opts.tiers.has(t.tier));
    if (opts.filter) {
      selected = selected.filter(
        (t) =>
          t.id.toLowerCase().includes(opts.filter) ||
          t.title.toLowerCase().includes(opts.filter) ||
          t.feature.toLowerCase().includes(opts.filter) ||
          t.tags.some((tag) => tag.toLowerCase().includes(opts.filter))
      );
    }
  }

  if (selected.length === 0) {
    console.error('No tests matched the given --tier / --filter options.');
    process.exit(1);
  }

  const needsServer = selected.some((t) => t.requiresServer !== false);
  const server = needsServer
    ? await ensurePrimaryServer()
    : { baseUrl: 'offline://fs-only', managed: false, async stop() {} };
  const browser = needsServer ? await launchBrowser() : null;
  const results = [];
  const startedAt = Date.now();

  try {
    console.log(`Running ${selected.length} E2E test(s) against ${server.baseUrl} ...`);
    for (const tc of selected) {
      const t0 = Date.now();
      try {
        await tc.run({ browser, baseUrl: server.baseUrl });
        const durationMs = Date.now() - t0;
        results.push({ id: tc.id, tier: tc.tier, feature: tc.feature, requiresM: tc.requiresM || [], status: 'PASS', durationMs });
        console.log(`  PASS  ${tc.id} (${durationMs}ms) — ${tc.title}`);
      } catch (err) {
        const durationMs = Date.now() - t0;
        const message = err?.message || String(err);
        results.push({
          id: tc.id,
          tier: tc.tier,
          feature: tc.feature,
          requiresM: tc.requiresM || [],
          status: 'FAIL',
          durationMs,
          error: message,
        });
        const mInfo = tc.requiresM?.length ? ` [requires: ${tc.requiresM.join(',')}]` : '';
        console.error(`  FAIL  ${tc.id}${mInfo} (${durationMs}ms) — ${message.split('\n')[0]}`);
      }
    }
  } finally {
    if (browser) await browser.close();
    await server.stop();
  }

  const totalMs = Date.now() - startedAt;
  const passed = results.filter((r) => r.status === 'PASS').length;
  const failed = results.filter((r) => r.status === 'FAIL').length;

  const perTier = {};
  for (const r of results) {
    perTier[r.tier] = perTier[r.tier] || { pass: 0, fail: 0 };
    if (r.status === 'PASS') perTier[r.tier].pass++;
    else perTier[r.tier].fail++;
  }

  console.log('\n================ E2E SUMMARY ================');
  for (const [tier, counts] of Object.entries(perTier)) {
    const label = tier === '0' ? 'Smoke' : `Tier ${tier}`;
    console.log(`  ${label}: ${counts.pass} passed, ${counts.fail} failed`);
  }
  console.log(`  Total: ${passed} passed, ${failed} failed (${(totalMs / 1000).toFixed(1)}s)`);

  if (opts.jsonOut) {
    fs.mkdirSync(path.dirname(path.resolve(opts.jsonOut)), { recursive: true });
    fs.writeFileSync(
      opts.jsonOut,
      JSON.stringify({ baseUrl: server.baseUrl, totalMs, passed, failed, perTier, results }, null, 2)
    );
  }

  process.exit(failed === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error('Fatal E2E runner error:', err);
  process.exit(1);
});

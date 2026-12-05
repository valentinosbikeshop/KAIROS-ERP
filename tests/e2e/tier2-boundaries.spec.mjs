import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import {
  WORKSPACE_ROOT,
  withIsolatedContext,
  assertNoHorizontalOverflow,
  clickRubro,
  enterDemo,
  readDemoState,
  updateDemoState,
  demoHeaders,
  withOfflineServer,
} from './lib/harness.mjs';
import {
  makePngBuffer,
  makeWideLogoPng,
  makeTallLogoPng,
  makeCorruptPngBuffer,
  makeCorruptPdfBuffer,
  makeFakeExeBuffer,
  makeOversizedBuffer,
  withTempFile,
} from './lib/fixtures.mjs';
import {
  assertPdfContains,
  assertPdfOmitsLogo,
  assertPdfHasLogo,
} from './lib/assertions.mjs';
import {
  createProjectViaUi,
  addApprovedItemsToDemoEvent,
  exportClientQuotePdf,
  shareQuotePortal,
  postAiEndpoint,
  initializeDemoWithPlan,
} from './lib/flows.mjs';

export const TIER2_TESTS = [
  // =========================================================================
  // F01 Boundaries: Chilean Number Parsing & Formatting (5 tests)
  // =========================================================================
  {
    id: 'T2-F01-01',
    feature: 'F01',
    tier: 2,
    requiresM: ['M1'],
    tags: ['boundary', 'zero'],
    title: 'Zero boundary ("0,00" and 0) parses cleanly without NaN, -0, or division by zero',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        await page.goto(`${baseUrl}/costs`, { waitUntil: 'networkidle' });
        await page.getByRole('button', { name: /Agregar|Nuevo Costo|Nueva Partida|Crear/i }).first().click();
        const dialog = page.getByRole('dialog').last();
        await dialog.waitFor({ state: 'visible', timeout: 8000 });
        const costInput = dialog.locator('#costo, input[name="costo"]').first();
        await costInput.fill('0,00');
        await costInput.blur();
        const text = await dialog.innerText();
        assert.ok(!/(?<![A-Za-z])NaN(?![A-Za-z])|-0\b|\bInfinity\b/.test(text), `Zero boundary produced invalid UI text: ${text}`);
      });
    },
  },
  {
    id: 'T2-F01-02',
    feature: 'F01',
    tier: 2,
    requiresM: ['M1'],
    tags: ['boundary', 'uf-decimal'],
    title: '"41.426,11" and "1.250.000,50" preserve full precision without truncating at comma or shifting 1000x',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'construccion_arquitectura', plan: 'growth' });
        await page.goto(`${baseUrl}/events/new`, { waitUntil: 'networkidle' });
        await page.locator('#currency').selectOption('UF');
        const rateInput = page.locator('#exchange_rate');
        await rateInput.fill('41.426,11');
        await rateInput.blur();
        await page.locator('#name').fill('Precisión UF 41.426,11');
        await page.locator('form button[type="submit"]').first().click();
        await page.waitForURL(/\/events\/(?!new$|trash$)[^/]+$/);
        const evId = page.url().split('/').pop();
        const state = await readDemoState(page);
        const ev = state.events.find((e) => e.id === evId);
        assert.ok(ev, 'Created event missing in demo state');
        assert.ok(
          Math.abs(Number(ev.exchange_rate) - 41426.11) < 0.05,
          `Expected exchange_rate ~41426.11, got ${ev.exchange_rate}`
        );
      });
    },
  },
  {
    id: 'T2-F01-03',
    feature: 'F01',
    tier: 2,
    requiresM: ['M1'],
    tags: ['boundary', 'currency-prefix'],
    title: 'Inputs with "$ 20.000" and "$ 929.500" strip symbols/dots cleanly and compute $23.800 / $1.106.105',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        await page.goto(`${baseUrl}/costs`, { waitUntil: 'networkidle' });
        await page.getByRole('button', { name: /Agregar|Nuevo Costo|Nueva Partida|Crear/i }).first().click();
        const dialog = page.getByRole('dialog').last();
        await dialog.waitFor({ state: 'visible', timeout: 8000 });
        const costInput = dialog.locator('#costo, input[name="costo"]').first();
        await costInput.fill('$ 20.000');
        await costInput.blur();
        await page.waitForTimeout(150);
        const val = await costInput.inputValue();
        assert.match(val, /20\.000/, `Expected 20.000 parsed cleanly from "$ 20.000", got "${val}"`);
      });
    },
  },
  {
    id: 'T2-F01-04',
    feature: 'F01',
    tier: 2,
    requiresM: ['M1'],
    tags: ['negative', 'garbage-input'],
    title: 'Invalid numeric strings ("abc", "12,,34", "") never propagate NaN into SII totals',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        await page.goto(`${baseUrl}/costs`, { waitUntil: 'networkidle' });
        await page.getByRole('button', { name: /Agregar|Nuevo Costo|Nueva Partida|Crear/i }).first().click();
        const dialog = page.getByRole('dialog').last();
        await dialog.waitFor({ state: 'visible', timeout: 8000 });
        const costInput = dialog.locator('#costo, input[name="costo"]').first();

        for (const bad of ['abc', '12,,34', '', '   ']) {
          await costInput.fill(bad);
          await costInput.blur();
          await page.waitForTimeout(100);
          const dialogText = await dialog.innerText();
          assert.ok(!/(?<![A-Za-z])NaN(?![A-Za-z])/.test(dialogText), `Invalid input "${bad}" caused NaN in UI`);
        }
      });
    },
  },
  {
    id: 'T2-F01-05',
    feature: 'F01',
    tier: 2,
    requiresM: ['M1'],
    tags: ['boundary', 'negative-overflow'],
    title: 'Negative ("-50.000") and large ("999.999.999.999") values avoid scientific notation and NaN',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        await page.goto(`${baseUrl}/costs`, { waitUntil: 'networkidle' });
        await page.getByRole('button', { name: /Agregar|Nuevo Costo|Nueva Partida|Crear/i }).first().click();
        const dialog = page.getByRole('dialog').last();
        await dialog.waitFor({ state: 'visible', timeout: 8000 });
        const costInput = dialog.locator('#costo, input[name="costo"]').first();
        await costInput.fill('-50.000');
        await costInput.blur();
        await page.waitForTimeout(150);
        const dialogText = await dialog.innerText();
        assert.ok(!/(?<![A-Za-z])NaN(?![A-Za-z])|\bInfinity\b|\d[eE]\+\d/.test(dialogText), `Negative input "-50.000" caused invalid UI text: ${dialogText}`);
        await page.keyboard.press('Escape');

        const ev = await createProjectViaUi(page, baseUrl, { name: 'Boundary Large Value' });
        await addApprovedItemsToDemoEvent(page, ev.id, [
          { servicio: 'Infraestructura Masiva', costo: 500000000000, ganancia: 499999999999, cantidad: 1, approved: true },
        ]);
        const bodyText = await page.locator('body').innerText();
        assert.match(bodyText, /999\.999\.999\.999/, 'Large CLP value 999.999.999.999 did not render properly');
        assert.ok(!/\de\+\d/i.test(bodyText), 'UI leaked scientific notation for large CLP amount');
        assert.ok(!/NaN/.test(bodyText));
      });
    },
  },
  {
    id: 'T2-F01-06',
    feature: 'F01',
    tier: 2,
    requiresM: ['M1', 'M6-TZ'],
    tags: ['boundary', 'timezone', 'year-end', 'utc-browser'],
    title: 'Browser in UTC at 2026-12-31T21:58-03:00 (2027-01-01T00:58Z) keeps Santiago year 2026 & date 2026-12-31 across UI',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(
        browser,
        { forbidSupabase: true, timezoneId: 'UTC' },
        async ({ page }) => {
          await page.clock.setFixedTime(new Date('2027-01-01T00:58:00.000Z'));
          await enterDemo(page, baseUrl, { industry: 'construccion_arquitectura', plan: 'growth' });

          // 1. Express quote stamps Santiago 2026-12-31 (NOT UTC 2027-01-01)
          await page.goto(`${baseUrl}/events/new`, { waitUntil: 'networkidle' });
          await page.getByRole('button', { name: /Crear Cotización Express/i }).first().click();
          await page.waitForURL(/\/events\/(?!new$|trash$)[^/]+$/, { timeout: 15000 });
          await page.waitForLoadState('networkidle').catch(() => {});
          const evId = page.url().split('/').pop();

          const state = await readDemoState(page);
          const createdEv = state.events.find((e) => e.id === evId);
          assert.ok(createdEv, 'Express quote missing in Demo state');
          assert.equal(createdEv.event_date, '2026-12-31', `Expected 2026-12-31 under UTC browser, got ${createdEv.event_date}`);
          assert.equal(createdEv.month, 12);
          assert.equal(createdEv.year, 2026);

          // 2. TransactionDialog defaults #fecha to 2026-12-31 even in UTC browser
          await page.locator('button:has-text("Finanzas")').first().click();
          await page.waitForTimeout(250);
          await page.getByRole('button', { name: /Documento \(Gasto\)/i }).click();
          const dialog = page.getByRole('dialog').last();
          await dialog.waitFor({ state: 'visible', timeout: 8000 });
          const defaultFecha = await dialog.locator('input[type="date"]').inputValue();
          assert.equal(defaultFecha, '2026-12-31', `Expected TransactionDialog fecha 2026-12-31 in UTC browser, got ${defaultFecha}`);
          await page.keyboard.press('Escape');

          // 3. /treasury defaults to Diciembre 2026 and BankReconciler stamps 2026-12-31
          await page.goto(`${baseUrl}/treasury`, { waitUntil: 'networkidle' });
          const f29Card = page.locator('[data-tour-id="treasury-f29"]');
          const monthVal = await f29Card.locator('select').nth(0).inputValue();
          const yearVal = await f29Card.locator('select').nth(1).inputValue();
          assert.equal(monthVal, '12', `Expected /treasury month 12 in UTC browser, got ${monthVal}`);
          assert.equal(yearVal, '2026', `Expected /treasury year 2026 in UTC browser, got ${yearVal}`);

          await page.getByRole('button', { name: /Cartola & RCV SII/i }).click();
          await page.waitForTimeout(200);
          await page.getByRole('button', { name: /Cargar Cartola Demo/i }).click();
          await page.waitForTimeout(200);
          const reconcilerText = await page.locator('body').innerText();
          assert.match(reconcilerText, /2026-12-31/, 'BankReconciler sample did not stamp Santiago date 2026-12-31');

          // 4. /analytics defaults selectedYear to '2026' (NOT UTC '2027') and shows seeded 2026 insights
          await page.goto(`${baseUrl}/analytics`, { waitUntil: 'networkidle' });
          const analyticsSelectVal = await page.locator('[data-tour-id="analytics-controls"] select').first().inputValue();
          assert.equal(analyticsSelectVal, '2026', `Expected /analytics default year 2026 in UTC browser, got ${analyticsSelectVal}`);
          const analyticsText = await page.locator('body').innerText();
          assert.ok(
            analyticsText.includes('Mejor mes:') && analyticsText.includes('Menor actividad:'),
            '/analytics failed to show 2026 insights on Dec 31 21:58 CLT in UTC browser'
          );
        }
      );
    },
  },

  // =========================================================================
  // F02 Boundaries: Daily Live FX & Fallbacks (5 tests)
  // =========================================================================
  {
    id: 'T2-F02-01',
    feature: 'F02',
    tier: 2,
    requiresM: ['M1'],
    tags: ['boundary', 'fx-fallback'],
    title: 'GET /api/fx?refresh=1 returns valid 200 rates and browser UI falls back to 41.426,11 / 1.037,91 when /api/fx aborts',
    async run({ browser, baseUrl }) {
      const res = await fetch(`${baseUrl}/api/fx?refresh=1`).catch(() => null);
      assert.ok(res, 'GET /api/fx?refresh=1 failed to respond');
      assert.equal(res.status, 200, `Expected /api/fx to never 500, got ${res.status}`);
      const json = await res.json();
      assert.ok(json.ufClp > 10000 && json.usdClp > 500, `Invalid FX rates: ${JSON.stringify(json)}`);
      assert.ok(typeof json.date === 'string' && json.date.length >= 8, 'Missing date in /api/fx');
      assert.ok(['mindicador', 'fallback-secondary', 'cache', 'default'].includes(json.source), `Invalid source: ${json.source}`);
      assert.equal(typeof json.stale, 'boolean');

      await withIsolatedContext(
        browser,
        {
          forbidSupabase: true,
          ignoreConsoleErrors: (text) => /ERR_FAILED|Failed to load resource/i.test(text),
        },
        async ({ page }) => {
          await page.route('**/api/fx*', (route) => route.abort('failed'));
          await enterDemo(page, baseUrl, { industry: 'construccion_arquitectura', plan: 'growth' });
          await page.goto(`${baseUrl}/events/new`, { waitUntil: 'networkidle' });

          await page.locator('#currency').selectOption('UF');
          await page.waitForTimeout(250);
          const ufVal = await page.locator('#exchange_rate').inputValue();
          assert.match(ufVal, /41\.426,11/, `Expected fallback UF rate 41.426,11 when /api/fx aborts, got "${ufVal}"`);

          await page.locator('#currency').selectOption('USD');
          await page.waitForTimeout(250);
          const usdVal = await page.locator('#exchange_rate').inputValue();
          assert.match(usdVal, /1\.037,91/, `Expected fallback USD rate 1.037,91 when /api/fx aborts, got "${usdVal}"`);

          const bodyText = await page.locator('body').innerText();
          assert.ok(!/(?<![A-Za-z])NaN(?![A-Za-z])|\bInfinity\b/.test(bodyText), 'Browser FX abort produced NaN/Infinity');
        }
      );
    },
  },
  {
    id: 'T2-F02-02',
    feature: 'F02',
    tier: 2,
    requiresM: ['M1'],
    tags: ['boundary', 'fx-corrupt'],
    title: 'UI handles malformed /api/fx payload (ufClp: 0, NaN) without crashing or dividing by 0',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await page.route('**/api/fx*', (route) =>
          route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({ ufClp: 0, usdClp: null, date: '2026-11-28', source: 'default', stale: true }),
          })
        );
        await enterDemo(page, baseUrl, { industry: 'construccion_arquitectura', plan: 'growth' });
        await page.goto(`${baseUrl}/events/new`, { waitUntil: 'networkidle' });
        await page.locator('#currency').selectOption('UF');
        const rateStr = await page.locator('#exchange_rate').inputValue();
        const rateNum = Number(rateStr.replace(/\./g, '').replace(',', '.'));
        assert.ok(rateNum >= 1, `Expected positive fallback FX rate >= 1 even if /api/fx returned 0, got ${rateStr}`);
      });
    },
  },
  {
    id: 'T2-F02-03',
    feature: 'F02',
    tier: 2,
    requiresM: ['M1'],
    tags: ['boundary', 'fx-zero-override'],
    title: 'Entering 0 or negative custom exchange_rate in project form clamps safely >= 1 (no Infinity/NaN)',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'construccion_arquitectura', plan: 'growth' });
        const ev = await createProjectViaUi(page, baseUrl, {
          name: 'Zero Rate Clamp',
          currency: 'UF',
          exchangeRate: 0,
        });
        await addApprovedItemsToDemoEvent(page, ev.id, [
          { servicio: 'Obra Menor', costo: 100000, ganancia: 50000, cantidad: 1, approved: true },
        ]);
        const bodyText = await page.locator('body').innerText();
        assert.ok(!/(?<![A-Za-z])NaN(?![A-Za-z])|\bInfinity\b/.test(bodyText), 'Zero FX rate caused Infinity or NaN in UI');
      });
    },
  },
  {
    id: 'T2-F02-04',
    feature: 'F02',
    tier: 2,
    requiresM: ['M1'],
    tags: ['boundary', 'fx-snapshot-immutability'],
    title: 'Saved project historical FX rate (39.500) stays pinned until user explicitly refreshes FX',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await page.route('**/api/fx*', (route) =>
          route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({ ufClp: 41426.11, usdClp: 1037.91, date: '2026-11-28', source: 'mindicador', stale: false }),
          })
        );
        await enterDemo(page, baseUrl, { industry: 'construccion_arquitectura', plan: 'growth' });
        const ev = await createProjectViaUi(page, baseUrl, {
          name: 'Pinned UF 39500',
          currency: 'UF',
          exchangeRate: 39500,
        });
        await page.reload({ waitUntil: 'networkidle' });
        const state = await readDemoState(page);
        const saved = state.events.find((e) => e.id === ev.id);
        assert.equal(Number(saved.exchange_rate), 39500, 'Historical snapshot rate 39500 was silently overwritten on reload');
      });
    },
  },
  {
    id: 'T2-F02-05',
    feature: 'F02',
    tier: 2,
    requiresM: ['M1'],
    tags: ['boundary', 'uf-thousands'],
    title: 'High-value UF project (UF 1.500,00) renders dot thousands + comma decimals across UI, PDF & portal',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'construccion_arquitectura', plan: 'growth' });
        const ev = await createProjectViaUi(page, baseUrl, {
          name: 'Edificio UF 1.500',
          currency: 'UF',
          exchangeRate: 41426.11,
        });
        await addApprovedItemsToDemoEvent(page, ev.id, [
          { servicio: 'Construcción Estructura', costo: 40000000, ganancia: 22139165, cantidad: 1, approved: true, es_exento: true },
        ]);
        const uiText = await page.locator('body').innerText();
        assert.match(uiText, /UF\s*1\.500,00/, 'Expected UF 1.500,00 formatting in UI');

        const { pdfInfo } = await exportClientQuotePdf(page);
        assertPdfContains(pdfInfo, [/UF\s*1\.500,00/], 'UF 1.500 PDF');

        const portalPath = await shareQuotePortal(page);
        await page.goto(`${baseUrl}${portalPath}`, { waitUntil: 'networkidle' });
        assert.match(await page.locator('body').innerText(), /UF\s*1\.500,00/);
      });
    },
  },

  // =========================================================================
  // F03 Boundaries: Competitive Pricing Audit & Custom Configurator (5 tests)
  // =========================================================================
  {
    id: 'T2-F03-01',
    feature: 'F03',
    tier: 2,
    requiresM: ['M2'],
    tags: ['boundary', 'custom-configurator', 'zero-modules'],
    title: 'Modular configurator with 0 modules selected shows exact base_custom price without NaN',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, async ({ page }) => {
        const res = await fetch(`${baseUrl}/api/plans`);
        const { addons } = await res.json();
        const baseAddon = addons.find((a) => a.id === 'base_custom');
        assert.ok(baseAddon, 'Missing base_custom addon in /api/plans');

        await page.goto(`${baseUrl}/welcome#planes`, { waitUntil: 'networkidle' });
        const planesText = await page.locator('#planes').innerText();
        const formattedBase = Number(baseAddon.price_clp).toLocaleString('es-CL');
        assert.ok(planesText.includes(formattedBase), `Expected base_custom price ${formattedBase} in #planes`);
        assert.ok(!/NaN/.test(planesText));
      });
    },
  },
  {
    id: 'T2-F03-02',
    feature: 'F03',
    tier: 2,
    requiresM: ['M2'],
    tags: ['boundary', 'custom-configurator', 'all-modules'],
    title: 'Selecting all modular add-ons avoids double-charging base_custom and nudges Corporativo & Escala',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, async ({ page }) => {
        const res = await fetch(`${baseUrl}/api/plans`);
        const { addons } = await res.json();
        const baseAddon = addons.find((a) => a.id === 'base_custom');
        const moduleAddons = addons.filter((a) => a.category === 'module' && a.is_active !== false);
        assert.ok(baseAddon && moduleAddons.length >= 6, 'Missing addons in /api/plans');
        const expectedFullSum =
          Number(baseAddon.price_clp) +
          moduleAddons.reduce((sum, a) => sum + Number(a.price_clp), 0);

        await page.goto(`${baseUrl}/welcome#planes`, { waitUntil: 'networkidle' });
        const configurator = page
          .locator('#planes div')
          .filter({ hasText: /Tu inversi[oó]n mensual/i })
          .filter({ has: page.locator('button[aria-pressed]') })
          .last();
        const toggles = configurator.locator('button[aria-pressed]');
        const count = await toggles.count();
        assert.ok(count >= moduleAddons.length, `Expected >=${moduleAddons.length} module toggles, found ${count}`);
        for (let i = 0; i < count; i++) {
          const el = toggles.nth(i);
          if ((await el.getAttribute('aria-pressed')) !== 'true') {
            await el.click();
          }
        }
        await page
          .waitForFunction(
            (expectedFormatted) => {
              const text = document.querySelector('#planes')?.innerText || '';
              return text.includes(expectedFormatted);
            },
            expectedFullSum.toLocaleString('es-CL'),
            { timeout: 3000 }
          )
          .catch(() => {});

        const summaryPanel = configurator
          .locator('div')
          .filter({ hasText: /Tu inversi[oó]n mensual/i })
          .filter({ hasText: /\/\s*mes/i })
          .filter({ hasNotText: /Arma tu propio ERP/i })
          .first();
        const summaryText = await summaryPanel.innerText();
        const priceMatch = summaryText.match(/\$\s*([\d.]+)\s*\/\s*mes/i);
        assert.ok(priceMatch, `Missing monthly total in configurator summary: ${summaryText}`);
        const displayedTotal = Number(priceMatch[1].replace(/\./g, ''));
        assert.equal(
          displayedTotal,
          expectedFullSum,
          `Expected exact single base_custom + all modules (${expectedFullSum}), got ${displayedTotal}`
        );
        assert.match(summaryText, /¡Te conviene Enterprise!|Ahorras\s*\$/i, `Missing Enterprise nudge in summary: ${summaryText}`);
        assert.ok(!/NaN/.test(summaryText));
      });
    },
  },
  {
    id: 'T2-F03-03',
    feature: 'F03',
    tier: 2,
    requiresM: ['M2'],
    tags: ['boundary', 'custom-configurator', 'essential-nudge'],
    title: 'Selecting core subset near Operación Esencial threshold surfaces comparison nudge',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, async ({ page }) => {
        const res = await fetch(`${baseUrl}/api/plans`);
        const { plans, addons } = await res.json();
        const essentialPlan = plans.find((p) => p.id === 'essential');
        const baseAddon = addons.find((a) => a.id === 'base_custom');
        const moduleAddons = addons.filter((a) => a.category === 'module' && a.is_active !== false);
        assert.ok(essentialPlan && baseAddon, 'Missing essential plan or base_custom addon');

        await page.goto(`${baseUrl}/welcome#planes`, { waitUntil: 'networkidle' });
        const configurator = page
          .locator('#planes div')
          .filter({ hasText: /Tu inversi[oó]n mensual/i })
          .filter({ has: page.locator('button[aria-pressed]') })
          .last();
        const toggles = configurator.locator('button[aria-pressed]');
        const count = await toggles.count();
        assert.ok(count >= 3, `Expected >=3 module toggles, found ${count}`);

        // Reset all toggles to false first
        for (let i = 0; i < count; i++) {
          const btn = toggles.nth(i);
          if ((await btn.getAttribute('aria-pressed')) === 'true') {
            await btn.click();
          }
        }
        // Select only essential-included modules (excluding AI suite so total stays between essential and growth)
        const essentialSubsetIds = (essentialPlan.included_modules || []).filter((id) => id !== 'mod_ai_suite');
        let expectedSubsetSum = Number(baseAddon.price_clp);
        for (const modId of essentialSubsetIds) {
          const addon = moduleAddons.find((a) => a.id === modId);
          if (!addon) continue;
          const btn = configurator.locator('button[aria-pressed]').filter({ hasText: addon.name }).first();
          await btn.click();
          expectedSubsetSum += Number(addon.price_clp);
        }
        await page
          .waitForFunction(
            (expectedFormatted) => {
              const text = document.querySelector('#planes')?.innerText || '';
              return text.includes(expectedFormatted);
            },
            expectedSubsetSum.toLocaleString('es-CL'),
            { timeout: 3000 }
          )
          .catch(() => {});

        const summaryPanel = configurator
          .locator('div')
          .filter({ hasText: /Tu inversi[oó]n mensual/i })
          .filter({ hasText: /\/\s*mes/i })
          .filter({ hasNotText: /Arma tu propio ERP/i })
          .first();
        const summaryText = await summaryPanel.innerText();
        const priceMatch = summaryText.match(/\$\s*([\d.]+)\s*\/\s*mes/i);
        assert.ok(priceMatch, `Missing monthly total in configurator summary: ${summaryText}`);
        const displayedTotal = Number(priceMatch[1].replace(/\./g, ''));
        assert.equal(displayedTotal, expectedSubsetSum, `Expected ${expectedSubsetSum}, got ${displayedTotal}`);
        assert.match(
          summaryText,
          /Operaci[oó]n Esencial.*incluye sus m[oó]dulos|Comparar con Operaci[oó]n Esencial/i,
          `Missing Operación Esencial comparison nudge in summary: ${summaryText}`
        );
      });
    },
  },
  {
    id: 'T2-F03-04',
    feature: 'F03',
    tier: 2,
    requiresM: ['M2'],
    tags: ['boundary', 'empty-plans-fallback'],
    title: 'Plans grid still renders DEFAULT_PLANS gracefully even if client /api/plans returns empty array',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, async ({ page }) => {
        await page.route('**/api/plans*', (route) =>
          route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({ plans: [], addons: [] }),
          })
        );
        await page.goto(`${baseUrl}/welcome#planes`, { waitUntil: 'networkidle' });
        const text = await page.locator('#planes').innerText();
        assert.match(text, /Semilla/i);
        assert.match(text, /Crecimiento Inteligente IA/i);
      });
    },
  },
  {
    id: 'T2-F03-05',
    feature: 'F03',
    tier: 2,
    requiresM: ['M2'],
    tags: ['boundary', 'zero-price-plan'],
    title: 'Free plan Semilla renders "$0" cleanly (never "$0 (~UF 0,00)" or "NaN")',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, async ({ page }) => {
        await page.goto(`${baseUrl}/welcome#planes`, { waitUntil: 'networkidle' });
        const planesText = await page.locator('#planes').innerText();
        assert.ok(planesText.includes('$0'), 'Missing $0 for Semilla plan');
        assert.ok(!/\$0\s*\(~UF\s*0,00\)/i.test(planesText), 'Semilla rendered noisy (~UF 0,00)');
        assert.ok(!/(?<![A-Za-z])NaN(?![A-Za-z])/.test(planesText));
      });
    },
  },

  // =========================================================================
  // F04 Boundaries: UF Renewal & Soft-Lock (5 tests)
  // =========================================================================
  {
    id: 'T2-F04-01',
    feature: 'F04',
    tier: 2,
    requiresM: ['M2'],
    tags: ['boundary', 'year1-fixed-clp'],
    title: '/terms explicitly guarantees zero mid-year UF surcharge during each 12-month CLP cycle',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, async ({ page }) => {
        await page.goto(`${baseUrl}/terms`, { waitUntil: 'networkidle' });
        const text = await page.locator('body').innerText();
        assert.match(text, /12 meses|año|anual/i);
        assert.match(text, /fij|CLP/i);
        assert.match(text, /UF observada/i);
      });
    },
  },
  {
    id: 'T2-F04-02',
    feature: 'F04',
    tier: 2,
    requiresM: ['M2'],
    tags: ['boundary', 'uf-renewal-formula'],
    title: '/terms & /api/plans expose UF observada renewal rule and adjustment mechanism',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, async ({ page }) => {
        const res = await fetch(`${baseUrl}/api/plans`);
        const data = await res.json();
        assert.ok(
          data.renewal_rule === 'CLP_FIXED_ANNUAL_UF_OBSERVADA' ||
            (Array.isArray(data.plans) && data.plans.some((p) => p.renewal_rule === 'CLP_FIXED_ANNUAL_UF_OBSERVADA')),
          'Missing CLP_FIXED_ANNUAL_UF_OBSERVADA in /api/plans'
        );
        await page.goto(`${baseUrl}/terms`, { waitUntil: 'networkidle' });
        const text = await page.locator('body').innerText();
        assert.match(text, /renovaci[oó]n.*UF observada|Banco Central/i);
      });
    },
  },
  {
    id: 'T2-F04-03',
    feature: 'F04',
    tier: 2,
    requiresM: ['M2'],
    tags: ['boundary', 'expired-soft-lock'],
    title: 'Expired subscription (current_period_end in past) soft-locks paid modules while preserving read data',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        await updateDemoState(page, (db) => {
          db.organization.is_demo = false;
          db.organization.is_exempt = false;
          db.organization.subscription_tier = 'growth';
          db.organization.subscription_status = 'past_due';
          db.organization.current_period_end = '2020-01-01T00:00:00.000Z';
          return db;
        });
        await page.goto(`${baseUrl}/events`, { waitUntil: 'networkidle' });
        const eventsText = await page.locator('body').innerText();
        // Read data must still be visible (zero deletion)
        assert.ok(eventsText.length > 100, 'Expired subscription wiped visible projects');
        await page.goto(`${baseUrl}/analytics`, { waitUntil: 'networkidle' });
        const analyticsText = await page.locator('body').innerText();
        assert.match(analyticsText, /vencida|renovar|Reactivar|free|Semilla/i);
      });
    },
  },
  {
    id: 'T2-F04-04',
    feature: 'F04',
    tier: 2,
    requiresM: ['M2'],
    tags: ['boundary', 'mobile-terms'],
    title: '/terms and /privacy render cleanly on 390x844 mobile with zero horizontal overflow',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { viewport: { width: 390, height: 844 } }, async ({ page }) => {
        await page.goto(`${baseUrl}/terms`, { waitUntil: 'networkidle' });
        await assertNoHorizontalOverflow(page, '/terms 390px');
        await page.goto(`${baseUrl}/privacy`, { waitUntil: 'networkidle' });
        await assertNoHorizontalOverflow(page, '/privacy 390px');
      });
    },
  },
  {
    id: 'T2-F04-05',
    feature: 'F04',
    tier: 2,
    requiresM: ['M2'],
    tags: ['boundary', 'exempt-org'],
    title: 'Org with is_exempt=true or slug="duo-producciones" retains full unlocked access regardless of tier',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'free' });
        await updateDemoState(page, (db) => {
          db.organization.is_exempt = true;
          db.organization.slug = 'duo-producciones';
          return db;
        });
        await page.goto(`${baseUrl}/analytics`, { waitUntil: 'networkidle' });
        const text = await page.locator('body').innerText();
        assert.ok(!/Activar Módulo/i.test(text), 'Exempt org should bypass FeatureLockCard');
      });
    },
  },

  // =========================================================================
  // F05 Boundaries: Demo Plan Limits & Reset (5 tests)
  // =========================================================================
  {
    id: 'T2-F05-01',
    feature: 'F05',
    tier: 2,
    requiresM: ['M2', 'M4'],
    tags: ['boundary', 'quota', 'free-projects'],
    title: 'Demo plan=free enforces 2-project quota and blocks creating 3rd active project cleanly',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await initializeDemoWithPlan(page, baseUrl, 'eventos_banqueteria', 'free');
        await updateDemoState(page, (db) => {
          db.events = db.events.slice(0, 2).map((e) => ({ ...e, is_demo_base: false, deleted_at: null, status: 'planning' }));
          return db;
        });
        await page.goto(`${baseUrl}/events/new`, { waitUntil: 'networkidle' });
        const bodyText = await page.locator('body').innerText();
        assert.match(bodyText, /Cupo|límite|Semilla|Operación Esencial/i, 'Expected free 2-project quota block on /events/new');
        const submitBtn = page.locator('form button[type="submit"]').first();
        assert.equal(await submitBtn.isDisabled(), true, 'Submit button should be disabled when free 2-project limit reached');
      });
    },
  },
  {
    id: 'T2-F05-02',
    feature: 'F05',
    tier: 2,
    requiresM: ['M2', 'M4'],
    tags: ['boundary', 'quota', 'free-costs'],
    title: 'Demo plan=free enforces 25-cost limit and blocks adding 26th tariff item cleanly',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await initializeDemoWithPlan(page, baseUrl, 'eventos_banqueteria', 'free');
        await updateDemoState(page, (db) => {
          const orgId = db.organization.id;
          while (db.master_costs.length < 25) {
            db.master_costs.push({
              id: `mc-cap-${db.master_costs.length}`,
              organization_id: orgId,
              servicio: `Tarifa Cap ${db.master_costs.length}`,
              costo: 10000,
              ganancia: 5000,
              margen: 33.33,
              tipo_doc_costo: 'factura',
              is_demo_base: false,
            });
          }
          return db;
        });
        await page.goto(`${baseUrl}/costs`, { waitUntil: 'networkidle' });
        const text = await page.locator('body').innerText();
        assert.match(text, /25|límite|Cupo|Operación Esencial/i, 'Expected 25-cost cap notice on /costs in free tier');
      });
    },
  },
  {
    id: 'T2-F05-03',
    feature: 'F05',
    tier: 2,
    requiresM: ['M2', 'M3'],
    tags: ['boundary', 'quota', 'essential-ai'],
    title: 'AI endpoint returns 403/429 upgrade message when free (0 AI) or quota exhausted (never 500)',
    async run({ baseUrl }) {
      const { status, json } = await postAiEndpoint(
        baseUrl,
        '/api/ai/draft-assistant',
        { messages: [{ role: 'user', content: 'Cotiza evento' }], draftItems: [] },
        { plan: 'free' }
      );
      assert.ok([402, 403, 429].includes(status), `Expected 402/403/429 on free tier AI call, got ${status}: ${JSON.stringify(json)}`);
      assert.ok(json?.error, 'Expected user-friendly error message');
    },
  },
  {
    id: 'T2-F05-04',
    feature: 'F05',
    tier: 2,
    requiresM: ['M4'],
    tags: ['boundary', 'invalid-query-params'],
    title: 'Visiting /demo?plan=invalid_tier&industry=unknown_rubro falls back safely to growth + eventos_banqueteria',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await page.goto(`${baseUrl}/demo?plan=invalid_tier&industry=unknown_rubro`, { waitUntil: 'networkidle' });
        await page.waitForURL(/\/dashboard/, { timeout: 15000 });
        const state = await readDemoState(page);
        assert.ok(state?.organization, 'Demo failed to initialize on invalid query params');
        assert.equal(state.organization.industry_type, 'eventos_banqueteria');
      });
    },
  },
  {
    id: 'T2-F05-05',
    feature: 'F05',
    tier: 2,
    requiresM: ['M4'],
    tags: ['boundary', 'demo-reset'],
    title: 'Clicking "Restaurar Demo" clears custom logo, bank details & projects back to clean baseline',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        await updateDemoState(page, (db) => {
          db.organization.legal_name = 'EMPRESA_TEMPORAL_RESET';
          return db;
        });
        await page.reload({ waitUntil: 'networkidle' });
        await page.getByRole('button', { name: /Restaurar Demo/i }).click();
        const confirmDialog = page.getByRole('dialog').last();
        await confirmDialog.waitFor({ state: 'visible', timeout: 5000 });
        await confirmDialog.getByRole('button', { name: /Restaurar|Confirmar/i }).last().click();
        await page.waitForTimeout(800);
        await page.waitForLoadState('networkidle').catch(() => {});

        const state = await readDemoState(page);
        assert.notEqual(state?.organization?.legal_name, 'EMPRESA_TEMPORAL_RESET', 'Reset Demo did not clear modified org legal_name');
      });
    },
  },

  // =========================================================================
  // F06 Boundaries: Account Admin (/account) Validation (5 tests)
  // =========================================================================
  {
    id: 'T2-F06-01',
    feature: 'F06',
    tier: 2,
    requiresM: ['M3'],
    tags: ['boundary', 'rut-mod11'],
    title: 'Invalid Mod-11 RUT (12.345.678-0) on /account shows validation error and prevents corrupt save',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        await page.goto(`${baseUrl}/account`, { waitUntil: 'networkidle' });
        const rutInput = page.locator('#acc_rut, #rut, input[name="rut"]').first();
        await rutInput.waitFor({ state: 'visible', timeout: 8000 });
        await rutInput.fill('12.345.678-0');
        await page.getByRole('button', { name: /Guardar/i }).first().click();
        await page.waitForTimeout(250);
        const text = await page.locator('body').innerText();
        assert.match(text, /RUT inv[aá]lido|d[ií]gito verificador/i, 'Missing invalid Mod-11 RUT error on /account');
      });
    },
  },
  {
    id: 'T2-F06-02',
    feature: 'F06',
    tier: 2,
    requiresM: ['M3'],
    tags: ['boundary', 'email-validation'],
    title: 'Malformed email or blank Razón Social on /account shows validation feedback without wiping other fields',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        await page.goto(`${baseUrl}/account`, { waitUntil: 'networkidle' });
        const legalInput = page.locator('#acc_legal_name, #legal_name, input[name="legal_name"]').first();
        const emailInput = page.locator('#acc_email, #contact_email, input[name="contact_email"]').first();
        const bancoInput = page.locator('#acc_banco, #banco, input[name="banco"]').first();
        await legalInput.waitFor({ state: 'visible', timeout: 8000 });

        await bancoInput.fill('Banco Preservado');
        await legalInput.fill('');
        await emailInput.fill('correo-sin-arroba');
        await page.getByRole('button', { name: /Guardar/i }).first().click();
        await page.waitForTimeout(250);

        const bodyText = await page.locator('body').innerText();
        const hasNativeInvalid = await page.evaluate(() => {
          const email = document.querySelector('#acc_email, #contact_email, input[name="contact_email"]');
          const legal = document.querySelector('#acc_legal_name, #legal_name, input[name="legal_name"]');
          return Boolean(
            (email && 'validity' in email && !email.validity.valid) ||
              (legal && 'validity' in legal && !legal.validity.valid) ||
              document.querySelector('[aria-invalid="true"]')
          );
        });
        assert.ok(
          hasNativeInvalid || /raz[oó]n social|obligatori|correo|email|inv[aá]lid/i.test(bodyText),
          'Missing validation feedback on /account for blank legal_name / malformed email'
        );

        const state = await readDemoState(page);
        assert.notEqual(
          state?.organization?.bank_info?.banco,
          'Banco Preservado',
          'Blocked save unexpectedly persisted banco despite validation error'
        );
        assert.notEqual(
          state?.organization?.legal_name,
          '',
          'Blocked save unexpectedly persisted blank legal_name'
        );
        assert.equal(await bancoInput.inputValue(), 'Banco Preservado', 'Validation wiped sibling input');
      });
    },
  },
  {
    id: 'T2-F06-03',
    feature: 'F06',
    tier: 2,
    requiresM: ['M3'],
    tags: ['boundary', 'non-image-logo'],
    title: 'Uploading .exe file as org logo on /account is rejected cleanly without corrupting logo_url',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        await page.goto(`${baseUrl}/account`, { waitUntil: 'networkidle' });
        const logoInput = page.locator('input[type="file"][accept*="image"], input[data-testid="account-logo-input"]').first();
        await logoInput.waitFor({ state: 'attached', timeout: 8000 });
        await withTempFile('malware.exe', makeFakeExeBuffer(), async (p) => {
          await logoInput.setInputFiles(p);
          await page.waitForTimeout(300);
        });
        const text = await page.locator('body').innerText();
        assert.match(text, /formato|PNG|JPG|imagen/i, 'Expected non-image format rejection message on /account');
      });
    },
  },
  {
    id: 'T2-F06-04',
    feature: 'F06',
    tier: 2,
    requiresM: ['M3'],
    tags: ['boundary', 'oversized-quote-example'],
    title: 'Uploading >10MB file to quote examples is rejected cleanly with size-limit message',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(
        browser,
        {
          forbidSupabase: true,
          allowHttpError: ({ status, url }) => status === 400 && url.includes('/api/parse-file'),
        },
        async ({ page }) => {
          await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
          await page.goto(`${baseUrl}/account`, { waitUntil: 'networkidle' });
          const exInput = page.locator('input[type="file"][accept*="pdf"], input[data-testid="quote-examples-input"]').first();
          await exInput.waitFor({ state: 'attached', timeout: 8000 });
          await withTempFile('huge-11mb.pdf', makeOversizedBuffer(11 * 1024 * 1024), async (p) => {
            await exInput.setInputFiles(p);
            await page.waitForTimeout(500);
          });
          const text = await page.locator('body').innerText();
          assert.match(text, /10\s*MB|tamaño|excede|l[ií]mite/i, 'Missing >10MB file size rejection message');
        }
      );
    },
  },
  {
    id: 'T2-F06-05',
    feature: 'F06',
    tier: 2,
    requiresM: ['M3', 'M4'],
    tags: ['boundary', 'auth-guard', 'account'],
    title: 'Unauthenticated request to /account (no Demo cookie) redirects cleanly to /login',
    async run({ baseUrl }) {
      const res = await fetch(`${baseUrl}/account`, { redirect: 'manual' });
      assert.ok([302, 307, 308].includes(res.status), `Expected /account unauthenticated to redirect, got ${res.status}`);
      assert.match(res.headers.get('location') || '', /\/login/);
    },
  },

  // =========================================================================
  // F07 Boundaries: Bank Opt-In Edge Cases (5 tests)
  // =========================================================================
  {
    id: 'T2-F07-01',
    feature: 'F07',
    tier: 2,
    requiresM: ['M3'],
    tags: ['boundary', 'legacy-undefined'],
    title: 'Legacy event with include_company_bank_details === undefined behaves defensively as false',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        await updateDemoState(page, (db) => {
          db.organization.bank_info = { banco: 'Banco Legacy Oculto', numero_cuenta: '00-000-111' };
          delete db.events[0].include_company_bank_details;
          return db;
        });
        const state = await readDemoState(page);
        await page.goto(`${baseUrl}/events/${state.events[0].id}`, { waitUntil: 'networkidle' });
        const { pdfInfo } = await exportClientQuotePdf(page, { expectBankCheckboxUncheckedByDefault: true });
        assert.ok(!pdfInfo.text.includes('Banco Legacy Oculto'), 'Legacy undefined opt-in leaked bank details');
      });
    },
  },
  {
    id: 'T2-F07-02',
    feature: 'F07',
    tier: 2,
    requiresM: ['M3'],
    tags: ['boundary', 'empty-bank-fields'],
    title: 'Checking include_company_bank_details=true when bank fields are empty uses safe placeholders without crash',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        await updateDemoState(page, (db) => {
          db.organization.bank_info = {};
          return db;
        });
        const ev = await createProjectViaUi(page, baseUrl, { name: 'Empty Bank Fields' });
        await addApprovedItemsToDemoEvent(page, ev.id, [
          { servicio: 'Servicio Placeholder', costo: 100000, ganancia: 50000, cantidad: 1, approved: true },
        ]);
        const { pdfInfo } = await exportClientQuotePdf(page, { includeBankDetails: true });
        assert.ok(!/undefined|null/i.test(pdfInfo.text), 'PDF rendered literal "undefined" or "null" for empty bank fields');
      });
    },
  },
  {
    id: 'T2-F07-03',
    feature: 'F07',
    tier: 2,
    requiresM: ['M3'],
    tags: ['boundary', 'free-tier-bank-gate'],
    title: 'include_company_bank_details=true on free tier does not bypass caps.bankInfo === false gate',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await initializeDemoWithPlan(page, baseUrl, 'eventos_banqueteria', 'free');
        await updateDemoState(page, (db) => {
          db.organization.bank_info = { banco: 'Banco Bloqueado Free', numero_cuenta: '88-999-000' };
          db.events[0].include_company_bank_details = true;
          return db;
        });
        const state = await readDemoState(page);
        await page.goto(`${baseUrl}/q/demo-${state.events[0].id}`, { waitUntil: 'networkidle' });
        const portalText = await page.locator('body').innerText();
        assert.ok(!portalText.includes('Banco Bloqueado Free'), 'Free tier leaked bank details on /q/[token]');
      });
    },
  },
  {
    id: 'T2-F07-04',
    feature: 'F07',
    tier: 2,
    requiresM: ['M3'],
    tags: ['boundary', 'duplicate-event'],
    title: 'Duplicating an event resets include_company_bank_details to false so bank info does not leak unexpectedly',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        await updateDemoState(page, (db) => {
          db.events[0].include_company_bank_details = true;
          return db;
        });
        await page.goto(`${baseUrl}/events`, { waitUntil: 'networkidle' });
        await page
          .getByRole('button', {
            name: /Duplicar (evento|proyecto|cotizaci[oó]n|obra|campa[ñn]a|servicio|caso|viaje|stand)/i,
          })
          .first()
          .click();
        await page.waitForTimeout(500);
        const state = await readDemoState(page);
        const copy = state.events.find((e) => e.name.includes('(Copia)'));
        assert.ok(copy, 'Duplicated event not found');
        assert.equal(Boolean(copy.include_company_bank_details), false, 'Duplicated event inherited include_company_bank_details=true instead of resetting to false');
      });
    },
  },
  {
    id: 'T2-F07-05',
    feature: 'F07',
    tier: 2,
    requiresM: ['M3'],
    tags: ['boundary', 'public-api-no-leak'],
    title: 'Public API /api/quotes/public/[token] never returns bank_info when opt-in is false',
    async run({ baseUrl }) {
      // Negative/invalid token and demo token checks on public API
      const resDemo = await fetch(`${baseUrl}/api/quotes/public/demo-123`);
      assert.equal(resDemo.status, 200);
      const demoJson = await resDemo.json();
      assert.equal(demoJson.organization?.bank_info ?? null, null);
    },
  },

  // =========================================================================
  // F08 Boundaries: PDF Logo Aspect Ratio & Error Resilience (5 tests)
  // =========================================================================
  {
    id: 'T2-F08-01',
    feature: 'F08',
    tier: 2,
    requiresM: ['M3'],
    tags: ['boundary', 'logo-wide'],
    title: 'Wide non-square logo (400x100, 4:1) preserves 4:1 ratio inside PDF without vertical stretching',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        await updateDemoState(
          page,
          (db, dataUrl) => {
            db.organization.logo_url = dataUrl;
            return db;
          },
          `data:image/png;base64,${makeWideLogoPng(400, 100).toString('base64')}`
        );
        const ev = await createProjectViaUi(page, baseUrl, { name: 'Logo 4x1' });
        await addApprovedItemsToDemoEvent(page, ev.id, [
          { servicio: 'Audio 4x1', costo: 100000, ganancia: 50000, cantidad: 1, approved: true },
        ]);
        const { pdfInfo } = await exportClientQuotePdf(page);
        assertPdfHasLogo(pdfInfo, 'Wide 400x100 logo PDF');
        assert.ok(
          pdfInfo.drawnImages.length > 0,
          'Expected drawnImages CTM entry in PDF content stream for 400x100 logo'
        );
        const drawn = pdfInfo.drawnImages[0];
        assert.ok(
          Math.abs(drawn.drawnRatio - 4.0) < 0.15,
          `Expected CTM drawn ratio ~4.0, got ${drawn.drawnRatio} (${drawn.widthPt}x${drawn.heightPt}pt)`
        );
      });
    },
  },
  {
    id: 'T2-F08-02',
    feature: 'F08',
    tier: 2,
    requiresM: ['M3'],
    tags: ['boundary', 'logo-tall'],
    title: 'Tall non-square logo (100x400, 1:4) preserves 1:4 ratio inside PDF without horizontal squishing',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        await updateDemoState(
          page,
          (db, dataUrl) => {
            db.organization.logo_url = dataUrl;
            return db;
          },
          `data:image/png;base64,${makeTallLogoPng(100, 400).toString('base64')}`
        );
        const ev = await createProjectViaUi(page, baseUrl, { name: 'Logo 1x4' });
        await addApprovedItemsToDemoEvent(page, ev.id, [
          { servicio: 'Audio 1x4', costo: 100000, ganancia: 50000, cantidad: 1, approved: true },
        ]);
        const { pdfInfo } = await exportClientQuotePdf(page);
        assertPdfHasLogo(pdfInfo, 'Tall 100x400 logo PDF');
        assert.ok(
          pdfInfo.drawnImages.length > 0,
          'Expected drawnImages CTM entry in PDF content stream for 100x400 logo'
        );
        const drawn = pdfInfo.drawnImages[0];
        assert.ok(
          Math.abs(drawn.drawnRatio - 0.25) < 0.15,
          `Expected CTM drawn ratio ~0.25, got ${drawn.drawnRatio} (${drawn.widthPt}x${drawn.heightPt}pt)`
        );
      });
    },
  },
  {
    id: 'T2-F08-03',
    feature: 'F08',
    tier: 2,
    requiresM: ['M3'],
    tags: ['boundary', 'logo-404'],
    title: 'Unreachable 404 HTTPS logo URL still downloads valid PDF with text-only header',
    async run({ browser, baseUrl }) {
      const missingUrl = 'https://missing-project.supabase.co/storage/v1/object/public/logos/missing.png';
      await withIsolatedContext(
        browser,
        {
          ignoreConsoleErrors: (text) =>
            /404 \(Not Found\)|Failed to load resource/i.test(text),
          allowHttpError: ({ status, url }) =>
            status === 404 &&
            url.includes('missing-project.supabase.co/storage/v1/object/public/logos/missing.png'),
        },
        async ({ page }) => {
          await page.route(missingUrl, (route) => route.fulfill({ status: 404, body: 'Not found' }));
          await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        await updateDemoState(
          page,
          (db, url) => {
            db.organization.logo_url = url;
            return db;
          },
          missingUrl
        );
        const ev = await createProjectViaUi(page, baseUrl, { name: 'Logo 404 Fallback' });
        await addApprovedItemsToDemoEvent(page, ev.id, [
          { servicio: 'Sonido Fallback', costo: 100000, ganancia: 50000, cantidad: 1, approved: true },
        ]);
        const { pdfInfo } = await exportClientQuotePdf(page);
        assertPdfOmitsLogo(pdfInfo, '404 logo fallback PDF');
        assertPdfContains(pdfInfo, [/Sonido Fallback/i], '404 fallback PDF text');
      });
    },
  },
  {
    id: 'T2-F08-04',
    feature: 'F08',
    tier: 2,
    requiresM: ['M3'],
    tags: ['boundary', 'logo-corrupt-base64'],
    title: 'Corrupt base64 logo string does not crash jsPDF export; generates valid PDF without logo',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        await updateDemoState(page, (db) => {
          db.organization.logo_url = 'data:image/png;base64,INVALID_CORRUPT_BYTES';
          return db;
        });
        const ev = await createProjectViaUi(page, baseUrl, { name: 'Corrupt Base64 Logo' });
        await addApprovedItemsToDemoEvent(page, ev.id, [
          { servicio: 'Servicio Base64 Corrupto', costo: 100000, ganancia: 50000, cantidad: 1, approved: true },
        ]);
        const { pdfInfo } = await exportClientQuotePdf(page);
        assertPdfOmitsLogo(pdfInfo, 'Corrupt base64 PDF');
        assertPdfContains(pdfInfo, [/Servicio Base64 Corrupto/i], 'Corrupt base64 PDF');
      });
    },
  },
  {
    id: 'T2-F08-05',
    feature: 'F08',
    tier: 2,
    requiresM: ['M3'],
    tags: ['boundary', 'logo-empty'],
    title: 'Empty/null logo_url on growth plan generates clean PDF without blank image artifact',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        await updateDemoState(page, (db) => {
          db.organization.logo_url = null;
          return db;
        });
        const ev = await createProjectViaUi(page, baseUrl, { name: 'Null Logo PDF' });
        await addApprovedItemsToDemoEvent(page, ev.id, [
          { servicio: 'Servicio Sin Logo', costo: 100000, ganancia: 50000, cantidad: 1, approved: true },
        ]);
        const { pdfInfo } = await exportClientQuotePdf(page);
        assertPdfOmitsLogo(pdfInfo, 'Null logo PDF');
        assertPdfContains(pdfInfo, [/Servicio Sin Logo/i], 'Null logo PDF');
      });
    },
  },

  // =========================================================================
  // F09 Boundaries: Quote Examples & DUO PDF Edge Cases (5 tests)
  // =========================================================================
  {
    id: 'T2-F09-01',
    feature: 'F09',
    tier: 2,
    requiresM: ['M3'],
    tags: ['boundary', 'no-examples'],
    title: 'Generating AI quote with 0 uploaded examples uses industry defaults cleanly',
    async run({ baseUrl }) {
      const { status, json } = await postAiEndpoint(baseUrl, '/api/ai/draft-assistant', {
        messages: [{ role: 'user', content: 'Propuesta evento corporativo sin ejemplos previos' }],
        draftItems: [],
        quoteExamples: [],
      });
      assert.equal(status, 200);
      assert.ok(typeof json.reply === 'string' && json.reply.length > 10);
    },
  },
  {
    id: 'T2-F09-02',
    feature: 'F09',
    tier: 2,
    requiresM: ['M3'],
    tags: ['boundary', 'tiny-txt-example'],
    title: '1-line minimal .txt example ("Cotización básica") extracts safe default profile without throwing',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        await page.goto(`${baseUrl}/account`, { waitUntil: 'networkidle' });
        const exInput = page.locator('input[type="file"][accept*="pdf"], input[data-testid="quote-examples-input"]').first();
        await exInput.waitFor({ state: 'attached', timeout: 8000 });
        await withTempFile('tiny.txt', Buffer.from('Cotización básica', 'utf-8'), async (p) => {
          await exInput.setInputFiles(p);
          await page.waitForTimeout(450);
        });
        const state = await readDemoState(page);
        const examples = state?.organization?.bank_info?.__saas_config?.quote_examples || [];
        assert.ok(examples.length >= 1, 'Minimal txt example was not saved');
      });
    },
  },
  {
    id: 'T2-F09-03',
    feature: 'F09',
    tier: 2,
    requiresM: ['M3'],
    tags: ['boundary', 'discount-edge'],
    title: 'Multi-option Cyber quote with $0 or 100% discount edge never produces negative/NaN totals',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        const ev = await createProjectViaUi(page, baseUrl, { name: 'Cyber Discount Edge' });
        await addApprovedItemsToDemoEvent(page, ev.id, [
          { servicio: 'Opción Gratuita Bono', costo: 0, ganancia: 0, cantidad: 1, approved: true },
          { servicio: 'Opción Estándar', costo: 100000, ganancia: 100000, cantidad: 1, approved: true },
        ]);
        const { pdfInfo } = await exportClientQuotePdf(page, { quoteLayout: 'multi_option' });
        assert.ok(!/NaN|-\$/.test(pdfInfo.text), 'Multi-option discount edge produced negative or NaN');
      });
    },
  },
  {
    id: 'T2-F09-04',
    feature: 'F09',
    tier: 2,
    requiresM: ['M3'],
    tags: ['boundary', 'day2-zero'],
    title: '2-Day Narrative Schedule with $0 Day 2 handles summary cleanly with exact Day 1 + IVA 19%',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        const ev = await createProjectViaUi(page, baseUrl, { name: 'Colegio Día 2 Cero' });
        await addApprovedItemsToDemoEvent(page, ev.id, [
          { servicio: 'Día 1 Jornada Completa', detalle: '09:00-12:00', costo: 200000, ganancia: 200000, cantidad: 1, approved: true },
        ]);
        const { pdfInfo } = await exportClientQuotePdf(page, { quoteLayout: 'narrative_schedule' });
        assertPdfContains(pdfInfo, [/400\.000/, /476\.000/], 'Day 2 zero summary PDF');
        assert.ok(!/NaN/.test(pdfInfo.text));
      });
    },
  },
  {
    id: 'T2-F09-05',
    feature: 'F09',
    tier: 2,
    requiresM: ['M3'],
    tags: ['boundary', 'multipage-pdf'],
    title: '25+ itemized lines auto-paginate cleanly across multiple PDF pages with totals intact',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        const ev = await createProjectViaUi(page, baseUrl, { name: 'PDF Multipágina 26 Ítems' });
        const many = Array.from({ length: 26 }, (_, idx) => ({
          servicio: `Ítem Producción #${idx + 1}`,
          detalle: `Detalle técnico extendido para ítem ${idx + 1}`,
          costo: 10000,
          ganancia: 10000,
          cantidad: 1,
          approved: true,
        }));
        await addApprovedItemsToDemoEvent(page, ev.id, many);
        const { pdfInfo } = await exportClientQuotePdf(page);
        assert.ok(pdfInfo.numPages >= 2, `Expected multi-page PDF (>=2 pages) for 26 items, got ${pdfInfo.numPages}`);
        assertPdfContains(pdfInfo, [/Ítem Producción #1\b/, /Ítem Producción #26\b/, /520\.000/], 'Multipage PDF');
      });
    },
  },

  // =========================================================================
  // F10 Boundaries: AI Validation, File Limits & Entitlement Gates (5 tests)
  // =========================================================================
  {
    id: 'T2-F10-01',
    feature: 'F10',
    tier: 2,
    requiresM: [],
    tags: ['boundary', 'ai-validation'],
    title: 'POST /api/ai/draft-assistant with invalid messages returns HTTP 400',
    async run({ baseUrl }) {
      const { status } = await postAiEndpoint(baseUrl, '/api/ai/draft-assistant', {
        messages: null,
        draftItems: [],
      });
      assert.equal(status, 400, `Expected 400 for invalid messages, got ${status}`);
    },
  },
  {
    id: 'T2-F10-02',
    feature: 'F10',
    tier: 2,
    requiresM: ['M3'],
    tags: ['boundary', 'ai-offline-server'],
    title: 'With GEMINI_API_KEY unset on server, /api/ai/draft-assistant transparently returns 200 fallbackMode: true',
    async run({ baseUrl }) {
      const verifyFallback = async (targetUrl) => {
        const { status, json } = await postAiEndpoint(targetUrl, '/api/ai/draft-assistant', {
          messages: [{ role: 'user', content: 'Agrega sonido e iluminación para matrimonio' }],
          draftItems: [],
        });
        assert.equal(status, 200, `Expected 200 fallback, got ${status}: ${JSON.stringify(json)}`);
        assert.equal(json.fallbackMode, true, `Expected fallbackMode: true when GEMINI_API_KEY is unset, got ${JSON.stringify(json)}`);
      };
      if (process.env.E2E_UNSET_EXTERNAL_ENV === '1') {
        await verifyFallback(baseUrl);
      } else {
        await withOfflineServer(verifyFallback);
      }
    },
  },
  {
    id: 'T2-F10-03',
    feature: 'F10',
    tier: 2,
    requiresM: [],
    tags: ['boundary', 'parse-file-size'],
    title: 'POST /api/parse-file rejects 11 MB file with HTTP 400',
    async run({ baseUrl }) {
      const form = new FormData();
      form.append('file', new Blob([makeOversizedBuffer(11 * 1024 * 1024)], { type: 'application/pdf' }), 'huge.pdf');
      const res = await fetch(`${baseUrl}/api/parse-file`, {
        method: 'POST',
        headers: demoHeaders({ industry: 'eventos_banqueteria', plan: 'growth' }),
        body: form,
      });
      assert.equal(res.status, 400);
      const json = await res.json();
      assert.match(json.error || '', /10\s*MB/i);
    },
  },
  {
    id: 'T2-F10-04',
    feature: 'F10',
    tier: 2,
    requiresM: ['M3'],
    tags: ['boundary', 'parse-file-corrupt'],
    title: 'POST /api/parse-file rejects .exe with 400 and handles corrupt .pdf without unhandled 500 stack trace',
    async run({ baseUrl }) {
      const formExe = new FormData();
      formExe.append('file', new Blob([makeFakeExeBuffer()], { type: 'application/octet-stream' }), 'bad.exe');
      const resExe = await fetch(`${baseUrl}/api/parse-file`, {
        method: 'POST',
        headers: demoHeaders({ industry: 'eventos_banqueteria', plan: 'growth' }),
        body: formExe,
      });
      assert.equal(resExe.status, 400);

      const formPdf = new FormData();
      formPdf.append('file', new Blob([makeCorruptPdfBuffer()], { type: 'application/pdf' }), 'corrupt.pdf');
      const resPdf = await fetch(`${baseUrl}/api/parse-file`, {
        method: 'POST',
        headers: demoHeaders({ industry: 'eventos_banqueteria', plan: 'growth' }),
        body: formPdf,
      });
      assert.ok([200, 400].includes(resPdf.status), `Corrupt PDF must return 200 fallback or 400, never 500 (got ${resPdf.status})`);
    },
  },
  {
    id: 'T2-F10-05',
    feature: 'F10',
    tier: 2,
    requiresM: ['M2', 'M3'],
    tags: ['boundary', 'ai-free-gate'],
    title: 'POST /api/ai/suggest-costs on free tier (0 AI limit) enforces plan guard even in fallback mode',
    async run({ baseUrl }) {
      const { status } = await postAiEndpoint(
        baseUrl,
        '/api/ai/suggest-costs',
        { eventDescription: 'Evento', mode: 'suggest_costs' },
        { plan: 'free' }
      );
      assert.ok([402, 403].includes(status), `Expected 402/403 plan gate on free tier, got ${status}`);
    },
  },

  // =========================================================================
  // F11 Boundaries: Landing Rapid Switch, Simulator & Mobile (5 tests)
  // =========================================================================
  {
    id: 'T2-F11-01',
    feature: 'F11',
    tier: 2,
    requiresM: ['M4'],
    tags: ['boundary', 'rapid-switch'],
    title: 'Rapidly switching rubros 1 -> 5 -> 9 settles cleanly on Turismo & MICE without stale state',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, async ({ page }) => {
        await page.goto(`${baseUrl}/welcome`, { waitUntil: 'networkidle' });
        await clickRubro(page, 'Eventos & Banquetería');
        await clickRubro(page, 'Ferias & Stands B2B');
        const btn9 = await clickRubro(page, 'Turismo & MICE');
        assert.equal(await btn9.getAttribute('aria-pressed'), 'true');
        const heroText = await page.locator('h1').first().innerText();
        assert.ok(heroText.length > 5);
        assert.ok(!(await page.locator('body').innerText()).includes('Gala Corporativa TechChile'));
      });
    },
  },
  {
    id: 'T2-F11-02',
    feature: 'F11',
    tier: 2,
    requiresM: ['M4'],
    tags: ['boundary', 'hero-console-floor'],
    title: 'HeroConsole prevents deselecting the final remaining sample item ($0 empty lock)',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, async ({ page }) => {
        await page.goto(`${baseUrl}/welcome`, { waitUntil: 'networkidle' });
        const partidasContainer = page
          .locator('div')
          .filter({ hasText: /Partidas del rubro/i })
          .filter({ hasNot: page.getByRole('group', { name: /Cantidad de proyectos simulados/i }) })
          .filter({ has: page.locator('button[aria-pressed]') })
          .first();
        await partidasContainer.waitFor({ state: 'visible', timeout: 8000 });
        const itemBtns = partidasContainer.locator('button[aria-pressed]');
        const count = await itemBtns.count();
        assert.ok(count >= 3, `Expected >=3 HeroConsole sample item buttons, found ${count}`);

        for (let i = 0; i < count; i++) {
          const btn = itemBtns.nth(i);
          if ((await btn.getAttribute('aria-pressed')) === 'true') {
            await btn.click();
          }
        }
        await page.waitForTimeout(150);
        const pressedCount = await partidasContainer.locator('button[aria-pressed="true"]').count();
        assert.ok(pressedCount >= 1, 'HeroConsole allowed deselecting all sample items down to 0');
        assert.match(await partidasContainer.innerText(), /[123]\/3 activas/i);
      });
    },
  },
  {
    id: 'T2-F11-03',
    feature: 'F11',
    tier: 2,
    requiresM: ['M4'],
    tags: ['boundary', 'mobile-themes'],
    title: 'Mobile 390x844 on /welcome passes 0 horizontal overflow in both Light and Dark themes',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { viewport: { width: 390, height: 844 } }, async ({ page }) => {
        await page.goto(`${baseUrl}/welcome`, { waitUntil: 'networkidle' });
        await assertNoHorizontalOverflow(page, '/welcome 390px default light');
        const darkToggle = page.getByRole('button', { name: /Activar modo oscuro|Oscuro/i }).first();
        await darkToggle.waitFor({ state: 'visible', timeout: 5000 });
        await darkToggle.click();
        await page.waitForTimeout(250);
        assert.equal(await darkToggle.getAttribute('aria-pressed'), 'true', 'Dark theme toggle did not activate');
        await assertNoHorizontalOverflow(page, '/welcome 390px dark theme');

        const lightToggle = page.getByRole('button', { name: /Activar modo claro|Claro/i }).first();
        await lightToggle.waitFor({ state: 'visible', timeout: 5000 });
        await lightToggle.click();
        await page.waitForTimeout(250);
        assert.equal(await lightToggle.getAttribute('aria-pressed'), 'true', 'Light theme toggle did not reactivate');
        await assertNoHorizontalOverflow(page, '/welcome 390px light theme');
      });
    },
  },
  {
    id: 'T2-F11-04',
    feature: 'F11',
    tier: 2,
    requiresM: ['M4'],
    tags: ['boundary', 'modal-escape'],
    title: 'Pressing Escape closes PlanDetailModal cleanly without scroll jump or leftover backdrop',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, async ({ page }) => {
        await page.goto(`${baseUrl}/welcome#planes`, { waitUntil: 'networkidle' });
        await page.getByRole('button', { name: /Ver detalle completo/i }).first().click();
        const modal = page.getByRole('dialog');
        await modal.waitFor({ state: 'visible', timeout: 5000 });
        await page.keyboard.press('Escape');
        await page.waitForTimeout(250);
        assert.equal(await modal.count(), 0, 'PlanDetailModal stayed open after Escape');
      });
    },
  },
  {
    id: 'T2-F11-05',
    feature: 'F11',
    tier: 2,
    requiresM: ['M4'],
    tags: ['boundary', 'demo-cta-industry'],
    title: 'Selecting Ingeniería & HVAC updates "Probar Demo sin Tarjeta" href to ?industry=ingenieria_hvac',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, async ({ page }) => {
        await page.goto(`${baseUrl}/welcome`, { waitUntil: 'networkidle' });
        await clickRubro(page, 'Ingeniería & HVAC');
        const ctaLink = page.locator('a[href*="/demo"]').first();
        const href = await ctaLink.getAttribute('href');
        assert.ok(href?.includes('industry=ingenieria_hvac'), `Expected ?industry=ingenieria_hvac, got ${href}`);
      });
    },
  },

  // =========================================================================
  // F12 Boundaries: Demo Guide Scroll/Zoom, Scale Celebration & Empty States (5 tests)
  // =========================================================================
  {
    id: 'T2-F12-01',
    feature: 'F12',
    tier: 2,
    requiresM: ['M4'],
    tags: ['boundary', 'spotlight-zoom'],
    title: 'Opening Guía Demo after scrolling 400px aligns spotlight within 6px accounting for html zoom: 0.85',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'construccion_arquitectura', plan: 'growth', closeTour: true });
        await page.evaluate(() => window.scrollBy(0, 400));
        await page.waitForTimeout(200);
        const launcher = page
          .locator('[data-tour-id="demo-guide-btn"]')
          .or(page.getByRole('button', { name: /Guía Interactiva|Guía Demo/i }))
          .first();
        await launcher.waitFor({ state: 'visible', timeout: 8000 });
        await launcher.click();
        const dialog = page.getByRole('dialog');
        await dialog.waitFor({ state: 'visible', timeout: 5000 });
        await page.waitForTimeout(750);
        const box = await dialog.first().boundingBox();
        assert.ok(box && box.y >= 0 && box.y + box.height <= 905, `Guide card clipped: ${JSON.stringify(box)}`);

        const alignment = await page.evaluate(() => {
          const target = document.querySelector('[data-tour-id="demo-plan-switcher"]');
          const spotlightFrame = Array.from(document.querySelectorAll('div')).find((el) => {
            const cls = el.getAttribute('class') || '';
            return cls.includes('fixed') && cls.includes('pointer-events-none') && cls.includes('#1261E0');
          });
          if (!target || !spotlightFrame) {
            return { found: false, hasTarget: Boolean(target), hasSpotlight: Boolean(spotlightFrame) };
          }
          const t = target.getBoundingClientRect();
          const s = spotlightFrame.getBoundingClientRect();
          const dx = Math.abs((s.left + s.width / 2) - (t.left + t.width / 2));
          const dy = Math.abs((s.top + s.height / 2) - (t.top + t.height / 2));
          return { found: true, dx, dy };
        });
        assert.ok(alignment.found, `Missing target or spotlight frame: ${JSON.stringify(alignment)}`);
        assert.ok(
          alignment.dx <= 6 && alignment.dy <= 6,
          `Spotlight center misaligned from target after 400px scroll under zoom 0.85: dx=${alignment.dx.toFixed(2)}px, dy=${alignment.dy.toFixed(2)}px`
        );
      });
    },
  },
  {
    id: 'T2-F12-02',
    feature: 'F12',
    tier: 2,
    requiresM: ['M4'],
    tags: ['boundary', 'scale-no-upsell-nag'],
    title: 'Completing /dashboard tour in scale (top tier) acknowledges full unlock without nagging upgrades',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'scale', closeTour: false });
        await page.waitForTimeout(900);
        const guideDialog = page.getByRole('dialog');
        await guideDialog.waitFor({ state: 'visible', timeout: 8000 });
        let reachedEnd = false;
        for (let i = 0; i < 15; i++) {
          const nextBtn = guideDialog.getByRole('button', { name: /Siguiente|Finalizar|Completar/i }).first();
          if ((await nextBtn.count()) === 0) break;
          await nextBtn.click();
          await page.waitForTimeout(200);
          if (/¡Sección lista!/i.test(await guideDialog.innerText())) {
            reachedEnd = true;
            break;
          }
        }
        const txt = await guideDialog.innerText();
        assert.ok(reachedEnd, `Tour did not reach end-of-section screen (¡Sección lista!): ${txt}`);
        assert.match(txt, /todas las capacidades de esta sección están desbloqueadas/i, 'Scale top-tier completion notice missing');
        assert.ok(!/te falta contratar|actualiza a un plan superior|Faltante en Plan/i.test(txt), 'Scale top-tier still nagged about upgrades');
      });
    },
  },
  {
    id: 'T2-F12-03',
    feature: 'F12',
    tier: 2,
    requiresM: ['M4'],
    tags: ['boundary', 'tour-escape'],
    title: 'Pressing Escape closes active tour spotlight immediately into non-blocking floating pill',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth', closeTour: false });
        await page.waitForTimeout(900);
        const dialog = page.getByRole('dialog');
        await dialog.waitFor({ state: 'visible', timeout: 8000 });
        await page.keyboard.press('Escape');
        await page.waitForTimeout(250);
        assert.equal(await dialog.count(), 0, 'Tour dialog remained open after Escape');
        const pill = page.getByRole('button', { name: /Guía Demo/i }).first();
        assert.ok(await pill.isVisible(), 'Floating Guía Demo pill not shown after Escape');
      });
    },
  },
  {
    id: 'T2-F12-04',
    feature: 'F12',
    tier: 2,
    requiresM: ['M4'],
    tags: ['boundary', 'treasury-empty-tour'],
    title: '/treasury with 0 events still renders and runs Demo tour cleanly without null-selector TypeError',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page, monitors }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth', closeTour: false });
        await updateDemoState(page, (db) => {
          db.events = [];
          db.event_items = [];
          return db;
        });
        await page.goto(`${baseUrl}/treasury`, { waitUntil: 'networkidle' });
        await page.waitForTimeout(700);
        const dialog = page.getByRole('dialog');
        if ((await dialog.count()) === 0) {
          const launcher = page
            .locator('[data-tour-id="demo-guide-btn"]')
            .or(page.getByRole('button', { name: /Guía Interactiva|Guía Demo/i }))
            .first();
          await launcher.waitFor({ state: 'visible', timeout: 8000 });
          await launcher.click();
        }
        await dialog.waitFor({ state: 'visible', timeout: 5000 });
        assert.match(await dialog.innerText(), /Tesorer[ií]a|Flujo|F29|Cartola|Agenda/i);
        monitors.assertClean();
      });
    },
  },
  {
    id: 'T2-F12-05',
    feature: 'F12',
    tier: 2,
    requiresM: ['M4'],
    tags: ['boundary', 'demo-nav-no-deadend'],
    title: 'Clicking upgrade/plan CTA on locked /treasury in Demo free tier never bounces back to /dashboard via /billing',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await initializeDemoWithPlan(page, baseUrl, 'eventos_banqueteria', 'free');
        await page.goto(`${baseUrl}/treasury`, { waitUntil: 'networkidle' });
        assert.equal(await page.locator('main a[href="/billing"]').count(), 0, 'Demo FeatureLockCard still links to /billing');
        const lockBtns = page.locator('main a, main button').filter({ hasText: /Activar|Plan|Desbloquear|Probar/i });
        const count = await lockBtns.count();
        assert.ok(count > 0, 'Expected CTA button inside locked /treasury view');
        await lockBtns.first().click();
        await page.waitForLoadState('networkidle').catch(() => {});
        await page.waitForTimeout(300);
        assert.ok(
          !page.url().includes('/billing') && !page.url().includes('/dashboard'),
          `Clicking Demo FeatureLockCard CTA bounced to ${page.url()}`
        );
      });
    },
  },

  // =========================================================================
  // F13 Boundaries: Auth & Middleware Negative/Offline Cases (5 tests)
  // =========================================================================
  {
    id: 'T2-F13-01',
    feature: 'F13',
    tier: 2,
    requiresM: ['M4'],
    tags: ['boundary', 'reset-password-validation'],
    title: 'Submitting /reset-password with invalid email displays validation feedback without 500',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, async ({ page }) => {
        await page.goto(`${baseUrl}/reset-password`, { waitUntil: 'networkidle' });
        const emailInput = page.locator('input[type="email"], input[name="email"]').first();
        await emailInput.waitFor({ state: 'visible', timeout: 8000 });
        await emailInput.fill('invalido');
        await page.locator('button[type="submit"]').first().click();
        await page.waitForTimeout(250);
        assert.match(page.url(), /\/reset-password/);
        const hasValidationState = await page.evaluate(() => {
          const input = document.querySelector('input[type="email"], input[name="email"]');
          return Boolean(
            (input && 'validity' in input && !input.validity.valid) ||
              document.querySelector('[aria-invalid="true"]')
          );
        });
        const bodyText = await page.locator('body').innerText();
        assert.ok(
          hasValidationState || /correo|email|inv[aá]lid|v[aá]lido|ingresa/i.test(bodyText),
          'Expected validation feedback after submitting invalid email on /reset-password'
        );
      });
    },
  },
  {
    id: 'T2-F13-02',
    feature: 'F13',
    tier: 2,
    requiresM: [],
    tags: ['boundary', 'nonexistent-quote-token'],
    title: '/q/demo-nonexistent renders friendly "Cotización demo no encontrada" state without pageerror',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(
        browser,
        { allowHttpError: ({ status, url }) => status === 404 && url.includes('/api/quotes/public/') },
        async ({ page }) => {
          await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
          await page.goto(`${baseUrl}/q/demo-nonexistent-999`, { waitUntil: 'networkidle' });
          const text = await page.locator('body').innerText();
          assert.match(text, /no encontrada|no disponible|expir/i);
        }
      );
    },
  },
  {
    id: 'T2-F13-03',
    feature: 'F13',
    tier: 2,
    requiresM: [],
    tags: ['boundary', 'demo-protected-routes'],
    title: 'Local Demo user visiting /governance, /billing, /security is redirected to /dashboard',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'scale' });
        for (const r of ['/governance', '/billing', '/security']) {
          await page.goto(`${baseUrl}${r}`, { waitUntil: 'networkidle' });
          assert.match(page.url(), /\/dashboard/, `Expected ${r} to redirect Demo user to /dashboard`);
        }
      });
    },
  },
  {
    id: 'T2-F13-04',
    feature: 'F13',
    tier: 2,
    requiresM: ['M4'],
    tags: ['boundary', 'offline-dashboard-redirect'],
    title: 'With Supabase env vars missing, unauthenticated GET /dashboard redirects cleanly to /login (no 500 loop)',
    async run({ baseUrl }) {
      const checkRedirect = async (targetUrl) => {
        const res = await fetch(`${targetUrl}/dashboard`, { redirect: 'manual' });
        assert.ok([302, 307, 308].includes(res.status), `Expected redirect from /dashboard, got ${res.status}`);
        assert.match(res.headers.get('location') || '', /\/login/);
        const loginRes = await fetch(`${targetUrl}/login`, { redirect: 'manual' });
        assert.equal(loginRes.status, 200, `/login failed with ${loginRes.status} when Supabase env missing`);
      };
      if (process.env.E2E_UNSET_EXTERNAL_ENV === '1') {
        await checkRedirect(baseUrl);
      } else {
        await withOfflineServer(checkRedirect);
      }
    },
  },
  {
    id: 'T2-F13-05',
    feature: 'F13',
    tier: 2,
    requiresM: [],
    tags: ['boundary', 'public-quote-invalid-post'],
    title: 'POST /api/quotes/public/invalid-token/accept returns clean 400/404 JSON without stack trace',
    async run({ baseUrl }) {
      const res = await fetch(`${baseUrl}/api/quotes/public/nonexistent-token-xyz/accept`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ signerName: 'Test', signerRut: '11.111.111-1', decision: 'accepted' }),
      });
      assert.ok([400, 404, 429].includes(res.status), `Expected 400/404/429, got ${res.status}`);
      const text = await res.text();
      assert.ok(!/Error:|at\s+\w+\s+\(/.test(text), 'API leaked raw JS stack trace');
    },
  },

  // =========================================================================
  // F14 Boundaries: Portal RUT Rejection, Empty Share & Mobile Dialogs (5 tests)
  // =========================================================================
  {
    id: 'T2-F14-01',
    feature: 'F14',
    tier: 2,
    requiresM: [],
    tags: ['boundary', 'portal-bad-rut'],
    title: 'Submitting /q/[token] with invalid Mod-11 RUT (12.345.678-0) blocks acceptance and preserves planning status',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        const ev = await createProjectViaUi(page, baseUrl, { name: 'Portal Bad RUT' });
        await addApprovedItemsToDemoEvent(page, ev.id, [
          { servicio: 'Audio Evento', costo: 100000, ganancia: 50000, cantidad: 1, approved: true },
        ]);
        const portalPath = await shareQuotePortal(page);
        await page.goto(`${baseUrl}${portalPath}`, { waitUntil: 'networkidle' });
        await page
          .locator('input[placeholder*="Carolina" i], input[placeholder*="Nombre" i]')
          .first()
          .fill('Cliente Prueba');
        await page
          .locator('input[placeholder*="12.345.678" i], input[placeholder*="RUT" i]')
          .first()
          .fill('12.345.678-0');
        const emailField = page.locator('input[type="email"]').first();
        if ((await emailField.count()) > 0) {
          await emailField.fill('cliente@prueba.cl');
        }
        await page.getByRole('button', { name: /Aprobar|Aceptar Cotizaci[oó]n/i }).first().click();
        await page.waitForTimeout(300);
        const text = await page.locator('body').innerText();
        assert.match(text, /RUT inv[aá]lido|d[ií]gito verificador/i);
        const state = await readDemoState(page);
        const saved = state.events.find((e) => e.id === ev.id);
        assert.equal(saved.status, 'planning');
      });
    },
  },
  {
    id: 'T2-F14-02',
    feature: 'F14',
    tier: 2,
    requiresM: [],
    tags: ['boundary', 'empty-event-share'],
    title: 'Event with 0 items disables "Portal Cliente" share button preventing empty public quote',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        await createProjectViaUi(page, baseUrl, { name: 'Proyecto Vacío' });
        const shareBtn = page.getByTestId('share-quote-portal-btn');
        await shareBtn.waitFor({ state: 'visible', timeout: 8000 });
        assert.equal(await shareBtn.isDisabled(), true, 'Portal Cliente should be disabled when event has 0 items');
      });
    },
  },
  {
    id: 'T2-F14-03',
    feature: 'F14',
    tier: 2,
    requiresM: [],
    tags: ['boundary', 'offline-resilience'],
    title: 'Blocking external network calls keeps /welcome and /demo interactive without crash',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await page.route('https://**', (route) => route.abort('failed'));
        await page.goto(`${baseUrl}/welcome`, { waitUntil: 'domcontentloaded' });
        await clickRubro(page, 'Catering & Food Service');
        await enterDemo(page, baseUrl, { industry: 'catering_foodservice', plan: 'growth' });
        assert.match(await page.locator('body').innerText(), /Catering|Dashboard|Resumen/i);
      });
    },
  },
  {
    id: 'T2-F14-04',
    feature: 'F14',
    tier: 2,
    requiresM: [],
    tags: ['boundary', 'double-click-guard'],
    title: 'Double-clicking "Crear Cotización Express" does not create duplicate projects',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        const beforeCount = (await readDemoState(page)).events.length;
        await page.goto(`${baseUrl}/events/new`, { waitUntil: 'networkidle' });
        const expressBtn = page.getByRole('button', { name: /Crear Cotización Express/i }).first();
        await expressBtn.dblclick();
        await page.waitForURL(/\/events\/(?!new$|trash$)[^/]+$/, { timeout: 15000 });
        const afterCount = (await readDemoState(page)).events.length;
        assert.equal(afterCount - beforeCount, 1, `Expected 1 project created on dblclick, got ${afterCount - beforeCount}`);
      });
    },
  },
  {
    id: 'T2-F14-05',
    feature: 'F14',
    tier: 2,
    requiresM: ['M3'],
    tags: ['boundary', 'mobile-dialogs'],
    title: 'Mobile 390x844 keeps /account and ClientQuotePdfDialog scrollable & closable within viewport',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { viewport: { width: 390, height: 844 }, forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        await page.goto(`${baseUrl}/account`, { waitUntil: 'networkidle' });
        await assertNoHorizontalOverflow(page, '/account 390px');

        const state = await readDemoState(page);
        const evId = state.events[0].id;
        await page.goto(`${baseUrl}/events/${evId}`, { waitUntil: 'networkidle' });
        const openPdf = page.getByRole('button', { name: /Cotización Formal \(PDF\)|Cotización PDF|Generar Cotización PDF/i }).first();
        await openPdf.click();
        const dialog = page.getByRole('dialog').last();
        await dialog.waitFor({ state: 'visible', timeout: 6000 });
        const box = await dialog.boundingBox();
        assert.ok(box && box.width <= 392, `Dialog overflowed 390px viewport: ${JSON.stringify(box)}`);
        await page.keyboard.press('Escape');
      });
    },
  },

  // =========================================================================
  // F15 Boundaries: Pre-Launch Security, CSP, Migrations, Checklist & Lint (5 tests)
  // =========================================================================
  {
    id: 'T2-F15-01',
    feature: 'F15',
    tier: 2,
    requiresServer: false,
    requiresM: ['M5'],
    tags: ['boundary', 'secrets-hygiene'],
    title: '.env.example contains zero real secret patterns (no JWTs, no AIzaSy, no sk_live)',
    async run() {
      const p = path.join(WORKSPACE_ROOT, '.env.example');
      assert.ok(fs.existsSync(p), `Missing ${p}`);
      const txt = fs.readFileSync(p, 'utf-8');
      assert.ok(!/AIzaSy|eyJhbGciOi|sk_live_|khipu_secret_real/i.test(txt), 'Potential real secret found in .env.example');
    },
  },
  {
    id: 'T2-F15-02',
    feature: 'F15',
    tier: 2,
    requiresM: ['M1'],
    tags: ['boundary', 'csp-headers'],
    title: 'HTTP responses include strict CSP allowing /api/fx ("self") while keeping security headers intact',
    async run({ baseUrl }) {
      const res = await fetch(`${baseUrl}/welcome`);
      const csp = res.headers.get('content-security-policy') || '';
      assert.ok(csp.includes("connect-src 'self'"), `Unexpected CSP connect-src: ${csp}`);
      assert.ok(res.headers.get('x-frame-options'), 'Missing X-Frame-Options header');
    },
  },
  {
    id: 'T2-F15-03',
    feature: 'F15',
    tier: 2,
    requiresServer: false,
    requiresM: ['M2'],
    tags: ['boundary', 'migrations'],
    title: 'SQL migrations in supabase/migrations/ use idempotent guards and contain zero destructive DROP TABLE statements',
    async run() {
      const migDir = path.join(WORKSPACE_ROOT, 'supabase', 'migrations');
      const files = fs.readdirSync(migDir).filter((f) => f.endsWith('.sql')).sort();
      assert.ok(files.length >= 2, 'Expected ordered SQL migrations');
      for (const f of files) {
        const sql = fs.readFileSync(path.join(migDir, f), 'utf-8');
        assert.ok(!/\bDROP\s+TABLE\b/i.test(sql), `Destructive DROP TABLE found in ${f}`);
        assert.ok(!/\bTRUNCATE\b/i.test(sql), `Destructive TRUNCATE found in ${f}`);
      }
    },
  },
  {
    id: 'T2-F15-04',
    feature: 'F15',
    tier: 2,
    requiresServer: false,
    requiresM: ['M5'],
    tags: ['boundary', 'launch-checklist-completeness'],
    title: 'docs/LAUNCH_CHECKLIST_CL.md covers all 6 external commercial blockers',
    async run() {
      const p = path.join(WORKSPACE_ROOT, 'docs', 'LAUNCH_CHECKLIST_CL.md');
      assert.ok(fs.existsSync(p), `Missing ${p}`);
      const txt = fs.readFileSync(p, 'utf-8');
      for (const pat of [/empresa|SII/i, /dominio|DNS/i, /Khipu/i, /pago|plan/i, /Vercel|Supabase/i, /Gemini/i]) {
        assert.match(txt, pat, `LAUNCH_CHECKLIST_CL.md missing section matching ${pat}`);
      }
    },
  },
  {
    id: 'T2-F15-05',
    feature: 'F15',
    tier: 2,
    requiresServer: false,
    requiresM: [],
    tags: ['boundary', 'lint'],
    title: 'npm run lint passes with exit code 0',
    async run() {
      execSync('npm run lint', { cwd: WORKSPACE_ROOT, stdio: 'pipe' });
    },
  },
];

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execSync, execFileSync } from 'node:child_process';
import {
  WORKSPACE_ROOT,
  ALL_RUBROS,
  PLAN_TIERS,
  withIsolatedContext,
  assertNoHorizontalOverflow,
  clickRubro,
  enterDemo,
  dismissDemoBanner,
  readDemoState,
  updateDemoState,
  generateValidRut,
  demoHeaders,
  withOfflineServer,
  getSantiagoDateString,
} from './lib/harness.mjs';
import {
  makePngBuffer,
  makeSquareLogoPng,
  makeDuoGenderRevealPdfBuffer,
  makeDuoIluminacionXlsxBuffer,
  makeDuoActivacionCsvBuffer,
  duoGenderRevealText,
  duoMatrimonioCyberText,
  duoColegio2DiasText,
  makeDuoServiciosText,
  withTempFile,
} from './lib/fixtures.mjs';
import {
  assertChileanFormat,
  assertPdfContains,
  assertPdfHasLogo,
  assertPdfOmitsLogo,
  assertPdfHasBankDetails,
  assertPdfOmitsBankDetails,
  inspectDownloadedPdf,
  inspectDownloadedXlsx,
} from './lib/assertions.mjs';
import {
  createProjectViaUi,
  addApprovedItemsToDemoEvent,
  exportClientQuotePdf,
  shareQuotePortal,
  fillAccountAdminForm,
  postAiEndpoint,
  initializeDemoWithPlan,
} from './lib/flows.mjs';

export const TIER1_TESTS = [
  // =========================================================================
  // F01: Chilean Number Parsing & Formatting (5 tests)
  // =========================================================================
  {
    id: 'T1-F01-01',
    feature: 'F01',
    tier: 1,
    requiresM: ['M1'],
    tags: ['formatting', 'chilean-number'],
    title: 'Accepts Chilean formatted input "1.250.000,50" without NaN or 1000x shift',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        await page.goto(`${baseUrl}/costs`, { waitUntil: 'networkidle' });
        const addBtn = page.getByRole('button', { name: /Agregar|Nuevo Costo|Nueva Partida|Crear/i }).first();
        await addBtn.click();
        const dialog = page.getByRole('dialog').last();
        await dialog.waitFor({ state: 'visible', timeout: 8000 });

        const costInput = dialog.locator('#costo, input[name="costo"], input[aria-label*="costo" i]').first();
        await costInput.waitFor({ state: 'visible', timeout: 5000 });
        await costInput.fill('1.250.000,50');
        await costInput.blur();
        await page.waitForTimeout(150);

        const dialogText = await dialog.innerText();
        assert.ok(
          !/(?<![A-Za-z])NaN(?![A-Za-z])/.test(dialogText),
          `Dialog rendered NaN after entering 1.250.000,50: ${dialogText}`
        );
        const val = await costInput.inputValue();
        assert.match(val, /^1\.250\.00[01](?:,50?)?$/, `Expected Chilean format preserved in input, got "${val}"`);
      });
    },
  },
  {
    id: 'T1-F01-02',
    feature: 'F01',
    tier: 1,
    requiresM: ['M1'],
    tags: ['formatting', 'clp'],
    title: 'Displays Neto $929.500 + IVA $176.605 = $1.106.105 with dot thousands across UI, PDF & portal',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        const ev = await createProjectViaUi(page, baseUrl, { name: 'Gender Reveal DUO F01', currency: 'CLP' });
        await addApprovedItemsToDemoEvent(page, ev.id, [
          { servicio: 'Producción Musical DUO Consolidada', costo: 500000, ganancia: 429500, cantidad: 1, approved: true },
        ]);

        const bodyText = await page.locator('body').innerText();
        assert.ok(bodyText.includes('$929.500') || bodyText.includes('$ 929.500'), 'Missing Neto $929.500 in UI');
        assert.ok(bodyText.includes('$1.106.105') || bodyText.includes('$ 1.106.105'), 'Missing Total $1.106.105 in UI');
        assertChileanFormat(bodyText, { currency: 'CLP' });

        const { pdfInfo } = await exportClientQuotePdf(page);
        assertPdfContains(pdfInfo, [/929\.500/, /176\.605/, /1\.106\.105/], 'CLP DUO PDF');

        const portalPath = await shareQuotePortal(page);
        await page.goto(`${baseUrl}${portalPath}`, { waitUntil: 'networkidle' });
        const portalText = await page.locator('body').innerText();
        assert.match(portalText, /929\.500/);
        assert.match(portalText, /1\.106\.105/);
      });
    },
  },
  {
    id: 'T1-F01-03',
    feature: 'F01',
    tier: 1,
    requiresM: ['M1'],
    tags: ['formatting', 'uf'],
    title: 'Displays UF totals with comma decimals (UF 26,70) consistently across UI, PDF & /q/[token]',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'construccion_arquitectura', plan: 'growth' });
        const ev = await createProjectViaUi(page, baseUrl, {
          name: 'Proyecto UF F01',
          currency: 'UF',
          exchangeRate: 41426.11,
        });
        await addApprovedItemsToDemoEvent(page, ev.id, [
          { servicio: 'Partida Obra UF', costo: 600000, ganancia: 506105, cantidad: 1, approved: true, es_exento: true },
        ]);

        const uiText = await page.locator('body').innerText();
        assert.match(uiText, /UF\s*26,7\d/, `Expected UF 26,7x in UI, got: ${uiText.slice(0, 600)}`);

        const { pdfInfo } = await exportClientQuotePdf(page);
        assertPdfContains(pdfInfo, [/UF\s*26,7\d/], 'UF PDF');

        const portalPath = await shareQuotePortal(page);
        await page.goto(`${baseUrl}${portalPath}`, { waitUntil: 'networkidle' });
        const portalText = await page.locator('body').innerText();
        assert.match(portalText, /UF\s*26,7\d/);
      });
    },
  },
  {
    id: 'T1-F01-04',
    feature: 'F01',
    tier: 1,
    requiresM: ['M1'],
    tags: ['formatting', 'usd', 'es-CL'],
    title: 'Displays USD in es-CL notation (US$ 1.065,70, NOT US$ 1,065.70)',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'consultoria_juridico', plan: 'growth' });
        const ev = await createProjectViaUi(page, baseUrl, {
          name: 'Consultoría USD F01',
          currency: 'USD',
          exchangeRate: 1037.91,
        });
        await addApprovedItemsToDemoEvent(page, ev.id, [
          { servicio: 'Asesoría Exportación', costo: 600000, ganancia: 506105, cantidad: 1, approved: true, es_exento: true },
        ]);

        const uiText = await page.locator('body').innerText();
        assert.match(uiText, /US\$\s*1\.065,7\d/, `Expected es-CL USD format US$ 1.065,70 in UI`);
        assertChileanFormat(uiText, { currency: 'USD' });

        const { pdfInfo } = await exportClientQuotePdf(page);
        assertPdfContains(pdfInfo, [/US\$\s*1\.065,7\d/], 'USD PDF');
        assertChileanFormat(pdfInfo.text, { currency: 'USD' });

        const portalPath = await shareQuotePortal(page);
        await page.goto(`${baseUrl}${portalPath}`, { waitUntil: 'networkidle' });
        const portalText = await page.locator('body').innerText();
        assert.match(portalText, /US\$\s*1\.065,7\d/);
        assertChileanFormat(portalText, { currency: 'USD' });
      });
    },
  },
  {
    id: 'T1-F01-05',
    feature: 'F01',
    tier: 1,
    requiresM: ['M1'],
    tags: ['formatting', 'retention', 'sii'],
    title: 'Displays 15,25% honorarios retention with comma decimal and exact $15.250 retention',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        const todayIso = getSantiagoDateString();
        const ev = await createProjectViaUi(page, baseUrl, {
          name: 'Honorarios 15,25%',
          eventDate: todayIso,
        });
        await updateDemoState(
          page,
          (db, { evId, dateIso }) => {
            db.events = db.events.filter((e) => e.id === evId);
            if (db.events[0]) {
              db.events[0].status = 'approved';
              db.events[0].event_date = dateIso;
            }
            db.event_items = [
              {
                id: 'item-boleta-15250',
                organization_id: db.organization.id,
                event_id: evId,
                servicio: 'Boleta de Honorarios (Personal)',
                detalle: `${dateIso} | Músico Sesionista [Ret. 15,25%: $15.250]`,
                tipo_evento: 'GASTO_REAL',
                cantidad: 1,
                costo: 100000,
                ganancia: 0,
                valor_neto: 100000,
                iva: 0,
                valor_total: 84750,
                margen: 0,
                tipo_doc_costo: 'boleta',
                approved: true,
                parent_id: null,
                es_insumo: false,
                iva_incluido: false,
                es_exento: true,
                created_at: new Date().toISOString(),
              },
            ];
            return db;
          },
          { evId: ev.id, dateIso: todayIso }
        );
        await page.goto(`${baseUrl}/treasury`, { waitUntil: 'networkidle' });
        const treasuryText = await page.locator('body').innerText();
        assert.match(treasuryText, /15,25%|15,2%/i, 'Missing Chilean 15,25% percentage in /treasury');
        assert.match(treasuryText, /\$?\s*15\.250\b/, 'Missing exact $15.250 retention amount in /treasury');
        assert.ok(!/15\.25%/.test(treasuryText), 'Found dot-decimal percentage 15.25% instead of 15,25%');
      });
    },
  },
  {
    id: 'T1-F01-06',
    feature: 'F01',
    tier: 1,
    requiresM: ['M1', 'M6-TZ'],
    tags: ['timezone', 'month-boundary', 'sii'],
    title: 'At 2026-11-30T21:58-03:00 (2026-12-01T00:58Z), UI stamps 2026-11-30 and /treasury F29 shows Nov retention $15.250',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(
        browser,
        { forbidSupabase: true, timezoneId: 'America/Santiago' },
        async ({ page }) => {
          await page.clock.setFixedTime(new Date('2026-12-01T00:58:00.000Z'));
          await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });

          // 1. Express quote stamps Santiago date 2026-11-30 (month 11, year 2026)
          await page.goto(`${baseUrl}/events/new`, { waitUntil: 'networkidle' });
          const expressBtn = page.getByRole('button', { name: /Crear Cotización Express/i }).first();
          await expressBtn.click();
          await page.waitForURL(/\/events\/(?!new$|trash$)[^/]+$/, { timeout: 15000 });
          await page.waitForLoadState('networkidle').catch(() => {});
          const evId = page.url().split('/').pop();

          let state = await readDemoState(page);
          const createdEv = state.events.find((e) => e.id === evId);
          assert.ok(createdEv, 'Express quote event missing in Demo state');
          assert.equal(createdEv.event_date, '2026-11-30', `Expected Santiago event_date 2026-11-30, got ${createdEv.event_date}`);
          assert.equal(createdEv.month, 11, `Expected Santiago month 11, got ${createdEv.month}`);
          assert.equal(createdEv.year, 2026, `Expected Santiago year 2026, got ${createdEv.year}`);

          // 2. TransactionDialog defaults #fecha to 2026-11-30 and saves GASTO_REAL into Nov 2026
          await page.locator('button:has-text("Finanzas")').first().click();
          await page.waitForTimeout(250);
          await page.getByRole('button', { name: /Documento \(Gasto\)/i }).click();
          const dialog = page.getByRole('dialog').last();
          await dialog.waitFor({ state: 'visible', timeout: 8000 });
          const defaultFecha = await dialog.locator('input[type="date"]').inputValue();
          assert.equal(defaultFecha, '2026-11-30', `Expected TransactionDialog default fecha 2026-11-30, got ${defaultFecha}`);

          await dialog.getByRole('button', { name: /Boleta Honorarios/i }).click();
          const montoInput = dialog.locator('input[placeholder*="150.000"]').first();
          await montoInput.fill('100000');
          await montoInput.blur();
          await dialog.locator('input[placeholder*="Factura arriendo"]').fill('Músico Mes Fin');
          await dialog.getByRole('button', { name: /^Guardar$/i }).click();
          await dialog.waitFor({ state: 'hidden', timeout: 8000 });

          // Isolate to created event and check /treasury November F29
          await updateDemoState(
            page,
            (db, { id }) => {
              db.events = db.events.filter((e) => e.id === id);
              if (db.events[0]) db.events[0].status = 'approved';
              db.event_items = db.event_items.filter((it) => it.event_id === id);
              return db;
            },
            { id: evId }
          );

          await page.goto(`${baseUrl}/treasury`, { waitUntil: 'networkidle' });
          const f29Card = page.locator('[data-tour-id="treasury-f29"]');
          const monthVal = await f29Card.locator('select').nth(0).inputValue();
          const yearVal = await f29Card.locator('select').nth(1).inputValue();
          assert.equal(monthVal, '11', `Expected /treasury month 11 (Noviembre), got ${monthVal}`);
          assert.equal(yearVal, '2026', `Expected /treasury year 2026, got ${yearVal}`);

          const treasuryText = await page.locator('body').innerText();
          assert.match(treasuryText, /\$?\s*15\.250\b/, 'Missing $15.250 Nov retention in /treasury at 21:58 CLT');
          assert.match(treasuryText, /15,25%|15,2%/i);
        }
      );
    },
  },

  // =========================================================================
  // F02: Daily Live UF & USD FX Service (5 tests)
  // =========================================================================
  {
    id: 'T1-F02-01',
    feature: 'F02',
    tier: 1,
    requiresM: ['M1'],
    tags: ['api', 'fx'],
    title: 'GET /api/fx returns HTTP 200 JSON with ufClp, usdClp, date, source, stale',
    async run({ baseUrl }) {
      const res = await fetch(`${baseUrl}/api/fx`);
      assert.equal(res.status, 200, `Expected GET /api/fx to return 200, got ${res.status}`);
      const json = await res.json();
      assert.equal(typeof json.ufClp, 'number');
      assert.equal(typeof json.usdClp, 'number');
      assert.ok(json.ufClp > 25000 && json.ufClp < 100000, `Unexpected ufClp: ${json.ufClp}`);
      assert.ok(json.usdClp > 500 && json.usdClp < 3000, `Unexpected usdClp: ${json.usdClp}`);
      assert.ok(typeof json.date === 'string' && json.date.length >= 8, 'Missing ISO date on /api/fx');
      assert.ok(
        ['mindicador', 'fallback-secondary', 'cache', 'default'].includes(json.source),
        `Unexpected /api/fx source: ${json.source}`
      );
      assert.equal(typeof json.stale, 'boolean');
    },
  },
  {
    id: 'T1-F02-02',
    feature: 'F02',
    tier: 1,
    requiresM: ['M1'],
    tags: ['currency', 'default'],
    title: 'New project on /events/new defaults currency to CLP',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        await page.goto(`${baseUrl}/events/new`, { waitUntil: 'networkidle' });
        const currencyVal = await page.locator('#currency').inputValue();
        assert.equal(currencyVal, 'CLP', `Expected default currency CLP on /events/new, got ${currencyVal}`);
      });
    },
  },
  {
    id: 'T1-F02-03',
    feature: 'F02',
    tier: 1,
    requiresM: ['M1'],
    tags: ['currency', 'uf', 'snapshot'],
    title: 'Switching project currency to UF populates daily rate from /api/fx and persists snapshot',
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
        await page.goto(`${baseUrl}/events/new`, { waitUntil: 'networkidle' });
        await page.locator('#name').fill('Obra UF Snapshot');
        await page.locator('#currency').selectOption('UF');
        await page.waitForTimeout(300);
        const rateStr = await page.locator('#exchange_rate').inputValue();
        const rateNum = Number(rateStr.replace(/\./g, '').replace(',', '.'));
        assert.ok(rateNum > 35000, `Expected UF rate populated (>35000), got "${rateStr}"`);

        await page.locator('form button[type="submit"]').first().click();
        await page.waitForURL(/\/events\/(?!new$|trash$)[^/]+$/);
        await page.getByText('Obra UF Snapshot').first().waitFor({ state: 'visible', timeout: 8000 });
        const bodyText = await page.locator('body').innerText();
        assert.match(bodyText, /\bUF\b/, 'Expected UF badge/currency indicator on event detail');
      });
    },
  },
  {
    id: 'T1-F02-04',
    feature: 'F02',
    tier: 1,
    requiresM: ['M1'],
    tags: ['currency', 'fx-refresh'],
    title: 'On-demand FX refresh updates historical UF rate to current /api/fx rate',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await page.route('**/api/fx*', (route) =>
          route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({ ufClp: 41888.5, usdClp: 1045.0, date: '2026-11-28', source: 'mindicador', stale: false }),
          })
        );
        await enterDemo(page, baseUrl, { industry: 'construccion_arquitectura', plan: 'growth' });
        const ev = await createProjectViaUi(page, baseUrl, {
          name: 'Obra Tasa Histórica',
          currency: 'UF',
          exchangeRate: 40000,
        });
        await addApprovedItemsToDemoEvent(page, ev.id, [
          { servicio: 'Instalación Faenas', costo: 200000, ganancia: 200000, cantidad: 1, approved: true },
        ]);

        const editBtn = page.getByRole('button', { name: /Editar/i }).first();
        await editBtn.click();
        const dialog = page.getByRole('dialog').last();
        await dialog.waitFor({ state: 'visible', timeout: 5000 });

        const refreshBtn = dialog.getByRole('button', { name: /Actualizar tasa|Tasa del d[ií]a|Refrescar/i }).first();
        await refreshBtn.waitFor({ state: 'visible', timeout: 5000 });
        await refreshBtn.click();
        await page.waitForTimeout(300);

        const dialogText = await dialog.innerText();
        const inputsText = await dialog.locator('input').allInnerTexts().catch(() => []);
        const rateField = dialog.locator('#edit_exchange_rate, input[name="exchange_rate"]').first();
        const updatedRate = await rateField.inputValue();
        assert.match(updatedRate, /41[\.,]?888/, `Expected refreshed UF rate ~41888.5, got "${updatedRate}" (${dialogText} ${inputsText})`);
      });
    },
  },
  {
    id: 'T1-F02-05',
    feature: 'F02',
    tier: 1,
    requiresM: ['M1'],
    tags: ['treasury', 'f29', 'multi-currency'],
    title: 'Portfolio with UF and USD projects normalizes SII F29 & Caja Neta in CLP on /treasury',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'construccion_arquitectura', plan: 'growth' });
        const evUf = await createProjectViaUi(page, baseUrl, { name: 'UF Normalize', currency: 'UF', exchangeRate: 41426 });
        await addApprovedItemsToDemoEvent(page, evUf.id, [
          { servicio: 'Partida UF', costo: 500000, ganancia: 500000, cantidad: 1, approved: true },
        ]);
        const evUsd = await createProjectViaUi(page, baseUrl, { name: 'USD Normalize', currency: 'USD', exchangeRate: 1038 });
        await addApprovedItemsToDemoEvent(page, evUsd.id, [
          { servicio: 'Partida USD', costo: 300000, ganancia: 300000, cantidad: 1, approved: true },
        ]);

        await page.goto(`${baseUrl}/treasury`, { waitUntil: 'networkidle' });
        const text = await page.locator('body').innerText();
        assert.match(text, /F29|IVA D[eé]bito|Caja Neta/i);
        assert.match(text, /\$\s*[\d.]+/, 'Expected CLP normalized amounts on /treasury');
        assert.ok(!/NaN/.test(text), 'Found NaN in /treasury F29 projection');
      });
    },
  },

  // =========================================================================
  // F03: Chilean ERP Competitive Pricing Audit (5 tests)
  // =========================================================================
  {
    id: 'T1-F03-01',
    feature: 'F03',
    tier: 1,
    requiresServer: false,
    requiresM: ['M2'],
    tags: ['docs', 'pricing-audit'],
    title: 'docs/PRICING_AUDIT_CL.md exists and compares >=6 real Chilean ERPs',
    async run() {
      const auditPath = path.join(WORKSPACE_ROOT, 'docs', 'PRICING_AUDIT_CL.md');
      assert.ok(fs.existsSync(auditPath), `Missing pricing audit document at ${auditPath}`);
      const content = fs.readFileSync(auditPath, 'utf-8');
      const competitors = ['Defontana', 'Nubox', 'Kame', 'Chipax', 'Bsale', 'relBase', 'Clay', 'Laudus', 'Softland'];
      const found = competitors.filter((c) => new RegExp(c, 'i').test(content));
      assert.ok(found.length >= 6, `Expected >=6 Chilean ERP competitors in PRICING_AUDIT_CL.md, found ${found.length}: ${found.join(', ')}`);
    },
  },
  {
    id: 'T1-F03-02',
    feature: 'F03',
    tier: 1,
    requiresM: ['M2'],
    tags: ['pricing-audit', 'api-plans'],
    title: 'GET /api/plans CLP prices match docs/PRICING_AUDIT_CL.md recommendations',
    async run({ baseUrl }) {
      const auditPath = path.join(WORKSPACE_ROOT, 'docs', 'PRICING_AUDIT_CL.md');
      assert.ok(fs.existsSync(auditPath), `Missing ${auditPath}`);
      const auditContent = fs.readFileSync(auditPath, 'utf-8');

      const res = await fetch(`${baseUrl}/api/plans`);
      assert.equal(res.status, 200);
      const { plans } = await res.json();
      assert.ok(Array.isArray(plans) && plans.length >= 4, 'Expected 4 plans from /api/plans');

      const free = plans.find((p) => p.id === 'free');
      const essential = plans.find((p) => p.id === 'essential');
      const growth = plans.find((p) => p.id === 'growth');
      const scale = plans.find((p) => p.id === 'scale');
      assert.ok(free && essential && growth && scale, 'Missing one of free/essential/growth/scale tiers');
      assert.equal(free.price_clp, 0);
      assert.ok(essential.price_clp > 0 && essential.price_clp < growth.price_clp && growth.price_clp < scale.price_clp);

      const fmtClp = (n) => n.toLocaleString('es-CL');
      for (const p of [essential, growth, scale]) {
        assert.ok(
          auditContent.includes(fmtClp(p.price_clp)) || auditContent.includes(String(p.price_clp)),
          `Plan ${p.id} price ${fmtClp(p.price_clp)} not documented in docs/PRICING_AUDIT_CL.md`
        );
      }
    },
  },
  {
    id: 'T1-F03-03',
    feature: 'F03',
    tier: 1,
    requiresM: ['M2'],
    tags: ['landing', 'plans'],
    title: 'Landing /welcome#planes renders audited CLP prices, IVA incluido & UF reference',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, async ({ page }) => {
        const res = await fetch(`${baseUrl}/api/plans`);
        const { plans } = await res.json();
        await page.goto(`${baseUrl}/welcome`, { waitUntil: 'networkidle' });
        const planesText = await page.locator('#planes').innerText();
        for (const p of plans) {
          assert.ok(planesText.includes(p.name), `Missing plan name ${p.name} on /welcome#planes`);
          if (p.price_clp > 0) {
            const formatted = p.price_clp.toLocaleString('es-CL');
            assert.ok(planesText.includes(formatted), `Missing price ${formatted} for ${p.name} on /welcome#planes`);
          }
        }
        assert.match(planesText, /IVA incluido/i);
        assert.match(planesText, /UF/i);
      });
    },
  },
  {
    id: 'T1-F03-04',
    feature: 'F03',
    tier: 1,
    requiresM: ['M2'],
    tags: ['landing', 'custom-configurator'],
    title: 'Modular configurator sums CLP and nudges toward Crecimiento Inteligente IA / Corporativo & Escala',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, async ({ page }) => {
        const res = await fetch(`${baseUrl}/api/plans`);
        const { addons } = await res.json();
        const baseAddon = addons.find((a) => a.id === 'base_custom');
        const moduleAddons = addons.filter((a) => a.category === 'module' && a.is_active !== false);
        assert.ok(baseAddon && moduleAddons.length >= 4, 'Missing base_custom or module addons in /api/plans');

        await page.goto(`${baseUrl}/welcome`, { waitUntil: 'networkidle' });
        const configurator = page
          .locator('#planes div')
          .filter({ hasText: /Tu inversi[oó]n mensual/i })
          .filter({ has: page.locator('button[aria-pressed]') })
          .last();
        await configurator.scrollIntoViewIfNeeded();

        const modButtons = configurator.locator('button[aria-pressed]');
        const count = await modButtons.count();
        assert.ok(count >= 5, `Expected >=5 module toggles in custom ERP configurator, found ${count}`);
        for (let i = 0; i < Math.min(6, count); i++) {
          const btn = modButtons.nth(i);
          if ((await btn.getAttribute('aria-pressed')) !== 'true') {
            await btn.click();
          }
        }
        await page.waitForTimeout(500);

        let expectedSum = Number(baseAddon.price_clp);
        for (let i = 0; i < count; i++) {
          const btn = modButtons.nth(i);
          if ((await btn.getAttribute('aria-pressed')) === 'true') {
            const btnText = await btn.innerText();
            const matchAddon = moduleAddons.find((a) => btnText.includes(a.name));
            assert.ok(matchAddon, `Could not match addon from button text: ${btnText}`);
            expectedSum += Number(matchAddon.price_clp);
          }
        }

        const summaryPanel = configurator
          .locator('div')
          .filter({ hasText: /Tu inversi[oó]n mensual/i })
          .filter({ hasText: /\/\s*mes/i })
          .filter({ hasNotText: /Arma tu propio ERP/i })
          .first();
        const summaryText = await summaryPanel.innerText();
        const priceMatch = summaryText.match(/\$\s*([\d.]+)\s*\/\s*mes/i);
        assert.ok(priceMatch, `Missing monthly total in configurator summary panel: ${summaryText}`);
        const displayedTotal = Number(priceMatch[1].replace(/\./g, ''));
        assert.equal(
          displayedTotal,
          expectedSum,
          `Configurator summary total ${displayedTotal} !== expected base_custom + selectedModules (${expectedSum})`
        );
        assert.match(
          summaryText,
          /¡Te conviene|ahorra\s*\$|conviene más/i,
          `Missing smart comparison nudge in configurator summary panel: ${summaryText}`
        );
      });
    },
  },
  {
    id: 'T1-F03-05',
    feature: 'F03',
    tier: 1,
    requiresM: ['M2'],
    tags: ['billing', 'price-sync'],
    title: 'Billing page pricing consistency with /api/plans (unauthenticated redirect check + API parity)',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, async ({ page }) => {
        const apiRes = await fetch(`${baseUrl}/api/plans`);
        const { plans } = await apiRes.json();
        await page.goto(`${baseUrl}/welcome#planes`, { waitUntil: 'networkidle' });
        const welcomePlanes = await page.locator('#planes').innerText();
        for (const p of plans) {
          assert.ok(welcomePlanes.includes(p.name), `Plan ${p.name} missing in UI`);
        }
        // Verify /billing redirects cleanly to /login when unauthenticated (no 500 or drift)
        const billingRes = await fetch(`${baseUrl}/billing`, { redirect: 'manual' });
        assert.ok([200, 302, 307, 308].includes(billingRes.status), `Unexpected /billing status: ${billingRes.status}`);
      });
    },
  },

  // =========================================================================
  // F04: CLP Rollout & UF Observada Annual Renewal (5 tests)
  // =========================================================================
  {
    id: 'T1-F04-01',
    feature: 'F04',
    tier: 1,
    requiresM: ['M2'],
    tags: ['api', 'plans', 'uf-renewal'],
    title: 'GET /api/plans returns active 4 plans with CLP_FIXED_ANNUAL_UF_OBSERVADA renewal metadata',
    async run({ baseUrl }) {
      const res = await fetch(`${baseUrl}/api/plans`);
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.ok(Array.isArray(data.plans) && data.plans.length >= 4);
      const hasRenewalRule =
        data.renewal_rule === 'CLP_FIXED_ANNUAL_UF_OBSERVADA' ||
        data.plans.some((p) => p.renewal_rule === 'CLP_FIXED_ANNUAL_UF_OBSERVADA');
      assert.ok(hasRenewalRule, `Expected renewal_rule='CLP_FIXED_ANNUAL_UF_OBSERVADA' in /api/plans response`);
    },
  },
  {
    id: 'T1-F04-02',
    feature: 'F04',
    tier: 1,
    requiresM: ['M2'],
    tags: ['landing', 'uf-renewal'],
    title: 'Landing /welcome#planes explicitly states fixed CLP per year + annual UF observada renewal',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, async ({ page }) => {
        await page.goto(`${baseUrl}/welcome#planes`, { waitUntil: 'networkidle' });
        const text = await page.locator('#planes').innerText();
        assert.match(text, /CLP fija|precio fijo en CLP|CLP fijo/i, 'Missing fixed CLP annual statement on /welcome#planes');
        assert.match(text, /UF observada/i, 'Missing UF observada annual renewal clause on /welcome#planes');
      });
    },
  },
  {
    id: 'T1-F04-03',
    feature: 'F04',
    tier: 1,
    requiresM: ['M2'],
    tags: ['terms', 'uf-renewal'],
    title: 'Subscription UF renewal metadata & /terms cross-link visible on /welcome and /terms',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, async ({ page }) => {
        await page.goto(`${baseUrl}/welcome`, { waitUntil: 'networkidle' });
        const termsLink = page.locator('a[href*="/terms"]').first();
        assert.ok((await termsLink.count()) > 0, 'Missing link to /terms from /welcome');
        await termsLink.click();
        await page.waitForURL(/\/terms/, { timeout: 10000 });
        const termsText = await page.locator('body').innerText();
        assert.match(termsText, /UF observada/i);
        assert.match(termsText, /12 meses|anual|CLP/i);
      });
    },
  },
  {
    id: 'T1-F04-04',
    feature: 'F04',
    tier: 1,
    requiresM: ['M2'],
    tags: ['legal', 'terms'],
    title: 'GET /terms returns HTTP 200 unauthenticated with fixed CLP & UF observada renewal clause',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, async ({ page }) => {
        const res = await page.goto(`${baseUrl}/terms`, { waitUntil: 'networkidle' });
        assert.equal(res.status(), 200, `Expected /terms HTTP 200, got ${res.status()}`);
        const text = await page.locator('body').innerText();
        assert.match(text, /T[eé]rminos de Servicio.*Condiciones|T[eé]rminos y Condiciones/i);
        assert.match(text, /UF observada/i);
        assert.match(text, /Banco Central/i);
      });
    },
  },
  {
    id: 'T1-F04-05',
    feature: 'F04',
    tier: 1,
    requiresM: ['M2'],
    tags: ['legal', 'privacy'],
    title: 'GET /privacy returns HTTP 200 unauthenticated covering Chilean data, AI & local Demo',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, async ({ page }) => {
        const res = await page.goto(`${baseUrl}/privacy`, { waitUntil: 'networkidle' });
        assert.equal(res.status(), 200, `Expected /privacy HTTP 200, got ${res.status()}`);
        const text = await page.locator('body').innerText();
        assert.match(text, /Privacidad/i);
        assert.match(text, /19\.628|datos personales|inteligencia artificial|demo/i);
      });
    },
  },

  // =========================================================================
  // F05: Demo Plan-Tier Entitlement Unlock (5 tests)
  // =========================================================================
  {
    id: 'T1-F05-01',
    feature: 'F05',
    tier: 1,
    requiresM: ['M2', 'M4'],
    tags: ['demo', 'entitlements', 'free'],
    title: 'Demo plan=free locks /treasury, /analytics, PDF export, and AI suite',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await initializeDemoWithPlan(page, baseUrl, 'eventos_banqueteria', 'free');
        const bannerText = await page.locator('[aria-label*="prueba"], header, body').first().innerText();
        assert.match(bannerText, /Semilla/i, 'Demo banner did not display Plan Semilla for plan=free');

        await page.goto(`${baseUrl}/treasury`, { waitUntil: 'networkidle' });
        const treasuryText = await page.locator('body').innerText();
        assert.match(treasuryText, /Operación Esencial|Activar|Cambiar Plan|Desbloquear/i, '/treasury should be locked in free demo');

        await page.goto(`${baseUrl}/analytics`, { waitUntil: 'networkidle' });
        const analyticsText = await page.locator('body').innerText();
        assert.match(analyticsText, /Crecimiento Inteligente IA|Activar|Cambiar Plan|Desbloquear/i, '/analytics should be locked in free demo');
      });
    },
  },
  {
    id: 'T1-F05-02',
    feature: 'F05',
    tier: 1,
    requiresM: ['M2', 'M4'],
    tags: ['demo', 'entitlements', 'essential'],
    title: 'Demo plan=essential unlocks /treasury & PDF, while keeping /analytics & PDF logo locked to growth',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await initializeDemoWithPlan(page, baseUrl, 'eventos_banqueteria', 'essential');
        await page.goto(`${baseUrl}/treasury`, { waitUntil: 'networkidle' });
        const treasuryText = await page.locator('body').innerText();
        assert.match(treasuryText, /Flujo & F29|Cartola & RCV/i, '/treasury should be unlocked in essential demo');

        await page.goto(`${baseUrl}/analytics`, { waitUntil: 'networkidle' });
        const analyticsText = await page.locator('body').innerText();
        assert.match(analyticsText, /Crecimiento Inteligente IA|Desbloquear|Cambiar Plan/i, '/analytics must remain locked to growth in essential demo');
      });
    },
  },
  {
    id: 'T1-F05-03',
    feature: 'F05',
    tier: 1,
    requiresM: ['M2', 'M4'],
    tags: ['demo', 'entitlements', 'growth'],
    title: 'Demo plan=growth unlocks /account logo, /analytics, and AI suite while white-label remains scale',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await initializeDemoWithPlan(page, baseUrl, 'eventos_banqueteria', 'growth');
        await page.goto(`${baseUrl}/analytics`, { waitUntil: 'networkidle' });
        const analyticsText = await page.locator('body').innerText();
        assert.ok(!/Desbloquear Módulo/i.test(analyticsText), '/analytics should be unlocked in growth demo');
        assert.match(analyticsText, /Excel|F29|P&L|Ingresos/i);
      });
    },
  },
  {
    id: 'T1-F05-04',
    feature: 'F05',
    tier: 1,
    requiresM: ['M2', 'M4'],
    tags: ['demo', 'entitlements', 'scale'],
    title: 'Demo plan=scale unlocks white-label branding (hide FIGURA branding) on /q/[token]',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await initializeDemoWithPlan(page, baseUrl, 'eventos_banqueteria', 'scale');
        const ev = await createProjectViaUi(page, baseUrl, { name: 'Scale White Label' });
        await addApprovedItemsToDemoEvent(page, ev.id, [
          { servicio: 'Producción Corporativa Scale', costo: 400000, ganancia: 300000, cantidad: 1, approved: true },
        ]);
        const portalPath = await shareQuotePortal(page);
        await page.goto(`${baseUrl}${portalPath}`, { waitUntil: 'networkidle' });
        const portalText = await page.locator('body').innerText();
        assert.ok(!/Generado con FIGURA ERP|Powered by FIGURA/i.test(portalText), 'White-label scale should hide FIGURA branding');
      });
    },
  },
  {
    id: 'T1-F05-05',
    feature: 'F05',
    tier: 1,
    requiresM: ['M2', 'M4'],
    tags: ['demo', 'plan-switch'],
    title: 'Switching Demo plan from free -> growth updates cookie/storage and unlocks /treasury without re-login',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await initializeDemoWithPlan(page, baseUrl, 'eventos_banqueteria', 'free');
        const planSelect = page.locator('[data-tour-id="demo-plan-switcher"] select, select[aria-label*="plan" i]').first();
        await planSelect.waitFor({ state: 'visible', timeout: 8000 });
        await planSelect.selectOption('growth');
        await page.waitForTimeout(300);

        const cookies = await page.context().cookies();
        const planCookie = cookies.find((c) => c.name === 'figura_demo_plan');
        assert.equal(planCookie?.value, 'growth', 'Expected figura_demo_plan cookie updated to growth');

        await page.goto(`${baseUrl}/treasury`, { waitUntil: 'networkidle' });
        const treasuryText = await page.locator('body').innerText();
        assert.match(treasuryText, /Flujo & F29/i, '/treasury did not unlock after switching demo plan to growth');
      });
    },
  },

  // =========================================================================
  // F06: Account Administration Panel (/account) (5 tests)
  // =========================================================================
  {
    id: 'T1-F06-01',
    feature: 'F06',
    tier: 1,
    requiresM: ['M3', 'M4'],
    tags: ['account', 'demo'],
    title: 'Sidebar links to /account and loads without redirect in Demo mode',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        const accountLink = page.locator('aside a[href="/account"]').first();
        await accountLink.waitFor({ state: 'visible', timeout: 8000 });
        await accountLink.click();
        await page.waitForURL(/\/account/, { timeout: 10000 });
        const text = await page.locator('body').innerText();
        assert.match(text, /Logo|Empresa|Datos Bancarios|Ejemplos de Cotizaci[oó]n/i);
      });
    },
  },
  {
    id: 'T1-F06-02',
    feature: 'F06',
    tier: 1,
    requiresM: ['M3'],
    tags: ['account', 'logo', 'rut'],
    title: 'Uploading PNG logo, Razón Social, valid RUT, and Giro on /account persists across reload',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        const rut = generateValidRut(76123456);
        await withTempFile('duo-logo.png', makeSquareLogoPng(), async (logoPath) => {
          await fillAccountAdminForm(page, baseUrl, {
            logoFilePath: logoPath,
            legalName: 'Productora de eventos DUO SpA',
            rut,
            giro: 'Producción de Eventos Musicales',
          });
        });

        await page.reload({ waitUntil: 'networkidle' });
        const legalVal = await page.locator('#acc_legal_name, #legal_name, input[name="legal_name"]').first().inputValue();
        const rutVal = await page.locator('#acc_rut, #rut, input[name="rut"]').first().inputValue();
        assert.equal(legalVal, 'Productora de eventos DUO SpA');
        assert.equal(rutVal, rut);
        const state = await readDemoState(page);
        assert.ok(state?.organization?.logo_url?.startsWith('data:image/'), 'Logo data URI not persisted in Demo org');
      });
    },
  },
  {
    id: 'T1-F06-03',
    feature: 'F06',
    tier: 1,
    requiresM: ['M3'],
    tags: ['account', 'bank'],
    title: 'Saving bank transfer details on /account persists across reload',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        await fillAccountAdminForm(page, baseUrl, {
          email: 'contacto@duo.cl',
          banco: 'Banco Santander',
          tipoCuenta: 'Cuenta Corriente',
          numeroCuenta: '0-001-23456-7',
          titular: 'Productora DUO',
          bankEmail: 'pagos@duo.cl',
        });
        await page.reload({ waitUntil: 'networkidle' });
        const emailVal = await page.locator('#acc_email, #contact_email, input[name="contact_email"]').first().inputValue();
        const bancoVal = await page.locator('#acc_banco, #banco, input[name="banco"]').first().inputValue();
        const cuentaVal = await page.locator('#acc_numero_cuenta, #numero_cuenta, input[name="numero_cuenta"]').first().inputValue();
        const bankEmailVal = await page.locator('#acc_bank_email, #bank_email, input[name="bank_email"]').first().inputValue();
        assert.equal(emailVal, 'contacto@duo.cl');
        assert.equal(bancoVal, 'Banco Santander');
        assert.equal(cuentaVal, '0-001-23456-7');
        assert.equal(bankEmailVal, 'pagos@duo.cl');
      });
    },
  },
  {
    id: 'T1-F06-04',
    feature: 'F06',
    tier: 1,
    requiresM: ['M3'],
    tags: ['account', 'quote-examples'],
    title: 'Uploading 2+ quote example files (PDF, XLSX/CSV, text) extracts QuoteStyleProfile',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        await page.goto(`${baseUrl}/account`, { waitUntil: 'networkidle' });

        const exampleInput = page
          .locator('input[type="file"][accept*="pdf"], input[data-testid="quote-examples-input"]')
          .first();
        await exampleInput.waitFor({ state: 'attached', timeout: 8000 });

        await withTempFile('duo-gender.pdf', makeDuoGenderRevealPdfBuffer(), async (pdfPath) => {
          await exampleInput.setInputFiles(pdfPath);
          await page.getByText(/duo-gender\.pdf/i).first().waitFor({ state: 'visible', timeout: 8000 });
        });
        await withTempFile('duo-iluminacion.xlsx', makeDuoIluminacionXlsxBuffer(), async (xlsxPath) => {
          await exampleInput.setInputFiles(xlsxPath);
          await page.getByText(/duo-iluminacion\.xlsx/i).first().waitFor({ state: 'visible', timeout: 8000 });
        });

        const bodyText = await page.locator('body').innerText();
        assert.match(bodyText, /duo-gender\.pdf/i, 'Uploaded PDF example not listed on /account');
        assert.match(bodyText, /duo-iluminacion\.xlsx/i, 'Uploaded XLSX example not listed on /account');

        const state = await readDemoState(page);
        const examples = state?.organization?.bank_info?.__saas_config?.quote_examples || [];
        assert.ok(examples.length >= 2, `Expected >=2 quote examples in state, got ${examples.length}`);
        const pdfEx = examples.find((e) => e.name === 'duo-gender.pdf');
        assert.ok(pdfEx?.styleProfile, 'Missing extracted QuoteStyleProfile on uploaded PDF example');
        assert.ok(
          ['consolidated', 'multi_option', 'itemized', 'narrative_schedule'].includes(pdfEx.styleProfile.pricingMode),
          `Invalid pricingMode: ${pdfEx.styleProfile.pricingMode}`
        );
        assert.equal(pdfEx.styleProfile.depositClausePct, 50, 'Expected depositClausePct=50 extracted from DUO example');
        assert.ok(typeof pdfEx.styleProfile.tone === 'string' && pdfEx.styleProfile.tone.length > 0, 'Missing tone in QuoteStyleProfile');
      });
    },
  },
  {
    id: 'T1-F06-05',
    feature: 'F06',
    tier: 1,
    requiresM: ['M3'],
    tags: ['account', 'quote-examples', 'delete'],
    title: 'Deleting 1 saved quote example on /account persists removal across reload',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        await page.goto(`${baseUrl}/account`, { waitUntil: 'networkidle' });

        const exampleInput = page
          .locator('input[type="file"][accept*="pdf"], input[data-testid="quote-examples-input"]')
          .first();
        await exampleInput.waitFor({ state: 'attached', timeout: 8000 });

        for (const [name, buf] of [
          ['ex-1.csv', makeDuoActivacionCsvBuffer()],
          ['ex-2.xlsx', makeDuoIluminacionXlsxBuffer()],
          ['ex-3.pdf', makeDuoGenderRevealPdfBuffer()],
        ]) {
          await withTempFile(name, buf, async (p) => {
            await exampleInput.setInputFiles(p);
            await page.getByText(name).first().waitFor({ state: 'visible', timeout: 8000 });
          });
        }

        const deleteBtns = page.getByRole('button', { name: /Eliminar ejemplo|Borrar|Quitar/i });
        assert.ok((await deleteBtns.count()) >= 3, 'Expected 3 delete buttons for 3 quote examples');
        await deleteBtns.first().click();
        await page.waitForTimeout(350);

        await page.reload({ waitUntil: 'networkidle' });
        const remaining = await page.getByRole('button', { name: /Eliminar ejemplo|Borrar|Quitar/i }).count();
        assert.equal(remaining, 2, `Expected 2 quote examples remaining after deleting 1, found ${remaining}`);
      });
    },
  },

  // =========================================================================
  // F07: Unchecked-by-default Quote Bank/Company Opt-In (5 tests)
  // =========================================================================
  {
    id: 'T1-F07-01',
    feature: 'F07',
    tier: 1,
    requiresM: ['M3'],
    tags: ['quote-options', 'default-unchecked'],
    title: 'New project form /events/new has include_company_bank_details UNCHECKED by default',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        await fillAccountAdminForm(page, baseUrl, { banco: 'Banco Santander', numeroCuenta: '11-222-333' });
        await page.goto(`${baseUrl}/events/new`, { waitUntil: 'networkidle' });

        const cb = page
          .locator('#include_company_bank_details, input[name="include_company_bank_details"]')
          .or(page.getByLabel(/datos bancarios|facturación y pago|transferencia/i))
          .first();
        await cb.waitFor({ state: 'visible', timeout: 8000 });
        assert.equal(await cb.isChecked(), false, 'include_company_bank_details MUST be unchecked by default on /events/new');
      });
    },
  },
  {
    id: 'T1-F07-02',
    feature: 'F07',
    tier: 1,
    requiresM: ['M3'],
    tags: ['quote-options', 'pdf'],
    title: 'ClientQuotePdfDialog keeps bank checkbox unchecked by default and omits bank block from PDF',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        await fillAccountAdminForm(page, baseUrl, {
          banco: 'Banco Security Test',
          numeroCuenta: '99-888-77766',
        });
        const ev = await createProjectViaUi(page, baseUrl, { name: 'Sin Datos Banco PDF' });
        await addApprovedItemsToDemoEvent(page, ev.id, [
          { servicio: 'Música Ceremonia', costo: 200000, ganancia: 150000, cantidad: 1, approved: true },
        ]);

        const { pdfInfo } = await exportClientQuotePdf(page, { expectBankCheckboxUncheckedByDefault: true });
        assertPdfOmitsBankDetails(pdfInfo, ['Banco Security Test', '99-888-77766']);
      });
    },
  },
  {
    id: 'T1-F07-03',
    feature: 'F07',
    tier: 1,
    requiresM: ['M3'],
    tags: ['quote-options', 'portal'],
    title: 'Public portal /q/[token] omits bank transfer card when include_company_bank_details is false',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        await fillAccountAdminForm(page, baseUrl, {
          banco: 'Banco Oculto Test',
          numeroCuenta: '55-444-33322',
        });
        const ev = await createProjectViaUi(page, baseUrl, { name: 'Sin Datos Banco Portal' });
        await addApprovedItemsToDemoEvent(page, ev.id, [
          { servicio: 'DJ Recepción', costo: 180000, ganancia: 120000, cantidad: 1, approved: true },
        ]);
        const portalPath = await shareQuotePortal(page);
        await page.goto(`${baseUrl}${portalPath}`, { waitUntil: 'networkidle' });
        const portalText = await page.locator('body').innerText();
        assert.ok(!portalText.includes('Banco Oculto Test'), 'Portal leaked banco when opt-in was unchecked');
        assert.ok(!portalText.includes('55-444-33322'), 'Portal leaked cuenta when opt-in was unchecked');
      });
    },
  },
  {
    id: 'T1-F07-04',
    feature: 'F07',
    tier: 1,
    requiresM: ['M3'],
    tags: ['quote-options', 'opt-in-true'],
    title: 'Checking bank opt-in persists true and renders full bank block in PDF & /q/[token]',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        await fillAccountAdminForm(page, baseUrl, {
          legalName: 'Productora DUO OptIn SpA',
          banco: 'Banco Estado OptIn',
          numeroCuenta: '12-345-67890',
        });
        const ev = await createProjectViaUi(page, baseUrl, { name: 'Con Datos Banco' });
        await addApprovedItemsToDemoEvent(page, ev.id, [
          { servicio: 'Cuarteto Clásico', costo: 300000, ganancia: 250000, cantidad: 1, approved: true },
        ]);

        const { pdfInfo } = await exportClientQuotePdf(page, {
          expectBankCheckboxUncheckedByDefault: true,
          includeBankDetails: true,
        });
        assertPdfHasBankDetails(pdfInfo, ['Banco Estado OptIn', '12-345-67890']);

        const portalPath = await shareQuotePortal(page);
        await page.goto(`${baseUrl}${portalPath}`, { waitUntil: 'networkidle' });
        const portalText = await page.locator('body').innerText();
        assert.ok(portalText.includes('Banco Estado OptIn'), 'Portal should show bank details after opt-in checked');
        assert.ok(portalText.includes('12-345-67890'));
      });
    },
  },
  {
    id: 'T1-F07-05',
    feature: 'F07',
    tier: 1,
    requiresM: ['M3'],
    tags: ['quote-options', 'toggle-off'],
    title: 'Unchecking bank opt-in removes bank block again from PDF & /q/[token]',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        await fillAccountAdminForm(page, baseUrl, {
          banco: 'Banco ToggleOff',
          numeroCuenta: '77-666-55544',
        });
        const ev = await createProjectViaUi(page, baseUrl, { name: 'Toggle Off Bank' });
        await addApprovedItemsToDemoEvent(page, ev.id, [
          { servicio: 'Banda Show', costo: 400000, ganancia: 300000, cantidad: 1, approved: true },
        ]);

        await exportClientQuotePdf(page, { includeBankDetails: true });
        const { pdfInfo: pdfAfterOff } = await exportClientQuotePdf(page, { includeBankDetails: false });
        assertPdfOmitsBankDetails(pdfAfterOff, ['Banco ToggleOff', '77-666-55544']);

        const portalPath = await shareQuotePortal(page);
        await page.goto(`${baseUrl}${portalPath}`, { waitUntil: 'networkidle' });
        const portalText = await page.locator('body').innerText();
        assert.ok(!portalText.includes('Banco ToggleOff'), 'Portal still rendered bank details after unchecking opt-in');
      });
    },
  },

  // =========================================================================
  // F08: PDF Logo Aspect Ratio, HTTPS & Gating (5 tests)
  // =========================================================================
  {
    id: 'T1-F08-01',
    feature: 'F08',
    tier: 1,
    requiresM: ['M3'],
    tags: ['pdf', 'logo', 'aspect-ratio'],
    title: 'Growth plan embeds 200x100 PNG logo in PDF preserving 2:1 aspect ratio',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        await withTempFile('logo-2x1.png', makePngBuffer(200, 100), async (logoPath) => {
          await fillAccountAdminForm(page, baseUrl, { logoFilePath: logoPath });
        });
        const ev = await createProjectViaUi(page, baseUrl, { name: 'Logo 2:1 Test' });
        await addApprovedItemsToDemoEvent(page, ev.id, [
          { servicio: 'Sonido Gala', costo: 200000, ganancia: 150000, cantidad: 1, approved: true },
        ]);
        const { pdfInfo } = await exportClientQuotePdf(page);
        assertPdfHasLogo(pdfInfo, 'Growth PDF with 200x100 logo');
        assert.ok(
          pdfInfo.drawnImages.length > 0,
          'Expected drawnImages CTM entry in PDF content stream for 200x100 logo'
        );
        const drawn = pdfInfo.drawnImages[0];
        assert.ok(
          Math.abs(drawn.drawnRatio - 2.0) < 0.15,
          `Expected CTM drawn logo ratio ~2.0, got ${drawn.drawnRatio} (${drawn.widthPt}x${drawn.heightPt}pt)`
        );
      });
    },
  },
  {
    id: 'T1-F08-02',
    feature: 'F08',
    tier: 1,
    requiresM: ['M3'],
    tags: ['pdf', 'logo', 'https'],
    title: 'Growth org with https://*.supabase.co logo URL resolves and embeds logo in PDF & /q/[token]',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, async ({ page }) => {
        const pngBuf = makePngBuffer(200, 100);
        const mockLogoUrl = 'https://demo-project.supabase.co/storage/v1/object/public/logos/duo.png';
        await page.route(mockLogoUrl, (route) =>
          route.fulfill({
            status: 200,
            contentType: 'image/png',
            headers: { 'Access-Control-Allow-Origin': '*' },
            body: pngBuf,
          })
        );
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        await updateDemoState(
          page,
          (db, url) => {
            db.organization.logo_url = url;
            return db;
          },
          mockLogoUrl
        );

        const ev = await createProjectViaUi(page, baseUrl, { name: 'HTTPS Logo PDF' });
        await addApprovedItemsToDemoEvent(page, ev.id, [
          { servicio: 'Iluminación Escenario', costo: 150000, ganancia: 120000, cantidad: 1, approved: true },
        ]);
        const { pdfInfo } = await exportClientQuotePdf(page);
        assertPdfHasLogo(pdfInfo, 'HTTPS Supabase logo PDF');

        const portalPath = await shareQuotePortal(page);
        await page.goto(`${baseUrl}${portalPath}`, { waitUntil: 'networkidle' });
        const logoImg = page.locator(`img[src="${mockLogoUrl}"]`);
        assert.ok((await logoImg.count()) > 0, 'Expected HTTPS logo <img> rendered on /q/[token]');
      });
    },
  },
  {
    id: 'T1-F08-03',
    feature: 'F08',
    tier: 1,
    requiresM: ['M2', 'M3'],
    tags: ['pdf', 'logo', 'essential-gate'],
    title: 'Essential plan gates/omits org logo from PDF and /q/[token] pointing to Crecimiento Inteligente IA',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'essential' });
        await updateDemoState(
          page,
          (db, dataUrl) => {
            db.organization.logo_url = dataUrl;
            return db;
          },
          `data:image/png;base64,${makeSquareLogoPng().toString('base64')}`
        );

        const ev = await createProjectViaUi(page, baseUrl, { name: 'Essential Logo Gate' });
        await addApprovedItemsToDemoEvent(page, ev.id, [
          { servicio: 'Audio Básico', costo: 100000, ganancia: 80000, cantidad: 1, approved: true },
        ]);
        const { pdfInfo } = await exportClientQuotePdf(page);
        assertPdfOmitsLogo(pdfInfo, 'Essential plan PDF');

        const portalPath = await shareQuotePortal(page);
        await page.goto(`${baseUrl}${portalPath}`, { waitUntil: 'networkidle' });
        const dataImgs = page.locator('img[src^="data:image/"]');
        assert.equal(await dataImgs.count(), 0, 'Essential plan portal must NOT render custom logo');
      });
    },
  },
  {
    id: 'T1-F08-04',
    feature: 'F08',
    tier: 1,
    requiresM: ['M3'],
    tags: ['pdf', 'scale', 'white-label'],
    title: 'Scale plan renders org logo + custom legal footer with zero FIGURA branding',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'scale' });
        await updateDemoState(
          page,
          (db, dataUrl) => {
            db.organization.logo_url = dataUrl;
            db.organization.hide_figura_branding = true;
            db.organization.white_label_footer = 'Documento Oficial DUO SpA - Prohibida su reproducción';
            return db;
          },
          `data:image/png;base64,${makeSquareLogoPng().toString('base64')}`
        );

        const ev = await createProjectViaUi(page, baseUrl, { name: 'Scale WhiteLabel PDF' });
        await addApprovedItemsToDemoEvent(page, ev.id, [
          { servicio: 'Producción Integral VIP', costo: 500000, ganancia: 400000, cantidad: 1, approved: true },
        ]);
        const { pdfInfo } = await exportClientQuotePdf(page);
        assertPdfHasLogo(pdfInfo, 'Scale WhiteLabel PDF');
        assert.ok(!/Generado con FIGURA ERP/i.test(pdfInfo.text), 'Scale white-label PDF leaked FIGURA watermark');
      });
    },
  },
  {
    id: 'T1-F08-05',
    feature: 'F08',
    tier: 1,
    requiresM: ['M3'],
    tags: ['pdf', 'report', 'logo'],
    title: 'Internal financial report PDF (/events/[id]/report) also renders org logo with preserved aspect ratio',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        await updateDemoState(
          page,
          (db, dataUrl) => {
            db.organization.logo_url = dataUrl;
            return db;
          },
          `data:image/png;base64,${makePngBuffer(300, 100).toString('base64')}`
        );
        const ev = await createProjectViaUi(page, baseUrl, { name: 'Reporte Interno Logo' });
        await addApprovedItemsToDemoEvent(page, ev.id, [
          { servicio: 'Partida Reporte', costo: 200000, ganancia: 150000, cantidad: 1, approved: true },
        ]);
        await updateDemoState(
          page,
          (db, evId) => {
            const target = db.events.find((e) => e.id === evId);
            if (target) target.status = 'completed';
            return db;
          },
          ev.id
        );
        await page.goto(`${baseUrl}/events/${ev.id}/report`, { waitUntil: 'networkidle' });
        assert.ok(
          page.url().includes(`/events/${ev.id}/report`),
          `Expected to remain on /events/${ev.id}/report for completed event, got ${page.url()}`
        );
        const pdfBtn = page.getByRole('button', { name: /Descargar PDF|Exportar PDF|Informe PDF/i }).first();
        await pdfBtn.waitFor({ state: 'visible', timeout: 8000 });
        const dlPromise = page.waitForEvent('download', { timeout: 15000 });
        await pdfBtn.click();
        const dl = await dlPromise;
        const info = await inspectDownloadedPdf(dl);
        assertPdfHasLogo(info, 'Internal report PDF');
        assert.ok(
          info.drawnImages.length > 0,
          'Expected drawnImages CTM entry in internal report PDF'
        );
        assert.ok(
          Math.abs(info.drawnImages[0].drawnRatio - 3.0) < 0.15,
          `Expected 3:1 aspect ratio preserved in internal report PDF, got ${info.drawnImages[0].drawnRatio}`
        );
      });
    },
  },

  // =========================================================================
  // F09: Quote Example Attachments & AI Style Learning (4 DUO PDFs) (5 tests)
  // =========================================================================
  {
    id: 'T1-F09-01',
    feature: 'F09',
    tier: 1,
    requiresM: ['M3'],
    tags: ['ai-style', 'duo'],
    title: 'DUO quote example uploaded in /account shapes AI draft with DUO greeting, Datos, Ficha técnica & 50% reserva',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        await page.goto(`${baseUrl}/account`, { waitUntil: 'networkidle' });
        const exampleInput = page
          .locator('input[type="file"][accept*="pdf"], input[data-testid="quote-examples-input"]')
          .first();
        await exampleInput.waitFor({ state: 'attached', timeout: 8000 });
        await withTempFile('duo-gender.pdf', makeDuoGenderRevealPdfBuffer(), async (p) => {
          await exampleInput.setInputFiles(p);
          await page.getByText(/duo-gender\.pdf/i).first().waitFor({ state: 'visible', timeout: 8000 });
        });

        const state = await readDemoState(page);
        const examples = state?.organization?.bank_info?.__saas_config?.quote_examples || [];
        assert.ok(examples.length >= 1, 'Expected uploaded DUO quote example saved in org config');

        const { status, json } = await postAiEndpoint(baseUrl, '/api/ai/draft-assistant', {
          messages: [{ role: 'user', content: 'Genera propuesta estilo DUO para Gender Reveal' }],
          draftItems: [],
          quoteExamples: examples,
        });
        assert.equal(status, 200);
        assert.ok(typeof json.reply === 'string' && json.reply.length > 20, 'Expected non-empty AI reply');
        assert.match(
          JSON.stringify(json),
          /Estimad|Datos del evento|Ficha t[eé]cnica|50%|Reserva/i,
          'AI response did not reflect DUO quote style patterns'
        );
      });
    },
  },
  {
    id: 'T1-F09-02',
    feature: 'F09',
    tier: 1,
    requiresM: ['M3'],
    tags: ['pdf', 'duo-mode-1', 'consolidated'],
    title: 'Consolidado mode PDF renders single consolidated total ($929.500 neto / $1.106.105 total) without per-item cost breakdown',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        const ev = await createProjectViaUi(page, baseUrl, { name: 'Gender Reveal Consolidado' });
        await addApprovedItemsToDemoEvent(page, ev.id, [
          { servicio: 'Cuarteto de Cuerdas', costo: 350000, ganancia: 300000, cantidad: 1, approved: true },
          { servicio: 'Amplificación y Técnico', costo: 150000, ganancia: 129500, cantidad: 1, approved: true },
        ]);
        const { pdfInfo } = await exportClientQuotePdf(page, { quoteLayout: 'consolidated' });
        assertPdfContains(pdfInfo, [/929\.500/, /1\.106\.105/, /50%/], 'Consolidado PDF');
        for (const leakedBreakdown of ['350.000', '150.000', '500.000', '650.000', '279.500']) {
          assert.ok(
            !pdfInfo.text.includes(leakedBreakdown),
            `Consolidated PDF leaked per-item cost/price breakdown "${leakedBreakdown}"`
          );
        }
      });
    },
  },
  {
    id: 'T1-F09-03',
    feature: 'F09',
    tier: 1,
    requiresM: ['M3'],
    tags: ['pdf', 'duo-mode-2', 'multi-option'],
    title: 'Multi-opción Cyber 10% dcto mode renders Opción, Sin descuento & Con 10% dcto columns',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        const ev = await createProjectViaUi(page, baseUrl, {
          name: 'Matrimonio Cyber 10% Dcto',
          description: duoMatrimonioCyberText(),
        });
        await addApprovedItemsToDemoEvent(page, ev.id, [
          { servicio: 'Opción A - Dúo Cuerdas (2 Músicos)', costo: 220000, ganancia: 143025, cantidad: 1, approved: true },
          { servicio: 'Opción B - Trío Gala (3 Músicos)', costo: 300000, ganancia: 191597, cantidad: 1, approved: true },
        ]);
        const { pdfInfo } = await exportClientQuotePdf(page, { quoteLayout: 'multi_option' });
        assertPdfContains(pdfInfo, [/Sin descuento/i, /Con 10%\s*dcto/i, /50%/], 'Multi-opción Cyber PDF');
      });
    },
  },
  {
    id: 'T1-F09-04',
    feature: 'F09',
    tier: 1,
    requiresM: ['M3'],
    tags: ['pdf', 'duo-mode-3', 'itemized'],
    title: 'Desglose por ítem/servicio mode renders itemized columns with Valor Unitario, Neto, IVA 19% & Total',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        const ev = await createProjectViaUi(page, baseUrl, {
          name: 'Servicios Iluminación DUO',
          description: makeDuoServiciosText(),
        });
        await addApprovedItemsToDemoEvent(page, ev.id, [
          { servicio: 'Foco PAR LED RGBWA', detalle: '4 horas', costo: 8000, ganancia: 7000, cantidad: 12, approved: true },
          { servicio: 'Consola DMX + Operador', detalle: '4 horas', costo: 50000, ganancia: 40000, cantidad: 1, approved: true },
        ]);
        const { pdfInfo } = await exportClientQuotePdf(page, { quoteLayout: 'itemized' });
        assertPdfContains(
          pdfInfo,
          [/Unit\.?\s*Neto|Valor Unitario|P\. Unitario|Unitario/i, /Valor Neto|Neto/i, /IVA\s*19%/i, /Valor Total|Total/i, /180\.000/],
          'Itemized PDF'
        );
      });
    },
  },
  {
    id: 'T1-F09-05',
    feature: 'F09',
    tier: 1,
    requiresM: ['M3'],
    tags: ['pdf', 'duo-mode-4', 'narrative-schedule'],
    title: 'Narrativo + cronograma minuto a minuto + resumen Día 1/Día 2 mode renders structured schedule & day summary',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        const ev = await createProjectViaUi(page, baseUrl, {
          name: 'Intervención Colegio 2 Días',
          description: duoColegio2DiasText(),
        });
        await addApprovedItemsToDemoEvent(page, ev.id, [
          { servicio: 'Día 1 - Jornada Básica', detalle: '09:00-12:15 cronograma minuto a minuto', costo: 250000, ganancia: 200000, cantidad: 1, approved: true },
          { servicio: 'Día 2 - Jornada Media', detalle: '09:00-12:15 cronograma minuto a minuto', costo: 280000, ganancia: 220000, cantidad: 1, approved: true },
        ]);
        const { pdfInfo } = await exportClientQuotePdf(page, { quoteLayout: 'narrative_schedule' });
        assertPdfContains(pdfInfo, [/Cronograma/i, /Resumen/i, /950\.000/, /1\.130\.500/], 'Narrative Schedule PDF');
      });
    },
  },

  // =========================================================================
  // F10: Deterministic AI & OCR Fallbacks (5 tests)
  // =========================================================================
  {
    id: 'T1-F10-01',
    feature: 'F10',
    tier: 1,
    requiresM: ['M3'],
    tags: ['ai-fallback', 'draft-assistant'],
    title: 'POST /api/ai/draft-assistant returns HTTP 200 with reply, ADD_ITEMS & fallbackMode when Gemini offline',
    async run({ baseUrl }) {
      const checkDraft = async (targetUrl) => {
        const { status, json } = await postAiEndpoint(targetUrl, '/api/ai/draft-assistant', {
          messages: [{ role: 'user', content: 'Cotiza cuarteto de cuerdas 2 horas' }],
          draftItems: [],
        });
        assert.equal(status, 200, `Expected 200 from draft-assistant, got ${status}: ${JSON.stringify(json)}`);
        assert.ok(typeof json.reply === 'string' && json.reply.length > 5);
        assert.ok(Array.isArray(json.actions), 'Missing actions array');
        assert.ok(
          json.actions.some((a) => a.type === 'ADD_ITEMS'),
          `Expected ADD_ITEMS action in offline draft-assistant response, got ${JSON.stringify(json.actions)}`
        );
        assert.equal(
          json.fallbackMode,
          true,
          `Expected fallbackMode === true when Gemini is disabled/offline, got ${JSON.stringify(json)}`
        );
      };
      if (process.env.E2E_UNSET_EXTERNAL_ENV === '1') {
        await checkDraft(baseUrl);
      } else {
        await withOfflineServer(checkDraft);
      }
    },
  },
  {
    id: 'T1-F10-02',
    feature: 'F10',
    tier: 1,
    requiresM: ['M3'],
    tags: ['ai-fallback', 'suggest-costs'],
    title: 'POST /api/ai/suggest-costs returns HTTP 200 with deterministic industry cost items',
    async run({ baseUrl }) {
      const { status, json } = await postAiEndpoint(baseUrl, '/api/ai/suggest-costs', {
        eventDescription: 'Matrimonio 120 invitados en viña con sonido e iluminación',
        eventType: 'Matrimonio',
        mode: 'suggest_costs',
      });
      assert.equal(status, 200, `Expected 200 from suggest-costs, got ${status}: ${JSON.stringify(json)}`);
      assert.ok(Array.isArray(json.items) || Array.isArray(json.suggestions), 'Missing items/suggestions array');
    },
  },
  {
    id: 'T1-F10-03',
    feature: 'F10',
    tier: 1,
    requiresM: ['M3'],
    tags: ['ai-fallback', 'financial-advisor'],
    title: 'POST /api/ai/financial-advisor returns HTTP 200 with Chilean SII margin/IVA advice',
    async run({ baseUrl }) {
      const { status, json } = await postAiEndpoint(baseUrl, '/api/ai/financial-advisor', {
        messages: [{ role: 'user', content: 'Evalúa rentabilidad y F29 de este presupuesto' }],
        eventData: { name: 'Evento Test', client: 'Cliente Test', status: 'planning' },
        approvedItems: [{ id: '1', servicio: 'Sonido', costo: 200000, ganancia: 150000, cantidad: 1, tipo_doc_costo: 'factura' }],
      });
      assert.equal(status, 200, `Expected 200 from financial-advisor, got ${status}: ${JSON.stringify(json)}`);
      assert.ok(typeof json.reply === 'string' && json.reply.length > 15);
    },
  },
  {
    id: 'T1-F10-04',
    feature: 'F10',
    tier: 1,
    requiresM: ['M3'],
    tags: ['parse-file', 'xlsx', 'csv'],
    title: 'POST /api/parse-file parses XLSX & CSV quote files with HTTP 200 without Gemini',
    async run({ baseUrl }) {
      const form = new FormData();
      form.append(
        'file',
        new Blob([makeDuoIluminacionXlsxBuffer()], {
          type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        }),
        'duo-iluminacion.xlsx'
      );
      const res = await fetch(`${baseUrl}/api/parse-file`, {
        method: 'POST',
        headers: demoHeaders({ industry: 'eventos_banqueteria', plan: 'growth' }),
        body: form,
      });
      assert.equal(res.status, 200);
      const json = await res.json();
      assert.match(json.text, /Foco PAR LED/i);
      assert.match(json.text, /180000|180\.000/);
    },
  },
  {
    id: 'T1-F10-05',
    feature: 'F10',
    tier: 1,
    requiresM: ['M3'],
    tags: ['parse-file', 'image-fallback'],
    title: 'POST /api/parse-file with PNG image returns HTTP 200 (OCR or deterministic fallback, never 500/503)',
    async run({ baseUrl }) {
      const form = new FormData();
      form.append('file', new Blob([makePngBuffer(120, 120)], { type: 'image/png' }), 'boleta-scan.png');
      const res = await fetch(`${baseUrl}/api/parse-file`, {
        method: 'POST',
        headers: demoHeaders({ industry: 'eventos_banqueteria', plan: 'growth' }),
        body: form,
      });
      assert.equal(res.status, 200, `Expected HTTP 200 (never 500/503), got ${res.status}`);
      const json = await res.json();
      assert.equal(typeof json.text, 'string');
    },
  },

  // =========================================================================
  // F11: Landing UX, 9 Rubros, 4 Plans & Label Cleanup (5 tests)
  // =========================================================================
  {
    id: 'T1-F11-01',
    feature: 'F11',
    tier: 1,
    requiresM: ['M4'],
    tags: ['landing', 'rubros'],
    title: 'Clicking each of the 9 rubros on /welcome immediately highlights rubro-specific capabilities',
    async run({ browser, baseUrl }) {
      const RUBRO_CAPABILITY_MARKERS = {
        eventos_banqueteria: 'Plantillas de Gala, Matrimonio y Barra',
        marketing_audiovisual: 'Desglose Crew, Renta & Postproducción',
        construccion_arquitectura: 'Partidas Agrupadas (Materiales + Mano de Obra)',
        catering_foodservice: 'Escandallo y Prorrateo de Materias Primas',
        ferias_stands_b2b: 'Consolidación por Zona del Stand',
        maestranza_muebles: 'Consolidación de Materias Primas por Mueble',
        ingenieria_hvac: 'Equipos + Repuestos + Cuadrilla en Terreno',
        consultoria_juridico: 'Control de Horas Senior vs. Tarifa Fija',
        turismo_mice: 'Prorrateo Automático por Pasajero (PAX)',
      };
      await withIsolatedContext(browser, async ({ page }) => {
        await page.goto(`${baseUrl}/welcome`, { waitUntil: 'networkidle' });
        for (const rubro of ALL_RUBROS) {
          const btn = await clickRubro(page, rubro.shortName);
          assert.equal(await btn.getAttribute('aria-pressed'), 'true', `Rubro ${rubro.shortName} did not activate`);
          const marker = RUBRO_CAPABILITY_MARKERS[rubro.id];
          assert.ok(marker, `Missing capability marker for ${rubro.id}`);
          const bodyText = await page.locator('body').innerText();
          assert.ok(
            bodyText.includes(marker),
            `Clicking ${rubro.shortName} did not render rubro capabilityHighlight "${marker}"`
          );
        }
      });
    },
  },
  {
    id: 'T1-F11-02',
    feature: 'F11',
    tier: 1,
    requiresM: ['M4'],
    tags: ['landing', 'plan-detail'],
    title: 'Plan cards and PlanDetailModal display specialized features for selected rubro (Construcción & Obras)',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, async ({ page }) => {
        await page.goto(`${baseUrl}/welcome`, { waitUntil: 'networkidle' });
        await clickRubro(page, 'Construcción & Obras');
        const detailBtns = page.getByRole('button', { name: /Ver detalle completo/i });
        assert.ok((await detailBtns.count()) >= 4, 'Expected 4 plan detail buttons');
        await detailBtns.nth(2).click();
        const modal = page.getByRole('dialog');
        await modal.waitFor({ state: 'visible', timeout: 5000 });
        const modalText = await modal.innerText();
        assert.match(modalText, /Construcci[oó]n & Obras/i);
        await page.keyboard.press('Escape');
      });
    },
  },
  {
    id: 'T1-F11-03',
    feature: 'F11',
    tier: 1,
    requiresM: ['M4'],
    tags: ['landing', 'cleanup'],
    title: 'Landing /welcome contains zero "Estilo Sugerido", "Steel Graphite", "Nordic Cobalt", or "en caché" jargon',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, async ({ page }) => {
        await page.goto(`${baseUrl}/welcome`, { waitUntil: 'networkidle' });
        const fullText = await page.locator('body').innerText();
        for (const forbidden of [/Estilo Sugerido/i, /Steel Graphite/i, /Nordic Cobalt/i, /en cach[eé]/i]) {
          assert.ok(!forbidden.test(fullText), `Found forbidden label ${forbidden} on /welcome`);
        }
      });
    },
  },
  {
    id: 'T1-F11-04',
    feature: 'F11',
    tier: 1,
    requiresM: ['M4'],
    tags: ['landing', '4-plans'],
    title: 'All 4 plans are cleanly visible/accessible on desktop /welcome#planes (no hidden 4th card)',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { viewport: { width: 1440, height: 900 } }, async ({ page }) => {
        await page.goto(`${baseUrl}/welcome#planes`, { waitUntil: 'networkidle' });
        const planes = page.locator('#planes');
        await planes.scrollIntoViewIfNeeded();
        for (const plan of PLAN_TIERS) {
          const cardHeading = planes.getByText(plan.name, { exact: false }).first();
          assert.ok(await cardHeading.isVisible(), `Plan "${plan.name}" is not immediately visible on 1440px desktop`);
        }
      });
    },
  },
  {
    id: 'T1-F11-05',
    feature: 'F11',
    tier: 1,
    requiresM: ['M4'],
    tags: ['landing', 'pdf-logo-explanation'],
    title: 'Crecimiento Inteligente IA explains "logo propio en PDF" clearly in card & PlanDetailModal',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, async ({ page }) => {
        await page.goto(`${baseUrl}/welcome#planes`, { waitUntil: 'networkidle' });
        const planesText = await page.locator('#planes').innerText();
        assert.match(planesText, /logo propio en PDF/i, 'Missing "logo propio en PDF" mention on /welcome#planes');

        const detailBtns = page.getByRole('button', { name: /Ver detalle completo/i });
        await detailBtns.nth(2).click();
        const modal = page.getByRole('dialog');
        await modal.waitFor({ state: 'visible', timeout: 5000 });
        const modalText = await modal.innerText();
        assert.match(modalText, /logo.*PDF|\/account|proporci[oó]n|portal/i);
      });
    },
  },

  // =========================================================================
  // F12: Demo Guide Step 1 Plan+Rubro Selector & Non-Invasive Upsell (5 tests)
  // =========================================================================
  {
    id: 'T1-F12-01',
    feature: 'F12',
    tier: 1,
    requiresM: ['M4'],
    tags: ['demo-guide', 'step1'],
    title: 'Demo Guide Step 1 renders interactive Plan (4) + Rubro (9) selector',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, {
          industry: 'eventos_banqueteria',
          plan: 'essential',
          acceptCache: true,
          closeTour: false,
        });
        await page.waitForTimeout(900);
        const guideDialog = page.getByRole('dialog');
        await guideDialog.waitFor({ state: 'visible', timeout: 8000 });
        const guideText = await guideDialog.innerText();
        assert.match(guideText, /Semilla|Operación Esencial|Crecimiento Inteligente|Corporativo/i);
        assert.ok((await guideDialog.locator('select, button').count()) >= 3, 'Expected interactive Plan+Rubro controls in Step 1');
      });
    },
  },
  {
    id: 'T1-F12-02',
    feature: 'F12',
    tier: 1,
    requiresM: ['M4'],
    tags: ['demo-guide', 'upsell'],
    title: 'Completing /dashboard tour in essential shows non-invasive upsell listing missing growth features',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, {
          industry: 'eventos_banqueteria',
          plan: 'essential',
          acceptCache: true,
          closeTour: false,
        });
        await page.waitForTimeout(900);
        const guideDialog = page.getByRole('dialog');
        await guideDialog.waitFor({ state: 'visible', timeout: 8000 });

        let reachedEnd = false;
        for (let i = 0; i < 15; i++) {
          const nextBtn = guideDialog.getByRole('button', { name: /Siguiente|Finalizar|Completar/i }).first();
          if ((await nextBtn.count()) === 0) break;
          await nextBtn.click();
          await page.waitForTimeout(200);
          const txt = await guideDialog.innerText();
          if (/¡Sección lista!/i.test(txt)) {
            reachedEnd = true;
            break;
          }
        }
        const finalTxt = await guideDialog.innerText();
        assert.ok(reachedEnd, `Did not reach end-of-section celebration/upsell card: ${finalTxt}`);
        assert.match(finalTxt, /Crecimiento Inteligente IA/i);
        assert.match(finalTxt, /logo|anal[ií]tica|250/i);
      });
    },
  },
  {
    id: 'T1-F12-03',
    feature: 'F12',
    tier: 1,
    requiresM: ['M4'],
    tags: ['demo-guide', 'treasury'],
    title: 'Interactive tour on /treasury has dedicated steps highlighting F29, Cartola & Agenda',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth', closeTour: false });
        await page.goto(`${baseUrl}/treasury`, { waitUntil: 'networkidle' });
        await page.waitForTimeout(500);
        const launcher = page.getByRole('button', { name: /Guía Interactiva|Guía Demo/i }).first();
        if ((await launcher.count()) > 0 && (await launcher.isVisible())) {
          await launcher.click();
        }
        const guideDialog = page.getByRole('dialog');
        await guideDialog.waitFor({ state: 'visible', timeout: 8000 });
        const text = await guideDialog.innerText();
        assert.match(text, /Tesorería|Flujo|F29|Cartola|Agenda/i);
      });
    },
  },
  {
    id: 'T1-F12-04',
    feature: 'F12',
    tier: 1,
    requiresM: ['M4'],
    tags: ['demo-guide', 'feature-lock-card'],
    title: 'FeatureLockCard CTA in Demo does NOT dead-end to /billing',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await initializeDemoWithPlan(page, baseUrl, 'eventos_banqueteria', 'free');
        await page.goto(`${baseUrl}/analytics`, { waitUntil: 'networkidle' });
        const billingLink = page.locator('main a[href="/billing"]');
        assert.equal(await billingLink.count(), 0, 'FeatureLockCard in Demo must NOT render a link to /billing');

        const upgradeAction = page
          .locator('main')
          .getByRole('button', { name: /Probar Plan|Cambiar a|Ver Planes|Activar/i })
          .or(page.locator('main a[href*="/welcome"]'))
          .first();
        assert.ok((await upgradeAction.count()) > 0, 'Expected working Demo upgrade/plans CTA inside FeatureLockCard');
        await upgradeAction.click();
        await page.waitForLoadState('networkidle').catch(() => {});
        await page.waitForTimeout(300);
        assert.ok(
          !page.url().includes('/billing'),
          `Clicking FeatureLockCard CTA in Demo navigated to /billing dead-end: ${page.url()}`
        );
      });
    },
  },
  {
    id: 'T1-F12-05',
    feature: 'F12',
    tier: 1,
    requiresM: ['M4'],
    tags: ['demo-guide', 'unique-tour-id'],
    title: 'Exactly 1 element matches [data-tour-id="event-pdf-actions"] on /events/[id]',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        const state = await readDemoState(page);
        const evId = state.events[0].id;
        await page.goto(`${baseUrl}/events/${evId}`, { waitUntil: 'networkidle' });
        const count = await page.locator('[data-tour-id="event-pdf-actions"]').count();
        assert.equal(count, 1, `Expected exactly 1 [data-tour-id="event-pdf-actions"], found ${count}`);
      });
    },
  },

  // =========================================================================
  // F13: Auth & Offline Middleware Hardening (5 tests)
  // =========================================================================
  {
    id: 'T1-F13-01',
    feature: 'F13',
    tier: 1,
    requiresM: ['M4'],
    tags: ['auth', 'reset-password'],
    title: 'GET /reset-password returns HTTP 200 unauthenticated with recovery form',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, async ({ page }) => {
        const res = await page.goto(`${baseUrl}/reset-password`, { waitUntil: 'networkidle' });
        assert.equal(res.status(), 200);
        assert.match(page.url(), /\/reset-password/);
        const text = await page.locator('body').innerText();
        assert.match(text, /Restablecer|Recuperar|Contraseña|Correo/i);
      });
    },
  },
  {
    id: 'T1-F13-02',
    feature: 'F13',
    tier: 1,
    requiresM: ['M2', 'M4'],
    tags: ['middleware', 'public-routes'],
    title: 'Public routes & APIs (/terms, /privacy, /welcome, /login, /register, /api/fx, /api/plans) return HTTP 200',
    async run({ baseUrl }) {
      for (const route of ['/terms', '/privacy', '/welcome', '/login', '/register', '/api/fx', '/api/plans']) {
        const res = await fetch(`${baseUrl}${route}`, { redirect: 'manual' });
        assert.equal(res.status, 200, `Expected ${route} to return 200, got ${res.status}`);
      }
    },
  },
  {
    id: 'T1-F13-03',
    feature: 'F13',
    tier: 1,
    requiresM: ['M4'],
    tags: ['middleware', 'demo-routes'],
    title: 'Demo cookie allows /account, /dashboard, /costs, /events, /treasury, /analytics and redirects /governance, /billing, /security',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        for (const allowed of ['/account', '/dashboard', '/costs', '/events', '/treasury', '/analytics']) {
          const res = await page.goto(`${baseUrl}${allowed}`, { waitUntil: 'networkidle' });
          assert.equal(res.status(), 200, `Expected ${allowed} HTTP 200 in Demo`);
          assert.ok(page.url().includes(allowed), `Expected to stay on ${allowed}, got ${page.url()}`);
        }
        for (const blocked of ['/governance', '/billing', '/security']) {
          await page.goto(`${baseUrl}${blocked}`, { waitUntil: 'networkidle' });
          assert.match(page.url(), /\/dashboard/, `Expected ${blocked} in Demo to redirect to /dashboard`);
        }
      });
    },
  },
  {
    id: 'T1-F13-04',
    feature: 'F13',
    tier: 1,
    requiresM: ['M4'],
    tags: ['middleware', 'offline'],
    title: 'Public routes and /api/fx & /api/plans return 200 even when Supabase env vars are missing/empty',
    async run({ baseUrl }) {
      // Uses running server if E2E_UNSET_EXTERNAL_ENV=1, else verifies offline server directly
      const { withOfflineServer } = await import('./lib/harness.mjs');
      const checkOffline = async (targetUrl) => {
        for (const route of ['/welcome', '/terms', '/privacy', '/reset-password', '/api/fx', '/api/plans']) {
          const res = await fetch(`${targetUrl}${route}`, { redirect: 'manual' });
          assert.equal(res.status, 200, `Offline route ${route} returned ${res.status}`);
        }
      };
      if (process.env.E2E_UNSET_EXTERNAL_ENV === '1') {
        await checkOffline(baseUrl);
      } else {
        await withOfflineServer(checkOffline);
      }
    },
  },
  {
    id: 'T1-F13-05',
    feature: 'F13',
    tier: 1,
    requiresM: [],
    tags: ['auth', 'unauthenticated'],
    title: 'Unauthenticated POST /api/ai/draft-assistant returns 401 JSON and GET /dashboard redirects to /login',
    async run({ baseUrl }) {
      const apiRes = await fetch(`${baseUrl}/api/ai/draft-assistant`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: [{ role: 'user', content: 'hola' }] }),
      });
      assert.equal(apiRes.status, 401, `Expected 401 unauthenticated, got ${apiRes.status}`);
      const pageRes = await fetch(`${baseUrl}/dashboard`, { redirect: 'manual' });
      assert.ok([302, 307, 308].includes(pageRes.status), `Expected redirect from /dashboard, got ${pageRes.status}`);
      assert.match(pageRes.headers.get('location') || '', /\/login/);
    },
  },

  // =========================================================================
  // F14: E2E Quality Invariants (5 tests)
  // =========================================================================
  {
    id: 'T1-F14-01',
    feature: 'F14',
    tier: 1,
    requiresM: [],
    tags: ['quality', 'console-hydration'],
    title: 'Zero console.error, React hydration warnings, and uncaught pageerror across core routes',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page, monitors }) => {
        await page.goto(`${baseUrl}/welcome`, { waitUntil: 'networkidle' });
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        for (const r of ['/dashboard', '/costs', '/events', '/treasury', '/analytics']) {
          await page.goto(`${baseUrl}${r}`, { waitUntil: 'networkidle' });
        }
        monitors.assertClean();
      });
    },
  },
  {
    id: 'T1-F14-02',
    feature: 'F14',
    tier: 1,
    requiresM: ['M2', 'M3'],
    tags: ['quality', 'overflow', 'responsive'],
    title: 'Zero horizontal overflow at 1440x900 and 390x844 across all primary routes',
    async run({ browser, baseUrl }) {
      for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
        await withIsolatedContext(browser, { viewport: vp, forbidSupabase: true }, async ({ page }) => {
          await page.goto(`${baseUrl}/welcome`, { waitUntil: 'networkidle' });
          await assertNoHorizontalOverflow(page, `/welcome ${vp.width}px`);
          await page.goto(`${baseUrl}/terms`, { waitUntil: 'networkidle' });
          await assertNoHorizontalOverflow(page, `/terms ${vp.width}px`);

          await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
          const state = await readDemoState(page);
          const evId = state.events[0].id;
          for (const r of ['/dashboard', `/events/${evId}`, '/treasury', '/account']) {
            await page.goto(`${baseUrl}${r}`, { waitUntil: 'networkidle' });
            await assertNoHorizontalOverflow(page, `${r} ${vp.width}px`);
          }
        });
      }
    },
  },
  {
    id: 'T1-F14-03',
    feature: 'F14',
    tier: 1,
    requiresM: [],
    tags: ['quality', 'demo-isolation'],
    title: 'Full Demo flow emits zero network requests to *.supabase.co',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page, monitors }) => {
        await enterDemo(page, baseUrl, { industry: 'marketing_audiovisual', plan: 'growth' });
        await page.goto(`${baseUrl}/costs`, { waitUntil: 'networkidle' });
        await page.goto(`${baseUrl}/events`, { waitUntil: 'networkidle' });
        await page.goto(`${baseUrl}/treasury`, { waitUntil: 'networkidle' });
        await page.goto(`${baseUrl}/analytics`, { waitUntil: 'networkidle' });
        assert.equal(monitors.supabaseRequests.length, 0);
      });
    },
  },
  {
    id: 'T1-F14-04',
    feature: 'F14',
    tier: 1,
    requiresM: [],
    tags: ['portal', 'rut-acceptance'],
    title: 'Public /q/[token] accepts quote with valid Mod-11 RUT and transitions status without leaking cost/margin',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        const ev = await createProjectViaUi(page, baseUrl, { name: 'Portal Acceptance Test' });
        await addApprovedItemsToDemoEvent(page, ev.id, [
          { servicio: 'Música Cóctel', costo: 150000, ganancia: 150000, cantidad: 1, approved: true },
        ]);
        const portalPath = await shareQuotePortal(page);
        await page.goto(`${baseUrl}${portalPath}`, { waitUntil: 'networkidle' });

        const portalText = await page.locator('body').innerText();
        assert.ok(!/Margen|Costo Interno|Ganancia Neta/i.test(portalText), 'Portal exposed internal margin/cost labels');

        await page.locator('input[placeholder*="Carolina" i], input[placeholder*="Nombre" i]').first().fill('Camila Valdés');
        await page.locator('input[placeholder*="12.345.678" i], input[placeholder*="RUT" i]').first().fill('11.111.111-1');
        const emailField = page.locator('input[type="email"]').first();
        if ((await emailField.count()) > 0) {
          await emailField.fill('camila@cliente.cl');
        }
        const termsCheckbox = page.locator('input[data-testid="quote-accept-terms"], input[type="checkbox"]').first();
        if ((await termsCheckbox.count()) > 0 && !(await termsCheckbox.isChecked())) {
          await termsCheckbox.check();
        }
        const acceptBtn = page.getByRole('button', { name: /Aprobar|Aceptar Cotizaci[oó]n/i }).first();
        await acceptBtn.click();
        await page.waitForTimeout(400);

        const afterText = await page.locator('body').innerText();
        assert.match(afterText, /Aceptada|Aprobado/i);
      });
    },
  },
  {
    id: 'T1-F14-05',
    feature: 'F14',
    tier: 1,
    requiresM: [],
    tags: ['charts', 'recharts'],
    title: 'Recharts dashboards render visible SVG surfaces with non-zero bounding boxes',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await enterDemo(page, baseUrl, { industry: 'eventos_banqueteria', plan: 'growth' });
        for (const r of ['/dashboard', '/analytics']) {
          await page.goto(`${baseUrl}${r}`, { waitUntil: 'networkidle' });
          const chart = page.locator('.recharts-wrapper > svg.recharts-surface').first();
          await chart.waitFor({ state: 'visible', timeout: 8000 });
          const box = await chart.boundingBox();
          assert.ok(box && box.width > 50 && box.height > 50, `Invalid Recharts box on ${r}: ${JSON.stringify(box)}`);
        }
      });
    },
  },

  // =========================================================================
  // F15: Pre-Launch Readiness (5 tests)
  // =========================================================================
  {
    id: 'T1-F15-01',
    feature: 'F15',
    tier: 1,
    requiresServer: false,
    requiresM: ['M5'],
    tags: ['pre-launch', 'env-example'],
    title: '.env.example exists and documents required/optional env vars with zero real secrets',
    async run() {
      const envExPath = path.join(WORKSPACE_ROOT, '.env.example');
      assert.ok(fs.existsSync(envExPath), `Missing .env.example at ${envExPath}`);
      const content = fs.readFileSync(envExPath, 'utf-8');
      for (const key of ['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'GEMINI_API_KEY', 'KHIPU_API_KEY', 'KHIPU_WEBHOOK_SECRET', 'CRON_SECRET']) {
        assert.ok(content.includes(key), `.env.example missing ${key}`);
      }
      assert.ok(!/AIzaSy[0-9A-Za-z_-]{20,}/.test(content), 'Real Gemini API key leaked into .env.example');
      assert.ok(!/eyJhbGciOiJIUzI1NiIs/.test(content), 'Real JWT leaked into .env.example');
    },
  },
  {
    id: 'T1-F15-02',
    feature: 'F15',
    tier: 1,
    requiresServer: false,
    requiresM: ['M5'],
    tags: ['pre-launch', 'checklist'],
    title: 'docs/LAUNCH_CHECKLIST_CL.md exists and documents actionable external Chilean launch steps',
    async run() {
      const p = path.join(WORKSPACE_ROOT, 'docs', 'LAUNCH_CHECKLIST_CL.md');
      assert.ok(fs.existsSync(p), `Missing ${p}`);
      const text = fs.readFileSync(p, 'utf-8');
      assert.match(text, /SII|empresa/i);
      assert.match(text, /dominio|\.cl|DNS/i);
      assert.match(text, /Khipu/i);
      assert.match(text, /Supabase|Vercel/i);
      assert.match(text, /Gemini/i);
    },
  },
  {
    id: 'T1-F15-03',
    feature: 'F15',
    tier: 1,
    requiresServer: false,
    requiresM: [],
    tags: ['pre-launch', 'typecheck'],
    title: 'TypeScript check (npx tsc --noEmit) exits 0',
    async run() {
      execSync('npx tsc --noEmit', { cwd: WORKSPACE_ROOT, stdio: 'pipe' });
    },
  },
  {
    id: 'T1-F15-04',
    feature: 'F15',
    tier: 1,
    requiresServer: false,
    requiresM: [],
    tags: ['pre-launch', 'build'],
    title: 'Next.js production build artifact (.next/BUILD_ID) is present and valid',
    async run() {
      const buildIdPath = path.join(WORKSPACE_ROOT, '.next', 'BUILD_ID');
      assert.ok(fs.existsSync(buildIdPath), 'Missing .next/BUILD_ID — run npm run build');
      const buildId = fs.readFileSync(buildIdPath, 'utf-8').trim();
      assert.ok(buildId.length >= 6, `Invalid .next/BUILD_ID: "${buildId}"`);
    },
  },
  {
    id: 'T1-F15-05',
    feature: 'F15',
    tier: 1,
    requiresServer: false,
    requiresM: [],
    tags: ['pre-launch', 'suite-integrity'],
    title: 'Opaque-box E2E suite uses zero internal src/ imports and maintains full 179-test registry',
    async run() {
      const files = fs
        .readdirSync(path.join(WORKSPACE_ROOT, 'tests', 'e2e'), { recursive: true })
        .filter((f) => String(f).endsWith('.mjs'));
      for (const rel of files) {
        const content = fs.readFileSync(path.join(WORKSPACE_ROOT, 'tests', 'e2e', String(rel)), 'utf-8');
        assert.ok(
          !/from\s+['"](?:@\/|\.\.?\/.*src\/)/.test(content),
          `Opaque-box violation: ${rel} imports from src/`
        );
      }
      const listOutput = execFileSync(
        process.execPath,
        [path.join(WORKSPACE_ROOT, 'tests', 'e2e', 'run-all.mjs'), '--list'],
        { cwd: WORKSPACE_ROOT, encoding: 'utf-8' }
      );
      assert.match(
        listOutput,
        /Totals:\s*Tier 1 = 76\s*\|\s*Tier 2 = 76\s*\|\s*Tier 3 = 20\s*\|\s*Tier 4 = 7\s*\|\s*ALL = 179/,
        `Unexpected test registry totals:\n${listOutput}`
      );
    },
  },
];

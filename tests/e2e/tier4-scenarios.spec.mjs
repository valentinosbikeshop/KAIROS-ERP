import assert from 'node:assert/strict';
import {
  withIsolatedContext,
  assertNoHorizontalOverflow,
  clickRubro,
  enterDemo,
  readDemoState,
  updateDemoState,
  generateValidRut,
  withOfflineServer,
} from './lib/harness.mjs';
import {
  makeWideLogoPng,
  makeSquareLogoPng,
  makeDuoGenderRevealPdfBuffer,
  makeDuoMatrimonioCyberPdfBuffer,
  makeDuoColegio2DiasPdfBuffer,
  makeDuoIluminacionXlsxBuffer,
  makeDuoActivacionCsvBuffer,
  makeDuoServiciosText,
  makeDuoCumpleanosText,
  duoGenderRevealText,
  duoMatrimonioCyberText,
  duoColegio2DiasText,
  withTempFile,
} from './lib/fixtures.mjs';
import {
  assertChileanFormat,
  assertPdfContains,
  assertPdfHasLogo,
  assertPdfOmitsLogo,
  assertPdfHasBankDetails,
  assertPdfOmitsBankDetails,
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

export const TIER4_TESTS = [
  // =========================================================================
  // T4-SCEN-01: DUO Producciones — Gender Reveal (Consolidado $929.500 / $1.106.105)
  // =========================================================================
  {
    id: 'T4-SCEN-01',
    feature: 'SCENARIO',
    tier: 4,
    requiresM: ['M1', 'M2', 'M3', 'M4'],
    tags: ['scenario', 'duo-pdf-1', 'gender-reveal'],
    title: 'DUO Producciones — Gender Reveal (Consolidado $929.500 neto / $1.106.105 total) + /account + opt-in bank toggle + /q/[token] Mod-11 sign-off',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await initializeDemoWithPlan(page, baseUrl, 'eventos_banqueteria', 'growth');

        // 1-2. Navigate via Sidebar to /account, upload wide 300x100 PNG logo + DUO legal & bank details
        const sidebarAcc = page.locator('aside a[href="/account"]').first();
        await sidebarAcc.waitFor({ state: 'visible', timeout: 8000 });
        await sidebarAcc.click();
        await page.waitForURL(/\/account/, { timeout: 10000 });

        const duoRut = generateValidRut(76123456);
        await withTempFile('duo-wide-300x100.png', makeWideLogoPng(300, 100), async (logoPath) => {
          await fillAccountAdminForm(page, baseUrl, {
            logoFilePath: logoPath,
            legalName: 'Productora de eventos DUO SpA',
            rut: duoRut,
            giro: 'Producción de Eventos Musicales',
            email: 'contacto@duoproducciones.cl',
            banco: 'Banco de Chile',
            tipoCuenta: 'Cuenta Corriente',
            numeroCuenta: '00-123-45678-90',
            titular: 'Productora de eventos DUO SpA',
            bankEmail: 'pagos@duoproducciones.cl',
          });
        });

        // 3. Upload DUO Gender Reveal PDF quote example
        const exInput = page
          .locator('input[type="file"][accept*="pdf"], input[data-testid="quote-examples-input"]')
          .first();
        await exInput.waitFor({ state: 'attached', timeout: 8000 });
        await withTempFile('duo-gender-reveal.pdf', makeDuoGenderRevealPdfBuffer(), async (pdfPath) => {
          await exInput.setInputFiles(pdfPath);
          await page.getByText(/duo-gender-reveal\.pdf/i).first().waitFor({ state: 'visible', timeout: 8000 });
        });

        // 4. Create new Gender Reveal event and assert bank checkbox defaults to UNCHECKED
        await page.goto(`${baseUrl}/events/new`, { waitUntil: 'networkidle' });
        const bankOptInNew = page
          .locator('#include_company_bank_details, input[name="include_company_bank_details"]')
          .or(page.getByLabel(/datos bancarios|facturación y pago|transferencia/i))
          .first();
        await bankOptInNew.waitFor({ state: 'visible', timeout: 8000 });
        assert.equal(await bankOptInNew.isChecked(), false, 'Bank opt-in MUST default unchecked on /events/new');

        const ev = await createProjectViaUi(page, baseUrl, {
          name: 'Gender Reveal Camila',
          clientCompany: 'Camila & Matías',
          location: 'Casa Piedra, Vitacura',
          currency: 'CLP',
          description: duoGenderRevealText(),
        });

        // 5. Seed approved consolidated items yielding exactly $929.500 neto ($1.106.105 total)
        await addApprovedItemsToDemoEvent(page, ev.id, [
          { servicio: 'Cuarteto de Cuerdas DUO', costo: 350000, ganancia: 300000, cantidad: 1, approved: true },
          { servicio: 'Sonido + Técnico Especialista', costo: 150000, ganancia: 129500, cantidad: 1, approved: true },
        ]);

        // 6. Export PDF with bank opt-in unchecked -> omit bank block, keep 3:1 logo, $929.500 / $1.106.105 / 50% ($553.053)
        const { pdfInfo: pdfNoBank } = await exportClientQuotePdf(page, {
          expectBankCheckboxUncheckedByDefault: true,
          quoteLayout: 'consolidated',
        });
        assertPdfHasLogo(pdfNoBank, 'Gender Reveal PDF (no bank)');
        assert.ok(
          pdfNoBank.drawnImages.length > 0,
          'Expected drawnImages CTM entry in Gender Reveal PDF content stream for 300x100 wide logo'
        );
        assert.ok(
          Math.abs(pdfNoBank.drawnImages[0].drawnRatio - 3.0) < 0.2,
          `Expected 3:1 CTM drawn logo ratio, got ${pdfNoBank.drawnImages[0].drawnRatio} (${pdfNoBank.drawnImages[0].widthPt}x${pdfNoBank.drawnImages[0].heightPt}pt)`
        );
        assertPdfContains(pdfNoBank, [/929\.500/, /1\.106\.105/, /50%|553\.053/], 'DUO Gender Reveal PDF');
        assertPdfOmitsBankDetails(pdfNoBank, ['00-123-45678-90', 'pagos@duoproducciones.cl']);

        // 7. Share /q/[token], verify bank hidden, then opt-in true -> verify bank shown in both portal & PDF
        const portalPath = await shareQuotePortal(page);
        await page.goto(`${baseUrl}${portalPath}`, { waitUntil: 'networkidle' });
        const portalNoBankText = await page.locator('body').innerText();
        assert.ok(!portalNoBankText.includes('00-123-45678-90'), 'Portal leaked bank account while opt-in=false');

        await page.goto(`${baseUrl}/events/${ev.id}`, { waitUntil: 'networkidle' });
        const { pdfInfo: pdfWithBank } = await exportClientQuotePdf(page, {
          includeBankDetails: true,
          quoteLayout: 'consolidated',
        });
        assertPdfHasBankDetails(pdfWithBank, ['Banco de Chile', '00-123-45678-90', 'pagos@duoproducciones.cl']);

        await page.goto(`${baseUrl}${portalPath}`, { waitUntil: 'networkidle' });
        const portalWithBankText = await page.locator('body').innerText();
        assert.ok(portalWithBankText.includes('Banco de Chile') && portalWithBankText.includes('00-123-45678-90'));

        // 8. Sign quote on /q/[token] with Mod-11 RUT 11.111.111-1
        await page
          .locator('input[placeholder*="Carolina" i], input[placeholder*="Nombre" i]')
          .first()
          .fill('Camila Valdés');
        await page
          .locator('input[placeholder*="12.345.678" i], input[placeholder*="RUT" i]')
          .first()
          .fill('11.111.111-1');
        const emailField = page.locator('input[type="email"]').first();
        if ((await emailField.count()) > 0) {
          await emailField.fill('camila@cliente.cl');
        }
        const termsCheckbox = page.locator('input[data-testid="quote-accept-terms"], input[type="checkbox"]').first();
        if ((await termsCheckbox.count()) > 0 && !(await termsCheckbox.isChecked())) {
          await termsCheckbox.check();
        }
        await page.getByRole('button', { name: /Aprobar|Aceptar Cotizaci[oó]n/i }).first().click();
        await page.waitForTimeout(450);
        const acceptedText = await page.locator('body').innerText();
        assert.match(acceptedText, /Aceptada|Aprobado/i);
      });
    },
  },

  // =========================================================================
  // T4-SCEN-02: DUO Producciones — Matrimonio Cyber (Bloques A-E) & Activación 3 Opciones
  // =========================================================================
  {
    id: 'T4-SCEN-02',
    feature: 'SCENARIO',
    tier: 4,
    requiresM: ['M1', 'M3'],
    tags: ['scenario', 'duo-pdf-2', 'duo-pdf-4', 'multi-option'],
    title: 'DUO Producciones — Matrimonio Cyber (10% dcto Bloques A-E) & Activación (3 opciones Servicio | Neto | Total)',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await initializeDemoWithPlan(page, baseUrl, 'eventos_banqueteria', 'growth');
        await withTempFile('duo-logo.png', makeSquareLogoPng(), async (logoPath) => {
          await fillAccountAdminForm(page, baseUrl, {
            logoFilePath: logoPath,
            legalName: 'Productora de eventos DUO SpA',
          });
        });

        const exInput = page
          .locator('input[type="file"][accept*="pdf"], input[data-testid="quote-examples-input"]')
          .first();
        await exInput.waitFor({ state: 'attached', timeout: 8000 });
        await withTempFile('duo-cyber.pdf', makeDuoMatrimonioCyberPdfBuffer(), async (p) => {
          await exInput.setInputFiles(p);
          await page.getByText(/duo-cyber\.pdf/i).first().waitFor({ state: 'visible', timeout: 8000 });
        });
        await withTempFile('duo-activacion.csv', makeDuoActivacionCsvBuffer(), async (p) => {
          await exInput.setInputFiles(p);
          await page.getByText(/duo-activacion\.csv/i).first().waitFor({ state: 'visible', timeout: 8000 });
        });

        // 1-2. Matrimonio Cyber 10% dcto Bloques A-E
        const evCyber = await createProjectViaUi(page, baseUrl, {
          name: 'Matrimonio Cyber 10% Dcto Rodrigo',
          clientCompany: 'Rodrigo & Francisca',
          description: duoMatrimonioCyberText(),
        });
        await addApprovedItemsToDemoEvent(page, evCyber.id, [
          { servicio: 'Opción A - Dúo Cuerdas (2 Músicos)', detalle: 'Sin descuento $480.000 | Con 10% dcto $432.000', costo: 200000, ganancia: 163025, cantidad: 1, approved: true },
          { servicio: 'Opción B - Trío Gala (3 Músicos)', detalle: 'Sin descuento $650.000 | Con 10% dcto $585.000', costo: 270000, ganancia: 221597, cantidad: 1, approved: true },
          { servicio: 'Opción C - Cuarteto DUO (4 Músicos)', detalle: 'Sin descuento $850.000 | Con 10% dcto $765.000', costo: 350000, ganancia: 292857, cantidad: 1, approved: true },
        ]);
        const { pdfInfo: cyberPdf } = await exportClientQuotePdf(page, { quoteLayout: 'multi_option', seedOptionsFromItems: true });
        assertPdfHasLogo(cyberPdf, 'Matrimonio Cyber PDF');
        assertPdfContains(cyberPdf, [/Opci[oó]n A/i, /Opci[oó]n B/i, /Opci[oó]n C/i, /10%|descuento/i, /50%/], 'Matrimonio Cyber PDF');
        assertChileanFormat(cyberPdf.text, { currency: 'CLP' });

        // 3-4. Activación 3 opciones (Servicio | Valor Neto | Valor Total)
        const evAct = await createProjectViaUi(page, baseUrl, {
          name: 'Activación Marca 3 Opciones',
          clientCompany: 'Marca Retail Chile',
        });
        await addApprovedItemsToDemoEvent(page, evAct.id, [
          { servicio: 'Opción 1 - Solista Violín Eléctrico', costo: 130000, ganancia: 120000, cantidad: 1, approved: true },
          { servicio: 'Opción 2 - Dúo Cuerdas & DJ', costo: 260000, ganancia: 220000, cantidad: 1, approved: true },
          { servicio: 'Opción 3 - Ensamble Completo Brand', costo: 420000, ganancia: 360000, cantidad: 1, approved: true },
        ]);
        const { pdfInfo: actPdf } = await exportClientQuotePdf(page, { quoteLayout: 'multi_option', seedOptionsFromItems: true });
        assertPdfHasLogo(actPdf, 'Activación 3 Opciones PDF');
        assertPdfContains(actPdf, [/250\.000/, /480\.000/, /780\.000/, /50%/], 'Activación 3 Opciones PDF');
      });
    },
  },

  // =========================================================================
  // T4-SCEN-03: DUO Producciones — Iluminación, Servicios c/duración & Cumpleaños ($20.000 / $23.800)
  // =========================================================================
  {
    id: 'T4-SCEN-03',
    feature: 'SCENARIO',
    tier: 4,
    requiresM: ['M1', 'M3'],
    tags: ['scenario', 'duo-pdf-3', 'duo-pdf-5', 'duo-pdf-6'],
    title: 'DUO Producciones — Iluminación & Servicios (Desglose c/duración & IVA 19%) + Cumpleaños ($20.000 neto / $23.800 total)',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await initializeDemoWithPlan(page, baseUrl, 'eventos_banqueteria', 'growth');

        // PDF 3: Iluminación itemized
        const evIlum = await createProjectViaUi(page, baseUrl, { name: 'Iluminación DUO PDF 3' });
        await addApprovedItemsToDemoEvent(page, evIlum.id, [
          { servicio: 'Foco PAR LED RGBWA', detalle: 'Montaje interior', costo: 8000, ganancia: 7000, cantidad: 12, approved: true },
          { servicio: 'Cabeza Móvil Beam 230W', detalle: 'Truss vertical', costo: 25000, ganancia: 20000, cantidad: 4, approved: true },
        ]);
        const { pdfInfo: ilumPdf } = await exportClientQuotePdf(page, {
          expectBankCheckboxUncheckedByDefault: true,
          quoteLayout: 'itemized',
        });
        assertPdfContains(ilumPdf, [/Foco PAR LED/i, /180\.000/, /360\.000/, /428\.400/], 'DUO Iluminación PDF 3');

        // PDF 5: Servicios con duración + nota al pie
        const evServ = await createProjectViaUi(page, baseUrl, {
          name: 'Servicios Duración DUO PDF 5',
          description: makeDuoServiciosText(),
        });
        await addApprovedItemsToDemoEvent(page, evServ.id, [
          { servicio: 'Sonido Profesional + Técnico', detalle: 'Duración: 4 horas', costo: 150000, ganancia: 130000, cantidad: 1, approved: true },
        ]);
        const { pdfInfo: servPdf } = await exportClientQuotePdf(page, { quoteLayout: 'itemized', unitColumnMode: 'duracion', itemDurations: ['4 horas'] });
        assertPdfContains(servPdf, [/4 horas/i, /280\.000/, /53\.200/, /333\.200/], 'DUO Servicios PDF 5');

        // PDF 6: Cumpleaños $20.000 neto / $23.800 total
        const evCump = await createProjectViaUi(page, baseUrl, {
          name: 'Cumpleaños Sofía DUO PDF 6',
          description: makeDuoCumpleanosText(),
        });
        await addApprovedItemsToDemoEvent(page, evCump.id, [
          { servicio: 'Saludo Musical Sorpresa', costo: 10000, ganancia: 10000, cantidad: 1, approved: true },
        ]);
        const { pdfInfo: cumpPdf } = await exportClientQuotePdf(page, { quoteLayout: 'consolidated' });
        assertPdfContains(cumpPdf, [/20\.000/, /3\.800/, /23\.800/], 'DUO Cumpleaños PDF 6');
      });
    },
  },

  // =========================================================================
  // T4-SCEN-04: DUO Producciones — Intervención Musical Colegio 2 Días (PDF 7)
  // =========================================================================
  {
    id: 'T4-SCEN-04',
    feature: 'SCENARIO',
    tier: 4,
    requiresM: ['M1', 'M3'],
    tags: ['scenario', 'duo-pdf-7', 'narrative-schedule'],
    title: 'DUO Producciones — Intervención Musical Colegio 2 Días (Narrativo + cronograma minuto a minuto + resumen Día 1/Día 2)',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        await initializeDemoWithPlan(page, baseUrl, 'eventos_banqueteria', 'growth');
        await page.goto(`${baseUrl}/account`, { waitUntil: 'networkidle' });
        const exInput = page
          .locator('input[type="file"][accept*="pdf"], input[data-testid="quote-examples-input"]')
          .first();
        await exInput.waitFor({ state: 'attached', timeout: 8000 });
        await withTempFile('duo-colegio-2dias.pdf', makeDuoColegio2DiasPdfBuffer(), async (p) => {
          await exInput.setInputFiles(p);
          await page.getByText(/duo-colegio-2dias\.pdf/i).first().waitFor({ state: 'visible', timeout: 8000 });
        });

        const state = await readDemoState(page);
        const examples = state?.organization?.bank_info?.__saas_config?.quote_examples || [];
        const { status, json } = await postAiEndpoint(baseUrl, '/api/ai/draft-assistant', {
          messages: [{ role: 'user', content: 'Intervención musical colegio 2 días por cursos con cronograma minuto a minuto' }],
          draftItems: [],
          quoteExamples: examples,
        });
        assert.equal(status, 200);
        assert.ok(json.reply.length > 20);

        const ev = await createProjectViaUi(page, baseUrl, {
          name: 'Intervención Colegio Cordillera 2 Días',
          clientCompany: 'Colegio Cordillera',
          description: duoColegio2DiasText(),
        });
        await addApprovedItemsToDemoEvent(page, ev.id, [
          { servicio: 'Día 1 - Jornada Enseñanza Básica (1° a 8°)', detalle: '08:00-12:15 Cronograma minuto a minuto', costo: 240000, ganancia: 210000, cantidad: 1, approved: true },
          { servicio: 'Día 2 - Jornada Enseñanza Media (I° a IV°)', detalle: '08:00-12:15 Cronograma minuto a minuto', costo: 270000, ganancia: 230000, cantidad: 1, approved: true },
        ]);
        const { pdfInfo } = await exportClientQuotePdf(page, { quoteLayout: 'narrative_schedule' });
        assertPdfContains(pdfInfo, [/D[ií]a 1/i, /D[ií]a 2/i, /950\.000/, /180\.500/, /1\.130\.500/, /50%/], 'DUO Colegio 2 Días PDF 7');
      });
    },
  },

  // =========================================================================
  // T4-SCEN-05: Constructora en UF — Landing -> Demo Essential Upsell -> UF Project -> Growth Logo -> Treasury F29 CLP
  // =========================================================================
  {
    id: 'T4-SCEN-05',
    feature: 'SCENARIO',
    tier: 4,
    requiresM: ['M1', 'M2', 'M3', 'M4'],
    tags: ['scenario', 'constructora', 'uf', 'upsell'],
    title: 'Constructora en UF — Landing rubro -> Demo essential upsell -> UF project -> growth logo unlock -> /treasury F29 CLP',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(
        browser,
        {
          forbidSupabase: true,
          ignoreConsoleErrors: (text) => /ERR_FAILED|Failed to load resource/i.test(text),
        },
        async ({ page }) => {
          // 1. Landing /welcome -> select Construcción & Obras -> verify CTA carries industry
          await page.goto(`${baseUrl}/welcome`, { waitUntil: 'networkidle' });
          await clickRubro(page, 'Construcción & Obras');
          const demoHref = await page.locator('a[href*="/demo"]').first().getAttribute('href');
          assert.ok(demoHref?.includes('construccion_arquitectura'));

          // 2. Enter Demo on essential plan & observe non-invasive end-of-section upsell
          await enterDemo(page, baseUrl, {
            industry: 'construccion_arquitectura',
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
            await page.waitForTimeout(150);
            if (/¡Sección lista!/i.test(await guideDialog.innerText())) {
              reachedEnd = true;
              break;
            }
          }
          const upsellText = await guideDialog.innerText();
          assert.ok(reachedEnd, `Did not reach end-of-section upsell card in T4-SCEN-05: ${upsellText}`);
          assert.match(upsellText, /Crecimiento Inteligente IA/i);
          await page.keyboard.press('Escape');

          // 3. Configure square logo in /account, create UF project with /api/fx aborted -> verify essential gates logo in PDF
          await withTempFile('constructora-logo.png', makeSquareLogoPng(), async (logoPath) => {
            await fillAccountAdminForm(page, baseUrl, {
              logoFilePath: logoPath,
              legalName: 'Constructora Cordillera Ltda.',
            });
          });

          await page.route('**/api/fx*', (route) => route.abort('failed'));
          const ev = await createProjectViaUi(page, baseUrl, {
            name: 'Habilitación Oficina 85 m²',
            clientCompany: 'Inmobiliaria Andes',
            currency: 'UF',
            exchangeRate: 41426.11,
          });
          await addApprovedItemsToDemoEvent(page, ev.id, [
            { servicio: 'Tabiquería Metalcon y Pintura', costo: 2000000, ganancia: 1500000, cantidad: 1, approved: true },
          ]);
          const { pdfInfo: essentialPdf } = await exportClientQuotePdf(page);
          assertPdfOmitsLogo(essentialPdf, 'Essential Constructora PDF');
          assertPdfContains(essentialPdf, [/UF\s*[\d.,]+/], 'Essential Constructora UF PDF');

          // 4. Switch Demo plan to growth -> regenerate PDF -> logo now appears -> check /treasury F29 CLP
          const planSelect = page.locator('[data-tour-id="demo-plan-switcher"] select, select[aria-label*="plan" i]').first();
          await planSelect.selectOption('growth');
          await page.waitForTimeout(350);
          await page.reload({ waitUntil: 'networkidle' });

          const { pdfInfo: growthPdf } = await exportClientQuotePdf(page);
          assertPdfHasLogo(growthPdf, 'Growth Constructora PDF');

          await page.goto(`${baseUrl}/treasury`, { waitUntil: 'networkidle' });
          const treasuryText = await page.locator('body').innerText();
          assert.match(treasuryText, /Flujo & F29|IVA/i);
          assert.match(treasuryText, /\$\s*[\d.]+/);
        }
      );
    },
  },

  // =========================================================================
  // T4-SCEN-06: Agencia / Consultora en USD + Plan Free Limits + /terms + /reset-password + Scale White-Label
  // =========================================================================
  {
    id: 'T4-SCEN-06',
    feature: 'SCENARIO',
    tier: 4,
    requiresM: ['M1', 'M2', 'M3', 'M4'],
    tags: ['scenario', 'consultora', 'usd', 'free-limits'],
    title: 'Consultora en USD + Plan Free Limits + Demo FeatureLockCard + /terms UF renewal + /reset-password + Scale white-label',
    async run({ browser, baseUrl }) {
      await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
        // 1. /welcome checks: no Estilo Sugerido, rubro highlights, all 4 plans + logo propio en PDF
        await page.goto(`${baseUrl}/welcome`, { waitUntil: 'networkidle' });
        const welcomeTxt = await page.locator('body').innerText();
        assert.ok(!/Estilo Sugerido|Steel Graphite/i.test(welcomeTxt));
        await clickRubro(page, 'Consultoría & Legal');
        assert.match(await page.locator('#planes').innerText(), /logo propio en PDF/i);

        // 2. /terms, /privacy, /reset-password HTTP 200
        for (const r of ['/terms', '/privacy', '/reset-password']) {
          const res = await page.goto(`${baseUrl}${r}`, { waitUntil: 'networkidle' });
          assert.equal(res.status(), 200);
        }
        assert.match(await page.goto(`${baseUrl}/terms`, { waitUntil: 'networkidle' }).then(() => page.locator('body').innerText()), /UF observada/i);

        // 3. Free tier Demo 2-project quota + FeatureLockCard no dead-end /billing
        await initializeDemoWithPlan(page, baseUrl, 'consultoria_juridico', 'free');
        await updateDemoState(page, (db) => {
          db.events = db.events.slice(0, 2).map((e) => ({ ...e, is_demo_base: false, deleted_at: null, status: 'planning' }));
          return db;
        });
        await page.goto(`${baseUrl}/events/new`, { waitUntil: 'networkidle' });
        assert.equal(await page.locator('form button[type="submit"]').first().isDisabled(), true);

        await page.goto(`${baseUrl}/analytics`, { waitUntil: 'networkidle' });
        const billingDeadEnd = page.locator('main a[href="/billing"]');
        assert.equal(await billingDeadEnd.count(), 0, 'Demo FeatureLockCard must not link to /billing');

        // 4. Switch to scale -> USD project ('es-CL' US$ X.XXX,XX) + White Label 100%
        const planSelect = page.locator('[data-tour-id="demo-plan-switcher"] select, select[aria-label*="plan" i]').first();
        await planSelect.selectOption('scale');
        await page.waitForTimeout(350);

        const ev = await createProjectViaUi(page, baseUrl, {
          name: 'Auditoría Legal Regional USD',
          clientCompany: 'Global Corp',
          currency: 'USD',
          exchangeRate: 1037.91,
        });
        await addApprovedItemsToDemoEvent(page, ev.id, [
          { servicio: 'Due Diligence Internacional', costo: 700000, ganancia: 545492, cantidad: 1, approved: true, es_exento: true },
        ]);
        const { pdfInfo } = await exportClientQuotePdf(page);
        assert.match(pdfInfo.text, /US\$\s*1\.200,0\d/);
        assertChileanFormat(pdfInfo.text, { currency: 'USD' });
        assert.ok(!/Generado con FIGURA ERP/i.test(pdfInfo.text));
      });
    },
  },

  // =========================================================================
  // T4-SCEN-07: Offline / Zero-Credentials Pre-Launch Audit
  // =========================================================================
  {
    id: 'T4-SCEN-07',
    feature: 'SCENARIO',
    tier: 4,
    requiresM: ['M1', 'M2', 'M3', 'M4'],
    tags: ['scenario', 'offline', 'zero-credentials'],
    title: 'Offline / Zero-Credentials Pre-Launch Audit (unset Supabase/Gemini/Khipu + aborted /api/fx + 1440/390 overflow & error sweep)',
    async run({ browser, baseUrl }) {
      const runAuditAgainst = async (targetUrl) => {
        // 1. Public routes & APIs return 200 with safe fallbacks
        for (const r of ['/welcome', '/terms', '/privacy', '/reset-password', '/api/fx', '/api/plans']) {
          const res = await fetch(`${targetUrl}${r}`, { redirect: 'manual' });
          assert.equal(res.status, 200, `Offline route ${r} failed with status ${res.status}`);
        }

        const fxJson = await (await fetch(`${targetUrl}/api/fx?refresh=1`)).json();
        assert.ok(fxJson.ufClp > 30000 && fxJson.usdClp > 600);
        assert.ok(['mindicador', 'fallback-secondary', 'cache', 'default'].includes(fxJson.source));

        // 2. All AI/OCR routes succeed with HTTP 200 fallbackMode: true in Demo without Gemini key
        for (const [ep, payload] of [
          ['/api/ai/draft-assistant', { messages: [{ role: 'user', content: 'Cotiza banquetería 50 personas' }], draftItems: [] }],
          ['/api/ai/suggest-costs', { eventDescription: 'Almuerzo corporativo 50 pax', mode: 'suggest_costs' }],
          ['/api/ai/financial-advisor', { messages: [{ role: 'user', content: 'Revisa F29' }], eventData: { name: 'Catering' }, approvedItems: [] }],
        ]) {
          const { status, json } = await postAiEndpoint(targetUrl, ep, payload, {
            industry: 'catering_foodservice',
            plan: 'growth',
          });
          assert.equal(status, 200, `Offline AI ${ep} returned ${status}: ${JSON.stringify(json)}`);
          assert.equal(json.fallbackMode, true, `Expected fallbackMode: true on ${ep}`);
        }

        // 3. Desktop 1440px & Mobile 390px overflow + console/hydration/pageerror/supabase-leak sweep with /api/fx aborted
        for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
          await withIsolatedContext(
            browser,
            {
              viewport: vp,
              forbidSupabase: true,
              ignoreConsoleErrors: (text) => /ERR_FAILED|Failed to load resource/i.test(text),
            },
            async ({ page, monitors }) => {
              await page.route('**/api/fx*', (route) => route.abort('failed'));
              await enterDemo(page, targetUrl, { industry: 'catering_foodservice', plan: 'growth' });
              for (const r of ['/dashboard', '/costs', '/events', '/treasury', '/analytics', '/account']) {
                await page.goto(`${targetUrl}${r}`, { waitUntil: 'networkidle' });
                await assertNoHorizontalOverflow(page, `Offline ${r} ${vp.width}px`);
              }
              monitors.assertClean();
            }
          );
        }
      };

      if (process.env.E2E_UNSET_EXTERNAL_ENV === '1') {
        await runAuditAgainst(baseUrl);
      } else {
        await withOfflineServer(runAuditAgainst);
      }
    },
  },
];

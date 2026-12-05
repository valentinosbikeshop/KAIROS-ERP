import assert from 'node:assert/strict';
import {
  withIsolatedContext,
  enterDemo,
  updateDemoState,
  readDemoState,
  generateValidRut,
} from './lib/harness.mjs';
import {
  makeSquareLogoPng,
  makeDuoGenderRevealPdfBuffer,
  withTempFile,
} from './lib/fixtures.mjs';
import {
  assertChileanFormat,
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

const PAIRWISE_CASES = [
  { id: 'T3-01', plan: 'free', rubro: 'eventos_banqueteria', currency: 'CLP', layout: 'consolidated', bankOptIn: false, aiExamples: 'none', regime: 'afecto_iva', requiresM: ['M1', 'M2', 'M3', 'M4'] },
  { id: 'T3-02', plan: 'free', rubro: 'construccion_arquitectura', currency: 'UF', layout: 'itemized', bankOptIn: false, aiExamples: 'duo_examples', regime: 'exento_mixto', requiresM: ['M1', 'M2', 'M3', 'M4'] },
  { id: 'T3-03', plan: 'free', rubro: 'consultoria_juridico', currency: 'USD', layout: 'narrative_schedule', bankOptIn: true, aiExamples: 'none', regime: 'honorarios_15_25', requiresM: ['M1', 'M2', 'M3', 'M4'] },
  { id: 'T3-04', plan: 'essential', rubro: 'eventos_banqueteria', currency: 'CLP', layout: 'multi_option', bankOptIn: true, aiExamples: 'duo_examples', regime: 'afecto_iva', requiresM: ['M1', 'M2', 'M3', 'M4'] },
  { id: 'T3-05', plan: 'essential', rubro: 'catering_foodservice', currency: 'UF', layout: 'consolidated', bankOptIn: false, aiExamples: 'none', regime: 'exento_mixto', requiresM: ['M1', 'M2', 'M3', 'M4'] },
  { id: 'T3-06', plan: 'essential', rubro: 'marketing_audiovisual', currency: 'USD', layout: 'itemized', bankOptIn: true, aiExamples: 'duo_examples', regime: 'honorarios_15_25', requiresM: ['M1', 'M2', 'M3', 'M4'] },
  { id: 'T3-07', plan: 'essential', rubro: 'ferias_stands_b2b', currency: 'CLP', layout: 'narrative_schedule', bankOptIn: false, aiExamples: 'none', regime: 'afecto_iva', requiresM: ['M1', 'M2', 'M3', 'M4'] },
  { id: 'T3-08', plan: 'growth', rubro: 'eventos_banqueteria', currency: 'CLP', layout: 'consolidated', bankOptIn: true, aiExamples: 'duo_examples', regime: 'afecto_iva', requiresM: ['M1', 'M2', 'M3', 'M4'] },
  { id: 'T3-09', plan: 'growth', rubro: 'maestranza_muebles', currency: 'UF', layout: 'multi_option', bankOptIn: false, aiExamples: 'none', regime: 'honorarios_15_25', requiresM: ['M1', 'M2', 'M3', 'M4'] },
  { id: 'T3-10', plan: 'growth', rubro: 'ingenieria_hvac', currency: 'USD', layout: 'itemized', bankOptIn: false, aiExamples: 'duo_examples', regime: 'afecto_iva', requiresM: ['M1', 'M2', 'M3', 'M4'] },
  { id: 'T3-11', plan: 'growth', rubro: 'turismo_mice', currency: 'USD', layout: 'narrative_schedule', bankOptIn: true, aiExamples: 'duo_examples', regime: 'exento_mixto', requiresM: ['M1', 'M2', 'M3', 'M4'] },
  { id: 'T3-12', plan: 'growth', rubro: 'construccion_arquitectura', currency: 'UF', layout: 'consolidated', bankOptIn: true, aiExamples: 'none', regime: 'afecto_iva', requiresM: ['M1', 'M2', 'M3', 'M4'] },
  { id: 'T3-13', plan: 'scale', rubro: 'consultoria_juridico', currency: 'USD', layout: 'itemized', bankOptIn: false, aiExamples: 'duo_examples', regime: 'exento_mixto', requiresM: ['M1', 'M2', 'M3', 'M4'] },
  { id: 'T3-14', plan: 'scale', rubro: 'eventos_banqueteria', currency: 'CLP', layout: 'narrative_schedule', bankOptIn: true, aiExamples: 'duo_examples', regime: 'honorarios_15_25', requiresM: ['M1', 'M2', 'M3', 'M4'] },
  { id: 'T3-15', plan: 'scale', rubro: 'marketing_audiovisual', currency: 'CLP', layout: 'multi_option', bankOptIn: false, aiExamples: 'none', regime: 'afecto_iva', requiresM: ['M1', 'M2', 'M3', 'M4'] },
  { id: 'T3-16', plan: 'scale', rubro: 'catering_foodservice', currency: 'CLP', layout: 'itemized', bankOptIn: true, aiExamples: 'duo_examples', regime: 'afecto_iva', requiresM: ['M1', 'M2', 'M3', 'M4'] },
  { id: 'T3-17', plan: 'scale', rubro: 'ferias_stands_b2b', currency: 'UF', layout: 'consolidated', bankOptIn: true, aiExamples: 'none', regime: 'afecto_iva', requiresM: ['M1', 'M2', 'M3', 'M4'] },
  { id: 'T3-18', plan: 'growth', rubro: 'maestranza_muebles', currency: 'CLP', layout: 'narrative_schedule', bankOptIn: true, aiExamples: 'duo_examples', regime: 'afecto_iva', requiresM: ['M1', 'M2', 'M3', 'M4'] },
  { id: 'T3-19', plan: 'essential', rubro: 'ingenieria_hvac', currency: 'CLP', layout: 'consolidated', bankOptIn: false, aiExamples: 'none', regime: 'honorarios_15_25', requiresM: ['M1', 'M2', 'M3', 'M4'] },
  { id: 'T3-20', plan: 'growth', rubro: 'turismo_mice', currency: 'UF', layout: 'itemized', bankOptIn: false, aiExamples: 'none', regime: 'exento_mixto', requiresM: ['M1', 'M2', 'M3', 'M4'] },
];

function mapFormTaxRegime(regime) {
  if (regime === 'exento_mixto') return 'sociedad_profesionales';
  return 'afecto_iva';
}

export const TIER3_TESTS = PAIRWISE_CASES.map((tc) => ({
  id: tc.id,
  feature: 'PAIRWISE',
  tier: 3,
  requiresM: tc.requiresM,
  tags: ['pairwise', tc.plan, tc.rubro, tc.currency, tc.layout, tc.regime],
  title: `${tc.id}: ${tc.plan} × ${tc.rubro} × ${tc.currency} × ${tc.layout} × bank=${tc.bankOptIn} × ai=${tc.aiExamples} × ${tc.regime}`,
  async run({ browser, baseUrl }) {
    await withIsolatedContext(browser, { forbidSupabase: true }, async ({ page }) => {
      // 1. Initialize Demo with Plan + Rubro
      await initializeDemoWithPlan(page, baseUrl, tc.rubro, tc.plan);

      // 2. Configure /account (logo + bank + optional DUO examples)
      const bankMarker = `Banco Pairwise ${tc.id}`;
      const accountMarker = `00-${tc.id.replace(/\D/g, '')}-99`;
      await withTempFile(`logo-${tc.id}.png`, makeSquareLogoPng(), async (logoPath) => {
        await fillAccountAdminForm(page, baseUrl, {
          logoFilePath: logoPath,
          legalName: `Empresa ${tc.id} SpA`,
          rut: generateValidRut(76123450 + Number(tc.id.slice(-2))),
          banco: bankMarker,
          numeroCuenta: accountMarker,
        });
      });

      if (tc.aiExamples === 'duo_examples') {
        await page.goto(`${baseUrl}/account`, { waitUntil: 'networkidle' });
        const exInput = page
          .locator('input[type="file"][accept*="pdf"], input[data-testid="quote-examples-input"]')
          .first();
        await exInput.waitFor({ state: 'attached', timeout: 8000 });
        await withTempFile(`ex-${tc.id}.pdf`, makeDuoGenderRevealPdfBuffer(), async (p) => {
          await exInput.setInputFiles(p);
          await page.getByText(`ex-${tc.id}.pdf`).first().waitFor({ state: 'visible', timeout: 8000 });
        });
        const exState = await readDemoState(page);
        const uploadedExamples = exState?.organization?.bank_info?.__saas_config?.quote_examples || [];
        assert.ok(
          uploadedExamples.length >= 1,
          `${tc.id}: Expected uploaded DUO quote example saved in org config`
        );
      }

      // 3. Free tier gate checks vs Paid tier flow
      if (tc.plan === 'free') {
        // Verify AI endpoint gated on free tier
        const aiRes = await postAiEndpoint(
          baseUrl,
          '/api/ai/draft-assistant',
          { messages: [{ role: 'user', content: 'Cotiza servicio' }], draftItems: [] },
          { industry: tc.rubro, plan: 'free' }
        );
        assert.ok([402, 403].includes(aiRes.status), `${tc.id}: Expected free tier AI gate (402/403), got ${aiRes.status}`);

        // Verify /events/new quota & bank gating still behave cleanly in free tier
        const state = await readDemoState(page);
        assert.ok(state.events.length >= 1);
        await page.goto(`${baseUrl}/events/${state.events[0].id}`, { waitUntil: 'networkidle' });
        const detailText = await page.locator('body').innerText();
        assert.match(detailText, /PDF|Operación Esencial/i);
        // On free tier, /q/demo-... portal must omit bank info & logo even if bankOptIn=true
        await updateDemoState(
          page,
          (db, bankOptIn) => {
            db.events[0].include_company_bank_details = bankOptIn;
            return db;
          },
          tc.bankOptIn
        );
        await page.goto(`${baseUrl}/q/demo-${state.events[0].id}`, { waitUntil: 'networkidle' });
        const portalText = await page.locator('body').innerText();
        assert.ok(!portalText.includes(bankMarker), `${tc.id}: Free tier must gate bank transfer card`);
        assert.equal(await page.locator('img[src^="data:image/"]').count(), 0, `${tc.id}: Free tier must gate custom logo`);
        return;
      }

      // 4. For essential / growth / scale: create project in target currency & tax regime
      const exchangeRate = tc.currency === 'UF' ? 41426.11 : tc.currency === 'USD' ? 1037.91 : 1;
      const ev = await createProjectViaUi(page, baseUrl, {
        name: `Proyecto ${tc.id}`,
        currency: tc.currency,
        exchangeRate,
        taxRegime: mapFormTaxRegime(tc.regime),
      });

      const isExempt = tc.regime === 'exento_mixto';
      const isBoleta = tc.regime === 'honorarios_15_25';
      await addApprovedItemsToDemoEvent(page, ev.id, [
        {
          servicio: `Partida ${tc.id} Principal`,
          detalle: tc.layout === 'narrative_schedule' ? 'Día 1 - Cronograma minuto a minuto' : 'Servicio profesional',
          costo: 500000,
          ganancia: 429500,
          cantidad: 1,
          tipo_doc_costo: isBoleta ? 'boleta' : 'factura',
          es_exento: isExempt,
          iva_incluido: !isExempt,
          approved: true,
        },
      ]);

      // Verify Chilean formatting in UI
      const uiText = await page.locator('body').innerText();
      assertChileanFormat(uiText, { currency: tc.currency });
      if (tc.currency === 'UF') assert.match(uiText, /UF\s*[\d.,]+/);
      if (tc.currency === 'USD') assert.match(uiText, /US\$\s*[\d.]+,\d{2}/);

      // Verify AI endpoint works for essential / growth / scale with uploaded quoteExamples
      if (tc.aiExamples === 'duo_examples') {
        const stateWithExamples = await readDemoState(page);
        const quoteExamples =
          stateWithExamples?.organization?.bank_info?.__saas_config?.quote_examples || [];
        assert.ok(
          quoteExamples.length >= 1,
          `${tc.id}: Missing saved quoteExamples before /api/ai/draft-assistant call`
        );
        const aiRes = await postAiEndpoint(
          baseUrl,
          '/api/ai/draft-assistant',
          {
            messages: [{ role: 'user', content: `Propuesta ${tc.rubro}` }],
            draftItems: [],
            quoteExamples,
          },
          { industry: tc.rubro, plan: tc.plan }
        );
        assert.equal(aiRes.status, 200, `${tc.id}: Expected 200 AI draft on ${tc.plan}, got ${aiRes.status}`);
        assert.ok(
          typeof aiRes.json?.reply === 'string' && aiRes.json.reply.length > 20,
          `${tc.id}: Expected non-empty AI reply when quoteExamples provided`
        );
        assert.match(
          JSON.stringify(aiRes.json),
          /Estimad|Datos del evento|Ficha t[eé]cnica|50%|Reserva/i,
          `${tc.id}: AI draft response did not reflect uploaded DUO quoteExamples style`
        );
      }

      // 5. Export PDF and assert plan logo gate + bank opt-in checkbox + layout behavior
      const { pdfInfo } = await exportClientQuotePdf(page, {
        expectBankCheckboxUncheckedByDefault: true,
        includeBankDetails: tc.bankOptIn,
        quoteLayout: tc.layout,
      });

      if (tc.layout === 'consolidated') {
        assert.ok(
          !pdfInfo.text.includes('500.000') && !pdfInfo.text.includes('429.500'),
          `${tc.id}: Consolidated PDF leaked internal item cost/margin`
        );
      } else if (tc.layout === 'multi_option') {
        assert.match(pdfInfo.text, /Sin descuento|Opci[oó]n/i, `${tc.id}: Multi-option PDF missing option comparison headers`);
      } else if (tc.layout === 'itemized') {
        assert.match(pdfInfo.text, /Unit\.?\s*Neto|Valor Unitario|P\. Unitario|Unitario/i, `${tc.id}: Itemized PDF missing unit price header`);
      } else if (tc.layout === 'narrative_schedule') {
        assert.match(pdfInfo.text, /Cronograma/i, `${tc.id}: Narrative schedule PDF missing Cronograma section`);
        assert.match(pdfInfo.text, /Resumen/i, `${tc.id}: Narrative schedule PDF missing Resumen section`);
      }

      if (tc.plan === 'essential') {
        assertPdfOmitsLogo(pdfInfo, tc.id);
      } else {
        assertPdfHasLogo(pdfInfo, tc.id);
      }

      if (tc.bankOptIn) {
        assertPdfHasBankDetails(pdfInfo, [bankMarker, accountMarker]);
      } else {
        assertPdfOmitsBankDetails(pdfInfo, [bankMarker, accountMarker]);
      }

      if (tc.plan === 'scale') {
        assert.ok(!/Generado con FIGURA ERP/i.test(pdfInfo.text), `${tc.id}: Scale white-label leaked FIGURA watermark`);
      }

      // 6. Verify /treasury F29 normalization in CLP & /q/[token] portal parity
      await page.goto(`${baseUrl}/treasury`, { waitUntil: 'networkidle' });
      const treasuryText = await page.locator('body').innerText();
      assert.match(treasuryText, /Flujo & F29|IVA/i);
      if (isBoleta) {
        assert.match(treasuryText, /Retenci[oó]n|15,25%|15,2%/i);
      }

      const portalPath = `/q/demo-${ev.id}`;
      await page.goto(`${baseUrl}${portalPath}`, { waitUntil: 'networkidle' });
      const portalText = await page.locator('body').innerText();
      if (tc.bankOptIn) {
        assert.ok(portalText.includes(bankMarker), `${tc.id}: Portal missing bank details when opt-in=true`);
      } else {
        assert.ok(!portalText.includes(bankMarker), `${tc.id}: Portal leaked bank details when opt-in=false`);
      }
    });
  },
}));

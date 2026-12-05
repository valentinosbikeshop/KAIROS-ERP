import assert from 'node:assert/strict';
import {
  enterDemo,
  updateDemoState,
  readDemoState,
  generateValidRut,
  demoHeaders,
  getSantiagoDateString,
} from './harness.mjs';
import { inspectDownloadedPdf } from './assertions.mjs';

/**
 * Navigates to /events/new and creates a project via the real UI form.
 * Returns the created event URL & ID.
 */
export async function createProjectViaUi(
  page,
  baseUrl,
  {
    name = 'Proyecto E2E',
    clientCompany = 'Cliente Prueba SpA',
    location = 'Santiago, Chile',
    eventDate = getSantiagoDateString(),
    currency = 'CLP',
    exchangeRate,
    taxRegime = 'afecto_iva',
    hasRetailSales = false,
    description = 'Propuesta comercial E2E',
  } = {}
) {
  await page.goto(`${baseUrl}/events/new`, { waitUntil: 'networkidle' });
  await page.locator('#name').fill(name);
  if (clientCompany) await page.locator('#client_company').fill(clientCompany);
  if (location) await page.locator('#location').fill(location);
  if (eventDate) await page.locator('#event_date').fill(eventDate);

  const currencySelect = page.locator('#currency');
  if ((await currencySelect.count()) > 0) {
    await currencySelect.selectOption(currency);
    await page.waitForTimeout(150);
  }
  if (exchangeRate !== undefined) {
    const rateInput = page.locator('#exchange_rate');
    if ((await rateInput.count()) > 0 && (await rateInput.isEnabled())) {
      await rateInput.fill(String(exchangeRate));
      await rateInput.blur();
    }
  }
  const taxSelect = page.locator('#tax_regime');
  if ((await taxSelect.count()) > 0) {
    await taxSelect.selectOption(taxRegime);
  }
  if (hasRetailSales) {
    const retailCb = page.locator('#has_retail_sales');
    if ((await retailCb.count()) > 0 && (await retailCb.isEnabled()) && !(await retailCb.isChecked())) {
      await retailCb.check();
    }
  }
  if (description) {
    await page.locator('#description').fill(description);
  }

  const submitBtn = page.locator('form button[type="submit"]').first();
  await submitBtn.click();
  await page.waitForURL(/\/events\/(?!new$|trash$)[^/]+$/, { timeout: 15000 });
  await page.waitForLoadState('networkidle').catch(() => {});
  const url = page.url();
  const id = url.split('/').pop();
  return { id, url };
}

/**
 * Adds a manual budget line item inside /events/[id] using the UI or opens "Borrador de Costos".
 * Note: for exact mathematical setups ($929.500 neto, $20.000 neto, multi-item DUO presets),
 * also supports seeding approved items into the active Demo event in browser localStorage.
 */
export async function addApprovedItemsToDemoEvent(page, eventId, items) {
  await updateDemoState(
    page,
    (db, { evId, newItems }) => {
      const orgId = db.organization?.id || 'd0000000-0000-4000-8000-000000000000';
      const now = new Date().toISOString();
      for (const it of newItems) {
        const qty = Number(it.cantidad ?? 1);
        const docType = it.tipo_doc_costo ?? 'factura';
        const costoInput = Number(it.costo ?? 0);
        const costoBruto =
          docType === 'factura' && !it.es_exento_compra && !it.costoIsBruto
            ? Math.round(costoInput * 1.19)
            : costoInput;
        const costoNeto = docType === 'factura' ? Math.round(costoBruto / 1.19) : costoBruto;
        const ganancia = Number(it.ganancia ?? 0);
        const netoUnit = costoNeto + ganancia;
        const ivaUnit = it.es_exento ? 0 : Math.round(netoUnit * 0.19);
        const totalUnit = netoUnit + ivaUnit;
        db.event_items.push({
          id: it.id || `item-${Math.random().toString(36).slice(2, 10)}`,
          organization_id: orgId,
          event_id: evId,
          servicio: it.servicio,
          detalle: it.detalle ?? null,
          tipo_evento: it.tipo_evento ?? 'Servicio',
          cantidad: qty,
          costo: costoBruto,
          ganancia,
          valor_neto: netoUnit,
          iva: ivaUnit,
          valor_total: totalUnit,
          margen: netoUnit > 0 ? Number(((ganancia / netoUnit) * 100).toFixed(2)) : 0,
          tipo_doc_costo: docType,
          approved: it.approved ?? true,
          parent_id: it.parent_id ?? null,
          es_insumo: Boolean(it.es_insumo),
          iva_incluido: it.iva_incluido ?? !it.es_exento,
          es_exento: Boolean(it.es_exento),
          is_pass_through: Boolean(it.is_pass_through),
          es_reembolsable: Boolean(it.es_reembolsable),
          created_at: now,
        });
      }
      return db;
    },
    { evId: eventId, newItems: items }
  );
  await page.reload({ waitUntil: 'networkidle' });
  const itemsTab = page.getByRole('tab', { name: /Presupuesto Oficial/i }).first();
  if ((await itemsTab.count()) > 0) {
    await itemsTab.click();
    await page.waitForTimeout(150);
  }
}

/**
 * Opens ClientQuotePdfDialog on /events/[id], optionally toggles checkboxes, clicks generate,
 * and returns parsed PDF inspection info via pdf-parse + XObject scanner.
 */
export async function exportClientQuotePdf(
  page,
  {
    includeBankDetails,
    expectBankCheckboxUncheckedByDefault = false,
    quoteLayout,
    seedOptionsFromItems = false,
    discountPct,
    unitColumnMode,
    itemDurations,
  } = {}
) {
  const openBtn = page
    .getByRole('button', {
      name: /Cotización Formal \(PDF\)|Cotización PDF|Generar Cotización PDF|PDF Cliente|Exportar PDF/i,
    })
    .first();
  await openBtn.waitFor({ state: 'visible', timeout: 8000 });
  await openBtn.click();

  const dialog = page.getByRole('dialog').last();
  await dialog.waitFor({ state: 'visible', timeout: 8000 });

  const bankCheckbox = dialog
    .locator('#pdf_include_company_bank_details')
    .or(dialog.getByLabel(/incluir.*bancari|incluir.*facturaci|datos bancarios/i))
    .first();

  const namedBankCount = await bankCheckbox.count();
  if (expectBankCheckboxUncheckedByDefault || typeof includeBankDetails === 'boolean') {
    assert.ok(
      namedBankCount > 0,
      'Could not find bank/company opt-in checkbox inside ClientQuotePdfDialog'
    );
  }
  if (namedBankCount > 0) {
    if (expectBankCheckboxUncheckedByDefault) {
      const checked = await bankCheckbox.isChecked();
      assert.equal(checked, false, 'Expected bank/company opt-in checkbox to be UNCHECKED by default');
    }
    if (typeof includeBankDetails === 'boolean') {
      if (includeBankDetails && !(await bankCheckbox.isChecked())) {
        await bankCheckbox.check();
      } else if (!includeBankDetails && (await bankCheckbox.isChecked())) {
        await bankCheckbox.uncheck();
      }
    }
  }

  if (quoteLayout !== undefined) {
    const layoutPatterns = {
      itemized: /^Desglose por ítem$/i,
      consolidated: /^Consolidado$/i,
      multi_option: /^Multi-opción c\/dcto$/i,
      narrative_schedule: /^Narrativo \+ Cronograma$/i,
    };
    const pattern = layoutPatterns[quoteLayout];
    assert.ok(pattern, `Unknown quoteLayout="${quoteLayout}"`);
    const cardBtn = dialog
      .locator('button')
      .filter({ has: page.locator('p', { hasText: pattern }) })
      .first();
    assert.ok(
      (await cardBtn.count()) > 0,
      `Missing layout button matching ${pattern} inside ClientQuotePdfDialog (requested layout="${quoteLayout}")`
    );
    await cardBtn.click();
    await page.waitForTimeout(100);
  }

  if (seedOptionsFromItems) {
    const seedBtn = dialog.getByRole('button', { name: /Cargar desde partidas/i }).first();
    if ((await seedBtn.count()) > 0) {
      await seedBtn.click();
      await page.waitForTimeout(100);
    }
  }

  if (typeof discountPct === 'number') {
    const discInput = dialog
      .locator('div')
      .filter({ hasText: /Descuento Promocional %/i })
      .locator('input')
      .first();
    if ((await discInput.count()) > 0) {
      await discInput.fill(String(discountPct));
      await discInput.blur();
      await page.waitForTimeout(100);
    }
  }

  if (unitColumnMode === 'duracion') {
    const toggleBtn = dialog.locator('button').filter({ hasText: /^Cantidad$/i }).first();
    if ((await toggleBtn.count()) > 0) {
      await toggleBtn.click();
      await page.waitForTimeout(100);
    }
  }

  if (Array.isArray(itemDurations)) {
    const durInputs = dialog.locator('input[placeholder="Ej: 2 hrs"]');
    const count = await durInputs.count();
    for (let i = 0; i < Math.min(count, itemDurations.length); i++) {
      if (itemDurations[i]) {
        await durInputs.nth(i).fill(String(itemDurations[i]));
      }
    }
  }

  const downloadPromise = page.waitForEvent('download', { timeout: 15000 });
  const generateBtn = dialog.getByRole('button', { name: /Generar y Descargar Cotización PDF/i });
  await generateBtn.waitFor({ state: 'visible', timeout: 5000 });
  await generateBtn.click();

  const download = await downloadPromise;
  const pdfInfo = await inspectDownloadedPdf(download);

  // Close dialog if still open
  await page.keyboard.press('Escape').catch(() => {});
  await page.waitForTimeout(200);

  return { download, pdfInfo, bankCheckboxCount: await bankCheckbox.count() };
}

/**
 * Clicks "Portal Cliente" on /events/[id] and returns the portal URL `/q/demo-...` or `/q/...`.
 */
export async function shareQuotePortal(page) {
  const shareBtn = page.getByTestId('share-quote-portal-btn');
  await shareBtn.waitFor({ state: 'visible', timeout: 8000 });
  await shareBtn.click();
  const portalLink = page.getByTestId('open-quote-portal-link');
  await portalLink.waitFor({ state: 'visible', timeout: 8000 });
  const href = await portalLink.getAttribute('href');
  assert.ok(href && href.includes('/q/'), `Expected /q/ link, got ${href}`);
  return href;
}

/**
 * Configures /account via UI (logo upload, company info, bank info) in Demo or real account.
 */
export async function fillAccountAdminForm(
  page,
  baseUrl,
  {
    logoFilePath,
    legalName = 'Productora de eventos DUO SpA',
    rut = generateValidRut(76123456),
    giro = 'Producción de Eventos Musicales',
    email = 'contacto@duoproducciones.cl',
    phone = '+56 9 8765 4321',
    banco = 'Banco de Chile',
    tipoCuenta = 'Cuenta Corriente',
    numeroCuenta = '00-123-45678-90',
    titular = 'Productora de eventos DUO SpA',
    bankEmail = 'pagos@duoproducciones.cl',
  } = {}
) {
  await page.goto(`${baseUrl}/account`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(300);

  if (logoFilePath) {
    const fileInput = page.locator('input[type="file"][accept*="image"], input[data-testid="account-logo-input"]').first();
    await fileInput.waitFor({ state: 'attached', timeout: 8000 });
    await fileInput.setInputFiles(logoFilePath);
    await page.waitForTimeout(250);
  }

  const fillFirst = async (selectors, value) => {
    for (const sel of selectors) {
      const loc = page.locator(sel).first();
      if ((await loc.count()) > 0 && (await loc.isVisible()) && (await loc.isEnabled())) {
        await loc.fill(value);
        return true;
      }
    }
    return false;
  };

  await fillFirst(['#acc_legal_name', '#legal_name', 'input[name="legal_name"]', 'input[placeholder*="Razón Social" i]'], legalName);
  await fillFirst(['#acc_rut', '#rut', 'input[name="rut"]', 'input[placeholder*="RUT" i]'], rut);
  await fillFirst(['#acc_subtitle', '#subtitle', '#giro', 'input[name="giro"]', 'input[placeholder*="Giro" i]'], giro);
  await fillFirst(['#acc_email', '#contact_email', 'input[name="contact_email"]', 'input[type="email"]'], email);
  await fillFirst(['#acc_phone', '#contact_phone', 'input[name="contact_phone"]'], phone);

  await fillFirst(['#acc_banco', '#banco', 'input[name="banco"]', 'input[placeholder*="Banco" i]'], banco);
  await fillFirst(['#acc_tipo_cuenta', '#tipo_cuenta', 'input[name="tipo_cuenta"]', 'select[name="tipo_cuenta"]'], tipoCuenta);
  await fillFirst(['#acc_numero_cuenta', '#numero_cuenta', 'input[name="numero_cuenta"]', 'input[placeholder*="Cuenta" i]'], numeroCuenta);
  await fillFirst(['#acc_titular', '#titular', 'input[name="titular"]', 'input[placeholder*="Titular" i]'], titular);
  await fillFirst(['#acc_bank_email', '#bank_email', 'input[name="bank_email"]'], bankEmail);

  const saveBtn = page.getByRole('button', { name: /Guardar Cambios|Guardar Datos|Guardar Perfil/i }).first();
  assert.ok((await saveBtn.count()) > 0, 'Missing save button on /account');
  await saveBtn.click();
  await page.waitForTimeout(400);
}

export async function postAiEndpoint(baseUrl, endpoint, payload, { industry = 'eventos_banqueteria', plan = 'growth', headers = {} } = {}) {
  const res = await fetch(`${baseUrl}${endpoint}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...demoHeaders({ industry, plan }),
      ...headers,
    },
    body: JSON.stringify(payload),
  });
  let json = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }
  return { status: res.status, ok: res.ok, json };
}

export async function initializeDemoWithPlan(page, baseUrl, industry, plan) {
  await enterDemo(page, baseUrl, { industry, plan, acceptCache: true, closeTour: true });
  const state = await readDemoState(page);
  assert.ok(state && state.organization, 'Demo state was not initialized in localStorage');
  return state;
}

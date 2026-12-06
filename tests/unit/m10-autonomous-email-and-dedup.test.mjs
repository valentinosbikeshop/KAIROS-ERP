import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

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

const MOCK_ADMIN_URL = 'test-mock-m10:supabase-admin';
const MOCK_NEXT_SERVER_URL = 'test-mock-m10:next-server';
const MOCK_AI_OPTIMIZER_URL = 'test-mock-m10:ai-optimizer';
const MOCK_FX_RATES_URL = 'test-mock-m10:fx-rates';
const MOCK_PDF_EXTRACT_URL = 'test-mock-m10:pdf-extract';
const MOCK_AUTH_CONTEXT_URL = 'test-mock-m10:auth-context';

globalThis.__m10State = {
  expenses: [],
  dteQueue: [],
  automationLogs: [],
  vendors: [],
  usingDatabaseTables: true,
  hqOrg: {
    id: 'hq-org-001',
    slug: 'figura-hq',
    name: 'FIGURA SpA',
    bank_info: {},
  },
};

function resetM10State() {
  globalThis.__m10State.expenses = [];
  globalThis.__m10State.dteQueue = [];
  globalThis.__m10State.automationLogs = [];
  globalThis.__m10State.vendors = [];
  globalThis.__m10State.usingDatabaseTables = true;
  globalThis.__m10State.hqOrg = {
    id: 'hq-org-001',
    slug: 'figura-hq',
    name: 'FIGURA SpA',
    bank_info: {},
  };
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === '@/lib/supabase/admin') {
      return { url: MOCK_ADMIN_URL, shortCircuit: true };
    }
    if (specifier === 'next/server') {
      return { url: MOCK_NEXT_SERVER_URL, shortCircuit: true };
    }
    if (specifier === '@/lib/ai-optimizer') {
      return { url: MOCK_AI_OPTIMIZER_URL, shortCircuit: true };
    }
    if (specifier === '@/lib/fx-rates') {
      return { url: MOCK_FX_RATES_URL, shortCircuit: true };
    }
    if (specifier === '@/lib/pdf-extract') {
      return { url: MOCK_PDF_EXTRACT_URL, shortCircuit: true };
    }
    if (specifier === '@/lib/auth-context') {
      return { url: MOCK_AUTH_CONTEXT_URL, shortCircuit: true };
    }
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
  load(url, context, nextLoad) {
    if (url === MOCK_NEXT_SERVER_URL) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          export class NextRequest {
            constructor(input, init = {}) {
              const parsed = new URL(typeof input === 'string' ? input : input.url);
              this.url = parsed.href;
              this.nextUrl = parsed;
              this.method = (init.method || 'GET').toUpperCase();
              this.headers = new Headers(init.headers || {});
              this._body = typeof init.body === 'string' ? init.body : '';
            }
            async text() {
              return this._body;
            }
            async json() {
              return JSON.parse(this._body || '{}');
            }
          }
          export const NextResponse = {
            json(data, init = {}) {
              return new Response(JSON.stringify(data), {
                status: init.status || 200,
                headers: { 'content-type': 'application/json', ...(init.headers || {}) },
              });
            },
          };
        `,
      };
    }

    if (url === MOCK_AI_OPTIMIZER_URL) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          export async function checkDistributedRateLimit() { return true; }
          export function extractClientIp() { return '127.0.0.1'; }
          export async function executeGeminiWithCascade() {
            return { ok: false, text: '', error: 'mock_no_ai' };
          }
        `,
      };
    }

    if (url === MOCK_FX_RATES_URL) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          export async function getDailyFxRates() {
            return { usdClp: 950, ufClp: 38000, source: 'mock' };
          }
        `,
      };
    }

    if (url === MOCK_PDF_EXTRACT_URL) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          export async function extractPdfTextSafe(buf) {
            return { text: Buffer.isBuffer(buf) ? buf.toString('utf8') : '' };
          }
        `,
      };
    }

    if (url === MOCK_AUTH_CONTEXT_URL) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          export async function getAuthenticatedContext() { return null; }
        `,
      };
    }

    if (url === MOCK_ADMIN_URL) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          function makeBuilder(table) {
            const state = globalThis.__m10State;
            const filters = [];
            const neqFilters = [];
            const ilikeFilters = [];
            let action = 'select';
            let payload = null;
            let limitCount = null;

            const applyFilters = (rows) => {
              return rows.filter((row) => {
                for (const [col, val] of filters) {
                  if (col === 'raw_metadata->>inbound_key') {
                    if ((row.raw_metadata?.inbound_key ?? null) !== val) return false;
                  } else if (row[col] !== val) {
                    return false;
                  }
                }
                for (const [col, val] of neqFilters) {
                  if (row[col] === val) return false;
                }
                for (const [col, pattern] of ilikeFilters) {
                  const needle = String(pattern).replace(/%/g, '').toLowerCase();
                  if (!String(row[col] || '').toLowerCase().includes(needle)) return false;
                }
                return true;
              });
            };

            const execute = () => {
              if (!state.usingDatabaseTables && table !== 'organizations') {
                return { data: null, error: { message: 'table_missing' } };
              }
              if (table === 'organizations') {
                if (action === 'update') {
                  Object.assign(state.hqOrg, payload);
                  return { data: [state.hqOrg], error: null };
                }
                const rows = applyFilters([state.hqOrg]);
                return { data: rows, error: null };
              }
              const storeName =
                table === 'saas_expenses'
                  ? 'expenses'
                  : table === 'saas_dte_queue'
                  ? 'dteQueue'
                  : table === 'saas_automation_logs'
                  ? 'automationLogs'
                  : table === 'saas_recurring_vendors'
                  ? 'vendors'
                  : null;
              if (!storeName) return { data: [], error: null };

              if (action === 'select') {
                let rows = applyFilters(state[storeName]);
                if (limitCount != null) rows = rows.slice(0, limitCount);
                return { data: rows, error: null };
              }
              if (action === 'insert') {
                const items = Array.isArray(payload) ? payload : [payload];
                state[storeName].push(...items);
                return { data: items, error: null };
              }
              if (action === 'upsert') {
                const items = Array.isArray(payload) ? payload : [payload];
                for (const item of items) {
                  const idx = state[storeName].findIndex((r) => r.id === item.id);
                  if (idx >= 0) state[storeName][idx] = { ...state[storeName][idx], ...item };
                  else state[storeName].push(item);
                }
                return { data: items, error: null };
              }
              if (action === 'delete') {
                const toDelete = new Set(applyFilters(state[storeName]).map((r) => r.id));
                state[storeName] = state[storeName].filter((r) => !toDelete.has(r.id));
                return { data: null, error: null };
              }
              return { data: [], error: null };
            };

            const builder = {
              select() { return builder; },
              insert(data) { action = 'insert'; payload = data; return builder; },
              upsert(data) { action = 'upsert'; payload = data; return builder; },
              update(data) { action = 'update'; payload = data; return builder; },
              delete() { action = 'delete'; return builder; },
              eq(col, val) { filters.push([col, val]); return builder; },
              neq(col, val) { neqFilters.push([col, val]); return builder; },
              ilike(col, pat) { ilikeFilters.push([col, pat]); return builder; },
              order() { return builder; },
              limit(n) { limitCount = n; return builder; },
              maybeSingle() {
                const res = execute();
                const first = Array.isArray(res.data) ? (res.data[0] || null) : res.data;
                return Promise.resolve({ data: first, error: res.error });
              },
              then(resolve, reject) {
                return Promise.resolve(execute()).then(resolve, reject);
              },
            };
            return builder;
          }

          export function createAdminClient() {
            return {
              from(table) {
                return makeBuilder(table);
              },
            };
          }

          export async function ensureFiguraHqOrganization() {
            return globalThis.__m10State.hqOrg;
          }

          export async function getAuthenticatedContext() {
            return null;
          }
        `,
      };
    }

    return nextLoad(url, context);
  },
});

const { parseChileanSiiXmlDte, sanitizeAccountingText } = await import(
  '@/lib/inbound-invoice-processor'
);
const { POST: inboundInvoicePost } = await import('@/app/api/webhooks/inbound-invoice/route');
const { deleteSaasExpense } = await import('@/lib/saas-hq-storage');

function readSource(relPath) {
  return fs.readFileSync(path.join(repoRoot, relPath), 'utf8');
}

test('M10.1 parseChileanSiiXmlDte extracts DTE 33 and DTE 34 exempt accurately', () => {
  const dte33Xml = `<?xml version="1.0" encoding="ISO-8859-1"?>
  <DTE version="1.0">
    <Documento ID="F1234T33">
      <Encabezado>
        <IdDoc>
          <TipoDTE>33</TipoDTE>
          <Folio>98765</Folio>
          <FchEmis>2026-11-18</FchEmis>
        </IdDoc>
        <Emisor>
          <RUTEmisor>76.197.434-3</RUTEmisor>
          <RznSoc>Khipu SpA</RznSoc>
        </Emisor>
        <Totales>
          <MntNeto>100000</MntNeto>
          <IVA>19000</IVA>
          <MntTotal>119000</MntTotal>
        </Totales>
      </Encabezado>
    </Documento>
  </DTE>`;

  const parsed33 = parseChileanSiiXmlDte(dte33Xml);
  assert.ok(parsed33, 'DTE 33 XML should parse');
  assert.equal(parsed33.taxTreatment, 'factura_afecta_cl');
  assert.equal(parsed33.amountIsGrossClp, true);
  assert.equal(parsed33.totalAmount, 119000);
  assert.equal(parsed33.rutOrTaxId, '76.197.434-3');
  assert.equal(parsed33.invoiceNumber, '98765');
  assert.equal(parsed33.periodYm, '2026-11');
  assert.equal(parsed33.currency, 'CLP');
  assert.equal(parsed33.isExactXmlMatch, true);

  const dte34Xml = `<?xml version="1.0" encoding="UTF-8"?>
  <DTE version="1.0">
    <Documento ID="F442T34">
      <Encabezado>
        <IdDoc>
          <TipoDTE>34</TipoDTE>
          <Folio>442</Folio>
          <FchEmis>2026-12-03</FchEmis>
        </IdDoc>
        <Emisor>
          <RUTEmisor>60.910.000-1</RUTEmisor>
          <RznSoc>Universidad de Chile - NIC Chile</RznSoc>
        </Emisor>
        <Totales>
          <MntExe>18900</MntExe>
          <MntTotal>18900</MntTotal>
        </Totales>
      </Encabezado>
    </Documento>
  </DTE>`;

  const parsed34 = parseChileanSiiXmlDte(dte34Xml);
  assert.ok(parsed34, 'DTE 34 exempt XML should parse');
  assert.equal(parsed34.taxTreatment, 'factura_exenta_cl');
  assert.equal(parsed34.amountIsGrossClp, true);
  assert.equal(parsed34.totalAmount, 18900);
  assert.equal(parsed34.rutOrTaxId, '60.910.000-1');
  assert.equal(parsed34.invoiceNumber, '442');
  assert.equal(parsed34.periodYm, '2026-12');
  assert.equal(parsed34.currency, 'CLP');
});

test('M10.2 sanitizeAccountingText neutralizes spreadsheet formula injection prefixes and control chars', () => {
  assert.equal(sanitizeAccountingText("=CMD|'/C calc'!A0"), "CMD|'/C calc'!A0");
  assert.equal(sanitizeAccountingText('+1+1'), '1+1');
  assert.equal(sanitizeAccountingText('-2+3'), '2+3');
  assert.equal(sanitizeAccountingText('@SUM(A1:A10)'), 'SUM(A1:A10)');
  assert.equal(sanitizeAccountingText('  \t\r=+-@Proveedor\x00\x07\x1F SpA\x7F  '), 'Proveedor  SpA');
  assert.equal(sanitizeAccountingText('  \t\r=+-@Proveedor\x00\x07\x1FSpA\x7F  '), 'Proveedor SpA');
});

test('M10.3 POST /api/webhooks/inbound-invoice enforces auth, noise filter, XML/PDF ingestion, messageId idempotency, and safe response', async () => {
  resetM10State();
  process.env.INBOUND_INVOICE_SECRET = 'm10-test-webhook-secret-999';

  // 1. Missing / wrong secret -> 401
  const noAuthReq = new Request('https://figura.cl/api/webhooks/inbound-invoice', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ from: 'billing@vercel.com', subject: 'Invoice', text: 'USD 20.00' }),
  });
  const noAuthRes = await inboundInvoicePost(noAuthReq);
  assert.equal(noAuthRes.status, 401);

  const wrongAuthReq = new Request('https://figura.cl/api/webhooks/inbound-invoice', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: 'Bearer wrong-secret',
    },
    body: JSON.stringify({ from: 'billing@vercel.com', subject: 'Invoice', text: 'USD 20.00' }),
  });
  const wrongAuthRes = await inboundInvoicePost(wrongAuthReq);
  assert.equal(wrongAuthRes.status, 401);

  // 2. Skips $0 marketing emails without inserting fake expenses
  const promoReq = new Request('https://figura.cl/api/webhooks/inbound-invoice', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-inbound-secret': 'm10-test-webhook-secret-999',
    },
    body: JSON.stringify({
      from: 'newsletter@marketing.example.com',
      subject: 'Novedades de producto',
      text: 'Descubre nuestras nuevas funcionalidades esta semana sin costo.',
      messageId: 'promo-msg-001',
    }),
  });
  const promoRes = await inboundInvoicePost(promoReq);
  assert.equal(promoRes.status, 200);
  const promoJson = await promoRes.json();
  assert.equal(promoJson.skipped, true);
  assert.equal(promoJson.reason, 'no_positive_amount_detected');
  assert.equal(globalThis.__m10State.expenses.length, 0);

  // 3. Processes SII XML attachment & enforces messageId idempotency
  const xmlPayload = `<DTE version="1.0"><Documento><Encabezado><IdDoc><TipoDTE>33</TipoDTE><Folio>7711</Folio><FchEmis>2026-12-05</FchEmis></IdDoc><Emisor><RUTEmisor>76.197.434-3</RUTEmisor><RznSoc>Khipu SpA</RznSoc></Emisor><Totales><MntNeto>50000</MntNeto><IVA>9500</IVA><MntTotal>59500</MntTotal></Totales></Encabezado></Documento></DTE>`;
  const xmlBody = JSON.stringify({
    data: {
      from: 'facturacion@khipu.com',
      subject: 'DTE 33 Folio 7711',
      messageId: 'msg-xml-7711',
      attachments: [
        {
          filename: 'dte-7711.xml',
          contentType: 'application/xml',
          contentBase64: Buffer.from(xmlPayload, 'utf8').toString('base64'),
        },
      ],
    },
  });

  const xmlReq1 = new Request('https://figura.cl/api/webhooks/inbound-invoice', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: 'Bearer m10-test-webhook-secret-999',
    },
    body: xmlBody,
  });
  const xmlRes1 = await inboundInvoicePost(xmlReq1);
  assert.equal(xmlRes1.status, 200);
  const xmlJson1 = await xmlRes1.json();
  assert.equal(xmlJson1.received, true);
  assert.equal(xmlJson1.reconciled, true);
  assert.equal(xmlJson1.currency, 'CLP');
  assert.equal(xmlJson1.amount, 59500);
  assert.equal(xmlJson1.periodYm, '2026-12');
  assert.equal(globalThis.__m10State.expenses.length, 1);

  // Minimal safe response check (must not leak internal org data)
  assert.equal('organization_id' in xmlJson1, false);
  assert.equal('bank_info' in xmlJson1, false);
  assert.equal('__saas_hq_ledger' in xmlJson1, false);

  // Retry with same messageId -> duplicate: true, still 1 expense
  const xmlReq2 = new Request('https://figura.cl/api/webhooks/inbound-invoice', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: 'Bearer m10-test-webhook-secret-999',
    },
    body: xmlBody,
  });
  const xmlRes2 = await inboundInvoicePost(xmlReq2);
  assert.equal(xmlRes2.status, 200);
  const xmlJson2 = await xmlRes2.json();
  assert.equal(xmlJson2.received, true);
  assert.equal(xmlJson2.duplicate, true);
  assert.equal(xmlJson2.expenseId, xmlJson1.expenseId);
  assert.equal(globalThis.__m10State.expenses.length, 1);

  // 4. Processes PDF/text invoice (Vercel USD)
  const pdfReq = new Request('https://figura.cl/api/webhooks/inbound-invoice', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-inbound-secret': 'm10-test-webhook-secret-999',
    },
    body: JSON.stringify({
      from: 'invoice@vercel.com',
      subject: 'Your Vercel Pro Invoice',
      messageId: 'msg-pdf-vercel-01',
      attachments: [
        {
          filename: 'vercel-invoice.pdf',
          contentType: 'application/pdf',
          contentBase64: Buffer.from('%PDF-1.4\nVercel Inc. Invoice #VC-2026-01 Total USD 20.00', 'utf8').toString('base64'),
        },
      ],
    }),
  });
  const pdfRes = await inboundInvoicePost(pdfReq);
  assert.equal(pdfRes.status, 200);
  const pdfJson = await pdfRes.json();
  assert.equal(pdfJson.reconciled, true);
  assert.equal(pdfJson.currency, 'USD');
  assert.equal(pdfJson.amount, 20);
  assert.equal(globalThis.__m10State.expenses.length, 2);
});

test('M10.4 deleteSaasExpense cleans up non-emitted saas_dte_queue DTE 46 items while preserving emitted items', async () => {
  resetM10State();

  globalThis.__m10State.expenses.push(
    { id: 'exp-pending', period_ym: '2026-12', provider_name: 'Vercel Pro' },
    { id: 'exp-emitted', period_ym: '2026-12', provider_name: 'Supabase Pro' }
  );
  globalThis.__m10State.dteQueue.push(
    {
      id: 'dte-1',
      expense_id: 'exp-pending',
      dte_type: 46,
      status: 'pending',
    },
    {
      id: 'dte-2',
      expense_id: 'exp-emitted',
      dte_type: 46,
      status: 'emitted',
    }
  );

  await deleteSaasExpense('exp-pending');
  assert.equal(
    globalThis.__m10State.dteQueue.some((d) => d.id === 'dte-1'),
    false,
    'non-emitted DTE 46 item must be removed when expense is deleted'
  );

  await deleteSaasExpense('exp-emitted');
  assert.equal(
    globalThis.__m10State.dteQueue.some((d) => d.id === 'dte-2'),
    true,
    'emitted DTE 46 item must be preserved when expense is deleted'
  );
});

test('M10.5 zero-repetition UI checks on saas-hq/page.tsx, governance/page.tsx, and plans-admin-tab.tsx', () => {
  const saasHqSrc = readSource('src/app/(dashboard)/saas-hq/page.tsx');
  assert.doesNotMatch(
    saasHqSrc,
    /<TabsList\b/,
    'saas-hq/page.tsx must NOT render <TabsList> duplicating Sidebar'
  );
  assert.match(
    saasHqSrc,
    /validateRutCL\(data\.hqOrganization\.rut\)/,
    'saas-hq/page.tsx must validate hqOrganization?.rut instead of hardcoding done: true on SpA constitution'
  );

  const govSrc = readSource('src/app/(dashboard)/governance/page.tsx');
  assert.match(
    govSrc,
    /if\s*\(\s*isSuperAdmin\s*&&\s*tabParam\s*===\s*'plans'\s*\)/,
    'governance/page.tsx must isolate tabParam === "plans" mode'
  );

  const plansSrc = readSource('src/components/governance/plans-admin-tab.tsx');
  assert.match(
    plansSrc,
    /!c\.is_demo\s*&&\s*c\.slug\s*!==\s*FIGURA_HQ_ORG_SLUG/,
    'plans-admin-tab.tsx must exclude is_demo and FIGURA_HQ_ORG_SLUG'
  );
});

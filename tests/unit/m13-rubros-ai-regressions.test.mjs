import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..', '..');

function readSource(relPath) {
  return fs.readFileSync(path.join(repoRoot, relPath), 'utf8');
}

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

const MOCK_ADMIN_URL = 'test-mock-m13:supabase-admin';
const MOCK_NEXT_SERVER_URL = 'test-mock-m13:next-server';
const MOCK_GENAI_URL = 'test-mock-m13:google-genai';
const MOCK_SAAS_STORAGE_URL = 'test-mock-m13:saas-storage';
const MOCK_UI_STUB_URL = 'test-mock-m13:ui-stub';

globalThis.__m13MockState = {
  quoteTokenRow: null,
  quoteItems: [],
  quoteItemsError: null,
  lastItemsSelect: null,
  orgRow: null,
  genaiHandler: null,
  advisorReplyCalls: [],
};

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === '@/lib/supabase/admin') {
      return { url: MOCK_ADMIN_URL, shortCircuit: true };
    }
    if (specifier === 'next/server') {
      return { url: MOCK_NEXT_SERVER_URL, shortCircuit: true };
    }
    if (specifier === '@google/genai') {
      return { url: MOCK_GENAI_URL, shortCircuit: true };
    }
    if (specifier === '@/lib/saas-storage') {
      return { url: MOCK_SAAS_STORAGE_URL, shortCircuit: true };
    }
    if (
      specifier === '@/components/ui/button' ||
      specifier === '@/components/ui/badge' ||
      specifier === 'lucide-react'
    ) {
      return { url: MOCK_UI_STUB_URL, shortCircuit: true };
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
    if (url.endsWith('.tsx')) {
      const filePath = fileURLToPath(url);
      const rawTsx = fs.readFileSync(filePath, 'utf8');
      const transpiled = ts.transpileModule(rawTsx, {
        fileName: filePath,
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
          jsx: ts.JsxEmit.ReactJSX,
          esModuleInterop: true,
        },
      });
      return {
        format: 'module',
        shortCircuit: true,
        source: transpiled.outputText,
      };
    }
    if (url === MOCK_NEXT_SERVER_URL) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          export class NextRequest {
            constructor(url, init = {}) {
              this.url = url;
              this.headers = new Headers(init.headers || {});
              this.cookies = { get: () => undefined };
              this.nextUrl = new URL(url);
            }
          }
          export const NextResponse = {
            json(body, init = {}) {
              return {
                status: init.status ?? 200,
                headers: new Headers(init.headers || {}),
                async json() { return body; },
              };
            },
          };
        `,
      };
    }
    if (url === MOCK_GENAI_URL) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          export const ThinkingLevel = {
            MINIMAL: 'MINIMAL',
            LOW: 'LOW',
            MEDIUM: 'MEDIUM',
            HIGH: 'HIGH',
          };
          export const MediaResolution = {
            MEDIA_RESOLUTION_LOW: 'MEDIA_RESOLUTION_LOW',
            MEDIA_RESOLUTION_MEDIUM: 'MEDIA_RESOLUTION_MEDIUM',
            MEDIA_RESOLUTION_HIGH: 'MEDIA_RESOLUTION_HIGH',
          };
          export const Type = {
            OBJECT: 'OBJECT',
            ARRAY: 'ARRAY',
            STRING: 'STRING',
            NUMBER: 'NUMBER',
            INTEGER: 'INTEGER',
            BOOLEAN: 'BOOLEAN',
          };
          export class GoogleGenAI {
            constructor(opts) {
              this.opts = opts;
              this.models = {
                generateContent: async (params) => {
                  const fn = globalThis.__m13MockState.genaiHandler;
                  if (typeof fn === 'function') {
                    return await fn(params);
                  }
                  return { text: 'OK', usageMetadata: {} };
                },
              };
            }
          }
        `,
      };
    }
    if (url === MOCK_SAAS_STORAGE_URL) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          import { DEFAULT_PLANS, DEFAULT_ADDONS } from '@/lib/entitlements';
          export async function fetchPlansAndAddonsServer() {
            return { plans: DEFAULT_PLANS, addons: DEFAULT_ADDONS };
          }
          export function hydrateOrganizationSaas(org) {
            return org;
          }
          export async function updateOrganizationSaasConfig() {
            return {};
          }
        `,
      };
    }
    if (url === MOCK_UI_STUB_URL) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          const Stub = () => null;
          export const Button = Stub;
          export const Badge = Stub;
          export const Pencil = Stub;
          export const Trash2 = Stub;
          export const ArrowUpDown = Stub;
          export const Users = Stub;
          export const Wrench = Stub;
          export const Utensils = Stub;
          export const Truck = Stub;
          export const Wine = Stub;
          export const Clapperboard = Stub;
          export const HardHat = Stub;
          export const ChefHat = Stub;
          export const Ruler = Stub;
          export const Wind = Stub;
          export const Scale = Stub;
          export const Plane = Stub;
        `,
      };
    }
    if (url === MOCK_ADMIN_URL) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          export async function ensureFiguraHqOrganization() {
            return null;
          }
          export async function getAuthenticatedContext() {
            return {
              user: { id: 'user-m13' },
              profile: { id: 'user-m13', organization_id: 'org-m13', role: 'owner', status: 'active' },
              organization: {
                id: 'org-m13',
                name: 'Empresa Test M13',
                slug: 'empresa-m13',
                is_active: true,
                is_demo: false,
                subscription_tier: 'growth',
                subscription_status: 'active',
                current_period_end: new Date(Date.now() + 30 * 86400 * 1000).toISOString(),
                ai_calls_used: 0,
                ai_calls_reset_at: new Date(Date.now() + 30 * 86400 * 1000).toISOString(),
                selected_modules: ['mod_ai_suite'],
              },
            };
          }
          export function createAdminClient() {
            return {
              rpc: async () => ({ data: true, error: null }),
              from(table) {
                let selectCols = null;
                const builder = {
                  select(cols) {
                    selectCols = cols;
                    if (table === 'event_items') {
                      globalThis.__m13MockState.lastItemsSelect = cols;
                    }
                    return builder;
                  },
                  insert: async () => ({ data: null, error: null }),
                  upsert: async () => ({ data: null, error: null }),
                  eq() { return builder; },
                  gte() { return builder; },
                  lt() { return builder; },
                  lte() { return builder; },
                  is() { return builder; },
                  order() { return builder; },
                  limit() { return builder; },
                  async single() {
                    if (table === 'organizations') {
                      return { data: globalThis.__m13MockState.orgRow, error: null };
                    }
                    return { data: null, error: null };
                  },
                  async maybeSingle() {
                    if (table === 'events') {
                      return { data: globalThis.__m13MockState.quoteTokenRow, error: null };
                    }
                    return { data: null, error: null };
                  },
                  then(onFulfilled, onRejected) {
                    const res = table === 'event_items'
                      ? {
                          data: globalThis.__m13MockState.quoteItemsError ? null : globalThis.__m13MockState.quoteItems,
                          error: globalThis.__m13MockState.quoteItemsError,
                        }
                      : { data: [], error: null };
                    return Promise.resolve(res).then(onFulfilled, onRejected);
                  },
                };
                return builder;
              },
            };
          }
        `,
      };
    }
    return nextLoad(url, context);
  },
});

const publicQuoteRouteMod = await import('../../src/app/api/quotes/public/[token]/route.ts');
const aiOptimizerMod = await import('../../src/lib/ai-optimizer.ts');
const financialAdvisorMod = await import('../../src/app/api/ai/financial-advisor/route.ts');
const parseFileMod = await import('../../src/app/api/parse-file/route.ts');
const costsColumnsMod = await import('../../src/components/costs/columns.tsx');
const verticalModulesMod = await import('../../src/lib/vertical-modules.ts');
const spreadsheetIoMod = await import('../../src/lib/spreadsheet-io.ts');
const e2eFixturesMod = await import('../e2e/lib/fixtures.mjs');
const e2eAssertionsMod = await import('../e2e/lib/assertions.mjs');

test('M13.1 GET /api/quotes/public/[token] omits tiempo_detalle, returns real items/totals, and surfaces DB errors', async () => {
  globalThis.__m13MockState.orgRow = {
    id: 'org-m13',
    name: 'Maestranza Norte SpA',
    slug: 'maestranza-norte',
    is_demo: false,
    is_exempt: false,
    subscription_tier: 'growth',
    subscription_status: 'active',
    selected_modules: ['mod_pdf_quotes'],
    tax_regime: 'afecto_iva',
  };
  globalThis.__m13MockState.quoteTokenRow = {
    id: 'ev-m13-1',
    organization_id: 'org-m13',
    name: 'Rack Industrial 12 un.',
    client_company: 'Bodegas Chile',
    location: 'Pudahuel',
    event_date: '2026-12-20',
    description: 'Fabricación e instalación',
    status: 'planning',
    quote_status: 'sent',
    currency: 'CLP',
    exchange_rate: 1,
    payment_terms: '50% al aprobar',
    tax_regime: 'afecto_iva',
    include_company_bank_details: false,
    quote_metadata: null,
  };
  globalThis.__m13MockState.quoteItems = [
    {
      id: 'item-1',
      servicio: 'Estructura Acero 40x40',
      detalle: '12 módulos pintados al horno',
      tipo_evento: 'Fabricación',
      cantidad: 2,
      costo: 100000,
      ganancia: 50000,
      valor_neto: 134034,
      iva: 25466,
      valor_total: 159500,
      tipo_doc_costo: 'factura',
      iva_incluido: true,
      es_insumo: false,
    },
  ];
  globalThis.__m13MockState.quoteItemsError = null;

  const okRes = await publicQuoteRouteMod.GET(
    { headers: new Headers({ 'x-forwarded-for': '203.0.113.1' }) },
    { params: Promise.resolve({ token: 'tok-valid-123456' }) }
  );
  assert.equal(okRes.status, 200);
  const okJson = await okRes.json();
  assert.equal(
    String(globalThis.__m13MockState.lastItemsSelect || '').includes('tiempo_detalle'),
    false,
    'event_items select must NOT include non-existent tiempo_detalle'
  );
  assert.equal(okJson.items.length, 1);
  assert.ok(okJson.totals.valorTotal > 0, 'Expected non-zero portal total');
  assert.equal('costo' in okJson.items[0], false, 'Public portal must never leak costo');
  assert.equal('ganancia' in okJson.items[0], false, 'Public portal must never leak ganancia');

  // Simulate DB error on event_items: must return 500 rather than silently returning items: []
  globalThis.__m13MockState.quoteItemsError = { code: 'XX000', message: 'unexpected db failure' };
  const errRes = await publicQuoteRouteMod.GET(
    { headers: new Headers({ 'x-forwarded-for': '203.0.113.2' }) },
    { params: Promise.resolve({ token: 'tok-valid-123456' }) }
  );
  assert.equal(errRes.status, 500);
  globalThis.__m13MockState.quoteItemsError = null;
});

test('M13.2 AI Engine cascade eliminates invalid 3.8-flash, prioritizes flash-lite/4-hydrogen, enforces per-model timeout fallback, and keeps financial_advisor at LOW/2048', async () => {
  const { AI_ENGINE_PROFILES, executeGeminiWithCascade } = aiOptimizerMod;

  for (const task of ['ocr', 'draft_edit', 'draft_document', 'suggest_costs', 'optimize_margins', 'financial_advisor', 'support_agent']) {
    const models = AI_ENGINE_PROFILES[task].models;
    const idx38 = models.indexOf('gemini-3.8-flash');
    const idxLite = models.indexOf('gemini-3.5-flash-lite');
    const idxHyd = models.indexOf('gemini-4-hydrogen');
    assert.equal(idx38, -1, `${task} must not include non-existent gemini-3.8-flash`);
    assert.ok(idxLite >= 0 && idxHyd >= 0, `${task} must include flash-lite and 4-hydrogen`);
    assert.equal(models.length, 3, `${task} must keep 3-tier resilient cascade`);
  }

  assert.equal(AI_ENGINE_PROFILES.financial_advisor.thinkingLevel, 'LOW');
  assert.equal(AI_ENGINE_PROFILES.financial_advisor.maxOutputTokens, 2048);

  // Test executeGeminiWithCascade fast timeout fallback when first model hangs
  process.env.GEMINI_API_KEY = 'test-key-m13';
  const attemptedModels = [];
  globalThis.__m13MockState.genaiHandler = async ({ model, config }) => {
    attemptedModels.push({ model, hasSignal: Boolean(config?.abortSignal) });
    if (model === 'gemini-3.5-flash-lite') {
      // Simulate hung model forever
      return await new Promise(() => {});
    }
    return {
      text: '{"suggestions":[]}',
      usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5, thoughtsTokenCount: 0 },
    };
  };

  const t0 = Date.now();
  const result = await executeGeminiWithCascade({
    task: 'suggest_costs',
    routeLabel: 'unit-timeout-test',
    contents: [{ role: 'user', parts: [{ text: 'test' }] }],
    timeoutMs: 45,
  });
  const elapsedMs = Date.now() - t0;

  assert.equal(result.modelUsed, 'gemini-4-hydrogen');
  assert.ok(elapsedMs < 1500, `Hung model must fall back immediately after timeout (took ${elapsedMs}ms)`);
  assert.equal(attemptedModels.length, 2, 'Hung model should fall back after 1 timeout without retrying');
  assert.equal(attemptedModels[0].hasSignal, true);

  // Test financial-advisor route uses LOW thinkingLevel and 2048 maxOutputTokens even with deep-audit keywords
  const capturedConfigs = [];
  globalThis.__m13MockState.genaiHandler = async ({ model, config }) => {
    capturedConfigs.push({ model, config });
    return {
      text: '• Diagnóstico CFO OK',
      usageMetadata: { promptTokenCount: 20, candidatesTokenCount: 15, thoughtsTokenCount: 10 },
    };
  };

  const advisorRes = await financialAdvisorMod.POST({
    headers: new Headers({ 'x-forwarded-for': '203.0.113.5' }),
    cookies: { get: () => undefined },
    async json() {
      return {
        messages: [{ role: 'user', content: 'Haz una auditoría exhaustiva F29 IVA y rentabilidad margen' }],
        eventData: { name: 'Evento Test', status: 'approved' },
        approvedItems: [],
      };
    },
  });
  assert.equal(advisorRes.status, 200);
  assert.equal(capturedConfigs.length, 1);
  assert.equal(capturedConfigs[0].config.thinkingConfig.thinkingLevel, 'LOW');
  assert.equal(capturedConfigs[0].config.maxOutputTokens, 2048);
  delete process.env.GEMINI_API_KEY;
});

test('M13.3 POST /api/parse-file returns HTTP 413 (never 500) on req.formData() >10MB body-size errors', async () => {
  const oversizedFormErrReq = {
    headers: new Headers({
      'content-type': 'multipart/form-data; boundary=----Boundary',
      'content-length': String(10.5 * 1024 * 1024),
      'x-forwarded-for': '203.0.113.9',
    }),
    cookies: { get: () => undefined },
    async formData() {
      throw new TypeError('Failed to parse body as FormData.');
    },
  };

  const res413 = await parseFileMod.POST(oversizedFormErrReq);
  assert.equal(res413.status, 413);
  const body413 = await res413.json();
  assert.match(body413.error, /10\s*MB|tamaño máximo/i);

  const badTypeReq = {
    headers: new Headers({
      'content-type': 'application/json',
      'content-length': '64',
      'x-forwarded-for': '203.0.113.10',
    }),
    cookies: { get: () => undefined },
    async formData() {
      throw new TypeError('Content-Type was not multipart/form-data');
    },
  };
  const res400 = await parseFileMod.POST(badTypeReq);
  assert.equal(res400.status, 400);
});

test('M13.4 ai-suggestions-grid.tsx includes organization_id, respects tax regime, and computes ganancia on consolidated ADD_ITEMS', () => {
  const src = readSource('src/components/events/ai-suggestions-grid.tsx');
  assert.match(src, /const effectiveOrgId =[\s\S]*organization\?\.id/);
  assert.match(src, /const resolveIvaIncluido = \(candidate\?: boolean\) =>\s*isExemptByRegime \? false : candidate !== false/);

  // Verify handleAssistantActions consolidated ADD_ITEMS sets organization_id, parentIvaIncluido, and parentUnitGanancia
  const addItemsBlock = src.slice(src.indexOf("action.type === 'ADD_ITEMS'"), src.indexOf("action.type === 'DELETE_ITEMS'"));
  assert.match(addItemsBlock, /organization_id:\s*effectiveOrgId/);
  assert.match(addItemsBlock, /ganancia:\s*parentUnitGanancia/);
  assert.match(addItemsBlock, /iva_incluido:\s*parentIvaIncluido/);
  assert.doesNotMatch(addItemsBlock, /iva_incluido:\s*true/);
});

test('M13.5 Costs RBAC hides Costo Compra / ganancia / StrategicPricingDialog when !view_costs_margins and /costs exposes Excel IO', () => {
  const hiddenCols = costsColumnsMod.getColumns(() => {}, () => {}, true, {
    hideMargins: true,
    canEdit: true,
  });
  const hiddenKeys = hiddenCols.map((c) => c.accessorKey || c.id);
  assert.equal(hiddenKeys.includes('costo'), false, 'hideMargins must hide Costo Compra column');
  assert.equal(hiddenKeys.includes('ganancia'), false, 'hideMargins must hide Ganancia column');
  assert.equal(hiddenKeys.includes('iva_credito'), false, 'hideMargins must hide IVA Crédito column');
  assert.equal(hiddenKeys.includes('balance_f29'), false, 'hideMargins must hide IVA F29 column');
  assert.equal(hiddenKeys.includes('valor_total'), true, 'Total Cliente column remains visible');

  const visibleCols = costsColumnsMod.getColumns(() => {}, () => {}, true, {
    hideMargins: false,
    canEdit: true,
  });
  const visibleKeys = visibleCols.map((c) => c.accessorKey || c.id);
  assert.equal(visibleKeys.includes('costo'), true);
  assert.equal(visibleKeys.includes('ganancia'), true);

  const costsPageSrc = readSource('src/app/(dashboard)/costs/page.tsx');
  assert.match(costsPageSrc, /canViewCostsMargins\s*=\s*can\(profile,\s*'view_costs_margins',\s*entitlements\)/);
  assert.match(costsPageSrc, /canUseMassPricing\s*=[\s\S]*canViewCostsMargins/);
  assert.match(costsPageSrc, /@\/lib\/spreadsheet-io/);
  assert.match(costsPageSrc, /Exportar Excel/);
  assert.match(costsPageSrc, /Importar Excel/);

  const formDialogSrc = readSource('src/components/costs/cost-form-dialog.tsx');
  assert.match(formDialogSrc, /canViewCostsMargins\s*=\s*can\(profile,\s*'view_costs_margins',\s*entitlements\)/);
  assert.match(formDialogSrc, /canViewCostsMargins\s*\?\s*\(\s*<div className="grid grid-cols-2 sm:grid-cols-4 gap-3">/);

  const strategicSrc = readSource('src/components/costs/strategic-pricing-dialog.tsx');
  assert.match(strategicSrc, /canViewCostsMargins\s*=\s*can\(profile,\s*'view_costs_margins',\s*entitlements\)/);
  assert.match(strategicSrc, /if\s*\(!canViewCostsMargins\)/);
});

test('M13.6 Vertical workspaces hydrate/upsert vertical_workspaces.state_json with bank_info fallback and Maestranza scales by unidadesFabricar', async () => {
  const { readHydratedVerticalState, readVerticalWorkspaceRow } = verticalModulesMod;

  const mockSupabase = {
    from(table) {
      assert.equal(table, 'vertical_workspaces');
      return {
        select(cols) {
          assert.match(cols, /state_json/);
          return this;
        },
        eq() { return this; },
        async maybeSingle() {
          return {
            data: {
              state_json: {
                codigoOt: 'OT-DB-STATE-JSON',
                unidadesFabricar: 24,
                updatedAt: '2026-12-07T10:00:00.000Z',
              },
              updated_at: '2026-12-07T10:00:00.000Z',
            },
            error: null,
          };
        },
      };
    },
  };

  const row = await readVerticalWorkspaceRow(mockSupabase, 'org-1', 'maestranza_muebles');
  assert.equal(row?.state_json?.codigoOt, 'OT-DB-STATE-JSON');

  const hydratedFromTable = readHydratedVerticalState('maestranza_muebles', {
    isDemo: false,
    verticalWorkspaceRow: row,
    organization: {
      id: 'org-1',
      bank_info: {
        __vertical_workspace: {
          maestranza_muebles: {
            codigoOt: 'OT-OLD-BANK-INFO',
            unidadesFabricar: 6,
            updatedAt: '2026-12-06T10:00:00.000Z',
          },
        },
      },
    },
  });
  assert.equal(hydratedFromTable.codigoOt, 'OT-DB-STATE-JSON');
  assert.equal(hydratedFromTable.unidadesFabricar, 24);

  const hydratedFallback = readHydratedVerticalState('maestranza_muebles', {
    isDemo: false,
    verticalWorkspaceRow: null,
    organization: {
      id: 'org-1',
      bank_info: {
        __vertical_workspace: {
          maestranza_muebles: {
            codigoOt: 'OT-FALLBACK-BANK',
            unidadesFabricar: 18,
          },
        },
      },
    },
  });
  assert.equal(hydratedFallback.codigoOt, 'OT-FALLBACK-BANK');
  assert.equal(hydratedFallback.unidadesFabricar, 18);

  const hookSrc = readSource('src/components/verticals/use-vertical-workspace.ts');
  assert.match(hookSrc, /state_json:\s*nextState/);
  assert.doesNotMatch(hookSrc, /\bstate:\s*nextState\b/);
  assert.match(hookSrc, /readVerticalWorkspaceRow/);

  const maestranzaSrc = readSource('src/components/verticals/modules/maestranza-taller-module.tsx');
  assert.match(maestranzaSrc, /const unidades = Math\.max\(1,\s*Math\.round\(state\.unidadesFabricar \|\| 1\)\)/);
  assert.match(maestranzaSrc, /consumoTotal\s*=\s*consumoUnit\s*\*\s*unidades/);
  assert.match(maestranzaSrc, /superficiePinturaHornoM2 \|\| 0\)\s*\*\s*unidades/);
  assert.match(maestranzaSrc, /horasTallerMaestro \|\| 0\)\s*\*\s*unidades/);
  assert.match(maestranzaSrc, /horasInstalacionTerreno \|\| 0\)\s*\*\s*unidades/);
});

test('M13.7 Role guards, header tour suppression, and E2E fflate/unpdf harness work cleanly', async () => {
  const billingSrc = readSource('src/app/(dashboard)/billing/page.tsx');
  assert.match(billingSrc, /new AbortController\(\)/);
  assert.match(billingSrc, /canManageBilling/);
  assert.match(billingSrc, /Acceso restringido por rol/);

  const treasurySrc = readSource('src/app/(dashboard)/treasury/page.tsx');
  assert.match(treasurySrc, /treasuryLockedByRole/);
  assert.match(treasurySrc, /Acceso restringido por rol/);

  const analyticsSrc = readSource('src/app/(dashboard)/analytics/page.tsx');
  assert.match(analyticsSrc, /analyticsLockedByRole/);
  assert.match(analyticsSrc, /if\s*\(analyticsLocked\)\s*\{\s*setLoading\(false\);\s*return;\s*\}/);
  assert.match(analyticsSrc, /Acceso restringido por rol/);

  const eventsSrc = readSource('src/app/(dashboard)/events/page.tsx');
  assert.match(eventsSrc, /canCreateOrEditQuotes\s*=\s*isDuoExempt \|\| can\(profile,\s*'create_edit_quotes',\s*entitlements\)/);
  assert.match(eventsSrc, /onDelete=\{canCreateOrEditQuotes \? handleDeleteToTrash : undefined\}/);
  assert.match(eventsSrc, /onDuplicate=\{canCreateOrEditQuotes \? handleDuplicate : undefined\}/);

  const newEventSrc = readSource('src/app/(dashboard)/events/new/page.tsx');
  assert.match(newEventSrc, /isReadOnlyRole/);
  assert.match(newEventSrc, /disabled=\{creationBlocked \|\| isReadOnlyRole\}/);

  const especialidadSrc = readSource('src/app/(dashboard)/especialidad/page.tsx');
  assert.match(especialidadSrc, /create_edit_quotes/);
  assert.match(especialidadSrc, /<fieldset[\s\S]*?disabled/);

  const headerSrc = readSource('src/components/layout/header.tsx');
  assert.match(headerSrc, /pathname\.startsWith\('\/governance'\)/);
  assert.match(headerSrc, /pathname\.startsWith\('\/security'\)/);
  assert.match(headerSrc, /!isDemo && !isGuideSuppressed/);

  // Verify E2E fixtures & assertions execute with fflate + unpdf (zero xlsx / pdf-parse)
  const fixturesSrc = readSource('tests/e2e/lib/fixtures.mjs');
  const assertionsSrc = readSource('tests/e2e/lib/assertions.mjs');
  assert.doesNotMatch(fixturesSrc, /require\(['"]xlsx['"]\)/);
  assert.doesNotMatch(assertionsSrc, /require\(['"]xlsx['"]\)/);
  assert.doesNotMatch(assertionsSrc, /require\(['"]pdf-parse['"]\)/);

  const xlsxBuf = e2eFixturesMod.makeDuoIluminacionXlsxBuffer();
  const parsedXlsx = await e2eAssertionsMod.inspectDownloadedXlsx(xlsxBuf);
  assert.deepEqual(parsedXlsx.sheetNames, ['Iluminacion DUO']);
  assert.equal(parsedXlsx.allRows.length, 5);
  assert.equal(parsedXlsx.allRows[1][0], 'Foco PAR LED RGBWA');

  const matrixFromAppIo = await spreadsheetIoMod.parseSpreadsheetArrayBufferToMatrix(xlsxBuf, false);
  assert.equal(matrixFromAppIo.length, 5);
  assert.equal(matrixFromAppIo[4][4], '535500');

  const pdfBuf = e2eFixturesMod.makeDuoGenderRevealPdfBuffer();
  const parsedPdf = await e2eAssertionsMod.inspectDownloadedPdf(pdfBuf);
  assert.equal(parsedPdf.numPages, 1);
  assert.match(parsedPdf.text, /Gender Reveal/);
});

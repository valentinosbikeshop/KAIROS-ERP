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

const MOCK_ADMIN_URL = 'test-mock-m3:supabase-admin';
const MOCK_NEXT_SERVER_URL = 'test-mock-m3:next-server';
const MOCK_PDF_PARSE_URL = 'test-mock-m3:pdf-extract';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === '@/lib/supabase/admin') {
      return { url: MOCK_ADMIN_URL, shortCircuit: true };
    }
    if (specifier === 'next/server') {
      return { url: MOCK_NEXT_SERVER_URL, shortCircuit: true };
    }
    if (specifier === '@/lib/pdf-extract' && !context.parentURL?.includes('real_pdf_parse=1')) {
      return { url: MOCK_PDF_PARSE_URL, shortCircuit: true };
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
      const qIdx = specifier.indexOf('?');
      const cleanSpecifier = qIdx === -1 ? specifier : specifier.slice(0, qIdx);
      const querySuffix = qIdx === -1 ? '' : specifier.slice(qIdx);
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      const target = path.resolve(parentDir, cleanSpecifier);
      const resolved = tryResolveFile(target);
      if (resolved) {
        return { url: `${resolved}${querySuffix}`, shortCircuit: true };
      }
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url === MOCK_PDF_PARSE_URL) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          export async function extractPdfTextSafe(buf) {
            const nodeBuf = Buffer.isBuffer(buf) ? buf : Buffer.from(buf);
            if (!nodeBuf.includes(Buffer.from('%%EOF'))) {
              throw new Error('Invalid PDF structure: missing %%EOF');
            }
            return { text: nodeBuf.toString('utf8'), numpages: 1 };
          }
        `,
      };
    }
    if (url === MOCK_NEXT_SERVER_URL) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          export class NextRequest {}
          export const NextResponse = {
            json(body, init = {}) {
              return { status: init.status ?? 200, async json() { return body; } };
            },
          };
        `,
      };
    }
    if (url === MOCK_ADMIN_URL) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          function makeQuery(table) {
            const state = {
              table,
              op: 'select',
              payload: null,
              filters: [],
            };
            const exec = async () => {
              const db = globalThis.__m3TestDb;
              const rows = db[table] || [];
              const match = (row) => state.filters.every(([k, op, v]) => {
                if (op === 'eq') return row[k] === v;
                if (op === 'is') return row[k] === v || (v === null && row[k] === undefined);
                return true;
              });

              if (state.op === 'select') {
                return { data: rows.filter(match), error: null };
              }
              if (state.op === 'insert') {
                const inserted = {
                  id: state.payload.id || 'row-' + (rows.length + 1),
                  created_at: new Date().toISOString(),
                  ...state.payload,
                };
                rows.push(inserted);
                return { data: inserted, error: null };
              }
              if (state.op === 'update') {
                const updated = [];
                for (let i = 0; i < rows.length; i++) {
                  if (match(rows[i])) {
                    rows[i] = { ...rows[i], ...state.payload };
                    updated.push(rows[i]);
                  }
                }
                return { data: updated, error: null };
              }
              return { data: [], error: null };
            };

            const builder = {
              select() { return builder; },
              insert(payload) { state.op = 'insert'; state.payload = payload; return builder; },
              update(payload) { state.op = 'update'; state.payload = payload; return builder; },
              upsert(payload) { state.op = 'upsert'; state.payload = payload; return builder; },
              eq(col, val) { state.filters.push([col, 'eq', val]); return builder; },
              is(col, val) { state.filters.push([col, 'is', val]); return builder; },
              neq() { return builder; },
              order() { return builder; },
              async single() {
                const res = await exec();
                const row = Array.isArray(res.data) ? res.data[0] ?? null : res.data;
                return { data: row, error: res.error };
              },
              async maybeSingle() {
                const res = await exec();
                const row = Array.isArray(res.data) ? res.data[0] ?? null : res.data;
                return { data: row, error: res.error };
              },
              then(onFulfilled, onRejected) {
                return exec().then(onFulfilled, onRejected);
              },
            };
            return builder;
          }

          export function createAdminClient() {
            return {
              from(table) {
                return makeQuery(table);
              },
              async rpc() {
                return { data: null, error: null };
              },
            };
          }

          export async function getAuthenticatedContext() {
            const db = globalThis.__m3TestDb;
            return db.authContext;
          }

          export async function ensureFiguraHqOrganization() {
            return null;
          }
        `,
      };
    }
    return nextLoad(url, context);
  },
});

const entitlementsMod = await import('../../src/lib/entitlements.ts');
const pdfLogoMod = await import('../../src/lib/pdf-logo.ts');
const quoteStyleMod = await import('../../src/lib/quote-style.ts');
const aiOptimizerMod = await import('../../src/lib/ai-optimizer.ts');
const companiesRouteMod = await import('../../src/app/api/admin/companies/route.ts');
const quoteExamplesRouteMod = await import('../../src/app/api/admin/quote-examples/route.ts');
const parseFileRouteMod = await import('../../src/app/api/parse-file/route.ts');
const suggestCostsRouteMod = await import('../../src/app/api/ai/suggest-costs/route.ts');
const draftAssistantRouteMod = await import('../../src/app/api/ai/draft-assistant/route.ts');
const financialAdvisorRouteMod = await import('../../src/app/api/ai/financial-advisor/route.ts');
const publicQuoteRouteMod = await import('../../src/app/api/quotes/public/[token]/route.ts');
const fileValidationMod = await import('../../src/lib/file-validation.ts');

const { DEFAULT_PLANS, DEFAULT_ADDONS, resolveOrgEntitlements } = entitlementsMod;
const {
  canRenderOrgLogo,
  computeContainedLogoBox,
  isSafeLogoDisplayUrl,
  isValidImageDataUrl,
  resolvePdfLogoDataUrl,
} = pdfLogoMod;
const { validateSpreadsheetMagicBytes } = fileValidationMod;
const {
  extractQuoteStyleDeterministic,
  mergeQuoteStyleProfiles,
  buildQuoteStylePromptContext,
} = quoteStyleMod;
const { guardAiEndpoint, isGeminiUnavailableError } = aiOptimizerMod;

function makeOrg(overrides = {}) {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Productora Ejemplo SpA',
    slug: 'productora-ejemplo',
    invite_code: 'EJEMPLO-2026',
    legal_name: 'Productora Ejemplo SpA',
    rut: '76.123.456-7',
    subtitle: 'PRODUCCIÓN INTEGRAL DE EVENTOS',
    location: 'Santiago, Chile',
    contact_email: 'hola@ejemplo.cl',
    contact_phone: '+56 9 9999 0000',
    logo_url: 'data:image/png;base64,iVBORw0KGgo=',
    bank_info: {
      banco: 'Banco de Chile',
      tipo_cuenta: 'Cuenta Corriente',
      numero_cuenta: '00-123-456-7',
      titular: 'Productora Ejemplo SpA',
      rut: '76.123.456-7',
      email: 'pagos@ejemplo.cl',
    },
    is_demo: false,
    is_active: true,
    max_demo_events: 10,
    max_demo_costs: 25,
    created_at: '2026-11-28T00:00:00.000Z',
    subscription_tier: 'growth',
    subscription_status: 'active',
    current_period_end: new Date(Date.now() + 30 * 86_400_000).toISOString(),
    selected_modules: [],
    ...overrides,
  };
}

function makeReq({
  body = null,
  formData = null,
  cookies = {},
  headers = {},
  searchParams = {},
} = {}) {
  const hdrs = new Headers(headers);
  if (body && !hdrs.has('content-type')) {
    hdrs.set('content-type', 'application/json');
  }
  const sp = new URLSearchParams(searchParams);
  return {
    headers: hdrs,
    cookies: {
      get(name) {
        return cookies[name] ? { value: cookies[name] } : undefined;
      },
      getAll() {
        return Object.entries(cookies).map(([name, value]) => ({ name, value }));
      },
    },
    nextUrl: {
      searchParams: sp,
    },
    async json() {
      return body;
    },
    async formData() {
      return formData;
    },
  };
}

test('canRenderOrgLogo y computeContainedLogoBox respetan plan y aspect ratio', () => {
  const demoFree = resolveOrgEntitlements(makeOrg({ is_demo: true, subscription_tier: 'free' }));
  const demoEssential = resolveOrgEntitlements(makeOrg({ is_demo: true, subscription_tier: 'essential' }));
  const demoGrowth = resolveOrgEntitlements(makeOrg({ is_demo: true, subscription_tier: 'growth' }));
  const demoScale = resolveOrgEntitlements(makeOrg({ is_demo: true, subscription_tier: 'scale' }));
  const prodFree = resolveOrgEntitlements(makeOrg({ is_demo: false, subscription_tier: 'free' }));
  const prodEssential = resolveOrgEntitlements(makeOrg({ is_demo: false, subscription_tier: 'essential' }));
  const duoExempt = resolveOrgEntitlements(makeOrg({ slug: 'duo-producciones', is_exempt: true }));

  assert.equal(canRenderOrgLogo(demoFree, 'pdf'), false);
  assert.equal(canRenderOrgLogo(demoEssential, 'pdf'), true);
  assert.equal(canRenderOrgLogo(prodFree, 'pdf'), false);
  assert.equal(canRenderOrgLogo(prodEssential, 'pdf'), true);
  assert.equal(canRenderOrgLogo(demoEssential, 'portal'), false);
  assert.equal(canRenderOrgLogo(prodEssential, 'portal'), false);
  assert.equal(canRenderOrgLogo(demoGrowth, 'portal'), true);
  assert.equal(canRenderOrgLogo(demoScale, 'portal'), true);
  assert.equal(canRenderOrgLogo(duoExempt, 'portal'), true);

  // 300x100 horizontal logo inside 28x14 mm -> 28 x 9.33
  const wide = computeContainedLogoBox(300, 100, 28, 14);
  assert.equal(wide.widthMm, 28);
  assert.equal(wide.heightMm, 9.33);

  // 100x400 vertical logo inside 28x14 mm -> 3.5 x 14
  const tall = computeContainedLogoBox(100, 400, 28, 14);
  assert.equal(tall.widthMm, 3.5);
  assert.equal(tall.heightMm, 14);
});

test('extractQuoteStyleDeterministic clasifica los 4 formatos de las 7 cotizaciones DUO Producciones', () => {
  // 1. Consolidado sin desglose (Gender reveal $929.500 neto / $1.106.105 total)
  const consolidatedText = `
    Cotización Productora de eventos DUO
    Estimada Sofía,
    Junto con saludar, presentamos el servicio integral consolidado para su Gender Reveal.
    Músicos, equipo de sonido y vestimenta formal incluidos.
    Valor Neto: $929.500 | Valor Total: $1.106.105
    Reserva de fecha: abono del 50% para confirmar disponibilidad.
    Atentamente, Equipo DUO Producciones
  `;
  const p1 = extractQuoteStyleDeterministic(consolidatedText, 'gender_reveal.pdf', 'DUO Producciones');
  assert.equal(p1.pricingMode, 'consolidated');
  assert.equal(p1.depositClausePct, 50);
  assert.ok(p1.technicalSections.includes('Músicos'));
  assert.ok(p1.technicalSections.includes('Equipo de sonido'));

  // 2. Multi-opción con comparación y Cyber 10% dcto
  const multiText = `
    Cotización Productora de eventos DUO
    Cotización Cyber: valores con 10% de descuento
    Estimado Matías,
    Opción A: Dúo de Cuerdas | Sin descuento $400.000 | Con 10% dcto $360.000
    Opción B: Cuarteto de Gala | Sin descuento $650.000 | Con 10% dcto $585.000
    Reserva de fecha mediante abono del 50%.
  `;
  const p2 = extractQuoteStyleDeterministic(multiText, 'matrimonio_cyber.pdf', 'DUO Producciones');
  assert.equal(p2.pricingMode, 'multi_option');
  assert.match(p2.discountSubtitle || '', /10%/);

  // 3. Desglose por ítem/equipo
  const itemizedText = `
    Cotización Productora de eventos DUO
    Servicio | Cantidad | Valor unitario neto | Valor Neto | IVA 19% | Valor Total
    Iluminación arquitectónica | 12 | $25.000 | $300.000 | $57.000 | $357.000
    Refuerzo sonoro | 1 | $200.000 | $200.000 | $38.000 | $238.000
    Nota climática: evitar exposición a lluvia o sol directo.
    Reserva 50% para confirmar agenda.
  `;
  const p3 = extractQuoteStyleDeterministic(itemizedText, 'iluminacion.pdf', 'DUO Producciones');
  assert.equal(p3.pricingMode, 'itemized');
  assert.ok(p3.technicalSections.includes('Iluminación y efectos'));
  assert.ok(p3.technicalSections.includes('Exposición climática'));

  // 4. Narrativo + cronograma minuto a minuto + resumen por días
  const narrativeText = `
    Cotización Productora de eventos DUO
    Propuesta de intervención musical en colegio durante 2 jornadas.
    Cronograma minuto a minuto:
    09:00 Montaje en patio central
    10:00 Curso 1° a 4° Básico
    Día 1: $450.000 | Día 2: $450.000 | Neto $900.000 | IVA 19% | TOTAL $1.071.000
  `;
  const p4 = extractQuoteStyleDeterministic(narrativeText, 'colegio_2_dias.pdf', 'DUO Producciones');
  assert.equal(p4.pricingMode, 'narrative_schedule');
  assert.ok(p4.technicalSections.includes('Cronograma minuto a minuto'));

  const merged = mergeQuoteStyleProfiles([p1, p2, p3, p4]);
  assert.ok(merged);
  assert.equal(merged.depositClausePct, 50);
  assert.match(merged.discountSubtitle || '', /10%/);
  const promptCtx = buildQuoteStylePromptContext([p1, p2, p3, p4]);
  assert.match(promptCtx, /ESTILO HABITUAL DE COTIZACIONES/);
  assert.match(promptCtx, /50%/);
});

test('PATCH /api/admin/companies conserva 2 decimales FX, permite representative_name en free y preserva quote_examples', async () => {
  const freeOrg = makeOrg({
    subscription_tier: 'free',
    logo_url: null,
    bank_info: {
      banco: 'Banco Estado',
      quote_examples: [
        {
          id: 'ex-1',
          name: 'Ejemplo DUO.pdf',
          fileType: 'pdf',
          rawText: 'Cotización consolidada $929.500',
          styleProfile: {
            greetingStyle: 'Estimada,',
            titlePattern: 'Cotización DUO',
            pricingMode: 'consolidated',
            technicalSections: ['Músicos'],
            depositClausePct: 50,
            closingSignature: 'Atentamente, DUO',
            tone: 'Formal',
            rawNotes: '',
          },
          createdAt: '2026-11-28T00:00:00.000Z',
        },
      ],
      __saas_config: {
        industry_type: 'eventos_banqueteria',
        theme_preset: 'obsidian_gold',
        operation_mode: 'project',
        onboarding_completed: true,
        is_exempt: false,
        subscription_tier: 'free',
        subscription_status: 'active',
        selected_modules: [],
        current_period_start: null,
        current_period_end: null,
        ai_calls_used: 0,
        ai_calls_reset_at: '2026-12-01T00:00:00.000Z',
        quote_examples: [
          {
            id: 'ex-1',
            name: 'Ejemplo DUO.pdf',
            fileType: 'pdf',
            rawText: 'Cotización consolidada $929.500',
            styleProfile: {
              greetingStyle: 'Estimada,',
              titlePattern: 'Cotización DUO',
              pricingMode: 'consolidated',
              technicalSections: ['Músicos'],
              depositClausePct: 50,
              closingSignature: 'Atentamente, DUO',
              tone: 'Formal',
              rawNotes: '',
            },
            createdAt: '2026-11-28T00:00:00.000Z',
          },
        ],
      },
    },
  });

  globalThis.__m3TestDb = {
    organizations: [freeOrg],
    subscription_plans: DEFAULT_PLANS,
    subscription_addons: DEFAULT_ADDONS,
    authContext: {
      userId: 'u-owner',
      email: 'owner@ejemplo.cl',
      profile: {
        id: 'u-owner',
        email: 'owner@ejemplo.cl',
        role: 'owner',
        status: 'active',
        organization_id: freeOrg.id,
        is_super_admin: false,
        created_at: '2026-11-28T00:00:00.000Z',
      },
      organization: freeOrg,
    },
  };

  const res = await companiesRouteMod.PATCH(
    makeReq({
      body: {
        id: freeOrg.id,
        name: 'Productora Ejemplo SpA',
        uf_rate_clp: 41426.11,
        usd_rate_clp: 1037.91,
        bank_info: {
          representative_name: 'Camila Valdés',
          representative_role: 'Productora General',
        },
      },
    })
  );

  assert.equal(res.status, 200);
  const json = await res.json();
  assert.equal(json.company.uf_rate_clp, 41426.11);
  assert.equal(json.company.usd_rate_clp, 1037.91);
  assert.equal(json.company.bank_info.representative_name, 'Camila Valdés');
  assert.equal(json.company.bank_info.__saas_config.quote_examples.length, 1);
  assert.equal(json.company.bank_info.quote_examples.length, 1);
});

test('guardAiEndpoint bloquea Demo free (403 mod_ai_suite) y permite essential/growth/scale', async () => {
  const demoOrg = makeOrg({
    id: 'd0000000-0000-4000-8000-000000000000',
    is_demo: true,
    subscription_tier: 'growth',
  });

  globalThis.__m3TestDb = {
    organizations: [demoOrg],
    subscription_plans: DEFAULT_PLANS,
    subscription_addons: DEFAULT_ADDONS,
    authContext: {
      userId: 'd0000000-0000-4000-8000-000000000099',
      email: 'visitante@figura-sandbox.cl',
      profile: {
        id: 'd0000000-0000-4000-8000-000000000099',
        email: 'visitante@figura-sandbox.cl',
        role: 'admin',
        status: 'active',
        organization_id: demoOrg.id,
        is_super_admin: false,
        created_at: '2026-11-28T00:00:00.000Z',
      },
      organization: demoOrg,
    },
  };

  const blocked = await guardAiEndpoint(globalThis.__m3TestDb.authContext, '10.0.0.1', {
    demoPlanTier: 'free',
  });
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.response.status, 403);
  const blockedBody = await blocked.response.json();
  assert.equal(blockedBody.upgradeRequired, true);
  assert.equal(blockedBody.module, 'mod_ai_suite');

  for (const tier of ['essential', 'growth', 'scale']) {
    const ok = await guardAiEndpoint(globalThis.__m3TestDb.authContext, `10.0.0.${tier}`, {
      demoPlanTier: tier,
    });
    assert.equal(ok.allowed, true, `Demo ${tier} debe permitir Suite IA`);
  }
});

test('Endpoints /api/parse-file y /api/ai/* retornan HTTP 200 fallbackMode: true sin GEMINI_API_KEY', async () => {
  const prevKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;

  try {
    const growthOrg = makeOrg({ subscription_tier: 'growth' });
    globalThis.__m3TestDb = {
      organizations: [growthOrg],
      master_costs: [],
      subscription_plans: DEFAULT_PLANS,
      subscription_addons: DEFAULT_ADDONS,
      authContext: {
        userId: 'u-1',
        email: 'admin@ejemplo.cl',
        profile: {
          id: 'u-1',
          email: 'admin@ejemplo.cl',
          role: 'owner',
          status: 'active',
          organization_id: growthOrg.id,
          is_super_admin: false,
          created_at: '2026-11-28T00:00:00.000Z',
        },
        organization: growthOrg,
      },
    };

    // 1. /api/parse-file con .txt y con imagen (fallback OCR)
    const txtFile = new File(['Sonido profesional $250.000\nIluminación $180.000'], 'cotizacion.txt', {
      type: 'text/plain',
    });
    const txtForm = new FormData();
    txtForm.append('file', txtFile);
    const parseTxtRes = await parseFileRouteMod.POST(makeReq({ formData: txtForm }));
    assert.equal(parseTxtRes.status, 200);
    const parseTxtBody = await parseTxtRes.json();
    assert.match(parseTxtBody.text, /Sonido profesional/);

    const imgFile = new File([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])], 'boleta.png', {
      type: 'image/png',
    });
    const imgForm = new FormData();
    imgForm.append('file', imgFile);
    const parseImgRes = await parseFileRouteMod.POST(makeReq({ formData: imgForm }));
    assert.equal(parseImgRes.status, 200);
    const parseImgBody = await parseImgRes.json();
    assert.equal(parseImgBody.fallbackMode, true);
    assert.equal(parseImgBody.ocrApplied, false);

    // 2. /api/ai/suggest-costs (suggest_costs & optimize_margins)
    const sugRes = await suggestCostsRouteMod.POST(
      makeReq({
        body: {
          mode: 'suggest_costs',
          customPrompt: '2 x Sonido Line Array $350.000\nMúsicos cuarteto $480.000',
          eventType: 'Corporativo',
        },
      })
    );
    assert.equal(sugRes.status, 200);
    const sugBody = await sugRes.json();
    assert.equal(sugBody.fallbackMode, true);
    assert.ok(Array.isArray(sugBody.suggestions) && sugBody.suggestions.length >= 2);
    assert.ok(sugBody.reasoning.length > 5);

    const optRes = await suggestCostsRouteMod.POST(
      makeReq({
        body: {
          mode: 'optimize_margins',
          targetMargin: 35,
          items: [
            { id: 'it-1', servicio: 'Músicos en vivo', costo: 300000, cantidad: 1, margen: 20, tipo_doc_costo: 'boleta' },
            { id: 'it-2', servicio: 'Flete camión', costo: 90000, cantidad: 1, margen: 20, tipo_doc_costo: 'factura' },
          ],
        },
      })
    );
    assert.equal(optRes.status, 200);
    const optBody = await optRes.json();
    assert.equal(optBody.fallbackMode, true);
    assert.equal(optBody.suggestions.length, 2);

    // 3. /api/ai/draft-assistant
    const draftRes = await draftAssistantRouteMod.POST(
      makeReq({
        body: {
          messages: [{ role: 'user', content: 'Por favor consolida estas partidas en un paquete' }],
          draftItems: [
            { id: 'd1', servicio: 'Audio', costo: 200000, ganancia: 80000 },
            { id: 'd2', servicio: 'Iluminación', costo: 150000, ganancia: 60000 },
          ],
        },
      })
    );
    assert.equal(draftRes.status, 200);
    const draftBody = await draftRes.json();
    assert.equal(draftBody.fallbackMode, true);
    assert.equal(draftBody.actions[0].type, 'CONSOLIDATE');

    const unpricedDraftRes = await draftAssistantRouteMod.POST(
      makeReq({
        body: {
          messages: [{ role: 'user', content: 'Cotiza cuarteto de cuerdas 2 horas' }],
          draftItems: [],
          quoteExamples: [
            {
              rawText:
                'Cotización Productora de eventos DUO\nEstimada Camila,\nDatos del evento\nFicha técnica: Músicos, Equipo de sonido\nReserva 50% para confirmar.',
              name: 'duo-gender.pdf',
            },
          ],
        },
      })
    );
    assert.equal(unpricedDraftRes.status, 200);
    const unpricedDraftBody = await unpricedDraftRes.json();
    assert.equal(unpricedDraftBody.fallbackMode, true);
    assert.equal(unpricedDraftBody.actions[0].type, 'ADD_ITEMS');
    assert.ok(unpricedDraftBody.actions[0].newItems.length >= 1);
    assert.equal(unpricedDraftBody.actions[0].newItems[0].tipo_doc_costo, 'boleta');
    assert.match(unpricedDraftBody.reply, /Estimada Camila|Ficha t[eé]cnica|50%/i);

    // 4. /api/ai/financial-advisor
    const advRes = await financialAdvisorRouteMod.POST(
      makeReq({
        body: {
          messages: [{ role: 'user', content: 'Evalúa F29 y margen del evento' }],
          eventData: { name: 'Gala Corporativa', status: 'planning' },
          approvedItems: [
            {
              servicio: 'Audio',
              cantidad: 1,
              costo: 238000,
              valor_neto: 300000,
              iva: 57000,
              valor_total: 357000,
              tipo_doc_costo: 'factura',
            },
          ],
        },
      })
    );
    assert.equal(advRes.status, 200);
    const advBody = await advRes.json();
    assert.equal(advBody.fallbackMode, true);
    assert.match(advBody.reply, /F29 SII/i);
  } finally {
    if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
  }
});

test('/api/quotes/public/[token] respeta include_company_bank_details, logo gating y anticipo dinámico', async () => {
  const essentialOrg = makeOrg({ subscription_tier: 'essential' });
  const baseEvent = {
    id: 'ev-pub-1',
    organization_id: essentialOrg.id,
    name: 'Evento Privado',
    client_company: 'Cliente S.A.',
    location: 'Las Condes',
    event_date: '2026-12-20',
    description: 'Cotización prueba',
    status: 'planning',
    quote_status: 'sent',
    quote_token: 'tok-abc12345',
    currency: 'CLP',
    exchange_rate: 1,
    payment_terms: JSON.stringify({
      presetId: '30_40_30',
      depositPct: 0.3,
      clauses: ['Anticipo 30%'],
      validityDays: 10,
    }),
    tax_regime: 'afecto_iva',
    include_company_bank_details: false,
    deleted_at: null,
  };

  globalThis.__m3TestDb = {
    organizations: [essentialOrg],
    events: [baseEvent],
    event_items: [
      {
        id: 'ei-1',
        event_id: baseEvent.id,
        servicio: 'Servicio Musical',
        detalle: 'Dúo',
        tipo_evento: 'Música',
        cantidad: 1,
        valor_neto: 100000,
        iva: 19000,
        valor_total: 119000,
        iva_incluido: true,
        approved: true,
        parent_id: null,
        es_insumo: false,
      },
    ],
    subscription_plans: DEFAULT_PLANS,
    subscription_addons: DEFAULT_ADDONS,
  };

  // Default false: NO expone bank_info, legal_name ni rut; Essential NO expone logo; anticipo 30% = 35.700
  const resOff = await publicQuoteRouteMod.GET(makeReq(), {
    params: Promise.resolve({ token: 'tok-abc12345' }),
  });
  assert.equal(resOff.status, 200);
  const bodyOff = await resOff.json();
  assert.equal(bodyOff.event.include_company_bank_details, false);
  assert.equal(bodyOff.organization.legal_name, null);
  assert.equal(bodyOff.organization.rut, null);
  assert.equal(bodyOff.organization.bank_info, null);
  assert.equal(bodyOff.organization.logo_url, null);
  assert.equal(bodyOff.branding.bankInfo, false);
  assert.equal(bodyOff.branding.logo, false);
  assert.equal(bodyOff.totals.suggestedDepositClp, Math.round(119000 * 0.3));

  // Opt-in true + growth: expone bank_info, legal_name, rut y logo
  essentialOrg.subscription_tier = 'growth';
  baseEvent.include_company_bank_details = true;
  const resOn = await publicQuoteRouteMod.GET(makeReq(), {
    params: Promise.resolve({ token: 'tok-abc12345' }),
  });
  assert.equal(resOn.status, 200);
  const bodyOn = await resOn.json();
  assert.equal(bodyOn.event.include_company_bank_details, true);
  assert.equal(bodyOn.organization.legal_name, essentialOrg.legal_name);
  assert.equal(bodyOn.organization.rut, essentialOrg.rut);
  assert.equal(bodyOn.organization.bank_info.banco, 'Banco de Chile');
  assert.equal(bodyOn.organization.logo_url, essentialOrg.logo_url);
  assert.equal(bodyOn.branding.bankInfo, true);
  assert.equal(bodyOn.branding.logo, true);
});

test('/api/admin/quote-examples valida rol admin/owner y persiste ejemplos', async () => {
  const org = makeOrg();
  globalThis.__m3TestDb = {
    organizations: [org],
    authContext: {
      userId: 'u-member',
      email: 'member@ejemplo.cl',
      profile: {
        id: 'u-member',
        email: 'member@ejemplo.cl',
        role: 'comercial',
        status: 'active',
        organization_id: org.id,
        is_super_admin: false,
        created_at: '2026-11-28T00:00:00.000Z',
      },
      organization: org,
    },
  };

  // Non-admin blocked from POST
  const denied = await quoteExamplesRouteMod.POST(
    makeReq({
      body: { name: 'Test.txt', fileType: 'text', rawText: 'Estimada, Cotización $500.000' },
    })
  );
  assert.equal(denied.status, 403);

  // Switch to owner -> POST & DELETE succeed
  globalThis.__m3TestDb.authContext.profile.role = 'owner';
  const postRes = await quoteExamplesRouteMod.POST(
    makeReq({
      body: {
        name: 'Cotizacion_Cyber.txt',
        fileType: 'text',
        rawText:
          'Cotización Productora de eventos DUO\nCotización Cyber: valores con 10% de descuento\nOpción A $350.000\nOpción B $480.000\nReserva 50%',
      },
    })
  );
  assert.equal(postRes.status, 200);
  const postJson = await postRes.json();
  assert.equal(postJson.examples.length, 1);
  assert.equal(postJson.mergedProfile.pricingMode, 'multi_option');

  const delRes = await quoteExamplesRouteMod.DELETE(
    makeReq({ searchParams: { id: postJson.examples[0].id } })
  );
  assert.equal(delRes.status, 200);
  const delJson = await delRes.json();
  assert.equal(delJson.examples.length, 0);
});

test('Zero <input type="number"> en M3 y default unchecked en event-form.tsx', () => {
  const brandingDialogSrc = fs.readFileSync(
    path.join(repoRoot, 'src/components/governance/company-branding-dialog.tsx'),
    'utf8'
  );
  const pdfDialogSrc = fs.readFileSync(
    path.join(repoRoot, 'src/components/reports/client-quote-pdf-dialog.tsx'),
    'utf8'
  );
  const eventFormSrc = fs.readFileSync(
    path.join(repoRoot, 'src/components/events/event-form.tsx'),
    'utf8'
  );

  assert.equal(/type=["']number["']/.test(brandingDialogSrc), false);
  assert.equal(/type=["']number["']/.test(pdfDialogSrc), false);
  assert.match(eventFormSrc, /useState\(false\)[\s\S]*includeCompanyBankDetails|includeCompanyBankDetails,\s*setIncludeCompanyBankDetails\]\s*=\s*useState\(false\)/);
});

test('UTF-8 .csv sin mojibake en POST /api/admin/quote-examples y POST /api/parse-file (incl. BOM)', async () => {
  const prevKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;

  try {
    const org = makeOrg({ subscription_tier: 'growth' });
    globalThis.__m3TestDb = {
      organizations: [org],
      subscription_plans: DEFAULT_PLANS,
      subscription_addons: DEFAULT_ADDONS,
      authContext: {
        userId: 'u-owner-csv',
        email: 'owner@ejemplo.cl',
        profile: {
          id: 'u-owner-csv',
          email: 'owner@ejemplo.cl',
          role: 'owner',
          status: 'active',
          organization_id: org.id,
          is_super_admin: false,
          created_at: '2026-11-28T00:00:00.000Z',
        },
        organization: org,
      },
    };

    const csvBody = [
      'Cotización Productora de eventos DUO',
      'Evento,Cumpleaños',
      'Servicio,Duración,Valor Neto,IVA 19%,Valor Total',
      'Iluminación arquitectónica,3 horas,$300.000,$57.000,$357.000',
      'Músicos en vivo,2 horas,$400.000,$76.000,$476.000',
      'Condición,Reserva 50% para confirmar fecha',
    ].join('\n');

    // 1. POST /api/admin/quote-examples con CSV UTF-8 (+ BOM opcional)
    const csvBytesWithBom = Buffer.concat([
      Buffer.from('\uFEFF', 'utf8'),
      Buffer.from(csvBody, 'utf8'),
    ]);
    const exampleFile = new File([csvBytesWithBom], 'cotizacion_cumpleanos.csv', {
      type: 'text/csv',
    });
    const exampleForm = new FormData();
    exampleForm.append('files', exampleFile);

    const exRes = await quoteExamplesRouteMod.POST(
      makeReq({
        formData: exampleForm,
        headers: { 'content-type': 'multipart/form-data; boundary=csv-test' },
      })
    );
    assert.equal(exRes.status, 200);
    const exJson = await exRes.json();
    assert.equal(exJson.added.length, 1);

    const added = exJson.added[0];
    assert.equal(added.fileType, 'excel');
    assert.equal(added.rawText.includes('\uFEFF'), false);
    assert.equal(added.rawText.includes('Ã³'), false);
    assert.equal(added.rawText.includes('Ãº'), false);
    assert.equal(added.rawText.includes('Ã±'), false);
    assert.match(added.rawText, /Cotización Productora de eventos DUO/);
    assert.match(added.rawText, /Iluminación arquitectónica/);
    assert.match(added.rawText, /Músicos en vivo/);
    assert.match(added.rawText, /Cumpleaños/);
    assert.match(added.rawText, /Reserva 50%/);
    assert.equal(added.styleProfile.titlePattern, 'Cotización Productora de eventos DUO');
    assert.equal(added.styleProfile.depositClausePct, 50);
    assert.ok(added.styleProfile.technicalSections.includes('Iluminación y efectos'));
    assert.ok(added.styleProfile.technicalSections.includes('Músicos'));

    // 2. POST /api/parse-file con CSV UTF-8
    const parseFile = new File([Buffer.from(csvBody, 'utf8')], 'cotizacion_cumpleanos.csv', {
      type: 'text/csv',
    });
    const parseForm = new FormData();
    parseForm.append('file', parseFile);

    const parseRes = await parseFileRouteMod.POST(makeReq({ formData: parseForm }));
    assert.equal(parseRes.status, 200);
    const parseJson = await parseRes.json();
    assert.equal(parseJson.text.includes('Ã³'), false);
    assert.equal(parseJson.text.includes('Ãº'), false);
    assert.equal(parseJson.text.includes('Ã±'), false);
    assert.match(parseJson.text, /Cotización Productora de eventos DUO/);
    assert.match(parseJson.text, /Iluminación arquitectónica/);
    assert.match(parseJson.text, /Músicos en vivo/);
    assert.match(parseJson.text, /Cumpleaños/);
    assert.match(parseJson.text, /Reserva 50%/);
  } finally {
    if (prevKey !== undefined) {
      process.env.GEMINI_API_KEY = prevKey;
    } else {
      delete process.env.GEMINI_API_KEY;
    }
  }
});

test('isGeminiUnavailableError detecta API_KEY_INVALID y extractQuoteStyleDeterministic detecta Alternativa 1/2/3', () => {
  const prevKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = 'AIzaDummyKeyForUnitTestOnly';
  try {
    const invalidKeyErr = Object.assign(new Error('API_KEY_INVALID'), { status: 400 });
    assert.equal(isGeminiUnavailableError(invalidKeyErr), true);

    const unrelatedBadRequest = Object.assign(new Error('Bad schema field'), { status: 400 });
    assert.equal(isGeminiUnavailableError(unrelatedBadRequest), false);
  } finally {
    if (prevKey !== undefined) {
      process.env.GEMINI_API_KEY = prevKey;
    } else {
      delete process.env.GEMINI_API_KEY;
    }
  }

  const altProfile = extractQuoteStyleDeterministic(
    [
      'Cotización Productora de eventos DUO',
      'Alternativa 1 / Alternativa 2 / Alternativa 3',
      'Alternativa 1: Formato acústico $350.000',
      'Alternativa 2: Trío de cuerdas $520.000',
      'Alternativa 3: Cuarteto completo $690.000',
      'Reserva 50%',
    ].join('\n'),
    'activacion_alternativas.pdf',
    'DUO Producciones'
  );
  assert.equal(altProfile.pricingMode, 'multi_option');
  assert.equal(altProfile.depositClausePct, 50);
});

test('draft-assistant y mergeQuoteStyleProfiles resisten payloads malformados, números 4-dígitos no monetarios y preguntas de consolidación', async () => {
  const prevKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;

  try {
    const growthOrg = makeOrg({ subscription_tier: 'growth' });
    globalThis.__m3TestDb = {
      organizations: [growthOrg],
      subscription_plans: DEFAULT_PLANS,
      subscription_addons: DEFAULT_ADDONS,
      authContext: {
        userId: 'u-hardening',
        email: 'admin@ejemplo.cl',
        profile: {
          id: 'u-hardening',
          email: 'admin@ejemplo.cl',
          role: 'owner',
          status: 'active',
          organization_id: growthOrg.id,
          is_super_admin: false,
          created_at: '2026-11-28T00:00:00.000Z',
        },
        organization: growthOrg,
      },
    };

    // 1. JSON malformado / null / no-objeto -> HTTP 400
    const badJsonReq = {
      ...makeReq(),
      async json() {
        throw new SyntaxError('Unexpected token');
      },
    };
    const badJsonRes = await draftAssistantRouteMod.POST(badJsonReq);
    assert.equal(badJsonRes.status, 400);
    const badJsonBody = await badJsonRes.json();
    assert.ok(typeof badJsonBody.error === 'string' && badJsonBody.error.length > 0);

    const nullBodyRes = await draftAssistantRouteMod.POST(makeReq({ body: null }));
    assert.equal(nullBodyRes.status, 400);

    const arrayBodyRes = await draftAssistantRouteMod.POST(makeReq({ body: [] }));
    assert.equal(arrayBodyRes.status, 400);

    // 2. messages: [null], draftItems: [null], quoteExamples con technicalSections inválido -> HTTP 200 sin 500
    const malformedArraysRes = await draftAssistantRouteMod.POST(
      makeReq({
        body: {
          messages: [null],
          draftItems: [null],
          quoteExamples: [
            { styleProfile: { pricingMode: 'itemized', technicalSections: 123 } },
            { styleProfile: { pricingMode: 'itemized', technicalSections: [123, null] } },
          ],
        },
      })
    );
    assert.equal(malformedArraysRes.status, 200);
    const malformedArraysBody = await malformedArraysRes.json();
    assert.equal(malformedArraysBody.fallbackMode, true);
    assert.deepEqual(malformedArraysBody.actions, []);

    // technicalSections string no debe iterarse caracter por caracter ("M, ú, s")
    const stringTechRes = await draftAssistantRouteMod.POST(
      makeReq({
        body: {
          messages: [{ role: 'user', content: 'Cotiza sonido profesional' }],
          draftItems: [],
          quoteExamples: [{ pricingMode: 'itemized', technicalSections: 'Músicos' }],
        },
      })
    );
    assert.equal(stringTechRes.status, 200);
    const stringTechBody = await stringTechRes.json();
    assert.equal(stringTechBody.reply.includes('M, ú, s'), false);

    // mergeQuoteStyleProfiles directo con technicalSections corrupto
    const mergedCorrupt = mergeQuoteStyleProfiles([
      { styleProfile: { pricingMode: 'itemized', technicalSections: 123 } },
      { styleProfile: { pricingMode: 'itemized', technicalSections: [123, null, '  Equipo de sonido  '] } },
    ]);
    assert.ok(mergedCorrupt);
    assert.deepEqual(mergedCorrupt.technicalSections, ['Equipo de sonido']);

    // 3. { styleProfile: {}, rawText: "..." } debe extraer estilo desde rawText
    const emptyStyleWithRawRes = await draftAssistantRouteMod.POST(
      makeReq({
        body: {
          messages: [{ role: 'user', content: 'Cotiza refuerzo sonoro' }],
          draftItems: [],
          quoteExamples: [
            {
              name: 'duo_ejemplo.pdf',
              styleProfile: {},
              rawText:
                'Cotización Productora de eventos DUO\nEstimada Valentina,\nServicio integral consolidado\nMúsicos y equipo de sonido\nValor Neto: $929.500 | Valor Total: $1.106.105\nReserva 50%',
            },
          ],
        },
      })
    );
    assert.equal(emptyStyleWithRawRes.status, 200);
    const emptyStyleWithRawBody = await emptyStyleWithRawRes.json();
    assert.match(emptyStyleWithRawBody.reply, /Estimada Valentina/);
    assert.equal(emptyStyleWithRawBody.actions[0].asConsolidated, true);

    // 4. Números 4-dígitos no monetarios ("1000 personas", "evento 2026") caen al estimador Step 5
    const peopleRes = await draftAssistantRouteMod.POST(
      makeReq({
        body: {
          messages: [{ role: 'user', content: 'Agrega iluminación y sonido para 1000 personas' }],
          draftItems: [],
        },
      })
    );
    assert.equal(peopleRes.status, 200);
    const peopleBody = await peopleRes.json();
    assert.equal(peopleBody.actions[0].type, 'ADD_ITEMS');
    assert.equal(peopleBody.actions[0].newItems[0].costo, 220000);
    assert.equal(peopleBody.actions[0].newItems[0].tipo_doc_costo, 'factura');

    const yearRes = await draftAssistantRouteMod.POST(
      makeReq({
        body: {
          messages: [{ role: 'user', content: 'Cotiza cuarteto de cuerdas 2 horas evento 2026' }],
          draftItems: [],
        },
      })
    );
    assert.equal(yearRes.status, 200);
    const yearBody = await yearRes.json();
    assert.equal(yearBody.actions[0].type, 'ADD_ITEMS');
    assert.equal(yearBody.actions[0].newItems[0].costo, 280000);
    assert.equal(yearBody.actions[0].newItems[0].tipo_doc_costo, 'boleta');

    // 5. Pregunta interrogativa "¿Me conviene consolidar estas partidas?" NO muta borrador
    const questionRes = await draftAssistantRouteMod.POST(
      makeReq({
        body: {
          messages: [{ role: 'user', content: '¿Me conviene consolidar estas partidas?' }],
          draftItems: [
            { id: 'd1', servicio: 'Audio', costo: 200000, ganancia: 80000 },
            { id: 'd2', servicio: 'Iluminación', costo: 150000, ganancia: 60000 },
          ],
        },
      })
    );
    assert.equal(questionRes.status, 200);
    const questionBody = await questionRes.json();
    assert.deepEqual(questionBody.actions, []);
  } finally {
    if (prevKey !== undefined) {
      process.env.GEMINI_API_KEY = prevKey;
    } else {
      delete process.env.GEMINI_API_KEY;
    }
  }
});

test('isValidImageDataUrl y resolvePdfLogoDataUrl rechazan data URIs corruptos y aceptan PNG/JPEG/WEBP válidos', async () => {
  assert.equal(isValidImageDataUrl('data:image/png;base64,INVALID_CORRUPT_BYTES'), false);
  assert.equal(isValidImageDataUrl('data:image/png;base64,iVBORw0KGgo='), false);
  assert.equal(isValidImageDataUrl('data:image/jpeg;base64,NOT_A_JPEG'), false);
  assert.equal(isValidImageDataUrl(''), false);

  const resolvedCorrupt = await resolvePdfLogoDataUrl('data:image/png;base64,INVALID_CORRUPT_BYTES');
  assert.equal(resolvedCorrupt, null);

  // Genuine PNG buffer with valid IHDR (120x40)
  const pngHeader = Buffer.alloc(24);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(pngHeader, 0);
  pngHeader.writeUInt32BE(13, 8);
  Buffer.from('IHDR', 'ascii').copy(pngHeader, 12);
  pngHeader.writeUInt32BE(120, 16);
  pngHeader.writeUInt32BE(40, 20);
  const validPngUrl = `data:image/png;base64,${pngHeader.toString('base64')}`;

  assert.equal(isValidImageDataUrl(validPngUrl), true);
  const resolvedPng = await resolvePdfLogoDataUrl(validPngUrl);
  assert.ok(resolvedPng);
  assert.equal(resolvedPng.format, 'PNG');
  assert.equal(resolvedPng.width, 120);
  assert.equal(resolvedPng.height, 40);

  // Genuine JPEG & WEBP headers
  const jpegBuf = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1]);
  assert.equal(isValidImageDataUrl(`data:image/jpeg;base64,${jpegBuf.toString('base64')}`), true);

  const webpBuf = Buffer.alloc(16);
  Buffer.from('RIFF', 'ascii').copy(webpBuf, 0);
  Buffer.from('WEBP', 'ascii').copy(webpBuf, 8);
  assert.equal(isValidImageDataUrl(`data:image/webp;base64,${webpBuf.toString('base64')}`), true);
});

test('POST /api/parse-file retorna HTTP 400 (nunca 500) ante PDF corrupto o sin header %PDF-', async () => {
  const prevKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = 'AIzaDummyKeyForCorruptPdfUnitTest';

  try {
    const growthOrg = makeOrg({ subscription_tier: 'growth' });
    globalThis.__m3TestDb = {
      organizations: [growthOrg],
      master_costs: [],
      subscription_plans: DEFAULT_PLANS,
      subscription_addons: DEFAULT_ADDONS,
      authContext: {
        userId: 'u-corrupt-pdf',
        email: 'admin@ejemplo.cl',
        profile: {
          id: 'u-corrupt-pdf',
          email: 'admin@ejemplo.cl',
          role: 'owner',
          status: 'active',
          organization_id: growthOrg.id,
          is_super_admin: false,
          created_at: '2026-11-28T00:00:00.000Z',
        },
        organization: growthOrg,
      },
    };

    const corruptPdf = new File(
      [Buffer.from('%PDF-1.4\n%%CORRUPT_BODY_NO_XREF_EOF')],
      'corrupt.pdf',
      { type: 'application/pdf' }
    );
    const corruptForm = new FormData();
    corruptForm.append('file', corruptPdf);
    const corruptRes = await parseFileRouteMod.POST(makeReq({ formData: corruptForm }));
    assert.equal(corruptRes.status, 400);
    const corruptJson = await corruptRes.json();
    assert.ok(typeof corruptJson.error === 'string' && corruptJson.error.length > 0);

    const noHeaderPdf = new File([Buffer.from('NOT_A_PDF_AT_ALL')], 'fake.pdf', {
      type: 'application/pdf',
    });
    const noHeaderForm = new FormData();
    noHeaderForm.append('file', noHeaderPdf);
    const noHeaderRes = await parseFileRouteMod.POST(makeReq({ formData: noHeaderForm }));
    assert.equal(noHeaderRes.status, 400);
  } finally {
    if (prevKey !== undefined) {
      process.env.GEMINI_API_KEY = prevKey;
    } else {
      delete process.env.GEMINI_API_KEY;
    }
  }
});

test('POST /api/parse-file y /api/admin/quote-examples rechazan .xlsx sin firma ZIP y .xls inválidos con HTTP 400', async () => {
  const { buildWorkbookXlsxBytes } = await import('../../src/lib/spreadsheet-io.ts');
  const growthOrg = makeOrg({ subscription_tier: 'growth' });
  globalThis.__m3TestDb = {
    organizations: [growthOrg],
    master_costs: [],
    subscription_plans: DEFAULT_PLANS,
    subscription_addons: DEFAULT_ADDONS,
    authContext: {
      userId: 'u-xlsx-guard',
      email: 'admin@ejemplo.cl',
      profile: {
        id: 'u-xlsx-guard',
        email: 'admin@ejemplo.cl',
        role: 'owner',
        status: 'active',
        organization_id: growthOrg.id,
        is_super_admin: false,
        created_at: '2026-11-28T00:00:00.000Z',
      },
      organization: growthOrg,
    },
  };

  // 1. Non-ZIP ASCII .xlsx -> 400
  const asciiXlsx = new File(
    [Buffer.from('CORRUPT_NON_ZIP_BYTES_NOT_EXCEL')],
    'corrupt_ascii.xlsx',
    { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }
  );
  const f1 = new FormData();
  f1.append('file', asciiXlsx);
  const res1 = await parseFileRouteMod.POST(makeReq({ formData: f1 }));
  assert.equal(res1.status, 400);

  // 2. Non-ZIP binary .xlsx -> 400
  const binXlsx = new File(
    [Buffer.from([0x00, 0xff, 0xfe, 0x01, 0x02, 0x89, 0x50, 0x4e, 0x47, 0x00])],
    'corrupt_bin.xlsx',
    { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }
  );
  const f2 = new FormData();
  f2.append('file', binXlsx);
  const res2 = await parseFileRouteMod.POST(makeReq({ formData: f2 }));
  assert.equal(res2.status, 400);

  // 3. Invalid random text .xls -> 400
  const badXls = new File([Buffer.from('RANDOM_TEXT_NOT_XLS')], 'bad.xls', {
    type: 'application/vnd.ms-excel',
  });
  const f3 = new FormData();
  f3.append('file', badXls);
  const res3 = await parseFileRouteMod.POST(makeReq({ formData: f3 }));
  assert.equal(res3.status, 400);

  // 4. Valid HTML-table .xls -> 200
  const htmlXls = new File(
    [Buffer.from('<html><body><table><tr><th>Servicio</th><th>Neto</th></tr><tr><td>Sonido</td><td>250000</td></tr></table></body></html>')],
    'tabla.xls',
    { type: 'application/vnd.ms-excel' }
  );
  const f4 = new FormData();
  f4.append('file', htmlXls);
  const res4 = await parseFileRouteMod.POST(makeReq({ formData: f4 }));
  assert.equal(res4.status, 200);
  const json4 = await res4.json();
  assert.match(json4.text, /Sonido/);

  // 5. Valid .xlsx -> 200
  const validXlsxBuf = buildWorkbookXlsxBytes([
    {
      name: 'Cotizacion',
      rows: [{ Servicio: 'Sonido', 'Valor Neto': 250000 }],
    },
  ]);
  const validXlsx = new File([validXlsxBuf], 'valid.xlsx', {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const f5 = new FormData();
  f5.append('file', validXlsx);
  const res5 = await parseFileRouteMod.POST(makeReq({ formData: f5 }));
  assert.equal(res5.status, 200);

  // 6. /api/admin/quote-examples también rechaza non-ZIP .xlsx y PDF sin %PDF- con 400
  const qForm1 = new FormData();
  qForm1.append('files', asciiXlsx);
  const qRes1 = await quoteExamplesRouteMod.POST(
    makeReq({ formData: qForm1, headers: { 'content-type': 'multipart/form-data; boundary=x' } })
  );
  assert.equal(qRes1.status, 400);

  const badPdf = new File([Buffer.from('NOT_A_PDF')], 'bad.pdf', { type: 'application/pdf' });
  const qForm2 = new FormData();
  qForm2.append('files', badPdf);
  const qRes2 = await quoteExamplesRouteMod.POST(
    makeReq({ formData: qForm2, headers: { 'content-type': 'multipart/form-data; boundary=x' } })
  );
  assert.equal(qRes2.status, 400);

  // 7. validateSpreadsheetMagicBytes cubre OLE2 y XML
  assert.equal(
    validateSpreadsheetMagicBytes(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]), 'legacy.xls').valid,
    true
  );
  assert.equal(
    validateSpreadsheetMagicBytes(Buffer.from('<?xml version="1.0"?><Workbook></Workbook>'), 'xml.xls').valid,
    true
  );
  assert.equal(
    validateSpreadsheetMagicBytes(Buffer.from('CORRUPT_NON_ZIP_BYTES_NOT_EXCEL'), 'fake.xlsx').valid,
    false
  );
});

test('resolvePdfLogoDataUrl normaliza whitespace base64, rechaza HTML/corrupto en https:// y isSafeLogoDisplayUrl rechaza //evil.com', async () => {
  // 1. Whitespace-padded 120x40 PNG -> true IHDR dims + whitespace-free dataUrl
  const pngHeader = Buffer.alloc(24);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(pngHeader, 0);
  pngHeader.writeUInt32BE(13, 8);
  Buffer.from('IHDR', 'ascii').copy(pngHeader, 12);
  pngHeader.writeUInt32BE(120, 16);
  pngHeader.writeUInt32BE(40, 20);
  const rawB64 = pngHeader.toString('base64');
  const paddedB64 = `${' '.repeat(45)}${rawB64.slice(0, 8)}   \n\t ${rawB64.slice(8)}   `;
  const paddedUrl = `data:image/png;base64,${paddedB64}`;

  const resolvedPadded = await resolvePdfLogoDataUrl(paddedUrl);
  assert.ok(resolvedPadded);
  assert.equal(resolvedPadded.format, 'PNG');
  assert.equal(resolvedPadded.width, 120);
  assert.equal(resolvedPadded.height, 40);
  assert.equal(/\s/.test(resolvedPadded.dataUrl), false);

  // 2. Remote https:// returning 200 text/html or corrupt bytes -> null
  const prevFetch = globalThis.fetch;
  try {
    globalThis.fetch = async (url) => {
      if (String(url).includes('html-page')) {
        return new Response('<html><body>Not an image</body></html>', {
          status: 200,
          headers: { 'content-type': 'text/html' },
        });
      }
      if (String(url).includes('corrupt-img')) {
        return new Response(Buffer.from('NOT_A_PNG_AT_ALL_1234567890'), {
          status: 200,
          headers: { 'content-type': 'image/png' },
        });
      }
      const valid150 = Buffer.alloc(24);
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(valid150, 0);
      valid150.writeUInt32BE(13, 8);
      Buffer.from('IHDR', 'ascii').copy(valid150, 12);
      valid150.writeUInt32BE(150, 16);
      valid150.writeUInt32BE(50, 20);
      return new Response(valid150, {
        status: 200,
        headers: { 'content-type': 'image/png' },
      });
    };

    const htmlResult = await resolvePdfLogoDataUrl('https://example.supabase.co/storage/html-page');
    assert.equal(htmlResult, null);

    const corruptRemoteResult = await resolvePdfLogoDataUrl('https://example.supabase.co/storage/corrupt-img.png');
    assert.equal(corruptRemoteResult, null);

    const validRemoteResult = await resolvePdfLogoDataUrl('https://example.supabase.co/storage/valid-png.png');
    assert.ok(validRemoteResult);
    assert.equal(validRemoteResult.format, 'PNG');
    assert.equal(validRemoteResult.width, 150);
    assert.equal(validRemoteResult.height, 50);

    // Browser Image.onerror simulation on https:// valid-looking header -> must return null
    const prevImage = globalThis.Image;
    const prevDocument = globalThis.document;
    try {
      globalThis.document = { createElement: () => ({}) };
      globalThis.Image = class FailingImage {
        set src(_) {
          queueMicrotask(() => this.onerror?.());
        }
      };
      const browserErrResult = await resolvePdfLogoDataUrl('https://example.supabase.co/storage/valid-png.png');
      assert.equal(browserErrResult, null);
    } finally {
      if (prevImage === undefined) delete globalThis.Image;
      else globalThis.Image = prevImage;
      if (prevDocument === undefined) delete globalThis.document;
      else globalThis.document = prevDocument;
    }
  } finally {
    globalThis.fetch = prevFetch;
  }

  // 3. Protocol-relative //evil.com/x.svg rejected by isSafeLogoDisplayUrl
  assert.equal(isSafeLogoDisplayUrl('//evil.com/x.svg'), false);
  assert.equal(isSafeLogoDisplayUrl('  //evil.com/x.svg  '), false);
  assert.equal(isSafeLogoDisplayUrl('/images/logo.png'), true);
  assert.equal(isSafeLogoDisplayUrl('https://example.supabase.co/logo.png'), true);
  assert.equal(isSafeLogoDisplayUrl('javascript:alert(1)'), false);

  // 4. account-admin-client.tsx validates spreadsheet magic bytes locally and throws instead of falling back to 'image'
  const accountAdminSrc = fs.readFileSync(
    path.join(repoRoot, 'src/components/account/account-admin-client.tsx'),
    'utf8'
  );
  assert.match(accountAdminSrc, /validateSpreadsheetMagicBytes/);
  assert.match(accountAdminSrc, /throw new Error\(\s*['"]La planilla adjunta está dañada/);
});

test('POST /api/parse-file permite PDF con capa de texto (>=60 chars) en plan free (200) y bloquea OCR de imagen en free (403)', async () => {
  const demoOrg = makeOrg({
    id: 'd0000000-0000-4000-8000-000000000000',
    is_demo: true,
    subscription_tier: 'free',
  });

  globalThis.__m3TestDb = {
    organizations: [demoOrg],
    master_costs: [],
    subscription_plans: DEFAULT_PLANS,
    subscription_addons: DEFAULT_ADDONS,
    authContext: {
      userId: 'd0000000-0000-4000-8000-000000000099',
      email: 'visitante@figura-sandbox.cl',
      profile: {
        id: 'd0000000-0000-4000-8000-000000000099',
        email: 'visitante@figura-sandbox.cl',
        role: 'admin',
        status: 'active',
        organization_id: demoOrg.id,
        is_super_admin: false,
        created_at: '2026-11-28T00:00:00.000Z',
      },
      organization: demoOrg,
    },
  };

  // 1. Text-layer PDF (>= 60 non-whitespace chars) on free plan -> 200 without invoking guardAiEndpoint
  const pdfContent = [
    '%PDF-1.4',
    'Cotización Productora de eventos DUO - Servicio Integral de Música y Sonido',
    'Estimada Camila, adjuntamos propuesta comercial completa por $929.500 neto más IVA.',
    'Reserva de fecha mediante abono del 50% para confirmar disponibilidad.',
    '%%EOF',
  ].join('\n');
  const textPdfFile = new File([Buffer.from(pdfContent, 'utf8')], 'duo-ejemplo.pdf', {
    type: 'application/pdf',
  });
  const pdfForm = new FormData();
  pdfForm.append('file', textPdfFile);

  const pdfRes = await parseFileRouteMod.POST(
    makeReq({
      formData: pdfForm,
      cookies: { figura_demo_plan: 'free' },
      headers: { 'x-real-ip': '198.51.100.10' },
    })
  );
  assert.equal(pdfRes.status, 200);
  const pdfJson = await pdfRes.json();
  assert.equal(pdfJson.ocrApplied, false);
  assert.match(pdfJson.text, /Productora de eventos DUO/);

  // 2. image/png on free plan -> 403 mod_ai_suite
  const pngBuf = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const imgFile = new File([pngBuf], 'boleta-scan.png', { type: 'image/png' });
  const imgForm = new FormData();
  imgForm.append('file', imgFile);

  const imgRes = await parseFileRouteMod.POST(
    makeReq({
      formData: imgForm,
      cookies: { figura_demo_plan: 'free' },
      headers: { 'x-real-ip': '198.51.100.10' },
    })
  );
  assert.equal(imgRes.status, 403);
  const imgJson = await imgRes.json();
  assert.equal(imgJson.upgradeRequired, true);
  assert.equal(imgJson.module, 'mod_ai_suite');
});

test('Payload 400 en /api/ai/draft-assistant no consume cuota demo_ip y guardAiEndpoint aplica tope 20/min y 60/hr', async () => {
  const prevKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = 'AIzaDummyKeyForRateLimitUnitTest';

  try {
    const demoOrg = makeOrg({
      id: 'd0000000-0000-4000-8000-000000000000',
      is_demo: true,
      subscription_tier: 'growth',
    });

    globalThis.__m3TestDb = {
      organizations: [demoOrg],
      subscription_plans: DEFAULT_PLANS,
      subscription_addons: DEFAULT_ADDONS,
      authContext: {
        userId: 'd0000000-0000-4000-8000-000000000099',
        email: 'visitante@figura-sandbox.cl',
        profile: {
          id: 'd0000000-0000-4000-8000-000000000099',
          email: 'visitante@figura-sandbox.cl',
          role: 'admin',
          status: 'active',
          organization_id: demoOrg.id,
          is_super_admin: false,
          created_at: '2026-11-28T00:00:00.000Z',
        },
        organization: demoOrg,
      },
    };

    // 1. 25 malformed 400 requests on the same IP must all return 400 without burning demo_ip_burst (20/min)
    const malformedIp = '198.51.100.41';
    for (let i = 0; i < 25; i++) {
      const badRes = await draftAssistantRouteMod.POST(
        makeReq({
          body: { messages: 'not-an-array' },
          cookies: { figura_demo_plan: 'growth' },
          headers: { 'x-real-ip': malformedIp },
        })
      );
      assert.equal(badRes.status, 400);
    }

    const afterMalformedGuard = await guardAiEndpoint(
      globalThis.__m3TestDb.authContext,
      malformedIp,
      { demoPlanTier: 'growth' }
    );
    assert.equal(afterMalformedGuard.allowed, true);

    // 2. 20/min short-window flood guard
    const burstIp = '198.51.100.42';
    for (let i = 0; i < 20; i++) {
      const g = await guardAiEndpoint(globalThis.__m3TestDb.authContext, burstIp, {
        demoPlanTier: 'growth',
      });
      assert.equal(g.allowed, true, `Request ${i + 1}/20 debe permitirse`);
    }
    const burstBlocked = await guardAiEndpoint(globalThis.__m3TestDb.authContext, burstIp, {
      demoPlanTier: 'growth',
    });
    assert.equal(burstBlocked.allowed, false);
    assert.equal(burstBlocked.response.status, 429);

    // 3. 60/hr sustained hourly cap (even when short 1-min burst bucket is fresh)
    const hourlyIp = '198.51.100.43';
    for (let i = 0; i < 60; i++) {
      assert.equal(
        aiOptimizerMod.checkSlidingWindowLimit(`demo_ip:${hourlyIp}`, 60, 60 * 60 * 1000),
        true
      );
    }
    const hourlyBlocked = await guardAiEndpoint(globalThis.__m3TestDb.authContext, hourlyIp, {
      demoPlanTier: 'growth',
    });
    assert.equal(hourlyBlocked.allowed, false);
    assert.equal(hourlyBlocked.response.status, 429);
  } finally {
    if (prevKey !== undefined) {
      process.env.GEMINI_API_KEY = prevKey;
    } else {
      delete process.env.GEMINI_API_KEY;
    }
  }
});

test('Real pdf-parse + jsPDF (<= 4096 B) en free plan retorna 200 (ocrApplied: false) y suggest-costs whitespace-only retorna 400 sin consumir cuota', async () => {
  const { jsPDF } = await import('jspdf');
  const realParseFileRouteMod = await import('../../src/app/api/parse-file/route.ts?real_pdf_parse=1');
  const realQuoteExamplesRouteMod = await import('../../src/app/api/admin/quote-examples/route.ts?real_pdf_parse=1');

  const doc = new jsPDF();
  doc.text(
    'Cotizacion Productora de eventos DUO - Servicio Integral de Musica y Sonido',
    15,
    20
  );
  doc.text('$929.500 neto + IVA 19% - Reserva 50%', 15, 30);
  const compactPdfBuf = Buffer.from(doc.output('arraybuffer'));
  assert.ok(
    compactPdfBuf.length <= 4096,
    `Expected compact jsPDF <= 4096 bytes, got ${compactPdfBuf.length}`
  );

  // 1. POST /api/parse-file on Demo free plan with real unmocked pdf-parse -> 200, ocrApplied: false
  const demoOrg = makeOrg({
    id: 'd0000000-0000-4000-8000-000000000000',
    is_demo: true,
    subscription_tier: 'free',
  });
  globalThis.__m3TestDb = {
    organizations: [demoOrg],
    master_costs: [],
    subscription_plans: DEFAULT_PLANS,
    subscription_addons: DEFAULT_ADDONS,
    authContext: {
      userId: 'd0000000-0000-4000-8000-000000000099',
      email: 'visitante@figura-sandbox.cl',
      profile: {
        id: 'd0000000-0000-4000-8000-000000000099',
        email: 'visitante@figura-sandbox.cl',
        role: 'admin',
        status: 'active',
        organization_id: demoOrg.id,
        is_super_admin: false,
        created_at: '2026-11-28T00:00:00.000Z',
      },
      organization: demoOrg,
    },
  };

  const compactFile = new File([compactPdfBuf], 'compact-duo.pdf', {
    type: 'application/pdf',
  });
  const parseForm = new FormData();
  parseForm.append('file', compactFile);

  const parseRes = await realParseFileRouteMod.POST(
    makeReq({
      formData: parseForm,
      cookies: { figura_demo_plan: 'free' },
      headers: { 'x-real-ip': '198.51.100.77' },
    })
  );
  assert.equal(parseRes.status, 200);
  const parseJson = await parseRes.json();
  assert.equal(parseJson.ocrApplied, false);
  assert.match(parseJson.text, /Cotizacion Productora de eventos DUO/);
  assert.match(parseJson.text, /929\.500/);

  // 2. POST /api/admin/quote-examples on non-demo growth org with real unmocked pdf-parse -> 200
  const prevKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    const growthOrg = makeOrg({ subscription_tier: 'growth', is_demo: false });
    globalThis.__m3TestDb = {
      organizations: [growthOrg],
      master_costs: [],
      subscription_plans: DEFAULT_PLANS,
      subscription_addons: DEFAULT_ADDONS,
      authContext: {
        userId: 'u-real-pdf-owner',
        email: 'owner@ejemplo.cl',
        profile: {
          id: 'u-real-pdf-owner',
          email: 'owner@ejemplo.cl',
          role: 'owner',
          status: 'active',
          organization_id: growthOrg.id,
          is_super_admin: false,
          created_at: '2026-11-28T00:00:00.000Z',
        },
        organization: growthOrg,
      },
    };

    const qForm = new FormData();
    qForm.append('files', compactFile);
    const qRes = await realQuoteExamplesRouteMod.POST(
      makeReq({
        formData: qForm,
        headers: { 'content-type': 'multipart/form-data; boundary=real-pdf-test' },
      })
    );
    assert.equal(qRes.status, 200);
    const qJson = await qRes.json();
    assert.equal(qJson.added.length, 1);
    assert.match(qJson.added[0].rawText, /Cotizacion Productora de eventos DUO/);

    // 3. POST /api/ai/suggest-costs with whitespace-only fields -> 400 (never 403 on free, never consumes quota on growth)
    process.env.GEMINI_API_KEY = 'AIzaDummyKeyForSuggestCostsWhitespaceTest';
    globalThis.__m3TestDb = {
      organizations: [demoOrg],
      master_costs: [],
      subscription_plans: DEFAULT_PLANS,
      subscription_addons: DEFAULT_ADDONS,
      authContext: {
        userId: 'd0000000-0000-4000-8000-000000000099',
        email: 'visitante@figura-sandbox.cl',
        profile: {
          id: 'd0000000-0000-4000-8000-000000000099',
          email: 'visitante@figura-sandbox.cl',
          role: 'admin',
          status: 'active',
          organization_id: demoOrg.id,
          is_super_admin: false,
          created_at: '2026-11-28T00:00:00.000Z',
        },
        organization: demoOrg,
      },
    };

    const wsFreeRes = await suggestCostsRouteMod.POST(
      makeReq({
        body: {
          eventDescription: '   \n\t ',
          customPrompt: '   ',
          parsedDocuments: ' \r\n ',
        },
        cookies: { figura_demo_plan: 'free' },
        headers: { 'x-real-ip': '198.51.100.78' },
      })
    );
    assert.equal(wsFreeRes.status, 400);

    const wsGrowthIp = '198.51.100.79';
    for (let i = 0; i < 25; i++) {
      const wsGrowthRes = await suggestCostsRouteMod.POST(
        makeReq({
          body: {
            eventDescription: '   ',
            customPrompt: '\t\n',
            parsedDocuments: ' ',
          },
          cookies: { figura_demo_plan: 'growth' },
          headers: { 'x-real-ip': wsGrowthIp },
        })
      );
      assert.equal(wsGrowthRes.status, 400);
    }

    const postWsGuard = await guardAiEndpoint(
      globalThis.__m3TestDb.authContext,
      wsGrowthIp,
      { demoPlanTier: 'growth' }
    );
    assert.equal(postWsGuard.allowed, true);
  } finally {
    if (prevKey !== undefined) {
      process.env.GEMINI_API_KEY = prevKey;
    } else {
      delete process.env.GEMINI_API_KEY;
    }
  }
});

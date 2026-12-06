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

const MOCK_ADMIN_URL = 'test-mock:supabase-admin';
const MOCK_KHIPU_URL = 'test-mock:khipu';
const MOCK_NEXT_SERVER_URL = 'test-mock:next-server';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === '@/lib/supabase/admin') {
      return { url: MOCK_ADMIN_URL, shortCircuit: true };
    }
    if (specifier === '@/lib/khipu') {
      return { url: MOCK_KHIPU_URL, shortCircuit: true };
    }
    if (specifier === 'next/server') {
      return { url: MOCK_NEXT_SERVER_URL, shortCircuit: true };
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
          export class NextRequest {}
          export const NextResponse = {
            json(body, init = {}) {
              return { status: init.status ?? 200, async json() { return body; } };
            },
          };
        `,
      };
    }
    if (url === MOCK_KHIPU_URL) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          export function isKhipuConfigured() {
            return Boolean(globalThis.__m2TestDb?.khipuConfigured);
          }
          export function isKhipuWebhookConfigured() {
            return Boolean(globalThis.__m2TestDb?.khipuConfigured);
          }
          export async function createKhipuPayment(input) {
            return {
              payment_id: 'khipu_' + input.transactionId,
              payment_url: 'https://khipu.test/pay/' + input.transactionId,
            };
          }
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
              const db = globalThis.__m2TestDb;
              const rows = db[table] || [];
              const match = (row) => state.filters.every(([k, v]) => row[k] === v);

              if (state.op === 'select') {
                const filtered = rows.filter(match);
                return { data: filtered, error: null };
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
              eq(col, val) { state.filters.push([col, val]); return builder; },
              neq(col, val) { return builder; },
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
            };
          }

          export async function ensureFiguraHqOrganization() {
            return null;
          }

          export async function getAuthenticatedContext() {
            const db = globalThis.__m2TestDb;
            const org = db.organizations[0] || null;
            return {
              userId: 'user-1',
              email: 'admin@prueba.cl',
              profile: {
                id: 'user-1',
                email: 'admin@prueba.cl',
                role: 'owner',
                status: 'active',
                organization_id: org?.id || null,
                is_super_admin: false,
                created_at: '2026-01-01T00:00:00.000Z',
              },
              organization: org,
            };
          }
        `,
      };
    }
    return nextLoad(url, context);
  },
});

const entitlementsMod = await import('../../src/lib/entitlements.ts');
const saasClientMod = await import('../../src/lib/saas-storage-client.ts');
const saasServerMod = await import('../../src/lib/saas-storage.ts');
const checkoutRouteMod = await import('../../src/app/api/billing/checkout/route.ts');
const marketingDataMod = await import('../../src/components/marketing/marketing-data.ts');

const {
  ALL_MODULE_KEYS,
  ANNUAL_PREPAY_DISCOUNT_PCT,
  DEFAULT_ADDONS,
  DEFAULT_PLANS,
  DEFAULT_UF_BASELINE_CLP,
  SUBSCRIPTION_RENEWAL_RULE,
  calculateAnnualSavingsClp,
  calculateAnnualTotalClp,
  calculateAnnualUfRenewalClp,
  calculateCheckoutAmountClp,
  calculateCustomPriceClp,
  calculateEffectiveMonthlyPriceClp,
  getAnnualRenewalWindow,
  isDuoProducciones,
  resolveOrgEntitlements,
} = entitlementsMod;

const { hydrateOrganizationSaas } = saasClientMod;
const {
  hydrateOrganizationSaas: hydrateOrganizationSaasServer,
  fetchPlansAndAddonsServer,
  findBillingPayment,
  claimAndActivateBillingPayment,
} = saasServerMod;
const { POST: checkoutPost } = checkoutRouteMod;
const { PUBLIC_FAQS, VERTICAL_SPECIALTY_SPOTLIGHTS } = marketingDataMod;

function makeBaseOrg(overrides = {}) {
  return {
    id: '00000000-0000-0000-0000-000000000001',
    name: 'Empresa Prueba SpA',
    slug: 'empresa-prueba',
    invite_code: 'PRUEBA-2026',
    legal_name: 'Empresa Prueba SpA',
    rut: '76.123.456-7',
    subtitle: null,
    location: 'Santiago, Chile',
    contact_email: 'contacto@prueba.cl',
    contact_phone: null,
    logo_url: null,
    bank_info: null,
    is_demo: false,
    is_active: true,
    max_demo_events: 10,
    max_demo_costs: 25,
    created_at: '2026-11-28T00:00:00.000Z',
    ...overrides,
  };
}

test('DEFAULT_PLANS y DEFAULT_ADDONS coinciden con precios definitivos CLP (IVA incl.)', () => {
  const byId = Object.fromEntries(DEFAULT_PLANS.map((p) => [p.id, p]));
  assert.equal(byId.free.price_clp, 0);
  assert.equal(byId.essential.price_clp, 39990);
  assert.equal(byId.growth.price_clp, 79990);
  assert.equal(byId.scale.price_clp, 139990);

  for (const plan of DEFAULT_PLANS) {
    assert.equal(plan.renewal_rule, SUBSCRIPTION_RENEWAL_RULE);
  }
  for (const addon of DEFAULT_ADDONS) {
    assert.equal(addon.renewal_rule, SUBSCRIPTION_RENEWAL_RULE);
  }

  const addonById = Object.fromEntries(DEFAULT_ADDONS.map((a) => [a.id, a]));
  assert.equal(addonById.base_custom.price_clp, 16990);
  assert.equal(addonById.mod_pdf_quotes.price_clp, 11990);
  assert.equal(addonById.mod_transactions_sii.price_clp, 11990);
  assert.equal(addonById.mod_consolidation_retail.price_clp, 14990);
  assert.equal(addonById.mod_unlimited_projects.price_clp, 21990);
  assert.equal(addonById.mod_analytics_excel.price_clp, 21990);
  assert.equal(addonById.mod_ai_suite.price_clp, 29990);
  assert.equal(addonById.mod_team_branding.price_clp, 34990);

  // Base sin módulos y suma completa modular
  assert.equal(calculateCustomPriceClp([]), 16990);
  assert.equal(calculateCustomPriceClp(ALL_MODULE_KEYS), 164920);
  // Evita doble cobro si base_custom llega dentro de selectedModules
  assert.equal(calculateCustomPriceClp(['base_custom', 'mod_pdf_quotes']), 28980);

  // Coherencia de descuentos por paquete
  const essentialModular = calculateCustomPriceClp([
    'mod_pdf_quotes',
    'mod_transactions_sii',
    'mod_consolidation_retail',
  ]);
  assert.equal(essentialModular, 55960);
  assert.ok(byId.essential.price_clp < essentialModular);

  const growthModular = calculateCustomPriceClp([
    'mod_pdf_quotes',
    'mod_transactions_sii',
    'mod_consolidation_retail',
    'mod_unlimited_projects',
    'mod_analytics_excel',
    'mod_ai_suite',
  ]);
  assert.equal(growthModular, 129930);
  assert.ok(byId.growth.price_clp < growthModular);

  assert.equal(calculateCheckoutAmountClp('growth', []), 79990);
  assert.equal(calculateCheckoutAmountClp('custom', ALL_MODULE_KEYS), 164920);
});

test('calculateAnnualUfRenewalClp y getAnnualRenewalWindow aplican fórmula UF observada', () => {
  assert.equal(DEFAULT_UF_BASELINE_CLP, 41426.11);

  // Misma UF -> precio intacto
  assert.equal(calculateAnnualUfRenewalClp(79990, 41426.11, 41426.11), 79990);

  // Alza +4,5% de UF observada
  const ufUp = 41426.11 * 1.045;
  assert.equal(calculateAnnualUfRenewalClp(79990, 41426.11, ufUp), Math.round(79990 * 1.045));

  // Baja -1,2% de UF observada
  const ufDown = 41426.11 * 0.988;
  assert.equal(calculateAnnualUfRenewalClp(139990, 41426.11, ufDown), Math.round(139990 * 0.988));

  // Guardas para base 0 o UF inválida
  assert.equal(calculateAnnualUfRenewalClp(0, 41426.11, 43000), 0);
  assert.equal(calculateAnnualUfRenewalClp(-100, 41426.11, 43000), 0);
  assert.equal(calculateAnnualUfRenewalClp(39990, 0, 43000), 39990);
  assert.equal(calculateAnnualUfRenewalClp(39990, 41426.11, -5), 39990);

  // Ventana de ciclo anual (365 días)
  const emptyWin = getAnnualRenewalWindow(null, new Date('2026-11-28T00:00:00Z'));
  assert.equal(emptyWin.hasAnchor, false);
  assert.equal(emptyWin.isAnnualAdjustmentDue, false);

  const activeWin = getAnnualRenewalWindow(
    '2026-06-01T00:00:00Z',
    new Date('2026-11-28T00:00:00Z')
  );
  assert.equal(activeWin.hasAnchor, true);
  assert.equal(activeWin.isAnnualAdjustmentDue, false);
  assert.ok(activeWin.daysUntilAnnualAdjustment > 0);

  const dueWin = getAnnualRenewalWindow(
    '2025-11-28T00:00:00Z',
    new Date('2026-11-28T00:00:00Z')
  );
  assert.equal(dueWin.hasAnchor, true);
  assert.equal(dueWin.isAnnualAdjustmentDue, true);
  assert.equal(dueWin.daysUntilAnnualAdjustment, 0);
});

test('resolveOrgEntitlements en Demo respeta el plan elegido (free, essential, growth, scale) y fallback', () => {
  // free
  const demoFree = resolveOrgEntitlements(
    makeBaseOrg({ is_demo: true, subscription_tier: 'free', ai_calls_used: 0 })
  );
  assert.equal(demoFree.isDemo, true);
  assert.equal(demoFree.tier, 'free');
  assert.equal(demoFree.effectiveTier, 'free');
  assert.equal(demoFree.maxProjects, 2);
  assert.equal(demoFree.maxCosts, 25);
  assert.equal(demoFree.maxUsers, 1);
  assert.equal(demoFree.aiCallsLimit, 0);
  assert.equal(demoFree.modules.mod_pdf_quotes, false);
  assert.equal(demoFree.modules.mod_transactions_sii, false);
  assert.equal(demoFree.modules.mod_ai_suite, false);

  // essential
  const demoEssential = resolveOrgEntitlements(
    makeBaseOrg({ is_demo: true, subscription_tier: 'essential', ai_calls_used: 5 })
  );
  assert.equal(demoEssential.tier, 'essential');
  assert.equal(demoEssential.effectiveTier, 'essential');
  assert.equal(demoEssential.maxProjects, 10);
  assert.equal(demoEssential.maxCosts, 60);
  assert.equal(demoEssential.maxUsers, 1);
  assert.equal(demoEssential.aiCallsLimit, 30);
  assert.equal(demoEssential.aiCallsRemaining, 25);
  assert.equal(demoEssential.modules.mod_pdf_quotes, true);
  assert.equal(demoEssential.modules.mod_transactions_sii, true);
  assert.equal(demoEssential.modules.mod_consolidation_retail, true);
  assert.equal(demoEssential.modules.mod_ai_suite, true);
  assert.equal(demoEssential.modules.mod_analytics_excel, false);
  assert.equal(demoEssential.modules.mod_team_branding, false);

  // growth
  const demoGrowth = resolveOrgEntitlements(
    makeBaseOrg({ is_demo: true, subscription_tier: 'growth' })
  );
  assert.equal(demoGrowth.tier, 'growth');
  assert.equal(demoGrowth.maxProjects, 10);
  assert.equal(demoGrowth.maxCosts, 120);
  assert.equal(demoGrowth.aiCallsLimit, 30);
  assert.equal(demoGrowth.modules.mod_analytics_excel, true);
  assert.equal(demoGrowth.modules.mod_unlimited_projects, true);
  assert.equal(demoGrowth.modules.mod_team_branding, false);

  // scale
  const demoScale = resolveOrgEntitlements(
    makeBaseOrg({ is_demo: true, subscription_tier: 'scale' })
  );
  assert.equal(demoScale.tier, 'scale');
  assert.equal(demoScale.maxProjects, 10);
  assert.equal(demoScale.maxCosts, 120);
  assert.equal(demoScale.aiCallsLimit, 30);
  for (const modKey of ALL_MODULE_KEYS) {
    assert.equal(demoScale.modules[modKey], true, `Scale demo debe habilitar ${modKey}`);
  }

  // Fallback seguro a growth si viene sin definir o 'custom'
  const demoUnset = resolveOrgEntitlements(
    makeBaseOrg({ is_demo: true, subscription_tier: undefined })
  );
  assert.equal(demoUnset.tier, 'growth');
  const demoCustom = resolveOrgEntitlements(
    makeBaseOrg({ is_demo: true, subscription_tier: 'custom' })
  );
  assert.equal(demoCustom.tier, 'growth');
});

test('DUO Producciones mantiene exención total y hydrateOrganizationSaas hidrata ancla UF', () => {
  const duoOrg = makeBaseOrg({ slug: 'duo-producciones', is_exempt: true });
  assert.equal(isDuoProducciones(duoOrg), true);
  const duoEnt = resolveOrgEntitlements(duoOrg);
  assert.equal(duoEnt.isExempt, true);
  assert.equal(duoEnt.effectiveTier, 'scale');
  assert.equal(duoEnt.maxProjects, null);
  assert.equal(duoEnt.maxUsers, null);
  assert.equal(duoEnt.modules.mod_team_branding, true);

  const hydrated = hydrateOrganizationSaas(
    makeBaseOrg({
      bank_info: {
        __saas_config: {
          industry_type: 'construccion_arquitectura',
          theme_preset: 'obsidian_gold',
          operation_mode: 'project',
          onboarding_completed: true,
          is_exempt: false,
          subscription_tier: 'growth',
          subscription_status: 'active',
          selected_modules: [],
          current_period_start: '2026-11-01T00:00:00Z',
          current_period_end: '2026-12-01T00:00:00Z',
          subscription_annual_anchor_at: '2026-11-01T00:00:00Z',
          subscription_uf_baseline: 41426.11,
          ai_calls_used: 0,
          ai_calls_reset_at: '2026-12-01T00:00:00Z',
        },
      },
    })
  );

  assert.equal(hydrated.subscription_annual_anchor_at, '2026-11-01T00:00:00Z');
  assert.equal(hydrated.subscription_uf_baseline, 41426.11);
  assert.equal(hydrated.uf_rate_clp, 41426.11);
  assert.equal(hydrated.usd_rate_clp, 1037.91);
});

test('hydrateOrganizationSaas respeta SQL null explícito sin resucitar __saas_config y sincroniza branding cliente/servidor', () => {
  const orgWithExplicitSqlNulls = makeBaseOrg({
    subscription_tier: 'free',
    subscription_annual_anchor_at: null,
    subscription_uf_baseline: null,
    subscription_locked_price_clp: null,
    current_period_end: null,
    white_label_footer: null,
    hide_figura_branding: false,
    secondary_accounts: [],
    bank_info: {
      white_label_footer: 'Legacy Footer',
      hide_figura_branding: true,
      secondary_accounts: [{ banco: 'Banco Estado', numero_cuenta: '123' }],
      __saas_config: {
        industry_type: 'eventos_banqueteria',
        theme_preset: 'obsidian_gold',
        operation_mode: 'project',
        onboarding_completed: true,
        is_exempt: false,
        subscription_tier: 'growth',
        subscription_status: 'active',
        selected_modules: [],
        current_period_start: '2025-11-01T00:00:00Z',
        current_period_end: '2026-12-01T00:00:00Z',
        subscription_annual_anchor_at: '2025-11-01T00:00:00Z',
        subscription_uf_baseline: 39000,
        subscription_locked_price_clp: 87202,
        ai_calls_used: 0,
        ai_calls_reset_at: '2026-12-01T00:00:00Z',
        white_label_footer: 'Stale Footer',
        hide_figura_branding: true,
        secondary_accounts: [{ banco: 'Banco Chile', numero_cuenta: '999' }],
      },
    },
  });

  for (const hydrator of [hydrateOrganizationSaas, hydrateOrganizationSaasServer]) {
    const res = hydrator(orgWithExplicitSqlNulls);
    assert.equal(res.subscription_annual_anchor_at, null);
    assert.equal(res.subscription_uf_baseline, null);
    assert.equal(res.subscription_locked_price_clp, null);
    assert.equal(res.current_period_end, null);
    assert.equal(res.white_label_footer, null);
    assert.equal(res.hide_figura_branding, false);
    assert.deepEqual(res.secondary_accounts, []);
  }

  // Cuando SQL omite las columnas (undefined), ambos hidratan desde bank_info.__saas_config
  const orgWithoutSqlCols = makeBaseOrg({
    bank_info: orgWithExplicitSqlNulls.bank_info,
  });
  const clientHydrated = hydrateOrganizationSaas(orgWithoutSqlCols);
  const serverHydrated = hydrateOrganizationSaasServer(orgWithoutSqlCols);
  assert.equal(clientHydrated.subscription_locked_price_clp, 87202);
  assert.equal(serverHydrated.subscription_locked_price_clp, 87202);
  assert.equal(clientHydrated.white_label_footer, 'Stale Footer');
  assert.equal(serverHydrated.white_label_footer, 'Stale Footer');
  assert.equal(clientHydrated.hide_figura_branding, true);
  assert.equal(serverHydrated.hide_figura_branding, true);
  assert.deepEqual(clientHydrated.secondary_accounts, serverHydrated.secondary_accounts);
});

test('Ciclo Año 1 -> Mes 12 reajuste UF -> Mes 13 tarifa Año 2 fija -> Cambio de plan -> Baja a free', async () => {
  const prevFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    if (String(url).includes('mindicador.cl')) {
      return {
        ok: true,
        status: 200,
        async json() {
          return {
            fecha: '2026-12-06T00:00:00.000Z',
            uf: { valor: 41426.11 },
            dolar: { valor: 1037.91 },
          };
        },
      };
    }
    return prevFetch(url, init);
  };
  try {
  globalThis.__m2TestDb = {
    khipuConfigured: true,
    organizations: [
      makeBaseOrg({
        subscription_tier: 'growth',
        subscription_status: 'active',
        selected_modules: [],
        subscription_annual_anchor_at: '2025-01-01T00:00:00.000Z',
        subscription_uf_baseline: 38000,
        subscription_locked_price_clp: 79990,
        uf_rate_clp: 41426.11,
      }),
    ],
    subscription_plans: DEFAULT_PLANS.map((p) => ({ ...p })),
    subscription_addons: DEFAULT_ADDONS.map((a) => ({ ...a })),
    billing_payments: [],
  };

  const makeCheckoutReq = (payload) => ({
    nextUrl: { origin: 'https://figura.cl' },
    async json() {
      return payload;
    },
  });

  // 1. Mes 12 (>= 1 año desde anchor): calcula reajuste UF observada ($79.990 * 41426.11 / 38000 = $87.202)
  const month12Res = await checkoutPost(makeCheckoutReq({ tier: 'growth', selectedModules: [] }));
  assert.equal(month12Res.status, 200);
  const month12Body = await month12Res.json();
  const expectedYear2Clp = calculateAnnualUfRenewalClp(79990, 38000, 41426.11);
  assert.equal(expectedYear2Clp, 87202);
  assert.equal(month12Body.amountClp, 87202);
  assert.equal(month12Body.lockedPriceClp, 87202);
  assert.equal(month12Body.annualUfAdjusted, true);

  // 2. Activación del pago Mes 12 persiste ancla Año 2, UF base 41.426,11 y tarifa bloqueada 87.202
  const m12Payment = await findBillingPayment({ transactionId: month12Body.transactionId });
  assert.ok(m12Payment);
  await claimAndActivateBillingPayment(m12Payment);

  const orgAfterM12 = hydrateOrganizationSaasServer(globalThis.__m2TestDb.organizations[0]);
  assert.equal(orgAfterM12.subscription_locked_price_clp, 87202);
  assert.equal(orgAfterM12.subscription_uf_baseline, 41426.11);
  const year2Anchor = orgAfterM12.subscription_annual_anchor_at;
  assert.ok(year2Anchor);

  // 3. Mes 13 (mismo plan dentro del nuevo ciclo de 12 meses): mantiene $87.202 fijo, NO revierte a $79.990
  const month13Res = await checkoutPost(makeCheckoutReq({ tier: 'growth', selectedModules: [] }));
  assert.equal(month13Res.status, 200);
  const month13Body = await month13Res.json();
  assert.equal(month13Body.amountClp, 87202);
  assert.equal(month13Body.lockedPriceClp, 87202);
  assert.equal(month13Body.annualUfAdjusted, false);

  const m13Payment = await findBillingPayment({ transactionId: month13Body.transactionId });
  await claimAndActivateBillingPayment(m13Payment);
  const orgAfterM13 = hydrateOrganizationSaasServer(globalThis.__m2TestDb.organizations[0]);
  assert.equal(orgAfterM13.subscription_locked_price_clp, 87202);
  assert.equal(orgAfterM13.subscription_annual_anchor_at, year2Anchor);

  // 4. Cambio de plan a 'scale' reinicia ciclo al precio catálogo $139.990
  const switchRes = await checkoutPost(makeCheckoutReq({ tier: 'scale', selectedModules: [] }));
  assert.equal(switchRes.status, 200);
  const switchBody = await switchRes.json();
  assert.equal(switchBody.amountClp, 139990);
  assert.equal(switchBody.lockedPriceClp, 139990);
  assert.equal(switchBody.annualUfAdjusted, false);

  const switchPayment = await findBillingPayment({ transactionId: switchBody.transactionId });
  await claimAndActivateBillingPayment(switchPayment);
  const orgAfterSwitch = hydrateOrganizationSaasServer(globalThis.__m2TestDb.organizations[0]);
  assert.equal(orgAfterSwitch.subscription_tier, 'scale');
  assert.equal(orgAfterSwitch.subscription_locked_price_clp, 139990);

  // 5. Baja a 'free' limpia ancla, UF baseline y tarifa bloqueada
  const freeRes = await checkoutPost(makeCheckoutReq({ tier: 'free', selectedModules: [] }));
  assert.equal(freeRes.status, 200);
  const freeBody = await freeRes.json();
  assert.equal(freeBody.activated, true);
  const orgAfterFree = hydrateOrganizationSaasServer(globalThis.__m2TestDb.organizations[0]);
  assert.equal(orgAfterFree.subscription_tier, 'free');
  assert.equal(orgAfterFree.subscription_annual_anchor_at, null);
  assert.equal(orgAfterFree.subscription_uf_baseline, null);
  assert.equal(orgAfterFree.subscription_locked_price_clp, null);
  } finally {
    globalThis.fetch = prevFetch;
  }
});

test('Hardening: año bisiesto, now inválido, max_demo 0, current_period_end malformado, custom IA inactivo, addons renewal_rule y benchmark 41.426,11', async () => {
  // Año bisiesto: 2027-11-28 -> aniversario exacto 2028-11-28 (no 2028-11-27)
  const leapBefore = getAnnualRenewalWindow(
    '2027-11-28T00:00:00.000Z',
    new Date('2028-11-27T00:00:00.000Z')
  );
  assert.equal(leapBefore.nextAnnualAdjustmentAt, '2028-11-28T00:00:00.000Z');
  assert.equal(leapBefore.isAnnualAdjustmentDue, false);
  assert.equal(leapBefore.daysUntilAnnualAdjustment, 1);

  const leapExact = getAnnualRenewalWindow(
    '2027-11-28T00:00:00.000Z',
    new Date('2028-11-28T00:00:00.000Z')
  );
  assert.equal(leapExact.isAnnualAdjustmentDue, true);
  assert.equal(leapExact.daysUntilAnnualAdjustment, 0);

  // Ancla 29-feb -> año no bisiesto ajusta a 28-feb
  const feb29Win = getAnnualRenewalWindow(
    '2024-02-29T00:00:00.000Z',
    new Date('2025-02-28T00:00:00.000Z')
  );
  assert.equal(feb29Win.nextAnnualAdjustmentAt, '2025-02-28T00:00:00.000Z');
  assert.equal(feb29Win.isAnnualAdjustmentDue, true);

  // Fecha now inválida nunca retorna NaN
  const invalidNowWin = getAnnualRenewalWindow(
    '2026-01-01T00:00:00.000Z',
    new Date('invalid-date')
  );
  assert.equal(Number.isFinite(invalidNowWin.daysUntilAnnualAdjustment), true);

  // max_demo_events / max_demo_costs explícitos en 0 se preservan con ??
  const demoZero = resolveOrgEntitlements(
    makeBaseOrg({
      is_demo: true,
      subscription_tier: 'growth',
      max_demo_events: 0,
      max_demo_costs: 0,
    })
  );
  assert.equal(demoZero.maxProjects, 0);
  assert.equal(demoZero.maxCosts, 0);

  // current_period_end malformado activa Soft-Lock seguro
  const malformedPeriod = resolveOrgEntitlements(
    makeBaseOrg({
      subscription_tier: 'growth',
      subscription_status: 'active',
      current_period_end: 'not-a-valid-date',
    })
  );
  assert.equal(malformedPeriod.isExpiredLock, true);
  assert.equal(malformedPeriod.effectiveTier, 'free');
  assert.equal(malformedPeriod.status, 'past_due');

  // custom con mod_ai_suite inactivo en catálogo -> aiCallsLimit = 0
  const inactiveAiAddons = DEFAULT_ADDONS.map((a) =>
    a.id === 'mod_ai_suite' ? { ...a, is_active: false } : a
  );
  const customInactiveAi = resolveOrgEntitlements(
    makeBaseOrg({
      subscription_tier: 'custom',
      subscription_status: 'active',
      selected_modules: ['mod_ai_suite'],
    }),
    DEFAULT_PLANS,
    inactiveAiAddons
  );
  assert.equal(customInactiveAi.aiCallsLimit, 0);

  // fetchPlansAndAddonsServer adjunta renewal_rule en addons y plans
  globalThis.__m2TestDb = {
    khipuConfigured: false,
    organizations: [],
    subscription_plans: DEFAULT_PLANS.map(({ renewal_rule: _r, ...rest }) => rest),
    subscription_addons: DEFAULT_ADDONS.map(({ renewal_rule: _r, ...rest }) => rest),
    billing_payments: [],
  };
  const catalog = await fetchPlansAndAddonsServer();
  for (const plan of catalog.plans) {
    assert.equal(plan.renewal_rule, SUBSCRIPTION_RENEWAL_RULE);
  }
  for (const addon of catalog.addons) {
    assert.equal(addon.renewal_rule, SUBSCRIPTION_RENEWAL_RULE);
  }

  // Modalidad Anual Prepago (-15%) y cobertura de los 9 rubros en marketing-data.ts
  assert.equal(ANNUAL_PREPAY_DISCOUNT_PCT, 15);
  assert.equal(calculateEffectiveMonthlyPriceClp(39990, 'annual'), 33992);
  assert.equal(calculateEffectiveMonthlyPriceClp(79990, 'annual'), 67992);
  assert.equal(calculateEffectiveMonthlyPriceClp(139990, 'annual'), 118992);
  assert.equal(calculateAnnualTotalClp(79990), 67992 * 12);
  assert.equal(calculateAnnualSavingsClp(79990), 79990 * 12 - 67992 * 12);
  assert.equal(calculateCheckoutAmountClp('growth', [], DEFAULT_PLANS, DEFAULT_ADDONS, 'annual'), 67992 * 12);
  assert.ok(PUBLIC_FAQS.length >= 6);
  assert.equal(Object.keys(VERTICAL_SPECIALTY_SPOTLIGHTS).length, 9);
});

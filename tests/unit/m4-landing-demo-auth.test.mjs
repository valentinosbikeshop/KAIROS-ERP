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

const MOCK_NEXT_SERVER_URL = 'test-mock:next-server';
const MOCK_SUPABASE_SSR_URL = 'test-mock:supabase-ssr';
const MOCK_SUPABASE_JS_URL = 'test-mock:supabase-js';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'next/server') {
      return { url: MOCK_NEXT_SERVER_URL, shortCircuit: true };
    }
    if (specifier === '@supabase/ssr') {
      return { url: MOCK_SUPABASE_SSR_URL, shortCircuit: true };
    }
    if (specifier === '@supabase/supabase-js') {
      return { url: MOCK_SUPABASE_JS_URL, shortCircuit: true };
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
            next(init = {}) {
              return {
                type: 'next',
                status: 200,
                cookies: { set() {} },
                init,
              };
            },
            redirect(targetUrl) {
              return {
                type: 'redirect',
                status: 307,
                location: typeof targetUrl === 'string' ? targetUrl : targetUrl.toString(),
                cookies: { set() {} },
              };
            },
            json(body, init = {}) {
              return {
                type: 'json',
                status: init.status ?? 200,
                async json() { return body; },
              };
            },
          };
        `,
      };
    }
    if (url === MOCK_SUPABASE_SSR_URL) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          export function createServerClient() {
            return {
              auth: {
                async getUser() { return { data: { user: null }, error: null }; },
                mfa: {
                  async getAuthenticatorAssuranceLevel() {
                    return { data: { currentLevel: 'aal1' }, error: null };
                  },
                },
              },
              from() {
                return {
                  select() { return this; },
                  eq() { return this; },
                  async single() { return { data: null, error: null }; },
                };
              },
            };
          }
          export function createBrowserClient() {
            return { auth: {}, from() { return {}; } };
          }
        `,
      };
    }
    if (url === MOCK_SUPABASE_JS_URL) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          export function createClient() {
            return {
              from() {
                return {
                  select() { return this; },
                  eq() { return this; },
                  async single() { return { data: null, error: null }; },
                };
              },
            };
          }
        `,
      };
    }
    return nextLoad(url, context);
  },
});

function setupBrowserMock() {
  const storageMap = new Map();
  const cookieJar = new Map();
  const dispatchedEvents = [];

  globalThis.localStorage = {
    getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
    setItem: (k, v) => storageMap.set(k, String(v)),
    removeItem: (k) => storageMap.delete(k),
    clear: () => storageMap.clear(),
  };

  globalThis.document = {
    get cookie() {
      return Array.from(cookieJar.entries())
        .map(([k, v]) => `${k}=${v}`)
        .join('; ');
    },
    set cookie(raw) {
      const parts = String(raw).split(';').map((s) => s.trim());
      const [nameVal] = parts;
      const eqIdx = nameVal.indexOf('=');
      if (eqIdx < 0) return;
      const name = nameVal.slice(0, eqIdx).trim();
      const val = nameVal.slice(eqIdx + 1).trim();
      const maxAgePart = parts.find((p) => p.toLowerCase().startsWith('max-age='));
      if (maxAgePart && Number(maxAgePart.split('=')[1]) <= 0) {
        cookieJar.delete(name);
      } else {
        cookieJar.set(name, val);
      }
    },
  };

  globalThis.window = {
    localStorage: globalThis.localStorage,
    dispatchEvent: (ev) => {
      dispatchedEvents.push(ev?.type || 'unknown');
      return true;
    },
    addEventListener: () => {},
    removeEventListener: () => {},
  };

  if (typeof globalThis.CustomEvent === 'undefined') {
    globalThis.CustomEvent = class CustomEvent extends Event {
      constructor(type, init) {
        super(type);
        this.detail = init?.detail;
      }
    };
  }

  return { storageMap, cookieJar, dispatchedEvents };
}

const browserEnv = setupBrowserMock();

const localDemoMod = await import('../../src/lib/supabase/local-demo-client.ts');
const entitlementsMod = await import('../../src/lib/entitlements.ts');
const planGuardsMod = await import('../../src/lib/plan-guards.ts');
const upsellMod = await import('../../src/components/guide/demo-plan-upsell.ts');
const adminMod = await import('../../src/lib/supabase/admin.ts');
const middlewareMod = await import('../../src/middleware.ts');
const industriesMod = await import('../../src/lib/industries.ts');

const {
  LOCAL_DEMO_COOKIE,
  LOCAL_DEMO_INDUSTRY_COOKIE,
  LOCAL_DEMO_PLAN_COOKIE,
  enableLocalDemoMode,
  disableLocalDemoMode,
  switchLocalDemoPlan,
  switchLocalDemoIndustry,
  getLocalDemoConfig,
  getLocalDemoStats,
} = localDemoMod;
const { DEFAULT_PLANS, resolveOrgEntitlements } = entitlementsMod;
const { brandingCapabilities, canCreateProject } = planGuardsMod;
const { getSectionPlanGapSummary } = upsellMod;
const { getAuthenticatedContext } = adminMod;
const { middleware } = middlewareMod;
const { INDUSTRY_BLUEPRINTS, INDUSTRY_LIST } = industriesMod;

function makeMockRequest(pathname, { cookies = {}, headers = {} } = {}) {
  return {
    url: `https://figura.local${pathname}`,
    nextUrl: { pathname },
    headers: {
      get: (key) => headers[key.toLowerCase()] ?? headers[key] ?? null,
    },
    cookies: {
      get: (name) => (cookies[name] !== undefined ? { value: cookies[name] } : undefined),
      getAll: () => Object.entries(cookies).map(([name, value]) => ({ name, value })),
      set: () => {},
    },
  };
}

test('local-demo-client gestiona Plan + Rubro en cookies y localStorage preservando datos al cambiar plan', () => {
  browserEnv.storageMap.clear();
  browserEnv.cookieJar.clear();

  enableLocalDemoMode('construccion_arquitectura', 'free');
  assert.equal(browserEnv.cookieJar.get(LOCAL_DEMO_COOKIE), '1');
  assert.equal(browserEnv.cookieJar.get(LOCAL_DEMO_INDUSTRY_COOKIE), 'construccion_arquitectura');
  assert.equal(browserEnv.cookieJar.get(LOCAL_DEMO_PLAN_COOKIE), 'free');
  assert.deepEqual(getLocalDemoConfig(), {
    industryType: 'construccion_arquitectura',
    planTier: 'free',
  });
  assert.equal(getLocalDemoStats().planTier, 'free');

  // Cambiar a essential preserva rubro y actualiza módulos reales
  const essentialDb = switchLocalDemoPlan('essential');
  assert.equal(essentialDb.demo_plan_tier, 'essential');
  assert.equal(essentialDb.organization.subscription_tier, 'essential');
  assert.equal(essentialDb.organization.industry_type, 'construccion_arquitectura');
  assert.equal(browserEnv.cookieJar.get(LOCAL_DEMO_PLAN_COOKIE), 'essential');
  assert.ok(essentialDb.organization.selected_modules?.includes('mod_transactions_sii'));
  assert.equal(essentialDb.organization.selected_modules?.includes('mod_analytics_excel'), false);

  // Cambiar rubro preserva el plan 'essential' activo
  const miceDb = switchLocalDemoIndustry('turismo_mice');
  assert.equal(miceDb.organization.industry_type, 'turismo_mice');
  assert.equal(miceDb.demo_plan_tier, 'essential');
  assert.equal(miceDb.organization.subscription_tier, 'essential');
  assert.equal(browserEnv.cookieJar.get(LOCAL_DEMO_PLAN_COOKIE), 'essential');

  // Subir a scale habilita todos los módulos
  const scaleDb = switchLocalDemoPlan('scale');
  assert.equal(scaleDb.demo_plan_tier, 'scale');
  assert.ok(scaleDb.organization.selected_modules?.includes('mod_team_branding'));

  // Desactivar demo limpia todas las cookies
  disableLocalDemoMode();
  assert.equal(browserEnv.cookieJar.has(LOCAL_DEMO_COOKIE), false);
  assert.equal(browserEnv.cookieJar.has(LOCAL_DEMO_INDUSTRY_COOKIE), false);
  assert.equal(browserEnv.cookieJar.has(LOCAL_DEMO_PLAN_COOKIE), false);
});

test('plan-guards brandingCapabilities y canCreateProject respetan los 4 planes en Modo Demo', () => {
  const demoFree = resolveOrgEntitlements({
    id: 'demo-org',
    is_demo: true,
    subscription_tier: 'free',
    is_active: true,
  });
  const freeCaps = brandingCapabilities(demoFree);
  assert.equal(freeCaps.bankInfo, false);
  assert.equal(freeCaps.logo, false);
  assert.equal(freeCaps.whiteLabel, false);

  const freeProjectGuard = canCreateProject(demoFree, { activeCount: 2, monthlyCreatedCount: 2 });
  assert.equal(freeProjectGuard.allowed, false);
  assert.equal(freeProjectGuard.requiredPlan, 'essential');

  const demoEssential = resolveOrgEntitlements({
    id: 'demo-org',
    is_demo: true,
    subscription_tier: 'essential',
    is_active: true,
  });
  const essentialCaps = brandingCapabilities(demoEssential);
  assert.equal(essentialCaps.bankInfo, true);
  assert.equal(essentialCaps.logo, true);
  assert.equal(essentialCaps.portalLogo, false);
  assert.equal(essentialCaps.whiteLabel, false);

  const demoGrowth = resolveOrgEntitlements({
    id: 'demo-org',
    is_demo: true,
    subscription_tier: 'growth',
    is_active: true,
  });
  const growthCaps = brandingCapabilities(demoGrowth);
  assert.equal(growthCaps.bankInfo, true);
  assert.equal(growthCaps.logo, true);
  assert.equal(growthCaps.portalLogo, true);
  assert.equal(growthCaps.whiteLabel, false);
  assert.equal(growthCaps.customLegalFooter, false);

  const demoScale = resolveOrgEntitlements({
    id: 'demo-org',
    is_demo: true,
    subscription_tier: 'scale',
    is_active: true,
  });
  const scaleCaps = brandingCapabilities(demoScale);
  assert.equal(scaleCaps.bankInfo, true);
  assert.equal(scaleCaps.logo, true);
  assert.equal(scaleCaps.whiteLabel, true);
  assert.equal(scaleCaps.customLegalFooter, true);
  assert.equal(scaleCaps.multipleBankAccounts, true);
});

test('demo-plan-upsell cubre las 6 rutas x 4 planes con brechas y beneficios precisos', () => {
  const routes = ['/dashboard', '/costs', '/events', '/events/ev-1', '/treasury', '/analytics'];
  const expectedNext = {
    free: 'essential',
    essential: 'growth',
    growth: 'scale',
    scale: null,
  };

  for (const route of routes) {
    for (const tier of ['free', 'essential', 'growth', 'scale']) {
      const summary = getSectionPlanGapSummary(route, tier, DEFAULT_PLANS);
      assert.equal(summary.currentTier, tier);
      assert.equal(summary.nextTier, expectedNext[tier]);

      if (tier === 'scale') {
        assert.equal(summary.isTopPlan, true);
        assert.equal(summary.missingFeatures.length, 0);
        assert.equal(summary.targetSelectors.length, 0);
      } else {
        assert.equal(summary.isTopPlan, false);
        assert.ok(summary.missingFeatures.length >= 1, `${route} ${tier} debe reportar faltantes`);
        assert.ok(summary.upgradeBenefits.length >= 1, `${route} ${tier} debe reportar mejoras`);
        assert.ok(summary.nextPlanName);
        assert.ok(typeof summary.nextPlanPriceClp === 'number');
      }
    }
  }
});

test('admin getAuthenticatedContext opera sin variables Supabase cuando allowLocalDemo=true y respeta figura_demo_plan', async () => {
  const prevUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const prevAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  try {
    const anonReq = makeMockRequest('/api/ai/suggest-costs');
    const denied = await getAuthenticatedContext(anonReq, { allowLocalDemo: true });
    assert.equal(denied, null);

    const demoReq = makeMockRequest('/api/ai/suggest-costs', {
      cookies: {
        figura_local_demo_mode: '1',
        figura_demo_industry: 'ingenieria_hvac',
        figura_demo_plan: 'essential',
      },
    });
    const ctx = await getAuthenticatedContext(demoReq, { allowLocalDemo: true });
    assert.ok(ctx);
    assert.equal(ctx.organization?.is_demo, true);
    assert.equal(ctx.organization?.industry_type, 'ingenieria_hvac');
    assert.equal(ctx.organization?.subscription_tier, 'essential');
    assert.equal(ctx.organization?.selected_modules?.includes('mod_transactions_sii'), true);
    assert.equal(ctx.organization?.selected_modules?.includes('mod_analytics_excel'), false);
  } finally {
    if (prevUrl !== undefined) process.env.NEXT_PUBLIC_SUPABASE_URL = prevUrl;
    if (prevAnon !== undefined) process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = prevAnon;
  }
});

test('middleware protege rutas privadas, permite públicas y /account en Demo sin variables Supabase', async () => {
  const prevUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const prevAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  try {
    const publicRoutes = [
      '/',
      '/welcome',
      '/demo',
      '/login',
      '/register',
      '/reset-password',
      '/terms',
      '/privacy',
      '/q/demo-token-123',
      '/api/plans',
      '/api/fx',
      '/api/auth/callback',
      '/api/quotes/public/demo-token',
    ];
    for (const p of publicRoutes) {
      const res = await middleware(makeMockRequest(p));
      assert.equal(res.type, 'next', `Ruta pública ${p} debe pasar sin redirección`);
    }

    // Ruta privada sin sesión ni demo -> redirige a /login
    const dashAnon = await middleware(makeMockRequest('/dashboard'));
    assert.equal(dashAnon.type, 'redirect');
    assert.ok(dashAnon.location.endsWith('/login'));

    // API privada sin sesión -> 401
    const apiAnon = await middleware(makeMockRequest('/api/billing/checkout'));
    assert.equal(apiAnon.type, 'json');
    assert.equal(apiAnon.status, 401);

    // En Demo Local: /dashboard, /treasury y /account permitidas; /billing, /governance, /security redirigen a /dashboard
    for (const allowedDemo of ['/dashboard', '/treasury', '/account', '/api/ai/suggest-costs', '/api/parse-file']) {
      const res = await middleware(
        makeMockRequest(allowedDemo, { cookies: { figura_local_demo_mode: '1' } })
      );
      assert.equal(res.type, 'next', `Demo local debe permitir ${allowedDemo}`);
    }
    for (const blockedDemo of ['/billing', '/governance', '/security']) {
      const res = await middleware(
        makeMockRequest(blockedDemo, { cookies: { figura_local_demo_mode: '1' } })
      );
      assert.equal(res.type, 'redirect', `Demo local debe restringir ${blockedDemo}`);
      assert.ok(res.location.endsWith('/dashboard'));
    }
  } finally {
    if (prevUrl !== undefined) process.env.NEXT_PUBLIC_SUPABASE_URL = prevUrl;
    if (prevAnon !== undefined) process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = prevAnon;
  }
});

test('todos los 9 rubros tienen capabilityHighlights y planSpecialtyFeatures completos por nivel', () => {
  assert.equal(INDUSTRY_LIST.length, 9);
  for (const ind of INDUSTRY_LIST) {
    const bp = INDUSTRY_BLUEPRINTS[ind.id];
    assert.equal(bp.capabilityHighlights.length, 3, `${ind.id} debe tener 3 capabilityHighlights`);
    for (const tier of ['free', 'essential', 'growth', 'scale']) {
      assert.ok(
        Array.isArray(bp.planSpecialtyFeatures[tier]) &&
          bp.planSpecialtyFeatures[tier].length >= 2,
        `${ind.id} plan ${tier} debe tener >= 2 bullets diferenciadores`
      );
    }
    assert.match(
      bp.planSpecialtyFeatures.growth.join(' '),
      /logo/i,
      `${ind.id} growth debe explicar logo propio`
    );
  }
});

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

const MOCK_ADMIN_URL = 'test-mock-m12:supabase-admin';
const MOCK_NEXT_SERVER_URL = 'test-mock-m12:next-server';
const MOCK_SUPABASE_MW_URL = 'test-mock-m12:supabase-middleware';

const ALLOWED_ORG_SQL_COLUMNS = new Set([
  'id',
  'name',
  'slug',
  'invite_code',
  'legal_name',
  'rut',
  'subtitle',
  'location',
  'contact_email',
  'contact_phone',
  'logo_url',
  'bank_info',
  'is_demo',
  'is_active',
  'max_demo_events',
  'max_demo_costs',
  'created_at',
  'industry_type',
  'theme_preset',
  'operation_mode',
  'custom_terminology',
  'onboarding_completed',
  'is_exempt',
  'subscription_tier',
  'subscription_status',
  'selected_modules',
  'current_period_start',
  'current_period_end',
  'khipu_subscription_id',
  'subscription_annual_anchor_at',
  'subscription_uf_baseline',
  'subscription_locked_price_clp',
  'ai_calls_used',
  'ai_calls_reset_at',
  'honorarios_retention_policy',
  'tax_regime',
  'min_margin_pct',
  'uf_rate_clp',
  'usd_rate_clp',
  'white_label_footer',
  'hide_figura_branding',
  'require_mfa',
  'secondary_accounts',
  'billing_doc_type',
  'billing_rut',
  'billing_legal_name',
  'billing_giro',
  'billing_address',
  'billing_comuna',
  'billing_email',
]);

globalThis.__m12State = {
  organizations: [],
  profiles: [],
  organization_invitations: [],
  audit_logs: [],
  authContext: null,
  mwUser: null,
  mwProfile: null,
  rateLimitCounts: new Map(),
  auditOrFilters: [],
  lastOrgUpdatePayloads: [],
  allowedOrgSqlColumns: ALLOWED_ORG_SQL_COLUMNS,
};

function resetM12State() {
  globalThis.__m12State.organizations = [];
  globalThis.__m12State.profiles = [];
  globalThis.__m12State.organization_invitations = [];
  globalThis.__m12State.audit_logs = [];
  globalThis.__m12State.authContext = null;
  globalThis.__m12State.mwUser = null;
  globalThis.__m12State.mwProfile = null;
  globalThis.__m12State.rateLimitCounts = new Map();
  globalThis.__m12State.auditOrFilters = [];
  globalThis.__m12State.lastOrgUpdatePayloads = [];
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === '@/lib/supabase/admin') {
      return { url: MOCK_ADMIN_URL, shortCircuit: true };
    }
    if (specifier === 'next/server') {
      return { url: MOCK_NEXT_SERVER_URL, shortCircuit: true };
    }
    if (specifier === '@/lib/supabase/middleware') {
      return { url: MOCK_SUPABASE_MW_URL, shortCircuit: true };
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
              this._rawBody = typeof init.body === 'string' ? init.body : init.body ? JSON.stringify(init.body) : '';
              const cookieMap = new Map(Object.entries(init.cookies || {}));
              this.cookies = {
                get(name) {
                  return cookieMap.has(name) ? { name, value: cookieMap.get(name) } : undefined;
                },
                getAll() {
                  return Array.from(cookieMap.entries()).map(([name, value]) => ({ name, value }));
                },
              };
            }
            async text() { return this._rawBody; }
            async json() { return JSON.parse(this._rawBody || '{}'); }
          }

          function createCookieJar() {
            const jar = new Map();
            return {
              set(nameOrObj, val) {
                if (typeof nameOrObj === 'object' && nameOrObj !== null) {
                  jar.set(nameOrObj.name, nameOrObj);
                } else {
                  jar.set(nameOrObj, { name: nameOrObj, value: val });
                }
              },
              getAll() { return Array.from(jar.values()); },
            };
          }

          export class NextResponse {
            constructor(body, init = {}) {
              this._body = body;
              this.status = init.status ?? 200;
              this.headers = new Headers(init.headers || {});
              this.cookies = createCookieJar();
            }
            async text() {
              return typeof this._body === 'string' ? this._body : JSON.stringify(this._body);
            }
            async json() {
              return typeof this._body === 'string' ? JSON.parse(this._body) : this._body;
            }
            static json(body, init = {}) {
              return new NextResponse(body, init);
            }
            static next() {
              const res = new NextResponse('', { status: 200 });
              res.next = true;
              return res;
            }
            static redirect(targetUrl) {
              const res = new NextResponse('', { status: 307 });
              res.redirectUrl = String(targetUrl);
              return res;
            }
          }
        `,
      };
    }

    if (url === MOCK_SUPABASE_MW_URL) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          import { NextResponse } from 'next/server';
          export async function updateSession() {
            const state = globalThis.__m12State;
            const user = state.mwUser;
            const supabase = user
              ? {
                  auth: {
                    mfa: {
                      async getAuthenticatorAssuranceLevel() {
                        return { data: { currentLevel: user.aal || 'aal1' }, error: null };
                      },
                    },
                  },
                  from(table) {
                    return {
                      select() { return this; },
                      eq() { return this; },
                      async single() {
                        if (table === 'profiles') {
                          return { data: state.mwProfile, error: state.mwProfile ? null : { message: 'not found' } };
                        }
                        return { data: null, error: null };
                      },
                    };
                  },
                }
              : null;
            return {
              supabaseResponse: NextResponse.next(),
              user,
              supabase,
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
            const st = {
              op: 'select',
              payload: null,
              filters: [],
              head: false,
              countMode: null,
              rangeArgs: null,
              limitVal: null,
            };

            const exec = async () => {
              const db = globalThis.__m12State;
              const rows = db[table] || (db[table] = []);

              // Enforce strict SQL column check on organizations updates to catch non-existent terms_* columns
              if (table === 'organizations' && (st.op === 'update' || st.op === 'insert')) {
                const sample = Array.isArray(st.payload) ? st.payload[0] : st.payload;
                if (st.op === 'update') db.lastOrgUpdatePayloads.push({ ...sample });
                for (const key of Object.keys(sample || {})) {
                  if (!db.allowedOrgSqlColumns.has(key)) {
                    return {
                      data: null,
                      error: { code: 'PGRST204', message: "Could not find the '" + key + "' column of 'organizations'" },
                      count: null,
                    };
                  }
                }
              }

              const match = (row) => st.filters.every(([col, op, val]) => {
                if (op === 'eq') return row[col] === val;
                if (op === 'neq') return row[col] !== val;
                if (op === 'in') return Array.isArray(val) && val.includes(row[col]);
                if (op === 'is') return row[col] === val || (val === null && (row[col] === null || row[col] === undefined));
                if (op === 'gt') return new Date(row[col]).getTime() > new Date(val).getTime();
                if (op === 'lte') return new Date(row[col]).getTime() <= new Date(val).getTime();
                if (op === 'gte') return new Date(row[col]).getTime() >= new Date(val).getTime();
                if (op === 'ilike') {
                  const needle = String(val).replace(/%/g, '').toLowerCase();
                  return String(row[col] ?? '').toLowerCase().includes(needle);
                }
                return true;
              });

              if (st.op === 'insert') {
                const list = Array.isArray(st.payload) ? st.payload : [st.payload];
                const created = list.map((item) => {
                  const row = {
                    id: item.id || '00000000-0000-4000-8000-' + String(rows.length + 1).padStart(12, '0'),
                    created_at: item.created_at || new Date().toISOString(),
                    ...(table === 'organizations' ? { require_mfa: false, onboarding_completed: false } : {}),
                    ...item,
                  };
                  rows.push(row);
                  return row;
                });
                return { data: Array.isArray(st.payload) ? created : created[0], error: null, count: null };
              }

              if (st.op === 'upsert') {
                const item = st.payload;
                const idx = rows.findIndex((r) => r.id === item.id);
                const row = { created_at: new Date().toISOString(), ...item };
                if (idx >= 0) {
                  rows[idx] = { ...rows[idx], ...row };
                  return { data: rows[idx], error: null, count: null };
                }
                rows.push(row);
                return { data: row, error: null, count: null };
              }

              if (st.op === 'update') {
                const updated = [];
                for (let i = 0; i < rows.length; i++) {
                  if (match(rows[i])) {
                    rows[i] = { ...rows[i], ...st.payload };
                    updated.push(rows[i]);
                  }
                }
                return { data: updated, error: null, count: null };
              }

              if (st.op === 'delete') {
                const kept = [];
                const removed = [];
                for (const r of rows) {
                  if (match(r)) removed.push(r);
                  else kept.push(r);
                }
                db[table] = kept;
                return { data: removed, error: null, count: null };
              }

              let filtered = rows.filter(match);
              const total = filtered.length;
              if (st.rangeArgs) {
                filtered = filtered.slice(st.rangeArgs[0], st.rangeArgs[1] + 1);
              } else if (st.limitVal !== null) {
                filtered = filtered.slice(0, st.limitVal);
              }
              return {
                data: st.head ? null : filtered,
                error: null,
                count: st.countMode === 'exact' ? total : null,
              };
            };

            const builder = {
              select(_cols, opts) {
                if (opts?.count) st.countMode = opts.count;
                if (opts?.head) st.head = true;
                return builder;
              },
              insert(payload) { st.op = 'insert'; st.payload = payload; return builder; },
              upsert(payload) { st.op = 'upsert'; st.payload = payload; return builder; },
              update(payload) { st.op = 'update'; st.payload = payload; return builder; },
              delete() { st.op = 'delete'; return builder; },
              eq(col, val) { st.filters.push([col, 'eq', val]); return builder; },
              neq(col, val) { st.filters.push([col, 'neq', val]); return builder; },
              in(col, val) { st.filters.push([col, 'in', val]); return builder; },
              is(col, val) { st.filters.push([col, 'is', val]); return builder; },
              gt(col, val) { st.filters.push([col, 'gt', val]); return builder; },
              lte(col, val) { st.filters.push([col, 'lte', val]); return builder; },
              gte(col, val) { st.filters.push([col, 'gte', val]); return builder; },
              ilike(col, val) { st.filters.push([col, 'ilike', val]); return builder; },
              or(expr) {
                if (table === 'audit_logs') globalThis.__m12State.auditOrFilters.push(expr);
                return builder;
              },
              order() { return builder; },
              limit(n) { st.limitVal = n; return builder; },
              range(a, b) { st.rangeArgs = [a, b]; return builder; },
              async single() {
                const res = await exec();
                if (res.error) return res;
                const row = Array.isArray(res.data) ? (res.data[0] ?? null) : res.data;
                if (!row) return { data: null, error: { code: 'PGRST116', message: 'Not found' } };
                return { data: row, error: null };
              },
              async maybeSingle() {
                const res = await exec();
                if (res.error) return res;
                const row = Array.isArray(res.data) ? (res.data[0] ?? null) : res.data;
                return { data: row, error: null };
              },
              then(onFulfilled, onRejected) {
                return exec().then(onFulfilled, onRejected);
              },
            };
            return builder;
          }

          export function createAdminClient() {
            return {
              from(table) { return makeQuery(table); },
              auth: {
                admin: {
                  async createUser({ email }) {
                    return {
                      data: { user: { id: 'aaaaaaaa-aaaa-4aaa-8aaa-' + String(Date.now()).slice(-12).padStart(12, '0'), email } },
                      error: null,
                    };
                  },
                  async deleteUser() { return { data: {}, error: null }; },
                },
              },
              async rpc(name, params) {
                if (name === 'check_rate_limit_rpc') {
                  const counts = globalThis.__m12State.rateLimitCounts;
                  const next = (counts.get(params.p_key) || 0) + 1;
                  counts.set(params.p_key, next);
                  return { data: next <= params.p_limit, error: null };
                }
                return { data: null, error: null };
              },
            };
          }

          export async function getAuthenticatedContext() {
            return globalThis.__m12State.authContext;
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

const { NextRequest } = await import('next/server');
const middlewareMod = await import('../../src/middleware.ts');
const saasStorageMod = await import('../../src/lib/saas-storage.ts');
const registerOwnerRoute = await import('../../src/app/api/auth/register-owner/route.ts');
const invitationsRoute = await import('../../src/app/api/admin/invitations/route.ts');
const redeemInviteRoute = await import('../../src/app/api/auth/redeem-invite/route.ts');
const auditLibMod = await import('../../src/lib/audit.ts');
const auditRoute = await import('../../src/app/api/audit/route.ts');

test('M12.1 — SQL migration 20261211 fixes P0-SQL-1..4 and P1-SEC-8 cleanly and idempotently', () => {
  const sqlPath = path.join(
    repoRoot,
    'supabase',
    'migrations',
    '20261211_zero_trust_rls_and_storage_fix.sql'
  );
  assert.ok(fs.existsSync(sqlPath), 'Migration 20261211 must exist');
  const sql = fs.readFileSync(sqlPath, 'utf8');

  // P0-SQL-1: is_service_role_or_postgres without SECURITY DEFINER current_user bypass
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.is_service_role_or_postgres\(\)/);
  assert.match(sql, /current_setting\('role', true\) = 'service_role'/);
  assert.match(sql, /NOT IN \('anon', 'authenticated'\)/);
  assert.equal(
    /current_user\s+IN\s*\(\s*'postgres'/i.test(sql),
    false,
    'Migration 20261211 must never use current_user IN (postgres, supabase_admin)'
  );
  for (const fn of [
    'check_mfa_assurance',
    'check_mfa_assurance_strict',
    'guard_events_write',
    'guard_event_items_write',
    'guard_profiles_update',
    'guard_organizations_update',
  ]) {
    assert.match(sql, new RegExp(`CREATE OR REPLACE FUNCTION public\\.${fn}\\(`));
  }

  // P0-SQL-2: dynamic DROP POLICY loop over pg_policies for storage.objects facturas + strict AAL2 policies
  assert.match(sql, /FROM pg_policies[\s\S]*schemaname = 'storage'[\s\S]*tablename = 'objects'/);
  assert.match(sql, /ILIKE '%facturas%'/);
  assert.match(sql, /CREATE POLICY "facturas_select_org" ON storage\.objects[\s\S]*public\.check_mfa_assurance_strict\(\)/);
  assert.match(sql, /CREATE POLICY "facturas_insert_org" ON storage\.objects[\s\S]*public\.check_mfa_assurance_strict\(\)/);
  assert.match(sql, /CREATE POLICY "facturas_delete_org" ON storage\.objects[\s\S]*public\.check_mfa_assurance_strict\(\)/);

  // P0-SQL-3 & P1-SEC-8: guard_organizations_update pins require_mfa and validates logo_url
  assert.match(sql, /NEW\.require_mfa\s*:=\s*OLD\.require_mfa;/);
  assert.match(sql, /\^data:image\/\(png\|jpeg\|jpg\|webp\);base64,/);
  assert.match(sql, /supabase\\\.co\/storage\/v1\/object\/public\//);

  // P0-SQL-4: can_org_insert_event_item(p_event_id UUID) SECURITY DEFINER + non-recursive event_items_insert
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.can_org_insert_event_item\(p_event_id UUID\)[\s\S]*SECURITY DEFINER/);
  const policyMatch = sql.match(/CREATE POLICY "event_items_insert" ON public\.event_items[\s\S]*?;/);
  assert.ok(policyMatch, 'event_items_insert policy must be recreated');
  assert.match(policyMatch[0], /public\.can_org_insert_event_item\(event_id\)/);
  assert.equal(
    /FROM\s+public\.event_items/i.test(policyMatch[0]),
    false,
    'event_items_insert must not query public.event_items inline (42P17 recursion)'
  );
});

test('M12.2 — CSRF isSameOriginMutation accepts 127.0.0.1:3100 and X-Forwarded-Host proxies while blocking evil origins & cross-site', async () => {
  resetM12State();

  // 1. Same-origin via Host: 127.0.0.1:3100 even when request.nextUrl.origin is http://localhost:3100
  const loopbackReq = new NextRequest('http://localhost:3100/api/auth/register-owner', {
    method: 'POST',
    headers: {
      origin: 'http://127.0.0.1:3100',
      host: '127.0.0.1:3100',
      'sec-fetch-site': 'same-origin',
    },
    body: {},
  });
  const loopbackRes = await middlewareMod.middleware(loopbackReq);
  assert.equal(loopbackRes.status, 200, 'Origin matching Host (127.0.0.1:3100) must pass CSRF');

  // 2. Same-origin via reverse proxy X-Forwarded-Host + X-Forwarded-Proto
  const proxyReq = new NextRequest('http://localhost:3100/api/auth/redeem-invite', {
    method: 'POST',
    headers: {
      origin: 'https://app.figura.cl',
      host: '127.0.0.1:3100',
      'x-forwarded-host': 'app.figura.cl',
      'x-forwarded-proto': 'https',
      'sec-fetch-site': 'same-origin',
    },
    body: {},
  });
  const proxyRes = await middlewareMod.middleware(proxyReq);
  assert.equal(proxyRes.status, 200, 'Origin matching X-Forwarded-Host/Proto must pass CSRF');

  // 3. Cross-origin Origin: https://evil.example must return 403
  const evilOriginReq = new NextRequest('http://127.0.0.1:3100/api/billing/checkout', {
    method: 'POST',
    headers: {
      origin: 'https://evil.example',
      host: '127.0.0.1:3100',
    },
    body: {},
  });
  const evilOriginRes = await middlewareMod.middleware(evilOriginReq);
  assert.equal(evilOriginRes.status, 403);

  // 4. Sec-Fetch-Site: cross-site must ALWAYS return 403 even with matching Origin
  const crossSiteReq = new NextRequest('http://127.0.0.1:3100/api/billing/checkout', {
    method: 'POST',
    headers: {
      origin: 'http://127.0.0.1:3100',
      host: '127.0.0.1:3100',
      'sec-fetch-site': 'cross-site',
    },
    body: {},
  });
  const crossSiteRes = await middlewareMod.middleware(crossSiteReq);
  assert.equal(crossSiteRes.status, 403);

  // 5. Missing Origin with cross-origin Referer must return 403
  const evilRefererReq = new NextRequest('http://127.0.0.1:3100/api/billing/checkout', {
    method: 'POST',
    headers: {
      referer: 'https://evil.example/csrf-page',
      host: '127.0.0.1:3100',
    },
    body: {},
  });
  const evilRefererRes = await middlewareMod.middleware(evilRefererReq);
  assert.equal(evilRefererRes.status, 403);
});

test('M12.3 — register-owner persists SQL require_mfa=true + Ley 21.719 terms_* across onboarding, and middleware allows Step 3 checkout before onboarding_completed', async () => {
  resetM12State();

  // 1. Register new owner
  const regReq = new NextRequest('http://127.0.0.1:3100/api/auth/register-owner', {
    method: 'POST',
    headers: { 'x-forwarded-for': '198.51.100.77' },
    body: {
      companyName: 'Constructora Test MFA SpA',
      email: 'owner-mfa@test-m12.cl',
      password: 'PasswordSegura123!',
      fullName: 'Ignacio Owner',
      acceptLegalTerms: true,
      termsVersion: '2026-12',
    },
  });
  const regRes = await registerOwnerRoute.POST(regReq);
  assert.equal(regRes.status, 200);
  const regJson = await regRes.json();
  assert.equal(regJson.success, true);

  const createdOrg = globalThis.__m12State.organizations[0];
  assert.equal(createdOrg.require_mfa, true, 'SQL organizations.require_mfa must be true');
  assert.equal(createdOrg.onboarding_completed, false);
  assert.equal(createdOrg.bank_info.__saas_config.require_mfa, true);
  assert.ok(createdOrg.bank_info.__saas_config.terms_accepted_at, 'terms_accepted_at must be persisted in __saas_config');
  assert.equal(createdOrg.bank_info.__saas_config.terms_version, '2026-12');
  assert.equal(createdOrg.bank_info.__saas_config.terms_accepted_by, 'owner-mfa@test-m12.cl');

  // Verify nativePatch never tried to write non-existent terms_* SQL columns
  for (const patchPayload of globalThis.__m12State.lastOrgUpdatePayloads) {
    assert.equal('terms_accepted_at' in patchPayload, false);
    assert.equal('terms_version' in patchPayload, false);
    assert.equal('terms_accepted_by' in patchPayload, false);
  }

  // 2. Simulate POST /api/onboarding/complete updating SaaS config without passing require_mfa or terms_*
  const updatedOrg = await saasStorageMod.updateOrganizationSaasConfig(createdOrg.id, {
    industry_type: 'construccion_arquitectura',
    theme_preset: 'sapphire_executive',
    operation_mode: 'project',
    onboarding_completed: true,
  });
  assert.equal(updatedOrg.require_mfa, true, 'onboarding/complete must NOT overwrite require_mfa back to false');
  assert.equal(createdOrg.require_mfa, true);
  assert.equal(createdOrg.bank_info.__saas_config.require_mfa, true);
  assert.equal(createdOrg.bank_info.__saas_config.terms_version, '2026-12');
  assert.equal(createdOrg.bank_info.__saas_config.terms_accepted_by, 'owner-mfa@test-m12.cl');

  // 3. Middleware MFA gate before vs after onboarding_completed
  globalThis.__m12State.mwUser = {
    id: 'user-owner-1',
    email: 'owner-mfa@test-m12.cl',
    email_confirmed_at: '2026-12-07T00:00:00Z',
    factors: [], // unenrolled
  };
  globalThis.__m12State.mwProfile = {
    status: 'active',
    role: 'owner',
    is_super_admin: false,
    organization_id: createdOrg.id,
    organizations: {
      ...createdOrg,
      onboarding_completed: false,
      require_mfa: true,
    },
  };

  // Before onboarding_completed: /api/billing/checkout and /api/onboarding/complete pass, /api/billing/payments is 403
  const step3CheckoutRes = await middlewareMod.middleware(
    new NextRequest('http://127.0.0.1:3100/api/billing/checkout', {
      method: 'POST',
      headers: { origin: 'http://127.0.0.1:3100', host: '127.0.0.1:3100' },
    })
  );
  assert.equal(step3CheckoutRes.status, 200, 'Step 3 /api/billing/checkout must pass while !onboarding_completed');

  const blockedPaymentsRes = await middlewareMod.middleware(
    new NextRequest('http://127.0.0.1:3100/api/billing/payments', { method: 'GET' })
  );
  assert.equal(blockedPaymentsRes.status, 403);
  assert.equal((await blockedPaymentsRes.json()).mfaEnrollmentRequired, true);

  // After onboarding_completed: /api/billing/checkout is 403 mfaEnrollmentRequired and /dashboard redirects to /security?mfa_required=1
  globalThis.__m12State.mwProfile.organizations.onboarding_completed = true;

  const postOnbCheckoutRes = await middlewareMod.middleware(
    new NextRequest('http://127.0.0.1:3100/api/billing/checkout', {
      method: 'POST',
      headers: { origin: 'http://127.0.0.1:3100', host: '127.0.0.1:3100' },
    })
  );
  assert.equal(postOnbCheckoutRes.status, 403);
  assert.equal((await postOnbCheckoutRes.json()).mfaEnrollmentRequired, true);

  const dashRedirectRes = await middlewareMod.middleware(
    new NextRequest('http://127.0.0.1:3100/dashboard', { method: 'GET' })
  );
  assert.equal(dashRedirectRes.status, 307);
  assert.ok(dashRedirectRes.redirectUrl.endsWith('/security?mfa_required=1'));

  // 4. onboarding/page.tsx defers persistPersonalization until AFTER Step 3 checkout and handles mfaEnrollmentRequired redirect cleanly
  const onboardingSrc = fs.readFileSync(
    path.join(repoRoot, 'src', 'app', 'onboarding', 'page.tsx'),
    'utf8'
  );
  const nextFnMatch = onboardingSrc.match(/const handleNextToPlans[\s\S]*?setStep\(3\);[\s\S]*?\};/);
  assert.ok(nextFnMatch, 'handleNextToPlans must advance to step 3');
  assert.equal(
    nextFnMatch[0].includes('persistPersonalization'),
    false,
    'handleNextToPlans must NOT call persistPersonalization before Step 3 checkout'
  );
  const checkoutFnMatch = onboardingSrc.match(/const handleCheckout[\s\S]*?setCheckoutLoading\(null\);[\s\S]*?\};/);
  assert.ok(checkoutFnMatch, 'handleCheckout must exist');
  const checkoutIdx = checkoutFnMatch[0].indexOf("'/api/billing/checkout'");
  const persistIdx = checkoutFnMatch[0].indexOf('persistPersonalization()');
  assert.ok(
    checkoutIdx > -1 && persistIdx > checkoutIdx,
    'handleCheckout must call /api/billing/checkout BEFORE persistPersonalization()'
  );
  assert.match(onboardingSrc, /mfaEnrollmentRequired[\s\S]{0,120}\/security\?mfa_required=1/);
});

test('M12.4 — Invitations hardening: no rate-limit double counting, default member role, pending seat quota, and owner-invite revoke protection', async () => {
  resetM12State();

  const essentialOrgId = '11111111-1111-4111-8111-111111111111';
  const scaleOrgId = '22222222-2222-4222-8222-222222222222';
  const futureIso = new Date(Date.now() + 20 * 86_400_000).toISOString();

  const essentialOrg = {
    id: essentialOrgId,
    name: 'Esencial SpA',
    slug: 'esencial-spa',
    is_demo: false,
    is_active: true,
    is_exempt: false,
    subscription_tier: 'essential',
    subscription_status: 'active',
    selected_modules: [],
    current_period_end: futureIso,
    bank_info: {},
  };
  const scaleOrg = {
    id: scaleOrgId,
    name: 'Escala Corp SpA',
    slug: 'escala-corp',
    is_demo: false,
    is_active: true,
    is_exempt: false,
    subscription_tier: 'scale',
    subscription_status: 'active',
    selected_modules: [],
    current_period_end: futureIso,
    bank_info: {},
  };

  globalThis.__m12State.organizations.push(essentialOrg, scaleOrg);
  globalThis.__m12State.profiles.push(
    {
      id: 'owner-ess-1',
      email: 'owner@esencial.cl',
      role: 'owner',
      status: 'active',
      organization_id: essentialOrgId,
      is_super_admin: false,
    },
    {
      id: 'owner-scale-1',
      email: 'owner@escala.cl',
      role: 'owner',
      status: 'active',
      organization_id: scaleOrgId,
      is_super_admin: false,
    },
    {
      id: 'admin-scale-1',
      email: 'admin@escala.cl',
      role: 'admin',
      status: 'active',
      organization_id: scaleOrgId,
      is_super_admin: false,
    }
  );

  // 1. Omitting role on essential (< scale) defaults to 'member' -> 201 (not 403 granular RBAC error)
  globalThis.__m12State.authContext = {
    userId: 'owner-ess-1',
    email: 'owner@esencial.cl',
    profile: globalThis.__m12State.profiles[0],
    organization: essentialOrg,
  };
  const firstInvRes = await invitationsRoute.POST(
    new NextRequest('http://127.0.0.1:3100/api/admin/invitations', {
      method: 'POST',
      body: { email: 'alice@esencial.cl', sendEmail: false },
    })
  );
  assert.equal(firstInvRes.status, 201, 'Omitting role on essential must default to member and succeed');
  const firstInvJson = await firstInvRes.json();
  assert.equal(firstInvJson.invitation.role, 'member');

  // 2. Pending non-expired invitation counts toward maxUsers=2 -> 2nd distinct email blocked with 403
  const overQuotaRes = await invitationsRoute.POST(
    new NextRequest('http://127.0.0.1:3100/api/admin/invitations', {
      method: 'POST',
      body: { email: 'bob@esencial.cl', role: 'member', sendEmail: false },
    })
  );
  assert.equal(overQuotaRes.status, 403, 'Active (1) + Pending (1) == maxUsers (2) must block new invite');
  assert.equal((await overQuotaRes.json()).upgradeRequired, true);

  // 2b. Re-issuing invitation for the SAME pending email (alice@esencial.cl) is allowed (replaces previous)
  const reissueSameEmailRes = await invitationsRoute.POST(
    new NextRequest('http://127.0.0.1:3100/api/admin/invitations', {
      method: 'POST',
      body: { email: 'alice@esencial.cl', role: 'member', sendEmail: false },
    })
  );
  assert.equal(reissueSameEmailRes.status, 201, 'Re-issuing for same email replaces prior pending invite');

  // 2c. Expired pending invitation does NOT consume quota
  for (const inv of globalThis.__m12State.organization_invitations) {
    if (inv.organization_id === essentialOrgId && inv.status === 'pending') {
      inv.expires_at = new Date(Date.now() - 60_000).toISOString();
    }
  }
  const afterExpireRes = await invitationsRoute.POST(
    new NextRequest('http://127.0.0.1:3100/api/admin/invitations', {
      method: 'POST',
      body: { email: 'bob@esencial.cl', role: 'member', sendEmail: false },
    })
  );
  assert.equal(afterExpireRes.status, 201, 'Expired invitations must not consume maxUsers quota');

  // 3. DELETE /api/admin/invitations: admin cannot revoke pending owner invitation (403)
  globalThis.__m12State.authContext = {
    userId: 'owner-scale-1',
    email: 'owner@escala.cl',
    profile: globalThis.__m12State.profiles[1],
    organization: scaleOrg,
  };
  const ownerInvRes = await invitationsRoute.POST(
    new NextRequest('http://127.0.0.1:3100/api/admin/invitations', {
      method: 'POST',
      body: { email: 'co-owner@escala.cl', role: 'owner', sendEmail: false },
    })
  );
  assert.equal(ownerInvRes.status, 201);
  const ownerInviteId = (await ownerInvRes.json()).invitation.id;

  const memberInvRes = await invitationsRoute.POST(
    new NextRequest('http://127.0.0.1:3100/api/admin/invitations', {
      method: 'POST',
      body: { email: 'equipo@escala.cl', role: 'member', sendEmail: false },
    })
  );
  assert.equal(memberInvRes.status, 201);
  const memberInviteId = (await memberInvRes.json()).invitation.id;

  // Switch caller to non-owner admin
  globalThis.__m12State.authContext = {
    userId: 'admin-scale-1',
    email: 'admin@escala.cl',
    profile: globalThis.__m12State.profiles[2],
    organization: scaleOrg,
  };
  const adminRevokeOwnerRes = await invitationsRoute.DELETE(
    new NextRequest(`http://127.0.0.1:3100/api/admin/invitations?id=${ownerInviteId}`, {
      method: 'DELETE',
    })
  );
  assert.equal(adminRevokeOwnerRes.status, 403, 'Non-owner admin must be blocked (403) from revoking owner invite');

  // Admin CAN revoke member invite
  const adminRevokeMemberRes = await invitationsRoute.DELETE(
    new NextRequest(`http://127.0.0.1:3100/api/admin/invitations?id=${memberInviteId}`, {
      method: 'DELETE',
    })
  );
  assert.equal(adminRevokeMemberRes.status, 200);

  // Owner CAN revoke owner invite
  globalThis.__m12State.authContext = {
    userId: 'owner-scale-1',
    email: 'owner@escala.cl',
    profile: globalThis.__m12State.profiles[1],
    organization: scaleOrg,
  };
  const ownerRevokeOwnerRes = await invitationsRoute.DELETE(
    new NextRequest(`http://127.0.0.1:3100/api/admin/invitations?id=${ownerInviteId}`, {
      method: 'DELETE',
    })
  );
  assert.equal(ownerRevokeOwnerRes.status, 200);

  // 4. Rate-limit single counting on GET & POST /api/auth/redeem-invite
  const previewIp = '203.0.113.10';
  for (let i = 1; i <= 15; i++) {
    const res = await redeemInviteRoute.GET(
      new NextRequest('http://127.0.0.1:3100/api/auth/redeem-invite?token=INVALID', {
        method: 'GET',
        headers: { 'x-forwarded-for': previewIp },
      })
    );
    assert.equal(res.status, 404, `GET preview #${i} should not hit 429 prematurely (limit=15)`);
  }
  const preview16 = await redeemInviteRoute.GET(
    new NextRequest('http://127.0.0.1:3100/api/auth/redeem-invite?token=INVALID', {
      method: 'GET',
      headers: { 'x-forwarded-for': previewIp },
    })
  );
  assert.equal(preview16.status, 429, 'GET preview #16 must hit 429');

  const redeemIp = '203.0.113.20';
  for (let i = 1; i <= 8; i++) {
    const res = await redeemInviteRoute.POST(
      new NextRequest('http://127.0.0.1:3100/api/auth/redeem-invite', {
        method: 'POST',
        headers: { 'x-forwarded-for': redeemIp },
        body: { token: 'DUO-2026', email: `user${i}@test.cl`, password: 'Password123!', acceptLegalTerms: true },
      })
    );
    assert.equal(res.status, 400, `POST redeem #${i} should not hit 429 prematurely (limit=8)`);
  }
  const redeem9 = await redeemInviteRoute.POST(
    new NextRequest('http://127.0.0.1:3100/api/auth/redeem-invite', {
      method: 'POST',
      headers: { 'x-forwarded-for': redeemIp },
      body: { token: 'DUO-2026', email: 'user9@test.cl', password: 'Password123!', acceptLegalTerms: true },
    })
  );
  assert.equal(redeem9.status, 429, 'POST redeem #9 must hit 429');
});

test('M12.5 — Audit bundle hygiene (zero admin.ts import in audit.ts) and PostgREST .or() search sanitization', async () => {
  resetM12State();

  // 1. audit.ts must have ZERO references to supabase/admin or createAdminClient
  const auditSrc = fs.readFileSync(path.join(repoRoot, 'src', 'lib', 'audit.ts'), 'utf8');
  assert.equal(auditSrc.includes('supabase/admin'), false, 'audit.ts must never import supabase/admin');
  assert.equal(auditSrc.includes('createAdminClient'), false, 'audit.ts must never reference createAdminClient');

  // 1b. admin.ts includes browser runtime guard, registers serverAuditWriter symbol, and aligns Step 3 checkout MFA gate
  const adminSrc = fs.readFileSync(path.join(repoRoot, 'src', 'lib', 'supabase', 'admin.ts'), 'utf8');
  assert.match(adminSrc, /typeof window !== 'undefined' && typeof process\?\.versions\?\.node === 'undefined'/);
  assert.match(adminSrc, /Symbol\.for\('figura\.serverAuditWriter'\)/);
  assert.match(adminSrc, /\/api\/billing\/checkout[\s\S]{0,60}!orgOnboardingCompleted/);

  // 2. registerServerAuditWriter enables server-side logAudit without importing admin.ts
  const captured = [];
  auditLibMod.registerServerAuditWriter(async (payload) => {
    captured.push(payload);
    return { ok: true, id: 'audit-reg-1' };
  });
  const logRes = await auditLibMod.logAudit({
    action: 'policy_change',
    entityType: 'organization',
    organizationId: '11111111-1111-4111-8111-111111111111',
    entityLabel: 'Test Policy',
  });
  assert.equal(logRes.ok, true);
  assert.equal(logRes.id, 'audit-reg-1');
  assert.equal(captured.length, 1);

  // 3. GET /api/audit strips (),.%_ from search filter before .or(...)
  const scaleOrgId = '33333333-3333-4333-8333-333333333333';
  const scaleOrg = {
    id: scaleOrgId,
    name: 'Audit Scale SpA',
    slug: 'audit-scale',
    is_demo: false,
    is_active: true,
    is_exempt: false,
    subscription_tier: 'scale',
    subscription_status: 'active',
    selected_modules: [],
    current_period_end: new Date(Date.now() + 20 * 86_400_000).toISOString(),
    bank_info: {},
  };
  globalThis.__m12State.organizations.push(scaleOrg);
  globalThis.__m12State.authContext = {
    userId: 'owner-audit-1',
    email: 'owner@audit.cl',
    profile: {
      id: 'owner-audit-1',
      email: 'owner@audit.cl',
      role: 'owner',
      status: 'active',
      organization_id: scaleOrgId,
      is_super_admin: false,
    },
    organization: scaleOrg,
  };

  const searchRes = await auditRoute.GET(
    new NextRequest(
      'http://127.0.0.1:3100/api/audit?search=' + encodeURIComponent('foo),id.eq.123(%_bar'),
      { method: 'GET' }
    )
  );
  assert.equal(searchRes.status, 200);
  assert.equal(globalThis.__m12State.auditOrFilters.length, 1);
  const orExpr = globalThis.__m12State.auditOrFilters[0];
  assert.equal(
    orExpr,
    'entity_label.ilike.%fooideq123bar%,actor_email.ilike.%fooideq123bar%,action.ilike.%fooideq123bar%'
  );

  // 4. POST /api/audit inserts directly into audit_logs
  const postAuditRes = await auditRoute.POST(
    new NextRequest('http://127.0.0.1:3100/api/audit', {
      method: 'POST',
      body: {
        action: 'export_csv',
        entity_type: 'audit_logs',
        entity_label: 'Exportación verificada',
      },
    })
  );
  assert.equal(postAuditRes.status, 201);
  const postAuditJson = await postAuditRes.json();
  assert.equal(postAuditJson.ok, true);
  assert.equal(globalThis.__m12State.audit_logs.length, 1);
});

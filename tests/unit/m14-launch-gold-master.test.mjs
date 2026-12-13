import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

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

const MOCK_ADMIN_URL = 'test-mock-m14:supabase-admin';
const MOCK_NEXT_SERVER_URL = 'test-mock-m14:next-server';
const MOCK_SUPABASE_MW_URL = 'test-mock-m14:supabase-middleware';
const MOCK_NEXT_OG_URL = 'test-mock-m14:next-og';

globalThis.__m14State = {
  organizations: [],
  billing_payments: [],
  events: [],
  event_items: [],
  audit_logs: [],
  saas_automation_logs: [],
  saas_email_suppressions: [],
  saas_email_outbox: [],
  subscription_plans: [],
  subscription_addons: [],
  saas_expenses: [],
  saas_dte_queue: [],
  authContext: null,
  mwUser: null,
  mwProfile: null,
  rateLimitCounts: new Map(),
  claimedPaymentIds: [],
  forceDbThrowOnTable: null,
};

function resetM14State() {
  globalThis.__m14State.organizations = [];
  globalThis.__m14State.billing_payments = [];
  globalThis.__m14State.events = [];
  globalThis.__m14State.event_items = [];
  globalThis.__m14State.audit_logs = [];
  globalThis.__m14State.saas_automation_logs = [];
  globalThis.__m14State.saas_email_suppressions = [];
  globalThis.__m14State.saas_email_outbox = [];
  globalThis.__m14State.subscription_plans = [];
  globalThis.__m14State.subscription_addons = [];
  globalThis.__m14State.saas_expenses = [];
  globalThis.__m14State.saas_dte_queue = [];
  globalThis.__m14State.authContext = null;
  globalThis.__m14State.mwUser = null;
  globalThis.__m14State.mwProfile = null;
  globalThis.__m14State.rateLimitCounts = new Map();
  globalThis.__m14State.claimedPaymentIds = [];
  globalThis.__m14State.forceDbThrowOnTable = null;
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
    if (specifier === 'next/og') {
      return { url: MOCK_NEXT_OG_URL, shortCircuit: true };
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
    if (url === MOCK_NEXT_OG_URL) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          export class ImageResponse {
            constructor(element, options = {}) {
              this.element = element;
              this.options = options;
            }
          }
        `,
      };
    }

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
              this._rawBody =
                typeof init.body === 'string'
                  ? init.body
                  : init.body !== undefined
                  ? JSON.stringify(init.body)
                  : '';
              const cookieMap = new Map(Object.entries(init.cookies || {}));
              if (cookieMap.size === 0) {
                const rawCookie = this.headers.get('cookie') || '';
                for (const part of rawCookie.split(';')) {
                  const idx = part.indexOf('=');
                  if (idx > 0) {
                    cookieMap.set(part.slice(0, idx).trim(), part.slice(idx + 1).trim());
                  }
                }
              }
              this.cookies = {
                get(name) {
                  return cookieMap.has(name) ? { name, value: cookieMap.get(name) } : undefined;
                },
                getAll() {
                  return Array.from(cookieMap.entries()).map(([name, value]) => ({ name, value }));
                },
              };
            }
            async text() {
              return this._rawBody;
            }
            async json() {
              return JSON.parse(this._rawBody || '{}');
            }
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
              getAll() {
                return Array.from(jar.values());
              },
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
            const state = globalThis.__m14State;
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
                          return {
                            data: state.mwProfile,
                            error: state.mwProfile ? null : { message: 'not found' },
                          };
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
              const db = globalThis.__m14State;
              if (db.forceDbThrowOnTable === table) {
                throw new Error(
                  'FATAL: password authentication failed for user "postgres" at 10.0.4.12:5432 (SUPABASE_SERVICE_ROLE_KEY=secret_leak_test)'
                );
              }

              const rows = db[table] || (db[table] = []);

              const match = (row) =>
                st.filters.every(([col, op, val]) => {
                  if (op === 'eq') return row[col] === val;
                  if (op === 'neq') return row[col] !== val;
                  if (op === 'in') return Array.isArray(val) && val.includes(row[col]);
                  if (op === 'is')
                    return (
                      row[col] === val ||
                      (val === null && (row[col] === null || row[col] === undefined))
                    );
                  if (op === 'gt') return new Date(row[col]).getTime() > new Date(val).getTime();
                  if (op === 'lt') return new Date(row[col]).getTime() < new Date(val).getTime();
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
                    id:
                      item.id ||
                      '00000000-0000-4000-8000-' + String(rows.length + 1).padStart(12, '0'),
                    created_at: item.created_at || new Date().toISOString(),
                    ...item,
                  };
                  rows.push(row);
                  return row;
                });
                return {
                  data: Array.isArray(st.payload) ? created : created[0],
                  error: null,
                  count: null,
                };
              }

              if (st.op === 'upsert') {
                const list = Array.isArray(st.payload) ? st.payload : [st.payload];
                const upserted = list.map((item) => {
                  const idx = rows.findIndex(
                    (r) =>
                      (item.id && r.id === item.id) ||
                      (item.idempotency_key && r.idempotency_key === item.idempotency_key)
                  );
                  const row = {
                    id:
                      item.id ||
                      '00000000-0000-4000-8000-' + String(rows.length + 1).padStart(12, '0'),
                    created_at: new Date().toISOString(),
                    ...item,
                  };
                  if (idx >= 0) {
                    rows[idx] = { ...rows[idx], ...row };
                    return rows[idx];
                  }
                  rows.push(row);
                  return row;
                });
                return {
                  data: Array.isArray(st.payload) ? upserted : upserted[0],
                  error: null,
                  count: null,
                };
              }

              if (st.op === 'update') {
                const updated = [];
                for (let i = 0; i < rows.length; i++) {
                  if (match(rows[i])) {
                    const prevStatus = rows[i].status;
                    rows[i] = { ...rows[i], ...st.payload };
                    if (
                      table === 'billing_payments' &&
                      prevStatus === 'pending' &&
                      rows[i].status === 'paid'
                    ) {
                      db.claimedPaymentIds.push(rows[i].id);
                    }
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
              lt(col, val) { st.filters.push([col, 'lt', val]); return builder; },
              lte(col, val) { st.filters.push([col, 'lte', val]); return builder; },
              gte(col, val) { st.filters.push([col, 'gte', val]); return builder; },
              ilike(col, val) { st.filters.push([col, 'ilike', val]); return builder; },
              or() { return builder; },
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
              from(table) {
                return makeQuery(table);
              },
              storage: {
                from() {
                  return {
                    async upload(storagePath) {
                      return { data: { path: storagePath }, error: null };
                    },
                    async createSignedUrl(storagePath, ttl) {
                      return {
                        data: { signedUrl: 'https://storage.figura.test/' + storagePath + '?exp=' + ttl },
                        error: null,
                      };
                    },
                  };
                },
              },
              async rpc(name, params) {
                if (name === 'check_rate_limit_rpc') {
                  const counts = globalThis.__m14State.rateLimitCounts;
                  const next = (counts.get(params.p_key) || 0) + 1;
                  counts.set(params.p_key, next);
                  return { data: next <= params.p_limit, error: null };
                }
                return { data: null, error: null };
              },
            };
          }

          export async function getAuthenticatedContext() {
            return globalThis.__m14State.authContext;
          }

          export async function ensureFiguraHqOrganization() {
            return null;
          }

          export async function writeServerAuditLog(payload) {
            if (!payload?.organizationId) return { ok: false };
            const admin = createAdminClient();
            const { data } = await admin
              .from('audit_logs')
              .insert({
                organization_id: payload.organizationId,
                actor_id: payload.actor?.id ?? null,
                actor_email: payload.actor?.email ?? null,
                actor_role: payload.actor?.role ?? null,
                action: payload.action,
                entity_type: payload.entityType,
                entity_id: payload.entityId ?? null,
                entity_label: payload.entityLabel ?? null,
                before_data: payload.before ?? null,
                after_data: payload.after ?? null,
                metadata: payload.metadata ?? null,
                ip_address: payload.ipAddress ?? null,
              })
              .select('id')
              .single();
            return { ok: true, id: data?.id };
          }

          globalThis[Symbol.for('figura.serverAuditWriter')] = writeServerAuditLog;
        `,
      };
    }

    if (url.startsWith('file://') && url.endsWith('.tsx')) {
      const filePath = fileURLToPath(url);
      const rawSource = fs.readFileSync(filePath, 'utf8');
      const transpiled = ts.transpileModule(rawSource, {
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

    return nextLoad(url, context);
  },
});

const { NextRequest } = await import('next/server');
const khipuMod = await import('../../src/lib/khipu.ts');
const khipuWebhookRoute = await import('../../src/app/api/webhooks/khipu/route.ts');
const aiOptimizerMod = await import('../../src/lib/ai-optimizer.ts');
const saasFinanceMod = await import('../../src/lib/saas-finance-engine.ts');
const mailerMod = await import('../../src/lib/autonomous-mailer.ts');
const quoteAcceptRoute = await import('../../src/app/api/quotes/public/[token]/accept/route.ts');
const quoteShareRoute = await import('../../src/app/api/quotes/share/route.ts');
const fileValidationMod = await import('../../src/lib/file-validation.ts');
const proxyMod = await import('../../src/proxy.ts');
const constantsMod = await import('../../src/lib/constants.ts');
const robotsMod = await import('../../src/app/robots.ts');
const manifestMod = await import('../../src/app/manifest.ts');
const ogImageMod = await import('../../src/app/opengraph-image.tsx');

function signKhipuWebhookPayload(rawBody, secret, timestampSec = Math.floor(Date.now() / 1000)) {
  const sig = crypto
    .createHmac('sha256', secret.trim())
    .update(`${timestampSec}.${rawBody}`, 'utf8')
    .digest('base64');
  return `t=${timestampSec},s=${sig}`;
}

test('M14.1 — Khipu API v3.0 Real Webhook (no type/status), String Amount Coercion & 64 KB 413 Cap', async () => {
  resetM14State();

  const prevWebhookSecret = process.env.KHIPU_WEBHOOK_SECRET;
  const prevApiKey = process.env.KHIPU_API_KEY;
  const prevFetch = globalThis.fetch;

  const webhookSecret = 'khipu_whsec_m14_gold_master_secret';
  const khipuApiKey = 'khipu_api_key_m14_test';

  let mockKhipuApiAmount = '39990.0';
  globalThis.fetch = async (input) => {
    const urlStr = typeof input === 'string' ? input : input.url;
    if (urlStr.startsWith('https://payment-api.khipu.com/v3/payments/')) {
      const paymentId = decodeURIComponent(urlStr.split('/').pop() || '');
      return new Response(
        JSON.stringify({
          payment_id: paymentId,
          status: 'done',
          amount: mockKhipuApiAmount,
          currency: 'CLP',
          transaction_id:
            paymentId === 'khp_mismatch_002' ? 'FIGURA-ESS-MISMATCH-002' : 'FIGURA-ESS-REAL-001',
          conciliation_date: '2026-12-12T22:30:00Z',
          receiver_id: 492817,
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }
    return new Response(JSON.stringify({}), { status: 200 });
  };

  try {
    process.env.KHIPU_WEBHOOK_SECRET = webhookSecret;
    process.env.KHIPU_API_KEY = khipuApiKey;

    assert.equal(khipuMod.KHIPU_WEBHOOK_MAX_BYTES, 65_536);

    // Direct verification of getKhipuPaymentStatus string-amount coercion ("39990.0" -> 39990)
    const coercedStatus = await khipuMod.getKhipuPaymentStatus('khp_real_001');
    assert.equal(typeof coercedStatus.amount, 'number');
    assert.equal(coercedStatus.amount, 39990);
    assert.equal(coercedStatus.conciliation_date, '2026-12-12T22:30:00Z');
    assert.equal(coercedStatus.receiver_id, 492817);

    // Seed tenant + 2 pending payment orders
    const orgId = '11111111-2222-4333-8444-555555555555';
    globalThis.__m14State.organizations.push({
      id: orgId,
      name: 'Constructora Volcán SpA',
      slug: 'constructora-volcan',
      is_demo: false,
      is_active: true,
      is_exempt: false,
      subscription_tier: 'free',
      subscription_status: 'active',
      selected_modules: [],
      bank_info: {},
    });
    globalThis.__m14State.billing_payments.push(
      {
        id: 'pay-row-001',
        organization_id: orgId,
        tier: 'essential',
        selected_modules: [],
        amount_clp: 39990,
        currency: 'CLP',
        status: 'pending',
        khipu_payment_id: 'khp_real_001',
        transaction_id: 'FIGURA-ESS-REAL-001',
      },
      {
        id: 'pay-row-002',
        organization_id: orgId,
        tier: 'essential',
        selected_modules: [],
        amount_clp: 39990,
        currency: 'CLP',
        status: 'pending',
        khipu_payment_id: 'khp_mismatch_002',
        transaction_id: 'FIGURA-ESS-MISMATCH-002',
      }
    );

    // 1. Real Khipu API v3.0 webhook payload WITHOUT `type` or `status` activates subscription
    const realV3PayloadObj = {
      api_version: '3.0',
      notification_id: 'notif_v3_001',
      payment_id: 'khp_real_001',
      conciliation_date: '2026-12-12T22:30:00Z',
      amount: '39990.0',
      currency: 'CLP',
      transaction_id: 'FIGURA-ESS-REAL-001',
    };
    assert.equal('type' in realV3PayloadObj, false);
    assert.equal('status' in realV3PayloadObj, false);

    const rawValidBody = JSON.stringify(realV3PayloadObj);
    const validReq = new NextRequest('https://figura.cl/api/webhooks/khipu', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-khipu-signature': signKhipuWebhookPayload(rawValidBody, webhookSecret),
      },
      body: rawValidBody,
    });

    const validRes = await khipuWebhookRoute.POST(validReq);
    assert.equal(validRes.status, 200, 'Valid Khipu v3.0 webhook without type/status must return 200');
    const validJson = await validRes.json();
    assert.equal(validJson.received, true);
    assert.equal(validJson.idempotent, false);
    assert.deepEqual(
      globalThis.__m14State.claimedPaymentIds,
      ['pay-row-001'],
      'claimAndActivateBillingPayment must claim pay-row-001'
    );
    assert.equal(globalThis.__m14State.billing_payments[0].status, 'paid');
    assert.equal(globalThis.__m14State.organizations[0].subscription_tier, 'essential');
    assert.equal(globalThis.__m14State.organizations[0].subscription_status, 'active');

    // 2. Authoritative Khipu API returning string amount "1000.0" when expectedAmountClp is 39990 -> HTTP 400
    mockKhipuApiAmount = '1000.0';
    const mismatchPayload = JSON.stringify({
      payment_id: 'khp_mismatch_002',
      conciliation_date: '2026-12-12T22:35:00Z',
      amount: '39990.0',
      currency: 'CLP',
      transaction_id: 'FIGURA-ESS-MISMATCH-002',
    });
    const mismatchReq = new NextRequest('https://figura.cl/api/webhooks/khipu', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-khipu-signature': signKhipuWebhookPayload(mismatchPayload, webhookSecret),
      },
      body: mismatchPayload,
    });
    const mismatchRes = await khipuWebhookRoute.POST(mismatchReq);
    assert.equal(mismatchRes.status, 400);
    const mismatchJson = await mismatchRes.json();
    assert.match(mismatchJson.error, /Monto en Khipu API no coincide/);
    assert.equal(
      globalThis.__m14State.billing_payments[1].status,
      'pending',
      'Mismatched authoritative Khipu amount must NEVER claim or activate payment'
    );

    // 3. Payload exceeding KHIPU_WEBHOOK_MAX_BYTES (65,536 bytes) rejected with HTTP 413 BEFORE JSON.parse
    const origJsonParse = JSON.parse;
    let jsonParseCalls = 0;
    JSON.parse = (...args) => {
      jsonParseCalls += 1;
      return origJsonParse(...args);
    };
    try {
      const oversizedHeaderReq = new NextRequest('https://figura.cl/api/webhooks/khipu', {
        method: 'POST',
        headers: {
          'content-length': String(khipuMod.KHIPU_WEBHOOK_MAX_BYTES + 1),
        },
        body: '{"unclosed":',
      });
      const resHeader413 = await khipuWebhookRoute.POST(oversizedHeaderReq);
      assert.equal(resHeader413.status, 413);
      assert.equal(jsonParseCalls, 0, 'JSON.parse must not execute when Content-Length > 65536');

      const oversizedStreamBody = `INVALID_JSON_${'X'.repeat(khipuMod.KHIPU_WEBHOOK_MAX_BYTES + 64)}`;
      const oversizedBodyReq = new NextRequest('https://figura.cl/api/webhooks/khipu', {
        method: 'POST',
        body: oversizedStreamBody,
      });
      const resBody413 = await khipuWebhookRoute.POST(oversizedBodyReq);
      assert.equal(resBody413.status, 413);
      assert.equal(jsonParseCalls, 0, 'JSON.parse must not execute when rawBody byteLength > 65536');
    } finally {
      JSON.parse = origJsonParse;
    }
  } finally {
    globalThis.fetch = prevFetch;
    if (prevWebhookSecret === undefined) delete process.env.KHIPU_WEBHOOK_SECRET;
    else process.env.KHIPU_WEBHOOK_SECRET = prevWebhookSecret;
    if (prevApiKey === undefined) delete process.env.KHIPU_API_KEY;
    else process.env.KHIPU_API_KEY = prevApiKey;
  }
});

test('M14.2 — Valid Gemini 4 / 3.5 Cascade & Zero AST Circular Import Cycles in src/lib/', () => {
  // 1. Validate AI_ENGINE_PROFILES across all 8 tasks + GEMINI_MODEL_RATES_USD_PER_1M coverage
  const expectedTasks = [
    'ocr',
    'draft_edit',
    'draft_document',
    'suggest_costs',
    'optimize_margins',
    'financial_advisor',
    'demo_sandbox',
    'support_agent',
  ];
  const profiles = aiOptimizerMod.AI_ENGINE_PROFILES;
  assert.deepEqual(Object.keys(profiles).sort(), [...expectedTasks].sort());

  const rates = saasFinanceMod.GEMINI_MODEL_RATES_USD_PER_1M;
  assert.ok(rates && typeof rates === 'object', 'GEMINI_MODEL_RATES_USD_PER_1M must be exported');
  assert.ok(
    rates['gemini-4-argon'] && rates['gemini-4-argon'].input > 0 && rates['gemini-4-argon'].output > 0,
    'GEMINI_MODEL_RATES_USD_PER_1M must cover gemini-4-argon'
  );
  assert.ok(
    rates['gemini-3.1-flash-lite'] &&
      rates['gemini-3.1-flash-lite'].input > 0 &&
      rates['gemini-3.1-flash-lite'].output > 0,
    'GEMINI_MODEL_RATES_USD_PER_1M must cover gemini-3.1-flash-lite'
  );

  for (const taskKey of expectedTasks) {
    const models = profiles[taskKey]?.models;
    assert.ok(Array.isArray(models) && models.length >= 2, `Task ${taskKey} must define model cascade`);
    for (const modelId of models) {
      assert.notEqual(modelId, 'gemini-3.8-flash', `Task ${taskKey} contains nonexistent gemini-3.8-flash`);
      assert.equal(
        modelId.startsWith('gemini-2.'),
        false,
        `Task ${taskKey} contains deprecated gemini-2.* model: ${modelId}`
      );
      assert.equal(
        modelId.startsWith('gemini-1.'),
        false,
        `Task ${taskKey} contains deprecated gemini-1.* model: ${modelId}`
      );
      assert.ok(
        modelId in rates,
        `Model ${modelId} in AI_ENGINE_PROFILES.${taskKey} must have explicit cost rate in GEMINI_MODEL_RATES_USD_PER_1M`
      );
    }
  }

  // 2. Static TypeScript AST graph analysis across all files in src/lib/ (Tarjan SCC)
  const libDir = path.join(repoRoot, 'src', 'lib');
  function collectLibSourceFiles(dir) {
    const collected = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        collected.push(...collectLibSourceFiles(fullPath));
      } else if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.endsWith('.d.ts')) {
        collected.push(path.normalize(fullPath));
      }
    }
    return collected;
  }

  const libFiles = collectLibSourceFiles(libDir);
  assert.ok(libFiles.length >= 40, `Expected >= 40 source files in src/lib/, found ${libFiles.length}`);
  const libFileSet = new Set(libFiles);

  function resolveLibImport(fromFile, specifier) {
    let candidateBase = null;
    if (specifier.startsWith('@/lib/')) {
      candidateBase = path.join(libDir, specifier.slice('@/lib/'.length));
    } else if (specifier.startsWith('./') || specifier.startsWith('../')) {
      candidateBase = path.resolve(path.dirname(fromFile), specifier);
    } else {
      return null;
    }

    const candidates = [
      candidateBase,
      `${candidateBase}.ts`,
      `${candidateBase}.tsx`,
      path.join(candidateBase, 'index.ts'),
      path.join(candidateBase, 'index.tsx'),
    ].map((c) => path.normalize(c));

    for (const c of candidates) {
      if (libFileSet.has(c)) {
        return c;
      }
    }
    return null;
  }

  const adjacency = new Map(libFiles.map((f) => [f, new Set()]));
  for (const filePath of libFiles) {
    const content = fs.readFileSync(filePath, 'utf8');
    const sourceFile = ts.createSourceFile(
      filePath,
      content,
      ts.ScriptTarget.Latest,
      true,
      filePath.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS
    );

    const visit = (node) => {
      if (
        (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
        node.moduleSpecifier &&
        ts.isStringLiteral(node.moduleSpecifier)
      ) {
        const resolved = resolveLibImport(filePath, node.moduleSpecifier.text);
        if (resolved && resolved !== filePath) {
          adjacency.get(filePath).add(resolved);
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(sourceFile);
  }

  // Tarjan's Strongly Connected Components algorithm
  let currentIndex = 0;
  const nodeIndex = new Map();
  const lowLink = new Map();
  const onStack = new Set();
  const stack = [];
  const circularSccs = [];

  function strongConnect(v) {
    nodeIndex.set(v, currentIndex);
    lowLink.set(v, currentIndex);
    currentIndex += 1;
    stack.push(v);
    onStack.add(v);

    for (const w of adjacency.get(v) || []) {
      if (!nodeIndex.has(w)) {
        strongConnect(w);
        lowLink.set(v, Math.min(lowLink.get(v), lowLink.get(w)));
      } else if (onStack.has(w)) {
        lowLink.set(v, Math.min(lowLink.get(v), nodeIndex.get(w)));
      }
    }

    if (lowLink.get(v) === nodeIndex.get(v)) {
      const scc = [];
      let w;
      do {
        w = stack.pop();
        onStack.delete(w);
        scc.push(path.relative(libDir, w).replace(/\\/g, '/'));
      } while (w !== v);
      if (scc.length > 1) {
        circularSccs.push(scc);
      }
    }
  }

  for (const f of libFiles) {
    if (!nodeIndex.has(f)) {
      strongConnect(f);
    }
  }

  assert.deepEqual(
    circularSccs,
    [],
    `Detected circular import SCCs (> 1) inside src/lib/: ${JSON.stringify(circularSccs)}`
  );
});

test('M14.3 — Contractual Lock & White-Label B2B Notifications on /q/[token]', async () => {
  resetM14State();

  const prevResendKey = process.env.RESEND_API_KEY;
  const prevSupaUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const prevSupaRole = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const prevFetch = globalThis.fetch;

  const capturedEmails = [];
  globalThis.fetch = async (input, init) => {
    const urlStr = typeof input === 'string' ? input : input.url;
    if (urlStr === 'https://api.resend.com/emails') {
      capturedEmails.push({
        headers: init?.headers || {},
        body: JSON.parse(String(init?.body || '{}')),
      });
      return new Response(JSON.stringify({ id: `re_m14_${capturedEmails.length}` }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    return new Response(JSON.stringify({}), { status: 200 });
  };

  try {
    process.env.RESEND_API_KEY = 're_test_m14_white_label';
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://mock-m14.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service_role_m14';

    const futureIso = new Date(Date.now() + 30 * 86_400_000).toISOString();
    const scaleOrg = {
      id: '99999999-8888-4777-8666-555555555555',
      name: 'Constructora Austral SpA',
      slug: 'constructora-austral',
      legal_name: 'Constructora Austral Ingeniería SpA',
      contact_email: 'comercial@austral-ing.cl',
      is_demo: false,
      is_active: true,
      is_exempt: false,
      subscription_tier: 'scale',
      subscription_status: 'active',
      selected_modules: [],
      current_period_end: futureIso,
      hide_figura_branding: true,
      white_label_footer: 'Constructora Austral SpA · Confidencial · Propuesta vinculante bajo NDA',
      bank_info: {},
    };
    globalThis.__m14State.organizations.push(scaleOrg);

    const quoteToken = 'qtok_m14_contractual_lock_001';
    globalThis.__m14State.events.push({
      id: 'ev-m14-quote-001',
      organization_id: scaleOrg.id,
      name: 'Edificio Corporativo Las Condes',
      status: 'planning',
      quote_token: quoteToken,
      quote_status: 'sent',
      deleted_at: null,
      quote_metadata: {
        snapshot_total_clp: 14_500_000,
        quote_expires_at: futureIso,
      },
    });

    // 1a. POST /api/quotes/public/[token]/accept rejects omitted acceptedTerms (undefined) with HTTP 400
    const missingTermsReq = new NextRequest(
      `https://figura.cl/api/quotes/public/${quoteToken}/accept`,
      {
        method: 'POST',
        headers: { 'x-forwarded-for': '198.51.100.10' },
        body: {
          decision: 'accepted',
          name: 'Carolina Méndez',
          rut: '11.111.111-1',
          email: 'cmendez@mandante.cl',
          // acceptedTerms intentionally omitted (undefined)
        },
      }
    );
    const missingTermsRes = await quoteAcceptRoute.POST(missingTermsReq, {
      params: Promise.resolve({ token: quoteToken }),
    });
    assert.equal(missingTermsRes.status, 400, 'Omitted acceptedTerms must return HTTP 400');

    // 1b. Unexpected DB throw is sanitized into generic HTTP 500 without leaking raw err.message
    globalThis.__m14State.forceDbThrowOnTable = 'events';
    const dbCrashReq = new NextRequest(
      `https://figura.cl/api/quotes/public/${quoteToken}/accept`,
      {
        method: 'POST',
        headers: { 'x-forwarded-for': '198.51.100.11' },
        body: {
          decision: 'accepted',
          name: 'Carolina Méndez',
          rut: '11.111.111-1',
          email: 'cmendez@mandante.cl',
          acceptedTerms: true,
        },
      }
    );
    const dbCrashRes = await quoteAcceptRoute.POST(dbCrashReq, {
      params: Promise.resolve({ token: quoteToken }),
    });
    assert.equal(dbCrashRes.status, 500);
    const dbCrashBodyText = JSON.stringify(await dbCrashRes.json());
    assert.equal(/postgres|10\.0\.4\.12|secret_leak_test|password/i.test(dbCrashBodyText), false);
    assert.match(dbCrashBodyText, /Error interno al registrar aceptación digital/);
    globalThis.__m14State.forceDbThrowOnTable = null;

    // 1c & 2. Valid acceptance succeeds (200), promotes status, and dispatches strictly White-Label notifications
    const validAcceptReq = new NextRequest(
      `https://figura.cl/api/quotes/public/${quoteToken}/accept`,
      {
        method: 'POST',
        headers: { 'x-forwarded-for': '198.51.100.12' },
        body: {
          decision: 'accepted',
          name: 'Carolina Méndez',
          rut: '11.111.111-1',
          email: 'cmendez@mandante.cl',
          notes: 'OC #88412 aprobada por directorio.',
          acceptedTerms: true,
        },
      }
    );
    const validAcceptRes = await quoteAcceptRoute.POST(validAcceptReq, {
      params: Promise.resolve({ token: quoteToken }),
    });
    assert.equal(validAcceptRes.status, 200);
    const validAcceptJson = await validAcceptRes.json();
    assert.equal(validAcceptJson.ok, true);
    assert.equal(validAcceptJson.quote_status, 'accepted');
    assert.equal(validAcceptJson.status, 'approved');

    // Both B2B org alert and White-Label client receipt must have been dispatched
    assert.equal(capturedEmails.length, 2, 'Expected B2B org alert + client acceptance receipt');
    const clientReceiptPayload = capturedEmails.find((e) =>
      Array.isArray(e.body.to) && e.body.to.includes('cmendez@mandante.cl')
    );
    assert.ok(clientReceiptPayload, 'Client receipt email must be sent to clientEmail');

    assert.equal(
      /figura/i.test(clientReceiptPayload.body.subject),
      false,
      `White-label client receipt subject leaked FIGURA: ${clientReceiptPayload.body.subject}`
    );
    assert.equal(
      /figura/i.test(clientReceiptPayload.body.html),
      false,
      'White-label client receipt HTML header/body/footer must completely omit FIGURA'
    );
    assert.equal(
      /figura/i.test(clientReceiptPayload.body.text),
      false,
      'White-label client receipt plain-text body/footer must completely omit FIGURA'
    );
    assert.ok(
      clientReceiptPayload.body.html.includes(scaleOrg.white_label_footer) &&
        clientReceiptPayload.body.text.includes(scaleOrg.white_label_footer),
      'White-label client receipt must render custom whiteLabelFooter'
    );

    // Direct invocation of sendQuoteDecisionNotifications also verifies White-Label contract
    capturedEmails.length = 0;
    const directNotifyRes = await mailerMod.sendQuoteDecisionNotifications({
      decision: 'accepted',
      eventId: 'ev-direct-wl',
      eventName: 'Planta Solar Atacama',
      organizationName: 'Ingeniería Solar SpA',
      organizationContactEmail: 'ventas@solar-ing.cl',
      clientName: 'Roberto Soto',
      clientRut: '11.111.111-1',
      clientEmail: 'rsoto@minera.cl',
      hideFiguraBranding: true,
      whiteLabelFooter: 'Ingeniería Solar SpA · Documento Oficial',
      quoteUrl: 'https://figura.cl/q/tok-wl',
    });
    assert.equal(directNotifyRes.orgAlert?.status, 'sent');
    assert.equal(directNotifyRes.clientReceipt?.status, 'sent');
    const directClientMail = capturedEmails.find((e) => e.body.to.includes('rsoto@minera.cl'));
    assert.ok(directClientMail);
    assert.equal(/figura/i.test(directClientMail.body.subject), false);
    assert.equal(/figura/i.test(directClientMail.body.html), false);
    assert.equal(/figura/i.test(directClientMail.body.text), false);

    // 3. DELETE /api/quotes/share contractual lock on accepted quote
    globalThis.__m14State.authContext = {
      userId: 'user-comercial-1',
      email: 'ejecutivo@austral-ing.cl',
      profile: {
        id: 'user-comercial-1',
        email: 'ejecutivo@austral-ing.cl',
        role: 'comercial',
        status: 'active',
        organization_id: scaleOrg.id,
        is_super_admin: false,
      },
      organization: scaleOrg,
    };

    const comercialDeleteRes = await quoteShareRoute.DELETE(
      new NextRequest(
        `https://figura.cl/api/quotes/share?eventId=ev-m14-quote-001&reopenAccepted=1`,
        { method: 'DELETE' }
      )
    );
    assert.equal(comercialDeleteRes.status, 403, 'comercial user must NEVER revoke an accepted quote');
    const comercialDeleteJson = await comercialDeleteRes.json();
    assert.equal(comercialDeleteJson.lockedAcceptedQuote, true);
    assert.equal(globalThis.__m14State.events[0].quote_status, 'accepted');

    // Owner without ?reopenAccepted=1 is also protected against accidental click
    globalThis.__m14State.authContext = {
      userId: 'user-owner-1',
      email: 'socio@austral-ing.cl',
      profile: {
        id: 'user-owner-1',
        email: 'socio@austral-ing.cl',
        role: 'owner',
        status: 'active',
        organization_id: scaleOrg.id,
        is_super_admin: false,
      },
      organization: scaleOrg,
    };
    const ownerNoParamRes = await quoteShareRoute.DELETE(
      new NextRequest(`https://figura.cl/api/quotes/share?eventId=ev-m14-quote-001`, {
        method: 'DELETE',
      })
    );
    assert.equal(ownerNoParamRes.status, 403);
    assert.equal((await ownerNoParamRes.json()).lockedAcceptedQuote, true);

    // Owner WITH ?reopenAccepted=1 succeeds and records immutable audit log
    const auditCountBefore = globalThis.__m14State.audit_logs.length;
    const ownerReopenRes = await quoteShareRoute.DELETE(
      new NextRequest(
        `https://figura.cl/api/quotes/share?eventId=ev-m14-quote-001&reopenAccepted=1`,
        { method: 'DELETE' }
      )
    );
    assert.equal(ownerReopenRes.status, 200);
    const ownerReopenJson = await ownerReopenRes.json();
    assert.equal(ownerReopenJson.ok, true);
    assert.equal(ownerReopenJson.revoked, true);
    assert.equal(globalThis.__m14State.events[0].quote_status, 'draft');
    assert.equal(globalThis.__m14State.events[0].quote_token, null);

    await new Promise((r) => setTimeout(r, 15));
    assert.ok(
      globalThis.__m14State.audit_logs.length > auditCountBefore,
      'Reopening accepted quote must record an audit trail entry'
    );
    const reopenAudit = globalThis.__m14State.audit_logs[globalThis.__m14State.audit_logs.length - 1];
    assert.equal(reopenAudit.action, 'update');
    assert.equal(reopenAudit.entity_type, 'quote');
    assert.equal(reopenAudit.actor_role, 'owner');
    assert.equal(reopenAudit.metadata?.revoked, true);
    assert.equal(reopenAudit.metadata?.reopened_accepted_quote, true);
  } finally {
    globalThis.fetch = prevFetch;
    if (prevResendKey === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = prevResendKey;
    if (prevSupaUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = prevSupaUrl;
    if (prevSupaRole === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = prevSupaRole;
  }
});

test('M14.4 — Image Magic Bytes, Next.js 16 src/proxy.ts Production CSRF & CI/Turn-Key Invariants', async () => {
  resetM14State();

  // 1. validateImageMagicBytes accepts valid PNG/JPEG/WEBP/HEIC and rejects HTML/EXE/4-byte truncated
  const validPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
  const validJpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
  const validWebp = Buffer.from([
    0x52, 0x49, 0x46, 0x46,
    0x24, 0x00, 0x00, 0x00,
    0x57, 0x45, 0x42, 0x50,
    0x56, 0x50, 0x38, 0x20,
  ]);
  const validHeic = Buffer.from([
    0x00, 0x00, 0x00, 0x18,
    0x66, 0x74, 0x79, 0x70, // 'ftyp'
    0x68, 0x65, 0x69, 0x63, // 'heic'
    0x00, 0x00, 0x00, 0x00,
  ]);

  assert.deepEqual(fileValidationMod.validateImageMagicBytes(validPng, 'factura.png', 'image/png'), {
    valid: true,
    detectedMime: 'image/png',
  });
  assert.deepEqual(fileValidationMod.validateImageMagicBytes(validJpeg, 'boleta.jpg', 'image/jpeg'), {
    valid: true,
    detectedMime: 'image/jpeg',
  });
  assert.deepEqual(fileValidationMod.validateImageMagicBytes(validWebp, 'scan.webp', 'image/webp'), {
    valid: true,
    detectedMime: 'image/webp',
  });
  assert.deepEqual(fileValidationMod.validateImageMagicBytes(validHeic, 'foto.heic', 'image/heic'), {
    valid: true,
    detectedMime: 'image/heic',
  });

  const spoofedHtml = Buffer.from('<!DOCTYPE html><html><body><script>alert(1)</script></body></html>', 'utf8');
  const spoofedExe = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00]); // MZ PE header
  const truncated4BytePng = Buffer.from([0x89, 0x50, 0x4e, 0x47]);

  assert.equal(fileValidationMod.validateImageMagicBytes(spoofedHtml, 'xss.png', 'image/png').valid, false);
  assert.equal(fileValidationMod.validateImageMagicBytes(spoofedExe, 'payload.jpg', 'image/jpeg').valid, false);
  assert.equal(
    fileValidationMod.validateImageMagicBytes(truncated4BytePng, 'truncated.png', 'image/png').valid,
    false
  );

  // 2. Next.js 16 src/proxy.ts convention + NODE_ENV=production CSRF invariants
  assert.equal(
    fs.existsSync(path.join(repoRoot, 'src', 'middleware.ts')),
    false,
    'Deprecated src/middleware.ts must NOT exist on Next.js 16.5'
  );
  assert.equal(typeof proxyMod.proxy, 'function', 'src/proxy.ts must export proxy');
  assert.equal(
    typeof proxyMod.isSameOriginMutation,
    'function',
    'src/proxy.ts must export isSameOriginMutation'
  );

  const prevNodeEnv = process.env.NODE_ENV;
  const prevSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  try {
    process.env.NODE_ENV = 'production';
    delete process.env.NEXT_PUBLIC_SITE_URL;

    // Missing Origin AND Referer with sb- session cookie and Sec-Fetch-Site !== 'same-origin' -> REJECTED
    const headerlessSessionMutation = new NextRequest('https://figura.cl/api/billing/checkout', {
      method: 'POST',
      headers: {
        host: 'figura.cl',
      },
      cookies: {
        'sb-figura-auth-token': 'eyJhbGciOiJIUzI1NiJ9.session',
      },
      body: { tier: 'growth' },
    });
    assert.equal(
      proxyMod.isSameOriginMutation(headerlessSessionMutation),
      false,
      'Production isSameOriginMutation must reject headerless mutating /api/ requests carrying sb- session cookies'
    );
    const csrfBlockedRes = await proxyMod.proxy(headerlessSessionMutation);
    assert.equal(csrfBlockedRes.status, 403);

    // Same-site (subdomain) without Origin/Referer and sb- cookie is also rejected when Sec-Fetch-Site !== 'same-origin'
    const sameSiteNoOriginReq = new NextRequest('https://figura.cl/api/billing/checkout', {
      method: 'POST',
      headers: {
        host: 'figura.cl',
        'sec-fetch-site': 'same-site',
        cookie: 'sb-proj-auth-token=abc123',
      },
      body: {},
    });
    assert.equal(proxyMod.isSameOriginMutation(sameSiteNoOriginReq), false);

    // Untrusted x-forwarded-host spoofing in production is ignored -> REJECTED
    const spoofedForwardedHostReq = new NextRequest('https://figura.cl/api/billing/checkout', {
      method: 'POST',
      headers: {
        origin: 'https://evil-attacker.example',
        host: 'figura.cl',
        'x-forwarded-host': 'evil-attacker.example',
        'x-forwarded-proto': 'https',
      },
      cookies: {
        'sb-figura-auth-token': 'eyJhbGciOiJIUzI1NiJ9.session',
      },
      body: {},
    });
    assert.equal(
      proxyMod.isSameOriginMutation(spoofedForwardedHostReq),
      false,
      'Production isSameOriginMutation must ignore untrusted x-forwarded-host'
    );
    assert.equal((await proxyMod.proxy(spoofedForwardedHostReq)).status, 403);

    // Legitimate same-origin production request passes CSRF
    const legitimateProdReq = new NextRequest('https://figura.cl/api/auth/register-owner', {
      method: 'POST',
      headers: {
        origin: 'https://figura.cl',
        host: 'figura.cl',
        'sec-fetch-site': 'same-origin',
      },
      body: {},
    });
    assert.equal(proxyMod.isSameOriginMutation(legitimateProdReq), true);

    // 3. CI workflows, robots.ts, opengraph-image.tsx, manifest.ts & resolveCanonicalSiteUrl()
    assert.equal(
      constantsMod.resolveCanonicalSiteUrl(),
      'https://figura.cl',
      'resolveCanonicalSiteUrl() must default to https://figura.cl when NEXT_PUBLIC_SITE_URL is unset'
    );
    process.env.NEXT_PUBLIC_SITE_URL = 'javascript:alert(1)';
    assert.equal(constantsMod.resolveCanonicalSiteUrl(), 'https://figura.cl');
    delete process.env.NEXT_PUBLIC_SITE_URL;

    const keepAlivePath = path.join(repoRoot, '.github', 'workflows', 'supabase-keep-alive.yml');
    const ciPath = path.join(repoRoot, '.github', 'workflows', 'ci.yml');
    assert.ok(fs.existsSync(keepAlivePath), 'supabase-keep-alive.yml must exist');
    assert.ok(fs.existsSync(ciPath), '.github/workflows/ci.yml must exist');

    const keepAliveYml = fs.readFileSync(keepAlivePath, 'utf8');
    assert.equal(
      /\.supabase\.co/i.test(keepAliveYml),
      false,
      'supabase-keep-alive.yml must contain zero hardcoded .supabase.co URLs'
    );
    assert.equal(
      /sb_publishable_/i.test(keepAliveYml),
      false,
      'supabase-keep-alive.yml must contain zero hardcoded sb_publishable_ keys'
    );
    assert.match(keepAliveYml, /secrets\.NEXT_PUBLIC_SUPABASE_URL/);
    assert.match(keepAliveYml, /secrets\.NEXT_PUBLIC_SUPABASE_ANON_KEY/);

    const robotsConfig = robotsMod.default();
    const rulesList = Array.isArray(robotsConfig.rules) ? robotsConfig.rules : [robotsConfig.rules];
    const disallowed = new Set(rulesList.flatMap((r) => (Array.isArray(r.disallow) ? r.disallow : [r.disallow])));
    for (const requiredDisallow of ['/especialidad', '/mfa-challenge', '/pending', '/reset-password']) {
      assert.equal(
        disallowed.has(requiredDisallow),
        true,
        `src/app/robots.ts must disallow ${requiredDisallow}`
      );
    }
    assert.equal(robotsConfig.sitemap, 'https://figura.cl/sitemap.xml');

    assert.ok(fs.existsSync(path.join(repoRoot, 'src', 'app', 'opengraph-image.tsx')));
    assert.deepEqual(ogImageMod.size, { width: 1200, height: 630 });
    assert.equal(ogImageMod.contentType, 'image/png');
    const ogInstance = ogImageMod.default();
    assert.ok(ogInstance && ogInstance.options?.width === 1200 && ogInstance.options?.height === 630);

    assert.ok(fs.existsSync(path.join(repoRoot, 'src', 'app', 'manifest.ts')));
    const manifestObj = manifestMod.default();
    assert.equal(manifestObj.short_name, 'FIGURA');
    assert.equal(manifestObj.display, 'standalone');
    assert.ok(Array.isArray(manifestObj.icons) && manifestObj.icons.length >= 1);
  } finally {
    if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevNodeEnv;
    if (prevSiteUrl === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
    else process.env.NEXT_PUBLIC_SITE_URL = prevSiteUrl;
  }
});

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

const MOCK_ADMIN_URL = 'test-mock-t5:supabase-admin';
const MOCK_NEXT_SERVER_URL = 'test-mock-t5:next-server';
const MOCK_REACT_URL = 'test-mock-t5:react';
const MOCK_REACT_JSX_URL = 'test-mock-t5:react-jsx-runtime';
const MOCK_LUCIDE_URL = 'test-mock-t5:lucide-react';
const MOCK_JSPDF_URL = 'test-mock-t5:jspdf';
const MOCK_USE_USER_URL = 'test-mock-t5:use-user';
const MOCK_USE_WS_URL = 'test-mock-t5:use-workspace-config';
const MOCK_SUPABASE_CLIENT_URL = 'test-mock-t5:supabase-client';
const MOCK_UI_PREFIX = 'test-mock-t5:ui:';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === '@/lib/supabase/admin') {
      return { url: MOCK_ADMIN_URL, shortCircuit: true };
    }
    if (specifier === 'next/server') {
      return { url: MOCK_NEXT_SERVER_URL, shortCircuit: true };
    }
    if (specifier === 'react') {
      return { url: MOCK_REACT_URL, shortCircuit: true };
    }
    if (specifier === 'react/jsx-runtime' || specifier === 'react/jsx-dev-runtime') {
      return { url: MOCK_REACT_JSX_URL, shortCircuit: true };
    }
    if (specifier === 'lucide-react') {
      return { url: MOCK_LUCIDE_URL, shortCircuit: true };
    }
    if (specifier === 'jspdf') {
      return { url: MOCK_JSPDF_URL, shortCircuit: true };
    }
    if (specifier === '@/hooks/use-user') {
      return { url: MOCK_USE_USER_URL, shortCircuit: true };
    }
    if (specifier === '@/hooks/use-workspace-config') {
      return { url: MOCK_USE_WS_URL, shortCircuit: true };
    }
    if (specifier === '@/lib/supabase/client') {
      return { url: MOCK_SUPABASE_CLIENT_URL, shortCircuit: true };
    }
    if (specifier.startsWith('@/components/ui/')) {
      return {
        url: `${MOCK_UI_PREFIX}${specifier.slice('@/components/ui/'.length)}`,
        shortCircuit: true,
      };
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
          export class NextResponse {
            constructor(body, init = {}) {
              this._body = body;
              this.status = init.status ?? 200;
              this.headers = new Headers(init.headers || {});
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
              head: false,
              countMode: null,
              rangeArgs: null,
              limitVal: null,
            };
            const exec = async () => {
              const db = globalThis.__t5Db;
              if (db.missingTables?.has(table)) {
                return { data: null, error: { code: '42P01', message: 'relation "' + table + '" does not exist' }, count: 0 };
              }
              const rows = db[table] || [];
              const match = (row) => state.filters.every(([k, op, v]) => {
                if (op === 'eq') return row[k] === v;
                if (op === 'neq') return row[k] !== v;
                if (op === 'is') return row[k] === v || (v === null && (row[k] === null || row[k] === undefined));
                if (op === 'ilike') {
                  const needle = String(v).replace(/%/g, '').toLowerCase();
                  return String(row[k] ?? '').toLowerCase().includes(needle);
                }
                if (op === 'gte') return String(row[k] ?? '') >= String(v);
                if (op === 'lte') return String(row[k] ?? '') <= String(v);
                return true;
              });

              if (state.op === 'select') {
                let filtered = rows.filter(match);
                const totalCount = filtered.length;
                if (state.rangeArgs) {
                  filtered = filtered.slice(state.rangeArgs[0], state.rangeArgs[1] + 1);
                } else if (state.limitVal !== null) {
                  filtered = filtered.slice(0, state.limitVal);
                }
                return {
                  data: state.head ? null : filtered,
                  error: null,
                  count: state.countMode === 'exact' ? totalCount : null,
                };
              }
              if (state.op === 'insert') {
                const list = Array.isArray(state.payload) ? state.payload : [state.payload];
                const insertedList = list.map((item) => {
                  const row = {
                    id: item.id || 'row-' + (rows.length + 1),
                    created_at: item.created_at || new Date().toISOString(),
                    ...item,
                  };
                  rows.push(row);
                  return row;
                });
                return {
                  data: Array.isArray(state.payload) ? insertedList : insertedList[0],
                  error: null,
                };
              }
              if (state.op === 'upsert') {
                const idx = rows.findIndex((r) => r.id === state.payload.id);
                const row = {
                  created_at: new Date().toISOString(),
                  ...state.payload,
                };
                if (idx >= 0) {
                  rows[idx] = { ...rows[idx], ...row };
                  return { data: rows[idx], error: null };
                }
                rows.push(row);
                return { data: row, error: null };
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
              if (state.op === 'delete') {
                const remaining = [];
                const deleted = [];
                for (const r of rows) {
                  if (match(r)) deleted.push(r);
                  else remaining.push(r);
                }
                db[table] = remaining;
                return { data: deleted, error: null };
              }
              return { data: [], error: null };
            };

            const builder = {
              select(_cols, opts) {
                if (opts?.count) state.countMode = opts.count;
                if (opts?.head) state.head = true;
                return builder;
              },
              insert(payload) { state.op = 'insert'; state.payload = payload; return builder; },
              upsert(payload) { state.op = 'upsert'; state.payload = payload; return builder; },
              update(payload) { state.op = 'update'; state.payload = payload; return builder; },
              delete() { state.op = 'delete'; return builder; },
              eq(col, val) { state.filters.push([col, 'eq', val]); return builder; },
              neq(col, val) { state.filters.push([col, 'neq', val]); return builder; },
              is(col, val) { state.filters.push([col, 'is', val]); return builder; },
              ilike(col, val) { state.filters.push([col, 'ilike', val]); return builder; },
              gte(col, val) { state.filters.push([col, 'gte', val]); return builder; },
              lte(col, val) { state.filters.push([col, 'lte', val]); return builder; },
              or() { return builder; },
              order() { return builder; },
              limit(n) { state.limitVal = n; return builder; },
              range(from, to) { state.rangeArgs = [from, to]; return builder; },
              async single() {
                const res = await exec();
                if (res.error) return res;
                const row = Array.isArray(res.data) ? res.data[0] ?? null : res.data;
                if (!row) return { data: null, error: { code: 'PGRST116', message: 'Not found' } };
                return { data: row, error: null };
              },
              async maybeSingle() {
                const res = await exec();
                if (res.error) return res;
                const row = Array.isArray(res.data) ? res.data[0] ?? null : res.data;
                return { data: row, error: null };
              },
              then(resolve, reject) {
                return exec().then(resolve, reject);
              },
            };
            return builder;
          }

          export async function getAuthenticatedContext() {
            return globalThis.__t5Db?.authContext ?? null;
          }

          export async function ensureFiguraHqOrganization() {
            return null;
          }

          export function createAdminClient() {
            return {
              from(table) {
                return makeQuery(table);
              },
              auth: {
                admin: {
                  async createUser({ email, user_metadata }) {
                    const id = globalThis.crypto.randomUUID();
                    return {
                      data: { user: { id, email, user_metadata } },
                      error: null,
                    };
                  },
                  async deleteUser(userId) {
                    const db = globalThis.__t5Db;
                    db.profiles = (db.profiles || []).filter((p) => p.id !== userId);
                    return { error: null };
                  },
                },
              },
            };
          }
        `,
      };
    }
    if (url === MOCK_REACT_URL) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          const runtime = { hooks: [], hookIdx: 0, pendingEffects: [] };
          export function __resetHarness() {
            runtime.hooks = [];
            runtime.hookIdx = 0;
            runtime.pendingEffects = [];
          }
          export function __render(Component, props) {
            runtime.hookIdx = 0;
            runtime.pendingEffects = [];
            const tree = Component(props);
            for (const eff of runtime.pendingEffects) eff();
            return tree;
          }
          function depsChanged(prev, next) {
            if (!prev || !next || prev.length !== next.length) return true;
            for (let i = 0; i < prev.length; i++) {
              if (!Object.is(prev[i], next[i])) return true;
            }
            return false;
          }
          export function createElement(type, props, ...children) {
            return { type, props: { ...(props || {}), children: children.length <= 1 ? children[0] : children } };
          }
          export const Fragment = Symbol.for('react.fragment');
          export function useState(initial) {
            const idx = runtime.hookIdx++;
            if (!(idx in runtime.hooks)) {
              runtime.hooks[idx] = typeof initial === 'function' ? initial() : initial;
            }
            const setState = (val) => {
              runtime.hooks[idx] = typeof val === 'function' ? val(runtime.hooks[idx]) : val;
            };
            return [runtime.hooks[idx], setState];
          }
          export function useRef(initial) {
            const idx = runtime.hookIdx++;
            if (!(idx in runtime.hooks)) {
              runtime.hooks[idx] = { current: initial };
            }
            return runtime.hooks[idx];
          }
          export function useMemo(factory, deps) {
            const idx = runtime.hookIdx++;
            const entry = runtime.hooks[idx];
            if (!entry || depsChanged(entry.deps, deps)) {
              runtime.hooks[idx] = { value: factory(), deps };
            }
            return runtime.hooks[idx].value;
          }
          export function useCallback(fn, deps) {
            return useMemo(() => fn, deps);
          }
          export function useEffect(fn, deps) {
            const idx = runtime.hookIdx++;
            const entry = runtime.hooks[idx];
            if (!entry || depsChanged(entry.deps, deps)) {
              runtime.hooks[idx] = { deps };
              runtime.pendingEffects.push(fn);
            }
          }
          const ReactDefault = { createElement, Fragment, useState, useRef, useMemo, useCallback, useEffect };
          export default ReactDefault;
        `,
      };
    }
    if (url === MOCK_REACT_JSX_URL) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          export { Fragment } from 'react';
          export function jsx(type, props, key) {
            return { type, key, props: props || {} };
          }
          export const jsxs = jsx;
          export const jsxDEV = jsx;
        `,
      };
    }
    if (url === MOCK_LUCIDE_URL) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          const Icon = (props) => ({ type: 'svg', props: props || {} });
          export default new Proxy({}, { get: () => Icon });
          export const Download = Icon;
          export const Loader2 = Icon;
          export const FileText = Icon;
          export const Video = Icon;
          export const Building2 = Icon;
          export const Clock = Icon;
          export const Plus = Icon;
          export const Trash2 = Icon;
          export const AlertTriangle = Icon;
          export const Lock = Icon;
          export const Landmark = Icon;
          export const Sparkles = Icon;
          export const LayoutTemplate = Icon;
          export const Wrench = Icon;
          export const UserCheck = Icon;
        `,
      };
    }
    if (url === MOCK_JSPDF_URL) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          export class jsPDF {
            constructor(...args) {
              this.ctorArgs = args;
              this.pages = 1;
              this.currentColor = [0, 0, 0];
              this.currentFontSize = 10;
              this.currentFont = 'helvetica';
              this.currentFontStyle = 'normal';
              this.textCalls = [];
              this.linkCalls = [];
              this.addImageCalls = [];
              (globalThis.__t5JsPdfInstances ||= []).push(this);
              globalThis.__t5LastJsPdf = this;
            }
            addPage() { this.pages += 1; }
            getNumberOfPages() { return this.pages; }
            setFont(font, style) {
              this.currentFont = font;
              this.currentFontStyle = style || 'normal';
            }
            setFontSize(size) { this.currentFontSize = size; }
            setTextColor(r, g, b) { this.currentColor = [r, g, b]; }
            setDrawColor() {}
            setFillColor() {}
            setLineWidth() {}
            line() {}
            rect() {}
            roundedRect() {}
            splitTextToSize(text) {
              return Array.isArray(text) ? text : [String(text ?? '')];
            }
            text(text, x, y, opts) {
              this.textCalls.push({
                text,
                x,
                y,
                opts,
                page: this.pages,
                color: [...this.currentColor],
                fontSize: this.currentFontSize,
                fontStyle: this.currentFontStyle,
              });
            }
            textWithLink(text, x, y, opts) {
              this.linkCalls.push({ text, x, y, url: opts?.url, page: this.pages });
              this.textCalls.push({
                text,
                x,
                y,
                opts,
                page: this.pages,
                color: [...this.currentColor],
                fontSize: this.currentFontSize,
                fontStyle: this.currentFontStyle,
              });
            }
            addImage(dataUrl, format, x, y, w, h) {
              this.addImageCalls.push({ dataUrl, format, x, y, w, h });
            }
            save(filename) {
              this.savedFilename = filename;
            }
          }
        `,
      };
    }
    if (url === MOCK_USE_USER_URL) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `export function useUser() { return globalThis.__t5UserState; }`,
      };
    }
    if (url === MOCK_USE_WS_URL) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `export function useWorkspaceConfig() { return globalThis.__t5WorkspaceState; }`,
      };
    }
    if (url === MOCK_SUPABASE_CLIENT_URL) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          export function createClient() {
            return {
              from() {
                return {
                  update() {
                    return { async eq() { return { error: null }; } };
                  },
                };
              },
            };
          }
        `,
      };
    }
    if (url.startsWith(MOCK_UI_PREFIX)) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          const Passthrough = (name) => function MockUi(props) {
            return { type: name, props: props || {} };
          };
          export const Button = Passthrough('button');
          export const Input = Passthrough('input');
          export const ChileanNumberInput = Passthrough('ChileanNumberInput');
          export const Label = Passthrough('label');
          export const Badge = Passthrough('Badge');
          export const Dialog = Passthrough('Dialog');
          export const DialogDescription = Passthrough('DialogDescription');
          export const DialogFooter = Passthrough('DialogFooter');
          export const DialogHeader = Passthrough('DialogHeader');
          export const DialogTitle = Passthrough('DialogTitle');
          export const DialogBody = Passthrough('DialogBody');
        `,
      };
    }
    if (url.startsWith('file://') && url.endsWith('.tsx')) {
      const filePath = fileURLToPath(url);
      const raw = fs.readFileSync(filePath, 'utf8');
      const transpiled = ts.transpileModule(raw, {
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

const ReactMod = await import('react');
const { DEFAULT_PLANS, DEFAULT_ADDONS, resolveOrgEntitlements } = await import(
  '../../src/lib/entitlements.ts'
);
const { getIndustryBlueprint } = await import('../../src/lib/industries.ts');
const { verifyKhipuWebhookSignature } = await import('../../src/lib/khipu.ts');
const { isSafeLogoDisplayUrl, resolvePdfLogoDataUrl } = await import('../../src/lib/pdf-logo.ts');
const { buildAuditLogsCsv } = await import('../../src/lib/audit.ts');

const billingPaymentsRoute = await import('../../src/app/api/billing/payments/route.ts');
const quotesShareRoute = await import('../../src/app/api/quotes/share/route.ts');
const adminUsersRoute = await import('../../src/app/api/admin/users/route.ts');
const switchCompanyRoute = await import('../../src/app/api/admin/switch-company/route.ts');
const onboardingRoute = await import('../../src/app/api/onboarding/complete/route.ts');
const auditRoute = await import('../../src/app/api/audit/route.ts');
const khipuWebhookRoute = await import('../../src/app/api/webhooks/khipu/route.ts');
const publicQuoteRoute = await import('../../src/app/api/quotes/public/[token]/route.ts');
const payDepositRoute = await import(
  '../../src/app/api/quotes/public/[token]/pay-deposit/route.ts'
);
const registerOwnerRoute = await import('../../src/app/api/auth/register-owner/route.ts');
const { PdfGenerator } = await import('../../src/components/reports/pdf-generator.tsx');
const { ClientQuotePdfDialog } = await import(
  '../../src/components/reports/client-quote-pdf-dialog.tsx'
);

function makeReq({ url = 'https://app.figura.cl/api/test', body, rawText, headers = {} } = {}) {
  const hdrs = new Headers(headers);
  return {
    url,
    nextUrl: new URL(url),
    headers: hdrs,
    async json() {
      return body;
    },
    async text() {
      return rawText !== undefined ? rawText : JSON.stringify(body ?? {});
    },
  };
}

function makeScaleOrg(overrides = {}) {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Empresa Scale SpA',
    slug: 'empresa-scale',
    legal_name: 'Empresa Scale SpA',
    rut: '76.123.456-7',
    location: 'Santiago, Chile',
    contact_email: 'hola@scale.cl',
    contact_phone: '+56 9 1234 5678',
    is_demo: false,
    is_active: true,
    is_exempt: false,
    subscription_tier: 'scale',
    subscription_status: 'active',
    current_period_end: new Date(Date.now() + 30 * 86_400_000).toISOString(),
    selected_modules: [],
    uf_rate_clp: 41426.11,
    usd_rate_clp: 1037.91,
    min_margin_pct: 15,
    bank_info: {},
    ...overrides,
  };
}

function makeValidPngDataUrl(width = 120, height = 40) {
  const pngHeader = Buffer.alloc(24);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(pngHeader, 0);
  pngHeader.writeUInt32BE(13, 8);
  Buffer.from('IHDR', 'ascii').copy(pngHeader, 12);
  pngHeader.writeUInt32BE(width, 16);
  pngHeader.writeUInt32BE(height, 20);
  return `data:image/png;base64,${pngHeader.toString('base64')}`;
}

function collectNodes(node, predicate, out = []) {
  if (node == null || typeof node === 'boolean') return out;
  if (Array.isArray(node)) {
    for (const child of node) collectNodes(child, predicate, out);
    return out;
  }
  if (typeof node === 'object') {
    if (typeof node.type === 'function') {
      collectNodes(node.type(node.props || {}), predicate, out);
      return out;
    }
    if (predicate(node)) out.push(node);
    if (node.props?.children !== undefined) {
      collectNodes(node.props.children, predicate, out);
    }
  }
  return out;
}

function extractText(node) {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractText).join('');
  if (typeof node === 'object') {
    if (typeof node.type === 'function') {
      return extractText(node.type(node.props || {}));
    }
    return extractText(node.props?.children);
  }
  return '';
}

test('T5 Gap 1 & B1: GET /api/billing/payments permite owner/admin/finanzas/super_admin (200) y bloquea comercial/operaciones/contador_lectura (403)', async () => {
  const org = makeScaleOrg();
  const samplePayment = {
    id: 'pay-1',
    organization_id: org.id,
    transaction_id: 'FIGURA-11111111-1',
    tier: 'scale',
    amount_clp: 139990,
    currency: 'CLP',
    status: 'paid',
    created_at: '2026-11-30T00:00:00Z',
  };

  for (const role of ['owner', 'admin', 'finanzas']) {
    globalThis.__t5Db = {
      billing_payments: [samplePayment],
      authContext: {
        userId: `u-${role}`,
        email: `${role}@scale.cl`,
        profile: {
          id: `u-${role}`,
          role,
          status: 'active',
          organization_id: org.id,
          is_super_admin: false,
        },
        organization: org,
      },
    };
    const res = await billingPaymentsRoute.GET(makeReq());
    assert.equal(res.status, 200, `${role} debe recibir 200`);
    const body = await res.json();
    assert.equal(body.payments.length, 1);
  }

  for (const role of ['comercial', 'operaciones', 'contador_lectura']) {
    globalThis.__t5Db = {
      billing_payments: [samplePayment],
      authContext: {
        userId: `u-${role}`,
        email: `${role}@scale.cl`,
        profile: {
          id: `u-${role}`,
          role,
          status: 'active',
          organization_id: org.id,
          is_super_admin: false,
        },
        organization: org,
      },
    };
    const res = await billingPaymentsRoute.GET(makeReq());
    assert.equal(res.status, 403, `${role} debe recibir 403`);
  }

  globalThis.__t5Db = { authContext: null };
  const unauthRes = await billingPaymentsRoute.GET(makeReq());
  assert.equal(unauthRes.status, 401);
});

test('T5 Gap 1 & B2: POST /api/quotes/share aplica send_quotes RBAC (403 operaciones/contador_lectura, 200 comercial/finanzas/admin/owner)', async () => {
  const org = makeScaleOrg();
  const eventRow = {
    id: 'ev-share-1',
    organization_id: org.id,
    name: 'Evento Share',
    quote_status: 'draft',
    deleted_at: null,
    min_margin_override_approved: false,
  };
  const healthyItems = [
    {
      id: 'it-1',
      event_id: eventRow.id,
      approved: true,
      parent_id: null,
      tipo_evento: 'SERVICIO',
      servicio: 'Producción',
      cantidad: 1,
      costo: 100000,
      ganancia: 100000,
      valor_total: 238000,
    },
  ];

  for (const role of ['operaciones', 'contador_lectura']) {
    globalThis.__t5Db = {
      subscription_plans: DEFAULT_PLANS,
      subscription_addons: DEFAULT_ADDONS,
      events: [{ ...eventRow }],
      event_items: healthyItems,
      authContext: {
        userId: `u-${role}`,
        email: `${role}@scale.cl`,
        profile: {
          id: `u-${role}`,
          role,
          status: 'active',
          organization_id: org.id,
          is_super_admin: false,
        },
        organization: org,
      },
    };
    const res = await quotesShareRoute.POST(makeReq({ body: { eventId: eventRow.id } }));
    assert.equal(res.status, 403, `${role} debe recibir 403 en /api/quotes/share`);
  }

  for (const role of ['comercial', 'finanzas', 'admin', 'owner']) {
    globalThis.__t5Db = {
      subscription_plans: DEFAULT_PLANS,
      subscription_addons: DEFAULT_ADDONS,
      events: [{ ...eventRow }],
      event_items: healthyItems,
      authContext: {
        userId: `u-${role}`,
        email: `${role}@scale.cl`,
        profile: {
          id: `u-${role}`,
          role,
          status: 'active',
          organization_id: org.id,
          is_super_admin: false,
        },
        organization: org,
      },
    };
    const res = await quotesShareRoute.POST(makeReq({ body: { eventId: eventRow.id } }));
    assert.equal(res.status, 200, `${role} debe recibir 200 en /api/quotes/share`);
    const body = await res.json();
    assert.ok(body.token && body.url.startsWith('/q/'));
    assert.equal(body.quote_status, 'sent');
  }
});

test('T5 Gap 1: RBAC en /api/admin/users, /api/admin/switch-company, /api/onboarding/complete y /api/audit', async () => {
  const scaleOrg = makeScaleOrg();
  const otherOrg = makeScaleOrg({
    id: '22222222-2222-4222-8222-222222222222',
    name: 'Otra Empresa SpA',
    slug: 'otra-empresa',
  });
  const freeOrg = makeScaleOrg({
    id: '33333333-3333-4333-8333-333333333333',
    subscription_tier: 'free',
  });
  const targetUserId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const ownerTargetId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

  // 1. admin/users: non-admin roles blocked (403)
  for (const role of ['comercial', 'operaciones', 'finanzas', 'contador_lectura']) {
    globalThis.__t5Db = {
      organizations: [scaleOrg],
      profiles: [],
      authContext: {
        userId: 'u-nonadmin',
        email: `${role}@scale.cl`,
        profile: {
          id: 'u-nonadmin',
          role,
          status: 'active',
          organization_id: scaleOrg.id,
          is_super_admin: false,
        },
        organization: scaleOrg,
      },
    };
    const getRes = await adminUsersRoute.GET(makeReq());
    assert.equal(getRes.status, 403);
    const postRes = await adminUsersRoute.POST(
      makeReq({
        body: { email: 'nuevo@scale.cl', password: 'Password123!', role: 'comercial' },
      })
    );
    assert.equal(postRes.status, 403);
  }

  const adminUserId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  // 2. admin cannot create/promote/delete owner (403), nor assign granular roles on free plan (403)
  globalThis.__t5Db = {
    organizations: [scaleOrg, freeOrg],
    subscription_plans: DEFAULT_PLANS,
    subscription_addons: DEFAULT_ADDONS,
    profiles: [
      {
        id: targetUserId,
        email: 'target@scale.cl',
        role: 'comercial',
        status: 'active',
        organization_id: scaleOrg.id,
        is_super_admin: false,
      },
      {
        id: ownerTargetId,
        email: 'owner@scale.cl',
        role: 'owner',
        status: 'active',
        organization_id: scaleOrg.id,
        is_super_admin: false,
      },
    ],
    audit_logs: [],
    authContext: {
      userId: adminUserId,
      email: 'admin@scale.cl',
      profile: {
        id: adminUserId,
        role: 'admin',
        status: 'active',
        organization_id: scaleOrg.id,
        is_super_admin: false,
      },
      organization: scaleOrg,
    },
  };
  assert.equal(
    (
      await adminUsersRoute.POST(
        makeReq({ body: { email: 'o2@scale.cl', password: 'Password123!', role: 'owner' } })
      )
    ).status,
    403
  );
  assert.equal(
    (
      await adminUsersRoute.PATCH(
        makeReq({ body: { userId: targetUserId, role: 'owner' } })
      )
    ).status,
    403
  );
  assert.equal(
    (
      await adminUsersRoute.DELETE(
        makeReq({ url: `https://app.figura.cl/api/admin/users?userId=${ownerTargetId}` })
      )
    ).status,
    403
  );
  // Self-modification blocked
  assert.equal(
    (
      await adminUsersRoute.PATCH(
        makeReq({ body: { userId: adminUserId, role: 'owner' } })
      )
    ).status,
    403
  );

  // Free org rejects granular role
  globalThis.__t5Db.authContext = {
    userId: 'u-free-admin',
    email: 'admin@free.cl',
    profile: {
      id: 'u-free-admin',
      role: 'admin',
      status: 'active',
      organization_id: freeOrg.id,
      is_super_admin: false,
    },
    organization: freeOrg,
  };
  const freeGranularRes = await adminUsersRoute.POST(
    makeReq({ body: { email: 'c@free.cl', password: 'Password123!', role: 'comercial' } })
  );
  assert.equal(freeGranularRes.status, 403);

  // 3. owner full lifecycle POST (201) -> PATCH (200) -> DELETE (200)
  globalThis.__t5Db.authContext = {
    userId: ownerTargetId,
    email: 'owner@scale.cl',
    profile: {
      id: ownerTargetId,
      role: 'owner',
      status: 'active',
      organization_id: scaleOrg.id,
      is_super_admin: false,
    },
    organization: scaleOrg,
  };
  const createRes = await adminUsersRoute.POST(
    makeReq({ body: { email: 'vendedor@scale.cl', password: 'Password123!', role: 'comercial' } })
  );
  assert.equal(createRes.status, 201);
  const createdUser = (await createRes.json()).user;

  const patchRes = await adminUsersRoute.PATCH(
    makeReq({ body: { userId: createdUser.id, role: 'finanzas' } })
  );
  assert.equal(patchRes.status, 200);
  assert.equal((await patchRes.json()).user.role, 'finanzas');

  const delRes = await adminUsersRoute.DELETE(
    makeReq({ url: `https://app.figura.cl/api/admin/users?userId=${createdUser.id}` })
  );
  assert.equal(delRes.status, 200);

  // 4. switch-company: owner blocked (403), super_admin allowed (200)
  globalThis.__t5Db = {
    organizations: [scaleOrg, otherOrg],
    profiles: [
      {
        id: 'u-super',
        email: 'super@figura.cl',
        role: 'owner',
        status: 'active',
        organization_id: scaleOrg.id,
        is_super_admin: true,
      },
    ],
    authContext: {
      userId: ownerTargetId,
      email: 'owner@scale.cl',
      profile: {
        id: ownerTargetId,
        role: 'owner',
        status: 'active',
        organization_id: scaleOrg.id,
        is_super_admin: false,
      },
      organization: scaleOrg,
    },
  };
  assert.equal(
    (
      await switchCompanyRoute.POST(
        makeReq({ body: { organizationId: otherOrg.id } })
      )
    ).status,
    403
  );
  globalThis.__t5Db.authContext = {
    userId: 'u-super',
    email: 'super@figura.cl',
    profile: {
      id: 'u-super',
      role: 'owner',
      status: 'active',
      organization_id: scaleOrg.id,
      is_super_admin: true,
    },
    organization: scaleOrg,
  };
  const switchRes = await switchCompanyRoute.POST(
    makeReq({ body: { organizationId: otherOrg.id } })
  );
  assert.equal(switchRes.status, 200);
  assert.equal((await switchRes.json()).organization.id, otherOrg.id);

  // 5. onboarding/complete: contador_lectura/comercial -> 403, owner -> 200
  const onboardingPayload = {
    industryType: 'eventos_banqueteria',
    themePreset: 'obsidian_gold',
    operationMode: 'project',
    seedIndustryCatalog: false,
  };
  globalThis.__t5Db = {
    organizations: [scaleOrg],
    master_costs: [],
    authContext: {
      userId: 'u-cont',
      email: 'cont@scale.cl',
      profile: {
        id: 'u-cont',
        role: 'contador_lectura',
        status: 'active',
        organization_id: scaleOrg.id,
        is_super_admin: false,
      },
      organization: scaleOrg,
    },
  };
  assert.equal(
    (await onboardingRoute.POST(makeReq({ body: onboardingPayload }))).status,
    403
  );
  globalThis.__t5Db.authContext.profile.role = 'owner';
  const onbOk = await onboardingRoute.POST(makeReq({ body: onboardingPayload }));
  assert.equal(onbOk.status, 200);

  // 6. GET/POST /api/audit: comercial -> 403, free -> 403, finanzas/contador_lectura on Scale -> 200
  globalThis.__t5Db = {
    organizations: [scaleOrg, freeOrg],
    subscription_plans: DEFAULT_PLANS,
    subscription_addons: DEFAULT_ADDONS,
    audit_logs: [
      {
        id: 'log-1',
        organization_id: scaleOrg.id,
        actor_email: '\t=CMD()',
        actor_role: 'finanzas',
        action: 'create',
        entity_type: 'event',
        entity_id: 'ev-1',
        entity_label: 'Evento Prueba',
        created_at: '2026-11-30T12:00:00Z',
      },
    ],
    authContext: {
      userId: 'u-com',
      email: 'com@scale.cl',
      profile: {
        id: 'u-com',
        role: 'comercial',
        status: 'active',
        organization_id: scaleOrg.id,
        is_super_admin: false,
      },
      organization: scaleOrg,
    },
  };
  assert.equal(
    (await auditRoute.GET(makeReq({ url: 'https://app.figura.cl/api/audit' }))).status,
    403
  );

  globalThis.__t5Db.authContext = {
    userId: 'u-free',
    email: 'owner@free.cl',
    profile: {
      id: 'u-free',
      role: 'owner',
      status: 'active',
      organization_id: freeOrg.id,
      is_super_admin: false,
    },
    organization: freeOrg,
  };
  assert.equal(
    (await auditRoute.GET(makeReq({ url: 'https://app.figura.cl/api/audit' }))).status,
    403
  );

  globalThis.__t5Db.authContext = {
    userId: 'u-cont-scale',
    email: 'contador@scale.cl',
    profile: {
      id: 'u-cont-scale',
      role: 'contador_lectura',
      status: 'active',
      organization_id: scaleOrg.id,
      is_super_admin: false,
    },
    organization: scaleOrg,
  };
  const auditJsonRes = await auditRoute.GET(makeReq({ url: 'https://app.figura.cl/api/audit' }));
  assert.equal(auditJsonRes.status, 200);
  const auditCsvRes = await auditRoute.GET(
    makeReq({ url: 'https://app.figura.cl/api/audit?format=csv' })
  );
  assert.equal(auditCsvRes.status, 200);
  const csvText = await auditCsvRes.text();
  assert.ok(csvText.includes(`"'\t=CMD()"`), 'CSV endpoint debe neutralizar fórmulas');

  const auditPostRes = await auditRoute.POST(
    makeReq({
      body: { action: 'export_csv', entity_type: 'audit_logs', entity_label: 'Descarga CSV' },
    })
  );
  assert.equal(auditPostRes.status, 403);
});

test('T5 Gap 2: verifyKhipuWebhookSignature + POST /api/webhooks/khipu idempotencia, anti-replay y validación de monto/moneda', async () => {
  const prevSecret = process.env.KHIPU_WEBHOOK_SECRET;
  const secret = 'test-khipu-webhook-secret-32chars';
  process.env.KHIPU_WEBHOOK_SECRET = secret;

  const signPayload = (rawBody, tsSec) => {
    const sig = crypto
      .createHmac('sha256', secret)
      .update(`${tsSec}.${rawBody}`, 'utf8')
      .digest('hex');
    return `t=${tsSec},s=${sig}`;
  };

  try {
    const nowSec = Math.floor(Date.now() / 1000);
    const bodyStr = JSON.stringify({
      payment_id: 'kp-100',
      transaction_id: 'FIGURA-ORG1-100',
      type: 'khipu.payment.conciliated',
      currency: 'CLP',
      amount: 79990,
    });

    // 1. Signature verification edge cases
    assert.equal(verifyKhipuWebhookSignature(bodyStr, null, secret), false);
    assert.equal(verifyKhipuWebhookSignature(bodyStr, signPayload(bodyStr, nowSec), ''), false);
    assert.equal(
      verifyKhipuWebhookSignature(bodyStr, signPayload(bodyStr, nowSec - 15 * 60), secret),
      false,
      'Debe rechazar firmas fuera de ventana anti-replay de 10 minutos'
    );
    assert.equal(
      verifyKhipuWebhookSignature(bodyStr + ' ', signPayload(bodyStr, nowSec), secret),
      false
    );
    assert.equal(verifyKhipuWebhookSignature(bodyStr, signPayload(bodyStr, nowSec), secret), true);

    // 2. Unauthorized on invalid signature
    const badSigRes = await khipuWebhookRoute.POST(
      makeReq({
        rawText: bodyStr,
        headers: { 'x-khipu-signature': `t=${nowSec},s=deadbeef` },
      })
    );
    assert.equal(badSigRes.status, 401);

    // 3. Amount mismatch & Currency mismatch
    const org = makeScaleOrg({
      id: 'org-khipu-1',
      subscription_tier: 'free',
      subscription_status: 'active',
    });
    const pendingPayment = {
      id: 'bp-1',
      organization_id: org.id,
      khipu_payment_id: 'kp-100',
      transaction_id: 'FIGURA-ORG1-100',
      tier: 'growth',
      selected_modules: [],
      amount_clp: 79990,
      currency: 'CLP',
      status: 'pending',
    };

    globalThis.__t5Db = {
      organizations: [{ ...org }],
      billing_payments: [{ ...pendingPayment }],
    };

    const wrongAmountRaw = JSON.stringify({
      payment_id: 'kp-100',
      transaction_id: 'FIGURA-ORG1-100',
      status: 'done',
      currency: 'CLP',
      amount: 1000,
    });
    const wrongAmountRes = await khipuWebhookRoute.POST(
      makeReq({
        rawText: wrongAmountRaw,
        headers: { 'x-khipu-signature': signPayload(wrongAmountRaw, nowSec) },
      })
    );
    assert.equal(wrongAmountRes.status, 400);

    const wrongCurrRaw = JSON.stringify({
      payment_id: 'kp-100',
      transaction_id: 'FIGURA-ORG1-100',
      status: 'done',
      currency: 'USD',
      amount: 79990,
    });
    const wrongCurrRes = await khipuWebhookRoute.POST(
      makeReq({
        rawText: wrongCurrRaw,
        headers: { 'x-khipu-signature': signPayload(wrongCurrRaw, nowSec) },
      })
    );
    assert.equal(wrongCurrRes.status, 400);

    // 4. First valid webhook claims & upgrades org to growth
    const okRes1 = await khipuWebhookRoute.POST(
      makeReq({
        rawText: bodyStr,
        headers: { 'x-khipu-signature': signPayload(bodyStr, nowSec) },
      })
    );
    assert.equal(okRes1.status, 200);
    const okJson1 = await okRes1.json();
    assert.equal(okJson1.received, true);
    assert.equal(okJson1.idempotent, false);
    assert.equal(globalThis.__t5Db.billing_payments[0].status, 'paid');
    assert.equal(globalThis.__t5Db.organizations[0].subscription_tier, 'growth');

    // 5. Replay of same signed webhook within window is idempotent
    const okRes2 = await khipuWebhookRoute.POST(
      makeReq({
        rawText: bodyStr,
        headers: { 'x-khipu-signature': signPayload(bodyStr, nowSec) },
      })
    );
    assert.equal(okRes2.status, 200);
    assert.equal((await okRes2.json()).idempotent, true);
  } finally {
    if (prevSecret !== undefined) process.env.KHIPU_WEBHOOK_SECRET = prevSecret;
    else delete process.env.KHIPU_WEBHOOK_SECRET;
  }
});

test('T5 Gap 3: POST /api/quotes/public/[token]/pay-deposit responde 410 indicando transferencia directa', async () => {
  const res = await payDepositRoute.POST();
  assert.equal(res.status, 410);
  const body = await res.json();
  assert.equal(body.khipuConfigured, false);
  assert.match(body.error, /transferencia bancaria/i);
});

test('T5 Gap 4 & B5/B8/B9b: pdf-logo.ts SSRF, buildAuditLogsCsv inyección CSV y PdfGenerator (moneda UF + logo)', async () => {
  // 1. B5 SSRF hardening in pdf-logo.ts
  const ssrfUrls = [
    'https://127.0.0.1/logo.png',
    'https://localhost/logo.png',
    'https://sub.localhost/logo.png',
    'https://169.254.169.254/latest/meta-data/logo.png',
    'https://10.0.0.1/logo.png',
    'https://172.16.0.1/logo.png',
    'https://192.168.1.50/logo.png',
    'https://100.64.0.1/logo.png',
    'https://0.0.0.0/logo.png',
    'https://[::1]/logo.png',
    'https://[::]/logo.png',
    'https://[fe80::1]/logo.png',
    'https://[fc00::1]/logo.png',
    'https://[::ffff:127.0.0.1]/logo.png',
    'http://public.ejemplo.cl/logo.png',
    'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
  ];

  let fetchCalls = 0;
  const prevFetch = globalThis.fetch;
  try {
    globalThis.fetch = async (url) => {
      fetchCalls++;
      if (String(url).includes('redirect-evil')) {
        return { ok: true, status: 200, redirected: true };
      }
      return new Response(Buffer.from([]), { status: 404 });
    };

    for (const badUrl of ssrfUrls) {
      assert.equal(
        isSafeLogoDisplayUrl(badUrl),
        false,
        `isSafeLogoDisplayUrl debe rechazar: ${badUrl}`
      );
      const resolved = await resolvePdfLogoDataUrl(badUrl);
      assert.equal(resolved, null, `resolvePdfLogoDataUrl debe rechazar: ${badUrl}`);
    }
    assert.equal(fetchCalls, 0, 'URLs SSRF/internas NO deben invocar fetch()');

    // Redirect rejection
    const redirectRes = await resolvePdfLogoDataUrl('https://cdn.ejemplo.cl/redirect-evil.png');
    assert.equal(redirectRes, null);
    assert.equal(fetchCalls, 1);

    // Valid public Supabase URL & valid PNG data URI remain allowed
    assert.equal(
      isSafeLogoDisplayUrl('https://xyz.supabase.co/storage/v1/object/public/logos/logo.png'),
      true
    );
    const validPng = makeValidPngDataUrl(160, 80);
    assert.equal(isSafeLogoDisplayUrl(validPng), true);
    const resolvedData = await resolvePdfLogoDataUrl(validPng);
    assert.ok(resolvedData && resolvedData.width === 160 && resolvedData.height === 80);
  } finally {
    globalThis.fetch = prevFetch;
  }

  // 2. B8 buildAuditLogsCsv formula injection neutralization
  const csv = buildAuditLogsCsv([
    {
      id: 'a1',
      organization_id: 'org-1',
      actor_id: 'u1',
      actor_email: '=CMD|"/C calc"!A0',
      actor_role: '+1+1',
      action: '@SUM(1,2)',
      entity_type: '-1+1',
      entity_id: '\r+1+1',
      entity_label: '\t=HYPERLINK("http://evil.com","Click")',
      before_data: { formula: 'ignored' },
      after_data: null,
      metadata: null,
      ip_address: null,
      created_at: '2026-11-30T00:00:00Z',
    },
  ]);
  assert.ok(csv.includes(`"'=CMD|""/C calc""!A0"`));
  assert.ok(csv.includes(`"'+1+1"`));
  assert.ok(csv.includes(`"'@SUM(1,2)"`));
  assert.ok(csv.includes(`"'-1+1"`));
  assert.ok(csv.includes(`"'\r+1+1"`));
  assert.ok(csv.includes(`"'\t=HYPERLINK(""http://evil.com"",""Click"")"`));

  // 3. B9b PdfGenerator renders UF currency + org logo
  const scaleOrg = makeScaleOrg({ logo_url: makeValidPngDataUrl(120, 40) });
  const entitlements = resolveOrgEntitlements(scaleOrg, DEFAULT_PLANS, DEFAULT_ADDONS);
  const industry = getIndustryBlueprint('eventos_banqueteria');
  globalThis.__t5UserState = {
    organization: scaleOrg,
    profile: { id: 'u-owner', role: 'owner', status: 'active' },
  };
  globalThis.__t5WorkspaceState = {
    entitlements,
    isDuoExempt: false,
    terms: industry.terminology,
    organization: scaleOrg,
  };

  ReactMod.__resetHarness();
  const pdfGenTree = ReactMod.__render(PdfGenerator, {
    event: {
      id: 'ev-uf-1',
      organization_id: scaleOrg.id,
      name: 'Proyecto UF',
      client_company: 'Minera Norte',
      location: 'Antofagasta',
      event_date: '2026-12-01',
      status: 'completed',
      currency: 'UF',
      exchange_rate: 41426.11,
      tax_regime: 'afecto_iva',
    },
    items: [
      {
        id: 'it-uf-1',
        event_id: 'ev-uf-1',
        approved: true,
        parent_id: null,
        es_insumo: false,
        tipo_evento: 'SERVICIO',
        servicio: 'Producción Técnica',
        detalle: 'Jornada',
        cantidad: 1,
        costo: 41426.11,
        ganancia: 41426.11,
        valor_total: 98594.14,
      },
    ],
  });

  const downloadBtn = collectNodes(
    pdfGenTree,
    (n) => n.type === 'button' && extractText(n).includes('Descargar PDF')
  )[0];
  assert.ok(downloadBtn);
  globalThis.__t5JsPdfInstances = [];
  await downloadBtn.props.onClick();

  const pdfInstance =
    (globalThis.__t5JsPdfInstances || []).find(
      (inst) => typeof inst.savedFilename === 'string' && inst.savedFilename.startsWith('informe-')
    ) ?? globalThis.__t5LastJsPdf;
  assert.ok(pdfInstance.addImageCalls.length >= 1, 'PdfGenerator debe renderizar el logo de la organización');
  const allTexts = pdfInstance.textCalls.map((c) => String(c.text)).join('\n');
  assert.ok(allTexts.includes('UF '), 'PdfGenerator debe formatear valores en UF cuando event.currency === UF');
  assert.ok(allTexts.includes('Total (UF)'), 'PdfGenerator debe indicar Total (UF) en cabecera');
});

test('T5 Gap 5 & B6/B7/B9a: ClientQuotePdfDialog bloquea javascript:, preserva color de condiciones tras salto de página y calcula total en multi_option', async () => {
  const scaleOrg = makeScaleOrg({ logo_url: makeValidPngDataUrl(120, 40) });
  const entitlements = resolveOrgEntitlements(scaleOrg, DEFAULT_PLANS, DEFAULT_ADDONS);
  const industry = getIndustryBlueprint('eventos_banqueteria');

  globalThis.__t5UserState = {
    organization: scaleOrg,
    profile: { id: 'u-owner', role: 'owner', status: 'active', full_name: 'Owner Test' },
  };
  globalThis.__t5WorkspaceState = {
    entitlements,
    industry,
    terms: industry.terminology,
    plans: DEFAULT_PLANS,
    isDemo: false,
  };

  const manyClauses = Array.from({ length: 65 }, (_, i) =>
    `Cláusula número ${i + 1}: Esta cláusula fuerza salto de página para comprobar color.`
  ).join('\n');

  const props = {
    event: {
      id: 'ev-t5-pdf',
      organization_id: scaleOrg.id,
      name: 'Gala Corporativa',
      client_company: 'Cliente T5',
      location: 'Santiago',
      event_date: '2026-12-20',
      status: 'planning',
      currency: 'CLP',
      exchange_rate: 1,
      include_company_bank_details: false,
      payment_terms: `CONDICIONES_PERSONALIZADAS|50|7|${manyClauses}`,
      quote_metadata: {
        quoteLayout: 'multi_option',
        multiOptions: [
          { id: 'opt-a', code: 'Opción A', title: 'Trío', detail: '3 músicos', netClp: 350000 },
          { id: 'opt-b', code: 'Opción B', title: 'Cuarteto', detail: '4 músicos', netClp: 520000 },
        ],
      },
    },
    items: [],
  };

  ReactMod.__resetHarness();
  let tree = ReactMod.__render(ClientQuotePdfDialog, props);

  // Open dialog
  collectNodes(
    tree,
    (n) => n.type === 'button' && extractText(n).includes('Cotización Formal (PDF)')
  )[0].props.onClick();
  tree = ReactMod.__render(ClientQuotePdfDialog, props);

  // B9a: DialogDescription MUST NOT show ($0) in multi_option mode
  const descNode = collectNodes(tree, (n) => n.type === 'DialogDescription')[0];
  const descText = extractText(descNode);
  assert.ok(!descText.includes('($0)'), `DialogDescription no debe mostrar ($0): ${descText}`);
  assert.ok(descText.includes('$416.500'), `Debe reflejar Opción A c/IVA ($416.500): ${descText}`);

  // B6: Toggle includeVideos and attempt to add javascript:alert(1) vs https://
  const videoToggleLabel = collectNodes(
    tree,
    (n) => n.type === 'label' && n.props?.['data-testid'] === 'pdf-videos-toggle'
  )[0];
  const videoCheckbox = collectNodes(
    videoToggleLabel,
    (n) => n.type === 'input' && n.props?.type === 'checkbox'
  )[0];
  videoCheckbox.props.onChange({ target: { checked: true } });
  tree = ReactMod.__render(ClientQuotePdfDialog, props);

  const titleInput = collectNodes(
    tree,
    (n) => n.type === 'input' && String(n.props?.placeholder || '').includes('Título (Ej:')
  )[0];
  const urlInput = collectNodes(
    tree,
    (n) => n.type === 'input' && String(n.props?.placeholder || '').includes('URL (Drive')
  )[0];

  titleInput.props.onChange({ target: { value: 'Video Malicioso' } });
  urlInput.props.onChange({ target: { value: 'javascript:alert(1)' } });
  tree = ReactMod.__render(ClientQuotePdfDialog, props);

  const addVideoBtn = collectNodes(
    tree,
    (n) => n.type === 'button' && extractText(n).trim() === 'Agregar'
  )[0];
  addVideoBtn.props.onClick();
  tree = ReactMod.__render(ClientQuotePdfDialog, props);

  const fullDialogText = extractText(tree);
  assert.ok(
    fullDialogText.includes('URL de enlace inválida'),
    'Debe mostrar mensaje de error claro al intentar agregar javascript:alert(1)'
  );

  // Add valid https URL
  const titleInput2 = collectNodes(
    tree,
    (n) => n.type === 'input' && String(n.props?.placeholder || '').includes('Título (Ej:')
  )[0];
  const urlInput2 = collectNodes(
    tree,
    (n) => n.type === 'input' && String(n.props?.placeholder || '').includes('URL (Drive')
  )[0];
  titleInput2.props.onChange({ target: { value: 'Reel Oficial' } });
  urlInput2.props.onChange({ target: { value: 'https://www.youtube.com/watch?v=valid123' } });
  tree = ReactMod.__render(ClientQuotePdfDialog, props);
  collectNodes(
    tree,
    (n) => n.type === 'button' && extractText(n).trim() === 'Agregar'
  )[0].props.onClick();
  tree = ReactMod.__render(ClientQuotePdfDialog, props);

  // Generate PDF
  globalThis.__t5JsPdfInstances = [];
  await collectNodes(
    tree,
    (n) => n.type === 'button' && extractText(n).includes('Generar y Descargar Cotización PDF')
  )[0].props.onClick();

  const pdf =
    (globalThis.__t5JsPdfInstances || []).find(
      (inst) => typeof inst.savedFilename === 'string'
    ) ?? globalThis.__t5LastJsPdf;
  // B6 check: no javascript: in textWithLink
  assert.equal(
    pdf.linkCalls.some((l) => String(l.url).toLowerCase().startsWith('javascript:')),
    false,
    'textWithLink nunca debe emitir javascript:'
  );
  assert.equal(
    pdf.linkCalls.some((l) => l.url === 'https://www.youtube.com/watch?v=valid123'),
    true,
    'textWithLink debe emitir el enlace https:// válido'
  );

  // B7 check: every condition line (including page 2+) keeps color [60, 75, 95] and fontSize 9.5
  const conditionCalls = pdf.textCalls.filter((c) =>
    String(Array.isArray(c.text) ? c.text.join(' ') : c.text).includes('Cláusula número')
  );
  assert.ok(conditionCalls.length >= 65, 'Debe emitir todas las cláusulas');
  const multiPageCalls = conditionCalls.filter((c) => c.page > 1);
  assert.ok(multiPageCalls.length > 0, 'Debe haber cláusulas después del salto de página');
  for (const call of conditionCalls) {
    assert.deepEqual(
      call.color,
      [60, 75, 95],
      `Cláusula en página ${call.page} debe mantener color [60, 75, 95] y no [140, 140, 140]`
    );
    assert.equal(call.fontSize, 9.5);
  }
});

test('T5 B3 & B4: Migración SQL 20261130_rbac_rls_and_branding_hardening.sql contiene todas las políticas RBAC y guardias de branding', () => {
  const sqlPath = path.join(
    repoRoot,
    'supabase',
    'migrations',
    '20261130_rbac_rls_and_branding_hardening.sql'
  );
  assert.ok(fs.existsSync(sqlPath), 'Debe existir la migración 20261130');
  const sql = fs.readFileSync(sqlPath, 'utf8');

  assert.match(sql, /DROP POLICY IF EXISTS "organizations_update" ON public\.organizations;/);
  assert.match(sql, /DROP POLICY IF EXISTS "master_costs_update_admin" ON public\.master_costs;/);
  assert.match(sql, /DROP POLICY IF EXISTS "master_costs_delete_admin" ON public\.master_costs;/);
  assert.match(sql, /DROP POLICY IF EXISTS "events_select" ON public\.events;/);
  assert.match(sql, /DROP POLICY IF EXISTS "events_update" ON public\.events;/);
  assert.match(sql, /DROP POLICY IF EXISTS "events_delete" ON public\.events;/);
  assert.match(sql, /DROP POLICY IF EXISTS "event_items_select" ON public\.event_items;/);
  assert.match(sql, /DROP POLICY IF EXISTS "event_items_insert" ON public\.event_items;/);
  assert.match(sql, /DROP POLICY IF EXISTS "event_items_update" ON public\.event_items;/);
  assert.match(sql, /DROP POLICY IF EXISTS "event_items_delete" ON public\.event_items;/);
  assert.match(sql, /DROP POLICY IF EXISTS "profiles_select_admin" ON public\.profiles;/);
  assert.match(sql, /DROP POLICY IF EXISTS "profiles_update_admin" ON public\.profiles;/);
  assert.match(sql, /DROP POLICY IF EXISTS "profiles_delete_admin" ON public\.profiles;/);
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.guard_organizations_update\(\)/);
  assert.match(sql, /NEW\.logo_url IS DISTINCT FROM OLD\.logo_url/);
  assert.match(sql, /NEW\.hide_figura_branding IS DISTINCT FROM OLD\.hide_figura_branding/);
  assert.match(sql, /NEW\.white_label_footer IS DISTINCT FROM OLD\.white_label_footer/);
  assert.match(sql, /NEW\.secondary_accounts IS DISTINCT FROM OLD\.secondary_accounts/);
  assert.match(sql, /v_can_bank_info/);
  assert.match(sql, /v_can_logo/);
  assert.match(sql, /v_can_white_label/);
});

test('T5 G1: GET /api/quotes/public/[token] respeta tax_regime (sociedad_profesionales/exportacion_turismo vs afecto_iva) y computeItemFinancials sin exponer costos', async () => {
  const org = makeScaleOrg({ tax_regime: 'afecto_iva' });
  const eventSocProf = {
    id: 'ev-g1-exempt',
    organization_id: org.id,
    name: 'Asesoría Profesional',
    client_company: 'Cliente SpA',
    location: 'Santiago',
    event_date: '2026-12-20',
    description: 'Servicios exentos Art. 12 E N°8',
    status: 'planning',
    quote_status: 'sent',
    quote_token: 'tok-g1-exempt-01',
    currency: 'CLP',
    exchange_rate: 1,
    payment_terms: null,
    tax_regime: 'sociedad_profesionales',
    include_company_bank_details: false,
    deleted_at: null,
  };
  const eventAfecto = {
    ...eventSocProf,
    id: 'ev-g1-afecto',
    quote_token: 'tok-g1-afecto-01',
    tax_regime: 'afecto_iva',
  };
  const rawStaleIvaItem = {
    id: 'ei-g1-1',
    event_id: eventSocProf.id,
    servicio: 'Consultoría Estratégica',
    detalle: 'Planificación tributaria y financiera',
    tipo_evento: 'Consultoría',
    cantidad: 1,
    costo: 100000,
    ganancia: 100000,
    tipo_doc_costo: 'boleta',
    valor_neto: 200000,
    iva: 38000,
    valor_total: 238000,
    iva_incluido: true,
    approved: true,
    parent_id: null,
    es_insumo: false,
  };

  globalThis.__t5Db = {
    organizations: [org],
    events: [eventSocProf, eventAfecto],
    event_items: [
      rawStaleIvaItem,
      { ...rawStaleIvaItem, id: 'ei-g1-2', event_id: eventAfecto.id },
    ],
    subscription_plans: DEFAULT_PLANS,
    subscription_addons: DEFAULT_ADDONS,
  };

  // 1. sociedad_profesionales must recalculate via computeItemFinancials -> iva=0, valorTotal=200000, deposit=100000
  const exemptRes = await publicQuoteRoute.GET(makeReq(), {
    params: Promise.resolve({ token: eventSocProf.quote_token }),
  });
  assert.equal(exemptRes.status, 200);
  const exemptJson = await exemptRes.json();
  assert.equal(exemptJson.event.tax_regime, 'sociedad_profesionales');
  assert.equal(exemptJson.totals.valorNeto, 200000);
  assert.equal(exemptJson.totals.iva, 0);
  assert.equal(exemptJson.totals.valorTotal, 200000);
  assert.equal(exemptJson.totals.suggestedDepositClp, 100000);
  assert.equal(exemptJson.items[0].iva_subtotal, 0);
  assert.equal(exemptJson.items[0].valor_total_subtotal, 200000);
  assert.equal(exemptJson.items[0].iva_incluido, false);
  assert.equal('costo' in exemptJson.items[0], false, 'Nunca debe exponer costo al público');
  assert.equal('ganancia' in exemptJson.items[0], false, 'Nunca debe exponer ganancia al público');

  // 2. afecto_iva must compute 19% IVA -> iva=38000, valorTotal=238000, deposit=119000
  const afectoRes = await publicQuoteRoute.GET(makeReq(), {
    params: Promise.resolve({ token: eventAfecto.quote_token }),
  });
  assert.equal(afectoRes.status, 200);
  const afectoJson = await afectoRes.json();
  assert.equal(afectoJson.event.tax_regime, 'afecto_iva');
  assert.equal(afectoJson.totals.valorNeto, 200000);
  assert.equal(afectoJson.totals.iva, 38000);
  assert.equal(afectoJson.totals.valorTotal, 238000);
  assert.equal(afectoJson.totals.suggestedDepositClp, 119000);
  assert.equal(afectoJson.items[0].iva_incluido, true);
});

test('T5 G2: POST /api/auth/register-owner crea perfil con role owner y permite gestionar otro owner en plan Scale', async () => {
  globalThis.__t5Db = {
    organizations: [],
    profiles: [],
    audit_logs: [],
    subscription_plans: DEFAULT_PLANS,
    subscription_addons: DEFAULT_ADDONS,
    authContext: null,
  };

  const regRes = await registerOwnerRoute.POST(
    makeReq({
      headers: { 'x-forwarded-for': '200.1.2.3' },
      body: {
        companyName: 'Fundadores Chile SpA',
        email: 'fundador@chile.cl',
        password: 'PasswordSegura123!',
        fullName: 'Camila Fundadora',
        acceptLegalTerms: true,
      },
    })
  );
  assert.equal(regRes.status, 200);
  const regJson = await regRes.json();
  assert.equal(regJson.success, true);
  assert.ok(regJson.organizationId);

  assert.equal(globalThis.__t5Db.profiles.length, 1);
  const founderProfile = globalThis.__t5Db.profiles[0];
  assert.equal(founderProfile.role, 'owner', 'El fundador de la empresa debe quedar con role owner');
  assert.equal(founderProfile.organization_id, regJson.organizationId);
  assert.equal(founderProfile.status, 'active');

  // Upgrade org to Scale and verify the registered founder can create another owner via POST /api/admin/users
  const org = globalThis.__t5Db.organizations[0];
  org.subscription_tier = 'scale';
  org.current_period_end = new Date(Date.now() + 30 * 86_400_000).toISOString();
  if (org.bank_info?.__saas_config) {
    org.bank_info.__saas_config.subscription_tier = 'scale';
  }

  globalThis.__t5Db.authContext = {
    userId: founderProfile.id,
    email: founderProfile.email,
    profile: founderProfile,
    organization: org,
  };

  const createCoOwnerRes = await adminUsersRoute.POST(
    makeReq({
      body: {
        email: 'socio@chile.cl',
        password: 'PasswordSocio123!',
        full_name: 'Socio Co-Owner',
        role: 'owner',
      },
    })
  );
  assert.equal(createCoOwnerRes.status, 201, 'El fundador owner debe poder crear otro owner en Scale');
  const coOwnerJson = await createCoOwnerRes.json();
  assert.equal(coOwnerJson.user.role, 'owner');
});

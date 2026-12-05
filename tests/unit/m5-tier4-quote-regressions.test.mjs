import test from 'node:test';
import assert from 'node:assert/strict';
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

const MOCK_REACT_URL = 'test-mock-m5:react';
const MOCK_REACT_JSX_URL = 'test-mock-m5:react-jsx-runtime';
const MOCK_NEXT_NAV_URL = 'test-mock-m5:next-navigation';
const MOCK_LUCIDE_URL = 'test-mock-m5:lucide-react';
const MOCK_JSPDF_URL = 'test-mock-m5:jspdf';
const MOCK_USE_USER_URL = 'test-mock-m5:use-user';
const MOCK_USE_WS_URL = 'test-mock-m5:use-workspace-config';
const MOCK_SUPABASE_CLIENT_URL = 'test-mock-m5:supabase-client';
const MOCK_AUDIT_URL = 'test-mock-m5:audit';
const MOCK_UI_PREFIX = 'test-mock-m5:ui:';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'react') {
      return { url: MOCK_REACT_URL, shortCircuit: true };
    }
    if (specifier === 'react/jsx-runtime' || specifier === 'react/jsx-dev-runtime') {
      return { url: MOCK_REACT_JSX_URL, shortCircuit: true };
    }
    if (specifier === 'next/navigation') {
      return { url: MOCK_NEXT_NAV_URL, shortCircuit: true };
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
    if (specifier === '@/lib/audit') {
      return { url: MOCK_AUDIT_URL, shortCircuit: true };
    }
    if (specifier.startsWith('@/components/ui/')) {
      return { url: `${MOCK_UI_PREFIX}${specifier.slice('@/components/ui/'.length)}`, shortCircuit: true };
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
    if (url === MOCK_REACT_URL) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          const runtime = {
            hooks: [],
            hookIdx: 0,
            pendingEffects: [],
          };
          export function __resetHarness() {
            runtime.hooks = [];
            runtime.hookIdx = 0;
            runtime.pendingEffects = [];
          }
          export function __render(Component, props) {
            runtime.hookIdx = 0;
            runtime.pendingEffects = [];
            const tree = Component(props);
            for (const eff of runtime.pendingEffects) {
              eff();
            }
            return tree;
          }
          function depsChanged(prev, next) {
            if (!prev || !next) return true;
            if (prev.length !== next.length) return true;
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
    if (url === MOCK_NEXT_NAV_URL) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          export function useParams() {
            return globalThis.__m5TestParams || { token: '' };
          }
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
          export const AlertTriangle = Icon;
          export const Building2 = Icon;
          export const Calendar = Icon;
          export const Check = Icon;
          export const CheckCircle2 = Icon;
          export const Copy = Icon;
          export const FileCheck2 = Icon;
          export const Landmark = Icon;
          export const Loader2 = Icon;
          export const MapPin = Icon;
          export const Printer = Icon;
          export const ShieldCheck = Icon;
          export const XCircle = Icon;
          export const FileText = Icon;
          export const Download = Icon;
          export const Video = Icon;
          export const Clock = Icon;
          export const Plus = Icon;
          export const Trash2 = Icon;
          export const Lock = Icon;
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
            constructor() {
              this.textCalls = [];
              globalThis.__m5LastJsPdf = this;
            }
            addPage() {}
            getNumberOfPages() { return 1; }
            setFont() {}
            setFontSize() {}
            setTextColor() {}
            setDrawColor() {}
            setFillColor() {}
            setLineWidth() {}
            line() {}
            rect() {}
            roundedRect() {}
            splitTextToSize(text) { return Array.isArray(text) ? text : [String(text ?? '')]; }
            text(text, x, y, opts) {
              this.textCalls.push({ text, x, y, opts });
            }
            textWithLink(text, x, y, opts) {
              this.textCalls.push({ text, x, y, opts });
            }
            addImage() {}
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
        source: `
          export function useUser() {
            return globalThis.__m5UserState;
          }
        `,
      };
    }
    if (url === MOCK_USE_WS_URL) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          export function useWorkspaceConfig() {
            return globalThis.__m5WorkspaceState;
          }
        `,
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
                  update(payload) {
                    globalThis.__m5LastEventUpdate = payload;
                    return {
                      async eq() {
                        return { error: null };
                      },
                    };
                  },
                };
              },
            };
          }
        `,
      };
    }
    if (url === MOCK_AUDIT_URL) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `export async function logAudit() {}`,
      };
    }
    if (url.startsWith(MOCK_UI_PREFIX)) {
      const modName = url.slice(MOCK_UI_PREFIX.length);
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          const Passthrough = (name) => function MockUiComponent(props) {
            return { type: name, props: props || {} };
          };
          export const CompanyLogoMark = Passthrough('CompanyLogoMark');
          export const Button = Passthrough('button');
          export const Input = Passthrough('input');
          export const ChileanNumberInput = Passthrough('ChileanNumberInput');
          export const Label = Passthrough('label');
          export const Badge = Passthrough('Badge');
          export const Card = Passthrough('Card');
          export const CardContent = Passthrough('CardContent');
          export const CardHeader = Passthrough('CardHeader');
          export const CardTitle = Passthrough('CardTitle');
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
const { DEFAULT_PLANS, resolveOrgEntitlements } = await import('../../src/lib/entitlements.ts');
const { getIndustryBlueprint } = await import('../../src/lib/industries.ts');
const { LOCAL_DEMO_STORAGE_KEY } = await import('../../src/lib/supabase/local-demo-client.ts');
const PublicQuotePortalPage = (await import('../../src/app/q/[token]/page.tsx')).default;
const pdfDialogMod = await import('../../src/components/reports/client-quote-pdf-dialog.tsx');
const { ClientQuotePdfDialog, resolveClientQuotePdfFooterLine } = pdfDialogMod;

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

test('M5.4 Regression 1: /q/[token] Demo local mode con bank_info vacío NO inyecta Banco de Chile ni 00-123-45678-90 ni contact_email', async () => {
  const prevWindow = globalThis.window;
  const store = new Map();
  store.set(
    LOCAL_DEMO_STORAGE_KEY,
    JSON.stringify({
      organization: {
        id: 'demo-org-1',
        name: 'Eventos Vacíos',
        legal_name: 'Eventos Vacíos SpA',
        rut: '76.543.210-K',
        subtitle: 'Producción',
        location: 'Santiago',
        contact_email: 'contacto@vacios.cl',
        contact_phone: '+56 9 1111 2222',
        logo_url: null,
        is_demo: true,
        subscription_tier: 'growth',
        subscription_status: 'active',
        selected_modules: [],
        bank_info: {
          banco: '',
          tipo_cuenta: '',
          numero_cuenta: '',
          titular: '',
          rut: '',
          email: '',
        },
      },
      events: [
        {
          id: 'ev-empty-bank',
          name: 'Matrimonio Demo',
          client_company: 'Sofía & Pablo',
          location: 'Vitacura',
          event_date: '2026-12-15',
          description: 'Propuesta sin datos bancarios cargados.',
          status: 'planning',
          quote_status: 'sent',
          currency: 'CLP',
          exchange_rate: 1,
          include_company_bank_details: true,
          payment_terms: '50% abono inicial',
        },
      ],
      event_items: [
        {
          id: 'item-1',
          event_id: 'ev-empty-bank',
          approved: true,
          parent_id: null,
          es_insumo: false,
          tipo_evento: 'SERVICIO',
          servicio: 'Cuarteto de Cuerdas',
          detalle: 'Ceremonia y cóctel',
          cantidad: 1,
          costo: 200000,
          ganancia: 150000,
          valor_total: 350000,
        },
      ],
    })
  );

  globalThis.window = {
    localStorage: {
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => store.set(k, v),
    },
    print: () => {},
  };
  globalThis.__m5TestParams = { token: 'demo-ev-empty-bank' };

  try {
    ReactMod.__resetHarness();
    ReactMod.__render(PublicQuotePortalPage, {});
    // Allow async load() inside useEffect to settle
    await new Promise((r) => setTimeout(r, 25));
    const tree = ReactMod.__render(PublicQuotePortalPage, {});
    const fullText = extractText(tree);

    assert.ok(!fullText.includes('00-123-45678-90'), 'No debe inyectar 00-123-45678-90');
    assert.ok(!fullText.includes('Banco de Chile'), 'No debe inyectar Banco de Chile');
    assert.ok(fullText.includes('Por confirmar'), 'Debe mostrar Por confirmar cuando banco está vacío');
    assert.ok(fullText.includes('Cuenta Corriente · —'), 'Debe mostrar — cuando numero_cuenta está vacío');
    assert.ok(!fullText.includes('Notificar a:'), 'No debe mostrar Notificar a: cuando bank_info.email está vacío');

    // Verify footer still keeps commercial contact_email while bank card omitted it
    const bankCards = collectNodes(
      tree,
      (n) => n.type === 'Card' && extractText(n).includes('Por confirmar')
    );
    assert.equal(bankCards.length, 1);
    const bankCardText = extractText(bankCards[0]);
    assert.ok(!bankCardText.includes('contacto@vacios.cl'), 'No debe filtrar contact_email al bloque bancario');
  } finally {
    globalThis.window = prevWindow;
  }
});

test('M5.4 Regression 2 & 3: ClientQuotePdfDialog resetea includeCompanyBankDetails al cancelar/reabrir y no filtra orgLegalName en el footer cuando está desmarcado', async () => {
  // 1. Direct helper verification for footer entity name
  assert.equal(
    resolveClientQuotePdfFooterLine({
      customFooter: '',
      isWhiteLabelOrFounder: false,
      includeCompanyBankDetails: false,
      orgLegalName: 'Razón Social Legal Secreta SpA',
      orgName: 'Marca Comercial',
      orgLocation: 'Santiago, Chile',
    }),
    'Marca Comercial • Santiago, Chile • Emitido vía FIGURA ERP'
  );
  assert.equal(
    resolveClientQuotePdfFooterLine({
      customFooter: '',
      isWhiteLabelOrFounder: true,
      includeCompanyBankDetails: false,
      orgLegalName: 'Razón Social Legal Secreta SpA',
      orgName: 'Marca Comercial',
      orgLocation: 'Santiago, Chile',
    }),
    'Marca Comercial • Santiago, Chile'
  );
  assert.equal(
    resolveClientQuotePdfFooterLine({
      customFooter: '',
      isWhiteLabelOrFounder: false,
      includeCompanyBankDetails: true,
      orgLegalName: 'Razón Social Legal Secreta SpA',
      orgName: 'Marca Comercial',
      orgLocation: 'Santiago, Chile',
    }),
    'Razón Social Legal Secreta SpA • Santiago, Chile • Emitido vía FIGURA ERP'
  );

  // 2. Full component state lifecycle: open -> check -> Cancel -> reopen (must be unchecked!) -> Esc/backdrop close -> reopen -> generate PDF footer check
  const org = {
    id: 'org-pdf-reg',
    name: 'DUO Comercial',
    legal_name: 'Productora Legal Privada SpA',
    rut: '76.111.222-3',
    subtitle: 'Eventos',
    location: 'Santiago, Chile',
    contact_email: 'hola@duo.cl',
    contact_phone: '+56 9 0000 1111',
    is_demo: true,
    subscription_tier: 'growth',
    subscription_status: 'active',
    selected_modules: [],
    bank_info: {
      banco: 'Banco Estado',
      tipo_cuenta: 'Cuenta Corriente',
      numero_cuenta: '12-345-678',
      titular: 'Productora Legal Privada SpA',
      rut: '76.111.222-3',
      email: 'pagos@duo.cl',
    },
  };
  const entitlements = resolveOrgEntitlements(org, DEFAULT_PLANS);
  const industry = getIndustryBlueprint('eventos_banqueteria');

  globalThis.__m5UserState = {
    organization: org,
    profile: { id: 'u1', full_name: 'Sofía Pérez', role: 'admin' },
  };
  globalThis.__m5WorkspaceState = {
    entitlements,
    industry,
    terms: industry.terminology,
    plans: DEFAULT_PLANS,
    isDemo: true,
  };

  let currentEvent = {
    id: 'ev-pdf-reg',
    organization_id: org.id,
    name: 'Evento Prueba Footer',
    client_company: 'Cliente Test',
    location: 'Vitacura',
    event_date: '2026-12-20',
    status: 'planning',
    currency: 'CLP',
    exchange_rate: 1,
    include_company_bank_details: false,
  };
  const items = [
    {
      id: 'it-1',
      event_id: currentEvent.id,
      parent_id: null,
      es_insumo: false,
      servicio: 'Servicio Musical',
      detalle: '2 horas',
      cantidad: 1,
      costo: 100000,
      ganancia: 100000,
      valor_total: 200000,
      approved: true,
    },
  ];

  const props = {
    event: currentEvent,
    items,
    onEventUpdated: (updated) => {
      currentEvent = updated;
      props.event = updated;
    },
  };

  ReactMod.__resetHarness();
  let tree = ReactMod.__render(ClientQuotePdfDialog, props);

  // Open dialog via trigger button
  const openBtn = collectNodes(
    tree,
    (n) => n.type === 'button' && extractText(n).includes('Cotización Formal (PDF)')
  )[0];
  assert.ok(openBtn, 'Trigger button must exist');
  openBtn.props.onClick();
  tree = ReactMod.__render(ClientQuotePdfDialog, props);

  const getDialog = (t) => collectNodes(t, (n) => n.type === 'Dialog')[0];
  const getBankCheckbox = (t) =>
    collectNodes(t, (n) => n.type === 'input' && n.props?.id === 'pdf_include_company_bank_details')[0];

  assert.equal(getDialog(tree).props.open, true);
  assert.equal(getBankCheckbox(tree).props.checked, false, 'Debe iniciar desmarcado');

  // Toggle checkbox ON, then click Cancelar
  getBankCheckbox(tree).props.onChange({ target: { checked: true } });
  tree = ReactMod.__render(ClientQuotePdfDialog, props);
  assert.equal(getBankCheckbox(tree).props.checked, true);

  const cancelBtn = collectNodes(
    tree,
    (n) => n.type === 'button' && extractText(n).trim() === 'Cancelar'
  )[0];
  assert.ok(cancelBtn, 'Cancelar button must exist');
  cancelBtn.props.onClick();
  tree = ReactMod.__render(ClientQuotePdfDialog, props);
  assert.equal(getDialog(tree).props.open, false);

  // Reopen -> checkbox MUST be reset to false (not stale true!)
  collectNodes(
    tree,
    (n) => n.type === 'button' && extractText(n).includes('Cotización Formal (PDF)')
  )[0].props.onClick();
  tree = ReactMod.__render(ClientQuotePdfDialog, props);
  assert.equal(getDialog(tree).props.open, true);
  assert.equal(
    getBankCheckbox(tree).props.checked,
    false,
    'Al cancelar y reabrir, includeCompanyBankDetails debe volver a false'
  );

  // Also test onOpenChange(false) (Esc/backdrop/X) after checking
  getBankCheckbox(tree).props.onChange({ target: { checked: true } });
  tree = ReactMod.__render(ClientQuotePdfDialog, props);
  assert.equal(getBankCheckbox(tree).props.checked, true);
  getDialog(tree).props.onOpenChange(false);
  tree = ReactMod.__render(ClientQuotePdfDialog, props);
  assert.equal(getDialog(tree).props.open, false);

  collectNodes(
    tree,
    (n) => n.type === 'button' && extractText(n).includes('Cotización Formal (PDF)')
  )[0].props.onClick();
  tree = ReactMod.__render(ClientQuotePdfDialog, props);
  assert.equal(
    getBankCheckbox(tree).props.checked,
    false,
    'Al cerrar vía onOpenChange(false) y reabrir, includeCompanyBankDetails debe volver a false'
  );

  // Generate PDF with includeCompanyBankDetails = false -> footer MUST use orgName ('DUO Comercial'), NOT orgLegalName
  const genBtn = collectNodes(
    tree,
    (n) => n.type === 'button' && extractText(n).includes('Generar y Descargar Cotización PDF')
  )[0];
  await genBtn.props.onClick();
  const pdfCallsOff = globalThis.__m5LastJsPdf.textCalls
    .map((c) => (Array.isArray(c.text) ? c.text.join(' ') : String(c.text)))
    .join('\n');
  assert.ok(
    pdfCallsOff.includes('DUO Comercial • Santiago, Chile'),
    'Footer sin opt-in debe usar orgName (DUO Comercial)'
  );
  assert.ok(
    !pdfCallsOff.includes('Productora Legal Privada SpA'),
    'PDF sin opt-in NO debe filtrar orgLegalName en el footer ni en el cuerpo'
  );

  // Reopen, check opt-in ON, generate PDF -> footer MUST now use orgLegalName
  tree = ReactMod.__render(ClientQuotePdfDialog, props);
  collectNodes(
    tree,
    (n) => n.type === 'button' && extractText(n).includes('Cotización Formal (PDF)')
  )[0].props.onClick();
  tree = ReactMod.__render(ClientQuotePdfDialog, props);
  getBankCheckbox(tree).props.onChange({ target: { checked: true } });
  tree = ReactMod.__render(ClientQuotePdfDialog, props);
  await collectNodes(
    tree,
    (n) => n.type === 'button' && extractText(n).includes('Generar y Descargar Cotización PDF')
  )[0].props.onClick();

  const pdfCallsOn = globalThis.__m5LastJsPdf.textCalls
    .map((c) => (Array.isArray(c.text) ? c.text.join(' ') : String(c.text)))
    .join('\n');
  assert.ok(
    pdfCallsOn.includes('Productora Legal Privada SpA • Santiago, Chile'),
    'Footer con opt-in activo debe usar orgLegalName'
  );
});

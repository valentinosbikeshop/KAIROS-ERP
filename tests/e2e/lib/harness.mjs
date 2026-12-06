import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

export const WORKSPACE_ROOT = process.cwd();
export const DEFAULT_PORT = Number(process.env.E2E_PORT || 3100);
export const OFFLINE_PORT = Number(process.env.E2E_OFFLINE_PORT || DEFAULT_PORT + 1);

export const ALL_RUBROS = [
  { id: 'eventos_banqueteria', name: 'Productoras de Eventos y Banqueterías', shortName: 'Eventos & Banquetería' },
  { id: 'marketing_audiovisual', name: 'Agencias de Marketing, Publicidad y Audiovisual', shortName: 'Marketing & Audiovisual' },
  { id: 'construccion_arquitectura', name: 'Constructoras Menores, Remodelaciones y Arquitectura', shortName: 'Construcción & Obras' },
  { id: 'catering_foodservice', name: 'Catering Corporativo y Food Service Industrial', shortName: 'Catering & Food Service' },
  { id: 'ferias_stands_b2b', name: 'Productoras de Ferias, Stands y Montajes B2B', shortName: 'Ferias & Stands B2B' },
  { id: 'maestranza_muebles', name: 'Talleres de Maestranza, Carpintería Metálica y Muebles', shortName: 'Maestranza & Muebles' },
  { id: 'ingenieria_hvac', name: 'Ingeniería, Mantenimiento Industrial y Climatización HVAC', shortName: 'Ingeniería & HVAC' },
  { id: 'consultoria_juridico', name: 'Consultoras (TI, RR.HH., Finanzas) y Estudios Jurídicos', shortName: 'Consultoría & Legal' },
  { id: 'turismo_mice', name: 'Turismo Corporativo, MICE y Agencias a Medida', shortName: 'Turismo & MICE' },
];

export const PLAN_TIERS = [
  { id: 'free', name: 'Semilla', defaultPriceClp: 0 },
  { id: 'essential', name: 'Operación Esencial', defaultPriceClp: 39990 },
  { id: 'growth', name: 'Crecimiento Inteligente IA', defaultPriceClp: 79990 },
  { id: 'scale', name: 'Corporativo & Escala', defaultPriceClp: 139990 },
];

export const DEMO_STORAGE_KEY = 'figura_real_erp_demo_v4';
export const DEMO_CONSENT_KEY = 'figura_demo_cache_consent';
export const DEMO_TOUR_COMPLETED_KEY = 'figura_tour_completed';

export const SANTIAGO_TIMEZONE = 'America/Santiago';

export function getSantiagoDateParts(input = new Date()) {
  const d = input instanceof Date ? input : new Date(input);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: SANTIAGO_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d);
  const out = {};
  for (const p of parts) {
    if (p.type !== 'literal') out[p.type] = Number(p.value);
  }
  return { year: out.year, month: out.month, day: out.day };
}

export function getSantiagoDateString(input = new Date()) {
  const { year, month, day } = getSantiagoDateParts(input);
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function findBrowserExecutable() {
  const candidates = [
    process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/google-chrome',
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return undefined;
}

export async function launchBrowser() {
  const launchArgs = ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'];
  // Prefer cached Playwright Chromium first; fall back to local Chrome/Edge binary.
  try {
    return await chromium.launch({ headless: true, args: launchArgs });
  } catch (pwErr) {
    const executablePath = findBrowserExecutable();
    if (!executablePath) {
      throw new Error(`Unable to launch Playwright Chromium or fallback browser: ${pwErr.message}`);
    }
    return await chromium.launch({ executablePath, headless: true, args: launchArgs });
  }
}

export async function waitForServer(url, timeoutMs = 45000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url, { redirect: 'manual' });
      if (res.status < 500) return true;
    } catch {
      // retry until ready
    }
    await new Promise((r) => setTimeout(r, 350));
  }
  throw new Error(`Next.js server did not respond within ${timeoutMs}ms at ${url}`);
}

export function buildChildEnv({ unsetExternalEnv = false } = {}) {
  const env = { ...process.env };
  env.TZ = env.TZ || SANTIAGO_TIMEZONE;
  if (unsetExternalEnv || process.env.E2E_UNSET_EXTERNAL_ENV === '1') {
    env.NEXT_PUBLIC_SUPABASE_URL = '';
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY = '';
    env.SUPABASE_URL = '';
    env.SUPABASE_ANON_KEY = '';
    env.SUPABASE_SERVICE_ROLE_KEY = '';
    env.GEMINI_API_KEY = '';
    env.KHIPU_API_KEY = '';
    env.KHIPU_WEBHOOK_SECRET = '';
    env.KHIPU_RECEIVER_ID = '';
    env.KHIPU_SECRET = '';
  }
  return env;
}

export async function startNextServer({
  port = DEFAULT_PORT,
  cmdMode = process.env.E2E_SERVER_CMD || 'start',
  unsetExternalEnv = process.env.E2E_UNSET_EXTERNAL_ENV === '1',
} = {}) {
  const baseUrl = `http://127.0.0.1:${port}`;
  const nextBin = path.join(WORKSPACE_ROOT, 'node_modules', 'next', 'dist', 'bin', 'next');
  assert.ok(fs.existsSync(nextBin), `Next.js binary not found at ${nextBin}`);

  if (cmdMode === 'start') {
    const buildIdPath = path.join(WORKSPACE_ROOT, '.next', 'BUILD_ID');
    assert.ok(
      fs.existsSync(buildIdPath),
      'Missing .next/BUILD_ID for `next start`. Run `npm run build` or set E2E_SERVER_CMD=dev.'
    );
  }

  const logs = [];
  const proc = spawn(process.execPath, [nextBin, cmdMode, '-p', String(port)], {
    cwd: WORKSPACE_ROOT,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: buildChildEnv({ unsetExternalEnv }),
  });

  proc.stdout.on('data', (chunk) => logs.push(chunk.toString()));
  proc.stderr.on('data', (chunk) => logs.push(chunk.toString()));

  try {
    await waitForServer(`${baseUrl}/welcome`, 45000);
  } catch (err) {
    try {
      proc.kill('SIGTERM');
    } catch {
      // ignore
    }
    throw new Error(`${err.message}\nServer logs:\n${logs.slice(-20).join('')}`);
  }

  return {
    baseUrl,
    port,
    unsetExternalEnv,
    logs,
    async stop() {
      if (proc.exitCode === null) {
        proc.kill('SIGTERM');
        await new Promise((resolve) => {
          const t = setTimeout(() => {
            try {
              proc.kill('SIGKILL');
            } catch {
              // ignore
            }
            resolve();
          }, 3000);
          proc.once('exit', () => {
            clearTimeout(t);
            resolve();
          });
        });
      }
    },
  };
}

export async function ensurePrimaryServer() {
  if (process.env.E2E_BASE_URL) {
    const baseUrl = process.env.E2E_BASE_URL.replace(/\/+$/, '');
    await waitForServer(`${baseUrl}/welcome`, 20000);
    return {
      baseUrl,
      managed: false,
      async stop() {},
    };
  }
  const server = await startNextServer({
    port: DEFAULT_PORT,
    cmdMode: process.env.E2E_SERVER_CMD || 'start',
    unsetExternalEnv: process.env.E2E_UNSET_EXTERNAL_ENV === '1',
  });
  return {
    baseUrl: server.baseUrl,
    managed: true,
    stop: server.stop,
  };
}

export async function withOfflineServer(fn) {
  const server = await startNextServer({
    port: OFFLINE_PORT,
    cmdMode: process.env.E2E_SERVER_CMD || 'start',
    unsetExternalEnv: true,
  });
  try {
    return await fn(server.baseUrl, server);
  } finally {
    await server.stop();
  }
}

export async function withIsolatedContext(browser, optionsOrFn, maybeFn) {
  const options = typeof optionsOrFn === 'function' ? {} : optionsOrFn || {};
  const fn = typeof optionsOrFn === 'function' ? optionsOrFn : maybeFn;

  const viewport = options.viewport || { width: 1440, height: 900 };
  const context = await browser.newContext({
    viewport,
    acceptDownloads: true,
    locale: 'es-CL',
    timezoneId: options.timezoneId || SANTIAGO_TIMEZONE,
  });

  const consoleErrors = [];
  const hydrationWarnings = [];
  const pageErrors = [];
  const httpErrors = [];
  const supabaseRequests = [];

  const allowHttpError = options.allowHttpError || (() => false);
  const forbidSupabase = options.forbidSupabase ?? false;

  const attachToPage = (page) => {
    page.on('console', (msg) => {
      const text = msg.text();
      if (msg.type() === 'error') {
        if (options.ignoreConsoleErrors && options.ignoreConsoleErrors(text)) return;
        consoleErrors.push(text);
      } else if (
        (msg.type() === 'warning' || msg.type() === 'error') &&
        /hydration|did not match|server-rendered/i.test(text)
      ) {
        hydrationWarnings.push(text);
      }
    });

    page.on('pageerror', (err) => {
      pageErrors.push(err.message || String(err));
    });

    page.on('response', (res) => {
      const status = res.status();
      const url = res.url();
      if (status >= 400 && !url.includes('favicon.ico')) {
        if (!allowHttpError({ status, url, res })) {
          httpErrors.push(`HTTP ${status} -> ${url}`);
        }
      }
    });

    page.on('request', (req) => {
      const url = req.url();
      if (/supabase\.co/i.test(url)) {
        supabaseRequests.push(url);
      }
    });
  };

  context.on('page', attachToPage);
  const page = await context.newPage();

  try {
    const monitors = {
      consoleErrors,
      hydrationWarnings,
      pageErrors,
      httpErrors,
      supabaseRequests,
      assertClean({ checkSupabase = forbidSupabase } = {}) {
        assert.equal(
          consoleErrors.length,
          0,
          `Unexpected console.error(s): ${consoleErrors.join(' | ')}`
        );
        assert.equal(
          hydrationWarnings.length,
          0,
          `React hydration warning(s): ${hydrationWarnings.join(' | ')}`
        );
        assert.equal(
          pageErrors.length,
          0,
          `Uncaught pageerror(s): ${pageErrors.join(' | ')}`
        );
        assert.equal(
          httpErrors.length,
          0,
          `Unexpected HTTP >= 400 responses: ${httpErrors.join(' | ')}`
        );
        if (checkSupabase) {
          assert.equal(
            supabaseRequests.length,
            0,
            `Unexpected supabase.co network call(s) in Demo mode: ${supabaseRequests.join(' | ')}`
          );
        }
      },
    };

    const result = await fn({ context, page, monitors });
    if (!options.skipMonitorAssertions) {
      monitors.assertClean();
    }
    return result;
  } finally {
    await context.close();
  }
}

export async function assertNoHorizontalOverflow(page, label = 'page') {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    zoom: getComputedStyle(document.documentElement).zoom || '1',
  }));
  assert.ok(
    metrics.scrollWidth <= metrics.innerWidth + 1,
    `Horizontal overflow on ${label}: scrollWidth=${metrics.scrollWidth} > innerWidth=${metrics.innerWidth} (zoom=${metrics.zoom})`
  );
}

export async function clickRubro(page, shortNameOrRegex) {
  const pattern =
    shortNameOrRegex instanceof RegExp
      ? shortNameOrRegex
      : new RegExp(shortNameOrRegex.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  const toggleCandidates = page.locator('button[aria-pressed]').filter({ hasText: pattern });
  const btn =
    (await toggleCandidates.count()) > 0
      ? toggleCandidates.first()
      : page.getByRole('button', { name: pattern }).first();
  await btn.waitFor({ state: 'visible', timeout: 8000 });
  await btn.click();
  await page.waitForTimeout(250);
  return btn;
}

export async function dismissDemoBanner(page) {
  const btn = page.getByRole('button', { name: /Entendido(, continuar)?/i });
  if ((await btn.count()) > 0 && (await btn.first().isVisible())) {
    await btn.first().click();
    await page.waitForTimeout(200);
    return true;
  }
  return false;
}

export async function closeTourIfOpen(page) {
  const dialog = page.getByRole('dialog');
  if ((await dialog.count()) > 0) {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);
  }
}

export async function enterDemo(
  page,
  baseUrl,
  {
    industry = 'eventos_banqueteria',
    plan,
    acceptCache = true,
    closeTour = true,
    waitForDashboard = true,
  } = {}
) {
  if (closeTour) {
    await page.addInitScript((tourKey) => {
      try {
        window.localStorage.setItem(tourKey, 'true');
      } catch {
        // ignore
      }
    }, DEMO_TOUR_COMPLETED_KEY);
  }

  const params = new URLSearchParams();
  if (industry) params.set('industry', industry);
  if (plan) params.set('plan', plan);

  await page.goto(`${baseUrl}/demo?${params.toString()}`, { waitUntil: 'domcontentloaded' });
  if (waitForDashboard) {
    await page.waitForURL(/\/dashboard/, { timeout: 15000 });
    await page.waitForLoadState('networkidle').catch(() => {});
    await page.waitForTimeout(450);
  }

  if (acceptCache) {
    await dismissDemoBanner(page);
  }
  if (closeTour) {
    await closeTourIfOpen(page);
  }
}

export async function readDemoState(page) {
  return page.evaluate((key) => {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  }, DEMO_STORAGE_KEY);
}

export async function updateDemoState(page, mutatorFnSource, arg) {
  await page.evaluate(
    ({ key, fnStr, argVal }) => {
      const raw = window.localStorage.getItem(key);
      if (!raw) throw new Error(`Demo storage key ${key} not initialized`);
      const db = JSON.parse(raw);
      const fn = new Function('db', 'arg', `return (${fnStr})(db, arg);`);
      const next = fn(db, argVal) || db;
      window.localStorage.setItem(key, JSON.stringify(next));
      window.dispatchEvent(new Event('figura:local-db-changed'));
      window.dispatchEvent(new Event('figura:org-updated'));
    },
    { key: DEMO_STORAGE_KEY, fnStr: mutatorFnSource.toString(), argVal: arg }
  );
}

export function computeRutDv(bodyNumber) {
  let sum = 0;
  let mul = 2;
  let n = Math.floor(Math.abs(bodyNumber));
  while (n > 0) {
    sum += (n % 10) * mul;
    n = Math.floor(n / 10);
    mul = mul === 7 ? 2 : mul + 1;
  }
  const rem = 11 - (sum % 11);
  if (rem === 11) return '0';
  if (rem === 10) return 'K';
  return String(rem);
}

export function formatRutWithDots(bodyNumber, dv) {
  const formatted = String(bodyNumber).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${formatted}-${dv}`;
}

export function generateValidRut(bodyNumber = 76123456) {
  const dv = computeRutDv(bodyNumber);
  return formatRutWithDots(bodyNumber, dv);
}

export function validateRutMod11(rut) {
  if (!rut || typeof rut !== 'string') return false;
  const clean = rut.replace(/[^0-9kK]/g, '').toUpperCase();
  if (clean.length < 2) return false;
  const body = Number(clean.slice(0, -1));
  const dv = clean.slice(-1);
  if (!Number.isFinite(body) || body <= 0) return false;
  return computeRutDv(body) === dv;
}

export function demoHeaders({ industry = 'eventos_banqueteria', plan = 'growth' } = {}) {
  return {
    Cookie: `figura_local_demo_mode=1; figura_demo_industry=${industry}; figura_demo_plan=${plan}`,
  };
}

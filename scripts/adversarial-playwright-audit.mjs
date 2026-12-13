import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PORT = 3099;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const SCREENSHOT_DIR =
  process.env.PW_SCREENSHOT_DIR || path.join(os.tmpdir(), 'figura-pw-audit');

const PUBLIC_ROUTES = ['/', '/plataforma', '/rubros', '/planes', '/empresa'];

function findBrowserExecutable() {
  const candidates = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return undefined;
}

async function waitForServer(url, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.status < 500) return true;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 350));
  }
  throw new Error(`Server did not respond within ${timeoutMs}ms at ${url}`);
}

function assert(cond, msg) {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${msg}`);
  }
}

async function assertZeroHorizontalOverflow(page, label) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  assert(
    metrics.scrollWidth <= metrics.innerWidth + 1,
    `${label} has horizontal overflow: scrollWidth=${metrics.scrollWidth} > innerWidth=${metrics.innerWidth}`
  );
}

async function runAudit() {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

  const executablePath = findBrowserExecutable();
  assert(executablePath, 'No local Chrome or Edge binary found.');

  let serverProc = null;
  let serverStartedByUs = false;

  try {
    let alreadyUp = false;
    try {
      const probe = await fetch(`${BASE_URL}/welcome`);
      alreadyUp = probe.status === 200;
    } catch {
      alreadyUp = false;
    }

    if (!alreadyUp) {
      serverProc = spawn(
        process.execPath,
        [path.join('node_modules', 'next', 'dist', 'bin', 'next'), 'start', '-p', String(PORT)],
        { stdio: 'ignore', cwd: process.cwd() }
      );
      serverStartedByUs = true;
      await waitForServer(`${BASE_URL}/`, 30000);
    }

    const browser = await chromium.launch({
      executablePath,
      headless: true,
      args: ['--no-sandbox', '--disable-gpu'],
    });

    const consoleErrors = [];
    const pageErrors = [];
    const failedResponses = [];
    const inflightRequests = new Map();

    const attachMonitors = (page, label) => {
      page.on('request', (req) => {
        inflightRequests.set(req, `[${label}] ${req.method()} ${req.url()}`);
      });
      page.on('requestfinished', (req) => {
        inflightRequests.delete(req);
      });
      page.on('requestfailed', (req) => {
        inflightRequests.delete(req);
      });
      page.on('console', (msg) => {
        if (msg.type() === 'error') {
          consoleErrors.push(`[${label}] console.error: ${msg.text()}`);
        } else if (msg.type() === 'warning' && msg.text().toLowerCase().includes('hydration')) {
          consoleErrors.push(`[${label}] hydration warning: ${msg.text()}`);
        }
      });
      page.on('pageerror', (err) => {
        pageErrors.push(`[${label}] pageerror: ${err.message}`);
      });
      page.on('response', (res) => {
        if (res.status() >= 400 && !res.url().includes('favicon.ico')) {
          failedResponses.push(`[${label}] HTTP ${res.status()} -> ${res.url()}`);
        }
      });
    };

    try {
      // =========================================================
      // 1. AUDIT ALL 5 PUBLIC ROUTES ON DESKTOP (1440x900)
      //    Zero Overflow + Single-Click Theme Switch + Rubro Pulse + Annual -15%
      //    + AI Copilots & Value Drivers Showcase + Smart Bundle Nudge («Arma tu ERP»)
      // =========================================================
      const desktopCtx = await browser.newContext({
        viewport: { width: 1440, height: 900 },
        acceptDownloads: true,
        locale: 'es-CL',
        timezoneId: 'America/Santiago',
      });
      const page = await desktopCtx.newPage();
      attachMonitors(page, 'marketing-desktop');

      // 1a. Home (/) + Value Drivers + Single-Click Theme Switch (left, right, center)
      const homeRes = await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
      assert(homeRes && homeRes.status() === 200, '/ did not return 200');
      await assertZeroHorizontalOverflow(page, '/ (desktop 1440x900)');

      const homeText = await page.locator('body').innerText();
      assert(
        homeText.includes('Chatbot Asesor Financiero IA (CFO)') &&
          homeText.includes('Chatbot Asistente de Borradores IA') &&
          homeText.includes('Radar de Lectura /q + WhatsApp B2B') &&
          homeText.includes('Orden Operativa PDF (Sin Precios)'),
        '/ missing AI Copilots or high-value operational drivers showcase'
      );

      const themeSwitch = page.locator('button[role="switch"]').first();
      assert((await themeSwitch.count()) === 1, 'Expected single-button role="switch" ThemeToggle');
      const initialChecked = await themeSwitch.getAttribute('aria-checked');

      // Click left half -> 1-click toggle
      const switchBox = await themeSwitch.boundingBox();
      assert(switchBox && switchBox.width >= 40, 'ThemeToggle bounding box unexpectedly small');
      await themeSwitch.click({ position: { x: 10, y: Math.round(switchBox.height / 2) } });
      await page.waitForTimeout(220);
      const afterLeftClick = await themeSwitch.getAttribute('aria-checked');
      assert(
        initialChecked !== afterLeftClick,
        'ThemeToggle did not toggle in 1 click on left icon area'
      );
      const hasDarkCanvas = await page.locator('.obsidian-canvas').count();
      const hasLightCanvas = await page.locator('.alabaster-canvas').count();
      assert(
        afterLeftClick === 'true' ? hasDarkCanvas === 1 : hasLightCanvas === 1,
        'ThemeToggle did not update root canvas theme class after 1 click'
      );

      // Click right half -> 1-click toggle back
      await themeSwitch.click({
        position: { x: Math.max(12, Math.round(switchBox.width - 10)), y: Math.round(switchBox.height / 2) },
      });
      await page.waitForTimeout(220);
      const afterRightClick = await themeSwitch.getAttribute('aria-checked');
      assert(
        afterRightClick === initialChecked,
        'ThemeToggle did not toggle back in 1 click on right icon area'
      );

      // 1b. Audit /plataforma (Desktop 200 + 0 overflow + AI Chatbots + Radar/WorkOrder)
      const platRes = await page.goto(`${BASE_URL}/plataforma`, { waitUntil: 'networkidle' });
      assert(platRes && platRes.status() === 200, '/plataforma did not return 200');
      await assertZeroHorizontalOverflow(page, '/plataforma (desktop 1440x900)');
      const platText = await page.locator('body').innerText();
      assert(
        /Copilotos Conversacionales Activos por Proyecto/i.test(platText) &&
          /Radar \/q & Orden Terreno/i.test(platText),
        '/plataforma missing AI chatbots strip or Radar/WorkOrder value chain'
      );

      // 1c. Audit /rubros (Desktop 200 + 0 overflow + 9 verticals + /especialidad)
      const rubrosRes = await page.goto(`${BASE_URL}/rubros`, { waitUntil: 'networkidle' });
      assert(rubrosRes && rubrosRes.status() === 200, '/rubros did not return 200');
      await assertZeroHorizontalOverflow(page, '/rubros (desktop 1440x900)');
      const rubrosText = await page.locator('body').innerText();
      assert(
        /Construcción & Obras/i.test(rubrosText) && /especialidad/i.test(rubrosText),
        '/rubros missing industry verticals or /especialidad showcase'
      );

      // 1d. Audit /empresa (Desktop 200 + 0 overflow + RLS/2FA/SII institutional pillars)
      const empresaRes = await page.goto(`${BASE_URL}/empresa`, { waitUntil: 'networkidle' });
      assert(empresaRes && empresaRes.status() === 200, '/empresa did not return 200');
      await assertZeroHorizontalOverflow(page, '/empresa (desktop 1440x900)');
      const empresaText = await page.locator('body').innerText();
      assert(
        /SII|RLS|2FA/i.test(empresaText),
        '/empresa missing institutional security/SII architecture'
      );

      // 1e. Audit /planes: Rubro pulse + Annual -15% ($67.992) + PlanDetailModal + Smart Bundle Nudge
      const planesRes = await page.goto(`${BASE_URL}/planes`, { waitUntil: 'networkidle' });
      assert(planesRes && planesRes.status() === 200, '/planes did not return 200');
      await assertZeroHorizontalOverflow(page, '/planes (desktop 1440x900)');

      const rubroHeaderPulse = page
        .locator('span', { hasText: /Personalizar diferenciales por rubro/i })
        .locator('.animate-pulse');
      assert(
        (await rubroHeaderPulse.count()) >= 1,
        '/planes missing subtle pulse indicator on «Personalizar diferenciales por rubro»'
      );

      const construccionRubroBtn = page
        .getByRole('group', { name: /Rubro para comparar planes/i })
        .getByRole('button', { name: /Construcción & Obras/i });
      await construccionRubroBtn.click();
      await page.waitForTimeout(350);
      assert(
        (await construccionRubroBtn.getAttribute('aria-pressed')) === 'true',
        'Construcción & Obras button did not set aria-pressed="true"'
      );
      const rubroBtnClass = (await construccionRubroBtn.getAttribute('class')) || '';
      assert(
        rubroBtnClass.includes('animate-rubro-pulse'),
        `Active rubro button on /planes missing pulse animation class: ${rubroBtnClass}`
      );

      const bodyAfterInd = await page.locator('body').innerText();
      assert(
        /planes calibrados para construcci[oó]n & obras/i.test(bodyAfterInd) &&
          bodyAfterInd.includes('$39.990') &&
          bodyAfterInd.includes('$79.990') &&
          bodyAfterInd.includes('$139.990') &&
          bodyAfterInd.includes('ROI inmediato:'),
        '/planes did not adapt to Construcción & Obras, CLP prices, or ROI benchmark'
      );

      // Toggle Annual -15% billing cycle and verify discounted prices ($67.992 in Crecimiento IA) + savings
      const annualToggleBtn = page
        .getByTestId('billing-cycle-toggle')
        .getByRole('button', { name: /Anual/i });
      await annualToggleBtn.click();
      await page.waitForTimeout(350);
      const bodyAfterAnnual = await page.locator('body').innerText();
      assert(
        bodyAfterAnnual.includes('$33.992') &&
          bodyAfterAnnual.includes('$67.992') &&
          bodyAfterAnnual.includes('Ahorra'),
        '/planes Annual -15% toggle did not compute discounted monthly equivalents ($33.992 / $67.992) and annual savings'
      );
      await page
        .getByTestId('billing-cycle-toggle')
        .getByRole('button', { name: /^Mensual$/i })
        .click();
      await page.waitForTimeout(250);

      // Audit Guardrail Inteligente (Smart Bundle Nudge) in «Arma tu propio ERP a medida»
      const customHeading = page.getByRole('heading', { name: /Arma tu propio ERP/i });
      await customHeading.scrollIntoViewIfNeeded();
      await page.waitForTimeout(200);
      const customSection = customHeading.locator('xpath=ancestor::div[contains(@class,"rounded-3xl")][1]');
      const moduleToggleBtns = customSection.locator('div.grid button[aria-pressed]');
      const moduleBtnCount = await moduleToggleBtns.count();
      assert(moduleBtnCount >= 6, `Expected >= 6 selectable modules in «Arma tu ERP», got ${moduleBtnCount}`);

      // Select all modules so modular sum ($162.920) exceeds Scale ($139.990) & Growth ($79.990)
      for (let i = 0; i < moduleBtnCount; i++) {
        const btn = moduleToggleBtns.nth(i);
        if ((await btn.getAttribute('aria-pressed')) !== 'true') {
          await btn.click();
        }
      }
      await page.waitForTimeout(300);
      assert(
        (await page.getByTestId('smart-bundle-nudge').count()) === 1 &&
          (await page.getByTestId('smart-bundle-nudge-btn').count()) === 1,
        'Missing data-testid="smart-bundle-nudge" or 1-click "smart-bundle-nudge-btn" when all modules are selected'
      );
      const customTextAllSelected = await page.getByTestId('smart-bundle-nudge').innerText();
      assert(
        /Corporativo & Escala|Enterprise|Crecimiento Inteligente IA/i.test(customTextAllSelected),
        `Smart Bundle Nudge missing target plan name when all modules exceed integral plan:\n${customTextAllSelected}`
      );

      // Deselect last 2 expensive modules so total lands in Growth/Essential range -> must still show Smart Bundle Nudge + 1-click CTA!
      await moduleToggleBtns.nth(moduleBtnCount - 1).click();
      await moduleToggleBtns.nth(moduleBtnCount - 2).click();
      await page.waitForTimeout(300);
      assert(
        (await page.getByTestId('smart-bundle-nudge').count()) === 1 &&
          (await page.getByTestId('smart-bundle-nudge-btn').count()) === 1,
        'Missing Smart Bundle Nudge + 1-click CTA in mid-tier modular configuration'
      );

      // Also verify Smart Bundle Nudge remains coherent under Annual (-15%) cycle
      await annualToggleBtn.click();
      await page.waitForTimeout(300);
      const customTextAnnual = await customSection.innerText();
      assert(
        customTextAnnual.includes('-15%') &&
          (await page.getByTestId('smart-bundle-nudge').count()) === 1 &&
          (await page.getByTestId('smart-bundle-nudge-btn').count()) === 1,
        'Smart Bundle Nudge or Annual -15% summary missing in «Arma tu ERP» annual mode'
      );
      await page
        .getByTestId('billing-cycle-toggle')
        .getByRole('button', { name: /^Mensual$/i })
        .click();
      await page.waitForTimeout(200);

      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(200);
      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, 'pw-planes-construccion.png'),
        fullPage: false,
      });

      const detailBtns = page.getByRole('button', { name: /Ver detalle completo/i });
      assert((await detailBtns.count()) >= 4, 'Expected 4 plan detail buttons on /planes');
      await detailBtns.nth(2).click();
      await page.waitForTimeout(300);
      const modalDialog = page.getByRole('dialog');
      await modalDialog.waitFor({ state: 'visible', timeout: 5000 });
      await page.keyboard.press('Escape');
      await page.waitForTimeout(250);
      assert((await modalDialog.count()) === 0, 'PlanDetailModal did not close on Escape');

      // =========================================================
      // 2. AUDIT ALL 5 PUBLIC ROUTES ON MOBILE (390x844)
      // =========================================================
      const mobileCtx = await browser.newContext({
        viewport: { width: 390, height: 844 },
        locale: 'es-CL',
        timezoneId: 'America/Santiago',
      });
      const mPage = await mobileCtx.newPage();
      attachMonitors(mPage, 'marketing-mobile');
      for (const pubRoute of PUBLIC_ROUTES) {
        const r = await mPage.goto(`${BASE_URL}${pubRoute}`, { waitUntil: 'networkidle' });
        assert(r && r.status() === 200, `${pubRoute} did not return 200 on mobile`);
        await assertZeroHorizontalOverflow(mPage, `${pubRoute} (mobile 390x844)`);
      }
      await mobileCtx.close();

      // =========================================================
      // 3. AUDIT /demo?industry=construccion_arquitectura -> 100% Coherent Construcción Demo
      //    + Clean DemoBanner + SpotlightOverlay & FiguraGuideBot Geometric Sync after Scroll
      // =========================================================
      const supabaseDbViolations = [];
      page.on('request', (req) => {
        if (req.url().includes('supabase.co')) {
          supabaseDbViolations.push(req.url());
        }
      });

      await page.goto(`${BASE_URL}/demo?industry=construccion_arquitectura`, {
        waitUntil: 'networkidle',
      });
      await page.waitForURL(`${BASE_URL}/dashboard`, { timeout: 10000 });
      await page.waitForTimeout(900);

      const dashText = await page.locator('body').innerText();
      assert(
        dashText.includes('Constructora Cordillera') &&
          dashText.includes('Obras y Proyectos'),
        'Dashboard did not load Construcción & Obras persona'
      );
      assert(
        !/Gala TechChile|Matrimonio Sof[ií]a|Cuarteto de Cuerdas|Fonda Primavera/i.test(dashText),
        'Found Eventos leakage inside Construcción Demo Dashboard!'
      );

      // Accept cache notice once and verify it does NOT reappear after reload
      const consentBtn = page.getByRole('button', { name: /^Entendido/i });
      if ((await consentBtn.count()) > 0) {
        await consentBtn.first().click();
        await page.waitForTimeout(250);
      }

      // Close auto-started tour if open, then test scroll + Guía Interactiva
      await page.keyboard.press('Escape');
      await page.waitForTimeout(250);

      await page.reload({ waitUntil: 'networkidle' });
      await page.waitForTimeout(600);
      assert(
        (await page.getByRole('button', { name: /^Entendido/i }).count()) === 0,
        'Cache notice reappeared after already accepting!'
      );

      // Verify clean DemoBanner (no redundant "Sesión de Prueba · Plan ..." badge)
      const demoBannerText = await page.locator('[data-tour-id="demo-banner"]').innerText();
      assert(
        /modo demo/i.test(demoBannerText) && !/Sesi[oó]n de Prueba\s*·\s*Plan/i.test(demoBannerText),
        `DemoBanner still shows redundant plan badge: ${demoBannerText}`
      );

      // Verify Dashboard trend chart renders
      await page
        .locator('.recharts-wrapper > svg.recharts-surface')
        .first()
        .waitFor({ state: 'visible', timeout: 6000 });
      const dashCharts = await page.locator('.recharts-wrapper > svg.recharts-surface').count();
      assert(dashCharts >= 1, 'Expected RevenueChart on /dashboard');

      // Test Guide Bot after scroll + verify exact geometric alignment (compensating html zoom: 0.85)
      await page.evaluate(() => window.scrollBy(0, 320));
      await page.waitForTimeout(250);
      const guideLauncher = page
        .getByRole('button', { name: /Guía Interactiva|Bot Guía Demo|Guía Demo/i })
        .first();
      await guideLauncher.click();
      await page.waitForTimeout(950);
      const guideDialog = page.getByRole('dialog');
      assert((await guideDialog.count()) > 0, 'Guide Bot dialog did not open');
      const box = await guideDialog.first().boundingBox();
      assert(
        box && box.y >= 0 && box.y + box.height <= 905,
        `Guide Bot dialog clipped outside viewport: ${JSON.stringify(box)}`
      );

      const checkSpotlightSync = async (selector) => {
        return page.evaluate((sel) => {
          const el = document.querySelector(sel);
          const ov = document.querySelector('div.fixed.border-2');
          if (!el || !ov) return null;
          const zoom = parseFloat(getComputedStyle(document.documentElement).zoom || '1') || 1;
          const er = el.getBoundingClientRect();
          const or = ov.getBoundingClientRect();
          return {
            dx: Math.abs(or.left - (er.left - 8 * zoom)),
            dy: Math.abs(or.top - (er.top - 8 * zoom)),
            dw: Math.abs(or.width - (er.width + 16 * zoom)),
            dh: Math.abs(or.height - (er.height + 16 * zoom)),
          };
        }, selector);
      };

      const alignmentStep1 = await checkSpotlightSync('[data-tour-id="demo-banner"]');
      assert(
        alignmentStep1 &&
          alignmentStep1.dx <= 6 &&
          alignmentStep1.dy <= 6 &&
          alignmentStep1.dw <= 6 &&
          alignmentStep1.dh <= 6,
        `Spotlight misaligned on Step 1 after scroll: ${JSON.stringify(alignmentStep1)}`
      );

      // Advance Guide Bot to Step 2 and scroll again -> verify Spotlight stays geometrically synced
      const nextStepBtn = guideDialog.getByRole('button', { name: /Siguiente/i });
      if ((await nextStepBtn.count()) > 0) {
        await nextStepBtn.first().click();
        await page.waitForTimeout(550);
        await page.evaluate(() => window.scrollBy(0, 120));
        await page.waitForTimeout(350);
        const step2Box = await guideDialog.first().boundingBox();
        assert(
          step2Box && step2Box.y >= 0 && step2Box.y + step2Box.height <= 905,
          `Guide Bot dialog clipped on Step 2 after scroll: ${JSON.stringify(step2Box)}`
        );
      }

      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, 'pw-demo-dashboard-construccion.png'),
        fullPage: false,
      });

      // Close guide before navigating
      await page.keyboard.press('Escape');
      await page.waitForTimeout(250);

      // =========================================================
      // 3B. LIVE HOT PLAN STATE-MACHINE TRANSITIONS (growth -> free -> essential -> growth)
      //     STRICT ZERO-RELOAD PROOF (0 main-frame navigations during hot switches!)
      // =========================================================
      let mainFrameNavigations = 0;
      const navListener = (frame) => {
        if (frame === page.mainFrame()) mainFrameNavigations += 1;
      };

      // --- Hot State Machine on /treasury (growth -> free -> essential -> growth) ---
      await page.goto(`${BASE_URL}/treasury`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(450);
      mainFrameNavigations = 0;
      page.on('framenavigated', navListener);

      const planSelect = page.locator('[data-tour-id="demo-plan-switcher"] select');
      await planSelect.selectOption('free');
      await page.waitForTimeout(350);
      const lockedTreasuryText = await page.locator('body').innerText();
      assert(
        lockedTreasuryText.includes('Probar en Plan'),
        'Switching growth -> free did not immediately lock /treasury with FeatureLockCard'
      );

      // Upgrade free -> essential via FeatureLockCard button WITHOUT reload -> must unlock immediately!
      await page.getByRole('button', { name: /Probar en Plan/i }).first().click();
      await page.waitForTimeout(550);
      const unlockedTreasuryText = await page.locator('body').innerText();
      assert(
        /Consolidado SII F29 Global/i.test(unlockedTreasuryText) &&
          !unlockedTreasuryText.includes('Probar en Plan Operación Esencial'),
        'Upgrading free -> essential did NOT immediately unlock /treasury!'
      );

      // Upgrade essential -> growth via header selector WITHOUT reload
      await planSelect.selectOption('growth');
      await page.waitForTimeout(400);
      assert(
        mainFrameNavigations === 0,
        `Expected 0 page reloads (F5) during /treasury hot plan transitions, got ${mainFrameNavigations}`
      );
      page.off('framenavigated', navListener);

      // --- Hot State Machine on /analytics (growth -> free -> essential -> growth) ---
      await page.goto(`${BASE_URL}/analytics`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(550);
      mainFrameNavigations = 0;
      page.on('framenavigated', navListener);

      await planSelect.selectOption('free');
      await page.waitForTimeout(350);
      assert(
        (await page.locator('body').innerText()).includes('Módulo Analítica P&L'),
        'Switching growth -> free did not immediately lock /analytics'
      );

      await planSelect.selectOption('essential');
      await page.waitForTimeout(350);
      assert(
        (await page.locator('body').innerText()).includes('Módulo Analítica P&L'),
        '/analytics must remain locked on essential plan'
      );

      await page.getByRole('button', { name: /Probar en Plan/i }).first().click();
      await page.waitForTimeout(650);
      const unlockedAnalyticsCharts = await page
        .locator('.recharts-wrapper > svg.recharts-surface')
        .count();
      assert(
        unlockedAnalyticsCharts >= 2,
        'Upgrading essential -> growth did NOT immediately unlock /analytics Recharts!'
      );
      assert(
        mainFrameNavigations === 0,
        `Expected 0 page reloads (F5) during /analytics hot plan transitions, got ${mainFrameNavigations}`
      );
      page.off('framenavigated', navListener);

      // --- Hot State Machine + 1-Click Bridge on /especialidad (growth -> free -> essential -> growth) ---
      await page.goto(`${BASE_URL}/especialidad`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(500);
      assert(
        (await page.getByTestId('jump-to-quote-push-btn').count()) === 1 &&
          (await page.locator('#quote-push-panel').count()) === 1,
        '/especialidad missing 1-click Llevar Cálculo a Cotización bridge'
      );

      mainFrameNavigations = 0;
      page.on('framenavigated', navListener);
      await planSelect.selectOption('free');
      await page.waitForTimeout(350);
      // On free, trying to create a new project when Demo already has >= 2 active projects triggers quota guard cleanly
      const createModeBtn = page
        .locator('#quote-push-panel')
        .getByRole('button', { name: /^Crear\s+/i });
      await createModeBtn.click();
      await page.waitForTimeout(200);
      await page
        .locator('#quote-push-panel')
        .getByRole('button', { name: /Enviar partidas a Proyecto/i })
        .click();
      await page.waitForTimeout(300);
      const especialidadFreeAlert = await page.locator('#quote-push-panel').innerText();
      assert(
        /límite|Cupo|máximo|plan/i.test(especialidadFreeAlert),
        'Expected quota guard message on /especialidad when creating new Obra on free plan'
      );

      // Hot upgrade free -> essential -> growth WITHOUT reload: error clears and push succeeds!
      await planSelect.selectOption('essential');
      await page.waitForTimeout(350);
      await planSelect.selectOption('growth');
      await page.waitForTimeout(350);
      assert(
        (await page.locator('#quote-push-panel [role="alert"]').count()) === 0,
        'Upgrading plan in hot mode did not clear quota error alert in QuotePushPanel!'
      );
      assert(
        mainFrameNavigations === 0,
        `Expected 0 page reloads (F5) during /especialidad hot plan transitions, got ${mainFrameNavigations}`
      );
      page.off('framenavigated', navListener);

      // Execute full 1-Click Bridge on /especialidad -> inject calculated items into a new Obra!
      await page.getByTestId('jump-to-quote-push-btn').click();
      await page.waitForTimeout(350);
      await createModeBtn.click();
      await page.locator('#push-new-project-name').fill('Obra Puente Especialidad E2E');
      await page.locator('#push-new-client-name').fill('Inmobiliaria Andina SpA');
      await page
        .locator('#quote-push-panel')
        .getByRole('button', { name: /Enviar partidas a Proyecto/i })
        .click();
      await page.waitForTimeout(550);
      const pushStatus = page.locator('#quote-push-panel [role="status"]');
      await pushStatus.waitFor({ state: 'visible', timeout: 5000 });
      assert(
        (await pushStatus.innerText()).includes('Obra Puente Especialidad E2E'),
        'QuotePushPanel did not confirm injected items into Obra Puente Especialidad E2E'
      );
      await pushStatus.getByRole('link').click();
      await page.waitForURL(/\/events\/.+/, { timeout: 10000 });
      await page.waitForTimeout(500);
      assert(
        (await page.locator('body').innerText()).includes('Obra Puente Especialidad E2E'),
        '1-Click Bridge link from /especialidad did not open the created Obra'
      );

      // =========================================================
      // 4. AUDIT /costs (Maestro de Partidas Construcción)
      // =========================================================
      await page.goto(`${BASE_URL}/costs`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(500);
      const costsText = await page.locator('body').innerText();
      assert(
        costsText.includes('Tabiquería Metalcon') &&
          !/Cuarteto de Cuerdas|Banda Live/i.test(costsText),
        'Costs page did not show Construcción tariffs or leaked Eventos tariffs'
      );

      // =========================================================
      // 5. AUDIT /events & 1-Click Duplication + /events/new FrequentClientsBar + Express Quote
      // =========================================================
      await page.goto(`${BASE_URL}/events`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(500);
      const eventsText = await page.locator('body').innerText();
      assert(
        eventsText.includes('Remodelación Integral Casa Los Dominicos') &&
          !/Gala TechChile|Matrimonio Sof[ií]a/i.test(eventsText),
        'Events page leaked Eventos items in Construcción mode'
      );

      // Test 1-Click Duplication
      const dupBtns = page.getByRole('button', { name: /Duplicar\s+/i });
      assert((await dupBtns.count()) > 0, 'Missing 1-click Duplicar button on EventCard');
      await dupBtns.first().click();
      await page.waitForTimeout(500);
      const eventsAfterDup = await page.locator('body').innerText();
      assert(eventsAfterDup.includes('(Copia)'), 'Duplicated project did not appear on /events');

      // Test FrequentClientsBar interactive chip click + Cotización Express on /events/new
      await page.goto(`${BASE_URL}/events/new`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(450);
      const freqBar = page.getByTestId('frequent-clients-bar');
      assert((await freqBar.count()) === 1, 'Missing FrequentClientsBar commercial memory on /events/new');
      const firstClientChip = page.getByTestId('frequent-client-chip').first();
      assert((await firstClientChip.count()) === 1, 'Expected at least 1 frequent-client-chip on /events/new');
      await firstClientChip.click();
      await page.waitForTimeout(250);
      assert(
        (await page.getByTestId('frequent-client-insight').count()) === 1,
        'Clicking frequent-client-chip did not display frequent-client-insight banner'
      );
      const filledClientVal = await page.locator('input[name="client_company"]').inputValue();
      assert(
        filledClientVal.trim().length > 0,
        'Clicking frequent-client-chip did not auto-fill client_company input'
      );

      const expressBtn = page.getByRole('button', { name: /Crear Cotización Express/i }).first();
      assert((await expressBtn.count()) === 1, 'Missing Cotización Express button on /events/new');
      await expressBtn.click();
      await page.waitForURL(/\/events\/.+/, { timeout: 10000 });
      await page.waitForTimeout(600);
      const newEventUrl = page.url();
      const newEventDetailText = await page.locator('body').innerText();
      assert(
        newEventDetailText.includes('Borrador de Costos') &&
          newEventDetailText.includes('Presupuesto Oficial'),
        'Express Quote did not redirect to populated EventDetailPage'
      );

      // =========================================================
      // 6. AUDIT Showcase Completed Event Finanzas (Budget vs Actual Variance)
      // =========================================================
      await page.goto(`${BASE_URL}/events/d0000002-0000-4000-8000-000000000001`, {
        waitUntil: 'networkidle',
      });
      await page.waitForTimeout(500);
      await page.locator('button:has-text("Finanzas")').first().click();
      await page.waitForTimeout(350);
      const finText = await page.locator('body').innerText();
      assert(
        finText.includes('Control Presupuesto vs. Real'),
        'Missing Budget vs. Actual Variance card in Finanzas tab'
      );

      // =========================================================
      // 7. AUDIT /analytics (Multi-month growth/decline + multi-category CostDistribution)
      // =========================================================
      await page.goto(`${BASE_URL}/analytics`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(900);
      const chartCount = await page.locator('.recharts-wrapper > svg.recharts-surface').count();
      assert(chartCount >= 2, `Expected >= 2 Recharts SVGs in /analytics, got ${chartCount}`);
      const analyticsText = await page.locator('body').innerText();
      assert(
        analyticsText.includes('Mejor mes:') &&
          analyticsText.includes('Menor actividad:'),
        'Analytics missing growth/decline insight banner'
      );

      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, 'pw-demo-analytics-construccion.png'),
        fullPage: false,
      });

      // =========================================================
      // 8. AUDIT EventDetail: Hot Plan Switch on Project + WorkOrderPdfButton Download
      //    + Multicurrency UF + OCR Gasto + Non-DUO PDF Guard
      //    + Portal (/q/demo-...) with Valid RUT + Radar (1x) + WhatsApp B2B
      // =========================================================
      await page.goto(newEventUrl, { waitUntil: 'networkidle' });
      await page.waitForTimeout(500);

      // Approve draft items so Portal + WorkOrder PDF + Quote PDF are enabled
      const sharePortalBtn = page.getByTestId('share-quote-portal-btn');
      if (await sharePortalBtn.isDisabled()) {
        await page.locator('button:has-text("Borrador de Costos")').first().click();
        await page.waitForTimeout(350);
        const approveAllBtn = page
          .getByRole('button', { name: /Aprobar Todos|Aprobar Selección|Aprobar/i })
          .first();
        if ((await approveAllBtn.count()) > 0 && !(await approveAllBtn.isDisabled())) {
          await approveAllBtn.click();
          await page.waitForTimeout(500);
        }
      }

      // 8.0 Hot Plan Transition right inside EventDetailPage -> Presupuesto Oficial tab (growth -> free -> essential -> growth, 0 reloads!)
      await page.locator('button:has-text("Presupuesto Oficial")').first().click();
      await page.waitForTimeout(300);

      mainFrameNavigations = 0;
      page.on('framenavigated', navListener);
      await planSelect.selectOption('free');
      await page.waitForTimeout(350);
      assert(
        (await page.getByTestId('work-order-pdf-locked-demo').count()) >= 1 &&
          (await page.getByRole('button', { name: /Asesor CFO IA bloqueado en Plan Semilla/i }).count()) === 1,
        'Switching growth -> free on EventDetailPage did not lock WorkOrderPdfButton and show AI Copilot upsell'
      );
      await planSelect.selectOption('essential');
      await page.waitForTimeout(350);
      assert(
        (await page.getByTestId('work-order-pdf-btn').count()) >= 1 &&
          (await page.getByRole('button', { name: /Abrir Asesor Financiero CFO IA/i }).count()) === 1,
        'Switching free -> essential on EventDetailPage did not immediately unlock WorkOrderPdfButton & CFO AI Copilot'
      );
      await planSelect.selectOption('growth');
      await page.waitForTimeout(300);
      assert(
        mainFrameNavigations === 0,
        `Expected 0 reloads during EventDetailPage hot plan transitions, got ${mainFrameNavigations}`
      );
      page.off('framenavigated', navListener);

      // 8a. WorkOrderPdfButton (work-order-pdf-btn) actual PDF generation & download check
      const [workOrderDownload] = await Promise.all([
        page.waitForEvent('download', { timeout: 10000 }),
        page.getByTestId('work-order-pdf-btn').first().click(),
      ]);
      assert(
        /^orden-operativa-.*\.pdf$/i.test(workOrderDownload.suggestedFilename()),
        `Unexpected WorkOrder PDF filename: ${workOrderDownload.suggestedFilename()}`
      );

      // 8b. Multicurrency UF via EditEventDialog
      await page.getByRole('button', { name: /^Editar$/i }).first().click();
      await page.waitForTimeout(250);
      await page.locator('#edit_currency').selectOption('UF');
      await page.getByRole('button', { name: /Guardar Cambios/i }).click();
      await page.waitForTimeout(450);
      const detailAfterUf = await page.locator('body').innerText();
      assert(detailAfterUf.includes('UF ('), 'EventDetailPage did not show UF currency badge after edit');

      // 8c. OCR button in TransactionDialog (Finanzas -> Documento Gasto)
      await page.locator('button:has-text("Finanzas")').first().click();
      await page.waitForTimeout(300);
      await page.getByRole('button', { name: /Documento \(Gasto\)/i }).first().click();
      await page.waitForTimeout(300);
      assert(
        (await page.getByTestId('ocr-receipt-trigger').count()) === 1,
        'Missing OCR receipt scanner button inside Gasto TransactionDialog'
      );
      await page.keyboard.press('Escape');
      await page.waitForTimeout(200);

      // 8d. Non-DUO PDF Quote Modal Guard (hide DUO music video presets)
      await page.getByRole('button', { name: /Cotización Formal \(PDF\)/i }).first().click();
      await page.waitForTimeout(300);
      const pdfModal = page.getByRole('dialog');
      const videoSwitch = pdfModal.getByTestId('pdf-videos-toggle');
      await videoSwitch.scrollIntoViewIfNeeded();
      await videoSwitch.click();
      await page.waitForTimeout(250);
      const pdfModalText = await pdfModal.innerText();
      assert(
        !/Dúo de Cuerdas|Cuarteto de Cuerdas|Violín & Chelo/i.test(pdfModalText),
        'Non-DUO ClientQuotePdfDialog leaked DUO musical video presets!'
      );
      await page.keyboard.press('Escape');
      await page.waitForTimeout(200);

      // 8e. Share Interactive Quote Portal + Verify Initial Radar + WhatsApp B2B Link + Accept with Valid RUT
      assert(!(await sharePortalBtn.isDisabled()), 'Portal Cliente button remained disabled with approved items');
      await sharePortalBtn.click();
      await page.waitForTimeout(450);

      const initialRadarText = await page.getByTestId('quote-view-radar').innerText();
      assert(
        initialRadarText.includes('Pendiente de apertura'),
        `Expected initial quote-view-radar to be "Pendiente de apertura", got: ${initialRadarText}`
      );

      const whatsappBtn = page.getByTestId('whatsapp-quote-btn');
      assert((await whatsappBtn.count()) === 1, 'Missing whatsapp-quote-btn after sharing portal');
      const whatsappHref = (await whatsappBtn.getAttribute('href')) || '';
      const decodedWa = decodeURIComponent(whatsappHref);
      assert(
        whatsappHref.startsWith('https://wa.me/?text=') &&
          decodedWa.includes('/q/demo-') &&
          !/Costo Insumos|Margen/i.test(decodedWa),
        `Invalid or leaky whatsapp-quote-btn href: ${whatsappHref}`
      );

      const portalLinkEl = page.getByTestId('open-quote-portal-link');
      const portalHref = await portalLinkEl.getAttribute('href');
      assert(portalHref && portalHref.startsWith('/q/demo-'), `Invalid Demo portal href: ${portalHref}`);

      await page.goto(`${BASE_URL}${portalHref}`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(500);
      const portalText = await page.locator('body').innerText();
      assert(
        portalText.includes('Total Propuesta') &&
          portalText.includes('UF ') &&
          !/Costo Insumos|Margen\s*\(/i.test(portalText),
        'Public Quote Portal missing totals/UF or leaked internal cost/margin fields'
      );

      // Mobile viewport check on Public Quote Portal (390px)
      await page.setViewportSize({ width: 390, height: 844 });
      await page.waitForTimeout(200);
      await assertZeroHorizontalOverflow(page, 'Public Quote Portal /q/demo-... (mobile 390x844)');
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.waitForTimeout(200);

      // Sign digitally with Módulo 11 RUT (11.111.111-1 is mathematically valid) + explicit legal terms consent
      await page.getByPlaceholder(/Carolina Méndez/i).fill('Carolina Méndez Rojas');
      await page.getByPlaceholder('12.345.678-9').fill('111111111');
      await page.getByPlaceholder('cliente@empresa.cl').fill('cmendez@cordillera.cl');
      await page.getByTestId('quote-accept-terms').check();
      await page.getByRole('button', { name: /Aprobar Cotización/i }).click();
      await page.waitForTimeout(450);
      const portalAcceptedText = await page.locator('body').innerText();
      assert(
        portalAcceptedText.includes('Propuesta Aceptada Oficialmente'),
        'Public Quote Portal did not confirm acceptance'
      );

      // Verify status synced back to EventDetailPage ('Aprobado' + 'Aceptada Digitalmente') + View Radar (1x) + WhatsApp B2B + Work Order PDF
      await page.goto(newEventUrl, { waitUntil: 'networkidle' });
      await page.waitForTimeout(450);
      const syncedEventText = await page.locator('body').innerText();
      assert(
        syncedEventText.includes('Aprobado') && syncedEventText.includes('Aceptada Digitalmente'),
        'Accepted quote portal did not auto-promote Event status to Aprobado'
      );
      const radarAfterOpen = await page.getByTestId('quote-view-radar').innerText();
      assert(
        radarAfterOpen.includes('Visto por cliente (1x)') &&
          (await page.getByTestId('whatsapp-quote-btn').count()) >= 1 &&
          (await page.getByTestId('work-order-pdf-btn').count()) >= 1,
        `EventDetailPage missing Quote View Radar (1x) [got: "${radarAfterOpen}"], WhatsApp B2B button, or Work Order PDF button`
      );

      // =========================================================
      // 9. AUDIT /treasury (Flujo 30/60/90d, F29 Global, Cartola RCV, Agenda)
      // =========================================================
      await page.goto(`${BASE_URL}/treasury`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(800);
      const treasuryText = await page.locator('body').innerText();
      assert(
        /Por Cobrar Confirmado/i.test(treasuryText) &&
          /Consolidado SII F29 Global/i.test(treasuryText) &&
          /Caja Neta Realizada/i.test(treasuryText),
        `/treasury missing Cashflow or F29 KPI sections. Preview:\n${treasuryText.slice(0, 600)}`
      );
      const treasurySvgs = await page.locator('.recharts-wrapper > svg.recharts-surface').count();
      assert(treasurySvgs >= 1, 'Expected CashflowChart SVG in /treasury');

      await assertZeroHorizontalOverflow(page, '/treasury (desktop 1440x900)');

      await page.setViewportSize({ width: 390, height: 844 });
      await page.waitForTimeout(200);
      await assertZeroHorizontalOverflow(page, '/treasury (mobile 390x844)');
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.waitForTimeout(200);

      // Test Cartola & RCV SII Reconciler (1-Click Sample + Batch Insert)
      await page.getByRole('button', { name: /Cartola & RCV SII/i }).click();
      await page.waitForTimeout(300);
      await page.getByRole('button', { name: /Cargar Cartola Demo/i }).click();
      await page.waitForTimeout(300);
      await page.getByRole('button', { name: /Contabilizar \(3\)/i }).click();
      await page.waitForTimeout(500);
      const reconcilerAfterText = await page.locator('body').innerText();
      assert(
        reconcilerAfterText.includes('conciliados y contabilizados exitosamente'),
        'Bank & RCV Reconciler did not batch-insert demo movements'
      );

      // Verify reconciled movements appear in current Santiago month F29 (zero UTC month-boundary drop)
      await page.getByRole('button', { name: /Flujo.*F29/i }).click();
      await page.waitForTimeout(350);
      const f29AfterReconcileText = await page.locator('body').innerText();
      assert(
        !/Referencia Devengada\s*\(0 movs caja\)/i.test(f29AfterReconcileText) &&
          f29AfterReconcileText.includes('Referencia Devengada'),
        'Reconciled movements did not register in current Santiago month F29'
      );

      // Test Resource Calendar & Collision Detector Tab
      await page.getByRole('button', { name: /^Agenda/i }).click();
      await page.waitForTimeout(350);
      const agendaText = await page.locator('body').innerText();
      assert(
        agendaText.includes('Agenda Operativa'),
        'Resource Calendar Agenda tab did not render'
      );

      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, 'pw-demo-treasury.png'),
        fullPage: false,
      });

      assert(
        supabaseDbViolations.length === 0,
        `Demo mode made forbidden requests to supabase.co: ${supabaseDbViolations.join(', ')}`
      );

      await desktopCtx.close();

      assert(consoleErrors.length === 0, `Console errors detected:\n${consoleErrors.join('\n')}`);
      assert(pageErrors.length === 0, `Page errors detected:\n${pageErrors.join('\n')}`);
      assert(failedResponses.length === 0, `Failed HTTP responses:\n${failedResponses.join('\n')}`);

      console.log(
        'PLAYWRIGHT_ADVERSARIAL_AUDIT: ALL CHECKS PASSED (0 ERRORS, 0 OVERFLOWS, 0 RELOADS ON HOT PLAN SWITCHES, 100% VALUE FLOW & INDUSTRY COHERENCE, 0 SUPABASE CALLS)'
      );
    } catch (auditErr) {
      if (inflightRequests.size > 0) {
        console.error('INFLIGHT AT FAILURE:', [...inflightRequests.values()]);
      }
      throw auditErr;
    } finally {
      await browser.close();
    }
  } finally {
    if (serverStartedByUs && serverProc) {
      serverProc.kill('SIGTERM');
    }
  }
}

runAudit().catch((err) => {
  console.error(err);
  process.exit(1);
});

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

const MOCK_ADMIN_URL = 'test-mock-m7:supabase-admin';
const MOCK_NEXT_SERVER_URL = 'test-mock-m7:next-server';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === '@/lib/supabase/admin') {
      return { url: MOCK_ADMIN_URL, shortCircuit: true };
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
    if (url === MOCK_ADMIN_URL) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          export function createAdminClient() {
            return {
              from() { return this; },
              select() { return this; },
              eq() { return this; },
              is() { return this; },
              gte() { return this; },
              lt() { return this; },
              limit() { return this; },
              async maybeSingle() { return { data: null, error: null }; },
              async rpc() { return { data: null, error: null }; },
            };
          }
          export async function getAuthenticatedContext() { return null; }
          export async function ensureFiguraHqOrganization() { return null; }
        `,
      };
    }
    return nextLoad(url, context);
  },
});

const mfaTokenMod = await import('../../src/lib/mfa-email-token.ts');
const constantsMod = await import('../../src/lib/constants.ts');
const financeCoreMod = await import('../../src/lib/finance-core.ts');
const spreadsheetMod = await import('../../src/lib/spreadsheet-io.ts');
const saasFinanceMod = await import('../../src/lib/saas-finance-engine.ts');
const aiOptimizerMod = await import('../../src/lib/ai-optimizer.ts');
const utilsMod = await import('../../src/lib/utils.ts');

test('M7.1 — mfa-email-token: fail-closed sin MFA_EMAIL_COOKIE_SECRET/SERVICE_ROLE aunque exista ANON_KEY', async () => {
  const prevMfa = process.env.MFA_EMAIL_COOKIE_SECRET;
  const prevRole = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const prevAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  try {
    delete process.env.MFA_EMAIL_COOKIE_SECRET;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-key-must-never-sign';

    const signedNull = await mfaTokenMod.signEmailMfaCookie('user-123');
    assert.equal(signedNull, null);
    assert.equal(await mfaTokenMod.verifyEmailMfaCookie('anything.here', 'user-123'), false);

    process.env.MFA_EMAIL_COOKIE_SECRET = 'super-strong-mfa-secret-for-unit-test-only';
    const token = await mfaTokenMod.signEmailMfaCookie('user-123', 600);
    assert.ok(token && token.includes('.'));
    assert.equal(await mfaTokenMod.verifyEmailMfaCookie(token, 'user-123'), true);
    assert.equal(await mfaTokenMod.verifyEmailMfaCookie(token, 'other-user'), false);
    assert.equal(await mfaTokenMod.verifyEmailMfaCookie(`${token}tampered`, 'user-123'), false);
  } finally {
    if (prevMfa === undefined) delete process.env.MFA_EMAIL_COOKIE_SECRET;
    else process.env.MFA_EMAIL_COOKIE_SECRET = prevMfa;
    if (prevRole === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = prevRole;
    if (prevAnon === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    else process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = prevAnon;
  }
});

test('M7.2 — Ley 21.133 Honorarios: tasas progresivas 2026 (15.25%), 2027 (16%) y 2028+ (17%)', () => {
  assert.equal(constantsMod.getChileHonorariosRetentionRate(2026), 0.1525);
  assert.equal(constantsMod.getChileHonorariosRetentionRate(2027), 0.16);
  assert.equal(constantsMod.getChileHonorariosRetentionRate(2028), 0.17);
  assert.equal(constantsMod.getChileHonorariosRetentionRate(2030), 0.17);

  const g2027 = financeCoreMod.honorariosGrossUp(84000, constantsMod.getChileHonorariosRetentionRate(2027));
  assert.equal(g2027.bruto, 100000);
  assert.equal(g2027.retencion, 16000);

  const split = financeCoreMod.applyRetentionPolicy(100000, 'split_50_50', 0.16);
  assert.equal(split.retencionTotal, 16000);
  assert.equal(split.aporteEmpresa, 8000);
  assert.equal(split.descuentoPrestador, 8000);
});

test('M7.3 — spreadsheet-io: roundtrip OOXML UTF-8, defensa CSV Formula Injection y rechazo non-ZIP', async () => {
  const xlsx = spreadsheetMod.buildWorkbookXlsxBytes([
    {
      name: 'Cotización SII',
      rows: [{ Servicio: 'Producción Audio & Iluminación', 'Monto Neto': '350000' }],
    },
  ]);
  const rows = await spreadsheetMod.parseSpreadsheetArrayBufferToMatrix(
    xlsx.buffer.slice(xlsx.byteOffset, xlsx.byteOffset + xlsx.byteLength),
    false
  );
  assert.equal(rows.length, 2);
  assert.equal(rows[1][0], 'Producción Audio & Iluminación');
  assert.equal(String(rows[1][1]), '350000');

  assert.equal(spreadsheetMod.sanitizeCsvCell('=CMD|"/C calc"!A0'), `"'=CMD|""/C calc""!A0"`);
  assert.equal(spreadsheetMod.sanitizeCsvCell('+1+1'), `"'+1+1"`);

  await assert.rejects(
    async () =>
      spreadsheetMod.parseSpreadsheetArrayBufferToMatrix(
        Uint8Array.from(Buffer.from('CORRUPT_NOT_ZIP', 'utf8')).buffer,
        false
      ),
    /ZIP|PK|inválido|corrupto/i
  );
});

test('M7.4 — SII HQ: RUT Khipu Módulo 11 válido (76.197.434-3) y calendario F29 .ics RFC 5545', () => {
  const khipuVendor = saasFinanceMod.DEFAULT_SAAS_VENDORS.find((v) => v.id === 'khipu_gateway');
  assert.ok(khipuVendor);
  assert.equal(khipuVendor.vendor_rut, '76.197.434-3');
  assert.equal(utilsMod.validateRutCL(khipuVendor.vendor_rut), true);

  const ics = saasFinanceMod.buildF29IcsCalendar({
    periodYm: '2026-11',
    dueDateIso: '2026-12-20',
    daysUntilDue: 14,
    grossSalesClp: 1190000,
    netSalesClp: 1000000,
    ivaDebitoClp: 190000,
    ivaCreditoNacionalClp: 19000,
    ivaCreditoDte46Clp: 0,
    ivaCreditoTotalClp: 19000,
    remanenteAnteriorClp: 0,
    impuestoDeterminadoIvaClp: 171000,
    ivaRetenidoCod39Clp: 0,
    ppmRatePct: 1,
    ppmClp: 10000,
    totalF29ToPayClp: 181000,
    remanenteSiguienteClp: 0,
    opexCashOutClp: 119000,
    opexDeductibleNetClp: 100000,
    f22TaxShield125Clp: 12500,
    savedDigitalVatClp: 0,
    taxLeakageClp: 0,
    ebitdaNetClp: 900000,
    pendingDteCount: 0,
    pendingOcrCount: 0,
    status: 'open',
    paidAmountClp: null,
    f29Folio: null,
  });

  assert.ok(ics.includes('\r\n'));
  assert.ok(ics.includes('DTSTART;VALUE=DATE:20261212\r\nDTEND;VALUE=DATE:20261213'));
  assert.ok(ics.includes('DTSTART;VALUE=DATE:20261220\r\nDTEND;VALUE=DATE:20261221'));
});

test('M7.5 — AI Guardrails: DEMO_LOCAL_ORG_ID activa forceDeterministicDemo y extractClientIp prioriza x-vercel-forwarded-for', async () => {
  const prevKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = 'AIzaDummyShouldNotBeCalledInDemo';
  try {
    const guard = await aiOptimizerMod.guardAiEndpoint(
      {
        userId: 'd0000000-0000-4000-8000-000000000099',
        email: 'visitante@figura-sandbox.cl',
        profile: {
          id: 'd0000000-0000-4000-8000-000000000099',
          email: 'visitante@figura-sandbox.cl',
          role: 'admin',
          status: 'active',
          organization_id: 'd0000000-0000-4000-8000-000000000000',
          is_super_admin: false,
          created_at: '2026-01-01T00:00:00.000Z',
        },
        organization: {
          id: 'd0000000-0000-4000-8000-000000000000',
          name: 'Demo',
          slug: 'demo-sandbox',
          is_demo: true,
          is_active: true,
          subscription_tier: 'growth',
          subscription_status: 'active',
          selected_modules: [],
          bank_info: {},
        },
      },
      '198.51.100.44',
      { demoPlanTier: 'growth' }
    );
    assert.equal(guard.allowed, true);
    assert.equal(guard.forceDeterministicDemo, true);

    const headers = new Headers({
      'x-forwarded-for': '203.0.113.99',
      'x-vercel-forwarded-for': '198.51.100.44',
    });
    assert.equal(aiOptimizerMod.extractClientIp(headers), '198.51.100.44');
  } finally {
    if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevKey;
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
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

const MOCK_ADMIN_URL = 'test-mock-m11:supabase-admin';

globalThis.__m11Invitations = [];
globalThis.__m11Orgs = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'DUO Producciones',
    slug: 'duo-producciones',
    is_demo: false,
    is_active: true,
    bank_info: {},
  },
];

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === '@/lib/supabase/admin') {
      return { url: MOCK_ADMIN_URL, shortCircuit: true };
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
    if (url === MOCK_ADMIN_URL) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          function makeInvBuilder() {
            const filters = {};
            let op = 'select';
            let updatePatch = null;
            let insertPayload = null;
            const builder = {
              select() { return builder; },
              insert(rows) { op = 'insert'; insertPayload = Array.isArray(rows) ? rows[0] : rows; return builder; },
              update(patch) { op = 'update'; updatePatch = patch; return builder; },
              eq(col, val) { filters[col] = val; return builder; },
              is(col, val) { filters[col] = val; return builder; },
              lte(col, val) { filters['lte:' + col] = val; return builder; },
              order() { return builder; },
              limit() { return builder; },
              async single() { return this._exec(true); },
              async maybeSingle() { return this._exec(true); },
              then(onFulfilled, onRejected) { return this._exec(false).then(onFulfilled, onRejected); },
              async _exec(singleMode) {
                const store = globalThis.__m11Invitations;
                if (op === 'insert') {
                  store.unshift({ ...insertPayload });
                  return { data: insertPayload, error: null };
                }
                const matches = (row) => {
                  for (const [k, v] of Object.entries(filters)) {
                    if (k.startsWith('lte:')) {
                      const col = k.slice(4);
                      if (!(new Date(row[col]).getTime() <= new Date(v).getTime())) return false;
                    } else if (row[k] !== v) {
                      return false;
                    }
                  }
                  return true;
                };
                if (op === 'update') {
                  let updated = [];
                  for (let i = 0; i < store.length; i++) {
                    if (matches(store[i])) {
                      store[i] = { ...store[i], ...updatePatch };
                      updated.push(store[i]);
                      if (singleMode) break;
                    }
                  }
                  return { data: singleMode ? (updated[0] ?? null) : updated, error: null };
                }
                const found = store.filter(matches);
                return { data: singleMode ? (found[0] ?? null) : found, error: null };
              },
            };
            return builder;
          }

          export function createAdminClient() {
            return {
              from(table) {
                if (table === 'organization_invitations') return makeInvBuilder();
                const filters = {};
                const orgBuilder = {
                  select() { return orgBuilder; },
                  eq(col, val) { filters[col] = val; return orgBuilder; },
                  async maybeSingle() {
                    const hit = globalThis.__m11Orgs.find((o) => o.id === filters.id) ?? null;
                    return { data: hit, error: null };
                  },
                  async single() {
                    const hit = globalThis.__m11Orgs.find((o) => o.id === filters.id) ?? null;
                    return { data: hit, error: null };
                  },
                };
                return orgBuilder;
              },
            };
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

const invitationsMod = await import('../../src/lib/invitations.ts');
const { createAdminClient } = await import('@/lib/supabase/admin');

test('M11.1 — Tokens CSPRNG de 192 bits, SHA-256 sin texto plano y rechazo de códigos legados', async () => {
  globalThis.__m11Invitations = [];
  const admin = createAdminClient();

  // Códigos legados deben ser rechazados de plano
  for (const legacy of ['DUO-PROD-2026', 'FIGURA-HQ-2026', 'DEMO-ERP-2026', 'EMP-123456', '1234']) {
    assert.equal(invitationsMod.normalizeInviteToken(legacy), null);
    const preview = await invitationsMod.previewInvitationByToken({ admin, rawToken: legacy });
    assert.equal(preview.valid, false);
    assert.equal(preview.reason, 'invalid_format');
  }

  const { invitation, rawToken } = await invitationsMod.createSingleUseInvitation({
    admin,
    organizationId: '11111111-1111-4111-8111-111111111111',
    invitedEmail: 'Colaborador@Duo.cl',
    role: 'comercial',
    ttlHours: 72,
    createdBy: 'owner-1',
    createdByEmail: 'admin@duo.cl',
  });

  assert.match(rawToken, /^FINV-[0-9A-F]{48}$/);
  assert.equal(invitation.invited_email, 'colaborador@duo.cl');
  assert.equal(invitation.status, 'pending');
  assert.equal('token_hash' in invitation, false, 'Public DTO must never expose token_hash');

  // En almacenamiento solo existe el hash SHA-256, nunca el token en texto claro
  const stored = globalThis.__m11Invitations[0];
  assert.equal(stored.token_hash, crypto.createHash('sha256').update(rawToken).digest('hex'));
  assert.notEqual(stored.token_hash, rawToken);
});

test('M11.2 — Uso estrictamente único y vinculación exacta de correo (email-binding)', async () => {
  globalThis.__m11Invitations = [];
  const admin = createAdminClient();

  const { rawToken } = await invitationsMod.createSingleUseInvitation({
    admin,
    organizationId: '11111111-1111-4111-8111-111111111111',
    invitedEmail: 'camila@duo.cl',
    role: 'finanzas',
    ttlHours: 24,
    createdBy: 'owner-1',
    createdByEmail: 'admin@duo.cl',
  });

  // 1. Correo distinto debe ser rechazado con 403 y NO consumir el token
  const wrongEmailClaim = await invitationsMod.claimSingleUseInvitationAtomically({
    admin,
    rawToken,
    email: 'atacante@externo.cl',
  });
  assert.equal(wrongEmailClaim.ok, false);
  assert.equal(wrongEmailClaim.statusCode, 403);
  assert.equal(globalThis.__m11Invitations[0].status, 'pending');

  // 2. Primer canje con correo autorizado debe pasar a redeeming -> accepted
  const validClaim = await invitationsMod.claimSingleUseInvitationAtomically({
    admin,
    rawToken: rawToken.toLowerCase(), // normalización case-insensitive
    email: 'CAMILA@DUO.CL',
  });
  assert.equal(validClaim.ok, true);
  assert.equal(globalThis.__m11Invitations[0].status, 'redeeming');

  // 3. Intento concurrente mientras está redeeming debe fallar (409)
  const concurrentClaim = await invitationsMod.claimSingleUseInvitationAtomically({
    admin,
    rawToken,
    email: 'camila@duo.cl',
  });
  assert.equal(concurrentClaim.ok, false);
  assert.equal(concurrentClaim.statusCode, 409);

  await invitationsMod.finalizeClaimedInvitation({
    admin,
    invitationId: validClaim.invitation.id,
    userId: 'user-camila-1',
    storageMode: validClaim.storageMode,
  });
  assert.equal(globalThis.__m11Invitations[0].status, 'accepted');

  // 4. Segundo intento después de aceptada debe fallar con 410
  const replayClaim = await invitationsMod.claimSingleUseInvitationAtomically({
    admin,
    rawToken,
    email: 'camila@duo.cl',
  });
  assert.equal(replayClaim.ok, false);
  assert.equal(replayClaim.statusCode, 410);
});

test('M11.3 — Expiración, revocación y auditoría estática libre de códigos estáticos y signUp directo', async () => {
  globalThis.__m11Invitations = [];
  const admin = createAdminClient();

  const { invitation, rawToken } = await invitationsMod.createSingleUseInvitation({
    admin,
    organizationId: '11111111-1111-4111-8111-111111111111',
    invitedEmail: 'rodrigo@duo.cl',
    role: 'operaciones',
    ttlHours: 72,
    createdBy: 'owner-1',
    createdByEmail: 'admin@duo.cl',
  });

  // Revocación inmediata
  const rev = await invitationsMod.revokeOrganizationInvitation({
    admin,
    invitationId: invitation.id,
    organizationId: '11111111-1111-4111-8111-111111111111',
    isSuperAdmin: false,
  });
  assert.equal(rev.ok, true);

  const afterRevoke = await invitationsMod.claimSingleUseInvitationAtomically({
    admin,
    rawToken,
    email: 'rodrigo@duo.cl',
  });
  assert.equal(afterRevoke.ok, false);
  assert.equal(afterRevoke.statusCode, 410);

  // Expiración
  const expInvite = await invitationsMod.createSingleUseInvitation({
    admin,
    organizationId: '11111111-1111-4111-8111-111111111111',
    invitedEmail: 'expirado@duo.cl',
    role: 'comercial',
    ttlHours: 1,
    createdBy: 'owner-1',
    createdByEmail: 'admin@duo.cl',
  });
  globalThis.__m11Invitations[0].expires_at = new Date(Date.now() - 60_000).toISOString();

  const afterExpire = await invitationsMod.claimSingleUseInvitationAtomically({
    admin,
    rawToken: expInvite.rawToken,
    email: 'expirado@duo.cl',
  });
  assert.equal(afterExpire.ok, false);
  assert.equal(afterExpire.statusCode, 410);

  // Auditoría estática de src/
  const forbiddenPatterns = [
    'DUO-PROD-2026',
    'FIGURA-HQ-2026',
    'DEMO-ERP-2026',
    'FIGURA-DEMO-2026',
    'EMPRESA-2026',
    'supabase.auth.signUp',
  ];
  const srcDir = path.join(repoRoot, 'src');
  const stack = [srcDir];
  while (stack.length > 0) {
    const cur = stack.pop();
    for (const entry of fs.readdirSync(cur, { withFileTypes: true })) {
      const full = path.join(cur, entry.name);
      if (entry.isDirectory()) {
        stack.push(full);
      } else if (/\.(ts|tsx)$/.test(entry.name)) {
        const content = fs.readFileSync(full, 'utf8');
        for (const pat of forbiddenPatterns) {
          assert.equal(
            content.includes(pat),
            false,
            `Forbidden legacy pattern "${pat}" found in ${path.relative(repoRoot, full)}`
          );
        }
      }
    }
  }
});

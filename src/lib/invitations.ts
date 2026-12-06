import crypto from 'crypto';
import { createAdminClient, ensureFiguraHqOrganization } from '@/lib/supabase/admin';
import type { Organization, ProfileRole } from '@/types/database';

export type InvitationStatus = 'pending' | 'redeeming' | 'accepted' | 'revoked' | 'expired';

export interface StoredInvitationRecord {
  id: string;
  organization_id: string;
  invited_email: string;
  role: ProfileRole;
  token_hash: string;
  token_hint: string;
  status: InvitationStatus;
  expires_at: string;
  created_by: string | null;
  created_by_email: string | null;
  used_at: string | null;
  used_by_user_id: string | null;
  revoked_at: string | null;
  created_at: string;
}

export interface PublicInvitationSummary {
  id: string;
  organization_id: string;
  invited_email: string;
  role: ProfileRole;
  token_hint: string;
  status: InvitationStatus;
  expires_at: string;
  created_by_email: string | null;
  used_at: string | null;
  revoked_at: string | null;
  created_at: string;
}

export type PreviewInvitationResult =
  | {
      valid: true;
      organizationId: string;
      organizationName: string;
      maskedEmail: string;
      role: ProfileRole;
      expiresAt: string;
    }
  | {
      valid: false;
      reason: 'invalid_format' | 'not_found' | 'expired' | 'revoked' | 'used' | 'org_unavailable';
    };

export type ClaimInvitationResult =
  | {
      ok: true;
      invitation: PublicInvitationSummary;
      storageMode: 'table' | 'hq_ledger';
    }
  | {
      ok: false;
      statusCode: 400 | 403 | 404 | 409 | 410;
      error: string;
    };

const INVITE_TOKEN_REGEX = /^FINV-[0-9A-F]{48}$/;
const DEFAULT_TTL_HOURS = 72;
const MIN_TTL_HOURS = 1;
const MAX_TTL_HOURS = 168;

/**
 * Genera un token de invitación criptográfico de 192 bits de entropía (CSPRNG),
 * sin ningún prefijo derivado del nombre o slug de la empresa.
 */
export function generateCryptographicInviteToken(): string {
  return `FINV-${crypto.randomBytes(24).toString('hex').toUpperCase()}`;
}

/**
 * Normaliza y valida estrictamente el formato del token de invitación.
 * Rechaza de plano cualquier formato legado estático con prefijo de empresa/año.
 */
export function normalizeInviteToken(raw: string): string | null {
  const normalized = String(raw || '').trim().toUpperCase();
  if (!INVITE_TOKEN_REGEX.test(normalized)) {
    return null;
  }
  return normalized;
}

/**
 * Calcula el digest SHA-256 hex del token normalizado.
 * Nunca se almacena el token en texto claro en la base de datos.
 */
export function hashInviteToken(normalizedToken: string): string {
  return crypto.createHash('sha256').update(normalizedToken, 'utf8').digest('hex');
}

/**
 * Construye una referencia visual no sensible para auditoría y UI (ej. FINV-9F4A…3160).
 */
export function buildInviteTokenHint(normalizedToken: string): string {
  return `${normalizedToken.slice(0, 9)}…${normalizedToken.slice(-4)}`;
}

/**
 * Genera un valor sentinela inerte de 192 bits para satisfacer la restricción NOT NULL UNIQUE
 * de public.organizations.invite_code sin exponer ni permitir ningún código compartible.
 */
export function generateLockedOrgInviteSentinel(): string {
  return `LOCKED-${crypto.randomBytes(24).toString('hex').toUpperCase()}`;
}

/**
 * Compara dos correos electrónicos en tiempo constante mediante SHA-256 + timingSafeEqual.
 */
export function emailsMatchConstantTime(a: string, b: string): boolean {
  const normA = String(a || '').trim().toLowerCase();
  const normB = String(b || '').trim().toLowerCase();
  if (!normA || !normB) return false;
  const hashA = crypto.createHash('sha256').update(normA, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(normB, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function maskInvitedEmail(email: string): string {
  const [local, domain] = String(email || '').trim().toLowerCase().split('@');
  if (!local || !domain) return '***';
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}${'•'.repeat(Math.max(2, Math.min(6, local.length - visible.length)))}@${domain}`;
}

function toPublicSummary(row: StoredInvitationRecord): PublicInvitationSummary {
  return {
    id: row.id,
    organization_id: row.organization_id,
    invited_email: row.invited_email,
    role: row.role,
    token_hint: row.token_hint,
    status: row.status,
    expires_at: row.expires_at,
    created_by_email: row.created_by_email,
    used_at: row.used_at,
    revoked_at: row.revoked_at,
    created_at: row.created_at,
  };
}

function clampTtlHours(ttlHours?: number): number {
  const num = Number(ttlHours);
  if (!Number.isFinite(num)) return DEFAULT_TTL_HOURS;
  return Math.max(MIN_TTL_HOURS, Math.min(MAX_TTL_HOURS, Math.round(num)));
}

function isMissingInvitationsTableError(error: any): boolean {
  const code = String(error?.code || '');
  const msg = String(error?.message || '').toLowerCase();
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    msg.includes('organization_invitations')
  );
}

async function readHqLedger(
  admin: ReturnType<typeof createAdminClient>
): Promise<{ hqOrg: Organization; items: StoredInvitationRecord[] }> {
  const hqOrg = await ensureFiguraHqOrganization(admin);
  if (!hqOrg) {
    throw new Error('No se pudo inicializar el almacenamiento seguro de invitaciones.');
  }
  const raw = (hqOrg.bank_info as any)?.__saas_invitations_ledger;
  const items: StoredInvitationRecord[] = Array.isArray(raw) ? raw : [];
  return { hqOrg, items };
}

async function writeHqLedger(
  admin: ReturnType<typeof createAdminClient>,
  hqOrg: Organization,
  items: StoredInvitationRecord[]
): Promise<void> {
  const { data: freshHq } = await admin
    .from('organizations')
    .select('bank_info')
    .eq('id', hqOrg.id)
    .single();

  const currentBank = ((freshHq?.bank_info || hqOrg.bank_info || {}) as Record<string, unknown>);
  const nextBank = {
    ...currentBank,
    __saas_invitations_ledger: items.slice(0, 500),
  };

  const { error } = await admin
    .from('organizations')
    .update({ bank_info: nextBank as any })
    .eq('id', hqOrg.id);

  if (error) {
    throw error;
  }
}

export async function createSingleUseInvitation(params: {
  admin: ReturnType<typeof createAdminClient>;
  organizationId: string;
  invitedEmail: string;
  role: ProfileRole;
  ttlHours?: number;
  createdBy: string | null;
  createdByEmail: string | null;
}): Promise<{ invitation: PublicInvitationSummary; rawToken: string }> {
  const { admin, organizationId, invitedEmail, role, ttlHours, createdBy, createdByEmail } = params;
  const normalizedEmail = invitedEmail.trim().toLowerCase();
  const safeTtlHours = clampTtlHours(ttlHours);
  const now = new Date();
  const nowIso = now.toISOString();
  const expiresAt = new Date(now.getTime() + safeTtlHours * 3_600_000).toISOString();

  const rawToken = generateCryptographicInviteToken();
  const tokenHash = hashInviteToken(rawToken);
  const tokenHint = buildInviteTokenHint(rawToken);

  const newRecord: StoredInvitationRecord = {
    id: crypto.randomUUID(),
    organization_id: organizationId,
    invited_email: normalizedEmail,
    role,
    token_hash: tokenHash,
    token_hint: tokenHint,
    status: 'pending',
    expires_at: expiresAt,
    created_by: createdBy,
    created_by_email: createdByEmail,
    used_at: null,
    used_by_user_id: null,
    revoked_at: null,
    created_at: nowIso,
  };

  // Intento 1: tabla SQL dedicada public.organization_invitations
  const revokePrevRes = await (admin as any)
    .from('organization_invitations')
    .update({ status: 'revoked', revoked_at: nowIso })
    .eq('organization_id', organizationId)
    .eq('invited_email', normalizedEmail)
    .eq('status', 'pending');

  if (!revokePrevRes.error) {
    const insertRes = await (admin as any)
      .from('organization_invitations')
      .insert(newRecord)
      .select('*')
      .single();

    if (!insertRes.error && insertRes.data) {
      return {
        invitation: toPublicSummary(insertRes.data as StoredInvitationRecord),
        rawToken,
      };
    }
    if (insertRes.error && !isMissingInvitationsTableError(insertRes.error)) {
      throw insertRes.error;
    }
  } else if (!isMissingInvitationsTableError(revokePrevRes.error)) {
    throw revokePrevRes.error;
  }

  // Fallback transparente: ledger privado en figura-hq (cuando la migración SQL aún no se aplica)
  const { hqOrg, items } = await readHqLedger(admin);
  const nextItems = items.map((item) =>
    item.organization_id === organizationId &&
    item.invited_email === normalizedEmail &&
    item.status === 'pending'
      ? { ...item, status: 'revoked' as const, revoked_at: nowIso }
      : item
  );
  nextItems.unshift(newRecord);
  await writeHqLedger(admin, hqOrg, nextItems);

  return {
    invitation: toPublicSummary(newRecord),
    rawToken,
  };
}

export async function listOrganizationInvitations(params: {
  admin: ReturnType<typeof createAdminClient>;
  organizationId: string;
}): Promise<PublicInvitationSummary[]> {
  const { admin, organizationId } = params;
  const nowIso = new Date().toISOString();

  // Marcar expiradas en SQL si la tabla existe
  const expireRes = await (admin as any)
    .from('organization_invitations')
    .update({ status: 'expired' })
    .eq('organization_id', organizationId)
    .eq('status', 'pending')
    .lte('expires_at', nowIso);

  if (!expireRes.error) {
    const listRes = await (admin as any)
      .from('organization_invitations')
      .select(
        'id, organization_id, invited_email, role, token_hint, status, expires_at, created_by_email, used_at, revoked_at, created_at'
      )
      .eq('organization_id', organizationId)
      .order('created_at', { ascending: false })
      .limit(50);

    if (!listRes.error) {
      return (listRes.data || []) as PublicInvitationSummary[];
    }
    if (!isMissingInvitationsTableError(listRes.error)) {
      throw listRes.error;
    }
  } else if (!isMissingInvitationsTableError(expireRes.error)) {
    throw expireRes.error;
  }

  // Fallback ledger
  const { hqOrg, items } = await readHqLedger(admin);
  const nowMs = Date.now();
  let changed = false;
  const updated = items.map((item) => {
    if (item.status === 'pending' && new Date(item.expires_at).getTime() <= nowMs) {
      changed = true;
      return { ...item, status: 'expired' as const };
    }
    return item;
  });
  if (changed) {
    await writeHqLedger(admin, hqOrg, updated);
  }
  return updated
    .filter((item) => item.organization_id === organizationId)
    .slice(0, 50)
    .map(toPublicSummary);
}

export async function revokeOrganizationInvitation(params: {
  admin: ReturnType<typeof createAdminClient>;
  invitationId: string;
  organizationId: string;
  isSuperAdmin: boolean;
}): Promise<{ ok: boolean; error?: string }> {
  const { admin, invitationId, organizationId, isSuperAdmin } = params;
  const nowIso = new Date().toISOString();

  let query = (admin as any)
    .from('organization_invitations')
    .update({ status: 'revoked', revoked_at: nowIso })
    .eq('id', invitationId)
    .eq('status', 'pending');

  if (!isSuperAdmin) {
    query = query.eq('organization_id', organizationId);
  }

  const sqlRes = await query.select('id').maybeSingle();
  if (!sqlRes.error) {
    if (!sqlRes.data) {
      return { ok: false, error: 'Invitación no encontrada o ya procesada.' };
    }
    return { ok: true };
  }
  if (!isMissingInvitationsTableError(sqlRes.error)) {
    throw sqlRes.error;
  }

  // Fallback ledger
  const { hqOrg, items } = await readHqLedger(admin);
  let found = false;
  const nextItems = items.map((item) => {
    const orgMatch = isSuperAdmin || item.organization_id === organizationId;
    if (item.id === invitationId && orgMatch && item.status === 'pending') {
      found = true;
      return { ...item, status: 'revoked' as const, revoked_at: nowIso };
    }
    return item;
  });

  if (!found) {
    return { ok: false, error: 'Invitación no encontrada o ya procesada.' };
  }
  await writeHqLedger(admin, hqOrg, nextItems);
  return { ok: true };
}

async function findInvitationByHash(
  admin: ReturnType<typeof createAdminClient>,
  tokenHash: string
): Promise<{ record: StoredInvitationRecord | null; storageMode: 'table' | 'hq_ledger' }> {
  const sqlRes = await (admin as any)
    .from('organization_invitations')
    .select('*')
    .eq('token_hash', tokenHash)
    .maybeSingle();

  if (!sqlRes.error) {
    return {
      record: (sqlRes.data as StoredInvitationRecord | null) ?? null,
      storageMode: 'table',
    };
  }
  if (!isMissingInvitationsTableError(sqlRes.error)) {
    throw sqlRes.error;
  }

  const { items } = await readHqLedger(admin);
  const hit = items.find((i) => i.token_hash === tokenHash) ?? null;
  return { record: hit, storageMode: 'hq_ledger' };
}

export async function previewInvitationByToken(params: {
  admin: ReturnType<typeof createAdminClient>;
  rawToken: string;
}): Promise<PreviewInvitationResult> {
  const normalized = normalizeInviteToken(params.rawToken);
  if (!normalized) {
    return { valid: false, reason: 'invalid_format' };
  }

  const tokenHash = hashInviteToken(normalized);
  const { record } = await findInvitationByHash(params.admin, tokenHash);
  if (!record) {
    return { valid: false, reason: 'not_found' };
  }

  if (record.status === 'accepted' || record.used_at !== null || record.status === 'redeeming') {
    return { valid: false, reason: 'used' };
  }
  if (record.status === 'revoked') {
    return { valid: false, reason: 'revoked' };
  }
  if (record.status === 'expired' || new Date(record.expires_at).getTime() <= Date.now()) {
    return { valid: false, reason: 'expired' };
  }

  const { data: org } = await params.admin
    .from('organizations')
    .select('id, name, slug, is_demo, is_active')
    .eq('id', record.organization_id)
    .maybeSingle();

  if (!org || org.is_active === false || org.is_demo || org.slug === 'figura-hq') {
    return { valid: false, reason: 'org_unavailable' };
  }

  return {
    valid: true,
    organizationId: org.id,
    organizationName: org.name,
    maskedEmail: maskInvitedEmail(record.invited_email),
    role: record.role,
    expiresAt: record.expires_at,
  };
}

export async function claimSingleUseInvitationAtomically(params: {
  admin: ReturnType<typeof createAdminClient>;
  rawToken: string;
  email: string;
}): Promise<ClaimInvitationResult> {
  const normalized = normalizeInviteToken(params.rawToken);
  if (!normalized) {
    return {
      ok: false,
      statusCode: 400,
      error:
        'Formato de token de invitación inválido. Solicite un nuevo enlace personal de un solo uso al administrador de su empresa.',
    };
  }

  const tokenHash = hashInviteToken(normalized);
  const { record, storageMode } = await findInvitationByHash(params.admin, tokenHash);
  if (!record) {
    return {
      ok: false,
      statusCode: 404,
      error: 'El token de invitación no es válido, expiró o ya fue utilizado.',
    };
  }

  if (record.status === 'accepted' || record.used_at !== null) {
    return {
      ok: false,
      statusCode: 410,
      error: 'Esta invitación ya fue utilizada. Cada enlace de acceso es estrictamente de un solo uso.',
    };
  }
  if (record.status === 'redeeming') {
    return {
      ok: false,
      statusCode: 409,
      error: 'Esta invitación está siendo procesada en otra solicitud simultánea.',
    };
  }
  if (record.status === 'revoked') {
    return {
      ok: false,
      statusCode: 410,
      error: 'Esta invitación fue revocada por el administrador de la empresa.',
    };
  }
  if (record.status === 'expired' || new Date(record.expires_at).getTime() <= Date.now()) {
    return {
      ok: false,
      statusCode: 410,
      error: 'Esta invitación expiró. Solicite un nuevo enlace de acceso.',
    };
  }

  if (!emailsMatchConstantTime(params.email, record.invited_email)) {
    return {
      ok: false,
      statusCode: 403,
      error: 'Este enlace de invitación fue emitido exclusivamente para otro correo electrónico.',
    };
  }

  if (storageMode === 'table') {
    const claimRes = await (params.admin as any)
      .from('organization_invitations')
      .update({ status: 'redeeming' })
      .eq('id', record.id)
      .eq('status', 'pending')
      .is('used_at', null)
      .select('*')
      .maybeSingle();

    if (claimRes.error) throw claimRes.error;
    if (!claimRes.data) {
      return {
        ok: false,
        statusCode: 409,
        error: 'Esta invitación ya fue reclamada o revocada concurrentemente.',
      };
    }

    return {
      ok: true,
      invitation: toPublicSummary(claimRes.data as StoredInvitationRecord),
      storageMode: 'table',
    };
  }

  // Fallback ledger
  const { hqOrg, items } = await readHqLedger(params.admin);
  let claimed: StoredInvitationRecord | null = null;
  const nextItems = items.map((item) => {
    if (
      item.id === record.id &&
      item.status === 'pending' &&
      item.used_at === null &&
      new Date(item.expires_at).getTime() > Date.now()
    ) {
      claimed = { ...item, status: 'redeeming' };
      return claimed;
    }
    return item;
  });

  if (!claimed) {
    return {
      ok: false,
      statusCode: 409,
      error: 'Esta invitación ya fue reclamada o revocada concurrentemente.',
    };
  }

  await writeHqLedger(params.admin, hqOrg, nextItems);
  return {
    ok: true,
    invitation: toPublicSummary(claimed),
    storageMode: 'hq_ledger',
  };
}

export async function finalizeClaimedInvitation(params: {
  admin: ReturnType<typeof createAdminClient>;
  invitationId: string;
  userId: string;
  storageMode: 'table' | 'hq_ledger';
}): Promise<void> {
  const nowIso = new Date().toISOString();
  if (params.storageMode === 'table') {
    const { error } = await (params.admin as any)
      .from('organization_invitations')
      .update({
        status: 'accepted',
        used_at: nowIso,
        used_by_user_id: params.userId,
      })
      .eq('id', params.invitationId);
    if (error) throw error;
    return;
  }

  const { hqOrg, items } = await readHqLedger(params.admin);
  const nextItems = items.map((item) =>
    item.id === params.invitationId
      ? {
          ...item,
          status: 'accepted' as const,
          used_at: nowIso,
          used_by_user_id: params.userId,
        }
      : item
  );
  await writeHqLedger(params.admin, hqOrg, nextItems);
}

export async function rollbackClaimedInvitation(params: {
  admin: ReturnType<typeof createAdminClient>;
  invitationId: string;
  storageMode: 'table' | 'hq_ledger';
}): Promise<void> {
  if (params.storageMode === 'table') {
    await (params.admin as any)
      .from('organization_invitations')
      .update({ status: 'pending' })
      .eq('id', params.invitationId)
      .eq('status', 'redeeming');
    return;
  }

  const { hqOrg, items } = await readHqLedger(params.admin);
  const nextItems = items.map((item) =>
    item.id === params.invitationId && item.status === 'redeeming'
      ? { ...item, status: 'pending' as const }
      : item
  );
  await writeHqLedger(adminOrThrow(params.admin), hqOrg, nextItems);
}

function adminOrThrow(admin: ReturnType<typeof createAdminClient>) {
  return admin;
}

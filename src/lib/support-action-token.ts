import crypto from 'crypto';
import { checkDistributedRateLimit } from '@/lib/ai-optimizer';

export const SUPPORT_ACTION_TTL_SECONDS = 600; // 10 minutos

export type SupportActionKind =
  | 'update_billing_profile'
  | 'resend_dte_pdf'
  | 'send_password_reset'
  | 'resend_invitation'
  | 'escalate_outage';

export interface SupportPendingActionPayload {
  jti: string;
  orgId: string;
  userId: string;
  sessionId: string;
  kind: SupportActionKind;
  summary: string;
  data: Record<string, unknown>;
  iat: number;
  exp: number;
}

export interface SignedSupportActionResult {
  token: string;
  jti: string;
  expiresAt: string;
}

/**
 * Resolves the server-only HMAC signing secret for support action tokens.
 * FAIL-CLOSED: never falls back to NEXT_PUBLIC_SUPABASE_ANON_KEY or a hardcoded literal.
 */
export function resolveSupportActionSecret(secretOverride?: string): string {
  const secret =
    secretOverride?.trim() ||
    process.env.SUPPORT_ACTION_SECRET?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    '';

  if (!secret || secret.length < 16) {
    throw new Error('SUPPORT_ACTION_SECRET_UNAVAILABLE');
  }
  return secret;
}

function toBase64Url(input: Buffer | string): string {
  const buf = typeof input === 'string' ? Buffer.from(input, 'utf8') : input;
  return buf.toString('base64url');
}

function fromBase64Url(input: string): string {
  return Buffer.from(input, 'base64url').toString('utf8');
}

function computeHmacSignature(encodedPayload: string, secret: string): Buffer {
  return crypto.createHmac('sha256', secret).update(encodedPayload, 'utf8').digest();
}

export function signSupportActionToken(
  input: {
    orgId: string;
    userId: string;
    sessionId: string;
    kind: SupportActionKind;
    summary: string;
    data: Record<string, unknown>;
    ttlSeconds?: number;
  },
  secretOverride?: string
): SignedSupportActionResult {
  const secret = resolveSupportActionSecret(secretOverride);
  const nowSec = Math.floor(Date.now() / 1000);
  const ttl = Math.max(30, Math.min(SUPPORT_ACTION_TTL_SECONDS, input.ttlSeconds ?? SUPPORT_ACTION_TTL_SECONDS));
  const jti = crypto.randomUUID();

  const payload: SupportPendingActionPayload = {
    jti,
    orgId: input.orgId,
    userId: input.userId,
    sessionId: input.sessionId,
    kind: input.kind,
    summary: String(input.summary || '').slice(0, 240),
    data: input.data,
    iat: nowSec,
    exp: nowSec + ttl,
  };

  const encoded = toBase64Url(JSON.stringify(payload));
  const sig = toBase64Url(computeHmacSignature(encoded, secret));

  return {
    token: `${encoded}.${sig}`,
    jti,
    expiresAt: new Date(payload.exp * 1000).toISOString(),
  };
}

export type VerifySupportActionResult =
  | { ok: true; payload: SupportPendingActionPayload }
  | { ok: false; error: string };

export function verifySupportActionToken(
  token: string,
  expected: {
    orgId: string;
    userId: string;
    sessionId?: string;
  },
  secretOverride?: string,
  nowMs: number = Date.now()
): VerifySupportActionResult {
  let secret: string;
  try {
    secret = resolveSupportActionSecret(secretOverride);
  } catch {
    return { ok: false, error: 'Servicio de confirmación de acciones no disponible.' };
  }

  if (typeof token !== 'string' || !token.includes('.')) {
    return { ok: false, error: 'Token de acción inválido.' };
  }

  const parts = token.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return { ok: false, error: 'Formato de token inválido.' };
  }

  const [encodedPayload, encodedSig] = parts;
  let providedSig: Buffer;
  try {
    providedSig = Buffer.from(encodedSig, 'base64url');
  } catch {
    return { ok: false, error: 'Firma de token inválida.' };
  }

  const expectedSig = computeHmacSignature(encodedPayload, secret);
  if (
    providedSig.length !== expectedSig.length ||
    !crypto.timingSafeEqual(providedSig, expectedSig)
  ) {
    return { ok: false, error: 'Firma de token no válida.' };
  }

  let payload: SupportPendingActionPayload;
  try {
    payload = JSON.parse(fromBase64Url(encodedPayload)) as SupportPendingActionPayload;
  } catch {
    return { ok: false, error: 'Carga útil de token corrupta.' };
  }

  const nowSec = Math.floor(nowMs / 1000);
  if (
    !payload ||
    typeof payload.jti !== 'string' ||
    payload.jti.length < 8 ||
    typeof payload.orgId !== 'string' ||
    typeof payload.userId !== 'string' ||
    typeof payload.sessionId !== 'string' ||
    typeof payload.kind !== 'string' ||
    typeof payload.exp !== 'number' ||
    typeof payload.iat !== 'number'
  ) {
    return { ok: false, error: 'Campos obligatorios de token incompletos.' };
  }

  if (payload.iat > nowSec + 60) {
    return { ok: false, error: 'Token emitido con marca temporal futura.' };
  }

  if (payload.exp <= nowSec) {
    return { ok: false, error: 'La confirmación expiró (máx. 10 minutos). Solicítela nuevamente.' };
  }

  if (payload.orgId !== expected.orgId || payload.userId !== expected.userId) {
    return { ok: false, error: 'El token no corresponde a la sesión o empresa activa.' };
  }

  if (expected.sessionId && payload.sessionId !== expected.sessionId) {
    return { ok: false, error: 'El token no corresponde a la conversación actual.' };
  }

  return { ok: true, payload };
}

/**
 * Consumes a token's `jti` as a single-use nonce (10 min TTL) via distributed rate limit.
 * Prevents replay attacks on confirmed actions.
 */
export async function consumeSupportActionNonce(
  jti: string,
  rateLimiter: (key: string, limit: number, windowSeconds: number) => Promise<boolean> = checkDistributedRateLimit
): Promise<boolean> {
  const cleanJti = String(jti || '').trim();
  if (!cleanJti || cleanJti.length > 128) return false;
  return rateLimiter(`support_jti:${cleanJti}`, 1, SUPPORT_ACTION_TTL_SECONDS);
}

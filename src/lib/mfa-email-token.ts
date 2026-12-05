/**
 * Edge-compatible HMAC-SHA256 signer/verifier for complementary Email OTP 2FA verification.
 * Uses Web Crypto API so it works identically in Next.js Edge Middleware and Node.js Route Handlers.
 */

export const EMAIL_MFA_COOKIE_NAME = 'figura_mfa_email_ok';
export const EMAIL_MFA_TTL_SECONDS = 12 * 60 * 60; // 12 hours

function getSigningSecret(): string | null {
  const secret =
    process.env.MFA_EMAIL_COOKIE_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!secret || secret.length < 16) return null;
  return `figura-mfa-email-v1:${secret}`;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(input: string): Uint8Array | null {
  try {
    const padded = input.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (padded.length % 4)) % 4;
    const binary = atob(padded + '='.repeat(padLen));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  const enc = new TextEncoder();
  return crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

export async function signEmailMfaCookie(userId: string): Promise<string | null> {
  const secret = getSigningSecret();
  if (!secret || !userId) return null;

  const exp = Math.floor(Date.now() / 1000) + EMAIL_MFA_TTL_SECONDS;
  const payload = `${userId}.${exp}`;
  const enc = new TextEncoder();
  const payloadB64 = toBase64Url(enc.encode(payload));

  const key = await importHmacKey(secret);
  const sigBuf = await crypto.subtle.sign('HMAC', key, enc.encode(payloadB64));
  const sigB64 = toBase64Url(new Uint8Array(sigBuf));

  return `${payloadB64}.${sigB64}`;
}

export async function verifyEmailMfaCookie(
  cookieValue: string | undefined | null,
  expectedUserId: string
): Promise<boolean> {
  if (!cookieValue || !expectedUserId) return false;
  const secret = getSigningSecret();
  if (!secret) return false;

  const parts = cookieValue.split('.');
  if (parts.length !== 2) return false;

  const [payloadB64, sigB64] = parts;
  const sigBytes = fromBase64Url(sigB64);
  const payloadBytes = fromBase64Url(payloadB64);
  if (!sigBytes || !payloadBytes) return false;

  try {
    const key = await importHmacKey(secret);
    const enc = new TextEncoder();
    const isValidSig = await crypto.subtle.verify(
      'HMAC',
      key,
      sigBytes.buffer as ArrayBuffer,
      enc.encode(payloadB64)
    );
    if (!isValidSig) return false;

    const payload = new TextDecoder().decode(payloadBytes);
    const dotIdx = payload.lastIndexOf('.');
    if (dotIdx <= 0) return false;

    const userId = payload.slice(0, dotIdx);
    const exp = Number(payload.slice(dotIdx + 1));

    if (userId !== expectedUserId) return false;
    if (!Number.isFinite(exp) || exp <= Math.floor(Date.now() / 1000)) return false;

    return true;
  } catch {
    return false;
  }
}

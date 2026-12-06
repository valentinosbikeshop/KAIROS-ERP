import crypto from 'crypto';
import { SUPER_ADMIN_EMAIL } from '@/lib/constants';
import { stripHeaderCrlf } from '@/lib/autonomous-mailer';

export const RESEND_WEBHOOK_MAX_BYTES = 262144;
export const SVIX_MAX_PAST_DRIFT_SECONDS = 300;
export const SVIX_MAX_FUTURE_DRIFT_SECONDS = 60;

export interface SvixVerificationInput {
  rawBody: string;
  svixId: string | null;
  svixTimestamp: string | null;
  svixSignature: string | null;
  secret: string | undefined | null;
  nowMs?: number;
}

export type SvixVerificationResult =
  | { ok: true; svixId: string; timestampSec: number }
  | { ok: false; code: 'missing_secret' | 'missing_headers' | 'invalid_timestamp' | 'expired_timestamp' | 'invalid_signature' };

export function decodeSvixSecret(secret: string): Buffer {
  const trimmed = secret.trim();
  if (!trimmed) return Buffer.alloc(0);
  if (trimmed.startsWith('whsec_')) {
    return Buffer.from(trimmed.slice(6), 'base64');
  }
  return Buffer.from(trimmed, 'utf8');
}

export function verifySvixWebhookSignature(input: SvixVerificationInput): SvixVerificationResult {
  const secret = input.secret?.trim();
  if (!secret) {
    return { ok: false, code: 'missing_secret' };
  }

  const svixId = input.svixId?.trim() || '';
  const svixTimestamp = input.svixTimestamp?.trim() || '';
  const svixSignature = input.svixSignature?.trim() || '';

  if (!svixId || !svixTimestamp || !svixSignature) {
    return { ok: false, code: 'missing_headers' };
  }

  if (!/^\d+$/.test(svixTimestamp)) {
    return { ok: false, code: 'invalid_timestamp' };
  }

  const timestampSec = Number(svixTimestamp);
  if (!Number.isSafeInteger(timestampSec) || timestampSec <= 0) {
    return { ok: false, code: 'invalid_timestamp' };
  }

  const nowSec = Math.floor((input.nowMs ?? Date.now()) / 1000);
  if (
    nowSec - timestampSec > SVIX_MAX_PAST_DRIFT_SECONDS ||
    timestampSec - nowSec > SVIX_MAX_FUTURE_DRIFT_SECONDS
  ) {
    return { ok: false, code: 'expired_timestamp' };
  }

  const keyBytes = decodeSvixSecret(secret);
  if (keyBytes.length === 0) {
    return { ok: false, code: 'missing_secret' };
  }

  const signedContent = `${svixId}.${svixTimestamp}.${input.rawBody}`;
  const expectedDigest = crypto
    .createHmac('sha256', keyBytes)
    .update(signedContent, 'utf8')
    .digest();

  const signatures = svixSignature.split(/\s+/).filter(Boolean);
  for (const token of signatures) {
    const commaIdx = token.indexOf(',');
    if (commaIdx <= 0) continue;
    const version = token.slice(0, commaIdx);
    const sigBase64 = token.slice(commaIdx + 1);
    if (version !== 'v1' || !sigBase64) continue;

    const candidateDigest = Buffer.from(sigBase64, 'base64');
    if (
      candidateDigest.length === expectedDigest.length &&
      crypto.timingSafeEqual(candidateDigest, expectedDigest)
    ) {
      return { ok: true, svixId, timestampSec };
    }
  }

  return { ok: false, code: 'invalid_signature' };
}

export interface ParsedResendSuppressionAction {
  eventType: string;
  shouldSuppress: boolean;
  reason?: 'hard_bounce' | 'complaint';
  bounceSubType?: string | null;
  diagnostic?: string | null;
  emails: string[];
}

export function extractResendRecipients(rawTo: unknown): string[] {
  const list = Array.isArray(rawTo) ? rawTo : typeof rawTo === 'string' ? [rawTo] : [];
  const normalized = new Set<string>();
  const superAdmin = SUPER_ADMIN_EMAIL.trim().toLowerCase();

  for (const item of list) {
    const raw = String(item ?? '').trim();
    const angleMatch = raw.match(/<([^>]+)>/);
    const email = stripHeaderCrlf(angleMatch ? angleMatch[1] : raw, 254).toLowerCase();
    if (!email || !email.includes('@')) continue;
    if (email === superAdmin) continue;
    normalized.add(email);
  }
  return Array.from(normalized);
}

export function parseResendWebhookAction(event: any): ParsedResendSuppressionAction {
  const eventType = String(event?.type || '').trim().toLowerCase();
  const data = event?.data && typeof event.data === 'object' ? event.data : {};
  const emails = extractResendRecipients(data.to);

  if (eventType === 'email.complained') {
    return {
      eventType,
      shouldSuppress: emails.length > 0,
      reason: 'complaint',
      bounceSubType: 'complaint',
      diagnostic: stripHeaderCrlf(data?.complaint?.feedbackType || 'spam_complaint', 300),
      emails,
    };
  }

  if (eventType === 'email.bounced') {
    const bounceType = String(data?.bounce?.type || '').trim().toLowerCase();
    const isTransient = bounceType === 'transient';
    const subType = data?.bounce?.subType ? stripHeaderCrlf(data.bounce.subType, 80) : null;
    const diagnostic = data?.bounce?.message
      ? stripHeaderCrlf(data.bounce.message, 300)
      : bounceType || 'permanent_bounce';

    return {
      eventType,
      shouldSuppress: !isTransient && emails.length > 0,
      reason: 'hard_bounce',
      bounceSubType: subType || (isTransient ? 'transient' : 'permanent'),
      diagnostic,
      emails,
    };
  }

  return {
    eventType,
    shouldSuppress: false,
    emails,
  };
}

import { getSantiagoDateParts, santiagoDayStartUtcMs } from '@/lib/santiago-date';
import type { ResolvedEntitlements } from '@/types';
import type { Organization, ProfileRole, SubscriptionTier } from '@/types/database';

/** Canonical local sandbox organization UUID (mirrors local-demo-client without client imports). */
export const LOCAL_DEMO_ORG_ID = 'd0000000-0000-4000-8000-000000000000';

export const SUPPORT_DAILY_LIMIT_PAID = 30;
export const SUPPORT_DAILY_LIMIT_EXEMPT = 500;
export const SUPPORT_BURST_LIMIT_PER_MINUTE = 6;
export const SUPPORT_MAX_MESSAGES = 10;
export const SUPPORT_MAX_MESSAGE_CHARS = 1500;
export const SUPPORT_MAX_TOOL_ROUNDS = 2;
export const SUPPORT_MAX_OUTPUT_TOKENS = 650;

export const BILLING_SUPPORT_ROLES = new Set<ProfileRole>(['owner', 'admin', 'finanzas']);
export const TEAM_ADMIN_SUPPORT_ROLES = new Set<ProfileRole>(['owner', 'admin']);

export type SupportAccessMode = 'ai' | 'static';
export type SupportStaticReason = 'free' | 'expired' | 'demo' | 'unauthenticated';

export interface SupportAccessResolution {
  mode: SupportAccessMode;
  reason?: SupportStaticReason;
  dailyLimit: number;
  canCheckKhipu: boolean;
  effectiveTier: SubscriptionTier;
}

export function canManageBillingSupport(
  role?: ProfileRole | string | null,
  isSuperAdmin = false
): boolean {
  if (isSuperAdmin) return true;
  return Boolean(role && BILLING_SUPPORT_ROLES.has(role as ProfileRole));
}

export function canManageTeamSupport(
  role?: ProfileRole | string | null,
  isSuperAdmin = false
): boolean {
  if (isSuperAdmin) return true;
  return Boolean(role && TEAM_ADMIN_SUPPORT_ROLES.has(role as ProfileRole));
}

/**
 * Deterministic $0-cost access gate for the Customer Support AI Agent.
 * - Demo (DB or local sandbox) -> ALWAYS static (even if demo simulates scale/growth).
 * - Free (`free`) or expired paid subscription (`isExpiredLock` / status !== 'active') -> static.
 * - Active paid tiers (`essential`, `growth`, `scale`, `custom` active) + non-demo `isExempt` -> AI mode.
 */
export function resolveSupportAccess(
  entitlements: ResolvedEntitlements | null | undefined,
  org?: Pick<
    Organization,
    'id' | 'is_demo' | 'is_exempt' | 'subscription_status' | 'current_period_end'
  > | null,
  role?: ProfileRole | string | null,
  isSuperAdmin = false
): SupportAccessResolution {
  if (!entitlements) {
    return {
      mode: 'static',
      reason: 'unauthenticated',
      dailyLimit: 0,
      canCheckKhipu: false,
      effectiveTier: 'free',
    };
  }

  const isDemoWorkspace =
    Boolean(entitlements.isDemo) ||
    Boolean(org?.is_demo) ||
    org?.id === LOCAL_DEMO_ORG_ID;

  if (isDemoWorkspace) {
    return {
      mode: 'static',
      reason: 'demo',
      dailyLimit: 0,
      canCheckKhipu: false,
      effectiveTier: entitlements.effectiveTier,
    };
  }

  const canCheckKhipu = canManageBillingSupport(role, isSuperAdmin);

  if (entitlements.isExempt) {
    return {
      mode: 'ai',
      dailyLimit: SUPPORT_DAILY_LIMIT_EXEMPT,
      canCheckKhipu,
      effectiveTier: entitlements.effectiveTier,
    };
  }

  // Defense-in-depth expiration check in addition to entitlements.isExpiredLock
  const periodEndMs = entitlements.currentPeriodEnd
    ? new Date(entitlements.currentPeriodEnd).getTime()
    : NaN;
  const paidPeriodInvalid =
    entitlements.effectiveTier !== 'free' &&
    (!entitlements.currentPeriodEnd || Number.isNaN(periodEndMs) || periodEndMs <= Date.now());

  if (entitlements.isExpiredLock || entitlements.status !== 'active' || paidPeriodInvalid) {
    return {
      mode: 'static',
      reason: 'expired',
      dailyLimit: 0,
      canCheckKhipu,
      effectiveTier: 'free',
    };
  }

  if (entitlements.effectiveTier === 'free') {
    return {
      mode: 'static',
      reason: 'free',
      dailyLimit: 0,
      canCheckKhipu,
      effectiveTier: 'free',
    };
  }

  return {
    mode: 'ai',
    dailyLimit: SUPPORT_DAILY_LIMIT_PAID,
    canCheckKhipu,
    effectiveTier: entitlements.effectiveTier,
  };
}

/**
 * Computes the next 00:00:00 America/Santiago instant in UTC ISO format (DST-safe).
 */
export function getNextSantiagoDayResetIso(now: Date = new Date()): string {
  const { year, month, day } = getSantiagoDateParts(now);
  if (!year || !month || !day) {
    return new Date(now.getTime() + 24 * 3_600_000).toISOString();
  }
  const nextCal = new Date(Date.UTC(year, month - 1, day + 1));
  const nextStartMs = santiagoDayStartUtcMs(
    nextCal.getUTCFullYear(),
    nextCal.getUTCMonth() + 1,
    nextCal.getUTCDate()
  );
  return new Date(nextStartMs).toISOString();
}

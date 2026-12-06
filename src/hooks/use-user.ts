'use client';

import { useSyncExternalStore } from 'react';
import { createClient } from '@/lib/supabase/client';
import {
  LOCAL_DEMO_EMAIL,
  disableLocalDemoMode,
  getLocalDemoSessionSnapshot,
  isLocalDemoModeClient,
} from '@/lib/supabase/local-demo-client';
import { DEMO_USER_EMAIL, SUPER_ADMIN_EMAIL } from '@/lib/constants';
import type { Organization, Profile, ProfileRole } from '@/types';
import { hydrateOrganizationSaas } from '@/lib/saas-storage-client';

/**
 * Estado compartido a nivel de módulo: todos los consumidores montados de useUser()
 * (DemoBanner, Sidebar, FiguraGuideBot, FiguraTourProvider, páginas) leen el mismo
 * snapshot inmutable, por lo que cambios de plan/rubro en demo se propagan de forma atómica.
 */
interface UserSnapshot {
  profile: Profile | null;
  organization: Organization | null;
  authUser: any;
  loading: boolean;
}

const INITIAL_SNAPSHOT: UserSnapshot = {
  profile: null,
  organization: null,
  authUser: null,
  loading: true,
};

let snapshot: UserSnapshot = INITIAL_SNAPSHOT;
const listeners = new Set<() => void>();
let requestSeq = 0;
let started = false;
let authUnsubscribe: (() => void) | null = null;
let subscribedClient: unknown = null;
let orgRealtimeCleanup: (() => void) | null = null;
let subscribedOrgId: string | null = null;
let lastFocusRefreshAt = 0;

const BUS_EVENTS = ['figura:org-updated'] as const;

const AUTH_ISOLATED_PREFIXES = [
  '/login',
  '/register',
  '/reset-password',
  '/mfa-challenge',
  '/onboarding',
  '/governance',
  '/saas-hq',
  '/billing',
  '/security',
];

function canUseFastLocalDemoSync(): boolean {
  if (typeof window === 'undefined') return false;
  if (!isLocalDemoModeClient()) return false;
  const pathname = window.location.pathname;
  if (AUTH_ISOLATED_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return false;
  }
  const hasRealCookie = document.cookie
    .split(';')
    .some((part) => /^\s*sb-[^=]+-auth-token(\.\d+)?=/.test(part));
  return !hasRealCookie;
}

function syncLocalDemoImmediate(): boolean {
  if (!canUseFastLocalDemoSync()) return false;
  try {
    const local = getLocalDemoSessionSnapshot();
    requestSeq++;
    emit({
      profile: local.profile,
      organization: hydrateOrganizationSaas(local.organization),
      authUser: local.authUser,
      loading: false,
    });
    return true;
  } catch {
    return false;
  }
}

function emit(next: UserSnapshot) {
  snapshot = next;
  listeners.forEach((listener) => listener());
}

async function refreshUser() {
  if (syncLocalDemoImmediate()) return;
  const seq = ++requestSeq;
  const supabase = createClient();
  ensureAuthSubscription(supabase);

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    let nextProfile: Profile | null = null;
    let nextOrg: Organization | null = null;

    if (user) {
      const userEmailLower = (user.email || '').toLowerCase();
      if (userEmailLower && userEmailLower !== DEMO_USER_EMAIL.toLowerCase()) {
        disableLocalDemoMode();
      }
      const { data: profileData } = await supabase
        .from('profiles')
        .select('*, organization:organizations(*)')
        .eq('id', user.id)
        .single();
      const joined = profileData as (Profile & { organization?: Organization | Organization[] | null }) | null;
      if (joined) {
        const rawOrg = Array.isArray(joined.organization)
          ? joined.organization[0] || null
          : joined.organization || null;
        const { organization: _ignored, ...restProfile } = joined;
        nextProfile = restProfile as Profile;
        if (rawOrg) {
          nextOrg = hydrateOrganizationSaas(rawOrg);
        } else if (nextProfile.organization_id) {
          const { data: orgData } = await supabase
            .from('organizations')
            .select('*')
            .eq('id', nextProfile.organization_id)
            .single();
          nextOrg = hydrateOrganizationSaas((orgData as Organization | null) ?? null);
        }
      }
    }

    // Una petición más reciente ya está en vuelo: descartar este resultado obsoleto.
    if (seq !== requestSeq) return;

    ensureOrgRealtimeSubscription(supabase, nextOrg);

    emit({
      profile: nextProfile,
      organization: nextOrg,
      authUser: user ?? null,
      loading: false,
    });
  } catch {
    if (seq !== requestSeq) return;
    emit({ ...snapshot, loading: false });
  }
}

function ensureOrgRealtimeSubscription(
  supabase: ReturnType<typeof createClient>,
  org: Organization | null
) {
  const targetOrgId = org && !org.is_demo ? org.id : null;
  if (subscribedOrgId === targetOrgId) return;
  orgRealtimeCleanup?.();
  orgRealtimeCleanup = null;
  subscribedOrgId = targetOrgId;

  if (!targetOrgId || typeof (supabase as any).channel !== 'function') return;

  try {
    const channel = (supabase as any)
      .channel(`org_saas_sync_${targetOrgId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'organizations',
          filter: `id=eq.${targetOrgId}`,
        },
        () => {
          void refreshUser();
        }
      )
      .subscribe();

    orgRealtimeCleanup = () => {
      try {
        (supabase as any).removeChannel?.(channel);
      } catch {
        // ignore cleanup error
      }
    };
  } catch {
    // ignore realtime init errors
  }
}

function handleFocusOrVisibility() {
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
  if (canUseFastLocalDemoSync()) return;
  const now = Date.now();
  if (now - lastFocusRefreshAt < 2500) return;
  lastFocusRefreshAt = now;
  void refreshUser();
}

function ensureAuthSubscription(supabase: ReturnType<typeof createClient>) {
  if (subscribedClient === supabase) return;
  authUnsubscribe?.();
  subscribedClient = supabase;
  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange(() => {
    void refreshUser();
  });
  authUnsubscribe = () => subscription.unsubscribe();
}

function handleBusEvent() {
  void refreshUser();
}

function handleStorageEvent(e: StorageEvent) {
  if (!e.key || e.key.startsWith('figura_')) {
    void refreshUser();
  }
}

function start() {
  if (started || typeof window === 'undefined') return;
  started = true;
  BUS_EVENTS.forEach((name) => window.addEventListener(name, handleBusEvent));
  window.addEventListener('storage', handleStorageEvent);
  window.addEventListener('focus', handleFocusOrVisibility);
  document.addEventListener('visibilitychange', handleFocusOrVisibility);
  void refreshUser();
}

function stop() {
  if (!started || typeof window === 'undefined') return;
  started = false;
  BUS_EVENTS.forEach((name) => window.removeEventListener(name, handleBusEvent));
  window.removeEventListener('storage', handleStorageEvent);
  window.removeEventListener('focus', handleFocusOrVisibility);
  document.removeEventListener('visibilitychange', handleFocusOrVisibility);
  authUnsubscribe?.();
  authUnsubscribe = null;
  subscribedClient = null;
  orgRealtimeCleanup?.();
  orgRealtimeCleanup = null;
  subscribedOrgId = null;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  start();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) stop();
  };
}

function getSnapshot() {
  return snapshot;
}

function getServerSnapshot() {
  return INITIAL_SNAPSHOT;
}

export function useUser() {
  const { profile, organization, authUser, loading } = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot
  );

  const authEmailLower = (authUser?.email || profile?.email || '').toLowerCase();
  const isSuperAdmin =
    Boolean(profile?.is_super_admin) ||
    authEmailLower === SUPER_ADMIN_EMAIL.toLowerCase();
  const isOfficialAccount =
    Boolean(authEmailLower) &&
    authEmailLower !== LOCAL_DEMO_EMAIL.toLowerCase() &&
    authEmailLower !== DEMO_USER_EMAIL.toLowerCase();
  const isDemo = !isSuperAdmin && !isOfficialAccount && Boolean(organization?.is_demo);
  const role: ProfileRole = profile?.role || 'member';
  const isOwner = role === 'owner' || isSuperAdmin;
  const isAdmin = role === 'owner' || role === 'admin' || isSuperAdmin;

  return {
    profile,
    organization,
    authUser,
    loading,
    role,
    isOwner,
    isAdmin,
    isSuperAdmin,
    isDemo,
  };
}

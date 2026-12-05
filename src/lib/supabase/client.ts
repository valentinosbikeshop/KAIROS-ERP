import { createBrowserClient } from '@supabase/ssr';
import type { Database } from '@/types/database';
import {
  createLocalDemoSupabaseClient,
  isLocalDemoModeClient,
} from './local-demo-client';

type SupabaseBrowserClient = ReturnType<typeof createBrowserClient<Database>>;

let cachedLocalDemoClient: SupabaseBrowserClient | null = null;
let cachedRealClient: SupabaseBrowserClient | null = null;
let cachedOfflineClient: SupabaseBrowserClient | null = null;

export function isSupabaseBrowserConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

function createOfflineNoopQueryBuilder(): any {
  const emptyListResult = { data: [], error: null, count: 0 };
  const emptySingleResult = { data: null, error: null };
  let isSingle = false;
  const builder: any = {
    select: () => builder,
    insert: () => builder,
    update: () => builder,
    upsert: () => builder,
    delete: () => builder,
    eq: () => builder,
    neq: () => builder,
    not: () => builder,
    in: () => builder,
    is: () => builder,
    gt: () => builder,
    gte: () => builder,
    lt: () => builder,
    lte: () => builder,
    like: () => builder,
    ilike: () => builder,
    or: () => builder,
    order: () => builder,
    limit: () => builder,
    range: () => builder,
    single: () => {
      isSingle = true;
      return builder;
    },
    maybeSingle: () => {
      isSingle = true;
      return builder;
    },
    then: (onFulfilled: any, onRejected: any) =>
      Promise.resolve(isSingle ? emptySingleResult : emptyListResult).then(
        onFulfilled,
        onRejected
      ),
  };
  return builder;
}

function createOfflineNoopSupabaseClient(): SupabaseBrowserClient {
  const notConfiguredError = {
    message: 'Servicio de autenticación no configurado en este entorno.',
    status: 503,
  };
  const noopClient: any = {
    auth: {
      getUser: async () => ({ data: { user: null }, error: null }),
      getSession: async () => ({ data: { session: null }, error: null }),
      onAuthStateChange: () => ({
        data: {
          subscription: {
            unsubscribe: () => {},
          },
        },
      }),
      signInWithPassword: async () => ({
        data: { user: null, session: null },
        error: notConfiguredError,
      }),
      signUp: async () => ({
        data: { user: null, session: null },
        error: notConfiguredError,
      }),
      signOut: async () => ({ error: null }),
      resetPasswordForEmail: async () => ({ data: {}, error: notConfiguredError }),
      updateUser: async () => ({ data: { user: null }, error: notConfiguredError }),
      verifyOtp: async () => ({ data: { user: null, session: null }, error: notConfiguredError }),
      exchangeCodeForSession: async () => ({
        data: { user: null, session: null },
        error: notConfiguredError,
      }),
      setSession: async () => ({
        data: { user: null, session: null },
        error: notConfiguredError,
      }),
      mfa: {
        getAuthenticatorAssuranceLevel: async () => ({
          data: { currentLevel: null, nextLevel: null },
          error: null,
        }),
        listFactors: async () => ({ data: { totp: [] }, error: null }),
        challengeAndVerify: async () => ({ data: null, error: notConfiguredError }),
      },
    },
    from: () => createOfflineNoopQueryBuilder(),
    channel: () => {
      const ch: any = {
        on: () => ch,
        subscribe: () => ch,
      };
      return ch;
    },
    removeChannel: () => {},
  };
  return noopClient as SupabaseBrowserClient;
}

export function createClient(): SupabaseBrowserClient {
  if (isLocalDemoModeClient()) {
    if (!cachedLocalDemoClient) {
      cachedLocalDemoClient = createLocalDemoSupabaseClient() as SupabaseBrowserClient;
    }
    return cachedLocalDemoClient;
  }
  if (!isSupabaseBrowserConfigured()) {
    if (!cachedOfflineClient) {
      cachedOfflineClient = createOfflineNoopSupabaseClient();
    }
    return cachedOfflineClient;
  }
  if (!cachedRealClient) {
    cachedRealClient = createBrowserClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );
  }
  return cachedRealClient;
}

import { NextResponse, type NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';
import {
  DEMO_USER_EMAIL,
  DUO_ORG_SLUG,
  FIGURA_HQ_ORG_SLUG,
  SUPER_ADMIN_EMAIL,
} from '@/lib/constants';
import { createAdminClient, ensureFiguraHqOrganization } from '@/lib/supabase/admin';
import { EMAIL_MFA_COOKIE_NAME, verifyEmailMfaCookie } from '@/lib/mfa-email-token';

function isPublicPagePath(pathname: string): boolean {
  return (
    pathname === '/' ||
    pathname === '/login' ||
    pathname === '/register' ||
    pathname === '/reset-password' ||
    pathname === '/welcome' ||
    pathname === '/demo' ||
    pathname === '/terms' ||
    pathname === '/privacy' ||
    pathname === '/rubros' ||
    pathname === '/plataforma' ||
    pathname === '/planes' ||
    pathname === '/empresa' ||
    pathname === '/q' ||
    pathname.startsWith('/q/')
  );
}

const DEMO_COOKIE_NAMES = [
  'figura_local_demo_mode',
  'figura_demo_industry',
  'figura_demo_plan',
] as const;

function clearDemoCookies(response: NextResponse) {
  for (const name of DEMO_COOKIE_NAMES) {
    response.cookies.set(name, '', { path: '/', maxAge: 0, sameSite: 'lax' });
  }
}

function redirectWithCookies(url: URL, source: NextResponse): NextResponse {
  const redirect = NextResponse.redirect(url);
  if (typeof source?.cookies?.getAll === 'function') {
    source.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  }
  return redirect;
}

const SAFE_HOST_HEADER_RE =
  /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*|\[[0-9a-f:]+\])(?::\d{1,5})?$/i;

function parseHttpOriginParts(
  raw?: string | null
): { origin: string; host: string; hostname: string } | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return {
        origin: parsed.origin,
        host: parsed.host.toLowerCase(),
        hostname: parsed.hostname.toLowerCase(),
      };
    }
  } catch {
    // Ignore malformed origin candidates
  }
  return null;
}

function collectAllowedMutationOrigins(request: NextRequest): Set<string> {
  const allowed = new Set<string>();
  const addOrigin = (raw?: string | null) => {
    const parsed = parseHttpOriginParts(raw);
    if (parsed) {
      allowed.add(parsed.origin);
    }
  };

  addOrigin(request.nextUrl?.origin);
  const configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, '');
  const configuredSite = parseHttpOriginParts(configuredSiteUrl);
  if (configuredSite) {
    allowed.add(configuredSite.origin);
  }

  const rawForwardedProto = request.headers
    ?.get?.('x-forwarded-proto')
    ?.split(',')[0]
    ?.trim()
    .toLowerCase();
  const nextUrlProto =
    request.nextUrl?.protocol === 'http:' || request.nextUrl?.protocol === 'https:'
      ? request.nextUrl.protocol
      : null;
  const effectiveProto =
    rawForwardedProto === 'https' || rawForwardedProto === 'http'
      ? `${rawForwardedProto}:`
      : nextUrlProto || 'https:';

  const addHostOrigin = (rawHost?: string | null) => {
    if (!rawHost) return;
    const host = rawHost.split(',')[0]?.trim();
    if (!host || !SAFE_HOST_HEADER_RE.test(host)) return;
    addOrigin(`${effectiveProto}//${host}`);
    if (nextUrlProto && nextUrlProto !== effectiveProto) {
      addOrigin(`${nextUrlProto}//${host}`);
    }
  };

  addHostOrigin(request.headers?.get?.('host') ?? null);

  const rawForwardedHost = request.headers?.get?.('x-forwarded-host') ?? null;
  if (rawForwardedHost) {
    if (process.env.NODE_ENV === 'production') {
      const candidateHost = rawForwardedHost.split(',')[0]?.trim();
      if (candidateHost && SAFE_HOST_HEADER_RE.test(candidateHost)) {
        const parsedForwarded = parseHttpOriginParts(`${effectiveProto}//${candidateHost}`);
        if (parsedForwarded) {
          const matchesConfiguredSite =
            configuredSite !== null && parsedForwarded.host === configuredSite.host;
          const isVercelPreviewHost =
            parsedForwarded.hostname.endsWith('.vercel.app') &&
            parsedForwarded.hostname.length > '.vercel.app'.length;
          if (matchesConfiguredSite || isVercelPreviewHost) {
            addHostOrigin(rawForwardedHost);
          }
        }
      }
    } else {
      addHostOrigin(rawForwardedHost);
    }
  }

  return allowed;
}

function hasBrowserSessionCookie(request: NextRequest): boolean {
  if (typeof request.cookies?.getAll === 'function') {
    return request.cookies
      .getAll()
      .some((c) => c.name.startsWith('sb-') || c.name === EMAIL_MFA_COOKIE_NAME);
  }
  const rawCookie = request.headers?.get?.('cookie') ?? '';
  if (!rawCookie) return false;
  return rawCookie.split(';').some((part) => {
    const eqIdx = part.indexOf('=');
    const name = (eqIdx >= 0 ? part.slice(0, eqIdx) : part).trim();
    return name.startsWith('sb-') || name === EMAIL_MFA_COOKIE_NAME;
  });
}

export function isSameOriginMutation(request: NextRequest): boolean {
  const method = (request.method || 'GET').toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return true;
  }
  const pathname = request.nextUrl.pathname;
  if (
    pathname === '/api/webhooks/khipu' ||
    pathname === '/api/webhooks/inbound-invoice' ||
    pathname === '/api/webhooks/resend' ||
    pathname === '/api/cron/keep-alive' ||
    pathname.startsWith('/api/quotes/public/')
  ) {
    return true;
  }
  const secFetchSite = request.headers?.get?.('sec-fetch-site')?.trim().toLowerCase() ?? null;
  if (secFetchSite === 'cross-site') {
    return false;
  }
  const originHeader = request.headers?.get?.('origin') ?? null;
  const refererHeader = !originHeader ? (request.headers?.get?.('referer') ?? null) : null;
  const sourceHeader = originHeader || refererHeader;
  if (!sourceHeader) {
    if (
      process.env.NODE_ENV === 'production' &&
      hasBrowserSessionCookie(request) &&
      secFetchSite !== 'same-origin' &&
      !request.headers?.get?.('authorization')?.trim()
    ) {
      return false;
    }
    return true;
  }
  const allowedOrigins = collectAllowedMutationOrigins(request);
  try {
    const parsedOrigin = new URL(sourceHeader).origin;
    return allowedOrigins.has(parsedOrigin);
  } catch {
    return false;
  }
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  try {
    if (pathname.startsWith('/api/') && !isSameOriginMutation(request)) {
      return NextResponse.json(
        { error: 'Solicitud rechazada por validación de origen (CSRF).' },
        { status: 403 }
      );
    }

    // Fast-path para páginas públicas de marketing sin cookies de sesión ni demo
    const allCookies =
      typeof request.cookies?.getAll === 'function' ? request.cookies.getAll() : [];
    const hasAuthOrDemoCookie = allCookies.some(
      (c) =>
        c.name.startsWith('sb-') ||
        c.name === 'figura_local_demo_mode' ||
        c.name === EMAIL_MFA_COOKIE_NAME
    );
    if (isPublicPagePath(pathname) && !hasAuthOrDemoCookie) {
      return NextResponse.next();
    }

    const { supabaseResponse, user, supabase } = await updateSession(request);
    let isLocalDemoCookie = request.cookies.get('figura_local_demo_mode')?.value === '1';
    const isAuthEntryPath = pathname === '/login' || pathname === '/register';

    // Aislamiento Auth vs Demo: una sesión real o las pantallas de acceso siempre limpian el modo demo.
    if (
      (isLocalDemoCookie && pathname !== '/demo' && user !== null) ||
      isAuthEntryPath
    ) {
      clearDemoCookies(supabaseResponse);
      isLocalDemoCookie = false;
    }

    const isPublicRoute = isPublicPagePath(pathname);
    const isMfaRoute = pathname === '/mfa-challenge';
    const isPendingRoute = pathname === '/pending';
    const isOnboardingRoute = pathname === '/onboarding';
    const isApiRoute = pathname.startsWith('/api/');
    const isDemoAllowedApi =
      isLocalDemoCookie &&
      (pathname.startsWith('/api/ai/') || pathname === '/api/parse-file');
    const isPublicApi =
      pathname.startsWith('/api/auth/') ||
      isDemoAllowedApi ||
      pathname === '/api/health' ||
      pathname === '/api/cron/keep-alive' ||
      pathname === '/api/plans' ||
      pathname === '/api/fx' ||
      pathname === '/api/webhooks/khipu' ||
      pathname === '/api/webhooks/inbound-invoice' ||
      pathname === '/api/webhooks/resend' ||
      pathname.startsWith('/api/quotes/public/');

    if (isPublicApi) {
      return supabaseResponse;
    }

    // Si está en Modo Demo Local (100% caché navegador) y no tiene sesión real de Supabase:
    // Se permiten rutas operativas incluido /account; solo /governance, /billing y /security redirigen a /dashboard.
    if (isLocalDemoCookie && !user && !isApiRoute) {
      if (
        pathname.startsWith('/governance') ||
        pathname.startsWith('/saas-hq') ||
        pathname.startsWith('/billing') ||
        pathname.startsWith('/security')
      ) {
        return redirectWithCookies(new URL('/dashboard', request.url), supabaseResponse);
      }
      return supabaseResponse;
    }

    // Check if authenticated user still needs to complete 2FA (TOTP AAL2 or complementary Email OTP)
    let hasVerifiedMfa = false;
    let requiresMfaVerification = false;
    if (supabase && user && Array.isArray(user.factors)) {
      hasVerifiedMfa = user.factors.some((f: any) => f.status === 'verified');
      if (hasVerifiedMfa) {
        const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
        if (!aalData || aalData.currentLevel !== 'aal2') {
          const emailMfaOk = await verifyEmailMfaCookie(
            request.cookies.get(EMAIL_MFA_COOKIE_NAME)?.value,
            user.id
          );
          if (!emailMfaOk) {
            requiresMfaVerification = true;
          }
        }
      }
    }

    if (isApiRoute) {
      const hasUnconfirmedEmail =
        user !== null && 'email_confirmed_at' in user && !user.email_confirmed_at;
      if (!user || hasUnconfirmedEmail || requiresMfaVerification) {
        return NextResponse.json(
          {
            error: requiresMfaVerification
              ? 'Se requiere verificación en dos pasos (2FA)'
              : 'No autorizado',
          },
          { status: 401 }
        );
      }

      if (supabase) {
        const { data: apiProfile, error: apiProfileErr } = await supabase
          .from('profiles')
          .select('status, role, is_super_admin, organization_id, organizations(*)')
          .eq('id', user.id)
          .single();

        if (apiProfileErr || !apiProfile) {
          return NextResponse.json({ error: 'Perfil no encontrado o no autorizado.' }, { status: 401 });
        }

        const apiOrg = (apiProfile as any).organizations as any;
        const apiIsSuper =
          Boolean((apiProfile as any).is_super_admin) ||
          (user.email || '').toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();

        if (apiProfile.status !== 'active' || (!apiIsSuper && apiOrg?.is_active === false)) {
          return NextResponse.json({ error: 'Cuenta o empresa pendiente o inactiva.' }, { status: 403 });
        }

        const apiOrgRequiresMfa =
          !apiOrg?.is_demo &&
          Boolean(
            apiOrg?.require_mfa !== undefined
              ? apiOrg.require_mfa
              : apiOrg?.bank_info?.__saas_config?.require_mfa
          );
        const apiOrgOnboardingCompleted =
          apiOrg?.onboarding_completed !== undefined
            ? Boolean(apiOrg.onboarding_completed)
            : Boolean(apiOrg?.bank_info?.__saas_config?.onboarding_completed);
        const isAllowedBeforeMfaEnrollment =
          pathname === '/api/onboarding/complete' ||
          (pathname === '/api/billing/checkout' && !apiOrgOnboardingCompleted);
        if (apiOrgRequiresMfa && !hasVerifiedMfa && !isAllowedBeforeMfaEnrollment) {
          return NextResponse.json(
            {
              error: 'La política de seguridad de su empresa exige activar 2FA en /security antes de operar.',
              mfaEnrollmentRequired: true,
            },
            { status: 403 }
          );
        }

        if (pathname.startsWith('/api/admin/saas-hq') && !apiIsSuper) {
          return NextResponse.json({ error: 'Acceso exclusivo de Super Admin.' }, { status: 403 });
        }
      }

      return supabaseResponse;
    }

    if (isPublicRoute && !user) {
      return supabaseResponse;
    }

    if (!user) {
      if (isPublicRoute) {
        return supabaseResponse;
      }
      return redirectWithCookies(new URL('/login', request.url), supabaseResponse);
    }

    if (requiresMfaVerification) {
      if (!isMfaRoute) {
        return redirectWithCookies(new URL('/mfa-challenge', request.url), supabaseResponse);
      }
      return supabaseResponse;
    }

    const isEmailSuperAdmin =
      (user.email || '').toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();

    if (isMfaRoute) {
      return redirectWithCookies(
        new URL(isEmailSuperAdmin ? '/saas-hq' : '/dashboard', request.url),
        supabaseResponse
      );
    }

    if (pathname === '/login' || pathname === '/register') {
      return redirectWithCookies(
        new URL(isEmailSuperAdmin ? '/saas-hq' : '/dashboard', request.url),
        supabaseResponse
      );
    }

    if (supabase) {
      // Check user profile status, role, organization, and onboarding state
      const { data: profile, error } = await supabase
        .from('profiles')
        .select('status, role, is_super_admin, organization_id, organizations(*)')
        .eq('id', user.id)
        .single();

      if (error || !profile) {
        if (isPublicRoute) {
          return supabaseResponse;
        }
        return redirectWithCookies(new URL('/pending', request.url), supabaseResponse);
      }

      if (!error && profile) {
        const org = (profile as any).organizations as any;
        const isSuperAdmin = Boolean((profile as any).is_super_admin) || isEmailSuperAdmin;
        const isOfficialAccount =
          (user.email || '').toLowerCase() !== DEMO_USER_EMAIL.toLowerCase();

        // Auto-curación (Self-Healing): ninguna cuenta oficial ni Super Admin puede quedar en tenant Demo
        if (isOfficialAccount && org?.is_demo === true) {
          try {
            const admin = createAdminClient();
            if (isSuperAdmin) {
              const hqOrg = await ensureFiguraHqOrganization(admin);
              if (hqOrg) {
                await admin
                  .from('profiles')
                  .update({
                    organization_id: hqOrg.id,
                    is_super_admin: true,
                    status: 'active',
                  })
                  .eq('id', user.id);
                return redirectWithCookies(new URL('/saas-hq', request.url), supabaseResponse);
              }
            } else {
              await admin
                .from('profiles')
                .update({ organization_id: null, status: 'pending' })
                .eq('id', user.id);
              return redirectWithCookies(new URL('/pending', request.url), supabaseResponse);
            }
          } catch (healErr) {
            console.error('Self-healing demo isolation error:', healErr);
          }
        }

        if (pathname.startsWith('/saas-hq') && !isSuperAdmin) {
          return redirectWithCookies(new URL('/dashboard', request.url), supabaseResponse);
        }

        const isPendingOrUnassigned =
          profile.status === 'pending' ||
          !profile.organization_id ||
          (!isSuperAdmin && org && org.is_active === false);

        if (isPendingOrUnassigned && !isPendingRoute) {
          return redirectWithCookies(new URL('/pending', request.url), supabaseResponse);
        }

        if (!isPendingOrUnassigned && isPendingRoute) {
          return redirectWithCookies(
            new URL(isSuperAdmin ? '/saas-hq' : '/dashboard', request.url),
            supabaseResponse
          );
        }

        // Si el Super Admin está en su hogar FIGURA HQ (no inspeccionando un tenant como DUO),
        // redirigir rutas operacionales exclusivas de tenant hacia /saas-hq
        const TENANT_OPERATIONAL_PREFIXES = [
          '/dashboard',
          '/costs',
          '/events',
          '/treasury',
          '/analytics',
          '/especialidad',
          '/account',
          '/billing',
        ];
        const isTenantOperationalRoute = TENANT_OPERATIONAL_PREFIXES.some(
          (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
        );
        if (isSuperAdmin && org?.slug === FIGURA_HQ_ORG_SLUG && isTenantOperationalRoute) {
          return redirectWithCookies(new URL('/saas-hq', request.url), supabaseResponse);
        }

        // Onboarding check (EXEMPT: FIGURA HQ, DUO Producciones, Demo Sandbox, and SuperAdmin)
        const isDuo =
          org?.slug === FIGURA_HQ_ORG_SLUG ||
          org?.slug === DUO_ORG_SLUG ||
          Boolean(org?.is_exempt) ||
          Boolean(org?.bank_info?.__saas_config?.is_exempt);
        const isDemo = Boolean(org?.is_demo);
        const onboardingCompleted =
          org?.onboarding_completed !== undefined
            ? Boolean(org.onboarding_completed)
            : Boolean(org?.bank_info?.__saas_config?.onboarding_completed);

        if (!isPendingOrUnassigned && !isDuo && !isDemo && !isSuperAdmin && !onboardingCompleted) {
          if (!isOnboardingRoute && (profile.role === 'owner' || profile.role === 'admin')) {
            return redirectWithCookies(new URL('/onboarding', request.url), supabaseResponse);
          }
        }

        // Enforce mandatory 2FA enrollment when required by company policy
        const orgRequiresMfa =
          !isDemo &&
          !isPendingOrUnassigned &&
          Boolean(
            org?.require_mfa !== undefined
              ? org.require_mfa
              : org?.bank_info?.__saas_config?.require_mfa
          );
        const isSecurityRoute = pathname === '/security';
        if (orgRequiresMfa && !hasVerifiedMfa && !isSecurityRoute && !isOnboardingRoute) {
          return redirectWithCookies(new URL('/security?mfa_required=1', request.url), supabaseResponse);
        }

        if (pathname.startsWith('/governance')) {
          const isNonDemoCompanyAdmin =
            (profile.role === 'owner' || profile.role === 'admin') && !isDemo;
          if (!isSuperAdmin && !isNonDemoCompanyAdmin) {
            return redirectWithCookies(new URL('/dashboard', request.url), supabaseResponse);
          }
        }
      }
    }

    return supabaseResponse;
  } catch (error) {
    console.error('Proxy error:', error);
    if (isPublicPagePath(pathname)) {
      return NextResponse.next();
    }
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }
    return NextResponse.redirect(new URL('/login', request.url));
  }
}

export { proxy as middleware };

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};

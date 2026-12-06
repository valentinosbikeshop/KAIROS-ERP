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

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  try {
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
      pathname === '/api/cron/keep-alive' ||
      pathname === '/api/plans' ||
      pathname === '/api/fx' ||
      pathname === '/api/webhooks/khipu' ||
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
      if (!user || requiresMfaVerification) {
        return NextResponse.json(
          {
            error: requiresMfaVerification
              ? 'Se requiere verificación en dos pasos (2FA)'
              : 'No autorizado',
          },
          { status: 401 }
        );
      }
      if (pathname.startsWith('/api/admin/saas-hq')) {
        const isEmailSuper =
          (user.email || '').toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();
        if (!isEmailSuper && supabase) {
          const { data: p } = await supabase
            .from('profiles')
            .select('is_super_admin')
            .eq('id', user.id)
            .maybeSingle();
          if (!p?.is_super_admin) {
            return NextResponse.json({ error: 'Acceso exclusivo de Super Admin.' }, { status: 403 });
          }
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

        // Si el Super Admin está en su hogar FIGURA HQ y entra a /dashboard sin ?workspace=1, llevarlo a /saas-hq
        if (
          isSuperAdmin &&
          org?.slug === FIGURA_HQ_ORG_SLUG &&
          pathname === '/dashboard' &&
          request.nextUrl.searchParams.get('workspace') !== '1'
        ) {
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
    console.error('Middleware error:', error);
    if (isPublicPagePath(pathname)) {
      return NextResponse.next();
    }
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }
    return NextResponse.redirect(new URL('/login', request.url));
  }
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};

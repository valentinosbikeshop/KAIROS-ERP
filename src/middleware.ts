import { NextResponse, type NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';
import { DUO_ORG_SLUG } from '@/lib/constants';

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
    pathname === '/q' ||
    pathname.startsWith('/q/')
  );
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  try {
    const { supabaseResponse, user, supabase } = await updateSession(request);
    const isLocalDemoCookie = request.cookies.get('figura_local_demo_mode')?.value === '1';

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
        pathname.startsWith('/billing') ||
        pathname.startsWith('/security')
      ) {
        return NextResponse.redirect(new URL('/dashboard', request.url));
      }
      return supabaseResponse;
    }

    // Check if authenticated user still needs to complete 2FA (TOTP AAL2)
    let requiresMfaVerification = false;
    if (supabase && user && Array.isArray(user.factors)) {
      const hasVerifiedMfa = user.factors.some((f: any) => f.status === 'verified');
      if (hasVerifiedMfa) {
        const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
        if (!aalData || aalData.currentLevel !== 'aal2') {
          requiresMfaVerification = true;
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
      return supabaseResponse;
    }

    if (isPublicRoute && !user) {
      return supabaseResponse;
    }

    if (!user) {
      if (isPublicRoute) {
        return supabaseResponse;
      }
      return NextResponse.redirect(new URL('/login', request.url));
    }

    if (requiresMfaVerification) {
      if (!isMfaRoute) {
        return NextResponse.redirect(new URL('/mfa-challenge', request.url));
      }
      return supabaseResponse;
    }

    if (isMfaRoute) {
      return NextResponse.redirect(new URL('/dashboard', request.url));
    }

    if (pathname === '/login' || pathname === '/register') {
      return NextResponse.redirect(new URL('/dashboard', request.url));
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
        const isSuperAdmin = Boolean((profile as any).is_super_admin);

        const isPendingOrUnassigned =
          profile.status === 'pending' ||
          !profile.organization_id ||
          (!isSuperAdmin && org && org.is_active === false);

        if (isPendingOrUnassigned && !isPendingRoute) {
          return NextResponse.redirect(new URL('/pending', request.url));
        }

        if (!isPendingOrUnassigned && isPendingRoute) {
          return NextResponse.redirect(new URL('/dashboard', request.url));
        }

        // Onboarding check (EXEMPT: DUO Producciones, Demo Sandbox, and SuperAdmin)
        const isDuo = org?.slug === DUO_ORG_SLUG || Boolean(org?.is_exempt) || Boolean(org?.bank_info?.__saas_config?.is_exempt);
        const isDemo = Boolean(org?.is_demo);
        const onboardingCompleted =
          org?.onboarding_completed !== undefined
            ? Boolean(org.onboarding_completed)
            : Boolean(org?.bank_info?.__saas_config?.onboarding_completed);

        if (!isPendingOrUnassigned && !isDuo && !isDemo && !isSuperAdmin && !onboardingCompleted) {
          if (!isOnboardingRoute && (profile.role === 'owner' || profile.role === 'admin')) {
            return NextResponse.redirect(new URL('/onboarding', request.url));
          }
        }

        if (pathname.startsWith('/governance')) {
          const isNonDemoCompanyAdmin =
            (profile.role === 'owner' || profile.role === 'admin') && !isDemo;
          if (!isSuperAdmin && !isNonDemoCompanyAdmin) {
            return NextResponse.redirect(new URL('/dashboard', request.url));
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

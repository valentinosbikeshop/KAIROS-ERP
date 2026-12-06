import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const next = searchParams.get('next') ?? '/dashboard';

  // Prevent open redirect: only allow safe relative paths without backslashes or protocol-relative prefixes
  let safeNext = '/dashboard';
  if (/^\/(?!\/|\\)/.test(next) && !next.includes('\\') && !/%5c/i.test(next)) {
    try {
      const resolved = new URL(next, origin);
      if (resolved.origin === origin) {
        safeNext = `${resolved.pathname}${resolved.search}${resolved.hash}`;
      }
    } catch {
      safeNext = '/dashboard';
    }
  }

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}${safeNext}`);
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth_callback_error`);
}

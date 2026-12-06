import { NextRequest, NextResponse } from 'next/server';
import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { checkSlidingWindowLimit, extractClientIp } from '@/lib/ai-optimizer';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  EMAIL_MFA_COOKIE_NAME,
  EMAIL_MFA_TTL_SECONDS,
  signEmailMfaCookie,
} from '@/lib/mfa-email-token';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;

    if (!supabaseUrl || !anonKey) {
      return NextResponse.json(
        { error: 'Servicio de autenticación no configurado.' },
        { status: 503 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const cleanCode = String(body?.code || '').replace(/\D/g, '');
    if (cleanCode.length < 6 || cleanCode.length > 8) {
      return NextResponse.json(
        { error: 'Ingrese el código numérico de 6 dígitos enviado a su correo.' },
        { status: 400 }
      );
    }

    const cookiesToSet: { name: string; value: string; options: CookieOptions }[] = [];
    const supabase = createServerClient(supabaseUrl, anonKey, {
      cookies: {
        getAll() {
          return req.cookies.getAll();
        },
        setAll(list: { name: string; value: string; options: CookieOptions }[]) {
          list.forEach((c) => cookiesToSet.push(c));
        },
      },
    });

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user || !user.email) {
      return NextResponse.json(
        { error: 'Sesión expirada. Vuelva a iniciar sesión con correo y contraseña.' },
        { status: 401 }
      );
    }

    const clientIp = extractClientIp(req.headers);
    const allowed = checkSlidingWindowLimit(`mfa_email_verify:${user.id}:${clientIp}`, 10, 10 * 60_000);
    if (!allowed) {
      return NextResponse.json(
        { error: 'Demasiados intentos fallidos. Solicite un nuevo código en unos minutos.' },
        { status: 429 }
      );
    }

    const { error: verifyError } = await supabase.auth.verifyOtp({
      email: user.email,
      token: cleanCode,
      type: 'email',
    });

    if (verifyError) {
      return NextResponse.json(
        { error: 'Código de correo incorrecto o expirado. Solicite uno nuevo e intente otra vez.' },
        { status: 400 }
      );
    }

    const signedToken = await signEmailMfaCookie(user.id);
    if (!signedToken) {
      return NextResponse.json(
        { error: 'No se pudo emitir la verificación de sesión.' },
        { status: 500 }
      );
    }

    // Sincronizar marca temporal en app_metadata del usuario para políticas RLS AAL2 en PostgreSQL
    try {
      const admin = createAdminClient();
      const verifiedUntil = Math.floor(Date.now() / 1000) + EMAIL_MFA_TTL_SECONDS;
      await admin.auth.admin.updateUserById(user.id, {
        app_metadata: {
          ...(user.app_metadata || {}),
          email_mfa_verified_until: verifiedUntil,
        },
      });
    } catch (metaErr) {
      console.warn('No se pudo sincronizar email_mfa_verified_until en app_metadata:', metaErr);
    }

    const res = NextResponse.json({ ok: true });
    cookiesToSet.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
    res.cookies.set(EMAIL_MFA_COOKIE_NAME, signedToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: EMAIL_MFA_TTL_SECONDS,
    });
    return res;
  } catch (err: any) {
    console.error('POST /api/auth/mfa-email/verify error:', err);
    return NextResponse.json(
      { error: 'Error al validar el código de correo.' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
    if (supabaseUrl && anonKey) {
      const supabase = createServerClient(supabaseUrl, anonKey, {
        cookies: {
          getAll() {
            return req.cookies.getAll();
          },
          setAll() {},
        },
      });
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        const admin = createAdminClient();
        await admin.auth.admin.updateUserById(user.id, {
          app_metadata: {
            ...(user.app_metadata || {}),
            email_mfa_verified_until: 0,
          },
        });
      }
    }
  } catch {
    // Non-blocking cleanup
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(EMAIL_MFA_COOKIE_NAME, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  return res;
}

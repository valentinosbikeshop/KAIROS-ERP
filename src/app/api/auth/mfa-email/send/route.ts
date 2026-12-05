import { NextRequest, NextResponse } from 'next/server';
import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { checkSlidingWindowLimit, extractClientIp } from '@/lib/ai-optimizer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return email;
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}${'•'.repeat(Math.max(2, local.length - visible.length))}@${domain}`;
}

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
        { error: 'Debe iniciar sesión con correo y contraseña antes de solicitar un código por correo.' },
        { status: 401 }
      );
    }

    const clientIp = extractClientIp(req.headers);
    const allowedUser = checkSlidingWindowLimit(`mfa_email_send:u:${user.id}`, 3, 10 * 60_000);
    const allowedIp = checkSlidingWindowLimit(`mfa_email_send:ip:${clientIp}`, 6, 10 * 60_000);

    if (!allowedUser || !allowedIp) {
      return NextResponse.json(
        { error: 'Ha solicitado demasiados códigos. Espere unos minutos antes de reintentar.' },
        { status: 429 }
      );
    }

    const { error: otpError } = await supabase.auth.signInWithOtp({
      email: user.email,
      options: {
        shouldCreateUser: false,
      },
    });

    if (otpError) {
      console.error('Error sending Email OTP 2FA:', otpError);
      return NextResponse.json(
        {
          error:
            otpError.message.toLowerCase().includes('rate')
              ? 'Demasiados envíos recientes. Espere 60 segundos antes de solicitar un nuevo código.'
              : 'No se pudo enviar el código al correo. Verifique la configuración de correo o use su app autenticadora.',
        },
        { status: 400 }
      );
    }

    const res = NextResponse.json({
      ok: true,
      maskedEmail: maskEmail(user.email),
    });
    cookiesToSet.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
    return res;
  } catch (err: any) {
    console.error('POST /api/auth/mfa-email/send error:', err);
    return NextResponse.json(
      { error: 'Error al enviar el código de verificación al correo.' },
      { status: 500 }
    );
  }
}

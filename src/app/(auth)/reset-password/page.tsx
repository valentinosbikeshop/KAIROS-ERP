'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { createRealClient, isSupabaseBrowserConfigured } from '@/lib/supabase/client';
import { disableLocalDemoMode } from '@/lib/supabase/local-demo-client';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { FiguraLogo } from '@/components/ui/figura-logo';
import {
  ArrowLeft,
  CheckCircle2,
  FlaskConical,
  KeyRound,
  Loader2,
  MailCheck,
  ShieldAlert,
} from 'lucide-react';

function ResetPasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabaseConfigured = isSupabaseBrowserConfigured();

  const [checkingLink, setCheckingLink] = useState<boolean>(supabaseConfigured);
  const [hasRecoverySession, setHasRecoverySession] = useState(false);
  const [passwordUpdated, setPasswordUpdated] = useState(false);

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [recoveryEmail, setRecoveryEmail] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const handledCodeRef = useRef(false);

  useEffect(() => {
    disableLocalDemoMode();
    if (!supabaseConfigured) {
      setCheckingLink(false);
      return;
    }

    const supabase = createRealClient();
    let active = true;

    const { data: authSub } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === 'PASSWORD_RECOVERY' || (event === 'SIGNED_IN' && session)) {
        setHasRecoverySession(true);
        setCheckingLink(false);
      }
    });

    async function hydrateRecovery() {
      try {
        const errorDesc =
          searchParams.get('error_description') || searchParams.get('error');
        if (errorDesc) {
          if (active) {
            setError(
              'El enlace de recuperación expiró o ya fue utilizado. Solicita uno nuevo a continuación.'
            );
            setHasRecoverySession(false);
            setCheckingLink(false);
          }
          return;
        }

        const code = searchParams.get('code');
        const tokenHash = searchParams.get('token_hash');
        const otpType = searchParams.get('type');

        if (code && !handledCodeRef.current) {
          handledCodeRef.current = true;
          const { data, error: exErr } = await supabase.auth.exchangeCodeForSession(code);
          if (active) {
            if (exErr || !data?.session) {
              setError(
                'No fue posible validar el enlace de recuperación. Solicita un nuevo correo.'
              );
              setHasRecoverySession(false);
            } else {
              setHasRecoverySession(true);
            }
            setCheckingLink(false);
          }
          return;
        }

        if (tokenHash && otpType === 'recovery' && !handledCodeRef.current) {
          handledCodeRef.current = true;
          const { data, error: otpErr } = await supabase.auth.verifyOtp({
            token_hash: tokenHash,
            type: 'recovery',
          });
          if (active) {
            if (otpErr || !data?.session) {
              setError(
                'El token de recuperación expiró o es inválido. Solicita un nuevo enlace.'
              );
              setHasRecoverySession(false);
            } else {
              setHasRecoverySession(true);
            }
            setCheckingLink(false);
          }
          return;
        }

        if (typeof window !== 'undefined' && window.location.hash) {
          const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
          const accessToken = hashParams.get('access_token');
          const refreshToken = hashParams.get('refresh_token');
          const hashErr = hashParams.get('error_description') || hashParams.get('error');

          if (hashErr) {
            if (active) {
              setError('El enlace de recuperación expiró o no es válido.');
              setHasRecoverySession(false);
              setCheckingLink(false);
            }
            return;
          }

          if (accessToken && refreshToken && !handledCodeRef.current) {
            handledCodeRef.current = true;
            const { data, error: sessErr } = await supabase.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken,
            });
            if (active) {
              if (sessErr || !data?.session) {
                setError('No pudimos validar tu sesión de recuperación.');
                setHasRecoverySession(false);
              } else {
                setHasRecoverySession(true);
              }
              setCheckingLink(false);
            }
            return;
          }
        }

        const { data: existing } = await supabase.auth.getSession();
        if (active) {
          setHasRecoverySession(Boolean(existing?.session));
          setCheckingLink(false);
        }
      } catch {
        if (active) {
          setError('Ocurrió un error al validar el enlace de recuperación.');
          setCheckingLink(false);
        }
      }
    }

    hydrateRecovery();

    return () => {
      active = false;
      authSub?.subscription?.unsubscribe();
    };
  }, [searchParams, supabaseConfigured]);

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    if (password.length < 8) {
      setError('La nueva contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Las contraseñas ingresadas no coinciden.');
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createRealClient();
      const { error: updateErr } = await supabase.auth.updateUser({
        password,
      });
      if (updateErr) throw updateErr;

      setPasswordUpdated(true);
      setInfoMessage('Tu contraseña ha sido actualizada correctamente.');
      await supabase.auth.signOut();
    } catch (err: any) {
      setError(err?.message || 'No se pudo actualizar la contraseña.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendRecoveryEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    if (!recoveryEmail.trim()) {
      setError('Ingresa el correo electrónico de tu cuenta.');
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createRealClient();
      const { error: resetErr } = await supabase.auth.resetPasswordForEmail(
        recoveryEmail.trim(),
        {
          redirectTo: `${window.location.origin}/reset-password`,
        }
      );
      if (resetErr) throw resetErr;
      setInfoMessage(
        'Enviamos un enlace de recuperación a tu correo. Revisa tu bandeja de entrada o spam.'
      );
    } catch (err: any) {
      setError(err?.message || 'Error al enviar correo de recuperación.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card className="w-full glass-card border-border/80 shadow-xl animate-reveal-up">
      <CardHeader className="space-y-3 text-center">
        <div className="flex justify-center">
          <FiguraLogo size="lg" surface="light" />
        </div>
        <CardTitle className="text-xl font-semibold tracking-tight">
          Recuperación de Contraseña
        </CardTitle>
        <CardDescription className="text-muted-foreground">
          Restablece el acceso seguro a tu cuenta empresarial de FIGURA ERP
        </CardDescription>
      </CardHeader>

      {!supabaseConfigured ? (
        <>
          <CardContent className="space-y-4">
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
              <ShieldAlert className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
              <span>
                El servicio de autenticación privada aún no está configurado en este entorno de evaluación. Puedes explorar todo el ERP sin credenciales en Modo Demo.
              </span>
            </div>
          </CardContent>
          <CardFooter className="flex flex-col gap-2.5">
            <Link href="/demo" className="w-full">
              <Button className="w-full gap-2">
                <FlaskConical className="h-4 w-4" />
                Explorar en Modo Demo
              </Button>
            </Link>
            <Link href="/login" className="w-full">
              <Button variant="outline" className="w-full gap-2">
                <ArrowLeft className="h-4 w-4" />
                Volver al Inicio de Sesión
              </Button>
            </Link>
          </CardFooter>
        </>
      ) : checkingLink ? (
        <CardContent className="py-10 flex flex-col items-center justify-center gap-3 text-sm text-muted-foreground">
          <Loader2 className="h-6 w-6 animate-spin text-[#8C6F42]" />
          <span>Validando enlace de recuperación...</span>
        </CardContent>
      ) : passwordUpdated ? (
        <>
          <CardContent className="space-y-4">
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900 flex items-start gap-3">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold">Contraseña actualizada</p>
                <p className="text-xs text-emerald-800">
                  Ya puedes ingresar con tu nueva clave de acceso.
                </p>
              </div>
            </div>
          </CardContent>
          <CardFooter>
            <Button
              type="button"
              className="w-full bg-[#0F172A] text-[#EDE0C8] hover:bg-[#1E293B]"
              onClick={() => router.push('/login')}
            >
              Ir a Iniciar Sesión
            </Button>
          </CardFooter>
        </>
      ) : hasRecoverySession ? (
        <form onSubmit={handleUpdatePassword}>
          <CardContent className="space-y-4">
            {error && (
              <div className="p-3 text-sm font-medium text-red-600 bg-red-50 rounded-md border border-red-100">
                {error}
              </div>
            )}
            {infoMessage && (
              <div className="p-3 text-sm font-medium text-emerald-700 bg-emerald-50 rounded-md border border-emerald-200">
                {infoMessage}
              </div>
            )}
            <div className="p-3 rounded-lg bg-slate-100 border border-slate-200 text-xs text-slate-800 flex items-start gap-2">
              <KeyRound className="h-4 w-4 text-[#8C6F42] shrink-0 mt-0.5" />
              <span>Define una nueva contraseña de al menos 8 caracteres para tu cuenta.</span>
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-password">Nueva contraseña</Label>
              <Input
                id="new-password"
                type="password"
                minLength={8}
                placeholder="Mínimo 8 caracteres"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={submitting}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-password">Confirmar nueva contraseña</Label>
              <Input
                id="confirm-password"
                type="password"
                minLength={8}
                placeholder="Repite la contraseña"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                disabled={submitting}
              />
            </div>
          </CardContent>
          <CardFooter className="flex flex-col space-y-3">
            <Button
              type="submit"
              className="w-full bg-[#0F172A] text-[#EDE0C8] hover:bg-[#1E293B]"
              disabled={submitting}
            >
              {submitting ? 'Guardando...' : 'Guardar Nueva Contraseña'}
            </Button>
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-900"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Volver a Iniciar Sesión
            </Link>
          </CardFooter>
        </form>
      ) : (
        <form onSubmit={handleSendRecoveryEmail}>
          <CardContent className="space-y-4">
            {error && (
              <div className="p-3 text-sm font-medium text-red-600 bg-red-50 rounded-md border border-red-100">
                {error}
              </div>
            )}
            {infoMessage && (
              <div className="p-3 text-sm font-medium text-emerald-700 bg-emerald-50 rounded-md border border-emerald-200 flex items-start gap-2">
                <MailCheck className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{infoMessage}</span>
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="recovery-email">Correo electrónico registrado</Label>
              <Input
                id="recovery-email"
                type="email"
                placeholder="tu@empresa.cl"
                value={recoveryEmail}
                onChange={(e) => setRecoveryEmail(e.target.value)}
                required
                disabled={submitting}
              />
            </div>
          </CardContent>
          <CardFooter className="flex flex-col space-y-3">
            <Button
              type="submit"
              className="w-full bg-[#0F172A] text-[#EDE0C8] hover:bg-[#1E293B]"
              disabled={submitting}
            >
              {submitting ? 'Enviando enlace...' : 'Enviar Enlace de Recuperación'}
            </Button>
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-900"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Volver a Iniciar Sesión
            </Link>
          </CardFooter>
        </form>
      )}
    </Card>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center p-8">
          <Loader2 className="h-6 w-6 animate-spin text-[#8C6F42]" />
        </div>
      }
    >
      <ResetPasswordContent />
    </Suspense>
  );
}

'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { SUPER_ADMIN_EMAIL } from '@/lib/constants';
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
import { KeyRound, ArrowLeft, Mail } from 'lucide-react';
import { hardNavigate } from '@/lib/hard-navigation';
import { FiguraLogo } from '@/components/ui/figura-logo';

export function LoginForm() {
  const supabase = createRealClient();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [mfaFactorId, setMfaFactorId] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState('');
  const [mfaMethod, setMfaMethod] = useState<'totp' | 'email'>('totp');
  const [emailOtpSent, setEmailOtpSent] = useState(false);
  const [emailOtpSending, setEmailOtpSending] = useState(false);
  const [maskedMfaEmail, setMaskedMfaEmail] = useState<string | null>(null);

  useEffect(() => {
    // Aislamiento Auth vs Demo: la pantalla de acceso nunca opera sobre el sandbox.
    disableLocalDemoMode();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setInfoMessage(null);

    if (!isSupabaseBrowserConfigured()) {
      setError('El acceso privado aún no está configurado en este servidor. Puede explorar el ERP en Modo Demo.');
      setLoading(false);
      return;
    }

    try {
      disableLocalDemoMode();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (signInError) {
        throw signInError;
      }

      const [{ data: aalData }, { data: factorsData }] = await Promise.all([
        supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
        supabase.auth.mfa.listFactors(),
      ]);

      if (aalData?.nextLevel === 'aal2' && aalData?.currentLevel !== 'aal2') {
        const verifiedTotp = factorsData?.totp?.find((f) => f.status === 'verified');
        if (verifiedTotp) {
          setMfaFactorId(verifiedTotp.id);
          setMfaCode('');
          setMfaMethod('totp');
          setEmailOtpSent(false);
          setMaskedMfaEmail(null);
          return;
        }
      }

      const destination =
        email.trim().toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase()
          ? '/saas-hq'
          : '/dashboard';
      hardNavigate(destination);
      return;
    } catch (err: any) {
      setError(err.message || 'Error al iniciar sesión');
    } finally {
      setLoading(false);
    }
  };

  const handleSendEmailOtp = async () => {
    setEmailOtpSending(true);
    setError(null);
    setInfoMessage(null);
    try {
      const res = await fetch('/api/auth/mfa-email/send', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo enviar el código al correo.');
      }
      setMfaMethod('email');
      setEmailOtpSent(true);
      setMaskedMfaEmail(data.maskedEmail || email);
      setMfaCode('');
      setInfoMessage(`Enviamos un código de 6 dígitos a ${data.maskedEmail || email}. Revise su bandeja o spam.`);
    } catch (err: any) {
      setError(err.message || 'No se pudo enviar el código al correo.');
    } finally {
      setEmailOtpSending(false);
    }
  };

  const handleVerifyMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaFactorId) return;

    const cleanCode = mfaCode.replace(/\D/g, '');
    if (cleanCode.length < 6) {
      setError(
        mfaMethod === 'email'
          ? 'Ingresa el código de 6 dígitos enviado a tu correo.'
          : 'Ingresa los 6 dígitos de tu app autenticadora.'
      );
      return;
    }

    setLoading(true);
    setError(null);
    try {
      if (mfaMethod === 'email') {
        const res = await fetch('/api/auth/mfa-email/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code: cleanCode }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Código de correo incorrecto o expirado.');
        }
      } else {
        const { error: mfaError } = await supabase.auth.mfa.challengeAndVerify({
          factorId: mfaFactorId,
          code: cleanCode,
        });
        if (mfaError) {
          throw new Error('Código 2FA incorrecto o expirado.');
        }
      }

      const destination =
        email.trim().toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase()
          ? '/saas-hq'
          : '/dashboard';
      hardNavigate(destination);
      return;
    } catch (err: any) {
      setError(err.message || 'Error al validar código 2FA');
    } finally {
      setLoading(false);
    }
  };

  const handleCancelMfa = async () => {
    await fetch('/api/auth/mfa-email/verify', { method: 'DELETE' }).catch(() => {});
    await supabase.auth.signOut();
    setMfaFactorId(null);
    setMfaCode('');
    setMfaMethod('totp');
    setEmailOtpSent(false);
    setMaskedMfaEmail(null);
    setPassword('');
    setError(null);
    setInfoMessage(null);
  };

  const handleResetPassword = async () => {
    if (!email) {
      setError('Por favor, ingresa tu correo electrónico primero para recuperar tu contraseña.');
      setInfoMessage(null);
      return;
    }
    if (!isSupabaseBrowserConfigured()) {
      setError('El servicio de recuperación de contraseña aún no está configurado en este servidor.');
      setInfoMessage(null);
      return;
    }
    setLoading(true);
    setError(null);
    setInfoMessage(null);
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (resetError) throw resetError;
      setInfoMessage('Se han enviado las instrucciones de recuperación a tu correo electrónico.');
    } catch (err: any) {
      setError(err.message || 'Error al solicitar cambio de contraseña');
    } finally {
      setLoading(false);
    }
  };

  const busy = loading || emailOtpSending;

  return (
    <div className="space-y-4 w-full animate-reveal-up">
      <Card className="w-full glass-card border-border/80 shadow-xl">
        <CardHeader className="space-y-3 text-center">
          <div className="flex justify-center">
            <FiguraLogo size="lg" surface="light" />
          </div>
          <CardTitle className="sr-only">FIGURA</CardTitle>
          <CardDescription className="text-muted-foreground">
            Acceso privado multiempresa para arquitectura financiera, cotizaciones y control tributario
          </CardDescription>
        </CardHeader>
        {mfaFactorId ? (
          <form onSubmit={handleVerifyMfa}>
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

              {mfaMethod === 'totp' ? (
                <div className="p-3.5 rounded-lg bg-slate-100 border border-slate-200 text-xs text-slate-800 flex items-start gap-2.5">
                  <KeyRound className="h-4 w-4 text-[#8C6F42] shrink-0 mt-0.5" />
                  <span className="leading-relaxed">
                    Cuenta protegida con Verificación en Dos Pasos (2FA). Abre{' '}
                    <strong>Google Authenticator, Authy o Microsoft Authenticator</strong> e ingresa el código de 6 dígitos para{' '}
                    <strong>{email}</strong>{' '}
                    <span className="text-slate-600">(este código no se envía por correo)</span>.
                  </span>
                </div>
              ) : (
                <div className="p-3.5 rounded-lg bg-slate-100 border border-slate-200 text-xs text-slate-800 flex items-start gap-2.5">
                  <Mail className="h-4 w-4 text-[#8C6F42] shrink-0 mt-0.5" />
                  <span className="leading-relaxed">
                    Código de verificación enviado por correo a{' '}
                    <strong>{maskedMfaEmail || email}</strong>.{' '}
                    {emailOtpSent ? (
                      <span className="text-slate-600">
                        Ingresa los 6 dígitos recibidos (válido por 10 minutos; revisa spam si no aparece).
                      </span>
                    ) : (
                      <span className="text-slate-600">
                        Ingresa el código de 6 dígitos enviado a tu bandeja de entrada.
                      </span>
                    )}
                  </span>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="mfaCode">
                  {mfaMethod === 'email' ? 'Código enviado al correo (6 dígitos)' : 'Código 2FA de App Autenticadora (6 dígitos)'}
                </Label>
                <Input
                  id="mfaCode"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  autoFocus
                  maxLength={8}
                  placeholder="000000"
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, '').slice(0, 8))}
                  required
                  disabled={busy}
                  className="text-center font-mono text-xl tracking-[0.45em] focus-visible:ring-primary"
                />
              </div>
            </CardContent>
            <CardFooter className="flex flex-col space-y-2.5">
              <Button type="submit" className="w-full bg-[#0F172A] text-[#EDE0C8] hover:bg-[#1E293B]" disabled={busy}>
                {loading ? 'Verificando...' : 'Confirmar Acceso'}
              </Button>

              {mfaMethod === 'totp' ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleSendEmailOtp}
                  disabled={busy}
                  className="w-full text-xs gap-1.5"
                >
                  <Mail className="h-3.5 w-3.5" />
                  {emailOtpSending ? 'Enviando código...' : '¿Sin app? Enviar código a mi correo'}
                </Button>
              ) : (
                <div className="flex w-full gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleSendEmailOtp}
                    disabled={busy}
                    className="flex-1 text-xs"
                  >
                    {emailOtpSending ? 'Reenviando...' : 'Reenviar código'}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setMfaMethod('totp');
                      setMfaCode('');
                      setError(null);
                      setInfoMessage(null);
                    }}
                    disabled={busy}
                    className="flex-1 text-xs"
                  >
                    Usar app autenticadora
                  </Button>
                </div>
              )}

              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleCancelMfa}
                disabled={busy}
                className="w-full text-slate-500 gap-1.5"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Volver e iniciar con otra cuenta
              </Button>
            </CardFooter>
          </form>
        ) : (
        <form onSubmit={handleSubmit}>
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
            <div className="space-y-2">
              <Label htmlFor="email">Correo electrónico</Label>
              <Input
                id="email"
                type="email"
                placeholder="tu@empresa.cl"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={busy}
                className="focus-visible:ring-primary"
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Contraseña</Label>
                <Button
                  type="button"
                  variant="link"
                  className="px-0 h-auto text-xs"
                  onClick={handleResetPassword}
                  disabled={busy}
                >
                  ¿Olvidaste tu contraseña?
                </Button>
              </div>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={busy}
                className="focus-visible:ring-primary"
              />
            </div>
          </CardContent>
          <CardFooter className="flex flex-col space-y-4">
            <Button type="submit" className="w-full bg-[#0F172A] text-[#EDE0C8] hover:bg-[#1E293B]" disabled={busy}>
              {loading ? 'Cargando...' : 'Iniciar sesión'}
            </Button>
            <div className="flex items-center justify-between w-full text-xs text-slate-500">
              <Link href="/" className="inline-flex items-center gap-1 hover:text-slate-900 transition-colors">
                <ArrowLeft className="h-3 w-3" />
                Volver a Landing
              </Link>
              <Link href="/register" className="font-medium hover:text-slate-900 transition-colors hover:underline">
                ¿No tienes cuenta? Regístrate
              </Link>
            </div>
          </CardFooter>
        </form>
        )}
      </Card>

      <p className="text-center text-xs text-muted-foreground">
        ¿Desea evaluar sin cuenta?{' '}
        <Link
          href="/demo"
          className="font-medium text-[#8C6F42] underline-offset-4 transition-colors hover:text-[#6F5835] hover:underline"
        >
          Abrir Sandbox Demo →
        </Link>
      </p>
    </div>
  );
}

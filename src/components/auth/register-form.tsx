'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { createRealClient } from '@/lib/supabase/client';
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
import { Badge } from '@/components/ui/badge';
import { FiguraLogo } from '@/components/ui/figura-logo';
import { Building2, KeyRound, Sparkles, ArrowLeft, ShieldCheck } from 'lucide-react';
import { cn } from '@/lib/utils';
import { hardNavigate } from '@/lib/hard-navigation';

type RegisterMode = 'owner' | 'invite';

const PLAN_LABELS: Record<string, string> = {
  free: 'Plan Semilla (Gratis $0)',
  essential: 'Operación Esencial',
  growth: 'Crecimiento Inteligente IA (Recomendado)',
  scale: 'Corporativo & Escala',
  custom: 'Paga lo que usas (A tu Medida)',
};

export function RegisterForm() {
  const supabase = createRealClient();
  const searchParams = useSearchParams();
  const urlPlan = searchParams.get('plan');
  const urlIndustry = searchParams.get('industry');
  const urlModules = searchParams.get('modules');
  const urlCycle = searchParams.get('cycle') === 'annual' ? 'annual' : 'monthly';
  const urlInvite = searchParams.get('invite');

  const [mode, setMode] = useState<RegisterMode>(urlInvite ? 'invite' : 'owner');
  const [companyName, setCompanyName] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [inviteCode, setInviteCode] = useState((urlInvite || '').toUpperCase());
  const [acceptLegalTerms, setAcceptLegalTerms] = useState(false);
  const [pendingEmailVerification, setPendingEmailVerification] = useState(false);
  const [postVerifyPath, setPostVerifyPath] = useState<'/onboarding' | '/dashboard'>('/onboarding');
  const [invitePreview, setInvitePreview] = useState<{
    status: 'idle' | 'checking' | 'valid' | 'invalid';
    organizationName?: string;
    maskedEmail?: string;
    role?: string;
    error?: string;
  }>({ status: 'idle' });
  const [otpCode, setOtpCode] = useState('');
  const [resendingOtp, setResendingOtp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    // Aislamiento Auth vs Demo: el registro nunca opera sobre el sandbox.
    disableLocalDemoMode();
  }, []);

  useEffect(() => {
    if (mode !== 'invite') {
      setInvitePreview({ status: 'idle' });
      return;
    }
    const clean = inviteCode.trim().toUpperCase();
    if (!clean) {
      setInvitePreview({ status: 'idle' });
      return;
    }
    if (!/^FINV-[0-9A-F]{48}$/.test(clean)) {
      if (clean.length >= 6) {
        setInvitePreview({
          status: 'invalid',
          error:
            'Formato de token inválido. Los códigos compartidos antiguos fueron deshabilitados; solicite un enlace personal FINV- de un solo uso.',
        });
      } else {
        setInvitePreview({ status: 'idle' });
      }
      return;
    }

    let cancelled = false;
    setInvitePreview({ status: 'checking' });
    fetch(`/api/auth/redeem-invite?token=${encodeURIComponent(clean)}`)
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (res.ok && data?.valid) {
          setInvitePreview({
            status: 'valid',
            organizationName: data.organizationName,
            maskedEmail: data.maskedEmail,
            role: data.role,
          });
        } else {
          setInvitePreview({
            status: 'invalid',
            error: data?.error || 'Este token de invitación no es válido, expiró o ya fue utilizado.',
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setInvitePreview({ status: 'invalid', error: 'No se pudo validar el token de invitación.' });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [mode, inviteCode]);

  useEffect(() => {
    if (urlPlan || urlIndustry || urlModules || searchParams.get('cycle')) {
      try {
        sessionStorage.setItem(
          'figura_preselected_onboarding',
          JSON.stringify({
            plan: urlPlan || 'free',
            industry: urlIndustry || 'eventos_banqueteria',
            modules: urlModules ? urlModules.split(',').filter(Boolean) : [],
            cycle: urlCycle,
          })
        );
      } catch {
        // Ignorar
      }
    }
  }, [urlPlan, urlIndustry, urlModules, urlCycle, searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccessMessage(null);
    disableLocalDemoMode();

    if (password.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.');
      setLoading(false);
      return;
    }

    if (password !== confirmPassword) {
      setError('Las contraseñas no coinciden.');
      setLoading(false);
      return;
    }

    if (!acceptLegalTerms) {
      setError('Debes aceptar expresamente los Términos de Servicio y la Política de Privacidad para continuar.');
      setLoading(false);
      return;
    }

    try {
      if (mode === 'owner') {
        if (companyName.trim().length < 2) {
          setError('Ingresa el nombre comercial de tu empresa o negocio.');
          setLoading(false);
          return;
        }

        const res = await fetch('/api/auth/register-owner', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            companyName: companyName.trim(),
            fullName: fullName.trim() || undefined,
            email: email.trim(),
            password,
            acceptLegalTerms: true,
            termsVersion: '2026-12',
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'No se pudo crear la empresa.');
        }

        if (data.requiresEmailVerification) {
          await supabase.auth.resend({
            type: 'signup',
            email: email.trim().toLowerCase(),
          }).catch(() => {});
          setPostVerifyPath('/onboarding');
          setPendingEmailVerification(true);
          setSuccessMessage(
            `Enviamos un código de verificación a ${email.trim().toLowerCase()}. Ingrésalo abajo para activar tu empresa.`
          );
          setLoading(false);
          return;
        }

        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: email.trim().toLowerCase(),
          password,
        });

        if (signInErr) {
          throw signInErr;
        }

        setSuccessMessage('Empresa creada. Preparando tu estudio de personalización...');
        hardNavigate('/onboarding');
        return;
      }

      const cleanInvite = inviteCode.trim().toUpperCase();
      if (!/^FINV-[0-9A-F]{48}$/.test(cleanInvite)) {
        setError(
          'Token de invitación inválido. Solicita un enlace personal FINV- de un solo uso al administrador de tu empresa.'
        );
        setLoading(false);
        return;
      }

      const redeemRes = await fetch('/api/auth/redeem-invite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: cleanInvite,
          email: email.trim().toLowerCase(),
          password,
          fullName: fullName.trim() || undefined,
          acceptLegalTerms: true,
          termsVersion: '2026-12',
        }),
      });

      const redeemData = await redeemRes.json().catch(() => ({}));
      if (!redeemRes.ok) {
        throw new Error(redeemData.error || 'No se pudo canjear la invitación.');
      }

      if (redeemData.requiresEmailVerification) {
        await supabase.auth.resend({
          type: 'signup',
          email: email.trim().toLowerCase(),
        }).catch(() => {});
        setPostVerifyPath('/dashboard');
        setPendingEmailVerification(true);
        setSuccessMessage(
          `Invitación validada. Enviamos un código de verificación a ${email.trim().toLowerCase()} para activar tu acceso.`
        );
        setLoading(false);
        return;
      }

      const { error: signInInviteErr } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });
      if (signInInviteErr) {
        throw signInInviteErr;
      }

      setSuccessMessage('Acceso activado correctamente. Ingresando al entorno...');
      hardNavigate('/dashboard');
    } catch (err: any) {
      setError(err.message || 'Error al registrarse');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifySignupOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanOtp = otpCode.replace(/\D/g, '');
    if (cleanOtp.length < 6) {
      setError('Ingresa el código de 6 dígitos enviado a tu correo.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const normalized = email.trim().toLowerCase();
      let { error: verifyErr } = await supabase.auth.verifyOtp({
        email: normalized,
        token: cleanOtp,
        type: 'signup',
      });
      if (verifyErr) {
        const fallback = await supabase.auth.verifyOtp({
          email: normalized,
          token: cleanOtp,
          type: 'email',
        });
        verifyErr = fallback.error;
      }
      if (verifyErr) {
        throw new Error('Código de verificación incorrecto o expirado.');
      }
      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email: normalized,
        password,
      });
      if (signInErr) throw signInErr;
      window.location.assign(postVerifyPath);
    } catch (err: any) {
      setError(err.message || 'No se pudo verificar el correo.');
      setLoading(false);
    }
  };

  const handleResendSignupOtp = async () => {
    setResendingOtp(true);
    setError(null);
    try {
      const { error: resendErr } = await supabase.auth.resend({
        type: 'signup',
        email: email.trim().toLowerCase(),
      });
      if (resendErr) throw resendErr;
      setSuccessMessage('Nuevo código de verificación enviado a tu correo.');
    } catch (err: any) {
      setError(err.message || 'No se pudo reenviar el código.');
    } finally {
      setResendingOtp(false);
    }
  };

  if (pendingEmailVerification) {
    return (
      <Card className="w-full glass-card border-border/80 shadow-xl animate-reveal-up">
        <CardHeader className="space-y-3 text-center pb-4">
          <div className="flex justify-center">
            <FiguraLogo size="lg" surface="light" />
          </div>
          <CardTitle className="text-lg font-bold">Verifica tu Correo Corporativo</CardTitle>
          <CardDescription className="text-muted-foreground text-sm">
            Ingresa el código de 6 dígitos enviado a <strong>{email}</strong>
          </CardDescription>
        </CardHeader>
        <form onSubmit={handleVerifySignupOtp}>
          <CardContent className="space-y-4">
            {error && (
              <div className="p-3 text-xs font-medium text-red-700 bg-red-50 rounded-lg border border-red-200">
                {error}
              </div>
            )}
            {successMessage && (
              <div className="p-3 text-xs font-medium text-emerald-800 bg-emerald-50 rounded-lg border border-emerald-200">
                {successMessage}
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="signup-otp">Código de Verificación</Label>
              <Input
                id="signup-otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={8}
                placeholder="000000"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 8))}
                required
                disabled={loading}
                className="text-center font-mono text-xl tracking-[0.4em]"
              />
            </div>
          </CardContent>
          <CardFooter className="flex flex-col space-y-2.5">
            <Button
              type="submit"
              className="w-full font-semibold bg-[#0F172A] text-[#EDE0C8] hover:bg-[#1E293B]"
              disabled={loading}
            >
              {loading ? 'Verificando...' : 'Confirmar Correo y Continuar'}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleResendSignupOtp}
              disabled={loading || resendingOtp}
              className="w-full text-xs"
            >
              {resendingOtp ? 'Reenviando...' : 'Reenviar código'}
            </Button>
          </CardFooter>
        </form>
      </Card>
    );
  }

  return (
    <Card className="w-full glass-card border-border/80 shadow-xl animate-reveal-up">
      <CardHeader className="space-y-3 text-center pb-4">
        <div className="flex justify-center">
          <FiguraLogo size="lg" surface="light" />
        </div>
        <CardTitle className="sr-only">FIGURA</CardTitle>
        <CardDescription className="text-muted-foreground text-sm">
          Configura tu entorno de arquitectura financiera en menos de 2 minutos
        </CardDescription>

        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-secondary/80 border border-border/80 mt-2">
          <button
            type="button"
            onClick={() => {
              setMode('owner');
              setError(null);
            }}
            className={cn(
              'flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-medium transition-all tactile-press',
              mode === 'owner'
                ? 'bg-[#0F172A] text-[#EDE0C8] shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <Building2 className="h-3.5 w-3.5" />
            Crear mi Empresa
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('invite');
              setError(null);
            }}
            className={cn(
              'flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-medium transition-all tactile-press',
              mode === 'invite'
                ? 'bg-[#0F172A] text-[#EDE0C8] shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <KeyRound className="h-3.5 w-3.5" />
            Tengo Invitación
          </button>
        </div>
      </CardHeader>

      <form onSubmit={handleSubmit}>
        <CardContent className="space-y-3.5">
          {mode === 'owner' && (
            <div className="p-3.5 rounded-2xl glass-luxury text-foreground text-xs flex items-center justify-between gap-2">
              <div className="space-y-0.5">
                <span className="text-[10px] uppercase tracking-[0.14em] text-[#8C6F42] font-semibold block">
                  Plan Preseleccionado
                </span>
                <span className="font-semibold">
                  {urlPlan ? PLAN_LABELS[urlPlan] || urlPlan : 'Elige un plan antes o durante el onboarding'}
                  {urlPlan && urlPlan !== 'free' && urlCycle === 'annual' ? ' · Modalidad Anual (-15%)' : ''}
                </span>
              </div>
              <Link href="/planes">
                <Badge className="bg-[#467366]/15 hover:bg-[#467366]/25 text-[#2E5248] border border-[#467366]/30 cursor-pointer">
                  {urlPlan ? 'Cambiar' : 'Ver Planes'}
                </Badge>
              </Link>
            </div>
          )}

          {error && (
            <div className="p-3 text-xs font-medium text-red-700 bg-red-50 rounded-lg border border-red-200">
              {error}
            </div>
          )}
          {successMessage && (
            <div className="p-3 text-xs font-medium text-emerald-800 bg-emerald-50 rounded-lg border border-emerald-200">
              {successMessage}
            </div>
          )}

          {mode === 'owner' && (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="companyName">Nombre de tu Empresa / Negocio *</Label>
                <Input
                  id="companyName"
                  type="text"
                  placeholder="Ej. Constructora Andes SpA"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  required
                  disabled={loading}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="fullName">Tu Nombre (Opcional)</Label>
                <Input
                  id="fullName"
                  type="text"
                  placeholder="Ej. Camila Rojas"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  disabled={loading}
                />
              </div>
            </>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="email">Correo electrónico *</Label>
            <Input
              id="email"
              type="email"
              placeholder="tu@empresa.cl"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              disabled={loading}
            />
          </div>

          {mode === 'invite' && (
            <div className="space-y-2">
              <div className="space-y-1.5">
                <Label htmlFor="fullNameInvite">Tu Nombre Completo (Opcional)</Label>
                <Input
                  id="fullNameInvite"
                  type="text"
                  placeholder="Ej. Rodrigo Soto"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  disabled={loading}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="inviteCode">Token de Invitación Personal (Uso Único) *</Label>
                <Input
                  id="inviteCode"
                  type="text"
                  placeholder="FINV-..."
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                  required
                  disabled={loading}
                  className="uppercase font-mono text-xs"
                />
                <p className="text-[11px] text-slate-500">
                  Enlace personal de un solo uso emitido para tu correo por el administrador.
                </p>
              </div>
              {invitePreview.status === 'checking' && (
                <div className="p-2.5 rounded-lg border bg-muted/40 text-xs text-muted-foreground">
                  Verificando validez criptográfica del token...
                </div>
              )}
              {invitePreview.status === 'valid' && (
                <div className="p-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-xs text-emerald-800 space-y-0.5">
                  <div className="font-semibold flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                    Invitación verificada: {invitePreview.organizationName}
                  </div>
                  <p className="text-[11px]">
                    Correo autorizado: <strong>{invitePreview.maskedEmail}</strong> · Rol:{' '}
                    <strong>{invitePreview.role}</strong>
                  </p>
                </div>
              )}
              {invitePreview.status === 'invalid' && invitePreview.error && (
                <div className="p-2.5 rounded-lg border border-red-200 bg-red-50 text-xs text-red-700">
                  {invitePreview.error}
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="password">Contraseña *</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={loading}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="confirmPassword">Confirmar *</Label>
              <Input
                id="confirmPassword"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                disabled={loading}
              />
            </div>
          </div>

          {mode === 'owner' && (
            <div className="p-2.5 rounded-xl bg-[#8C7148]/[0.08] border border-[#8C7148]/25 text-[11px] text-[#6F5835] flex items-center gap-2">
              <Sparkles className="h-3.5 w-3.5 text-[#8C6F42] shrink-0" />
              <span>
                Luego confirmarás tu rubro, personalización visual y activación con Khipu (o plan gratuito).
              </span>
            </div>
          )}
        </CardContent>

        <CardFooter className="flex flex-col space-y-3 pt-2">
          <Button
            type="submit"
            className="w-full tactile-press font-semibold bg-[#0F172A] text-[#EDE0C8] hover:bg-[#1E293B]"
            disabled={loading}
          >
            {loading
              ? 'Configurando...'
              : mode === 'owner'
              ? 'Crear Cuenta y Personalizar ERP'
              : 'Enviar Solicitud de Acceso'}
          </Button>
          <label className="flex items-start gap-2.5 text-[11px] leading-relaxed text-slate-600 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={acceptLegalTerms}
              onChange={(e) => setAcceptLegalTerms(e.target.checked)}
              required
              disabled={loading}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#0F172A] focus:ring-[#8C6F42]"
            />
            <span>
              Acepto expresamente los{' '}
              <Link href="/terms" className="underline underline-offset-2 font-medium text-slate-800 hover:text-slate-950">
                Términos de Servicio
              </Link>{' '}
              (CLP fijo 12 meses, reajuste anual UF observada) y la{' '}
              <Link href="/privacy" className="underline underline-offset-2 font-medium text-slate-800 hover:text-slate-950">
                Política de Privacidad (Ley N° 21.719)
              </Link>
              .
            </span>
          </label>
          <div className="flex items-center justify-between w-full text-xs text-slate-500">
            <Link href="/" className="inline-flex items-center gap-1 hover:text-slate-900 transition-colors">
              <ArrowLeft className="h-3 w-3" />
              Volver a Landing
            </Link>
            <Link href="/login" className="font-medium hover:text-slate-900 transition-colors hover:underline">
              ¿Ya tienes cuenta? Inicia sesión
            </Link>
          </div>
        </CardFooter>
      </form>
    </Card>
  );
}

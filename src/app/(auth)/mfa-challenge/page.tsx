'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { hardNavigate } from '@/lib/hard-navigation';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FiguraLogo } from '@/components/ui/figura-logo';
import { Loader2, ShieldCheck, LogOut, Mail, Smartphone } from 'lucide-react';

export default function MfaChallengePage() {
  const supabase = createClient();
  const [code, setCode] = useState('');
  const [method, setMethod] = useState<'totp' | 'email'>('totp');
  const [emailSent, setEmailSent] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [maskedEmail, setMaskedEmail] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const handleSendEmailOtp = async () => {
    setSendingEmail(true);
    setError(null);
    setInfoMessage(null);
    try {
      const res = await fetch('/api/auth/mfa-email/send', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo enviar el código al correo.');
      }
      setMethod('email');
      setEmailSent(true);
      setMaskedEmail(data.maskedEmail || null);
      setCode('');
      setInfoMessage(
        `Enviamos un código de 6 dígitos a ${data.maskedEmail || 'tu correo registrado'}. Revisa tu bandeja o spam.`
      );
    } catch (err: any) {
      setError(err.message || 'No se pudo enviar el código al correo.');
    } finally {
      setSendingEmail(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = code.replace(/\D/g, '');
    if (cleanCode.length < 6) {
      setError(
        method === 'email'
          ? 'Ingresa el código de 6 dígitos enviado a tu correo.'
          : 'Ingresa los 6 dígitos de tu aplicación autenticadora.'
      );
      return;
    }

    setLoading(true);
    setError(null);
    try {
      if (method === 'email') {
        const res = await fetch('/api/auth/mfa-email/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code: cleanCode }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Código de correo incorrecto o expirado.');
        }
        const { data: userData } = await supabase.auth.getUser();
        const isSuper =
          (userData?.user?.email || '').toLowerCase() ===
          (process.env.NEXT_PUBLIC_SUPER_ADMIN_EMAIL || 'valentinosbikeshop@gmail.com').toLowerCase();
        hardNavigate(isSuper ? '/saas-hq' : '/dashboard');
        return;
      }

      const { data: factorsData, error: factorsErr } = await supabase.auth.mfa.listFactors();
      if (factorsErr) throw factorsErr;

      const totpFactor = factorsData?.totp?.find((f) => f.status === 'verified');
      if (!totpFactor) {
        hardNavigate('/dashboard');
        return;
      }

      const { error: verifyErr } = await supabase.auth.mfa.challengeAndVerify({
        factorId: totpFactor.id,
        code: cleanCode,
      });

      if (verifyErr) {
        throw new Error('Código incorrecto o expirado. Intenta nuevamente.');
      }

      const { data: userData } = await supabase.auth.getUser();
      const isSuper =
        (userData?.user?.email || '').toLowerCase() ===
        (process.env.NEXT_PUBLIC_SUPER_ADMIN_EMAIL || 'valentinosbikeshop@gmail.com').toLowerCase();
      hardNavigate(isSuper ? '/saas-hq' : '/dashboard');
    } catch (err: any) {
      setError(err.message || 'No se pudo validar el código 2FA.');
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    await fetch('/api/auth/mfa-email/verify', { method: 'DELETE' }).catch(() => {});
    await supabase.auth.signOut();
    hardNavigate('/login');
  };

  const busy = loading || sendingEmail;

  return (
    <Card className="w-full glass-card border-border/80 shadow-xl">
      <CardHeader className="space-y-3 text-center">
        <div className="flex justify-center">
          <FiguraLogo size="md" surface="light" />
        </div>
        <div className="mx-auto p-3 rounded-full bg-[#8C7148]/12 border border-[#8C7148]/25 text-[#6F5835] w-fit">
          {method === 'email' ? <Mail className="h-7 w-7" /> : <ShieldCheck className="h-7 w-7" />}
        </div>
        <CardTitle className="text-xl font-bold text-slate-900">
          Verificación en Dos Pasos (2FA)
        </CardTitle>
        <CardDescription className="text-slate-600 leading-relaxed">
          {method === 'totp' ? (
            <>
              Abre <strong>Google Authenticator, Authy o Microsoft Authenticator</strong> e ingresa el código temporal de 6 dígitos (este código no se envía por correo).
            </>
          ) : (
            <>
              Verificación complementaria por correo. Ingresa el código de 6 dígitos enviado a{' '}
              <strong>{maskedEmail || 'tu correo registrado'}</strong>.
            </>
          )}
        </CardDescription>
      </CardHeader>

      <form onSubmit={handleVerify}>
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
            <Label htmlFor="mfa-code">
              {method === 'email' ? 'Código de correo (6 dígitos)' : 'Código de App Autenticadora (6 dígitos)'}
            </Label>
            <Input
              id="mfa-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              maxLength={8}
              placeholder="000000"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 8))}
              className="text-center font-mono text-xl tracking-[0.45em]"
              required
              disabled={busy}
            />
          </div>
        </CardContent>

        <CardFooter className="flex flex-col gap-2.5">
          <Button type="submit" className="w-full gap-2 bg-[#0F172A] text-[#EDE0C8] hover:bg-[#1E293B]" disabled={busy}>
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Verificar y Acceder
          </Button>

          {method === 'totp' ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleSendEmailOtp}
              disabled={busy}
              className="w-full text-xs gap-1.5"
            >
              <Mail className="h-3.5 w-3.5" />
              {sendingEmail ? 'Enviando código...' : '¿Sin app? Enviar código a mi correo'}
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
                {sendingEmail ? 'Reenviando...' : emailSent ? 'Reenviar código' : 'Enviar código'}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setMethod('totp');
                  setCode('');
                  setError(null);
                  setInfoMessage(null);
                }}
                disabled={busy}
                className="flex-1 text-xs gap-1"
              >
                <Smartphone className="h-3.5 w-3.5" />
                App Autenticadora
              </Button>
            </div>
          )}

          <Button
            type="button"
            variant="ghost"
            onClick={handleSignOut}
            disabled={busy}
            className="w-full text-xs text-slate-500 gap-1.5"
          >
            <LogOut className="h-3.5 w-3.5" />
            Cerrar sesión / Usar otra cuenta
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}

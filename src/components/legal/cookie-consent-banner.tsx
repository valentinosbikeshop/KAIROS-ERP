'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ShieldCheck, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

const CONSENT_STORAGE_KEY = 'figura_cookie_consent_v1';

export function CookieConsentBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(CONSENT_STORAGE_KEY);
      if (!saved) {
        setVisible(true);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const saveConsent = (analytics: boolean) => {
    try {
      window.localStorage.setItem(
        CONSENT_STORAGE_KEY,
        JSON.stringify({
          necessary: true,
          analytics,
          decidedAt: new Date().toISOString(),
        })
      );
    } catch {
      // ignore storage errors
    }
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <aside
      role="dialog"
      aria-label="Preferencias de cookies y privacidad Ley 21.719"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-md z-50 rounded-2xl border border-slate-200/90 bg-white/95 dark:bg-slate-950/95 dark:border-white/15 p-4 shadow-2xl backdrop-blur-xl"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
          <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
          <span>Privacidad & Cookies (Ley N° 21.719)</span>
        </div>
        <button
          type="button"
          onClick={() => saveConsent(false)}
          aria-label="Cerrar aviso usando solo cookies necesarias"
          className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-0.5 rounded"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
        Utilizamos únicamente cookies técnicas esenciales de sesión, seguridad 2FA y preferencias locales. No usamos rastreo publicitario de terceros.{' '}
        <Link href="/privacy" className="underline font-medium text-slate-900 dark:text-amber-300">
          Ver Política de Privacidad
        </Link>
        .
      </p>
      <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 text-xs"
          onClick={() => saveConsent(false)}
        >
          Solo esenciales
        </Button>
        <Button
          type="button"
          size="sm"
          className="h-8 text-xs bg-slate-900 text-white hover:bg-slate-800 dark:bg-[#D8C39E] dark:text-slate-950"
          onClick={() => saveConsent(true)}
        >
          Aceptar preferencias
        </Button>
      </div>
    </aside>
  );
}

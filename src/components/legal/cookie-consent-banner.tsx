'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ShieldCheck, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useSiteTheme } from '@/components/marketing/public-site-shell';
import { cn } from '@/lib/utils';

const CONSENT_STORAGE_KEY = 'figura_cookie_consent_v1';

function hasPersistedConsentCookie(): boolean {
  if (typeof document === 'undefined') return false;
  return document.cookie
    .split(';')
    .some((entry) => entry.trim().startsWith(`${CONSENT_STORAGE_KEY}=`));
}

export function CookieConsentBanner() {
  const { isDark } = useSiteTheme();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let hasStorage = false;
    try {
      hasStorage = Boolean(window.localStorage.getItem(CONSENT_STORAGE_KEY));
    } catch {
      // ignore storage errors
    }

    if (!hasStorage && !hasPersistedConsentCookie()) {
      setVisible(true);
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

    try {
      document.cookie = `${CONSENT_STORAGE_KEY}=${analytics ? 'all' : 'essential'}; Path=/; Max-Age=31536000; SameSite=Lax`;
    } catch {
      // ignore cookie write errors
    }

    setVisible(false);
  };

  if (!visible) return null;

  return (
    <aside
      role="dialog"
      aria-label="Preferencias de cookies y privacidad Ley 21.719"
      className={cn(
        'fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-md z-50 rounded-2xl border p-4 backdrop-blur-xl transition-colors',
        isDark
          ? 'bg-[#0B0D13]/95 border-white/15 text-[#EEF1F6] shadow-[0_24px_60px_-16px_rgba(0,0,0,0.9)]'
          : 'border-slate-200/90 bg-white/95 text-slate-900 shadow-2xl'
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div
          className={cn(
            'flex items-center gap-2 text-xs font-semibold',
            isDark ? 'text-[#EEF1F6]' : 'text-slate-900'
          )}
        >
          <ShieldCheck
            className={cn('h-4 w-4 shrink-0', isDark ? 'text-[#7CD4B8]' : 'text-emerald-600')}
          />
          <span>Privacidad &amp; Cookies (Ley N° 21.719)</span>
        </div>
        <button
          type="button"
          onClick={() => saveConsent(false)}
          aria-label="Cerrar aviso usando solo cookies necesarias"
          className={cn(
            'p-0.5 rounded transition-colors focus-visible:outline-none focus-visible:ring-2',
            isDark
              ? 'text-[#A3AFC2] hover:text-[#EEF1F6] focus-visible:ring-[#D8C39E]'
              : 'text-slate-400 hover:text-slate-700 focus-visible:ring-[#8C6F42]'
          )}
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <p
        className={cn(
          'mt-2 text-xs leading-relaxed',
          isDark ? 'text-[#A3AFC2]' : 'text-slate-600'
        )}
      >
        Utilizamos únicamente cookies técnicas esenciales de sesión, seguridad 2FA y preferencias locales. No usamos rastreo publicitario de terceros.{' '}
        <Link
          href="/privacy"
          className={cn(
            'underline font-medium',
            isDark ? 'text-[#D8C39E] hover:text-[#EDE0C8]' : 'text-slate-900 hover:text-slate-700'
          )}
        >
          Ver Política de Privacidad
        </Link>
        .
      </p>
      <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className={cn(
            'h-8 text-xs',
            isDark
              ? 'border-white/15 bg-white/[0.04] text-[#EEF1F6] hover:bg-white/[0.09] hover:text-[#EDE0C8]'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
          )}
          onClick={() => saveConsent(false)}
        >
          Solo esenciales
        </Button>
        <Button
          type="button"
          size="sm"
          className={cn(
            'h-8 text-xs font-semibold',
            isDark
              ? 'bg-[#D8C39E] text-[#06070A] hover:bg-[#EDE0C8]'
              : 'bg-slate-900 text-white hover:bg-slate-800'
          )}
          onClick={() => saveConsent(true)}
        >
          Aceptar preferencias
        </Button>
      </div>
    </aside>
  );
}

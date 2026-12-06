'use client';

import { useState } from 'react';
import { useUser } from '@/hooks/use-user';
import { createClient } from '@/lib/supabase/client';
import { disableLocalDemoMode } from '@/lib/supabase/local-demo-client';
import { FIGURA_HQ_ORG_SLUG } from '@/lib/constants';
import Link from 'next/link';
import { Menu, LogOut, User, ShieldCheck, Loader2, HelpCircle, LifeBuoy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useFiguraTour } from '@/components/guide/FiguraTourProvider';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';

interface HeaderProps {
  onToggleSidebar: () => void;
  onSignOut?: () => Promise<void> | void;
}

export function Header({ onToggleSidebar, onSignOut }: HeaderProps) {
  const { profile, authUser, organization, loading, isDemo, isSuperAdmin } = useUser();
  const { restartTour } = useFiguraTour();
  const [signingOut, setSigningOut] = useState(false);
  const supabase = createClient();

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      if (isDemo && !isSuperAdmin) {
        disableLocalDemoMode();
        window.location.href = '/';
        return;
      }
      if (onSignOut) {
        await onSignOut();
        return;
      }
      if (isSuperAdmin && organization && organization.slug !== FIGURA_HQ_ORG_SLUG) {
        await fetch('/api/admin/switch-company', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ returnHome: true }),
        }).catch(() => {});
      }
      await fetch('/api/auth/mfa-email/verify', { method: 'DELETE' }).catch(() => {});
      await supabase.auth.signOut();
      window.location.href = '/login';
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <header className="h-16 border-b border-border/65 bg-white/75 backdrop-blur-2xl sticky top-0 z-40 flex items-center justify-between px-4 sm:px-6 shadow-[0_1px_0_rgba(255,255,255,0.75)]">
      <div className="flex items-center lg:hidden">
        <Button variant="ghost" size="icon" onClick={onToggleSidebar}>
          <Menu className="h-5 w-5" />
          <span className="sr-only">Menú</span>
        </Button>
      </div>
      
      {/* Spacer for desktop since menu button is hidden */}
      <div className="hidden lg:block"></div>

      <div className="flex items-center gap-2 sm:gap-3">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => {
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('figura:support-open'));
            }
          }}
          className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
          title="Abrir Centro de Ayuda y Soporte"
        >
          <LifeBuoy className="h-3.5 w-3.5 text-[#4A607A]" />
          <span className="hidden sm:inline">Ayuda</span>
        </Button>
        {!isDemo && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={restartTour}
            className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
            title="Iniciar guía interactiva"
          >
            <HelpCircle className="h-3.5 w-3.5 text-amber-500" />
            <span className="hidden sm:inline">Guía Interactiva</span>
          </Button>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger>
            <Button variant="ghost" className="flex items-center gap-2">
              <User className="h-4 w-4" />
              <span className="hidden sm:inline-block text-sm max-w-[200px] truncate">
                {loading
                  ? 'Cargando...'
                  : isDemo && !isSuperAdmin
                  ? 'visitante@figura-sandbox.cl'
                  : (profile?.email || authUser?.email || 'Usuario')}
              </span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel className="font-normal">
              <div className="flex flex-col space-y-1">
                <p className="text-sm font-medium leading-none">Mi Cuenta</p>
                <p className="text-xs leading-none text-muted-foreground truncate">
                  {loading
                    ? 'Cargando...'
                    : isDemo && !isSuperAdmin
                    ? 'visitante@figura-sandbox.cl'
                    : (profile?.email || authUser?.email || 'Usuario')}
                </p>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {!isDemo && (
              <Link href="/security">
                <DropdownMenuItem className="cursor-pointer">
                  <ShieldCheck className="mr-2 h-4 w-4 text-primary" />
                  <span>Seguridad y 2FA</span>
                </DropdownMenuItem>
              </Link>
            )}
            <DropdownMenuItem onClick={handleSignOut} className="text-red-600 focus:text-red-600 focus:bg-red-50 cursor-pointer">
              <LogOut className="mr-2 h-4 w-4" />
              <span>{signingOut ? 'Saliendo...' : isDemo ? 'Salir al Inicio' : 'Cerrar Sesión'}</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {!isDemo && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={signingOut}
            onClick={handleSignOut}
            className="h-8 gap-1.5 text-xs font-medium text-muted-foreground border-border/80 hover:bg-[#B9382C]/8 hover:text-[#B9382C] hover:border-[#B9382C]/25"
            title="Cerrar sesión actual"
          >
            {signingOut ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <LogOut className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">Cerrar Sesión</span>
          </Button>
        )}
      </div>
    </header>
  );
}

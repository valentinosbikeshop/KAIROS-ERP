'use client';

import { useState } from 'react';
import { Clock, LogOut, Loader2 } from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { FiguraLogo } from '@/components/ui/figura-logo';
import { createClient } from '@/lib/supabase/client';
import { hardNavigate } from '@/lib/hard-navigation';

export default function PendingPage() {
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      hardNavigate('/login');
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <Card className="w-full glass-card border-border/80 shadow-xl animate-reveal-up">
      <CardHeader className="space-y-4 text-center pb-6">
        <div className="flex justify-center">
          <FiguraLogo size="md" surface="light" />
        </div>
        <div className="flex justify-center">
          <div className="rounded-full bg-[#8C7148]/12 p-4 shadow-sm border border-[#8C7148]/25">
            <Clock className="h-10 w-10 text-[#8C6F42] animate-pulse" />
          </div>
        </div>
        <CardTitle className="text-2xl font-bold tracking-tight text-slate-900">
          Cuenta Pendiente de Aprobación
        </CardTitle>
        <CardDescription className="text-base text-slate-600">
          Su registro ha sido recibido exitosamente. Un administrador revisará y aprobará su cuenta pronto.
        </CardDescription>
      </CardHeader>
      <CardContent className="text-center pb-6">
        <p className="text-sm text-slate-500 bg-slate-50/90 p-4 rounded-lg border border-slate-200/80">
          Recibirá acceso al sistema una vez que su cuenta sea activada.
        </p>
      </CardContent>
      <CardFooter className="flex justify-center pt-2">
        <Button
          type="button"
          variant="outline"
          disabled={signingOut}
          onClick={handleSignOut}
          className="w-full font-medium hover:bg-slate-50 gap-2"
        >
          {signingOut ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
          {signingOut ? 'Cerrando sesión...' : 'Cerrar sesión y volver al login'}
        </Button>
      </CardFooter>
    </Card>
  );
}

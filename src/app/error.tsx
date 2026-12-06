'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, RotateCcw, Home } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('App route error boundary:', error);
  }, [error]);

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-background text-foreground">
      <div className="max-w-md w-full rounded-3xl border border-border/80 bg-card p-7 shadow-xl space-y-4 text-center">
        <div className="mx-auto h-12 w-12 rounded-2xl bg-amber-500/15 flex items-center justify-center text-amber-600">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-xl font-semibold tracking-tight">Ocurrió un inconveniente inesperado</h1>
          <p className="text-sm text-muted-foreground">
            Sus datos permanecen intactos. Intente recargar esta vista o volver al panel principal.
          </p>
        </div>
        {error?.digest && (
          <p className="text-[11px] font-mono text-muted-foreground">Ref: {error.digest}</p>
        )}
        <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
          <Button onClick={reset} className="gap-1.5">
            <RotateCcw className="h-4 w-4" />
            Reintentar
          </Button>
          <Link href="/dashboard">
            <Button variant="outline" className="gap-1.5">
              <Home className="h-4 w-4" />
              Ir al Dashboard
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}

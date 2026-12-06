import Link from 'next/link';
import { PublicSiteShell } from '@/components/marketing/public-site-shell';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Compass } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <PublicSiteShell>
      <div className="max-w-xl mx-auto px-6 py-24 text-center space-y-5">
        <div className="mx-auto h-14 w-14 rounded-2xl border border-slate-300/60 bg-white/70 flex items-center justify-center text-[#7A5F36]">
          <Compass className="h-7 w-7" />
        </div>
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#7A5F36]">
            Error 404
          </p>
          <h1 className="text-3xl font-semibold tracking-tight">Ruta no encontrada</h1>
          <p className="text-sm text-muted-foreground">
            El recurso solicitado no existe o fue movido. Puede volver al inicio o abrir la Demo interactiva.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link href="/">
            <Button className="gap-1.5">
              <ArrowLeft className="h-4 w-4" />
              Volver al Inicio
            </Button>
          </Link>
          <Link href="/demo">
            <Button variant="outline">Explorar Demo</Button>
          </Link>
        </div>
      </div>
    </PublicSiteShell>
  );
}

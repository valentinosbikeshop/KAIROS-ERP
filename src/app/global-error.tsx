'use client';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="es">
      <body className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-100 p-6 font-sans">
        <div className="max-w-md w-full rounded-2xl border border-white/10 bg-slate-900 p-7 text-center space-y-4 shadow-2xl">
          <h1 className="text-xl font-semibold">Error Crítico de Renderizado</h1>
          <p className="text-sm text-slate-400">
            No se pudo inicializar la sesión visual. Reintente cargar la aplicación.
          </p>
          {error?.digest && (
            <p className="text-xs font-mono text-slate-500">Ref: {error.digest}</p>
          )}
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex items-center justify-center rounded-xl bg-[#D8C39E] px-4 py-2 text-sm font-semibold text-slate-950 hover:opacity-90"
          >
            Reintentar carga
          </button>
        </div>
      </body>
    </html>
  );
}

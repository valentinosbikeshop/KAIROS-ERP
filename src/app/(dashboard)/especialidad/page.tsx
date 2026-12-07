'use client';

import Link from 'next/link';
import { Lock } from 'lucide-react';
import { useWorkspaceConfig } from '@/hooks/use-workspace-config';
import { can } from '@/lib/rbac';
import { VerticalWorkspaceShell } from '@/components/verticals/vertical-workspace-shell';

export default function EspecialidadPage() {
  const { loading, profile, entitlements, isDuoExempt, terms } = useWorkspaceConfig();
  const isReadOnly =
    !loading &&
    !isDuoExempt &&
    Boolean(profile) &&
    !can(profile, 'create_edit_quotes', entitlements);

  if (!isReadOnly) {
    return <VerticalWorkspaceShell />;
  }

  return (
    <div className="space-y-4">
      <div
        role="status"
        className="max-w-7xl mx-auto px-2 sm:px-4 pt-2"
      >
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <Lock className="h-4 w-4 shrink-0" />
            <span>
              <strong>Modo Solo Lectura ({profile?.role}):</strong> puede consultar el módulo de especialidad del rubro, pero las acciones de guardado, restauración y envío están deshabilitadas para este rol.
            </span>
          </span>
          <Link href="/events" className="underline font-semibold text-amber-950">
            Ir a {terms.projectPlural}
          </Link>
        </div>
      </div>

      <fieldset
        disabled
        aria-label="Espacio de especialidad en modo solo lectura"
        className="min-w-0 border-0 p-0 m-0 opacity-95"
      >
        <VerticalWorkspaceShell />
      </fieldset>
    </div>
  );
}

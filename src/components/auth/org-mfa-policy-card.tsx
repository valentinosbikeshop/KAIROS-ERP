'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ShieldCheck, ShieldAlert, Loader2, Building2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useWorkspaceConfig } from '@/hooks/use-workspace-config';

interface OrgMfaPolicyCardProps {
  onUpdated?: (requireMfa: boolean) => void;
}

export function OrgMfaPolicyCard({ onUpdated }: OrgMfaPolicyCardProps) {
  const router = useRouter();
  const { organization, isAdmin, isSuperAdmin, isDemo } = useWorkspaceConfig();
  const [requireMfa, setRequireMfa] = useState(Boolean(organization?.require_mfa));
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  useEffect(() => {
    setRequireMfa(Boolean(organization?.require_mfa));
  }, [organization?.require_mfa]);

  if (isDemo || !organization || (!isAdmin && !isSuperAdmin)) {
    return null;
  }

  const handleToggle = async () => {
    const nextVal = !requireMfa;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/companies', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: organization.id,
          require_mfa: nextVal,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo actualizar la política 2FA de la empresa.');
      }

      setRequireMfa(nextVal);
      setFeedback({
        type: 'success',
        message: nextVal
          ? 'Política activada: todos los usuarios de la empresa sin 2FA serán redirigidos a configurar su app autenticadora al ingresar.'
          : 'Política desactivada: el 2FA queda como opcional para los usuarios de esta empresa.',
      });
      onUpdated?.(nextVal);
      router.refresh();
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Error al guardar la política de seguridad.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className={requireMfa ? 'border-emerald-500/30' : 'border-border/80'}>
      <CardHeader>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className={`p-2.5 rounded-xl border ${
                requireMfa
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600'
                  : 'bg-muted/40 border-border text-muted-foreground'
              }`}
            >
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-base">
                Política Corporativa: 2FA Obligatorio para el Equipo
              </CardTitle>
              <CardDescription className="mt-1">
                Exige que todos los usuarios de <strong>{organization.name}</strong> vinculen una app autenticadora tras su primer inicio de sesión antes de operar en el ERP.
              </CardDescription>
            </div>
          </div>

          <Badge
            className={
              requireMfa
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 shrink-0'
                : 'bg-muted text-muted-foreground border-border shrink-0'
            }
          >
            {requireMfa ? 'Obligatorio Activo' : 'Opcional'}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {feedback && (
          <div
            className={`rounded-xl border px-4 py-3 text-sm ${
              feedback.type === 'success'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                : 'bg-destructive/10 border-destructive/30 text-destructive'
            }`}
          >
            {feedback.message}
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl border bg-muted/20">
          <div className="flex items-start gap-2.5 text-xs text-muted-foreground">
            {requireMfa ? (
              <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <ShieldAlert className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
            )}
            <p className="leading-relaxed">
              {requireMfa
                ? 'Los miembros que aún no tengan 2FA serán dirigidos automáticamente a /security para escanear su QR (Google Authenticator, Authy o Microsoft Authenticator). Además cuentan con código por correo como respaldo complementario en el login.'
                : 'Actualmente cada usuario decide si activa su 2FA desde Seguridad y 2FA. Active esta política para exigirlo automáticamente a todo el equipo y cuentas nuevas.'}
            </p>
          </div>

          <Button
            type="button"
            variant={requireMfa ? 'outline' : 'default'}
            size="sm"
            disabled={saving}
            onClick={handleToggle}
            className="shrink-0 gap-2"
          >
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {requireMfa ? 'Cambiar a Opcional' : 'Exigir 2FA a Todo el Equipo'}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

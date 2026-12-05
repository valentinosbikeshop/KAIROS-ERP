'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import {
  Dialog,
  DialogBody,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  FlaskConical,
  RotateCcw,
  LogOut,
  ShieldAlert,
  CheckCircle2,
  Compass,
  HardDrive,
  Database,
  ArrowRight,
} from 'lucide-react';
import { INDUSTRY_LIST } from '@/lib/industries';
import { DEFAULT_PLANS } from '@/lib/entitlements';
import { canCreateProject, countProjectsForQuota } from '@/lib/plan-guards';
import { createClient } from '@/lib/supabase/client';
import { useWorkspaceConfig } from '@/hooks/use-workspace-config';
import {
  LOCAL_DEMO_CONSENT_KEY,
  disableLocalDemoMode,
  getLocalDemoStats,
  resetLocalDemoData,
  switchLocalDemoIndustry,
  switchLocalDemoPlan,
  type DemoPlanTier,
} from '@/lib/supabase/local-demo-client';
import type { IndustryType } from '@/types/database';

/** /events/[id] (y subrutas) donde [id] no es 
ew ni 	rash: vista atada a un registro del rubro anterior. */
export function isEventDetailRoute(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  const match = /^\/events\/([^/]+)/.exec(pathname);
  return Boolean(match && match[1] !== 'new' && match[1] !== 'trash');
}

export function DemoBanner({
  onSignOut,
}: {
  isSuperAdmin?: boolean;
  onSignOut?: () => Promise<void> | void;
}) {
  const { terms, plans, entitlements } = useWorkspaceConfig();
  const router = useRouter();
  const pathname = usePathname();
  const [quotaUsage, setQuotaUsage] = useState<{ current: number; limit: number | null } | null>(null);
  const [costQuotaUsage, setCostQuotaUsage] = useState<{ current: number; limit: number | null } | null>(null);
  const [mounted, setMounted] = useState(false);
  const [cacheAccepted, setCacheAccepted] = useState(true);
  const [stats, setStats] = useState(() => getLocalDemoStats());
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [resetMessage, setResetMessage] = useState<string | null>(null);

  const planCatalog = plans.length > 0 ? plans : DEFAULT_PLANS;
  const activeTier: DemoPlanTier =
    entitlements.effectiveTier === 'free' ||
    entitlements.effectiveTier === 'essential' ||
    entitlements.effectiveTier === 'growth' ||
    entitlements.effectiveTier === 'scale'
      ? entitlements.effectiveTier
      : stats.planTier;

  const refreshStats = useCallback(() => {
    setStats(getLocalDemoStats());
  }, []);

  // Cupo de proyectos y catálogo alineado con /events y /costs usando entitlements en vivo.
  useEffect(() => {
    let active = true;
    const loadQuota = async () => {
      try {
        const supabase = createClient();
        const [{ data: eventsData }, { data: costsData }] = await Promise.all([
          supabase.from('events').select('id, status, created_at, deleted_at'),
          supabase.from('master_costs').select('id, servicio'),
        ]);
        if (!active) return;
        const guard = canCreateProject(entitlements, countProjectsForQuota((eventsData as any[]) || []));
        setQuotaUsage({ current: guard.current, limit: guard.limit });
        const visibleCostsCount = ((costsData as any[]) || []).filter(
          (c) => typeof c?.servicio === 'string' && !c.servicio.startsWith('__SYSTEM_')
        ).length;
        setCostQuotaUsage({
          current: visibleCostsCount,
          limit: entitlements.maxCosts,
        });
      } catch {
        if (active) {
          setQuotaUsage(null);
          setCostQuotaUsage(null);
        }
      }
    };
    void loadQuota();
    window.addEventListener('figura:local-db-changed', loadQuota);
    window.addEventListener('figura:org-updated', loadQuota);
    return () => {
      active = false;
      window.removeEventListener('figura:local-db-changed', loadQuota);
      window.removeEventListener('figura:org-updated', loadQuota);
    };
  }, [entitlements]);

  useEffect(() => {
    setMounted(true);
    try {
      setCacheAccepted(localStorage.getItem(LOCAL_DEMO_CONSENT_KEY) === 'accepted');
    } catch {
      setCacheAccepted(true);
    }
    refreshStats();

    window.addEventListener('figura:local-db-changed', refreshStats);
    window.addEventListener('figura:org-updated', refreshStats);
    return () => {
      window.removeEventListener('figura:local-db-changed', refreshStats);
      window.removeEventListener('figura:org-updated', refreshStats);
    };
  }, [refreshStats]);

  const handleAcceptCache = () => {
    try {
      localStorage.setItem(LOCAL_DEMO_CONSENT_KEY, 'accepted');
    } catch {
      // ignore
    }
    setCacheAccepted(true);
  };

  const handleIndustryChange = (nextIndustry: IndustryType) => {
    switchLocalDemoIndustry(nextIndustry);
    refreshStats();
    // Un detalle /events/[id] pertenece al rubro anterior: volver al listado limpio.
    if (isEventDetailRoute(pathname)) {
      router.replace('/events');
    }
  };

  const handlePlanChange = (nextPlan: DemoPlanTier) => {
    switchLocalDemoPlan(nextPlan);
    refreshStats();
  };

  const handleReset = () => {
    resetLocalDemoData();
    refreshStats();
    setResetMessage('Datos de demostración restaurados al estado inicial.');
    setTimeout(() => {
      setConfirmOpen(false);
      window.location.href = '/dashboard';
    }, 450);
  };

  const handleExitDemo = async () => {
    disableLocalDemoMode();
    window.location.href = '/';
  };

  return (
    <>
      <div
        role="region"
        data-tour-id="demo-banner"
        aria-label="Barra de sesión de prueba en caché local"
        className="bg-white/80 backdrop-blur-2xl text-foreground border-b border-slate-200/80 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 shadow-2xs"
      >
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <Badge className="bg-[#467366]/15 text-[#2E5248] border border-[#467366]/30 font-semibold tracking-wide uppercase px-2.5 py-0.5 flex items-center gap-1.5">
            <FlaskConical className="h-3.5 w-3.5 text-[#467366]" />
            Modo Demo
          </Badge>

          <div className="w-44 sm:w-52" data-tour-id="demo-plan-switcher">
            <Select
              aria-label="Cambiar plan en modo demo"
              value={activeTier}
              onChange={(e) => handlePlanChange(e.target.value as DemoPlanTier)}
              options={planCatalog
                .filter((p) => (p.id as string) !== 'custom')
                .map((p) => ({
                  value: p.id,
                  label: `Plan: ${p.name}`,
                }))}
              className="h-8 text-xs font-medium bg-white/90"
            />
          </div>

          <div className="w-48 sm:w-56" data-tour-id="demo-industry-switcher">
            <Select
              aria-label="Cambiar rubro en modo demo"
              value={entitlements.industryType || stats.industryType}
              onChange={(e) => handleIndustryChange(e.target.value as IndustryType)}
              options={INDUSTRY_LIST.map((ind) => ({
                value: ind.id,
                label: `Rubro: ${ind.shortName}`,
              }))}
              className="h-8 text-xs font-medium bg-white/90"
            />
          </div>

          <span className="hidden xl:inline-flex items-center gap-2 rounded-lg bg-slate-100/80 border border-slate-200/80 px-2.5 py-1 text-[11px] font-medium text-muted-foreground tabular-nums">
            <span>
              {terms.projectPlural}: {quotaUsage ? quotaUsage.current : stats.userEventsCount}/{quotaUsage ? (quotaUsage.limit ?? '∞') : (entitlements.maxProjects ?? stats.maxEvents)}
            </span>
            <span>•</span>
            <span>
              {terms.catalogLabel}: {costQuotaUsage ? costQuotaUsage.current : stats.userCostsCount}/{costQuotaUsage ? (costQuotaUsage.limit ?? '∞') : (entitlements.maxCosts ?? stats.maxCosts)}
            </span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            data-tour-id="demo-guide-btn"
            onClick={() =>
              window.dispatchEvent(new CustomEvent('figura:open-guide', { detail: { tab: 'tour' } }))
            }
            className="h-8 gap-1.5 text-xs font-medium"
          >
            <Compass className="h-3.5 w-3.5 text-[#4A607A]" />
            <span className="hidden sm:inline">Guía Interactiva</span>
          </Button>

          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              setResetMessage(null);
              setConfirmOpen(true);
            }}
            className="h-8 gap-1.5 text-xs font-medium"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Restaurar Demo</span>
          </Button>

          <Link href="/planes">
            <Button
              type="button"
              size="sm"
              className="h-8 gap-1.5 text-xs font-semibold tactile-press"
            >
              <span>Elegir Plan Oficial</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleExitDemo}
            className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Salir</span>
          </Button>
        </div>
      </div>

      {/* Aviso No Invasivo e Inline de Caché Local (nunca cubre botones de formularios) */}
      {mounted && !cacheAccepted && (
        <div
          role="status"
          aria-label="Aviso de almacenamiento en caché local"
          className="bg-slate-900/95 text-slate-100 border-b border-slate-700/80 px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-3 text-xs"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-1.5 rounded-lg bg-white/10 text-amber-300 shrink-0">
              <HardDrive className="h-3.5 w-3.5" />
            </div>
            <p className="leading-snug text-slate-200">
              <strong className="text-white inline-flex items-center gap-1 mr-1.5">
                <Database className="h-3 w-3 text-amber-300" />
                Modo Evaluación en Caché Local:
              </strong>
              Ningún dato creado o editado aquí se envía a servidores externos; todo permanece temporalmente en su navegador.
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={handleAcceptCache}
            className="h-7 px-3 text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300 shrink-0 tactile-press"
          >
            Entendido
          </Button>
        </div>
      )}

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen} className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <RotateCcw className="h-4 w-4 text-[#4A607A]" />
            Restaurar Sesión de Prueba
          </DialogTitle>
          <DialogDescription>
            Esta acción limpiará los cambios realizados en tu navegador y restaurará los ejemplos base del rubro.
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-3 text-sm">
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 text-foreground text-xs space-y-1.5">
            <p className="font-semibold flex items-center gap-1.5">
              <ShieldAlert className="h-4 w-4 text-[#4A607A] shrink-0" />
              ¿Qué ocurrirá al confirmar?
            </p>
            <ul className="list-disc pl-4 space-y-1 text-muted-foreground">
              <li>Se restaurarán los proyectos y tarifas maestras originales de tu rubro en el navegador.</li>
              <li>Ningún servidor externo es afectado.</li>
            </ul>
          </div>
          {resetMessage && (
            <div className="rounded-xl border border-[#467366]/30 bg-[#467366]/10 p-3 text-[#2E5248] text-xs font-medium flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{resetMessage}</span>
            </div>
          )}
        </DialogBody>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => setConfirmOpen(false)}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            onClick={handleReset}
            className="font-semibold gap-1.5"
          >
            <RotateCcw className="h-4 w-4" />
            Sí, Restaurar Datos
          </Button>
        </DialogFooter>
      </Dialog>
    </>
  );
}

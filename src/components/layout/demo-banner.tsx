'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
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
  ChevronDown,
  Check,
} from 'lucide-react';
import { INDUSTRY_LIST } from '@/lib/industries';
import { DEFAULT_PLANS } from '@/lib/entitlements';
import { canCreateProject, countProjectsForQuota } from '@/lib/plan-guards';
import { createClient } from '@/lib/supabase/client';
import { useWorkspaceConfig } from '@/hooks/use-workspace-config';
import { formatCLP } from '@/lib/utils';
import { hardNavigate } from '@/lib/hard-navigation';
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
  onSignOut: _onSignOut,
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
  const [openMenu, setOpenMenu] = useState<'plan' | 'industry' | null>(null);
  const [tourStep1Active, setTourStep1Active] = useState(false);
  const bannerRef = useRef<HTMLDivElement>(null);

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

  // Escucha Paso 1 de Guía Demo para desplegar automáticamente la lista superior de Planes
  useEffect(() => {
    const onStep1 = (e: Event) => {
      const active = Boolean((e as CustomEvent<{ active?: boolean }>).detail?.active);
      setTourStep1Active(active);
      setOpenMenu(active ? 'plan' : null);
    };
    const onOutsideClick = (e: MouseEvent) => {
      if (bannerRef.current && !bannerRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    window.addEventListener('figura:demo-step1-active', onStep1);
    document.addEventListener('mousedown', onOutsideClick);
    return () => {
      window.removeEventListener('figura:demo-step1-active', onStep1);
      document.removeEventListener('mousedown', onOutsideClick);
    };
  }, []);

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
      hardNavigate('/dashboard');
    }, 450);
  };

  const handleExitDemo = async () => {
    disableLocalDemoMode();
    hardNavigate('/');
  };

  const demoPlans = planCatalog.filter((p) => (p.id as string) !== 'custom');
  const activePlanObj = demoPlans.find((p) => p.id === activeTier) || demoPlans[0];
  const activeIndustryKey = (entitlements.industryType || stats.industryType) as IndustryType;
  const activeIndustryObj =
    INDUSTRY_LIST.find((ind) => ind.id === activeIndustryKey) || INDUSTRY_LIST[0];

  return (
    <>
      <div
        ref={bannerRef}
        role="region"
        data-tour-id="demo-banner"
        aria-label="Barra de sesión de prueba en caché local"
        className={`relative bg-white/90 backdrop-blur-2xl text-foreground border-b border-slate-200/80 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 shadow-2xs ${
          tourStep1Active || openMenu ? 'z-[102]' : 'z-30'
        }`}
      >
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <Badge className="bg-[#467366]/15 text-[#2E5248] border border-[#467366]/30 font-semibold tracking-wide uppercase px-2.5 py-0.5 flex items-center gap-1.5">
            <FlaskConical className="h-3.5 w-3.5 text-[#467366]" />
            Modo Demo
          </Badge>

          {/* Selector desplegable de Plan en barra superior */}
          <div className="relative w-44 sm:w-52" data-tour-id="demo-plan-switcher">
            <select
              aria-label="Cambiar plan en modo demo"
              tabIndex={-1}
              value={activeTier}
              onChange={(e) => handlePlanChange(e.target.value as DemoPlanTier)}
              className="sr-only"
            >
              {demoPlans.map((p) => (
                <option key={p.id} value={p.id}>
                  Plan: {p.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              aria-expanded={openMenu === 'plan'}
              onClick={() => setOpenMenu((prev) => (prev === 'plan' ? null : 'plan'))}
              className={`flex h-8 w-full items-center justify-between rounded-md border px-3 text-xs font-medium transition-colors ${
                openMenu === 'plan'
                  ? 'border-[#0B0E15] bg-[#0B0E15] text-[#EDE0C8] shadow-sm'
                  : 'border-input bg-white/95 text-foreground hover:bg-slate-50'
              }`}
            >
              <span className="truncate">Plan: {activePlanObj?.name}</span>
              <ChevronDown className={`h-3.5 w-3.5 shrink-0 transition-transform ${openMenu === 'plan' ? 'rotate-180' : ''}`} />
            </button>
            {openMenu === 'plan' && (
              <div
                data-testid="demo-plan-dropdown"
                className="absolute left-0 top-full mt-1.5 w-64 rounded-xl border border-slate-200 bg-white p-1.5 shadow-2xl z-[105] space-y-1"
              >
                <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Elija Plan a Evaluar
                </div>
                {demoPlans.map((p) => {
                  const selected = p.id === activeTier;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        handlePlanChange(p.id as DemoPlanTier);
                        setOpenMenu(tourStep1Active ? 'industry' : null);
                      }}
                      className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                        selected
                          ? 'bg-[#0B0E15] text-[#EDE0C8] font-semibold'
                          : 'text-slate-800 hover:bg-slate-100'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        {selected && <Check className="h-3.5 w-3.5 shrink-0 text-[#D8C39E]" />}
                        <span className="truncate">{p.name}</span>
                      </span>
                      <span className={`tabular-nums text-[11px] ${selected ? 'text-[#D8C39E]' : 'text-slate-500'}`}>
                        {p.price_clp === 0 ? '$0' : formatCLP(p.price_clp)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Selector desplegable de Rubro en barra superior */}
          <div className="relative w-48 sm:w-56" data-tour-id="demo-industry-switcher">
            <select
              aria-label="Cambiar rubro en modo demo"
              tabIndex={-1}
              value={activeIndustryKey}
              onChange={(e) => handleIndustryChange(e.target.value as IndustryType)}
              className="sr-only"
            >
              {INDUSTRY_LIST.map((ind) => (
                <option key={ind.id} value={ind.id}>
                  Rubro: {ind.shortName}
                </option>
              ))}
            </select>
            <button
              type="button"
              aria-expanded={openMenu === 'industry'}
              onClick={() => setOpenMenu((prev) => (prev === 'industry' ? null : 'industry'))}
              className={`flex h-8 w-full items-center justify-between rounded-md border px-3 text-xs font-medium transition-colors ${
                openMenu === 'industry'
                  ? 'border-[#0B0E15] bg-[#0B0E15] text-[#EDE0C8] shadow-sm'
                  : 'border-input bg-white/95 text-foreground hover:bg-slate-50'
              }`}
            >
              <span className="truncate">Rubro: {activeIndustryObj?.shortName}</span>
              <ChevronDown className={`h-3.5 w-3.5 shrink-0 transition-transform ${openMenu === 'industry' ? 'rotate-180' : ''}`} />
            </button>
            {openMenu === 'industry' && (
              <div
                data-testid="demo-industry-dropdown"
                className="absolute left-0 top-full mt-1.5 w-72 max-h-72 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-2xl z-[105] space-y-0.5"
              >
                <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Elija Rubro en Chile
                </div>
                {INDUSTRY_LIST.map((ind) => {
                  const selected = ind.id === activeIndustryKey;
                  return (
                    <button
                      key={ind.id}
                      type="button"
                      onClick={() => {
                        handleIndustryChange(ind.id as IndustryType);
                        setOpenMenu(null);
                      }}
                      className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                        selected
                          ? 'bg-[#0B0E15] text-[#EDE0C8] font-semibold'
                          : 'text-slate-800 hover:bg-slate-100'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        {selected && <Check className="h-3.5 w-3.5 shrink-0 text-[#D8C39E]" />}
                        <span className="truncate">{ind.shortName}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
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

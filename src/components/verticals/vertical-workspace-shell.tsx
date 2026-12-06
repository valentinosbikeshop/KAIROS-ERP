'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  CheckCircle2,
  Cloud,
  HardDrive,
  Loader2,
  RotateCcw,
  Save,
  ArrowRight,
  FilePlus2,
} from 'lucide-react';
import { useWorkspaceConfig } from '@/hooks/use-workspace-config';
import {
  getVerticalModuleIcon,
  getVerticalModuleMeta,
  type ConstruccionWorkspaceState,
  type CateringWorkspaceState,
  type ConsultoriaWorkspaceState,
  type EventosWorkspaceState,
  type FeriasWorkspaceState,
  type HvacWorkspaceState,
  type MaestranzaWorkspaceState,
  type MarketingWorkspaceState,
  type TurismoWorkspaceState,
} from '@/lib/vertical-modules';
import { useVerticalWorkspace } from '@/components/verticals/use-vertical-workspace';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
const EventosBanqueteriaModule = dynamic(
  () => import('@/components/verticals/modules/eventos-banqueteria-module').then((m) => m.EventosBanqueteriaModule),
  { ssr: false }
);
const MarketingAudiovisualModule = dynamic(
  () => import('@/components/verticals/modules/marketing-audiovisual-module').then((m) => m.MarketingAudiovisualModule),
  { ssr: false }
);
const ConstruccionEdpModule = dynamic(
  () => import('@/components/verticals/modules/construccion-edp-module').then((m) => m.ConstruccionEdpModule),
  { ssr: false }
);
const CateringEscandalloModule = dynamic(
  () => import('@/components/verticals/modules/catering-escandallo-module').then((m) => m.CateringEscandalloModule),
  { ssr: false }
);
const FeriasStandModule = dynamic(
  () => import('@/components/verticals/modules/ferias-stand-module').then((m) => m.FeriasStandModule),
  { ssr: false }
);
const MaestranzaTallerModule = dynamic(
  () => import('@/components/verticals/modules/maestranza-taller-module').then((m) => m.MaestranzaTallerModule),
  { ssr: false }
);
const IngenieriaHvacModule = dynamic(
  () => import('@/components/verticals/modules/ingenieria-hvac-module').then((m) => m.IngenieriaHvacModule),
  { ssr: false }
);
const ConsultoriaHorasUfModule = dynamic(
  () => import('@/components/verticals/modules/consultoria-horas-uf-module').then((m) => m.ConsultoriaHorasUfModule),
  { ssr: false }
);
const TurismoRoomingModule = dynamic(
  () => import('@/components/verticals/modules/turismo-rooming-module').then((m) => m.TurismoRoomingModule),
  { ssr: false }
);
import type { IndustryType } from '@/types/database';

function ActiveIndustryWorkspace({
  industryType,
  isDemo,
}: {
  industryType: IndustryType;
  isDemo: boolean;
}) {
  const { organization, terms, industry, dailyFx } = useWorkspaceConfig();
  const [confirmReset, setConfirmReset] = useState(false);
  const [manualSavedToast, setManualSavedToast] = useState(false);

  const meta = getVerticalModuleMeta(industryType);
  const Icon = getVerticalModuleIcon(industryType);

  const { state, syncStatus, updateState, saveNow, resetToDefaults } =
    useVerticalWorkspace({
      industryType,
      isDemo,
      organization,
    });

  const handleSaveClick = async () => {
    await saveNow();
    setManualSavedToast(true);
    setTimeout(() => setManualSavedToast(false), 2400);
  };

  const handleConfirmReset = async () => {
    await resetToDefaults();
    setConfirmReset(false);
  };

  return (
    <div className="p-2 sm:p-4 space-y-6 max-w-7xl mx-auto">
      {/* Cabecera Ejecutiva Especialista */}
      <div
        data-tour-id="especialidad-header"
        className="glass-luxury hairline-shimmer rounded-3xl p-5 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
      >
        <div className="space-y-2 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className={meta.accentBadgeClass}>
              <Icon className="h-3.5 w-3.5 mr-1.5" />
              Módulo Especialista · {industry.shortName}
            </Badge>
            {meta.featurePills.map((pill) => (
              <Badge
                key={pill}
                variant="outline"
                className="text-[10px] bg-white/80 border-slate-200/90 text-slate-700"
              >
                {pill}
              </Badge>
            ))}
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            {meta.navLabel}
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            {meta.tagline}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Badge
            variant="outline"
            className="h-8 px-2.5 gap-1.5 text-[11px] bg-white/85 border-slate-200/90 text-muted-foreground"
          >
            {syncStatus === 'saving' ? (
              <>
                <Loader2 className="h-3 w-3 animate-spin text-[#1261E0]" />
                Sincronizando...
              </>
            ) : isDemo || syncStatus === 'local_only' ? (
              <>
                <HardDrive className="h-3 w-3 text-[#0D8A72]" />
                {isDemo ? 'Guardado en Sandbox' : 'Respaldo Local Activo'}
              </>
            ) : (
              <>
                <Cloud className="h-3 w-3 text-[#0D8A72]" />
                Sincronizado en Cuenta
              </>
            )}
          </Badge>

          {confirmReset ? (
            <div className="flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1">
              <span className="text-[11px] font-medium text-rose-800">¿Restaurar base?</span>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={handleConfirmReset}
                className="h-6 px-2 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
              >
                Confirmar
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setConfirmReset(false)}
                className="h-6 px-2 text-[11px] text-slate-600"
              >
                Cancelar
              </Button>
            </div>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setConfirmReset(true)}
              className="h-8 text-xs gap-1.5 bg-white/85"
              title="Restaurar parámetros base del rubro"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restaurar Base
            </Button>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleSaveClick}
            className="h-8 text-xs gap-1.5 bg-white font-semibold"
          >
            {manualSavedToast ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 text-[#0D8A72]" />
                Guardado
              </>
            ) : (
              <>
                <Save className="h-3.5 w-3.5" />
                Guardar
              </>
            )}
          </Button>

          <Button
            type="button"
            size="sm"
            data-testid="jump-to-quote-push-btn"
            onClick={() => {
              document
                .getElementById('quote-push-panel')
                ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
            className="h-8 text-xs gap-1.5 font-semibold bg-[#0F172A] hover:bg-[#1E293B] text-[#EDE0C8] tactile-press"
          >
            <FilePlus2 className="h-3.5 w-3.5 text-[#D8C39E]" />
            Llevar Cálculo a Cotización
          </Button>

          <Link href="/events">
            <Button size="sm" variant="ghost" className="h-8 text-xs gap-1 text-[#0F4FB8]">
              Ir a {terms.projectPlural}
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>
      </div>

      {/* Renderizador específico por industria */}
      {industryType === 'eventos_banqueteria' && (
        <EventosBanqueteriaModule
          state={state as EventosWorkspaceState}
          onChange={updateState as any}
        />
      )}
      {industryType === 'marketing_audiovisual' && (
        <MarketingAudiovisualModule
          state={state as MarketingWorkspaceState}
          onChange={updateState as any}
        />
      )}
      {industryType === 'construccion_arquitectura' && (
        <ConstruccionEdpModule
          state={state as ConstruccionWorkspaceState}
          ufRateClp={dailyFx.ufClp}
          onChange={updateState as any}
        />
      )}
      {industryType === 'catering_foodservice' && (
        <CateringEscandalloModule
          state={state as CateringWorkspaceState}
          onChange={updateState as any}
        />
      )}
      {industryType === 'ferias_stands_b2b' && (
        <FeriasStandModule
          state={state as FeriasWorkspaceState}
          onChange={updateState as any}
        />
      )}
      {industryType === 'maestranza_muebles' && (
        <MaestranzaTallerModule
          state={state as MaestranzaWorkspaceState}
          onChange={updateState as any}
        />
      )}
      {industryType === 'ingenieria_hvac' && (
        <IngenieriaHvacModule
          state={state as HvacWorkspaceState}
          onChange={updateState as any}
        />
      )}
      {industryType === 'consultoria_juridico' && (
        <ConsultoriaHorasUfModule
          state={state as ConsultoriaWorkspaceState}
          ufRateClp={dailyFx.ufClp}
          onChange={updateState as any}
        />
      )}
      {industryType === 'turismo_mice' && (
        <TurismoRoomingModule
          state={state as TurismoWorkspaceState}
          usdRateClp={dailyFx.usdClp}
          onChange={updateState as any}
        />
      )}
    </div>
  );
}

export function VerticalWorkspaceShell() {
  const { loading, isDemo, isDuoExempt, entitlements } = useWorkspaceConfig();

  if (loading) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const activeIndustry: IndustryType = isDuoExempt
    ? 'eventos_banqueteria'
    : entitlements.industryType || 'eventos_banqueteria';

  return (
    <ActiveIndustryWorkspace
      key={`${isDemo ? 'demo' : 'org'}:${activeIndustry}`}
      industryType={activeIndustry}
      isDemo={isDemo}
    />
  );
}

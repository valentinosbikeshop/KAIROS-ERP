'use client';

import { useMemo } from 'react';
import {
  Plane,
  BedDouble,
  Globe,
  TrendingUp,
} from 'lucide-react';
import { honorariosGrossUp, netFromGross } from '@/lib/finance-core';
import { formatCLP, formatCurrencyAmount, cn } from '@/lib/utils';
import {
  computeGainForTargetMargin,
  type CalculatedQuoteLineItem,
  type TurismoWorkspaceState,
} from '@/lib/vertical-modules';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ChileanNumberInput } from '@/components/ui/chilean-number-input';
import { QuotePushPanel } from '@/components/verticals/quote-push-panel';

interface Props {
  state: TurismoWorkspaceState;
  usdRateClp: number;
  onChange: (
    updater:
      | Partial<TurismoWorkspaceState>
      | ((prev: TurismoWorkspaceState) => TurismoWorkspaceState)
  ) => void;
}

export function TurismoRoomingModule({ state, usdRateClp, onChange }: Props) {
  const safeUsd = usdRateClp > 100 ? usdRateClp : 960;

  const calc = useMemo(() => {
    const noches = Math.max(1, Math.round(state.noches || 1));
    const sgl = Math.max(0, Math.round(state.habSingle || 0));
    const dbl = Math.max(0, Math.round(state.habDouble || 0));
    const tpl = Math.max(0, Math.round(state.habTriple || 0));
    const tcLiberados = Math.max(0, Math.round(state.tourLeadersLiberados || 0));

    const paxPagados = Math.max(1, sgl * 1 + dbl * 2 + tpl * 3);
    const paxTotalesViajando = paxPagados + tcLiberados;
    const totalHabitaciones = sgl + dbl + tpl + tcLiberados;

    const isExportUsd = state.regimenTributarioSimulado === 'exportacion_exenta_usd';

    // Costos hotelería (incluyendo habitaciones Single de Tour Leaders liberados absorbidas por el grupo)
    const costoHotelPagadosFactura =
      noches *
      (sgl * Math.max(0, state.tarifaNocheSingleFactura || 0) +
        dbl * Math.max(0, state.tarifaNocheDoubleFactura || 0) +
        tpl * Math.max(0, state.tarifaNocheTripleFactura || 0));

    const costoTcLiberadosFactura =
      tcLiberados *
      (noches * Math.max(0, state.tarifaNocheSingleFactura || 0) +
        Math.max(0, state.costoExperienciaPorPaxFactura || 0));

    const costoHotelMasTcFactura = costoHotelPagadosFactura + costoTcLiberadosFactura;
    const costoHotelMasTcNeto = netFromGross(costoHotelMasTcFactura);

    // Suplemento Single comercial por pasajero vs base Doble
    const costoNocheSglNeto = netFromGross(state.tarifaNocheSingleFactura || 0);
    const costoNocheDblPorPaxNeto = netFromGross(state.tarifaNocheDoubleFactura || 0) / 2;
    const diffCostoSglTotal = Math.max(0, (costoNocheSglNeto - costoNocheDblPorPaxNeto) * noches);
    const suplementoSingleVentaNeto =
      diffCostoSglTotal + computeGainForTargetMargin(diffCostoSglTotal, state.margenObjetivoPct);

    const guiaGross = honorariosGrossUp(state.costoGuiasBilinguesLiquido || 0);
    const transporteNeto = netFromGross(state.costoTransporteGrupalFactura || 0);
    const experienciasTotalFactura =
      paxPagados * Math.max(0, state.costoExperienciaPorPaxFactura || 0);
    const experienciasNeto = netFromGross(experienciasTotalFactura);

    const costoGrupoNetoTotal =
      costoHotelMasTcNeto + transporteNeto + guiaGross.bruto + experienciasNeto;
    const gananciaGrupoTotal = computeGainForTargetMargin(
      costoGrupoNetoTotal,
      state.margenObjetivoPct
    );
    const ventaGrupoNetaClp = costoGrupoNetoTotal + gananciaGrupoTotal;

    // Comparativa Nacional Afecto (19% IVA) vs Factura Exportación Exenta Art. 12 Letra E N°17 (0% IVA en USD)
    const ivaNacionalSimuladoClp = Math.round(ventaGrupoNetaClp * 0.19);
    const totalNacionalConIvaClp = ventaGrupoNetaClp + ivaNacionalSimuladoClp;
    const tarifaPorPaxPagadoActivaClp = Math.round(
      (isExportUsd ? ventaGrupoNetaClp : totalNacionalConIvaClp) / paxPagados
    );
    const utilidadPorPaxPagadoClp = Math.round(gananciaGrupoTotal / paxPagados);

    const items: CalculatedQuoteLineItem[] = [
      {
        key: 'tu-rooming-hotel',
        servicio: `Alojamiento Rooming (${sgl} SGL, ${dbl} DBL, ${tpl} TPL + ${tcLiberados} TC Lib. · ${noches} noches)`,
        detalle: `${paxPagados} PAX pagados (${totalHabitaciones} hab./noche) · Suplemento SGL ${formatCLP(suplementoSingleVentaNeto)} neto`,
        tipo_evento: 'Hotelería',
        cantidad: 1,
        costoUnit: costoHotelMasTcFactura,
        gananciaUnit: computeGainForTargetMargin(costoHotelMasTcNeto, state.margenObjetivoPct),
        tipo_doc_costo: 'factura',
        es_exento: isExportUsd,
      },
      {
        key: 'tu-experiencias-pax',
        servicio: `Experiencias, Entradas & Gastronomía Destino (${paxPagados} PAX pagados)`,
        detalle: isExportUsd
          ? 'Régimen Factura Exportación Exenta Art. 12 E N°17 (Turistas extranjeros USD)'
          : 'Programa receptivo nacional afecto a IVA',
        tipo_evento: 'Experiencias & Tours',
        cantidad: paxPagados,
        costoUnit: state.costoExperienciaPorPaxFactura || 0,
        gananciaUnit: computeGainForTargetMargin(
          netFromGross(state.costoExperienciaPorPaxFactura || 0),
          state.margenObjetivoPct
        ),
        tipo_doc_costo: 'factura',
        es_exento: isExportUsd,
      },
      {
        key: 'tu-transporte-grupal',
        servicio: `Transporte Privado Grupo (${paxTotalesViajando} asientos requeridos)`,
        detalle: `Prorrateado entre ${paxPagados} pasajeros pagados`,
        tipo_evento: 'Traslados & Vans',
        cantidad: 1,
        costoUnit: state.costoTransporteGrupalFactura || 0,
        gananciaUnit: computeGainForTargetMargin(transporteNeto, state.margenObjetivoPct),
        tipo_doc_costo: 'factura',
        es_exento: isExportUsd,
      },
      {
        key: 'tu-guias-sernatur',
        servicio: 'Staff Guías Bilingües Sernatur & Coordinación en Ruta',
        detalle: `Líquido ${formatCLP(state.costoGuiasBilinguesLiquido)} + retención SII 15,25% (${formatCLP(guiaGross.retencion)})`,
        tipo_evento: 'Guías Bilingües',
        cantidad: 1,
        costoUnit: guiaGross.bruto,
        gananciaUnit: computeGainForTargetMargin(guiaGross.bruto, state.margenObjetivoPct),
        tipo_doc_costo: 'boleta',
        es_exento: isExportUsd,
      },
    ];

    return {
      paxPagados,
      paxTotalesViajando,
      totalHabitaciones,
      suplementoSingleVentaNeto,
      ventaGrupoNetaClp,
      ivaNacionalSimuladoClp,
      totalNacionalConIvaClp,
      tarifaPorPaxPagadoActivaClp,
      utilidadPorPaxPagadoClp,
      isExportUsd,
      items,
    };
  }, [state]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="glass-card">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Pasajeros &amp; Rooming</span>
              <BedDouble className="h-4 w-4 text-[#1261E0]" />
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums">
              {calc.paxPagados} PAX + {state.tourLeadersLiberados} TC
            </div>
            <p className="text-[11px] text-muted-foreground">
              {calc.totalHabitaciones} hab./noche · Supl. SGL {formatCLP(calc.suplementoSingleVentaNeto)}
            </p>
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Tarifa Final / PAX Pagado</span>
              <Plane className="h-4 w-4 text-[#0284C7]" />
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums">
              {formatCLP(calc.tarifaPorPaxPagadoActivaClp)}
            </div>
            <p className="text-[11px] text-muted-foreground font-mono">
              Eq. {formatCurrencyAmount(calc.tarifaPorPaxPagadoActivaClp, 'USD', safeUsd)} / PAX
            </p>
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Diferencial Exportación Art. 12E</span>
              <Globe className="h-4 w-4 text-indigo-600" />
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-indigo-700">
              {formatCLP(calc.ivaNacionalSimuladoClp)}
            </div>
            <p className="text-[11px] text-muted-foreground">
              {calc.isExportUsd ? 'Exento 0% IVA activo (USD)' : '19% IVA Nacional aplicado'}
            </p>
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Utilidad Neta / PAX</span>
              <TrendingUp className="h-4 w-4 text-[#0D8A72]" />
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-[#0D8A72]">
              {formatCLP(calc.utilidadPorPaxPagadoClp)}
            </div>
            <p className="text-[11px] text-muted-foreground">
              Absorbiendo {state.tourLeadersLiberados} Tour Leader liberado(s)
            </p>
          </CardContent>
        </Card>
      </div>

      <Card className="glass-card" data-tour-id="especialidad-workspace">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">
                Matriz Rooming SGL/DBL/TPL, TC Liberados &amp; Simulador Tributario MICE
              </CardTitle>
              <CardDescription className="text-xs">
                Prorratea automáticamente costos fijos grupales y Tour Leaders entre pasajeros pagados (USD ref: {formatCLP(safeUsd)}).
              </CardDescription>
            </div>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200/80 text-xs">
              <button
                type="button"
                onClick={() => onChange({ regimenTributarioSimulado: 'nacional_afecto' })}
                className={cn(
                  'px-2.5 py-1 rounded-lg font-medium transition-all',
                  !calc.isExportUsd
                    ? 'bg-white shadow-2xs text-foreground font-semibold'
                    : 'text-muted-foreground'
                )}
              >
                Nacional (IVA 19%)
              </button>
              <button
                type="button"
                onClick={() => onChange({ regimenTributarioSimulado: 'exportacion_exenta_usd' })}
                className={cn(
                  'px-2.5 py-1 rounded-lg font-medium transition-all',
                  calc.isExportUsd
                    ? 'bg-white shadow-2xs text-indigo-700 font-semibold'
                    : 'text-muted-foreground'
                )}
              >
                Exportación Exenta USD
              </button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="sm:col-span-2 space-y-1">
              <Label className="text-xs">Nombre del Grupo / Programa MICE</Label>
              <Input
                value={state.nombreGrupo}
                onChange={(e) => onChange({ nombreGrupo: e.target.value })}
                className="h-9 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Noches Hotelería</Label>
              <ChileanNumberInput
                value={state.noches}
                min={1}
                max={60}
                onValueChange={(v) => onChange({ noches: v ?? 1 })}
                className="h-9 font-mono text-xs font-semibold"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Margen DMC Meta (%)</Label>
              <ChileanNumberInput
                value={state.margenObjetivoPct}
                min={5}
                max={75}
                decimals={1}
                onValueChange={(v) => onChange({ margenObjetivoPct: v ?? 28 })}
                className="h-9 font-mono text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl border border-slate-200/85 bg-white/90 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold">Hab. Single (1 PAX)</Label>
                <Badge variant="outline" className="text-[10px]">SGL</Badge>
              </div>
              <ChileanNumberInput
                value={state.habSingle}
                min={0}
                onValueChange={(v) => onChange({ habSingle: v ?? 0 })}
                className="h-8 font-mono text-xs"
              />
              <div className="space-y-1">
                <span className="text-[10px] text-muted-foreground">Tarifa noche c/IVA</span>
                <ChileanNumberInput
                  value={state.tarifaNocheSingleFactura}
                  min={0}
                  onValueChange={(v) => onChange({ tarifaNocheSingleFactura: v ?? 0 })}
                  className="h-8 font-mono text-xs"
                />
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/85 bg-white/90 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold">Hab. Doble (2 PAX)</Label>
                <Badge variant="outline" className="text-[10px]">DBL</Badge>
              </div>
              <ChileanNumberInput
                value={state.habDouble}
                min={0}
                onValueChange={(v) => onChange({ habDouble: v ?? 0 })}
                className="h-8 font-mono text-xs"
              />
              <div className="space-y-1">
                <span className="text-[10px] text-muted-foreground">Tarifa hab./noche c/IVA</span>
                <ChileanNumberInput
                  value={state.tarifaNocheDoubleFactura}
                  min={0}
                  onValueChange={(v) => onChange({ tarifaNocheDoubleFactura: v ?? 0 })}
                  className="h-8 font-mono text-xs"
                />
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/85 bg-white/90 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold">Hab. Triple (3 PAX)</Label>
                <Badge variant="outline" className="text-[10px]">TPL</Badge>
              </div>
              <ChileanNumberInput
                value={state.habTriple}
                min={0}
                onValueChange={(v) => onChange({ habTriple: v ?? 0 })}
                className="h-8 font-mono text-xs"
              />
              <div className="space-y-1">
                <span className="text-[10px] text-muted-foreground">Tarifa hab./noche c/IVA</span>
                <ChileanNumberInput
                  value={state.tarifaNocheTripleFactura}
                  min={0}
                  onValueChange={(v) => onChange({ tarifaNocheTripleFactura: v ?? 0 })}
                  className="h-8 font-mono text-xs"
                />
              </div>
            </div>

            <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/30 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold text-indigo-900">TC Liberados</Label>
                <Badge variant="outline" className="text-[10px] border-indigo-300 text-indigo-700">
                  Free
                </Badge>
              </div>
              <ChileanNumberInput
                value={state.tourLeadersLiberados}
                min={0}
                max={20}
                onValueChange={(v) => onChange({ tourLeadersLiberados: v ?? 0 })}
                className="h-8 font-mono text-xs bg-white"
              />
              <p className="text-[10px] text-muted-foreground leading-snug pt-1">
                Aloja en SGL y prorratea su costo automáticamente entre los {calc.paxPagados} PAX pagados.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-200/75">
            <div className="space-y-1">
              <Label className="text-xs">Transporte Privado Total Grupo (Factura c/IVA)</Label>
              <ChileanNumberInput
                value={state.costoTransporteGrupalFactura}
                min={0}
                onValueChange={(v) => onChange({ costoTransporteGrupalFactura: v ?? 0 })}
                className="h-8 font-mono text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Guías Bilingües Sernatur (Líquido Boleta 15,25%)</Label>
              <ChileanNumberInput
                value={state.costoGuiasBilinguesLiquido}
                min={0}
                onValueChange={(v) => onChange({ costoGuiasBilinguesLiquido: v ?? 0 })}
                className="h-8 font-mono text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Tours, Viñas &amp; Comidas por PAX (Factura c/IVA)</Label>
              <ChileanNumberInput
                value={state.costoExperienciaPorPaxFactura}
                min={0}
                onValueChange={(v) => onChange({ costoExperienciaPorPaxFactura: v ?? 0 })}
                className="h-8 font-mono text-xs"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <QuotePushPanel
        defaultProjectTitle={`${state.nombreGrupo} (${calc.paxPagados} PAX)`}
        summaryDescription={`Rooming ${calc.paxPagados} PAX pagados + ${state.tourLeadersLiberados} TC (${state.noches} noches) · Régimen ${calc.isExportUsd ? 'Factura Exportación Exenta USD' : 'Nacional Afecto 19%'}.`}
        items={calc.items}
        overrideTaxRegime={calc.isExportUsd ? 'exportacion_turismo' : undefined}
      />
    </div>
  );
}

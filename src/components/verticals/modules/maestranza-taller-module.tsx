'use client';

import { useMemo } from 'react';
import {
  Wrench,
  Layers,
  Clock,
  CheckCircle2,
  Plus,
  Trash2,
} from 'lucide-react';
import { honorariosGrossUp, netFromGross } from '@/lib/finance-core';
import { formatCLP, cn } from '@/lib/utils';
import {
  computeGainForTargetMargin,
  type CalculatedQuoteLineItem,
  type MaestranzaWorkspaceState,
  type OtProductionStage,
} from '@/lib/vertical-modules';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ChileanNumberInput } from '@/components/ui/chilean-number-input';
import { QuotePushPanel } from '@/components/verticals/quote-push-panel';

interface Props {
  state: MaestranzaWorkspaceState;
  onChange: (
    updater:
      | Partial<MaestranzaWorkspaceState>
      | ((prev: MaestranzaWorkspaceState) => MaestranzaWorkspaceState)
  ) => void;
}

const OT_STAGES: Array<{ id: OtProductionStage; label: string }> = [
  { id: 'diseno', label: '1. Diseño & Despiece' },
  { id: 'corte', label: '2. Corte & Plegado' },
  { id: 'armado', label: '3. Soldadura / Armado' },
  { id: 'pintura', label: '4. Pintura Horno / Laca' },
  { id: 'despacho', label: '5. Despacho & Montaje' },
];

export function MaestranzaTallerModule({ state, onChange }: Props) {
  const calc = useMemo(() => {
    const unidades = Math.max(1, Math.round(state.unidadesFabricar || 1));
    let costoMaterialesFacturaTotal = 0;
    let totalPlanchas = 0;
    let totalPerfiles6m = 0;
    let sumaAprovechamiento = 0;

    const bomRows = state.materiales.map((mat) => {
      const despunte = Math.min(45, Math.max(0, mat.despuntePct || 0));
      const factorUtil = Math.max(0.4, 1 - despunte / 100);
      const formatoBase =
        mat.tipo === 'perfil_6m' ? 6 : Math.max(0.5, mat.areaPlanchaM2 || 4.575);
      const consumoUnit = Math.max(0, mat.consumoNeto || 0);
      const consumoTotal = consumoUnit * unidades;

      const unidadesRequeridas =
        consumoTotal > 0 ? Math.ceil(consumoTotal / (formatoBase * factorUtil)) : 0;
      const capacidadComprada = unidadesRequeridas * formatoBase;
      const aprovechamientoPct =
        capacidadComprada > 0 ? Math.min(100, (consumoTotal / capacidadComprada) * 100) : 0;

      const subtotalFactura = unidadesRequeridas * Math.max(0, mat.costoUnidadFactura || 0);
      costoMaterialesFacturaTotal += subtotalFactura;
      if (mat.tipo === 'plancha') totalPlanchas += unidadesRequeridas;
      else totalPerfiles6m += unidadesRequeridas;
      sumaAprovechamiento += aprovechamientoPct;

      return {
        ...mat,
        unidadesRequeridas,
        aprovechamientoPct,
        subtotalFactura,
      };
    });

    const aprovechamientoPromedioPct =
      bomRows.length > 0 ? sumaAprovechamiento / bomRows.length : 0;

    const consumiblesFactura = Math.round(
      costoMaterialesFacturaTotal * (Math.max(0, state.porcentajeConsumiblesPct || 0) / 100)
    );
    const superficiePinturaTotal =
      Math.round(Math.max(0, state.superficiePinturaHornoM2 || 0) * unidades * 10) / 10;
    const pinturaFacturaTotal = Math.round(
      superficiePinturaTotal * Math.max(0, state.costoPinturaM2Factura || 0)
    );

    const hhTallerGrossUnit = honorariosGrossUp(state.tarifaHoraTallerLiquida || 0).bruto;
    const hhTerrenoGrossUnit = honorariosGrossUp(state.tarifaHoraTerrenoLiquida || 0).bruto;

    const hrsTaller = Math.max(0, Math.round((state.horasTallerMaestro || 0) * unidades));
    const hrsTerreno = Math.max(0, Math.round((state.horasInstalacionTerreno || 0) * unidades));

    const items: CalculatedQuoteLineItem[] = bomRows
      .filter((r) => r.unidadesRequeridas > 0)
      .map((r) => ({
        key: `ma-bom-${r.id}`,
        servicio: `${state.codigoOt}: ${r.material}`,
        detalle: `${r.unidadesRequeridas} ${r.tipo === 'plancha' ? 'planchas' : 'tiras 6m'} (${unidades} unid. · despunte ${r.despuntePct}% · aprov. ${r.aprovechamientoPct.toFixed(0)}%)`,
        tipo_evento: r.tipo === 'plancha' ? 'Tableros & Madera' : 'Acero & Perfiles',
        cantidad: r.unidadesRequeridas,
        costoUnit: r.costoUnidadFactura,
        gananciaUnit: computeGainForTargetMargin(
          netFromGross(r.costoUnidadFactura),
          state.margenObjetivoPct
        ),
        tipo_doc_costo: 'factura',
      }));

    if (consumiblesFactura + pinturaFacturaTotal > 0) {
      const totalAcabadosFactura = consumiblesFactura + pinturaFacturaTotal;
      items.push({
        key: 'ma-consumibles-pintura',
        servicio: `${state.codigoOt}: Pintura Electrostática (${superficiePinturaTotal} m²) & Consumibles Taller`,
        detalle: `Incluye ${state.porcentajeConsumiblesPct}% discos/aporte MIG/quincallería + acabado horno (${unidades} unid.)`,
        tipo_evento: 'Consumibles Taller',
        cantidad: 1,
        costoUnit: totalAcabadosFactura,
        gananciaUnit: computeGainForTargetMargin(
          netFromGross(totalAcabadosFactura),
          state.margenObjetivoPct
        ),
        tipo_doc_costo: 'factura',
      });
    }

    if (hrsTaller > 0) {
      items.push({
        key: 'ma-hh-taller',
        servicio: `${state.codigoOt}: Horas Maestro Planta (${hrsTaller} HH fabricación)`,
        detalle: `Corte, soldadura y armado en banco para ${unidades} unid. (gross-up SII 15,25%)`,
        tipo_evento: 'Horas Maestro',
        cantidad: hrsTaller,
        costoUnit: hhTallerGrossUnit,
        gananciaUnit: computeGainForTargetMargin(hhTallerGrossUnit, state.margenObjetivoPct),
        tipo_doc_costo: 'boleta',
      });
    }

    if (hrsTerreno > 0) {
      items.push({
        key: 'ma-hh-terreno',
        servicio: `${state.codigoOt}: Cuadrilla Despacho e Instalación en Terreno (${hrsTerreno} HH)`,
        detalle: `Montaje y nivelación para ${unidades} unid. (${state.notasPlanta.slice(0, 80)})`,
        tipo_evento: 'Despacho & Instalación',
        cantidad: hrsTerreno,
        costoUnit: hhTerrenoGrossUnit,
        gananciaUnit: computeGainForTargetMargin(hhTerrenoGrossUnit, state.margenObjetivoPct),
        tipo_doc_costo: 'boleta',
      });
    }

    const utilidadTotalOt = items.reduce((s, i) => s + i.gananciaUnit * i.cantidad, 0);

    return {
      unidades,
      bomRows,
      totalPlanchas,
      totalPerfiles6m,
      aprovechamientoPromedioPct,
      consumiblesFactura,
      hrsTaller,
      hrsTerreno,
      hrsTotales: hrsTaller + hrsTerreno,
      utilidadTotalOt,
      items,
    };
  }, [state]);

  const activeStageIndex = OT_STAGES.findIndex((s) => s.id === state.etapaActual);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="glass-card">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Planchas &amp; Perfiles 6m</span>
              <Layers className="h-4 w-4 text-slate-700" />
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums">
              {calc.totalPlanchas} pl. · {calc.totalPerfiles6m} tir.
            </div>
            <p className="text-[11px] text-muted-foreground">
              Consumibles ({state.porcentajeConsumiblesPct}%): {formatCLP(calc.consumiblesFactura)}
            </p>
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Aprovechamiento Material</span>
              <Wrench className="h-4 w-4 text-[#1261E0]" />
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums">
              {calc.aprovechamientoPromedioPct.toFixed(1)}%
            </div>
            <p className="text-[11px] text-muted-foreground">
              Rendimiento neto descontando despuntes de sierra
            </p>
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Carga HH Planta + Terreno</span>
              <Clock className="h-4 w-4 text-[#0284C7]" />
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums">
              {calc.hrsTotales} HH
            </div>
            <p className="text-[11px] text-muted-foreground">
              {calc.hrsTaller}h taller + {calc.hrsTerreno}h montaje · {calc.unidades} unid.
            </p>
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Utilidad Neta {state.codigoOt}</span>
              <CheckCircle2 className="h-4 w-4 text-[#0D8A72]" />
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-[#0D8A72]">
              {formatCLP(calc.utilidadTotalOt)}
            </div>
            <p className="text-[11px] text-muted-foreground">
              Lote de {state.unidadesFabricar} unidades · Meta {state.margenObjetivoPct}%
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-6" data-tour-id="especialidad-workspace">
        {/* Kanban / Stepper de 5 Estaciones OT */}
        <Card className="glass-card">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">
                  Trazabilidad de Planta — {state.codigoOt}
                </CardTitle>
                <CardDescription className="text-xs">
                  Seleccione la estación activa de la Orden de Trabajo para sincronizar estado de taller y despacho.
                </CardDescription>
              </div>
              <Badge variant="outline" className="font-mono text-xs">
                Estación {activeStageIndex + 1} de {OT_STAGES.length}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {OT_STAGES.map((st, idx) => {
                const isCurrent = st.id === state.etapaActual;
                const isCompleted = idx < activeStageIndex;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => onChange({ etapaActual: st.id })}
                    className={cn(
                      'rounded-xl border px-3 py-2.5 text-left text-xs transition-all',
                      isCurrent
                        ? 'border-[#1261E0] bg-[#1261E0]/10 text-[#0F4FB8] font-bold shadow-2xs'
                        : isCompleted
                        ? 'border-[#0D8A72]/35 bg-[#0D8A72]/[0.06] text-[#0A6C59] font-medium'
                        : 'border-slate-200 bg-white/80 text-muted-foreground hover:text-foreground'
                    )}
                  >
                    {st.label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
              <div className="space-y-1">
                <Label className="text-xs">Código OT</Label>
                <Input
                  value={state.codigoOt}
                  onChange={(e) => onChange({ codigoOt: e.target.value })}
                  className="h-9 font-mono text-xs font-semibold"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Unidades a Fabricar</Label>
                <ChileanNumberInput
                  value={state.unidadesFabricar}
                  min={1}
                  max={1000}
                  onValueChange={(v) => onChange({ unidadesFabricar: v ?? 1 })}
                  className="h-9 font-mono text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">% Consumibles Taller</Label>
                <ChileanNumberInput
                  value={state.porcentajeConsumiblesPct}
                  min={0}
                  max={30}
                  decimals={1}
                  onValueChange={(v) => onChange({ porcentajeConsumiblesPct: v ?? 8 })}
                  className="h-9 font-mono text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Margen Comercial OT (%)</Label>
                <ChileanNumberInput
                  value={state.margenObjetivoPct}
                  min={5}
                  max={75}
                  decimals={1}
                  onValueChange={(v) => onChange({ margenObjetivoPct: v ?? 35 })}
                  className="h-9 font-mono text-xs"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* BOM de Planchas y Perfiles + HH */}
        <Card className="glass-card">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">Cubicación BOM (Planchas &amp; Tiras 6m con Despunte %)</CardTitle>
                <CardDescription className="text-xs">
                  Redondea automáticamente a unidades comerciales enteras (planchas o tiras de 6 metros).
                </CardDescription>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  onChange((prev) => ({
                    ...prev,
                    materiales: [
                      ...prev.materiales,
                      {
                        id: `bm-${Date.now()}`,
                        material: 'Perfil Tubular / Tablero adicional',
                        tipo: 'perfil_6m',
                        areaPlanchaM2: 6,
                        consumoNeto: 24,
                        despuntePct: 12,
                        costoUnidadFactura: 18500,
                      },
                    ],
                  }))
                }
                className="h-8 text-xs gap-1"
              >
                <Plus className="h-3.5 w-3.5" />
                Material BOM
              </Button>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="space-y-2">
              {calc.bomRows.map((row) => (
                <div
                  key={row.id}
                  className="grid grid-cols-1 lg:grid-cols-12 gap-2 items-center rounded-xl border border-slate-200/85 bg-white/90 p-2.5 text-xs"
                >
                  <div className="lg:col-span-4">
                    <Input
                      value={row.material}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          materiales: prev.materiales.map((m) =>
                            m.id === row.id ? { ...m, material: e.target.value } : m
                          ),
                        }))
                      }
                      className="h-8 text-xs bg-white"
                    />
                  </div>
                  <div className="lg:col-span-2">
                    <select
                      value={row.tipo}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          materiales: prev.materiales.map((m) =>
                            m.id === row.id
                              ? { ...m, tipo: e.target.value as 'plancha' | 'perfil_6m' }
                              : m
                          ),
                        }))
                      }
                      className="w-full h-8 rounded-lg border border-input bg-white px-2 text-xs"
                    >
                      <option value="plancha">Plancha ({row.areaPlanchaM2}m²)</option>
                      <option value="perfil_6m">Tira 6m (ml)</option>
                    </select>
                  </div>
                  <div className="lg:col-span-2">
                    <ChileanNumberInput
                      value={row.consumoNeto}
                      min={0}
                      decimals={1}
                      onValueChange={(v) =>
                        onChange((prev) => ({
                          ...prev,
                          materiales: prev.materiales.map((m) =>
                            m.id === row.id ? { ...m, consumoNeto: v ?? 0 } : m
                          ),
                        }))
                      }
                      className="h-8 text-xs font-mono bg-white"
                      title="Consumo neto m² o ml por unidad"
                    />
                  </div>
                  <div className="lg:col-span-1">
                    <ChileanNumberInput
                      value={row.despuntePct}
                      min={0}
                      max={45}
                      decimals={1}
                      onValueChange={(v) =>
                        onChange((prev) => ({
                          ...prev,
                          materiales: prev.materiales.map((m) =>
                            m.id === row.id ? { ...m, despuntePct: v ?? 0 } : m
                          ),
                        }))
                      }
                      className="h-8 text-xs font-mono bg-white"
                      title="% Despunte"
                    />
                  </div>
                  <div className="lg:col-span-2">
                    <ChileanNumberInput
                      value={row.costoUnidadFactura}
                      min={0}
                      onValueChange={(v) =>
                        onChange((prev) => ({
                          ...prev,
                          materiales: prev.materiales.map((m) =>
                            m.id === row.id ? { ...m, costoUnidadFactura: v ?? 0 } : m
                          ),
                        }))
                      }
                      className="h-8 text-xs font-mono bg-white"
                      title="Costo unitario c/IVA"
                    />
                  </div>
                  <div className="lg:col-span-1 flex items-center justify-between pl-1">
                    <Badge variant="outline" className="font-mono text-[10px]">
                      {row.unidadesRequeridas} u.
                    </Badge>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          materiales: prev.materiales.filter((m) => m.id !== row.id),
                        }))
                      }
                      className="h-7 w-7 text-muted-foreground hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 pt-3 border-t border-slate-200/75">
              <div className="space-y-1">
                <Label className="text-xs">HH Taller Planta (/un.)</Label>
                <ChileanNumberInput
                  value={state.horasTallerMaestro}
                  min={0}
                  decimals={1}
                  onValueChange={(v) => onChange({ horasTallerMaestro: v ?? 0 })}
                  className="h-8 font-mono text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Tarifa HH Taller Líq.</Label>
                <ChileanNumberInput
                  value={state.tarifaHoraTallerLiquida}
                  min={0}
                  onValueChange={(v) => onChange({ tarifaHoraTallerLiquida: v ?? 0 })}
                  className="h-8 font-mono text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">HH Instalación Terreno (/un.)</Label>
                <ChileanNumberInput
                  value={state.horasInstalacionTerreno}
                  min={0}
                  decimals={1}
                  onValueChange={(v) => onChange({ horasInstalacionTerreno: v ?? 0 })}
                  className="h-8 font-mono text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Tarifa HH Terreno Líq.</Label>
                <ChileanNumberInput
                  value={state.tarifaHoraTerrenoLiquida}
                  min={0}
                  onValueChange={(v) => onChange({ tarifaHoraTerrenoLiquida: v ?? 0 })}
                  className="h-8 font-mono text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Pintura Horno (m²/un.)</Label>
                <ChileanNumberInput
                  value={state.superficiePinturaHornoM2}
                  min={0}
                  decimals={1}
                  onValueChange={(v) => onChange({ superficiePinturaHornoM2: v ?? 0 })}
                  className="h-8 font-mono text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Costo Pintura/m² (c/IVA)</Label>
                <ChileanNumberInput
                  value={state.costoPinturaM2Factura}
                  min={0}
                  onValueChange={(v) => onChange({ costoPinturaM2Factura: v ?? 0 })}
                  className="h-8 font-mono text-xs"
                />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <QuotePushPanel
        defaultProjectTitle={`${state.codigoOt} — Fabricación & Montaje (${state.unidadesFabricar} unid.)`}
        summaryDescription={`Orden de Trabajo ${state.codigoOt}: ${calc.totalPlanchas} planchas, ${calc.totalPerfiles6m} perfiles 6m, ${calc.hrsTotales} HH totales y etapa ${state.etapaActual}.`}
        items={calc.items}
      />
    </div>
  );
}

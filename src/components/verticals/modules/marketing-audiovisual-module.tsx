'use client';

import { useMemo } from 'react';
import {
  Clapperboard,
  Clock,
  Camera,
  AlertTriangle,
  Plus,
  Trash2,
  Check,
  TrendingUp,
} from 'lucide-react';
import { honorariosGrossUp, netFromGross } from '@/lib/finance-core';
import { formatCLP, cn } from '@/lib/utils';
import {
  computeGainForTargetMargin,
  type CalculatedQuoteLineItem,
  type MarketingWorkspaceState,
} from '@/lib/vertical-modules';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ChileanNumberInput } from '@/components/ui/chilean-number-input';
import { QuotePushPanel } from '@/components/verticals/quote-push-panel';

interface Props {
  state: MarketingWorkspaceState;
  onChange: (
    updater:
      | Partial<MarketingWorkspaceState>
      | ((prev: MarketingWorkspaceState) => MarketingWorkspaceState)
  ) => void;
}

export function MarketingAudiovisualModule({ state, onChange }: Props) {
  const calc = useMemo(() => {
    let crewCostoNetoTotal = 0;
    let overtimeCostoBrutoTotal = 0;
    let retencionHonorariosTotal = 0;

    const crewRows = state.crew.map((m) => {
      const jornadas = Math.max(1, m.jornadas || 1);
      const hrsReales = Math.max(1, m.horasJornadaReal || 10);
      const hrsExtraPorJornada = Math.max(0, hrsReales - 10);
      const tarifaBase10h = Math.max(0, m.tarifaLiquidaJornada10h || 0);
      // Horas extra >10h se pagan a 1,5x valor hora base
      const recargoExtraPorJornada = Math.round((tarifaBase10h / 10) * 1.5 * hrsExtraPorJornada);
      const liquidoPorJornada = tarifaBase10h + recargoExtraPorJornada;

      if (m.modalidad === 'boleta') {
        const gross = honorariosGrossUp(liquidoPorJornada);
        const overtimeGross = honorariosGrossUp(recargoExtraPorJornada);
        crewCostoNetoTotal += gross.bruto * jornadas;
        overtimeCostoBrutoTotal += overtimeGross.bruto * jornadas;
        retencionHonorariosTotal += gross.retencion * jornadas;
        return {
          ...m,
          jornadas,
          hrsExtraPorJornada,
          costoUnitDoc: gross.bruto,
          costoNetoTotal: gross.bruto * jornadas,
        };
      }

      const netoUnit = netFromGross(liquidoPorJornada);
      crewCostoNetoTotal += netoUnit * jornadas;
      overtimeCostoBrutoTotal += netFromGross(recargoExtraPorJornada) * jornadas;
      return {
        ...m,
        jornadas,
        hrsExtraPorJornada,
        costoUnitDoc: liquidoPorJornada,
        costoNetoTotal: netoUnit * jornadas,
      };
    });

    const activeGear = state.gear.filter((g) => g.checked);
    const gearCostoFacturaTotal = activeGear.reduce(
      (acc, g) => acc + Math.max(1, g.dias || 1) * Math.max(0, g.costoDiaFactura || 0),
      0
    );
    const gearCostoNetoTotal = netFromGross(gearCostoFacturaTotal);

    let horasBasePost = 0;
    let horasExtraScopeCreep = 0;
    state.deliverables.forEach((d) => {
      const qty = Math.max(1, d.cantidad || 1);
      horasBasePost += qty * Math.max(1, d.rondasIncluidas || 1) * 2.5;
      const rondasExceso = Math.max(0, (d.rondasEjecutadas || 0) - (d.rondasIncluidas || 0));
      horasExtraScopeCreep += rondasExceso * Math.max(1, d.horasPorRondaExtra || 1);
    });

    const costoHoraPost = Math.max(0, state.costoHoraEdicionNeto || 0);
    const costoPostBaseBruto = honorariosGrossUp(Math.round(horasBasePost * costoHoraPost)).bruto;
    const fugaScopeCreepClp = honorariosGrossUp(
      Math.round(horasExtraScopeCreep * costoHoraPost)
    ).bruto;

    const costoOperativoAgiNeto =
      crewCostoNetoTotal + gearCostoNetoTotal + costoPostBaseBruto + fugaScopeCreepClp;
    const gananciaAgiTotal = computeGainForTargetMargin(
      costoOperativoAgiNeto,
      state.margenObjetivoAgiPct
    );
    const ventaAgiNeta = costoOperativoAgiNeto + gananciaAgiTotal;
    const margenAgiRealPct = ventaAgiNeta > 0 ? (gananciaAgiTotal / ventaAgiNeta) * 100 : 0;

    const items: CalculatedQuoteLineItem[] = [
      ...crewRows.map((c) => ({
        key: `mk-crew-${c.id}`,
        servicio: `Crew Rodaje: ${c.rol}${c.hrsExtraPorJornada > 0 ? ` (+${c.hrsExtraPorJornada}h extra 1,5x)` : ''}`,
        detalle: `Call ${state.llamadoHora} en ${state.locacionSet} · ${c.modalidad === 'boleta' ? 'Gross-up SII 15,25%' : 'Factura'}`,
        tipo_evento: 'Rodaje & Cámaras',
        cantidad: c.jornadas,
        costoUnit: c.costoUnitDoc,
        gananciaUnit: computeGainForTargetMargin(
          c.modalidad === 'boleta' ? c.costoUnitDoc : netFromGross(c.costoUnitDoc),
          state.margenObjetivoAgiPct
        ),
        tipo_doc_costo: c.modalidad,
      })),
    ];

    if (gearCostoFacturaTotal > 0) {
      items.push({
        key: 'mk-gear-pack',
        servicio: `Rental Cámara, Óptica, Iluminación & Set (${activeGear.length} ítems)`,
        detalle: activeGear.map((g) => g.equipo.trim()).join(' · ').slice(0, 140),
        tipo_evento: 'Rodaje & Cámaras',
        cantidad: 1,
        costoUnit: gearCostoFacturaTotal,
        gananciaUnit: computeGainForTargetMargin(gearCostoNetoTotal, state.margenObjetivoAgiPct),
        tipo_doc_costo: 'factura',
      });
    }

    if (costoPostBaseBruto + fugaScopeCreepClp > 0) {
      items.push({
        key: 'mk-post-deliverables',
        servicio: `Postproducción, Masterización & Rondas de Revisión (${state.deliverables.length} formatos)`,
        detalle:
          horasExtraScopeCreep > 0
            ? `Incluye ${horasExtraScopeCreep}h adicionales de revisiones fuera de alcance`
            : 'Edición, colorización y entregas multiformato según pauta',
        tipo_evento: 'Postproducción',
        cantidad: 1,
        costoUnit: costoPostBaseBruto + fugaScopeCreepClp,
        gananciaUnit: computeGainForTargetMargin(
          costoPostBaseBruto + fugaScopeCreepClp,
          state.margenObjetivoAgiPct
        ),
        tipo_doc_costo: 'boleta',
      });
    }

    if ((state.pautaPassThroughFactura || 0) > 0) {
      items.push({
        key: 'mk-paid-media-passthrough',
        servicio: 'Inversión Pauta Digital Terceros (Pass-Through Reembolsable)',
        detalle: 'Presupuesto directo Meta/Google/Medios sin distorsionar Margen AGI',
        tipo_evento: 'Pauta Digital',
        cantidad: 1,
        costoUnit: state.pautaPassThroughFactura,
        gananciaUnit: 0,
        tipo_doc_costo: 'factura',
        is_pass_through: true,
      });
    }

    return {
      crewCostoNetoTotal,
      overtimeCostoBrutoTotal,
      retencionHonorariosTotal,
      gearCostoNetoTotal,
      horasExtraScopeCreep,
      fugaScopeCreepClp,
      ventaAgiNeta,
      margenAgiRealPct,
      items,
    };
  }, [state]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="glass-card">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Margen AGI Agencia</span>
              <TrendingUp className="h-4 w-4 text-[#0D8A72]" />
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-[#0D8A72]">
              {calc.margenAgiRealPct.toFixed(1)}%
            </div>
            <p className="text-[11px] text-muted-foreground">
              Fee AGI Neto: {formatCLP(calc.ventaAgiNeta)} (sin pauta)
            </p>
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Crew + Overtime 1,5x</span>
              <Clapperboard className="h-4 w-4 text-[#2544D8]" />
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums">
              {formatCLP(calc.crewCostoNetoTotal)}
            </div>
            <p className="text-[11px] text-muted-foreground">
              Overtime: {formatCLP(calc.overtimeCostoBrutoTotal)} · Ret. {formatCLP(calc.retencionHonorariosTotal)}
            </p>
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Rental Técnico (ex-IVA)</span>
              <Camera className="h-4 w-4 text-[#0284C7]" />
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums">
              {formatCLP(calc.gearCostoNetoTotal)}
            </div>
            <p className="text-[11px] text-muted-foreground">
              {state.gear.filter((g) => g.checked).length} de {state.gear.length} paquetes activos
            </p>
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Alerta Scope-Creep</span>
              <AlertTriangle
                className={cn(
                  'h-4 w-4',
                  calc.fugaScopeCreepClp > 0 ? 'text-amber-600' : 'text-[#0D8A72]'
                )}
              />
            </div>
            <div
              className={cn(
                'text-xl sm:text-2xl font-bold font-mono tabular-nums',
                calc.fugaScopeCreepClp > 0 ? 'text-amber-700' : 'text-foreground'
              )}
            >
              {formatCLP(calc.fugaScopeCreepClp)}
            </div>
            <p className="text-[11px] text-muted-foreground">
              {calc.horasExtraScopeCreep} hrs extra por rondas adicionales
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-6" data-tour-id="especialidad-workspace">
        {/* Call Sheet Header + Crew */}
        <Card className="glass-card">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <Clock className="h-4 w-4 text-[#2544D8]" />
                  Call Sheet &amp; Crew Técnico (Jornada Base 10h + Overtime 1,5x)
                </CardTitle>
                <CardDescription className="text-xs">
                  Las horas sobre 10h calculan recargo 1,5x automático y gross-up de Boleta SII 15,25%.
                </CardDescription>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  onChange((prev) => ({
                    ...prev,
                    crew: [
                      ...prev.crew,
                      {
                        id: `cr-${Date.now()}`,
                        rol: 'Asistente Cámara / 1st AC',
                        jornadas: 1,
                        horasJornadaReal: 10,
                        tarifaLiquidaJornada10h: 150000,
                        modalidad: 'boleta',
                      },
                    ],
                  }))
                }
                className="h-8 text-xs gap-1"
              >
                <Plus className="h-3.5 w-3.5" />
                Agregar Rol
              </Button>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Hora Citación (Call)</Label>
                <Input
                  value={state.llamadoHora}
                  onChange={(e) => onChange({ llamadoHora: e.target.value })}
                  className="h-9 font-mono text-xs"
                />
              </div>
              <div className="sm:col-span-2 space-y-1">
                <Label className="text-xs">Locación / Estudio Principal</Label>
                <Input
                  value={state.locacionSet}
                  onChange={(e) => onChange({ locacionSet: e.target.value })}
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Margen AGI Objetivo (%)</Label>
                <ChileanNumberInput
                  value={state.margenObjetivoAgiPct}
                  min={5}
                  max={80}
                  decimals={1}
                  onValueChange={(v) => onChange({ margenObjetivoAgiPct: v ?? 42 })}
                  className="h-9 font-mono text-xs"
                />
              </div>
            </div>

            <div className="space-y-2">
              {state.crew.map((member) => (
                <div
                  key={member.id}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center rounded-xl border border-slate-200/80 bg-white/85 p-2.5 text-xs"
                >
                  <div className="sm:col-span-4">
                    <Input
                      value={member.rol}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          crew: prev.crew.map((c) =>
                            c.id === member.id ? { ...c, rol: e.target.value } : c
                          ),
                        }))
                      }
                      className="h-8 text-xs bg-white"
                      placeholder="Cargo técnico"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <ChileanNumberInput
                      value={member.jornadas}
                      min={1}
                      max={30}
                      onValueChange={(v) =>
                        onChange((prev) => ({
                          ...prev,
                          crew: prev.crew.map((c) =>
                            c.id === member.id ? { ...c, jornadas: v ?? 1 } : c
                          ),
                        }))
                      }
                      className="h-8 text-xs font-mono bg-white"
                      title="Jornadas"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <ChileanNumberInput
                      value={member.horasJornadaReal}
                      min={4}
                      max={20}
                      onValueChange={(v) =>
                        onChange((prev) => ({
                          ...prev,
                          crew: prev.crew.map((c) =>
                            c.id === member.id ? { ...c, horasJornadaReal: v ?? 10 } : c
                          ),
                        }))
                      }
                      className="h-8 text-xs font-mono bg-white"
                      title="Horas por jornada"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <ChileanNumberInput
                      value={member.tarifaLiquidaJornada10h}
                      min={0}
                      onValueChange={(v) =>
                        onChange((prev) => ({
                          ...prev,
                          crew: prev.crew.map((c) =>
                            c.id === member.id
                              ? { ...c, tarifaLiquidaJornada10h: v ?? 0 }
                              : c
                          ),
                        }))
                      }
                      className="h-8 text-xs font-mono bg-white"
                      title="Tarifa líquida 10h"
                    />
                  </div>
                  <div className="sm:col-span-1 flex justify-end">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          crew: prev.crew.filter((c) => c.id !== member.id),
                        }))
                      }
                      className="h-7 w-7 text-muted-foreground hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
              <p className="text-[11px] text-muted-foreground px-1">
                Columnas: Cargo · N° Jornadas · Horas/Jornada (sobre 10h activa 1,5x) · Tarifa Líquida Base 10h CLP.
              </p>
            </div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Gear Checklist */}
          <Card className="glass-card">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base">Checklist Rental &amp; Equipos</CardTitle>
                  <CardDescription className="text-xs">
                    Marque los paquetes técnicos requeridos (valores c/IVA factura).
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    onChange((prev) => ({
                      ...prev,
                      gear: [
                        ...prev.gear,
                        {
                          id: `gr-${Date.now()}`,
                          equipo: 'Dron Cine 4K + Operador DGAC',
                          dias: 1,
                          costoDiaFactura: 180000,
                          checked: true,
                        },
                      ],
                    }))
                  }
                  className="h-8 text-xs gap-1"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Equipo
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {state.gear.map((item) => (
                <div
                  key={item.id}
                  className={cn(
                    'flex items-center gap-2 rounded-xl border p-2.5 text-xs',
                    item.checked
                      ? 'bg-white/90 border-slate-200/85'
                      : 'bg-slate-50/50 border-slate-200/50 opacity-60'
                  )}
                >
                  <button
                    type="button"
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        gear: prev.gear.map((g) =>
                          g.id === item.id ? { ...g, checked: !g.checked } : g
                        ),
                      }))
                    }
                    className={cn(
                      'h-4 w-4 rounded border flex items-center justify-center shrink-0',
                      item.checked
                        ? 'bg-[#2544D8] border-[#2544D8] text-white'
                        : 'border-slate-300 bg-white'
                    )}
                  >
                    {item.checked && <Check className="h-3 w-3" />}
                  </button>
                  <Input
                    value={item.equipo}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        gear: prev.gear.map((g) =>
                          g.id === item.id ? { ...g, equipo: e.target.value } : g
                        ),
                      }))
                    }
                    className="h-8 flex-1 text-xs bg-white"
                  />
                  <ChileanNumberInput
                    value={item.dias}
                    min={1}
                    max={30}
                    onValueChange={(v) =>
                      onChange((prev) => ({
                        ...prev,
                        gear: prev.gear.map((g) =>
                          g.id === item.id ? { ...g, dias: v ?? 1 } : g
                        ),
                      }))
                    }
                    className="h-8 w-14 font-mono text-xs bg-white"
                  />
                  <ChileanNumberInput
                    value={item.costoDiaFactura}
                    min={0}
                    onValueChange={(v) =>
                      onChange((prev) => ({
                        ...prev,
                        gear: prev.gear.map((g) =>
                          g.id === item.id ? { ...g, costoDiaFactura: v ?? 0 } : g
                        ),
                      }))
                    }
                    className="h-8 w-28 font-mono text-xs bg-white"
                  />
                </div>
              ))}

              <div className="pt-2 border-t border-slate-200/75 grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">Costo Hora Postproducción (Líq.)</Label>
                  <ChileanNumberInput
                    value={state.costoHoraEdicionNeto}
                    min={0}
                    onValueChange={(v) => onChange({ costoHoraEdicionNeto: v ?? 0 })}
                    className="h-8 font-mono text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Pauta Pass-Through (c/IVA)</Label>
                  <ChileanNumberInput
                    value={state.pautaPassThroughFactura}
                    min={0}
                    onValueChange={(v) => onChange({ pautaPassThroughFactura: v ?? 0 })}
                    className="h-8 font-mono text-xs"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Deliverables & Scope Creep */}
          <Card className="glass-card">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base">Entregables &amp; Rondas de Revisión</CardTitle>
                  <CardDescription className="text-xs">
                    Detecta rondas de feedback reales sobre las incluidas en contrato.
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    onChange((prev) => ({
                      ...prev,
                      deliverables: [
                        ...prev.deliverables,
                        {
                          id: `dl-${Date.now()}`,
                          pieza: 'Adaptación Gráfica / Key Visual',
                          formato: '4:5 Feed',
                          cantidad: 3,
                          rondasIncluidas: 2,
                          rondasEjecutadas: 2,
                          horasPorRondaExtra: 2,
                        },
                      ],
                    }))
                  }
                  className="h-8 text-xs gap-1"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Pieza
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {state.deliverables.map((del) => {
                const exceso = Math.max(0, (del.rondasEjecutadas || 0) - (del.rondasIncluidas || 0));
                return (
                  <div
                    key={del.id}
                    className={cn(
                      'rounded-xl border p-2.5 space-y-2 text-xs',
                      exceso > 0
                        ? 'bg-amber-50/50 border-amber-200'
                        : 'bg-white/90 border-slate-200/85'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Input
                        value={del.pieza}
                        onChange={(e) =>
                          onChange((prev) => ({
                            ...prev,
                            deliverables: prev.deliverables.map((d) =>
                              d.id === del.id ? { ...d, pieza: e.target.value } : d
                            ),
                          }))
                        }
                        className="h-7 text-xs font-medium bg-white"
                      />
                      {exceso > 0 && (
                        <Badge variant="outline" className="border-amber-300 bg-amber-100 text-amber-800 text-[10px] shrink-0">
                          +{exceso} ronda extra
                        </Badge>
                      )}
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <span className="text-[10px] text-muted-foreground block">Piezas</span>
                        <ChileanNumberInput
                          value={del.cantidad}
                          min={1}
                          onValueChange={(v) =>
                            onChange((prev) => ({
                              ...prev,
                              deliverables: prev.deliverables.map((d) =>
                                d.id === del.id ? { ...d, cantidad: v ?? 1 } : d
                              ),
                            }))
                          }
                          className="h-7 font-mono text-xs bg-white"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] text-muted-foreground block">Rondas Pactadas</span>
                        <ChileanNumberInput
                          value={del.rondasIncluidas}
                          min={1}
                          onValueChange={(v) =>
                            onChange((prev) => ({
                              ...prev,
                              deliverables: prev.deliverables.map((d) =>
                                d.id === del.id ? { ...d, rondasIncluidas: v ?? 1 } : d
                              ),
                            }))
                          }
                          className="h-7 font-mono text-xs bg-white"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] text-muted-foreground block">Rondas Reales</span>
                        <ChileanNumberInput
                          value={del.rondasEjecutadas}
                          min={0}
                          onValueChange={(v) =>
                            onChange((prev) => ({
                              ...prev,
                              deliverables: prev.deliverables.map((d) =>
                                d.id === del.id ? { ...d, rondasEjecutadas: v ?? 0 } : d
                              ),
                            }))
                          }
                          className="h-7 font-mono text-xs bg-white"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>
      </div>

      <QuotePushPanel
        defaultProjectTitle={`Campaña & Rodaje — ${state.locacionSet.split('·')[0].trim()}`}
        defaultLocationPlaceholder={state.locacionSet}
        summaryDescription={`Call Sheet ${state.llamadoHora}: ${state.crew.length} roles técnicos, ${state.gear.filter((g) => g.checked).length} equipos rental y ${state.deliverables.length} bloques de entregables.`}
        items={calc.items}
      />
    </div>
  );
}

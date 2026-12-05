'use client';

import { useMemo } from 'react';
import {
  Wind,
  ThermometerSnowflake,
  CalendarClock,
  CheckCircle2,
  Plus,
  Trash2,
  Check,
} from 'lucide-react';
import { honorariosGrossUp, netFromGross } from '@/lib/finance-core';
import { formatCLP, cn } from '@/lib/utils';
import {
  computeGainForTargetMargin,
  type CalculatedQuoteLineItem,
  type HvacSlaFrequency,
  type HvacWorkspaceState,
  type HvacZoneType,
} from '@/lib/vertical-modules';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ChileanNumberInput } from '@/components/ui/chilean-number-input';
import { QuotePushPanel } from '@/components/verticals/quote-push-panel';

interface Props {
  state: HvacWorkspaceState;
  onChange: (
    updater:
      | Partial<HvacWorkspaceState>
      | ((prev: HvacWorkspaceState) => HvacWorkspaceState)
  ) => void;
}

const ZONE_FACTORS: Record<HvacZoneType, { factor: number; label: string }> = {
  estandar: { factor: 600, label: 'Estándar / Oriente (600 BTU/m²)' },
  alta_radiacion: { factor: 750, label: 'Poniente / Alta Radiación (750 BTU/m²)' },
  sala_servidores: { factor: 1000, label: 'Sala Servidores / Crítica (1.000 BTU/m²)' },
};

const SLA_VISITS_YEAR: Record<HvacSlaFrequency, { visits: number; label: string }> = {
  mensual: { visits: 12, label: 'Mensual (12 visitas/año)' },
  bimestral: { visits: 6, label: 'Bimestral (6 visitas/año)' },
  trimestral: { visits: 4, label: 'Trimestral (4 visitas/año)' },
  semestral: { visits: 2, label: 'Semestral (2 visitas/año)' },
};

function recommendCommercialBtu(btu: number): number {
  const sizes = [9000, 12000, 18000, 24000, 36000, 48000, 60000];
  for (const s of sizes) {
    if (btu <= s) return s;
  }
  return Math.ceil(btu / 12000) * 12000;
}

export function IngenieriaHvacModule({ state, onChange }: Props) {
  const calc = useMemo(() => {
    let btuTotal = 0;
    const zoneRows = state.zonas.map((z) => {
      const area = Math.max(1, z.areaM2 || 1);
      const altura = Math.max(2, z.alturaM || 2.6);
      const baseFactor = ZONE_FACTORS[z.perfilZona]?.factor || 600;
      const btuBase = area * baseFactor * (altura / 2.6);
      const btuPersonas = Math.max(0, z.ocupantes || 0) * 500;
      const btuEquipos = Math.max(0, z.potenciaEquiposW || 0) * 3.412;
      const btuZona = Math.round(btuBase + btuPersonas + btuEquipos);
      const trZona = btuZona / 12000;
      const capacidadSugerida = recommendCommercialBtu(btuZona);

      btuTotal += btuZona;
      return {
        ...z,
        btuZona,
        trZona,
        capacidadSugerida,
      };
    });

    const toneladasRefrigeracionTotal = btuTotal / 12000;
    const trEquivalentes12k = Math.max(1, Math.ceil(toneladasRefrigeracionTotal));

    const slaMeta = SLA_VISITS_YEAR[state.frecuenciaSla] || SLA_VISITS_YEAR.trimestral;
    const equiposSla = Math.max(0, Math.round(state.equiposBajoContratoSla || 0));
    const intervencionesAnualesSla = equiposSla * slaMeta.visits;
    const costoVisitaNeto = netFromGross(state.costoVisitaEquipoFactura || 0);
    const gananciaVisitaUnit = computeGainForTargetMargin(
      costoVisitaNeto,
      state.margenObjetivoPct
    );
    const arrAnualSlaNeto =
      intervencionesAnualesSla * (costoVisitaNeto + gananciaVisitaUnit);

    const cuadrillaGrossUnit = honorariosGrossUp(
      state.pagoLiquidoCuadrillaJornada || 0
    ).bruto;
    const jornadas = Math.max(1, Math.round(state.jornadasCuadrillaInstalacion || 1));

    const checksOk = state.commissioning.filter((c) => c.aprobado).length;

    const items: CalculatedQuoteLineItem[] = zoneRows.map((z) => {
      const ratioCapacidad = Math.max(0.75, z.capacidadSugerida / 12000);
      const costoEquipoZonaFactura = Math.round(
        (state.costoBase12kBtuInstaladoFactura || 0) * ratioCapacidad
      );
      return {
        key: `hv-zone-${z.id}`,
        servicio: `Climatización ${z.recinto}: Equipo Inverter ${(z.capacidadSugerida / 1000).toFixed(0)}.000 BTU + Kit Cobre`,
        detalle: `Carga térmica ${z.btuZona.toLocaleString('es-CL')} BTU/h (${z.trZona.toFixed(2)} TR · ${z.areaM2}m² h=${z.alturaM}m)`,
        tipo_evento: 'Equipos & Maquinaria',
        cantidad: 1,
        costoUnit: costoEquipoZonaFactura,
        gananciaUnit: computeGainForTargetMargin(
          netFromGross(costoEquipoZonaFactura),
          state.margenObjetivoPct
        ),
        tipo_doc_costo: 'factura',
      };
    });

    items.push({
      key: 'hv-cuadrilla-puesta-marcha',
      servicio: `Cuadrilla Técnica Certificada, Vacío <500µ & Puesta en Marcha (${jornadas} jorn.)`,
      detalle: `Presurización N2, pruebas de hermeticidad y protocolo commissioning (${checksOk}/${state.commissioning.length})`,
      tipo_evento: 'Técnicos Terreno',
      cantidad: jornadas,
      costoUnit: cuadrillaGrossUnit,
      gananciaUnit: computeGainForTargetMargin(cuadrillaGrossUnit, state.margenObjetivoPct),
      tipo_doc_costo: 'boleta',
    });

    if (intervencionesAnualesSla > 0) {
      items.push({
        key: 'hv-sla-anual',
        servicio: `Contrato Anual Mantención Preventiva SLA ${slaMeta.label.split(' ')[0]} (${equiposSla} equipos)`,
        detalle: `${slaMeta.visits} visitas preventivas/año por unidad (${intervencionesAnualesSla} servicios anuales)`,
        tipo_evento: 'Certificaciones',
        cantidad: intervencionesAnualesSla,
        costoUnit: state.costoVisitaEquipoFactura || 0,
        gananciaUnit: gananciaVisitaUnit,
        tipo_doc_costo: 'factura',
      });
    }

    return {
      zoneRows,
      btuTotal,
      toneladasRefrigeracionTotal,
      trEquivalentes12k,
      arrAnualSlaNeto,
      checksOk,
      items,
    };
  }, [state]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="glass-card">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Carga Térmica Total</span>
              <ThermometerSnowflake className="h-4 w-4 text-[#0284C7]" />
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums">
              {calc.btuTotal.toLocaleString('es-CL')} BTU/h
            </div>
            <p className="text-[11px] text-muted-foreground">
              Suma de {state.zonas.length} recintos con carga latente/sensible
            </p>
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Capacidad Frigorífica (TR)</span>
              <Wind className="h-4 w-4 text-[#0D8A72]" />
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-[#0D8A72]">
              {calc.toneladasRefrigeracionTotal.toFixed(2)} TR
            </div>
            <p className="text-[11px] text-muted-foreground">
              1 TR = 12.000 BTU/h · Selección Inverter automática
            </p>
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>ARR Contrato Preventivo SLA</span>
              <CalendarClock className="h-4 w-4 text-[#1261E0]" />
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums">
              {formatCLP(calc.arrAnualSlaNeto)}
            </div>
            <p className="text-[11px] text-muted-foreground">
              Ingreso recurrente anual neto ({state.equiposBajoContratoSla} equipos)
            </p>
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Protocolo Puesta en Marcha</span>
              <CheckCircle2 className="h-4 w-4 text-[#0D8A72]" />
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums">
              {calc.checksOk} / {state.commissioning.length} OK
            </div>
            <p className="text-[11px] text-muted-foreground">
              Vacío digital, presurización N2 y delta T
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" data-tour-id="especialidad-workspace">
        {/* Zonas de Carga Térmica */}
        <Card className="glass-card lg:col-span-8">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">Balance Térmico por Recinto (BTU/h &amp; TR)</CardTitle>
                <CardDescription className="text-xs">
                  BTU = m² × Factor Zona × (Altura/2,6) + Personas×500 + Potencia Eléctrica(W)×3,412.
                </CardDescription>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  onChange((prev) => ({
                    ...prev,
                    zonas: [
                      ...prev.zonas,
                      {
                        id: `zn-${Date.now()}`,
                        recinto: 'Nueva Zona Climatizada',
                        areaM2: 24,
                        alturaM: 2.6,
                        perfilZona: 'estandar',
                        ocupantes: 4,
                        potenciaEquiposW: 600,
                      },
                    ],
                  }))
                }
                className="h-8 text-xs gap-1"
              >
                <Plus className="h-3.5 w-3.5" />
                Agregar Zona
              </Button>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="space-y-2">
              {calc.zoneRows.map((z) => (
                <div
                  key={z.id}
                  className="grid grid-cols-1 xl:grid-cols-12 gap-2 items-center rounded-xl border border-slate-200/85 bg-white/90 p-2.5 text-xs"
                >
                  <div className="xl:col-span-3">
                    <Input
                      value={z.recinto}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          zonas: prev.zonas.map((r) =>
                            r.id === z.id ? { ...r, recinto: e.target.value } : r
                          ),
                        }))
                      }
                      className="h-8 text-xs bg-white"
                    />
                  </div>
                  <div className="grid grid-cols-2 xl:col-span-2 gap-1.5">
                    <ChileanNumberInput
                      value={z.areaM2}
                      min={1}
                      decimals={1}
                      onValueChange={(v) =>
                        onChange((prev) => ({
                          ...prev,
                          zonas: prev.zonas.map((r) =>
                            r.id === z.id ? { ...r, areaM2: v ?? 1 } : r
                          ),
                        }))
                      }
                      className="h-8 text-xs font-mono bg-white"
                      title="Superficie m²"
                    />
                    <ChileanNumberInput
                      value={z.alturaM}
                      min={2}
                      max={10}
                      decimals={1}
                      onValueChange={(v) =>
                        onChange((prev) => ({
                          ...prev,
                          zonas: prev.zonas.map((r) =>
                            r.id === z.id ? { ...r, alturaM: v ?? 2.6 } : r
                          ),
                        }))
                      }
                      className="h-8 text-xs font-mono bg-white"
                      title="Altura cielo m"
                    />
                  </div>
                  <div className="xl:col-span-3">
                    <select
                      value={z.perfilZona}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          zonas: prev.zonas.map((r) =>
                            r.id === z.id
                              ? { ...r, perfilZona: e.target.value as HvacZoneType }
                              : r
                          ),
                        }))
                      }
                      className="w-full h-8 rounded-lg border border-input bg-white px-2 text-xs"
                    >
                      <option value="estandar">Estándar (600 BTU/m²)</option>
                      <option value="alta_radiacion">Sol Poniente (750 BTU/m²)</option>
                      <option value="sala_servidores">Servidores (1.000 BTU/m²)</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 xl:col-span-2 gap-1.5">
                    <ChileanNumberInput
                      value={z.ocupantes}
                      min={0}
                      onValueChange={(v) =>
                        onChange((prev) => ({
                          ...prev,
                          zonas: prev.zonas.map((r) =>
                            r.id === z.id ? { ...r, ocupantes: v ?? 0 } : r
                          ),
                        }))
                      }
                      className="h-8 text-xs font-mono bg-white"
                      title="Personas"
                    />
                    <ChileanNumberInput
                      value={z.potenciaEquiposW}
                      min={0}
                      onValueChange={(v) =>
                        onChange((prev) => ({
                          ...prev,
                          zonas: prev.zonas.map((r) =>
                            r.id === z.id ? { ...r, potenciaEquiposW: v ?? 0 } : r
                          ),
                        }))
                      }
                      className="h-8 text-xs font-mono bg-white"
                      title="Watts equipos TI/luces"
                    />
                  </div>
                  <div className="xl:col-span-2 flex items-center justify-between pl-1">
                    <div className="font-mono text-right">
                      <Badge variant="outline" className="text-[10px] py-0 px-1.5 border-[#0D8A72]/30 text-[#0A6C59]">
                        {(z.capacidadSugerida / 1000).toFixed(0)}k BTU
                      </Badge>
                      <div className="text-[10px] text-muted-foreground">
                        {z.trZona.toFixed(2)} TR
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          zonas: prev.zonas.filter((r) => r.id !== z.id),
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
                Columnas: Recinto · m² / Altura(m) · Exposición Térmica · Personas / Watts TI · Equipo Sugerido.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-3 border-t border-slate-200/75">
              <div className="space-y-1">
                <Label className="text-xs">Costo Base 12k BTU + Kit</Label>
                <ChileanNumberInput
                  value={state.costoBase12kBtuInstaladoFactura}
                  min={0}
                  onValueChange={(v) => onChange({ costoBase12kBtuInstaladoFactura: v ?? 0 })}
                  className="h-8 font-mono text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Jornadas Cuadrilla</Label>
                <ChileanNumberInput
                  value={state.jornadasCuadrillaInstalacion}
                  min={1}
                  onValueChange={(v) => onChange({ jornadasCuadrillaInstalacion: v ?? 1 })}
                  className="h-8 font-mono text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Jornada Cuadrilla Líq.</Label>
                <ChileanNumberInput
                  value={state.pagoLiquidoCuadrillaJornada}
                  min={0}
                  onValueChange={(v) => onChange({ pagoLiquidoCuadrillaJornada: v ?? 0 })}
                  className="h-8 font-mono text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Equipos Contrato SLA</Label>
                <ChileanNumberInput
                  value={state.equiposBajoContratoSla}
                  min={0}
                  onValueChange={(v) => onChange({ equiposBajoContratoSla: v ?? 0 })}
                  className="h-8 font-mono text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Margen Técnico (%)</Label>
                <ChileanNumberInput
                  value={state.margenObjetivoPct}
                  min={5}
                  max={75}
                  decimals={1}
                  onValueChange={(v) => onChange({ margenObjetivoPct: v ?? 36 })}
                  className="h-8 font-mono text-xs"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Plan Preventivo SLA + Commissioning */}
        <Card className="glass-card lg:col-span-4">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Plan SLA &amp; Commissioning</CardTitle>
            <CardDescription className="text-xs">
              Frecuencia preventiva anual y protocolo de entrega técnica.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-xs">Frecuencia SLA</Label>
                <select
                  value={state.frecuenciaSla}
                  onChange={(e) =>
                    onChange({ frecuenciaSla: e.target.value as HvacSlaFrequency })
                  }
                  className="w-full h-8 rounded-lg border border-input bg-white px-2 text-xs"
                >
                  <option value="mensual">Mensual (12/año)</option>
                  <option value="bimestral">Bimestral (6/año)</option>
                  <option value="trimestral">Trimestral (4/año)</option>
                  <option value="semestral">Semestral (2/año)</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Costo Visita/Equipo (c/IVA)</Label>
                <ChileanNumberInput
                  value={state.costoVisitaEquipoFactura}
                  min={0}
                  onValueChange={(v) => onChange({ costoVisitaEquipoFactura: v ?? 0 })}
                  className="h-8 font-mono text-xs bg-white"
                />
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-200/75">
              <div className="font-semibold text-foreground">Checklist Puesta en Marcha</div>
              {state.commissioning.map((chk) => (
                <div
                  key={chk.id}
                  onClick={() =>
                    onChange((prev) => ({
                      ...prev,
                      commissioning: prev.commissioning.map((c) =>
                        c.id === chk.id ? { ...c, aprobado: !c.aprobado } : c
                      ),
                    }))
                  }
                  className={cn(
                    'rounded-xl border p-2.5 flex items-start gap-2.5 cursor-pointer transition-colors',
                    chk.aprobado
                      ? 'bg-[#0D8A72]/[0.06] border-[#0D8A72]/30'
                      : 'bg-white border-slate-200'
                  )}
                >
                  <span
                    className={cn(
                      'mt-0.5 h-4 w-4 rounded border flex items-center justify-center shrink-0',
                      chk.aprobado
                        ? 'bg-[#0D8A72] border-[#0D8A72] text-white'
                        : 'border-slate-300 bg-white'
                    )}
                  >
                    {chk.aprobado && <Check className="h-3 w-3" />}
                  </span>
                  <div className="min-w-0">
                    <div className="font-medium text-foreground leading-snug">{chk.protocolo}</div>
                    <div className="text-[10px] text-muted-foreground mt-0.5">
                      Norma: {chk.estandar}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <QuotePushPanel
        defaultProjectTitle={`Proyecto HVAC (${calc.toneladasRefrigeracionTotal.toFixed(1)} TR) + Plan SLA ${state.frecuenciaSla}`}
        summaryDescription={`Balance térmico ${calc.btuTotal.toLocaleString('es-CL')} BTU/h (${calc.toneladasRefrigeracionTotal.toFixed(2)} TR) en ${state.zonas.length} zonas + contrato preventivo SLA.`}
        items={calc.items}
      />
    </div>
  );
}

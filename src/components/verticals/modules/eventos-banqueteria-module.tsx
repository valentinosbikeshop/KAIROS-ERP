'use client';

import { useMemo } from 'react';
import {
  Wine,
  Users,
  Snowflake,
  Clock,
  Plus,
  Trash2,
  CheckCircle2,
  GlassWater,
} from 'lucide-react';
import { honorariosGrossUp, netFromGross } from '@/lib/finance-core';
import { formatCLP, cn } from '@/lib/utils';
import {
  computeGainForTargetMargin,
  type CalculatedQuoteLineItem,
  type EventosWorkspaceState,
} from '@/lib/vertical-modules';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ChileanNumberInput } from '@/components/ui/chilean-number-input';
import { QuotePushPanel } from '@/components/verticals/quote-push-panel';

interface Props {
  state: EventosWorkspaceState;
  onChange: (
    updater:
      | Partial<EventosWorkspaceState>
      | ((prev: EventosWorkspaceState) => EventosWorkspaceState)
  ) => void;
}

export function EventosBanqueteriaModule({ state, onChange }: Props) {
  const calc = useMemo(() => {
    const pax = Math.max(1, Math.round(state.pax || 1));
    const horas = Math.max(1, Math.round(state.horasBarra || 1));
    const factorTragosHora = state.perfilConsumo === 'celebracion' ? 2.2 : 1.5;

    const tragosTotales = Math.ceil(pax * horas * factorTragosHora);
    // 15 tragos estándar por botella 750ml + 8% merma/cortesía
    const botellas750 = Math.ceil((tragosTotales / 15) * 1.08);
    const hieloKg = Math.ceil(pax * 0.75);
    const bolsasHielo5kg = Math.ceil(hieloKg / 5);
    // 2,5 piezas por PAX + 10% quiebre/reposición
    const cristaleriaUnidades = Math.ceil(pax * 2.5 * 1.1);

    // Ratios dotación estándar banquetería de alto nivel: 1:12 garzones, 1:55 bartenders
    const garzonesCount = Math.max(1, Math.ceil(pax / 12));
    const bartendersCount = Math.max(1, Math.ceil(pax / 55));

    // Gross-up SII Ley 21.133 (15,25% retención boleta honorarios)
    const garzonGross = honorariosGrossUp(state.pagoLiquidoGarzonTurno || 0);
    const bartenderGross = honorariosGrossUp(state.pagoLiquidoBartenderTurno || 0);

    const costoNetoMenuUnit = netFromGross(state.costoMenuPorPaxFactura || 0);
    const costoNetoBotellaUnit = netFromGross(state.costoBotella750Factura || 0);
    const costoNetoBolsaHieloUnit = netFromGross(state.costoBolsaHielo5kgFactura || 0);
    const costoNetoCristalUnit = netFromGross(state.costoArriendoCristaleriaUnitFactura || 0);

    const costoNetoBarraTotal =
      botellas750 * costoNetoBotellaUnit +
      bolsasHielo5kg * costoNetoBolsaHieloUnit +
      cristaleriaUnidades * costoNetoCristalUnit +
      bartendersCount * bartenderGross.bruto;

    const costoPorTragoNeto =
      tragosTotales > 0 ? Math.round(costoNetoBarraTotal / tragosTotales) : 0;

    const gainMenuUnit = computeGainForTargetMargin(costoNetoMenuUnit, state.margenObjetivoPct);
    const gainBotellaUnit = computeGainForTargetMargin(
      costoNetoBotellaUnit,
      state.margenObjetivoPct
    );
    const gainHieloUnit = computeGainForTargetMargin(
      costoNetoBolsaHieloUnit,
      state.margenObjetivoPct
    );
    const gainCristalUnit = computeGainForTargetMargin(
      costoNetoCristalUnit,
      state.margenObjetivoPct
    );
    const gainGarzonUnit = computeGainForTargetMargin(garzonGross.bruto, state.margenObjetivoPct);
    const gainBartenderUnit = computeGainForTargetMargin(
      bartenderGross.bruto,
      state.margenObjetivoPct
    );

    const utilidadTotalEvento =
      pax * gainMenuUnit +
      botellas750 * gainBotellaUnit +
      bolsasHielo5kg * gainHieloUnit +
      cristaleriaUnidades * gainCristalUnit +
      garzonesCount * gainGarzonUnit +
      bartendersCount * gainBartenderUnit;

    const margenPorPax = Math.round(utilidadTotalEvento / pax);

    const items: CalculatedQuoteLineItem[] = [
      {
        key: 'ev-menu-pax',
        servicio: `Banquetería & Cena Servicio Completo (${pax} PAX)`,
        detalle: 'Gastronomía por asistente con menaje base (costo afecto factura)',
        tipo_evento: 'Gastronomía',
        cantidad: pax,
        costoUnit: state.costoMenuPorPaxFactura || 0,
        gananciaUnit: gainMenuUnit,
        tipo_doc_costo: 'factura',
      },
      {
        key: 'ev-botellas',
        servicio: `Abastecimiento Barra Destilados & Mixers (Botellas 750ml eq.)`,
        detalle: `${tragosTotales} tragos estimados (${horas}h · factor ${factorTragosHora}/h + 8% merma)`,
        tipo_evento: 'Gastronomía',
        cantidad: botellas750,
        costoUnit: state.costoBotella750Factura || 0,
        gananciaUnit: gainBotellaUnit,
        tipo_doc_costo: 'factura',
      },
      {
        key: 'ev-hielo-cristal',
        servicio: `Hielo Rolito Purificado (${hieloKg} kg) & Cristalería (${cristaleriaUnidades} pzs)`,
        detalle: `${bolsasHielo5kg} bolsas 5kg + reposición cristalería 2,5/PAX (+10% seguridad)`,
        tipo_evento: 'Logística',
        cantidad: 1,
        costoUnit:
          bolsasHielo5kg * (state.costoBolsaHielo5kgFactura || 0) +
          cristaleriaUnidades * (state.costoArriendoCristaleriaUnitFactura || 0),
        gananciaUnit: bolsasHielo5kg * gainHieloUnit + cristaleriaUnidades * gainCristalUnit,
        tipo_doc_costo: 'factura',
      },
      {
        key: 'ev-staff-garzones',
        servicio: `Brigada Garzones Servicio en Sala (Ratio 1:12 · ${garzonesCount} pers.)`,
        detalle: `Líquido ${formatCLP(state.pagoLiquidoGarzonTurno)} + gross-up retención SII 15,25% (${formatCLP(garzonGross.retencion)}/pers.)`,
        tipo_evento: 'Personal',
        cantidad: garzonesCount,
        costoUnit: garzonGross.bruto,
        gananciaUnit: gainGarzonUnit,
        tipo_doc_costo: 'boleta',
      },
      {
        key: 'ev-staff-barra',
        servicio: `Equipo Bartenders & Mixología (Ratio 1:55 · ${bartendersCount} pers.)`,
        detalle: `Líquido ${formatCLP(state.pagoLiquidoBartenderTurno)} + gross-up retención SII 15,25% (${formatCLP(bartenderGross.retencion)}/pers.)`,
        tipo_evento: 'Personal',
        cantidad: bartendersCount,
        costoUnit: bartenderGross.bruto,
        gananciaUnit: gainBartenderUnit,
        tipo_doc_costo: 'boleta',
      },
    ];

    return {
      pax,
      horas,
      tragosTotales,
      botellas750,
      hieloKg,
      bolsasHielo5kg,
      cristaleriaUnidades,
      garzonesCount,
      bartendersCount,
      garzonGross,
      bartenderGross,
      costoPorTragoNeto,
      margenPorPax,
      items,
    };
  }, [state]);

  const addCue = () => {
    onChange((prev) => ({
      ...prev,
      cues: [
        ...prev.cues,
        {
          id: `cue-${Date.now()}`,
          hora: '00:00',
          hito: 'Nuevo bloque operativo de salón/escenario',
          responsable: 'Productor en Terreno',
          completado: false,
        },
      ],
    }));
  };

  const updateCue = (
    id: string,
    patch: Partial<EventosWorkspaceState['cues'][number]>
  ) => {
    onChange((prev) => ({
      ...prev,
      cues: prev.cues.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
  };

  const removeCue = (id: string) => {
    onChange((prev) => ({
      ...prev,
      cues: prev.cues.filter((c) => c.id !== id),
    }));
  };

  return (
    <div className="space-y-6">
      {/* KPIs de alto impacto */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="glass-card">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Volumen Barra &amp; Botellas</span>
              <Wine className="h-4 w-4 text-[#1261E0]" />
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums">
              {calc.botellas750} bot.
            </div>
            <p className="text-[11px] text-muted-foreground">
              {calc.tragosTotales.toLocaleString('es-CL')} tragos · Costo{' '}
              <strong className="text-foreground">{formatCLP(calc.costoPorTragoNeto)}</strong>/trago
            </p>
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Hielo &amp; Cristalería (+10%)</span>
              <Snowflake className="h-4 w-4 text-[#0284C7]" />
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums">
              {calc.hieloKg} kg · {calc.cristaleriaUnidades} pzs
            </div>
            <p className="text-[11px] text-muted-foreground">
              {calc.bolsasHielo5kg} bolsas de 5kg · 2,5 copas/vasos por PAX
            </p>
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Brigada Operativa (1:12)</span>
              <Users className="h-4 w-4 text-indigo-600" />
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums">
              {calc.garzonesCount} Garz. + {calc.bartendersCount} Bar
            </div>
            <p className="text-[11px] text-muted-foreground">
              Gross-up SII 15,25%: {formatCLP(calc.garzonGross.bruto)} / garzón
            </p>
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Utilidad Neta / PAX</span>
              <GlassWater className="h-4 w-4 text-[#0D8A72]" />
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-[#0D8A72]">
              {formatCLP(calc.margenPorPax)}
            </div>
            <p className="text-[11px] text-muted-foreground">
              Sobre {calc.pax} invitados · Meta {state.margenObjetivoPct}%
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" data-tour-id="especialidad-workspace">
        {/* Calculadora PAX, Barra y Staff */}
        <Card className="glass-card lg:col-span-7">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">Escalador PAX, Barra &amp; Dotación SII</CardTitle>
                <CardDescription className="text-xs">
                  Ajuste asistentes, horas de barra y costos base con factura o boleta de honorarios.
                </CardDescription>
              </div>
              <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200/80 text-xs">
                <button
                  type="button"
                  onClick={() => onChange({ perfilConsumo: 'corporativo' })}
                  className={cn(
                    'px-2.5 py-1 rounded-lg font-medium transition-all',
                    state.perfilConsumo === 'corporativo'
                      ? 'bg-white shadow-2xs text-foreground font-semibold'
                      : 'text-muted-foreground'
                  )}
                >
                  Corporativo (1,5/h)
                </button>
                <button
                  type="button"
                  onClick={() => onChange({ perfilConsumo: 'celebracion' })}
                  className={cn(
                    'px-2.5 py-1 rounded-lg font-medium transition-all',
                    state.perfilConsumo === 'celebracion'
                      ? 'bg-white shadow-2xs text-foreground font-semibold'
                      : 'text-muted-foreground'
                  )}
                >
                  Fiesta / Gala (2,2/h)
                </button>
              </div>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Cantidad Invitados (PAX)</Label>
                <ChileanNumberInput
                  value={state.pax}
                  min={10}
                  max={5000}
                  onValueChange={(v) => onChange({ pax: v ?? 10 })}
                  className="font-mono font-semibold"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Horas Barra Abierta</Label>
                <ChileanNumberInput
                  value={state.horasBarra}
                  min={1}
                  max={14}
                  onValueChange={(v) => onChange({ horasBarra: v ?? 1 })}
                  className="font-mono"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Margen Comercial Meta (%)</Label>
                <ChileanNumberInput
                  value={state.margenObjetivoPct}
                  min={5}
                  max={75}
                  decimals={1}
                  onValueChange={(v) => onChange({ margenObjetivoPct: v ?? 35 })}
                  className="font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-slate-200/75">
              <div className="space-y-1.5">
                <Label className="text-xs">Costo Menú por PAX (Factura c/IVA)</Label>
                <ChileanNumberInput
                  value={state.costoMenuPorPaxFactura}
                  min={0}
                  onValueChange={(v) => onChange({ costoMenuPorPaxFactura: v ?? 0 })}
                  className="font-mono"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Costo Promedio Botella 750ml + Mixer (c/IVA)</Label>
                <ChileanNumberInput
                  value={state.costoBotella750Factura}
                  min={0}
                  onValueChange={(v) => onChange({ costoBotella750Factura: v ?? 0 })}
                  className="font-mono"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Bolsa Hielo 5kg (Factura c/IVA)</Label>
                <ChileanNumberInput
                  value={state.costoBolsaHielo5kgFactura}
                  min={0}
                  onValueChange={(v) => onChange({ costoBolsaHielo5kgFactura: v ?? 0 })}
                  className="font-mono"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Arriendo Cristalería Unitaria (Factura c/IVA)</Label>
                <ChileanNumberInput
                  value={state.costoArriendoCristaleriaUnitFactura}
                  min={0}
                  onValueChange={(v) => onChange({ costoArriendoCristaleriaUnitFactura: v ?? 0 })}
                  className="font-mono"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Turno Garzón Líquido (Boleta 15,25%)</Label>
                <ChileanNumberInput
                  value={state.pagoLiquidoGarzonTurno}
                  min={0}
                  onValueChange={(v) => onChange({ pagoLiquidoGarzonTurno: v ?? 0 })}
                  className="font-mono"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Turno Bartender Líquido (Boleta 15,25%)</Label>
                <ChileanNumberInput
                  value={state.pagoLiquidoBartenderTurno}
                  min={0}
                  onValueChange={(v) => onChange({ pagoLiquidoBartenderTurno: v ?? 0 })}
                  className="font-mono"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Minutero Run-of-Show */}
        <Card className="glass-card lg:col-span-5 flex flex-col">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <Clock className="h-4 w-4 text-[#1261E0]" />
                  Minutero Run-of-Show
                </CardTitle>
                <CardDescription className="text-xs">
                  Secuencia crítica de cocina, salón, barra y escenario.
                </CardDescription>
              </div>
              <Button type="button" size="sm" variant="outline" onClick={addCue} className="h-8 text-xs gap-1">
                <Plus className="h-3.5 w-3.5" />
                Hito
              </Button>
            </div>
          </CardHeader>

          <CardContent className="space-y-2.5 flex-1">
            {state.cues.map((cue) => (
              <div
                key={cue.id}
                className={cn(
                  'rounded-xl border p-2.5 space-y-2 transition-colors',
                  cue.completado
                    ? 'bg-emerald-50/40 border-emerald-200/80'
                    : 'bg-white/85 border-slate-200/85'
                )}
              >
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => updateCue(cue.id, { completado: !cue.completado })}
                    className={cn(
                      'h-5 w-5 rounded-full flex items-center justify-center shrink-0 transition-colors',
                      cue.completado
                        ? 'text-[#0D8A72] bg-[#0D8A72]/15'
                        : 'text-slate-400 hover:text-slate-600 border border-slate-300'
                    )}
                    title="Marcar hito completado"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  </button>
                  <Input
                    value={cue.hora}
                    onChange={(e) => updateCue(cue.id, { hora: e.target.value })}
                    className="h-7 w-18 text-xs font-mono px-2 bg-white"
                    aria-label="Hora hito"
                  />
                  <Input
                    value={cue.responsable}
                    onChange={(e) => updateCue(cue.id, { responsable: e.target.value })}
                    className="h-7 flex-1 text-xs px-2 bg-white"
                    placeholder="Responsable"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => removeCue(cue.id)}
                    className="h-7 w-7 text-muted-foreground hover:text-rose-600 shrink-0"
                    aria-label="Eliminar hito"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
                <Input
                  value={cue.hito}
                  onChange={(e) => updateCue(cue.id, { hito: e.target.value })}
                  className={cn(
                    'h-7 text-xs px-2.5 bg-white',
                    cue.completado && 'line-through text-muted-foreground'
                  )}
                  placeholder="Descripción del hito operativo"
                />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <QuotePushPanel
        defaultProjectTitle={`Evento ${calc.pax} PAX — Banquetería & Barra (${calc.horas}h)`}
        defaultLocationPlaceholder={state.cues[0] ? 'Salón Principal / Centro de Eventos' : ''}
        summaryDescription={`Cubicación especialista para ${calc.pax} PAX: ${calc.botellas750} botellas, ${calc.hieloKg}kg hielo, ${calc.garzonesCount} garzones y ${calc.bartendersCount} bartenders.`}
        items={calc.items}
      />
    </div>
  );
}

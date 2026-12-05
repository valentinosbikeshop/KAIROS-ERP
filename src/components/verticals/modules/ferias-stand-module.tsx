'use client';

import { useMemo } from 'react';
import {
  Ruler,
  Zap,
  Anchor,
  Users,
  AlertTriangle,
} from 'lucide-react';
import { honorariosGrossUp, netFromGross } from '@/lib/finance-core';
import { formatCLP, cn } from '@/lib/utils';
import {
  computeGainForTargetMargin,
  type CalculatedQuoteLineItem,
  type FeriasWorkspaceState,
  type StandLayoutType,
} from '@/lib/vertical-modules';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { ChileanNumberInput } from '@/components/ui/chilean-number-input';
import { QuotePushPanel } from '@/components/verticals/quote-push-panel';

interface Props {
  state: FeriasWorkspaceState;
  onChange: (
    updater:
      | Partial<FeriasWorkspaceState>
      | ((prev: FeriasWorkspaceState) => FeriasWorkspaceState)
  ) => void;
}

const STAND_TYPES: Array<{ id: StandLayoutType; label: string; desc: string }> = [
  { id: 'pasillo', label: 'Pasillo (3 muros)', desc: 'Frente + 2 fondos laterales' },
  { id: 'esquina', label: 'Esquina (2 muros)', desc: 'Frente + 1 lateral abierto' },
  { id: 'peninsula', label: 'Península (1 muro)', desc: '3 caras abiertas + cabezal' },
  { id: 'isla', label: 'Isla 360° (0 muros)', desc: '4 caras abiertas + rigging aéreo' },
];

export function FeriasStandModule({ state, onChange }: Props) {
  const calc = useMemo(() => {
    const frente = Math.max(1, state.frenteM || 1);
    const fondo = Math.max(1, state.fondoM || 1);
    const altura = Math.max(2, state.alturaMuroM || 2.5);
    const areaM2 = Math.round(frente * fondo * 10) / 10;
    const perimetroM = 2 * (frente + fondo);

    const metrosLinealesMuro =
      state.tipoStand === 'pasillo'
        ? frente + 2 * fondo
        : state.tipoStand === 'esquina'
        ? frente + fondo
        : state.tipoStand === 'peninsula'
        ? frente
        : 0;

    const areaGraficaMuroM2 = Math.ceil(metrosLinealesMuro * altura);
    const ledM2 = Math.max(0, state.pantallaLedM2 || 0);

    // Carga eléctrica recinto ferial: 45W/m² iluminación + 600W/m² LED + extras, +20% factor seguridad
    const wattsBrutos = areaM2 * 45 + ledM2 * 600 + Math.max(0, state.potenciaEquiposExtraW || 0);
    const kwRequeridos = Math.round(((wattsBrutos / 1000) * 1.2) * 10) / 10;
    const requiereTrifasico = kwRequeridos > 6;

    const puntosRigging = state.requiereRiggingAereo
      ? Math.max(4, Math.ceil(perimetroM / 3.5))
      : 0;

    const montajistasSugeridos = Math.max(2, Math.ceil(areaM2 / 9));
    const jornadas = Math.max(1, Math.round(state.jornadasMontajeDesmontaje || 2));
    const factorNocturno = state.turnoMontajeNocturno ? 1.35 : 1;
    const pagoLiquidoAjustado = Math.round(
      (state.pagoLiquidoMontajistaJornada || 0) * factorNocturno
    );
    const montajistaGross = honorariosGrossUp(pagoLiquidoAjustado);

    const items: CalculatedQuoteLineItem[] = [
      {
        key: 'fe-estructura-piso',
        servicio: `Estructura Stand ${state.tipoStand.toUpperCase()} (${frente}×${fondo}m = ${areaM2} m²)`,
        detalle: `Tarima nivelada alfombrada, counter recepción y empalme eléctrico ${kwRequeridos} kW (${requiereTrifasico ? 'Trifásico 380V' : 'Monofásico 220V'})`,
        tipo_evento: 'Estructuras & Carpintería',
        cantidad: Math.ceil(areaM2),
        costoUnit: state.costoTarimaAlfombraM2Factura || 0,
        gananciaUnit: computeGainForTargetMargin(
          netFromGross(state.costoTarimaAlfombraM2Factura || 0),
          state.margenObjetivoPct
        ),
        tipo_doc_costo: 'factura',
      },
    ];

    if (areaGraficaMuroM2 > 0) {
      items.push({
        key: 'fe-grafica-muros',
        servicio: `Carpintería Muros & Gráfica Gran Formato (${areaGraficaMuroM2} m²)`,
        detalle: `${metrosLinealesMuro.toFixed(1)} ml de muro × ${altura}m alto en Trovicel / tela tensada`,
        tipo_evento: 'Gráfica & Impresión',
        cantidad: areaGraficaMuroM2,
        costoUnit: state.costoGraficaMuroM2Factura || 0,
        gananciaUnit: computeGainForTargetMargin(
          netFromGross(state.costoGraficaMuroM2Factura || 0),
          state.margenObjetivoPct
        ),
        tipo_doc_costo: 'factura',
      });
    }

    if (ledM2 > 0) {
      items.push({
        key: 'fe-pantalla-led',
        servicio: `Pantalla LED Pitch Fino (${ledM2} m²) + Procesador Video`,
        detalle: `Consumo ${((ledM2 * 600) / 1000).toFixed(1)} kW integrado en balance eléctrico`,
        tipo_evento: 'Pantallas & Audio',
        cantidad: Math.ceil(ledM2),
        costoUnit: state.costoLedM2Factura || 0,
        gananciaUnit: computeGainForTargetMargin(
          netFromGross(state.costoLedM2Factura || 0),
          state.margenObjetivoPct
        ),
        tipo_doc_costo: 'factura',
      });
    }

    if (puntosRigging > 0) {
      items.push({
        key: 'fe-rigging',
        servicio: `Cenefa Aérea Truss & Puntos de Rigging (${puntosRigging} pts)`,
        detalle: `Perímetro aéreo ${perimetroM.toFixed(1)}m con tecles certificados recinto ferial`,
        tipo_evento: 'Estructuras & Carpintería',
        cantidad: puntosRigging,
        costoUnit: state.costoPuntoRiggingFactura || 0,
        gananciaUnit: computeGainForTargetMargin(
          netFromGross(state.costoPuntoRiggingFactura || 0),
          state.margenObjetivoPct
        ),
        tipo_doc_costo: 'factura',
      });
    }

    const totalTurnosHombre = montajistasSugeridos * jornadas;
    items.push({
      key: 'fe-cuadrilla-montaje',
      servicio: `Cuadrilla Montaje & Desmontaje ${state.turnoMontajeNocturno ? 'Nocturno (+35%)' : 'Diurno'} (${montajistasSugeridos} pax × ${jornadas} jorn.)`,
      detalle: `EPP acreditado en recinto + gross-up SII 15,25% (${formatCLP(montajistaGross.bruto)}/jornada)`,
      tipo_evento: 'Cuadrilla Montaje',
      cantidad: totalTurnosHombre,
      costoUnit: montajistaGross.bruto,
      gananciaUnit: computeGainForTargetMargin(montajistaGross.bruto, state.margenObjetivoPct),
      tipo_doc_costo: 'boleta',
    });

    const utilidadTotal = items.reduce((s, i) => s + i.gananciaUnit * i.cantidad, 0);
    const margenPorM2 = areaM2 > 0 ? Math.round(utilidadTotal / areaM2) : 0;

    return {
      areaM2,
      metrosLinealesMuro,
      areaGraficaMuroM2,
      kwRequeridos,
      requiereTrifasico,
      puntosRigging,
      montajistasSugeridos,
      margenPorM2,
      items,
    };
  }, [state]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="glass-card">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Superficie &amp; Gráfica</span>
              <Ruler className="h-4 w-4 text-[#0284C7]" />
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums">
              {calc.areaM2} m² planta
            </div>
            <p className="text-[11px] text-muted-foreground">
              {calc.areaGraficaMuroM2} m² muro gráfico ({calc.metrosLinealesMuro.toFixed(1)} ml)
            </p>
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Potencia Eléctrica (+20%)</span>
              <Zap
                className={cn(
                  'h-4 w-4',
                  calc.requiereTrifasico ? 'text-amber-600' : 'text-[#0D8A72]'
                )}
              />
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums">
              {calc.kwRequeridos} kW
            </div>
            <p className="text-[11px] text-muted-foreground">
              {calc.requiereTrifasico ? (
                <span className="text-amber-700 font-semibold inline-flex items-center gap-1">
                  <AlertTriangle className="h-3 w-3" /> Empalme Trifásico 380V
                </span>
              ) : (
                'Empalme Monofásico 220V estándar'
              )}
            </p>
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Rigging &amp; Cuadrilla</span>
              <Anchor className="h-4 w-4 text-indigo-600" />
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums">
              {calc.puntosRigging} pts · {calc.montajistasSugeridos} pax
            </div>
            <p className="text-[11px] text-muted-foreground">
              Ventana {state.turnoMontajeNocturno ? 'Nocturna (+35%)' : 'Diurna normal'}
            </p>
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Utilidad Neta / m²</span>
              <Users className="h-4 w-4 text-[#0D8A72]" />
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-[#0D8A72]">
              {formatCLP(calc.margenPorM2)}/m²
            </div>
            <p className="text-[11px] text-muted-foreground">
              Meta comercial {state.margenObjetivoPct}% sobre venta neta
            </p>
          </CardContent>
        </Card>
      </div>

      <Card className="glass-card" data-tour-id="especialidad-workspace">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">
                Configurador Geométrico de Stand, Energía kW &amp; Ventana Ferial
              </CardTitle>
              <CardDescription className="text-xs">
                Seleccione la tipología del lote ferial para cubicar automáticamente muros, gráfica, puntos colgados y cuadrillas.
              </CardDescription>
            </div>
            <Badge variant="outline" className="font-mono text-xs">
              {state.frenteM}m × {state.fondoM}m · h={state.alturaMuroM}m
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {STAND_TYPES.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => onChange({ tipoStand: st.id })}
                className={cn(
                  'text-left rounded-xl border p-3 transition-all',
                  state.tipoStand === st.id
                    ? 'border-[#0284C7] bg-[#0284C7]/[0.06] shadow-2xs'
                    : 'border-slate-200/80 bg-white/80 hover:bg-white'
                )}
              >
                <div className="text-xs font-semibold text-foreground">{st.label}</div>
                <div className="text-[11px] text-muted-foreground mt-0.5">{st.desc}</div>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Frente (m)</Label>
              <ChileanNumberInput
                value={state.frenteM}
                min={1}
                max={50}
                decimals={1}
                onValueChange={(v) => onChange({ frenteM: v ?? 3 })}
                className="h-9 font-mono text-xs font-semibold"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Fondo (m)</Label>
              <ChileanNumberInput
                value={state.fondoM}
                min={1}
                max={50}
                decimals={1}
                onValueChange={(v) => onChange({ fondoM: v ?? 3 })}
                className="h-9 font-mono text-xs font-semibold"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Altura Muros (m)</Label>
              <ChileanNumberInput
                value={state.alturaMuroM}
                min={2}
                max={6}
                decimals={1}
                onValueChange={(v) => onChange({ alturaMuroM: v ?? 2.5 })}
                className="h-9 font-mono text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Pantalla LED (m²)</Label>
              <ChileanNumberInput
                value={state.pantallaLedM2}
                min={0}
                max={100}
                decimals={1}
                onValueChange={(v) => onChange({ pantallaLedM2: v ?? 0 })}
                className="h-9 font-mono text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Cafeteras / Extras (W)</Label>
              <ChileanNumberInput
                value={state.potenciaEquiposExtraW}
                min={0}
                max={50000}
                onValueChange={(v) => onChange({ potenciaEquiposExtraW: v ?? 0 })}
                className="h-9 font-mono text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Margen Meta (%)</Label>
              <ChileanNumberInput
                value={state.margenObjetivoPct}
                min={5}
                max={75}
                decimals={1}
                onValueChange={(v) => onChange({ margenObjetivoPct: v ?? 38 })}
                className="h-9 font-mono text-xs"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onChange({ requiereRiggingAereo: !state.requiereRiggingAereo })}
              className={cn(
                'px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors',
                state.requiereRiggingAereo
                  ? 'bg-indigo-50 border-indigo-300 text-indigo-800 font-semibold'
                  : 'bg-white border-slate-200 text-muted-foreground'
              )}
            >
              {state.requiereRiggingAereo ? '✓ Cenefa / Rigging Aéreo Activo' : '+ Incluir Rigging Aéreo'}
            </button>

            <button
              type="button"
              onClick={() => onChange({ turnoMontajeNocturno: !state.turnoMontajeNocturno })}
              className={cn(
                'px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors',
                state.turnoMontajeNocturno
                  ? 'bg-amber-50 border-amber-300 text-amber-800 font-semibold'
                  : 'bg-white border-slate-200 text-muted-foreground'
              )}
            >
              {state.turnoMontajeNocturno
                ? '✓ Ventana Montaje Nocturno (+35% recargo)'
                : 'Ventana Montaje Diurno Estándar'}
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-3 border-t border-slate-200/75">
            <div className="space-y-1">
              <Label className="text-xs">Tarima/Piso m² (c/IVA)</Label>
              <ChileanNumberInput
                value={state.costoTarimaAlfombraM2Factura}
                min={0}
                onValueChange={(v) => onChange({ costoTarimaAlfombraM2Factura: v ?? 0 })}
                className="h-8 font-mono text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Muro+Gráfica m² (c/IVA)</Label>
              <ChileanNumberInput
                value={state.costoGraficaMuroM2Factura}
                min={0}
                onValueChange={(v) => onChange({ costoGraficaMuroM2Factura: v ?? 0 })}
                className="h-8 font-mono text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">LED Pitch m² (c/IVA)</Label>
              <ChileanNumberInput
                value={state.costoLedM2Factura}
                min={0}
                onValueChange={(v) => onChange({ costoLedM2Factura: v ?? 0 })}
                className="h-8 font-mono text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Punto Rigging (c/IVA)</Label>
              <ChileanNumberInput
                value={state.costoPuntoRiggingFactura}
                min={0}
                onValueChange={(v) => onChange({ costoPuntoRiggingFactura: v ?? 0 })}
                className="h-8 font-mono text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Jornada Montajista Líq.</Label>
              <ChileanNumberInput
                value={state.pagoLiquidoMontajistaJornada}
                min={0}
                onValueChange={(v) => onChange({ pagoLiquidoMontajistaJornada: v ?? 0 })}
                className="h-8 font-mono text-xs"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <QuotePushPanel
        defaultProjectTitle={`Stand ${state.tipoStand.toUpperCase()} ${calc.areaM2} m² (${state.frenteM}×${state.fondoM}m)`}
        defaultLocationPlaceholder="Espacio Riesco / Centro Parque"
        summaryDescription={`Stand ${state.tipoStand} de ${calc.areaM2} m², ${calc.areaGraficaMuroM2} m² gráfica, potencia ${calc.kwRequeridos} kW (${calc.requiereTrifasico ? 'Trifásico' : 'Monofásico'}) y ${calc.puntosRigging} puntos rigging.`}
        items={calc.items}
      />
    </div>
  );
}

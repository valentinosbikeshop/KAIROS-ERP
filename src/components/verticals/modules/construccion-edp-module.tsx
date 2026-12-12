'use client';

import { useMemo } from 'react';
import {
  HardHat,
  FileCheck2,
  ShieldAlert,
  TrendingUp,
  Plus,
  Trash2,
} from 'lucide-react';
import { netFromGross } from '@/lib/finance-core';
import { DEFAULT_UF_RATE_CLP } from '@/lib/constants';
import { formatCLP, formatCurrencyAmount } from '@/lib/utils';
import type {
  CalculatedQuoteLineItem,
  ConstruccionWorkspaceState,
} from '@/lib/vertical-modules';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ChileanNumberInput } from '@/components/ui/chilean-number-input';
import { QuotePushPanel } from '@/components/verticals/quote-push-panel';

interface Props {
  state: ConstruccionWorkspaceState;
  ufRateClp: number;
  onChange: (
    updater:
      | Partial<ConstruccionWorkspaceState>
      | ((prev: ConstruccionWorkspaceState) => ConstruccionWorkspaceState)
  ) => void;
}

export function ConstruccionEdpModule({ state, ufRateClp, onChange }: Props) {
  const safeUf = ufRateClp > 1000 ? ufRateClp : DEFAULT_UF_RATE_CLP;

  const calc = useMemo(() => {
    let contratoTotalNeto = 0;
    let avanceAcumuladoAnteriorNeto = 0;
    let avanceAcumuladoActualNeto = 0;
    let edpPeriodoPartidasNeto = 0;

    const rows = state.partidas.map((p) => {
      const qty = Math.max(0, p.cantidad || 0);
      const ventaUnitNeto = Math.max(0, p.precioVentaUnitNeto || 0);
      const subtotalContrato = Math.round(qty * ventaUnitNeto);

      const antPct = Math.min(100, Math.max(0, p.avanceAnteriorPct || 0));
      const actPct = Math.min(100, Math.max(antPct, p.avanceActualPct || 0));
      const deltaPct = Math.max(0, actPct - antPct);

      const montoPeriodoNeto = Math.round(subtotalContrato * (deltaPct / 100));
      const costoPeriodoFactura = Math.round(
        qty * Math.max(0, p.costoUnitFactura || 0) * (deltaPct / 100)
      );

      contratoTotalNeto += subtotalContrato;
      avanceAcumuladoAnteriorNeto += Math.round(subtotalContrato * (antPct / 100));
      avanceAcumuladoActualNeto += Math.round(subtotalContrato * (actPct / 100));
      edpPeriodoPartidasNeto += montoPeriodoNeto;

      return {
        ...p,
        subtotalContrato,
        antPct,
        actPct,
        deltaPct,
        montoPeriodoNeto,
        costoPeriodoFactura,
      };
    });

    const extrasNeto = Math.max(0, state.obrasExtraordinariasNeto || 0);
    const edpBrutoPeriodoNeto = edpPeriodoPartidasNeto + extrasNeto;

    const anticipoPct = Math.min(50, Math.max(0, state.anticipoPactadoPct || 0));
    const retencionPct = Math.min(20, Math.max(0, state.retencionGarantiaPct || 0));

    const amortizacionAnticipo = Math.round(edpBrutoPeriodoNeto * (anticipoPct / 100));
    const retencionGarantiaPeriodo = Math.round(edpBrutoPeriodoNeto * (retencionPct / 100));

    const netoAFacturarEdp = Math.max(
      0,
      edpBrutoPeriodoNeto - amortizacionAnticipo - retencionGarantiaPeriodo
    );
    const ivaEdp = Math.round(netoAFacturarEdp * 0.19);
    const totalLiquidoConIvaEdp = netoAFacturarEdp + ivaEdp;

    const fondoGarantiaAcumulado = Math.round(
      (avanceAcumuladoActualNeto + extrasNeto) * (retencionPct / 100)
    );
    const anticipoTotalObra = Math.round(contratoTotalNeto * (anticipoPct / 100));
    const anticipoAmortizadoAcum = Math.round(avanceAcumuladoActualNeto * (anticipoPct / 100));
    const saldoAnticipoPorAmortizar = Math.max(0, anticipoTotalObra - anticipoAmortizadoAcum);

    const avanceFisicoPonderadoPct =
      contratoTotalNeto > 0 ? (avanceAcumuladoActualNeto / contratoTotalNeto) * 100 : 0;

    // Convertir partidas con avance > 0 en el período a líneas de cotización/EDP
    const factorDeduccion =
      edpBrutoPeriodoNeto > 0 ? netoAFacturarEdp / edpBrutoPeriodoNeto : 1;

    const items: CalculatedQuoteLineItem[] = rows
      .filter((r) => r.deltaPct > 0 && r.montoPeriodoNeto > 0)
      .map((r) => {
        const netoAjustado = Math.round(r.montoPeriodoNeto * factorDeduccion);
        const costoNetoPeriodo = netFromGross(r.costoPeriodoFactura);
        return {
          key: `edp-row-${r.id}`,
          servicio: `EDP #${state.numeroEdp}: ${r.partida} (+${r.deltaPct.toFixed(1)}% avance)`,
          detalle: `Avance ${r.antPct}% → ${r.actPct}% sobre ${r.cantidad} ${r.unidad} (deduce ${anticipoPct}% anticipo y ${retencionPct}% retención)`,
          tipo_evento: 'Obra Gruesa',
          cantidad: 1,
          costoUnit: r.costoPeriodoFactura,
          gananciaUnit: Math.max(0, netoAjustado - costoNetoPeriodo),
          tipo_doc_costo: 'factura',
        };
      });

    if (extrasNeto > 0) {
      const extraNetoAjustado = Math.round(extrasNeto * factorDeduccion);
      const costoExtraFactura = Math.max(0, state.costoObrasExtraFactura || 0);
      items.push({
        key: 'edp-extras',
        servicio: `EDP #${state.numeroEdp}: Obras Extraordinarias / Adicionales Aprobados`,
        detalle: `Adicionales del período afectos a certificado de obra`,
        tipo_evento: 'Terminaciones',
        cantidad: 1,
        costoUnit: costoExtraFactura,
        gananciaUnit: Math.max(0, extraNetoAjustado - netFromGross(costoExtraFactura)),
        tipo_doc_costo: 'factura',
      });
    }

    return {
      rows,
      contratoTotalNeto,
      avanceAcumuladoAnteriorNeto,
      avanceAcumuladoActualNeto,
      edpBrutoPeriodoNeto,
      amortizacionAnticipo,
      retencionGarantiaPeriodo,
      netoAFacturarEdp,
      ivaEdp,
      totalLiquidoConIvaEdp,
      fondoGarantiaAcumulado,
      saldoAnticipoPorAmortizar,
      avanceFisicoPonderadoPct,
      items,
    };
  }, [state]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="glass-card">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Neto a Facturar EDP #{state.numeroEdp}</span>
              <FileCheck2 className="h-4 w-4 text-[#0D8A72]" />
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-[#0D8A72]">
              {formatCLP(calc.netoAFacturarEdp)}
            </div>
            <p className="text-[11px] text-muted-foreground font-mono">
              {formatCurrencyAmount(calc.netoAFacturarEdp, 'UF', safeUf)} · c/IVA {formatCLP(calc.totalLiquidoConIvaEdp)}
            </p>
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Avance Físico Ponderado</span>
              <TrendingUp className="h-4 w-4 text-[#1261E0]" />
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums">
              {calc.avanceFisicoPonderadoPct.toFixed(1)}%
            </div>
            <p className="text-[11px] text-muted-foreground">
              Contrato base: {formatCLP(calc.contratoTotalNeto)} neto
            </p>
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Fondo Garantía Retenido ({state.retencionGarantiaPct}%)</span>
              <ShieldAlert className="h-4 w-4 text-amber-600" />
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums">
              {formatCLP(calc.fondoGarantiaAcumulado)}
            </div>
            <p className="text-[11px] text-muted-foreground">
              Retención este EDP: −{formatCLP(calc.retencionGarantiaPeriodo)}
            </p>
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Saldo Anticipo por Amortizar</span>
              <HardHat className="h-4 w-4 text-slate-700" />
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums">
              {formatCLP(calc.saldoAnticipoPorAmortizar)}
            </div>
            <p className="text-[11px] text-muted-foreground">
              Amortiza este EDP: −{formatCLP(calc.amortizacionAnticipo)}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-6" data-tour-id="especialidad-workspace">
        <Card className="glass-card">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">
                  Planilla de Avance por Partida — Estado de Pago N° {state.numeroEdp}
                </CardTitle>
                <CardDescription className="text-xs">
                  Ingrese el % de avance acumulado actual; el sistema calcula el delta certificable del período en CLP y UF ({formatCLP(safeUf)}).
                </CardDescription>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  onChange((prev) => ({
                    ...prev,
                    partidas: [
                      ...prev.partidas,
                      {
                        id: `edp-${Date.now()}`,
                        partida: 'Nueva partida constructiva',
                        unidad: 'm²',
                        cantidad: 25,
                        costoUnitFactura: 18000,
                        precioVentaUnitNeto: 24500,
                        avanceAnteriorPct: 0,
                        avanceActualPct: 50,
                      },
                    ],
                  }))
                }
                className="h-8 text-xs gap-1"
              >
                <Plus className="h-3.5 w-3.5" />
                Agregar Partida
              </Button>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">N° Estado de Pago</Label>
                <ChileanNumberInput
                  value={state.numeroEdp}
                  min={1}
                  max={99}
                  onValueChange={(v) => onChange({ numeroEdp: v ?? 1 })}
                  className="h-9 font-mono text-xs"
                />
              </div>
              <div className="sm:col-span-2 space-y-1">
                <Label className="text-xs">Mandante / Inmobiliaria</Label>
                <Input
                  value={state.mandante}
                  onChange={(e) => onChange({ mandante: e.target.value })}
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">% Anticipo Pactado</Label>
                <ChileanNumberInput
                  value={state.anticipoPactadoPct}
                  min={0}
                  max={50}
                  decimals={1}
                  onValueChange={(v) => onChange({ anticipoPactadoPct: v ?? 0 })}
                  className="h-9 font-mono text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">% Retención Garantía</Label>
                <ChileanNumberInput
                  value={state.retencionGarantiaPct}
                  min={0}
                  max={15}
                  decimals={1}
                  onValueChange={(v) => onChange({ retencionGarantiaPct: v ?? 5 })}
                  className="h-9 font-mono text-xs"
                />
              </div>
            </div>

            <div className="space-y-2">
              {calc.rows.map((row) => (
                <div
                  key={row.id}
                  className="grid grid-cols-1 lg:grid-cols-12 gap-2 items-center rounded-xl border border-slate-200/85 bg-white/90 p-2.5 text-xs"
                >
                  <div className="lg:col-span-4">
                    <Input
                      value={row.partida}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          partidas: prev.partidas.map((p) =>
                            p.id === row.id ? { ...p, partida: e.target.value } : p
                          ),
                        }))
                      }
                      className="h-8 text-xs bg-white"
                    />
                  </div>
                  <div className="grid grid-cols-2 lg:col-span-2 gap-1.5">
                    <ChileanNumberInput
                      value={row.cantidad}
                      min={1}
                      decimals={1}
                      onValueChange={(v) =>
                        onChange((prev) => ({
                          ...prev,
                          partidas: prev.partidas.map((p) =>
                            p.id === row.id ? { ...p, cantidad: v ?? 1 } : p
                          ),
                        }))
                      }
                      className="h-8 text-xs font-mono bg-white"
                      title="Cantidad"
                    />
                    <Input
                      value={row.unidad}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          partidas: prev.partidas.map((p) =>
                            p.id === row.id ? { ...p, unidad: e.target.value } : p
                          ),
                        }))
                      }
                      className="h-8 text-xs text-center bg-white"
                      title="Unidad"
                    />
                  </div>
                  <div className="lg:col-span-2">
                    <ChileanNumberInput
                      value={row.precioVentaUnitNeto}
                      min={0}
                      onValueChange={(v) =>
                        onChange((prev) => ({
                          ...prev,
                          partidas: prev.partidas.map((p) =>
                            p.id === row.id ? { ...p, precioVentaUnitNeto: v ?? 0 } : p
                          ),
                        }))
                      }
                      className="h-8 text-xs font-mono bg-white"
                      title="Precio unitario contrato neto"
                    />
                  </div>
                  <div className="grid grid-cols-2 lg:col-span-2 gap-1.5">
                    <ChileanNumberInput
                      value={row.avanceAnteriorPct}
                      min={0}
                      max={100}
                      decimals={1}
                      onValueChange={(v) =>
                        onChange((prev) => ({
                          ...prev,
                          partidas: prev.partidas.map((p) =>
                            p.id === row.id ? { ...p, avanceAnteriorPct: v ?? 0 } : p
                          ),
                        }))
                      }
                      className="h-8 text-xs font-mono bg-white"
                      title="% Avance Anterior"
                    />
                    <ChileanNumberInput
                      value={row.avanceActualPct}
                      min={0}
                      max={100}
                      decimals={1}
                      onValueChange={(v) =>
                        onChange((prev) => ({
                          ...prev,
                          partidas: prev.partidas.map((p) =>
                            p.id === row.id ? { ...p, avanceActualPct: v ?? 0 } : p
                          ),
                        }))
                      }
                      className="h-8 text-xs font-mono bg-white font-semibold"
                      title="% Avance Actual"
                    />
                  </div>
                  <div className="lg:col-span-2 flex items-center justify-between gap-1 pl-1">
                    <div className="text-right flex-1 font-mono tabular-nums">
                      <Badge variant="outline" className="text-[10px] py-0 px-1.5 mb-0.5">
                        +{row.deltaPct.toFixed(0)}%
                      </Badge>
                      <div className="font-semibold text-foreground">
                        {formatCLP(row.montoPeriodoNeto)}
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          partidas: prev.partidas.filter((p) => p.id !== row.id),
                        }))
                      }
                      className="h-7 w-7 text-muted-foreground hover:text-rose-600 shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
              <p className="text-[11px] text-muted-foreground px-1">
                Columnas: Partida · Cubicación y Unidad · P. Unit. Neto Contrato · % Anterior / % Actual · Avance Neto Período.
              </p>
            </div>

            {/* Certificado Resumen EDP */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">Obras Extraordinarias Período (Neto)</Label>
                  <ChileanNumberInput
                    value={state.obrasExtraordinariasNeto}
                    min={0}
                    onValueChange={(v) => onChange({ obrasExtraordinariasNeto: v ?? 0 })}
                    className="h-8 font-mono text-xs bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Costo Directo Extras (Factura c/IVA)</Label>
                  <ChileanNumberInput
                    value={state.costoObrasExtraFactura}
                    min={0}
                    onValueChange={(v) => onChange({ costoObrasExtraFactura: v ?? 0 })}
                    className="h-8 font-mono text-xs bg-white"
                  />
                </div>
              </div>

              <div className="space-y-1.5 font-mono tabular-nums">
                <div className="flex justify-between text-muted-foreground">
                  <span className="font-sans">Avance Acumulado Anterior:</span>
                  <span>{formatCLP(calc.avanceAcumuladoAnteriorNeto)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-sans text-muted-foreground">(+) Avance Presente EDP + Extras:</span>
                  <span className="font-semibold">{formatCLP(calc.edpBrutoPeriodoNeto)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-200/80 pt-1 text-slate-800">
                  <span className="font-sans font-medium">(=) Avance Acumulado a la Fecha:</span>
                  <span className="font-semibold">
                    {formatCLP(
                      calc.avanceAcumuladoActualNeto +
                        Math.max(0, state.obrasExtraordinariasNeto || 0)
                    )}
                  </span>
                </div>
                <div className="flex justify-between text-rose-700">
                  <span className="font-sans">(-) Amortización Anticipo ({state.anticipoPactadoPct}%):</span>
                  <span>-{formatCLP(calc.amortizacionAnticipo)}</span>
                </div>
                <div className="flex justify-between text-amber-700">
                  <span className="font-sans">(-) Retención Garantía ({state.retencionGarantiaPct}%):</span>
                  <span>-{formatCLP(calc.retencionGarantiaPeriodo)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-300 pt-1.5 text-sm font-bold text-[#0D8A72]">
                  <span className="font-sans">(=) Certificado Neto EDP #{state.numeroEdp}:</span>
                  <span>
                    {formatCLP(calc.netoAFacturarEdp)} ({formatCurrencyAmount(calc.netoAFacturarEdp, 'UF', safeUf)})
                  </span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <QuotePushPanel
        defaultProjectTitle={`Estado de Pago N°${state.numeroEdp} — ${state.mandante}`}
        defaultClientPlaceholder={state.mandante}
        summaryDescription={`Certificado EDP #${state.numeroEdp}: Avance físico ${calc.avanceFisicoPonderadoPct.toFixed(1)}%, neto facturable ${formatCLP(calc.netoAFacturarEdp)} (${formatCurrencyAmount(calc.netoAFacturarEdp, 'UF', safeUf)}).`}
        items={calc.items}
      />
    </div>
  );
}

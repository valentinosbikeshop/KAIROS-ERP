'use client';

import { useMemo } from 'react';
import {
  ChefHat,
  Scale,
  ShoppingBasket,
  TrendingUp,
  Plus,
  Trash2,
} from 'lucide-react';
import { netFromGross } from '@/lib/finance-core';
import { formatCLP } from '@/lib/utils';
import type {
  CalculatedQuoteLineItem,
  CateringWorkspaceState,
} from '@/lib/vertical-modules';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ChileanNumberInput } from '@/components/ui/chilean-number-input';
import { QuotePushPanel } from '@/components/verticals/quote-push-panel';

interface Props {
  state: CateringWorkspaceState;
  onChange: (
    updater:
      | Partial<CateringWorkspaceState>
      | ((prev: CateringWorkspaceState) => CateringWorkspaceState)
  ) => void;
}

export function CateringEscandalloModule({ state, onChange }: Props) {
  const calc = useMemo(() => {
    const raciones = Math.max(1, Math.round(state.racionesContrato || 1));
    const foodCostMetaPct = Math.min(75, Math.max(10, state.foodCostObjetivoPct || 32));
    const rutas = Math.max(1, Math.round(state.rutasDespacho || 1));

    let costoInsumosNetoPorRacion = 0;
    let costoInsumosFacturaPorRacion = 0;
    let gramajePlatoServidoG = 0;

    const shoppingRows = state.ingredientes.map((ing) => {
      const gramajeNeto = Math.max(0, ing.gramajeNetoPorcionG || 0);
      const merma = Math.min(75, Math.max(0, ing.mermaPct || 0));
      const factorRendimiento = Math.max(0.15, 1 - merma / 100);

      const precioKgFactura = Math.max(0, ing.precioCompraKgFactura || 0);
      const precioKgNeto = netFromGross(precioKgFactura);
      // Costo efectivo considerando pérdida por limpieza/cocción
      const costoEfectivoKgNeto = precioKgNeto / factorRendimiento;
      const costoEfectivoKgFactura = precioKgFactura / factorRendimiento;

      const costoPorcionNeto = (gramajeNeto / 1000) * costoEfectivoKgNeto;
      const costoPorcionFactura = (gramajeNeto / 1000) * costoEfectivoKgFactura;
      const compraBrutaKgTotal = (gramajeNeto * raciones) / (1000 * factorRendimiento);

      costoInsumosNetoPorRacion += costoPorcionNeto;
      costoInsumosFacturaPorRacion += costoPorcionFactura;
      gramajePlatoServidoG += gramajeNeto;

      return {
        ...ing,
        precioKgNeto,
        costoEfectivoKgNeto: Math.round(costoEfectivoKgNeto),
        costoPorcionNeto: Math.round(costoPorcionNeto),
        compraBrutaKgTotal,
        costoCompraTotalFactura: Math.round(compraBrutaKgTotal * precioKgFactura),
      };
    });

    const packagingNetoUnit = netFromGross(state.costoPackagingUnitFactura || 0);
    const costoAlimentoYEnvaseNetoUnit = Math.round(
      costoInsumosNetoPorRacion + packagingNetoUnit
    );
    const costoAlimentoYEnvaseFacturaUnit = Math.round(
      costoInsumosFacturaPorRacion + (state.costoPackagingUnitFactura || 0)
    );

    const despachoNetoPorRacion = Math.round(
      (rutas * netFromGross(state.costoDespachoLoteFactura || 0)) / raciones
    );
    const costoTotalRacionNeto = costoAlimentoYEnvaseNetoUnit + despachoNetoPorRacion;

    // Precio venta neto por ración según Food Cost objetivo sobre insumos + envase
    const precioVentaSugeridoNetoUnit = Math.round(
      costoAlimentoYEnvaseNetoUnit / (foodCostMetaPct / 100)
    );
    const gananciaPorRacion = Math.max(
      0,
      precioVentaSugeridoNetoUnit - costoAlimentoYEnvaseNetoUnit
    );

    const gananciaRutaDespacho = Math.round(
      netFromGross(state.costoDespachoLoteFactura || 0) * 0.35
    );

    const foodCostRealPct =
      precioVentaSugeridoNetoUnit > 0
        ? (costoInsumosNetoPorRacion / precioVentaSugeridoNetoUnit) * 100
        : 0;

    const utilidadContratoTotal =
      raciones * gananciaPorRacion + rutas * gananciaRutaDespacho;

    const items: CalculatedQuoteLineItem[] = [
      {
        key: 'cat-raciones',
        servicio: `${state.nombreReceta} (${gramajePlatoServidoG}g servidos)`,
        detalle: `Escandallo exacto con merma controlada + packaging individual (${raciones} raciones)`,
        tipo_evento: 'Menú Corporativo',
        cantidad: raciones,
        costoUnit: costoAlimentoYEnvaseFacturaUnit,
        gananciaUnit: gananciaPorRacion,
        tipo_doc_costo: 'factura',
      },
    ];

    if ((state.costoDespachoLoteFactura || 0) > 0 && rutas > 0) {
      items.push({
        key: 'cat-despacho',
        servicio: `Logística en Furgón Refrigerado Certificado (${rutas} rutas)`,
        detalle: `Cadena de frío 0°C–4°C prorrateada (${formatCLP(despachoNetoPorRacion)} neto/ración)`,
        tipo_evento: 'Despacho Refrigerado',
        cantidad: rutas,
        costoUnit: state.costoDespachoLoteFactura || 0,
        gananciaUnit: gananciaRutaDespacho,
        tipo_doc_costo: 'factura',
      });
    }

    return {
      raciones,
      gramajePlatoServidoG,
      costoInsumosNetoPorRacion: Math.round(costoInsumosNetoPorRacion),
      costoTotalRacionNeto,
      precioVentaSugeridoNetoUnit,
      foodCostRealPct,
      utilidadContratoTotal,
      shoppingRows,
      items,
    };
  }, [state]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="glass-card">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Costo Neto / Ración</span>
              <ChefHat className="h-4 w-4 text-slate-700" />
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums">
              {formatCLP(calc.costoTotalRacionNeto)}
            </div>
            <p className="text-[11px] text-muted-foreground">
              Insumos c/merma: {formatCLP(calc.costoInsumosNetoPorRacion)} · {calc.gramajePlatoServidoG}g netos
            </p>
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Precio Venta Sugerido (ex-IVA)</span>
              <Scale className="h-4 w-4 text-[#1261E0]" />
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-[#0F4FB8]">
              {formatCLP(calc.precioVentaSugeridoNetoUnit)}
            </div>
            <p className="text-[11px] text-muted-foreground">
              Food Cost materia prima: <strong>{calc.foodCostRealPct.toFixed(1)}%</strong>
            </p>
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Abastecimiento Total Bruto</span>
              <ShoppingBasket className="h-4 w-4 text-[#0284C7]" />
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums">
              {calc.shoppingRows
                .reduce((s, r) => s + r.compraBrutaKgTotal, 0)
                .toFixed(1)}{' '}
              kg
            </div>
            <p className="text-[11px] text-muted-foreground">
              Para {calc.raciones.toLocaleString('es-CL')} raciones incluyendo merma
            </p>
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Utilidad Neta Lote / Contrato</span>
              <TrendingUp className="h-4 w-4 text-[#0D8A72]" />
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-[#0D8A72]">
              {formatCLP(calc.utilidadContratoTotal)}
            </div>
            <p className="text-[11px] text-muted-foreground">
              IVA Crédito recuperable 100% con factura
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" data-tour-id="especialidad-workspace">
        {/* Escandallo de Ingredientes */}
        <Card className="glass-card lg:col-span-8">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">Escandallo Técnico &amp; Rendimiento Merma (%)</CardTitle>
                <CardDescription className="text-xs">
                  Costo Efectivo = Precio Neto kg / (1 − % Merma). Extrae automáticamente el 19% de IVA Crédito.
                </CardDescription>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  onChange((prev) => ({
                    ...prev,
                    ingredientes: [
                      ...prev.ingredientes,
                      {
                        id: `ing-${Date.now()}`,
                        insumo: 'Nuevo ingrediente receta',
                        gramajeNetoPorcionG: 80,
                        precioCompraKgFactura: 4500,
                        mermaPct: 10,
                      },
                    ],
                  }))
                }
                className="h-8 text-xs gap-1"
              >
                <Plus className="h-3.5 w-3.5" />
                Ingrediente
              </Button>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="sm:col-span-2 space-y-1">
                <Label className="text-xs">Nombre del Menú / Ficha Técnica</Label>
                <Input
                  value={state.nombreReceta}
                  onChange={(e) => onChange({ nombreReceta: e.target.value })}
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">N° Raciones Contrato</Label>
                <ChileanNumberInput
                  value={state.racionesContrato}
                  min={1}
                  max={50000}
                  onValueChange={(v) => onChange({ racionesContrato: v ?? 1 })}
                  className="h-9 font-mono text-xs font-semibold"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Food Cost Objetivo (%)</Label>
                <ChileanNumberInput
                  value={state.foodCostObjetivoPct}
                  min={15}
                  max={65}
                  decimals={1}
                  onValueChange={(v) => onChange({ foodCostObjetivoPct: v ?? 32 })}
                  className="h-9 font-mono text-xs"
                />
              </div>
            </div>

            <div className="space-y-2">
              {calc.shoppingRows.map((ing) => (
                <div
                  key={ing.id}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center rounded-xl border border-slate-200/85 bg-white/90 p-2.5 text-xs"
                >
                  <div className="sm:col-span-4">
                    <Input
                      value={ing.insumo}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          ingredientes: prev.ingredientes.map((r) =>
                            r.id === ing.id ? { ...r, insumo: e.target.value } : r
                          ),
                        }))
                      }
                      className="h-8 text-xs bg-white"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <ChileanNumberInput
                      value={ing.gramajeNetoPorcionG}
                      min={1}
                      max={2000}
                      onValueChange={(v) =>
                        onChange((prev) => ({
                          ...prev,
                          ingredientes: prev.ingredientes.map((r) =>
                            r.id === ing.id ? { ...r, gramajeNetoPorcionG: v ?? 0 } : r
                          ),
                        }))
                      }
                      className="h-8 text-xs font-mono bg-white"
                      title="Gramaje cocido/neto en gramos"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <ChileanNumberInput
                      value={ing.precioCompraKgFactura}
                      min={0}
                      onValueChange={(v) =>
                        onChange((prev) => ({
                          ...prev,
                          ingredientes: prev.ingredientes.map((r) =>
                            r.id === ing.id ? { ...r, precioCompraKgFactura: v ?? 0 } : r
                          ),
                        }))
                      }
                      className="h-8 text-xs font-mono bg-white"
                      title="Precio compra bruto por kg c/IVA"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <ChileanNumberInput
                      value={ing.mermaPct}
                      min={0}
                      max={70}
                      decimals={1}
                      onValueChange={(v) =>
                        onChange((prev) => ({
                          ...prev,
                          ingredientes: prev.ingredientes.map((r) =>
                            r.id === ing.id ? { ...r, mermaPct: v ?? 0 } : r
                          ),
                        }))
                      }
                      className="h-8 text-xs font-mono bg-white"
                      title="% Merma limpieza/cocción"
                    />
                  </div>
                  <div className="sm:col-span-2 flex items-center justify-between pl-1">
                    <span className="font-mono font-semibold tabular-nums">
                      {formatCLP(ing.costoPorcionNeto)}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          ingredientes: prev.ingredientes.filter((r) => r.id !== ing.id),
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
                Columnas: Materia Prima · Gramaje Servido (g) · Precio Compra/kg (c/IVA) · % Merma · Costo Neto/Porción.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-200/75">
              <div className="space-y-1">
                <Label className="text-xs">Packaging / Envase por Ración (c/IVA)</Label>
                <ChileanNumberInput
                  value={state.costoPackagingUnitFactura}
                  min={0}
                  onValueChange={(v) => onChange({ costoPackagingUnitFactura: v ?? 0 })}
                  className="h-8 font-mono text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Rutas Despacho Refrigerado</Label>
                <ChileanNumberInput
                  value={state.rutasDespacho}
                  min={0}
                  max={365}
                  onValueChange={(v) => onChange({ rutasDespacho: v ?? 0 })}
                  className="h-8 font-mono text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Costo Furgón por Ruta (Factura c/IVA)</Label>
                <ChileanNumberInput
                  value={state.costoDespachoLoteFactura}
                  min={0}
                  onValueChange={(v) => onChange({ costoDespachoLoteFactura: v ?? 0 })}
                  className="h-8 font-mono text-xs"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Orden de Abastecimiento Mayorista */}
        <Card className="glass-card lg:col-span-4">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <ShoppingBasket className="h-4 w-4 text-[#0284C7]" />
              Lista de Abastecimiento ({calc.raciones} rac.)
            </CardTitle>
            <CardDescription className="text-xs">
              Kilos brutos exactos a pedir a distribuidora corrigiendo la merma de cada insumo.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            {calc.shoppingRows.map((row) => (
              <div
                key={row.id}
                className="rounded-xl border border-slate-200/80 bg-white/90 p-3 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-foreground truncate">{row.insumo}</div>
                  <div className="text-[11px] text-muted-foreground">
                    Merma {row.mermaPct}% · Efec. {formatCLP(row.costoEfectivoKgNeto)}/kg neto
                  </div>
                </div>
                <div className="text-right font-mono tabular-nums shrink-0">
                  <div className="font-bold text-[#0284C7]">
                    {row.compraBrutaKgTotal.toFixed(1)} kg
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    {formatCLP(row.costoCompraTotalFactura)}
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <QuotePushPanel
        defaultProjectTitle={`Servicio Catering (${calc.raciones} Raciones) — ${state.nombreReceta.slice(0, 36)}`}
        summaryDescription={`Escandallo ${state.nombreReceta}: ${calc.raciones} raciones, Food Cost ${calc.foodCostRealPct.toFixed(1)}%, costo neto ${formatCLP(calc.costoTotalRacionNeto)}/ración.`}
        items={calc.items}
      />
    </div>
  );
}

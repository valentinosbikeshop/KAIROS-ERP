'use client';

import { useMemo } from 'react';
import {
  Scale,
  AlertTriangle,
  Clock,
  TrendingUp,
  Plus,
  Trash2,
} from 'lucide-react';
import { honorariosGrossUp } from '@/lib/finance-core';
import { DEFAULT_UF_RATE_CLP } from '@/lib/constants';
import { formatCLP, cn } from '@/lib/utils';
import type {
  CalculatedQuoteLineItem,
  ConsultoriaWorkspaceState,
} from '@/lib/vertical-modules';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ChileanNumberInput } from '@/components/ui/chilean-number-input';
import { QuotePushPanel } from '@/components/verticals/quote-push-panel';

interface Props {
  state: ConsultoriaWorkspaceState;
  ufRateClp: number;
  onChange: (
    updater:
      | Partial<ConsultoriaWorkspaceState>
      | ((prev: ConsultoriaWorkspaceState) => ConsultoriaWorkspaceState)
  ) => void;
}

export function ConsultoriaHorasUfModule({ state, ufRateClp, onChange }: Props) {
  const safeUf = ufRateClp > 1000 ? ufRateClp : DEFAULT_UF_RATE_CLP;

  const calc = useMemo(() => {
    const bolsaHrs = Math.max(1, state.bolsaHorasMensual || 1);
    const feeBaseUf = Math.max(0, state.feeRetainerMensualUf || 0);
    const feeBaseClpNeto = Math.round(feeBaseUf * safeUf);

    let horasEjecutadasTotal = 0;
    let valorRackUfTotal = 0;
    let costoInternoBrutoTotal = 0;

    state.roles.forEach((r) => {
      const hrs = Math.max(0, r.horasEjecutadas || 0);
      horasEjecutadasTotal += hrs;
      valorRackUfTotal += hrs * Math.max(0, r.tarifaEstandarUfHora || 0);
      const costoHoraEfectivo =
        r.modalidadCosto === 'boleta'
          ? honorariosGrossUp(r.costoInternoClpHora || 0).bruto
          : Math.round((r.costoInternoClpHora || 0) / 1.19);
      costoInternoBrutoTotal += hrs * costoHoraEfectivo;
    });

    const burnRatePct = (horasEjecutadasTotal / bolsaHrs) * 100;
    const horasExcesoNoFacturadas = Math.max(0, horasEjecutadasTotal - bolsaHrs);

    const tarifaPromedioRackUf =
      horasEjecutadasTotal > 0 ? valorRackUfTotal / horasEjecutadasTotal : 2.2;
    const factorRecargoExceso = 1 + Math.max(0, state.recargoHoraExcesoPct || 0) / 100;
    const excesoFacturableUf = horasExcesoNoFacturadas * tarifaPromedioRackUf * factorRecargoExceso;
    const excesoFacturableClp = Math.round(excesoFacturableUf * safeUf);

    const blendedUfHora =
      horasEjecutadasTotal > 0 ? feeBaseUf / horasEjecutadasTotal : 0;
    const realizationPct =
      valorRackUfTotal > 0 ? (feeBaseUf / valorRackUfTotal) * 100 : 100;

    const ingresosTotalesNetosClp = feeBaseClpNeto + excesoFacturableClp;
    const utilidadFirmaClp = ingresosTotalesNetosClp - costoInternoBrutoTotal;
    const margenBlendedPct =
      ingresosTotalesNetosClp > 0 ? (utilidadFirmaClp / ingresosTotalesNetosClp) * 100 : 0;

    const costoBaseBolsaClp =
      horasEjecutadasTotal > 0
        ? Math.round(
            costoInternoBrutoTotal *
              (Math.min(bolsaHrs, horasEjecutadasTotal) / horasEjecutadasTotal)
          )
        : costoInternoBrutoTotal;
    const costoExcesoClp = Math.max(0, costoInternoBrutoTotal - costoBaseBolsaClp);

    const items: CalculatedQuoteLineItem[] = [
      {
        key: 'cs-retainer-uf',
        servicio: `Fee Retainer Mensual: ${state.nombreMandato} (${feeBaseUf.toLocaleString('es-CL')} UF · Bolsa ${bolsaHrs} HH)`,
        detalle: `Valorizado a UF observada ${formatCLP(safeUf)} · Mix Socio/Senior/Asociado (Realización ${realizationPct.toFixed(0)}%)`,
        tipo_evento: 'Consultoría Senior',
        cantidad: 1,
        costoUnit: costoBaseBolsaClp,
        gananciaUnit: Math.max(0, feeBaseClpNeto - costoBaseBolsaClp),
        tipo_doc_costo: 'boleta',
      },
    ];

    if (horasExcesoNoFacturadas > 0 && excesoFacturableClp > 0) {
      items.push({
        key: 'cs-overage-uf',
        servicio: `Liquidación Horas Adicionales Fuera de Bolsa (+${horasExcesoNoFacturadas} HH · ${excesoFacturableUf.toFixed(2)} UF)`,
        detalle: `Exceso sobre bolsa pactada (${burnRatePct.toFixed(0)}% burn-rate) con recargo contractual +${state.recargoHoraExcesoPct}%`,
        tipo_evento: 'Consultoría Senior',
        cantidad: 1,
        costoUnit: costoExcesoClp,
        gananciaUnit: Math.max(0, excesoFacturableClp - costoExcesoClp),
        tipo_doc_costo: 'boleta',
      });
    }

    state.suplidosExentos.forEach((sup) => {
      if ((sup.montoExentoClp || 0) > 0) {
        items.push({
          key: `cs-suplido-${sup.id}`,
          servicio: `Gasto Reembolsable Exento: ${sup.concepto}`,
          detalle: 'Suplido por cuenta del cliente (Notaría / CBR / Tasas — Exento de IVA SII)',
          tipo_evento: 'Gastos Notariales / Tasas',
          cantidad: 1,
          costoUnit: sup.montoExentoClp,
          gananciaUnit: 0,
          tipo_doc_costo: 'boleta',
          es_exento: true,
          is_pass_through: true,
        });
      }
    });

    return {
      bolsaHrs,
      horasEjecutadasTotal,
      burnRatePct,
      horasExcesoNoFacturadas,
      excesoFacturableUf,
      excesoFacturableClp,
      blendedUfHora,
      realizationPct,
      margenBlendedPct,
      utilidadFirmaClp,
      items,
    };
  }, [state, safeUf]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="glass-card">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Burn-Rate Bolsa Mensual</span>
              <Clock
                className={cn(
                  'h-4 w-4',
                  calc.burnRatePct > 100
                    ? 'text-rose-600'
                    : calc.burnRatePct >= 80
                    ? 'text-amber-600'
                    : 'text-[#0D8A72]'
                )}
              />
            </div>
            <div
              className={cn(
                'text-xl sm:text-2xl font-bold font-mono tabular-nums',
                calc.burnRatePct > 100
                  ? 'text-rose-700'
                  : calc.burnRatePct >= 80
                  ? 'text-amber-700'
                  : 'text-foreground'
              )}
            >
              {calc.burnRatePct.toFixed(0)}%
            </div>
            <p className="text-[11px] text-muted-foreground">
              {calc.horasEjecutadasTotal} de {calc.bolsaHrs} HH consumidas este mes
            </p>
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Realization Rate &amp; Blended</span>
              <Scale className="h-4 w-4 text-[#0284C7]" />
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums">
              {calc.realizationPct.toFixed(1)}%
            </div>
            <p className="text-[11px] text-muted-foreground font-mono">
              Tarifa efectiva: UF {calc.blendedUfHora.toFixed(2)} / HH
            </p>
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Scope Exceso Facturable</span>
              <AlertTriangle
                className={cn(
                  'h-4 w-4',
                  calc.horasExcesoNoFacturadas > 0 ? 'text-amber-600' : 'text-slate-400'
                )}
              />
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-[#0F4FB8]">
              UF {calc.excesoFacturableUf.toFixed(2)}
            </div>
            <p className="text-[11px] text-muted-foreground">
              +{calc.horasExcesoNoFacturadas} HH extra ({formatCLP(calc.excesoFacturableClp)})
            </p>
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Margen Neto Firma</span>
              <TrendingUp className="h-4 w-4 text-[#0D8A72]" />
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-[#0D8A72]">
              {calc.margenBlendedPct.toFixed(1)}%
            </div>
            <p className="text-[11px] text-muted-foreground">
              Utilidad: {formatCLP(calc.utilidadFirmaClp)} (UF hoy {formatCLP(safeUf)})
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" data-tour-id="especialidad-workspace">
        {/* Matriz de Roles & Realización */}
        <Card className="glass-card lg:col-span-8">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">
                  Control de Bolsa UF, Mix Socio/Senior/Asociado &amp; Realización
                </CardTitle>
                <CardDescription className="text-xs">
                  Compare horas presupuestadas contra horas reales invertidas y detecte clientes que erosionan la tarifa por hora.
                </CardDescription>
              </div>
              <Badge variant="outline" className="font-mono text-xs">
                1 UF = {formatCLP(safeUf)}
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="sm:col-span-2 space-y-1">
                <Label className="text-xs">Mandato / Cliente Iguala</Label>
                <Input
                  value={state.nombreMandato}
                  onChange={(e) => onChange({ nombreMandato: e.target.value })}
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Bolsa Mensual (HH)</Label>
                <ChileanNumberInput
                  value={state.bolsaHorasMensual}
                  min={1}
                  max={2000}
                  onValueChange={(v) => onChange({ bolsaHorasMensual: v ?? 1 })}
                  className="h-9 font-mono text-xs font-semibold"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Fee Retainer Pactado (UF)</Label>
                <ChileanNumberInput
                  value={state.feeRetainerMensualUf}
                  min={1}
                  max={10000}
                  decimals={2}
                  onValueChange={(v) => onChange({ feeRetainerMensualUf: v ?? 1 })}
                  className="h-9 font-mono text-xs font-semibold"
                />
              </div>
            </div>

            {/* Barra visual de Burn-Rate */}
            <div className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-muted-foreground">Progreso consumo bolsa mensual</span>
                <span className="font-mono font-semibold">
                  {calc.horasEjecutadasTotal} / {calc.bolsaHrs} HH ({calc.burnRatePct.toFixed(0)}%)
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden border border-slate-200/70">
                <div
                  className={cn(
                    'h-full transition-all duration-300 rounded-full',
                    calc.burnRatePct > 100
                      ? 'bg-rose-600'
                      : calc.burnRatePct >= 80
                      ? 'bg-amber-500'
                      : 'bg-[#0D8A72]'
                  )}
                  style={{ width: `${Math.min(100, calc.burnRatePct)}%` }}
                />
              </div>
            </div>

            <div className="space-y-2">
              {state.roles.map((r) => (
                <div
                  key={r.id}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center rounded-xl border border-slate-200/85 bg-white/90 p-2.5 text-xs"
                >
                  <div className="sm:col-span-4">
                    <Input
                      value={r.categoria}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          roles: prev.roles.map((x) =>
                            x.id === r.id ? { ...x, categoria: e.target.value } : x
                          ),
                        }))
                      }
                      className="h-8 text-xs bg-white font-medium"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <ChileanNumberInput
                      value={r.horasPresupuestadas}
                      min={0}
                      onValueChange={(v) =>
                        onChange((prev) => ({
                          ...prev,
                          roles: prev.roles.map((x) =>
                            x.id === r.id ? { ...x, horasPresupuestadas: v ?? 0 } : x
                          ),
                        }))
                      }
                      className="h-8 text-xs font-mono bg-white"
                      title="HH Presupuestadas"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <ChileanNumberInput
                      value={r.horasEjecutadas}
                      min={0}
                      onValueChange={(v) =>
                        onChange((prev) => ({
                          ...prev,
                          roles: prev.roles.map((x) =>
                            x.id === r.id ? { ...x, horasEjecutadas: v ?? 0 } : x
                          ),
                        }))
                      }
                      className="h-8 text-xs font-mono bg-white font-semibold"
                      title="HH Reales Ejecutadas"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <ChileanNumberInput
                      value={r.tarifaEstandarUfHora}
                      min={0.1}
                      decimals={2}
                      onValueChange={(v) =>
                        onChange((prev) => ({
                          ...prev,
                          roles: prev.roles.map((x) =>
                            x.id === r.id ? { ...x, tarifaEstandarUfHora: v ?? 1 } : x
                          ),
                        }))
                      }
                      className="h-8 text-xs font-mono bg-white"
                      title="Tarifa Lista UF/HH"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <ChileanNumberInput
                      value={r.costoInternoClpHora}
                      min={0}
                      onValueChange={(v) =>
                        onChange((prev) => ({
                          ...prev,
                          roles: prev.roles.map((x) =>
                            x.id === r.id ? { ...x, costoInternoClpHora: v ?? 0 } : x
                          ),
                        }))
                      }
                      className="h-8 text-xs font-mono bg-white"
                      title="Costo HH líquido CLP"
                    />
                  </div>
                </div>
              ))}
              <p className="text-[11px] text-muted-foreground px-1">
                Columnas: Categoría Profesional · HH Bolsa · HH Ejecutadas · Tarifa Lista (UF/h) · Costo Interno Líquido (CLP/h).
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Suplidos Exentos Notaría / CBR */}
        <Card className="glass-card lg:col-span-4">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base">Suplidos Exentos (CBR / Notaría)</CardTitle>
                <CardDescription className="text-xs">
                  Pasan como partidas reembolsables exentas de IVA (Ley 21.420).
                </CardDescription>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  onChange((prev) => ({
                    ...prev,
                    suplidosExentos: [
                      ...prev.suplidosExentos,
                      {
                        id: `sp-${Date.now()}`,
                        concepto: 'Arancel receptor / publicación Diario Oficial',
                        montoExentoClp: 45000,
                      },
                    ],
                  }))
                }
                className="h-8 text-xs gap-1"
              >
                <Plus className="h-3.5 w-3.5" />
                Suplido
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            {state.suplidosExentos.map((sup) => (
              <div
                key={sup.id}
                className="rounded-xl border border-slate-200/85 bg-white/90 p-2.5 space-y-2"
              >
                <div className="flex items-center gap-1.5">
                  <Input
                    value={sup.concepto}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        suplidosExentos: prev.suplidosExentos.map((s) =>
                          s.id === sup.id ? { ...s, concepto: e.target.value } : s
                        ),
                      }))
                    }
                    className="h-7 text-xs bg-white"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        suplidosExentos: prev.suplidosExentos.filter((s) => s.id !== sup.id),
                      }))
                    }
                    className="h-7 w-7 text-muted-foreground hover:text-rose-600 shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
                <ChileanNumberInput
                  value={sup.montoExentoClp}
                  min={0}
                  onValueChange={(v) =>
                    onChange((prev) => ({
                      ...prev,
                      suplidosExentos: prev.suplidosExentos.map((s) =>
                        s.id === sup.id ? { ...s, montoExentoClp: v ?? 0 } : s
                      ),
                    }))
                  }
                  className="h-8 font-mono text-xs bg-white"
                />
              </div>
            ))}

            <div className="pt-2 border-t border-slate-200/75 space-y-1">
              <Label className="text-xs">Recargo Contractual Hora Exceso (%)</Label>
              <ChileanNumberInput
                value={state.recargoHoraExcesoPct}
                min={0}
                max={100}
                decimals={1}
                onValueChange={(v) => onChange({ recargoHoraExcesoPct: v ?? 15 })}
                className="h-8 font-mono text-xs bg-white"
              />
            </div>
          </CardContent>
        </Card>
      </div>

      <QuotePushPanel
        defaultProjectTitle={`${state.nombreMandato} (${state.feeRetainerMensualUf} UF)`}
        summaryDescription={`Retainer ${state.feeRetainerMensualUf} UF (${calc.horasEjecutadasTotal}/${calc.bolsaHrs} HH · Realización ${calc.realizationPct.toFixed(1)}%)${calc.horasExcesoNoFacturadas > 0 ? ` + ${calc.horasExcesoNoFacturadas} HH exceso` : ''}.`}
        items={calc.items}
      />
    </div>
  );
}

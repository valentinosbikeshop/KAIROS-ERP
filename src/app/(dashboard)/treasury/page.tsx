'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Landmark,
  Loader2,
  Lock,
  Receipt,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { switchLocalDemoPlan } from '@/lib/supabase/local-demo-client';
import { useUser } from '@/hooks/use-user';
import { useWorkspaceConfig } from '@/hooks/use-workspace-config';
import { CHILE_HONORARIOS_RETENTION_2026, EVENT_STATUS_LABELS } from '@/lib/constants';
import { formatPercentageCL } from '@/lib/chilean-number';
import { cn, formatCLP, formatDateCL, getMonthName, parseDateSafe } from '@/lib/utils';
import {
  diffSantiagoDays,
  getSantiagoMonth,
  getSantiagoYear,
} from '@/lib/santiago-date';
import {
  applyRetentionPolicy,
  computeF29Projection,
  computeProjectFinancials,
  extractIvaFromGross,
  isBoletaHonorariosItem,
  isItemExempt,
  normalizePurchaseDocType,
  retentionFromGross,
} from '@/lib/finance-core';
import { canExportExcelF29, canUseBankRcvReconciler, canUseTreasury } from '@/lib/plan-guards';
import { can } from '@/lib/rbac';
import { FeatureLockCard } from '@/components/billing/feature-gate';
import { BankReconciler } from '@/components/events/bank-reconciler';
import { ResourceCalendar, detectScheduleConflicts } from '@/components/events/resource-calendar';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import type { Event, EventItem } from '@/types/database';
import type { CashflowBucket } from '@/components/treasury/cashflow-chart';

const CashflowChart = dynamic(
  () => import('@/components/treasury/cashflow-chart').then((m) => m.CashflowChart),
  {
    ssr: false,
    loading: () => (
      <div className="h-[340px] rounded-2xl border bg-muted/20 flex items-center justify-center text-xs text-muted-foreground">
        Cargando gráfico de flujo proyectado...
      </div>
    ),
  }
);

type TreasuryTab = 'cashflow' | 'reconciler' | 'agenda';

interface EventTreasurySummary {
  event: Event & { event_items?: EventItem[] };
  presupuestadoVenta: number;
  presupuestadoNeto: number;
  presupuestadoIvaDebito: number;
  presupuestadoCostoTotal: number;
  abonosRecibidos: number;
  gastosReales: number;
  cxcPendiente: number;
  costoPendiente: number;
  daysUntilEvent: number | null;
}

export default function TreasuryPage() {
  const { profile, isDemo } = useUser();
  const { organization, entitlements, terms, loading: workspaceLoading } = useWorkspaceConfig();
  const [activeTab, setActiveTab] = useState<TreasuryTab>('cashflow');
  const [loading, setLoading] = useState(true);
  const [events, setEvents] = useState<(Event & { event_items?: EventItem[] })[]>([]);
  const [selectedYear, setSelectedYear] = useState(() => String(getSantiagoYear()));
  const [selectedMonth, setSelectedMonth] = useState(() => String(getSantiagoMonth()));

  const hasTreasuryPlan = canUseTreasury(entitlements);
  const hasReconcilerPlan = canUseBankRcvReconciler(entitlements);
  const rbacTreasuryAllowed = can(profile, 'view_treasury', entitlements);
  const treasuryLockedByRole = !workspaceLoading && hasTreasuryPlan && !rbacTreasuryAllowed;
  const treasuryLocked = !workspaceLoading && (!hasTreasuryPlan || !rbacTreasuryAllowed);
  const canDownloadF29Excel =
    canExportExcelF29(entitlements) && can(profile, 'export_f29_excel', entitlements);
  const orgTaxRegime =
    organization?.tax_regime || organization?.bank_info?.__saas_config?.tax_regime;
  const honorariosPolicy =
    organization?.bank_info?.__saas_config?.honorarios_retention_policy || 'contractor';

  const fetchTreasuryData = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
    }
    try {
      const supabase = createClient();
      let query = supabase
        .from('events')
        .select('*, event_items(*)')
        .is('deleted_at', null)
        .order('event_date', { ascending: true });
      if (organization?.id) {
        query = query.eq('organization_id', organization.id);
      }
      const { data } = await query;

      setEvents((data as (Event & { event_items?: EventItem[] })[]) || []);
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, [organization?.id]);

  useEffect(() => {
    if (workspaceLoading) return;
    if (!treasuryLocked) {
      fetchTreasuryData();
    } else {
      setLoading(false);
    }
  }, [fetchTreasuryData, treasuryLocked, workspaceLoading, entitlements.effectiveTier]);

  useEffect(() => {
    if (workspaceLoading || treasuryLocked) return;
    const onRefresh = () => {
      void fetchTreasuryData(true);
    };
    window.addEventListener('figura:local-db-changed', onRefresh);
    window.addEventListener('figura:org-updated', onRefresh);
    return () => {
      window.removeEventListener('figura:local-db-changed', onRefresh);
      window.removeEventListener('figura:org-updated', onRefresh);
    };
  }, [fetchTreasuryData, treasuryLocked, workspaceLoading]);

  const summaries: EventTreasurySummary[] = useMemo(() => {
    return events
      .filter((e) => !e.deleted_at && e.quote_status !== 'rejected')
      .map((ev) => {
        const items = ev.event_items || [];
        const fin = computeProjectFinancials(items, {
          taxRegime: ev.tax_regime || orgTaxRegime,
          honorariosPolicy,
          onlyApproved: true,
        });

        const presupuestadoVenta = fin.facturacionBruta;
        const presupuestadoNeto = fin.facturacionNeta;
        const presupuestadoIvaDebito = fin.ivaDebito;
        const presupuestadoCostoTotal = fin.costoBrutoTotal;
        const abonosRecibidos = fin.executed.abonosBrutos;
        const gastosReales = fin.executed.gastosBrutos;

        const daysUntilEvent = ev.event_date ? diffSantiagoDays(ev.event_date) : null;

        const cxcPendiente = Math.max(0, presupuestadoVenta - abonosRecibidos);
        const costoPendiente = Math.max(0, presupuestadoCostoTotal - gastosReales);

        return {
          event: ev,
          presupuestadoVenta,
          presupuestadoNeto,
          presupuestadoIvaDebito,
          presupuestadoCostoTotal,
          abonosRecibidos,
          gastosReales,
          cxcPendiente,
          costoPendiente,
          daysUntilEvent,
        };
      });
  }, [events, orgTaxRegime, honorariosPolicy]);

  const kpis = useMemo(() => {
    let cxcConfirmada = 0;
    let cxcPipeline = 0;
    let totalAbonos = 0;
    let totalGastos = 0;
    let flujo90d = 0;

    summaries.forEach((s) => {
      totalAbonos += s.abonosRecibidos;
      totalGastos += s.gastosReales;

      if (s.event.status === 'approved') {
        cxcConfirmada += s.cxcPendiente;
      } else if (s.event.status === 'planning') {
        cxcPipeline += s.cxcPendiente;
      }

      if (
        (s.event.status === 'approved' || s.event.status === 'planning') &&
        (s.daysUntilEvent === null || s.daysUntilEvent <= 90)
      ) {
        flujo90d += s.cxcPendiente - s.costoPendiente;
      }
    });

    const cajaNetaRealizada = totalAbonos - totalGastos;
    return {
      cxcConfirmada,
      cxcPipeline,
      cxcTotalActiva: cxcConfirmada + cxcPipeline,
      cajaNetaRealizada,
      flujoProyectado90d: cajaNetaRealizada + flujo90d,
    };
  }, [summaries]);

  const buckets: CashflowBucket[] = useMemo(() => {
    const b0_30 = { bucket: '0 a 30 días', cobrosPendientes: 0, egresosPendientes: 0, flujoNeto: 0 };
    const b31_60 = { bucket: '31 a 60 días', cobrosPendientes: 0, egresosPendientes: 0, flujoNeto: 0 };
    const b61_90 = { bucket: '61 a 90 días', cobrosPendientes: 0, egresosPendientes: 0, flujoNeto: 0 };
    const bLater = { bucket: '+90d / S.F.', cobrosPendientes: 0, egresosPendientes: 0, flujoNeto: 0 };

    summaries
      .filter((s) => s.event.status === 'approved' || s.event.status === 'planning')
      .forEach((s) => {
        const d = s.daysUntilEvent;
        const target =
          d === null || d > 90
            ? bLater
            : d <= 30
            ? b0_30
            : d <= 60
            ? b31_60
            : b61_90;

        target.cobrosPendientes += s.cxcPendiente;
        target.egresosPendientes += s.costoPendiente;
        target.flujoNeto += s.cxcPendiente - s.costoPendiente;
      });

    return [b0_30, b31_60, b61_90, bLater];
  }, [summaries]);

  const f29Consolidado = useMemo(() => {
    const yearNum = Number(selectedYear);
    const monthNum = Number(selectedMonth); // 0 = todo el año

    let ventasNetasReales = 0;
    let ivaDebitoReales = 0;
    let comprasNetasReales = 0;
    let ivaCreditoReales = 0;
    let retencionHonorarios = 0;
    let movCount = 0;

    let ventasNetasDevengadas = 0;
    let ivaDebitoDevengado = 0;
    let ivaCreditoProyectado = 0;
    let retencionHonorariosDevengada = 0;

    summaries.forEach((s) => {
      const ev = s.event;
      const evTaxRegime = ev.tax_regime || orgTaxRegime;
      const evDateParsed = ev.event_date ? parseDateSafe(ev.event_date) : null;
      const eventMatchesPeriod =
        evDateParsed &&
        evDateParsed.year === yearNum &&
        (monthNum === 0 || evDateParsed.month === monthNum);

      // Base Devengada (proyectos aprobados/completados en el período)
      if (eventMatchesPeriod && (ev.status === 'approved' || ev.status === 'completed')) {
        const devFin = computeProjectFinancials(ev.event_items || [], {
          taxRegime: evTaxRegime,
          honorariosPolicy,
          onlyApproved: true,
        });
        ventasNetasDevengadas += devFin.facturacionNeta;
        ivaDebitoDevengado += devFin.ivaDebito;
        ivaCreditoProyectado += devFin.ivaCredito;
        retencionHonorariosDevengada += devFin.retencionHonorariosEstimada;
      }

      // Base Flujo Real (movimientos contabilizados con su fecha individual)
      (ev.event_items || []).forEach((item) => {
        if (item.tipo_evento !== 'ABONO_CLIENTE' && item.tipo_evento !== 'GASTO_REAL') return;
        const txDateStr = String(item.detalle || '').split('|')[0]?.trim() || ev.event_date || '';
        const p = parseDateSafe(txDateStr);
        if (!p.year || p.year !== yearNum) return;
        if (monthNum !== 0 && p.month !== monthNum) return;

        movCount += 1;
        const qty = Math.max(1, Number(item.cantidad) || 1);
        if (item.tipo_evento === 'ABONO_CLIENTE') {
          const gross = Math.round((Number(item.valor_total) || Number(item.ganancia) || 0) * qty);
          const exempt = isItemExempt(item, evTaxRegime);
          const { net, iva } = exempt ? { net: gross, iva: 0 } : extractIvaFromGross(gross);
          ventasNetasReales += net;
          ivaDebitoReales += iva;
        } else {
          const gross = Math.round((Number(item.costo) || Number(item.valor_total) || 0) * qty);
          const docType = normalizePurchaseDocType(item.tipo_doc_costo, item.es_exento_compra);
          const { net, iva } = docType === 'factura' ? extractIvaFromGross(gross) : { net: gross, iva: 0 };
          comprasNetasReales += net;
          ivaCreditoReales += iva;

          if (isBoletaHonorariosItem(item)) {
            const storedBruto = Number(item.costo) || 0;
            const storedTotal = Number(item.valor_total) || 0;
            // Si ya viene grossed-up desde BankReconciler (costo bruto > valor_total líquido), usar retención directa sobre bruto
            const retencion =
              storedBruto > storedTotal && storedTotal > 0
                ? retentionFromGross(gross).retencion
                : applyRetentionPolicy(gross, honorariosPolicy).retencionTotal;
            retencionHonorarios += retencion;
          }
        }
      });
    });

    const f29 = computeF29Projection({
      ivaDebito: ivaDebitoReales,
      ivaCredito: ivaCreditoReales,
      retencionHonorarios,
    });

    return {
      ventasNetasReales,
      ivaDebitoReales,
      comprasNetasReales,
      ivaCreditoReales,
      retencionHonorarios,
      ivaAPagarReal: f29.ivaAPagar,
      remanenteCreditoReal: f29.remanenteIva,
      totalF29Estimado: f29.totalF29Estimado,
      movCount,
      ventasNetasDevengadas,
      ivaDebitoDevengado,
      ivaCreditoProyectado,
      retencionHonorariosDevengada,
    };
  }, [summaries, selectedYear, selectedMonth, orgTaxRegime, honorariosPolicy]);

  const cxcList = useMemo(
    () =>
      summaries
        .filter(
          (s) =>
            (s.event.status === 'approved' || s.event.status === 'planning') &&
            (s.cxcPendiente > 0 || s.presupuestadoVenta > 0)
        )
        .sort((a, b) => b.cxcPendiente - a.cxcPendiente),
    [summaries]
  );

  const conflictsCount = useMemo(
    () => detectScheduleConflicts(events).length,
    [events]
  );

  const handleExportF29Excel = async () => {
    if (!canDownloadF29Excel) return;
    const { downloadWorkbookXlsx } = await import('@/lib/spreadsheet-io');
    const periodLabel =
      Number(selectedMonth) === 0
        ? `Anual_${selectedYear}`
        : `${getMonthName(Number(selectedMonth))}_${selectedYear}`;

    const policyLabel =
      honorariosPolicy === 'company'
        ? 'Empresa asume 15,25% (Gross-up)'
        : honorariosPolicy === 'split_50_50'
        ? 'Reparto 50/50 (7,625% c/u)'
        : 'Prestador asume 15,25%';

    const resumenRows = [
      { Concepto: 'Período Tributario SII F29', Monto_CLP: periodLabel },
      { Concepto: 'Política Retención Honorarios 2026', Monto_CLP: policyLabel },
      { Concepto: 'Ventas Netas (Abonos Reales con IVA)', Monto_CLP: f29Consolidado.ventasNetasReales },
      { Concepto: 'IVA Débito Fiscal (Abonos Reales)', Monto_CLP: f29Consolidado.ivaDebitoReales },
      { Concepto: 'Compras Netas (Gastos con Factura/Boleta)', Monto_CLP: f29Consolidado.comprasNetasReales },
      { Concepto: 'IVA Crédito Fiscal Recuperable', Monto_CLP: f29Consolidado.ivaCreditoReales },
      { Concepto: 'IVA Neto a Pagar (Débito - Crédito)', Monto_CLP: f29Consolidado.ivaAPagarReal },
      { Concepto: 'Remanente Crédito Fiscal a Favor', Monto_CLP: f29Consolidado.remanenteCreditoReal },
      {
        Concepto: `Retención Honorarios ${formatPercentageCL(CHILE_HONORARIOS_RETENTION_2026 * 100, 2)}`,
        Monto_CLP: f29Consolidado.retencionHonorarios,
      },
      { Concepto: 'TOTAL ESTIMADO F29 A DECLARAR', Monto_CLP: f29Consolidado.totalF29Estimado },
    ];

    const cxcRows = cxcList.map((s) => ({
      Proyecto: s.event.name,
      Cliente: s.event.client_company || '',
      Estado: EVENT_STATUS_LABELS[s.event.status] || s.event.status,
      Fecha: s.event.event_date || '',
      Total_Venta_CLP: s.presupuestadoVenta,
      Abonos_Recibidos_CLP: s.abonosRecibidos,
      Saldo_Por_Cobrar_CLP: s.cxcPendiente,
      Gastos_Reales_CLP: s.gastosReales,
    }));

    await downloadWorkbookXlsx(`FIGURA_Tesoreria_F29_${periodLabel}.xlsx`, [
      { name: 'Resumen_F29', rows: resumenRows },
      { name: 'Cuentas_Por_Cobrar', rows: cxcRows },
    ]);
  };

  const yearOptions = useMemo(() => {
    const cur = getSantiagoYear();
    return [cur - 1, cur, cur + 1].map((y) => ({ value: String(y), label: String(y) }));
  }, []);

  const monthOptions = useMemo(
    () => [
      { value: '0', label: 'Todo el Año' },
      ...Array.from({ length: 12 }, (_, idx) => ({
        value: String(idx + 1),
        label: getMonthName(idx + 1),
      })),
    ],
    []
  );

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Tesorería, Flujo 30/60/90d &amp; F29
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Control multi-proyecto de cuentas por cobrar, IVA consolidado SII, cartola bancaria/RCV y choques de agenda.
          </p>
        </div>

        {!treasuryLocked && (
          <div className="flex flex-wrap items-center gap-2" data-tour-id="treasury-tabs">
            <Button
              type="button"
              variant={activeTab === 'cashflow' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setActiveTab('cashflow')}
              className="gap-1.5"
            >
              <Wallet className="h-3.5 w-3.5" />
              Flujo &amp; F29
            </Button>
            <Button
              type="button"
              variant={activeTab === 'reconciler' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setActiveTab('reconciler')}
              className="gap-1.5"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Cartola &amp; RCV SII
            </Button>
            <Button
              type="button"
              variant={activeTab === 'agenda' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setActiveTab('agenda')}
              className="gap-1.5"
            >
              <CalendarDays className="h-3.5 w-3.5" />
              Agenda
              {conflictsCount > 0 && (
                <Badge variant="destructive" className="px-1.5 py-0 text-[10px] ml-0.5">
                  {conflictsCount}
                </Badge>
              )}
            </Button>
          </div>
        )}
      </div>

      {workspaceLoading ? (
        <div className="flex justify-center items-center h-64">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : treasuryLockedByRole ? (
        <Card className="glass-card border-amber-200/80">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2 text-amber-900">
              <Lock className="h-5 w-5" />
              Acceso restringido por rol
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>
              Su rol actual (<strong>{profile?.role || 'usuario'}</strong>) no tiene permiso para visualizar Tesorería, Flujo de Caja, F29 ni Conciliación Bancaria. Solicite acceso a un Propietario o Administrador si lo requiere.
            </p>
            <Link href="/dashboard">
              <Button variant="outline" size="sm">
                Volver al Panel Principal
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : treasuryLocked ? (
        <FeatureLockCard
          isExpiredLock={entitlements.isExpiredLock}
          title="Tesorería, Flujo Proyectado 30/60/90d y Conciliador Cartola/RCV"
          description="Controla tus cuentas por cobrar multi-proyecto, calcula el F29 consolidado SII mensual y concilia cartolas bancarias en segundos desde el Plan Operación Esencial."
          requiredPlanLabel="Plan Operación Esencial+"
        />
      ) : loading ? (
        <div className="flex justify-center items-center h-64">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <>
          {/* KPI Summary Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" data-tour-id="treasury-kpis">
            <Card className="glass-card">
              <CardContent className="p-4 space-y-1">
                <span className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold flex items-center gap-1.5">
                  <ArrowUpRight className="h-3.5 w-3.5 text-emerald-600" />
                  Por Cobrar Confirmado
                </span>
                <p className="text-2xl font-bold font-mono text-slate-900">
                  {formatCLP(kpis.cxcConfirmada)}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  +{formatCLP(kpis.cxcPipeline)} en propuestas en planificación
                </p>
              </CardContent>
            </Card>

            <Card className="glass-card">
              <CardContent className="p-4 space-y-1">
                <span className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold flex items-center gap-1.5">
                  <Landmark className="h-3.5 w-3.5 text-[#4A607A]" />
                  Caja Neta Realizada
                </span>
                <p
                  className={cn(
                    'text-2xl font-bold font-mono',
                    kpis.cajaNetaRealizada >= 0 ? 'text-emerald-700' : 'text-rose-700'
                  )}
                >
                  {formatCLP(kpis.cajaNetaRealizada)}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Abonos reales menos gastos contabilizados
                </p>
              </CardContent>
            </Card>

            <Card className="glass-card">
              <CardContent className="p-4 space-y-1">
                <span className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold flex items-center gap-1.5">
                  <TrendingUp className="h-3.5 w-3.5 text-primary" />
                  Flujo Proyectado (90d)
                </span>
                <p className="text-2xl font-bold font-mono text-slate-900">
                  {formatCLP(kpis.flujoProyectado90d)}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Caja actual + CxC 90d - egresos pendientes
                </p>
              </CardContent>
            </Card>

            <Card className="glass-card">
              <CardContent className="p-4 space-y-1">
                <span className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold flex items-center gap-1.5">
                  <Receipt className="h-3.5 w-3.5 text-amber-600" />
                  F29 Estimado ({Number(selectedMonth) === 0 ? selectedYear : `${getMonthName(Number(selectedMonth)).slice(0, 3)} ${selectedYear}`})
                </span>
                <p className="text-2xl font-bold font-mono text-amber-800">
                  {formatCLP(f29Consolidado.totalF29Estimado)}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  IVA neto + retención honorarios 15,25%
                </p>
              </CardContent>
            </Card>
          </div>

          {activeTab === 'cashflow' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2">
                  <CashflowChart data={buckets} />
                </div>

                {/* Global F29 Tax Card */}
                <Card className="glass-card flex flex-col justify-between" data-tour-id="treasury-f29">
                  <CardHeader className="pb-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="text-base font-semibold">
                        Consolidado SII F29 Global
                      </CardTitle>
                      {canDownloadF29Excel ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          data-tour-id="treasury-f29-excel"
                          onClick={handleExportF29Excel}
                          className="gap-1.5 text-xs"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Excel F29
                        </Button>
                      ) : isDemo ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          data-tour-id="treasury-f29-excel"
                          onClick={() => switchLocalDemoPlan('growth')}
                          title="Disponible desde Plan Crecimiento Inteligente IA"
                          className="gap-1.5 text-xs text-muted-foreground border-dashed"
                        >
                          <Lock className="h-3.5 w-3.5 text-amber-600" />
                          Excel F29 (Growth)
                        </Button>
                      ) : (
                        <Link
                          href="/billing"
                          data-tour-id="treasury-f29-excel"
                          title="Disponible desde Plan Crecimiento Inteligente IA"
                        >
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="gap-1.5 text-xs text-muted-foreground border-dashed"
                          >
                            <Lock className="h-3.5 w-3.5 text-amber-600" />
                            Excel F29 (Growth)
                          </Button>
                        </Link>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <Select
                        value={selectedMonth}
                        onChange={(e) => setSelectedMonth(e.target.value)}
                        options={monthOptions}
                      />
                      <Select
                        value={selectedYear}
                        onChange={(e) => setSelectedYear(e.target.value)}
                        options={yearOptions}
                      />
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-2.5 text-xs">
                    <div className="flex justify-between py-1 border-b border-border/50">
                      <span className="text-muted-foreground">IVA Débito (Abonos reales):</span>
                      <span className="font-mono font-semibold text-rose-700">
                        +{formatCLP(f29Consolidado.ivaDebitoReales)}
                      </span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-border/50">
                      <span className="text-muted-foreground">IVA Crédito (Facturas gasto):</span>
                      <span className="font-mono font-semibold text-emerald-700">
                        -{formatCLP(f29Consolidado.ivaCreditoReales)}
                      </span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-border/50">
                      <span className="text-muted-foreground">
                        Ret. Honorarios ({formatPercentageCL(CHILE_HONORARIOS_RETENTION_2026 * 100, 2)}):
                      </span>
                      <span className="font-mono font-semibold">
                        +{formatCLP(f29Consolidado.retencionHonorarios)}
                      </span>
                    </div>
                    {f29Consolidado.remanenteCreditoReal > 0 && (
                      <div className="flex justify-between py-1 text-emerald-700">
                        <span>Remanente IVA a favor:</span>
                        <span className="font-mono font-semibold">
                          {formatCLP(f29Consolidado.remanenteCreditoReal)}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between items-baseline pt-2 border-t text-sm font-bold">
                      <span>Total F29 Real Estimado:</span>
                      <span className="font-mono text-amber-800">
                        {formatCLP(f29Consolidado.totalF29Estimado)}
                      </span>
                    </div>
                    <div className="rounded-lg bg-muted/40 p-2.5 text-[11px] text-muted-foreground space-y-1 mt-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-foreground">
                          Referencia Devengada ({f29Consolidado.movCount} movs caja)
                        </span>
                        <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                          {honorariosPolicy === 'company'
                            ? 'Ret. 15,25%: Empresa'
                            : honorariosPolicy === 'split_50_50'
                            ? 'Ret. 15,25%: 50/50'
                            : 'Ret. 15,25%: Prestador'}
                        </Badge>
                      </div>
                      <p>
                        IVA Débito Presupuestado: {formatCLP(f29Consolidado.ivaDebitoDevengado)} · Crédito: {formatCLP(f29Consolidado.ivaCreditoProyectado)}
                        {f29Consolidado.retencionHonorariosDevengada > 0
                          ? ` · Ret. Hon. Est.: ${formatCLP(f29Consolidado.retencionHonorariosDevengada)}`
                          : ''}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Accounts Receivable Table */}
              <Card data-tour-id="treasury-cxc">
                <CardHeader className="pb-3 flex flex-row items-center justify-between gap-2">
                  <CardTitle className="text-base font-semibold">
                    Cuentas por Cobrar por {terms.projectSingular} ({cxcList.length})
                  </CardTitle>
                  {conflictsCount > 0 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setActiveTab('agenda')}
                      className="gap-1.5 text-amber-800 border-amber-300 bg-amber-50 hover:bg-amber-100"
                    >
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Ver {conflictsCount} topes de fecha
                    </Button>
                  )}
                </CardHeader>
                <CardContent>
                  {cxcList.length === 0 ? (
                    <p className="text-xs text-muted-foreground text-center py-8">
                      No hay {terms.projectPlural.toLowerCase()} activos con saldos pendientes por cobrar.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="border-b bg-muted/30 text-[10px] uppercase tracking-wider text-muted-foreground">
                            <th className="py-2.5 px-3 text-left">{terms.projectSingular}</th>
                            <th className="py-2.5 px-3 text-left">Fecha</th>
                            <th className="py-2.5 px-3 text-left">Estado</th>
                            <th className="py-2.5 px-3 text-right">Venta Total</th>
                            <th className="py-2.5 px-3 text-right">Abonado</th>
                            <th className="py-2.5 px-3 text-right">Saldo CxC</th>
                            <th className="py-2.5 px-3 text-right">Acción</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y">
                          {cxcList.map((s) => {
                            const pctPaid =
                              s.presupuestadoVenta > 0
                                ? Math.min(100, Math.round((s.abonosRecibidos / s.presupuestadoVenta) * 100))
                                : 0;
                            return (
                              <tr key={s.event.id} className="hover:bg-muted/20">
                                <td className="py-2.5 px-3">
                                  <p className="font-semibold text-slate-900">{s.event.name}</p>
                                  <p className="text-[11px] text-muted-foreground">
                                    {s.event.client_company || 'Sin cliente'}
                                  </p>
                                </td>
                                <td className="py-2.5 px-3 whitespace-nowrap font-mono">
                                  {s.event.event_date ? formatDateCL(s.event.event_date) : 'Por definir'}
                                </td>
                                <td className="py-2.5 px-3">
                                  <Badge variant="outline" className="text-[10px]">
                                    {EVENT_STATUS_LABELS[s.event.status] || s.event.status}
                                  </Badge>
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono">
                                  {formatCLP(s.presupuestadoVenta)}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono text-emerald-700">
                                  {formatCLP(s.abonosRecibidos)} ({pctPaid}%)
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                                  {formatCLP(s.cxcPendiente)}
                                </td>
                                <td className="py-2.5 px-3 text-right">
                                  <Link href={`/events/${s.event.id}`}>
                                    <Button type="button" variant="ghost" size="sm" className="gap-1 h-7">
                                      Abrir
                                      <ExternalLink className="h-3 w-3" />
                                    </Button>
                                  </Link>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {activeTab === 'reconciler' && (
            hasReconcilerPlan ? (
              <BankReconciler events={events} onReconciled={() => fetchTreasuryData(true)} />
            ) : (
              <FeatureLockCard
                compact
                requiredTier="growth"
                title="Conciliador Cartola Bancaria & RCV SII"
                description="Cruce automáticamente movimientos de su cartola bancaria y Registro de Compras y Ventas del SII contra sus proyectos y F29. Disponible desde Crecimiento Inteligente IA ($79.990/mes)."
                requiredPlanLabel="Crecimiento Inteligente IA"
              />
            )
          )}

          {activeTab === 'agenda' && (
            <ResourceCalendar events={events} projectPluralLabel={terms.projectPlural} />
          )}
        </>
      )}
    </div>
  );
}

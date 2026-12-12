'use client'

import { useCallback, useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import { createClient } from '@/lib/supabase/client'
import { useUser } from '@/hooks/use-user'
import { useWorkspaceConfig } from '@/hooks/use-workspace-config'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
const RevenueChart = dynamic(
  () => import('@/components/analytics/revenue-chart').then((m) => m.RevenueChart),
  { ssr: false }
)
import { formatCLP, getMonthName } from '@/lib/utils'
import { computePortfolioFinancials } from '@/lib/finance-core'
import { getVerticalModuleIcon, getVerticalModuleMeta } from '@/lib/vertical-modules'
import { can } from '@/lib/rbac'
import type { MonthlyData } from '@/types'
import {
  DollarSign,
  CheckCircle,
  Clock,
  Users,
  Loader2,
  Plus,
  List,
  FlaskConical,
  ArrowRight,
  Sparkles,
  Store,
  TrendingUp,
  TrendingDown,
  Receipt,
} from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { AnimatedNumber } from '@/components/ui/motion-primitives'

interface ShowcaseEvent {
  id: string
  name: string
  status: string
  has_retail_sales?: boolean
}

interface DashboardData {
  eventsPlanning: number
  eventsApproved: number
  eventsCompleted: number
  totalRevenue: number
  totalRevenueBruto: number
  totalCosts: number
  netProfit: number
  ivaDebito: number
  ivaCredito: number
  ivaNetoF29: number
  remanenteIvaF29: number
  avgMarginPct: number
  momChangePct: number | null
  monthlySeries: MonthlyData[]
  pendingUsers: number
  completedShowcase: ShowcaseEvent | null
  consolidatedShowcase: ShowcaseEvent | null
  planningShowcase: ShowcaseEvent | null
}

export default function DashboardPage() {
  const { organization, profile, isAdmin, isDemo } = useUser()
  const { terms, industry, isDuoExempt, entitlements } = useWorkspaceConfig()
  const canViewMargins = can(profile, 'view_costs_margins', entitlements)
  const [data, setData] = useState<DashboardData>({
    eventsPlanning: 0,
    eventsApproved: 0,
    eventsCompleted: 0,
    totalRevenue: 0,
    totalRevenueBruto: 0,
    totalCosts: 0,
    netProfit: 0,
    ivaDebito: 0,
    ivaCredito: 0,
    ivaNetoF29: 0,
    remanenteIvaF29: 0,
    avgMarginPct: 0,
    momChangePct: null,
    monthlySeries: [],
    pendingUsers: 0,
    completedShowcase: null,
    consolidatedShowcase: null,
    planningShowcase: null,
  })
  const [loading, setLoading] = useState(true)

  const organizationId = organization?.id
  const taxRegime = organization?.bank_info?.__saas_config?.tax_regime
  const honorariosPolicy =
    organization?.bank_info?.__saas_config?.honorarios_retention_policy || 'contractor'

  const fetchData = useCallback(async () => {
    setLoading(true)
    const supabase = createClient()

    try {
      let query = supabase
        .from('events')
        .select('id, name, status, event_date, month, year, tax_regime, has_retail_sales, event_items(*)')
        .is('deleted_at', null)
      if (organizationId) {
        query = query.eq('organization_id', organizationId)
      }
      const { data: eventsData, error: eventsError } = await query

      if (eventsError) throw eventsError

      const events = (eventsData as any[]) || []

      let completedShowcase: ShowcaseEvent | null = null
      let consolidatedShowcase: ShowcaseEvent | null = null
      let planningShowcase: ShowcaseEvent | null = null

      events.forEach((e) => {
        if (e.status === 'planning' && !planningShowcase) {
          planningShowcase = e
        } else if (e.status === 'approved' && e.has_retail_sales && !consolidatedShowcase) {
          consolidatedShowcase = e
        } else if (e.status === 'completed') {
          completedShowcase = e
        }
      })

      if (!consolidatedShowcase) {
        consolidatedShowcase =
          events.find((e) => e.has_retail_sales) || events.find((e) => e.status === 'approved') || null
      }

      const portfolio = computePortfolioFinancials(events, {
        taxRegime,
        honorariosPolicy,
        includeStatuses: ['completed'],
        onlyApprovedItems: true,
      })

      const sortedSeries: MonthlyData[] = portfolio.monthlySeries.map((m) => ({
        month: getMonthName(m.monthNumber),
        ventas: m.ventasNetas,
        costos: m.costosNetos,
      }))

      let momChangePct: number | null = null
      if (sortedSeries.length >= 2) {
        const last = sortedSeries[sortedSeries.length - 1].ventas
        const prev = sortedSeries[sortedSeries.length - 2].ventas
        if (prev > 0) {
          momChangePct = ((last - prev) / prev) * 100
        }
      }

      let pendingCount = 0
      if (isAdmin && !isDemo) {
        const { count } = await supabase
          .from('profiles')
          .select('*', { count: 'exact', head: true })
          .eq('status', 'pending')
        pendingCount = count || 0
      }

      setData({
        eventsPlanning: portfolio.planningCount,
        eventsApproved: portfolio.approvedCount,
        eventsCompleted: portfolio.completedCount,
        totalRevenue: portfolio.facturacionNeta,
        totalRevenueBruto: portfolio.facturacionBruta,
        totalCosts: portfolio.costosNetos,
        netProfit: portfolio.utilidadNeta,
        ivaDebito: portfolio.ivaDebito,
        ivaCredito: portfolio.ivaCredito,
        ivaNetoF29: portfolio.ivaNetoF29,
        remanenteIvaF29: portfolio.remanenteIvaF29,
        avgMarginPct: portfolio.margenPromedioVentaPct,
        momChangePct,
        monthlySeries: sortedSeries,
        pendingUsers: pendingCount,
        completedShowcase,
        consolidatedShowcase,
        planningShowcase,
      })
    } catch (error) {
      console.error('Error fetching dashboard data:', error)
    } finally {
      setLoading(false)
    }
  }, [isAdmin, isDemo, organizationId, taxRegime, honorariosPolicy])

  useEffect(() => {
    fetchData()
    const onRefresh = () => fetchData()
    window.addEventListener('figura:local-db-changed', onRefresh)
    window.addEventListener('figura:org-updated', onRefresh)
    return () => {
      window.removeEventListener('figura:local-db-changed', onRefresh)
      window.removeEventListener('figura:org-updated', onRefresh)
    }
  }, [fetchData, industry.id])

  if (loading) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  const orgName = organization?.name || 'FIGURA'
  const activeModulesCount = Object.values(entitlements.modules).filter(Boolean).length
  const activeIndustryId = isDuoExempt ? 'eventos_banqueteria' : industry.id
  const verticalMeta = getVerticalModuleMeta(activeIndustryId)
  const VerticalIcon = getVerticalModuleIcon(activeIndustryId)

  return (
    <div className="p-4 sm:p-6 space-y-7 max-w-7xl mx-auto">
      {!isDuoExempt && !isDemo ? (
        <div className="glass-luxury hairline-shimmer text-foreground rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-reveal-up">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="bg-[#4A607A]/12 text-[#3B4F66] border border-[#4A607A]/25 text-[10px] tracking-wider uppercase font-semibold">
                {industry.shortName}
              </Badge>
              {entitlements.modules.mod_ai_suite && (
                <Badge variant="outline" className="border-[#467366]/35 text-[#2E5248] bg-[#467366]/10 text-[10px]">
                  <Sparkles className="h-3 w-3 mr-1" />
                  IA ACTIVA ({entitlements.aiCallsRemaining} disp.)
                </Badge>
              )}
              {entitlements.effectiveTier === 'custom' && (
                <Badge variant="outline" className="text-xs">
                  {activeModulesCount} módulos activos
                </Badge>
              )}
            </div>
            <h1 className="text-3xl font-bold tracking-tight">Bienvenido a {orgName} ERP</h1>
            <p className="text-muted-foreground text-sm sm:text-base">
              Panel de control, rentabilidad y gestión de {terms.projectPlural.toLowerCase()}
            </p>
          </div>

          <Link href="/billing" className="shrink-0">
            <Button size="sm" className="font-semibold tactile-press">
              {entitlements.effectiveTier === 'free' ? 'Desbloquear IA y PDF' : 'Gestionar Suscripción'}
            </Button>
          </Link>
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="bg-[#1261E0]/10 text-[#0F4FB8] border border-[#1261E0]/20 text-[10px] tracking-wider uppercase font-semibold">
                {industry.shortName}
              </Badge>
              {data.momChangePct !== null && (
                <Badge
                  variant="outline"
                  className={
                    data.momChangePct >= 0
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700 text-[10px]'
                      : 'border-rose-200 bg-rose-50 text-rose-700 text-[10px]'
                  }
                >
                  {data.momChangePct >= 0 ? (
                    <TrendingUp className="h-3 w-3 mr-1" />
                  ) : (
                    <TrendingDown className="h-3 w-3 mr-1" />
                  )}
                  Último mes {data.momChangePct >= 0 ? '+' : ''}
                  {data.momChangePct.toFixed(1)}%
                </Badge>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Bienvenido a {orgName}</h1>
            <p className="text-muted-foreground text-sm sm:text-base">
              Control ejecutivo, flujo financiero y gestión de {terms.projectPlural.toLowerCase()}
            </p>
          </div>
          <Link href="/events/new" data-tour-id="simulate-action-btn" className="shrink-0">
            <Button className="tactile-press gap-2 font-semibold">
              <Plus className="h-4 w-4" />
              {terms.newProjectCta}
            </Button>
          </Link>
        </div>
      )}

      {/* KPIs Principales */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card data-tour-id="inventory-grid" className="glass-card spotlight-card animate-reveal-up">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{terms.projectPlural} en Planificación</CardTitle>
            <Clock className="h-4 w-4 text-[#1261E0]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold font-mono tabular-nums">
              <AnimatedNumber value={data.eventsPlanning} duration={550} />
            </div>
            <Link href="/events" className="text-xs text-[#1261E0] hover:underline mt-1 inline-block">
              Ver {terms.projectPlural.toLowerCase()} →
            </Link>
          </CardContent>
        </Card>

        <Card className="glass-card spotlight-card animate-reveal-up">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{terms.projectPlural} Aprobados</CardTitle>
            <CheckCircle className="h-4 w-4 text-[#0D8A72]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold font-mono tabular-nums">
              <AnimatedNumber value={data.eventsApproved} duration={550} />
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              En ejecución activa
            </p>
          </CardContent>
        </Card>

        <Card data-tour-id="quick-invoice-btn" className="glass-card spotlight-card animate-reveal-up">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">IVA Neto Proyectado F29</CardTitle>
            <Receipt className="h-4 w-4 text-[#0284C7]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold font-mono tabular-nums">
              <AnimatedNumber value={data.ivaNetoF29} format="clp" duration={600} />
            </div>
            <p className="text-xs text-muted-foreground mt-1 tabular-nums">
              {data.remanenteIvaF29 > 0
                ? `Remanente a favor: ${formatCLP(data.remanenteIvaF29)}`
                : `Débito ${formatCLP(data.ivaDebito)} − Créd. ${formatCLP(data.ivaCredito)}`}
            </p>
          </CardContent>
        </Card>

        <Card data-tour-id="kpi-ebitda" className="glass-card spotlight-card animate-reveal-up">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Facturación Neta (ex-IVA)</CardTitle>
            <DollarSign className="h-4 w-4 text-[#0D8A72]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold font-mono tabular-nums">
              <AnimatedNumber value={data.totalRevenue} format="clp" duration={700} />
            </div>
            <p
              className={`text-xs font-medium mt-1 tabular-nums ${
                data.netProfit >= 0 ? 'text-[#0D8A72]' : 'text-rose-700'
              }`}
            >
              {canViewMargins
                ? `Utilidad neta: ${formatCLP(data.netProfit)} · Margen ${data.avgMarginPct.toFixed(1)}%`
                : `${data.eventsCompleted} ${terms.projectPlural.toLowerCase()} cerrados`}
            </p>
          </CardContent>
        </Card>

        {!isDemo && data.pendingUsers > 0 && (
          <Card className="glass-card animate-reveal-up md:col-span-2 lg:col-span-4 bg-[#1261E0]/[0.05] border-[#1261E0]/25">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-[#0F4FB8]">Atención Requerida</CardTitle>
              <Users className="h-4 w-4 text-[#1261E0]" />
            </CardHeader>
            <CardContent className="flex items-center justify-between">
              <div className="text-sm text-foreground/85">
                Hay <span className="font-bold font-mono">{data.pendingUsers}</span> solicitudes de usuarios pendientes de aprobación.
              </div>
              <Link href="/governance">
                <Button variant="outline" size="sm" className="border-[#1261E0]/30 text-[#0F4FB8] hover:bg-[#1261E0]/10">
                  Ir a Gobernanza
                </Button>
              </Link>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Gráfico de Evolución Mensual (Crecimiento y Caídas Estacionales) */}
      {canViewMargins && data.monthlySeries.length > 0 && (
        <div data-tour-id="dashboard-trend" className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
          <div className="lg:col-span-2">
            <RevenueChart data={data.monthlySeries} />
          </div>
          <Card className="glass-card flex flex-col justify-between p-6 space-y-4">
            <div className="space-y-2">
              <Badge variant="outline" className="text-[10px] uppercase tracking-wider text-[#3B4F66] border-[#4A607A]/25">
                Pulso Ejecutivo · {industry.shortName}
              </Badge>
              <h3 className="text-lg font-semibold tracking-tight">
                Salud de Margen &amp; Estacionalidad
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Visualice los meses de expansión y las bajas estacionales para anticipar flujo de caja, compras con factura y capacidad de equipo.
              </p>
            </div>
            <div className="space-y-3 text-xs border-t border-slate-200/75 pt-4">
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Costos Netos Cerrados (ex-IVA)</span>
                <span className="font-semibold font-mono tabular-nums text-rose-700">
                  {formatCLP(data.totalCosts)}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Margen s/ Venta vs Meta ({industry.targetMarginPct}%)</span>
                <span className="font-semibold font-mono tabular-nums text-[#0D8A72]">
                  {data.avgMarginPct.toFixed(1)}%
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Meses con Cierre Registrado</span>
                <span className="font-semibold font-mono tabular-nums">
                  {data.monthlySeries.length} meses
                </span>
              </div>
            </div>
            <Link href="/analytics" className="block">
              <Button variant="outline" className="w-full justify-between text-xs font-semibold">
                Abrir {terms.analyticsLabel} Completa
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </Card>
        </div>
      )}

      {/* Demo Sandbox Guided Scenarios (100% dinámicos según el rubro activo) */}
      {isDemo && (
        <Card data-tour-id="demo-scenarios" className="glass-card border-[#1261E0]/25 bg-gradient-to-br from-[#1261E0]/[0.05] via-white to-[#0D8A72]/[0.04]">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FlaskConical className="h-5 w-5 text-[#1261E0]" />
                <CardTitle className="text-lg">
                  Escenarios Reales de {industry.shortName}
                </CardTitle>
              </div>
              <Badge variant="outline" className="bg-[#1261E0]/10 text-[#0F4FB8] border-[#1261E0]/25 font-mono text-[11px] font-semibold">
                Explora cada etapa en vivo
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 text-xs">
            {data.completedShowcase && (
              <Link
                href={`/events/${data.completedShowcase.id}`}
                className="group rounded-xl border border-border/80 bg-white p-4 hover:border-[#1261E0]/40 hover:shadow-sm transition-all flex flex-col justify-between gap-2"
              >
                <div className="space-y-1.5">
                  <Badge className="bg-[#0D8A72]/12 text-[#0D8A72] hover:bg-[#0D8A72]/15 border-0">
                    Completado + Cierre
                  </Badge>
                  <h3 className="font-bold text-sm text-foreground group-hover:text-[#1261E0] line-clamp-2">
                    {data.completedShowcase.name}
                  </h3>
                  <p className="text-muted-foreground leading-relaxed">
                    Revisa partidas aprobadas, abonos, gastos reales, balance IVA F29 y reporte PDF.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 font-semibold text-[#1261E0]">
                  Ver cierre <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </Link>
            )}

            {data.consolidatedShowcase && (
              <Link
                href={`/events/${data.consolidatedShowcase.id}`}
                className="group rounded-xl border border-border/80 bg-white p-4 hover:border-[#1261E0]/40 hover:shadow-sm transition-all flex flex-col justify-between gap-2"
              >
                <div className="space-y-1.5">
                  <Badge className="bg-[#0284C7]/12 text-[#0369A1] hover:bg-[#0284C7]/15 border-0 inline-flex items-center gap-1">
                    <Store className="h-3 w-3" /> Insumos Agrupados
                  </Badge>
                  <h3 className="font-bold text-sm text-foreground group-hover:text-[#1261E0] line-clamp-2">
                    {data.consolidatedShowcase.name}
                  </h3>
                  <p className="text-muted-foreground leading-relaxed">
                    Explora partidas padre/hijo con materiales prorrateados por unidad y margen real.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 font-semibold text-[#1261E0]">
                  Ver desglose <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </Link>
            )}

            {data.planningShowcase && (
              <Link
                href={`/events/${data.planningShowcase.id}`}
                className="group rounded-xl border border-border/80 bg-white p-4 hover:border-[#1261E0]/40 hover:shadow-sm transition-all flex flex-col justify-between gap-2"
              >
                <div className="space-y-1.5">
                  <Badge className="bg-[#1261E0]/12 text-[#0F4FB8] hover:bg-[#1261E0]/15 border-0 inline-flex items-center gap-1">
                    <Sparkles className="h-3 w-3" /> Borrador + IA
                  </Badge>
                  <h3 className="font-bold text-sm text-foreground group-hover:text-[#1261E0] line-clamp-2">
                    {data.planningShowcase.name}
                  </h3>
                  <p className="text-muted-foreground leading-relaxed">
                    Prueba el Borrador de Costos, optimización de márgenes IA y cotizador PDF en 1 clic.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 font-semibold text-[#1261E0]">
                  Probar borrador <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </Link>
            )}

            <Link
              href="/analytics"
              className="group rounded-xl border border-border/80 bg-white p-4 hover:border-[#1261E0]/40 hover:shadow-sm transition-all flex flex-col justify-between gap-2"
            >
              <div className="space-y-1.5">
                <Badge className="bg-slate-200/80 text-slate-800 hover:bg-slate-200 border-0">
                  {terms.analyticsLabel}
                </Badge>
                <h3 className="font-bold text-sm text-foreground group-hover:text-[#1261E0]">
                  Analítica &amp; Excel F29
                </h3>
                <p className="text-muted-foreground leading-relaxed">
                  Analiza crecimiento y caídas mensuales, distribución de costos y exporta tu libro Excel.
                </p>
              </div>
              <span className="inline-flex items-center gap-1 font-semibold text-[#1261E0]">
                Ver analítica <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>
          </CardContent>
        </Card>
      )}

      {/* Acceso Directo Ejecutivo a la Estación Especialista del Rubro */}
      <Card
        data-tour-id="dashboard-quick-actions"
        className="glass-card border-[#1261E0]/25 bg-gradient-to-r from-[#1261E0]/[0.05] via-white/95 to-[#0D8A72]/[0.04]"
      >
        <CardContent className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="h-11 w-11 rounded-2xl bg-[#1261E0]/10 border border-[#1261E0]/20 flex items-center justify-center shrink-0 text-[#0F4FB8]">
              <VerticalIcon className="h-5 w-5" />
            </div>
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge className={verticalMeta.accentBadgeClass}>
                  Módulo Especialista · {industry.shortName}
                </Badge>
                {verticalMeta.featurePills.map((pill) => (
                  <Badge
                    key={pill}
                    variant="outline"
                    className="text-[10px] bg-white/85 border-slate-200 text-slate-700"
                  >
                    {pill}
                  </Badge>
                ))}
              </div>
              <h2 className="text-base sm:text-lg font-bold tracking-tight text-foreground">
                {verticalMeta.navLabel}
              </h2>
              <p className="text-xs text-muted-foreground leading-relaxed max-w-3xl">
                {verticalMeta.executiveSummary}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link href="/costs">
              <Button variant="outline" size="sm" className="tactile-press text-xs bg-white/90">
                <List className="mr-1.5 h-3.5 w-3.5" />
                {terms.catalogLabel}
              </Button>
            </Link>
            <Link href="/especialidad">
              <Button size="sm" className="tactile-press font-semibold gap-1.5 text-xs">
                Abrir {verticalMeta.navLabel}
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useUser } from '@/hooks/use-user'
import { useWorkspaceConfig } from '@/hooks/use-workspace-config'
import { FeatureLockCard } from '@/components/billing/feature-gate'
import { MasterCost } from '@/types'
import { CostsTable } from '@/components/costs/costs-table'
import { CostFormDialog } from '@/components/costs/cost-form-dialog'
import { StrategicPricingDialog } from '@/components/costs/strategic-pricing-dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import {
  Dialog,
  DialogBody,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  COMPANY_COST_TEMPLATES,
  CostResourceType,
  CostTemplatePreset,
  RESOURCE_TYPE_LABELS,
  computeCostTaxBreakdown,
  formatCostMetadata,
} from '@/lib/cost-metadata'
import { validateSpreadsheetMagicBytes } from '@/lib/file-validation'
import { parseChileanNumberOrZero } from '@/lib/chilean-number'
import {
  calculateFinancials,
  calculateGananciaFromTotal,
  formatCLP,
  formatPercentage,
} from '@/lib/utils'
import { canCreateCost } from '@/lib/plan-guards'
import { can } from '@/lib/rbac'
import { DUO_ORG_SLUG } from '@/lib/constants'
import {
  Plus,
  Sparkles,
  Users,
  Receipt,
  TrendingUp,
  Layers,
  BookOpen,
  Check,
  Loader2,
  Download,
  Upload,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react'

function normalizeSpreadsheetHeader(raw: unknown): string {
  return String(raw ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
}

function parseBooleanCell(raw: unknown, defaultValue: boolean): boolean {
  const txt = normalizeSpreadsheetHeader(raw)
  if (!txt) return defaultValue
  if (['no', 'false', '0', 'exento', 'sin_iva'].includes(txt)) return false
  if (['si', 'yes', 'true', '1', 'afecto', 'con_iva'].includes(txt)) return true
  return defaultValue
}

function parseResourceTypeCell(raw: unknown): CostResourceType {
  const txt = normalizeSpreadsheetHeader(raw)
  if (txt.includes('personal') || txt.includes('rrhh')) return 'personal'
  if (txt.includes('insumo') || txt.includes('banquet') || txt.includes('material')) return 'insumo'
  if (txt.includes('logist') || txt.includes('flete') || txt.includes('traslado')) return 'logistica'
  return 'servicio'
}

export default function CostsPage() {
  const { organization, profile, isDemo } = useUser()
  const { terms, industry, entitlements, isDuoExempt } = useWorkspaceConfig()
  const [costs, setCosts] = useState<MasterCost[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [templatesOpen, setTemplatesOpen] = useState(false)
  const [addingTemplateId, setAddingTemplateId] = useState<string | null>(null)
  const [addingAllTemplates, setAddingAllTemplates] = useState(false)
  const [strategicDialogOpen, setStrategicDialogOpen] = useState(false)
  const [strategicProposalApplied, setStrategicProposalApplied] = useState(false)
  const [editingCost, setEditingCost] = useState<MasterCost | null>(null)
  const [exportingExcel, setExportingExcel] = useState(false)
  const [importingExcel, setImportingExcel] = useState(false)
  const [excelNotice, setExcelNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const excelInputRef = useRef<HTMLInputElement | null>(null)

  const isDuoOrg = organization?.slug === DUO_ORG_SLUG
  const activeTemplates: CostTemplatePreset[] = isDuoOrg
    ? COMPANY_COST_TEMPLATES
    : (industry.starterCatalog as unknown as CostTemplatePreset[])
  const retentionPolicy =
    organization?.bank_info?.__saas_config?.honorarios_retention_policy || 'contractor'
  const canEditCatalog = can(profile, 'edit_catalog', entitlements)
  const canViewCostsMargins = can(profile, 'view_costs_margins', entitlements)
  const hideMargins = !canViewCostsMargins
  const canUseMassPricing =
    canEditCatalog &&
    canViewCostsMargins &&
    !entitlements.isExpiredLock &&
    (isDuoExempt || entitlements.effectiveTier !== 'free')

  const fetchCosts = async () => {
    setLoading(true)
    const supabase = createClient()
    const { data, error } = await supabase
      .from('master_costs')
      .select('*')
      .order('servicio', { ascending: true })

    if (!error && data) {
      const allCosts = data as MasterCost[]
      const isApplied =
        allCosts.some((c) => c.servicio === '__SYSTEM_STRATEGIC_PROPOSAL_2026_APPLIED__') ||
        (typeof window !== 'undefined' &&
          localStorage.getItem('duo_strategic_proposal_2026_applied') === 'true')
      setStrategicProposalApplied(isApplied)

      const visibleData = allCosts.filter((c) => !c.servicio.startsWith('__SYSTEM_'))
      setCosts(visibleData)
    }
    setLoading(false)
  }

  useEffect(() => {
    fetchCosts()
    const onRefresh = () => fetchCosts()
    window.addEventListener('figura:local-db-changed', onRefresh)
    window.addEventListener('figura:org-updated', onRefresh)
    return () => {
      window.removeEventListener('figura:local-db-changed', onRefresh)
      window.removeEventListener('figura:org-updated', onRefresh)
    }
  }, [industry.id])

  const stats = useMemo(() => {
    const breakdowns = costs.map((c) => computeCostTaxBreakdown(c, retentionPolicy))
    const staffCount = breakdowns.filter((b) => b.meta.resourceType === 'personal').length
    const facturaCount = breakdowns.filter((b) => b.tipoDocCompra === 'factura').length
    const totalVentaNeta = breakdowns.reduce((acc, b) => acc + b.valorNetoVenta, 0)
    const totalGanancia = breakdowns.reduce((acc, b) => acc + b.gananciaNeta, 0)
    const avgMargin = totalVentaNeta > 0 ? (totalGanancia / totalVentaNeta) * 100 : 0

    return {
      total: costs.length,
      staffCount,
      facturaCount,
      boletaCount: costs.length - facturaCount,
      avgMargin,
    }
  }, [costs, retentionPolicy])

  const existingServiceNames = useMemo(
    () => new Set(costs.map((c) => c.servicio.trim().toLowerCase())),
    [costs]
  )

  const costGuard = useMemo(
    () => canCreateCost(entitlements, costs.length),
    [entitlements, costs.length]
  )
  const reachedCostLimit = !costGuard.allowed

  const handleAdd = () => {
    if (!canEditCatalog) {
      alert('Su rol actual no tiene permisos para editar el catálogo.')
      return
    }
    if (reachedCostLimit) {
      alert(
        costGuard.reason ||
          `Alcanzó el límite de ${entitlements.maxCosts} ítems en su plan actual. Puede editar los existentes o mejorar su suscripción.`
      )
      return
    }
    setEditingCost(null)
    setDialogOpen(true)
  }

  const handleEdit = (cost: MasterCost) => {
    if (!canEditCatalog) return
    setEditingCost(cost)
    setDialogOpen(true)
  }

  const handleDelete = async (id: string) => {
    if (!canEditCatalog) return
    const target = costs.find((c) => c.id === id)
    if (isDemo && target?.is_demo_base) {
      alert(
        'Esta tarifa pertenece a los ejemplos base de la sesión de prueba. Puedes crear nuevas tarifas y eliminarlas libremente, o editar los valores y luego usar "Resetear Prueba".'
      )
      return
    }
    if (window.confirm('¿Está seguro de que desea eliminar este servicio?')) {
      const supabase = createClient()
      const { error } = await supabase.from('master_costs').delete().eq('id', id)
      if (error) {
        alert('No se pudo eliminar la tarifa: ' + error.message)
      }
      fetchCosts()
    }
  }

  const buildPayloadFromTemplate = (tpl: CostTemplatePreset) => {
    const fin = calculateFinancials(
      tpl.costo,
      tpl.ganancia,
      tpl.tipo_doc_costo,
      tpl.aplicaIvaVenta,
      false
    )
    const tiempoDetalle = formatCostMetadata({
      resourceType: tpl.resourceType,
      staffCount: tpl.staffCount,
      staffHours: tpl.staffHours,
      staffModality: tpl.staffModality,
      aplicaIvaVenta: tpl.aplicaIvaVenta,
      cleanDetail: tpl.detail,
    })

    return {
      ...(organization?.id ? { organization_id: organization.id } : {}),
      servicio: tpl.servicio,
      tiempo_detalle: tiempoDetalle,
      tipo_evento: tpl.tipo_evento,
      costo: tpl.costo,
      ganancia: tpl.ganancia,
      valor_neto: fin.valorNeto,
      valor_total: fin.valorTotal,
      tipo_doc_costo: tpl.tipo_doc_costo,
    }
  }

  const handleExportExcel = async () => {
    if (costs.length === 0 || exportingExcel) return
    setExportingExcel(true)
    setExcelNotice(null)
    try {
      const { downloadWorkbookXlsx } = await import('@/lib/spreadsheet-io')
      const rows = costs.map((cost) => {
        const b = computeCostTaxBreakdown(cost, retentionPolicy)
        const marginPct =
          b.valorNetoVenta > 0 ? Math.round((b.gananciaNeta / b.valorNetoVenta) * 1000) / 10 : 0
        if (!canViewCostsMargins) {
          return {
            Servicio: cost.servicio,
            Categoría: cost.tipo_evento || 'General',
            Tipo_Recurso: RESOURCE_TYPE_LABELS[b.meta.resourceType],
            Detalle: b.meta.cleanDetail || '',
            Afecto_IVA_Venta: b.meta.aplicaIvaVenta ? 'Sí' : 'No',
            Valor_Neto_CLP: b.valorNetoVenta,
            IVA_Debito_CLP: b.ivaDebito,
            Valor_Total_CLP: b.valorTotalVenta,
          }
        }
        return {
          Servicio: cost.servicio,
          Categoría: cost.tipo_evento || 'General',
          Tipo_Recurso: RESOURCE_TYPE_LABELS[b.meta.resourceType],
          Detalle: b.meta.cleanDetail || '',
          Doc_Compra: b.tipoDocCompra === 'boleta' ? 'Boleta' : 'Factura',
          Afecto_IVA_Venta: b.meta.aplicaIvaVenta ? 'Sí' : 'No',
          Costo_Compra_CLP: b.costoBruto,
          Ganancia_Neta_CLP: b.gananciaNeta,
          Margen_Venta_Pct: marginPct,
          Valor_Neto_CLP: b.valorNetoVenta,
          IVA_Debito_CLP: b.ivaDebito,
          Valor_Total_CLP: b.valorTotalVenta,
        }
      })

      await downloadWorkbookXlsx(`FIGURA_Catalogo_Tarifas_${industry.id}.xlsx`, [
        { name: 'Catalogo_Tarifas', rows },
      ])
      setExcelNotice({
        type: 'success',
        text: `Catálogo exportado (${rows.length} tarifas).`,
      })
    } catch (err: any) {
      setExcelNotice({
        type: 'error',
        text: err?.message || 'No se pudo exportar el catálogo a Excel.',
      })
    } finally {
      setExportingExcel(false)
    }
  }

  const handleImportExcelChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    if (!canEditCatalog) {
      setExcelNotice({ type: 'error', text: 'Su rol actual no tiene permisos para importar tarifas.' })
      return
    }
    if (reachedCostLimit) {
      setExcelNotice({
        type: 'error',
        text:
          costGuard.reason ||
          `Alcanzó el límite de ${entitlements.maxCosts} tarifas en su plan actual.`,
      })
      return
    }

    setImportingExcel(true)
    setExcelNotice(null)
    try {
      const fileName = file.name.toLowerCase()
      const isCsv = fileName.endsWith('.csv') || file.type === 'text/csv'
      const buffer = await file.arrayBuffer()
      if (!isCsv) {
        const validation = validateSpreadsheetMagicBytes(new Uint8Array(buffer), file.name, file.type)
        if (!validation.valid) {
          throw new Error(validation.error || 'Archivo Excel inválido o dañado.')
        }
      }

      const { parseSpreadsheetArrayBufferToMatrix } = await import('@/lib/spreadsheet-io')
      const matrix = await parseSpreadsheetArrayBufferToMatrix(buffer, isCsv, { maxRows: 500 })
      if (!matrix || matrix.length < 2) {
        throw new Error('La planilla debe incluir una fila de encabezados y al menos una tarifa.')
      }

      const headers = matrix[0].map(normalizeSpreadsheetHeader)
      const findCol = (candidates: string[]) =>
        headers.findIndex((h) => candidates.some((c) => h === c || h.includes(c)))

      const idxServicio = findCol(['servicio', 'nombre', 'recurso', 'item', 'producto'])
      if (idxServicio < 0) {
        throw new Error('No se encontró la columna obligatoria "Servicio" en la primera fila.')
      }

      const idxCategoria = findCol(['categoria', 'tipo_evento', 'rubro'])
      const idxTipoRecurso = findCol(['tipo_recurso', 'naturaleza'])
      const idxDetalle = findCol(['detalle', 'tiempo_detalle', 'alcance', 'descripcion'])
      const idxDoc = findCol(['doc_compra', 'tipo_doc_costo', 'documento'])
      const idxIvaVenta = findCol(['afecto_iva_venta', 'iva_venta', 'aplica_iva'])
      const idxCosto = findCol(['costo_compra_clp', 'costo_compra', 'costo'])
      const idxGanancia = findCol(['ganancia_neta_clp', 'ganancia_neta', 'ganancia'])
      const idxValorNeto = findCol(['valor_neto_clp', 'valor_neto', 'neto'])
      const idxValorTotal = findCol(['valor_total_clp', 'valor_total', 'total_cliente', 'precio'])

      const defaultCategory = industry.categories[0] || 'General'
      const parsedRows: Array<Record<string, unknown>> = []

      for (let r = 1; r < matrix.length; r++) {
        const row = matrix[r]
        if (!row) continue
        const servicioVal = String(row[idxServicio] ?? '').trim()
        if (!servicioVal) continue

        const categoriaVal =
          idxCategoria >= 0 && String(row[idxCategoria] ?? '').trim()
            ? String(row[idxCategoria]).trim()
            : defaultCategory
        const resourceType =
          idxTipoRecurso >= 0 ? parseResourceTypeCell(row[idxTipoRecurso]) : 'servicio'
        const cleanDetail = idxDetalle >= 0 ? String(row[idxDetalle] ?? '').trim() : ''
        const docRaw = idxDoc >= 0 ? normalizeSpreadsheetHeader(row[idxDoc]) : ''
        const tipoDoc: 'factura' | 'boleta' = docRaw.includes('boleta') || docRaw.includes('honor')
          ? 'boleta'
          : 'factura'
        const aplicaIvaVenta = idxIvaVenta >= 0 ? parseBooleanCell(row[idxIvaVenta], true) : true

        const costoRaw =
          canViewCostsMargins && idxCosto >= 0
            ? Math.max(0, Math.round(parseChileanNumberOrZero(row[idxCosto] as any)))
            : 0
        const gananciaRaw =
          canViewCostsMargins && idxGanancia >= 0
            ? Math.round(parseChileanNumberOrZero(row[idxGanancia] as any))
            : null
        const valorTotalRaw =
          idxValorTotal >= 0
            ? Math.max(0, Math.round(parseChileanNumberOrZero(row[idxValorTotal] as any)))
            : 0
        const valorNetoRaw =
          idxValorNeto >= 0
            ? Math.max(0, Math.round(parseChileanNumberOrZero(row[idxValorNeto] as any)))
            : 0

        let resolvedGanancia = 0
        let fin
        if (gananciaRaw !== null && canViewCostsMargins) {
          resolvedGanancia = gananciaRaw
          fin = calculateFinancials(costoRaw, gananciaRaw, tipoDoc, aplicaIvaVenta, false)
        } else if (valorTotalRaw > 0) {
          const res = calculateGananciaFromTotal(costoRaw, valorTotalRaw, tipoDoc, aplicaIvaVenta, false)
          resolvedGanancia = res.ganancia
          fin = res
        } else if (valorNetoRaw > 0) {
          const totalFromNet = aplicaIvaVenta ? Math.round(valorNetoRaw * 1.19) : valorNetoRaw
          const res = calculateGananciaFromTotal(costoRaw, totalFromNet, tipoDoc, aplicaIvaVenta, false)
          resolvedGanancia = res.ganancia
          fin = res
        } else {
          resolvedGanancia = 0
          fin = calculateFinancials(costoRaw, 0, tipoDoc, aplicaIvaVenta, false)
        }

        const tiempoDetalle = formatCostMetadata({
          resourceType,
          staffCount: 1,
          staffHours: '6 hrs',
          staffModality: tipoDoc === 'boleta' ? 'honorarios' : 'factura_subcontrato',
          aplicaIvaVenta,
          cleanDetail,
        })

        parsedRows.push({
          ...(organization?.id ? { organization_id: organization.id } : {}),
          servicio: servicioVal.slice(0, 140),
          tiempo_detalle: tiempoDetalle,
          tipo_evento: categoriaVal.slice(0, 80),
          costo: costoRaw,
          ganancia: resolvedGanancia,
          valor_neto: fin.valorNeto,
          valor_total: fin.valorTotal,
          tipo_doc_costo: tipoDoc,
        })
      }

      if (parsedRows.length === 0) {
        throw new Error('No se encontraron filas válidas con "Servicio" en la planilla.')
      }

      let rowsToInsert = parsedRows
      let truncatedMsg = ''
      if (costGuard.remaining !== null) {
        if (costGuard.remaining <= 0) {
          throw new Error(
            costGuard.reason ||
              `Alcanzó el límite de ${entitlements.maxCosts} tarifas de su plan actual.`
          )
        }
        if (parsedRows.length > costGuard.remaining) {
          rowsToInsert = parsedRows.slice(0, costGuard.remaining)
          truncatedMsg = ` (limitado a ${rowsToInsert.length} por cupo de plan)`
        }
      }

      const supabase = createClient()
      const { error } = await (supabase.from('master_costs') as any).insert(rowsToInsert as never)
      if (error) throw error

      await fetchCosts()
      setExcelNotice({
        type: 'success',
        text: `Se importaron ${rowsToInsert.length} tarifa(s) al catálogo${truncatedMsg}.`,
      })
    } catch (err: any) {
      setExcelNotice({
        type: 'error',
        text:
          err?.code === '42501'
            ? isDemo
              ? 'Límite de tarifas de prueba alcanzado en Sandbox. Use "Restaurar Demo" para liberar espacio.'
              : 'Su plan o rol actual no permite insertar estas tarifas.'
            : err?.message || 'Error al importar planilla Excel.',
      })
    } finally {
      setImportingExcel(false)
    }
  }

  const handleInsertTemplate = async (tpl: CostTemplatePreset) => {
    if (!canEditCatalog) {
      alert('Su rol actual no tiene permisos para editar el catálogo.')
      return
    }
    if (reachedCostLimit) {
      alert(costGuard.reason || `Alcanzó el límite de ${entitlements.maxCosts} ítems en su plan actual. Mejore su suscripción para agregar más tarifas.`)
      return
    }
    setAddingTemplateId(tpl.id)
    const supabase = createClient()
    try {
      const payload = buildPayloadFromTemplate(tpl)
      const { error } = await (supabase.from('master_costs') as any).insert(payload as never)
      if (error) throw error
      await fetchCosts()
    } catch (error: any) {
      alert(
        error?.code === '42501'
          ? 'Alcanzó el límite de tarifas nuevas en la sesión de prueba. Use "Restaurar Demo" para liberar espacio.'
          : error?.message || 'No se pudo agregar la plantilla.'
      )
    } finally {
      setAddingTemplateId(null)
    }
  }

  const handleImportMissingTemplates = async () => {
    if (!canEditCatalog) {
      alert('Su rol actual no tiene permisos para editar el catálogo.')
      return
    }
    if (reachedCostLimit) {
      alert(costGuard.reason || `Alcanzó el límite de ${entitlements.maxCosts} tarifas de su plan actual.`)
      return
    }
    const missing = activeTemplates.filter(
      (tpl) => !existingServiceNames.has(tpl.servicio.trim().toLowerCase())
    )
    if (missing.length === 0) return

    let toInsert = missing
    if (costGuard.remaining !== null) {
      if (costGuard.remaining <= 0) {
        alert(costGuard.reason || `Alcanzó el límite de ${entitlements.maxCosts} tarifas de su plan actual.`)
        return
      }
      toInsert = missing.slice(0, costGuard.remaining)
    }

    setAddingAllTemplates(true)
    const supabase = createClient()
    try {
      const rows = toInsert.map(buildPayloadFromTemplate)
      const { error } = await (supabase.from('master_costs') as any).insert(rows as never)
      if (error) throw error
      await fetchCosts()
      setTemplatesOpen(false)
    } catch (error: any) {
      alert(
        error?.code === '42501'
          ? isDemo
            ? 'En la cuenta Demo puedes probar importando de a pocas plantillas (límite máx. 15 nuevas sobre las 24 base).'
            : `Alcanzó el límite de tarifas de su plan actual (${entitlements.maxCosts ?? 'máximo'}) o su rol no tiene permisos para importar.`
          : error?.message || 'No se pudieron importar las plantillas.'
      )
    } finally {
      setAddingAllTemplates(false)
    }
  }

  return (
    <div className="container mx-auto py-8 space-y-6">
      <div className="flex flex-col lg:flex-row justify-between lg:items-end gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-3xl font-bold tracking-tight">{terms.catalogLabel}, Personal e IVA</h1>
            {isDemo && (
              <Badge variant="outline" className="bg-amber-50 text-amber-800 border-amber-300">
                {costs.length} Tarifas · {industry.shortName}
              </Badge>
            )}
          </div>
          <p className="text-muted-foreground mt-1.5 text-sm">
            Catálogo maestro de servicios, dotación de personal (RR.HH.) y tratamiento de IVA Crédito / Débito de{' '}
            <span className="font-medium text-foreground">{organization?.name || 'Tu Empresa'}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2" data-tour-id="costs-actions">
          <Button
            type="button"
            variant="outline"
            onClick={handleExportExcel}
            disabled={loading || costs.length === 0 || exportingExcel}
            className="gap-2"
          >
            {exportingExcel ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4 text-emerald-600" />}
            Exportar Excel
          </Button>
          {canEditCatalog && (
            <>
              <input
                ref={excelInputRef}
                type="file"
                accept=".xlsx,.csv"
                onChange={handleImportExcelChange}
                className="hidden"
                data-testid="costs-excel-import-input"
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => excelInputRef.current?.click()}
                disabled={importingExcel || reachedCostLimit || entitlements.isExpiredLock}
                className="gap-2"
              >
                {importingExcel ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4 text-blue-600" />}
                Importar Excel
              </Button>
            </>
          )}
          {canEditCatalog && (
            <Button variant="outline" onClick={() => setTemplatesOpen(true)} className="gap-2">
              <BookOpen className="h-4 w-4 text-primary" />
              Plantillas Base
            </Button>
          )}
          {canUseMassPricing && !(isDuoOrg && strategicProposalApplied) && (
            <Button
              variant="outline"
              onClick={() => setStrategicDialogOpen(true)}
              className="gap-2 border-indigo-200 text-indigo-700 bg-indigo-50/60 hover:bg-indigo-100 shadow-2xs font-semibold"
            >
              <Sparkles className="h-4 w-4 text-indigo-600" />
              {isDuoOrg ? 'Propuesta Estratégica 2026' : 'Ajuste Masivo de Tarifas'}
            </Button>
          )}
          {canEditCatalog && (
            <Button onClick={handleAdd} disabled={reachedCostLimit} className="gap-2 tactile-press">
              <Plus className="h-4 w-4" />
              Agregar Ítem / Personal
            </Button>
          )}
        </div>
      </div>

      {excelNotice && (
        <div
          role={excelNotice.type === 'error' ? 'alert' : 'status'}
          className={`rounded-xl border px-4 py-2.5 text-xs font-medium flex items-center gap-2 ${
            excelNotice.type === 'error'
              ? 'border-destructive/30 bg-destructive/10 text-destructive'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          {excelNotice.type === 'error' ? (
            <AlertTriangle className="h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          )}
          <span>{excelNotice.text}</span>
        </div>
      )}

      {reachedCostLimit && (
        <FeatureLockCard
          compact
          isExpiredLock={entitlements.isExpiredLock}
          title={
            entitlements.isExpiredLock
              ? 'Catálogo en modo solo lectura por suscripción vencida'
              : `Catálogo al límite (${costs.length}/${entitlements.maxCosts} tarifas)`
          }
          description={
            costGuard.reason ||
            'Sus tarifas actuales permanecen 100% operativas. Amplíe su plan para agregar más ítems.'
          }
          requiredPlanLabel={
            costGuard.requiredPlan === 'essential'
              ? 'Operación Esencial (150 ítems)'
              : 'Crecimiento Inteligente IA (Ilimitado)'
          }
        />
      )}

      {/* Tarjetas Resumen KPI */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" data-tour-id="costs-kpis">
        <Card className="border-border/70 shadow-2xs">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Total Catálogo</p>
              <p className="text-2xl font-bold mt-1">{stats.total}</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">Ítems configurados</p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
              <Layers className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-indigo-200/70 bg-indigo-50/20 shadow-2xs">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-indigo-700">Personal y RR.HH.</p>
              <p className="text-2xl font-bold text-indigo-950 mt-1">{stats.staffCount}</p>
              <p className="text-[11px] text-indigo-700/80 mt-0.5">Personal, técnicos o especialistas</p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center">
              <Users className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-blue-200/70 bg-blue-50/20 shadow-2xs">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-blue-700">Documentos Tributarios</p>
              <p className="text-2xl font-bold text-blue-950 mt-1">
                {stats.facturaCount} <span className="text-sm font-normal text-muted-foreground">Fact.</span>
              </p>
              <p className="text-[11px] text-blue-700/80 mt-0.5">
                {stats.boletaCount} con Boleta / Honorarios
              </p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
              <Receipt className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-emerald-200/70 bg-emerald-50/20 shadow-2xs">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-emerald-700">Margen s/ Venta Neta</p>
              <p className="text-2xl font-bold text-emerald-950 mt-1">
                {hideMargins ? 'Restringido' : formatPercentage(stats.avgMargin)}
              </p>
              <p className="text-[11px] text-emerald-700/80 mt-0.5">
                Meta {industry.shortName}: {industry.targetMarginPct}%
              </p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <TrendingUp className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {loading ? (
        <div className="flex justify-center items-center py-20">
          <p className="text-sm text-muted-foreground">Cargando servicios y tarifas...</p>
        </div>
      ) : (
        <div data-tour-id="costs-table">
          <CostsTable data={costs} onEdit={handleEdit} onDelete={handleDelete} canEdit={canEditCatalog} />
        </div>
      )}

      <CostFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        editingCost={editingCost}
        onSuccess={fetchCosts}
      />

      {/* Modal Plantillas Base de Industria */}
      <Dialog open={templatesOpen} onOpenChange={setTemplatesOpen} className="max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-primary" />
            Plantillas Base de Servicios y Personal
          </DialogTitle>
          <DialogDescription>
            Agrega tarifas listas con cálculo automático de personal, honorarios, boleta o factura (IVA Crédito/Débito) en un clic.
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {activeTemplates.map((tpl) => {
              const alreadyAdded = existingServiceNames.has(tpl.servicio.trim().toLowerCase())
              const isBusy = addingTemplateId === tpl.id
              const fin = calculateFinancials(
                tpl.costo,
                tpl.ganancia,
                tpl.tipo_doc_costo,
                tpl.aplicaIvaVenta,
                false
              )

              return (
                <div
                  key={tpl.id}
                  className="rounded-xl border border-border/70 p-3 flex flex-col justify-between gap-2 bg-card hover:bg-muted/20 transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold text-sm text-foreground leading-snug">
                        {tpl.servicio}
                      </span>
                      <Badge variant="outline" className="text-[10px] shrink-0">
                        {RESOURCE_TYPE_LABELS[tpl.resourceType]}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">{tpl.detail}</p>
                    <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px]">
                      <Badge
                        variant="outline"
                        className={
                          tpl.tipo_doc_costo === 'factura'
                            ? 'bg-blue-50 text-blue-700 border-blue-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }
                      >
                        {tpl.tipo_doc_costo === 'factura' ? 'Factura (IVA Créd.)' : 'Boleta / Honorarios'}
                      </Badge>
                      {tpl.resourceType === 'personal' && (
                        <Badge variant="outline" className="bg-indigo-50 text-indigo-700 border-indigo-200">
                          {tpl.staffCount} pers. · {tpl.staffHours}
                        </Badge>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-border/50 text-xs">
                    <div>
                      {!hideMargins ? (
                        <>
                          <span className="text-muted-foreground">Costo: </span>
                          <span className="font-semibold">{formatCLP(tpl.costo)}</span>
                          <span className="mx-1.5 text-muted-foreground">→</span>
                        </>
                      ) : (
                        <span className="text-muted-foreground">Venta: </span>
                      )}
                      <span className="font-bold text-emerald-700">{formatCLP(fin.valorTotal)}</span>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant={alreadyAdded ? 'outline' : 'default'}
                      disabled={alreadyAdded || isBusy || addingAllTemplates || reachedCostLimit}
                      onClick={() => handleInsertTemplate(tpl)}
                      className="h-7 text-xs gap-1"
                    >
                      {isBusy ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : alreadyAdded ? (
                        <Check className="h-3 w-3 text-emerald-600" />
                      ) : (
                        <Plus className="h-3 w-3" />
                      )}
                      {alreadyAdded ? 'En catálogo' : 'Agregar'}
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>
        </DialogBody>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => setTemplatesOpen(false)}>
            Cerrar
          </Button>
          {!isDemo && (
            <Button
              type="button"
              onClick={handleImportMissingTemplates}
              disabled={addingAllTemplates || reachedCostLimit}
              className="gap-1.5"
            >
              {addingAllTemplates ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Importar Plantillas Faltantes
            </Button>
          )}
        </DialogFooter>
      </Dialog>

      {canUseMassPricing && (
        <StrategicPricingDialog
          open={strategicDialogOpen}
          onOpenChange={setStrategicDialogOpen}
          currentCosts={costs}
          onSuccess={fetchCosts}
        />
      )}
    </div>
  )
}

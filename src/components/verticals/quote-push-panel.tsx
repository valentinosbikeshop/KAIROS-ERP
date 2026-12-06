'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  FilePlus2,
  FolderPlus,
  Loader2,
  AlertTriangle,
  Sparkles,
  Check,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { computeItemFinancials } from '@/lib/finance-core';
import { getSantiagoDateParts, getSantiagoDateString } from '@/lib/santiago-date';
import { canCreateProject, countProjectsForQuota } from '@/lib/plan-guards';
import { can } from '@/lib/rbac';
import { formatCLP, cn } from '@/lib/utils';
import { useWorkspaceConfig } from '@/hooks/use-workspace-config';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { CalculatedQuoteLineItem } from '@/lib/vertical-modules';
import type { TaxRegime } from '@/types/database';

interface ExistingProjectSummary {
  id: string;
  name: string;
  status: string;
  client_company: string | null;
  tax_regime?: TaxRegime | null;
  created_at: string;
  deleted_at: string | null;
}

interface QuotePushPanelProps {
  defaultProjectTitle: string;
  defaultClientPlaceholder?: string;
  defaultLocationPlaceholder?: string;
  summaryDescription: string;
  items: CalculatedQuoteLineItem[];
  overrideTaxRegime?: TaxRegime;
}

export function QuotePushPanel({
  defaultProjectTitle,
  defaultClientPlaceholder = '',
  defaultLocationPlaceholder = '',
  summaryDescription,
  items,
  overrideTaxRegime,
}: QuotePushPanelProps) {
  const { terms, industry, organization, profile, entitlements, isDuoExempt, isDemo } =
    useWorkspaceConfig();

  const canCreateOrEdit = can(profile, 'create_edit_quotes', entitlements);

  const [targetMode, setTargetMode] = useState<'new' | 'existing'>('new');
  const [newProjectName, setNewProjectName] = useState(defaultProjectTitle);
  const [newClientName, setNewClientName] = useState(defaultClientPlaceholder);
  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [allEvents, setAllEvents] = useState<ExistingProjectSummary[]>([]);
  const [excludedKeys, setExcludedKeys] = useState<Record<string, boolean>>({});
  const [pushing, setPushing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pushedResult, setPushedResult] = useState<{
    eventId: string;
    eventName: string;
    itemCount: number;
  } | null>(null);

  useEffect(() => {
    setNewProjectName(defaultProjectTitle);
  }, [defaultProjectTitle]);

  useEffect(() => {
    setExcludedKeys({});
    setPushedResult(null);
    setErrorMsg(null);
  }, [industry.id]);

  const loadProjects = useCallback(async () => {
    const supabase = createClient();
    const { data } = await supabase
      .from('events')
      .select('id, name, status, client_company, tax_regime, created_at, deleted_at')
      .order('created_at', { ascending: false });

    const rows = ((data as ExistingProjectSummary[]) || []).filter((r) => !r.deleted_at);
    setAllEvents(rows);

    const editable = rows.filter((r) => r.status !== 'completed');
    setSelectedEventId((prev) => {
      if (prev && editable.some((e) => e.id === prev)) return prev;
      return editable[0]?.id || '';
    });
  }, []);

  useEffect(() => {
    void loadProjects();
    const onRefresh = () => void loadProjects();
    window.addEventListener('figura:local-db-changed', onRefresh);
    window.addEventListener('figura:org-updated', onRefresh);
    return () => {
      window.removeEventListener('figura:local-db-changed', onRefresh);
      window.removeEventListener('figura:org-updated', onRefresh);
    };
  }, [loadProjects]);

  const editableEvents = useMemo(
    () => allEvents.filter((ev) => ev.status !== 'completed'),
    [allEvents]
  );

  const projectGuard = useMemo(
    () => canCreateProject(entitlements, countProjectsForQuota(allEvents)),
    [entitlements, allEvents]
  );

  useEffect(() => {
    if (!isDuoExempt && !projectGuard.allowed && editableEvents.length > 0 && targetMode === 'new') {
      setTargetMode('existing');
    }
  }, [isDuoExempt, projectGuard.allowed, editableEvents.length, targetMode]);

  useEffect(() => {
    if (projectGuard.allowed) {
      setErrorMsg(null);
    }
  }, [projectGuard.allowed, entitlements.effectiveTier]);

  const effectiveTaxRegime: TaxRegime =
    overrideTaxRegime ||
    (targetMode === 'existing'
      ? editableEvents.find((e) => e.id === selectedEventId)?.tax_regime
      : null) ||
    organization?.tax_regime ||
    'afecto_iva';

  const enrichedItems = useMemo(() => {
    return items
      .filter((it) => it.cantidad > 0 && (it.costoUnit > 0 || it.gananciaUnit > 0))
      .map((it) => {
        const fin = computeItemFinancials(
          {
            costo: it.costoUnit,
            ganancia: it.gananciaUnit,
            cantidad: it.cantidad,
            tipo_doc_costo: it.tipo_doc_costo,
            iva_incluido: !it.es_exento,
            es_exento: Boolean(it.es_exento),
            is_pass_through: Boolean(it.is_pass_through),
          },
          { taxRegime: effectiveTaxRegime }
        );
        return {
          ...it,
          selected: !excludedKeys[it.key],
          fin,
        };
      });
  }, [items, excludedKeys, effectiveTaxRegime]);

  const selectedItems = useMemo(
    () => enrichedItems.filter((it) => it.selected),
    [enrichedItems]
  );

  const totals = useMemo(() => {
    return selectedItems.reduce(
      (acc, it) => {
        acc.costoNeto += it.fin.costoNeto;
        acc.ventaNeta += it.fin.ventaNeta;
        acc.ivaDebito += it.fin.ivaDebito;
        acc.ventaTotal += it.fin.ventaTotal;
        acc.utilidad += it.fin.utilidadNeta;
        return acc;
      },
      { costoNeto: 0, ventaNeta: 0, ivaDebito: 0, ventaTotal: 0, utilidad: 0 }
    );
  }, [selectedItems]);

  const blendedMarginPct =
    totals.ventaNeta > 0 ? (totals.utilidad / totals.ventaNeta) * 100 : 0;

  const toggleItem = (key: string) => {
    setExcludedKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handlePushToQuote = async () => {
    if (!canCreateOrEdit || selectedItems.length === 0) return;
    setErrorMsg(null);
    setPushedResult(null);
    setPushing(true);

    const supabase = createClient();
    try {
      let targetEventId = selectedEventId;
      let targetEventName =
        editableEvents.find((e) => e.id === selectedEventId)?.name || defaultProjectTitle;
      let targetOrgId = organization?.id;

      if (targetMode === 'new') {
        if (!isDuoExempt && !projectGuard.allowed) {
          throw new Error(
            projectGuard.reason ||
              `Cupo de ${terms.projectPlural.toLowerCase()} alcanzado en su plan actual. Seleccione "${terms.projectSingular} existente" o amplíe su plan.`
          );
        }

        const cleanName = newProjectName.trim() || defaultProjectTitle;
        const now = new Date();
        const santiago = getSantiagoDateParts(now);
        const eventDate = getSantiagoDateString(now);

        const insertPayload: Record<string, unknown> = {
          organization_id: organization?.id,
          name: cleanName,
          client_company: newClientName.trim() || null,
          location: defaultLocationPlaceholder || null,
          event_date: eventDate,
          month: santiago.month,
          year: santiago.year,
          description: summaryDescription,
          status: 'planning',
          has_retail_sales: false,
          currency: 'CLP',
          exchange_rate: 1,
          tax_regime: effectiveTaxRegime,
          is_demo_base: false,
        };

        let { data: created, error: createErr } = await (supabase.from('events') as any)
          .insert(insertPayload)
          .select()
          .single();

        if (
          createErr &&
          (createErr.code === 'PGRST204' || String(createErr.message || '').includes('column'))
        ) {
          const { tax_regime: _tr, ...fallbackPayload } = insertPayload;
          const retry = await (supabase.from('events') as any)
            .insert(fallbackPayload)
            .select()
            .single();
          created = retry.data;
          createErr = retry.error;
        }

        if (createErr || !created) {
          throw new Error(
            createErr?.message || `No se pudo crear el ${terms.projectSingular.toLowerCase()}.`
          );
        }

        targetEventId = created.id;
        targetEventName = created.name || cleanName;
        targetOrgId = created.organization_id || organization?.id;
      } else if (!targetEventId) {
        throw new Error(`Seleccione un ${terms.projectSingular.toLowerCase()} de destino.`);
      }

      const rows = selectedItems.map((it) => {
        const unitFin = computeItemFinancials(
          {
            costo: it.costoUnit,
            ganancia: it.gananciaUnit,
            cantidad: 1,
            tipo_doc_costo: it.tipo_doc_costo,
            iva_incluido: !it.es_exento,
            es_exento: Boolean(it.es_exento),
            is_pass_through: Boolean(it.is_pass_through),
          },
          { taxRegime: effectiveTaxRegime }
        );
        const isExempt = unitFin.isExemptSale;
        return {
          organization_id: targetOrgId,
          event_id: targetEventId,
          servicio: it.servicio,
          detalle: it.detalle,
          tipo_evento: it.tipo_evento,
          cantidad: Math.max(1, Math.round(it.cantidad)),
          costo: Math.max(0, Math.round(it.costoUnit)),
          ganancia: Math.round(it.gananciaUnit),
          valor_neto: unitFin.ventaNetaUnit,
          iva: unitFin.ivaDebitoUnit,
          valor_total: unitFin.ventaTotalUnit,
          margen: unitFin.margenVentaPct,
          tipo_doc_costo: it.tipo_doc_costo,
          approved: false,
          parent_id: null,
          es_insumo: false,
          iva_incluido: !isExempt,
          es_exento: isExempt,
          is_pass_through: Boolean(it.is_pass_through),
          is_demo_base: false,
        };
      });

      const { error: itemsErr } = await (supabase.from('event_items') as any).insert(rows);
      if (
        itemsErr &&
        (itemsErr.code === 'PGRST204' || String(itemsErr.message || '').includes('column'))
      ) {
        const fallbackRows = rows.map(
          ({ es_exento: _ee, is_pass_through: _pt, ...rest }) => rest
        );
        const retryItems = await (supabase.from('event_items') as any).insert(fallbackRows);
        if (retryItems.error) {
          throw new Error(retryItems.error.message || 'No se pudieron insertar las partidas.');
        }
      } else if (itemsErr) {
        throw new Error(itemsErr.message || 'No se pudieron insertar las partidas.');
      }

      window.dispatchEvent(new CustomEvent('figura:local-db-changed'));
      await loadProjects();
      setPushedResult({
        eventId: targetEventId,
        eventName: targetEventName,
        itemCount: rows.length,
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Error al enviar partidas a la cotización.');
    } finally {
      setPushing(false);
    }
  };

  return (
    <Card
      id="quote-push-panel"
      data-tour-id="especialidad-push"
      className="glass-card border-[#1261E0]/25 bg-gradient-to-br from-[#1261E0]/[0.04] via-white to-[#0D8A72]/[0.03]"
    >
      <CardHeader className="pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#1261E0]" />
              <CardTitle className="text-base sm:text-lg">
                Enviar Partidas Calculadas a {terms.projectSingular} / Cotización
              </CardTitle>
            </div>
            <CardDescription className="text-xs">
              Inyecta estas partidas directamente en su módulo de {terms.projectPlural} con Neto, IVA SII y márgenes cuadrados al peso.
            </CardDescription>
          </div>
          <Badge
            variant="outline"
            className="bg-white/90 border-[#1261E0]/25 text-[#0F4FB8] font-mono text-xs"
          >
            {selectedItems.length} de {enrichedItems.length} partidas seleccionadas
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        {/* Selector de partidas generadas */}
        <div className="rounded-xl border border-slate-200/85 bg-white/90 divide-y divide-slate-100 overflow-hidden">
          {enrichedItems.length === 0 ? (
            <div className="p-4 text-xs text-muted-foreground text-center">
              Configure cantidades mayores a cero en el panel superior para generar partidas cotizables.
            </div>
          ) : (
            enrichedItems.map((it) => (
              <div
                key={it.key}
                onClick={() => toggleItem(it.key)}
                role="checkbox"
                aria-checked={it.selected}
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === ' ' || e.key === 'Enter') {
                    e.preventDefault();
                    toggleItem(it.key);
                  }
                }}
                className={cn(
                  'px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 cursor-pointer transition-colors hover:bg-slate-50/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1261E0]',
                  !it.selected && 'opacity-50 bg-slate-50/40'
                )}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <span
                    className={cn(
                      'mt-0.5 h-4 w-4 rounded border flex items-center justify-center shrink-0 transition-colors',
                      it.selected
                        ? 'bg-[#1261E0] border-[#1261E0] text-white'
                        : 'border-slate-300 bg-white'
                    )}
                  >
                    {it.selected && <Check className="h-3 w-3" />}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs sm:text-sm font-semibold text-foreground truncate">
                        {it.servicio}
                      </span>
                      <Badge variant="outline" className="text-[10px] py-0 px-1.5">
                        × {it.cantidad}
                      </Badge>
                      <Badge
                        variant="outline"
                        className={cn(
                          'text-[10px] py-0 px-1.5',
                          it.fin.isExemptSale
                            ? 'border-amber-300 bg-amber-50 text-amber-800'
                            : it.tipo_doc_costo === 'boleta'
                            ? 'border-indigo-200 bg-indigo-50 text-indigo-700'
                            : 'border-slate-200 bg-slate-50 text-slate-700'
                        )}
                      >
                        {it.fin.isExemptSale
                          ? 'Exento IVA'
                          : it.tipo_doc_costo === 'boleta'
                          ? 'Costo Boleta'
                          : 'Costo Factura'}
                      </Badge>
                      {it.is_pass_through && (
                        <Badge variant="outline" className="text-[10px] py-0 px-1.5 border-slate-300 text-slate-600">
                          Reembolsable
                        </Badge>
                      )}
                    </div>
                    <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                      {it.detalle}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4 pl-6 sm:pl-0 shrink-0 text-xs font-mono tabular-nums">
                  <div className="text-right">
                    <div className="text-muted-foreground text-[10px]">Costo Neto</div>
                    <div>{formatCLP(it.fin.costoNeto)}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-muted-foreground text-[10px]">Venta Neta</div>
                    <div className="font-semibold text-foreground">{formatCLP(it.fin.ventaNeta)}</div>
                  </div>
                  <div className="text-right min-w-[84px]">
                    <div className="text-muted-foreground text-[10px]">Total c/IVA</div>
                    <div className="font-semibold text-[#0F4FB8]">{formatCLP(it.fin.ventaTotal)}</div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Destino: Crear nuevo vs Existente */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          <div className="lg:col-span-3 space-y-1.5">
            <Label className="text-xs font-semibold">Destino de las partidas</Label>
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100/90 border border-slate-200/80">
              <button
                type="button"
                onClick={() => setTargetMode('new')}
                className={cn(
                  'flex items-center justify-center gap-1.5 rounded-lg py-1.5 px-2 text-xs font-medium transition-all',
                  targetMode === 'new'
                    ? 'bg-white text-foreground shadow-2xs font-semibold'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <FilePlus2 className="h-3.5 w-3.5" />
                Crear {terms.projectSingular}
              </button>
              <button
                type="button"
                disabled={editableEvents.length === 0}
                onClick={() => setTargetMode('existing')}
                className={cn(
                  'flex items-center justify-center gap-1.5 rounded-lg py-1.5 px-2 text-xs font-medium transition-all disabled:opacity-40',
                  targetMode === 'existing'
                    ? 'bg-white text-foreground shadow-2xs font-semibold'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <FolderPlus className="h-3.5 w-3.5" />
                Existente ({editableEvents.length})
              </button>
            </div>
          </div>

          {targetMode === 'new' ? (
            <>
              <div className="lg:col-span-5 space-y-1.5">
                <Label htmlFor="push-new-project-name" className="text-xs font-semibold">
                  Nombre de {terms.projectSingular}
                </Label>
                <Input
                  id="push-new-project-name"
                  value={newProjectName}
                  onChange={(e) => setNewProjectName(e.target.value)}
                  placeholder={defaultProjectTitle}
                  className="h-9 text-xs sm:text-sm bg-white"
                />
              </div>
              <div className="lg:col-span-4 space-y-1.5">
                <Label htmlFor="push-new-client-name" className="text-xs font-semibold">
                  {terms.clientLabel} (opcional)
                </Label>
                <Input
                  id="push-new-client-name"
                  value={newClientName}
                  onChange={(e) => setNewClientName(e.target.value)}
                  placeholder={`Ej: ${terms.clientLabel}`}
                  className="h-9 text-xs sm:text-sm bg-white"
                />
              </div>
            </>
          ) : (
            <div className="lg:col-span-9 space-y-1.5">
              <Label htmlFor="push-existing-select" className="text-xs font-semibold">
                Seleccionar {terms.projectSingular.toLowerCase()} activo en planificación / ejecución
              </Label>
              <select
                id="push-existing-select"
                value={selectedEventId}
                onChange={(e) => setSelectedEventId(e.target.value)}
                className="w-full h-9 rounded-xl border border-input bg-white px-3 text-xs sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1261E0]"
              >
                {editableEvents.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.name} {ev.client_company ? `· ${ev.client_company}` : ''} (
                    {ev.status === 'planning' ? 'Planificación' : 'Aprobado'})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Totales consolidados + CTA 1-Click */}
        <div className="rounded-2xl border border-slate-200/90 bg-white/95 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
            <div>
              <span className="text-muted-foreground block">Costo Neto</span>
              <span className="font-mono font-semibold tabular-nums text-sm">
                {formatCLP(totals.costoNeto)}
              </span>
            </div>
            <div>
              <span className="text-muted-foreground block">Venta Neta (ex-IVA)</span>
              <span className="font-mono font-semibold tabular-nums text-sm">
                {formatCLP(totals.ventaNeta)}
              </span>
            </div>
            <div>
              <span className="text-muted-foreground block">IVA Débito (19%)</span>
              <span className="font-mono font-semibold tabular-nums text-sm">
                {formatCLP(totals.ivaDebito)}
              </span>
            </div>
            <div>
              <span className="text-muted-foreground block">
                Total Cotizado · Margen {blendedMarginPct.toFixed(1)}%
              </span>
              <span className="font-mono font-bold tabular-nums text-base text-[#0D8A72]">
                {formatCLP(totals.ventaTotal)}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {!canCreateOrEdit ? (
              <Badge variant="outline" className="text-xs py-1.5 px-3 border-amber-300 bg-amber-50 text-amber-800">
                Modo lectura ({profile?.role || 'usuario'})
              </Badge>
            ) : (
              <Button
                type="button"
                onClick={handlePushToQuote}
                disabled={pushing || selectedItems.length === 0}
                className="tactile-press font-semibold gap-2"
              >
                {pushing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ArrowRight className="h-4 w-4" />
                )}
                Enviar partidas a Proyecto / Cotización
              </Button>
            )}
          </div>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 flex items-center justify-between gap-3"
          >
            <span className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              {errorMsg}
            </span>
            {!isDemo && !projectGuard.allowed && (
              <Link href="/billing">
                <Button size="sm" variant="outline" className="h-7 text-xs border-rose-300">
                  Ver Planes
                </Button>
              </Link>
            )}
          </div>
        )}

        {pushedResult && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-xl border border-[#0D8A72]/30 bg-[#0D8A72]/10 px-4 py-3 text-xs text-[#0A6C59] flex flex-wrap items-center justify-between gap-3"
          >
            <span className="flex items-center gap-2 font-medium">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0D8A72]" />
              Se inyectaron <strong>{pushedResult.itemCount} partidas</strong> en{' '}
              <strong>{pushedResult.eventName}</strong> listas para revisar y exportar a PDF.
            </span>
            <Link href={`/events/${pushedResult.eventId}`}>
              <Button size="sm" className="h-8 text-xs font-semibold gap-1.5 bg-[#0D8A72] hover:bg-[#0A6C59] text-white">
                Abrir {terms.projectSingular}
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

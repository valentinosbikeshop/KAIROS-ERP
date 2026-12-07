'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { EventItem, AiSuggestion } from '@/types';
import { formatCLP, formatPercentage, calculateFinancials, calculateGananciaFromTotal, calculateFinancialsFromMargin } from '@/lib/utils';
import { parseChileanNumberOrZero } from '@/lib/chilean-number';
import { computeItemFinancials, computeProjectFinancials, formatMoney } from '@/lib/finance-core';
import { canUseAi, canUseModule, requiredPlanForModule } from '@/lib/plan-guards';
import { can } from '@/lib/rbac';
import { createClient } from '@/lib/supabase/client';
import { switchLocalDemoPlan } from '@/lib/supabase/local-demo-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ChileanNumberInput } from '@/components/ui/chilean-number-input';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableFooter,
} from '@/components/ui/table';
import { Check, X, Loader2, Plus, CheckCheck, Trash2, Sparkles, ClipboardList, ChevronDown, ChevronRight, Combine, Split, GitFork, GripVertical, Undo2, Redo2, Banknote, Receipt, TrendingUp, MapPin, Lock } from 'lucide-react';
import { useDragAutoScroll } from '@/hooks/use-drag-auto-scroll';
import { useWorkspaceConfig } from '@/hooks/use-workspace-config';
import { useUser } from '@/hooks/use-user';
import {
  GENERIC_VIATICO_ZONES,
  getBaseQuantityConfig,
  type ViaticoZoneConfig,
} from '@/components/events/project-helpers';
import type { QuoteCurrency, TaxRegime } from '@/types/database';
import { ConsolidateDialog } from './consolidate-dialog';
import { DistributeInsumoDialog } from './distribute-insumo-dialog';
import { FloatingDraftAssistant } from './floating-draft-assistant';
import { DemoAiChatbotUpsell } from './demo-ai-chatbot-upsell';

interface AiSuggestionsGridProps {
  draftItems?: EventItem[];
  eventId: string;
  onDraftChanged?: () => void;
  hasRetailSales?: boolean;
  taxRegime?: TaxRegime;
  initialMermasPct?: number;
  baseQuantity?: number | null;
  currency?: QuoteCurrency;
  exchangeRate?: number;
  onMermasSaved?: (mermasPct: number) => void;
  readOnly?: boolean;
}

const emptySuggestion: AiSuggestion = {
  servicio: '',
  detalle: '',
  tipo_evento: 'Manual',
  cantidad: 1,
  costo: 0,
  ganancia: 0,
  valor_neto: 0,
  iva: 0,
  valor_total: 0,
  margen: 0,
  tipo_doc_costo: 'factura',
  sin_ganancia: false,
};

type GridAction = 
  | { type: 'UPDATE'; oldItem: EventItem; newItem: EventItem }
  | { type: 'DELETE'; item: EventItem }
  | { type: 'ADD'; item: EventItem };

export function AiSuggestionsGrid({
  draftItems = [],
  eventId,
  onDraftChanged,
  hasRetailSales = false,
  taxRegime,
  initialMermasPct = 0,
  baseQuantity,
  currency = 'CLP',
  exchangeRate = 1,
  onMermasSaved,
  readOnly = false,
}: AiSuggestionsGridProps) {
  const { entitlements, isDuoExempt, plans, industry, terms, organization } = useWorkspaceConfig();
  const { profile, isDemo } = useUser();
  const aiGuard = canUseAi(entitlements);
  const canUseAiFlag = isDuoExempt || aiGuard.allowed;
  const aiPlan = requiredPlanForModule('mod_ai_suite', plans);
  const canConsolidate =
    isDuoExempt || canUseModule(entitlements, 'mod_consolidation_retail');
  const consolidationPlan = requiredPlanForModule('mod_consolidation_retail', plans);
  const canViewMargins = isDuoExempt || can(profile, 'view_costs_margins', entitlements);
  const canEditDraft =
    !readOnly &&
    !entitlements.isExpiredLock &&
    (isDuoExempt || can(profile, 'create_edit_quotes', entitlements));
  const activeTaxRegime: TaxRegime = taxRegime || organization?.tax_regime || 'afecto_iva';
  const baseQtyCfg = getBaseQuantityConfig(industry.id);
  const showForeign = currency !== 'CLP' && exchangeRate > 1;
  const fxRates =
    currency === 'UF' ? { uf: exchangeRate } : currency === 'USD' ? { usd: exchangeRate } : undefined;

  const [editableSuggestions, _setEditableSuggestions] = useState<EventItem[]>(draftItems);
  const editableSuggestionsRef = useRef<EventItem[]>(draftItems);
  const setEditableSuggestions = useCallback(
    (updater: EventItem[] | ((prev: EventItem[]) => EventItem[])) => {
      const next =
        typeof updater === 'function'
          ? (updater as (prev: EventItem[]) => EventItem[])(editableSuggestionsRef.current)
          : updater;
      editableSuggestionsRef.current = next;
      _setEditableSuggestions(next);
    },
    []
  );
  const [manualItem, _setManualItem] = useState<AiSuggestion>({ ...emptySuggestion, id: 'manual' });
  const manualItemRef = useRef<AiSuggestion>(manualItem);
  const setManualItem = useCallback(
    (updater: AiSuggestion | ((prev: AiSuggestion) => AiSuggestion)) => {
      const next =
        typeof updater === 'function'
          ? (updater as (prev: AiSuggestion) => AiSuggestion)(manualItemRef.current)
          : updater;
      manualItemRef.current = next;
      _setManualItem(next);
    },
    []
  );
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [approvingAll, setApprovingAll] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [consolidationName, setConsolidationName] = useState('');
  const [expandedParents, setExpandedParents] = useState<string[]>([]);
  const [draggedItemId, setDraggedItemId] = useState<string | null>(null);
  const [dragOverParentId, setDragOverParentId] = useState<string | null>(null);
  const [consolidateOpen, setConsolidateOpen] = useState(false);
  const [distributeOpen, setDistributeOpen] = useState(false);
  const [distributeItem, setDistributeItem] = useState<EventItem | null>(null);
  const [highlightedIds, setHighlightedIds] = useState<string[]>([]);
  const [mermas, setMermas] = useState<number>(initialMermasPct || 0);
  const [savingMermas, setSavingMermas] = useState(false);
  const [targetEventMargin, setTargetEventMargin] = useState<number>(industry.targetMarginPct || 35);
  const [isOptimizingWithAi, setIsOptimizingWithAi] = useState(false);
  const [pendingSuggestions, setPendingSuggestions] = useState<Record<string, {
    margen: number;
    ganancia: number;
    valor_total: number;
    valor_neto: number;
    iva: number;
    justificacion?: string;
  }> | null>(null);
  const [strategyExplanation, setStrategyExplanation] = useState<string | null>(null);
  const [viaticoMenuOpen, setViaticoMenuOpen] = useState(false);
  const viaticoMenuRef = useRef<HTMLDivElement>(null);
  const [undoStack, setUndoStack] = useState<GridAction[]>([]);
  const [redoStack, setRedoStack] = useState<GridAction[]>([]);
  const focusedItemRef = useRef<EventItem | null>(null);
  const setFocusedItemState = useCallback((next: EventItem | null) => {
    focusedItemRef.current = next;
  }, []);
  const supabase = createClient();

  useDragAutoScroll({ isDragging: !!draggedItemId });

  useEffect(() => {
    setEditableSuggestions(draftItems);
  }, [draftItems, setEditableSuggestions]);

  useEffect(() => {
    setMermas(initialMermasPct || 0);
  }, [initialMermasPct]);

  useEffect(() => {
    setTargetEventMargin(industry.targetMarginPct || 35);
  }, [industry.targetMarginPct]);

  useEffect(() => {
    if (!viaticoMenuOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Esc') {
        e.preventDefault();
        setViaticoMenuOpen(false);
      }
    };
    const handleOutside = (e: MouseEvent) => {
      if (viaticoMenuRef.current && !viaticoMenuRef.current.contains(e.target as Node)) {
        setViaticoMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey, true);
    document.addEventListener('mousedown', handleOutside);
    return () => {
      window.removeEventListener('keydown', handleKey, true);
      document.removeEventListener('mousedown', handleOutside);
    };
  }, [viaticoMenuOpen]);

  const persistMermasPct = async (nextVal: number) => {
    const clamped = Math.max(0, Math.min(100, Number.isFinite(nextVal) ? nextVal : 0));
    setMermas(clamped);
    setSavingMermas(true);
    try {
      const { error } = await (supabase.from('events') as any)
        .update({ mermas_pct: clamped })
        .eq('id', eventId);
      if (error && error.code !== 'PGRST204' && !String(error.message || '').includes('mermas_pct')) {
        console.warn('Error persisting mermas_pct:', error.message);
      }
      onMermasSaved?.(clamped);
    } finally {
      setSavingMermas(false);
    }
  };

  const pushUndoAction = useCallback((action: GridAction) => {
    setUndoStack(prev => [...prev, action]);
    setRedoStack([]);
  }, []);

  const handleUndo = useCallback(async () => {
    if (undoStack.length === 0) return;
    const action = undoStack[undoStack.length - 1];
    try {
      if (action.type === 'DELETE') {
        const { error } = await (supabase.from('event_items') as any).insert(action.item);
        if (error) throw error;
      } else if (action.type === 'UPDATE') {
        const { error } = await (supabase.from('event_items') as any).update(action.oldItem).eq('id', action.oldItem.id);
        if (error) throw error;
      } else if (action.type === 'ADD') {
        const { error } = await (supabase.from('event_items') as any).delete().eq('id', action.item.id);
        if (error) throw error;
      }
      setUndoStack(prev => prev.slice(0, -1));
      setRedoStack(prev => [...prev, action]);
      if (onDraftChanged) onDraftChanged();
    } catch (err: any) {
      console.error('Error in Undo:', err);
      alert('Error al deshacer: ' + err.message);
    }
  }, [undoStack, onDraftChanged, supabase]);

  const handleRedo = useCallback(async () => {
    if (redoStack.length === 0) return;
    const action = redoStack[redoStack.length - 1];
    try {
      if (action.type === 'DELETE') {
        const { error } = await (supabase.from('event_items') as any).delete().eq('id', action.item.id);
        if (error) throw error;
      } else if (action.type === 'UPDATE') {
        const { error } = await (supabase.from('event_items') as any).update(action.newItem).eq('id', action.newItem.id);
        if (error) throw error;
      } else if (action.type === 'ADD') {
        const { error } = await (supabase.from('event_items') as any).insert(action.item);
        if (error) throw error;
      }
      setRedoStack(prev => prev.slice(0, -1));
      setUndoStack(prev => [...prev, action]);
      if (onDraftChanged) onDraftChanged();
    } catch (err: any) {
      console.error('Error in Redo:', err);
      alert('Error al rehacer: ' + err.message);
    }
  }, [redoStack, onDraftChanged, supabase]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        if (e.shiftKey) {
          e.preventDefault();
          handleRedo();
        } else {
          e.preventDefault();
          handleUndo();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleUndo, handleRedo]);

  const handleFocus = (id: string) => {
    if (id === 'manual') return;
    const item = editableSuggestionsRef.current.find(s => s.id === id);
    if (item) setFocusedItemState({ ...item });
  };

  const updateSupabase = async (updatedItem: EventItem) => {
    if (!updatedItem.id) return;
    try {
      const payload: Record<string, unknown> = {
        servicio: updatedItem.servicio,
        detalle: updatedItem.detalle,
        cantidad: updatedItem.cantidad,
        costo: updatedItem.costo,
        ganancia: updatedItem.ganancia,
        valor_neto: updatedItem.valor_neto,
        iva: updatedItem.iva,
        valor_total: updatedItem.valor_total,
        margen: updatedItem.margen,
        tipo_doc_costo: updatedItem.tipo_doc_costo,
        parent_id: updatedItem.parent_id,
        iva_incluido: updatedItem.iva_incluido ?? true,
        es_insumo: updatedItem.es_insumo ?? false,
        is_pass_through: Boolean(updatedItem.is_pass_through || updatedItem.es_reembolsable),
        es_reembolsable: Boolean(updatedItem.es_reembolsable || updatedItem.is_pass_through),
        es_exento: Boolean(updatedItem.es_exento),
      };
      const { error } = await (supabase.from('event_items') as any)
        .update(payload)
        .eq('id', updatedItem.id)
        .eq('event_id', eventId);
      if (error && (error.code === 'PGRST204' || String(error.message || '').includes('column'))) {
        const {
          is_pass_through: _pt,
          es_reembolsable: _er,
          es_exento: _ee,
          ...basePayload
        } = payload;
        await (supabase.from('event_items') as any)
          .update(basePayload)
          .eq('id', updatedItem.id)
          .eq('event_id', eventId);
      }
    } catch (e) {
      console.error('Error updating item', e);
    }
  };

  const handleInputChange = (id: string, field: string, value: any, saveImmediately: boolean = false) => {
    const isManual = id === 'manual';
    const targetItem = isManual ? manualItemRef.current : editableSuggestionsRef.current.find(s => s.id === id);
    if (!targetItem) return;

    let newValue = value;
    if (['costo', 'costo_total', 'ganancia', 'cantidad', 'valor_total', 'margen'].includes(field)) {
      newValue =
        typeof value === 'number'
          ? Number.isFinite(value)
            ? value
            : 0
          : parseChileanNumberOrZero(value);
    }

    const updatedItem = { ...targetItem, [field]: newValue } as any;
    
    if (field === 'sin_ganancia') {
      if (newValue === true) {
        updatedItem.ganancia = 0;
      } else if (updatedItem.ganancia === 0 && updatedItem.costo > 0) {
        updatedItem.ganancia = Math.round(updatedItem.costo * 0.2);
      }
    }

    if (field === 'costo_total') {
      const qty = (updatedItem.cantidad || 1) > 0 ? (updatedItem.cantidad || 1) : 1;
      updatedItem.costo = newValue / qty;
    }

    const currentTipoDoc = (updatedItem.tipo_doc_costo || 'factura') as 'factura' | 'boleta';
    const isExemptByRegime =
      activeTaxRegime === 'sociedad_profesionales' ||
      activeTaxRegime === 'exportacion_turismo';
    const isPassthrough =
      field === 'is_pass_through'
        ? Boolean(newValue)
        : Boolean(updatedItem.is_pass_through || updatedItem.es_reembolsable);
    if (field === 'is_pass_through') {
      updatedItem.is_pass_through = isPassthrough;
      updatedItem.es_reembolsable = isPassthrough;
      if (isPassthrough) {
        updatedItem.ganancia = 0;
        updatedItem.iva_incluido = false;
        updatedItem.es_exento = true;
      }
    }
    const currentIvaIncluido = isExemptByRegime || isPassthrough
      ? false
      : field === 'iva_incluido'
      ? Boolean(newValue)
      : (updatedItem.iva_incluido ?? true);
    if (field === 'iva_incluido') {
      updatedItem.es_exento = !currentIvaIncluido;
    }
    const currentEsInsumo = field === 'es_insumo' ? newValue : (updatedItem.es_insumo ?? false);

    if (field === 'es_insumo') {
      updatedItem.es_insumo = newValue;
      if (newValue) {
        updatedItem.ganancia = 0;
        updatedItem.valor_total = 0;
      }
    }

    // Recalculate financials de forma bidireccional
    if (field === 'margen') {
      const targetMargin = Math.max(0, newValue);
      const financials = calculateFinancialsFromMargin(
        updatedItem.costo,
        targetMargin,
        currentTipoDoc,
        currentIvaIncluido,
        currentEsInsumo
      );
      updatedItem.ganancia = isPassthrough ? 0 : financials.ganancia;
      updatedItem.valor_neto = financials.valorNeto;
      updatedItem.iva = financials.ivaDebito;
      updatedItem.valor_total = financials.valorTotal;
      updatedItem.margen = isPassthrough ? 0 : targetMargin;
    } else if (field === 'valor_total') {
      const financials = calculateGananciaFromTotal(updatedItem.costo, updatedItem.valor_total, currentTipoDoc, currentIvaIncluido, currentEsInsumo);
      updatedItem.ganancia = financials.ganancia;
      updatedItem.valor_neto = financials.valorNeto;
      updatedItem.iva = financials.ivaDebito;
      updatedItem.margen = financials.margen;
    } else if (field === 'costo' || field === 'costo_total') {
      if (updatedItem.margen && updatedItem.margen > 0 && !isPassthrough) {
        const financials = calculateFinancialsFromMargin(
          updatedItem.costo,
          updatedItem.margen,
          currentTipoDoc,
          currentIvaIncluido,
          currentEsInsumo
        );
        updatedItem.ganancia = financials.ganancia;
        updatedItem.valor_neto = financials.valorNeto;
        updatedItem.iva = financials.ivaDebito;
        updatedItem.valor_total = financials.valorTotal;
      } else {
        const financials = calculateFinancials(updatedItem.costo, isPassthrough ? 0 : updatedItem.ganancia, currentTipoDoc, currentIvaIncluido, currentEsInsumo);
        updatedItem.valor_neto = financials.valorNeto;
        updatedItem.iva = financials.ivaDebito;
        updatedItem.valor_total = financials.valorTotal;
        updatedItem.margen = financials.margen;
      }
    } else if (['ganancia', 'sin_ganancia', 'tipo_doc_costo', 'iva_incluido', 'es_insumo', 'is_pass_through'].includes(field)) {
      const financials = calculateFinancials(updatedItem.costo, isPassthrough ? 0 : updatedItem.ganancia, currentTipoDoc, currentIvaIncluido, currentEsInsumo);
      updatedItem.valor_neto = financials.valorNeto;
      updatedItem.iva = financials.ivaDebito;
      updatedItem.valor_total = financials.valorTotal;
      updatedItem.margen = financials.margen;
    }

    if (isManual) {
      setManualItem(updatedItem as AiSuggestion);
    } else {
      let newSuggestions = editableSuggestionsRef.current.map((item) => (item.id === id ? updatedItem : item));
      
      // If a child is updated, recalculate parent's unit cost (total children cost / parent quantity)
      if (updatedItem.parent_id && ['costo', 'cantidad', 'tipo_doc_costo'].includes(field)) {
        const siblingsAndSelf = newSuggestions.filter(s => s.parent_id === updatedItem.parent_id);
        const newTotalChildrenCost = siblingsAndSelf.reduce((sum, s) => sum + (s.costo * s.cantidad), 0);
        
        newSuggestions = newSuggestions.map(item => {
          if (item.id === updatedItem.parent_id) {
            const parentTipo = (item.tipo_doc_costo || 'factura') as 'factura' | 'boleta';
            const parentIvaIncluido = item.iva_incluido ?? true;
            const parentEsInsumo = item.es_insumo ?? false;
            const parentQty = (item.cantidad && item.cantidad > 0) ? item.cantidad : 1;
            const unitCost = Math.round(newTotalChildrenCost / parentQty);
            const parentFinancials = calculateFinancials(unitCost, item.ganancia, parentTipo, parentIvaIncluido, parentEsInsumo);
            const newParent = {
              ...item,
              costo: unitCost,
              valor_neto: parentFinancials.valorNeto,
              iva: parentFinancials.ivaDebito,
              valor_total: parentFinancials.valorTotal,
              margen: parentFinancials.margen
            };
            if (saveImmediately) updateSupabase(newParent);
            return newParent;
          }
          return item;
        });
      }

      // If a parent's cantidad is updated, recalculate its unit cost based on total children cost
      if (!updatedItem.parent_id && field === 'cantidad') {
        const children = newSuggestions.filter(s => s.parent_id === updatedItem.id);
        if (children.length > 0) {
          const totalChildrenCost = children.reduce((sum, s) => sum + (s.costo * s.cantidad), 0);
          const newQty = Number(newValue) > 0 ? Number(newValue) : 1;
          const unitCost = Math.round(totalChildrenCost / newQty);
          const parentTipo = (updatedItem.tipo_doc_costo || 'factura') as 'factura' | 'boleta';
          const parentIvaIncluido = updatedItem.iva_incluido ?? true;
          const parentFinancials = calculateFinancials(unitCost, updatedItem.ganancia, parentTipo, parentIvaIncluido, false);

          updatedItem.costo = unitCost;
          updatedItem.valor_neto = parentFinancials.valorNeto;
          updatedItem.iva = parentFinancials.ivaDebito;
          updatedItem.valor_total = parentFinancials.valorTotal;
          updatedItem.margen = parentFinancials.margen;
        }
      }

      setEditableSuggestions(newSuggestions);
      if (saveImmediately) {
        updateSupabase(updatedItem);
      }
    }
  };

  const handleBlur = (id: string) => {
    if (id === 'manual') {
      if (!manualItemRef.current.cantidad || manualItemRef.current.cantidad < 1) {
        setManualItem(prev => ({ ...prev, cantidad: 1 }));
      } else {
        setManualItem(prev => ({ ...prev }));
      }
      return;
    }
    const item = editableSuggestionsRef.current.find(s => s.id === id);
    if (item) {
      if (!item.cantidad || item.cantidad < 1) {
        handleInputChange(id, 'cantidad', 1, true);
        return;
      }
      const initialFocusItem = focusedItemRef.current;
      if (initialFocusItem && JSON.stringify(initialFocusItem) !== JSON.stringify(item)) {
        pushUndoAction({ type: 'UPDATE', oldItem: initialFocusItem, newItem: { ...item } });
      }
      updateSupabase(item);
      if (item.parent_id) {
         const parent = editableSuggestionsRef.current.find(s => s.id === item.parent_id);
         if (parent) updateSupabase(parent);
      }
    }
    setFocusedItemState(null);
  };

  const handleCommitField = (id: string, field: string, committedVal: number | null) => {
    if (id === 'manual') {
      if (committedVal !== null && field !== 'costo_total' && field !== 'valor_total') {
        const currentVal = (manualItemRef.current as any)[field];
        if (currentVal !== committedVal) {
          handleInputChange('manual', field, committedVal);
        }
      }
      handleBlur('manual');
      return;
    }
    if (committedVal !== null && field !== 'costo_total' && field !== 'valor_total') {
      const currentItem = editableSuggestionsRef.current.find(s => s.id === id);
      if (currentItem) {
        const displayedVal =
          field === 'margen'
            ? currentItem.margen
              ? Number(currentItem.margen.toFixed(1))
              : 0
            : field === 'costo'
            ? currentItem.costo
              ? Math.round(currentItem.costo)
              : 0
            : (currentItem as any)[field];
        if (displayedVal !== committedVal) {
          handleInputChange(id, field, committedVal);
        }
      }
    }
    handleBlur(id);
  };

  const handleAddManualToDraft = async () => {
    if (!manualItem.servicio.trim() || !canEditDraft) return;

    const tipoDoc = (manualItem.tipo_doc_costo || 'factura') as 'factura' | 'boleta';
    const isExemptByRegime =
      activeTaxRegime === 'sociedad_profesionales' ||
      activeTaxRegime === 'exportacion_turismo';
    const aplicaIva = isExemptByRegime ? false : (manualItem.iva_incluido ?? true);
    const esInsumo = manualItem.es_insumo ?? false;
    const financials = calculateFinancials(manualItem.costo, manualItem.ganancia, tipoDoc, aplicaIva, esInsumo);

    const newItem = {
      organization_id: organization?.id,
      event_id: eventId,
      servicio: manualItem.servicio.trim(),
      detalle: manualItem.detalle.trim(),
      tipo_evento: manualItem.tipo_evento,
      cantidad: manualItem.cantidad,
      costo: manualItem.costo,
      ganancia: esInsumo ? 0 : manualItem.ganancia,
      valor_neto: financials.valorNeto,
      iva: financials.ivaDebito,
      valor_total: financials.valorTotal,
      margen: financials.margen,
      tipo_doc_costo: tipoDoc,
      iva_incluido: aplicaIva,
      es_insumo: esInsumo,
      approved: false,
    };

    setManualItem({ ...emptySuggestion, id: 'manual' });
    
    try {
      const { data, error } = await (supabase.from('event_items') as any).insert(newItem).select().single();
      if (error) throw error;
      pushUndoAction({ type: 'ADD', item: data as EventItem });
      if (onDraftChanged) onDraftChanged();
    } catch (e) {
      console.error(e);
      alert('Error al agregar el ítem manual.');
    }
  };

  const effectiveOrgId =
    organization?.id || editableSuggestionsRef.current.find((s) => s.organization_id)?.organization_id;
  const isExemptByRegime =
    activeTaxRegime === 'sociedad_profesionales' ||
    activeTaxRegime === 'exportacion_turismo';
  const resolveIvaIncluido = (candidate?: boolean) =>
    isExemptByRegime ? false : candidate !== false;

  const handleAddViatico = async (zone: ViaticoZoneConfig) => {
    setViaticoMenuOpen(false);
    const appliesIva = !isExemptByRegime;
    const financials = calculateFinancials(zone.costo, zone.ganancia, 'factura', appliesIva, false);

    const newItem = {
      ...(effectiveOrgId ? { organization_id: effectiveOrgId } : {}),
      event_id: eventId,
      servicio: zone.title,
      detalle: zone.detail,
      tipo_evento: 'Logística',
      cantidad: 1,
      costo: zone.costo,
      ganancia: zone.ganancia,
      valor_neto: financials.valorNeto,
      iva: financials.ivaDebito,
      valor_total: financials.valorTotal,
      margen: financials.margen,
      tipo_doc_costo: 'factura' as const,
      iva_incluido: appliesIva,
      es_insumo: false,
      approved: false,
    };

    try {
      const { data, error } = await (supabase.from('event_items') as any)
        .insert(newItem)
        .select()
        .single();
      if (error) throw error;
      pushUndoAction({ type: 'ADD', item: data as EventItem });
      if (onDraftChanged) onDraftChanged();
    } catch (e) {
      console.error(e);
      alert('Error al agregar el viático de traslado.');
    }
  };

  const handleAddCustomViatico = async () => {
    setViaticoMenuOpen(false);
    const zoneLabel = window.prompt('Ciudad o zona de destino (ej. Viña del Mar / Antofagasta / Zona Sur):');
    if (!zoneLabel || !zoneLabel.trim()) return;
    const costoStr = window.prompt(`Costo estimado de traslado / viático para ${zoneLabel.trim()} (CLP):`, '45000');
    if (costoStr === null) return;
    const costo = Math.max(0, Math.round(parseChileanNumberOrZero(costoStr)));
    const ganancia = Math.round(costo * 0.25);
    await handleAddViatico({
      id: 'custom',
      title: `Viático / Traslado (${zoneLabel.trim()})`,
      detail: 'Desplazamiento, peajes y logística a destino especificado',
      costo,
      ganancia,
    });
  };

  // Aplicar margen directo uniforme a todos los ítems (modo previsualización)
  const handleApplyDirectMargin = (marginPercent: number) => {
    const map: Record<string, any> = {};
    editableSuggestions.forEach(item => {
      if (item.es_insumo) return;
      const fin = calculateFinancialsFromMargin(
        item.costo,
        marginPercent,
        item.tipo_doc_costo || 'factura',
        item.iva_incluido ?? true,
        false
      );
      map[item.id!] = {
        margen: marginPercent,
        ganancia: fin.ganancia,
        valor_neto: fin.valorNeto,
        iva: fin.ivaDebito,
        valor_total: fin.valorTotal,
        justificacion: `Margen uniforme fijado al ${marginPercent}%`
      };
    });
    setPendingSuggestions(map);
    setStrategyExplanation(`Sugerencias calculadas: Se calibró un margen directo del ${marginPercent}% para todos los servicios de venta.`);
  };

  // Optimización inteligente de márgenes con IA
  const handleOptimizeMarginsWithAi = async () => {
    if (!canUseAiFlag) {
      alert(
        aiGuard.reason ||
          `La optimización con IA requiere ${aiPlan.name} (${formatCLP(aiPlan.price_clp)}/mes).`
      );
      return;
    }
    const nonInsumos = editableSuggestions.filter(it => !it.es_insumo && !it.is_pass_through && !it.es_reembolsable);
    if (nonInsumos.length === 0) {
      alert('No hay servicios de venta en el borrador para optimizar márgenes.');
      return;
    }

    setIsOptimizingWithAi(true);
    try {
      const res = await fetch('/api/ai/suggest-costs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'optimize_margins',
          items: nonInsumos,
          targetMargin: targetEventMargin
        })
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Error al optimizar márgenes con IA');
      }

      const data = await res.json();
      if (data.suggestions && Array.isArray(data.suggestions)) {
        const map: Record<string, any> = {};
        data.suggestions.forEach((sug: any) => {
          const item = editableSuggestions.find(it => it.id === sug.id);
          if (item) {
            const fin = calculateFinancialsFromMargin(
              item.costo,
              sug.margen_sugerido,
              item.tipo_doc_costo || 'factura',
              item.iva_incluido ?? true,
              false
            );
            map[sug.id] = {
              margen: sug.margen_sugerido,
              ganancia: fin.ganancia,
              valor_neto: fin.valorNeto,
              iva: fin.ivaDebito,
              valor_total: fin.valorTotal,
              justificacion: sug.justificacion
            };
          }
        });
        setPendingSuggestions(map);
        setStrategyExplanation(data.resumen_estrategia || `Estrategia de rentabilidad calculada por IA para alcanzar ${targetEventMargin}% global.`);
      }
    } catch (e: any) {
      console.error(e);
      alert('Error de IA al optimizar márgenes: ' + e.message);
    } finally {
      setIsOptimizingWithAi(false);
    }
  };

  // Aceptar y aplicar todas las sugerencias de margen
  const handleAcceptAllSuggestions = async () => {
    if (!pendingSuggestions) return;
    setLoadingId('accepting-all-margins');
    try {
      const updatedList = editableSuggestions.map(item => {
        const sug = pendingSuggestions[item.id!];
        if (sug) {
          return {
            ...item,
            margen: sug.margen,
            ganancia: sug.ganancia,
            valor_neto: sug.valor_neto,
            iva: sug.iva,
            valor_total: sug.valor_total
          };
        }
        return item;
      });

      // Actualizar en Supabase
      const updates = Object.entries(pendingSuggestions).map(async ([id, sug]) => {
        return (supabase.from('event_items') as any).update({
          margen: sug.margen,
          ganancia: sug.ganancia,
          valor_neto: sug.valor_neto,
          iva: sug.iva,
          valor_total: sug.valor_total
        }).eq('id', id);
      });

      await Promise.all(updates);
      setEditableSuggestions(updatedList);
      setPendingSuggestions(null);
      setStrategyExplanation(null);
      if (onDraftChanged) onDraftChanged();
    } catch (e: any) {
      console.error(e);
      alert('Error al aplicar sugerencias: ' + e.message);
    } finally {
      setLoadingId(null);
    }
  };

  // Aceptar sugerencia individual
  const handleAcceptSingleSuggestion = async (itemId: string) => {
    if (!pendingSuggestions || !pendingSuggestions[itemId]) return;
    const sug = pendingSuggestions[itemId];
    try {
      const updatedItem = editableSuggestions.find(it => it.id === itemId);
      if (!updatedItem) return;

      const newItem = {
        ...updatedItem,
        margen: sug.margen,
        ganancia: sug.ganancia,
        valor_neto: sug.valor_neto,
        iva: sug.iva,
        valor_total: sug.valor_total
      };

      await (supabase.from('event_items') as any).update({
        margen: sug.margen,
        ganancia: sug.ganancia,
        valor_neto: sug.valor_neto,
        iva: sug.iva,
        valor_total: sug.valor_total
      }).eq('id', itemId);

      setEditableSuggestions(prev => prev.map(it => it.id === itemId ? newItem : it));
      setPendingSuggestions(prev => {
        if (!prev) return null;
        const copy = { ...prev };
        delete copy[itemId];
        return Object.keys(copy).length > 0 ? copy : null;
      });
      if (onDraftChanged) onDraftChanged();
    } catch (e: any) {
      console.error(e);
      alert('Error al aceptar la sugerencia del ítem.');
    }
  };

  // Descartar sugerencias
  const handleRejectAllSuggestions = () => {
    setPendingSuggestions(null);
    setStrategyExplanation(null);
  };


  const handleApprove = async (item: EventItem) => {
    if (!item.servicio) return;
    setLoadingId(item.id || 'unknown');
    
    try {
      await updateSupabase(item); 
      // If it's a parent, approve children too
      const childrenIds = editableSuggestions.filter(s => s.parent_id === item.id).map(s => s.id);
      const idsToApprove = [item.id, ...childrenIds];
      
      const { error } = await (supabase.from('event_items') as any).update({ approved: true }).in('id', idsToApprove);
      if (error) throw error;
      setEditableSuggestions(prev => prev.filter(s => !idsToApprove.includes(s.id!)));
      if (onDraftChanged) onDraftChanged();
    } catch (error) {
      console.error('Error approving item:', error);
      alert('Error al aprobar el ítem');
    } finally {
      setLoadingId(null);
    }
  };

  const handleApproveAll = async () => {
    if (editableSuggestions.length === 0) return;
    setApprovingAll(true);

    try {
      for (const item of editableSuggestions) {
        await updateSupabase(item);
      }
      
      const ids = editableSuggestions.map(i => i.id);
      const { error } = await (supabase.from('event_items') as any).update({ approved: true }).in('id', ids);
      if (error) throw error;
      setEditableSuggestions([]);
      if (onDraftChanged) onDraftChanged();
    } catch (error) {
      console.error('Error approving all items:', error);
      alert('Error al aprobar todos los ítems del borrador.');
    } finally {
      setApprovingAll(false);
    }
  };

    const handleDuplicate = async (id: string) => {
    try {
      const itemToDuplicate = editableSuggestions.find(s => s.id === id);
      if (!itemToDuplicate) return;

      const isParent = itemToDuplicate.tipo_evento === 'Consolidado';
      
      const { id: _, created_at: __, ...itemData } = itemToDuplicate as any;
      itemData.servicio = `${itemData.servicio} (Copia)`;
      
      const { data: newParentData, error: parentError } = await (supabase
        .from('event_items') as any)
        .insert(itemData)
        .select()
        .single();
        
      if (parentError) throw parentError;
      
      const createdParent = newParentData as EventItem;
      let newItems: EventItem[] = [createdParent];

      if (isParent) {
        const childrenToDuplicate = editableSuggestions.filter(s => s.parent_id === id);
        if (childrenToDuplicate.length > 0) {
          const childrenData = childrenToDuplicate.map(child => {
            const { id: _childId, created_at: _childCreatedAt, ...childData } = child as any;
            childData.parent_id = createdParent.id;
            return childData;
          });
          
          const { data: newChildrenData, error: childrenError } = await (supabase
            .from('event_items') as any)
            .insert(childrenData)
            .select();
            
          if (childrenError) throw childrenError;
          newItems = [...newItems, ...(newChildrenData as EventItem[])];
        }
      }
      
      setEditableSuggestions(prev => [...prev, ...newItems]);
      if (onDraftChanged) onDraftChanged();
      
    } catch (e) {
      console.error('Error duplicando:', e);
      alert('Error al duplicar el ítem.');
    }
  };

  const handleDropItem = async (draggedId: string, targetParentId: string) => {
    if (draggedId === targetParentId) return;
    
    const draggedItem = editableSuggestions.find(s => s.id === draggedId);
    const targetParent = editableSuggestions.find(s => s.id === targetParentId);
    
    if (!draggedItem || !targetParent) return;
    if (draggedItem.tipo_evento === 'Consolidado') {
      alert("No se pueden arrastrar ítems consolidados dentro de otros.");
      return;
    }

    const isTargetConsolidated = targetParent.tipo_evento?.toLowerCase() === 'consolidado' || editableSuggestions.some(s => s.parent_id === targetParentId);
    if (!canConsolidate) {
      alert(`La consolidación y agrupación de ítems requiere el Plan ${consolidationPlan.name} o el módulo Consolidación & Retail.`);
      return;
    }
    if (!isTargetConsolidated) {
      setSelectedIds([draggedId, targetParentId]);
      setConsolidateOpen(true);
      return;
    }
    
    const oldParentId = draggedItem.parent_id;
    if (oldParentId === targetParentId) return; 
    
    try {
      const updatedItem = { ...draggedItem, parent_id: targetParentId };
      const { error } = await (supabase
        .from('event_items') as any)
        .update({ parent_id: targetParentId })
        .eq('id', draggedId);
        
      if (error) throw error;
      
      let newSuggestions = editableSuggestions.map(item => item.id === draggedId ? updatedItem : item);
      
      const targetSiblings = newSuggestions.filter(s => s.parent_id === targetParentId);
      const newTargetCost = targetSiblings.reduce((acc, c) => acc + (c.costo * c.cantidad), 0);
      const targetQty = (targetParent.cantidad && targetParent.cantidad > 0) ? targetParent.cantidad : 1;
      const targetUnitCost = Math.round(newTargetCost / targetQty);
      const targetFin = calculateFinancials(targetUnitCost, targetParent.ganancia, targetParent.tipo_doc_costo || 'factura', targetParent.iva_incluido ?? true, targetParent.es_insumo ?? false);
      const updatedTargetParent: EventItem = {
        ...targetParent,
        costo: targetUnitCost,
        valor_neto: targetFin.valorNeto,
        iva: targetFin.ivaDebito,
        valor_total: targetFin.valorTotal,
        margen: targetFin.margen
      };
      
      let updatedOldParent: EventItem | null = null;
      if (oldParentId) {
        const oldParent = newSuggestions.find(s => s.id === oldParentId);
        if (oldParent) {
          const oldSiblings = newSuggestions.filter(s => s.parent_id === oldParentId);
          const newOldCost = oldSiblings.reduce((acc, c) => acc + (c.costo * c.cantidad), 0);
          const oldQty = (oldParent.cantidad && oldParent.cantidad > 0) ? oldParent.cantidad : 1;
          const oldUnitCost = Math.round(newOldCost / oldQty);
          const oldFin = calculateFinancials(oldUnitCost, oldParent.ganancia, oldParent.tipo_doc_costo || 'factura', oldParent.iva_incluido ?? true, oldParent.es_insumo ?? false);
          updatedOldParent = {
            ...oldParent,
            costo: oldUnitCost,
            valor_neto: oldFin.valorNeto,
            iva: oldFin.ivaDebito,
            valor_total: oldFin.valorTotal,
            margen: oldFin.margen
          };
        }
      }
      
      newSuggestions = newSuggestions.map(item => {
        if (item.id === targetParentId) return updatedTargetParent;
        if (oldParentId && item.id === oldParentId && updatedOldParent) return updatedOldParent;
        return item;
      });
      
      setEditableSuggestions(newSuggestions);
      
      await updateSupabase(updatedTargetParent);
      if (updatedOldParent) await updateSupabase(updatedOldParent);
      
      if (onDraftChanged) onDraftChanged();
      
    } catch (e) {
      console.error("Error al mover ítem", e);
      alert("Error al agrupar el ítem.");
    }
  };

  const handleRemove = async (id: string) => {
    try {
      const itemToDelete = editableSuggestions.find(s => s.id === id);
      if (!itemToDelete) return;
      const childrenIds = editableSuggestions.filter(s => s.parent_id === id).map(s => s.id);
      const idsToRemove = [id, ...childrenIds];
      await (supabase.from('event_items') as any).delete().in('id', idsToRemove);
      pushUndoAction({ type: 'DELETE', item: itemToDelete });
      setSelectedIds(prev => prev.filter(selId => !idsToRemove.includes(selId)));
      setEditableSuggestions(prev => prev.filter(item => !idsToRemove.includes(item.id!)));
      if (onDraftChanged) onDraftChanged();
    } catch (e) {
      console.error(e);
      alert('Error al rechazar el ítem.');
    }
  };

  const handleUngroup = async (parentId: string) => {
    try {
      const children = editableSuggestions.filter(s => s.parent_id === parentId);
      
      for (const child of children) {
        await (supabase.from('event_items') as any).update({ 
          parent_id: null,
          es_insumo: false
        }).eq('id', child.id);
      }
      
      await (supabase.from('event_items') as any).delete().eq('id', parentId);
      
      setSelectedIds(prev => prev.filter(selId => selId !== parentId));
      setEditableSuggestions(prev => {
        let updated = prev.filter(item => item.id !== parentId);
        updated = updated.map(item => {
          if (item.parent_id === parentId) {
            return { ...item, parent_id: null, es_insumo: false };
          }
          return item;
        });
        return updated;
      });
      if (onDraftChanged) onDraftChanged();
    } catch (e) {
      console.error(e);
      alert('Error al desagrupar el ítem.');
    }
  };

  const handleClearAll = async () => {
    if (window.confirm('¿Deseas vaciar todos los ítems del borrador?')) {
      try {
        const ids = editableSuggestions.map(i => i.id);
        await (supabase.from('event_items') as any).delete().in('id', ids);
        setSelectedIds([]);
        setEditableSuggestions([]);
        if (onDraftChanged) onDraftChanged();
      } catch (e) {
        console.error(e);
        alert('Error al vaciar los ítems.');
      }
    }
  };

  const handleConsolidateClick = () => {
    if (!canConsolidate) {
      alert(`La consolidación de ítems requiere el Plan ${consolidationPlan.name} o el módulo Consolidación & Retail.`);
      return;
    }
    if (selectedIds.length < 2) return;
    setConsolidateOpen(true);
  };

  const handleOpenDistribute = (item: EventItem) => {
    if (!canConsolidate) {
      alert(`El prorrateo de insumos y recetas requiere el Plan ${consolidationPlan.name} o el módulo Consolidación & Retail.`);
      return;
    }
    setDistributeItem(item);
    setDistributeOpen(true);
  };

  const handlePerformDistribute = async ({
    consolidatedDistributions,
    standaloneSplitQty,
  }: {
    consolidatedDistributions: Record<string, number>;
    standaloneSplitQty: number;
  }) => {
    if (!distributeItem) return;

    const originalBase = distributeItem.cantidad_original || distributeItem.cantidad;
    const itemIvaIncluido = distributeItem.iva_incluido ?? true;
    let totalAssigned = 0;

    try {
      // 1. Process assignments to consolidated parents in draft
      for (const [parentId, qty] of Object.entries(consolidatedDistributions)) {
        if (!qty || qty <= 0) continue;
        totalAssigned += qty;

        const childFin = calculateFinancials(distributeItem.costo, 0, distributeItem.tipo_doc_costo || 'factura', itemIvaIncluido, true);
        const childItem = {
          event_id: eventId,
          servicio: distributeItem.servicio,
          detalle: `Porción derivada (${qty} de ${originalBase} un)`,
          tipo_evento: distributeItem.tipo_evento,
          cantidad: qty,
          costo: distributeItem.costo,
          ganancia: 0,
          valor_neto: childFin.valorNeto,
          iva: childFin.ivaDebito,
          valor_total: childFin.valorTotal,
          margen: childFin.margen,
          tipo_doc_costo: distributeItem.tipo_doc_costo || 'factura',
          factura_url: distributeItem.factura_url,
          iva_incluido: itemIvaIncluido,
          es_insumo: true,
          approved: false,
          parent_id: parentId,
          source_item_id: distributeItem.id,
          cantidad_original: originalBase,
        };

        const { error: childErr } = await (supabase.from('event_items') as any).insert(childItem);
        if (childErr && (childErr.message?.includes('source_item_id') || childErr.code === 'PGRST204')) {
          const { source_item_id: _, cantidad_original: __, ...fallbackChild } = childItem;
          await (supabase.from('event_items') as any).insert(fallbackChild);
        }

        // Recalculate parent's unit cost dynamically
        const parent = editableSuggestions.find(p => p.id === parentId);
        if (parent) {
          const existingChildren = editableSuggestions.filter(c => c.parent_id === parentId);
          const existingChildrenCost = existingChildren.reduce((acc, c) => acc + (c.costo * c.cantidad), 0);
          const newTotalChildrenCost = existingChildrenCost + (qty * distributeItem.costo);
          const newParentUnitCost = Math.round(newTotalChildrenCost / Math.max(1, parent.cantidad));

          let parentGanancia = parent.ganancia;
          let parentFinancials;
          if (parent.valor_total && parent.valor_total > 0) {
            const fin = calculateGananciaFromTotal(newParentUnitCost, parent.valor_total, parent.tipo_doc_costo || 'factura', parent.iva_incluido ?? true, false);
            parentGanancia = fin.ganancia;
            parentFinancials = fin;
          } else {
            parentFinancials = calculateFinancials(newParentUnitCost, parent.ganancia, parent.tipo_doc_costo || 'factura', parent.iva_incluido ?? true, false);
          }

          await (supabase.from('event_items') as any).update({
            costo: newParentUnitCost,
            ganancia: parentGanancia,
            valor_neto: parentFinancials.valorNeto,
            iva: parentFinancials.ivaDebito,
            valor_total: parentFinancials.valorTotal,
            margen: parentFinancials.margen,
          }).eq('id', parentId);
        }
      }

      // 2. Process standalone split if any
      if (standaloneSplitQty > 0) {
        totalAssigned += standaloneSplitQty;
        const splitFin = calculateFinancials(distributeItem.costo, distributeItem.ganancia, distributeItem.tipo_doc_costo || 'factura', itemIvaIncluido, distributeItem.es_insumo ?? true);
        const newSplitItem = {
          event_id: eventId,
          servicio: distributeItem.servicio,
          detalle: `Separado de compra (${standaloneSplitQty} de ${originalBase} un)`,
          tipo_evento: distributeItem.tipo_evento,
          cantidad: standaloneSplitQty,
          costo: distributeItem.costo,
          ganancia: distributeItem.ganancia,
          valor_neto: splitFin.valorNeto,
          iva: splitFin.ivaDebito,
          valor_total: splitFin.valorTotal,
          margen: splitFin.margen,
          tipo_doc_costo: distributeItem.tipo_doc_costo || 'factura',
          factura_url: distributeItem.factura_url,
          iva_incluido: itemIvaIncluido,
          es_insumo: distributeItem.es_insumo ?? true,
          approved: false,
          parent_id: null,
          source_item_id: distributeItem.id,
          cantidad_original: originalBase,
        };

        const { error: splitErr } = await (supabase.from('event_items') as any).insert(newSplitItem);
        if (splitErr && (splitErr.message?.includes('source_item_id') || splitErr.code === 'PGRST204')) {
          const { source_item_id: _, cantidad_original: __, ...fallbackSplit } = newSplitItem;
          await (supabase.from('event_items') as any).insert(fallbackSplit);
        }
      }

      // 3. Update original item remaining quantity
      const remainingQty = Math.max(0, distributeItem.cantidad - totalAssigned);
      const updateData: any = {
        cantidad: remainingQty,
        cantidad_original: originalBase,
        detalle: distributeItem.detalle
          ? `${distributeItem.detalle} (${remainingQty} restantes)`
          : `Compra original (${remainingQty} restantes de ${originalBase})`,
      };

      const { error: updateErr } = await (supabase.from('event_items') as any).update(updateData).eq('id', distributeItem.id);
      if (updateErr && (updateErr.message?.includes('cantidad_original') || updateErr.code === 'PGRST204')) {
        delete updateData.cantidad_original;
        await (supabase.from('event_items') as any).update(updateData).eq('id', distributeItem.id);
      }

      if (onDraftChanged) onDraftChanged();
    } catch (err: any) {
      console.error('Error distributing item in draft:', err);
      alert('Error al derivar el insumo: ' + err.message);
    }
  };

  const handleSplitItem = async (item: EventItem) => {
    if (!item.cantidad || item.cantidad <= 1) return;
    const promptVal = window.prompt(
      `¿Cuántas unidades deseas separar de "${item.servicio}" (disponibles: ${item.cantidad})?\nSe creará una nueva fila en borrador con la misma factura vinculada.`,
      Math.floor(item.cantidad / 2).toString()
    );
    if (!promptVal) return;
    const splitQty = Math.round(parseChileanNumberOrZero(promptVal));
    if (isNaN(splitQty) || splitQty < 1 || splitQty >= item.cantidad) {
      alert(`La cantidad a separar debe ser entre 1 y ${item.cantidad - 1}.`);
      return;
    }

    const remainingQty = item.cantidad - splitQty;
    const originalBase = item.cantidad_original || item.cantidad;
    const itemIvaIncluido = item.iva_incluido ?? true;
    const splitFin = calculateFinancials(item.costo, item.ganancia, item.tipo_doc_costo || 'factura', itemIvaIncluido, item.es_insumo ?? true);

    try {
      // 1. Create separated row
      const newSplitItem = {
        event_id: eventId,
        servicio: item.servicio,
        detalle: `Separado de compra (${splitQty} de ${originalBase} un)`,
        tipo_evento: item.tipo_evento,
        cantidad: splitQty,
        costo: item.costo,
        ganancia: item.ganancia,
        valor_neto: splitFin.valorNeto,
        iva: splitFin.ivaDebito,
        valor_total: splitFin.valorTotal,
        margen: splitFin.margen,
        tipo_doc_costo: item.tipo_doc_costo || 'factura',
        factura_url: item.factura_url,
        iva_incluido: itemIvaIncluido,
        es_insumo: item.es_insumo ?? true,
        approved: false,
        parent_id: item.parent_id || null,
        source_item_id: item.id,
        cantidad_original: originalBase,
      };

      const { error: insertErr } = await (supabase.from('event_items') as any).insert(newSplitItem);
      if (insertErr && (insertErr.message?.includes('source_item_id') || insertErr.code === 'PGRST204')) {
        const { source_item_id: _, cantidad_original: __, ...fallbackItem } = newSplitItem;
        await (supabase.from('event_items') as any).insert(fallbackItem);
      }

      // 2. Update original row
      const updateData: any = {
        cantidad: remainingQty,
        cantidad_original: originalBase,
        detalle: item.detalle ? `${item.detalle} (${remainingQty} restantes)` : `Compra original (${remainingQty} restantes de ${originalBase})`,
      };

      const { error: updateErr } = await (supabase.from('event_items') as any).update(updateData).eq('id', item.id);
      if (updateErr && (updateErr.message?.includes('cantidad_original') || updateErr.code === 'PGRST204')) {
        delete updateData.cantidad_original;
        await (supabase.from('event_items') as any).update(updateData).eq('id', item.id);
      }

      if (onDraftChanged) onDraftChanged();
    } catch (err: any) {
      console.error('Error splitting item in draft:', err);
      alert('Error al separar el insumo: ' + err.message);
    }
  };

  const handlePerformConsolidate = async ({
    name,
    quantity,
    unitPrice,
    assignedQuantities,
  }: {
    name: string;
    quantity: number;
    unitPrice?: number;
    assignedQuantities: Record<string, number>;
  }) => {
    const selectedItems = editableSuggestions.filter(s => selectedIds.includes(s.id!));
    let totalCost = 0;
    selectedItems.forEach(item => {
      const assigned = (item.id && assignedQuantities[item.id] !== undefined)
        ? assignedQuantities[item.id]
        : (item.cantidad || 1);
      totalCost += (item.costo * assigned);
    });

    const validQty = Math.max(1, quantity);
    const realUnitCost = Math.round(totalCost / validQty);

    let gananciaCalculada = 0;
    let financials;
    const parentIvaIncluido = resolveIvaIncluido();
    if (unitPrice && unitPrice > 0) {
      const fin = calculateGananciaFromTotal(realUnitCost, unitPrice, 'factura', parentIvaIncluido, false);
      gananciaCalculada = fin.ganancia;
      financials = fin;
    } else {
      financials = calculateFinancials(realUnitCost, 0, 'factura', parentIvaIncluido, false);
      gananciaCalculada = 0;
    }

    const parentItem = {
      ...(effectiveOrgId ? { organization_id: effectiveOrgId } : {}),
      event_id: eventId,
      servicio: name.trim(),
      detalle: `Consolidado (${validQty} un)`,
      tipo_evento: 'Consolidado',
      cantidad: validQty,
      costo: realUnitCost,
      ganancia: gananciaCalculada,
      valor_neto: financials.valorNeto,
      iva: financials.ivaDebito,
      valor_total: financials.valorTotal,
      margen: financials.margen,
      tipo_doc_costo: 'factura',
      iva_incluido: parentIvaIncluido,
      es_insumo: false,
      approved: false,
      parent_id: null
    };

    try {
      // 1. Insert parent
      const { data: insertedParent, error: insertError } = await (supabase.from('event_items') as any)
        .insert(parentItem)
        .select()
        .single();
        
      if (insertError || !insertedParent) throw insertError || new Error("Failed to insert parent");

      // 2. Process children: partial assignment or full transfer
      for (const originalItem of selectedItems) {
        const assigned = (originalItem.id && assignedQuantities[originalItem.id] !== undefined)
          ? assignedQuantities[originalItem.id]
          : (originalItem.cantidad || 1);
        const childIvaIncluido = originalItem.iva_incluido ?? true;
        const childFinancials = calculateFinancials(originalItem.costo, 0, originalItem.tipo_doc_costo || 'factura', childIvaIncluido, true);

        if (assigned < originalItem.cantidad) {
          // A. Partial: Create a child item with the assigned portion referencing the original purchase
          const originalBase = originalItem.cantidad_original || originalItem.cantidad;
          const partialChild = {
            ...(effectiveOrgId ? { organization_id: effectiveOrgId } : {}),
            event_id: eventId,
            servicio: originalItem.servicio,
            detalle: `Porción asignada (${assigned} de ${originalBase} un)`,
            tipo_evento: originalItem.tipo_evento,
            cantidad: assigned,
            costo: originalItem.costo,
            ganancia: 0,
            valor_neto: childFinancials.valorNeto,
            iva: childFinancials.ivaDebito,
            valor_total: childFinancials.valorTotal,
            margen: childFinancials.margen,
            tipo_doc_costo: originalItem.tipo_doc_costo || 'factura',
            factura_url: originalItem.factura_url,
            iva_incluido: childIvaIncluido,
            es_insumo: true,
            approved: false,
            parent_id: insertedParent.id,
            source_item_id: originalItem.id,
            cantidad_original: originalBase,
          };

          const { error: childErr } = await (supabase.from('event_items') as any).insert(partialChild);
          if (childErr && (childErr.message?.includes('source_item_id') || childErr.code === 'PGRST204')) {
            const { source_item_id: _, cantidad_original: __, ...fallbackChild } = partialChild;
            await (supabase.from('event_items') as any).insert(fallbackChild);
          }

          // B. Reduce remaining quantity on original purchase row
          const remainingQty = originalItem.cantidad - assigned;
          const updateData: any = {
            cantidad: remainingQty,
            cantidad_original: originalBase,
            detalle: originalItem.detalle 
              ? `${originalItem.detalle} (${remainingQty} restantes)` 
              : `Compra original: ${originalBase} un (${remainingQty} restantes)`,
          };

          const { error: updateErr } = await (supabase.from('event_items') as any).update(updateData).eq('id', originalItem.id);
          if (updateErr && (updateErr.message?.includes('cantidad_original') || updateErr.code === 'PGRST204')) {
            delete updateData.cantidad_original;
            await (supabase.from('event_items') as any).update(updateData).eq('id', originalItem.id);
          }
        } else {
          // Full assignment: Absorb original item directly into parent
          await (supabase.from('event_items') as any).update({ 
            parent_id: insertedParent.id,
            es_insumo: true,
            ganancia: 0,
            valor_neto: childFinancials.valorNeto,
            iva: childFinancials.ivaDebito,
            valor_total: childFinancials.valorTotal,
            margen: childFinancials.margen
          }).eq('id', originalItem.id);
        }
      }
      
      setSelectedIds([]);
      setConsolidationName('');
      setExpandedParents(prev => [...prev, insertedParent.id]);
      if (onDraftChanged) onDraftChanged();
    } catch (e: any) {
      console.error("Error consolidating items", e);
      if (e?.message?.includes("parent_id") || e?.code === "PGRST204") {
        alert("Error en la Base de Datos: La columna 'parent_id' no existe en Supabase. Debes ejecutar el script 'add_parent_id.sql' en el SQL Editor de Supabase.");
      } else {
        alert(`Hubo un error al consolidar los ítems: ${e?.message || "Error desconocido"}`);
      }
      throw e;
    }
  };

  const parseNumber = (val: unknown): number => {
    return parseChileanNumberOrZero(val as string | number | null | undefined);
  };

  const handleAssistantActions = async (actions: any[]) => {
    let newSuggestions = [...editableSuggestions];
    const affectedIds: string[] = [];

    for (const action of actions) {
      try {
        // 1. CONSOLIDAR
        if (action.type === 'CONSOLIDATE') {
          if (!canConsolidate) {
            continue;
          }
          let targetItemIds = action.itemIds || [];
          if (!Array.isArray(targetItemIds)) targetItemIds = [targetItemIds];

          // Fallback: Si Gemini envió nombres en lugar de IDs, los resolvemos
          const validIds = new Set(newSuggestions.map(s => s.id));
          targetItemIds = targetItemIds.flatMap((idStr: string) => {
            if (validIds.has(idStr)) return [idStr];
            const matches = newSuggestions.filter(s => s.servicio?.toLowerCase() === idStr.toLowerCase() || s.servicio?.toLowerCase().includes(idStr.toLowerCase()));
            return matches.map(m => m.id!);
          });

          if (targetItemIds.length === 0 && action.parentName) {
            const cleanName = action.parentName.toLowerCase().replace(/s$/, '').trim();
            const matchingItems = newSuggestions.filter(s => 
              !s.parent_id && (s.servicio?.toLowerCase().includes(cleanName) || s.detalle?.toLowerCase().includes(cleanName))
            );
            if (matchingItems.length > 0) {
              targetItemIds = matchingItems.map(m => m.id!);
            }
          }

          const selectedForConsolidation = newSuggestions.filter(s => targetItemIds.includes(s.id!));
          if (selectedForConsolidation.length > 0) {
            const parentQty = (action.parentQuantity && action.parentQuantity > 0) ? action.parentQuantity : 1;
            let totalCost = 0;
            let totalGanancia = 0;
            selectedForConsolidation.forEach(item => {
              totalCost += (item.costo * (item.cantidad || 1));
              totalGanancia += ((item.ganancia || 0) * (item.cantidad || 1));
            });

            const parentUnitCost = Math.round(totalCost / parentQty);
            const parentUnitGanancia = Math.round(totalGanancia / parentQty);
            const parentDocType: 'factura' | 'boleta' =
              selectedForConsolidation.every((it) => it.tipo_doc_costo === 'boleta')
                ? 'boleta'
                : 'factura';
            const parentIvaIncluido = resolveIvaIncluido(action.iva_incluido);
            const fin = calculateFinancials(parentUnitCost, parentUnitGanancia, parentDocType, parentIvaIncluido, false);

            const parentItem = {
              ...(effectiveOrgId ? { organization_id: effectiveOrgId } : {}),
              event_id: eventId,
              servicio: action.parentName || 'Consolidado',
              detalle: action.parentDetail || 'Consolidado de ítems',
              tipo_evento: 'Consolidado',
              cantidad: parentQty,
              costo: parentUnitCost,
              ganancia: parentUnitGanancia,
              valor_neto: fin.valorNeto,
              iva: fin.ivaDebito,
              valor_total: fin.valorTotal,
              margen: fin.margen,
              tipo_doc_costo: parentDocType,
              iva_incluido: parentIvaIncluido,
              es_insumo: false,
              approved: false,
              parent_id: null
            };

            const { data: insertedParent, error: insertError } = await (supabase.from('event_items') as any)
              .insert(parentItem)
              .select()
              .single();
              
            if (insertError || !insertedParent) throw insertError;
            affectedIds.push(insertedParent.id);

            for (const item of selectedForConsolidation) {
              await (supabase.from('event_items') as any).update({ 
                parent_id: insertedParent.id,
                es_insumo: true,
                ganancia: 0
              }).eq('id', item.id);
              
              const updatedChild = newSuggestions.find(s => s.id === item.id);
              if (updatedChild) {
                updatedChild.parent_id = insertedParent.id;
                updatedChild.es_insumo = true;
                updatedChild.ganancia = 0;
                affectedIds.push(updatedChild.id!);
              }
            }
            newSuggestions.push(insertedParent);
            setExpandedParents(prev => [...prev, insertedParent.id]);
          }
        }

        // 2. DESAGRUPAR (UNCONSOLIDATE)
        else if (action.type === 'UNCONSOLIDATE') {
          // Desarmar grupo padre completo
          if (action.parentId) {
            const parent = newSuggestions.find(s => s.id === action.parentId);
            const children = newSuggestions.filter(s => s.parent_id === action.parentId);
            
            for (const child of children) {
              const targetGanancia = child.ganancia > 0 ? child.ganancia : (child.costo > 0 ? Math.round(child.costo * 0.2) : 0);
              const childFin = calculateFinancials(
                child.costo, 
                targetGanancia, 
                (child.tipo_doc_costo || 'factura') as any, 
                child.iva_incluido ?? true, 
                false
              );

              await (supabase.from('event_items') as any).update({ 
                parent_id: null,
                es_insumo: false,
                ganancia: targetGanancia,
                valor_neto: childFin.valorNeto,
                iva: childFin.ivaDebito,
                valor_total: childFin.valorTotal,
                margen: childFin.margen
              }).eq('id', child.id);

              const childInState = newSuggestions.find(s => s.id === child.id);
              if (childInState) {
                childInState.parent_id = null;
                childInState.es_insumo = false;
                childInState.ganancia = targetGanancia;
                childInState.valor_neto = childFin.valorNeto;
                childInState.iva = childFin.ivaDebito;
                childInState.valor_total = childFin.valorTotal;
                childInState.margen = childFin.margen;
                affectedIds.push(childInState.id!);
              }
            }

            await (supabase.from('event_items') as any).delete().eq('id', action.parentId);
            newSuggestions = newSuggestions.filter(s => s.id !== action.parentId);
            setSelectedIds(prev => prev.filter(selId => selId !== action.parentId));
          }
          // Liberar ítems hijos específicos de su grupo
          else if (action.itemIds && action.itemIds.length > 0) {
            const parentsToRecalculate = new Set<string>();

            for (const childId of action.itemIds) {
              const child = newSuggestions.find(s => s.id === childId);
              if (child && child.parent_id) {
                parentsToRecalculate.add(child.parent_id);
                const targetGanancia = child.ganancia > 0 ? child.ganancia : (child.costo > 0 ? Math.round(child.costo * 0.2) : 0);
                const childFin = calculateFinancials(
                  child.costo, 
                  targetGanancia, 
                  (child.tipo_doc_costo || 'factura') as any, 
                  child.iva_incluido ?? true, 
                  false
                );

                await (supabase.from('event_items') as any).update({ 
                  parent_id: null,
                  es_insumo: false,
                  ganancia: targetGanancia,
                  valor_neto: childFin.valorNeto,
                  iva: childFin.ivaDebito,
                  valor_total: childFin.valorTotal,
                  margen: childFin.margen
                }).eq('id', child.id);

                child.parent_id = null;
                child.es_insumo = false;
                child.ganancia = targetGanancia;
                child.valor_neto = childFin.valorNeto;
                child.iva = childFin.ivaDebito;
                child.valor_total = childFin.valorTotal;
                child.margen = childFin.margen;
                affectedIds.push(child.id!);
              }
            }

            // Recalcular costos de los padres afectados
            for (const pId of Array.from(parentsToRecalculate)) {
              const remainingChildren = newSuggestions.filter(s => s.parent_id === pId);
              const parent = newSuggestions.find(s => s.id === pId);
              if (remainingChildren.length === 0 && parent) {
                await (supabase.from('event_items') as any).delete().eq('id', pId);
                newSuggestions = newSuggestions.filter(s => s.id !== pId);
              } else if (parent) {
                const newTotal = remainingChildren.reduce((sum, c) => sum + (c.costo * (c.cantidad || 1)), 0);
                const newUnitCost = Math.round(newTotal / (parent.cantidad || 1));
                const pFin = calculateFinancials(newUnitCost, parent.ganancia, (parent.tipo_doc_costo || 'factura') as any, parent.iva_incluido ?? true, false);
                
                await (supabase.from('event_items') as any).update({
                  costo: newUnitCost,
                  valor_neto: pFin.valorNeto,
                  iva: pFin.ivaDebito,
                  valor_total: pFin.valorTotal,
                  margen: pFin.margen
                }).eq('id', pId);

                parent.costo = newUnitCost;
                parent.valor_neto = pFin.valorNeto;
                parent.iva = pFin.ivaDebito;
                parent.valor_total = pFin.valorTotal;
                parent.margen = pFin.margen;
                affectedIds.push(pId);
              }
            }
          }
        }

        // 3. REORDENAR (REORDER)
        else if (action.type === 'REORDER' && action.orderedIds && action.orderedIds.length > 0) {
          const orderedMap = new Map<string, number>();
          action.orderedIds.forEach((id: string, idx: number) => orderedMap.set(id, idx));

          // Reordenar en memoria
          newSuggestions.sort((a, b) => {
            const aIdx = orderedMap.has(a.id!) ? orderedMap.get(a.id!)! : 999999;
            const bIdx = orderedMap.has(b.id!) ? orderedMap.get(b.id!)! : 999999;
            return aIdx - bIdx;
          });

          // Persistir orden secuencialmente en created_at PARA TODOS los ítems (para evitar que los olvidados queden primero al refrescar)
          const nowBase = Date.now();
          for (let i = 0; i < newSuggestions.length; i++) {
            const item = newSuggestions[i];
            if (!item.id) continue;
            const newCreatedAt = new Date(nowBase + (i * 1000)).toISOString();
            
            // Actualizamos el objeto en memoria
            item.created_at = newCreatedAt;
            
            // Solo actualizamos en BD si estaba en orderedIds, o si queremos garantizar el orden, mejor actualizamos todos los top-level o los que importan.
            // En realidad, para garantizar orden absoluto en BD sin un sort_order real, tenemos que actualizar TODOS.
            await (supabase.from('event_items') as any).update({ created_at: newCreatedAt }).eq('id', item.id);
            affectedIds.push(item.id);
          }
        }

        // 4. INTERCAMBIAR NOMBRE Y DETALLE (SWAP_NAME_DETAIL)
        else if (action.type === 'SWAP_NAME_DETAIL' && action.itemIds) {
          const itemIdsArray = Array.isArray(action.itemIds) ? action.itemIds : [action.itemIds];
          for (const idStr of itemIdsArray) {
            const item = newSuggestions.find(s => s.id === idStr || s.servicio?.toLowerCase() === idStr?.toLowerCase());
            if (item) {
              const oldServicio = item.servicio || '';
              const oldDetalle = item.detalle || '';
              const newServicio = oldDetalle.trim() ? oldDetalle.trim() : oldServicio;
              const newDetalle = oldServicio;

              item.servicio = newServicio;
              item.detalle = newDetalle;

              await (supabase.from('event_items') as any).update({
                servicio: newServicio,
                detalle: newDetalle
              }).eq('id', item.id);

              affectedIds.push(item.id!);
            }
          }
        }

        // 5. ACTUALIZAR ÍTEMS (UPDATE_ITEMS)
        else if (action.type === 'UPDATE_ITEMS' && action.updates) {
          const updatesArray = Array.isArray(action.updates) ? action.updates : [action.updates];
          if (updatesArray.length === 0) continue;
          
          const parentsToRecalculate = new Set<string>();

          for (const update of updatesArray) {
            const item = newSuggestions.find(s => s.id === update.id || s.servicio?.toLowerCase() === update.id?.toLowerCase() || s.servicio?.toLowerCase().includes(update.id?.toLowerCase() || '@@@'));
            if (!item) continue;

            if (update.servicio !== undefined) item.servicio = update.servicio;
            if (update.detalle !== undefined) item.detalle = update.detalle;
            if (update.cantidad !== undefined) item.cantidad = parseNumber(update.cantidad) || 1;
            if (update.costo !== undefined) item.costo = parseNumber(update.costo) || 0;
            if (update.ganancia !== undefined) item.ganancia = parseNumber(update.ganancia) || 0;
            if (update.tipo_doc_costo !== undefined) {
              const td = String(update.tipo_doc_costo).toLowerCase();
              item.tipo_doc_costo = ['factura', 'boleta'].includes(td) ? td as 'factura' | 'boleta' : 'factura';
            }
            if (update.es_insumo !== undefined) item.es_insumo = String(update.es_insumo).toLowerCase() === 'true' || update.es_insumo === true;

            const fin = calculateFinancials(
              item.costo, 
              item.ganancia, 
              (item.tipo_doc_costo || 'factura') as any, 
              item.iva_incluido ?? true, 
              item.es_insumo ?? false
            );

            item.valor_neto = fin.valorNeto;
            item.iva = fin.ivaDebito;
            item.valor_total = fin.valorTotal;
            item.margen = fin.margen;

            await updateSupabase(item);
            affectedIds.push(item.id!);

            if (item.parent_id) {
              parentsToRecalculate.add(item.parent_id);
            }
          }

          // Si se actualizaron hijos, recalcular sus padres
          for (const pId of Array.from(parentsToRecalculate)) {
            const children = newSuggestions.filter(s => s.parent_id === pId);
            const parent = newSuggestions.find(s => s.id === pId);
            if (parent && children.length > 0) {
              const newTotal = children.reduce((sum, c) => sum + (c.costo * (c.cantidad || 1)), 0);
              const newUnitCost = Math.round(newTotal / (parent.cantidad || 1));
              const pFin = calculateFinancials(newUnitCost, parent.ganancia, (parent.tipo_doc_costo || 'factura') as any, parent.iva_incluido ?? true, false);
              
              parent.costo = newUnitCost;
              parent.valor_neto = pFin.valorNeto;
              parent.iva = pFin.ivaDebito;
              parent.valor_total = pFin.valorTotal;
              parent.margen = pFin.margen;
              await updateSupabase(parent);
              affectedIds.push(pId);
            }
          }
        }

        // 6. AGREGAR NUEVOS ÍTEMS (ADD_ITEMS o ADD_FROM_INVOICE)
        else if (action.type === 'ADD_ITEMS' || action.type === 'ADD_FROM_INVOICE') {
          if (!action.newItems || !Array.isArray(action.newItems) || action.newItems.length === 0) {
            alert(`El asistente intentó agregar ítems bajo "${action.parentName || 'Grupo'}" pero omitió la lista de ítems. Intenta nuevamente.`);
            continue;
          }
          const newItemsArray = action.newItems;

          const isConsolidated = action.asConsolidated ?? (action.type === 'ADD_FROM_INVOICE' || !!action.parentName);

          if (isConsolidated) {
            const parentQty =
              action.parentQuantity && action.parentQuantity > 0
                ? Math.max(1, Math.round(parseNumber(action.parentQuantity) || 1))
                : 1;
            let totalCost = 0;
            let totalGanancia = 0;
            const validNewItems = newItemsArray.map((ni: any) => {
              const c = parseNumber(ni.costo) || 0;
              const q = parseNumber(ni.cantidad) || 1;
              const rawGain = parseNumber(ni.ganancia);
              const itemGain = rawGain > 0 ? rawGain : Math.round(c * 0.2);
              totalCost += c * q;
              totalGanancia += itemGain * q;
              return ni;
            });

            const explicitParentGain = parseNumber(action.parentGanancia ?? action.ganancia);
            const resolvedTotalGanancia =
              explicitParentGain > 0
                ? explicitParentGain
                : totalGanancia > 0
                ? totalGanancia
                : Math.round(totalCost * 0.2);
            const parentUnitCost = Math.round(totalCost / parentQty);
            const parentUnitGanancia = Math.round(resolvedTotalGanancia / parentQty);
            const allBoleta =
              validNewItems.length > 0 &&
              validNewItems.every(
                (ni: any) => String(ni.tipo_doc_costo || '').toLowerCase() === 'boleta'
              );
            const parentDocType: 'factura' | 'boleta' = allBoleta ? 'boleta' : 'factura';
            const parentIvaIncluido = resolveIvaIncluido(action.iva_incluido);
            const parentFin = calculateFinancials(
              parentUnitCost,
              parentUnitGanancia,
              parentDocType,
              parentIvaIncluido,
              false
            );

            const parentItem = {
              ...(effectiveOrgId ? { organization_id: effectiveOrgId } : {}),
              event_id: eventId,
              servicio: action.parentName || 'Grupo Agregado',
              detalle: action.parentDetail || 'Consolidado generado por IA',
              tipo_evento: 'Consolidado',
              cantidad: parentQty,
              costo: parentUnitCost,
              ganancia: parentUnitGanancia,
              valor_neto: parentFin.valorNeto,
              iva: parentFin.ivaDebito,
              valor_total: parentFin.valorTotal,
              margen: parentFin.margen,
              tipo_doc_costo: parentDocType,
              iva_incluido: parentIvaIncluido,
              es_insumo: false,
              approved: false,
              parent_id: null
            };

            const { data: insertedParent, error: insertError } = await (supabase.from('event_items') as any)
              .insert(parentItem)
              .select()
              .single();
              
            if (insertError || !insertedParent) throw insertError;
            affectedIds.push(insertedParent.id);

            const itemsToInsert = validNewItems.map((ni: any) => {
              const c = parseNumber(ni.costo) || 0;
              const rawDoc = String(ni.tipo_doc_costo || 'factura').toLowerCase();
              const td = ['factura', 'boleta'].includes(rawDoc) ? rawDoc as 'factura' | 'boleta' : 'factura';
              const childIvaIncluido = resolveIvaIncluido(ni.iva_incluido);
              const fin = calculateFinancials(c, 0, td, childIvaIncluido, true);

              return {
                ...(effectiveOrgId ? { organization_id: effectiveOrgId } : {}),
                event_id: eventId,
                servicio: ni.servicio || 'Insumo',
                detalle: ni.detalle || '',
                tipo_evento: 'Insumo',
                cantidad: parseNumber(ni.cantidad) || 1,
                costo: c,
                ganancia: 0,
                valor_neto: fin.valorNeto,
                iva: fin.ivaDebito,
                valor_total: fin.valorTotal,
                margen: fin.margen,
                tipo_doc_costo: td,
                iva_incluido: childIvaIncluido,
                es_insumo: true,
                approved: false,
                parent_id: insertedParent.id
              };
            });

            const { data: insertedChildren, error: childrenError } = await (supabase.from('event_items') as any)
              .insert(itemsToInsert)
              .select();

            if (childrenError) throw childrenError;

            newSuggestions.push(insertedParent);
            if (insertedChildren) {
              newSuggestions.push(...insertedChildren);
              insertedChildren.forEach((c: any) => affectedIds.push(c.id));
            }
            setExpandedParents(prev => [...prev, insertedParent.id]);
          } else {
            // Ítems sueltos independientes
            const itemsToInsert = newItemsArray.map((ni: any) => {
              const costo = parseNumber(ni.costo) || 0;
              const esInsumo = String(ni.es_insumo ?? 'false').toLowerCase() === 'true' || ni.es_insumo === true;
              const ganancia = esInsumo ? 0 : (parseNumber(ni.ganancia) || Math.round(costo * 0.2));
              const rawDoc = String(ni.tipo_doc_costo || 'factura').toLowerCase();
              const tipoDoc = ['factura', 'boleta'].includes(rawDoc) ? rawDoc as 'factura' | 'boleta' : 'factura';
              const itemIvaIncluido = resolveIvaIncluido(ni.iva_incluido);
              const fin = calculateFinancials(costo, ganancia, tipoDoc, itemIvaIncluido, esInsumo);

              return {
                ...(effectiveOrgId ? { organization_id: effectiveOrgId } : {}),
                event_id: eventId,
                servicio: ni.servicio || 'Insumo generado',
                detalle: ni.detalle || '',
                tipo_evento: ni.tipo_evento || 'AI',
                cantidad: parseNumber(ni.cantidad) || 1,
                costo,
                ganancia,
                valor_neto: fin.valorNeto,
                iva: fin.ivaDebito,
                valor_total: fin.valorTotal,
                margen: fin.margen,
                tipo_doc_costo: tipoDoc,
                iva_incluido: itemIvaIncluido,
                es_insumo: esInsumo,
                approved: false,
                parent_id: null
              };
            });

            const { data: inserted, error: insertError } = await (supabase.from('event_items') as any)
              .insert(itemsToInsert)
              .select();

            if (insertError) throw insertError;
            if (inserted) {
              newSuggestions.push(...inserted);
              inserted.forEach((it: any) => affectedIds.push(it.id));
            }
          }
        }

        // 7. ELIMINAR ÍTEMS (DELETE_ITEMS)
        else if (action.type === 'DELETE_ITEMS' && action.itemIds && action.itemIds.length > 0) {
          const idsToRemove = [...action.itemIds];
          for (const id of action.itemIds) {
            const children = newSuggestions.filter(s => s.parent_id === id).map(s => s.id);
            idsToRemove.push(...children);
          }

          await (supabase.from('event_items') as any)
            .delete()
            .eq('event_id', eventId)
            .in('id', idsToRemove);
          newSuggestions = newSuggestions.filter(s => !idsToRemove.includes(s.id!));
          setSelectedIds(prev => prev.filter(selId => !idsToRemove.includes(selId)));
        }

      } catch (actionErr: any) {
        console.error(`Error ejecutando acción AI ${action.type}:`, actionErr);
        alert(`Error procesando los cambios sugeridos por el asistente: ${actionErr?.message || actionErr}`);
      }
    }

    setEditableSuggestions(newSuggestions);
    if (onDraftChanged) onDraftChanged();
    
    if (affectedIds.length > 0) {
      setHighlightedIds(affectedIds);
      setTimeout(() => setHighlightedIds([]), 3500);
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const toggleExpand = (id: string) => {
    setExpandedParents(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const topLevelItems = editableSuggestions.filter(s => !s.parent_id);
  
  const facturables = topLevelItems.filter(item => !(item.es_insumo ?? false));
  const insumos = topLevelItems.filter(item => (item.es_insumo ?? false));

  const totalesFacturables = facturables.reduce(
    (acc, item) => ({
      costo: acc.costo + (item.costo * item.cantidad),
      ganancia: acc.ganancia + (item.ganancia * item.cantidad),
      valor_neto: acc.valor_neto + (item.valor_neto * item.cantidad),
      iva: acc.iva + (item.iva * item.cantidad),
      valor_total: acc.valor_total + (item.valor_total * item.cantidad),
    }),
    { costo: 0, ganancia: 0, valor_neto: 0, iva: 0, valor_total: 0 }
  );

  const totalesInsumos = insumos.reduce(
    (acc, item) => ({
      costo: acc.costo + (item.costo * item.cantidad),
    }),
    { costo: 0 }
  );

  const projectFin = computeProjectFinancials(editableSuggestions, {
    taxRegime: activeTaxRegime,
    honorariosPolicy: organization?.honorarios_retention_policy || 'contractor',
  });

  const costoInsumosParaMerma = editableSuggestions.reduce((sum, it) => {
    if (it.es_insumo || it.parent_id) {
      const f = computeItemFinancials(it, { taxRegime: activeTaxRegime });
      return sum + f.costoNeto;
    }
    return sum;
  }, 0);
  const baseMerma = costoInsumosParaMerma > 0 ? costoInsumosParaMerma : projectFin.costoNetoTotal;
  const montoMermas = mermas > 0 ? Math.round(baseMerma * (mermas / 100)) : 0;

  const costoTotalGlobal = projectFin.costoBrutoTotal;
  const totalVentaCliente = projectFin.facturacionBruta;
  const cashInmediato = totalVentaCliente - costoTotalGlobal;

  const ivaDebitoTotal = projectFin.ivaDebito;
  const ivaCreditoTotal = projectFin.ivaCredito;

  const provisionIvaSII = projectFin.ivaNetoF29;
  const remanenteIvaFavor = projectFin.remanenteIvaF29;

  const cashTrasMermas = cashInmediato - montoMermas;
  const gananciaNetaLimpia = projectFin.utilidadNeta - montoMermas;
  const margenFinal =
    projectFin.facturacionNeta > 0
      ? Math.round((gananciaNetaLimpia / projectFin.facturacionNeta) * 1000) / 10
      : 0;

  const renderRow = (item: EventItem, index: number, isChild: boolean = false) => {
    const isSelected = selectedIds.includes(item.id!);
    const hasChildren = editableSuggestions.some(s => s.parent_id === item.id);
    const isExpanded = expandedParents.includes(item.id!);

    const isTarget = dragOverParentId === item.id;
    const isDragged = draggedItemId === item.id;
    const isConsolidated = hasChildren || item.tipo_evento?.toLowerCase() === 'consolidado';
    const isHighlighted = highlightedIds.includes(item.id!);
    const hasPendingSuggestion = !!(pendingSuggestions && pendingSuggestions[item.id!]);
    const rowFin = computeItemFinancials(item, { taxRegime: activeTaxRegime });

    return (
      <TableRow 
        key={item.id} 
        draggable={!isChild}
        onDragStart={(e) => {
          if (isChild) return;
          setDraggedItemId(item.id!);
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData('text/plain', item.id!);
        }}
        onDragOver={(e) => {
          if (draggedItemId && draggedItemId !== item.id && !isChild) {
            e.preventDefault();
            e.dataTransfer.dropEffect = "move";
            if (dragOverParentId !== item.id) {
              setDragOverParentId(item.id!);
            }
          }
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) {
            if (dragOverParentId === item.id) setDragOverParentId(null);
          }
        }}
        onDragEnd={() => {
          setDraggedItemId(null);
          setDragOverParentId(null);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setDragOverParentId(null);
          if (draggedItemId && draggedItemId !== item.id) {
            handleDropItem(draggedItemId, item.id!);
          }
          setDraggedItemId(null);
        }}
        className={`transition-all ${
          isChild ? 'bg-muted/10 border-l-4 border-l-primary/30' : ''
        } ${
          isDragged ? 'opacity-30 border-dashed border-primary/50 bg-primary/5 scale-[0.99]' : ''
        } ${
          hasPendingSuggestion ? 'bg-emerald-50/50 dark:bg-emerald-950/25 border-l-4 border-l-emerald-500 shadow-2xs' : ''
        } ${
          isTarget
            ? isConsolidated
              ? 'ring-2 ring-indigo-500 bg-indigo-50/80 dark:bg-indigo-950/60 shadow-lg scale-[1.008] z-20 relative'
              : 'ring-2 ring-blue-500 bg-blue-50/80 dark:bg-blue-950/60 shadow-lg scale-[1.008] z-20 relative'
            : ''
        } ${
          isHighlighted ? 'bg-violet-100/50 dark:bg-violet-900/30 animate-pulse ring-2 ring-violet-500 shadow-md relative z-10' : ''
        }`}
      >
        {!isChild ? (
          <TableCell className="p-2 text-center w-[50px]">
            <div className="flex items-center justify-center gap-1">
              <span 
                className="cursor-grab active:cursor-grabbing p-0.5 text-muted-foreground/40 hover:text-foreground transition-colors rounded hover:bg-muted/60"
                title="Arrastrar para consolidar con otro ítem"
              >
                <GripVertical className="h-3.5 w-3.5" />
              </span>
              <input 
                type="checkbox" 
                checked={isSelected} 
                onChange={() => toggleSelect(item.id!)}
                className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary cursor-pointer"
              />
            </div>
          </TableCell>
        ) : (
          <TableCell className="w-[10px]"></TableCell>
        )}
        
        <TableCell className="p-2 min-w-[280px]">
          <div className="flex items-center gap-2">
            {!isChild && hasChildren && (
              <button onClick={() => toggleExpand(item.id!)} className="p-0.5 hover:bg-muted rounded text-muted-foreground flex-shrink-0">
                {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
              </button>
            )}
            {!hasChildren && !isChild && <span className="w-4 flex-shrink-0" />}
            {isChild && <div className="w-4 h-px bg-border ml-2 mr-1 flex-shrink-0"></div>}
            
            <div className="flex-1 min-w-0 flex flex-col">
              <div className="flex items-center gap-2">
                <Input
                  value={item.servicio}
                  onChange={(e) => handleInputChange(item.id!, 'servicio', e.target.value)}
                  onFocus={() => handleFocus(item.id!)}
                  onBlur={() => handleBlur(item.id!)}
                  className={`h-8 text-sm w-full bg-transparent border-transparent hover:border-input focus:border-input focus:bg-background transition-all ${!isChild ? 'font-semibold' : 'font-medium text-muted-foreground'}`}
                  readOnly={hasChildren && !isExpanded} 
                />
                {isTarget && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-600 text-white shadow-xs inline-flex items-center gap-1 animate-pulse shrink-0 whitespace-nowrap">
                    <Combine className="h-3 w-3" />
                    {isConsolidated ? `Sumar a ${item.servicio}` : `Consolidar con ${item.servicio}`}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1 px-1">
                {item.source_item_id && (
                  <span className="text-[10px] text-blue-700 bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded font-medium" title="Fracción asignada desde una compra facturada">
                    De Compra Facturada
                  </span>
                )}
                {!isChild && item.cantidad_original && item.cantidad_original > item.cantidad && (
                  <span className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded font-medium" title="Cantidad restante disponible tras asignaciones a recetas">
                    Quedan {item.cantidad} de {item.cantidad_original}
                  </span>
                )}
              </div>
            </div>
          </div>
        </TableCell>
        <TableCell className="p-2 min-w-[200px]">
          <Input
            value={item.detalle || ''}
            onChange={(e) => handleInputChange(item.id!, 'detalle', e.target.value)}
            onFocus={() => handleFocus(item.id!)}
            onBlur={() => handleBlur(item.id!)}
            className="h-8 text-sm w-full bg-transparent border-transparent hover:border-input focus:border-input focus:bg-background transition-all"
          />
        </TableCell>
        <TableCell className="p-2 align-middle text-center">
          <button
            type="button"
            onClick={() => handleInputChange(item.id!, 'es_insumo', !(item.es_insumo ?? false), true)}
            className={`text-[9px] px-1.5 py-0.5 rounded cursor-pointer border font-bold uppercase tracking-wider transition-colors ${
              (item.es_insumo ?? false)
                ? 'bg-amber-100 text-amber-800 border-amber-200 hover:bg-amber-200'
                : 'bg-indigo-100 text-indigo-800 border-indigo-200 hover:bg-indigo-200'
            }`}
            title="¿Es un insumo (solo costo) o un producto de venta (con ganancia)?"
            disabled={hasChildren}
          >
            {(item.es_insumo ?? false) ? 'INSUMO' : 'VENTA'}
          </button>
        </TableCell>
        <TableCell className="p-2 border-r">
          <div className="flex items-center gap-1.5 justify-center">
            <div className="relative">
              <ChileanNumberInput
                decimals={0}
                min={1}
                emptyWhenZero
                value={item.cantidad || null}
                placeholder="1"
                onValueChange={(val) => handleInputChange(item.id!, 'cantidad', val ?? 0)}
                onFocus={() => handleFocus(item.id!)}
                onCommit={(val) => handleCommitField(item.id!, 'cantidad', val)}
                className="h-8 w-14 text-center px-1 text-sm font-bold bg-background shadow-2xs"
                title={hasChildren ? "Rendimiento / Unidades a la venta" : "Cantidad"}
              />
              {hasChildren && (
                <span className="block text-[9px] text-primary/80 font-semibold text-center whitespace-nowrap mt-0.5">
                  A la venta
                </span>
              )}
            </div>
            {!isChild && !hasChildren && (item.cantidad || 0) > 1 && (
              <Button
                size="sm"
                variant="outline"
                className="h-7 px-1.5 text-[11px] font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border-indigo-200 gap-1 shrink-0 shadow-2xs"
                onClick={() => handleOpenDistribute(item)}
                title="Derivar / Distribuir unidades a consolidados (recetas)"
              >
                <GitFork className="h-3 w-3" />
                <span className="hidden xl:inline">Derivar</span>
              </Button>
            )}
          </div>
        </TableCell>
        
        {/* EGRESOS */}
        <TableCell className="p-2 bg-red-50/30">
          {canViewMargins ? (
          <div className="flex flex-col gap-1 w-full">
            <ChileanNumberInput
              decimals={0}
              min={0}
              emptyWhenZero
              placeholder="0"
              value={item.costo ? Math.round(item.costo) : 0}
              onValueChange={(val) => handleInputChange(item.id!, "costo", val ?? 0)}
              onFocus={() => handleFocus(item.id!)}
              onCommit={(val) => handleCommitField(item.id!, "costo", val)}
              className="h-8 text-sm w-full px-2"
              disabled={hasChildren || !canEditDraft}
              title={hasChildren ? "Costo unitario resultante (Total insumos ÷ Unidades a la venta)" : "Costo unitario"}
            />
            <div className="flex items-center gap-1 w-full">
              <button
                type="button"
                disabled={!canEditDraft}
                onClick={() => handleInputChange(item.id!, "tipo_doc_costo", item.tipo_doc_costo === "boleta" ? "factura" : "boleta", true)}
                className={`flex-1 text-[9px] px-1.5 py-0.5 rounded cursor-pointer border font-bold uppercase tracking-wider text-center transition-colors ${
                  item.tipo_doc_costo === "boleta"
                    ? "bg-orange-100 text-orange-800 border-orange-200 hover:bg-orange-200 shadow-2xs"
                    : "bg-blue-100 text-blue-800 border-blue-200 hover:bg-blue-200 shadow-2xs"
                }`}
                title="Clic para alternar entre Factura y Boleta"
              >
                {item.tipo_doc_costo || "factura"}
              </button>
            </div>
          </div>
          ) : (
            <span className="text-xs text-muted-foreground italic">Restringido</span>
          )}
        </TableCell>
        <TableCell className="p-2 align-top text-right font-bold text-red-700 bg-red-50/30 border-r">
          {!canViewMargins ? (
            '—'
          ) : hasChildren ? (
            <span>{formatCLP(item.costo * item.cantidad)}</span>
          ) : (
            <ChileanNumberInput
              decimals={0}
              min={0}
              emptyWhenZero
              placeholder="0"
              value={item.costo ? Math.round(item.costo * (item.cantidad || 1)) : 0}
              onValueChange={(val) => handleInputChange(item.id!, "costo_total", val ?? 0)}
              onFocus={() => handleFocus(item.id!)}
              onCommit={(val) => handleCommitField(item.id!, "costo_total", val)}
              disabled={!canEditDraft}
              className="h-8 text-sm w-full px-1 text-right font-bold text-red-700"
              title="Costo total (Modificar para recalcular el Costo Unitario)"
            />
          )}
        </TableCell>

        {/* INGRESOS */}
        {(item.es_insumo ?? false) ? (
          <TableCell colSpan={3} className="p-2 align-middle text-center bg-muted/30 border-r">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-widest bg-muted/50 px-3 py-1 rounded">
              Insumo Interno (Consolidado)
            </span>
          </TableCell>
        ) : (
          <>
            <TableCell className="p-2 align-top bg-emerald-50/30">
              {canViewMargins ? (
              <div className="flex flex-col gap-1 w-full">
                <ChileanNumberInput
                  decimals={0}
                  allowNegative
                  emptyWhenZero
                  placeholder="0"
                  value={item.ganancia ?? 0}
                  onValueChange={(val) => handleInputChange(item.id!, "ganancia", val ?? 0)}
                  onFocus={() => handleFocus(item.id!)}
                  onCommit={(val) => handleCommitField(item.id!, "ganancia", val)}
                  disabled={!canEditDraft || rowFin.isPassthrough}
                  className="h-8 text-sm w-full px-2"
                />
                <button
                  type="button"
                  disabled={!canEditDraft || rowFin.isPassthrough}
                  onClick={() => handleInputChange(item.id!, "sin_ganancia", item.ganancia !== 0, true)}
                  className={`text-[9px] px-1.5 py-0.5 rounded cursor-pointer border font-semibold uppercase tracking-wider text-center w-full transition-colors ${(item.ganancia === 0 && item.costo > 0) ? "bg-zinc-100 text-zinc-500 border-zinc-200 hover:bg-zinc-200" : "bg-green-100 text-green-700 border-green-200 hover:bg-green-200"}`}
                >
                  {(item.ganancia === 0 && item.costo > 0) ? "SIN GANANCIA" : "CON GANANCIA"}
                </button>
                {hasPendingSuggestion && (
                  <span className="text-[9px] font-bold text-emerald-700 bg-emerald-100/80 px-1 py-0.5 rounded border border-emerald-200 text-center">
                    Sugerida: {formatCLP(pendingSuggestions[item.id!].ganancia)}
                  </span>
                )}
              </div>
              ) : (
                <span className="text-xs text-muted-foreground italic">—</span>
              )}
            </TableCell>
            <TableCell className="p-2 align-top text-center bg-emerald-50/30">
              <div className="flex flex-col items-center gap-1">
                <ChileanNumberInput
                  decimals={0}
                  min={0}
                  emptyWhenZero
                  value={rowFin.ventaTotalUnit || 0}
                  onValueChange={(val) => handleInputChange(item.id!, "valor_total", val ?? 0)}
                  onFocus={() => handleFocus(item.id!)}
                  onCommit={(val) => handleCommitField(item.id!, "valor_total", val)}
                  disabled={!canEditDraft}
                  className="h-8 text-sm w-full px-2 font-semibold border-emerald-200 focus:border-emerald-500"
                />
                <div className="flex items-center gap-1 flex-wrap justify-center">
                  <button
                    type="button"
                    disabled={!canEditDraft || rowFin.isPassthrough}
                    onClick={() => handleInputChange(item.id!, "iva_incluido", !(item.iva_incluido ?? true), true)}
                    className={`text-[8px] px-1 rounded font-bold uppercase transition-colors ${
                      !rowFin.isExemptSale
                        ? "text-blue-700 bg-blue-50 border border-blue-200"
                        : "text-zinc-600 bg-zinc-100 border border-zinc-200"
                    }`}
                    title="Alternar Afecto IVA 19% / Exento"
                  >
                    {!rowFin.isExemptSale ? "CON IVA" : "EXENTO"}
                  </button>
                  <button
                    type="button"
                    disabled={!canEditDraft}
                    onClick={() => handleInputChange(item.id!, "is_pass_through", !rowFin.isPassthrough, true)}
                    className={`text-[8px] px-1 rounded font-bold uppercase transition-colors ${
                      rowFin.isPassthrough
                        ? "text-purple-700 bg-purple-100 border border-purple-300"
                        : "text-muted-foreground bg-background border border-border/60 hover:bg-muted"
                    }`}
                    title="Marcar como Gasto Reembolsable / Pass-Through (al costo, 0% IVA y sin castigar margen)"
                  >
                    {rowFin.isPassthrough ? "REEMB." : "Normal"}
                  </button>
                </div>
                {hasPendingSuggestion && (
                  <span className="text-[9px] font-bold text-emerald-700 bg-emerald-100/80 px-1 py-0.5 rounded border border-emerald-200 text-center">
                    Sugerido: {formatCLP(pendingSuggestions[item.id!].valor_total)}
                  </span>
                )}
              </div>
            </TableCell>
            <TableCell className="p-2 align-top text-right font-bold text-emerald-700 bg-emerald-50/30 border-r">
              <div>{formatCLP(rowFin.ventaTotal)}</div>
              {showForeign && (
                <div className="text-[10px] font-normal text-muted-foreground">
                  {formatMoney(rowFin.ventaTotal, currency, fxRates)}
                </div>
              )}
            </TableCell>
          </>
        )}
        {/* RESUMEN Y ACCIONES */}
        <TableCell className="p-2 align-top text-center">
          {(item.es_insumo ?? false) || !canViewMargins ? (
            <span className="text-xs text-muted-foreground italic">—</span>
          ) : (
            <div className="flex flex-col items-center gap-1">
              <div className="flex items-center justify-center gap-1">
                <ChileanNumberInput
                  decimals={1}
                  min={0}
                  max={500}
                  step={1}
                  emptyWhenZero
                  placeholder="0"
                  value={item.margen ? Number(item.margen.toFixed(1)) : 0}
                  onValueChange={(val) => handleInputChange(item.id!, 'margen', val ?? 0)}
                  onFocus={() => handleFocus(item.id!)}
                  onCommit={(val) => handleCommitField(item.id!, 'margen', val)}
                  disabled={!canEditDraft || rowFin.isPassthrough}
                  className="h-8 w-16 text-center text-xs font-bold px-1 border-indigo-200/80 focus:border-indigo-500 bg-background shadow-2xs"
                  title="Markup sobre costo neto (%) - Escriba para recalcular ganancia y precio"
                />
                <span className="text-[10px] text-muted-foreground font-semibold">%</span>
              </div>
              <span className="text-[9px] text-muted-foreground whitespace-nowrap">
                M. Venta: {formatPercentage(rowFin.margenVentaPct)}
              </span>
              {pendingSuggestions && pendingSuggestions[item.id!] && (
                <button
                  type="button"
                  onClick={() => handleAcceptSingleSuggestion(item.id!)}
                  className="text-[9px] px-1.5 py-0.5 rounded font-bold bg-emerald-100 text-emerald-800 hover:bg-emerald-200 border border-emerald-300 animate-pulse transition-all shadow-2xs flex items-center gap-0.5"
                  title={`Clic para aceptar sugerencia de la IA: ${pendingSuggestions[item.id!].margen}% (${formatCLP(pendingSuggestions[item.id!].ganancia)})`}
                >
                  <span>Sugerido: {pendingSuggestions[item.id!].margen}%</span>
                  <Check className="h-2.5 w-2.5 ml-0.5" />
                </button>
              )}
            </div>
          )}
        </TableCell>
        <TableCell className="p-2 align-top text-center">
          <div className="flex items-center justify-center gap-1.5">
            {!isChild && hasChildren && (
              <Button
                size="icon"
                variant="outline"
                className="h-8 w-8 bg-orange-50 text-orange-600 hover:bg-orange-100 hover:text-orange-700 border-orange-200 transition-all shadow-2xs"
                onClick={() => handleUngroup(item.id!)}
                disabled={loadingId === item.id || approvingAll}
                title="Desagrupar y separar ítems"
              >
                <Split className="h-4 w-4" />
              </Button>
            )}
            {!isChild && (
              <Button
                size="icon"
                variant="outline"
                className="h-8 w-8 bg-green-50 text-green-600 hover:bg-green-100 hover:text-green-700 border-green-200 transition-all shadow-2xs"
                onClick={() => handleApprove(item)}
                disabled={loadingId === item.id || approvingAll}
                title="Aprobar e incorporar a Ítems Aprobados"
              >
                {loadingId === item.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              </Button>
            )}
            <Button
              size="icon"
              variant="outline"
              className="h-8 w-8 bg-red-50 text-red-600 hover:bg-red-100 hover:text-red-700 border-red-200 transition-all shadow-2xs"
              onClick={() => handleRemove(item.id!)}
              disabled={loadingId === item.id || approvingAll}
              title={isChild ? "Eliminar insumo" : "Descartar del borrador"}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </TableCell>
      </TableRow>
    );
  };

  return (
    <div className="space-y-4">
      {/* Resumen Ejecutivo de Cash & Rentabilidad Real en Borrador */}
      {editableSuggestions.length > 0 && canViewMargins && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-2">
          <div className="p-3.5 rounded-xl glass-card border-[#467366]/25">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#2E5248] uppercase tracking-wider flex items-center gap-1.5">
                <Banknote className="h-4 w-4 text-[#467366]" />
                Flujo Bruto Estimado
              </span>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#467366]/15 text-[#2E5248]">
                Al Cierre
              </span>
            </div>
            <div className="text-2xl font-bold tabular-nums text-[#2E5248] mt-2">
              {formatCLP(cashInmediato)}
            </div>
            <p className="text-[11px] text-muted-foreground mt-1">
              Cobro c/IVA <span className="font-medium text-foreground">{formatCLP(totalVentaCliente)}</span> - Costos brutos <span className="font-medium text-foreground">{formatCLP(costoTotalGlobal)}</span>.
            </p>
          </div>

          <div className="p-3.5 rounded-xl glass-card border-amber-800/20">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-amber-900/90 uppercase tracking-wider flex items-center gap-1.5">
                <Receipt className="h-4 w-4 text-amber-800" />
                Reserva IVA (F29 SII)
              </span>
              <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${provisionIvaSII > 0 ? "bg-amber-900/10 text-amber-900" : "bg-[#467366]/15 text-[#2E5248]"}`}>
                {provisionIvaSII > 0 ? "Guardar p/ mes sig." : "Crédito a favor"}
              </span>
            </div>
            <div className={`text-2xl font-bold tabular-nums mt-2 ${provisionIvaSII > 0 ? "text-amber-900/90" : "text-[#2E5248]"}`}>
              {provisionIvaSII > 0 ? formatCLP(provisionIvaSII) : `${formatCLP(remanenteIvaFavor)} (a favor)`}
            </div>
            <p className="text-[11px] text-muted-foreground mt-1">
              IVA Débito ({formatCLP(ivaDebitoTotal)}) menos IVA Crédito real ({formatCLP(ivaCreditoTotal)}).
            </p>
          </div>

          <div className="p-3.5 rounded-xl glass-card border-[#4A607A]/25">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#3B4F66] uppercase tracking-wider flex items-center gap-1.5">
                <TrendingUp className="h-4 w-4 text-[#4A607A]" />
                Utilidad Neta Real (ex-IVA)
              </span>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#4A607A]/12 text-[#3B4F66]">
                Margen s/ Venta: {formatPercentage(margenFinal)}
              </span>
            </div>
            <div className={`text-2xl font-bold tabular-nums mt-2 ${gananciaNetaLimpia >= 0 ? "text-[#3B4F66]" : "text-rose-700"}`}>
              {formatCLP(gananciaNetaLimpia)}
            </div>
            <p className="text-[11px] text-muted-foreground mt-1">
              Venta Neta ({formatCLP(projectFin.facturacionNeta)}) - Costo Neto ({formatCLP(projectFin.costoNetoTotal)})
              {montoMermas > 0 ? ` - Mermas (${formatCLP(montoMermas)})` : ''}.
            </p>
          </div>
        </div>
      )}

      {/* Header & Bulk Actions Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-primary/10 text-primary border border-primary/20">
            <ClipboardList className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-foreground flex items-center gap-2">
              Borrador de Costos y Servicios
              <Badge variant="secondary" className="font-normal text-xs px-2 py-0.5">
                {topLevelItems.length} {topLevelItems.length === 1 ? 'ítem principal' : 'ítems principales'}
              </Badge>
            </h3>
            <p className="text-xs text-muted-foreground">
              Añada partidas manualmente o con asistencia IA. Apruebe cada línea para incorporarla al presupuesto oficial.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasRetailSales && selectedIds.length >= 2 && (
            <Button
              size="sm"
              onClick={handleConsolidateClick}
              disabled={!canEditDraft}
              className="h-8 text-xs gap-1.5 bg-blue-600 hover:bg-blue-700 text-white shadow-xs animate-in fade-in zoom-in"
            >
              <Combine className="h-3.5 w-3.5" />
              Consolidar {selectedIds.length} ítems
            </Button>
          )}

          {editableSuggestions.length > 0 && canEditDraft && (
            <>
              <div className="relative inline-block text-left" ref={viaticoMenuRef}>
                <Button
                  size="sm"
                  variant="outline"
                  aria-haspopup="menu"
                  aria-expanded={viaticoMenuOpen}
                  onClick={() => setViaticoMenuOpen(prev => !prev)}
                  className="h-8 text-xs text-blue-700 bg-blue-50 hover:bg-blue-100 border-blue-200 gap-1 font-semibold shadow-xs"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  Viático / Traslado
                  <ChevronDown className="h-3 w-3 ml-0.5 opacity-60" />
                </Button>
                {viaticoMenuOpen && (
                  <div
                    role="menu"
                    aria-label="Zonas de viático y traslado"
                    className="absolute right-0 mt-1 w-72 bg-popover text-popover-foreground border border-border rounded-lg shadow-xl z-50 py-1.5 text-xs animate-in fade-in-50 zoom-in-95"
                  >
                    <div className="px-3 py-1 font-semibold text-muted-foreground uppercase tracking-wider text-[10px] border-b border-border/50">
                      Calculadora de Traslados &amp; Viáticos
                    </div>
                    {GENERIC_VIATICO_ZONES.map((zone) => (
                      <button
                        key={zone.id}
                        type="button"
                        role="menuitem"
                        onClick={() => handleAddViatico(zone)}
                        className="w-full text-left px-3 py-2 hover:bg-muted/70 flex flex-col transition-colors border-b border-border/40 cursor-pointer"
                      >
                        <span className="font-semibold text-foreground">
                          {zone.title} ({formatCLP(zone.costo + zone.ganancia)} Neto)
                        </span>
                        <span className="text-[11px] text-muted-foreground">{zone.detail}</span>
                      </button>
                    ))}
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleAddCustomViatico}
                      className="w-full text-left px-3 py-2 hover:bg-primary/5 flex items-center justify-between transition-colors cursor-pointer text-primary font-semibold"
                    >
                      <span>+ Viático / Ciudad Personalizada...</span>
                    </button>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-1 border-r pr-2 border-border/60">
                <Button
                  size="icon"
                  variant="outline"
                  className="h-8 w-8 text-muted-foreground shadow-2xs"
                  disabled={undoStack.length === 0}
                  onClick={handleUndo}
                  title="Deshacer (Ctrl+Z)"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                </Button>
                <Button
                  size="icon"
                  variant="outline"
                  className="h-8 w-8 text-muted-foreground shadow-2xs"
                  disabled={redoStack.length === 0}
                  onClick={handleRedo}
                  title="Rehacer (Ctrl+Y)"
                >
                  <Redo2 className="h-3.5 w-3.5" />
                </Button>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={handleClearAll}
                className="h-8 text-xs text-muted-foreground hover:text-destructive hover:bg-destructive/10 border-border/80 gap-1"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Vaciar
              </Button>
              <Button
                size="sm"
                onClick={handleApproveAll}
                disabled={approvingAll}
                className="h-8 text-xs gap-1.5 bg-[#467366] hover:bg-[#3A6155] text-white shadow-xs"
              >
                {approvingAll ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCheck className="h-3.5 w-3.5" />}
                Aprobar Todos ({topLevelItems.length})
              </Button>
            </>
          )}
        </div>
      </div>

      {/* SIMULADOR Y OPTIMIZADOR DE MARGEN OBJETIVO */}
      {editableSuggestions.length > 0 && canViewMargins && canEditDraft && (
        <div className="glass-card rounded-xl p-3.5 space-y-2.5">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 rounded-lg bg-[#4A607A] text-white shadow-2xs">
                <TrendingUp className="h-4 w-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-foreground">
                    Optimizador de Margen del {terms.projectSingular}
                  </span>
                  <Badge variant="outline" className="text-[10px] font-bold bg-white/80 text-[#3B4F66] border-[#4A607A]/30">
                    Actual s/ Venta: {formatPercentage(margenFinal)}
                  </Badge>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Fije el markup/margen objetivo para este {terms.projectSingular.toLowerCase()} (Meta rubro {industry.shortName}: {industry.targetMarginPct}%).
                </p>
              </div>
            </div>

            {/* Controles de Margen */}
            <div className="flex flex-wrap items-center gap-1.5 w-full md:w-auto">
              <span className="text-[11px] font-semibold text-muted-foreground mr-1">Objetivo:</span>
              {[20, 25, 30, 35, 40, 50].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => setTargetEventMargin(pct)}
                  className={`px-2 py-0.5 text-xs font-semibold rounded-md transition-all ${
                    targetEventMargin === pct
                      ? 'bg-[#4A607A] text-white shadow-2xs scale-105'
                      : 'bg-white/80 hover:bg-white text-muted-foreground border border-slate-200'
                  }`}
                >
                  {pct}%
                </button>
              ))}
              <div className="flex items-center gap-1 ml-1 bg-white/80 border border-slate-200 rounded-md px-1.5 py-0.5">
                <ChileanNumberInput
                  decimals={1}
                  min={1}
                  max={500}
                  emptyWhenZero
                  value={targetEventMargin || 0}
                  onValueChange={(val) => setTargetEventMargin(Math.max(0, val ?? 0))}
                  onCommit={(val) => setTargetEventMargin(Math.max(1, Math.min(500, val ?? (industry.targetMarginPct || 35))))}
                  className="w-12 h-6 border-0 shadow-none px-0 text-center text-xs font-bold bg-transparent focus-visible:ring-0"
                  placeholder={String(industry.targetMarginPct || 35)}
                />
                <span className="text-[10px] font-bold text-muted-foreground">%</span>
              </div>

              <Button
                size="sm"
                variant="outline"
                onClick={() => handleApplyDirectMargin(targetEventMargin)}
                className="h-7 text-xs font-semibold gap-1 bg-white/85 hover:bg-white text-[#3B4F66] border-slate-200 ml-1 shadow-2xs"
                title="Aplica este markup directamente a todos los servicios de venta"
              >
                <span>Calcular Directo</span>
              </Button>

              {canUseAiFlag ? (
                <Button
                  size="sm"
                  onClick={handleOptimizeMarginsWithAi}
                  disabled={isOptimizingWithAi}
                  className="h-7 text-xs font-semibold gap-1 bg-[#467366] hover:bg-[#3A6155] text-white shadow-2xs"
                  title="La IA distribuye los márgenes estratégicamente según el rubro para alcanzar el objetivo"
                >
                  {isOptimizingWithAi ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  <span>Optimizar con IA</span>
                </Button>
              ) : isDemo ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => switchLocalDemoPlan('essential')}
                  title={`Disponible desde ${aiPlan.name}`}
                  className="h-7 text-xs font-semibold gap-1 border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                >
                  <Lock className="h-3 w-3 text-amber-700" />
                  <span>Probar IA ({aiPlan.name})</span>
                </Button>
              ) : (
                <Link href="/billing" title={`Disponible desde ${aiPlan.name}`}>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs font-semibold gap-1 border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                  >
                    <Lock className="h-3 w-3 text-amber-700" />
                    <span>IA ({aiPlan.name})</span>
                  </Button>
                </Link>
              )}
            </div>
          </div>

          {/* BANNER DE PREVISUALIZACIÓN Y ACEPTACIÓN */}
          {pendingSuggestions && (
            <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-2.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-in fade-in slide-in-from-top-1">
              <div className="flex items-start gap-2">
                <Sparkles className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
                <div className="text-xs">
                  <div className="font-bold text-emerald-950 dark:text-emerald-100">
                    Sugerencias de Margen Listas ({Object.keys(pendingSuggestions).length} servicios recalculados)
                  </div>
                  {strategyExplanation && (
                    <p className="text-[11px] text-emerald-800/90 dark:text-emerald-200/90 mt-0.5">
                      {strategyExplanation}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-end">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleRejectAllSuggestions}
                  className="h-7 text-xs text-muted-foreground hover:text-destructive hover:bg-destructive/10 border-border/80"
                >
                  <X className="h-3.5 w-3.5 mr-1" />
                  Descartar
                </Button>
                <Button
                  size="sm"
                  onClick={handleAcceptAllSuggestions}
                  disabled={loadingId === 'accepting-all-margins'}
                  className="h-7 text-xs font-bold gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs"
                >
                  {loadingId === 'accepting-all-margins' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckCheck className="h-3.5 w-3.5" />
                  )}
                  Aceptar y Aplicar Sugerencias
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Table Container */}
      <div className="border rounded-xl overflow-x-auto shadow-xs bg-card custom-scrollbar">
        <Table className="min-w-[1440px]">
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40 border-b-0 text-[11px]">
              <TableHead colSpan={5} className="text-center font-bold text-muted-foreground border-r">INFORMACIÓN DEL SERVICIO</TableHead>
              <TableHead colSpan={2} className="text-center font-bold text-red-700 bg-red-50/50 border-r">COSTOS (PAGOS PROVEEDOR)</TableHead>
              <TableHead colSpan={3} className="text-center font-bold text-emerald-700 bg-emerald-50/50 border-r">VENTA CLIENTE (COBROS)</TableHead>
              <TableHead colSpan={2} className="text-center font-bold text-muted-foreground">GESTIÓN</TableHead>
            </TableRow>
            <TableRow className="bg-muted/40 hover:bg-muted/40 text-[11px]">
              <TableHead className="w-[45px]"></TableHead>
              <TableHead className="min-w-[280px] text-xs font-bold uppercase tracking-wider">Servicio / Insumo</TableHead>
              <TableHead className="min-w-[200px] text-xs font-bold uppercase tracking-wider">Detalle</TableHead>
              <TableHead className="w-[85px] text-xs font-bold uppercase tracking-wider text-center">Tipo</TableHead>
              <TableHead className="w-[90px] text-xs font-bold uppercase tracking-wider text-center border-r">Cant.</TableHead>
              
              <TableHead className="w-[110px] text-xs font-bold uppercase tracking-wider bg-red-50/20 text-red-900/80">Costo Unit.</TableHead>
              <TableHead className="w-[115px] text-xs font-bold uppercase tracking-wider text-right bg-red-50/20 border-r text-red-900/80">Total Costos</TableHead>
              
              <TableHead className="w-[110px] text-xs font-bold uppercase tracking-wider bg-emerald-50/20 text-emerald-900/80">Ganancia Unit.</TableHead>
              <TableHead className="w-[120px] text-xs font-bold uppercase tracking-wider bg-emerald-50/20 text-emerald-900/80 text-center">Precio Venta</TableHead>
              <TableHead className="w-[125px] text-xs font-bold uppercase tracking-wider text-right bg-emerald-50/20 border-r text-emerald-900/80">Total Venta</TableHead>
              
              <TableHead className="w-[75px] text-xs font-bold uppercase tracking-wider text-center">Margen</TableHead>
              <TableHead className="w-[95px] text-center text-xs font-bold uppercase tracking-wider">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {/* Quick Manual Add Row */}
            <TableRow className="bg-primary/5 border-b-2 border-primary/20 hover:bg-primary/10 transition-colors">
              <TableCell className="w-[40px]"></TableCell>
              <TableCell className="p-2">
                <Input
                  placeholder="+ Nuevo servicio o gasto..."
                  value={manualItem.servicio}
                  onChange={(e) => handleInputChange('manual', 'servicio', e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && manualItem.servicio.trim()) {
                      e.preventDefault();
                      handleAddManualToDraft();
                    }
                  }}
                  className="h-8 text-sm w-full bg-background/90 font-medium"
                />
              </TableCell>
              <TableCell className="p-2">
                <Input
                  placeholder="Detalle o especificación..."
                  value={manualItem.detalle || ''}
                  onChange={(e) => handleInputChange('manual', 'detalle', e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && manualItem.servicio.trim()) {
                      e.preventDefault();
                      handleAddManualToDraft();
                    }
                  }}
                  className="h-8 text-sm w-full bg-background/90"
                />
              </TableCell>
              <TableCell className="p-2 align-middle text-center">
                <button
                  type="button"
                  onClick={() => handleInputChange('manual', 'es_insumo', !(manualItem.es_insumo ?? false))}
                  className={`text-[9px] px-1.5 py-0.5 rounded cursor-pointer border font-bold uppercase tracking-wider transition-colors ${
                    (manualItem.es_insumo ?? false)
                      ? 'bg-amber-100 text-amber-800 border-amber-200 hover:bg-amber-200'
                      : 'bg-indigo-100 text-indigo-800 border-indigo-200 hover:bg-indigo-200'
                  }`}
                  title="¿Es un insumo (solo costo) o un producto de venta (con ganancia)?"
                >
                  {(manualItem.es_insumo ?? false) ? 'INSUMO' : 'VENTA'}
                </button>
              </TableCell>
              <TableCell className="p-2 border-r">
                <ChileanNumberInput
                  decimals={0}
                  min={1}
                  emptyWhenZero
                  value={manualItem.cantidad || null}
                  onValueChange={(val) => handleInputChange('manual', 'cantidad', val ?? 0)}
                  onFocus={() => handleFocus('manual')}
                  onCommit={(val) => handleCommitField('manual', 'cantidad', val)}
                  className="h-8 text-sm w-full text-center px-1 bg-background/90"
                />
              </TableCell>
              
              {/* EGRESOS MANUAL */}
              <TableCell className="p-2 bg-red-50/30">
                <div className="flex flex-col gap-1 w-full">
                  <ChileanNumberInput
                    decimals={0}
                    min={0}
                    emptyWhenZero
                    placeholder="0"
                    value={manualItem.costo || 0}
                    onValueChange={(val) => handleInputChange("manual", "costo", val ?? 0)}
                    onFocus={() => handleFocus("manual")}
                    onCommit={(val) => handleCommitField("manual", "costo", val)}
                    className="h-8 text-sm w-full px-2 bg-background/90"
                  />
                  <div className="flex items-center gap-1 w-full">
                    <button
                      type="button"
                      onClick={() => handleInputChange("manual", "tipo_doc_costo", manualItem.tipo_doc_costo === "boleta" ? "factura" : "boleta")}
                      className={`flex-1 text-[9px] px-1.5 py-0.5 rounded cursor-pointer border font-bold uppercase tracking-wider text-center transition-colors ${
                        manualItem.tipo_doc_costo === "boleta"
                          ? "bg-orange-100 text-orange-800 border-orange-200 hover:bg-orange-200 shadow-2xs"
                          : "bg-blue-100 text-blue-800 border-blue-200 hover:bg-blue-200 shadow-2xs"
                      }`}
                      title="Clic para alternar entre Factura y Boleta"
                    >
                      {manualItem.tipo_doc_costo || "factura"}
                    </button>
                  </div>
                </div>
              </TableCell>
              <TableCell className="p-2 align-top text-right font-bold text-red-700 bg-red-50/30 border-r">
                <ChileanNumberInput
                  decimals={0}
                  min={0}
                  emptyWhenZero
                  value={Math.round(manualItem.costo * (manualItem.cantidad || 1)) || 0}
                  onValueChange={(val) => handleInputChange("manual", "costo_total", val ?? 0)}
                  onFocus={() => handleFocus("manual")}
                  onCommit={(val) => handleCommitField("manual", "costo_total", val)}
                  className="h-8 text-sm w-full px-1 text-right font-bold text-red-700 bg-background/90"
                  placeholder="0"
                  title="Costo total (Modificar para recalcular el Costo Unitario)"
                />
              </TableCell>

              {/* INGRESOS MANUAL */}
              {(manualItem.es_insumo ?? false) ? (
                <TableCell colSpan={3} className="p-2 align-middle text-center bg-muted/30 border-r">
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-widest bg-muted/50 px-3 py-1 rounded">
                    Insumo Interno (Consolidado)
                  </span>
                </TableCell>
              ) : (
                <>
                  <TableCell className="p-2 align-top bg-emerald-50/30">
                    <div className="flex flex-col gap-1 w-full">
                      <ChileanNumberInput
                        decimals={0}
                        allowNegative
                        emptyWhenZero
                        placeholder="0"
                        value={manualItem.ganancia || 0}
                        onValueChange={(val) => handleInputChange("manual", "ganancia", val ?? 0)}
                        onFocus={() => handleFocus("manual")}
                        onCommit={(val) => handleCommitField("manual", "ganancia", val)}
                        className="h-8 text-sm w-full px-2 bg-background/90"
                        disabled={manualItem.sin_ganancia}
                      />
                      <button
                        type="button"
                        onClick={() => handleInputChange("manual", "sin_ganancia", !manualItem.sin_ganancia)}
                        className={`text-[9px] px-1 py-0.5 rounded cursor-pointer border font-semibold uppercase tracking-wider text-center w-full transition-colors ${manualItem.sin_ganancia ? "bg-zinc-100 text-zinc-500 border-zinc-200 hover:bg-zinc-200" : "bg-green-100 text-green-700 border-green-200 hover:bg-green-200"}`}
                      >
                        {manualItem.sin_ganancia ? "SIN GANANCIA" : "CON GANANCIA"}
                      </button>
                    </div>
                  </TableCell>
                  <TableCell className="p-2 align-top text-center bg-emerald-50/30">
                    <div className="flex flex-col items-center gap-1">
                      <ChileanNumberInput
                        decimals={0}
                        min={0}
                        emptyWhenZero
                        placeholder="0"
                        value={manualItem.valor_total || 0}
                        onValueChange={(val) => handleInputChange("manual", "valor_total", val ?? 0)}
                        onFocus={() => handleFocus("manual")}
                        onCommit={(val) => handleCommitField("manual", "valor_total", val)}
                        className="h-8 text-sm w-full px-2 font-semibold bg-background/90 border-emerald-200 focus:border-emerald-500"
                      />
                      <button
                        type="button"
                        onClick={() => handleInputChange("manual", "iva_incluido", !(manualItem.iva_incluido ?? true))}
                        className={`text-[8px] px-1 rounded font-bold uppercase transition-colors ${
                          (manualItem.iva_incluido ?? true)
                            ? "bg-blue-100 text-blue-800 border border-blue-200"
                            : "bg-zinc-100 text-zinc-500 border border-zinc-200"
                        }`}
                      >
                        {(manualItem.iva_incluido ?? true) ? "CON IVA" : "SIN IVA"}
                      </button>
                    </div>
                  </TableCell>
                  <TableCell className="p-2 align-top text-right font-bold text-emerald-700 bg-emerald-50/30 border-r">{formatCLP(manualItem.valor_total * manualItem.cantidad)}</TableCell>
                </>
              )}
              {/* RESUMEN Y ACCIONES MANUAL */}
              <TableCell className="p-2 align-top text-center">
                {(manualItem.es_insumo ?? false) ? (
                  <span className="text-xs text-muted-foreground italic">—</span>
                ) : (
                  <div className="flex items-center justify-center gap-1">
                    <ChileanNumberInput
                      decimals={1}
                      min={0}
                      max={500}
                      step={1}
                      emptyWhenZero
                      placeholder="0"
                      value={manualItem.margen || 0}
                      onValueChange={(val) => handleInputChange('manual', 'margen', val ?? 0)}
                      onFocus={() => handleFocus('manual')}
                      onCommit={(val) => handleCommitField('manual', 'margen', val)}
                      className="h-8 w-16 text-center text-xs font-bold px-1 bg-background/90"
                      title="Margen neto sobre costo (%)"
                    />
                    <span className="text-[10px] text-muted-foreground font-semibold">%</span>
                  </div>
                )}
              </TableCell>
              <TableCell className="p-2 align-top text-center">
                <Button
                  size="sm"
                  className="h-8 w-full gap-1 text-xs shadow-xs"
                  onClick={handleAddManualToDraft}
                  disabled={!manualItem.servicio.trim()}
                  title="Añadir a la lista de borrador"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Añadir</span>
                </Button>
              </TableCell>
            </TableRow>

            {/* Empty State */}
            {editableSuggestions.length === 0 && (
              <TableRow>
                <TableCell colSpan={13} className="py-12 text-center text-muted-foreground">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <Sparkles className="h-8 w-8 text-muted-foreground/40" />
                    <p className="text-sm font-medium">El borrador está vacío</p>
                    <p className="text-xs text-muted-foreground max-w-md">
                      Utiliza los botones de IA arriba para generar sugerencias o escribe un ítem en la fila superior para añadirlo al borrador.
                    </p>
                  </div>
                </TableCell>
              </TableRow>
            )}

            {/* Draft Items List (Tree Rendering) */}
            {topLevelItems.map((item, index) => {
              const children = editableSuggestions.filter(s => s.parent_id === item.id);
              const isExpanded = expandedParents.includes(item.id!);
              
              return (
                <React.Fragment key={item.id}>
                  {renderRow(item, index, false)}
                  {isExpanded && children.map((child, childIdx) => (
                    renderRow(child, childIdx, true)
                  ))}
                </React.Fragment>
              );
            })}
          </TableBody>

          {editableSuggestions.length > 0 && canViewMargins && (
            <TableFooter>
              {/* Fila 1: Productos Facturables */}
              <TableRow className="bg-emerald-50/10 font-semibold border-b text-xs">
                <TableCell colSpan={5} className="font-bold text-right border-r text-emerald-900/80">(+) Total Productos Facturables:</TableCell>
                <TableCell className="bg-red-50/20"></TableCell>
                <TableCell className="bg-red-50/20 border-r text-right font-bold text-red-700">{formatCLP(totalesFacturables.costo)}</TableCell>
                
                <TableCell className="bg-emerald-50/20 text-emerald-900/80">{formatCLP(totalesFacturables.ganancia)}</TableCell>
                <TableCell className="bg-emerald-50/20"></TableCell>
                <TableCell className="bg-emerald-50/20 border-r text-right font-bold text-emerald-700">{formatCLP(totalesFacturables.valor_total)}</TableCell>
                
                <TableCell colSpan={2}></TableCell>
              </TableRow>
              
              {/* Fila 2: Insumos / Costos Operativos */}
              {totalesInsumos.costo > 0 && (
                <TableRow className="bg-red-50/10 font-semibold border-b text-xs">
                  <TableCell colSpan={5} className="font-bold text-right border-r text-red-900/80">(-) Total Insumos Internos:</TableCell>
                  <TableCell className="bg-red-50/20"></TableCell>
                  <TableCell className="bg-red-50/20 border-r text-right font-bold text-red-700">{formatCLP(totalesInsumos.costo)}</TableCell>
                  
                  <TableCell colSpan={3} className="bg-muted/20 border-r text-center text-xs text-muted-foreground italic">
                    Costos hundidos incluidos en recetas
                  </TableCell>
                  <TableCell colSpan={2}></TableCell>
                </TableRow>
              )}

              {/* Fila 3: Mermas sobre costo de insumos (persistida en BD) */}
              <TableRow className="bg-amber-50/20 font-semibold border-b text-xs">
                <TableCell colSpan={5} className="font-bold text-right border-r text-amber-900/80">
                  <div className="flex items-center justify-end gap-2">
                    <span>(-) Mermas / Reposición s/ Costo de Insumos:</span>
                    <div className="flex items-center">
                      <ChileanNumberInput
                        decimals={1}
                        min={0}
                        max={100}
                        emptyWhenZero
                        disabled={!canEditDraft}
                        value={mermas}
                        onValueChange={(val) => setMermas(Math.max(0, Math.min(100, val ?? 0)))}
                        onCommit={(val) => persistMermasPct(val ?? 0)}
                        className="h-7 w-16 text-xs px-1 text-center font-bold"
                        placeholder="0"
                      />
                      <span className="text-xs ml-1 text-amber-800">%</span>
                      {savingMermas && <Loader2 className="h-3 w-3 animate-spin ml-1 text-amber-700" />}
                    </div>
                  </div>
                </TableCell>
                <TableCell className="bg-red-50/20"></TableCell>
                <TableCell className="bg-red-50/20 border-r text-right text-[11px] text-muted-foreground">
                  Base: {formatCLP(baseMerma)}
                </TableCell>
                <TableCell colSpan={2} className="bg-amber-50/30 text-right text-amber-900 pr-3">
                  Monto Mermas: <span className="font-bold">-{formatCLP(montoMermas)}</span>
                </TableCell>
                <TableCell className="bg-amber-50/30 border-r"></TableCell>
                <TableCell colSpan={2}></TableCell>
              </TableRow>

              {/* Fila 4: Flujo Bruto Proyectado */}
              <TableRow className="bg-emerald-500/15 dark:bg-emerald-950/40 font-bold border-t-2 border-emerald-600/30 text-xs">
                <TableCell colSpan={5} className="text-right border-r uppercase tracking-wider text-emerald-900 dark:text-emerald-200">
                  <div className="flex items-center justify-end gap-1.5">
                    <Banknote className="h-4 w-4 text-emerald-600" />
                    <span>Flujo Bruto (Cobro Total - Costos Totales):</span>
                  </div>
                </TableCell>
                <TableCell className="bg-red-50/40"></TableCell>
                <TableCell className="bg-red-50/40 border-r text-right text-red-800 font-bold">
                  {formatCLP(costoTotalGlobal)}
                </TableCell>
                
                <TableCell colSpan={2} className="bg-emerald-50/60 dark:bg-emerald-950/60 text-right text-emerald-950 dark:text-emerald-100 pr-3">
                  Flujo Bruto: 
                  <span className={`ml-2 text-sm font-black ${cashInmediato >= 0 ? "text-emerald-700 dark:text-emerald-300" : "text-red-600"}`}>
                    {formatCLP(cashInmediato)}
                  </span>
                </TableCell>
                <TableCell className="bg-emerald-50/60 dark:bg-emerald-950/60 border-r text-right font-black text-emerald-800 dark:text-emerald-300 text-sm">
                  {formatCLP(totalVentaCliente)}
                </TableCell>
                
                <TableCell className="text-center font-black text-emerald-700 dark:text-emerald-300 text-xs border-r">
                  {formatPercentage(projectFin.markupCostoPct)}
                </TableCell>
                <TableCell colSpan={1}></TableCell>
              </TableRow>

              {/* Fila 5: Provisión IVA (F29 SII) */}
              <TableRow className="bg-amber-500/10 dark:bg-amber-950/30 font-medium border-t border-amber-300/40 text-[11px]">
                <TableCell colSpan={5} className="text-right border-r uppercase tracking-wider text-amber-900 dark:text-amber-200">
                  <div className="flex items-center justify-end gap-1.5">
                    <Receipt className="h-3.5 w-3.5 text-amber-600" />
                    <span>Reserva Tributaria IVA (F29 SII):</span>
                  </div>
                </TableCell>
                <TableCell colSpan={2} className="border-r text-center text-amber-800 dark:text-amber-300">
                  IVA Compras: <span className="font-bold">-{formatCLP(ivaCreditoTotal)}</span>
                </TableCell>
                <TableCell colSpan={2} className="text-right text-amber-900 dark:text-amber-200 pr-3">
                  IVA Ventas: <span className="font-semibold">{formatCLP(ivaDebitoTotal)}</span>
                  <span className="mx-1.5 font-bold">|</span>
                  {provisionIvaSII > 0 ? (
                    <>A Pagar: <span className="font-bold text-amber-700 dark:text-amber-300 ml-1">{formatCLP(provisionIvaSII)}</span></>
                  ) : (
                    <>A Favor: <span className="font-bold text-emerald-700 ml-1">{formatCLP(remanenteIvaFavor)}</span></>
                  )}
                </TableCell>
                <TableCell className="border-r text-right font-bold text-amber-800 dark:text-amber-300">
                  {provisionIvaSII > 0 ? `-${formatCLP(provisionIvaSII)}` : "$0"}
                </TableCell>
                <TableCell colSpan={1}></TableCell>
              </TableRow>

              {/* Fila 6: Gran Total / Utilidad Neta Real */}
              <TableRow className="bg-muted/80 font-bold border-t-2 border-black/20 text-xs">
                <TableCell colSpan={5} className="text-right border-r uppercase tracking-wider text-foreground">
                  <div className="flex items-center justify-end gap-1.5">
                    <TrendingUp className="h-4 w-4 text-blue-600" />
                    <span>Utilidad Neta Real (ex-IVA):</span>
                  </div>
                </TableCell>
                <TableCell className="bg-red-50/40"></TableCell>
                <TableCell className="bg-red-50/40 border-r text-right text-red-800 font-bold">{formatCLP(projectFin.costoNetoTotal)}</TableCell>
                
                <TableCell colSpan={2} className="bg-blue-50/50 dark:bg-blue-950/40 text-right text-blue-950 dark:text-blue-100 pr-3">
                  Utilidad Neta: 
                  <span className={`ml-2 text-sm font-black ${gananciaNetaLimpia >= 0 ? "text-blue-700 dark:text-blue-400" : "text-red-600"}`}>
                    {formatCLP(gananciaNetaLimpia)}
                  </span>
                </TableCell>
                <TableCell className="bg-blue-50/50 dark:bg-blue-950/40 border-r text-right font-black text-blue-800 dark:text-blue-300 text-sm">
                  {formatCLP(projectFin.facturacionNeta)} <span className="text-[10px] font-normal text-muted-foreground">Neto</span>
                </TableCell>
                
                <TableCell className="text-center font-black text-blue-700 dark:text-blue-300 text-xs border-r">{formatPercentage(margenFinal)}</TableCell>
                <TableCell colSpan={1}></TableCell>
              </TableRow>
            </TableFooter>
          )}
        </Table>
      </div>

      <ConsolidateDialog
        open={consolidateOpen}
        onOpenChange={(isOpen) => {
          setConsolidateOpen(isOpen);
          if (!isOpen) setConsolidationName('');
        }}
        selectedItems={editableSuggestions.filter(s => selectedIds.includes(s.id!))}
        initialName={consolidationName}
        defaultQuantity={baseQuantity}
        onConsolidate={handlePerformConsolidate}
      />

      <DistributeInsumoDialog
        open={distributeOpen}
        onOpenChange={setDistributeOpen}
        sourceItem={distributeItem}
        consolidatedItems={editableSuggestions.filter(item => !item.parent_id && (item.tipo_evento?.toLowerCase() === 'consolidado' || editableSuggestions.some(c => c.parent_id === item.id)))}
        onDistribute={handlePerformDistribute}
      />

      {/* Barra flotante para consolidación rápida y directa */}
      {selectedIds.length >= 2 && canEditDraft && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2 sm:gap-3 px-3 py-2.5 sm:px-4 sm:py-3 rounded-2xl bg-card/95 backdrop-blur-xl border border-primary/40 shadow-2xl shadow-black/30 animate-in slide-in-from-bottom-5 duration-300 ring-1 ring-primary/20">
          <div className="flex items-center gap-2 pl-1 pr-2 border-r border-border/60 shrink-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 font-bold text-xs shadow-2xs">
              {selectedIds.length}
            </div>
            <div className="hidden sm:block">
              <span className="text-xs font-bold text-foreground block leading-tight">Ítems elegidos</span>
              <span className="text-[10px] text-muted-foreground block leading-tight">Para consolidar</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Input
              type="text"
              placeholder={`Nombre partida consolidada (${terms.projectSingular})...`}
              value={consolidationName}
              onChange={(e) => setConsolidationName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleConsolidateClick();
                }
              }}
              className="h-9 w-44 sm:w-64 bg-background/90 text-xs sm:text-sm font-medium rounded-xl border-border/80 focus-visible:ring-primary/40 shadow-2xs"
              autoFocus
            />

            <Button
              type="button"
              size="sm"
              onClick={handleConsolidateClick}
              className="h-9 px-3.5 sm:px-4 text-xs sm:text-sm font-bold gap-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow-md shrink-0 transition-all hover:scale-[1.02] active:scale-[0.98]"
            >
              <Combine className="h-4 w-4" />
              <span>Consolidar</span>
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => {
                setSelectedIds([]);
                setConsolidationName('');
              }}
              className="h-9 w-9 text-muted-foreground hover:text-foreground hover:bg-muted/80 rounded-xl shrink-0"
              title="Deseleccionar todos"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {canUseAiFlag && canEditDraft ? (
        <FloatingDraftAssistant 
          draftItems={editableSuggestions} 
          onApplyActions={handleAssistantActions} 
        />
      ) : isDemo && canEditDraft ? (
        <DemoAiChatbotUpsell variant="draft" />
      ) : null}
    </div>
  );
}

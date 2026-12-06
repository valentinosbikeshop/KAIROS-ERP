'use client';

import React, { useState } from 'react';
import { EventItem } from '@/types';
import { formatCLP, formatPercentage, calculateFinancials, calculateGananciaFromTotal } from '@/lib/utils';
import {
  computeItemFinancials,
  computeProjectFinancials,
  formatMoney,
} from '@/lib/finance-core';
import { canUseModule, requiredPlanForModule } from '@/lib/plan-guards';
import { can } from '@/lib/rbac';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ChileanNumberInput } from '@/components/ui/chilean-number-input';
import { parseChileanNumberOrZero } from '@/lib/chilean-number';
import { Trash2, Loader2, FileUp, ExternalLink, ChevronDown, ChevronRight, Combine, Split, GitFork, X, Sparkles, GripVertical, Undo2, Banknote, Receipt, TrendingUp } from 'lucide-react';
import { useDragAutoScroll } from '@/hooks/use-drag-auto-scroll';
import { useWorkspaceConfig } from '@/hooks/use-workspace-config';
import { useUser } from '@/hooks/use-user';
import { ConsolidateDialog } from './consolidate-dialog';
import { DistributeInsumoDialog } from './distribute-insumo-dialog';
import type { QuoteCurrency, TaxRegime } from '@/types/database';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableFooter,
} from '@/components/ui/table';

interface EventItemsTableProps {
  items: EventItem[];
  onItemDeleted?: () => void;
  eventId: string;
  isCompleted?: boolean;
  hasRetailSales?: boolean;
  isDemo?: boolean;
  taxRegime?: TaxRegime;
  mermasPct?: number;
  baseQuantity?: number | null;
  currency?: QuoteCurrency;
  exchangeRate?: number;
}

export function EventItemsTable({
  items,
  onItemDeleted,
  eventId,
  isCompleted,
  hasRetailSales = false,
  isDemo = false,
  taxRegime,
  mermasPct = 0,
  baseQuantity,
  currency = 'CLP',
  exchangeRate = 1,
}: EventItemsTableProps) {
  const { entitlements, isDuoExempt, plans, organization, terms } = useWorkspaceConfig();
  const { profile } = useUser();
  const canConsolidate =
    isDuoExempt || canUseModule(entitlements, 'mod_consolidation_retail');
  const consolidationPlan = requiredPlanForModule('mod_consolidation_retail', plans);
  const canViewMargins = isDuoExempt || can(profile, 'view_costs_margins', entitlements);
  const effectiveCompleted = Boolean(isCompleted) || entitlements.isExpiredLock || !(isDuoExempt || can(profile, 'create_edit_quotes', entitlements));
  const activeTaxRegime = taxRegime || organization?.tax_regime || 'afecto_iva';
  const showForeign = currency !== 'CLP' && exchangeRate > 1;
  const fxRates = currency === 'UF' ? { uf: exchangeRate } : currency === 'USD' ? { usd: exchangeRate } : undefined;
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [returningId, setReturningId] = useState<string | null>(null);
  const [returningMultiple, setReturningMultiple] = useState(false);
  const [returningAll, setReturningAll] = useState(false);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [consolidationName, setConsolidationName] = useState('');
  const [expandedParents, setExpandedParents] = useState<string[]>([]);
  const [draggedItemId, setDraggedItemId] = useState<string | null>(null);
  const [dragOverTargetId, setDragOverTargetId] = useState<string | null>(null);
  const [consolidateOpen, setConsolidateOpen] = useState(false);
  const [distributeOpen, setDistributeOpen] = useState(false);
  const [distributeItem, setDistributeItem] = useState<EventItem | null>(null);
  const [localItems, setLocalItems] = useState<EventItem[]>(items);
  const supabase = createClient();

  useDragAutoScroll({ isDragging: !!draggedItemId });

  React.useEffect(() => {
    setLocalItems(items);
  }, [items]);

  const handleQuantityChange = (id: string, newQty: number | null) => {
    const qty = newQty === null ? 0 : Math.max(0, Math.round(newQty));
    setLocalItems(prev => {
      const target = prev.find(i => i.id === id);
      if (!target) return prev;

      // If parent item with children, recalculate unit cost dynamically!
      const children = prev.filter(s => s.parent_id === id);
      if (children.length > 0) {
        const totalChildrenCost = children.reduce((acc, c) => acc + (c.costo * c.cantidad), 0);
        const validQty = Math.max(1, qty);
        const newUnitCost = Math.round(totalChildrenCost / validQty);
        const fin = calculateFinancials(newUnitCost, target.ganancia, target.tipo_doc_costo || 'factura', target.iva_incluido ?? true, target.es_insumo ?? false);
        return prev.map(item => item.id === id ? {
          ...item,
          cantidad: qty,
          costo: newUnitCost,
          valor_neto: fin.valorNeto,
          iva: fin.ivaDebito,
          valor_total: fin.valorTotal,
          margen: fin.margen
        } : item);
      }

      return prev.map(item => item.id === id ? { ...item, cantidad: qty } : item);
    });
  };

  const handleQuantityCommit = async (id: string, committedQty: number | null) => {
    const item = localItems.find(i => i.id === id);
    if (!item) return;
    const safeQty = Math.max(1, Math.round(committedQty ?? item.cantidad ?? 1));
    let updatedItem = { ...item, cantidad: safeQty };
    const children = localItems.filter(s => s.parent_id === id);
    if (children.length > 0) {
      const totalChildrenCost = children.reduce((acc, c) => acc + (c.costo * c.cantidad), 0);
      const newUnitCost = Math.round(totalChildrenCost / safeQty);
      const fin = calculateFinancials(newUnitCost, item.ganancia, item.tipo_doc_costo || 'factura', item.iva_incluido ?? true, item.es_insumo ?? false);
      updatedItem = {
        ...updatedItem,
        costo: newUnitCost,
        valor_neto: fin.valorNeto,
        iva: fin.ivaDebito,
        valor_total: fin.valorTotal,
        margen: fin.margen,
      };
    }
    if (safeQty !== item.cantidad) {
      setLocalItems(prev => prev.map(i => (i.id === id ? updatedItem : i)));
    }
    try {
      const { error } = await (supabase.from('event_items') as any)
        .update({
          cantidad: updatedItem.cantidad,
          costo: updatedItem.costo,
          valor_neto: updatedItem.valor_neto,
          iva: updatedItem.iva,
          valor_total: updatedItem.valor_total,
          margen: updatedItem.margen
        })
        .eq('id', id);
      if (error) throw error;
      if (onItemDeleted) onItemDeleted(); // Refresh parent items to update FloatingFinancialAdvisor
    } catch (e) {
      console.error('Error updating quantity:', e);
    }
  };

  const handleReturnToDraft = async (id: string) => {
    setReturningId(id);
    try {
      const childrenIds = localItems.filter(s => s.parent_id === id).map(s => s.id);
      const idsToReturn = [id, ...childrenIds];

      const { error } = await (supabase.from('event_items') as any)
        .update({ approved: false })
        .in('id', idsToReturn);

      if (error) throw error;

      setSelectedIds(prev => prev.filter(selId => !idsToReturn.includes(selId)));
      if (onItemDeleted) onItemDeleted();
    } catch (error: any) {
      console.error('Error returning item to draft:', error);
      alert('Error al devolver el ítem a borradores: ' + (error.message || 'Error desconocido'));
    } finally {
      setReturningId(null);
    }
  };

  const handleReturnSelectedToDraft = async () => {
    if (selectedIds.length === 0) return;
    const confirm = window.confirm(`¿Devolver ${selectedIds.length} ítem(s) seleccionados al borrador de costos?`);
    if (!confirm) return;

    setReturningMultiple(true);
    try {
      const allIdsToReturn: string[] = [...selectedIds];
      selectedIds.forEach(selId => {
        const children = localItems.filter(s => s.parent_id === selId).map(s => s.id);
        children.forEach(cId => {
          if (!allIdsToReturn.includes(cId)) {
            allIdsToReturn.push(cId);
          }
        });
      });

      const { error } = await (supabase.from('event_items') as any)
        .update({ approved: false })
        .in('id', allIdsToReturn);

      if (error) throw error;

      setSelectedIds([]);
      if (onItemDeleted) onItemDeleted();
    } catch (error: any) {
      console.error('Error returning selected items to draft:', error);
      alert('Error al devolver ítems seleccionados a borradores: ' + (error.message || 'Error desconocido'));
    } finally {
      setReturningMultiple(false);
    }
  };

  const handleReturnAllToDraft = async () => {
    if (localItems.length === 0) return;
    const confirm = window.confirm('¿Estás seguro de que deseas devolver TODOS los ítems del presupuesto oficial al borrador de costos?');
    if (!confirm) return;

    setReturningAll(true);
    try {
      const allIds = localItems.map(item => item.id);
      const { error } = await (supabase.from('event_items') as any)
        .update({ approved: false })
        .in('id', allIds);

      if (error) throw error;

      setSelectedIds([]);
      if (onItemDeleted) onItemDeleted();
    } catch (error: any) {
      console.error('Error returning all items to draft:', error);
      alert('Error al devolver todos los ítems a borradores: ' + (error.message || 'Error desconocido'));
    } finally {
      setReturningAll(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      const childrenIds = items.filter(s => s.parent_id === id).map(s => s.id);
      const idsToRemove = [id, ...childrenIds];
      
      const { error } = await (supabase.from('event_items') as any).delete().in('id', idsToRemove);
      if (error) throw error;
      
      setSelectedIds(prev => prev.filter(selId => !idsToRemove.includes(selId)));
      if (onItemDeleted) onItemDeleted();
    } catch (error) {
      console.error('Error deleting item:', error);
    } finally {
      setDeletingId(null);
    }
  };

  const handleOpenFactura = async (rawUrl: string) => {
    const trimmed = rawUrl.trim();
    if (trimmed.startsWith('storage://facturas/')) {
      const objectPath = trimmed.slice('storage://facturas/'.length);
      const { data, error } = await supabase.storage
        .from('facturas')
        .createSignedUrl(objectPath, 300);
      if (error || !data?.signedUrl) {
        alert('No se pudo generar el enlace temporal de la factura.');
        return;
      }
      window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    if (/^https:\/\//i.test(trimmed)) {
      window.open(trimmed, '_blank', 'noopener,noreferrer');
    }
  };

  const handleFileUpload = async (id: string, file: File) => {
    if (isDemo) {
      alert('En la Sesión de Prueba no se almacenan archivos adjuntos en la nube para mantener liviano el entorno. Puedes probar el lector IA de PDF/Excel/Imágenes en el Borrador de Costos.');
      return;
    }
    const maxBytes = 10 * 1024 * 1024;
    if (file.size > maxBytes) {
      alert('El archivo excede el límite máximo de 10 MB.');
      return;
    }
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    const allowedExt = new Set(['pdf', 'png', 'jpg', 'jpeg', 'webp']);
    const allowedMime = new Set([
      'application/pdf',
      'image/png',
      'image/jpeg',
      'image/webp',
    ]);
    if (!allowedExt.has(ext) || (file.type && !allowedMime.has(file.type.toLowerCase()))) {
      alert('Formato no permitido. Sube únicamente archivos PDF, PNG, JPG o WEBP.');
      return;
    }
    const orgId = organization?.id;
    if (!orgId) {
      alert('No se pudo verificar la organización activa para almacenar el archivo.');
      return;
    }
    setUploadingId(id);
    try {
      const filePath = `${orgId}/${eventId}/${id}-${Date.now()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from('facturas')
        .upload(filePath, file, { contentType: file.type || undefined, upsert: false });

      if (uploadError) throw uploadError;

      const { error: updateError } = await (supabase.from('event_items') as any)
        .update({ factura_url: `storage://facturas/${filePath}` })
        .eq('id', id)
        .eq('event_id', eventId);

      if (updateError) throw updateError;
      
      if (onItemDeleted) onItemDeleted(); 
    } catch (error) {
      console.error('Error uploading file:', error);
      alert('No se pudo subir la factura al almacenamiento privado. Inténtalo nuevamente.');
    } finally {
      setUploadingId(null);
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

  const handleDropItem = async (draggedId: string, targetId: string) => {
    if (draggedId === targetId) return;
    if (!canConsolidate) {
      alert(`La consolidación por arrastre requiere el Plan ${consolidationPlan.name} o el módulo Consolidación & Retail.`);
      return;
    }

    const draggedItem = localItems.find(s => s.id === draggedId);
    const targetItem = localItems.find(s => s.id === targetId);
    if (!draggedItem || !targetItem) return;

    if (draggedItem.tipo_evento?.toLowerCase() === 'consolidado') {
      alert("No se pueden arrastrar productos consolidados dentro de otros.");
      return;
    }

    const isTargetConsolidated = targetItem.tipo_evento?.toLowerCase() === 'consolidado' || localItems.some(c => c.parent_id === targetId);

    if (isTargetConsolidated) {
      if (draggedItem.parent_id === targetId) return;

      try {
        const { error } = await (supabase.from('event_items') as any)
          .update({ parent_id: targetId, es_insumo: true })
          .eq('id', draggedId);

        if (error) throw error;

        // Recalculate parent's unit cost dynamically
        const targetSiblings = localItems.filter(s => s.parent_id === targetId && s.id !== draggedId);
        const newTotalChildrenCost = targetSiblings.reduce((acc, c) => acc + (c.costo * c.cantidad), 0) + (draggedItem.costo * draggedItem.cantidad);
        const targetQty = Math.max(1, targetItem.cantidad || 1);
        const newTargetUnitCost = Math.round(newTotalChildrenCost / targetQty);

        let targetGanancia = targetItem.ganancia;
        let targetFinancials;
        if (targetItem.valor_total && targetItem.valor_total > 0) {
          const fin = calculateGananciaFromTotal(newTargetUnitCost, targetItem.valor_total, targetItem.tipo_doc_costo || 'factura', targetItem.iva_incluido ?? true, false);
          targetGanancia = fin.ganancia;
          targetFinancials = fin;
        } else {
          targetFinancials = calculateFinancials(newTargetUnitCost, targetItem.ganancia, targetItem.tipo_doc_costo || 'factura', targetItem.iva_incluido ?? true, false);
        }

        await (supabase.from('event_items') as any).update({
          costo: newTargetUnitCost,
          ganancia: targetGanancia,
          valor_neto: targetFinancials.valorNeto,
          iva: targetFinancials.ivaDebito,
          valor_total: targetFinancials.valorTotal,
          margen: targetFinancials.margen,
        }).eq('id', targetId);

        // If dragged item had an old parent, update old parent too
        if (draggedItem.parent_id) {
          const oldParentId = draggedItem.parent_id;
          const oldParent = localItems.find(s => s.id === oldParentId);
          if (oldParent) {
            const oldSiblings = localItems.filter(s => s.parent_id === oldParentId && s.id !== draggedId);
            const oldCost = oldSiblings.reduce((acc, c) => acc + (c.costo * c.cantidad), 0);
            const oldQty = Math.max(1, oldParent.cantidad || 1);
            const oldUnitCost = Math.round(oldCost / oldQty);
            const oldFin = calculateFinancials(oldUnitCost, oldParent.ganancia, oldParent.tipo_doc_costo || 'factura', oldParent.iva_incluido ?? true, false);
            await (supabase.from('event_items') as any).update({
              costo: oldUnitCost,
              valor_neto: oldFin.valorNeto,
              iva: oldFin.ivaDebito,
              valor_total: oldFin.valorTotal,
              margen: oldFin.margen,
            }).eq('id', oldParentId);
          }
        }

        if (onItemDeleted) onItemDeleted();
      } catch (err: any) {
        console.error('Error dropping item:', err);
        alert('Error al consolidar ítem: ' + err.message);
      }
    } else {
      // Target is regular: select both items and open consolidation dialog
      setSelectedIds([draggedId, targetId]);
      setConsolidateOpen(true);
    }
  };

  const handleOpenDistribute = (item: EventItem) => {
    if (!canConsolidate) {
      alert(`El prorrateo de insumos requiere el Plan ${consolidationPlan.name} o el módulo Consolidación & Retail.`);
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
      // 1. Process assignments to consolidated parents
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
          approved: true,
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
        const parent = localItems.find(p => p.id === parentId);
        if (parent) {
          const existingChildren = localItems.filter(c => c.parent_id === parentId);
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
          approved: true,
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

      if (onItemDeleted) onItemDeleted();
    } catch (err: any) {
      console.error('Error distributing item:', err);
      alert('Error al derivar el insumo: ' + err.message);
    }
  };

  const handleSplitItem = async (item: EventItem) => {
    if (!item.cantidad || item.cantidad <= 1) return;
    const promptVal = window.prompt(
      `¿Cuántas unidades deseas separar de "${item.servicio}" (disponibles: ${item.cantidad})?\nSe creará una nueva fila con la misma factura vinculada.`,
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
        approved: true,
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

      if (onItemDeleted) onItemDeleted();
    } catch (err: any) {
      console.error('Error splitting item:', err);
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
    const selectedItems = localItems.filter(s => selectedIds.includes(s.id!));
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
    if (unitPrice && unitPrice > 0) {
      const fin = calculateGananciaFromTotal(realUnitCost, unitPrice, 'factura', true, false);
      gananciaCalculada = fin.ganancia;
      financials = fin;
    } else {
      financials = calculateFinancials(realUnitCost, 0, 'factura', true, false);
      gananciaCalculada = 0;
    }

    const parentItem = {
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
      iva_incluido: true,
      es_insumo: false,
      approved: true,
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
            approved: true,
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
      if (onItemDeleted) onItemDeleted(); // Refresh items
    } catch (e: any) {
      console.error("Error consolidating items", e);
      if (e?.message?.includes("parent_id") || e?.code === "PGRST204") {
        alert("La estructura de base de datos no está sincronizada para consolidación. Contacta al administrador del sistema.");
      } else {
        alert(`Hubo un error al consolidar los ítems: ${e?.message || "Error desconocido"}`);
      }
      throw e;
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

  if (!localItems || localItems.length === 0) {
    return (
      <div className="p-8 text-center border rounded-md bg-muted/20">
        <p className="text-muted-foreground">
          No hay ítems aprobados para este {terms.projectSingular.toLowerCase()}.
        </p>
      </div>
    );
  }

  const topLevelItems = localItems.filter(item => !item.parent_id);

  const facturables = topLevelItems.filter(item => !item.es_insumo);
  const insumos = topLevelItems.filter(item => item.es_insumo);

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

  const projectFin = computeProjectFinancials(localItems, {
    taxRegime: activeTaxRegime,
    honorariosPolicy: organization?.honorarios_retention_policy || 'contractor',
    onlyApproved: true,
  });

  const costoInsumosParaMerma = localItems.reduce((sum, it) => {
    if (it.es_insumo || it.parent_id) {
      const f = computeItemFinancials(it, { taxRegime: activeTaxRegime });
      return sum + f.costoNeto;
    }
    return sum;
  }, 0);
  const baseMerma = costoInsumosParaMerma > 0 ? costoInsumosParaMerma : projectFin.costoNetoTotal;
  const montoMermas = mermasPct > 0 ? Math.round(baseMerma * (mermasPct / 100)) : 0;

  const costoTotalGlobal = projectFin.costoBrutoTotal;
  const totalVentaCliente = projectFin.facturacionBruta;
  const cashInmediato = totalVentaCliente - costoTotalGlobal;

  const ivaDebitoTotal = projectFin.ivaDebito;
  const ivaCreditoTotal = projectFin.ivaCredito;
  const provisionIvaSII = projectFin.ivaNetoF29;
  const remanenteIvaFavor = projectFin.remanenteIvaF29;

  const gananciaNetaLimpia = projectFin.utilidadNeta - montoMermas;
  const margenReal =
    projectFin.facturacionNeta > 0
      ? Math.round((gananciaNetaLimpia / projectFin.facturacionNeta) * 1000) / 10
      : 0;

  const renderRow = (item: EventItem, isChild: boolean = false) => {
    const isSelected = selectedIds.includes(item.id!);
    const hasChildren = localItems.some(s => s.parent_id === item.id);
    const isExpanded = expandedParents.includes(item.id!);

    const isTarget = dragOverTargetId === item.id;
    const isDragged = draggedItemId === item.id;
    const isConsolidated = hasChildren || item.tipo_evento?.toLowerCase() === 'consolidado';
    const rowFin = computeItemFinancials(item, { taxRegime: activeTaxRegime });

    return (
      <TableRow 
        key={item.id} 
        draggable={!isCompleted && !isChild}
        onDragStart={(e) => {
          if (isCompleted || isChild) return;
          setDraggedItemId(item.id!);
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData('text/plain', item.id!);
        }}
        onDragOver={(e) => {
          if (draggedItemId && draggedItemId !== item.id && !isChild) {
            e.preventDefault();
            e.dataTransfer.dropEffect = "move";
            if (dragOverTargetId !== item.id) {
              setDragOverTargetId(item.id!);
            }
          }
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) {
            if (dragOverTargetId === item.id) setDragOverTargetId(null);
          }
        }}
        onDragEnd={() => {
          setDraggedItemId(null);
          setDragOverTargetId(null);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setDragOverTargetId(null);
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
          isTarget
            ? isConsolidated
              ? 'ring-2 ring-indigo-500 bg-indigo-50/80 dark:bg-indigo-950/60 shadow-lg scale-[1.008] z-20 relative'
              : 'ring-2 ring-blue-500 bg-blue-50/80 dark:bg-blue-950/60 shadow-lg scale-[1.008] z-20 relative'
            : ''
        }`}
      >
        {!effectiveCompleted ? (
          <TableCell className="w-[50px] text-center p-2">
            {!isChild ? (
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
            ) : (
              <div className="flex items-center justify-center">
                <input 
                  type="checkbox" 
                  checked={isSelected} 
                  onChange={() => toggleSelect(item.id!)}
                  className="h-3.5 w-3.5 rounded border-gray-300 text-primary focus:ring-primary cursor-pointer"
                />
              </div>
            )}
          </TableCell>
        ) : (
          <TableCell className="w-[10px]"></TableCell>
        )}
        
        <TableCell className="font-medium p-2">
          <div className="flex items-center gap-2">
            {!isChild && hasChildren && (
              <button onClick={() => toggleExpand(item.id!)} className="p-0.5 hover:bg-muted rounded text-muted-foreground flex-shrink-0">
                {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
              </button>
            )}
            {!hasChildren && !isChild && <span className="w-5 flex-shrink-0" />}
            {isChild && <div className="w-4 h-px bg-border ml-2 mr-1 flex-shrink-0"></div>}
            
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={isChild ? 'text-muted-foreground font-normal text-sm' : 'text-sm'}>{item.servicio}</span>
              {isTarget && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-600 text-white shadow-xs inline-flex items-center gap-1 animate-pulse shrink-0">
                  <Combine className="h-3 w-3" />
                  {isConsolidated ? `Sumar a ${item.servicio}` : `Consolidar con ${item.servicio}`}
                </span>
              )}
              {item.source_item_id && (
                <span className="text-[10px] text-blue-700 bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded font-medium shrink-0" title="Fracción asignada desde una compra facturada">
                  De Compra Facturada
                </span>
              )}
              {!isChild && item.cantidad_original && item.cantidad_original > item.cantidad && (
                <span className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded font-medium shrink-0" title="Cantidad restante disponible tras asignaciones a recetas">
                  Quedan {item.cantidad} de {item.cantidad_original}
                </span>
              )}
            </div>
          </div>
        </TableCell>
        <TableCell className="text-muted-foreground text-xs p-2">{item.detalle}</TableCell>
        <TableCell className="text-xs p-2">{item.tipo_evento}</TableCell>
        <TableCell className="p-2 border-r">
          {effectiveCompleted ? (
            <span className="text-sm px-2">{item.cantidad}</span>
          ) : (
            <div className="flex items-center gap-1.5 justify-center">
              <div className="relative">
                <ChileanNumberInput
                  decimals={0}
                  min={1}
                  emptyWhenZero
                  value={item.cantidad || null}
                  onValueChange={(val) => handleQuantityChange(item.id!, val)}
                  onCommit={(val) => handleQuantityCommit(item.id!, val)}
                  className="h-8 w-16 text-center px-1 text-sm font-bold bg-background shadow-2xs"
                  title={hasChildren ? "Rendimiento / Unidades a la venta" : "Cantidad"}
                />
                {hasChildren && (
                  <span className="block text-[9px] text-primary/80 font-semibold text-center whitespace-nowrap mt-0.5">
                    A la venta
                  </span>
                )}
              </div>
              {!isChild && !hasChildren && (item.cantidad || 0) > 1 && !effectiveCompleted && (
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
          )}
        </TableCell>
        
        {/* EGRESOS (COSTOS) */}
        <TableCell className="p-2 bg-red-50/30">
          {canViewMargins ? (
            <div className="flex flex-col gap-0.5">
              <span className="text-sm font-medium">
                {formatCLP(item.costo)}
              </span>
              <div className="flex items-center gap-1">
                <span className={`text-[9px] px-1 py-0.2 rounded border font-bold uppercase tracking-wider text-center w-max ${item.tipo_doc_costo === "boleta" ? "bg-orange-100 text-orange-800 border-orange-200" : "bg-blue-100 text-blue-800 border-blue-200"}`}>
                  {item.tipo_doc_costo || "factura"}
                </span>
                {item.tipo_doc_costo === "factura" && (
                  <span className="text-[9px] text-muted-foreground">
                    (Neto {formatCLP(rowFin.costoNetoUnit)})
                  </span>
                )}
              </div>
            </div>
          ) : (
            <span className="text-xs text-muted-foreground italic">Restringido</span>
          )}
        </TableCell>
        <TableCell className={`p-2 text-right font-bold bg-red-50/30 border-r ${isChild ? "text-red-700/60" : "text-red-700"}`}>
          {canViewMargins ? formatCLP(item.costo * item.cantidad) : '—'}
        </TableCell>

        {/* INGRESOS (VENTA) */}
        {(item.es_insumo ?? false) ? (
          <TableCell colSpan={3} className="p-2 align-middle text-center bg-muted/30 border-r">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-widest bg-muted/50 px-3 py-1 rounded">
              Insumo Interno (Consolidado)
            </span>
          </TableCell>
        ) : (
          <>
            <TableCell className={`p-2 text-sm bg-emerald-50/30 ${isChild ? "text-emerald-900/60" : "text-emerald-900/80 font-medium"}`}>
              {canViewMargins ? formatCLP(item.ganancia) : '—'}
            </TableCell>
            <TableCell className="p-2 text-center bg-emerald-50/30">
              <div className="flex flex-col items-center">
                <span className="text-sm font-semibold text-emerald-900">
                  {formatCLP(rowFin.ventaTotalUnit)}
                </span>
                <span className={`text-[8px] px-1 rounded font-bold uppercase ${
                  rowFin.isPassthrough
                    ? "text-purple-700 bg-purple-50 border border-purple-200"
                    : !rowFin.isExemptSale
                    ? "text-blue-700 bg-blue-50 border border-blue-200"
                    : "text-zinc-600 bg-zinc-100 border border-zinc-200"
                }`}>
                  {rowFin.isPassthrough ? "Reemb. 0%" : !rowFin.isExemptSale ? "IVA inc." : "Exento"}
                </span>
              </div>
            </TableCell>
            <TableCell className={`p-2 text-right font-bold bg-emerald-50/30 border-r ${isChild ? "text-emerald-700/60" : "text-emerald-700"}`}>
              <div>{formatCLP(rowFin.ventaTotal)}</div>
              {showForeign && (
                <div className="text-[10px] font-normal text-muted-foreground">
                  {formatMoney(rowFin.ventaTotal, currency, fxRates)}
                </div>
              )}
            </TableCell>
          </>
        )}
        {/* RESUMEN */}
        <TableCell className={`p-2 text-center text-xs font-semibold ${isChild ? 'text-muted-foreground/60' : 'text-muted-foreground'}`}>
          {canViewMargins && !(item.es_insumo ?? false) ? formatPercentage(rowFin.margenVentaPct) : '—'}
        </TableCell>
        <TableCell className="p-2 text-center">
          {item.tipo_doc_costo === 'factura' && (
            item.factura_url &&
            (/^https:\/\//i.test(item.factura_url.trim()) ||
              item.factura_url.trim().startsWith('storage://facturas/')) ? (
              <button
                type="button"
                onClick={() => handleOpenFactura(item.factura_url!)}
                className="inline-flex items-center justify-center h-8 w-8 rounded-md hover:bg-muted text-blue-600 border border-blue-100 bg-blue-50"
                title={isChild ? "Ver Factura de la compra vinculada" : "Ver Factura"}
              >
                <ExternalLink className="h-4 w-4" />
              </button>
            ) : !isChild ? (
              <div>
                <input
                  type="file"
                  id={`file-${item.id}`}
                  className="hidden"
                  accept="image/*,.pdf"
                  onChange={(e) => {
                    if (e.target.files?.[0]) handleFileUpload(item.id, e.target.files[0]);
                  }}
                />
                <Button
                  size="icon"
                  variant="outline"
                  className="h-8 w-8 text-muted-foreground hover:text-primary border-dashed"
                  onClick={() => document.getElementById(`file-${item.id}`)?.click()}
                  disabled={uploadingId === item.id || effectiveCompleted}
                  title="Subir Factura"
                >
                  {uploadingId === item.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />}
                </Button>
              </div>
            ) : null
          )}
        </TableCell>
        {!effectiveCompleted && (
          <TableCell className="p-2 text-center">
            <div className="flex items-center justify-center gap-1">
              <Button
                size="icon"
                variant="ghost"
                className="h-8 w-8 text-amber-600 hover:text-amber-700 hover:bg-amber-50 dark:hover:bg-amber-950/30"
                onClick={() => handleReturnToDraft(item.id!)}
                disabled={returningId === item.id || deletingId === item.id}
                title={isChild ? "Devolver insumo a borradores" : "Devolver a borradores"}
              >
                {returningId === item.id ? (
                  <Loader2 className="h-4 w-4 animate-spin text-amber-600" />
                ) : (
                  <Undo2 className="h-4 w-4" />
                )}
              </Button>
              <Button
                size="icon"
                variant="ghost"
                className="h-8 w-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={() => handleDelete(item.id)}
                disabled={deletingId === item.id || returningId === item.id}
                title={isChild ? "Eliminar insumo" : "Eliminar ítem"}
              >
                {deletingId === item.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
              </Button>
            </div>
          </TableCell>
        )}
      </TableRow>
    );
  };

  const allSelectableIds = localItems.map(i => i.id!);
  const allSelected = allSelectableIds.length > 0 && allSelectableIds.every(id => selectedIds.includes(id));
  const someSelected = selectedIds.length > 0;

  const handleToggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(allSelectableIds);
    }
  };

  return (
    <div className="space-y-4">
      {/* Resumen Ejecutivo de Cash & Rentabilidad Real */}
      {canViewMargins && (
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="p-4 rounded-xl glass-card border-[#467366]/25">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#2E5248] uppercase tracking-wider flex items-center gap-1.5">
              <Banknote className="h-4 w-4 text-[#467366]" />
              Flujo Bruto Proyectado
            </span>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#467366]/15 text-[#2E5248]">
              Cash Inmediato
            </span>
          </div>
          <div className="text-2xl font-bold tabular-nums text-[#2E5248] mt-2">
            {formatCLP(cashInmediato)}
          </div>
          <p className="text-[11px] text-muted-foreground mt-1">
            Cobro c/IVA <span className="font-semibold text-foreground">({formatCLP(totalVentaCliente)})</span> menos costos brutos <span className="font-semibold text-foreground">({formatCLP(costoTotalGlobal)})</span>.
          </p>
        </div>

        <div className="p-4 rounded-xl glass-card border-amber-800/20">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-amber-900/90 uppercase tracking-wider flex items-center gap-1.5">
              <Receipt className="h-4 w-4 text-amber-800" />
              Reserva para el IVA (SII F29)
            </span>
            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${provisionIvaSII > 0 ? "bg-amber-900/10 text-amber-900" : "bg-[#467366]/15 text-[#2E5248]"}`}>
              {provisionIvaSII > 0 ? "A pagar el mes sig." : "Crédito a favor"}
            </span>
          </div>
          <div className={`text-2xl font-bold tabular-nums mt-2 ${provisionIvaSII > 0 ? "text-amber-900/90" : "text-[#2E5248]"}`}>
            {provisionIvaSII > 0 ? formatCLP(provisionIvaSII) : `${formatCLP(remanenteIvaFavor)} (a favor)`}
          </div>
          <p className="text-[11px] text-muted-foreground mt-1">
            {provisionIvaSII > 0
              ? `IVA Débito (${formatCLP(ivaDebitoTotal)}) menos IVA Crédito real (-${formatCLP(ivaCreditoTotal)}).`
              : `Crédito fiscal en compras (${formatCLP(ivaCreditoTotal)}) supera al IVA Débito (${formatCLP(ivaDebitoTotal)}).`}
          </p>
        </div>

        <div className="p-4 rounded-xl glass-card border-[#4A607A]/25">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#3B4F66] uppercase tracking-wider flex items-center gap-1.5">
              <TrendingUp className="h-4 w-4 text-[#4A607A]" />
              Utilidad Neta Real (ex-IVA)
            </span>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#4A607A]/12 text-[#3B4F66]">
              Margen s/ Venta: {formatPercentage(margenReal)}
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
      {!effectiveCompleted && (
        <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-muted/30 border rounded-lg">
          <div className="flex flex-wrap items-center gap-2">
            {someSelected ? (
              <>
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-primary/10 text-primary border border-primary/20">
                  {selectedIds.length} seleccionado(s)
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleReturnSelectedToDraft}
                  disabled={returningMultiple}
                  className="h-8 text-xs gap-1.5 border-amber-300 text-amber-800 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/30 dark:text-amber-300 dark:border-amber-700 font-medium shadow-xs"
                >
                  {returningMultiple ? <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-600" /> : <Undo2 className="h-3.5 w-3.5 text-amber-600" />}
                  Devolver selección a Borradores ({selectedIds.length})
                </Button>
                {hasRetailSales && selectedIds.length >= 2 && (
                  <Button
                    size="sm"
                    onClick={handleConsolidateClick}
                    className="h-8 text-xs gap-1.5 bg-blue-600 hover:bg-blue-700 text-white shadow-xs animate-in fade-in zoom-in"
                  >
                    <Combine className="h-3.5 w-3.5" />
                    Consolidar ({selectedIds.length})
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setSelectedIds([])}
                  className="h-8 text-xs text-muted-foreground hover:text-foreground"
                >
                  Deseleccionar
                </Button>
              </>
            ) : (
              <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                💡 Marca las casillas para devolver ítems seleccionados o usa el botón para devolver todo a borradores.
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <Button
              size="sm"
              variant="outline"
              onClick={handleReturnAllToDraft}
              disabled={returningAll || localItems.length === 0}
              className="h-8 text-xs gap-1.5 border-amber-300 text-amber-800 bg-amber-50/70 hover:bg-amber-100 dark:bg-amber-950/20 dark:text-amber-300 dark:border-amber-800 font-medium shadow-xs"
            >
              {returningAll ? <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-600" /> : <Undo2 className="h-3.5 w-3.5 text-amber-600" />}
              Devolver Todo a Borradores
            </Button>
          </div>
        </div>
      )}
      
      <div className="border rounded-md overflow-x-auto shadow-xs bg-card custom-scrollbar">
        <Table className="w-full">
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40 border-b-0 text-[11px]">
              <TableHead colSpan={5} className="text-center font-bold text-muted-foreground border-r">INFORMACIÓN DEL SERVICIO</TableHead>
              <TableHead colSpan={2} className="text-center font-bold text-red-700 bg-red-50/50 border-r">COSTOS (PAGOS PROVEEDOR)</TableHead>
              <TableHead colSpan={3} className="text-center font-bold text-emerald-700 bg-emerald-50/50 border-r">VENTA CLIENTE (COBROS)</TableHead>
              <TableHead colSpan={effectiveCompleted ? 2 : 3} className="text-center font-bold text-muted-foreground">GESTIÓN</TableHead>
            </TableRow>
            <TableRow className="bg-muted/40 hover:bg-muted/40 text-[11px]">
              <TableHead className="w-[45px] text-center p-2">
                {!effectiveCompleted && (
                  <input 
                    type="checkbox"
                    checked={allSelected}
                    onChange={handleToggleSelectAll}
                    className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary cursor-pointer"
                    title={allSelected ? "Deseleccionar todos" : "Seleccionar todos"}
                  />
                )}
              </TableHead>
              <TableHead className="min-w-[260px] text-xs font-bold uppercase tracking-wider">Servicio</TableHead>
              <TableHead className="min-w-[190px] text-xs font-bold uppercase tracking-wider">Detalle</TableHead>
              <TableHead className="w-[85px] text-xs font-bold uppercase tracking-wider text-center">Tipo</TableHead>
              <TableHead className="w-[90px] text-xs font-bold uppercase tracking-wider text-center border-r">Cant.</TableHead>
              
              <TableHead className="w-[110px] text-xs font-bold uppercase tracking-wider bg-red-50/20 text-red-900/80">Costo Unit.</TableHead>
              <TableHead className="w-[115px] text-xs font-bold uppercase tracking-wider text-right bg-red-50/20 border-r text-red-900/80">Total Costos</TableHead>
              
              <TableHead className="w-[110px] text-xs font-bold uppercase tracking-wider bg-emerald-50/20 text-emerald-900/80">Ganancia Unit.</TableHead>
              <TableHead className="w-[120px] text-xs font-bold uppercase tracking-wider bg-emerald-50/20 text-emerald-900/80 text-center">Precio Venta</TableHead>
              <TableHead className="w-[125px] text-xs font-bold uppercase tracking-wider text-right bg-emerald-50/20 border-r text-emerald-900/80">Total Venta</TableHead>
              
              <TableHead className="w-[75px] text-xs font-bold uppercase tracking-wider text-center">Margen</TableHead>
              <TableHead className="w-[80px] text-center text-xs font-bold uppercase tracking-wider">Factura</TableHead>
              {!effectiveCompleted && <TableHead className="w-[95px] text-center text-xs font-bold uppercase tracking-wider">Acciones</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {topLevelItems.map((item) => {
              const children = localItems.filter(s => s.parent_id === item.id);
              const isExpanded = expandedParents.includes(item.id!);
              
              return (
                <React.Fragment key={item.id}>
                  {renderRow(item, false)}
                  {isExpanded && children.map(child => renderRow(child, true))}
                </React.Fragment>
              );
            })}
          </TableBody>
          {canViewMargins && (
          <TableFooter>
            {/* Fila 1: Productos Facturables */}
            <TableRow className="bg-emerald-50/10 font-semibold border-b text-xs">
              <TableCell colSpan={5} className="font-bold text-right border-r text-emerald-900/80">(+) Total Partidas Facturables:</TableCell>
              <TableCell className="bg-red-50/20"></TableCell>
              <TableCell className="bg-red-50/20 border-r text-right text-red-700 font-bold">{formatCLP(totalesFacturables.costo)}</TableCell>
              
              <TableCell className="bg-emerald-50/20 text-emerald-900/80">{formatCLP(totalesFacturables.ganancia)}</TableCell>
              <TableCell className="bg-emerald-50/20"></TableCell>
              <TableCell className="bg-emerald-50/20 border-r text-right font-bold text-emerald-700">{formatCLP(totalVentaCliente)}</TableCell>
              
              <TableCell colSpan={effectiveCompleted ? 2 : 3}></TableCell>
            </TableRow>
            
            {/* Fila 2: Insumos / Costos Operativos */}
            {totalesInsumos.costo > 0 && (
              <TableRow className="bg-red-50/10 font-semibold border-b text-xs">
                <TableCell colSpan={5} className="font-bold text-right border-r text-red-900/80">(-) Total Insumos Internos:</TableCell>
                <TableCell className="bg-red-50/20"></TableCell>
                <TableCell className="bg-red-50/20 border-r text-right font-bold text-red-700">{formatCLP(totalesInsumos.costo)}</TableCell>
                
                <TableCell colSpan={3} className="bg-muted/20 border-r text-center text-xs text-muted-foreground italic">
                  Costos de insumos incluidos en consolidados
                </TableCell>
                <TableCell colSpan={effectiveCompleted ? 2 : 3}></TableCell>
              </TableRow>
            )}

            {/* Fila 2b: Mermas */}
            {montoMermas > 0 && (
              <TableRow className="bg-amber-50/20 font-semibold border-b text-xs">
                <TableCell colSpan={5} className="font-bold text-right border-r text-amber-900/80">
                  (-) Mermas / Imprevistos ({mermasPct}% s/ insumos):
                </TableCell>
                <TableCell colSpan={2} className="bg-red-50/20 border-r"></TableCell>
                <TableCell colSpan={3} className="bg-amber-50/30 border-r text-right text-amber-900 pr-3 font-bold">
                  -{formatCLP(montoMermas)}
                </TableCell>
                <TableCell colSpan={effectiveCompleted ? 2 : 3}></TableCell>
              </TableRow>
            )}

            {/* Fila 3: Cash en Mano Inmediato */}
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
                Flujo Bruto Proyectado: 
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
              <TableCell colSpan={effectiveCompleted ? 1 : 2}></TableCell>
            </TableRow>

            {/* Fila 4: Provisión IVA (F29 SII) */}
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
              <TableCell colSpan={effectiveCompleted ? 2 : 3}></TableCell>
            </TableRow>

            {/* Fila 5: Utilidad Neta Real */}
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
              
              <TableCell className="text-center font-black text-blue-700 dark:text-blue-300 text-xs border-r">{formatPercentage(margenReal)}</TableCell>
              <TableCell colSpan={effectiveCompleted ? 1 : 2}></TableCell>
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
        selectedItems={localItems.filter(s => selectedIds.includes(s.id!))}
        initialName={consolidationName}
        defaultQuantity={baseQuantity}
        onConsolidate={handlePerformConsolidate}
      />

      <DistributeInsumoDialog
        open={distributeOpen}
        onOpenChange={setDistributeOpen}
        sourceItem={distributeItem}
        consolidatedItems={localItems.filter(item => !item.parent_id && (item.tipo_evento?.toLowerCase() === 'consolidado' || localItems.some(c => c.parent_id === item.id)))}
        onDistribute={handlePerformDistribute}
      />

      {/* Barra flotante para consolidación rápida y directa */}
      {!effectiveCompleted && selectedIds.length >= 2 && (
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
    </div>
  );
}

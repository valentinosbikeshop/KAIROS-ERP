'use client';

import { useState } from 'react';
import { ClipboardCheck, Loader2, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useUser } from '@/hooks/use-user';
import { useWorkspaceConfig } from '@/hooks/use-workspace-config';
import { canRenderOrgLogo, drawOrgLogoInPdf } from '@/lib/pdf-logo';
import { brandingCapabilities, canUseModule, requiredPlanForModule } from '@/lib/plan-guards';
import { getBaseQuantityConfig } from '@/components/events/project-helpers';
import { switchLocalDemoPlan } from '@/lib/supabase/local-demo-client';
import { formatDateCL } from '@/lib/utils';
import type { Event, EventItem } from '@/types';

interface WorkOrderPdfButtonProps {
  event: Event;
  items: EventItem[];
  compact?: boolean;
}

export function WorkOrderPdfButton({
  event,
  items,
  compact = false,
}: WorkOrderPdfButtonProps) {
  const { organization } = useUser();
  const { entitlements, terms, industry, plans, isDuoExempt, isDemo } = useWorkspaceConfig();
  const [generating, setGenerating] = useState(false);

  const canUseWorkOrder = isDuoExempt || canUseModule(entitlements, 'mod_pdf_quotes');
  const requiredPlan = requiredPlanForModule('mod_pdf_quotes', plans);

  if (!canUseWorkOrder) {
    if (isDemo) {
      return (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => switchLocalDemoPlan('essential')}
          className="h-8 gap-1.5 text-xs"
          data-testid="work-order-pdf-locked-demo"
        >
          <Lock className="h-3.5 w-3.5 text-amber-600" />
          Orden Terreno ({requiredPlan.name})
        </Button>
      );
    }
    return null;
  }

  const handleDownloadWorkOrder = async () => {
    if (generating || items.length === 0) return;
    setGenerating(true);
    try {
      const { jsPDF } = await import('jspdf');
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 15;
      const contentWidth = pageWidth - margin * 2;

      const orgName = organization?.name || 'FIGURA ERP';
      const caps = brandingCapabilities(entitlements);
      const allowLogo = canRenderOrgLogo(entitlements, 'pdf');
      const hideFigura = caps.whiteLabel && Boolean(organization?.hide_figura_branding ?? true);
      const baseQtyCfg = getBaseQuantityConfig(industry.id);

      // Header band
      doc.setFillColor(15, 23, 42);
      doc.rect(0, 0, pageWidth, 34, 'F');

      let textStartX = margin;
      if (allowLogo && organization?.logo_url) {
        const drawn = await drawOrgLogoInPdf(doc, organization.logo_url, margin, 9, 26, 15);
        if (drawn.drawn) {
          textStartX = margin + drawn.widthMm + 5;
        }
      }

      doc.setTextColor(237, 224, 200);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      doc.text(orgName.toUpperCase(), textStartX, 15);

      doc.setTextColor(203, 213, 225);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.text(
        `ORDEN OPERATIVA DE EJECUCIÓN / TERRENO · SIN VALORES COMERCIALES`,
        textStartX,
        21
      );
      doc.setFontSize(7.5);
      doc.text(
        `Documento interno para equipo técnico, obra, cocina o montaje · ${industry.shortName}`,
        textStartX,
        26.5
      );

      // Metadata box
      let y = 42;
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(margin, y, contentWidth, 28, 2.5, 2.5, 'FD');

      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.text(`${terms.projectSingular}: ${event.name || 'Sin título'}`, margin + 4, y + 7);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(71, 85, 105);
      const col2X = margin + contentWidth * 0.55;
      doc.text(
        `${terms.clientLabel}: ${event.client_company || 'Por definir'}`,
        margin + 4,
        y + 14
      );
      doc.text(
        `Fecha Ejecución: ${event.event_date ? formatDateCL(event.event_date) : 'Por confirmar'}`,
        col2X,
        y + 14
      );
      doc.text(
        `${terms.locationLabel}: ${event.location || 'Por definir'}`,
        margin + 4,
        y + 20.5
      );
      if (event.base_quantity && event.base_quantity > 0) {
        doc.text(
          `${baseQtyCfg.label}: ${event.base_quantity} ${baseQtyCfg.unit}`,
          col2X,
          y + 20.5
        );
      }

      y += 34;

      if (event.description && event.description.trim()) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(30, 41, 59);
        doc.text('ALCANCE E INSTRUCCIONES GENERALES:', margin, y);
        y += 4.5;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(71, 85, 105);
        const scopeLines = doc.splitTextToSize(event.description.trim(), contentWidth);
        doc.text(scopeLines.slice(0, 4), margin, y);
        y += Math.min(scopeLines.length, 4) * 4 + 4;
      }

      // Table Header
      const drawTableHeader = (posY: number) => {
        doc.setFillColor(30, 41, 59);
        doc.rect(margin, posY, contentWidth, 8, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.8);
        doc.text('#', margin + 2.5, posY + 5.3);
        doc.text('CATEGORÍA', margin + 11, posY + 5.3);
        doc.text('PARTIDA / ESPECIFICACIÓN TÉCNICA (USO INTERNO)', margin + 46, posY + 5.3);
        doc.text('CANT.', pageWidth - margin - 24, posY + 5.3, { align: 'right' });
        doc.text('CHECK', pageWidth - margin - 3, posY + 5.3, { align: 'right' });
        return posY + 8;
      };

      y = drawTableHeader(y);

      const topItems = items.filter((i) => !i.parent_id);
      const childrenByParent = new Map<string, EventItem[]>();
      items.forEach((i) => {
        if (i.parent_id) {
          const arr = childrenByParent.get(i.parent_id) || [];
          arr.push(i);
          childrenByParent.set(i.parent_id, arr);
        }
      });

      const orderedRows: Array<{ item: EventItem; isChild: boolean; numLabel: string }> = [];
      topItems.forEach((parent, idx) => {
        const parentNum = String(idx + 1);
        orderedRows.push({ item: parent, isChild: false, numLabel: parentNum });
        const kids = childrenByParent.get(parent.id) || [];
        kids.forEach((kid, kIdx) => {
          orderedRows.push({ item: kid, isChild: true, numLabel: `${parentNum}.${kIdx + 1}` });
        });
      });

      orderedRows.forEach((row, rowIdx) => {
        const title = row.isChild ? `↳ ${row.item.servicio}` : row.item.servicio;
        const detail = (row.item.detalle || '').trim();
        const titleLines = doc.splitTextToSize(title, contentWidth - 78);
        const detailLines = detail ? doc.splitTextToSize(detail, contentWidth - 78) : [];
        const rowHeight = Math.max(
          8.5,
          titleLines.length * 3.8 + detailLines.slice(0, 2).length * 3.4 + 3.5
        );

        if (y + rowHeight > pageHeight - 36) {
          doc.addPage();
          y = 18;
          y = drawTableHeader(y);
        }

        if (rowIdx % 2 === 1) {
          doc.setFillColor(248, 250, 252);
          doc.rect(margin, y, contentWidth, rowHeight, 'F');
        }
        doc.setDrawColor(226, 232, 240);
        doc.line(margin, y + rowHeight, pageWidth - margin, y + rowHeight);

        doc.setFont('helvetica', row.isChild ? 'normal' : 'bold');
        doc.setFontSize(7.8);
        doc.setTextColor(row.isChild ? 100 : 15, row.isChild ? 116 : 23, row.isChild ? 139 : 42);
        doc.text(row.numLabel, margin + 2.5, y + 4.8);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(71, 85, 105);
        const catText = (row.item.tipo_evento || 'General').slice(0, 18);
        doc.text(catText, margin + 11, y + 4.8);

        doc.setFont('helvetica', row.isChild ? 'normal' : 'bold');
        doc.setFontSize(8);
        doc.setTextColor(15, 23, 42);
        doc.text(titleLines, margin + 46, y + 4.8);

        if (detailLines.length > 0) {
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7.2);
          doc.setTextColor(100, 116, 139);
          doc.text(
            detailLines.slice(0, 2),
            margin + 46,
            y + 4.8 + titleLines.length * 3.8
          );
        }

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(15, 23, 42);
        doc.text(String(row.item.cantidad || 1), pageWidth - margin - 24, y + 5, {
          align: 'right',
        });

        // Empty checkbox for field supervisor
        doc.setDrawColor(100, 116, 139);
        doc.rect(pageWidth - margin - 8.5, y + 2.2, 4, 4);

        y += rowHeight;
      });

      // Signature / Conformidad Terreno footer block
      if (y + 28 > pageHeight - 16) {
        doc.addPage();
        y = 24;
      } else {
        y += 10;
      }

      doc.setDrawColor(148, 163, 184);
      const sigWidth = (contentWidth - 16) / 2;
      doc.line(margin, y + 12, margin + sigWidth, y + 12);
      doc.line(margin + sigWidth + 16, y + 12, pageWidth - margin, y + 12);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(51, 65, 85);
      doc.text('RESPONSABLE DE OPERACIONES / TERRENO', margin, y + 16.5);
      doc.text('RECEPCIÓN CONFORME EN LUGAR / OBRA', margin + sigWidth + 16, y + 16.5);

      // Footer
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(148, 163, 184);
      const footerLeft = hideFigura
        ? `${orgName} · Orden Operativa Confidencial (Sin Valores Comerciales)`
        : `Emitido con FIGURA ERP · Orden Operativa Interna (Precios y márgenes ocultos)`;
      doc.text(footerLeft, margin, pageHeight - 8);

      const safeSlug = (event.name || 'proyecto')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 40);
      doc.save(`orden-operativa-${safeSlug || 'terreno'}.pdf`);
    } catch (err) {
      console.error('Error generando Orden Operativa PDF:', err);
    } finally {
      setGenerating(false);
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={generating || items.length === 0}
      onClick={handleDownloadWorkOrder}
      data-testid="work-order-pdf-btn"
      title="Descarga hoja técnica para jefe de obra, cocina, taller o montaje ocultando precios de venta y márgenes"
      className={compact ? 'h-8 gap-1.5 text-xs' : 'h-8 gap-1.5 text-xs border-slate-300 bg-white/90 hover:bg-slate-50'}
    >
      {generating ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : (
        <ClipboardCheck className="h-3.5 w-3.5 text-emerald-700" />
      )}
      <span>Orden Terreno (Sin Precios)</span>
    </Button>
  );
}

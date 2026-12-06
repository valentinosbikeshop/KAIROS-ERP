'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Crown,
  ExternalLink,
  FileCheck2,
  FileSpreadsheet,
  Landmark,
  Loader2,
  Mail,
  Plus,
  Receipt,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useWorkspaceConfig } from '@/hooks/use-workspace-config';
import { FIGURA_HQ_ORG_SLUG } from '@/lib/constants';
import {
  TAX_TREATMENT_LABELS,
  buildF29IcsCalendar,
  type SaasAiUsageEntry,
  type SaasAutomationLog,
  type SaasDteQueueItem,
  type SaasExpenseRecord,
  type SaasF29PeriodSummary,
  type SaasRecurringVendor,
  type SaasTaxTreatment,
} from '@/lib/saas-finance-engine';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatCLP, formatRutCL, validateRutCL } from '@/lib/utils';

type HqTab = 'resumen' | 'f29' | 'opex' | 'autonomia';

const HQ_TAB_META: Record<HqTab, { title: string; subtitle: string }> = {
  resumen: {
    title: 'Resumen Ejecutivo & Estado Societario',
    subtitle: 'Consolidación de MRR Khipu, OPEX Cloud/IA, EBITDA, Posición F29 y ruta de formalización FIGURA SpA.',
  },
  f29: {
    title: 'Declaración F29 & Cola DTE SII',
    subtitle: 'Liquidador mensual F29 (19% IVA + DTE 46 Cód. 39/520 + PPM 14D3), cierre SII y emisión de documentos.',
  },
  opex: {
    title: 'Egresos, Facturas OCR & Correo Entrante',
    subtitle: 'Buzón autónomo de invoices USD/CLP, recepción automática desde correo, suscripciones y libro de compras.',
  },
  autonomia: {
    title: 'Automatización, Integraciones & DNS',
    subtitle: 'Semáforo de producción, auditoría DNS SPF/DKIM/DMARC, sincronización manual y bitácora de cron.',
  },
};

const GOOGLE_APPS_SCRIPT_TEMPLATE = `function enviarFacturasAFiguraHQ() {
  const WEBHOOK_URL = 'WEBHOOK_URL_PLACEHOLDER';
  const SECRET = 'PEGA_TU_INBOUND_INVOICE_SECRET';
  const LABEL_NAME = 'FIGURA_PROCESADO';
  const label = GmailApp.getUserLabelByName(LABEL_NAME) || GmailApp.createLabel(LABEL_NAME);
  const query = '(subject:(invoice OR receipt OR factura OR boleta OR Vercel OR Supabase OR Google OR Resend OR Khipu)) -label:' + LABEL_NAME + ' newer_than:7d';
  const threads = GmailApp.search(query, 0, 15);
  for (const thread of threads) {
    for (const msg of thread.getMessages()) {
      const pdfs = msg.getAttachments({ includeInlineImages: false }).filter(a => /pdf|xml|png|jpe?g|webp/i.test(a.getName()));
      for (const att of pdfs) {
        const res = UrlFetchApp.fetch(WEBHOOK_URL, {
          method: 'post',
          headers: { 'x-inbound-secret': SECRET },
          payload: { file: att.copyBlob(), from: msg.getFrom(), subject: msg.getSubject() },
          muteHttpExceptions: true
        });
        if (res.getResponseCode() < 300) thread.addLabel(label);
      }
    }
  }
}`;

interface OverviewPayload {
  currentPeriodYm: string;
  prevPeriodYm: string;
  hqOrganization?: {
    id: string;
    name: string;
    legal_name: string;
    rut: string | null;
    contact_email: string;
  } | null;
  fx: { usdClp: number; ufClp: number; date: string; source: string };
  currentF29: SaasF29PeriodSummary;
  previousF29: SaasF29PeriodSummary | null;
  f29Ledger: SaasF29PeriodSummary[];
  vendors: SaasRecurringVendor[];
  expenses: SaasExpenseRecord[];
  aiUsage: SaasAiUsageEntry[];
  dteQueue: SaasDteQueueItem[];
  automationLogs: SaasAutomationLog[];
  tenantsSummary: Array<{
    id: string;
    name: string;
    slug: string;
    is_demo: boolean;
    is_exempt: boolean;
    is_active: boolean;
    subscription_tier: string;
    subscription_status: string;
    current_period_end: string | null;
    users_count: number;
    ai_calls: number;
    ai_cost_usd: number;
    ai_cost_clp: number;
  }>;
  stats: {
    paidClientsCount: number;
    totalTenants: number;
    totalAiCalls: number;
    totalAiCostUsd: number;
    totalAiCostClp: number;
  };
  readiness: {
    supabase: boolean;
    gemini: boolean;
    khipuApi: boolean;
    khipuWebhook: boolean;
    cronSecret: boolean;
    resendAlerts: boolean;
    resendWebhook?: boolean;
    inboundInvoiceWebhook: boolean;
    dteApiWebhook: boolean;
    usingDatabaseTables: boolean;
  };
}

function SaasHqPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get('tab');
  const activeTab: HqTab =
    tabParam === 'f29' || tabParam === 'sii'
      ? 'f29'
      : tabParam === 'opex'
      ? 'opex'
      : tabParam === 'autonomia'
      ? 'autonomia'
      : 'resumen';

  const navigateTab = useCallback(
    (tab: HqTab) => {
      router.replace(tab === 'resumen' ? '/saas-hq' : `/saas-hq?tab=${tab}`);
    },
    [router]
  );

  const { isSuperAdmin, loading: userLoading } = useWorkspaceConfig();
  const [data, setData] = useState<OverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedPeriod, setSelectedPeriod] = useState<string>('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showEmailConnect, setShowEmailConnect] = useState(false);
  const [spaRutDraft, setSpaRutDraft] = useState('');
  const [spaLegalNameDraft, setSpaLegalNameDraft] = useState('');
  const [dnsReport, setDnsReport] = useState<{
    domain: string | null;
    scorePct: number;
    readyForProduction: boolean;
    checks: Record<string, { ok: boolean; status: string; host: string; detail: string }>;
  } | null>(null);

  const handleCheckEmailDns = async () => {
    setBusyAction('check-dns');
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/saas-hq/email-dns-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'No se pudo verificar el DNS.');
      setDnsReport(json);
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setBusyAction(null);
    }
  };

  // Manual expense form
  const [manualForm, setManualForm] = useState({
    provider_name: '',
    provider_rut_or_tax_id: '55.555.555-5',
    category: 'Infraestructura Cloud',
    tax_treatment: 'dte_46_cambio_sujeto' as SaasTaxTreatment,
    currency: 'USD' as 'USD' | 'CLP',
    amount_original: '',
    invoice_number: '',
  });

  // F29 payment & PPM form
  const [ppmDraft, setPpmDraft] = useState('1.0');
  const [f29FolioDraft, setF29FolioDraft] = useState('');
  const [dteFolioInputs, setDteFolioInputs] = useState<Record<string, string>>({});
  const [dragOver, setDragOver] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/saas-hq/overview', { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'No se pudo cargar FIGURA HQ.');
      }
      setData(json);
      setSelectedPeriod((prev) => prev || json.currentPeriodYm);
      if (json.hqOrganization) {
        setSpaRutDraft(json.hqOrganization.rut || '');
        setSpaLegalNameDraft(
          json.hqOrganization.legal_name || json.hqOrganization.name || 'FIGURA SpA'
        );
      }
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!userLoading && isSuperAdmin) {
      void loadOverview();
    } else if (!userLoading && !isSuperAdmin) {
      setLoading(false);
    }
  }, [userLoading, isSuperAdmin, loadOverview]);

  const activeF29 = useMemo(() => {
    if (!data) return null;
    return (
      data.f29Ledger.find((p) => p.periodYm === selectedPeriod) ||
      data.currentF29
    );
  }, [data, selectedPeriod]);

  useEffect(() => {
    if (activeF29) {
      setPpmDraft(String(activeF29.ppmRatePct));
      setF29FolioDraft(activeF29.f29Folio || '');
    }
  }, [activeF29]);

  const periodExpenses = useMemo(() => {
    if (!data || !activeF29) return [];
    return data.expenses.filter((e) => e.period_ym === activeF29.periodYm);
  }, [data, activeF29]);

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore
    }
  };

  const handleToggleVendor = async (vendor: SaasRecurringVendor) => {
    setBusyAction(`vendor-${vendor.id}`);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/saas-hq/expenses', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_vendor',
          id: vendor.id,
          is_active: !vendor.is_active,
        }),
      });
      if (!res.ok) throw new Error('No se pudo actualizar la suscripción.');
      await loadOverview();
      setFeedback({
        type: 'success',
        message: `${vendor.name} ${!vendor.is_active ? 'activada para devengo automático mensual' : 'pausada'}.`,
      });
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setBusyAction(null);
    }
  };

  const handleVendorUpdate = async (
    vendorId: string,
    patch: Partial<Pick<SaasRecurringVendor, 'default_amount' | 'tax_treatment' | 'billing_day'>>
  ) => {
    setBusyAction(`vendor-edit-${vendorId}`);
    try {
      const res = await fetch('/api/admin/saas-hq/expenses', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'update_vendor', id: vendorId, ...patch }),
      });
      if (!res.ok) throw new Error('No se pudo actualizar el proveedor.');
      await loadOverview();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreateManualExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeF29) return;
    const amount = Number(manualForm.amount_original);
    if (!manualForm.provider_name.trim() || Number.isNaN(amount) || amount <= 0) {
      setFeedback({ type: 'error', message: 'Ingrese proveedor y monto válido mayor a 0.' });
      return;
    }

    setBusyAction('create-expense');
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/saas-hq/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          period_ym: activeF29.periodYm,
          provider_name: manualForm.provider_name.trim(),
          provider_rut_or_tax_id: manualForm.provider_rut_or_tax_id.trim() || '55.555.555-5',
          category: manualForm.category,
          tax_treatment: manualForm.tax_treatment,
          currency: manualForm.currency,
          amount_original: amount,
          invoice_number: manualForm.invoice_number.trim() || null,
          status: 'paid',
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Error registrando gasto.');
      setManualForm({
        provider_name: '',
        provider_rut_or_tax_id: '55.555.555-5',
        category: 'Infraestructura Cloud',
        tax_treatment: 'dte_46_cambio_sujeto',
        currency: 'USD',
        amount_original: '',
        invoice_number: '',
      });
      await loadOverview();
      setFeedback({ type: 'success', message: 'Gasto / factura contabilizada en FIGURA SpA.' });
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteExpense = async (id: string) => {
    if (!confirm('¿Eliminar este registro de gasto?')) return;
    setBusyAction(`del-${id}`);
    try {
      const res = await fetch(`/api/admin/saas-hq/expenses?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('No se pudo eliminar el gasto.');
      await loadOverview();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setBusyAction(null);
    }
  };

  const handleUploadOcrFile = async (file: File) => {
    setBusyAction('ocr-upload');
    setFeedback(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/admin/saas-hq/ocr-invoice', {
        method: 'POST',
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Error procesando OCR.');
      await loadOverview();
      setFeedback({
        type: 'success',
        message: `Factura "${json.expense?.provider_name}" (${json.expense?.currency} ${json.expense?.amount_original}) extraída y conciliada automáticamente.`,
      });
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveF29Action = async (markPaid: boolean) => {
    if (!activeF29) return;
    setBusyAction(markPaid ? 'f29-pay' : 'f29-ppm');
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/saas-hq/expenses', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_f29_meta',
          period_ym: activeF29.periodYm,
          ppm_rate_pct: Number(ppmDraft) || 0,
          ...(markPaid
            ? {
                status: 'paid',
                f29_folio: f29FolioDraft.trim() || `F29-${activeF29.periodYm}`,
                paid_amount_clp: activeF29.totalF29ToPayClp,
              }
            : {}),
        }),
      });
      if (!res.ok) throw new Error('No se pudo actualizar el período F29.');
      await loadOverview();
      setFeedback({
        type: 'success',
        message: markPaid
          ? `F29 ${activeF29.periodYm} marcado como PAGADO.`
          : `Tasa PPM del período ${activeF29.periodYm} actualizada.`,
      });
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setBusyAction(null);
    }
  };

  const handleMarkDteEmitted = async (dteId: string) => {
    const folio = (dteFolioInputs[dteId] || '').trim();
    if (!folio) {
      setFeedback({ type: 'error', message: 'Ingrese el N° de Folio SII antes de confirmar.' });
      return;
    }
    setBusyAction(`dte-${dteId}`);
    try {
      const res = await fetch('/api/admin/saas-hq/expenses', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'mark_dte_emitted', id: dteId, sii_folio: folio }),
      });
      if (!res.ok) throw new Error('Error actualizando DTE.');
      await loadOverview();
      setFeedback({ type: 'success', message: `DTE folio #${folio} marcado como emitido en SII.` });
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setBusyAction(null);
    }
  };

  const handleRunAutonomousSync = async (sendTestF29Email: boolean) => {
    setBusyAction(sendTestF29Email ? 'sync-email' : 'sync-cron');
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/saas-hq/expenses', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'run_autonomous_sync', sendTestF29Email }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Error ejecutando sincronización.');
      await loadOverview();
      setFeedback({
        type: 'success',
        message: sendTestF29Email
          ? `Sincronización OK (${json.accrued} devengo(s)). Alerta F29: ${json.emailResult?.status === 'sent' ? 'correo real enviado' : 'registrado en bitácora (falta RESEND_API_KEY)'}.`
          : `Sincronización autónoma completada: ${json.accrued} suscripción(es) devengada(s).`,
      });
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setBusyAction(null);
    }
  };

  const handleDownloadIcs = () => {
    if (!activeF29) return;
    const ics = buildF29IcsCalendar(activeF29);
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `FIGURA-F29-${activeF29.periodYm}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportAccountingExcel = async () => {
    if (!data || !activeF29) return;
    const { downloadWorkbookXlsx } = await import('@/lib/spreadsheet-io');

    const f29Rows = data.f29Ledger.map((p) => ({
      Periodo: p.periodYm,
      'Ventas Brutas CLP': p.grossSalesClp,
      'Ventas Netas CLP': p.netSalesClp,
      'IVA Debito 19%': p.ivaDebitoClp,
      'IVA Credito DTE 33 CL': p.ivaCreditoNacionalClp,
      'IVA Credito DTE 46 (Cod 520)': p.ivaCreditoDte46Clp,
      'Remanente Mes Anterior': p.remanenteAnteriorClp,
      'IVA Cambio Sujeto DTE 46 (Cod 39)': p.ivaRetenidoCod39Clp,
      'PPM (%)': p.ppmRatePct,
      'PPM CLP': p.ppmClp,
      'Total F29 a Pagar SII': p.totalF29ToPayClp,
      'Remanente Siguiente Mes': p.remanenteSiguienteClp,
      'OPEX Neto Deducible F22': p.opexDeductibleNetClp,
      'Escudo Renta 14D3 (12.5%)': p.f22TaxShield125Clp,
      Estado: p.status,
      Folio: p.f29Folio || '',
    }));

    const expRows = data.expenses.map((e) => ({
      Periodo: e.period_ym,
      Proveedor: e.provider_name,
      'RUT / Tax ID': e.provider_rut_or_tax_id,
      Regimen_SII: TAX_TREATMENT_LABELS[e.tax_treatment],
      Moneda: e.currency,
      'Monto Original': e.amount_original,
      'TC USD Observado': e.fx_rate_clp,
      'Neto CLP': e.net_clp,
      'IVA Credito CLP': e.iva_credito_clp,
      'IVA Cod 39 DTE 46': e.iva_cambio_sujeto_cod39_clp,
      'Total CLP': e.total_clp,
      N_Doc: e.invoice_number || '',
      Estado: e.status,
      Origen: e.source,
    }));

    const dteRows = data.dteQueue.map((d) => ({
      Tipo_DTE: `DTE ${d.dte_type}`,
      Contraparte: d.counterparty_name,
      RUT: d.counterparty_rut,
      'Neto CLP': d.neto_clp,
      'IVA 19% CLP': d.iva_clp,
      'Total CLP': d.total_clp,
      Estado: d.status,
      'Folio SII': d.sii_folio || '',
    }));

    const clientRows = data.tenantsSummary
      .filter((t) => !t.is_demo && t.slug !== FIGURA_HQ_ORG_SLUG)
      .map((t) => ({
        Empresa: t.name,
        Slug: t.slug,
        Plan: t.subscription_tier,
        Estado: t.subscription_status,
        Exento: t.is_exempt ? 'Sí' : 'No',
        Usuarios: t.users_count,
        'Llamadas IA': t.ai_calls,
        'Costo IA USD': t.ai_cost_usd,
        'Costo IA CLP': t.ai_cost_clp,
      }));

    await downloadWorkbookXlsx(`FIGURA-SpA-Contabilidad-${activeF29.periodYm}.xlsx`, [
      { name: 'Resumen_F29_SII', rows: f29Rows },
      { name: 'Libro_Compras_OPEX', rows: expRows },
      { name: 'Cola_DTE_SII', rows: dteRows },
      { name: 'Clientes_MRR', rows: clientRows },
    ]);
  };

  const handleSaveSpaIdentity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data?.hqOrganization?.id) {
      setFeedback({ type: 'error', message: 'No se encontró el registro matriz FIGURA SpA.' });
      return;
    }
    const trimmedLegal = spaLegalNameDraft.trim();
    if (!trimmedLegal) {
      setFeedback({ type: 'error', message: 'Ingrese la Razón Social de FIGURA SpA.' });
      return;
    }
    if (!validateRutCL(spaRutDraft)) {
      setFeedback({ type: 'error', message: 'Ingrese un RUT chileno válido (ej: 77.123.456-7).' });
      return;
    }
    setBusyAction('save-spa-identity');
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/companies', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: data.hqOrganization.id,
          rut: formatRutCL(spaRutDraft),
          legal_name: trimmedLegal,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'No se pudo actualizar el RUT / Razón Social.');
      await loadOverview();
      setFeedback({
        type: 'success',
        message: `Identidad tributaria actualizada: ${trimmedLegal} (${formatRutCL(spaRutDraft)}).`,
      });
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setBusyAction(null);
    }
  };

  if (userLoading || loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">Cargando Centro Financiero FIGURA SpA...</p>
      </div>
    );
  }

  if (!userLoading && !isSuperAdmin) {
    return (
      <div className="p-6 max-w-2xl mx-auto">
        <Card className="border-destructive/30">
          <CardContent className="p-8 text-center space-y-2">
            <ShieldCheck className="h-8 w-8 text-destructive mx-auto" />
            <h2 className="text-lg font-semibold">Acceso Exclusivo Super Admin</h2>
            <p className="text-sm text-muted-foreground">
              Este Centro Financiero pertenece únicamente a la administración de FIGURA SpA.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!data || !activeF29) {
    return (
      <div className="p-6 max-w-2xl mx-auto">
        <Card className="border-amber-500/40 bg-amber-500/5">
          <CardContent className="p-8 text-center space-y-4">
            <AlertTriangle className="h-8 w-8 text-amber-600 mx-auto" />
            <div className="space-y-1">
              <h2 className="text-lg font-semibold">Error al cargar Centro Financiero FIGURA SpA</h2>
              <p className="text-sm text-muted-foreground">
                {feedback?.message || 'No se pudo cargar el Centro Financiero FIGURA SpA.'}
              </p>
            </div>
            <Button type="button" onClick={() => void loadOverview()} className="gap-2">
              <RefreshCw className="h-4 w-4" />
              Reintentar
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const readyChecks = [
    data.readiness.supabase,
    data.readiness.gemini,
    data.readiness.khipuApi,
    data.readiness.khipuWebhook,
    data.readiness.cronSecret,
    data.readiness.resendAlerts,
    data.readiness.inboundInvoiceWebhook,
  ];
  const readyScore = Math.round((readyChecks.filter(Boolean).length / readyChecks.length) * 100);
  const pendingDtes = data.dteQueue.filter((d) => d.status === 'pending_sii');
  const leakageAlerts = periodExpenses.filter((e) => e.tax_treatment === 'invoice_sin_rut_alerta');
  const hasValidSpaRut = Boolean(data.hqOrganization?.rut && validateRutCL(data.hqOrganization.rut));
  const activeMeta = HQ_TAB_META[activeTab];
  const inboundWebhookUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/api/webhooks/inbound-invoice`
      : '/api/webhooks/inbound-invoice';
  const appsScriptSnippet = GOOGLE_APPS_SCRIPT_TEMPLATE.replace(
    'WEBHOOK_URL_PLACEHOLDER',
    inboundWebhookUrl
  );

  const spaChecklist = [
    {
      step: '1',
      title: 'Constitución SpA & RUT SII',
      detail: hasValidSpaRut
        ? `RUT verificado: ${formatRutCL(data.hqOrganization!.rut!)} · ${data.hqOrganization?.legal_name || 'FIGURA SpA'}.`
        : 'Escritura en Tu Empresa en un Día (o notaría) + obtención de RUT definitivo FIGURA SpA.',
      done: hasValidSpaRut,
    },
    {
      step: '2',
      title: 'Inicio de Actividades 1ª Cat. Afecta a IVA',
      detail: 'Giro SaaS / Desarrollo de Software (620100 / 631100) bajo Régimen Pro-Pyme 14D3 (12,5%).',
      done: hasValidSpaRut,
    },
    {
      step: '3',
      title: 'Registro Tax ID en Vercel / Supabase / Google',
      detail: 'Ingresar RUT FIGURA SpA en Billing para facturar 0% IVA extranjero y emitir DTE 46.',
      done: hasValidSpaRut && leakageAlerts.length === 0,
    },
    {
      step: '4',
      title: 'Khipu + Emisión DTE 33/39 Automática',
      detail: 'Cobros recurrentes CLP con webhook Khipu y timbraje SII automático vía SimpleAPI/Haulmer.',
      done: data.readiness.khipuApi && data.readiness.dteApiWebhook,
    },
  ];

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-7xl mx-auto">
      {/* Executive Header */}
      <div className="rounded-2xl bg-[#0B0E15] text-[#EEF1F6] border border-[#D8C39E]/35 p-5 sm:p-6 shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant="outline" className="text-[11px] border-emerald-400/40 text-emerald-300">
                Régimen SpA Afecta a IVA (19% F29 + 14D3)
              </Badge>
              {hasValidSpaRut && (
                <Badge className="bg-[#D8C39E]/20 text-[#EDE0C8] border border-[#D8C39E]/40 text-[11px] font-mono">
                  RUT {formatRutCL(data.hqOrganization!.rut!)}
                </Badge>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              {activeMeta.title}
            </h1>
            <p className="text-xs sm:text-sm text-[#96A1B5]">{activeMeta.subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select
              aria-label="Seleccionar período tributario"
              value={activeF29.periodYm}
              onChange={(e) => setSelectedPeriod(e.target.value)}
              options={data.f29Ledger.map((p) => ({
                value: p.periodYm,
                label: `Período ${p.periodYm}`,
              }))}
              className="w-40 h-9 bg-[#141925] border-[#D8C39E]/35 text-white text-xs"
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleExportAccountingExcel}
              className="h-9 gap-1.5 bg-[#141925] border-[#D8C39E]/35 text-[#EDE0C8] hover:bg-[#1E2638]"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Excel Contable SII (.xlsx)
            </Button>
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm flex items-center justify-between ${
            feedback.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700'
              : 'bg-destructive/10 border-destructive/30 text-destructive'
          }`}
        >
          <span>{feedback.message}</span>
          <button type="button" onClick={() => setFeedback(null)} className="text-xs underline">
            Cerrar
          </button>
        </div>
      )}

      {/* Leakage Warning if any foreign invoice still charges 19% VAT without RUT */}
      {leakageAlerts.length > 0 && (
        <div className="rounded-xl border border-amber-400/50 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-950">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">
                Fuga de 19% IVA Digital detectada en {leakageAlerts.length} invoice(s) extranjero(s) ({formatCLP(activeF29.taxLeakageClp)} perdidos en el período)
              </p>
              <p className="text-amber-800 mt-0.5">
                Registre el RUT de FIGURA SpA en Tax Settings de Vercel/Supabase/Google para que facturen USD Neto (0% VAT) y use DTE 46 (Cambio de Sujeto) sin perder caja.
              </p>
            </div>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => navigateTab('opex')}
            className="border-amber-400 bg-white text-amber-950 shrink-0"
          >
            Corregir en Egresos &amp; Facturas
          </Button>
        </div>
      )}

      {/* VIEW 1: RESUMEN EJECUTIVO */}
      {activeTab === 'resumen' && (
        <div className="space-y-6">
          {/* 4 Executive KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="text-xs">Ingresos SaaS &amp; MRR ({activeF29.periodYm})</CardDescription>
                <CardTitle className="text-2xl font-bold tabular-nums">
                  {formatCLP(activeF29.grossSalesClp)}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground space-y-1">
                <div className="flex justify-between tabular-nums">
                  <span>Neto ex-IVA:</span>
                  <span className="font-medium text-foreground">{formatCLP(activeF29.netSalesClp)}</span>
                </div>
                <div className="flex justify-between tabular-nums">
                  <span>IVA Débito (19%):</span>
                  <span className="font-medium text-foreground">{formatCLP(activeF29.ivaDebitoClp)}</span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="text-xs">OPEX Cloud &amp; IA ({activeF29.periodYm})</CardDescription>
                <CardTitle className="text-2xl font-bold tabular-nums">
                  {formatCLP(activeF29.opexCashOutClp)}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground space-y-1">
                <div className="flex justify-between tabular-nums">
                  <span>Consumo Gemini ({data.stats.totalAiCalls} req):</span>
                  <span className="font-medium text-foreground">
                    US${data.stats.totalAiCostUsd.toFixed(3)} ({formatCLP(data.stats.totalAiCostClp)})
                  </span>
                </div>
                <div className="flex justify-between tabular-nums">
                  <span>Escudo Renta 14D3 (12,5%):</span>
                  <span className="font-semibold text-emerald-700">+{formatCLP(activeF29.f22TaxShield125Clp)}</span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="text-xs">EBITDA &amp; Caja Libre SpA</CardDescription>
                <CardTitle
                  className={`text-2xl font-bold tabular-nums ${
                    activeF29.ebitdaNetClp >= 0 ? 'text-emerald-700' : 'text-rose-600'
                  }`}
                >
                  {formatCLP(activeF29.ebitdaNetClp)}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground space-y-1">
                <div className="flex justify-between tabular-nums">
                  <span>Ahorro IVA Digital (DTE 46):</span>
                  <span className="font-semibold text-emerald-700">{formatCLP(activeF29.savedDigitalVatClp)}</span>
                </div>
                <div className="flex justify-between tabular-nums">
                  <span>Clientes Pagados Activos:</span>
                  <span className="font-medium text-foreground">{data.stats.paidClientsCount}</span>
                </div>
              </CardContent>
            </Card>

            <Card className="border-primary/30 bg-primary/[0.03]">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <CardDescription className="text-xs">Posición F29 SII (Vence {activeF29.dueDateDisplay})</CardDescription>
                  <Badge
                    className={
                      activeF29.status === 'paid'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-amber-500 text-slate-950 font-semibold'
                    }
                  >
                    {activeF29.status === 'paid' ? 'PAGADO' : 'POR DECLARAR'}
                  </Badge>
                </div>
                <CardTitle className="text-2xl font-bold tabular-nums">
                  {formatCLP(activeF29.totalF29ToPayClp)}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground space-y-1">
                <div className="flex justify-between tabular-nums">
                  <span>Remanente sig. mes:</span>
                  <span className="font-semibold text-emerald-700">{formatCLP(activeF29.remanenteSiguienteClp)}</span>
                </div>
                <div className="flex justify-between tabular-nums">
                  <span>DTEs por emitir:</span>
                  <span className="font-medium text-foreground">{pendingDtes.length} pendiente(s)</span>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Estado Societario & Ruta SII de FIGURA SpA */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-primary" />
                    Estado Societario &amp; Ruta SII de FIGURA SpA
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Hoja de ruta de formalización tributaria chilena (SpA Afecta a IVA + Régimen Pro-Pyme 14D3).
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => navigateTab('f29')}
                  className="text-xs gap-1.5"
                >
                  <Landmark className="h-3.5 w-3.5" />
                  Ir a Liquidador F29 &amp; DTE
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                {spaChecklist.map((item) => {
                  const isPrepStep = (item.step === '1' || item.step === '2') && !item.done;
                  return (
                    <div
                      key={item.step}
                      className={`rounded-xl border p-3.5 space-y-1.5 ${
                        item.done
                          ? 'border-emerald-500/30 bg-emerald-500/[0.04]'
                          : 'border-amber-500/35 bg-amber-500/[0.04]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono font-semibold text-muted-foreground">
                          Paso {item.step}
                        </span>
                        <Badge
                          className={
                            item.done
                              ? 'bg-emerald-600 text-white text-[10px]'
                              : 'bg-amber-500 text-slate-950 text-[10px]'
                          }
                        >
                          {item.done ? 'LISTO' : isPrepStep ? 'EN PREPARACIÓN' : 'PENDIENTE'}
                        </Badge>
                      </div>
                      <p className="text-xs font-semibold text-foreground">{item.title}</p>
                      <p className="text-[11px] text-muted-foreground leading-relaxed">{item.detail}</p>
                    </div>
                  );
                })}
              </div>

              {!hasValidSpaRut && data.hqOrganization && (
                <form
                  onSubmit={handleSaveSpaIdentity}
                  className="rounded-xl border border-amber-500/35 bg-amber-50/70 p-4 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <p className="text-xs font-semibold text-amber-950">
                      Completar RUT y Razón Social de FIGURA SpA para habilitar emisión SII
                    </p>
                    <span className="text-[11px] text-amber-800">
                      Se valida con dígito verificador chileno antes de guardar
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
                    <div className="space-y-1">
                      <Label className="text-xs text-amber-950">RUT FIGURA SpA</Label>
                      <Input
                        placeholder="77.123.456-7"
                        value={spaRutDraft}
                        onChange={(e) => setSpaRutDraft(e.target.value)}
                        className="h-9 bg-white text-xs font-mono"
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-amber-950">Razón Social</Label>
                      <Input
                        placeholder="FIGURA SpA"
                        value={spaLegalNameDraft}
                        onChange={(e) => setSpaLegalNameDraft(e.target.value)}
                        className="h-9 bg-white text-xs"
                        required
                      />
                    </div>
                    <Button
                      type="submit"
                      size="sm"
                      disabled={busyAction === 'save-spa-identity'}
                      className="h-9 gap-1.5 bg-[#0B0E15] text-[#EDE0C8] hover:bg-[#141925]"
                    >
                      {busyAction === 'save-spa-identity' ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                      Guardar Identidad SpA
                    </Button>
                  </div>
                </form>
              )}
            </CardContent>
          </Card>

          {/* Flujo Contable Reciente Summary Card */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base">
                    Flujo Contable Reciente ({activeF29.periodYm})
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Últimos egresos, facturas OPEX y documentos en cola SII del período activo.
                  </CardDescription>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => navigateTab('opex')}
                    className="text-xs gap-1.5"
                  >
                    <Receipt className="h-3.5 w-3.5" />
                    Egresos &amp; Buzón OCR
                    <ArrowRight className="h-3 w-3" />
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => navigateTab('f29')}
                    className="text-xs gap-1.5"
                  >
                    <Landmark className="h-3.5 w-3.5" />
                    Declaración F29 &amp; DTE
                    <ArrowRight className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded-xl border p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-foreground">
                    Últimos Gastos / Invoices ({periodExpenses.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => navigateTab('opex')}
                    className="text-[11px] font-medium text-primary hover:underline"
                  >
                    Ver Libro Completo
                  </button>
                </div>
                {periodExpenses.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-4 text-center">
                    Sin gastos contabilizados en {activeF29.periodYm}.
                  </p>
                ) : (
                  <div className="divide-y text-xs">
                    {periodExpenses.slice(0, 5).map((exp) => (
                      <div key={exp.id} className="py-2 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-medium truncate">{exp.provider_name}</p>
                          <p className="text-[10px] text-muted-foreground">
                            {exp.tax_treatment === 'dte_46_cambio_sujeto'
                              ? 'DTE 46'
                              : exp.tax_treatment === 'factura_afecta_cl'
                              ? 'DTE 33 CL'
                              : exp.tax_treatment === 'invoice_sin_rut_alerta'
                              ? '⚠ Fuga IVA'
                              : 'Exenta'}{' '}
                            · {exp.source}
                          </p>
                        </div>
                        <div className="text-right shrink-0 tabular-nums">
                          <p className="font-semibold">{formatCLP(exp.net_clp)}</p>
                          <p className="text-[10px] text-emerald-700">
                            +{formatCLP(exp.iva_credito_clp)} IVA Créd.
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-xl border p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-foreground">
                    Cola SII de Documentos ({data.dteQueue.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => navigateTab('f29')}
                    className="text-[11px] font-medium text-primary hover:underline"
                  >
                    Gestionar Timbraje
                  </button>
                </div>
                {data.dteQueue.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-4 text-center">
                    No hay documentos tributarios en cola SII.
                  </p>
                ) : (
                  <div className="divide-y text-xs">
                    {data.dteQueue.slice(0, 5).map((dte) => (
                      <div key={dte.id} className="py-2 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-medium truncate">{dte.counterparty_name}</p>
                          <p className="text-[10px] text-muted-foreground">
                            DTE {dte.dte_type} · {dte.counterparty_rut}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-semibold tabular-nums">{formatCLP(dte.total_clp)}</span>
                          <Badge
                            variant={dte.status === 'emitted' ? 'default' : 'outline'}
                            className="text-[10px]"
                          >
                            {dte.status === 'emitted' ? `#${dte.sii_folio}` : 'Pendiente'}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* VIEW 2: DECLARACIÓN F29 & DTE */}
      {activeTab === 'f29' && (
        <div className="space-y-6">
          {/* 1) Liquidador F29 Mensual + Cierre */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Card className="lg:col-span-2">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">
                      Detalle Declaración Mensual F29 · Período {activeF29.periodYm}
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Cálculo exacto SpA Afecta a IVA (19%) con Cambio de Sujeto DTE 46 (Línea 104 Cód. 39 + Crédito Cód. 520) y arrastre de Remanente.
                    </CardDescription>
                  </div>
                  <Button size="sm" variant="outline" onClick={handleDownloadIcs} className="gap-1.5 text-xs">
                    <CalendarPlus className="h-3.5 w-3.5" />
                    Recordatorio .ics (12/18/20)
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="rounded-xl border divide-y text-sm">
                  <div className="flex justify-between p-3">
                    <span>(+) IVA Débito Fiscal Ventas Khipu (19%)</span>
                    <span className="font-semibold tabular-nums">{formatCLP(activeF29.ivaDebitoClp)}</span>
                  </div>
                  <div className="flex justify-between p-3 text-emerald-700">
                    <span>(−) IVA Crédito Facturas Nacionales (DTE 33)</span>
                    <span className="font-semibold tabular-nums">-{formatCLP(activeF29.ivaCreditoNacionalClp)}</span>
                  </div>
                  <div className="flex justify-between p-3 text-emerald-700">
                    <span>(−) IVA Crédito Facturas de Compra Extranjeras (DTE 46 · Cód. 520)</span>
                    <span className="font-semibold tabular-nums">-{formatCLP(activeF29.ivaCreditoDte46Clp)}</span>
                  </div>
                  <div className="flex justify-between p-3 text-emerald-700">
                    <span>(−) Remanente Crédito Fiscal Mes Anterior</span>
                    <span className="font-semibold tabular-nums">-{formatCLP(activeF29.remanenteAnteriorClp)}</span>
                  </div>
                  <div className="flex justify-between p-3 bg-slate-50/70">
                    <span className="font-medium">(=) IVA Determinado por Ventas</span>
                    <span className="font-bold tabular-nums">{formatCLP(activeF29.impuestoDeterminadoIvaClp)}</span>
                  </div>
                  <div className="flex justify-between p-3">
                    <span>(+) IVA Retenido Cambio de Sujeto DTE 46 (Línea 104 · Cód. 39)</span>
                    <span className="font-semibold tabular-nums">{formatCLP(activeF29.ivaRetenidoCod39Clp)}</span>
                  </div>
                  <div className="flex justify-between p-3">
                    <span>(+) PPM Obligatorio Renta ({activeF29.ppmRatePct}% s/ Ventas Netas)</span>
                    <span className="font-semibold tabular-nums">{formatCLP(activeF29.ppmClp)}</span>
                  </div>
                  <div className="flex justify-between p-4 bg-[#0B0E15] text-[#EDE0C8] rounded-b-xl">
                    <span className="font-bold">TOTAL F29 A PAGAR EN SII.CL (Hasta {activeF29.dueDateDisplay})</span>
                    <span className="font-bold text-lg tabular-nums">{formatCLP(activeF29.totalF29ToPayClp)}</span>
                  </div>
                </div>

                {activeF29.remanenteSiguienteClp > 0 && (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                    <strong>Remanente a favor para el próximo mes:</strong>{' '}
                    <span className="font-bold tabular-nums">{formatCLP(activeF29.remanenteSiguienteClp)}</span>{' '}
                    (se descuenta automáticamente de su IVA Débito en futuras ventas).
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Cierre y Pago en SII</CardTitle>
                <CardDescription className="text-xs">
                  Ajuste su tasa PPM Pro-Pyme y registre el folio al pagar en sii.cl.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label className="text-xs">Tasa PPM Renta (%)</Label>
                  <div className="flex gap-2">
                    <Input
                      type="number"
                      step="0.05"
                      min="0"
                      max="25"
                      value={ppmDraft}
                      onChange={(e) => setPpmDraft(e.target.value)}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      disabled={busyAction === 'f29-ppm'}
                      onClick={() => handleSaveF29Action(false)}
                    >
                      Guardar
                    </Button>
                  </div>
                </div>

                <div className="space-y-1.5 pt-2 border-t">
                  <Label className="text-xs">Folio Declaración F29 Pagada</Label>
                  <Input
                    placeholder="Ej: 778912340"
                    value={f29FolioDraft}
                    onChange={(e) => setF29FolioDraft(e.target.value)}
                  />
                  <Button
                    type="button"
                    className="w-full gap-1.5"
                    disabled={busyAction === 'f29-pay'}
                    onClick={() => handleSaveF29Action(true)}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {activeF29.status === 'paid' ? 'Actualizar Folio Pagado' : 'Marcar F29 como Pagado'}
                  </Button>
                </div>

                <div className="rounded-xl border bg-slate-50/80 p-3 text-xs space-y-1.5">
                  <p className="font-semibold text-slate-900">Beneficio Tributario Invoices Extranjeros</p>
                  <p className="text-slate-600 leading-relaxed">
                    Al registrar el RUT de FIGURA SpA en Vercel, Supabase y Google Cloud, el proveedor cobra <strong>0% IVA</strong>. Usted emite una <strong>Factura de Compra DTE 46</strong> (RUT <code>55.555.555-5</code>): el IVA del Código 39 se compensa como Crédito Fiscal (Código 520) y además rebaja <strong>12,5% Pro-Pyme (14D3)</strong> en su Impuesto a la Renta F22.
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Histórico F29 / F22 14D3 */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Histórico F29 &amp; Escudo Renta F22 (14D3)</CardTitle>
              <CardDescription className="text-xs">
                Evolución mensual de ventas netas, OPEX deducible, F29 pagado/pendiente y arrastre de remanente.
              </CardDescription>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Período</TableHead>
                    <TableHead>Ventas Netas</TableHead>
                    <TableHead>OPEX Deducible</TableHead>
                    <TableHead>Escudo 14D3</TableHead>
                    <TableHead>Total F29</TableHead>
                    <TableHead>Remanente Sig.</TableHead>
                    <TableHead>Estado / Folio</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.f29Ledger.map((p) => (
                    <TableRow
                      key={p.periodYm}
                      className={p.periodYm === activeF29.periodYm ? 'bg-primary/[0.04]' : ''}
                    >
                      <TableCell className="font-mono text-xs font-semibold">{p.periodYm}</TableCell>
                      <TableCell className="text-xs tabular-nums">{formatCLP(p.netSalesClp)}</TableCell>
                      <TableCell className="text-xs tabular-nums">{formatCLP(p.opexDeductibleNetClp)}</TableCell>
                      <TableCell className="text-xs tabular-nums text-emerald-700 font-medium">
                        +{formatCLP(p.f22TaxShield125Clp)}
                      </TableCell>
                      <TableCell className="text-xs tabular-nums font-semibold">
                        {formatCLP(p.totalF29ToPayClp)}
                      </TableCell>
                      <TableCell className="text-xs tabular-nums text-emerald-700">
                        {formatCLP(p.remanenteSiguienteClp)}
                      </TableCell>
                      <TableCell>
                        <Badge
                          className={
                            p.status === 'paid'
                              ? 'bg-emerald-600 text-white text-[10px]'
                              : 'bg-amber-500 text-slate-950 text-[10px]'
                          }
                        >
                          {p.status === 'paid' ? `PAGADO${p.f29Folio ? ` #${p.f29Folio}` : ''}` : 'POR DECLARAR'}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* 2) Cola SII de Documentos Tributarios */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <FileCheck2 className="h-4 w-4 text-primary" />
                Cola SII de Documentos Tributarios (Ventas DTE 33/39 &amp; Compras Extranjeras DTE 46)
              </CardTitle>
              <CardDescription className="text-xs">
                Copie los montos listos para emitir en sii.cl o active <code>DTE_WEBHOOK_URL</code> para timbraje automático vía API.
              </CardDescription>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              {data.dteQueue.length === 0 ? (
                <p className="text-xs text-muted-foreground py-6 text-center">
                  No hay documentos pendientes en cola SII. Se crean automáticamente con cada pago Khipu o factura USD con DTE 46.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Tipo DTE</TableHead>
                      <TableHead>Contraparte &amp; RUT</TableHead>
                      <TableHead>Neto CLP</TableHead>
                      <TableHead>IVA 19%</TableHead>
                      <TableHead>Estado / Folio SII</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.dteQueue.map((dte) => (
                      <TableRow key={dte.id}>
                        <TableCell>
                          <Badge variant={dte.dte_type === 46 ? 'secondary' : 'default'} className="text-[11px]">
                            DTE {dte.dte_type}{' '}
                            {dte.dte_type === 46 ? '(Compra Ext.)' : dte.dte_type === 33 ? '(Factura)' : '(Boleta)'}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="font-medium text-xs">{dte.counterparty_name}</div>
                          <button
                            type="button"
                            onClick={() => handleCopy(dte.counterparty_rut, dte.id)}
                            className="inline-flex items-center gap-1 text-[11px] font-mono text-muted-foreground hover:text-foreground"
                          >
                            {dte.counterparty_rut}
                            {copiedId === dte.id ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                          </button>
                        </TableCell>
                        <TableCell className="text-xs tabular-nums">{formatCLP(dte.neto_clp)}</TableCell>
                        <TableCell className="text-xs tabular-nums font-medium">{formatCLP(dte.iva_clp)}</TableCell>
                        <TableCell>
                          {dte.status === 'emitted' ? (
                            <Badge className="bg-emerald-600 text-white text-[11px]">
                              Emitido #{dte.sii_folio}
                            </Badge>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <Input
                                placeholder="Folio SII"
                                value={dteFolioInputs[dte.id] || ''}
                                onChange={(e) =>
                                  setDteFolioInputs({ ...dteFolioInputs, [dte.id]: e.target.value })
                                }
                                className="w-24 h-7 text-xs"
                              />
                              <Button
                                size="sm"
                                className="h-7 text-xs"
                                disabled={busyAction === `dte-${dte.id}`}
                                onClick={() => handleMarkDteEmitted(dte.id)}
                              >
                                Emitido
                              </Button>
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* VIEW 3: EGRESOS, FACTURAS & CORREO */}
      {activeTab === 'opex' && (
        <div className="space-y-6">
          {/* Buzón Autónomo de Facturas + Conexión Correo */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Upload className="h-4 w-4 text-primary" />
                    Buzón Autónomo de Facturas (OCR Drag &amp; Drop USD/CLP)
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Arrastre cualquier invoice PDF, XML o imagen de Vercel, Supabase, Google, Khipu o SII. Gemini extrae el monto, detecta cobro indebido de IVA digital y concilia el período automáticamente.
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setShowEmailConnect((prev) => !prev)}
                  className="gap-1.5 text-xs"
                >
                  <Mail className="h-3.5 w-3.5 text-primary" />
                  Conectar Recepción Automática desde Correo (Gmail actual hoy / @figura.cl oficial después)
                  {showEmailConnect ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {showEmailConnect && (
                <div className="rounded-xl border border-primary/25 bg-slate-50/80 p-4 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <p className="font-semibold text-slate-900">
                        Recepción Automática de Invoices por Correo
                      </p>
                      <p className="text-slate-600">
                        Use Gmail hoy con Google Apps Script (cada 15 min) y luego conecte{' '}
                        <code className="font-mono bg-white px-1 py-0.5 rounded border">facturas@figura.cl</code>{' '}
                        vía Cloudflare Email Routing o Resend Inbound sin cambiar el endpoint.
                      </p>
                    </div>
                    <Badge
                      className={
                        data.readiness.inboundInvoiceWebhook
                          ? 'bg-emerald-600 text-white text-[10px]'
                          : 'bg-amber-500 text-slate-950 text-[10px]'
                      }
                    >
                      INBOUND_INVOICE_SECRET:{' '}
                      {data.readiness.inboundInvoiceWebhook ? 'CONFIGURADO' : 'PENDIENTE'}
                    </Badge>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                    <code className="flex-1 rounded-lg border bg-white px-3 py-2 font-mono text-[11px] truncate">
                      {inboundWebhookUrl}
                    </code>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void handleCopy(inboundWebhookUrl, 'webhook-url')}
                      className="gap-1.5 text-xs shrink-0"
                    >
                      {copiedId === 'webhook-url' ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      Copiar Webhook URL
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => void handleCopy(appsScriptSnippet, 'apps-script')}
                      className="gap-1.5 text-xs shrink-0"
                    >
                      {copiedId === 'apps-script' ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      Copiar Google Apps Script
                    </Button>
                  </div>

                  <div className="rounded-lg border bg-white p-3 space-y-1.5">
                    <p className="font-medium text-slate-800">
                      Pasos rápidos en <code className="font-mono">script.google.com</code> (Gmail actual):
                    </p>
                    <ol className="list-decimal list-inside space-y-0.5 text-[11px] text-slate-600">
                      <li>Pegue el script copiado y reemplace <code>PEGA_TU_INBOUND_INVOICE_SECRET</code> por su variable de entorno.</li>
                      <li>Agregue un Activador (Trigger) por tiempo cada 15 minutos sobre <code>enviarFacturasAFiguraHQ</code>.</li>
                      <li>Cada correo procesado queda etiquetado como <code>FIGURA_PROCESADO</code> para no duplicar gastos.</li>
                      <li>Cuando active <code>facturas@figura.cl</code>, apunte Cloudflare/Resend Inbound al mismo Webhook URL.</li>
                    </ol>
                  </div>
                </div>
              )}

              <label
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  const f = e.dataTransfer.files?.[0];
                  if (f) void handleUploadOcrFile(f);
                }}
                className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 cursor-pointer transition-colors ${
                  dragOver ? 'border-primary bg-primary/5' : 'border-slate-300 hover:border-primary/60'
                }`}
              >
                <input
                  type="file"
                  accept=".pdf,.xml,.png,.jpg,.jpeg,.webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleUploadOcrFile(f);
                  }}
                />
                {busyAction === 'ocr-upload' ? (
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <Loader2 className="h-5 w-5 animate-spin text-primary" />
                    Extrayendo datos tributarios con Gemini OCR...
                  </div>
                ) : (
                  <div className="text-center space-y-1">
                    <p className="text-sm font-medium">Suelte su PDF / XML / Imagen aquí o haga clic para subir</p>
                    <p className="text-xs text-muted-foreground">
                      Formatos soportados: .pdf, .xml, .png, .jpg, .webp
                    </p>
                  </div>
                )}
              </label>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Suscripciones Cloud &amp; Servicios Recurrentes</CardTitle>
              <CardDescription className="text-xs">
                Active cada suscripción con 1 clic cuando pase de plan gratuito a pagado en la vida real; el Cron mensual las devengará automáticamente al dólar observado del día.
              </CardDescription>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Proveedor</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead>Día Cobro</TableHead>
                    <TableHead>Monto Base</TableHead>
                    <TableHead>Tratamiento SII</TableHead>
                    <TableHead className="text-right">Panel</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.vendors.map((v) => (
                    <TableRow key={v.id}>
                      <TableCell>
                        <div className="font-medium text-sm">{v.name}</div>
                        <div className="text-[11px] text-muted-foreground max-w-xs">{v.tax_guide}</div>
                      </TableCell>
                      <TableCell>
                        <Button
                          type="button"
                          size="sm"
                          variant={v.is_active ? 'default' : 'outline'}
                          disabled={busyAction === `vendor-${v.id}`}
                          onClick={() => handleToggleVendor(v)}
                          className="h-7 text-xs"
                        >
                          {v.is_active ? 'Activa (Auto)' : 'Pausada (Free)'}
                        </Button>
                      </TableCell>
                      <TableCell className="tabular-nums text-xs">Día {v.billing_day}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-mono text-muted-foreground">{v.currency}</span>
                          <Input
                            type="number"
                            step="0.01"
                            defaultValue={v.default_amount}
                            onBlur={(e) => {
                              const nextVal = Number(e.target.value);
                              if (!Number.isNaN(nextVal) && nextVal !== v.default_amount) {
                                void handleVendorUpdate(v.id, { default_amount: nextVal });
                              }
                            }}
                            className="w-24 h-8 text-xs tabular-nums"
                          />
                        </div>
                      </TableCell>
                      <TableCell>
                        <Select
                          value={v.tax_treatment}
                          onChange={(e) =>
                            void handleVendorUpdate(v.id, {
                              tax_treatment: e.target.value as SaasTaxTreatment,
                            })
                          }
                          options={Object.entries(TAX_TREATMENT_LABELS).map(([k, label]) => ({
                            value: k,
                            label,
                          }))}
                          className="h-8 text-xs min-w-[240px]"
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        {v.billing_url && (
                          <a
                            href={v.billing_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                          >
                            Abrir <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-1.5">
                  <Plus className="h-4 w-4" />
                  Registrar Factura / Gasto Manual
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCreateManualExpense} className="space-y-3">
                  <div className="space-y-1">
                    <Label className="text-xs">Proveedor</Label>
                    <Input
                      placeholder="Ej: Vercel Pro / NIC.cl"
                      value={manualForm.provider_name}
                      onChange={(e) => setManualForm({ ...manualForm, provider_name: e.target.value })}
                      required
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label className="text-xs">Moneda</Label>
                      <Select
                        value={manualForm.currency}
                        onChange={(e) =>
                          setManualForm({ ...manualForm, currency: e.target.value as 'USD' | 'CLP' })
                        }
                        options={[
                          { value: 'USD', label: 'USD' },
                          { value: 'CLP', label: 'CLP' },
                        ]}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Monto</Label>
                      <Input
                        type="number"
                        step="0.01"
                        placeholder="20.00"
                        value={manualForm.amount_original}
                        onChange={(e) => setManualForm({ ...manualForm, amount_original: e.target.value })}
                        required
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Tratamiento Tributario SII</Label>
                    <Select
                      value={manualForm.tax_treatment}
                      onChange={(e) =>
                        setManualForm({
                          ...manualForm,
                          tax_treatment: e.target.value as SaasTaxTreatment,
                        })
                      }
                      options={Object.entries(TAX_TREATMENT_LABELS).map(([k, label]) => ({
                        value: k,
                        label,
                      }))}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label className="text-xs">RUT / Tax ID</Label>
                      <Input
                        value={manualForm.provider_rut_or_tax_id}
                        onChange={(e) =>
                          setManualForm({ ...manualForm, provider_rut_or_tax_id: e.target.value })
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">N° Invoice / Folio</Label>
                      <Input
                        placeholder="Opcional"
                        value={manualForm.invoice_number}
                        onChange={(e) =>
                          setManualForm({ ...manualForm, invoice_number: e.target.value })
                        }
                      />
                    </div>
                  </div>
                  <Button type="submit" className="w-full" disabled={busyAction === 'create-expense'}>
                    Contabilizar en {activeF29.periodYm}
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">
                  Libro de Compras y Gastos ({activeF29.periodYm})
                </CardTitle>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                {periodExpenses.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-6 text-center">
                    No hay gastos registrados en este período aún.
                  </p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Proveedor</TableHead>
                        <TableHead>Original</TableHead>
                        <TableHead>Neto CLP</TableHead>
                        <TableHead>IVA Créd.</TableHead>
                        <TableHead>Origen</TableHead>
                        <TableHead></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {periodExpenses.map((exp) => (
                        <TableRow key={exp.id}>
                          <TableCell>
                            <div className="font-medium text-xs">{exp.provider_name}</div>
                            <div className="text-[10px] text-muted-foreground">
                              {exp.tax_treatment === 'dte_46_cambio_sujeto'
                                ? 'DTE 46 (Cód.39/520)'
                                : exp.tax_treatment === 'factura_afecta_cl'
                                ? 'DTE 33 CL'
                                : exp.tax_treatment === 'invoice_sin_rut_alerta'
                                ? '⚠ Fuga IVA'
                                : 'Exenta'}
                            </div>
                          </TableCell>
                          <TableCell className="text-xs tabular-nums">
                            {exp.currency === 'USD'
                              ? `US$${exp.amount_original}`
                              : formatCLP(exp.amount_original)}
                          </TableCell>
                          <TableCell className="text-xs tabular-nums">{formatCLP(exp.net_clp)}</TableCell>
                          <TableCell className="text-xs tabular-nums text-emerald-700 font-medium">
                            {formatCLP(exp.iva_credito_clp)}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-[10px]">
                              {exp.source}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDeleteExpense(exp.id)}
                              className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </div>

        </div>
      )}

      {/* VIEW 4: AUTOMATIZACIÓN & DNS */}
      {activeTab === 'autonomia' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#8C6F42]" />
                  Semáforo de Autonomía ({readyScore}%)
                </CardTitle>
                <CardDescription className="text-xs">
                  Estado en vivo de sus integraciones automáticas en producción.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5 text-xs">
                {[
                  { label: 'Base de Datos PostgreSQL & RLS FIGURA SpA', ok: data.readiness.supabase, env: 'SUPABASE_SERVICE_ROLE_KEY' },
                  { label: 'Telemetría Automática Gemini API & OCR', ok: data.readiness.gemini, env: 'GEMINI_API_KEY' },
                  { label: 'Pasarela Khipu API v3 (Cobros CLP)', ok: data.readiness.khipuApi, env: 'KHIPU_API_KEY' },
                  { label: 'Webhook Khipu (Activación + DTE + Comisión)', ok: data.readiness.khipuWebhook, env: 'KHIPU_WEBHOOK_SECRET' },
                  { label: 'Cron Diario Vercel (Devengo OPEX + Soft-Lock)', ok: data.readiness.cronSecret, env: 'CRON_SECRET' },
                  { label: 'Alertas & Facturas por Correo (Resend)', ok: data.readiness.resendAlerts, env: 'RESEND_API_KEY' },
                  { label: 'Webhook Anti-Bounce Resend (Svix HMAC)', ok: Boolean(data.readiness.resendWebhook), env: 'RESEND_WEBHOOK_SECRET' },
                  { label: 'Conciliación Automática por Email Entrante', ok: data.readiness.inboundInvoiceWebhook, env: 'INBOUND_INVOICE_SECRET' },
                  { label: 'Emisión DTE SII Automática (SimpleAPI / Haulmer / Webhook)', ok: data.readiness.dteApiWebhook, env: 'DTE_PROVIDER / SIMPLEAPI_API_KEY / HAULMER_API_KEY' },
                ].map((item) => (
                  <div key={item.env} className="flex items-center justify-between p-2.5 rounded-lg border">
                    <div>
                      <p className="font-medium text-slate-900">{item.label}</p>
                      <code className="text-[10px] text-muted-foreground">{item.env}</code>
                    </div>
                    <Badge className={item.ok ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-700'}>
                      {item.ok ? 'ACTIVO' : 'PENDIENTE'}
                    </Badge>
                  </div>
                ))}

                <div className="flex flex-wrap gap-2 pt-2">
                  <Button
                    type="button"
                    size="sm"
                    disabled={busyAction === 'sync-cron'}
                    onClick={() => handleRunAutonomousSync(false)}
                    className="gap-1.5"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Ejecutar Sincronización Ahora
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busyAction === 'sync-email'}
                    onClick={() => handleRunAutonomousSync(true)}
                    className="gap-1.5"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    Probar Alerta F29 por Correo
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busyAction === 'check-dns'}
                    onClick={handleCheckEmailDns}
                    className="gap-1.5"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    {busyAction === 'check-dns' ? 'Verificando DNS...' : 'Verificar DNS en vivo'}
                  </Button>
                </div>

                {dnsReport && (
                  <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900">
                        Auditoría DNS Anti-Spam ({dnsReport.domain || 'sin dominio'})
                      </span>
                      <Badge className={dnsReport.readyForProduction ? 'bg-emerald-600 text-white' : 'bg-amber-600 text-white'}>
                        {dnsReport.scorePct}%
                      </Badge>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                      {Object.entries(dnsReport.checks).map(([key, c]) => (
                        <div key={key} className="flex items-center justify-between gap-2 rounded border bg-white px-2 py-1">
                          <span className="truncate font-medium">{key.toUpperCase()}: {c.detail}</span>
                          <span className={c.ok ? 'text-emerald-600 font-semibold' : 'text-amber-600 font-semibold'}>
                            {c.status.toUpperCase()}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Bot className="h-4 w-4 text-primary" />
                  Bitácora de Ejecuciones Autónomas
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 max-h-[460px] overflow-y-auto">
                {data.automationLogs.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-6 text-center">
                    Aún no hay eventos registrados. Presione &ldquo;Ejecutar Sincronización Ahora&rdquo; para probar el ciclo.
                  </p>
                ) : (
                  data.automationLogs.map((log) => (
                    <div key={log.id} className="p-2.5 rounded-lg border text-xs space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-semibold text-[11px]">{log.job_type}</span>
                        <Badge variant="outline" className="text-[10px]">
                          {log.status}
                        </Badge>
                      </div>
                      <p className="text-slate-700">{log.summary}</p>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}

export default function SaasHqPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-[60vh]">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      }
    >
      <SaasHqPageInner />
    </Suspense>
  );
}

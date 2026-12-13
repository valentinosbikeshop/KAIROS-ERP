import { CHILE_IVA_RATE, DEFAULT_USD_RATE_CLP } from './constants';
import { getSantiagoDateParts } from './santiago-date';

export type SaasTaxTreatment =
  | 'dte_46_cambio_sujeto'
  | 'factura_afecta_cl'
  | 'invoice_sin_rut_alerta'
  | 'factura_exenta_cl';

export type SaasExpenseStatus = 'accrued' | 'verified_ocr' | 'paid';
export type SaasExpenseSource =
  | 'recurring_auto'
  | 'telemetry_ai'
  | 'khipu_fee'
  | 'ocr_upload'
  | 'inbound_email'
  | 'manual';

export interface SaasRecurringVendor {
  id: string;
  name: string;
  category: string;
  currency: 'USD' | 'CLP';
  default_amount: number;
  billing_day: number;
  tax_treatment: SaasTaxTreatment;
  vendor_rut: string;
  is_active: boolean;
  tax_guide?: string | null;
  billing_url?: string | null;
}

export interface SaasExpenseRecord {
  id: string;
  period_ym: string;
  vendor_id?: string | null;
  provider_name: string;
  provider_rut_or_tax_id: string;
  category: string;
  tax_treatment: SaasTaxTreatment;
  invoice_number?: string | null;
  currency: 'USD' | 'CLP';
  amount_original: number;
  fx_rate_clp: number;
  net_clp: number;
  iva_credito_clp: number;
  iva_cambio_sujeto_cod39_clp: number;
  total_clp: number;
  status: SaasExpenseStatus;
  source: SaasExpenseSource;
  dte46_folio?: string | null;
  due_date?: string | null;
  paid_at?: string | null;
  notes?: string | null;
  created_at?: string;
}

export interface SaasAiUsageEntry {
  id?: string;
  usage_date: string;
  organization_id: string | null;
  task_key: string;
  model: string;
  calls_count: number;
  prompt_tokens: number;
  output_tokens: number;
  estimated_cost_usd: number;
  estimated_cost_clp: number;
}

export interface SaasTaxPeriodMeta {
  period_ym: string;
  ppm_rate_pct: number;
  remanente_manual_clp?: number | null;
  status: 'open' | 'ready_to_pay' | 'paid';
  f29_folio?: string | null;
  paid_amount_clp?: number | null;
  paid_at?: string | null;
  last_reminder_sent_at?: string | null;
}

export interface SaasDteQueueItem {
  id: string;
  period_ym: string;
  direction: 'sale' | 'purchase_foreign';
  dte_type: 33 | 39 | 46;
  billing_payment_id?: string | null;
  expense_id?: string | null;
  organization_id?: string | null;
  counterparty_rut: string;
  counterparty_name: string;
  counterparty_giro?: string | null;
  counterparty_address?: string | null;
  counterparty_comuna?: string | null;
  counterparty_email?: string | null;
  description: string;
  neto_clp: number;
  iva_clp: number;
  total_clp: number;
  status:
    | 'pending_sii'
    | 'processing'
    | 'failed_retryable'
    | 'failed_permanent'
    | 'emitted'
    | 'exempt'
    | 'receipt_only';
  sii_folio?: string | null;
  emitted_at?: string | null;
  retry_count?: number;
  next_retry_at?: string | null;
  last_error?: string | null;
  provider?: string | null;
  provider_ref?: string | null;
  pdf_storage_path?: string | null;
  alert_sent_at?: string | null;
  updated_at?: string | null;
  created_at?: string;
}

export interface SaasAutomationLog {
  id: string;
  job_type: string;
  status: 'sent' | 'simulated' | 'skipped' | 'suppressed' | 'error';
  recipient?: string | null;
  subject?: string | null;
  summary: string;
  created_at: string;
}

export interface SaasRevenueRow {
  id: string;
  organization_id: string;
  amount_clp: number;
  paid_at?: string | null;
  created_at: string;
  status: string;
}

export interface SaasExpenseTaxComputation {
  netClp: number;
  ivaCreditoClp: number;
  ivaCambioSujetoCod39Clp: number;
  totalClp: number;
  f22DeductibleNetClp: number;
  savedDigitalVatClp: number;
  taxLeakageClp: number;
  requiresDte46: boolean;
}

export interface SaasF29PeriodSummary {
  periodYm: string;
  grossSalesClp: number;
  netSalesClp: number;
  ivaDebitoClp: number;
  opexCashOutClp: number;
  opexDeductibleNetClp: number;
  ivaCreditoNacionalClp: number;
  ivaCreditoDte46Clp: number;
  ivaCreditoTotalClp: number;
  ivaRetenidoCod39Clp: number;
  remanenteAnteriorClp: number;
  impuestoDeterminadoIvaClp: number;
  remanenteSiguienteClp: number;
  ppmRatePct: number;
  ppmClp: number;
  totalF29ToPayClp: number;
  savedDigitalVatClp: number;
  taxLeakageClp: number;
  f22TaxShield125Clp: number;
  ebitdaNetClp: number;
  status: 'open' | 'ready_to_pay' | 'paid';
  f29Folio: string | null;
  paidAt: string | null;
  dueDateDisplay: string;
  daysUntilDue: number | null;
  pendingDteCount: number;
  pendingOcrCount: number;
}

export const TAX_TREATMENT_LABELS: Record<SaasTaxTreatment, string> = {
  dte_46_cambio_sujeto: 'Invoice USD Neto + DTE 46 (Cambio Sujeto SII · Óptimo)',
  factura_afecta_cl: 'Factura Electrónica Nacional (DTE 33 · 19% IVA Crédito)',
  invoice_sin_rut_alerta: 'Invoice Extranjero con 19% IVA Digital cobrado (Sin RUT · Fuga)',
  factura_exenta_cl: 'Factura / Boleta Exenta Nacional (DTE 34 · 0% IVA)',
};

export const DEFAULT_SAAS_VENDORS: SaasRecurringVendor[] = [
  {
    id: 'supabase_pro',
    name: 'Supabase Pro',
    category: 'Base de Datos & Auth',
    currency: 'USD',
    default_amount: 25,
    billing_day: 5,
    tax_treatment: 'dte_46_cambio_sujeto',
    vendor_rut: '55.555.555-5',
    is_active: false,
    tax_guide:
      'Registrar RUT SpA en Organization -> Billing -> Tax ID para cobro neto USD y emitir DTE 46 al RUT 55.555.555-5.',
    billing_url: 'https://supabase.com/dashboard',
  },
  {
    id: 'vercel_pro',
    name: 'Vercel Pro',
    category: 'Hosting & Edge Cron',
    currency: 'USD',
    default_amount: 20,
    billing_day: 10,
    tax_treatment: 'dte_46_cambio_sujeto',
    vendor_rut: '55.555.555-5',
    is_active: false,
    tax_guide:
      'En Vercel Team Settings -> Billing -> Tax ID ingresar RUT SpA (VAT Registered) para evitar recargo 19% tarjeta + emitir DTE 46.',
    billing_url: 'https://vercel.com/dashboard',
  },
  {
    id: 'gemini_api',
    name: 'Google Gemini API / Cloud',
    category: 'Inteligencia Artificial & OCR',
    currency: 'USD',
    default_amount: 0,
    billing_day: 1,
    tax_treatment: 'dte_46_cambio_sujeto',
    vendor_rut: '55.555.555-5',
    is_active: true,
    tax_guide:
      'Telemetría automática desde tokens reales. Si factura Google Chile SpA en CLP con RUT chileno, cambiar a Factura Afecta Nacional (DTE 33).',
    billing_url: 'https://aistudio.google.com/',
  },
  {
    id: 'khipu_gateway',
    name: 'Comisión Pasarela Khipu',
    category: 'Recaudación CLP',
    currency: 'CLP',
    default_amount: 0,
    billing_day: 1,
    tax_treatment: 'factura_afecta_cl',
    vendor_rut: '76.197.434-3',
    is_active: true,
    tax_guide:
      'Se calcula automáticamente por cada pago confirmado en webhook Khipu. Emite DTE 33 nacional con 19% IVA Crédito directo.',
    billing_url: 'https://khipu.com/',
  },
  {
    id: 'nic_chile',
    name: 'Dominio Oficial NIC.cl (.cl)',
    category: 'Dominio & DNS',
    currency: 'CLP',
    default_amount: 9950,
    billing_day: 15,
    tax_treatment: 'factura_afecta_cl',
    vendor_rut: '60.910.000-1',
    is_active: false,
    tax_guide: 'Factura/boleta nacional afecta a IVA al renovar dominio .cl.',
    billing_url: 'https://www.nic.cl/',
  },
  {
    id: 'resend_email',
    name: 'Resend Email Transaccional',
    category: 'Alertas F29 & Cobranza',
    currency: 'USD',
    default_amount: 20,
    billing_day: 15,
    tax_treatment: 'dte_46_cambio_sujeto',
    vendor_rut: '55.555.555-5',
    is_active: false,
    tax_guide:
      'Capa gratuita hasta 3.000 correos/mes. Al pasar a Pro USD $20, registrar RUT SpA + emitir DTE 46.',
    billing_url: 'https://resend.com/',
  },
  {
    id: 'dte_accounting',
    name: 'Software DTE / Contabilidad SII',
    category: 'Cumplimiento Tributario',
    currency: 'CLP',
    default_amount: 19990,
    billing_day: 28,
    tax_treatment: 'factura_afecta_cl',
    vendor_rut: '76.000.000-0',
    is_active: false,
    tax_guide: 'Factura electrónica mensual nacional afecta a 19% IVA Crédito Fiscal.',
    billing_url: 'https://www.sii.cl/',
  },
];

// Tarifas aproximadas USD por 1M tokens (input / output) por familia Gemini
export const GEMINI_MODEL_RATES_USD_PER_1M: Record<string, { input: number; output: number }> = {
  'gemini-3.5-flash-lite': { input: 0.075, output: 0.3 },
  'gemini-3.1-flash-lite': { input: 0.075, output: 0.3 },
  'gemini-4-argon': { input: 0.3, output: 1.2 },
  'gemini-4-hydrogen': { input: 1.25, output: 5.0 },
};

export function estimateGeminiCallCostUsd(
  model: string,
  promptTokens: number,
  outputTokens: number
): number {
  const rate = GEMINI_MODEL_RATES_USD_PER_1M[model] || { input: 0.15, output: 0.6 };
  const cost =
    (Math.max(0, promptTokens) / 1_000_000) * rate.input +
    (Math.max(0, outputTokens) / 1_000_000) * rate.output;
  return Number(cost.toFixed(6));
}

export function getSantiagoPeriodYm(input: Date | string | number = new Date()): string {
  const p = getSantiagoDateParts(input);
  if (!p.year || !p.month) {
    const now = new Date();
    return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  }
  return `${String(p.year).padStart(4, '0')}-${String(p.month).padStart(2, '0')}`;
}

export function getPreviousPeriodYm(periodYm: string): string {
  const [yStr, mStr] = periodYm.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  if (!y || !m) return periodYm;
  if (m === 1) return `${y - 1}-12`;
  return `${y}-${String(m - 1).padStart(2, '0')}`;
}

export function getF29DueDateParts(periodYm: string): { year: number; month: number; day: number } {
  const [yStr, mStr] = periodYm.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  if (!y || !m) return { year: 2026, month: 1, day: 20 };
  const dueYear = m === 12 ? y + 1 : y;
  const dueMonth = m === 12 ? 1 : m + 1;
  return { year: dueYear, month: dueMonth, day: 20 };
}

/**
 * Calcula los montos SII exactos de un egreso según moneda, tipo de cambio y régimen tributario.
 */
export function computeSaasExpenseTax(input: {
  currency: 'USD' | 'CLP';
  amountOriginal: number;
  fxRateClp?: number;
  taxTreatment: SaasTaxTreatment;
  amountIsGrossClp?: boolean;
}): SaasExpenseTaxComputation {
  const fx = input.currency === 'USD' ? Math.max(1, input.fxRateClp || DEFAULT_USD_RATE_CLP) : 1;
  const baseClp = Math.max(0, Math.round(input.amountOriginal * fx));

  switch (input.taxTreatment) {
    case 'dte_46_cambio_sujeto': {
      // Proveedor extranjero factura Neto USD (0% VAT al ingresar RUT SpA).
      // Se auto-emite Factura de Compra DTE 46 -> declara 19% en Cód. 39 y recupera 19% en Cód. 520.
      const netClp = baseClp;
      const ivaCambioSujeto = Math.round(netClp * CHILE_IVA_RATE);
      return {
        netClp,
        ivaCreditoClp: ivaCambioSujeto,
        ivaCambioSujetoCod39Clp: ivaCambioSujeto,
        totalClp: netClp,
        f22DeductibleNetClp: netClp,
        savedDigitalVatClp: ivaCambioSujeto,
        taxLeakageClp: 0,
        requiresDte46: netClp > 0,
      };
    }

    case 'factura_afecta_cl': {
      // DTE 33 nacional: por defecto en Chile se ingresa Total Bruto CLP (IVA incluido)
      const isGross = input.amountIsGrossClp !== false;
      const totalClp = isGross ? baseClp : Math.round(baseClp * (1 + CHILE_IVA_RATE));
      const netClp = isGross ? Math.round(totalClp / (1 + CHILE_IVA_RATE)) : baseClp;
      const ivaCredito = Math.max(0, totalClp - netClp);
      return {
        netClp,
        ivaCreditoClp: ivaCredito,
        ivaCambioSujetoCod39Clp: 0,
        totalClp,
        f22DeductibleNetClp: netClp,
        savedDigitalVatClp: 0,
        taxLeakageClp: 0,
        requiresDte46: false,
      };
    }

    case 'invoice_sin_rut_alerta': {
      // Proveedor extranjero cobró 19% VAT consumidor final porque faltó registrar RUT SpA.
      // No es DTE válido -> 0% IVA Crédito recuperable en F29 (fuga de caja).
      const totalClp = baseClp;
      const estimatedNet = Math.round(totalClp / (1 + CHILE_IVA_RATE));
      const leakage = Math.max(0, totalClp - estimatedNet);
      return {
        netClp: totalClp,
        ivaCreditoClp: 0,
        ivaCambioSujetoCod39Clp: 0,
        totalClp,
        f22DeductibleNetClp: totalClp,
        savedDigitalVatClp: 0,
        taxLeakageClp: leakage,
        requiresDte46: false,
      };
    }

    case 'factura_exenta_cl':
    default: {
      return {
        netClp: baseClp,
        ivaCreditoClp: 0,
        ivaCambioSujetoCod39Clp: 0,
        totalClp: baseClp,
        f22DeductibleNetClp: baseClp,
        savedDigitalVatClp: 0,
        taxLeakageClp: 0,
        requiresDte46: false,
      };
    }
  }
}

/**
 * Consolida cronológicamente los períodos F29 con arrastre real de Remanente de Crédito Fiscal,
 * Cambio de Sujeto DTE 46 (Cód. 39 vs Cód. 520), PPM e impacto en Renta 14D3 (12,5%).
 */
export function computeChronologicalF29Ledger(params: {
  periodYms: string[];
  revenues: SaasRevenueRow[];
  expenses: SaasExpenseRecord[];
  taxPeriodsMeta: SaasTaxPeriodMeta[];
  dteQueue: SaasDteQueueItem[];
  defaultPpmRatePct?: number;
}): SaasF29PeriodSummary[] {
  const sortedPeriods = Array.from(new Set(params.periodYms)).sort();
  const metaMap = new Map(params.taxPeriodsMeta.map((m) => [m.period_ym, m]));
  const todayParts = getSantiagoDateParts(new Date());
  const todayUtc = Date.UTC(todayParts.year, todayParts.month - 1, todayParts.day);

  let carryOverRemanenteClp = 0;
  const results: SaasF29PeriodSummary[] = [];

  for (const periodYm of sortedPeriods) {
    const meta = metaMap.get(periodYm);
    if (meta?.remanente_manual_clp !== undefined && meta?.remanente_manual_clp !== null) {
      carryOverRemanenteClp = Math.max(0, Math.round(meta.remanente_manual_clp));
    }

    const periodRevs = params.revenues.filter(
      (r) =>
        r.status === 'paid' &&
        getSantiagoPeriodYm(r.paid_at || r.created_at) === periodYm
    );
    const grossSalesClp = periodRevs.reduce((acc, r) => acc + Math.round(Number(r.amount_clp || 0)), 0);
    const netSalesClp = Math.round(grossSalesClp / (1 + CHILE_IVA_RATE));
    const ivaDebitoClp = Math.max(0, grossSalesClp - netSalesClp);

    const periodExps = params.expenses.filter((e) => e.period_ym === periodYm);

    let opexCashOutClp = 0;
    let opexDeductibleNetClp = 0;
    let ivaCreditoNacionalClp = 0;
    let ivaCreditoDte46Clp = 0;
    let ivaRetenidoCod39Clp = 0;
    let savedDigitalVatClp = 0;
    let taxLeakageClp = 0;
    let pendingOcrCount = 0;

    for (const exp of periodExps) {
      opexCashOutClp += Math.round(exp.total_clp || 0);
      if (exp.tax_treatment === 'dte_46_cambio_sujeto') {
        ivaCreditoDte46Clp += Math.round(exp.iva_credito_clp || 0);
        ivaRetenidoCod39Clp += Math.round(exp.iva_cambio_sujeto_cod39_clp || 0);
        savedDigitalVatClp += Math.round(exp.iva_credito_clp || 0);
        opexDeductibleNetClp += Math.round(exp.net_clp || 0);
      } else if (exp.tax_treatment === 'factura_afecta_cl') {
        ivaCreditoNacionalClp += Math.round(exp.iva_credito_clp || 0);
        opexDeductibleNetClp += Math.round(exp.net_clp || 0);
      } else if (exp.tax_treatment === 'invoice_sin_rut_alerta') {
        const leakage = Math.max(
          0,
          Math.round(exp.total_clp || 0) - Math.round((exp.total_clp || 0) / (1 + CHILE_IVA_RATE))
        );
        taxLeakageClp += leakage;
        opexDeductibleNetClp += Math.round(exp.total_clp || 0);
      } else {
        opexDeductibleNetClp += Math.round(exp.net_clp || exp.total_clp || 0);
      }

      if (exp.status === 'accrued') {
        pendingOcrCount += 1;
      }
    }

    const ivaCreditoTotalClp = ivaCreditoNacionalClp + ivaCreditoDte46Clp;
    const totalCreditsAvailable = ivaCreditoTotalClp + carryOverRemanenteClp;
    const impuestoDeterminadoIvaClp = Math.max(0, ivaDebitoClp - totalCreditsAvailable);
    const remanenteSiguienteClp = Math.max(0, totalCreditsAvailable - ivaDebitoClp);

    const ppmRatePct =
      meta?.ppm_rate_pct !== undefined && meta?.ppm_rate_pct !== null
        ? Number(meta.ppm_rate_pct)
        : params.defaultPpmRatePct ?? 1.0;
    const ppmClp = Math.round(netSalesClp * (ppmRatePct / 100));

    // Total F29 = IVA determinado (ventas - créditos) + IVA Cambio de Sujeto (Línea 104 Cód. 39) + PPM
    const totalF29ToPayClp = impuestoDeterminadoIvaClp + ivaRetenidoCod39Clp + ppmClp;

    // Escudo tributario Renta 1ª Categoría Pro-Pyme 14 D N°3 (12,5% del gasto neto deducible)
    const f22TaxShield125Clp = Math.round(opexDeductibleNetClp * 0.125);
    const ebitdaNetClp = netSalesClp - opexDeductibleNetClp;

    const pendingDteCount = params.dteQueue.filter(
      (d) => d.period_ym === periodYm && d.status === 'pending_sii'
    ).length;

    const dueParts = getF29DueDateParts(periodYm);
    const dueUtc = Date.UTC(dueParts.year, dueParts.month - 1, dueParts.day);
    const daysUntilDue = Math.round((dueUtc - todayUtc) / 86_400_000);
    const dueDateDisplay = `20/${String(dueParts.month).padStart(2, '0')}/${dueParts.year}`;

    results.push({
      periodYm,
      grossSalesClp,
      netSalesClp,
      ivaDebitoClp,
      opexCashOutClp,
      opexDeductibleNetClp,
      ivaCreditoNacionalClp,
      ivaCreditoDte46Clp,
      ivaCreditoTotalClp,
      ivaRetenidoCod39Clp,
      remanenteAnteriorClp: carryOverRemanenteClp,
      impuestoDeterminadoIvaClp,
      remanenteSiguienteClp,
      ppmRatePct,
      ppmClp,
      totalF29ToPayClp,
      savedDigitalVatClp,
      taxLeakageClp,
      f22TaxShield125Clp,
      ebitdaNetClp,
      status: meta?.status || (totalF29ToPayClp > 0 ? 'ready_to_pay' : 'open'),
      f29Folio: meta?.f29_folio || null,
      paidAt: meta?.paid_at || null,
      dueDateDisplay,
      daysUntilDue,
      pendingDteCount,
      pendingOcrCount,
    });

    carryOverRemanenteClp = remanenteSiguienteClp;
  }

  return results;
}

/**
 * Genera archivo calendario .ics con recordatorios los días 12, 18 y 20 para pagar el F29 en sii.cl.
 */
export function buildF29IcsCalendar(summary: SaasF29PeriodSummary): string {
  const due = getF29DueDateParts(summary.periodYm);
  const yyyy = String(due.year).padStart(4, '0');
  const mm = String(due.month).padStart(2, '0');
  const formatDay = (d: number) => `${yyyy}${mm}${String(d).padStart(2, '0')}`;

  const events = [
    { day: 12, title: `Pre-Cierre F29 ${summary.periodYm} (Revisar Invoices & DTE 46)` },
    { day: 18, title: `Alerta F29 ${summary.periodYm}: $${summary.totalF29ToPayClp.toLocaleString('es-CL')} CLP` },
    { day: 20, title: `VENCIMIENTO F29 SII ${summary.periodYm}: $${summary.totalF29ToPayClp.toLocaleString('es-CL')} CLP` },
  ];

  const vevents = events
    .map((ev, idx) =>
      [
        'BEGIN:VEVENT',
        `UID:figura-f29-${summary.periodYm}-d${ev.day}-${idx}@figura-hq`,
        `DTSTAMP:${yyyy}${mm}01T120000Z`,
        `DTSTART;VALUE=DATE:${formatDay(ev.day)}`,
        `DTEND;VALUE=DATE:${formatDay(ev.day + 1)}`,
        `SUMMARY:${ev.title}`,
        `DESCRIPTION:IVA Debito: $${summary.ivaDebitoClp.toLocaleString('es-CL')} | IVA Credito: $${summary.ivaCreditoTotalClp.toLocaleString('es-CL')} | Cod.39 DTE46: $${summary.ivaRetenidoCod39Clp.toLocaleString('es-CL')} | PPM: $${summary.ppmClp.toLocaleString('es-CL')} | Total a pagar SII: $${summary.totalF29ToPayClp.toLocaleString('es-CL')} CLP`,
        'BEGIN:VALARM',
        'TRIGGER:-PT9H',
        'ACTION:DISPLAY',
        `DESCRIPTION:${ev.title}`,
        'END:VALARM',
        'END:VEVENT',
      ].join('\r\n')
    )
    .join('\r\n');

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//FIGURA SpA//SaaS Tax HQ//ES',
    'CALSCALE:GREGORIAN',
    vevents,
    'END:VCALENDAR',
  ].join('\r\n');
}

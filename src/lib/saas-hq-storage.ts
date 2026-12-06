import crypto from 'crypto';
import type { NextRequest } from 'next/server';
import { createAdminClient, ensureFiguraHqOrganization, getAuthenticatedContext } from '@/lib/supabase/admin';
import { DEFAULT_USD_RATE_CLP, FIGURA_HQ_ORG_SLUG, SUPER_ADMIN_EMAIL } from '@/lib/constants';
import { sanitizeAccountingText } from '@/lib/inbound-invoice-processor';
import {
  DEFAULT_SAAS_VENDORS,
  computeSaasExpenseTax,
  estimateGeminiCallCostUsd,
  getSantiagoPeriodYm,
  type SaasAiUsageEntry,
  type SaasAutomationLog,
  type SaasDteQueueItem,
  type SaasExpenseRecord,
  type SaasRecurringVendor,
  type SaasTaxPeriodMeta,
} from '@/lib/saas-finance-engine';
import { getSantiagoDateString } from '@/lib/santiago-date';
import { isValidDte33Profile, resolveEffectiveTaxProfile } from '@/lib/tax-profile';
import { formatRutCL, validateRutCL } from '@/lib/utils';
import type { BillingPayment, Organization } from '@/types/database';

interface HqFallbackLedger {
  vendors: SaasRecurringVendor[];
  expenses: SaasExpenseRecord[];
  aiUsage: SaasAiUsageEntry[];
  taxPeriods: SaasTaxPeriodMeta[];
  dteQueue: SaasDteQueueItem[];
  automationLogs: SaasAutomationLog[];
}

export interface SaasHqRawState {
  usingDatabaseTables: boolean;
  hqOrgId: string | null;
  vendors: SaasRecurringVendor[];
  expenses: SaasExpenseRecord[];
  aiUsage: SaasAiUsageEntry[];
  taxPeriods: SaasTaxPeriodMeta[];
  dteQueue: SaasDteQueueItem[];
  automationLogs: SaasAutomationLog[];
}

function createInitialFallbackLedger(): HqFallbackLedger {
  return {
    vendors: DEFAULT_SAAS_VENDORS.map((v) => ({ ...v })),
    expenses: [],
    aiUsage: [],
    taxPeriods: [],
    dteQueue: [],
    automationLogs: [],
  };
}

async function readFallbackLedger(
  admin: ReturnType<typeof createAdminClient>
): Promise<{ hqOrg: Organization | null; ledger: HqFallbackLedger }> {
  const hqOrg = await ensureFiguraHqOrganization(admin);
  const raw = (hqOrg?.bank_info as any)?.__saas_hq_ledger as Partial<HqFallbackLedger> | undefined;
  const base = createInitialFallbackLedger();
  if (!raw) {
    return { hqOrg, ledger: base };
  }
  return {
    hqOrg,
    ledger: {
      vendors: Array.isArray(raw.vendors) && raw.vendors.length > 0 ? raw.vendors : base.vendors,
      expenses: Array.isArray(raw.expenses) ? raw.expenses : [],
      aiUsage: Array.isArray(raw.aiUsage) ? raw.aiUsage : [],
      taxPeriods: Array.isArray(raw.taxPeriods) ? raw.taxPeriods : [],
      dteQueue: Array.isArray(raw.dteQueue) ? raw.dteQueue : [],
      automationLogs: Array.isArray(raw.automationLogs) ? raw.automationLogs : [],
    },
  };
}

async function writeFallbackLedger(
  admin: ReturnType<typeof createAdminClient>,
  hqOrg: Organization,
  ledger: HqFallbackLedger
): Promise<void> {
  const bankInfo = {
    ...(hqOrg.bank_info || {}),
    __saas_hq_ledger: {
      ...ledger,
      automationLogs: ledger.automationLogs.slice(0, 80),
    },
  };
  await admin
    .from('organizations')
    .update({ bank_info: bankInfo as any })
    .eq('id', hqOrg.id);
}

/**
 * Carga todo el estado financiero/operativo de FIGURA SpA.
 * Usa las tablas SQL dedicadas si existen; si aún no se ha corrido la migración SQL,
 * hace fallback transparente al JSON ledger dentro de `figura-hq`.
 */
export async function getSaasHqState(): Promise<SaasHqRawState> {
  const admin = createAdminClient();
  const hqOrg = await ensureFiguraHqOrganization(admin);

  try {
    const [vRes, eRes, aRes, tRes, dRes, lRes] = await Promise.all([
      (admin as any).from('saas_recurring_vendors').select('*').order('billing_day', { ascending: true }),
      (admin as any).from('saas_expenses').select('*').order('created_at', { ascending: false }),
      (admin as any).from('saas_ai_usage_ledger').select('*').order('usage_date', { ascending: false }).limit(500),
      (admin as any).from('saas_tax_periods').select('*').order('period_ym', { ascending: true }),
      (admin as any).from('saas_dte_queue').select('*').order('created_at', { ascending: false }).limit(200),
      (admin as any).from('saas_automation_logs').select('*').order('created_at', { ascending: false }).limit(50),
    ]);

    if (!vRes.error && !eRes.error && !tRes.error) {
      return {
        usingDatabaseTables: true,
        hqOrgId: hqOrg?.id || null,
        vendors:
          Array.isArray(vRes.data) && vRes.data.length > 0
            ? (vRes.data as SaasRecurringVendor[])
            : DEFAULT_SAAS_VENDORS,
        expenses: (eRes.data || []) as SaasExpenseRecord[],
        aiUsage: (aRes.data || []) as SaasAiUsageEntry[],
        taxPeriods: (tRes.data || []) as SaasTaxPeriodMeta[],
        dteQueue: (dRes.data || []) as SaasDteQueueItem[],
        automationLogs: (lRes.data || []) as SaasAutomationLog[],
      };
    }
  } catch {
    // Fallback al ledger JSON en figura-hq
  }

  const { ledger } = await readFallbackLedger(admin);
  return {
    usingDatabaseTables: false,
    hqOrgId: hqOrg?.id || null,
    ...ledger,
  };
}

export async function saveSaasVendor(vendor: Partial<SaasRecurringVendor> & { id: string }): Promise<void> {
  const admin = createAdminClient();
  const state = await getSaasHqState();
  const existing = state.vendors.find((v) => v.id === vendor.id);
  const merged: SaasRecurringVendor = {
    ...(existing || {
      id: vendor.id,
      name: vendor.name || vendor.id,
      category: vendor.category || 'Infraestructura Cloud',
      currency: vendor.currency || 'USD',
      default_amount: vendor.default_amount ?? 0,
      billing_day: vendor.billing_day ?? 1,
      tax_treatment: vendor.tax_treatment || 'dte_46_cambio_sujeto',
      vendor_rut: vendor.vendor_rut || '55.555.555-5',
      is_active: vendor.is_active ?? false,
    }),
    ...vendor,
  };

  if (state.usingDatabaseTables) {
    await (admin as any)
      .from('saas_recurring_vendors')
      .upsert({ ...merged, updated_at: new Date().toISOString() }, { onConflict: 'id' });
    return;
  }

  const { hqOrg, ledger } = await readFallbackLedger(admin);
  if (!hqOrg) return;
  const idx = ledger.vendors.findIndex((v) => v.id === merged.id);
  if (idx >= 0) ledger.vendors[idx] = merged;
  else ledger.vendors.push(merged);
  await writeFallbackLedger(admin, hqOrg, ledger);
}

export async function authorizeActiveSuperAdmin(req: NextRequest) {
  const ctx = await getAuthenticatedContext(req);
  if (!ctx || ctx.profile?.status !== 'active') return null;
  const isSuper =
    Boolean(ctx.profile.is_super_admin) ||
    ctx.email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();
  return isSuper ? ctx : null;
}

export async function findExpenseByInboundKey(
  inboundKey: string
): Promise<SaasExpenseRecord | null> {
  const cleanKey = sanitizeAccountingText(inboundKey, 120);
  if (!cleanKey) return null;

  const admin = createAdminClient();
  const state = await getSaasHqState();
  const marker = `[msg:${cleanKey}]`;

  if (state.usingDatabaseTables) {
    try {
      const { data: metaMatch, error: metaErr } = await (admin as any)
        .from('saas_expenses')
        .select('*')
        .eq('raw_metadata->>inbound_key', cleanKey)
        .limit(1)
        .maybeSingle();
      if (!metaErr && metaMatch) {
        return metaMatch as SaasExpenseRecord;
      }
    } catch {
      // Fallback to notes marker lookup if raw_metadata column is absent
    }

    const { data: notesMatch } = await (admin as any)
      .from('saas_expenses')
      .select('*')
      .ilike('notes', `%${marker}%`)
      .limit(1)
      .maybeSingle();
    if (notesMatch) {
      return notesMatch as SaasExpenseRecord;
    }
    return null;
  }

  return (
    state.expenses.find(
      (e) =>
        (e as any).raw_metadata?.inbound_key === cleanKey ||
        (typeof e.notes === 'string' && e.notes.includes(marker))
    ) || null
  );
}

export async function upsertSaasExpense(
  input: Omit<SaasExpenseRecord, 'id' | 'net_clp' | 'iva_credito_clp' | 'iva_cambio_sujeto_cod39_clp' | 'total_clp'> & {
    id?: string;
    amountIsGrossClp?: boolean;
    inboundKey?: string | null;
  }
): Promise<SaasExpenseRecord> {
  const admin = createAdminClient();
  const state = await getSaasHqState();
  const tax = computeSaasExpenseTax({
    currency: input.currency,
    amountOriginal: Number(input.amount_original || 0),
    fxRateClp: Number(input.fx_rate_clp || DEFAULT_USD_RATE_CLP),
    taxTreatment: input.tax_treatment,
    amountIsGrossClp: input.amountIsGrossClp,
  });

  const cleanInboundKey = input.inboundKey ? sanitizeAccountingText(input.inboundKey, 120) : null;
  const sanitizedNotes = input.notes ? sanitizeAccountingText(input.notes, 380) : null;
  const marker = cleanInboundKey ? `[msg:${cleanInboundKey}]` : null;
  const finalNotes =
    marker && (!sanitizedNotes || !sanitizedNotes.includes(marker))
      ? sanitizedNotes
        ? `${sanitizedNotes} ${marker}`.slice(0, 400)
        : marker
      : sanitizedNotes;

  const recordId = input.id || crypto.randomUUID();
  const row: SaasExpenseRecord = {
    id: recordId,
    period_ym: input.period_ym,
    vendor_id: input.vendor_id ?? null,
    provider_name: sanitizeAccountingText(input.provider_name, 120) || 'Proveedor Cloud',
    provider_rut_or_tax_id: sanitizeAccountingText(input.provider_rut_or_tax_id || '55.555.555-5', 40) || '55.555.555-5',
    category: sanitizeAccountingText(input.category || 'Infraestructura Cloud', 80) || 'Infraestructura Cloud',
    tax_treatment: input.tax_treatment,
    invoice_number: input.invoice_number ? sanitizeAccountingText(input.invoice_number, 60) || null : null,
    currency: input.currency,
    amount_original: Number(input.amount_original || 0),
    fx_rate_clp: input.currency === 'USD' ? Number(input.fx_rate_clp || DEFAULT_USD_RATE_CLP) : 1,
    net_clp: tax.netClp,
    iva_credito_clp: tax.ivaCreditoClp,
    iva_cambio_sujeto_cod39_clp: tax.ivaCambioSujetoCod39Clp,
    total_clp: tax.totalClp,
    status: input.status || 'accrued',
    source: input.source || 'manual',
    dte46_folio: input.dte46_folio ?? null,
    due_date: input.due_date ?? null,
    paid_at: input.paid_at ?? null,
    notes: finalNotes,
    created_at: new Date().toISOString(),
  };

  if (state.usingDatabaseTables) {
    // Si concilia un proveedor existente del mismo período (recurring_auto / telemetry_ai), actualizar ese registro para evitar duplicidad
    if (
      row.vendor_id &&
      (row.source === 'ocr_upload' || row.source === 'inbound_email' || row.source === 'recurring_auto' || row.source === 'telemetry_ai')
    ) {
      const { data: existingMatch } = await (admin as any)
        .from('saas_expenses')
        .select('id, status, source')
        .eq('period_ym', row.period_ym)
        .eq('vendor_id', row.vendor_id)
        .limit(1)
        .maybeSingle();

      if (existingMatch?.id && !input.id) {
        if (existingMatch.status === 'paid' || existingMatch.source === 'khipu_fee') {
          return { ...row, id: existingMatch.id };
        }
        row.id = existingMatch.id;
      }
    }

    const dbPayload: Record<string, unknown> = {
      ...row,
      updated_at: new Date().toISOString(),
      ...(cleanInboundKey ? { raw_metadata: { inbound_key: cleanInboundKey } } : {}),
    };

    const { error: upsertErr } = await (admin as any)
      .from('saas_expenses')
      .upsert(dbPayload, { onConflict: 'id' });

    if (
      upsertErr &&
      cleanInboundKey &&
      (upsertErr.code === '42703' ||
        upsertErr.code === 'PGRST204' ||
        String(upsertErr.message || '').toLowerCase().includes('raw_metadata'))
    ) {
      await (admin as any)
        .from('saas_expenses')
        .upsert({ ...row, updated_at: new Date().toISOString() }, { onConflict: 'id' });
    }
  } else {
    const { hqOrg, ledger } = await readFallbackLedger(admin);
    if (hqOrg) {
      const storedRow = cleanInboundKey
        ? ({ ...row, raw_metadata: { inbound_key: cleanInboundKey } } as SaasExpenseRecord)
        : row;
      const existingIdx = ledger.expenses.findIndex(
        (e) =>
          e.id === row.id ||
          (row.vendor_id &&
            e.period_ym === row.period_ym &&
            e.vendor_id === row.vendor_id &&
            (e.source === 'recurring_auto' || e.source === 'telemetry_ai' || row.source === 'recurring_auto' || row.source === 'telemetry_ai'))
      );
      if (existingIdx >= 0) {
        row.id = ledger.expenses[existingIdx].id;
        ledger.expenses[existingIdx] = { ...storedRow, id: row.id };
      } else {
        ledger.expenses.unshift(storedRow);
      }
      await writeFallbackLedger(admin, hqOrg, ledger);
    }
  }

  // Si corresponde DTE 46 (Factura de Compra Extranjera) y monto > 0, asegurar registro en cola SII
  if (tax.requiresDte46 && row.net_clp > 0) {
    await ensureForeignDte46InQueue(row);
  }

  return row;
}

export async function deleteSaasExpense(expenseId: string): Promise<void> {
  const admin = createAdminClient();
  const state = await getSaasHqState();
  if (state.usingDatabaseTables) {
    await (admin as any)
      .from('saas_dte_queue')
      .delete()
      .eq('expense_id', expenseId)
      .neq('status', 'emitted');
    await (admin as any).from('saas_expenses').delete().eq('id', expenseId);
    return;
  }
  const { hqOrg, ledger } = await readFallbackLedger(admin);
  if (!hqOrg) return;
  ledger.expenses = ledger.expenses.filter((e) => e.id !== expenseId);
  ledger.dteQueue = ledger.dteQueue.filter(
    (d) => !(d.expense_id === expenseId && d.status !== 'emitted')
  );
  await writeFallbackLedger(admin, hqOrg, ledger);
}

async function ensureForeignDte46InQueue(expense: SaasExpenseRecord): Promise<void> {
  const admin = createAdminClient();
  const state = await getSaasHqState();
  const exists = state.dteQueue.find(
    (d) =>
      d.direction === 'purchase_foreign' &&
      d.period_ym === expense.period_ym &&
      d.expense_id === expense.id
  );

  const item: SaasDteQueueItem = {
    id: exists?.id || crypto.randomUUID(),
    period_ym: expense.period_ym,
    direction: 'purchase_foreign',
    dte_type: 46,
    expense_id: expense.id,
    organization_id: null,
    counterparty_rut: expense.provider_rut_or_tax_id || '55.555.555-5',
    counterparty_name: expense.provider_name,
    description: `Factura de Compra Extranjera · ${expense.provider_name}${expense.invoice_number ? ` (#${expense.invoice_number})` : ''}`,
    neto_clp: expense.net_clp,
    iva_clp: expense.iva_cambio_sujeto_cod39_clp,
    total_clp: expense.net_clp + expense.iva_cambio_sujeto_cod39_clp,
    status: exists?.status === 'emitted' ? 'emitted' : 'pending_sii',
    sii_folio: exists?.sii_folio ?? null,
    emitted_at: exists?.emitted_at ?? null,
    created_at: exists?.created_at || new Date().toISOString(),
  };

  if (state.usingDatabaseTables) {
    await (admin as any).from('saas_dte_queue').upsert(item, { onConflict: 'id' });
  } else {
    const { hqOrg, ledger } = await readFallbackLedger(admin);
    if (!hqOrg) return;
    const idx = ledger.dteQueue.findIndex((d) => d.id === item.id);
    if (idx >= 0) ledger.dteQueue[idx] = item;
    else ledger.dteQueue.unshift(item);
    await writeFallbackLedger(admin, hqOrg, ledger);
  }
}

/**
 * Telemetría en vivo de GEMINI_API_KEY: registra tokens reales por organización/modelo
 * y consolida el gasto mensual acumulado en USD -> CLP dentro de saas_expenses.
 */
export async function recordAiUsageTelemetry(input: {
  organizationId?: string | null;
  taskKey: string;
  model: string;
  promptTokens: number;
  outputTokens: number;
  usdClpRate?: number;
}): Promise<void> {
  try {
    const admin = createAdminClient();
    const usageDate = getSantiagoDateString(new Date());
    const periodYm = usageDate.slice(0, 7);
    const [yearStr, monthStr] = periodYm.split('-');
    const y = Number(yearStr);
    const m = Number(monthStr);
    const nextMonthYm =
      m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`;
    const fx = input.usdClpRate || DEFAULT_USD_RATE_CLP;
    const costUsd = estimateGeminiCallCostUsd(input.model, input.promptTokens, input.outputTokens);
    const costClp = Math.round(costUsd * fx);
    const orgId =
      input.organizationId && input.organizationId !== 'd0000000-0000-4000-8000-000000000000'
        ? input.organizationId
        : null;

    let query = (admin as any)
      .from('saas_ai_usage_ledger')
      .select('id, calls_count, prompt_tokens, output_tokens, estimated_cost_usd, estimated_cost_clp')
      .eq('usage_date', usageDate)
      .eq('task_key', input.taskKey)
      .eq('model', input.model);
    query = orgId ? query.eq('organization_id', orgId) : query.is('organization_id', null);
    const { data: existing, error: tableErr } = await query.maybeSingle();

    if (!tableErr) {
      if (existing) {
        await (admin as any)
          .from('saas_ai_usage_ledger')
          .update({
            calls_count: (existing.calls_count || 0) + 1,
            prompt_tokens: Number(existing.prompt_tokens || 0) + input.promptTokens,
            output_tokens: Number(existing.output_tokens || 0) + input.outputTokens,
            estimated_cost_usd: Number(existing.estimated_cost_usd || 0) + costUsd,
            estimated_cost_clp: Number(existing.estimated_cost_clp || 0) + costClp,
            updated_at: new Date().toISOString(),
          })
          .eq('id', existing.id);
      } else {
        await (admin as any).from('saas_ai_usage_ledger').insert({
          usage_date: usageDate,
          organization_id: orgId,
          task_key: input.taskKey,
          model: input.model,
          calls_count: 1,
          prompt_tokens: input.promptTokens,
          output_tokens: input.outputTokens,
          estimated_cost_usd: costUsd,
          estimated_cost_clp: costClp,
        });
      }

      const { data: monthRows } = await (admin as any)
        .from('saas_ai_usage_ledger')
        .select('estimated_cost_usd')
        .gte('usage_date', `${periodYm}-01`)
        .lt('usage_date', nextMonthYm);

      const monthUsd = (monthRows || []).reduce(
        (acc: number, r: any) => acc + Number(r.estimated_cost_usd || 0),
        0
      );
      if (monthUsd > 0) {
        const geminiVendor = DEFAULT_SAAS_VENDORS.find((v) => v.id === 'gemini_api');
        await upsertSaasExpense({
          period_ym: periodYm,
          vendor_id: 'gemini_api',
          provider_name: 'Google Gemini API / Cloud',
          provider_rut_or_tax_id: geminiVendor?.vendor_rut || '55.555.555-5',
          category: 'Inteligencia Artificial & OCR',
          tax_treatment: geminiVendor?.tax_treatment || 'dte_46_cambio_sujeto',
          currency: 'USD',
          amount_original: Number(monthUsd.toFixed(4)),
          fx_rate_clp: fx,
          status: 'accrued',
          source: 'telemetry_ai',
          notes: 'Consolidación automática desde tokens reales de GEMINI_API_KEY.',
        });
      }
      return;
    }

    const { hqOrg, ledger } = await readFallbackLedger(admin);
    if (!hqOrg) return;
    const idx = ledger.aiUsage.findIndex(
      (a) =>
        a.usage_date === usageDate &&
        a.organization_id === orgId &&
        a.task_key === input.taskKey &&
        a.model === input.model
    );
    if (idx >= 0) {
      const cur = ledger.aiUsage[idx];
      cur.calls_count += 1;
      cur.prompt_tokens += input.promptTokens;
      cur.output_tokens += input.outputTokens;
      cur.estimated_cost_usd = Number((cur.estimated_cost_usd + costUsd).toFixed(6));
      cur.estimated_cost_clp += costClp;
    } else {
      ledger.aiUsage.unshift({
        id: crypto.randomUUID(),
        usage_date: usageDate,
        organization_id: orgId,
        task_key: input.taskKey,
        model: input.model,
        calls_count: 1,
        prompt_tokens: input.promptTokens,
        output_tokens: input.outputTokens,
        estimated_cost_usd: costUsd,
        estimated_cost_clp: costClp,
      });
    }
    await writeFallbackLedger(admin, hqOrg, ledger);
  } catch (err) {
    console.warn('recordAiUsageTelemetry warning:', err);
  }
}

/**
 * Registra automáticamente en /saas-hq la cola DTE (33 o 39) y la comisión Khipu
 * al confirmarse un pago de suscripción de cliente.
 */
export async function recordKhipuBillingAccounting(
  paymentRow: BillingPayment,
  org: Organization | null
): Promise<void> {
  try {
    const admin = createAdminClient();
    const state = await getSaasHqState();
    const periodYm = getSantiagoPeriodYm(paymentRow.paid_at || paymentRow.created_at || new Date());
    const totalClp = Math.round(Number(paymentRow.amount_clp || 0));
    if (totalClp <= 0) return;

    const netoClp = Math.round(totalClp / 1.19);
    const ivaClp = Math.max(0, totalClp - netoClp);
    const taxProfile = resolveEffectiveTaxProfile(org, paymentRow.tax_profile ?? null);
    const dteType: 33 | 39 = isValidDte33Profile(taxProfile) ? 33 : 39;

    let existingDte = state.dteQueue.find((d) => d.billing_payment_id === paymentRow.id);
    if (!existingDte && state.usingDatabaseTables) {
      const { data: dbExisting } = await (admin as any)
        .from('saas_dte_queue')
        .select('id')
        .eq('billing_payment_id', paymentRow.id)
        .limit(1)
        .maybeSingle();
      if (dbExisting?.id) {
        existingDte = dbExisting as SaasDteQueueItem;
      }
    }

    if (!existingDte) {
      const counterpartyRut =
        taxProfile.billing_rut ||
        (org?.rut && validateRutCL(org.rut) ? formatRutCL(org.rut) : null) ||
        '66.666.666-6';
      const counterpartyName =
        taxProfile.billing_legal_name ||
        org?.legal_name ||
        org?.name ||
        'Cliente Suscriptor FIGURA';
      const counterpartyEmail =
        taxProfile.billing_email ||
        paymentRow.payer_email ||
        org?.contact_email ||
        null;

      const dteItem: SaasDteQueueItem = {
        id: crypto.randomUUID(),
        period_ym: periodYm,
        direction: 'sale',
        dte_type: dteType,
        billing_payment_id: paymentRow.id,
        organization_id: paymentRow.organization_id,
        counterparty_rut: counterpartyRut,
        counterparty_name: counterpartyName,
        counterparty_giro: taxProfile.billing_giro ?? null,
        counterparty_address: taxProfile.billing_address ?? null,
        counterparty_comuna: taxProfile.billing_comuna ?? null,
        counterparty_email: counterpartyEmail,
        description: `Suscripción FIGURA ERP (${paymentRow.tier}) · Tx ${paymentRow.transaction_id}`,
        neto_clp: netoClp,
        iva_clp: ivaClp,
        total_clp: totalClp,
        status: 'pending_sii',
        retry_count: 0,
        created_at: new Date().toISOString(),
      };

      const [{ emitOrGenerateBillingDocument, BILLING_DOCUMENTS_BUCKET }, { computeDteBackoffNextRetryAt }, mailer] =
        await Promise.all([
          import('@/lib/sii-dte-provider'),
          import('@/lib/dte-retry-queue'),
          import('@/lib/autonomous-mailer'),
        ]);

      const docResult = await emitOrGenerateBillingDocument(dteItem, {
        admin,
        reference: paymentRow.transaction_id,
      });

      const nowIso = new Date().toISOString();
      dteItem.status = docResult.status;
      dteItem.provider = docResult.provider;
      dteItem.provider_ref = docResult.providerRef ?? null;
      dteItem.pdf_storage_path = docResult.pdfStoragePath ?? null;
      dteItem.last_error = docResult.error ?? null;
      dteItem.updated_at = nowIso;

      if (docResult.status === 'emitted') {
        dteItem.sii_folio = docResult.siiFolio ?? null;
        dteItem.emitted_at = nowIso;
      } else if (docResult.status === 'failed_retryable') {
        dteItem.retry_count = 1;
        dteItem.next_retry_at = computeDteBackoffNextRetryAt(1);
      } else if (docResult.status === 'failed_permanent') {
        dteItem.retry_count = 1;
        dteItem.next_retry_at = null;
        dteItem.alert_sent_at = nowIso;
      }

      if (state.usingDatabaseTables) {
        const { error: insertErr } = await (admin as any)
          .from('saas_dte_queue')
          .insert(dteItem);

        if (
          insertErr &&
          insertErr.code !== '23505' &&
          (insertErr.code === '42703' ||
            insertErr.code === 'PGRST204' ||
            String(insertErr.message || '').toLowerCase().includes('column'))
        ) {
          await (admin as any).from('saas_dte_queue').insert({
            id: dteItem.id,
            period_ym: dteItem.period_ym,
            direction: dteItem.direction,
            dte_type: dteItem.dte_type,
            billing_payment_id: dteItem.billing_payment_id,
            organization_id: dteItem.organization_id,
            counterparty_rut: dteItem.counterparty_rut,
            counterparty_name: dteItem.counterparty_name,
            description: dteItem.description,
            neto_clp: dteItem.neto_clp,
            iva_clp: dteItem.iva_clp,
            total_clp: dteItem.total_clp,
            status: dteItem.status === 'emitted' ? 'emitted' : 'pending_sii',
            sii_folio: dteItem.sii_folio ?? null,
            emitted_at: dteItem.emitted_at ?? null,
            created_at: dteItem.created_at,
          });
        }
      } else {
        const { hqOrg, ledger } = await readFallbackLedger(admin);
        if (hqOrg) {
          ledger.dteQueue.unshift(dteItem);
          await writeFallbackLedger(admin, hqOrg, ledger);
        }
      }

      if (docResult.status === 'failed_permanent') {
        try {
          await mailer.sendFounderCriticalAlertEmail({
            alertKey: `dte_failed_permanent_${dteItem.id}`,
            title: `Fallo inmediato DTE ${dteType} (${counterpartyName})`,
            summary: `El documento DTE ${dteType} asociado a Tx ${paymentRow.transaction_id} falló de forma no reintentable.`,
            details: {
              dteId: dteItem.id,
              dteType,
              transactionId: paymentRow.transaction_id,
              provider: docResult.provider,
              error: docResult.error || 'Error desconocido',
            },
          });
        } catch {
          // Non-blocking alert
        }
      } else if (
        (docResult.status === 'emitted' || docResult.status === 'receipt_only') &&
        counterpartyEmail &&
        counterpartyEmail.includes('@')
      ) {
        try {
          const docLabel =
            docResult.status === 'emitted'
              ? dteType === 33
                ? 'Factura Electrónica (DTE 33)'
                : 'Boleta Electrónica (DTE 39)'
              : 'Comprobante de Pago';
          const folioLabel = docResult.siiFolio || paymentRow.transaction_id;
          await mailer.sendCustomerInvoiceEmail({
            to: counterpartyEmail,
            orgName: counterpartyName,
            rut: counterpartyRut,
            documentLabel: docLabel,
            folio: folioLabel,
            periodYm,
            netoClp,
            ivaClp,
            totalClp,
            pdfBase64: docResult.pdfBase64,
            pdfBucket: BILLING_DOCUMENTS_BUCKET,
            pdfStoragePath: docResult.pdfStoragePath,
            dteId: dteItem.id,
          });
        } catch {
          // Non-blocking customer email
        }
      }
    }

    // Comisión estimada Khipu (~1.49% + IVA o $350-$500 CLP piso; usa 1.49% bruto estándar)
    const estimatedKhipuFeeClp = Math.max(417, Math.round(totalClp * 0.0149 * 1.19));
    await upsertSaasExpense({
      period_ym: periodYm,
      vendor_id: 'khipu_gateway',
      provider_name: `Comisión Khipu (${org?.name || 'Cliente'})`,
      provider_rut_or_tax_id: '76.197.434-3',
      category: 'Recaudación CLP',
      tax_treatment: 'factura_afecta_cl',
      invoice_number: paymentRow.transaction_id,
      currency: 'CLP',
      amount_original: estimatedKhipuFeeClp,
      fx_rate_clp: 1,
      status: 'accrued',
      source: 'khipu_fee',
      notes: `Comisión estimada automática sobre cobro Khipu $${totalClp.toLocaleString('es-CL')} CLP.`,
    });
  } catch (err) {
    console.warn('recordKhipuBillingAccounting warning:', err);
  }
}

/**
 * Devenga automáticamente las suscripciones recurrentes activas (Vercel, Supabase, etc.)
 * cuya fecha de facturación ya se cumplió en el mes vigente de Santiago.
 */
export async function accrueDueRecurringVendorsForMonth(
  periodYm: string,
  santiagoDayOfMonth: number,
  usdClpRate: number
): Promise<number> {
  const state = await getSaasHqState();
  let accruedCount = 0;

  for (const vendor of state.vendors) {
    if (!vendor.is_active) continue;
    if (vendor.id === 'gemini_api' || vendor.id === 'khipu_gateway') continue;
    if (Number(vendor.default_amount || 0) <= 0) continue;
    if (santiagoDayOfMonth < vendor.billing_day) continue;

    const alreadyExists = state.expenses.some(
      (e) => e.period_ym === periodYm && e.vendor_id === vendor.id
    );
    if (alreadyExists) continue;

    await upsertSaasExpense({
      period_ym: periodYm,
      vendor_id: vendor.id,
      provider_name: vendor.name,
      provider_rut_or_tax_id: vendor.vendor_rut || '55.555.555-5',
      category: vendor.category,
      tax_treatment: vendor.tax_treatment,
      currency: vendor.currency,
      amount_original: Number(vendor.default_amount),
      fx_rate_clp: vendor.currency === 'USD' ? usdClpRate : 1,
      status: 'accrued',
      source: 'recurring_auto',
      due_date: `${periodYm}-${String(vendor.billing_day).padStart(2, '0')}`,
      notes: 'Devengo automático mensual programado.',
    });
    accruedCount += 1;
  }

  return accruedCount;
}

export async function upsertTaxPeriodMeta(
  periodYm: string,
  patch: Partial<SaasTaxPeriodMeta>
): Promise<void> {
  const admin = createAdminClient();
  const state = await getSaasHqState();
  const existing = state.taxPeriods.find((t) => t.period_ym === periodYm);
  const next: SaasTaxPeriodMeta = {
    period_ym: periodYm,
    ppm_rate_pct: existing?.ppm_rate_pct ?? 1.0,
    remanente_manual_clp: existing?.remanente_manual_clp ?? null,
    status: existing?.status || 'open',
    f29_folio: existing?.f29_folio ?? null,
    paid_amount_clp: existing?.paid_amount_clp ?? null,
    paid_at: existing?.paid_at ?? null,
    last_reminder_sent_at: existing?.last_reminder_sent_at ?? null,
    ...patch,
  };

  if (state.usingDatabaseTables) {
    await (admin as any)
      .from('saas_tax_periods')
      .upsert({ ...next, updated_at: new Date().toISOString() }, { onConflict: 'period_ym' });
    return;
  }

  const { hqOrg, ledger } = await readFallbackLedger(admin);
  if (!hqOrg) return;
  const idx = ledger.taxPeriods.findIndex((t) => t.period_ym === periodYm);
  if (idx >= 0) ledger.taxPeriods[idx] = next;
  else ledger.taxPeriods.push(next);
  await writeFallbackLedger(admin, hqOrg, ledger);
}

export async function markDteQueueEmitted(
  id: string,
  siiFolio: string
): Promise<void> {
  const admin = createAdminClient();
  const state = await getSaasHqState();
  const nowIso = new Date().toISOString();

  if (state.usingDatabaseTables) {
    await (admin as any)
      .from('saas_dte_queue')
      .update({ status: 'emitted', sii_folio: siiFolio, emitted_at: nowIso })
      .eq('id', id);
    return;
  }

  const { hqOrg, ledger } = await readFallbackLedger(admin);
  if (!hqOrg) return;
  const target = ledger.dteQueue.find((d) => d.id === id);
  if (target) {
    target.status = 'emitted';
    target.sii_folio = siiFolio;
    target.emitted_at = nowIso;
    await writeFallbackLedger(admin, hqOrg, ledger);
  }
}

export async function appendAutomationLog(
  entry: Omit<SaasAutomationLog, 'id' | 'created_at'> & { payload?: Record<string, unknown> }
): Promise<void> {
  try {
    const admin = createAdminClient();
    const state = await getSaasHqState();
    const row: SaasAutomationLog = {
      id: crypto.randomUUID(),
      job_type: entry.job_type,
      status: entry.status,
      recipient: entry.recipient ?? null,
      subject: entry.subject ?? null,
      summary: entry.summary,
      created_at: new Date().toISOString(),
    };

    if (state.usingDatabaseTables) {
      await (admin as any).from('saas_automation_logs').insert({
        ...row,
        payload: entry.payload || {},
      });
      return;
    }

    const { hqOrg, ledger } = await readFallbackLedger(admin);
    if (!hqOrg) return;
    ledger.automationLogs.unshift(row);
    await writeFallbackLedger(admin, hqOrg, ledger);
  } catch {
    // Non-blocking audit log
  }
}

export function getHqSlugConstant() {
  return FIGURA_HQ_ORG_SLUG;
}

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient, getAuthenticatedContext } from '@/lib/supabase/admin';
import { SUPER_ADMIN_EMAIL } from '@/lib/constants';
import { getDailyFxRates } from '@/lib/fx-rates';
import { getSantiagoDateParts } from '@/lib/santiago-date';
import {
  computeChronologicalF29Ledger,
  getPreviousPeriodYm,
  getSantiagoPeriodYm,
} from '@/lib/saas-finance-engine';
import {
  accrueDueRecurringVendorsForMonth,
  appendAutomationLog,
  deleteSaasExpense,
  getSaasHqState,
  markDteQueueEmitted,
  saveSaasVendor,
  upsertSaasExpense,
  upsertTaxPeriodMeta,
} from '@/lib/saas-hq-storage';
import { sendF29ReminderEmail } from '@/lib/autonomous-mailer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const TaxTreatmentEnum = z.enum([
  'dte_46_cambio_sujeto',
  'factura_afecta_cl',
  'invoice_sin_rut_alerta',
  'factura_exenta_cl',
]);

const CreateExpenseSchema = z.object({
  period_ym: z.string().regex(/^\d{4}-\d{2}$/),
  vendor_id: z.string().nullable().optional(),
  provider_name: z.string().trim().min(2).max(120),
  provider_rut_or_tax_id: z.string().trim().max(40).default('55.555.555-5'),
  category: z.string().trim().max(80).default('Infraestructura Cloud'),
  tax_treatment: TaxTreatmentEnum,
  invoice_number: z.string().trim().max(60).nullable().optional(),
  currency: z.enum(['USD', 'CLP']),
  amount_original: z.number().min(0),
  fx_rate_clp: z.number().min(1).optional(),
  amountIsGrossClp: z.boolean().optional(),
  status: z.enum(['accrued', 'verified_ocr', 'paid']).default('paid'),
  notes: z.string().max(400).nullable().optional(),
});

const PatchActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('update_vendor'),
    id: z.string().min(1),
    is_active: z.boolean().optional(),
    default_amount: z.number().min(0).optional(),
    billing_day: z.number().int().min(1).max(28).optional(),
    tax_treatment: TaxTreatmentEnum.optional(),
    vendor_rut: z.string().trim().max(40).optional(),
  }),
  z.object({
    action: z.literal('update_expense'),
    id: z.string().min(1),
    tax_treatment: TaxTreatmentEnum.optional(),
    status: z.enum(['accrued', 'verified_ocr', 'paid']).optional(),
    dte46_folio: z.string().trim().max(60).nullable().optional(),
    invoice_number: z.string().trim().max(60).nullable().optional(),
  }),
  z.object({
    action: z.literal('update_f29_meta'),
    period_ym: z.string().regex(/^\d{4}-\d{2}$/),
    ppm_rate_pct: z.number().min(0).max(25).optional(),
    remanente_manual_clp: z.number().min(0).nullable().optional(),
    status: z.enum(['open', 'ready_to_pay', 'paid']).optional(),
    f29_folio: z.string().trim().max(60).nullable().optional(),
    paid_amount_clp: z.number().min(0).nullable().optional(),
  }),
  z.object({
    action: z.literal('mark_dte_emitted'),
    id: z.string().min(1),
    sii_folio: z.string().trim().min(1).max(60),
  }),
  z.object({
    action: z.literal('run_autonomous_sync'),
    sendTestF29Email: z.boolean().optional(),
  }),
]);

async function requireSuperAdmin(req: NextRequest) {
  const ctx = await getAuthenticatedContext(req);
  const isSuper =
    Boolean(ctx?.profile?.is_super_admin) ||
    (ctx?.email || '').toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();
  if (!ctx || !isSuper) return null;
  return ctx;
}

export async function POST(req: NextRequest) {
  const ctx = await requireSuperAdmin(req);
  if (!ctx) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 403 });
  }

  try {
    const raw = await req.json();
    const parsed = CreateExpenseSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message || 'Datos inválidos.' },
        { status: 400 }
      );
    }

    const fx = await getDailyFxRates();
    const d = parsed.data;
    const saved = await upsertSaasExpense({
      period_ym: d.period_ym,
      vendor_id: d.vendor_id ?? null,
      provider_name: d.provider_name,
      provider_rut_or_tax_id: d.provider_rut_or_tax_id,
      category: d.category,
      tax_treatment: d.tax_treatment,
      invoice_number: d.invoice_number ?? null,
      currency: d.currency,
      amount_original: d.amount_original,
      fx_rate_clp: d.currency === 'USD' ? d.fx_rate_clp || fx.usdClp : 1,
      amountIsGrossClp: d.amountIsGrossClp,
      status: d.status,
      source: 'manual',
      paid_at: d.status === 'paid' ? new Date().toISOString() : null,
      notes: d.notes ?? null,
    });

    return NextResponse.json({ success: true, expense: saved });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Error guardando gasto.' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const ctx = await requireSuperAdmin(req);
  if (!ctx) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 403 });
  }

  try {
    const raw = await req.json();
    const parsed = PatchActionSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message || 'Solicitud inválida.' },
        { status: 400 }
      );
    }

    const payload = parsed.data;
    if (payload.action === 'update_vendor') {
      await saveSaasVendor(payload);
      return NextResponse.json({ success: true });
    }

    if (payload.action === 'update_expense') {
      const state = await getSaasHqState();
      const target = state.expenses.find((e) => e.id === payload.id);
      if (!target) {
        return NextResponse.json({ error: 'Registro no encontrado.' }, { status: 404 });
      }
      const updated = await upsertSaasExpense({
        ...target,
        tax_treatment: payload.tax_treatment ?? target.tax_treatment,
        status: payload.status ?? target.status,
        dte46_folio:
          payload.dte46_folio !== undefined ? payload.dte46_folio : target.dte46_folio,
        invoice_number:
          payload.invoice_number !== undefined ? payload.invoice_number : target.invoice_number,
        paid_at:
          payload.status === 'paid' && !target.paid_at
            ? new Date().toISOString()
            : target.paid_at,
      });
      return NextResponse.json({ success: true, expense: updated });
    }

    if (payload.action === 'update_f29_meta') {
      await upsertTaxPeriodMeta(payload.period_ym, {
        ...(payload.ppm_rate_pct !== undefined ? { ppm_rate_pct: payload.ppm_rate_pct } : {}),
        ...(payload.remanente_manual_clp !== undefined
          ? { remanente_manual_clp: payload.remanente_manual_clp }
          : {}),
        ...(payload.status !== undefined ? { status: payload.status } : {}),
        ...(payload.f29_folio !== undefined ? { f29_folio: payload.f29_folio } : {}),
        ...(payload.paid_amount_clp !== undefined
          ? { paid_amount_clp: payload.paid_amount_clp }
          : {}),
        ...(payload.status === 'paid' ? { paid_at: new Date().toISOString() } : {}),
      });
      return NextResponse.json({ success: true });
    }

    if (payload.action === 'mark_dte_emitted') {
      await markDteQueueEmitted(payload.id, payload.sii_folio);
      return NextResponse.json({ success: true });
    }

    // run_autonomous_sync
    const now = new Date();
    const parts = getSantiagoDateParts(now);
    const currentYm = getSantiagoPeriodYm(now);
    const prevYm = getPreviousPeriodYm(currentYm);
    const fx = await getDailyFxRates();
    const accrued = await accrueDueRecurringVendorsForMonth(currentYm, parts.day, fx.usdClp);

    let emailResult: { status: string; detail?: string } | null = null;
    if (payload.sendTestF29Email) {
      const admin = createAdminClient();
      const [hqState, paymentsRes] = await Promise.all([
        getSaasHqState(),
        admin.from('billing_payments').select('id, organization_id, amount_clp, paid_at, created_at, status'),
      ]);
      const periods = Array.from(
        new Set([prevYm, currentYm, ...hqState.expenses.map((e) => e.period_ym)])
      ).sort();
      const ledger = computeChronologicalF29Ledger({
        periodYms: periods,
        revenues: (paymentsRes.data || []) as any[],
        expenses: hqState.expenses,
        taxPeriodsMeta: hqState.taxPeriods,
        dteQueue: hqState.dteQueue,
      });
      const targetSummary =
        ledger.find((p) => p.periodYm === currentYm) || ledger[ledger.length - 1];
      if (targetSummary) {
        emailResult = await sendF29ReminderEmail(targetSummary, parts.day);
      }
    }

    await appendAutomationLog({
      job_type: 'manual_autonomous_sync',
      status: 'sent',
      summary: `Sincronización manual ejecutada: ${accrued} cargo(s) recurrente(s) devengado(s) a USD $${fx.usdClp}.`,
    });

    return NextResponse.json({ success: true, accrued, emailResult });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Error procesando actualización.' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const ctx = await requireSuperAdmin(req);
  if (!ctx) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 403 });
  }

  const id = req.nextUrl.searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: 'Falta parámetro id.' }, { status: 400 });
  }

  await deleteSaasExpense(id);
  return NextResponse.json({ success: true });
}

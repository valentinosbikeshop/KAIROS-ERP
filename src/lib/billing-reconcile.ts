import { getKhipuPaymentStatus, isKhipuConfigured } from '@/lib/khipu';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  claimAndActivateBillingPayment,
  findBillingPayment,
  type BillingPaymentRecord,
} from '@/lib/saas-storage';
import type { BillingPayment } from '@/types/database';

export type ReconcilePaymentOutcome =
  | 'activated'
  | 'already_paid'
  | 'pending'
  | 'not_found'
  | 'amount_mismatch'
  | 'currency_mismatch'
  | 'unconfigured';

export interface ReconcilePaymentResult {
  outcome: ReconcilePaymentOutcome;
  tier?: string;
  periodEnd?: string | null;
  paymentRow?: BillingPayment;
  khipuStatus?: string;
}

/**
 * Reconcilia de forma autoritativa contra Khipu API v3 un pago de suscripción de la organización.
 * Reutilizado por `/api/billing/verify`, el botón determinístico sin IA y el Agente IA de Soporte.
 */
export async function reconcileOrganizationKhipuPayment(params: {
  organizationId: string;
  paymentId?: string;
  transactionId?: string;
  lookbackHours?: number;
}): Promise<ReconcilePaymentResult> {
  const { organizationId, paymentId, transactionId, lookbackHours = 72 } = params;

  let paymentRow: BillingPaymentRecord | null = null;
  if (paymentId || transactionId) {
    paymentRow = await findBillingPayment({
      paymentId,
      transactionId,
      organizationId,
    });
  } else {
    const admin = createAdminClient();
    const cutoffIso = new Date(Date.now() - lookbackHours * 3_600_000).toISOString();
    const { data } = await (admin as any)
      .from('billing_payments')
      .select('*')
      .eq('organization_id', organizationId)
      .in('status', ['pending', 'paid'])
      .gte('created_at', cutoffIso)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (data) {
      paymentRow = { ...(data as BillingPayment), source: 'table' };
    }
  }

  if (!paymentRow) {
    return { outcome: 'not_found' };
  }

  if (paymentRow.status === 'paid') {
    return {
      outcome: 'already_paid',
      tier: paymentRow.tier,
      periodEnd: paymentRow.period_end ?? null,
      paymentRow,
    };
  }

  if (!isKhipuConfigured() || !paymentRow.khipu_payment_id) {
    return {
      outcome: 'unconfigured',
      tier: paymentRow.tier,
      paymentRow,
      khipuStatus: paymentRow.status,
    };
  }

  const khipuStatus = await getKhipuPaymentStatus(paymentRow.khipu_payment_id);
  if (khipuStatus.status !== 'done') {
    return {
      outcome: 'pending',
      tier: paymentRow.tier,
      paymentRow,
      khipuStatus: khipuStatus.status,
    };
  }

  if (khipuStatus.currency && khipuStatus.currency.toUpperCase() !== 'CLP') {
    return {
      outcome: 'currency_mismatch',
      tier: paymentRow.tier,
      paymentRow,
      khipuStatus: khipuStatus.status,
    };
  }

  if (
    khipuStatus.amount !== undefined &&
    Math.round(Number(khipuStatus.amount)) !== Math.round(Number(paymentRow.amount_clp))
  ) {
    return {
      outcome: 'amount_mismatch',
      tier: paymentRow.tier,
      paymentRow,
      khipuStatus: khipuStatus.status,
    };
  }

  const claim = await claimAndActivateBillingPayment(paymentRow);
  return {
    outcome: claim.alreadyProcessed ? 'already_paid' : 'activated',
    tier: paymentRow.tier,
    periodEnd: claim.periodEnd,
    paymentRow,
    khipuStatus: khipuStatus.status,
  };
}

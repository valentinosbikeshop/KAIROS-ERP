import { NextRequest, NextResponse } from 'next/server';
import {
  KHIPU_WEBHOOK_MAX_BYTES,
  getKhipuPaymentStatus,
  isKhipuConfigured,
  verifyKhipuWebhookSignature,
} from '@/lib/khipu';
import { calculateCheckoutAmountClp, type BillingCycle } from '@/lib/entitlements';
import {
  claimAndActivateBillingPayment,
  fetchPlansAndAddonsServer,
  findBillingPayment,
  markBillingPaymentFailed,
} from '@/lib/saas-storage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Webhook oficial de Khipu API v3.
 * Verifica firma HMAC-SHA256 con X-Khipu-Signature sobre el raw body,
 * valida monto/moneda y reclama atómicamente la orden sin TOCTOU.
 */
export async function POST(req: NextRequest) {
  try {
    const contentLengthHeader = req.headers.get('content-length');
    if (contentLengthHeader && Number(contentLengthHeader) > KHIPU_WEBHOOK_MAX_BYTES) {
      return NextResponse.json({ error: 'Payload demasiado extenso.' }, { status: 413 });
    }

    const rawBody = await req.text();
    if (Buffer.byteLength(rawBody, 'utf8') > KHIPU_WEBHOOK_MAX_BYTES) {
      return NextResponse.json({ error: 'Payload demasiado extenso.' }, { status: 413 });
    }

    const signatureHeader = req.headers.get('x-khipu-signature');

    if (!verifyKhipuWebhookSignature(rawBody, signatureHeader)) {
      return NextResponse.json({ error: 'Firma Khipu inválida o faltante.' }, { status: 401 });
    }

    const event = JSON.parse(rawBody);
    const paymentId: string | undefined = event.payment_id || event.data?.payment_id;
    const transactionId: string | undefined = event.transaction_id || event.data?.transaction_id;
    const eventType: string = String(event.type || event.status || '').toLowerCase();
    const webhookCurrency: string | undefined = event.currency || event.data?.currency;
    const webhookAmount = event.amount ?? event.data?.amount;

    if (!paymentId && !transactionId) {
      return NextResponse.json({ received: true, ignored: 'Sin identificador de pago' });
    }

    if (
      transactionId &&
      !String(transactionId).startsWith('FIGURA-') &&
      !String(transactionId).startsWith('KAIROS-')
    ) {
      return NextResponse.json({
        received: true,
        ignored: 'Transacción fuera del ámbito SaaS',
      });
    }

    const paymentRow = await findBillingPayment({ paymentId, transactionId });
    if (!paymentRow) {
      return NextResponse.json({ received: true, ignored: 'Transacción no registrada' });
    }

    if (paymentRow.status === 'paid') {
      return NextResponse.json({ received: true, idempotent: true });
    }

    const SUCCESS_EVENT_TYPES = new Set([
      'conciliated',
      'done',
      'paid',
      'payment.conciliated',
      'payment.done',
      'payment.paid',
      'khipu.payment.conciliated',
      'khipu.payment.done',
    ]);
    const FAILED_EVENT_TYPES = new Set([
      'rejected',
      'expired',
      'canceled',
      'cancelled',
      'failed',
      'unpaid',
      'payment.rejected',
      'payment.expired',
      'payment.failed',
      'khipu.payment.rejected',
      'khipu.payment.expired',
      'khipu.payment.failed',
    ]);

    const normalizedStatus = String(event.status || '').toLowerCase();
    const isFailed = FAILED_EVENT_TYPES.has(eventType) || FAILED_EVENT_TYPES.has(normalizedStatus);
    const isSuccess =
      !isFailed &&
      (SUCCESS_EVENT_TYPES.has(eventType) ||
        normalizedStatus === 'done' ||
        normalizedStatus === 'conciliated' ||
        Boolean(event.conciliation_date || event.data?.conciliation_date) ||
        (!eventType && !normalizedStatus && Boolean(paymentId)));

    if (isSuccess) {
      if (webhookCurrency && String(webhookCurrency).toUpperCase() !== 'CLP') {
        return NextResponse.json({ error: 'Moneda inválida en webhook' }, { status: 400 });
      }

      const billingCycle: BillingCycle = String(
        paymentRow.transaction_id || transactionId || ''
      ).includes('-ANNUAL-')
        ? 'annual'
        : 'monthly';

      let expectedAmountClp = Number(paymentRow.amount_clp || 0);
      if (!Number.isFinite(expectedAmountClp) || expectedAmountClp <= 0) {
        const { plans, addons } = await fetchPlansAndAddonsServer();
        expectedAmountClp = calculateCheckoutAmountClp(
          paymentRow.tier,
          paymentRow.selected_modules || [],
          plans,
          addons,
          billingCycle
        );
      }

      if (webhookAmount !== undefined && webhookAmount !== null && webhookAmount !== '') {
        const numericAmount = Number(webhookAmount);
        if (
          !Number.isFinite(numericAmount) ||
          Math.round(numericAmount) !== Math.round(expectedAmountClp)
        ) {
          return NextResponse.json(
            { error: 'Monto en webhook no coincide con la orden' },
            { status: 400 }
          );
        }
      }

      // Fuente autoritativa: validar directamente contra Khipu API v3 si está configurada
      const targetPaymentId = paymentId || paymentRow.khipu_payment_id;
      if (isKhipuConfigured() && targetPaymentId) {
        const khipuStatus = await getKhipuPaymentStatus(targetPaymentId);
        if (khipuStatus.status !== 'done') {
          return NextResponse.json({ received: true, pendingVerification: khipuStatus.status });
        }
        if (khipuStatus.currency && khipuStatus.currency.toUpperCase() !== 'CLP') {
          return NextResponse.json({ error: 'Moneda inválida en Khipu API' }, { status: 400 });
        }
        if (
          khipuStatus.amount !== undefined &&
          khipuStatus.amount !== null &&
          String(khipuStatus.amount).trim() !== ''
        ) {
          const apiAmount = Number(khipuStatus.amount);
          if (
            !Number.isFinite(apiAmount) ||
            Math.round(apiAmount) !== Math.round(expectedAmountClp)
          ) {
            return NextResponse.json({ error: 'Monto en Khipu API no coincide' }, { status: 400 });
          }
        }
        if (
          khipuStatus.transaction_id &&
          khipuStatus.transaction_id !== paymentRow.transaction_id
        ) {
          return NextResponse.json({ error: 'transaction_id no coincide' }, { status: 400 });
        }
      }

      const claim = await claimAndActivateBillingPayment(paymentRow, event);
      return NextResponse.json({ received: true, idempotent: claim.alreadyProcessed });
    }

    if (isFailed) {
      // Solo marca esta orden de pago como fallida; nunca bloquea a un cliente con mes vigente activo
      await markBillingPaymentFailed(paymentRow, event);
    }

    return NextResponse.json({ received: true });
  } catch (err: any) {
    console.error('Error POST /api/webhooks/khipu:', err);
    return NextResponse.json({ error: 'Webhook processing error' }, { status: 400 });
  }
}

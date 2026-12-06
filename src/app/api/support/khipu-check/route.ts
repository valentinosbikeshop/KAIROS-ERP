import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { checkDistributedRateLimit } from '@/lib/ai-optimizer';
import { reconcileOrganizationKhipuPayment } from '@/lib/billing-reconcile';
import { SUPER_ADMIN_EMAIL } from '@/lib/constants';
import { canManageBillingSupport, LOCAL_DEMO_ORG_ID } from '@/lib/support-access';
import { logSupportEvent } from '@/lib/support-agent';
import { createAdminClient, getAuthenticatedContext } from '@/lib/supabase/admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const KhipuCheckSchema = z
  .object({
    paymentId: z.string().trim().min(1).max(128).optional(),
    transactionId: z.string().trim().min(1).max(128).optional(),
  })
  .optional();

/**
 * Deterministic 1-click Khipu payment check endpoint ($0 AI cost).
 * Available to ALL non-demo organizations (including `free` and `isExpiredLock`)
 * for roles `owner | admin | finanzas` (and super_admin).
 */
export async function POST(req: NextRequest) {
  try {
    const ctx = await getAuthenticatedContext(req, { allowLocalDemo: false });
    if (!ctx || !ctx.profile?.organization_id || !ctx.organization) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    if (ctx.profile.status !== 'active' || ctx.organization.is_active === false) {
      return NextResponse.json({ error: 'Cuenta o empresa inactiva.' }, { status: 403 });
    }

    if (ctx.organization.is_demo || ctx.organization.id === LOCAL_DEMO_ORG_ID) {
      return NextResponse.json(
        { error: 'La verificación de pagos Khipu no está disponible en modo Demo.' },
        { status: 403 }
      );
    }

    const isSuperAdmin =
      Boolean(ctx.profile.is_super_admin) ||
      ctx.email.trim().toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();

    if (!canManageBillingSupport(ctx.profile.role, isSuperAdmin)) {
      return NextResponse.json(
        { error: 'Solo usuarios con rol Owner, Admin o Finanzas pueden verificar pagos Khipu.' },
        { status: 403 }
      );
    }

    // Rate-limit: 5 checks / 10 minutes per organization
    const rateAllowed = await checkDistributedRateLimit(
      `support_khipu_check:${ctx.organization.id}`,
      5,
      600
    );
    if (!rateAllowed) {
      return NextResponse.json(
        {
          error:
            'Realizó varias verificaciones seguidas. Espere unos minutos antes de volver a consultar Khipu.',
        },
        { status: 429 }
      );
    }

    const rawBody = await req.json().catch(() => ({}));
    const parsed = KhipuCheckSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Parámetros de verificación inválidos.' }, { status: 400 });
    }

    const result = await reconcileOrganizationKhipuPayment({
      organizationId: ctx.organization.id,
      paymentId: parsed.data?.paymentId,
      transactionId: parsed.data?.transactionId,
      lookbackHours: 72,
    });

    const admin = createAdminClient();
    await logSupportEvent(admin, {
      organizationId: ctx.organization.id,
      userId: ctx.userId,
      sessionId: 'deterministic-khipu-check',
      kind: 'khipu_check',
      toolName: 'reconcile_khipu_payment',
      ok: result.outcome !== 'amount_mismatch' && result.outcome !== 'currency_mismatch',
      resolved: result.outcome === 'activated' || result.outcome === 'already_paid',
      payload: { outcome: result.outcome, tier: result.tier ?? null },
    });

    const messages: Record<typeof result.outcome, string> = {
      activated:
        'Pago Khipu confirmado. Su suscripción fue activada inmediatamente y su comprobante fue encolado.',
      already_paid:
        'Su último pago Khipu ya figura acreditado y su plan se encuentra activo.',
      pending:
        'Encontramos una orden reciente, pero Khipu aún la reporta pendiente de acreditación bancaria. Intente nuevamente en 1 o 2 minutos.',
      not_found:
        'No encontramos pagos Khipu registrados para su empresa en las últimas 72 horas. Si aún no realiza el pago, puede iniciar uno desde /billing.',
      amount_mismatch:
        'El monto reportado por Khipu difiere de la orden emitida. Contacte a soporte con su comprobante bancario.',
      currency_mismatch:
        'La moneda del pago reportado no coincide con CLP.',
      unconfigured:
        'La pasarela Khipu no está configurada en este entorno.',
    };

    return NextResponse.json({
      outcome: result.outcome,
      activated: result.outcome === 'activated',
      tier: result.tier ?? null,
      periodEnd: result.periodEnd ?? null,
      khipuStatus: result.khipuStatus ?? null,
      message: messages[result.outcome],
    });
  } catch (err) {
    console.error('Error POST /api/support/khipu-check:', err);
    return NextResponse.json(
      { error: 'Error consultando el estado de pago en Khipu.' },
      { status: 500 }
    );
  }
}

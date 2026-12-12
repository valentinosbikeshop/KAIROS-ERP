import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { reconcileOrganizationKhipuPayment } from '@/lib/billing-reconcile';
import { getAuthenticatedContext } from '@/lib/supabase/admin';
import { checkDistributedRateLimit, extractClientIp } from '@/lib/ai-optimizer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const VerifyBillingSchema = z.object({
  transactionId: z.string().trim().min(1).max(128).optional(),
  paymentId: z.string().trim().min(1).max(128).optional(),
});

const ALLOWED_ROLES = new Set(['owner', 'admin', 'finanzas']);

export async function POST(req: NextRequest) {
  try {
    const ctx = await getAuthenticatedContext(req, { allowLocalDemo: false });
    if (!ctx || !ctx.profile?.organization_id || !ctx.organization) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    if (ctx.profile.status !== 'active' || ctx.organization.is_active === false) {
      return NextResponse.json({ error: 'Cuenta o empresa inactiva.' }, { status: 403 });
    }

    if (!ctx.profile.is_super_admin && !ALLOWED_ROLES.has(ctx.profile.role)) {
      return NextResponse.json(
        { error: 'Solo administración o finanzas pueden verificar pagos.' },
        { status: 403 }
      );
    }

    const clientIp = req.headers ? extractClientIp(req.headers) : 'local';
    const rlOk = await checkDistributedRateLimit(
      `billing_verify:${ctx.profile.organization_id}:${clientIp}`,
      20,
      300
    );
    if (!rlOk) {
      return NextResponse.json(
        { error: 'Demasiadas verificaciones seguidas. Intente nuevamente en unos minutos.' },
        { status: 429 }
      );
    }

    const rawBody = await req.json();
    const parsed = VerifyBillingSchema.safeParse(rawBody);
    if (!parsed.success || (!parsed.data.transactionId && !parsed.data.paymentId)) {
      return NextResponse.json({ error: 'Parámetros de verificación inválidos.' }, { status: 400 });
    }

    const result = await reconcileOrganizationKhipuPayment({
      organizationId: ctx.profile.organization_id,
      transactionId: parsed.data.transactionId,
      paymentId: parsed.data.paymentId,
    });

    switch (result.outcome) {
      case 'not_found':
        return NextResponse.json({ error: 'Transacción no encontrada.' }, { status: 404 });
      case 'already_paid':
        return NextResponse.json({
          verified: true,
          alreadyProcessed: true,
          tier: result.tier,
          periodEnd: result.periodEnd ?? null,
        });
      case 'activated':
        return NextResponse.json({
          verified: true,
          alreadyProcessed: false,
          tier: result.tier,
          periodEnd: result.periodEnd ?? null,
        });
      case 'currency_mismatch':
        return NextResponse.json({ error: 'Moneda de pago inválida.' }, { status: 400 });
      case 'amount_mismatch':
        return NextResponse.json(
          { error: 'Monto pagado no coincide con la orden.' },
          { status: 400 }
        );
      case 'unconfigured':
      case 'pending':
      default:
        return NextResponse.json({
          verified: false,
          status: result.khipuStatus || 'pending',
        });
    }
  } catch (err: any) {
    console.error('Error POST /api/billing/verify:', err);
    return NextResponse.json({ error: 'Error verificando el estado del pago.' }, { status: 500 });
  }
}

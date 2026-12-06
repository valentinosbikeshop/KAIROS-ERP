import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { extractClientIp } from '@/lib/ai-optimizer';
import { LOCAL_DEMO_ORG_ID, resolveSupportAccess } from '@/lib/support-access';
import {
  consumeSupportActionNonce,
  verifySupportActionToken,
} from '@/lib/support-action-token';
import {
  executeConfirmedSupportAction,
  resolveServerSupportContext,
} from '@/lib/support-agent';
import { getAuthenticatedContext } from '@/lib/supabase/admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ActionBodySchema = z.object({
  token: z.string().trim().min(16).max(4096),
  sessionId: z.string().uuid().optional(),
});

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
        { error: 'Acciones de soporte no disponibles en entorno Demo.' },
        { status: 403 }
      );
    }

    const { org, entitlements, isSuperAdmin } = await resolveServerSupportContext(ctx);
    const access = resolveSupportAccess(entitlements, org, ctx.profile.role, isSuperAdmin);
    if (access.mode !== 'ai') {
      return NextResponse.json(
        { error: 'Esta acción requiere una suscripción paga activa.', mode: 'static' },
        { status: 403 }
      );
    }

    const rawBody = await req.json().catch(() => null);
    const parsed = ActionBodySchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Token de confirmación inválido.' }, { status: 400 });
    }

    const verified = verifySupportActionToken(parsed.data.token, {
      orgId: org.id,
      userId: ctx.userId,
      sessionId: parsed.data.sessionId,
    });

    if (!verified.ok) {
      return NextResponse.json({ error: verified.error }, { status: 403 });
    }

    // One-time nonce consumption (prevents replay attacks)
    const nonceFresh = await consumeSupportActionNonce(verified.payload.jti);
    if (!nonceFresh) {
      return NextResponse.json(
        { error: 'Esta confirmación ya fue ejecutada anteriormente.' },
        { status: 409 }
      );
    }

    const result = await executeConfirmedSupportAction({
      ctx,
      org,
      payload: verified.payload,
      isSuperAdmin,
      ipAddress: extractClientIp(req.headers),
    });

    return NextResponse.json(
      {
        ok: result.ok,
        message: result.message,
        ...(result.refreshOrg ? { refreshOrg: true } : {}),
        ...(result.ticket ? { ticket: result.ticket } : {}),
      },
      { status: result.ok ? 200 : 400 }
    );
  } catch (err) {
    console.error('Error POST /api/support/action:', err);
    return NextResponse.json(
      { error: 'Error ejecutando la acción confirmada de soporte.' },
      { status: 500 }
    );
  }
}

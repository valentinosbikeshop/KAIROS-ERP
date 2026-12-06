import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { checkDistributedRateLimit } from '@/lib/ai-optimizer';
import { getSantiagoDateString } from '@/lib/santiago-date';
import {
  getNextSantiagoDayResetIso,
  resolveSupportAccess,
  SUPPORT_BURST_LIMIT_PER_MINUTE,
  SUPPORT_MAX_MESSAGE_CHARS,
  SUPPORT_MAX_MESSAGES,
} from '@/lib/support-access';
import {
  createOutageEscalationToken,
  detectOffTopicSupportPrompt,
  logSupportEvent,
  resolveServerSupportContext,
  runSupportAgentTurn,
} from '@/lib/support-agent';
import { createAdminClient, getAuthenticatedContext } from '@/lib/supabase/admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SupportChatBodySchema = z.object({
  sessionId: z.string().uuid('Identificador de sesión inválido.'),
  messages: z
    .array(
      z.object({
        role: z.enum(['user', 'model']),
        text: z
          .string()
          .trim()
          .min(1, 'El mensaje no puede estar vacío.')
          .max(
            SUPPORT_MAX_MESSAGE_CHARS,
            `El mensaje excede el máximo de ${SUPPORT_MAX_MESSAGE_CHARS} caracteres.`
          ),
      })
    )
    .min(1)
    .max(SUPPORT_MAX_MESSAGES),
  pathname: z.string().trim().max(120).optional(),
});

async function readDailySupportUsed(
  admin: ReturnType<typeof createAdminClient>,
  organizationId: string
): Promise<number> {
  try {
    const today = getSantiagoDateString();
    const { data, error } = await (admin as any)
      .from('support_ai_daily_usage')
      .select('messages_used')
      .eq('organization_id', organizationId)
      .eq('usage_date', today)
      .maybeSingle();
    if (!error && data && typeof data.messages_used === 'number') {
      return data.messages_used;
    }
  } catch {
    // Graceful fallback if migration not yet applied
  }
  return 0;
}

export async function GET(req: NextRequest) {
  try {
    const ctx = await getAuthenticatedContext(req, { allowLocalDemo: false });
    if (!ctx || !ctx.profile?.organization_id || !ctx.organization) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }
    if (ctx.profile.status !== 'active' || ctx.organization.is_active === false) {
      return NextResponse.json({ error: 'Cuenta o empresa inactiva.' }, { status: 403 });
    }

    const { org, entitlements, isSuperAdmin } = await resolveServerSupportContext(ctx);
    const access = resolveSupportAccess(entitlements, org, ctx.profile.role, isSuperAdmin);

    if (access.mode !== 'ai') {
      return NextResponse.json({
        mode: 'static',
        reason: access.reason,
        canCheckKhipu: access.canCheckKhipu,
        quota: null,
      });
    }

    const admin = createAdminClient();
    const used = await readDailySupportUsed(admin, org.id);
    const remaining = Math.max(0, access.dailyLimit - used);

    return NextResponse.json({
      mode: 'ai',
      canCheckKhipu: access.canCheckKhipu,
      quota: {
        used,
        limit: access.dailyLimit,
        remaining,
        resetsAt: getNextSantiagoDayResetIso(),
      },
    });
  } catch (err) {
    console.error('Error GET /api/support/chat:', err);
    return NextResponse.json({ error: 'No se pudo consultar el estado de soporte.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  let orgIdForRefund: string | null = null;
  let quotaConsumedViaRpc = false;
  let activeSessionId: string | null = null;

  try {
    // 1. Strict Zero-Trust Auth (allowLocalDemo: false)
    const ctx = await getAuthenticatedContext(req, { allowLocalDemo: false });
    if (!ctx || !ctx.profile?.organization_id || !ctx.organization) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    if (ctx.profile.status !== 'active' || ctx.organization.is_active === false) {
      return NextResponse.json({ error: 'Cuenta o empresa inactiva.' }, { status: 403 });
    }

    // 2. Deterministic $0-Cost Access Gate BEFORE instantiating any LLM client
    const { org, entitlements, plans, addons, isSuperAdmin } =
      await resolveServerSupportContext(ctx);
    const access = resolveSupportAccess(entitlements, org, ctx.profile.role, isSuperAdmin);

    if (access.mode !== 'ai') {
      return NextResponse.json(
        {
          error:
            access.reason === 'demo'
              ? 'El Agente IA de Soporte no está habilitado en el entorno Demo.'
              : access.reason === 'expired'
              ? 'Su suscripción se encuentra vencida. Utilice el Centro de Ayuda o verifique su pago Khipu.'
              : 'El Agente IA de Soporte está disponible en planes pagos activos (desde Operación Esencial).',
          mode: 'static',
          reason: access.reason,
          canCheckKhipu: access.canCheckKhipu,
        },
        { status: 403 }
      );
    }

    // 3. Strict payload validation
    const rawBody = await req.json().catch(() => null);
    const parsed = SupportChatBodySchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || 'Solicitud de soporte inválida.',
        },
        { status: 400 }
      );
    }

    const { sessionId, messages, pathname } = parsed.data;
    activeSessionId = sessionId;
    const lastMessage = messages[messages.length - 1];
    if (lastMessage.role !== 'user') {
      return NextResponse.json(
        { error: 'El último mensaje debe pertenecer al usuario.' },
        { status: 400 }
      );
    }

    // 4. Per-user burst rate limiter (6 msg / min)
    const burstAllowed = await checkDistributedRateLimit(
      `support_burst:${ctx.userId}`,
      SUPPORT_BURST_LIMIT_PER_MINUTE,
      60
    );
    if (!burstAllowed) {
      return NextResponse.json(
        { error: 'Demasiadas consultas seguidas. Espere un momento antes de volver a escribir.' },
        { status: 429 }
      );
    }

    const admin = createAdminClient();
    const resetsAt = getNextSantiagoDayResetIso();

    // 5. Deterministic Pre-LLM Off-Topic & Commercial-Override Guard ($0 API cost)
    const offTopic = detectOffTopicSupportPrompt(lastMessage.text);
    if (offTopic.blocked && offTopic.reply) {
      const currentUsed = await readDailySupportUsed(admin, org.id);
      await logSupportEvent(admin, {
        organizationId: org.id,
        userId: ctx.userId,
        sessionId,
        kind: 'user_msg',
        ok: false,
        payload: { offTopicCategory: offTopic.category, length: lastMessage.text.length },
      });
      return NextResponse.json({
        reply: offTopic.reply,
        toolsUsed: [],
        offTopicBlocked: true,
        quota: {
          used: currentUsed,
          limit: access.dailyLimit,
          remaining: Math.max(0, access.dailyLimit - currentUsed),
          resetsAt,
        },
      });
    }

    // 6. Isolated Atomic Daily Support Quota (independent of commercial ai_calls_used)
    let usedAfter = 0;
    const { data: quotaRpc, error: quotaErr } = await (admin as any).rpc(
      'consume_support_quota',
      {
        p_org: org.id,
        p_limit: access.dailyLimit,
      }
    );

    if (!quotaErr && quotaRpc && typeof quotaRpc === 'object') {
      const allowed = Boolean((quotaRpc as any).allowed);
      usedAfter = Number((quotaRpc as any).used || 0);
      if (!allowed) {
        return NextResponse.json(
          {
            error: `Alcanzó el límite diario de ${access.dailyLimit} consultas de soporte IA para hoy. Se restablece a las 00:00 (hora de Chile).`,
            quota: {
              used: usedAfter,
              limit: access.dailyLimit,
              remaining: 0,
              resetsAt,
            },
          },
          { status: 429 }
        );
      }
      orgIdForRefund = org.id;
      quotaConsumedViaRpc = true;
    } else {
      // Safe fallback if RPC is not migrated yet in a preview environment
      const today = getSantiagoDateString();
      const allowed = await checkDistributedRateLimit(
        `support_daily_fb:${org.id}:${today}`,
        access.dailyLimit,
        86_400
      );
      if (!allowed) {
        return NextResponse.json(
          {
            error: `Alcanzó el límite diario de ${access.dailyLimit} consultas de soporte IA para hoy.`,
            quota: {
              used: access.dailyLimit,
              limit: access.dailyLimit,
              remaining: 0,
              resetsAt,
            },
          },
          { status: 429 }
        );
      }
      usedAfter = 1;
    }

    await logSupportEvent(admin, {
      organizationId: org.id,
      userId: ctx.userId,
      sessionId,
      kind: 'user_msg',
      ok: true,
      payload: { length: lastMessage.text.length, pathname: pathname || null },
    });

    // 7. Execute bounded tool-calling support agent turn
    const turnResult = await runSupportAgentTurn({
      ctx,
      org,
      entitlements,
      plans,
      addons,
      sessionId,
      messages,
      pathname,
      isSuperAdmin,
    });

    return NextResponse.json({
      reply: turnResult.reply,
      toolsUsed: turnResult.toolsUsed,
      ...(turnResult.pendingAction ? { pendingAction: turnResult.pendingAction } : {}),
      ...(turnResult.ticket ? { ticket: turnResult.ticket } : {}),
      quota: {
        used: usedAfter,
        limit: access.dailyLimit,
        remaining: Math.max(0, access.dailyLimit - usedAfter),
        resetsAt,
      },
    });
  } catch (err: any) {
    console.error('Error POST /api/support/chat:', err);

    // Refund daily support message if provider failed after quota reservation
    if (quotaConsumedViaRpc && orgIdForRefund) {
      try {
        const admin = createAdminClient();
        await (admin as any).rpc('refund_support_quota', { p_org: orgIdForRefund });
      } catch {
        // Ignore refund error
      }
    }

    // Attempt to log infra_error and issue an outage report token for graceful fallback
    let outageAction = undefined;
    try {
      const ctx = await getAuthenticatedContext(req, { allowLocalDemo: false });
      if (ctx?.organization?.id && ctx.userId) {
        const admin = createAdminClient();
        const fallbackSessionId = activeSessionId || '00000000-0000-4000-8000-000000000000';
        await logSupportEvent(admin, {
          organizationId: ctx.organization.id,
          userId: ctx.userId,
          sessionId: fallbackSessionId,
          kind: 'assistant',
          ok: false,
          infraError: true,
          resolved: false,
          payload: { error: String(err?.message || 'provider_unavailable').slice(0, 160) },
        });
        outageAction = createOutageEscalationToken({
          orgId: ctx.organization.id,
          userId: ctx.userId,
          sessionId: fallbackSessionId,
        });
      }
    } catch {
      // Ignore fallback token error
    }

    return NextResponse.json(
      {
        error:
          'El Agente IA de Soporte no está disponible temporalmente. Puede utilizar el Centro de Ayuda Estático o reportar la falla técnica.',
        mode: 'static_fallback',
        canReportOutage: Boolean(outageAction),
        ...(outageAction ? { outageAction } : {}),
      },
      { status: 503 }
    );
  }
}

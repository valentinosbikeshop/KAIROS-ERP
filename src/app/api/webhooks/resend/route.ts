import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { checkDistributedRateLimit } from '@/lib/ai-optimizer';
import { appendAutomationLog } from '@/lib/saas-hq-storage';
import {
  RESEND_WEBHOOK_MAX_BYTES,
  parseResendWebhookAction,
  verifySvixWebhookSignature,
} from '@/lib/resend-webhook';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Webhook oficial de Resend (firmado con Svix HMAC-SHA256).
 * Procesa `email.bounced` y `email.complained` para proteger la reputación del dominio.
 */
export async function POST(req: NextRequest) {
  try {
    const contentLengthHeader = req.headers.get('content-length');
    if (contentLengthHeader && Number(contentLengthHeader) > RESEND_WEBHOOK_MAX_BYTES) {
      return NextResponse.json({ error: 'Payload excede límite de 256 KB.' }, { status: 413 });
    }

    const rawBody = await req.text();
    if (Buffer.byteLength(rawBody, 'utf8') > RESEND_WEBHOOK_MAX_BYTES) {
      return NextResponse.json({ error: 'Payload excede límite de 256 KB.' }, { status: 413 });
    }

    const verification = verifySvixWebhookSignature({
      rawBody,
      svixId: req.headers.get('svix-id'),
      svixTimestamp: req.headers.get('svix-timestamp'),
      svixSignature: req.headers.get('svix-signature'),
      secret: process.env.RESEND_WEBHOOK_SECRET,
    });

    if (!verification.ok) {
      const status = verification.code === 'missing_secret' ? 503 : 401;
      return NextResponse.json(
        { error: 'Firma Svix de Resend inválida o no configurada.', code: verification.code },
        { status }
      );
    }

    const isFresh = await checkDistributedRateLimit(
      `svix_replay:${verification.svixId}`,
      1,
      86400
    );
    if (!isFresh) {
      return NextResponse.json({ received: true, duplicate: true });
    }

    let event: any;
    try {
      event = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ error: 'JSON inválido en webhook Resend.' }, { status: 400 });
    }

    const action = parseResendWebhookAction(event);
    const admin = createAdminClient();
    const nowIso = new Date().toISOString();

    if (action.shouldSuppress && action.reason && action.emails.length > 0) {
      const rows = action.emails.map((email) => ({
        email,
        reason: action.reason,
        bounce_sub_type: action.bounceSubType || null,
        diagnostic: action.diagnostic || null,
        svix_id: verification.svixId,
        payload: {
          type: action.eventType,
          email_id: event?.data?.email_id || null,
          created_at: event?.created_at || null,
        },
        suppressed_at: nowIso,
      }));

      await (admin as any)
        .from('saas_email_suppressions')
        .upsert(rows, { onConflict: 'email' });

      await appendAutomationLog({
        job_type: `resend_webhook_${action.eventType.replace(/\./g, '_')}`,
        status: 'sent',
        recipient: action.emails.join(', '),
        summary: `Supresión automática (${action.reason}) aplicada a ${action.emails.length} destinatario(s).`,
        payload: {
          svixId: verification.svixId,
          bounceSubType: action.bounceSubType,
        },
      });

      return NextResponse.json({
        received: true,
        suppressedCount: action.emails.length,
        reason: action.reason,
      });
    }

    await appendAutomationLog({
      job_type: `resend_webhook_${(action.eventType || 'unknown').replace(/\./g, '_')}`,
      status: 'skipped',
      recipient: action.emails.join(', ') || null,
      summary: `Evento Resend (${action.eventType || 'desconocido'}) registrado sin supresión permanente.`,
      payload: {
        svixId: verification.svixId,
        bounceSubType: action.bounceSubType || null,
      },
    });

    return NextResponse.json({ received: true, suppressedCount: 0 });
  } catch (err: any) {
    console.error('Error en POST /api/webhooks/resend:', err);
    return NextResponse.json(
      { error: 'Error interno procesando webhook de Resend.' },
      { status: 500 }
    );
  }
}

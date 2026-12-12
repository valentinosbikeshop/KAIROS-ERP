import crypto from 'crypto';
import { SUPER_ADMIN_EMAIL } from '@/lib/constants';
import { appendAutomationLog } from '@/lib/saas-hq-storage';
import type { SaasF29PeriodSummary } from '@/lib/saas-finance-engine';
import { getSantiagoDateString } from '@/lib/santiago-date';
import { createAdminClient } from '@/lib/supabase/admin';

export function escapeHtml(input: unknown): string {
  return String(input ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function stripHeaderCrlf(input: unknown, maxLength = 256): string {
  return String(input ?? '')
    .replace(/[\r\n\0]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

export function htmlToPlainText(html: string): string {
  return String(html ?? '')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<tr[^>]*>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|li|table|tr)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<td[^>]*>/gi, '  ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function safeSiteUrl(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    if (u.protocol === 'https:' || u.protocol === 'http:') {
      return u.origin;
    }
  } catch {
    // fallback
  }
  const envUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, '');
  if (envUrl) {
    try {
      const parsed = new URL(envUrl);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.origin;
      }
    } catch {
      // ignore invalid env URL
    }
  }
  return 'https://figura.cl';
}

function normalizeRecipientEmail(email: string): string {
  return stripHeaderCrlf(email, 254).toLowerCase();
}

function isSuperAdminRecipient(email: string): boolean {
  return normalizeRecipientEmail(email) === SUPER_ADMIN_EMAIL.trim().toLowerCase();
}

function resolveFromAddress(displayNameOverride?: string | null): string {
  const raw =
    process.env.SAAS_ALERT_FROM_EMAIL?.trim() ||
    'FIGURA <no-responder@notificaciones.figura.cl>';
  if (displayNameOverride && displayNameOverride.trim()) {
    const angleMatch = raw.match(/<([^>]+)>/);
    const emailAddr = stripHeaderCrlf(angleMatch ? angleMatch[1] : raw, 160);
    const safeName = stripHeaderCrlf(displayNameOverride.replace(/["<>]/g, ''), 80);
    if (safeName && emailAddr.includes('@')) {
      return `${safeName} <${emailAddr}>`;
    }
  }
  return stripHeaderCrlf(raw, 200);
}

function resolveReplyToAddress(override?: string | null): string {
  const raw =
    override?.trim() ||
    process.env.SAAS_REPLY_TO_EMAIL?.trim() ||
    'soporte@figura.cl';
  return stripHeaderCrlf(raw, 200);
}

function buildDeterministicIdempotencyKey(jobType: string, to: string, subject: string): string {
  const digest = crypto
    .createHash('sha256')
    .update(`${jobType}|${to}|${subject}|${getSantiagoDateString()}`)
    .digest('hex')
    .slice(0, 24);
  return stripHeaderCrlf(`${jobType}-${digest}`, 128);
}

export function isResendConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.RESEND_API_KEY.trim().length > 0);
}

export interface EmailAttachmentInput {
  filename: string;
  content: string; // base64
  contentType?: string;
}

export interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
  text?: string;
  jobType: string;
  summary: string;
  replyTo?: string;
  fromDisplayName?: string;
  idempotencyKey?: string;
  entityRefId?: string;
  attachments?: EmailAttachmentInput[];
  pdfBucket?: string;
  pdfStoragePath?: string | null;
  attachmentFilename?: string;
  bypassSuppression?: boolean;
  queueOnFailure?: boolean;
}

export type SendEmailResult = {
  status: 'sent' | 'simulated' | 'error' | 'suppressed';
  detail?: string;
  resendId?: string;
};

async function isRecipientSuppressed(
  admin: ReturnType<typeof createAdminClient>,
  normalizedTo: string
): Promise<{ suppressed: boolean; reason?: string }> {
  if (!normalizedTo || isSuperAdminRecipient(normalizedTo)) {
    return { suppressed: false };
  }
  try {
    const { data, error } = await (admin as any)
      .from('saas_email_suppressions')
      .select('reason')
      .eq('email', normalizedTo)
      .maybeSingle();

    if (!error && data) {
      return { suppressed: true, reason: String(data.reason || 'suppressed') };
    }
  } catch {
    // Graceful fallback if table is not yet migrated in environment
  }
  return { suppressed: false };
}

async function downloadAttachmentFromStorage(
  admin: ReturnType<typeof createAdminClient>,
  bucket: string,
  storagePath: string,
  filename: string
): Promise<EmailAttachmentInput | null> {
  try {
    const { data, error } = await admin.storage.from(bucket).download(storagePath);
    if (error || !data) return null;
    const arrayBuf = await data.arrayBuffer();
    if (!arrayBuf || arrayBuf.byteLength === 0) return null;
    return {
      filename: stripHeaderCrlf(filename, 140) || 'documento.pdf',
      content: Buffer.from(arrayBuf).toString('base64'),
      contentType: 'application/pdf',
    };
  } catch {
    return null;
  }
}

async function enqueueEmailRetry(
  admin: ReturnType<typeof createAdminClient>,
  params: {
    jobType: string;
    recipient: string;
    replyTo: string;
    subject: string;
    htmlBody: string;
    textBody: string;
    idempotencyKey: string;
    entityRefId: string;
    pdfBucket?: string;
    pdfStoragePath?: string | null;
    attachmentFilename?: string;
    lastError: string;
  }
): Promise<void> {
  try {
    const nextRetryAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    await (admin as any)
      .from('saas_email_outbox')
      .upsert(
        {
          job_type: stripHeaderCrlf(params.jobType, 100),
          recipient: params.recipient,
          reply_to: params.replyTo,
          subject: params.subject,
          html_body: params.htmlBody,
          text_body: params.textBody,
          idempotency_key: params.idempotencyKey,
          entity_ref_id: params.entityRefId,
          pdf_bucket: params.pdfBucket || null,
          pdf_storage_path: params.pdfStoragePath || null,
          attachment_filename: params.attachmentFilename || null,
          status: 'retry_pending',
          attempts: 0,
          max_attempts: 3,
          next_retry_at: nextRetryAt,
          last_error: stripHeaderCrlf(params.lastError, 400),
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'idempotency_key', ignoreDuplicates: true }
      );
  } catch {
    // Non-blocking queue fallback
  }
}

function isRetryableHttpStatus(statusCode: number): boolean {
  return statusCode === 408 || statusCode === 429 || statusCode >= 500;
}

async function dispatchViaResendApi(params: {
  apiKey: string;
  from: string;
  to: string;
  replyTo: string;
  subject: string;
  html: string;
  text: string;
  idempotencyKey: string;
  entityRefId: string;
  attachments?: EmailAttachmentInput[];
}): Promise<{ ok: true; resendId?: string } | { ok: false; statusCode: number; errorText: string; retryable: boolean }> {
  const payload: Record<string, unknown> = {
    from: params.from,
    to: [params.to],
    reply_to: params.replyTo,
    subject: params.subject,
    html: params.html,
    text: params.text,
    headers: {
      'X-Entity-Ref-ID': params.entityRefId,
    },
  };

  if (params.attachments && params.attachments.length > 0) {
    payload.attachments = params.attachments.map((att) => ({
      filename: stripHeaderCrlf(att.filename, 140) || 'adjunto.pdf',
      content: att.content,
      ...(att.contentType ? { content_type: att.contentType } : {}),
    }));
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${params.apiKey}`,
        'Idempotency-Key': params.idempotencyKey,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10000),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return {
        ok: false,
        statusCode: res.status,
        errorText: errText || `HTTP ${res.status}`,
        retryable: isRetryableHttpStatus(res.status),
      };
    }

    const json = await res.json().catch(() => null);
    return { ok: true, resendId: json?.id ? String(json.id) : undefined };
  } catch (err: any) {
    return {
      ok: false,
      statusCode: 0,
      errorText: err?.message || 'Error de red enviando correo',
      retryable: true,
    };
  }
}

export async function sendAutonomousAlertEmail(
  input: SendEmailInput
): Promise<SendEmailResult> {
  const normalizedTo = normalizeRecipientEmail(input.to);
  const cleanSubject = stripHeaderCrlf(input.subject, 200);
  const cleanReplyTo = resolveReplyToAddress(input.replyTo);
  const from = resolveFromAddress(input.fromDisplayName);
  const plainText = (input.text && input.text.trim()) || htmlToPlainText(input.html);
  const idempotencyKey = stripHeaderCrlf(
    input.idempotencyKey || buildDeterministicIdempotencyKey(input.jobType, normalizedTo, cleanSubject),
    256
  );
  const entityRefId = stripHeaderCrlf(input.entityRefId || idempotencyKey, 160);

  if (!normalizedTo || !normalizedTo.includes('@')) {
    return { status: 'error', detail: 'Destinatario de correo inválido' };
  }

  let admin: ReturnType<typeof createAdminClient> | null = null;
  try {
    if (process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.NEXT_PUBLIC_SUPABASE_URL) {
      admin = createAdminClient();
    }
  } catch {
    admin = null;
  }

  if (admin && !input.bypassSuppression && !isSuperAdminRecipient(normalizedTo)) {
    const suppression = await isRecipientSuppressed(admin, normalizedTo);
    if (suppression.suppressed) {
      await appendAutomationLog({
        job_type: input.jobType,
        status: 'skipped',
        recipient: normalizedTo,
        subject: cleanSubject,
        summary: `Envío omitido por lista de supresión (${suppression.reason}).`,
      });
      return { status: 'suppressed', detail: `Correo suprimido (${suppression.reason})` };
    }
  }

  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    await appendAutomationLog({
      job_type: input.jobType,
      status: 'simulated',
      recipient: normalizedTo,
      subject: cleanSubject,
      summary: `${input.summary} (Simulado localmente: falta RESEND_API_KEY para envío real)`,
    });
    return { status: 'simulated', detail: 'RESEND_API_KEY no configurada' };
  }

  let attachments = input.attachments ? [...input.attachments] : [];
  if (attachments.length === 0 && admin && input.pdfBucket && input.pdfStoragePath) {
    const hydrated = await downloadAttachmentFromStorage(
      admin,
      input.pdfBucket,
      input.pdfStoragePath,
      input.attachmentFilename || 'comprobante-figura.pdf'
    );
    if (hydrated) {
      attachments = [hydrated];
    }
  }

  const result = await dispatchViaResendApi({
    apiKey,
    from,
    to: normalizedTo,
    replyTo: cleanReplyTo,
    subject: cleanSubject,
    html: input.html,
    text: plainText,
    idempotencyKey,
    entityRefId,
    attachments,
  });

  if (!result.ok) {
    if (admin && input.queueOnFailure !== false && result.retryable) {
      await enqueueEmailRetry(admin, {
        jobType: input.jobType,
        recipient: normalizedTo,
        replyTo: cleanReplyTo,
        subject: cleanSubject,
        htmlBody: input.html,
        textBody: plainText,
        idempotencyKey,
        entityRefId,
        pdfBucket: input.pdfBucket,
        pdfStoragePath: input.pdfStoragePath,
        attachmentFilename: input.attachmentFilename,
        lastError: result.errorText,
      });
    }

    await appendAutomationLog({
      job_type: input.jobType,
      status: 'error',
      recipient: normalizedTo,
      subject: cleanSubject,
      summary: `Error Resend (${result.statusCode || 'net'}): ${result.errorText.slice(0, 180)}`,
    });
    return { status: 'error', detail: result.errorText };
  }

  await appendAutomationLog({
    job_type: input.jobType,
    status: 'sent',
    recipient: normalizedTo,
    subject: cleanSubject,
    summary: input.summary,
    payload: result.resendId ? { resendId: result.resendId } : undefined,
  });
  return { status: 'sent', resendId: result.resendId };
}

export async function sendF29ReminderEmail(summary: SaasF29PeriodSummary, santiagoDay: number) {
  const fmt = (n: number) => `$ ${Math.round(n).toLocaleString('es-CL')}`;
  const urgency =
    santiagoDay >= 20
      ? 'Vencimiento hoy · Consolidado F29'
      : santiagoDay >= 18
      ? 'Vencimiento próximo (48 horas) · Consolidado F29'
      : 'Pre-cierre mensual · Consolidado F29';

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 600px; margin: 0 auto; color: #0f172a;">
      <div style="background: #0b0e15; color: #ede0c8; padding: 20px 24px; border-radius: 12px 12px 0 0;">
        <p style="margin:0; font-size: 11px; letter-spacing: 1.5px; text-transform: uppercase; color: #d8c39e;">FIGURA SpA · Centro Financiero</p>
        <h2 style="margin: 6px 0 0; font-size: 19px; font-weight: 600;">${escapeHtml(urgency)} · Período ${escapeHtml(summary.periodYm)}</h2>
      </div>
      <div style="border: 1px solid #e2e8f0; border-top: 0; padding: 24px; border-radius: 0 0 12px 12px; background: #ffffff;">
        <p style="font-size: 14px; line-height: 1.55;">Estimado Fundador, este es el consolidado calculado por FIGURA HQ para su declaración mensual F29 en <strong>sii.cl</strong> (fecha límite: ${escapeHtml(summary.dueDateDisplay)}):</p>
        <table style="width:100%; border-collapse: collapse; margin: 16px 0; font-size: 13px;">
          <tr><td style="padding: 8px 0; border-bottom: 1px solid #f1f5f9;">Ventas Brutas Khipu</td><td style="text-align:right; font-weight:600;">${fmt(summary.grossSalesClp)}</td></tr>
          <tr><td style="padding: 8px 0; border-bottom: 1px solid #f1f5f9;">IVA Débito Fiscal (19%)</td><td style="text-align:right; font-weight:600;">${fmt(summary.ivaDebitoClp)}</td></tr>
          <tr><td style="padding: 8px 0; border-bottom: 1px solid #f1f5f9;">IVA Crédito Facturas CL + DTE 46 (Cód. 520)</td><td style="text-align:right; font-weight:600; color:#047857;">-${fmt(summary.ivaCreditoTotalClp)}</td></tr>
          <tr><td style="padding: 8px 0; border-bottom: 1px solid #f1f5f9;">Remanente Mes Anterior</td><td style="text-align:right; font-weight:600; color:#047857;">-${fmt(summary.remanenteAnteriorClp)}</td></tr>
          <tr><td style="padding: 8px 0; border-bottom: 1px solid #f1f5f9;">IVA Cambio de Sujeto DTE 46 (Línea 104 Cód. 39)</td><td style="text-align:right; font-weight:600;">${fmt(summary.ivaRetenidoCod39Clp)}</td></tr>
          <tr><td style="padding: 8px 0; border-bottom: 1px solid #f1f5f9;">PPM Renta (${summary.ppmRatePct}%)</td><td style="text-align:right; font-weight:600;">${fmt(summary.ppmClp)}</td></tr>
          <tr style="background:#f8fafc;"><td style="padding: 12px 8px; font-weight:700; font-size:15px;">Total estimado a pagar en F29</td><td style="padding: 12px 8px; text-align:right; font-weight:800; font-size:16px; color:#0b0e15;">${fmt(summary.totalF29ToPayClp)} CLP</td></tr>
        </table>
        <p style="font-size: 12px; color: #475569;">
          Remanente acumulado para próximo mes: <strong>${fmt(summary.remanenteSiguienteClp)}</strong><br/>
          DTEs pendientes en cola SII: <strong>${summary.pendingDteCount}</strong> · Facturas por conciliar/OCR: <strong>${summary.pendingOcrCount}</strong>
        </p>
      </div>
    </div>
  `;

  const text = [
    `FIGURA SpA · ${urgency} (${summary.periodYm})`,
    `Fecha límite declaración en sii.cl: ${summary.dueDateDisplay}`,
    '',
    `- Ventas Brutas Khipu: ${fmt(summary.grossSalesClp)}`,
    `- IVA Débito Fiscal (19%): ${fmt(summary.ivaDebitoClp)}`,
    `- IVA Crédito (Cód. 520): -${fmt(summary.ivaCreditoTotalClp)}`,
    `- Remanente Mes Anterior: -${fmt(summary.remanenteAnteriorClp)}`,
    `- IVA Cambio de Sujeto DTE 46 (Cód. 39): ${fmt(summary.ivaRetenidoCod39Clp)}`,
    `- PPM Renta (${summary.ppmRatePct}%): ${fmt(summary.ppmClp)}`,
    `Total estimado a pagar en F29: ${fmt(summary.totalF29ToPayClp)} CLP`,
    '',
    `Remanente próximo mes: ${fmt(summary.remanenteSiguienteClp)}`,
    `DTEs pendientes en cola SII: ${summary.pendingDteCount} | Facturas por conciliar: ${summary.pendingOcrCount}`,
  ].join('\n');

  const today = getSantiagoDateString();
  return sendAutonomousAlertEmail({
    to: SUPER_ADMIN_EMAIL,
    subject: `FIGURA HQ · ${urgency} · Período ${summary.periodYm} (${fmt(summary.totalF29ToPayClp)})`,
    html,
    text,
    jobType: `f29_reminder_day_${santiagoDay}`,
    summary: `Alerta F29 período ${summary.periodYm}: Total a pagar ${fmt(summary.totalF29ToPayClp)} CLP.`,
    idempotencyKey: `f29-${summary.periodYm}-d${santiagoDay}-${today}`,
    entityRefId: `f29:${summary.periodYm}:${today}`,
    bypassSuppression: true,
  });
}

export async function sendTenantRenewalReminderEmail(params: {
  to: string;
  orgName: string;
  tierName: string;
  daysRemaining: number;
  siteUrl: string;
}) {
  const safeOrg = escapeHtml(params.orgName);
  const safeTier = escapeHtml(params.tierName);
  const cleanTierSubject = stripHeaderCrlf(params.tierName, 80);
  const safeDays = Math.max(0, Math.round(Number(params.daysRemaining) || 0));
  const billingHref = `${safeSiteUrl(params.siteUrl)}/billing`;

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 560px; margin: 0 auto; color: #0f172a;">
      <div style="background: #0b0e15; color: #ede0c8; padding: 18px 22px; border-radius: 12px 12px 0 0;">
        <h2 style="margin: 0; font-size: 18px; font-weight: 600;">FIGURA · Recordatorio de renovación (${safeOrg})</h2>
      </div>
      <div style="border: 1px solid #e2e8f0; border-top: 0; padding: 22px; border-radius: 0 0 12px 12px; background: #ffffff;">
        <p style="font-size: 14px; line-height: 1.6;">
          Estimado administrador de <strong>${safeOrg}</strong>,<br/><br/>
          Su suscripción al plan <strong>${safeTier}</strong> finaliza su período actual en <strong>${safeDays} día(s)</strong>.
          Para mantener activos sus módulos sin interrupciones, puede renovar mediante transferencia Khipu desde su panel de facturación:
        </p>
        <p style="margin: 20px 0;">
          <a href="${billingHref}" style="background: #0b0e15; color: #ede0c8; padding: 10px 18px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 13px;">
            Ir a Facturación en FIGURA
          </a>
        </p>
        <p style="font-size: 12px; color: #64748b; margin-bottom: 0;">
          Si ya realizó el pago recientemente, puede ignorar este mensaje.
        </p>
      </div>
    </div>
  `;

  const text = [
    `FIGURA · Recordatorio de renovación (${stripHeaderCrlf(params.orgName, 120)})`,
    '',
    `Estimado administrador de ${stripHeaderCrlf(params.orgName, 120)},`,
    `Su suscripción al plan ${cleanTierSubject} finaliza su período actual en ${safeDays} día(s).`,
    `Para mantener activos sus módulos sin interrupciones, puede renovar desde su panel de facturación:`,
    billingHref,
    '',
    'Si ya realizó el pago recientemente, puede ignorar este mensaje.',
  ].join('\n');

  const today = getSantiagoDateString();
  const recipientHash = crypto
    .createHash('sha256')
    .update(normalizeRecipientEmail(params.to))
    .digest('hex')
    .slice(0, 12);

  return sendAutonomousAlertEmail({
    to: params.to,
    subject: `FIGURA · Su plan ${cleanTierSubject} vence en ${safeDays} día(s)`,
    html,
    text,
    jobType: `tenant_renewal_d${safeDays}`,
    summary: `Aviso renovación D-${safeDays} enviado a ${stripHeaderCrlf(params.orgName, 80)} (${params.to}).`,
    idempotencyKey: `renewal-${recipientHash}-d${safeDays}-${today}`,
    entityRefId: `renewal:${recipientHash}:${today}`,
  });
}

export async function sendCustomerInvoiceEmail(input: {
  to: string;
  orgName: string;
  rut?: string | null;
  documentLabel: string;
  folio: string;
  periodYm: string;
  netoClp: number;
  ivaClp: number;
  totalClp: number;
  pdfBase64?: string | null;
  pdfFilename?: string;
  pdfBucket?: string;
  pdfStoragePath?: string | null;
  dteId: string;
}): Promise<SendEmailResult> {
  const fmt = (n: number) => `$ ${Math.round(n).toLocaleString('es-CL')}`;
  const cleanOrg = stripHeaderCrlf(input.orgName, 120);
  const cleanDocLabel = stripHeaderCrlf(input.documentLabel, 80);
  const cleanFolio = stripHeaderCrlf(input.folio, 40);
  const cleanPeriod = stripHeaderCrlf(input.periodYm, 20);
  const cleanRut = input.rut ? stripHeaderCrlf(input.rut, 30) : 'No informado';
  const safeFilename =
    stripHeaderCrlf(input.pdfFilename || `FIGURA-${cleanDocLabel.replace(/\s+/g, '-')}-${cleanFolio}.pdf`, 140);

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 600px; margin: 0 auto; color: #0f172a;">
      <div style="background: #0b0e15; color: #ede0c8; padding: 20px 24px; border-radius: 12px 12px 0 0;">
        <p style="margin:0; font-size: 11px; letter-spacing: 1.5px; text-transform: uppercase; color: #d8c39e;">FIGURA · Facturación Electrónica</p>
        <h2 style="margin: 6px 0 0; font-size: 19px; font-weight: 600;">${escapeHtml(cleanDocLabel)} N° ${escapeHtml(cleanFolio)}</h2>
      </div>
      <div style="border: 1px solid #e2e8f0; border-top: 0; padding: 24px; border-radius: 0 0 12px 12px; background: #ffffff;">
        <p style="font-size: 14px; line-height: 1.55;">
          Estimado equipo de <strong>${escapeHtml(cleanOrg)}</strong>, adjuntamos el documento correspondiente a su suscripción en FIGURA para el período <strong>${escapeHtml(cleanPeriod)}</strong>.
        </p>
        <table style="width:100%; border-collapse: collapse; margin: 16px 0; font-size: 13px;">
          <tr><td style="padding: 8px 0; border-bottom: 1px solid #f1f5f9;">Receptor</td><td style="text-align:right; font-weight:600;">${escapeHtml(cleanOrg)}</td></tr>
          <tr><td style="padding: 8px 0; border-bottom: 1px solid #f1f5f9;">RUT Receptor</td><td style="text-align:right; font-weight:600;">${escapeHtml(cleanRut)}</td></tr>
          <tr><td style="padding: 8px 0; border-bottom: 1px solid #f1f5f9;">Documento / Folio</td><td style="text-align:right; font-weight:600;">${escapeHtml(cleanDocLabel)} · ${escapeHtml(cleanFolio)}</td></tr>
          <tr><td style="padding: 8px 0; border-bottom: 1px solid #f1f5f9;">Monto Neto</td><td style="text-align:right; font-weight:600;">${fmt(input.netoClp)}</td></tr>
          <tr><td style="padding: 8px 0; border-bottom: 1px solid #f1f5f9;">IVA (19%)</td><td style="text-align:right; font-weight:600;">${fmt(input.ivaClp)}</td></tr>
          <tr style="background:#f8fafc;"><td style="padding: 12px 8px; font-weight:700; font-size:15px;">Total Pagado (CLP)</td><td style="padding: 12px 8px; text-align:right; font-weight:800; font-size:16px; color:#0b0e15;">${fmt(input.totalClp)}</td></tr>
        </table>
        <p style="font-size: 12px; color: #64748b; margin-bottom: 0;">
          También puede descargar sus comprobantes en cualquier momento desde la sección Facturación de su cuenta FIGURA.
        </p>
      </div>
    </div>
  `;

  const text = [
    `FIGURA · ${cleanDocLabel} N° ${cleanFolio}`,
    '',
    `Estimado equipo de ${cleanOrg},`,
    `Adjuntamos el comprobante correspondiente a su suscripción en FIGURA (período ${cleanPeriod}).`,
    '',
    `- Receptor: ${cleanOrg}`,
    `- RUT Receptor: ${cleanRut}`,
    `- Documento / Folio: ${cleanDocLabel} N° ${cleanFolio}`,
    `- Monto Neto: ${fmt(input.netoClp)}`,
    `- IVA (19%): ${fmt(input.ivaClp)}`,
    `- Total Pagado: ${fmt(input.totalClp)} CLP`,
    '',
    'Puede consultar sus documentos en cualquier momento desde Facturación en FIGURA.',
  ].join('\n');

  const attachments: EmailAttachmentInput[] =
    input.pdfBase64 && input.pdfBase64.trim().length > 0
      ? [
          {
            filename: safeFilename,
            content: input.pdfBase64.trim(),
            contentType: 'application/pdf',
          },
        ]
      : [];

  return sendAutonomousAlertEmail({
    to: input.to,
    subject: `FIGURA · ${cleanDocLabel} N° ${cleanFolio} (${cleanPeriod})`,
    html,
    text,
    jobType: 'customer_invoice_dte',
    summary: `Documento ${cleanDocLabel} N° ${cleanFolio} enviado a ${cleanOrg} (${input.to}).`,
    idempotencyKey: `invoice-${stripHeaderCrlf(input.dteId, 120)}`,
    entityRefId: `dte:${stripHeaderCrlf(input.dteId, 120)}`,
    attachments,
    pdfBucket: input.pdfBucket || 'billing_documents',
    pdfStoragePath: input.pdfStoragePath,
    attachmentFilename: safeFilename,
  });
}

export async function sendFounderCriticalAlertEmail(input: {
  alertKey: string;
  title: string;
  summary: string;
  details?: Record<string, unknown>;
}): Promise<SendEmailResult> {
  const cleanKey = stripHeaderCrlf(input.alertKey, 80).replace(/[^a-zA-Z0-9_-]/g, '_');
  const cleanTitle = stripHeaderCrlf(input.title, 140);
  const cleanSummary = stripHeaderCrlf(input.summary, 400);
  const today = getSantiagoDateString();

  const detailEntries = Object.entries(input.details || {}).slice(0, 12);
  const detailRowsHtml = detailEntries
    .map(
      ([k, v]) =>
        `<tr><td style="padding: 6px 8px; border-bottom: 1px solid #f1f5f9; color: #475569;">${escapeHtml(k)}</td><td style="padding: 6px 8px; border-bottom: 1px solid #f1f5f9; font-family: monospace; text-align: right;">${escapeHtml(typeof v === 'object' ? JSON.stringify(v) : v)}</td></tr>`
    )
    .join('');

  const detailLinesText = detailEntries
    .map(([k, v]) => `- ${k}: ${typeof v === 'object' ? JSON.stringify(v) : String(v ?? '')}`)
    .join('\n');

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 600px; margin: 0 auto; color: #0f172a;">
      <div style="background: #0b0e15; color: #ede0c8; padding: 18px 22px; border-radius: 12px 12px 0 0;">
        <p style="margin:0; font-size: 11px; letter-spacing: 1.5px; text-transform: uppercase; color: #d8c39e;">FIGURA HQ · Monitoreo Operativo</p>
        <h2 style="margin: 6px 0 0; font-size: 18px; font-weight: 600;">${escapeHtml(cleanTitle)}</h2>
      </div>
      <div style="border: 1px solid #e2e8f0; border-top: 0; padding: 22px; border-radius: 0 0 12px 12px; background: #ffffff;">
        <p style="font-size: 14px; line-height: 1.55;">${escapeHtml(cleanSummary)}</p>
        ${
          detailRowsHtml
            ? `<table style="width:100%; border-collapse: collapse; margin: 14px 0; font-size: 12px;">${detailRowsHtml}</table>`
            : ''
        }
        <p style="font-size: 12px; color: #64748b; margin-bottom: 0;">
          Revise el estado operativo en /saas-hq. Clave de incidente: <code>${escapeHtml(cleanKey)}</code>
        </p>
      </div>
    </div>
  `;

  const text = [
    `FIGURA HQ · Monitoreo Operativo: ${cleanTitle}`,
    '',
    cleanSummary,
    ...(detailLinesText ? ['', detailLinesText] : []),
    '',
    `Revise el detalle en /saas-hq (clave: ${cleanKey}).`,
  ].join('\n');

  return sendAutonomousAlertEmail({
    to: SUPER_ADMIN_EMAIL,
    subject: `FIGURA HQ · Aviso operativo: ${cleanTitle}`,
    html,
    text,
    jobType: `founder_alert_${cleanKey}`,
    summary: cleanSummary,
    idempotencyKey: `founder-alert-${cleanKey}-${today}`,
    entityRefId: `alert:${cleanKey}:${today}`,
    bypassSuppression: true,
    queueOnFailure: false,
  });
}

export async function processEmailOutboxRetries(
  adminClient?: ReturnType<typeof createAdminClient>
): Promise<{ processed: number; sent: number; failed: number; suppressed: number }> {
  const stats = { processed: 0, sent: 0, failed: 0, suppressed: 0 };
  if (!isResendConfigured()) {
    return stats;
  }

  let admin: ReturnType<typeof createAdminClient>;
  try {
    admin = adminClient || createAdminClient();
  } catch {
    return stats;
  }

  const apiKey = process.env.RESEND_API_KEY!.trim();
  const from = resolveFromAddress();
  const now = new Date();
  const nowIso = now.toISOString();
  const staleCutoffIso = new Date(now.getTime() - 10 * 60_000).toISOString();

  // Rescatar filas colgadas en 'processing' > 10 minutos para evitar atascos permanentes
  try {
    await (admin as any)
      .from('saas_email_outbox')
      .update({ status: 'retry_pending', updated_at: nowIso })
      .eq('status', 'processing')
      .lt('updated_at', staleCutoffIso);
  } catch {
    // ignorar si falla el rescate previo
  }

  let candidates: any[] = [];
  try {
    const { data, error } = await (admin as any)
      .from('saas_email_outbox')
      .select('*')
      .eq('status', 'retry_pending')
      .lte('next_retry_at', nowIso)
      .order('next_retry_at', { ascending: true })
      .limit(15);

    if (error || !Array.isArray(data)) {
      return stats;
    }
    candidates = data;
  } catch {
    return stats;
  }

  for (const row of candidates) {
    let claimed: any = null;
    try {
      const { data, error } = await (admin as any)
        .from('saas_email_outbox')
        .update({ status: 'processing', updated_at: nowIso })
        .eq('id', row.id)
        .eq('status', 'retry_pending')
        .select('*')
        .maybeSingle();

      if (error || !data) continue;
      claimed = data;
    } catch {
      continue;
    }

    stats.processed += 1;
    const normalizedRecipient = normalizeRecipientEmail(claimed.recipient || '');

    const suppression = await isRecipientSuppressed(admin, normalizedRecipient);
    if (suppression.suppressed) {
      await (admin as any)
        .from('saas_email_outbox')
        .update({
          status: 'suppressed',
          last_error: `Suprimido por ${suppression.reason}`,
          updated_at: new Date().toISOString(),
        })
        .eq('id', claimed.id);
      stats.suppressed += 1;
      continue;
    }

    let attachments: EmailAttachmentInput[] = [];
    if (claimed.pdf_bucket && claimed.pdf_storage_path) {
      const att = await downloadAttachmentFromStorage(
        admin,
        String(claimed.pdf_bucket),
        String(claimed.pdf_storage_path),
        String(claimed.attachment_filename || 'documento-figura.pdf')
      );
      if (att) attachments = [att];
    }

    const nextAttempt = Number(claimed.attempts || 0) + 1;
    const maxAttempts = Number(claimed.max_attempts || 3);
    const retryKey = stripHeaderCrlf(`${claimed.idempotency_key}-r${nextAttempt}`, 256);

    const res = await dispatchViaResendApi({
      apiKey,
      from,
      to: normalizedRecipient,
      replyTo: resolveReplyToAddress(claimed.reply_to),
      subject: stripHeaderCrlf(claimed.subject, 200),
      html: String(claimed.html_body || ''),
      text: String(claimed.text_body || htmlToPlainText(claimed.html_body || '')),
      idempotencyKey: retryKey,
      entityRefId: stripHeaderCrlf(claimed.entity_ref_id || claimed.idempotency_key, 160),
      attachments,
    });

    if (res.ok) {
      await (admin as any)
        .from('saas_email_outbox')
        .update({
          status: 'sent',
          attempts: nextAttempt,
          sent_at: new Date().toISOString(),
          last_error: null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', claimed.id);

      await appendAutomationLog({
        job_type: String(claimed.job_type || 'email_outbox_retry'),
        status: 'sent',
        recipient: normalizedRecipient,
        subject: String(claimed.subject || ''),
        summary: `Reintento #${nextAttempt} exitoso para ${normalizedRecipient}.`,
        payload: res.resendId ? { resendId: res.resendId, outboxId: claimed.id } : { outboxId: claimed.id },
      });
      stats.sent += 1;
    } else {
      const permanentFailure = !res.retryable || nextAttempt >= maxAttempts;
      const backoffMinutes = 15 * Math.pow(4, Math.max(0, nextAttempt - 1));
      const nextRetryAt = new Date(Date.now() + backoffMinutes * 60 * 1000).toISOString();

      await (admin as any)
        .from('saas_email_outbox')
        .update({
          status: permanentFailure ? 'failed_permanent' : 'retry_pending',
          attempts: nextAttempt,
          next_retry_at: nextRetryAt,
          last_error: stripHeaderCrlf(res.errorText, 400),
          updated_at: new Date().toISOString(),
        })
        .eq('id', claimed.id);

      stats.failed += 1;

      if (permanentFailure && !String(claimed.job_type || '').startsWith('founder_alert_')) {
        await sendFounderCriticalAlertEmail({
          alertKey: `email_permanent_fail_${claimed.id}`,
          title: 'Fallo permanente en envío de correo transaccional',
          summary: `No fue posible entregar correo (${claimed.job_type}) a ${normalizedRecipient} tras ${nextAttempt} intento(s).`,
          details: {
            outboxId: claimed.id,
            jobType: claimed.job_type,
            recipient: normalizedRecipient,
            lastError: res.errorText.slice(0, 200),
          },
        });
      }
    }
  }

  return stats;
}

export interface QuoteDecisionNotificationParams {
  decision: 'accepted' | 'rejected';
  eventId: string;
  eventName: string;
  organizationName: string;
  organizationContactEmail?: string | null;
  clientName: string;
  clientRut: string;
  clientEmail: string;
  notes?: string | null;
  totalFormatted?: string | null;
  quoteUrl?: string | null;
  hideFiguraBranding?: boolean;
  whiteLabelFooter?: string | null;
}

export interface QuoteDecisionNotificationResult {
  orgAlert: SendEmailResult | null;
  clientReceipt: SendEmailResult | null;
}

function isValidEmailFormat(value: string | null | undefined): boolean {
  if (!value) return false;
  const cleaned = stripHeaderCrlf(value, 254).trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned);
}

function resolveSafeQuoteUrl(rawUrl?: string | null): string | null {
  if (!rawUrl || !rawUrl.trim()) return null;
  const trimmed = rawUrl.trim();
  try {
    const parsed = trimmed.startsWith('/')
      ? new URL(trimmed, safeSiteUrl(''))
      : new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Despacha notificaciones transaccionales ante aceptación o rechazo de una cotización pública (/q/[token]):
 *  1) Alerta instantánea B2B al correo de contacto de la organización emisora.
 *  2) Cuando decision === 'accepted', comprobante formal de firma digital al cliente final,
 *     respetando estrictamente Marca Blanca (hideFiguraBranding + whiteLabelFooter).
 * Nunca lanza excepciones no controladas hacia el endpoint llamante.
 */
export async function sendQuoteDecisionNotifications(
  params: QuoteDecisionNotificationParams
): Promise<QuoteDecisionNotificationResult> {
  const result: QuoteDecisionNotificationResult = {
    orgAlert: null,
    clientReceipt: null,
  };

  try {
    const cleanEventId = stripHeaderCrlf(params.eventId, 120) || 'evento';
    const cleanEventName = stripHeaderCrlf(params.eventName, 160) || 'Cotización';
    const cleanOrgName = stripHeaderCrlf(params.organizationName, 120) || 'Empresa';
    const cleanClientName = stripHeaderCrlf(params.clientName, 120) || 'Cliente';
    const cleanClientRut = stripHeaderCrlf(params.clientRut, 30) || 'No informado';
    const cleanClientEmail = normalizeRecipientEmail(params.clientEmail || '');
    const cleanOrgEmail = params.organizationContactEmail
      ? normalizeRecipientEmail(params.organizationContactEmail)
      : '';
    const cleanNotes = params.notes ? stripHeaderCrlf(params.notes, 800) : '';
    const cleanTotal = params.totalFormatted ? stripHeaderCrlf(params.totalFormatted, 60) : '';
    const cleanWhiteLabelFooter = params.whiteLabelFooter
      ? stripHeaderCrlf(params.whiteLabelFooter, 320)
      : '';
    const safeQuoteHref = resolveSafeQuoteUrl(params.quoteUrl);
    const hideBranding = Boolean(params.hideFiguraBranding);
    const isAccepted = params.decision === 'accepted';
    const decisionDigest = crypto
      .createHash('sha256')
      .update(`${params.decision}|${cleanEventId}|${cleanClientRut}|${cleanClientEmail}|${cleanNotes}`)
      .digest('hex')
      .slice(0, 12);

    // 1) Alerta B2B instantánea a la organización emisora
    if (isValidEmailFormat(cleanOrgEmail)) {
      try {
        const statusTitle = isAccepted
          ? 'Cotización Aceptada con Firma Digital'
          : 'Ajustes Solicitados / Cotización Rechazada';
        const badgeBg = isAccepted ? '#059669' : '#d97706';
        const orgHeaderBrand = hideBranding
          ? `${escapeHtml(cleanOrgName)} · Portal Comercial`
          : 'FIGURA · Alerta Comercial de Cotización';
        const orgSubject = hideBranding
          ? `${cleanOrgName} · ${isAccepted ? 'Cotización aceptada' : 'Ajustes solicitados'}: ${cleanEventName}`
          : `FIGURA · ${isAccepted ? 'Cotización aceptada' : 'Ajustes solicitados'}: ${cleanEventName}`;

        const orgHtml = `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 600px; margin: 0 auto; color: #0f172a;">
            <div style="background: #0b0e15; color: #ede0c8; padding: 20px 24px; border-radius: 12px 12px 0 0;">
              <p style="margin:0; font-size: 11px; letter-spacing: 1.5px; text-transform: uppercase; color: #d8c39e;">${orgHeaderBrand}</p>
              <h2 style="margin: 6px 0 0; font-size: 19px; font-weight: 600;">${escapeHtml(statusTitle)}</h2>
            </div>
            <div style="border: 1px solid #e2e8f0; border-top: 0; padding: 24px; border-radius: 0 0 12px 12px; background: #ffffff;">
              <p style="margin: 0 0 14px; font-size: 14px; line-height: 1.55;">
                <span style="display:inline-block; background:${badgeBg}; color:#ffffff; padding:3px 10px; border-radius:999px; font-size:11px; font-weight:600;">
                  ${isAccepted ? 'ACEPTADA' : 'AJUSTES / RECHAZADA'}
                </span>
              </p>
              <p style="font-size: 14px; line-height: 1.55; margin-top: 0;">
                El cliente registró una respuesta oficial en el portal de la cotización <strong>${escapeHtml(cleanEventName)}</strong> para <strong>${escapeHtml(cleanOrgName)}</strong>:
              </p>
              <table style="width:100%; border-collapse: collapse; margin: 16px 0; font-size: 13px;">
                <tr><td style="padding: 8px 0; border-bottom: 1px solid #f1f5f9; color: #475569;">Proyecto / Cotización</td><td style="text-align:right; font-weight:600;">${escapeHtml(cleanEventName)}</td></tr>
                <tr><td style="padding: 8px 0; border-bottom: 1px solid #f1f5f9; color: #475569;">Firmante</td><td style="text-align:right; font-weight:600;">${escapeHtml(cleanClientName)}</td></tr>
                <tr><td style="padding: 8px 0; border-bottom: 1px solid #f1f5f9; color: #475569;">RUT Verificado</td><td style="text-align:right; font-weight:600;">${escapeHtml(cleanClientRut)}</td></tr>
                <tr><td style="padding: 8px 0; border-bottom: 1px solid #f1f5f9; color: #475569;">Correo Cliente</td><td style="text-align:right; font-weight:600;">${escapeHtml(cleanClientEmail)}</td></tr>
                ${cleanTotal ? `<tr><td style="padding: 8px 0; border-bottom: 1px solid #f1f5f9; color: #475569;">Monto Propuesta</td><td style="text-align:right; font-weight:700;">${escapeHtml(cleanTotal)}</td></tr>` : ''}
              </table>
              ${
                cleanNotes
                  ? `<div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:12px 14px; margin:14px 0; font-size:13px; color:#334155;"><strong>Observaciones del cliente:</strong><br/>${escapeHtml(cleanNotes)}</div>`
                  : ''
              }
              ${
                safeQuoteHref
                  ? `<p style="margin: 18px 0 0;"><a href="${escapeHtml(safeQuoteHref)}" style="background: #0b0e15; color: #ede0c8; padding: 10px 18px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 13px;">Ver Portal de Cotización</a></p>`
                  : ''
              }
            </div>
          </div>
        `;

        const orgText = [
          `${hideBranding ? cleanOrgName : 'FIGURA'} · ${statusTitle}`,
          '',
          `Proyecto: ${cleanEventName}`,
          `Organización: ${cleanOrgName}`,
          `Decisión: ${isAccepted ? 'Aceptada' : 'Rechazada / Ajustes solicitados'}`,
          `Firmante: ${cleanClientName}`,
          `RUT: ${cleanClientRut}`,
          `Correo Cliente: ${cleanClientEmail}`,
          ...(cleanTotal ? [`Monto: ${cleanTotal}`] : []),
          ...(cleanNotes ? [`Observaciones: ${cleanNotes}`] : []),
          ...(safeQuoteHref ? ['', `Enlace: ${safeQuoteHref}`] : []),
        ].join('\n');

        result.orgAlert = await sendAutonomousAlertEmail({
          to: cleanOrgEmail,
          subject: orgSubject,
          html: orgHtml,
          text: orgText,
          jobType: `quote_decision_org_${params.decision}`,
          summary: `Alerta B2B (${params.decision}) para "${cleanEventName}" enviada a ${cleanOrgEmail}.`,
          replyTo: isValidEmailFormat(cleanClientEmail) ? cleanClientEmail : undefined,
          fromDisplayName: hideBranding ? cleanOrgName : undefined,
          idempotencyKey: `quote-org-${params.decision}-${cleanEventId}-${decisionDigest}`,
          entityRefId: `quote:${cleanEventId}:${params.decision}:org`,
          queueOnFailure: true,
        });
      } catch (orgMailErr: any) {
        console.warn('[mailer] Error despachando alerta B2B de cotización:', orgMailErr);
        result.orgAlert = { status: 'error', detail: orgMailErr?.message || 'Error enviando alerta B2B' };
      }
    }

    // 2) Comprobante formal de aceptación digital al cliente final (estrictamente White-Label si corresponde)
    if (isAccepted && isValidEmailFormat(cleanClientEmail)) {
      try {
        const clientSubject = hideBranding
          ? `Comprobante de aceptación digital · ${cleanEventName} (${cleanOrgName})`
          : `Confirmación de aceptación · ${cleanEventName} (${cleanOrgName})`;
        const clientEyebrow = hideBranding
          ? `${escapeHtml(cleanOrgName)} · Confirmación Digital`
          : `${escapeHtml(cleanOrgName)} · Portal FIGURA`;
        const clientFooterHtml = hideBranding
          ? escapeHtml(
              cleanWhiteLabelFooter ||
                `${cleanOrgName} · Comprobante oficial de aceptación digital.`
            )
          : `Comprobante emitido por ${escapeHtml(cleanOrgName)} a través de FIGURA ERP.`;
        const clientFooterText = hideBranding
          ? cleanWhiteLabelFooter ||
            `${cleanOrgName} · Comprobante oficial de aceptación digital.`
          : `Comprobante emitido por ${cleanOrgName} a través de FIGURA ERP.`;

        const includeQuoteLinkForClient = Boolean(
          safeQuoteHref && (!hideBranding || !safeQuoteHref.toLowerCase().includes('figura'))
        );

        const clientHtml = `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 600px; margin: 0 auto; color: #0f172a;">
            <div style="background: #0b0e15; color: #ede0c8; padding: 20px 24px; border-radius: 12px 12px 0 0;">
              <p style="margin:0; font-size: 11px; letter-spacing: 1.5px; text-transform: uppercase; color: #d8c39e;">${clientEyebrow}</p>
              <h2 style="margin: 6px 0 0; font-size: 19px; font-weight: 600;">Comprobante de Aceptación Digital</h2>
            </div>
            <div style="border: 1px solid #e2e8f0; border-top: 0; padding: 24px; border-radius: 0 0 12px 12px; background: #ffffff;">
              <p style="font-size: 14px; line-height: 1.6; margin-top: 0;">
                Estimado/a <strong>${escapeHtml(cleanClientName)}</strong>,<br/><br/>
                Confirmamos que su aceptación digital para la propuesta <strong>${escapeHtml(cleanEventName)}</strong> emitida por <strong>${escapeHtml(cleanOrgName)}</strong> ha quedado registrada exitosamente.
              </p>
              <table style="width:100%; border-collapse: collapse; margin: 16px 0; font-size: 13px;">
                <tr><td style="padding: 8px 0; border-bottom: 1px solid #f1f5f9; color: #475569;">Emisor</td><td style="text-align:right; font-weight:600;">${escapeHtml(cleanOrgName)}</td></tr>
                <tr><td style="padding: 8px 0; border-bottom: 1px solid #f1f5f9; color: #475569;">Propuesta</td><td style="text-align:right; font-weight:600;">${escapeHtml(cleanEventName)}</td></tr>
                <tr><td style="padding: 8px 0; border-bottom: 1px solid #f1f5f9; color: #475569;">Titular de firma</td><td style="text-align:right; font-weight:600;">${escapeHtml(cleanClientName)}</td></tr>
                <tr><td style="padding: 8px 0; border-bottom: 1px solid #f1f5f9; color: #475569;">RUT registrado</td><td style="text-align:right; font-weight:600;">${escapeHtml(cleanClientRut)}</td></tr>
                ${cleanTotal ? `<tr><td style="padding: 8px 0; border-bottom: 1px solid #f1f5f9; color: #475569;">Monto acordado</td><td style="text-align:right; font-weight:700;">${escapeHtml(cleanTotal)}</td></tr>` : ''}
              </table>
              ${
                cleanNotes
                  ? `<div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:12px 14px; margin:14px 0; font-size:13px; color:#334155;"><strong>Observaciones registradas:</strong><br/>${escapeHtml(cleanNotes)}</div>`
                  : ''
              }
              ${
                includeQuoteLinkForClient && safeQuoteHref
                  ? `<p style="margin: 18px 0;"><a href="${escapeHtml(safeQuoteHref)}" style="background: #0b0e15; color: #ede0c8; padding: 10px 18px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 13px;">Consultar Propuesta Aceptada</a></p>`
                  : ''
              }
              <p style="font-size: 12px; color: #64748b; margin: 18px 0 0; border-top: 1px solid #f1f5f9; padding-top: 12px;">
                ${clientFooterHtml}
              </p>
            </div>
          </div>
        `;

        const clientText = [
          `${cleanOrgName} · Comprobante de Aceptación Digital`,
          '',
          `Estimado/a ${cleanClientName},`,
          `Confirmamos que su aceptación digital para la propuesta "${cleanEventName}" emitida por ${cleanOrgName} ha quedado registrada exitosamente.`,
          '',
          `- Emisor: ${cleanOrgName}`,
          `- Propuesta: ${cleanEventName}`,
          `- Titular de firma: ${cleanClientName}`,
          `- RUT registrado: ${cleanClientRut}`,
          ...(cleanTotal ? [`- Monto acordado: ${cleanTotal}`] : []),
          ...(cleanNotes ? [`- Observaciones: ${cleanNotes}`] : []),
          ...(includeQuoteLinkForClient && safeQuoteHref ? ['', `Enlace de consulta: ${safeQuoteHref}`] : []),
          '',
          clientFooterText,
        ].join('\n');

        result.clientReceipt = await sendAutonomousAlertEmail({
          to: cleanClientEmail,
          subject: clientSubject,
          html: clientHtml,
          text: clientText,
          jobType: 'quote_decision_client_receipt',
          summary: `Comprobante de aceptación digital para "${cleanEventName}" enviado a ${cleanClientEmail}.`,
          replyTo: isValidEmailFormat(cleanOrgEmail) ? cleanOrgEmail : undefined,
          fromDisplayName: hideBranding ? cleanOrgName : undefined,
          idempotencyKey: `quote-client-accepted-${cleanEventId}-${decisionDigest}`,
          entityRefId: `quote:${cleanEventId}:accepted:client`,
          queueOnFailure: true,
        });
      } catch (clientMailErr: any) {
        console.warn('[mailer] Error despachando comprobante al cliente:', clientMailErr);
        result.clientReceipt = {
          status: 'error',
          detail: clientMailErr?.message || 'Error enviando comprobante al cliente',
        };
      }
    }
  } catch (outerErr: any) {
    console.warn('[mailer] Error inesperado en sendQuoteDecisionNotifications:', outerErr);
  }

  return result;
}

import { SUPER_ADMIN_EMAIL } from '@/lib/constants';
import { appendAutomationLog } from '@/lib/saas-hq-storage';
import type { SaasF29PeriodSummary } from '@/lib/saas-finance-engine';

export function isResendConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.RESEND_API_KEY.trim().length > 0);
}

interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
  jobType: string;
  summary: string;
}

export async function sendAutonomousAlertEmail(
  input: SendEmailInput
): Promise<{ status: 'sent' | 'simulated' | 'error'; detail?: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from =
    process.env.SAAS_ALERT_FROM_EMAIL?.trim() || 'FIGURA HQ <alertas@resend.dev>';

  if (!apiKey) {
    await appendAutomationLog({
      job_type: input.jobType,
      status: 'simulated',
      recipient: input.to,
      subject: input.subject,
      summary: `${input.summary} (Simulado localmente: falta RESEND_API_KEY para envío real)`,
    });
    return { status: 'simulated', detail: 'RESEND_API_KEY no configurada' };
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        from,
        to: [input.to],
        subject: input.subject,
        html: input.html,
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      await appendAutomationLog({
        job_type: input.jobType,
        status: 'error',
        recipient: input.to,
        subject: input.subject,
        summary: `Error Resend (${res.status}): ${errText.slice(0, 180)}`,
      });
      return { status: 'error', detail: errText };
    }

    await appendAutomationLog({
      job_type: input.jobType,
      status: 'sent',
      recipient: input.to,
      subject: input.subject,
      summary: input.summary,
    });
    return { status: 'sent' };
  } catch (err: any) {
    await appendAutomationLog({
      job_type: input.jobType,
      status: 'error',
      recipient: input.to,
      subject: input.subject,
      summary: `Excepción enviando alerta: ${err?.message || 'Error de red'}`,
    });
    return { status: 'error', detail: err?.message };
  }
}

export async function sendF29ReminderEmail(summary: SaasF29PeriodSummary, santiagoDay: number) {
  const fmt = (n: number) => `$ ${Math.round(n).toLocaleString('es-CL')}`;
  const urgency =
    santiagoDay >= 20
      ? 'HOY VENCE EL F29 SII'
      : santiagoDay >= 18
      ? 'ÚLTIMOS 2 DÍAS PARA PAGAR F29'
      : 'PRE-CIERRE MENSUAL F29 SII';

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 600px; margin: 0 auto; color: #0f172a;">
      <div style="background: #0b0e15; color: #ede0c8; padding: 20px 24px; border-radius: 12px 12px 0 0;">
        <p style="margin:0; font-size: 11px; letter-spacing: 2px; text-transform: uppercase; color: #d8c39e;">FIGURA SpA · Centro Financiero Autónomo</p>
        <h2 style="margin: 6px 0 0; font-size: 20px;">${urgency} · Período ${summary.periodYm}</h2>
      </div>
      <div style="border: 1px solid #e2e8f0; border-top: 0; padding: 24px; border-radius: 0 0 12px 12px; background: #ffffff;">
        <p style="font-size: 14px; line-height: 1.5;">Estimado Fundador, este es el consolidado automático calculado por FIGURA HQ para su declaración mensual F29 en <strong>sii.cl</strong> (vence el ${summary.dueDateDisplay}):</p>
        <table style="width:100%; border-collapse: collapse; margin: 16px 0; font-size: 13px;">
          <tr><td style="padding: 8px 0; border-bottom: 1px solid #f1f5f9;">Ventas Brutas Khipu</td><td style="text-align:right; font-weight:600;">${fmt(summary.grossSalesClp)}</td></tr>
          <tr><td style="padding: 8px 0; border-bottom: 1px solid #f1f5f9;">IVA Débito Fiscal (19%)</td><td style="text-align:right; font-weight:600;">${fmt(summary.ivaDebitoClp)}</td></tr>
          <tr><td style="padding: 8px 0; border-bottom: 1px solid #f1f5f9;">IVA Crédito Facturas CL + DTE 46 (Cód. 520)</td><td style="text-align:right; font-weight:600; color:#047857;">-${fmt(summary.ivaCreditoTotalClp)}</td></tr>
          <tr><td style="padding: 8px 0; border-bottom: 1px solid #f1f5f9;">Remanente Mes Anterior</td><td style="text-align:right; font-weight:600; color:#047857;">-${fmt(summary.remanenteAnteriorClp)}</td></tr>
          <tr><td style="padding: 8px 0; border-bottom: 1px solid #f1f5f9;">IVA Cambio de Sujeto DTE 46 (Línea 104 Cód. 39)</td><td style="text-align:right; font-weight:600;">${fmt(summary.ivaRetenidoCod39Clp)}</td></tr>
          <tr><td style="padding: 8px 0; border-bottom: 1px solid #f1f5f9;">PPM Renta (${summary.ppmRatePct}%)</td><td style="text-align:right; font-weight:600;">${fmt(summary.ppmClp)}</td></tr>
          <tr style="background:#f8fafc;"><td style="padding: 12px 8px; font-weight:700; font-size:15px;">TOTAL ESTIMADO A PAGAR EN F29</td><td style="padding: 12px 8px; text-align:right; font-weight:800; font-size:16px; color:#0b0e15;">${fmt(summary.totalF29ToPayClp)} CLP</td></tr>
        </table>
        <p style="font-size: 12px; color: #475569;">
          Remanente acumulado para próximo mes: <strong>${fmt(summary.remanenteSiguienteClp)}</strong><br/>
          DTEs pendientes en cola SII: <strong>${summary.pendingDteCount}</strong> · Facturas por conciliar/OCR: <strong>${summary.pendingOcrCount}</strong>
        </p>
      </div>
    </div>
  `;

  return sendAutonomousAlertEmail({
    to: SUPER_ADMIN_EMAIL,
    subject: `[FIGURA HQ] ${urgency} · Período ${summary.periodYm} (${fmt(summary.totalF29ToPayClp)})`,
    html,
    jobType: `f29_reminder_day_${santiagoDay}`,
    summary: `Alerta F29 período ${summary.periodYm}: Total a pagar ${fmt(summary.totalF29ToPayClp)} CLP.`,
  });
}

export async function sendTenantRenewalReminderEmail(params: {
  to: string;
  orgName: string;
  tierName: string;
  daysRemaining: number;
  siteUrl: string;
}) {
  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 560px; margin: 0 auto; color: #0f172a;">
      <div style="background: #0b0e15; color: #ede0c8; padding: 18px 22px; border-radius: 12px 12px 0 0;">
        <h2 style="margin: 0; font-size: 18px;">FIGURA ERP · Aviso de Renovación (${params.orgName})</h2>
      </div>
      <div style="border: 1px solid #e2e8f0; border-top: 0; padding: 22px; border-radius: 0 0 12px 12px;">
        <p style="font-size: 14px; line-height: 1.6;">
          Estimado administrador de <strong>${params.orgName}</strong>,<br/><br/>
          Su suscripción al plan <strong>${params.tierName}</strong> vence en <strong>${params.daysRemaining} día(s)</strong>.
          Para mantener activos sus módulos sin interrupciones, puede renovar en 1 clic con transferencia Khipu desde su panel:
        </p>
        <p style="margin: 20px 0;">
          <a href="${params.siteUrl}/billing" style="background: #0b0e15; color: #ede0c8; padding: 10px 18px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 13px;">
            Renovar Suscripción en FIGURA →
          </a>
        </p>
      </div>
    </div>
  `;

  return sendAutonomousAlertEmail({
    to: params.to,
    subject: `[FIGURA ERP] Su plan ${params.tierName} vence en ${params.daysRemaining} día(s)`,
    html,
    jobType: `tenant_renewal_d${params.daysRemaining}`,
    summary: `Aviso renovación D-${params.daysRemaining} enviado a ${params.orgName} (${params.to}).`,
  });
}

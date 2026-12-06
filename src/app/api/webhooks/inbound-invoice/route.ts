import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getDailyFxRates } from '@/lib/fx-rates';
import { getSantiagoPeriodYm, type SaasTaxTreatment } from '@/lib/saas-finance-engine';
import { appendAutomationLog, upsertSaasExpense } from '@/lib/saas-hq-storage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function verifyInboundSecret(req: NextRequest): boolean {
  const expected = process.env.INBOUND_INVOICE_SECRET?.trim();
  if (!expected) return false;
  const authHeader = req.headers.get('authorization') || '';
  const xSecret = req.headers.get('x-inbound-secret') || '';
  const candidate = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : xSecret.trim();
  if (!candidate) return false;
  const a = Buffer.from(candidate);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function POST(req: NextRequest) {
  if (!verifyInboundSecret(req)) {
    return NextResponse.json({ error: 'Firma o secreto de webhook inválido.' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const subject = String(body.subject || '');
    const from = String(body.from || '');
    const text = String(body.text || body.html || '');
    const combined = `${from} ${subject} ${text}`;

    const usdMatch = combined.match(/\$\s*([\d,]+\.\d{2})|USD\s*([\d,]+\.\d{2})/i);
    const clpMatch = combined.match(/\$\s*([\d.]{4,})|CLP\s*([\d.]{4,})/i);
    const isUsd = Boolean(usdMatch) || /vercel|supabase|resend|google/i.test(combined);
    const amount = isUsd
      ? Number((usdMatch?.[1] || usdMatch?.[2] || '0').replace(/,/g, ''))
      : Number((clpMatch?.[1] || clpMatch?.[2] || '0').replace(/\./g, ''));

    let vendorId: string | null = null;
    let providerName = from || 'Proveedor Email';
    let taxTreatment: SaasTaxTreatment = isUsd ? 'dte_46_cambio_sujeto' : 'factura_afecta_cl';

    if (/supabase/i.test(combined)) {
      vendorId = 'supabase_pro';
      providerName = 'Supabase Pro';
    } else if (/vercel/i.test(combined)) {
      vendorId = 'vercel_pro';
      providerName = 'Vercel Pro';
    } else if (/khipu/i.test(combined)) {
      vendorId = 'khipu_gateway';
      providerName = 'Comisión Pasarela Khipu';
      taxTreatment = 'factura_afecta_cl';
    } else if (/resend/i.test(combined)) {
      vendorId = 'resend_email';
      providerName = 'Resend Email Transaccional';
    }

    if (isUsd && /\b(iva\s*19%|chile\s*vat)\b/i.test(combined)) {
      taxTreatment = 'invoice_sin_rut_alerta';
    }

    const fx = await getDailyFxRates();
    const periodYm = getSantiagoPeriodYm(new Date());

    const expense = await upsertSaasExpense({
      period_ym: periodYm,
      vendor_id: vendorId,
      provider_name: providerName,
      provider_rut_or_tax_id: taxTreatment === 'factura_afecta_cl' ? '76.000.000-0' : '55.555.555-5',
      category: 'Infraestructura Cloud',
      tax_treatment: taxTreatment,
      currency: isUsd ? 'USD' : 'CLP',
      amount_original: Number.isFinite(amount) ? amount : 0,
      fx_rate_clp: isUsd ? fx.usdClp : 1,
      status: 'verified_ocr',
      source: 'inbound_email',
      paid_at: new Date().toISOString(),
      notes: `Conciliado automáticamente desde email entrante (${subject.slice(0, 80)}).`,
    });

    await appendAutomationLog({
      job_type: 'inbound_invoice_email',
      status: 'sent',
      recipient: from,
      subject,
      summary: `Factura entrante conciliada automáticamente: ${providerName} (${expense.currency} ${expense.amount_original}).`,
    });

    return NextResponse.json({ received: true, expense });
  } catch (err: any) {
    console.error('Error POST /api/webhooks/inbound-invoice:', err);
    return NextResponse.json({ error: 'Error procesando factura entrante.' }, { status: 400 });
  }
}

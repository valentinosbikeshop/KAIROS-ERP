import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { checkDistributedRateLimit, extractClientIp } from '@/lib/ai-optimizer';
import { getDailyFxRates } from '@/lib/fx-rates';
import {
  extractInvoiceDataFromAttachmentOrText,
  sanitizeAccountingText,
} from '@/lib/inbound-invoice-processor';
import {
  appendAutomationLog,
  findExpenseByInboundKey,
  upsertSaasExpense,
} from '@/lib/saas-hq-storage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_RAW_BODY_BYTES = 12 * 1024 * 1024;
const MAX_ATTACHMENT_BYTES = 8 * 1024 * 1024;

const AttachmentSchema = z.object({
  filename: z.string().max(240).optional(),
  contentType: z.string().max(160).optional(),
  content: z.string().max(12 * 1024 * 1024).optional(),
  contentBase64: z.string().max(12 * 1024 * 1024).optional(),
});

const InboundPayloadFieldsSchema = z.object({
  from: z.string().max(300).optional().default(''),
  subject: z.string().max(300).optional().default(''),
  text: z.string().max(200000).optional().default(''),
  html: z.string().max(300000).optional().default(''),
  messageId: z.string().max(240).optional(),
  date: z.string().max(120).optional(),
  attachments: z.array(AttachmentSchema).max(5).optional(),
});

const InboundWebhookSchema = z.union([
  z.object({ data: InboundPayloadFieldsSchema }),
  InboundPayloadFieldsSchema,
]);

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

function isInvoiceAttachment(att: z.infer<typeof AttachmentSchema>): boolean {
  const name = (att.filename || '').toLowerCase();
  const mime = (att.contentType || '').toLowerCase();
  return (
    /\.(xml|pdf|png|jpe?g|webp)$/i.test(name) ||
    mime.includes('xml') ||
    mime === 'application/pdf' ||
    mime.startsWith('image/')
  );
}

function decodeAttachmentBuffer(att: z.infer<typeof AttachmentSchema>): Buffer | null {
  const raw = att.contentBase64 || att.content;
  if (!raw) return null;

  const trimmed = raw.trim();
  // Plain XML passed directly in `content`
  if (
    att.content &&
    !att.contentBase64 &&
    (trimmed.startsWith('<?xml') || trimmed.startsWith('<DTE') || trimmed.startsWith('<Documento'))
  ) {
    return Buffer.from(trimmed, 'utf8');
  }

  const base64Body = trimmed.replace(/^data:[^;]+;base64,/i, '');
  return Buffer.from(base64Body, 'base64');
}

export async function POST(req: NextRequest) {
  const contentLengthHeader = req.headers.get('content-length');
  if (contentLengthHeader) {
    const declaredBytes = Number(contentLengthHeader);
    if (Number.isFinite(declaredBytes) && declaredBytes > MAX_RAW_BODY_BYTES) {
      return NextResponse.json({ error: 'Payload excede el límite de 12 MB.' }, { status: 413 });
    }
  }

  const clientIp = extractClientIp(req.headers);
  const allowed = await checkDistributedRateLimit(`webhook:inbound_invoice:${clientIp}`, 30, 60);
  if (!allowed) {
    return NextResponse.json({ error: 'Demasiadas solicitudes al webhook.' }, { status: 429 });
  }

  if (!verifyInboundSecret(req)) {
    return NextResponse.json({ error: 'Firma o secreto de webhook inválido.' }, { status: 401 });
  }

  try {
    const rawText = await req.text();
    if (Buffer.byteLength(rawText, 'utf8') > MAX_RAW_BODY_BYTES) {
      return NextResponse.json({ error: 'Payload excede el límite de 12 MB.' }, { status: 413 });
    }

    const rawBody = JSON.parse(rawText);
    const parsed = InboundWebhookSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Payload de factura entrante inválido.' }, { status: 400 });
    }

    const payload = 'data' in parsed.data ? parsed.data.data : parsed.data;
    const { subject, from, text, html, messageId, attachments } = payload;

    const cleanRawMsgId = messageId ? sanitizeAccountingText(messageId, 120) : '';
    if (cleanRawMsgId) {
      const existingByMsgId = await findExpenseByInboundKey(cleanRawMsgId);
      if (existingByMsgId) {
        return NextResponse.json({
          received: true,
          duplicate: true,
          expenseId: existingByMsgId.id,
        });
      }
    }

    const chosenAttachment = (attachments || []).find(isInvoiceAttachment);
    let attachmentBuffer: Buffer | undefined;
    let isXmlOrPdfAttachment = false;

    if (chosenAttachment) {
      const decoded = decodeAttachmentBuffer(chosenAttachment);
      if (decoded) {
        if (decoded.length > MAX_ATTACHMENT_BYTES) {
          return NextResponse.json(
            { error: 'Adjunto excede el límite máximo de 8 MB.' },
            { status: 413 }
          );
        }
        attachmentBuffer = decoded;
        const attName = (chosenAttachment.filename || '').toLowerCase();
        const attMime = (chosenAttachment.contentType || '').toLowerCase();
        isXmlOrPdfAttachment =
          attName.endsWith('.xml') ||
          attName.endsWith('.pdf') ||
          attMime.includes('xml') ||
          attMime === 'application/pdf';
      }
    }

    const extracted = await extractInvoiceDataFromAttachmentOrText({
      filename: chosenAttachment?.filename,
      mimeType: chosenAttachment?.contentType,
      buffer: attachmentBuffer,
      plainText: text,
      htmlText: html,
      from,
      subject,
    });

    const cleanMsgId =
      cleanRawMsgId ||
      crypto
        .createHash('sha256')
        .update(
          `${from}|${subject}|${extracted.invoiceNumber || ''}|${extracted.totalAmount}|${extracted.periodYm}`
        )
        .digest('hex')
        .slice(0, 48);

    if (!cleanRawMsgId) {
      const existingByFingerprint = await findExpenseByInboundKey(cleanMsgId);
      if (existingByFingerprint) {
        return NextResponse.json({
          received: true,
          duplicate: true,
          expenseId: existingByFingerprint.id,
        });
      }
    }

    if (extracted.totalAmount <= 0) {
      await appendAutomationLog({
        job_type: 'inbound_invoice_email',
        status: 'skipped',
        recipient: sanitizeAccountingText(from, 120) || null,
        subject: sanitizeAccountingText(subject, 140) || null,
        summary: 'Email entrante omitido por filtro de ruido: no se detectó monto positivo.',
      });
      return NextResponse.json({
        received: true,
        skipped: true,
        reason: 'no_positive_amount_detected',
      });
    }

    const fx = await getDailyFxRates();
    const expense = await upsertSaasExpense({
      id: crypto.randomUUID(),
      period_ym: extracted.periodYm,
      vendor_id: extracted.vendorId,
      provider_name: extracted.providerName,
      provider_rut_or_tax_id: extracted.rutOrTaxId,
      category: extracted.category,
      tax_treatment: extracted.taxTreatment,
      invoice_number: extracted.invoiceNumber,
      currency: extracted.currency,
      amount_original: extracted.totalAmount,
      fx_rate_clp: extracted.currency === 'USD' ? fx.usdClp : 1,
      amountIsGrossClp: extracted.amountIsGrossClp,
      status: isXmlOrPdfAttachment ? 'verified_ocr' : 'accrued',
      source: 'inbound_email',
      paid_at: new Date().toISOString(),
      notes: `Conciliado vía webhook entrante (${sanitizeAccountingText(subject, 80) || 'Sin asunto'}).`,
      inboundKey: cleanMsgId,
    });

    await appendAutomationLog({
      job_type: 'inbound_invoice_email',
      status: 'sent',
      recipient: sanitizeAccountingText(from, 120) || null,
      subject: sanitizeAccountingText(subject, 140) || null,
      summary: `Factura entrante conciliada automáticamente: ${expense.provider_name} (${expense.currency} ${expense.amount_original}).`,
    });

    return NextResponse.json({
      received: true,
      reconciled: true,
      expenseId: expense.id,
      periodYm: expense.period_ym,
      currency: expense.currency,
      amount: expense.amount_original,
    });
  } catch (err: any) {
    console.error('Error POST /api/webhooks/inbound-invoice:', err);
    return NextResponse.json({ error: 'Error procesando factura entrante.' }, { status: 400 });
  }
}

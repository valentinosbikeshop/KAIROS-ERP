import { NextRequest, NextResponse } from 'next/server';
import { getDailyFxRates } from '@/lib/fx-rates';
import { extractInvoiceDataFromAttachmentOrText } from '@/lib/inbound-invoice-processor';
import {
  authorizeActiveSuperAdmin,
  getSaasHqState,
  upsertSaasExpense,
} from '@/lib/saas-hq-storage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const ctx = await authorizeActiveSuperAdmin(req);
  if (!ctx) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 403 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    if (!file) {
      return NextResponse.json(
        { error: 'Adjunte una factura o invoice (PDF, XML, imagen o texto).' },
        { status: 400 }
      );
    }
    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json(
        { error: 'El archivo excede el límite máximo de 10 MB.' },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const fileType = file.type || '';
    const fileName = file.name || 'invoice.pdf';

    if (
      (fileType === 'application/pdf' || fileName.toLowerCase().endsWith('.pdf')) &&
      !buffer.subarray(0, 1024).toString('latin1').includes('%PDF-')
    ) {
      return NextResponse.json({ error: 'Archivo PDF inválido o corrupto.' }, { status: 400 });
    }

    const parsed = await extractInvoiceDataFromAttachmentOrText({
      filename: fileName,
      mimeType: fileType,
      buffer,
      organizationId: ctx.organization?.id || null,
    });

    const fx = await getDailyFxRates();
    const state = await getSaasHqState();
    const vendorMatch = parsed.vendorId
      ? state.vendors.find((v) => v.id === parsed.vendorId)
      : undefined;

    const expense = await upsertSaasExpense({
      period_ym: parsed.periodYm,
      vendor_id: parsed.vendorId,
      provider_name: parsed.providerName,
      provider_rut_or_tax_id: parsed.rutOrTaxId,
      category: parsed.category,
      tax_treatment: parsed.taxTreatment,
      invoice_number: parsed.invoiceNumber,
      currency: parsed.currency,
      amount_original: parsed.totalAmount,
      fx_rate_clp: parsed.currency === 'USD' ? fx.usdClp : 1,
      amountIsGrossClp: parsed.amountIsGrossClp,
      status: 'verified_ocr',
      source: 'ocr_upload',
      paid_at: new Date().toISOString(),
      notes: `Conciliado vía Buzón OCR (${fileName})${vendorMatch ? ` · Match ${vendorMatch.name}` : ''}.`,
    });

    return NextResponse.json({
      success: true,
      expense,
      reconciledVendor: vendorMatch?.name || null,
    });
  } catch (err: any) {
    console.error('Error POST /api/admin/saas-hq/ocr-invoice:', err);
    return NextResponse.json(
      { error: err.message || 'No se pudo procesar la factura con OCR.' },
      { status: 500 }
    );
  }
}

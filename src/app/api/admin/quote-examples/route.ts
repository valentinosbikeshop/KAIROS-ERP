import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { extractPdfTextSafe } from '@/lib/pdf-extract';
import { parseSpreadsheetBufferToText } from '@/lib/spreadsheet-io';
import { Type } from '@google/genai';
import { createAdminClient, getAuthenticatedContext } from '@/lib/supabase/admin';
import { validateSpreadsheetMagicBytes } from '@/lib/file-validation';
import { SUPER_ADMIN_EMAIL } from '@/lib/constants';
import { executeGeminiWithCascade, extractClientIp, guardAiEndpoint, isGeminiUnavailableError } from '@/lib/ai-optimizer';
import {
  extractQuoteStyleWithAiFallback,
  mergeQuoteStyleProfiles,
  type QuoteExampleFileType,
  type QuoteExampleRecord,
  type QuoteStyleProfile,
} from '@/lib/quote-style';
import {
  capQuoteExamplesList,
  getOrganizationQuoteExamples,
  MAX_QUOTE_RAW_TEXT,
} from '@/lib/quote-examples-store';
import type { Organization } from '@/types/database';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ALLOWED_EXTENSIONS = new Set([
  '.pdf',
  '.xlsx',
  '.xls',
  '.csv',
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.heic',
  '.txt',
]);

function isSuperAdminUser(ctx: Awaited<ReturnType<typeof getAuthenticatedContext>>) {
  if (!ctx || !ctx.profile || ctx.profile.status !== 'active') return false;
  return (
    Boolean(ctx.profile.is_super_admin) ||
    ctx.email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase()
  );
}

function canEditOrgExamples(
  ctx: Awaited<ReturnType<typeof getAuthenticatedContext>>,
  targetOrgId: string
) {
  if (!ctx || !ctx.profile || ctx.profile.status !== 'active') return false;
  if (isSuperAdminUser(ctx)) return true;
  return (
    (ctx.profile.role === 'owner' || ctx.profile.role === 'admin') &&
    ctx.profile.organization_id === targetOrgId &&
    !ctx.organization?.is_demo
  );
}

function classifyFileType(fileName: string, mimeType: string): QuoteExampleFileType {
  const lowerName = fileName.toLowerCase();
  const lowerMime = mimeType.toLowerCase();
  if (lowerMime.includes('pdf') || lowerName.endsWith('.pdf')) return 'pdf';
  if (
    lowerMime.includes('spreadsheet') ||
    lowerMime.includes('excel') ||
    lowerMime.includes('csv') ||
    lowerName.endsWith('.xlsx') ||
    lowerName.endsWith('.xls') ||
    lowerName.endsWith('.csv')
  ) {
    return 'excel';
  }
  if (
    lowerMime.startsWith('image/') ||
    ['.jpg', '.jpeg', '.png', '.webp', '.heic'].some((ext) => lowerName.endsWith(ext))
  ) {
    return 'image';
  }
  return 'text';
}

async function extractTextFromUploadedFile(
  file: File,
  orgId: string
): Promise<{ rawText: string; fileType: QuoteExampleFileType; fallbackMode: boolean }> {
  const fileName = file.name || 'ejemplo.txt';
  const mimeType = file.type || '';
  const ext = '.' + fileName.toLowerCase().split('.').pop();
  if (!ALLOWED_EXTENSIONS.has(ext) && !mimeType.startsWith('image/') && mimeType !== 'text/plain') {
    throw new Error(
      `Formato no soportado (${fileName}). Usa PDF, Excel/CSV, imágenes o TXT.`
    );
  }
  if (file.size > MAX_FILE_SIZE) {
    throw new Error(`El archivo ${fileName} excede el límite de 10 MB.`);
  }

  const fileType = classifyFileType(fileName, mimeType);
  const buffer = Buffer.from(await file.arrayBuffer());
  let rawText = '';
  let fallbackMode = false;

  const tryGeminiOcr = async (ocrMime: string): Promise<string | null> => {
    if (!process.env.GEMINI_API_KEY?.trim()) return null;
    try {
      const { text } = await executeGeminiWithCascade({
        task: 'ocr',
        routeLabel: 'quote-examples-ocr',
        organizationId: orgId,
        contents: [
          {
            role: 'user',
            parts: [
              {
                inlineData: {
                  data: buffer.toString('base64'),
                  mimeType: ocrMime,
                },
              },
              {
                text: 'Transcribe íntegramente el texto, título, saludo, ficha técnica, tabla de precios, condiciones y firma de esta cotización chilena.',
              },
            ],
          },
        ],
      });
      return text;
    } catch (err: any) {
      if (isGeminiUnavailableError(err)) return null;
      const errStatus =
        typeof err?.status === 'number'
          ? err.status
          : typeof err?.code === 'number'
          ? err.code
          : 0;
      const errMsg = String(err?.message || '');
      if (errStatus === 400 || /\b400\b|INVALID_ARGUMENT/i.test(errMsg)) {
        throw new Error('El documento adjunto está dañado o no es legible.');
      }
      return null;
    }
  };

  if (fileType === 'pdf') {
    const pdfHeader = buffer.subarray(0, 1024).toString('latin1');
    if (!pdfHeader.includes('%PDF-')) {
      throw new Error('El archivo PDF no es válido o está dañado.');
    }
    let pdfParseFailed = false;
    try {
      const parsed = await extractPdfTextSafe(buffer);
      rawText = parsed.text || '';
    } catch {
      pdfParseFailed = true;
      rawText = '';
    }
    const hasEofMarker = buffer.includes(Buffer.from('%%EOF'));
    if (
      (pdfParseFailed && !hasEofMarker) ||
      (!hasEofMarker && rawText.replace(/\s+/g, '').length < 60)
    ) {
      throw new Error('El archivo PDF está corrupto o incompleto.');
    }
    if (rawText.replace(/\s+/g, '').length < 50) {
      const ocr = await tryGeminiOcr('application/pdf');
      if (ocr) {
        rawText = ocr;
      } else {
        fallbackMode = true;
        rawText =
          rawText.trim() ||
          `Documento PDF adjunto: ${fileName}. Cotización de referencia con tabla de servicios y condiciones comerciales.`;
      }
    }
  } else if (fileType === 'excel') {
    const isCsv =
      fileName.toLowerCase().endsWith('.csv') ||
      mimeType.toLowerCase().split(';')[0].trim() === 'text/csv';
    if (!isCsv) {
      const validation = validateSpreadsheetMagicBytes(buffer, fileName, mimeType);
      if (!validation.valid) {
        throw new Error(
          validation.error || 'La planilla adjunta está dañada o no tiene un formato válido.'
        );
      }
    }
    try {
      rawText = await parseSpreadsheetBufferToText(buffer, { isCsv });
      if (!rawText.trim()) {
        throw new Error('La planilla adjunta no contiene hojas válidas.');
      }
    } catch (err: any) {
      if (err instanceof Error && err.message.includes('planilla')) {
        throw err;
      }
      throw new Error('La planilla adjunta está dañada o no tiene un formato válido.');
    }
  } else if (fileType === 'image') {
    const ocr = await tryGeminiOcr(mimeType || 'image/png');
    if (ocr) {
      rawText = ocr;
    } else {
      fallbackMode = true;
      rawText = `Imagen de cotización adjunta: ${fileName}. Referencia visual de estructura comercial, ficha técnica y condiciones de pago.`;
    }
  } else {
    rawText = buffer.toString('utf8');
  }

  return {
    rawText: rawText.replace(/\n{3,}/g, '\n\n').trim().slice(0, MAX_QUOTE_RAW_TEXT),
    fileType,
    fallbackMode,
  };
}

async function buildGeminiStyleExtractor(orgId: string) {
  if (!process.env.GEMINI_API_KEY?.trim()) return undefined;
  return async (prompt: string): Promise<Partial<QuoteStyleProfile> | null> => {
    try {
      const { text } = await executeGeminiWithCascade({
        task: 'draft_edit',
        routeLabel: 'quote-examples-style',
        organizationId: orgId,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            greetingStyle: { type: Type.STRING },
            titlePattern: { type: Type.STRING },
            discountSubtitle: { type: Type.STRING },
            pricingMode: {
              type: Type.STRING,
              enum: ['consolidated', 'multi_option', 'itemized', 'narrative_schedule'],
            },
            technicalSections: { type: Type.ARRAY, items: { type: Type.STRING } },
            depositClausePct: { type: Type.NUMBER },
            closingSignature: { type: Type.STRING },
            tone: { type: Type.STRING },
          },
        },
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
      });
      return JSON.parse(text) as Partial<QuoteStyleProfile>;
    } catch {
      return null;
    }
  };
}

async function persistOrgExamples(
  orgId: string,
  examples: QuoteExampleRecord[]
): Promise<QuoteExampleRecord[]> {
  const admin = createAdminClient();
  const { data: currentOrgRaw, error: fetchErr } = await admin
    .from('organizations')
    .select('*')
    .eq('id', orgId)
    .single();

  if (fetchErr || !currentOrgRaw) {
    throw new Error('Organización no encontrada.');
  }

  const capped = capQuoteExamplesList(examples);
  const mergedProfile = mergeQuoteStyleProfiles(capped);
  const currentBank = ((currentOrgRaw as Organization).bank_info || {}) as Record<
    string,
    unknown
  >;
  const currentSaas = (currentBank.__saas_config || {}) as Record<string, unknown>;

  const nextBankInfo: Record<string, unknown> = {
    ...currentBank,
    quote_examples: capped,
    quote_style_profile: mergedProfile,
    __saas_config: {
      ...currentSaas,
      quote_examples: capped,
      quote_style_profile: mergedProfile,
    },
  };

  const { error: updateErr } = await admin
    .from('organizations')
    .update({ bank_info: nextBankInfo as any })
    .eq('id', orgId);

  if (updateErr) throw updateErr;
  return capped;
}

export async function GET(req: NextRequest) {
  try {
    const ctx = await getAuthenticatedContext(req);
    if (!ctx || !ctx.profile?.organization_id || ctx.profile.status !== 'active') {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const requestedOrgId = req.nextUrl?.searchParams?.get('organizationId');
    const targetOrgId =
      requestedOrgId && isSuperAdminUser(ctx)
        ? requestedOrgId
        : ctx.profile.organization_id;

    const admin = createAdminClient();
    const { data: orgData, error } = await admin
      .from('organizations')
      .select('id, bank_info')
      .eq('id', targetOrgId)
      .single();

    if (error || !orgData) {
      return NextResponse.json({ error: 'Empresa no encontrada.' }, { status: 404 });
    }

    const examples = getOrganizationQuoteExamples(orgData as Organization);
    return NextResponse.json({
      examples,
      mergedProfile: mergeQuoteStyleProfiles(examples),
    });
  } catch (err: any) {
    console.error('Error GET /api/admin/quote-examples:', err);
    return NextResponse.json(
      { error: err?.message || 'Error al obtener ejemplos de cotización.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await getAuthenticatedContext(req);
    if (!ctx || !ctx.profile?.organization_id || ctx.profile.status !== 'active') {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const aiGuard = await guardAiEndpoint(ctx, extractClientIp(req.headers));
    if (!aiGuard.allowed && aiGuard.response) {
      return aiGuard.response;
    }

    const contentType = req.headers.get('content-type') || '';
    const admin = createAdminClient();
    let targetOrgId = ctx.profile.organization_id;
    const incomingItems: Array<{
      name: string;
      fileType: QuoteExampleFileType;
      rawText: string;
      fallbackMode?: boolean;
    }> = [];

    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      const formOrgId = formData.get('organizationId');
      if (typeof formOrgId === 'string' && formOrgId && isSuperAdminUser(ctx)) {
        targetOrgId = formOrgId;
      }

      if (!canEditOrgExamples(ctx, targetOrgId)) {
        return NextResponse.json(
          { error: 'Solo administradores o dueños de la empresa pueden cargar ejemplos.' },
          { status: 403 }
        );
      }

      const files = [
        ...formData.getAll('files'),
        ...formData.getAll('file'),
      ].filter((f): f is File => f instanceof File && f.size > 0);

      const pastedText = formData.get('rawText');
      const pastedName = formData.get('name');

      if (files.length === 0 && typeof pastedText === 'string' && pastedText.trim()) {
        incomingItems.push({
          name:
            typeof pastedName === 'string' && pastedName.trim()
              ? pastedName.trim()
              : 'Ejemplo de texto pegado',
          fileType: 'text',
          rawText: pastedText.trim().slice(0, MAX_QUOTE_RAW_TEXT),
        });
      } else {
        for (const file of files.slice(0, 6)) {
          const extracted = await extractTextFromUploadedFile(file, targetOrgId);
          incomingItems.push({
            name: file.name || 'Cotización adjunta',
            fileType: extracted.fileType,
            rawText: extracted.rawText,
            fallbackMode: extracted.fallbackMode,
          });
        }
      }
    } else {
      const body = await req.json();
      if (typeof body?.organizationId === 'string' && body.organizationId && isSuperAdminUser(ctx)) {
        targetOrgId = body.organizationId;
      }

      if (!canEditOrgExamples(ctx, targetOrgId)) {
        return NextResponse.json(
          { error: 'Solo administradores o dueños de la empresa pueden cargar ejemplos.' },
          { status: 403 }
        );
      }

      const list = Array.isArray(body?.items)
        ? body.items
        : body?.rawText
        ? [body]
        : [];
      for (const item of list.slice(0, 6)) {
        const rawText = String(item?.rawText || '').trim().slice(0, MAX_QUOTE_RAW_TEXT);
        if (!rawText) continue;
        const fileType: QuoteExampleFileType =
          item?.fileType === 'pdf' ||
          item?.fileType === 'excel' ||
          item?.fileType === 'image' ||
          item?.fileType === 'text'
            ? item.fileType
            : 'text';
        incomingItems.push({
          name: String(item?.name || 'Cotización de referencia').trim().slice(0, 140),
          fileType,
          rawText,
        });
      }
    }

    if (incomingItems.length === 0) {
      return NextResponse.json(
        { error: 'Adjunte al menos un archivo o texto de cotización válido.' },
        { status: 400 }
      );
    }

    const { data: orgData, error: orgErr } = await admin
      .from('organizations')
      .select('id, name, bank_info')
      .eq('id', targetOrgId)
      .single();

    if (orgErr || !orgData) {
      return NextResponse.json({ error: 'Empresa no encontrada.' }, { status: 404 });
    }

    const org = orgData as Organization;
    const existingExamples = getOrganizationQuoteExamples(org);
    const aiExtractor = await buildGeminiStyleExtractor(targetOrgId);
    const nowIso = new Date().toISOString();

    const newRecords: QuoteExampleRecord[] = [];
    for (const item of incomingItems) {
      const { profile, fallbackMode } = await extractQuoteStyleWithAiFallback(
        item.rawText,
        item.name,
        org.name,
        aiExtractor
      );
      newRecords.push({
        id: crypto.randomUUID(),
        name: item.name,
        fileType: item.fileType,
        rawText: item.rawText,
        styleProfile: profile,
        createdAt: nowIso,
        fallbackMode: Boolean(item.fallbackMode || fallbackMode),
      });
    }

    const saved = await persistOrgExamples(targetOrgId, [
      ...existingExamples,
      ...newRecords,
    ]);

    if (process.env.GEMINI_API_KEY?.trim() && newRecords.some((r) => !r.fallbackMode)) {
      await aiGuard.consumeCredit();
    }

    return NextResponse.json({
      examples: saved,
      added: newRecords,
      mergedProfile: mergeQuoteStyleProfiles(saved),
      fallbackMode: newRecords.some((r) => Boolean(r.fallbackMode)),
    });
  } catch (err: any) {
    console.error('Error POST /api/admin/quote-examples:', err);
    return NextResponse.json(
      { error: err?.message || 'Error al procesar los ejemplos de cotización.' },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const ctx = await getAuthenticatedContext(req);
    if (!ctx || !ctx.profile?.organization_id) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    let id = req.nextUrl?.searchParams?.get('id') || '';
    let targetOrgId = ctx.profile.organization_id;
    const reqOrgId = req.nextUrl?.searchParams?.get('organizationId');
    if (reqOrgId && isSuperAdminUser(ctx)) {
      targetOrgId = reqOrgId;
    }

    if (!id) {
      const body = await req.json().catch(() => ({}));
      if (typeof body?.id === 'string') id = body.id;
      if (typeof body?.organizationId === 'string' && isSuperAdminUser(ctx)) {
        targetOrgId = body.organizationId;
      }
    }

    if (!canEditOrgExamples(ctx, targetOrgId)) {
      return NextResponse.json(
        { error: 'No tiene permisos para eliminar ejemplos de esta empresa.' },
        { status: 403 }
      );
    }

    if (!id) {
      return NextResponse.json({ error: 'Falta el ID del ejemplo a eliminar.' }, { status: 400 });
    }

    const admin = createAdminClient();
    const { data: orgData, error } = await admin
      .from('organizations')
      .select('id, bank_info')
      .eq('id', targetOrgId)
      .single();

    if (error || !orgData) {
      return NextResponse.json({ error: 'Empresa no encontrada.' }, { status: 404 });
    }

    const existing = getOrganizationQuoteExamples(orgData as Organization);
    const next = existing.filter((ex) => ex.id !== id);
    const saved = await persistOrgExamples(targetOrgId, next);

    return NextResponse.json({
      examples: saved,
      mergedProfile: mergeQuoteStyleProfiles(saved),
    });
  } catch (err: any) {
    console.error('Error DELETE /api/admin/quote-examples:', err);
    return NextResponse.json(
      { error: err?.message || 'Error al eliminar ejemplo.' },
      { status: 500 }
    );
  }
}

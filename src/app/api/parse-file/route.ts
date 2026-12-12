import { NextRequest, NextResponse } from 'next/server';
import { extractPdfTextSafe } from '@/lib/pdf-extract';
import { parseSpreadsheetBufferToText } from '@/lib/spreadsheet-io';
import { getAuthenticatedContext } from '@/lib/supabase/admin';
import { validateImageMagicBytes, validateSpreadsheetMagicBytes } from '@/lib/file-validation';
import {
  checkDistributedRateLimit,
  executeGeminiWithCascade,
  extractClientIp,
  guardAiEndpoint,
  isGeminiUnavailableError,
  sanitizeAiErrorForClient,
} from '@/lib/ai-optimizer';

export const runtime = 'nodejs';

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

const ALLOWED_TYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel',
  'text/csv',
  'text/plain',
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
]);

const ALLOWED_EXTENSIONS = new Set([
  '.pdf',
  '.xlsx',
  '.xls',
  '.csv',
  '.txt',
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.heic',
]);

const OCR_INSTRUCTION =
  'Extrae en formato tabular compacto (sin texto introductorio): Título/Proveedor si existe, luego una línea por ítem: Cantidad | Descripción | Monto CLP | Doc (Factura/Boleta). Preserva montos exactos.';

export async function POST(req: NextRequest) {
  try {
    const ctx = await getAuthenticatedContext(req, { allowLocalDemo: true });
    if (!ctx || !ctx.profile?.organization_id || !ctx.organization) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }
    if (ctx.profile.status !== 'active' || ctx.organization.is_active === false) {
      return NextResponse.json({ error: 'Cuenta o empresa inactiva.' }, { status: 403 });
    }

    const clientIp = extractClientIp(req.headers);
    const demoPlanTier =
      req.cookies?.get('figura_demo_plan')?.value ||
      req.headers.get('x-figura-demo-plan') ||
      undefined;

    let formData: FormData;
    try {
      formData = await req.formData();
    } catch (formErr: any) {
      const contentType = (req.headers.get('content-type') || '').toLowerCase();
      const contentLen = Number(req.headers.get('content-length') || 0);
      const errMsg = String(formErr?.message || formErr || '').toLowerCase();
      const isSizeOrTruncated =
        (Number.isFinite(contentLen) && contentLen > MAX_FILE_SIZE) ||
        /size|limit|large|413|exceed|too big|max/i.test(errMsg) ||
        (contentType.includes('multipart/form-data') &&
          /body|formdata|unexpected end|truncated/i.test(errMsg));

      return NextResponse.json(
        {
          error: isSizeOrTruncated
            ? `El archivo excede el tamaño máximo permitido de ${MAX_FILE_SIZE / 1024 / 1024} MB.`
            : 'No se pudo procesar el formulario adjunto. Verifica que el envío sea multipart/form-data.',
        },
        { status: isSizeOrTruncated ? 413 : 400 }
      );
    }
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No se adjuntó ningún archivo.' }, { status: 400 });
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: `El archivo excede el tamaño máximo de ${MAX_FILE_SIZE / 1024 / 1024} MB.` },
        { status: 400 }
      );
    }

    const fileType = file.type || '';
    const rawName = file.name || 'documento';
    const fileName = rawName.toLowerCase();
    const extension = fileName.includes('.') ? '.' + fileName.split('.').pop() : '';

    if (!ALLOWED_TYPES.has(fileType) && !ALLOWED_EXTENSIONS.has(extension)) {
      return NextResponse.json(
        { error: 'Formato no soportado. Use PDF, XLSX, CSV, TXT o Imágenes (JPG, PNG, WEBP).' },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    let text = '';
    let pages = 0;
    let usedGeminiOcr = false;
    let fallbackMode = false;
    let ocrGuard: Awaited<ReturnType<typeof guardAiEndpoint>> | null = null;

    const formatParsedResponse = (rawText: string) => {
      // Compactar líneas vacías repetidas para ahorrar tokens en llamadas posteriores
      let normalized = rawText.replace(/\n{3,}/g, '\n\n').trim();
      const MAX_TEXT_LENGTH = 24000;
      if (normalized.length > MAX_TEXT_LENGTH) {
        normalized = normalized.substring(0, MAX_TEXT_LENGTH) + '\n... (truncado)';
      }
      return NextResponse.json({
        text: normalized,
        type: fileType || extension,
        pages,
        ocrApplied: usedGeminiOcr,
        ...(fallbackMode ? { fallbackMode: true } : {}),
      });
    };

    const enforceLocalParseRateLimit = async (): Promise<NextResponse | null> => {
      const allowed = await checkDistributedRateLimit(`parse_local:${clientIp}`, 120, 3600);
      if (!allowed) {
        return NextResponse.json(
          { error: 'Demasiados archivos procesados por hora. Intenta nuevamente más tarde.' },
          { status: 429 }
        );
      }
      return null;
    };

    const runMultimodalOcrWithFallback = async (
      mimeType: string,
      localFallbackText: string,
      isDemoMode: boolean,
      forceDeterministic = false
    ): Promise<string> => {
      if (forceDeterministic || !process.env.GEMINI_API_KEY?.trim()) {
        fallbackMode = true;
        return localFallbackText;
      }
      try {
        const base64Data = buffer.toString('base64');
        const { text: ocrResult } = await executeGeminiWithCascade({
          task: isDemoMode ? 'demo_sandbox' : 'ocr',
          routeLabel: 'parse-file',
          organizationId: ctx.organization?.id || null,
          contents: [
            {
              role: 'user',
              parts: [
                {
                  inlineData: {
                    data: base64Data,
                    mimeType,
                  },
                },
                { text: OCR_INSTRUCTION },
              ],
            },
          ],
        });
        usedGeminiOcr = true;
        return ocrResult;
      } catch (ocrErr: any) {
        if (isGeminiUnavailableError(ocrErr)) {
          fallbackMode = true;
          return localFallbackText;
        }
        const errStatus =
          typeof ocrErr?.status === 'number'
            ? ocrErr.status
            : typeof ocrErr?.code === 'number'
            ? ocrErr.code
            : 0;
        const errMsg = String(ocrErr?.message || '');
        if (errStatus === 400 || /\b400\b|INVALID_ARGUMENT/i.test(errMsg)) {
          throw Object.assign(
            new Error('El documento adjunto está dañado o no es legible.'),
            { status: 400, isClientValidationError: true }
          );
        }
        throw ocrErr;
      }
    };

    if (fileType === 'application/pdf' || fileName.endsWith('.pdf')) {
      const pdfHeader = buffer.subarray(0, 1024).toString('latin1');
      if (!pdfHeader.includes('%PDF-')) {
        return NextResponse.json(
          { error: 'El archivo PDF no es válido o está dañado.' },
          { status: 400 }
        );
      }

      let pdfParseFailed = false;
      try {
        const pdfData = await extractPdfTextSafe(buffer);
        text = pdfData.text || '';
        pages = pdfData.numpages || 1;
      } catch {
        pdfParseFailed = true;
        text = '';
        pages = 1;
      }

      const hasEofMarker = buffer.includes(Buffer.from('%%EOF'));
      if (
        (pdfParseFailed && !hasEofMarker) ||
        (!hasEofMarker && text.replace(/\s+/g, '').length < 60)
      ) {
        return NextResponse.json(
          { error: 'El archivo PDF está corrupto o incompleto.' },
          { status: 400 }
        );
      }

      // Extracción local determinística cuando el PDF contiene capa de texto (>= 60 chars útiles)
      if (text.replace(/\s+/g, '').length >= 60) {
        const localLimitRes = await enforceLocalParseRateLimit();
        if (localLimitRes) return localLimitRes;
        return formatParsedResponse(text);
      }

      // Fallback automático a Gemini Vision OCR si el PDF es escaneado o basado en imagen (< 60 chars útiles)
      ocrGuard = await guardAiEndpoint(ctx, clientIp, { demoPlanTier });
      if (!ocrGuard.allowed && ocrGuard.response) {
        return ocrGuard.response;
      }
      const cleanExisting = text.trim();
      const localFallback =
        cleanExisting ||
        `Archivo PDF escaneado (${rawName}, ${pages} pág.). OCR visual en modo respaldo local; ingresa o pega líneas clave si necesitas mayor detalle.`;
      text = await runMultimodalOcrWithFallback(
        'application/pdf',
        localFallback,
        ocrGuard.isDemoMode,
        Boolean(ocrGuard.forceDeterministicDemo)
      );
    } else if (
      fileType === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
      fileType === 'application/vnd.ms-excel' ||
      fileType === 'text/csv' ||
      fileName.endsWith('.xlsx') ||
      fileName.endsWith('.xls') ||
      fileName.endsWith('.csv')
    ) {
      const isCsv =
        fileName.endsWith('.csv') ||
        fileType.toLowerCase().split(';')[0].trim() === 'text/csv';
      if (!isCsv) {
        const validation = validateSpreadsheetMagicBytes(buffer, rawName, fileType);
        if (!validation.valid) {
          return NextResponse.json(
            { error: validation.error || 'La planilla adjunta está dañada o no tiene un formato válido.' },
            { status: 400 }
          );
        }
      }
      try {
        text = await parseSpreadsheetBufferToText(buffer, { isCsv });
        if (!text.trim()) {
          return NextResponse.json(
            { error: 'La planilla adjunta no contiene hojas válidas.' },
            { status: 400 }
          );
        }
      } catch {
        return NextResponse.json(
          { error: 'La planilla adjunta está dañada o no tiene un formato válido.' },
          { status: 400 }
        );
      }
      const localLimitRes = await enforceLocalParseRateLimit();
      if (localLimitRes) return localLimitRes;
      return formatParsedResponse(text);
    } else if (fileType === 'text/plain' || fileName.endsWith('.txt')) {
      text = buffer.toString('utf8');
      const localLimitRes = await enforceLocalParseRateLimit();
      if (localLimitRes) return localLimitRes;
      return formatParsedResponse(text);
    } else if (
      fileType.startsWith('image/') ||
      ['.jpg', '.jpeg', '.png', '.webp', '.heic'].some((ext) => fileName.endsWith(ext))
    ) {
      const imageValidation = validateImageMagicBytes(buffer, rawName, fileType);
      if (!imageValidation.valid) {
        return NextResponse.json(
          {
            error:
              imageValidation.error ||
              'La imagen adjunta está dañada o no tiene un formato de imagen válido.',
          },
          { status: 400 }
        );
      }
      ocrGuard = await guardAiEndpoint(ctx, clientIp, { demoPlanTier });
      if (!ocrGuard.allowed && ocrGuard.response) {
        return ocrGuard.response;
      }
      const sizeKb = Math.max(1, Math.round(file.size / 1024));
      const localFallback = `Imagen adjunta (${rawName}, ${sizeKb} KB). OCR multimodal en modo respaldo local sin facturación Gemini activa.`;
      text = await runMultimodalOcrWithFallback(
        imageValidation.detectedMime || fileType || 'image/jpeg',
        localFallback,
        ocrGuard.isDemoMode,
        Boolean(ocrGuard.forceDeterministicDemo)
      );
    } else {
      return NextResponse.json({ error: 'Formato de archivo no soportado.' }, { status: 400 });
    }

    if (ocrGuard && usedGeminiOcr && text && !fallbackMode) {
      await ocrGuard.consumeCredit();
    }

    return formatParsedResponse(text);
  } catch (error: any) {
    if (error?.isClientValidationError && error?.status === 400) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error('Error parsing file:', error);
    const sanitized = sanitizeAiErrorForClient(error);
    return NextResponse.json({ error: sanitized.message }, { status: sanitized.status });
  }
}

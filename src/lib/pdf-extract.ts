import { extractText, getDocumentProxy } from 'unpdf';

const MAX_PDF_PAGES = 25;

/**
 * Extracts text from a PDF buffer safely using modern `unpdf` (replaces vulnerable `pdf-parse` / pdf.js v1).
 * Caps total pages processed to prevent CPU/memory DoS.
 */
export async function extractPdfTextSafe(
  buffer: Buffer | Uint8Array
): Promise<{ text: string; numpages: number }> {
  const bytes = buffer instanceof Uint8Array ? new Uint8Array(buffer) : new Uint8Array(buffer);
  const pdf = await getDocumentProxy(bytes);

  try {
    const totalPages = pdf.numPages || 1;
    const { text } = await extractText(pdf, { mergePages: true });
    const textStr = Array.isArray(text) ? text.join('\n') : String(text || '');

    if (totalPages > MAX_PDF_PAGES) {
      return {
        text: `${textStr.slice(0, 24000)}\n... (PDF de ${totalPages} páginas acotado por seguridad)`,
        numpages: totalPages,
      };
    }

    return {
      text: textStr,
      numpages: totalPages,
    };
  } finally {
    const maybeDestroy = (pdf as unknown as { destroy?: () => Promise<void> }).destroy;
    if (typeof maybeDestroy === 'function') {
      await maybeDestroy.call(pdf).catch(() => {});
    }
  }
}

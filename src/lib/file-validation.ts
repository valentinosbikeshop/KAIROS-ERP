export type SpreadsheetKind = 'csv' | 'xlsx' | 'xls';

export interface SpreadsheetValidationResult {
  valid: boolean;
  kind: SpreadsheetKind;
  error?: string;
}

export function hasZipMagicBytes(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    ((bytes[2] === 0x03 && bytes[3] === 0x04) || (bytes[2] === 0x05 && bytes[3] === 0x06))
  );
}

export function hasOle2MagicBytes(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 8 &&
    bytes[0] === 0xd0 &&
    bytes[1] === 0xcf &&
    bytes[2] === 0x11 &&
    bytes[3] === 0xe0 &&
    bytes[4] === 0xa1 &&
    bytes[5] === 0xb1 &&
    bytes[6] === 0x1a &&
    bytes[7] === 0xe1
  );
}

export function hasSpreadsheetXmlOrHtmlSignature(bytes: Uint8Array): boolean {
  if (bytes.length < 5) return false;
  const checkLen = Math.min(bytes.length, 512);
  for (let i = 0; i < checkLen; i++) {
    if (bytes[i] === 0x00) return false;
  }
  const headSlice = bytes.subarray(0, Math.min(bytes.length, 2048));
  const head = new TextDecoder('utf-8', { fatal: false })
    .decode(headSlice)
    .replace(/^\uFEFF/, '')
    .trimStart()
    .toLowerCase();

  return (
    head.startsWith('<?xml') ||
    head.includes('<workbook') ||
    head.includes('<ss:workbook') ||
    head.startsWith('<html') ||
    head.startsWith('<!doctype html') ||
    head.includes('<table')
  );
}

export function validateSpreadsheetMagicBytes(
  bytes: Uint8Array,
  fileName: string,
  mimeType = ''
): SpreadsheetValidationResult {
  const lowerName = (fileName || '').toLowerCase();
  const lowerMime = (mimeType || '').toLowerCase().split(';')[0].trim();

  if (lowerName.endsWith('.csv') || lowerMime === 'text/csv') {
    return { valid: true, kind: 'csv' };
  }

  const isXlsx =
    lowerName.endsWith('.xlsx') ||
    (!lowerName.endsWith('.xls') &&
      lowerMime === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

  if (isXlsx) {
    if (!hasZipMagicBytes(bytes)) {
      return {
        valid: false,
        kind: 'xlsx',
        error: 'La planilla .xlsx adjunta está dañada o no tiene firma ZIP válida.',
      };
    }
    return { valid: true, kind: 'xlsx' };
  }

  if (!hasOle2MagicBytes(bytes) && !hasSpreadsheetXmlOrHtmlSignature(bytes)) {
    return {
      valid: false,
      kind: 'xls',
      error: 'La planilla .xls adjunta está dañada o no tiene un formato Excel válido.',
    };
  }

  return { valid: true, kind: 'xls' };
}

export interface ImageValidationResult {
  valid: boolean;
  detectedMime?: string;
  error?: string;
}

const HEIF_BRANDS = new Set(['heic', 'heix', 'hevc', 'hevx', 'mif1', 'msf1']);

export function validateImageMagicBytes(
  buffer: Buffer | Uint8Array,
  fileName?: string,
  mimeType?: string
): ImageValidationResult {
  const bytes = buffer;
  const label = fileName ? ` (${fileName})` : '';
  const lowerMime = (mimeType || '').toLowerCase().split(';')[0].trim();

  if (!bytes || bytes.length < 3) {
    return {
      valid: false,
      error: `La imagen adjunta${label} está vacía o dañada.`,
    };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { valid: true, detectedMime: 'image/png' };
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { valid: true, detectedMime: 'image/jpeg' };
  }

  // WebP: RIFF....WEBP
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { valid: true, detectedMime: 'image/webp' };
  }

  // HEIC / HEIF: ISO BMFF ftyp box at offset 4..7 with HEIC/HEIF brand at 8..11
  if (
    bytes.length >= 12 &&
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70
  ) {
    const majorBrand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]).toLowerCase();
    if (HEIF_BRANDS.has(majorBrand)) {
      return {
        valid: true,
        detectedMime: lowerMime === 'image/heif' ? 'image/heif' : 'image/heic',
      };
    }
  }

  return {
    valid: false,
    error: `La imagen adjunta${label} está dañada o no corresponde a un archivo PNG, JPEG, WEBP o HEIC válido.`,
  };
}

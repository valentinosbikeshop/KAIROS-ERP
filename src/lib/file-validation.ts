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

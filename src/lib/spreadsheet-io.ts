import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';

const MAX_UNCOMPRESSED_BYTES = 25 * 1024 * 1024; // 25 MB anti-Zip-Bomb
const MAX_ZIP_ENTRIES = 250;
const DEFAULT_MAX_ROWS = 5000;
const DEFAULT_MAX_COLS = 60;

const CSV_FORMULA_INJECTION_RE = /^[\t\r\n]|^\s*[=+\-@]/;

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    });
}

function escapeXml(value: string): string {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function columnLettersToIndex(letters: string): number {
  let idx = 0;
  for (let i = 0; i < letters.length; i++) {
    idx = idx * 26 + (letters.charCodeAt(i) - 64);
  }
  return Math.max(0, idx - 1);
}

function indexToColumnLetters(index: number): string {
  let n = index + 1;
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function normalizeToUint8Array(input: ArrayBuffer | Uint8Array): Uint8Array {
  if (input instanceof Uint8Array) return input;
  return new Uint8Array(input);
}

export function parseCsvMatrix(
  csvText: string,
  maxRows = DEFAULT_MAX_ROWS,
  maxCols = DEFAULT_MAX_COLS
): string[][] {
  const clean = csvText.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  // Auto-detect delimiter (comma vs semicolon common in es-CL CSVs)
  const firstLine = clean.split(/\r?\n/, 1)[0] || '';
  const commaCount = (firstLine.match(/,/g) || []).length;
  const semiCount = (firstLine.match(/;/g) || []).length;
  const delimiter = semiCount > commaCount ? ';' : ',';

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      if (row.length < maxCols) row.push(field.trim());
      field = '';
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && clean[i + 1] === '\n') i++;
      if (row.length < maxCols) row.push(field.trim());
      if (row.some((c) => c !== '')) {
        rows.push(row);
        if (rows.length >= maxRows) break;
      }
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if ((field !== '' || row.length > 0) && rows.length < maxRows) {
    if (row.length < maxCols) row.push(field.trim());
    if (row.some((c) => c !== '')) {
      rows.push(row);
    }
  }

  return rows;
}

function parseSharedStrings(xml: string): string[] {
  const strings: string[] = [];
  const siRegex = /<si(?:\s[^>]*)?>([\s\S]*?)<\/si>/g;
  let m: RegExpExecArray | null;
  while ((m = siRegex.exec(xml)) !== null) {
    const inner = m[1];
    const tRegex = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g;
    let combined = '';
    let tm: RegExpExecArray | null;
    while ((tm = tRegex.exec(inner)) !== null) {
      combined += decodeXmlEntities(tm[1]);
    }
    strings.push(combined);
  }
  return strings;
}

function parseWorksheetXml(
  xml: string,
  sharedStrings: string[],
  maxRows = DEFAULT_MAX_ROWS,
  maxCols = DEFAULT_MAX_COLS
): string[][] {
  const matrix: string[][] = [];
  const rowRegex = /<row\b[^>]*>([\s\S]*?)<\/row>/g;
  let rm: RegExpExecArray | null;

  while ((rm = rowRegex.exec(xml)) !== null) {
    if (matrix.length >= maxRows) break;
    const rowContent = rm[1];
    const rowCells: string[] = [];
    const cellRegex = /<c\b([^>]*)>([\s\S]*?)<\/c>/g;
    let cm: RegExpExecArray | null;

    while ((cm = cellRegex.exec(rowContent)) !== null) {
      const attrs = cm[1];
      const body = cm[2];
      const refMatch = attrs.match(/\br="([A-Z]+)\d+"/i);
      const colIdx = refMatch ? columnLettersToIndex(refMatch[1].toUpperCase()) : rowCells.length;
      if (colIdx >= maxCols) continue;

      const typeMatch = attrs.match(/\bt="([^"]+)"/);
      const cellType = typeMatch ? typeMatch[1] : '';

      let value = '';
      if (cellType === 'inlineStr') {
        const tMatch = body.match(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/);
        value = tMatch ? decodeXmlEntities(tMatch[1]) : '';
      } else {
        const vMatch = body.match(/<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/);
        const rawV = vMatch ? decodeXmlEntities(vMatch[1]) : '';
        if (cellType === 's') {
          const idx = Number(rawV);
          value = Number.isInteger(idx) && idx >= 0 && idx < sharedStrings.length ? sharedStrings[idx] : '';
        } else if (cellType === 'b') {
          value = rawV === '1' ? 'TRUE' : 'FALSE';
        } else {
          value = rawV;
        }
      }

      while (rowCells.length <= colIdx) rowCells.push('');
      rowCells[colIdx] = value.trim();
    }

    if (rowCells.some((c) => c !== '')) {
      matrix.push(rowCells);
    }
  }

  return matrix;
}

function safeUnzipXlsx(bytes: Uint8Array): Record<string, Uint8Array> {
  // Reject legacy binary BIFF8 (.xls) files cleanly
  if (
    bytes.length >= 4 &&
    bytes[0] === 0xd0 &&
    bytes[1] === 0xcf &&
    bytes[2] === 0x11 &&
    bytes[3] === 0xe0
  ) {
    throw new Error(
      'Formato .xls binario heredado no soportado por seguridad. Guarda la planilla como .xlsx o .csv.'
    );
  }

  let totalUncompressed = 0;
  let entriesCount = 0;

  return unzipSync(bytes, {
    filter(file) {
      entriesCount++;
      if (entriesCount > MAX_ZIP_ENTRIES) {
        throw new Error('La planilla .xlsx excede el máximo de entradas permitidas.');
      }
      totalUncompressed += file.originalSize || 0;
      if (totalUncompressed > MAX_UNCOMPRESSED_BYTES) {
        throw new Error('La planilla .xlsx excede el límite seguro de tamaño descomprimido.');
      }
      return true;
    },
  });
}

function extractXlsxSheets(
  bytes: Uint8Array,
  maxRows = DEFAULT_MAX_ROWS,
  maxCols = DEFAULT_MAX_COLS
): Array<{ name: string; rows: string[][] }> {
  const files = safeUnzipXlsx(bytes);
  const sharedStringsXml = files['xl/sharedStrings.xml']
    ? strFromU8(files['xl/sharedStrings.xml'])
    : '';
  const sharedStrings = sharedStringsXml ? parseSharedStrings(sharedStringsXml) : [];

  const workbookXml = files['xl/workbook.xml'] ? strFromU8(files['xl/workbook.xml']) : '';
  const relsXml = files['xl/_rels/workbook.xml.rels']
    ? strFromU8(files['xl/_rels/workbook.xml.rels'])
    : '';

  const relTargetById = new Map<string, string>();
  const relRegex = /<Relationship\b[^>]*Id="([^"]+)"[^>]*Target="([^"]+)"[^>]*\/?>/g;
  let relM: RegExpExecArray | null;
  while ((relM = relRegex.exec(relsXml)) !== null) {
    const target = relM[2].replace(/^\/+/, '');
    relTargetById.set(relM[1], target.startsWith('xl/') ? target : `xl/${target}`);
  }

  const sheetEntries: Array<{ name: string; path: string }> = [];
  const sheetRegex = /<sheet\b([^>]*)\/?>/g;
  let sm: RegExpExecArray | null;
  while ((sm = sheetRegex.exec(workbookXml)) !== null) {
    const attrs = sm[1];
    const nameMatch = attrs.match(/\bname="([^"]+)"/);
    const rIdMatch = attrs.match(/\br:id="([^"]+)"/);
    const name = nameMatch ? decodeXmlEntities(nameMatch[1]) : `Hoja ${sheetEntries.length + 1}`;
    const targetPath = rIdMatch ? relTargetById.get(rIdMatch[1]) : undefined;
    if (targetPath && files[targetPath]) {
      sheetEntries.push({ name, path: targetPath });
    }
  }

  if (sheetEntries.length === 0) {
    const fallbackPaths = Object.keys(files)
      .filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(k))
      .sort();
    fallbackPaths.forEach((p, idx) => sheetEntries.push({ name: `Hoja ${idx + 1}`, path: p }));
  }

  if (sheetEntries.length === 0) {
    throw new Error('La planilla adjunta no contiene hojas válidas.');
  }

  return sheetEntries.map((sheet) => ({
    name: sheet.name,
    rows: parseWorksheetXml(strFromU8(files[sheet.path]), sharedStrings, maxRows, maxCols),
  }));
}

export function sanitizeCsvCell(val: unknown): string {
  const raw = val === null || val === undefined ? '' : String(val);
  const safe = CSV_FORMULA_INJECTION_RE.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function parseHtmlTableMatrix(
  html: string,
  maxRows: number,
  maxCols: number
): unknown[][] {
  const rowMatches = html.match(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi) || [];
  const matrix: unknown[][] = [];
  for (const rowHtml of rowMatches) {
    if (matrix.length >= maxRows) break;
    const cellMatches = rowHtml.match(/<t[dh]\b[^>]*>[\s\S]*?<\/t[dh]>/gi) || [];
    const row = cellMatches.slice(0, maxCols).map((cell) =>
      decodeXmlEntities(cell.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim())
    );
    if (row.some((c) => c !== '')) {
      matrix.push(row);
    }
  }
  return matrix;
}

function isHtmlSpreadsheet(bytes: Uint8Array): boolean {
  const head = strFromU8(bytes.subarray(0, 512)).trimStart().toLowerCase();
  return head.startsWith('<html') || head.startsWith('<!doctype html') || head.startsWith('<table');
}

export async function parseSpreadsheetBufferToText(
  input: ArrayBuffer | Uint8Array,
  options: { isCsv: boolean; maxRows?: number; maxCols?: number }
): Promise<string> {
  const bytes = normalizeToUint8Array(input);
  const maxRows = options.maxRows ?? DEFAULT_MAX_ROWS;
  const maxCols = options.maxCols ?? DEFAULT_MAX_COLS;

  if (options.isCsv) {
    const text = strFromU8(bytes).replace(/^\uFEFF/, '');
    const matrix = parseCsvMatrix(text, maxRows, maxCols);
    return matrix
      .map((r) => r.filter((_, idx) => idx < maxCols).join(',').replace(/,+$/, ''))
      .filter(Boolean)
      .join('\n');
  }

  if (isHtmlSpreadsheet(bytes)) {
    const matrix = parseHtmlTableMatrix(strFromU8(bytes), maxRows, maxCols);
    return matrix.map((r) => r.join(',')).filter(Boolean).join('\n');
  }

  const sheets = extractXlsxSheets(bytes, maxRows, maxCols);
  return sheets
    .map((sheet) => {
      const body = sheet.rows
        .map((r) => r.join(',').replace(/,+$/, ''))
        .filter(Boolean)
        .join('\n');
      return body ? `--- Hoja: ${sheet.name} ---\n${body}` : '';
    })
    .filter(Boolean)
    .join('\n\n');
}

export async function parseSpreadsheetArrayBufferToMatrix(
  input: ArrayBuffer | Uint8Array,
  isCsv: boolean,
  options?: { maxRows?: number; maxCols?: number }
): Promise<unknown[][]> {
  const bytes = normalizeToUint8Array(input);
  const maxRows = options?.maxRows ?? DEFAULT_MAX_ROWS;
  const maxCols = options?.maxCols ?? DEFAULT_MAX_COLS;

  if (isCsv) {
    return parseCsvMatrix(strFromU8(bytes), maxRows, maxCols);
  }
  if (isHtmlSpreadsheet(bytes)) {
    return parseHtmlTableMatrix(strFromU8(bytes), maxRows, maxCols);
  }
  const sheets = extractXlsxSheets(bytes, maxRows, maxCols);
  return sheets[0]?.rows || [];
}

function buildWorksheetXml(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) {
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData/></worksheet>`;
  }

  const headers = Array.from(
    rows.reduce((set, row) => {
      Object.keys(row).forEach((k) => set.add(k));
      return set;
    }, new Set<string>())
  );

  const matrix: unknown[][] = [
    headers,
    ...rows.map((r) => headers.map((h) => r[h])),
  ];

  const rowXmls = matrix
    .map((rowVals, rowIdx) => {
      const rNum = rowIdx + 1;
      const cellsXml = rowVals
        .map((val, colIdx) => {
          const ref = `${indexToColumnLetters(colIdx)}${rNum}`;
          if (typeof val === 'number' && Number.isFinite(val)) {
            return `<c r="${ref}"><v>${val}</v></c>`;
          }
          const rawStr = val === null || val === undefined ? '' : String(val);
          const safeStr = CSV_FORMULA_INJECTION_RE.test(rawStr) ? `'${rawStr}` : rawStr;
          return `<c r="${ref}" t="inlineStr"><is><t>${escapeXml(safeStr)}</t></is></c>`;
        })
        .join('');
      return `<row r="${rNum}">${cellsXml}</row>`;
    })
    .join('');

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rowXmls}</sheetData></worksheet>`;
}

export function buildWorkbookXlsxBytes(
  sheets: Array<{ name: string; rows: Record<string, unknown>[] }>
): Uint8Array {
  const normalizedSheets = (sheets.length > 0 ? sheets : [{ name: 'Datos', rows: [] }]).map(
    (s, idx) => ({
      name: s.name.replace(/[:\\/?*\[\]]/g, '_').slice(0, 31) || `Hoja_${idx + 1}`,
      rows: s.rows || [],
    })
  );

  const files: Record<string, Uint8Array> = {
    '[Content_Types].xml': strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  ${normalizedSheets
    .map(
      (_, idx) =>
        `<Override PartName="/xl/worksheets/sheet${idx + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
    )
    .join('')}
</Types>`
    ),
    '_rels/.rels': strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`
    ),
    'xl/workbook.xml': strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    ${normalizedSheets
      .map(
        (s, idx) =>
          `<sheet name="${escapeXml(s.name)}" sheetId="${idx + 1}" r:id="rId${idx + 1}"/>`
      )
      .join('')}
  </sheets>
</workbook>`
    ),
    'xl/_rels/workbook.xml.rels': strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${normalizedSheets
    .map(
      (_, idx) =>
        `<Relationship Id="rId${idx + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${idx + 1}.xml"/>`
    )
    .join('')}
</Relationships>`
    ),
  };

  normalizedSheets.forEach((sheet, idx) => {
    files[`xl/worksheets/sheet${idx + 1}.xml`] = strToU8(buildWorksheetXml(sheet.rows));
  });

  return zipSync(files, { level: 6 });
}

export async function downloadWorkbookXlsx(
  filename: string,
  sheets: Array<{ name: string; rows: Record<string, unknown>[] }>
): Promise<void> {
  const bytes = buildWorkbookXlsxBytes(sheets);
  const blob = new Blob([bytes.buffer as ArrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

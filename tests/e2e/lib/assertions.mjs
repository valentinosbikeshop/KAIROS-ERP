import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { extractText, getDocumentProxy } from 'unpdf';
import { strFromU8, unzipSync } from 'fflate';

export async function downloadToBuffer(download) {
  const filePath = await download.path();
  if (filePath && fs.existsSync(filePath)) {
    return fs.readFileSync(filePath);
  }
  const stream = await download.createReadStream();
  if (!stream) {
    throw new Error('Playwright Download provided neither path nor readable stream.');
  }
  const chunks = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

/**
 * Decompresses /FlateDecode PDF streams (or reads raw streams) and extracts
 * image drawing CTM matrices (`a b c d e f cm` preceding `/Im* Do` or `/I* Do`).
 */
function extractDrawnImagesFromPdf(rawLatin1) {
  const drawnImages = [];
  const streamRegex = /<<([\s\S]*?)>>\s*stream\r?\n([\s\S]*?)endstream/g;
  const cmDoRegex =
    /([-+]?\d*\.?\d+(?:[eE][-+]?\d+)?)\s+([-+]?\d*\.?\d+(?:[eE][-+]?\d+)?)\s+([-+]?\d*\.?\d+(?:[eE][-+]?\d+)?)\s+([-+]?\d*\.?\d+(?:[eE][-+]?\d+)?)\s+([-+]?\d*\.?\d+(?:[eE][-+]?\d+)?)\s+([-+]?\d*\.?\d+(?:[eE][-+]?\d+)?)\s+cm\s+(?:(?!(?:\bcm\b|\bQ\b))[\s\S])*?\/([A-Za-z0-9_.-]+)\s+Do\b/g;

  for (const m of rawLatin1.matchAll(streamRegex)) {
    const dict = m[1];
    if (/\/Subtype\s*\/Image\b/.test(dict)) continue;

    let content = m[2];
    if (/\/FlateDecode\b/.test(dict)) {
      const rawBuf = Buffer.from(m[2], 'latin1');
      let inflated = null;
      try {
        inflated = zlib.inflateSync(rawBuf);
      } catch {
        const trimmed = m[2].replace(/\r?\n$/, '');
        try {
          inflated = zlib.inflateSync(Buffer.from(trimmed, 'latin1'));
        } catch {
          inflated = null;
        }
      }
      if (!inflated) continue;
      content = inflated.toString('latin1');
    }

    for (const cmMatch of content.matchAll(cmDoRegex)) {
      const a = Number(cmMatch[1]);
      const d = Number(cmMatch[4]);
      if (!Number.isFinite(a) || !Number.isFinite(d) || Math.abs(a) <= 0 || Math.abs(d) <= 0) {
        continue;
      }
      const widthPt = Math.abs(a);
      const heightPt = Math.abs(d);
      drawnImages.push({
        name: cmMatch[7],
        widthPt,
        heightPt,
        drawnRatio: widthPt / heightPt,
      });
    }
  }
  return drawnImages;
}

/**
 * Parses a downloaded PDF buffer using unpdf AND inspects raw PDF objects
 * and page content stream CTM matrices for embedded/drawn images.
 */
export async function inspectDownloadedPdf(downloadOrBuffer) {
  const buffer = Buffer.isBuffer(downloadOrBuffer)
    ? downloadOrBuffer
    : await downloadToBuffer(downloadOrBuffer);

  assert.ok(buffer.length > 200, `Downloaded PDF is suspiciously small (${buffer.length} bytes)`);
  assert.equal(
    buffer.subarray(0, 5).toString('ascii'),
    '%PDF-',
    'Downloaded file does not start with %PDF- signature'
  );

  const bytes = new Uint8Array(buffer);
  const pdf = await getDocumentProxy(bytes);
  let numPages = 1;
  let text = '';
  try {
    numPages = pdf.numPages || 1;
    const extracted = await extractText(pdf, { mergePages: true });
    text = Array.isArray(extracted.text)
      ? extracted.text.join('\n')
      : String(extracted.text || '');
  } finally {
    if (typeof pdf?.destroy === 'function') {
      await pdf.destroy().catch(() => {});
    }
  }

  const rawLatin1 = buffer.toString('latin1');

  const imageMatches = [...rawLatin1.matchAll(/\/Subtype\s*\/Image[\s\S]{0,220}?\/Width\s+(\d+)[\s\S]{0,120}?\/Height\s+(\d+)/g)];
  const images = imageMatches.map((m) => ({
    width: Number(m[1]),
    height: Number(m[2]),
    ratio: Number(m[1]) / Math.max(1, Number(m[2])),
  }));

  const drawnImages = extractDrawnImagesFromPdf(rawLatin1);

  const hasImageXObject =
    /\/Subtype\s*\/Image/.test(rawLatin1) || images.length > 0;

  return {
    buffer,
    numPages,
    text,
    hasImageXObject,
    images,
    drawnImages,
  };
}

export function assertPdfContains(pdfInfo, patterns, contextLabel = 'PDF') {
  for (const pat of patterns) {
    if (pat instanceof RegExp) {
      assert.match(pdfInfo.text, pat, `${contextLabel} missing expected pattern ${pat}`);
    } else {
      assert.ok(
        pdfInfo.text.includes(String(pat)),
        `${contextLabel} missing expected substring "${pat}"`
      );
    }
  }
}

export function assertPdfHasLogo(pdfInfo, contextLabel = 'PDF') {
  assert.ok(
    pdfInfo.hasImageXObject,
    `Expected ${contextLabel} to embed an image XObject (org logo), but none was found`
  );
}

export function assertPdfOmitsLogo(pdfInfo, contextLabel = 'PDF') {
  assert.ok(
    !pdfInfo.hasImageXObject,
    `Expected ${contextLabel} NOT to embed org logo image XObject, but found ${pdfInfo.images.length} image(s)`
  );
}

export function assertPdfOmitsBankDetails(pdfInfo, bankMarkers = []) {
  assert.ok(
    !/Datos Oficiales para Transferencia|Datos Bancarios para Transferencia/i.test(pdfInfo.text),
    'PDF unexpectedly included bank transfer section when include_company_bank_details was unchecked'
  );
  for (const marker of bankMarkers) {
    assert.ok(
      !pdfInfo.text.includes(marker),
      `PDF unexpectedly leaked bank marker "${marker}" when opt-in checkbox was false`
    );
  }
}

export function assertPdfHasBankDetails(pdfInfo, bankMarkers = []) {
  assert.ok(
    /Transferencia|Cuenta|Banco|Datos de Facturaci[oó]n/i.test(pdfInfo.text),
    'PDF missing bank/billing section when include_company_bank_details was checked'
  );
  for (const marker of bankMarkers) {
    assert.ok(
      pdfInfo.text.includes(marker),
      `PDF missing expected bank/company detail "${marker}"`
    );
  }
}

function decodeXmlEntities(text) {
  return String(text || '')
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

function columnLettersToIndex(letters) {
  let idx = 0;
  for (let i = 0; i < letters.length; i++) {
    idx = idx * 26 + (letters.charCodeAt(i) - 64);
  }
  return Math.max(0, idx - 1);
}

function parseSharedStringsXml(xml) {
  const strings = [];
  const siRegex = /<si(?:\s[^>]*)?>([\s\S]*?)<\/si>/g;
  let m;
  while ((m = siRegex.exec(xml)) !== null) {
    const inner = m[1];
    const tRegex = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g;
    let combined = '';
    let tm;
    while ((tm = tRegex.exec(inner)) !== null) {
      combined += decodeXmlEntities(tm[1]);
    }
    strings.push(combined);
  }
  return strings;
}

function parseWorksheetXmlRows(xml, sharedStrings) {
  const matrix = [];
  const rowRegex = /<row\b[^>]*>([\s\S]*?)<\/row>/g;
  let rm;
  while ((rm = rowRegex.exec(xml)) !== null) {
    const rowContent = rm[1];
    const rowCells = [];
    const cellRegex = /<c\b([^>]*)>([\s\S]*?)<\/c>/g;
    let cm;
    while ((cm = cellRegex.exec(rowContent)) !== null) {
      const attrs = cm[1];
      const body = cm[2];
      const refMatch = attrs.match(/\br="([A-Z]+)\d+"/i);
      const colIdx = refMatch ? columnLettersToIndex(refMatch[1].toUpperCase()) : rowCells.length;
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
          value = rawV === '1';
        } else if (cellType === 'str' || cellType === 'e') {
          value = rawV;
        } else if (rawV !== '' && !Number.isNaN(Number(rawV))) {
          value = Number(rawV);
        } else {
          value = rawV;
        }
      }

      while (rowCells.length <= colIdx) rowCells.push('');
      rowCells[colIdx] = value;
    }
    if (rowCells.some((c) => c !== '')) {
      matrix.push(rowCells);
    }
  }
  return matrix;
}

/**
 * Parses a downloaded Excel (.xlsx) file via fflate OOXML and exposes sheet names + AOA rows.
 */
export async function inspectDownloadedXlsx(downloadOrBuffer) {
  const buffer = Buffer.isBuffer(downloadOrBuffer)
    ? downloadOrBuffer
    : await downloadToBuffer(downloadOrBuffer);

  assert.ok(buffer.length > 100, `Downloaded XLSX is too small (${buffer.length} bytes)`);
  const files = unzipSync(new Uint8Array(buffer));
  const sharedStringsXml = files['xl/sharedStrings.xml']
    ? strFromU8(files['xl/sharedStrings.xml'])
    : '';
  const sharedStrings = sharedStringsXml ? parseSharedStringsXml(sharedStringsXml) : [];
  const workbookXml = files['xl/workbook.xml'] ? strFromU8(files['xl/workbook.xml']) : '';
  const relsXml = files['xl/_rels/workbook.xml.rels']
    ? strFromU8(files['xl/_rels/workbook.xml.rels'])
    : '';

  const relTargetById = new Map();
  const relRegex = /<Relationship\b[^>]*Id="([^"]+)"[^>]*Target="([^"]+)"[^>]*\/?>/g;
  let relM;
  while ((relM = relRegex.exec(relsXml)) !== null) {
    const target = relM[2].replace(/^\/+/, '');
    relTargetById.set(relM[1], target.startsWith('xl/') ? target : `xl/${target}`);
  }

  const sheetEntries = [];
  const sheetRegex = /<sheet\b([^>]*)\/?>/g;
  let sm;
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
    Object.keys(files)
      .filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(k))
      .sort()
      .forEach((p, idx) => sheetEntries.push({ name: `Hoja ${idx + 1}`, path: p }));
  }

  assert.ok(sheetEntries.length > 0, 'XLSX workbook contains 0 sheets');

  const sheetNames = [];
  const sheets = {};
  const allRows = [];
  for (const entry of sheetEntries) {
    const rows = parseWorksheetXmlRows(strFromU8(files[entry.path]), sharedStrings);
    sheetNames.push(entry.name);
    sheets[entry.name] = rows;
    allRows.push(...rows);
  }

  return {
    buffer,
    sheetNames,
    sheets,
    allRows,
    flatText: allRows.map((r) => r.join(' | ')).join('\n'),
  };
}

/**
 * Verifies Chilean currency / numeric formatting conventions (dot thousands, comma decimals).
 */
export function assertChileanFormat(text, { currency = 'CLP', expectRegex } = {}) {
  if (expectRegex) {
    assert.match(text, expectRegex, `Expected Chilean formatted value matching ${expectRegex}`);
  }
  if (currency === 'UF') {
    assert.ok(
      !/\bUF\s*\d[\d.]*\.\d{1,2}\b/.test(text) &&
        !/\bUF\s*\d{1,3}(?:,\d{3})+(?:\.\d+)?\b/.test(text),
      `Found non-Chilean UF formatting (dot decimal or comma thousands) in: ${text}`
    );
  }
  if (currency === 'USD') {
    assert.ok(
      !/US\$\s*\d{1,3}(?:,\d{3})+(?:\.\d+)?\b/.test(text) &&
        !/US\$\s*\d[\d.]*\.\d{1,2}\b/.test(text),
      `Found US-locale USD formatting (comma thousands / dot decimals) instead of es-CL in: ${text}`
    );
  }
  if (currency === 'CLP') {
    assert.ok(
      !/(?<!US)\$\s*\d{1,3}(?:,\d{3})+(?:\.\d+)?\b/.test(text) &&
        !/(?<!US)\$\s*\d[\d.]*\.\d{1,2}\b/.test(text),
      `Found US-locale CLP formatting (comma thousands / dot decimals) in: ${text}`
    );
  }
  // Guard against bare US-locale numbers (e.g. "1,234.56" without currency prefix)
  assert.ok(
    !/(?<![\w.,-])\d{1,3}(?:,\d{3})+\.\d{1,2}(?![\w.,])/.test(text),
    `Found bare US-locale formatted number (comma thousands + dot decimal) in: ${text}`
  );
}

import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const pdfParse = require('pdf-parse');
const XLSX = require('xlsx');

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
 * Parses a downloaded PDF buffer using pdf-parse AND inspects raw PDF objects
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

  const parsed = await pdfParse(buffer);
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
    numPages: parsed.numpages || 1,
    text: parsed.text || '',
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

/**
 * Parses a downloaded Excel (.xlsx) file via xlsx and exposes sheet names + AOA rows.
 */
export async function inspectDownloadedXlsx(downloadOrBuffer) {
  const buffer = Buffer.isBuffer(downloadOrBuffer)
    ? downloadOrBuffer
    : await downloadToBuffer(downloadOrBuffer);

  assert.ok(buffer.length > 100, `Downloaded XLSX is too small (${buffer.length} bytes)`);
  const wb = XLSX.read(buffer, { type: 'buffer' });
  assert.ok(wb.SheetNames.length > 0, 'XLSX workbook contains 0 sheets');

  const sheets = {};
  const allRows = [];
  for (const name of wb.SheetNames) {
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: '' });
    sheets[name] = rows;
    allRows.push(...rows);
  }

  return {
    buffer,
    sheetNames: wb.SheetNames,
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

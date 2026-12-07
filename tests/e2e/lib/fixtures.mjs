import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
import { strToU8, zipSync } from 'fflate';

const require = createRequire(import.meta.url);
const { jsPDF } = require('jspdf');

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

/**
 * Generates a genuine valid binary PNG buffer with exact IHDR dimensions.
 */
export function makePngBuffer(width = 200, height = 200, rgba = [18, 97, 224, 255]) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const stride = 1 + width * 4;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * stride;
    raw[rowStart] = 0; // filter type 0
    for (let x = 0; x < width; x++) {
      const px = rowStart + 1 + x * 4;
      raw[px] = rgba[0];
      raw[px + 1] = rgba[1];
      raw[px + 2] = rgba[2];
      raw[px + 3] = rgba[3];
    }
  }

  const compressed = zlib.deflateSync(raw);
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

export function makeSquareLogoPng() {
  return makePngBuffer(200, 200, [15, 23, 42, 255]);
}

export function makeWideLogoPng(width = 300, height = 100) {
  return makePngBuffer(width, height, [140, 111, 66, 255]);
}

export function makeTallLogoPng(width = 100, height = 400) {
  return makePngBuffer(width, height, [70, 115, 102, 255]);
}

export function makeCorruptPngBuffer() {
  return Buffer.from('NOT_A_REAL_PNG_CORRUPT_HEADER_BYTES_12345');
}

export function makeCorruptPdfBuffer() {
  return Buffer.from('%PDF-1.4\n%%CORRUPT_BODY_NO_XREF_EOF');
}

export function makeFakeExeBuffer() {
  return Buffer.from('MZ\x90\x00\x03\x00\x00\x00FAKE_EXECUTABLE_BINARY');
}

export function makeOversizedBuffer(bytes = 11 * 1024 * 1024) {
  return Buffer.alloc(bytes, 0x41);
}

// =========================================================================
// 7 DUO PRODUCCIONES QUOTE FIXTURES
// =========================================================================

export function duoGenderRevealText() {
  return [
    'Cotización Productora de eventos DUO',
    'Estimada Camila,',
    'Junto con saludar cordialmente, agradecemos la oportunidad de presentar nuestra propuesta musical y técnica para su evento.',
    '',
    'Datos del evento',
    'Tipo de evento: Gender Reveal',
    'Fecha: 14 de diciembre de 2026',
    'Duración: 2 horas de servicio musical',
    'Lugar: Casa Piedra, Vitacura',
    'Horario de evento: 17:00 a 19:00 hrs',
    'Horario de llegada del equipo: 15:45 hrs (montaje y prueba de sonido)',
    'Invitados: 80 personas aprox.',
    '',
    'Ficha técnica',
    'Músicos: Cuarteto de Cuerdas Eléctricas y Acústicas DUO',
    'Equipo de sonido: Sistema PA Line Array compacto + micrófono inalámbrico',
    'Iluminación y efectos: Iluminación ambiental cálida interior',
    'Vestimenta: Formal etiqueta acorde al evento',
    'Nota de exposición climática: En caso de locación exterior se requiere toldo y protección ante lluvia o sol directo.',
    '',
    'Propuesta Económica (Consolidado sin desglose)',
    'Valor Neto: $929.500',
    'IVA 19%: $176.605',
    'Valor Total: $1.106.105',
    '',
    'Reserva de Fecha y Condiciones de Pago',
    'Para confirmar disponibilidad y asegurar agenda se solicita abono del 50% ($553.053) al aprobar esta cotización.',
    '',
    'Quedamos atentos a sus comentarios.',
    'Productora de eventos DUO SpA',
  ].join('\n');
}

export function duoMatrimonioCyberText() {
  return [
    'Cotización Productora de eventos DUO',
    'Cotización Cyber: valores con 10% de descuento',
    'Estimado Rodrigo,',
    'Gracias por contactarnos para su matrimonio. Presentamos nuestras alternativas con 10% de descuento Cyber.',
    '',
    'Datos del evento',
    'Tipo de evento: Matrimonio (Ceremonia + Cóctel + Cena)',
    'Fecha: 20 de marzo de 2027',
    'Duración: 4 horas',
    'Lugar: Casona Reina Sur',
    '',
    'Ficha técnica',
    'Músicos: Formatos A, B, C, D y E según bloque elegido',
    'Equipo de sonido: Amplificación profesional incluida',
    'Nota de exposición climática: Requiere cobertura de sombra o lluvia si es en jardín.',
    '',
    'Comparación Multi-Opción (Bloques A-E)',
    'Opción A | 2 Músicos (Dúo Cuerdas) | Sin descuento: $480.000 | Con 10% dcto: $432.000 Total c/IVA (Neto: $363.025)',
    'Opción B | 3 Músicos (Trío Gala) | Sin descuento: $650.000 | Con 10% dcto: $585.000 Total c/IVA (Neto: $491.597)',
    'Opción C | 4 Músicos (Cuarteto DUO) | Sin descuento: $850.000 | Con 10% dcto: $765.000 Total c/IVA (Neto: $642.857)',
    'Opción D | 5 Músicos (Ensamble Jazz) | Sin descuento: $1.050.000 | Con 10% dcto: $945.000 Total c/IVA (Neto: $794.118)',
    'Opción E | 8 Músicos (Orquesta Full) | Sin descuento: $1.500.000 | Con 10% dcto: $1.350.000 Total c/IVA (Neto: $1.134.454)',
    '',
    'Reserva de Fecha y Condiciones de Pago',
    'Abono del 50% para confirmar disponibilidad y asegurar agenda.',
    'Atentamente, Dirección Comercial DUO Producciones.',
  ].join('\n');
}

export function duoColegio2DiasText() {
  return [
    'Cotización Productora de eventos DUO',
    'Propuesta Pedagógica y Musical - Intervención Colegio 2 Días',
    'Estimada Directora,',
    'Presentamos nuestra propuesta artística diseñada especialmente para estudiantes de enseñanza básica y media.',
    '',
    'Datos del evento',
    'Tipo de evento: Intervención musical educativa 2 días',
    'Lugar: Auditorio Colegio Cordillera',
    'Horario de llegada del equipo: 08:00 hrs cada jornada',
    '',
    'Cronograma minuto a minuto',
    '08:00 - 08:45 | Montaje técnico y prueba de sonido',
    '09:00 - 09:45 | Bloque 1° a 4° Básico: Cuento musical interactivo',
    '10:00 - 10:45 | Bloque 5° a 8° Básico: Historia del ritmo y cuerdas',
    '11:15 - 12:15 | Bloque I° a IV° Medio: Concierto didáctico contemporáneo',
    '',
    'Resumen por Días',
    'Día 1 (Jornada Básica): Neto $450.000 | IVA 19% $85.500 | TOTAL $535.500',
    'Día 2 (Jornada Media): Neto $500.000 | IVA 19% $95.000 | TOTAL $595.000',
    'Resumen Final: Neto $950.000 | IVA 19% $180.500 | TOTAL $1.130.500',
    '',
    'Reserva de Fecha y Condiciones de Pago: Abono del 50% al confirmar.',
    'Atentamente, Productora de eventos DUO.',
  ].join('\n');
}

export function makeTextPdfBuffer(title, bodyText) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  doc.setFontSize(14);
  doc.text(title, 15, 20);
  doc.setFontSize(10);
  const lines = doc.splitTextToSize(bodyText, 180);
  let y = 30;
  for (const line of lines) {
    if (y > 278) {
      doc.addPage();
      y = 20;
    }
    doc.text(line, 15, y);
    y += 5.5;
  }
  const ab = doc.output('arraybuffer');
  return Buffer.from(ab);
}

export function makeDuoGenderRevealPdfBuffer() {
  return makeTextPdfBuffer('Cotizacion Productora de eventos DUO', duoGenderRevealText());
}

export function makeDuoMatrimonioCyberPdfBuffer() {
  return makeTextPdfBuffer('Cotizacion Cyber DUO Producciones', duoMatrimonioCyberText());
}

export function makeDuoColegio2DiasPdfBuffer() {
  return makeTextPdfBuffer('Intervencion Musical Colegio 2 Dias - DUO', duoColegio2DiasText());
}

function escapeXml(value) {
  return String(value ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function indexToColLetters(index) {
  let n = index + 1;
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function buildAoaXlsxBuffer(sheetName, rows) {
  const safeName = String(sheetName || 'Hoja1').replace(/[:\\/?*\[\]]/g, '_').slice(0, 31);
  const rowXmls = rows
    .map((rowVals, rowIdx) => {
      const rNum = rowIdx + 1;
      const cellsXml = rowVals
        .map((val, colIdx) => {
          const ref = `${indexToColLetters(colIdx)}${rNum}`;
          if (typeof val === 'number' && Number.isFinite(val)) {
            return `<c r="${ref}"><v>${val}</v></c>`;
          }
          return `<c r="${ref}" t="inlineStr"><is><t>${escapeXml(val ?? '')}</t></is></c>`;
        })
        .join('');
      return `<row r="${rNum}">${cellsXml}</row>`;
    })
    .join('');

  const files = {
    '[Content_Types].xml': strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-officedocument.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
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
    <sheet name="${escapeXml(safeName)}" sheetId="1" r:id="rId1"/>
  </sheets>
</workbook>`
    ),
    'xl/_rels/workbook.xml.rels': strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
</Relationships>`
    ),
    'xl/worksheets/sheet1.xml': strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rowXmls}</sheetData></worksheet>`
    ),
  };

  return Buffer.from(zipSync(files, { level: 6 }));
}

export function makeDuoIluminacionXlsxBuffer() {
  const rows = [
    ['Equipo', 'Cantidad', 'Valor unitario neto', 'Valor Neto', 'Valor Total'],
    ['Foco PAR LED RGBWA', 12, 15000, 180000, 214200],
    ['Cabeza Móvil Beam 230W', 4, 45000, 180000, 214200],
    ['Consola DMX + Operador', 1, 90000, 90000, 107100],
    ['TOTAL PROPUESTA', '', '', 450000, 535500],
  ];
  return buildAoaXlsxBuffer('Iluminacion DUO', rows);
}

export function makeDuoActivacionCsvBuffer() {
  const csv = [
    'Servicio,Valor Neto,Valor Total',
    'Opción 1 - Solista Violín Eléctrico (1 hora),250000,297500',
    'Opción 2 - Dúo Cuerdas & DJ (2 horas),480000,571200',
    'Opción 3 - Ensamble Completo Activación Brand,780000,928200',
  ].join('\n');
  return Buffer.from(csv, 'utf-8');
}

export function makeDuoServiciosText() {
  return [
    'Cotización Productora de eventos DUO - Servicios',
    'Servicio | Duración | Valor neto | IVA 19% | Valor total',
    'Sonido Profesional + Técnico | 4 horas | $280.000 | $53.200 | $333.200',
    'Animación Bilingüe | 3 horas | $220.000 | $41.800 | $261.800',
    'Nota al pie: Valores válidos por 7 días corridos. Reserva con 50% de abono.',
  ].join('\n');
}

export function makeDuoCumpleanosText() {
  return [
    'Cotización Productora de eventos DUO - Cumpleaños',
    'Estimada Sofía,',
    'Datos del evento: Cumpleaños familiar | Duración: 45 min',
    'Propuesta Consolidada: Valor Neto $ 20.000 | IVA 19% $ 3.800 | Valor Total $ 23.800',
    'Reserva 50% para agendar fecha.',
  ].join('\n');
}

/**
 * Writes a buffer to a temporary file inside OS temp dir and guarantees cleanup in finally.
 */
export async function withTempFile(filename, buffer, fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'figura-e2e-'));
  const filePath = path.join(dir, filename);
  fs.writeFileSync(filePath, buffer);
  try {
    return await fn(filePath);
  } finally {
    try {
      fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
    } catch {
      await new Promise((r) => setTimeout(r, 150));
      try {
        fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
      } catch {
        // Ignore residual Windows AV/Chromium file lock in temp dir
      }
    }
  }
}

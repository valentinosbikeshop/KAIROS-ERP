import { CHILE_IVA_RATE, LEGAL_ENTITY_CONFIG } from '@/lib/constants';
import { sendCustomerInvoiceEmail } from '@/lib/autonomous-mailer';
import { formatSantiagoLocaleDate } from '@/lib/santiago-date';
import { createAdminClient } from '@/lib/supabase/admin';
import { formatCLP, formatRutCL, validateRutCL } from '@/lib/utils';
import type { SaasDteQueueItem } from '@/lib/saas-finance-engine';
import type { Organization } from '@/types/database';

export const BILLING_DOCUMENTS_BUCKET = 'billing_documents';

export type DteProviderId = 'simpleapi' | 'haulmer' | 'webhook' | 'none';

export interface DteEmitInput {
  dteId: string;
  dteType: 33 | 39;
  periodYm: string;
  reference: string;
  description: string;
  receptor: {
    rut: string;
    name: string;
    giro?: string | null;
    address?: string | null;
    comuna?: string | null;
    email?: string | null;
  };
  items: Array<{
    name: string;
    qty: number;
    unitPriceNeto: number;
  }>;
  neto: number;
  iva: number;
  total: number;
}

export interface DteEmitResult {
  ok: boolean;
  folio?: string;
  providerRef?: string;
  pdfBase64?: string;
  retryable: boolean;
  error?: string;
}

export interface DteProvider {
  id: DteProviderId;
  isConfigured(): boolean;
  emit(input: DteEmitInput): Promise<DteEmitResult>;
  getFoliosRemaining?(dteType: 33 | 39): Promise<number | null>;
}

export interface BillingDocumentEmitResult {
  status: 'emitted' | 'receipt_only' | 'failed_retryable' | 'failed_permanent';
  provider: DteProviderId;
  siiFolio?: string | null;
  providerRef?: string | null;
  pdfStoragePath?: string | null;
  pdfBase64?: string | null;
  error?: string | null;
}

function isPrivateOrReservedIpv4(octets: [number, number, number, number]): boolean {
  const [a, b] = octets;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 cloud metadata / link-local
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a >= 224) return true; // multicast & reserved
  return false;
}

function parseIpv4Quad(host: string): [number, number, number, number] | null {
  const parts = host.split('.');
  if (parts.length !== 4) return null;
  const nums: number[] = [];
  for (const p of parts) {
    if (!/^\d{1,3}$/.test(p)) return null;
    const n = Number(p);
    if (!Number.isInteger(n) || n < 0 || n > 255) return null;
    nums.push(n);
  }
  return [nums[0], nums[1], nums[2], nums[3]];
}

function parseIpv6Groups(raw: string): number[] | null {
  let addr = raw.toLowerCase();
  const zoneIdx = addr.indexOf('%');
  if (zoneIdx !== -1) addr = addr.slice(0, zoneIdx);
  if (!addr.includes(':')) return null;

  const lastColon = addr.lastIndexOf(':');
  const tail = addr.slice(lastColon + 1);
  if (tail.includes('.')) {
    const ipv4 = parseIpv4Quad(tail);
    if (!ipv4) return null;
    const hi = ((ipv4[0] << 8) | ipv4[1]).toString(16);
    const lo = ((ipv4[2] << 8) | ipv4[3]).toString(16);
    addr = `${addr.slice(0, lastColon + 1)}${hi}:${lo}`;
  }

  const doubleColons = addr.split('::');
  if (doubleColons.length > 2) return null;

  const parseSide = (side: string): number[] | null => {
    if (!side) return [];
    const tokens = side.split(':');
    const out: number[] = [];
    for (const tok of tokens) {
      if (!/^[0-9a-f]{1,4}$/.test(tok)) return null;
      out.push(parseInt(tok, 16));
    }
    return out;
  };

  if (doubleColons.length === 2) {
    const left = parseSide(doubleColons[0]);
    const right = parseSide(doubleColons[1]);
    if (!left || !right) return null;
    const missing = 8 - (left.length + right.length);
    if (missing < 1) return null;
    return [...left, ...new Array(missing).fill(0), ...right];
  }

  const full = parseSide(addr);
  if (!full || full.length !== 8) return null;
  return full;
}

function isBlockedHostname(rawHostname: string): boolean {
  const host = rawHostname.trim().toLowerCase().replace(/^\[|\]$/g, '').replace(/\.+$/, '');
  if (!host) return true;

  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host === 'local' ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return true;
  }

  const ipv4 = parseIpv4Quad(host);
  if (ipv4) {
    return isPrivateOrReservedIpv4(ipv4);
  }

  if (/^(0x[0-9a-f]+|\d+)$/i.test(host)) {
    return true;
  }

  if (host.includes(':')) {
    const groups = parseIpv6Groups(host);
    if (!groups) return true;
    if (groups.every((g) => g === 0)) return true; // ::
    if (groups.slice(0, 7).every((g) => g === 0) && groups[7] === 1) return true; // ::1
    if ((groups[0] & 0xffc0) === 0xfe80) return true; // fe80::/10
    if ((groups[0] & 0xfe00) === 0xfc00) return true; // fc00::/7

    const isIpv4Mapped = groups.slice(0, 5).every((g) => g === 0) && groups[5] === 0xffff;
    const isIpv4Compat = groups.slice(0, 6).every((g) => g === 0);
    if (isIpv4Mapped || isIpv4Compat) {
      const octets: [number, number, number, number] = [
        (groups[6] >> 8) & 0xff,
        groups[6] & 0xff,
        (groups[7] >> 8) & 0xff,
        groups[7] & 0xff,
      ];
      return isPrivateOrReservedIpv4(octets);
    }
  }

  return false;
}

/**
 * Guardia anti-SSRF para URLs de proveedores o webhooks DTE:
 * exige esquema `https:`, sin credenciales embebidas ni hosts internos/loopback/metadata.
 */
export function isSafeDteWebhookUrl(rawUrl: string): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    if (isBlockedHostname(parsed.hostname)) return false;
    return true;
  } catch {
    return false;
  }
}

export function sanitizeProviderError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? 'Error desconocido');
  return raw
    .replace(
      /(authorization\s*[:=]?\s*bearer|bearer|apikey|x-api-key|authorization)\s*[:=]?\s*[A-Za-z0-9._+\/=-]+/gi,
      '$1:[REDACTED]'
    )
    .replace(/[\r\n\0]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 300);
}

function isRetryableStatus(status: number): boolean {
  return status === 408 || status === 425 || status === 429 || status >= 500;
}

function getEmisorConfig() {
  const envRut = process.env.SII_EMISOR_RUT?.trim() || process.env.SIMPLEAPI_EMISOR_RUT?.trim();
  const rut =
    envRut && validateRutCL(envRut)
      ? formatRutCL(envRut)
      : validateRutCL(LEGAL_ENTITY_CONFIG.rut)
      ? formatRutCL(LEGAL_ENTITY_CONFIG.rut)
      : '';
  return {
    rut,
    razonSocial: process.env.SII_EMISOR_RAZON_SOCIAL?.trim() || LEGAL_ENTITY_CONFIG.legalName,
    giro: process.env.SII_EMISOR_GIRO?.trim() || 'Desarrollo y licenciamiento de software SaaS',
    direccion: process.env.SII_EMISOR_DIRECCION?.trim() || LEGAL_ENTITY_CONFIG.address,
    comuna: process.env.SII_EMISOR_COMUNA?.trim() || 'Santiago',
  };
}

class SimpleApiDteProvider implements DteProvider {
  id: DteProviderId = 'simpleapi';

  private getApiKey(): string {
    return process.env.SIMPLEAPI_API_KEY?.trim() || '';
  }

  private getBaseUrl(): string {
    return (process.env.SIMPLEAPI_BASE_URL?.trim() || 'https://api.simpleapi.cl/api/v1').replace(
      /\/+$/,
      ''
    );
  }

  isConfigured(): boolean {
    return this.getApiKey().length > 0 && isSafeDteWebhookUrl(this.getBaseUrl());
  }

  async emit(input: DteEmitInput): Promise<DteEmitResult> {
    const apiKey = this.getApiKey();
    const baseUrl = this.getBaseUrl();
    if (!apiKey || !isSafeDteWebhookUrl(baseUrl)) {
      return {
        ok: false,
        retryable: false,
        error: 'SimpleAPI no configurado o URL bloqueada por política anti-SSRF.',
      };
    }

    const emisor = getEmisorConfig();
    const payload = {
      TipoDTE: input.dteType,
      IdempotencyKey: `dte-${input.dteId}`,
      Emisor: {
        RUTEmisor: emisor.rut,
        RznSoc: emisor.razonSocial,
        GiroEmis: emisor.giro,
        DirOrigen: emisor.direccion,
        CmnaOrigen: emisor.comuna,
      },
      Receptor: {
        RUTRecep: input.receptor.rut,
        RznSocRecep: input.receptor.name,
        ...(input.receptor.giro ? { GiroRecep: input.receptor.giro } : {}),
        ...(input.receptor.address ? { DirRecep: input.receptor.address } : {}),
        ...(input.receptor.comuna ? { CmnaRecep: input.receptor.comuna } : {}),
        ...(input.receptor.email ? { CorreoRecep: input.receptor.email } : {}),
      },
      Totales: {
        MntNeto: input.neto,
        TasaIVA: Math.round(CHILE_IVA_RATE * 100),
        IVA: input.iva,
        MntTotal: input.total,
      },
      Detalle: input.items.map((it, idx) => ({
        NroLinDet: idx + 1,
        NmbItem: it.name.slice(0, 80),
        QtyItem: it.qty,
        PrcItem: it.unitPriceNeto,
        MontoItem: Math.round(it.qty * it.unitPriceNeto),
      })),
      Referencia: input.reference,
    };

    try {
      const res = await fetch(`${baseUrl}/dte/generar`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: apiKey,
          'Idempotency-Key': `dte-${input.dteId}`,
        },
        body: JSON.stringify(payload),
        redirect: 'error',
        cache: 'no-store',
        signal: AbortSignal.timeout(15000),
      });

      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        return {
          ok: false,
          retryable: isRetryableStatus(res.status),
          error: sanitizeProviderError(body?.message || body?.error || `SimpleAPI HTTP ${res.status}`),
        };
      }

      const folio = body?.folio ?? body?.Folio ?? body?.data?.folio;
      if (!folio) {
        return {
          ok: false,
          retryable: true,
          error: 'SimpleAPI respondió sin número de folio SII.',
        };
      }

      return {
        ok: true,
        folio: String(folio),
        providerRef: body?.trackId ? String(body.trackId) : body?.id ? String(body.id) : undefined,
        pdfBase64: typeof body?.pdfBase64 === 'string' ? body.pdfBase64 : undefined,
        retryable: false,
      };
    } catch (err) {
      return {
        ok: false,
        retryable: true,
        error: sanitizeProviderError(err),
      };
    }
  }

  async getFoliosRemaining(dteType: 33 | 39): Promise<number | null> {
    const apiKey = this.getApiKey();
    const baseUrl = this.getBaseUrl();
    if (!apiKey || !isSafeDteWebhookUrl(baseUrl)) return null;
    try {
      const res = await fetch(`${baseUrl}/caf/disponibles?tipo=${dteType}`, {
        method: 'GET',
        headers: { Authorization: apiKey },
        redirect: 'error',
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) return null;
      const json = await res.json().catch(() => null);
      const count = Number(json?.disponibles ?? json?.remaining ?? json?.count);
      return Number.isFinite(count) && count >= 0 ? count : null;
    } catch {
      return null;
    }
  }
}

class HaulmerDteProvider implements DteProvider {
  id: DteProviderId = 'haulmer';

  private getApiKey(): string {
    return (process.env.HAULMER_API_KEY || process.env.OPENFACTURA_API_KEY || '').trim();
  }

  private getBaseUrl(): string {
    const explicit = process.env.HAULMER_BASE_URL?.trim();
    if (explicit) return explicit.replace(/\/+$/, '');
    return process.env.HAULMER_SANDBOX === 'true'
      ? 'https://dev-api.haulmer.com'
      : 'https://api.haulmer.com';
  }

  isConfigured(): boolean {
    return this.getApiKey().length > 0 && isSafeDteWebhookUrl(this.getBaseUrl());
  }

  async emit(input: DteEmitInput): Promise<DteEmitResult> {
    const apiKey = this.getApiKey();
    const baseUrl = this.getBaseUrl();
    if (!apiKey || !isSafeDteWebhookUrl(baseUrl)) {
      return {
        ok: false,
        retryable: false,
        error: 'Haulmer OpenFactura no configurado o URL bloqueada por política anti-SSRF.',
      };
    }

    const emisor = getEmisorConfig();
    const todayYmd = new Date().toISOString().slice(0, 10);
    const payload = {
      response: ['FOLIO', 'TOKEN', 'PDF'],
      dte: {
        Encabezado: {
          IdDoc: {
            TipoDTE: input.dteType,
            FchEmis: todayYmd,
          },
          Emisor: {
            RUTEmisor: emisor.rut,
            RznSoc: emisor.razonSocial,
            GiroEmis: emisor.giro,
            DirOrigen: emisor.direccion,
            CmnaOrigen: emisor.comuna,
          },
          Receptor: {
            RUTRecep: input.receptor.rut,
            RznSocRecep: input.receptor.name,
            ...(input.receptor.giro ? { GiroRecep: input.receptor.giro } : {}),
            ...(input.receptor.address ? { DirRecep: input.receptor.address } : {}),
            ...(input.receptor.comuna ? { CmnaRecep: input.receptor.comuna } : {}),
            ...(input.receptor.email ? { Contacto: input.receptor.email } : {}),
          },
          Totales: {
            MntNeto: input.neto,
            TasaIVA: Math.round(CHILE_IVA_RATE * 100),
            IVA: input.iva,
            MntTotal: input.total,
          },
        },
        Detalle: input.items.map((it, idx) => ({
          NroLinDet: idx + 1,
          NmbItem: it.name.slice(0, 80),
          QtyItem: it.qty,
          PrcItem: it.unitPriceNeto,
          MontoItem: Math.round(it.qty * it.unitPriceNeto),
        })),
      },
      custom: {
        reference: input.reference,
        dteId: input.dteId,
      },
    };

    try {
      const res = await fetch(`${baseUrl}/v2/dte/document`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: apiKey,
          'Idempotency-Key': `dte-${input.dteId}`,
        },
        body: JSON.stringify(payload),
        redirect: 'error',
        cache: 'no-store',
        signal: AbortSignal.timeout(15000),
      });

      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        return {
          ok: false,
          retryable: isRetryableStatus(res.status),
          error: sanitizeProviderError(
            body?.error?.message || body?.message || body?.error || `Haulmer HTTP ${res.status}`
          ),
        };
      }

      const folio = body?.FOLIO ?? body?.folio ?? body?.data?.FOLIO;
      if (!folio) {
        return {
          ok: false,
          retryable: true,
          error: 'Haulmer OpenFactura respondió sin FOLIO.',
        };
      }

      return {
        ok: true,
        folio: String(folio),
        providerRef: body?.TOKEN ? String(body.TOKEN) : body?.token ? String(body.token) : undefined,
        pdfBase64: typeof body?.PDF === 'string' ? body.PDF : undefined,
        retryable: false,
      };
    } catch (err) {
      return {
        ok: false,
        retryable: true,
        error: sanitizeProviderError(err),
      };
    }
  }
}

class WebhookDteProvider implements DteProvider {
  id: DteProviderId = 'webhook';

  private getUrl(): string {
    return process.env.DTE_WEBHOOK_URL?.trim() || '';
  }

  isConfigured(): boolean {
    const url = this.getUrl();
    return url.length > 0 && isSafeDteWebhookUrl(url);
  }

  async emit(input: DteEmitInput): Promise<DteEmitResult> {
    const url = this.getUrl();
    if (!url) {
      return {
        ok: false,
        retryable: false,
        error: 'DTE_WEBHOOK_URL no configurada.',
      };
    }
    if (!isSafeDteWebhookUrl(url)) {
      return {
        ok: false,
        retryable: false,
        error: 'DTE_WEBHOOK_URL rechazada por política anti-SSRF (solo HTTPS público permitido).',
      };
    }

    const apiKey = process.env.DTE_API_KEY?.trim();
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': `dte-${input.dteId}`,
          ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
        },
        body: JSON.stringify(input),
        redirect: 'error',
        cache: 'no-store',
        signal: AbortSignal.timeout(15000),
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        return {
          ok: false,
          retryable: isRetryableStatus(res.status),
          error: sanitizeProviderError(json?.error || json?.message || `Webhook DTE HTTP ${res.status}`),
        };
      }

      const folio = json?.folio ?? json?.FOLIO;
      if (!folio) {
        return {
          ok: false,
          retryable: true,
          error: 'Webhook DTE respondió sin número de folio.',
        };
      }

      return {
        ok: true,
        folio: String(folio),
        providerRef: json?.providerRef ? String(json.providerRef) : undefined,
        pdfBase64: typeof json?.pdfBase64 === 'string' ? json.pdfBase64 : undefined,
        retryable: false,
      };
    } catch (err) {
      return {
        ok: false,
        retryable: true,
        error: sanitizeProviderError(err),
      };
    }
  }
}

class NoneDteProvider implements DteProvider {
  id: DteProviderId = 'none';
  isConfigured(): boolean {
    return false;
  }
  async emit(): Promise<DteEmitResult> {
    return {
      ok: false,
      retryable: false,
      error: 'Sin proveedor DTE configurado.',
    };
  }
}

export function resolveDteProvider(): DteProvider {
  const configuredMode = process.env.DTE_PROVIDER?.trim().toLowerCase();

  if (configuredMode === 'none') return new NoneDteProvider();
  if (configuredMode === 'simpleapi') return new SimpleApiDteProvider();
  if (configuredMode === 'haulmer' || configuredMode === 'openfactura') {
    return new HaulmerDteProvider();
  }
  if (configuredMode === 'webhook') return new WebhookDteProvider();

  if (process.env.SIMPLEAPI_API_KEY?.trim()) return new SimpleApiDteProvider();
  if ((process.env.HAULMER_API_KEY || process.env.OPENFACTURA_API_KEY)?.trim()) {
    return new HaulmerDteProvider();
  }
  if (process.env.DTE_WEBHOOK_URL?.trim()) return new WebhookDteProvider();

  return new NoneDteProvider();
}

export function isSiiEmissionReady(): boolean {
  if (!LEGAL_ENTITY_CONFIG.isConstituted) return false;
  return resolveDteProvider().isConfigured();
}

export interface BillingReceiptPdfInput {
  dteId: string;
  dteType: 33 | 39;
  periodYm: string;
  reference: string;
  description: string;
  counterpartyName: string;
  counterpartyRut?: string | null;
  counterpartyGiro?: string | null;
  counterpartyAddress?: string | null;
  counterpartyComuna?: string | null;
  counterpartyEmail?: string | null;
  netoClp: number;
  ivaClp: number;
  totalClp: number;
  siiFolio?: string | null;
  issuedAt?: string | null;
}

/**
 * Genera el PDF server-side del Comprobante / Recibo Tributario (o respaldo DTE emitido)
 * usando importación dinámica de `jspdf` sin contaminar el bundle del cliente.
 */
export async function generateBillingReceiptPdf(
  input: BillingReceiptPdfInput
): Promise<Uint8Array> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal?.pageSize?.getWidth?.() || 210;
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;
  const isSiiEmitted = Boolean(input.siiFolio && String(input.siiFolio).trim().length > 0);
  const emisor = getEmisorConfig();

  // Encabezado ejecutivo sobrio (#0B0E15)
  doc.setFillColor(11, 14, 21);
  doc.rect(0, 0, pageWidth, 34, 'F');

  doc.setTextColor(237, 224, 200);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text(LEGAL_ENTITY_CONFIG.brandName, margin, 14);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(216, 195, 158);
  doc.text(emisor.razonSocial, margin, 20);
  doc.text(
    `RUT Emisor: ${emisor.rut || LEGAL_ENTITY_CONFIG.rut} · ${emisor.direccion}`,
    margin,
    25.5
  );

  // Recuadro derecho de tipo documento (sin timbre falso cuando es comprobante provisional)
  const boxW = 68;
  const boxX = pageWidth - margin - boxW;
  doc.setDrawColor(216, 195, 158);
  doc.setLineWidth(0.5);
  doc.rect(boxX, 6, boxW, 22);
  doc.setTextColor(237, 224, 200);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  const boxTitle = isSiiEmitted
    ? input.dteType === 33
      ? 'FACTURA ELECTRONICA'
      : 'BOLETA ELECTRONICA'
    : 'COMPROBANTE DE PAGO';
  doc.text(boxTitle, boxX + boxW / 2, 13.5, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(
    isSiiEmitted ? `FOLIO SII N° ${input.siiFolio}` : 'RECIBO TRIBUTARIO PROVISIONAL',
    boxX + boxW / 2,
    21,
    { align: 'center' }
  );

  let y = 44;

  // Sub-banner estado tributario
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, contentWidth, 14, 2, 2, 'FD');
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(
    isSiiEmitted
      ? `Documento Tributario Electronico SII (Tipo ${input.dteType}) emitido`
      : 'Comprobante de Pago - Documento sin validez tributaria SII hasta emision electronica',
    margin + 4,
    y + 6
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Fecha de emision: ${formatSantiagoLocaleDate(input.issuedAt || new Date(), 'short')}  |  Periodo: ${input.periodYm}  |  Ref: ${input.reference}`,
    margin + 4,
    y + 11
  );

  y += 22;

  // Datos del Receptor
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, contentWidth, 38, 2, 2, 'FD');
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('DATOS DEL RECEPTOR / CLIENTE', margin + 4, y + 7);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  const docLabel = input.dteType === 33 ? 'Factura Afecta (DTE 33)' : 'Boleta Afecta (DTE 39)';
  doc.text(`Razon Social / Nombre: ${input.counterpartyName.slice(0, 75)}`, margin + 4, y + 14);
  doc.text(
    `RUT Receptor: ${input.counterpartyRut || 'No informado'}    |    Documento solicitado: ${docLabel}`,
    margin + 4,
    y + 20
  );
  if (input.counterpartyGiro) {
    doc.text(`Giro: ${input.counterpartyGiro.slice(0, 80)}`, margin + 4, y + 26);
  }
  const addrParts = [input.counterpartyAddress, input.counterpartyComuna].filter(Boolean).join(', ');
  if (addrParts) {
    doc.text(`Direccion: ${addrParts.slice(0, 85)}`, margin + 4, y + 32);
  } else if (input.counterpartyEmail) {
    doc.text(`Correo de facturacion: ${input.counterpartyEmail}`, margin + 4, y + 32);
  }

  y += 46;

  // Tabla de detalle
  doc.setFillColor(15, 23, 42);
  doc.rect(margin, y, contentWidth, 9, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('DESCRIPCION DEL SERVICIO', margin + 4, y + 6);
  doc.text('CANT.', margin + contentWidth * 0.65, y + 6, { align: 'right' });
  doc.text('NETO CLP', margin + contentWidth * 0.82, y + 6, { align: 'right' });
  doc.text('TOTAL CLP', margin + contentWidth - 4, y + 6, { align: 'right' });

  y += 9;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(226, 232, 240);
  doc.rect(margin, y, contentWidth, 16, 'FD');
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  const descLines = doc.splitTextToSize(input.description, contentWidth * 0.56);
  doc.text(descLines.slice(0, 2), margin + 4, y + 6);
  doc.text('1', margin + contentWidth * 0.65, y + 6, { align: 'right' });
  doc.text(formatCLP(input.netoClp), margin + contentWidth * 0.82, y + 6, { align: 'right' });
  doc.text(formatCLP(input.totalClp), margin + contentWidth - 4, y + 6, { align: 'right' });

  y += 24;

  // Totales
  const totX = margin + contentWidth * 0.55;
  const totW = contentWidth * 0.45;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(totX, y, totW, 28, 2, 2, 'FD');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  doc.text('Monto Neto:', totX + 4, y + 7);
  doc.text(formatCLP(input.netoClp), totX + totW - 4, y + 7, { align: 'right' });

  doc.text('IVA (19%):', totX + 4, y + 14);
  doc.text(formatCLP(input.ivaClp), totX + totW - 4, y + 14, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text('TOTAL PAGADO CLP:', totX + 4, y + 23);
  doc.text(formatCLP(input.totalClp), totX + totW - 4, y + 23, { align: 'right' });

  y += 38;

  // Nota legal de regularización / cumplimiento
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  const legalNote = isSiiEmitted
    ? `Documento respaldado electronicamente ante el Servicio de Impuestos Internos (SII) de Chile. Consultas administrativas: ${LEGAL_ENTITY_CONFIG.legalEmail}.`
    : `Emitido por ${LEGAL_ENTITY_CONFIG.legalName} (${LEGAL_ENTITY_CONFIG.rut}). Mientras FIGURA completa la habilitacion de su emision electronica ante el SII, este comprobante acredita el pago integro de su suscripcion; si selecciono Factura (DTE 33), su DTE oficial sera emitido y enviado automaticamente al habilitar la integracion SII. Consultas: ${LEGAL_ENTITY_CONFIG.legalEmail}.`;
  const wrappedLegal = doc.splitTextToSize(legalNote, contentWidth);
  doc.text(wrappedLegal, margin, y);

  if (typeof (doc as any).output === 'function') {
    const buffer = (doc as any).output('arraybuffer') as ArrayBuffer;
    return new Uint8Array(buffer);
  }
  return new Uint8Array(0);
}

/**
 * Almacena el PDF en el bucket privado `billing_documents` bajo `{orgId}/{periodYm}/{dteId}.pdf`.
 */
export async function storeBillingDocumentPdf(
  admin: ReturnType<typeof createAdminClient>,
  params: {
    organizationId: string;
    periodYm: string;
    dteId: string;
    pdfBytes: Uint8Array;
  }
): Promise<string | null> {
  if (!params.organizationId || !params.dteId || params.pdfBytes.byteLength === 0) {
    return null;
  }
  if (!admin || !(admin as any).storage || typeof (admin as any).storage.from !== 'function') {
    return null;
  }

  const safeOrg = params.organizationId.replace(/[^a-zA-Z0-9_-]/g, '');
  const safePeriod = params.periodYm.replace(/[^0-9-]/g, '') || 'unknown';
  const safeDte = params.dteId.replace(/[^a-zA-Z0-9_-]/g, '');
  const storagePath = `${safeOrg}/${safePeriod}/${safeDte}.pdf`;

  try {
    const { error } = await admin.storage
      .from(BILLING_DOCUMENTS_BUCKET)
      .upload(storagePath, Buffer.from(params.pdfBytes), {
        contentType: 'application/pdf',
        upsert: true,
      });

    if (error) {
      console.warn('[dte-pdf] No se pudo subir PDF a Storage privado:', error.message);
      return null;
    }
    return storagePath;
  } catch (err) {
    console.warn('[dte-pdf] Excepción subiendo PDF:', sanitizeProviderError(err));
    return null;
  }
}

/**
 * Crea una URL firmada efímera (máximo 300s / 5 min) para descarga autenticada desde Storage privado.
 */
export async function createSignedBillingDocumentUrl(
  admin: ReturnType<typeof createAdminClient>,
  storagePath: string,
  expiresInSeconds = 300
): Promise<string | null> {
  if (!storagePath || !(admin as any)?.storage?.from) return null;
  const boundedTtl = Math.min(300, Math.max(60, Math.round(expiresInSeconds)));
  try {
    const { data, error } = await admin.storage
      .from(BILLING_DOCUMENTS_BUCKET)
      .createSignedUrl(storagePath, boundedTtl);
    if (error || !data?.signedUrl) return null;
    return data.signedUrl;
  } catch {
    return null;
  }
}

function decodeBase64ToBytes(b64: string): Uint8Array | null {
  try {
    const buf = Buffer.from(b64.trim(), 'base64');
    return buf.byteLength > 0 ? new Uint8Array(buf) : null;
  } catch {
    return null;
  }
}

/**
 * Orquesta emisión DTE ante el SII (si SpA constituida + proveedor configurado)
 * o emisión de Comprobante / Recibo Tributario PDF en Storage privado (`receipt_only`).
 */
export async function emitOrGenerateBillingDocument(
  item: SaasDteQueueItem,
  options?: {
    admin?: ReturnType<typeof createAdminClient>;
    reference?: string;
  }
): Promise<BillingDocumentEmitResult> {
  const provider = resolveDteProvider();
  let admin: ReturnType<typeof createAdminClient> | null = options?.admin || null;
  if (!admin) {
    try {
      admin = createAdminClient();
    } catch {
      admin = null;
    }
  }

  const ref = options?.reference || item.billing_payment_id || item.id;
  const dteType: 33 | 39 = item.dte_type === 33 ? 33 : 39;

  if (!isSiiEmissionReady()) {
    const pdfBytes = await generateBillingReceiptPdf({
      dteId: item.id,
      dteType,
      periodYm: item.period_ym,
      reference: ref,
      description: item.description,
      counterpartyName: item.counterparty_name,
      counterpartyRut: item.counterparty_rut,
      counterpartyGiro: item.counterparty_giro,
      counterpartyAddress: item.counterparty_address,
      counterpartyComuna: item.counterparty_comuna,
      counterpartyEmail: item.counterparty_email,
      netoClp: item.neto_clp,
      ivaClp: item.iva_clp,
      totalClp: item.total_clp,
      issuedAt: item.created_at || new Date().toISOString(),
    });

    const pdfStoragePath =
      admin && item.organization_id
        ? await storeBillingDocumentPdf(admin, {
            organizationId: item.organization_id,
            periodYm: item.period_ym,
            dteId: item.id,
            pdfBytes,
          })
        : null;

    const pdfBase64 =
      pdfBytes.byteLength > 0 ? Buffer.from(pdfBytes).toString('base64') : null;

    return {
      status: 'receipt_only',
      provider: provider.id,
      siiFolio: null,
      providerRef: null,
      pdfStoragePath,
      pdfBase64,
      error: null,
    };
  }

  // Validación previa de RUT receptor antes de enviar DTE 33 al SII
  if (dteType === 33 && !validateRutCL(item.counterparty_rut)) {
    return {
      status: 'failed_permanent',
      provider: provider.id,
      error: 'RUT receptor inválido (Módulo 11) para emisión de Factura (DTE 33).',
    };
  }

  const emitRes = await provider.emit({
    dteId: item.id,
    dteType,
    periodYm: item.period_ym,
    reference: ref,
    description: item.description,
    receptor: {
      rut: validateRutCL(item.counterparty_rut)
        ? formatRutCL(item.counterparty_rut)
        : '66.666.666-6',
      name: item.counterparty_name,
      giro: item.counterparty_giro,
      address: item.counterparty_address,
      comuna: item.counterparty_comuna,
      email: item.counterparty_email,
    },
    items: [
      {
        name: item.description,
        qty: 1,
        unitPriceNeto: item.neto_clp,
      },
    ],
    neto: item.neto_clp,
    iva: item.iva_clp,
    total: item.total_clp,
  });

  if (!emitRes.ok) {
    return {
      status: emitRes.retryable ? 'failed_retryable' : 'failed_permanent',
      provider: provider.id,
      error: sanitizeProviderError(emitRes.error || 'Error emitiendo DTE ante proveedor SII.'),
    };
  }

  let pdfBytes: Uint8Array | null = emitRes.pdfBase64
    ? decodeBase64ToBytes(emitRes.pdfBase64)
    : null;

  if (!pdfBytes || pdfBytes.byteLength === 0) {
    pdfBytes = await generateBillingReceiptPdf({
      dteId: item.id,
      dteType,
      periodYm: item.period_ym,
      reference: ref,
      description: item.description,
      counterpartyName: item.counterparty_name,
      counterpartyRut: item.counterparty_rut,
      counterpartyGiro: item.counterparty_giro,
      counterpartyAddress: item.counterparty_address,
      counterpartyComuna: item.counterparty_comuna,
      counterpartyEmail: item.counterparty_email,
      netoClp: item.neto_clp,
      ivaClp: item.iva_clp,
      totalClp: item.total_clp,
      siiFolio: emitRes.folio || null,
      issuedAt: new Date().toISOString(),
    });
  }

  const pdfStoragePath =
    admin && item.organization_id && pdfBytes.byteLength > 0
      ? await storeBillingDocumentPdf(admin, {
          organizationId: item.organization_id,
          periodYm: item.period_ym,
          dteId: item.id,
          pdfBytes,
        })
      : null;

  const pdfBase64 =
    pdfBytes.byteLength > 0 ? Buffer.from(pdfBytes).toString('base64') : null;

  return {
    status: 'emitted',
    provider: provider.id,
    siiFolio: emitRes.folio || null,
    providerRef: emitRes.providerRef || null,
    pdfStoragePath,
    pdfBase64,
    error: null,
  };
}

/**
 * Reenvía por correo electrónico el documento tributario o comprobante PDF de una organización.
 * Regenera el PDF en Storage privado si el registro aún no lo tenía materializado.
 */
export async function resendBillingDocumentEmail(params: {
  admin?: ReturnType<typeof createAdminClient>;
  dteItem: SaasDteQueueItem;
  organization: Organization;
  recipientEmail?: string | null;
}): Promise<{ ok: boolean; status: string; detail?: string }> {
  const { dteItem, organization } = params;
  if (dteItem.direction !== 'sale' || dteItem.organization_id !== organization.id) {
    return { ok: false, status: 'forbidden', detail: 'Documento no pertenece a la organización.' };
  }
  if (dteItem.status !== 'emitted' && dteItem.status !== 'receipt_only') {
    return {
      ok: false,
      status: 'not_ready',
      detail: 'El documento aún no está emitido ni disponible como comprobante PDF.',
    };
  }

  const toEmail = (
    params.recipientEmail ||
    dteItem.counterparty_email ||
    organization.billing_email ||
    organization.contact_email ||
    ''
  )
    .trim()
    .toLowerCase();

  if (!toEmail || !toEmail.includes('@')) {
    return {
      ok: false,
      status: 'missing_email',
      detail: 'La organización no tiene un correo de facturación o contacto configurado.',
    };
  }

  const admin = params.admin || createAdminClient();
  let storagePath = dteItem.pdf_storage_path || null;
  let pdfBase64: string | null = null;

  if (!storagePath) {
    const pdfBytes = await generateBillingReceiptPdf({
      dteId: dteItem.id,
      dteType: dteItem.dte_type === 33 ? 33 : 39,
      periodYm: dteItem.period_ym,
      reference: dteItem.billing_payment_id || dteItem.id,
      description: dteItem.description,
      counterpartyName: dteItem.counterparty_name,
      counterpartyRut: dteItem.counterparty_rut,
      counterpartyGiro: dteItem.counterparty_giro,
      counterpartyAddress: dteItem.counterparty_address,
      counterpartyComuna: dteItem.counterparty_comuna,
      counterpartyEmail: toEmail,
      netoClp: dteItem.neto_clp,
      ivaClp: dteItem.iva_clp,
      totalClp: dteItem.total_clp,
      siiFolio: dteItem.sii_folio || null,
      issuedAt: dteItem.emitted_at || dteItem.created_at || new Date().toISOString(),
    });
    if (pdfBytes.byteLength > 0) {
      pdfBase64 = Buffer.from(pdfBytes).toString('base64');
      storagePath = await storeBillingDocumentPdf(admin, {
        organizationId: organization.id,
        periodYm: dteItem.period_ym,
        dteId: dteItem.id,
        pdfBytes,
      });
      if (storagePath) {
        await (admin as any)
          .from('saas_dte_queue')
          .update({ pdf_storage_path: storagePath, updated_at: new Date().toISOString() })
          .eq('id', dteItem.id);
      }
    }
  }

  const docLabel =
    dteItem.status === 'emitted'
      ? dteItem.dte_type === 33
        ? 'Factura Electrónica (DTE 33)'
        : 'Boleta Electrónica (DTE 39)'
      : 'Comprobante de Pago';
  const folioLabel = dteItem.sii_folio || dteItem.id.slice(0, 8).toUpperCase();

  const mailRes = await sendCustomerInvoiceEmail({
    to: toEmail,
    orgName: dteItem.counterparty_name || organization.legal_name || organization.name,
    rut: dteItem.counterparty_rut,
    documentLabel: docLabel,
    folio: folioLabel,
    periodYm: dteItem.period_ym,
    netoClp: dteItem.neto_clp,
    ivaClp: dteItem.iva_clp,
    totalClp: dteItem.total_clp,
    pdfBase64,
    pdfBucket: BILLING_DOCUMENTS_BUCKET,
    pdfStoragePath: storagePath,
    dteId: dteItem.id,
  });

  return {
    ok: mailRes.status === 'sent' || mailRes.status === 'simulated',
    status: mailRes.status,
    detail: mailRes.detail,
  };
}

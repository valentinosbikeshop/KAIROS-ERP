import type { jsPDF } from 'jspdf';
import type { ResolvedEntitlements } from '@/types';

export interface ResolvedPdfLogo {
  dataUrl: string;
  format: 'PNG' | 'JPEG' | 'WEBP';
  width: number;
  height: number;
}

export interface DrawnPdfLogoResult {
  drawn: boolean;
  widthMm: number;
  heightMm: number;
}

/**
 * Strict entitlement check for rendering an organization's own logo in PDFs vs /q portal.
 * - `pdf` (default): Enabled from Operación Esencial (`essential`), `growth`, `scale`,
 *   `mod_pdf_quotes`, `mod_team_branding`, or `isExempt` (DUO Producciones).
 * - `portal`: Reserved for Crecimiento Inteligente IA (`growth`), Corporativo & Escala (`scale`),
 *   `mod_team_branding`, `isExempt`, or equivalent custom module bundle (`mod_pdf_quotes` + `mod_analytics_excel`).
 */
export function canRenderOrgLogo(
  entitlements: Pick<
    ResolvedEntitlements,
    'isExempt' | 'isExpiredLock' | 'effectiveTier' | 'modules'
  > | null | undefined,
  surface: 'pdf' | 'portal' = 'pdf'
): boolean {
  if (!entitlements) return false;
  if (entitlements.isExempt) return true;
  if (entitlements.isExpiredLock) return false;

  if (surface === 'portal') {
    return (
      entitlements.effectiveTier === 'growth' ||
      entitlements.effectiveTier === 'scale' ||
      Boolean(entitlements.modules?.mod_team_branding) ||
      (Boolean(entitlements.modules?.mod_pdf_quotes) &&
        Boolean(entitlements.modules?.mod_analytics_excel))
    );
  }

  return (
    entitlements.effectiveTier === 'essential' ||
    entitlements.effectiveTier === 'growth' ||
    entitlements.effectiveTier === 'scale' ||
    Boolean(entitlements.modules?.mod_pdf_quotes) ||
    Boolean(entitlements.modules?.mod_team_branding)
  );
}

/**
 * Computes aspect-ratio-preserving contained dimensions (object-fit: contain)
 * in millimeters for a bounding box of `maxWidthMm x maxHeightMm`.
 */
export function computeContainedLogoBox(
  naturalWidth: number,
  naturalHeight: number,
  maxWidthMm: number,
  maxHeightMm: number
): { widthMm: number; heightMm: number } {
  const safeW = Number.isFinite(naturalWidth) && naturalWidth > 0 ? naturalWidth : 1;
  const safeH = Number.isFinite(naturalHeight) && naturalHeight > 0 ? naturalHeight : 1;
  const safeMaxW = Number.isFinite(maxWidthMm) && maxWidthMm > 0 ? maxWidthMm : 28;
  const safeMaxH = Number.isFinite(maxHeightMm) && maxHeightMm > 0 ? maxHeightMm : 14;

  const scale = Math.min(safeMaxW / safeW, safeMaxH / safeH);
  return {
    widthMm: Math.round(safeW * scale * 100) / 100,
    heightMm: Math.round(safeH * scale * 100) / 100,
  };
}

function normalizeDataUrl(value: string): string {
  const trimmed = value.trim();
  const commaIdx = trimmed.indexOf(',');
  if (commaIdx === -1) return trimmed;
  const prefix = trimmed.slice(0, commaIdx + 1).replace(/\s+/g, '');
  const body = trimmed.slice(commaIdx + 1).replace(/\s+/g, '');
  return `${prefix}${body}`;
}

function detectDataUrlFormat(dataUrl: string): 'PNG' | 'JPEG' | 'WEBP' | null {
  const lower = dataUrl.toLowerCase();
  if (lower.startsWith('data:image/png')) return 'PNG';
  if (lower.startsWith('data:image/jpeg') || lower.startsWith('data:image/jpg')) return 'JPEG';
  if (lower.startsWith('data:image/webp')) return 'WEBP';
  return null;
}

function decodeBase64Bytes(b64: string): Uint8Array | null {
  try {
    if (typeof atob === 'function') {
      const raw = atob(b64);
      const bytes = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i++) {
        bytes[i] = raw.charCodeAt(i);
      }
      return bytes;
    }
    return new Uint8Array(Buffer.from(b64, 'base64'));
  } catch {
    return null;
  }
}

/**
 * Validates that a `data:image/*;base64,...` string has valid base64 syntax,
 * valid binary magic bytes (PNG/JPEG/WEBP), and non-zero PNG IHDR dimensions.
 */
export function isValidImageDataUrl(value: string): boolean {
  if (!value || typeof value !== 'string') return false;
  const normalized = normalizeDataUrl(value);
  const match = normalized.match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/i);
  if (!match) return false;

  const subtype = match[1].toLowerCase();
  const b64 = match[2];
  if (b64.length < 16 || b64.length % 4 !== 0) return false;

  const bin = decodeBase64Bytes(b64);
  if (!bin) return false;

  if (subtype === 'png') {
    if (bin.length < 24) return false;
    const isPng =
      bin[0] === 0x89 &&
      bin[1] === 0x50 &&
      bin[2] === 0x4e &&
      bin[3] === 0x47;
    if (!isPng) return false;
    const w = ((bin[16] << 24) | (bin[17] << 16) | (bin[18] << 8) | bin[19]) >>> 0;
    const h = ((bin[20] << 24) | (bin[21] << 16) | (bin[22] << 8) | bin[23]) >>> 0;
    return w > 0 && h > 0;
  }

  if (subtype === 'jpeg' || subtype === 'jpg') {
    return bin.length >= 12 && bin[0] === 0xff && bin[1] === 0xd8 && bin[2] === 0xff;
  }

  if (subtype === 'webp') {
    return (
      bin.length >= 16 &&
      bin[0] === 0x52 &&
      bin[1] === 0x49 &&
      bin[2] === 0x46 &&
      bin[3] === 0x46 &&
      bin[8] === 0x57 &&
      bin[9] === 0x45 &&
      bin[10] === 0x42 &&
      bin[11] === 0x50
    );
  }

  return false;
}

function isPrivateOrReservedIpv4(octets: [number, number, number, number]): boolean {
  const [a, b] = octets;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8 RFC1918
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 RFC1918
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 RFC1918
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

  // Handle embedded IPv4 suffix (e.g. ::ffff:127.0.0.1)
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

function isBlockedPrivateHostname(rawHostname: string): boolean {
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

  // Integer / hex IPv4 notation fallback if not normalized by URL parser
  if (/^(0x[0-9a-f]+|\d+)$/i.test(host)) {
    return true;
  }

  if (host.includes(':')) {
    const groups = parseIpv6Groups(host);
    if (!groups) return true;
    const isAllZero = groups.every((g) => g === 0);
    if (isAllZero) return true; // ::
    const isLoopback = groups.slice(0, 7).every((g) => g === 0) && groups[7] === 1;
    if (isLoopback) return true; // ::1
    if ((groups[0] & 0xffc0) === 0xfe80) return true; // fe80::/10 link-local
    if ((groups[0] & 0xfe00) === 0xfc00) return true; // fc00::/7 ULA

    // IPv4-mapped ::ffff:0:0/96 or IPv4-compatible ::/96
    const isIpv4Mapped =
      groups.slice(0, 5).every((g) => g === 0) && groups[5] === 0xffff;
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

function parseSafePublicHttpsUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    if (isBlockedPrivateHostname(parsed.hostname)) return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Validates that a logo URL is safe for <img> rendering (`data:image/*` verified binary,
 * public `https://...` free of SSRF/private/loopback targets, or single-slash relative path `/...`,
 * rejecting protocol-relative `//...` and non-https URLs).
 */
export function isSafeLogoDisplayUrl(url?: string | null): url is string {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.toLowerCase().startsWith('data:')) {
    return isValidImageDataUrl(trimmed);
  }
  if (/^\/(?!\/)/.test(trimmed)) {
    return !/\s/.test(trimmed);
  }
  return parseSafePublicHttpsUrl(trimmed) !== null;
}

function measurePngDimensionsFromBase64(dataUrl: string): { width: number; height: number } | null {
  try {
    const normalized = normalizeDataUrl(dataUrl);
    const commaIdx = normalized.indexOf(',');
    if (commaIdx === -1) return null;
    const b64 = normalized.slice(commaIdx + 1).replace(/\s+/g, '').slice(0, 64);
    const bin =
      typeof atob === 'function'
        ? atob(b64)
        : Buffer.from(b64, 'base64').toString('binary');
    if (bin.length < 24) return null;
    // PNG IHDR width/height at byte offsets 16..23
    const isPng =
      bin.charCodeAt(0) === 0x89 &&
      bin.charCodeAt(1) === 0x50 &&
      bin.charCodeAt(2) === 0x4e &&
      bin.charCodeAt(3) === 0x47;
    if (!isPng) return null;
    const w =
      ((bin.charCodeAt(16) << 24) |
        (bin.charCodeAt(17) << 16) |
        (bin.charCodeAt(18) << 8) |
        bin.charCodeAt(19)) >>>
      0;
    const h =
      ((bin.charCodeAt(20) << 24) |
        (bin.charCodeAt(21) << 16) |
        (bin.charCodeAt(22) << 8) |
        bin.charCodeAt(23)) >>>
      0;
    if (w > 0 && h > 0) return { width: w, height: h };
    return null;
  } catch {
    return null;
  }
}

async function measureImageInBrowser(
  src: string,
  crossOrigin?: boolean
): Promise<{ width: number; height: number; img: HTMLImageElement }> {
  return new Promise((resolve, reject) => {
    if (typeof Image === 'undefined') {
      reject(new Error('No browser Image constructor available'));
      return;
    }
    const el = new Image();
    if (crossOrigin) {
      el.crossOrigin = 'anonymous';
    }
    el.onload = () => {
      resolve({
        width: el.naturalWidth || 256,
        height: el.naturalHeight || 256,
        img: el,
      });
    };
    el.onerror = () => reject(new Error('Failed to load image'));
    el.src = src;
  });
}

async function blobToDataUrl(blob: Blob): Promise<string> {
  if (typeof FileReader === 'undefined') {
    const buf = new Uint8Array(await blob.arrayBuffer());
    let binary = '';
    for (let i = 0; i < buf.length; i++) {
      binary += String.fromCharCode(buf[i]);
    }
    const b64 = typeof btoa === 'function' ? btoa(binary) : Buffer.from(buf).toString('base64');
    const mime = (blob.type || 'application/octet-stream').split(';')[0].trim();
    return `data:${mime};base64,${b64}`;
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('FileReader failed'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Resolves a logo URL (`data:image/(png|jpeg|webp);base64,...` or `https://...`)
 * into a jsPDF-ready data URL along with its natural pixel dimensions.
 * Never throws; returns `null` if unavailable or unsupported.
 */
export async function resolvePdfLogoDataUrl(
  logoUrl: string | null | undefined
): Promise<ResolvedPdfLogo | null> {
  if (!logoUrl || typeof logoUrl !== 'string') return null;
  const trimmed = logoUrl.trim();
  if (!trimmed) return null;

  // 1. Supported Data URLs
  const dataFormat = detectDataUrlFormat(trimmed);
  if (dataFormat) {
    const normalizedDataUrl = normalizeDataUrl(trimmed);
    if (!isValidImageDataUrl(normalizedDataUrl)) {
      return null;
    }
    if (typeof Image !== 'undefined') {
      try {
        const measured = await measureImageInBrowser(normalizedDataUrl);
        return {
          dataUrl: normalizedDataUrl,
          format: dataFormat,
          width: measured.width,
          height: measured.height,
        };
      } catch {
        return null;
      }
    }
    const pngDims = dataFormat === 'PNG' ? measurePngDimensionsFromBase64(normalizedDataUrl) : null;
    return {
      dataUrl: normalizedDataUrl,
      format: dataFormat,
      width: pngDims?.width ?? 256,
      height: pngDims?.height ?? 256,
    };
  }

  // 2. Public HTTPS URLs only (e.g. Supabase Storage public URLs), hardened against SSRF & unsafe redirects
  const safeHttpsUrl = parseSafePublicHttpsUrl(trimmed);
  if (!safeHttpsUrl) {
    return null;
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), 4000) : null;

  try {
    const res = await fetch(safeHttpsUrl.href, {
      mode: 'cors',
      credentials: 'omit',
      redirect: 'error',
      signal: controller?.signal,
    });
    if (!res.ok || res.redirected || (res.status >= 300 && res.status < 400)) return null;

    const blob = await res.blob();
    if (!blob || blob.size === 0 || blob.size > 2 * 1024 * 1024) return null;
    if (blob.type && blob.type.toLowerCase().includes('svg')) return null;

    const rawDataUrl = await blobToDataUrl(blob);
    if (!rawDataUrl) return null;
    const normalizedDataUrl = normalizeDataUrl(rawDataUrl);
    if (!isValidImageDataUrl(normalizedDataUrl)) return null;
    const format = detectDataUrlFormat(normalizedDataUrl);
    if (!format) return null;

    if (typeof Image !== 'undefined' && typeof document !== 'undefined') {
      try {
        const { width, height, img } = await measureImageInBrowser(normalizedDataUrl);
        const canvas = document.createElement('canvas');
        const maxDim = 256;
        const scale = Math.min(1, maxDim / Math.max(width, height));
        canvas.width = Math.max(1, Math.round(width * scale));
        canvas.height = Math.max(1, Math.round(height * scale));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const pngUrl = canvas.toDataURL('image/png');
          return {
            dataUrl: pngUrl,
            format: 'PNG',
            width,
            height,
          };
        }
        return {
          dataUrl: normalizedDataUrl,
          format,
          width,
          height,
        };
      } catch {
        return null;
      }
    }

    const pngDims = format === 'PNG' ? measurePngDimensionsFromBase64(normalizedDataUrl) : null;
    return {
      dataUrl: normalizedDataUrl,
      format,
      width: pngDims?.width ?? 256,
      height: pngDims?.height ?? 256,
    };
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Draws an organization's logo inside a `maxWidthMm x maxHeightMm` bounding box,
 * preserving natural aspect ratio and vertically centering within the box.
 */
export async function drawOrgLogoInPdf(
  doc: jsPDF,
  logoUrl: string | null | undefined,
  x: number,
  y: number,
  maxWidthMm = 28,
  maxHeightMm = 14
): Promise<DrawnPdfLogoResult> {
  const resolved = await resolvePdfLogoDataUrl(logoUrl);
  if (!resolved) {
    return { drawn: false, widthMm: 0, heightMm: 0 };
  }

  const { widthMm, heightMm } = computeContainedLogoBox(
    resolved.width,
    resolved.height,
    maxWidthMm,
    maxHeightMm
  );
  const drawY = y + (maxHeightMm - heightMm) / 2;

  try {
    doc.addImage(resolved.dataUrl, resolved.format, x, drawY, widthMm, heightMm);
    return { drawn: true, widthMm, heightMm };
  } catch {
    return { drawn: false, widthMm: 0, heightMm: 0 };
  }
}

/**
 * Legacy synchronous wrapper kept for compatibility when logoUrl is already a data URI.
 */
export function tryAddOrgLogoToPdf(
  doc: jsPDF,
  logoUrl: string | null | undefined,
  x: number,
  y: number,
  boxSizeMm = 12
): boolean {
  if (!logoUrl || typeof logoUrl !== 'string') return false;
  const normalized = normalizeDataUrl(logoUrl);
  const format = detectDataUrlFormat(normalized);
  if (!format || !isValidImageDataUrl(normalized)) return false;

  try {
    const dims = format === 'PNG' ? measurePngDimensionsFromBase64(normalized) : null;
    const { widthMm, heightMm } = dims
      ? computeContainedLogoBox(dims.width, dims.height, boxSizeMm, boxSizeMm)
      : { widthMm: boxSizeMm, heightMm: boxSizeMm };
    const drawY = y + (boxSizeMm - heightMm) / 2;
    doc.addImage(normalized, format, x, drawY, widthMm, heightMm);
    return true;
  } catch {
    return false;
  }
}

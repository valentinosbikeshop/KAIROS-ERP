import { z } from 'zod';
import { formatRutCL, validateRutCL } from '@/lib/utils';
import type { Organization, TaxProfileData } from '@/types/database';

export type BillingDocType = 'dte_33' | 'dte_39';

export function sanitizeTaxText(value: unknown, maxLength = 150): string | null {
  if (value === null || value === undefined) return null;
  const cleaned = String(value)
    .replace(/[\r\n\0<>]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
  return cleaned.length > 0 ? cleaned : null;
}

export function sanitizeTaxEmail(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const cleaned = String(value)
    .replace(/[\r\n\0<>\s]+/g, '')
    .trim()
    .toLowerCase()
    .slice(0, 150);
  return cleaned.length > 0 ? cleaned : null;
}

function hasRutDigits(raw: unknown): boolean {
  if (raw === null || raw === undefined) return false;
  return String(raw).replace(/[^0-9kK]/g, '').length > 0;
}

export const TaxProfileSchema = z
  .object({
    billing_doc_type: z.enum(['dte_33', 'dte_39']).default('dte_39'),
    billing_rut: z.string().trim().max(24).optional().nullable(),
    billing_legal_name: z.string().trim().max(150).optional().nullable(),
    billing_giro: z.string().trim().max(120).optional().nullable(),
    billing_address: z.string().trim().max(180).optional().nullable(),
    billing_comuna: z.string().trim().max(80).optional().nullable(),
    billing_email: z
      .string()
      .trim()
      .max(150)
      .email('Ingresa un correo electrónico de facturación válido.')
      .optional()
      .or(z.literal(''))
      .nullable(),
  })
  .superRefine((val, ctx) => {
    const rutPresent = hasRutDigits(val.billing_rut);

    if (val.billing_doc_type === 'dte_33') {
      if (!rutPresent || !validateRutCL(String(val.billing_rut || ''))) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['billing_rut'],
          message: 'Ingresa un RUT chileno válido (Módulo 11) para emitir Factura (DTE 33).',
        });
      }

      const legalName = sanitizeTaxText(val.billing_legal_name, 150) || '';
      if (legalName.length < 3) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['billing_legal_name'],
          message: 'La Razón Social es obligatoria (mínimo 3 caracteres) para Factura (DTE 33).',
        });
      }

      const giro = sanitizeTaxText(val.billing_giro, 120) || '';
      if (giro.length < 3) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['billing_giro'],
          message: 'El Giro comercial es obligatorio (mínimo 3 caracteres) para Factura (DTE 33).',
        });
      }

      const address = sanitizeTaxText(val.billing_address, 180) || '';
      if (address.length < 5) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['billing_address'],
          message: 'La Dirección tributaria es obligatoria (mínimo 5 caracteres) para Factura (DTE 33).',
        });
      }

      const comuna = sanitizeTaxText(val.billing_comuna, 80) || '';
      if (comuna.length < 3) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['billing_comuna'],
          message: 'La Comuna es obligatoria (mínimo 3 caracteres) para Factura (DTE 33).',
        });
      }

      const email = sanitizeTaxEmail(val.billing_email) || '';
      if (!email || !email.includes('@')) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['billing_email'],
          message: 'El correo de facturación es obligatorio para recibir su Factura (DTE 33).',
        });
      }
      return;
    }

    // DTE 39 (Boleta Afecta): sin fricción; si informa RUT opcional, debe ser válido Módulo 11
    if (rutPresent && !validateRutCL(String(val.billing_rut || ''))) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['billing_rut'],
        message: 'El RUT ingresado no es válido según el algoritmo Módulo 11.',
      });
    }
  });

export type TaxProfileInput = z.input<typeof TaxProfileSchema>;

/**
 * Normaliza y sanitiza un Perfil Tributario (formatea RUT XX.XXX.XXX-X y limpia CRLF/HTML).
 */
export function normalizeTaxProfile(
  raw: Partial<TaxProfileData> | null | undefined
): TaxProfileData {
  const docType: BillingDocType = raw?.billing_doc_type === 'dte_33' ? 'dte_33' : 'dte_39';
  const rawRut = raw?.billing_rut ? String(raw.billing_rut).trim() : '';
  const cleanRutDigits = rawRut.replace(/[^0-9kK]/g, '');
  const formattedRut =
    cleanRutDigits.length > 0 ? formatRutCL(cleanRutDigits).slice(0, 20) : null;

  return {
    billing_doc_type: docType,
    billing_rut: formattedRut,
    billing_legal_name: sanitizeTaxText(raw?.billing_legal_name, 150),
    billing_giro: sanitizeTaxText(raw?.billing_giro, 120),
    billing_address: sanitizeTaxText(raw?.billing_address, 180),
    billing_comuna: sanitizeTaxText(raw?.billing_comuna, 80),
    billing_email: sanitizeTaxEmail(raw?.billing_email),
  };
}

/**
 * Verifica que el perfil cumpla todos los requisitos legales del SII para Factura Afecta (DTE 33).
 */
export function isValidDte33Profile(profile: TaxProfileData | null | undefined): boolean {
  if (!profile || profile.billing_doc_type !== 'dte_33') return false;
  if (!profile.billing_rut || !validateRutCL(profile.billing_rut)) return false;
  if (!profile.billing_legal_name || profile.billing_legal_name.trim().length < 3) return false;
  if (!profile.billing_giro || profile.billing_giro.trim().length < 3) return false;
  if (!profile.billing_address || profile.billing_address.trim().length < 5) return false;
  if (!profile.billing_comuna || profile.billing_comuna.trim().length < 3) return false;
  if (!profile.billing_email || !profile.billing_email.includes('@')) return false;
  return true;
}

/**
 * Resuelve el Perfil Tributario efectivo combinando override (checkout/edición),
 * columnas SQL de `organizations`, fallback `bank_info.__saas_config` y datos base de empresa.
 */
export function resolveEffectiveTaxProfile(
  org: Partial<Organization> | null | undefined,
  override?: Partial<TaxProfileData> | null
): TaxProfileData {
  if (override) {
    const normalizedOverride = normalizeTaxProfile(override);
    if (normalizedOverride.billing_doc_type === 'dte_39') {
      return {
        ...normalizedOverride,
        billing_legal_name:
          normalizedOverride.billing_legal_name ||
          sanitizeTaxText(org?.billing_legal_name || org?.legal_name || org?.name, 150),
        billing_email:
          normalizedOverride.billing_email ||
          sanitizeTaxEmail(org?.billing_email || org?.contact_email),
      };
    }
    return normalizedOverride;
  }

  const saasCfg = org?.bank_info?.__saas_config;
  const fallbackTp = saasCfg?.tax_profile;

  const docType: BillingDocType =
    org?.billing_doc_type === 'dte_33' ||
    saasCfg?.billing_doc_type === 'dte_33' ||
    fallbackTp?.billing_doc_type === 'dte_33'
      ? 'dte_33'
      : 'dte_39';

  const candidateRut =
    org?.billing_rut ??
    saasCfg?.billing_rut ??
    fallbackTp?.billing_rut ??
    (org?.rut && validateRutCL(org.rut) ? org.rut : null);

  const candidateLegalName =
    org?.billing_legal_name ??
    saasCfg?.billing_legal_name ??
    fallbackTp?.billing_legal_name ??
    org?.legal_name ??
    org?.name ??
    null;

  const candidateGiro =
    org?.billing_giro ?? saasCfg?.billing_giro ?? fallbackTp?.billing_giro ?? null;

  const candidateAddress =
    org?.billing_address ??
    saasCfg?.billing_address ??
    fallbackTp?.billing_address ??
    org?.location ??
    null;

  const candidateComuna =
    org?.billing_comuna ?? saasCfg?.billing_comuna ?? fallbackTp?.billing_comuna ?? null;

  const candidateEmail =
    org?.billing_email ??
    saasCfg?.billing_email ??
    fallbackTp?.billing_email ??
    org?.contact_email ??
    null;

  const normalized = normalizeTaxProfile({
    billing_doc_type: docType,
    billing_rut: candidateRut,
    billing_legal_name: candidateLegalName,
    billing_giro: candidateGiro,
    billing_address: candidateAddress,
    billing_comuna: candidateComuna,
    billing_email: candidateEmail,
  });

  // Nunca forzar Factura 33 automáticamente por herencia si faltan datos obligatorios
  if (normalized.billing_doc_type === 'dte_33' && !isValidDte33Profile(normalized)) {
    return {
      ...normalized,
      billing_doc_type: 'dte_39',
    };
  }

  return normalized;
}

export function extractTaxFieldErrors(
  issues: Array<{ path: PropertyKey[]; message: string }>
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of issues) {
    const key = issue.path.length > 0 ? String(issue.path[0]) : 'form';
    if (!out[key]) {
      out[key] = issue.message;
    }
  }
  return out;
}

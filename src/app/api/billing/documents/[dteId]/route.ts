import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { checkDistributedRateLimit } from '@/lib/ai-optimizer';
import { getSantiagoDateString } from '@/lib/santiago-date';
import {
  createSignedBillingDocumentUrl,
  generateBillingReceiptPdf,
  resendBillingDocumentEmail,
  storeBillingDocumentPdf,
} from '@/lib/sii-dte-provider';
import { hydrateOrganizationSaas } from '@/lib/saas-storage';
import type { SaasDteQueueItem } from '@/lib/saas-finance-engine';
import { createAdminClient, getAuthenticatedContext } from '@/lib/supabase/admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ALLOWED_ROLES = new Set(['owner', 'admin', 'finanzas']);
const UuidSchema = z.string().uuid();

async function authorizeTenantDteAccess(
  req: NextRequest,
  rawDteId: string
): Promise<
  | {
      ok: true;
      admin: ReturnType<typeof createAdminClient>;
      orgId: string;
      organization: any;
      dteItem: SaasDteQueueItem;
    }
  | { ok: false; response: NextResponse }
> {
  const ctx = await getAuthenticatedContext(req, { allowLocalDemo: false });
  if (!ctx || !ctx.profile?.organization_id || !ctx.organization) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'No autorizado' }, { status: 401 }),
    };
  }

  if (ctx.profile.status !== 'active' || ctx.organization.is_active === false) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Cuenta o empresa inactiva.' }, { status: 403 }),
    };
  }

  if (ctx.organization.is_demo) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'La sesión de prueba no posee comprobantes tributarios.' },
        { status: 400 }
      ),
    };
  }

  if (!ctx.profile.is_super_admin && !ALLOWED_ROLES.has(ctx.profile.role)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Acceso restringido a administración o finanzas.' },
        { status: 403 }
      ),
    };
  }

  const parsedId = UuidSchema.safeParse(rawDteId);
  if (!parsedId.success) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Identificador de documento inválido.' }, { status: 400 }),
    };
  }

  const admin = createAdminClient();
  const { data, error } = await (admin as any)
    .from('saas_dte_queue')
    .select('*')
    .eq('id', parsedId.data)
    .eq('organization_id', ctx.organization.id)
    .eq('direction', 'sale')
    .maybeSingle();

  if (error || !data) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Documento no encontrado.' }, { status: 404 }),
    };
  }

  return {
    ok: true,
    admin,
    orgId: ctx.organization.id,
    organization: hydrateOrganizationSaas(ctx.organization) || ctx.organization,
    dteItem: data as SaasDteQueueItem,
  };
}

/**
 * Emite una URL firmada efímera (TTL 300s / 5 minutos) para descargar el PDF desde Storage privado.
 */
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ dteId: string }> }
) {
  try {
    const { dteId } = await context.params;
    const auth = await authorizeTenantDteAccess(req, dteId);
    if (!auth.ok) return auth.response;

    const { admin, orgId, dteItem } = auth;
    if (dteItem.status !== 'emitted' && dteItem.status !== 'receipt_only') {
      return NextResponse.json(
        { error: 'El PDF estará disponible cuando se complete la emisión del documento.' },
        { status: 409 }
      );
    }

    let storagePath = dteItem.pdf_storage_path || null;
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
        counterpartyEmail: dteItem.counterparty_email,
        netoClp: dteItem.neto_clp,
        ivaClp: dteItem.iva_clp,
        totalClp: dteItem.total_clp,
        siiFolio: dteItem.sii_folio || null,
        issuedAt: dteItem.emitted_at || dteItem.created_at || new Date().toISOString(),
      });
      storagePath = await storeBillingDocumentPdf(admin, {
        organizationId: orgId,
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

    if (!storagePath) {
      return NextResponse.json(
        { error: 'No fue posible generar o almacenar el documento PDF.' },
        { status: 500 }
      );
    }

    const signedUrl = await createSignedBillingDocumentUrl(admin, storagePath, 300);
    if (!signedUrl) {
      return NextResponse.json(
        { error: 'No se pudo generar el enlace temporal de descarga.' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      url: signedUrl,
      expiresInSeconds: 300,
      status: dteItem.status,
      dteType: dteItem.dte_type,
      siiFolio: dteItem.sii_folio ?? null,
    });
  } catch (err) {
    console.error('Error GET /api/billing/documents/[dteId]:', err);
    return NextResponse.json(
      { error: 'Error generando descarga del documento.' },
      { status: 500 }
    );
  }
}

/**
 * Reenvía por correo electrónico el documento PDF (máximo 3 reenvíos/día por organización).
 */
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ dteId: string }> }
) {
  try {
    const { dteId } = await context.params;
    const auth = await authorizeTenantDteAccess(req, dteId);
    if (!auth.ok) return auth.response;

    const { admin, orgId, organization, dteItem } = auth;
    const santiagoToday = getSantiagoDateString();
    const allowed = await checkDistributedRateLimit(
      `dte_resend_org:${orgId}:${santiagoToday}`,
      3,
      86400
    );
    if (!allowed) {
      return NextResponse.json(
        { error: 'Límite diario alcanzado: máximo 3 reenvíos de comprobantes por día.' },
        { status: 429 }
      );
    }

    const result = await resendBillingDocumentEmail({
      admin,
      dteItem,
      organization,
    });

    if (!result.ok) {
      return NextResponse.json(
        { error: result.detail || 'No se pudo reenviar el comprobante por correo.' },
        { status: result.status === 'suppressed' ? 422 : 400 }
      );
    }

    return NextResponse.json({
      sent: true,
      status: result.status,
      message: 'Comprobante reenviado al correo de facturación registrado.',
    });
  } catch (err) {
    console.error('Error POST /api/billing/documents/[dteId]:', err);
    return NextResponse.json(
      { error: 'Error reenviando el comprobante.' },
      { status: 500 }
    );
  }
}

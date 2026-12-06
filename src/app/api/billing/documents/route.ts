import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient, getAuthenticatedContext } from '@/lib/supabase/admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ALLOWED_ROLES = new Set(['owner', 'admin', 'finanzas']);

export async function GET(req: NextRequest) {
  try {
    const ctx = await getAuthenticatedContext(req, { allowLocalDemo: false });
    if (!ctx || !ctx.profile?.organization_id || !ctx.organization) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    if (ctx.profile.status !== 'active' || ctx.organization.is_active === false) {
      return NextResponse.json({ error: 'Cuenta o empresa inactiva.' }, { status: 403 });
    }

    if (ctx.organization.is_demo) {
      return NextResponse.json({ documents: [] });
    }

    if (!ctx.profile.is_super_admin && !ALLOWED_ROLES.has(ctx.profile.role)) {
      return NextResponse.json(
        { error: 'Acceso restringido a administración o finanzas.' },
        { status: 403 }
      );
    }

    const admin = createAdminClient();
    const { data, error } = await (admin as any)
      .from('saas_dte_queue')
      .select(
        'id, period_ym, dte_type, billing_payment_id, counterparty_rut, counterparty_name, counterparty_email, description, neto_clp, iva_clp, total_clp, status, sii_folio, emitted_at, pdf_storage_path, created_at'
      )
      .eq('organization_id', ctx.organization.id)
      .eq('direction', 'sale')
      .order('created_at', { ascending: false })
      .limit(30);

    if (error || !Array.isArray(data)) {
      return NextResponse.json({ documents: [] });
    }

    const documents = data.map((row: any) => ({
      id: row.id,
      period_ym: row.period_ym,
      dte_type: row.dte_type,
      billing_payment_id: row.billing_payment_id ?? null,
      counterparty_rut: row.counterparty_rut,
      counterparty_name: row.counterparty_name,
      counterparty_email: row.counterparty_email ?? null,
      description: row.description,
      neto_clp: Number(row.neto_clp || 0),
      iva_clp: Number(row.iva_clp || 0),
      total_clp: Number(row.total_clp || 0),
      status: row.status,
      sii_folio: row.sii_folio ?? null,
      emitted_at: row.emitted_at ?? null,
      hasPdf:
        Boolean(row.pdf_storage_path) ||
        row.status === 'receipt_only' ||
        row.status === 'emitted',
      created_at: row.created_at,
    }));

    return NextResponse.json({ documents });
  } catch (err) {
    console.error('Error GET /api/billing/documents:', err);
    return NextResponse.json({ documents: [] });
  }
}

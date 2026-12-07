import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient, getAuthenticatedContext } from '@/lib/supabase/admin';
import { checkSlidingWindowLimit, extractClientIp } from '@/lib/ai-optimizer';
import { SUPER_ADMIN_EMAIL } from '@/lib/constants';
import { resolveOrgEntitlements } from '@/lib/entitlements';
import { fetchPlansAndAddonsServer, hydrateOrganizationSaas } from '@/lib/saas-storage';
import { can, hasGranularRbac } from '@/lib/rbac';
import { buildAuditLogsCsv } from '@/lib/audit';
import { getSantiagoDateString, santiagoDayRangeUtc } from '@/lib/santiago-date';
import type { AuditLog, Organization } from '@/types/database';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const AllowedAuditActionSchema = z.enum([
  'create',
  'update',
  'delete',
  'restore',
  'approve_margin',
  'approve_user',
  'role_change',
  'branding_change',
  'policy_change',
  'quote_sent',
  'transaction_recorded',
  'export_csv',
  'export_excel',
  'login_mfa',
]);

const AllowedAuditEntitySchema = z.enum([
  'event',
  'event_item',
  'master_cost',
  'profile',
  'organization',
  'transaction',
  'quote',
  'margin_policy',
  'audit_logs',
]);

const CreateAuditLogSchema = z.object({
  action: AllowedAuditActionSchema,
  entity_type: AllowedAuditEntitySchema,
  entity_id: z.string().trim().max(128).nullable().optional(),
  entity_label: z.string().trim().max(240).nullable().optional(),
  before_data: z.record(z.string(), z.unknown()).nullable().optional(),
  after_data: z.record(z.string(), z.unknown()).nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).nullable().optional(),
});

export async function GET(req: NextRequest) {
  try {
    const ctx = await getAuthenticatedContext(req);
    if (!ctx?.profile || ctx.profile.status !== 'active') {
      return NextResponse.json({ error: 'No autenticado.' }, { status: 401 });
    }

    const isSuperAdmin =
      Boolean(ctx.profile.is_super_admin) ||
      ctx.email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();

    if (!isSuperAdmin && ctx.organization?.is_demo) {
      return NextResponse.json(
        { error: 'La bitácora corporativa del servidor no está disponible en Demo.' },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(req.url);
    const requestedOrgId = searchParams.get('organizationId');
    const isAllOrgs = isSuperAdmin && requestedOrgId === 'all';
    const targetOrgId =
      isSuperAdmin && requestedOrgId ? requestedOrgId : ctx.profile.organization_id;

    if (!targetOrgId) {
      return NextResponse.json({ error: 'Sin organización activa.' }, { status: 400 });
    }

    const admin = createAdminClient();
    let targetOrg = ctx.organization ? hydrateOrganizationSaas(ctx.organization) : null;
    if (!isAllOrgs && (!targetOrg || targetOrg.id !== targetOrgId)) {
      const { data: orgRow } = await admin
        .from('organizations')
        .select('*')
        .eq('id', targetOrgId)
        .single();
      targetOrg = hydrateOrganizationSaas((orgRow as Organization | null) ?? null);
    }

    let orgNameMap: Record<string, string> | undefined;
    const nonDemoOrgIds: string[] = [];
    if (isAllOrgs) {
      const { data: nonDemoOrgs } = await admin
        .from('organizations')
        .select('id, name')
        .eq('is_demo', false);
      orgNameMap = {};
      for (const org of nonDemoOrgs || []) {
        orgNameMap[org.id] = org.name;
        nonDemoOrgIds.push(org.id);
      }
    }

    const { plans, addons } = await fetchPlansAndAddonsServer();
    const entitlements = resolveOrgEntitlements(targetOrg, plans, addons);

    if (!isSuperAdmin && !hasGranularRbac(entitlements)) {
      return NextResponse.json(
        {
          error:
            'La Bitácora de Auditoría Inmutable requiere el Plan Corporativo & Escala ($139.990/mes) o el módulo Equipo & Marca Blanca.',
          upgradeRequired: true,
          requiredPlan: 'scale',
        },
        { status: 403 }
      );
    }

    if (!can(ctx.profile, 'view_audit_logs', entitlements)) {
      return NextResponse.json(
        { error: 'Su rol actual no tiene permisos para consultar la bitácora de auditoría.' },
        { status: 403 }
      );
    }

    const rawPage = Number(searchParams.get('page') || 1);
    const rawPageSize = Number(searchParams.get('pageSize') || 25);
    const page = Number.isFinite(rawPage) ? Math.max(1, Math.floor(rawPage)) : 1;
    const pageSize = Number.isFinite(rawPageSize)
      ? Math.min(100, Math.max(1, Math.floor(rawPageSize)))
      : 25;
    const actor = searchParams.get('actor')?.trim() || '';
    const action = searchParams.get('action')?.trim() || '';
    const entityType = searchParams.get('entityType')?.trim() || '';
    const from = searchParams.get('from')?.trim() || '';
    const to = searchParams.get('to')?.trim() || '';
    const search = searchParams.get('search')?.trim() || '';
    const format = searchParams.get('format')?.trim() || 'json';

    let query = admin
      .from('audit_logs')
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: false });

    if (isAllOrgs) {
      if (nonDemoOrgIds.length === 0) {
        return NextResponse.json({
          logs: [],
          total: 0,
          page,
          pageSize,
          hasMore: false,
          organizations: orgNameMap || {},
        });
      }
      query = query.in('organization_id', nonDemoOrgIds);
    } else {
      query = query.eq('organization_id', targetOrgId);
    }

    if (actor) {
      query = query.ilike('actor_email', `%${actor}%`);
    }
    if (action) {
      query = query.eq('action', action);
    }
    if (entityType) {
      query = query.eq('entity_type', entityType);
    }
    if (from) {
      const fromRange = santiagoDayRangeUtc(from);
      if (fromRange) {
        query = query.gte('created_at', fromRange.startIso);
      }
    }
    if (to) {
      const toRange = santiagoDayRangeUtc(to);
      if (toRange) {
        query = query.lte('created_at', toRange.endIso);
      }
    }
    if (search) {
      const cleanSearch = search.replace(/[%_,().]/g, '');
      if (cleanSearch) {
        query = query.or(
          `entity_label.ilike.%${cleanSearch}%,actor_email.ilike.%${cleanSearch}%,action.ilike.%${cleanSearch}%`
        );
      }
    }

    if (format === 'csv') {
      const { data: csvRows, error } = await query.limit(1000);
      if (error) {
        if (error.code === '42P01' || error.code === 'PGRST205') {
          return NextResponse.json(
            { error: 'La tabla audit_logs aún no ha sido migrada en Supabase.' },
            { status: 503 }
          );
        }
        throw error;
      }

      const csv = buildAuditLogsCsv((csvRows || []) as AuditLog[]);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="FIGURA_Auditoria_${getSantiagoDateString()}.csv"`,
        },
      });
    }

    const fromIdx = (page - 1) * pageSize;
    const toIdx = fromIdx + pageSize - 1;
    const { data, error, count } = await query.range(fromIdx, toIdx);

    if (error) {
      if (error.code === '42P01' || error.code === 'PGRST205') {
        return NextResponse.json({
          logs: [],
          total: 0,
          page,
          pageSize,
          hasMore: false,
          migrationRequired: true,
        });
      }
      throw error;
    }

    const total = count || 0;
    return NextResponse.json({
      logs: (data || []) as AuditLog[],
      total,
      page,
      pageSize,
      hasMore: fromIdx + (data?.length || 0) < total,
      ...(orgNameMap ? { organizations: orgNameMap } : {}),
    });
  } catch (err: any) {
    console.error('Error GET /api/audit:', err);
    return NextResponse.json(
      { error: 'No se pudo consultar la bitácora de auditoría.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await getAuthenticatedContext(req);
    if (!ctx?.profile || ctx.profile.status !== 'active' || !ctx.profile.organization_id) {
      return NextResponse.json({ error: 'No autenticado.' }, { status: 401 });
    }

    if (ctx.organization?.is_demo) {
      return NextResponse.json({ ok: true, demoLocalOnly: true });
    }

    if (ctx.profile.role === 'contador_lectura') {
      return NextResponse.json({ error: 'Rol de solo lectura.' }, { status: 403 });
    }

    if (!checkSlidingWindowLimit(`audit_post:${ctx.userId}`, 60, 60_000)) {
      return NextResponse.json({ error: 'Demasiados eventos de auditoría.' }, { status: 429 });
    }

    const rawBody = await req.json();
    if (JSON.stringify(rawBody).length > 8192) {
      return NextResponse.json({ error: 'Payload de auditoría excede 8 KB.' }, { status: 413 });
    }
    const parsed = CreateAuditLogSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Evento de auditoría inválido.' },
        { status: 400 }
      );
    }

    const body = parsed.data;
    const admin = createAdminClient();
    const { data, error } = await admin
      .from('audit_logs')
      .insert({
        organization_id: ctx.profile.organization_id,
        actor_id: ctx.userId,
        actor_email: ctx.email,
        actor_role: ctx.profile.role,
        action: body.action,
        entity_type: body.entity_type,
        entity_id: body.entity_id ?? null,
        entity_label: body.entity_label ?? null,
        before_data: body.before_data ?? null,
        after_data: body.after_data ?? null,
        metadata: body.metadata ?? null,
        ip_address: extractClientIp(req.headers),
      })
      .select('id')
      .single();

    if (error && error.code !== '42P01' && error.code !== 'PGRST205') {
      console.warn('[audit] No se pudo insertar audit_log:', error.message);
    }

    return NextResponse.json(
      { ok: !error, id: data?.id ?? null },
      { status: 201 }
    );
  } catch (err: any) {
    console.error('Error POST /api/audit:', err);
    return NextResponse.json(
      { error: 'No se pudo registrar el evento de auditoría.' },
      { status: 500 }
    );
  }
}

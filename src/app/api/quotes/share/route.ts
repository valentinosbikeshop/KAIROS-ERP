import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient, getAuthenticatedContext } from '@/lib/supabase/admin';
import { extractClientIp } from '@/lib/ai-optimizer';
import { logAudit } from '@/lib/audit';
import { resolveOrgEntitlements } from '@/lib/entitlements';
import { computeProjectFinancials } from '@/lib/finance-core';
import { canUseModule } from '@/lib/plan-guards';
import { can } from '@/lib/rbac';
import { fetchPlansAndAddonsServer, hydrateOrganizationSaas } from '@/lib/saas-storage';
import type { Event, EventItem, Organization } from '@/types/database';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ShareQuoteSchema = z.object({
  eventId: z.string().min(4).max(100),
  rotateToken: z.boolean().optional(),
  validityDays: z.number().int().min(1).max(365).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const ctx = await getAuthenticatedContext(req);
    if (!ctx?.profile || ctx.profile.status !== 'active' || !ctx.organization) {
      return NextResponse.json({ error: 'No autenticado o sin empresa activa.' }, { status: 401 });
    }
    if (ctx.organization.is_active === false) {
      return NextResponse.json({ error: 'Cuenta o empresa inactiva.' }, { status: 403 });
    }

    const rawBody = await req.json();
    const parsed = ShareQuoteSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Identificador de proyecto inválido.' }, { status: 400 });
    }

    const { eventId, rotateToken, validityDays } = parsed.data;

    if (ctx.organization.is_demo) {
      const demoToken = `demo-${eventId}`;
      return NextResponse.json({
        token: demoToken,
        url: `/q/${demoToken}`,
        quote_status: 'sent',
      });
    }

    const org = hydrateOrganizationSaas(ctx.organization as Organization)!;
    const { plans, addons } = await fetchPlansAndAddonsServer();
    const entitlements = resolveOrgEntitlements(org, plans, addons);

    if (!ctx.profile.is_super_admin && !can(ctx.profile, 'send_quotes', entitlements)) {
      return NextResponse.json(
        { error: 'Su rol actual no tiene permisos para enviar o compartir cotizaciones.' },
        { status: 403 }
      );
    }

    if (!canUseModule(entitlements, 'mod_pdf_quotes')) {
      return NextResponse.json(
        {
          error:
            'El Portal Web Interactivo de Cotización requiere el Plan Operación Esencial ($39.990/mes) o el módulo Cotizaciones PDF.',
          upgradeRequired: true,
        },
        { status: 403 }
      );
    }

    const admin = createAdminClient();
    const { data: eventData, error: eventErr } = await admin
      .from('events')
      .select('*')
      .eq('id', eventId)
      .eq('organization_id', org.id)
      .is('deleted_at', null)
      .single();

    if (eventErr || !eventData) {
      return NextResponse.json({ error: 'Proyecto no encontrado en tu empresa.' }, { status: 404 });
    }

    const event = eventData as Event;

    const { data: itemsData } = await admin
      .from('event_items')
      .select('*')
      .eq('event_id', event.id)
      .eq('approved', true)
      .is('parent_id', null);

    const quoteItems = ((itemsData as EventItem[] | null) || []).filter(
      (i) =>
        i.tipo_evento !== 'ABONO_CLIENTE' &&
        i.tipo_evento !== 'GASTO_REAL' &&
        i.servicio !== 'ABONO_CLIENTE' &&
        i.servicio !== 'GASTO_REAL'
    );

    const projectFin = computeProjectFinancials(quoteItems, {
      taxRegime: event.tax_regime || org.tax_regime,
      onlyApproved: true,
    });
    const projectMargin =
      projectFin.facturacionNetaSinReembolsables > 0
        ? projectFin.margenOperacionalPct
        : 100;
    const minMarginFloor = org.min_margin_pct ?? 15;
    const isAdminUser =
      ctx.profile.role === 'admin' ||
      ctx.profile.role === 'owner' ||
      ctx.profile.role === 'finanzas' ||
      Boolean(ctx.profile.is_super_admin);

    if (
      !isAdminUser &&
      quoteItems.length > 0 &&
      projectMargin < minMarginFloor &&
      !event.min_margin_override_approved
    ) {
      return NextResponse.json(
        {
          error: `Margen del proyecto (${projectMargin.toFixed(1)}%) está bajo el piso autorizado (${minMarginFloor}%). Un Administrador debe aprobar la excepción antes de compartir la cotización.`,
          marginBlocked: true,
        },
        { status: 403 }
      );
    }

    const token =
      rotateToken || !event.quote_token
        ? crypto.randomBytes(18).toString('base64url')
        : event.quote_token;
    const nextQuoteStatus = event.quote_status === 'accepted' ? 'accepted' : 'sent';
    const sentAt = new Date().toISOString();
    const effectiveValidityDays =
      typeof validityDays === 'number'
        ? validityDays
        : Number((event.quote_metadata as any)?.validity_days || 15);
    const expiresAt = new Date(
      Date.now() + Math.max(1, Math.min(365, effectiveValidityDays)) * 86_400_000
    ).toISOString();
    const nextMetadata = {
      ...((event.quote_metadata && typeof event.quote_metadata === 'object'
        ? event.quote_metadata
        : {}) as Record<string, unknown>),
      quote_expires_at: expiresAt,
      snapshot_neto_clp: projectFin.facturacionNeta,
      snapshot_total_clp: projectFin.facturacionBruta,
      snapshot_margin_pct: projectMargin,
    };

    const { error: updateErr } = await admin
      .from('events')
      .update({
        quote_token: token,
        quote_status: nextQuoteStatus,
        quote_sent_at: sentAt,
        quote_metadata: nextMetadata,
      } as any)
      .eq('id', event.id);

    if (updateErr) {
      const errMsg = String(updateErr.message || '');
      if (
        updateErr.code === 'PGRST204' ||
        errMsg.includes('quote_token') ||
        errMsg.includes('quote_status')
      ) {
        console.error('Missing migration 20261126_competitive_erp_features.sql:', updateErr.message);
        return NextResponse.json(
          {
            error:
              'El portal público de cotizaciones aún no está habilitado en la base de datos. Contacta a soporte.',
            migrationRequired: true,
          },
          { status: 503 }
        );
      }
      throw updateErr;
    }

    void logAudit({
      action: 'quote_sent',
      entityType: 'quote',
      entityId: event.id,
      entityLabel: event.name || event.id,
      after: {
        quote_status: nextQuoteStatus,
        quote_sent_at: sentAt,
        quote_expires_at: expiresAt,
        rotated_token: Boolean(rotateToken),
      },
      organizationId: org.id,
      actor: {
        id: ctx.userId,
        email: ctx.email,
        role: ctx.profile.role,
      },
      ipAddress: req.headers ? extractClientIp(req.headers) : 'local',
    });

    return NextResponse.json({
      token,
      url: `/q/${token}`,
      quote_status: nextQuoteStatus,
      quote_sent_at: sentAt,
      quote_expires_at: expiresAt,
    });
  } catch (err: any) {
    console.error('Error POST /api/quotes/share:', err);
    return NextResponse.json(
      { error: 'No se pudo generar el enlace de cotización.' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const ctx = await getAuthenticatedContext(req);
    if (!ctx?.profile || ctx.profile.status !== 'active' || !ctx.organization) {
      return NextResponse.json({ error: 'No autenticado o sin empresa activa.' }, { status: 401 });
    }
    if (ctx.organization.is_active === false) {
      return NextResponse.json({ error: 'Cuenta o empresa inactiva.' }, { status: 403 });
    }
    if (ctx.organization.is_demo) {
      return NextResponse.json({ ok: true, revoked: true });
    }
    const eventId = req.nextUrl.searchParams.get('eventId');
    if (!eventId) {
      return NextResponse.json({ error: 'Falta eventId.' }, { status: 400 });
    }
    const org = hydrateOrganizationSaas(ctx.organization as Organization)!;
    const { plans, addons } = await fetchPlansAndAddonsServer();
    const entitlements = resolveOrgEntitlements(org, plans, addons);
    if (!ctx.profile.is_super_admin && !can(ctx.profile, 'send_quotes', entitlements)) {
      return NextResponse.json({ error: 'Sin permisos para revocar enlaces.' }, { status: 403 });
    }
    const admin = createAdminClient();
    const { data: existingEventData, error: findErr } = await admin
      .from('events')
      .select('id, name, quote_status')
      .eq('id', eventId)
      .eq('organization_id', org.id)
      .is('deleted_at', null)
      .maybeSingle();
    if (findErr) throw findErr;
    if (!existingEventData) {
      return NextResponse.json({ error: 'Proyecto no encontrado en tu empresa.' }, { status: 404 });
    }
    const existingEvent = existingEventData as Pick<Event, 'id' | 'name' | 'quote_status'>;
    const wasAccepted = existingEvent.quote_status === 'accepted';
    if (wasAccepted) {
      const canReopenAccepted =
        Boolean(ctx.profile.is_super_admin) ||
        ctx.profile.role === 'owner' ||
        ctx.profile.role === 'admin';
      const explicitReopen = req.nextUrl.searchParams.get('reopenAccepted') === '1';
      if (!canReopenAccepted || !explicitReopen) {
        return NextResponse.json(
          {
            error:
              'Esta cotización ya cuenta con firma digital aceptada. Solo un Propietario o Administrador puede reabrirla explícitamente.',
            lockedAcceptedQuote: true,
          },
          { status: 403 }
        );
      }
    }

    const { error } = await admin
      .from('events')
      .update({ quote_token: null, quote_status: 'draft' } as any)
      .eq('id', existingEvent.id)
      .eq('organization_id', org.id);
    if (error) throw error;

    void logAudit({
      action: 'update',
      entityType: 'quote',
      entityId: existingEvent.id,
      entityLabel: existingEvent.name || existingEvent.id,
      before: { quote_status: existingEvent.quote_status },
      after: { quote_status: 'draft', quote_token: null },
      metadata: {
        revoked: true,
        reopened_accepted_quote: wasAccepted,
      },
      organizationId: org.id,
      actor: {
        id: ctx.userId,
        email: ctx.email,
        role: ctx.profile.role,
      },
      ipAddress: req.headers ? extractClientIp(req.headers) : 'local',
    });

    return NextResponse.json({ ok: true, revoked: true });
  } catch (err: any) {
    console.error('Error DELETE /api/quotes/share:', err);
    return NextResponse.json({ error: 'No se pudo revocar el enlace.' }, { status: 500 });
  }
}

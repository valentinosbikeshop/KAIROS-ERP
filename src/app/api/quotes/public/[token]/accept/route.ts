import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { checkDistributedRateLimit, extractClientIp } from '@/lib/ai-optimizer';
import { logAudit } from '@/lib/audit';
import { sendQuoteDecisionNotifications } from '@/lib/autonomous-mailer';
import { resolveOrgEntitlements } from '@/lib/entitlements';
import { brandingCapabilities } from '@/lib/plan-guards';
import { fetchPlansAndAddonsServer, hydrateOrganizationSaas } from '@/lib/saas-storage';
import { formatRutCL, validateRutCL } from '@/lib/utils';
import type { Event, Organization } from '@/types/database';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const AcceptQuoteSchema = z.object({
  decision: z.enum(['accepted', 'rejected']),
  name: z.string().trim().min(2, 'Ingresa tu nombre completo.').max(120),
  rut: z.string().trim().min(7, 'Ingresa tu RUT chileno.').max(20),
  email: z.string().trim().email('Ingresa un correo electrónico válido.').max(150),
  notes: z.string().trim().max(1000).optional().nullable(),
  acceptedTerms: z.literal(true, {
    error: 'Debes confirmar los términos y política de privacidad para registrar tu firma.',
  }),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    if (!token || token.length < 6 || token.length > 100) {
      return NextResponse.json({ error: 'Token inválido.' }, { status: 400 });
    }

    const clientIp = req.headers ? extractClientIp(req.headers) : 'local';
    const allowed = await checkDistributedRateLimit(`quote_accept:${clientIp}:${token}`, 5, 600);
    if (!allowed) {
      return NextResponse.json(
        { error: 'Demasiados intentos en pocos minutos. Espera un momento e inténtalo nuevamente.' },
        { status: 429 }
      );
    }

    const rawBody = await req.json();
    const parsed = AcceptQuoteSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Datos incompletos para firmar.' },
        { status: 400 }
      );
    }

    const { decision, name, rut, email, notes } = parsed.data;

    if (!validateRutCL(rut)) {
      return NextResponse.json(
        { error: 'RUT inválido según dígito verificador Módulo 11 (Ej: 12.345.678-9).' },
        { status: 400 }
      );
    }

    const formattedRut = formatRutCL(rut);
    const admin = createAdminClient();

    const { data: eventData, error: findErr } = await admin
      .from('events')
      .select('id, organization_id, name, status, quote_status, quote_metadata')
      .eq('quote_token', token)
      .is('deleted_at', null)
      .maybeSingle();

    if (findErr) throw findErr;
    if (!eventData) {
      return NextResponse.json({ error: 'Cotización no encontrada.' }, { status: 404 });
    }

    const existing = eventData as Pick<Event, 'id' | 'organization_id' | 'name' | 'status' | 'quote_status' | 'quote_metadata'>;

    if (existing.quote_status === 'draft') {
      return NextResponse.json({ error: 'Cotización no publicada.' }, { status: 404 });
    }

    const expiresAtRaw = (existing.quote_metadata as any)?.quote_expires_at;
    if (
      expiresAtRaw &&
      existing.quote_status !== 'accepted' &&
      !Number.isNaN(new Date(expiresAtRaw).getTime()) &&
      new Date(expiresAtRaw).getTime() < Date.now()
    ) {
      return NextResponse.json(
        { error: 'El plazo de vigencia de esta cotización ha expirado.' },
        { status: 410 }
      );
    }

    if (existing.quote_status === 'accepted' && decision === 'accepted') {
      return NextResponse.json({
        ok: true,
        alreadyAccepted: true,
        quote_status: 'accepted',
        status: existing.status,
      });
    }

    if (existing.quote_status === 'accepted' && decision === 'rejected') {
      return NextResponse.json(
        { error: 'Esta cotización ya fue aceptada y confirmada.' },
        { status: 409 }
      );
    }

    const nowIso = new Date().toISOString();
    const nextEventStatus =
      decision === 'accepted' && existing.status === 'planning' ? 'approved' : existing.status;

    const { data: updatedRow, error: updateErr } = await admin
      .from('events')
      .update({
        quote_status: decision,
        quote_accepted_at: decision === 'accepted' ? nowIso : null,
        quote_accepted_by_name: name,
        quote_accepted_by_rut: formattedRut,
        quote_accepted_by_email: email,
        quote_notes: notes || null,
        status: nextEventStatus,
      } as any)
      .eq('id', existing.id)
      .in('quote_status', ['sent', 'rejected'])
      .select('id')
      .maybeSingle();

    if (updateErr) throw updateErr;
    if (!updatedRow) {
      return NextResponse.json(
        { error: 'Esta cotización ya fue procesada concurrentemente.' },
        { status: 409 }
      );
    }

    void logAudit({
      action: decision === 'accepted' ? 'quote_accepted' : 'quote_rejected',
      entityType: 'quote',
      entityId: existing.id,
      entityLabel: existing.name || existing.id,
      after: {
        decision,
        accepted_by_name: name,
        accepted_by_rut: formattedRut,
        accepted_by_email: email,
      },
      organizationId: existing.organization_id,
      actor: { email, role: 'client_portal' },
      ipAddress: clientIp,
    });

    if (existing.organization_id) {
      const orgId = existing.organization_id;
      try {
        const [orgRes, { plans, addons }] = await Promise.all([
          (async () => {
            const primary = await admin
              .from('organizations')
              .select(
                'id, name, slug, legal_name, contact_email, bank_info, is_demo, is_exempt, subscription_tier, subscription_status, selected_modules, current_period_end, hide_figura_branding, white_label_footer'
              )
              .eq('id', orgId)
              .maybeSingle();
            if (
              primary.error &&
              (primary.error.code === 'PGRST204' ||
                primary.error.code === '42703' ||
                String(primary.error.message || '').includes('hide_figura_branding') ||
                String(primary.error.message || '').includes('white_label_footer'))
            ) {
              return admin
                .from('organizations')
                .select(
                  'id, name, slug, legal_name, contact_email, bank_info, is_demo, is_exempt, subscription_tier, subscription_status, selected_modules, current_period_end'
                )
                .eq('id', orgId)
                .maybeSingle();
            }
            return primary;
          })(),
          fetchPlansAndAddonsServer(),
        ]);

        const org = hydrateOrganizationSaas((orgRes.data as Organization | null) ?? null);
        if (org) {
          const entitlements = resolveOrgEntitlements(org, plans, addons);
          const caps = brandingCapabilities(entitlements);
          const hideFiguraBranding = Boolean(
            caps.whiteLabel && Boolean(org.hide_figura_branding ?? true)
          );
          const whiteLabelFooter = caps.customLegalFooter ? org.white_label_footer || null : null;
          const snapshotTotalRaw = Number((existing.quote_metadata as any)?.snapshot_total_clp);
          const totalFormatted =
            Number.isFinite(snapshotTotalRaw) && snapshotTotalRaw > 0
              ? `$${Math.round(snapshotTotalRaw).toLocaleString('es-CL')} CLP`
              : null;
          const siteOrigin =
            process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, '') || 'https://figura.cl';
          const quoteUrl = `${siteOrigin}/q/${encodeURIComponent(token)}`;

          await sendQuoteDecisionNotifications({
            decision,
            eventId: existing.id,
            eventName: existing.name || existing.id,
            organizationName: org.name,
            organizationContactEmail: org.contact_email || null,
            clientName: name,
            clientRut: formattedRut,
            clientEmail: email,
            notes: notes || null,
            totalFormatted,
            quoteUrl,
            hideFiguraBranding,
            whiteLabelFooter,
          });
        }
      } catch (notifyErr) {
        console.warn('[quotes/accept] Error enviando notificaciones de decisión:', notifyErr);
      }
    }

    return NextResponse.json({
      ok: true,
      quote_status: decision,
      status: nextEventStatus,
      acceptedAt: decision === 'accepted' ? nowIso : null,
      acceptedBy: name,
      acceptedRut: formattedRut,
    });
  } catch (err: any) {
    console.error('Error POST /api/quotes/public/[token]/accept:', err);
    return NextResponse.json(
      { error: 'Error interno al registrar aceptación digital.' },
      { status: 500 }
    );
  }
}

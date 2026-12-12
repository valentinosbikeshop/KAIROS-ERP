import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { checkDistributedRateLimit, extractClientIp } from '@/lib/ai-optimizer';
import { resolveOrgEntitlements } from '@/lib/entitlements';
import { computeItemFinancials } from '@/lib/finance-core';
import { canRenderOrgLogo } from '@/lib/pdf-logo';
import { brandingCapabilities } from '@/lib/plan-guards';
import { fetchPlansAndAddonsServer, hydrateOrganizationSaas } from '@/lib/saas-storage';
import { parsePaymentTerms } from '@/components/events/project-helpers';
import type { Event, EventItem, Organization, TaxRegime } from '@/types/database';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function isMissingSchemaColumnError(err: any): boolean {
  const code = String(err?.code || '');
  const msg = String(err?.message || '');
  return (
    code === 'PGRST204' ||
    code === '42703' ||
    msg.includes('include_company_bank_details') ||
    msg.includes('quote_metadata') ||
    msg.includes('hide_figura_branding') ||
    msg.includes('white_label_footer') ||
    msg.includes('secondary_accounts') ||
    msg.includes('tax_regime') ||
    msg.includes('tiempo_detalle') ||
    msg.includes('es_exento') ||
    msg.includes('is_pass_through') ||
    msg.includes('es_reembolsable') ||
    msg.includes('currency')
  );
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    if (!token || token.length < 6 || token.length > 100) {
      return NextResponse.json({ error: 'Enlace de cotización inválido.' }, { status: 400 });
    }

    if (token.startsWith('demo-')) {
      return NextResponse.json({ isDemoToken: true }, { status: 200 });
    }

    const clientIp = extractClientIp(_req.headers);
    const allowed = await checkDistributedRateLimit(`quote_pub:${clientIp}:${token}`, 25, 60);
    if (!allowed) {
      return NextResponse.json(
        { error: 'Demasiadas consultas en pocos segundos. Intenta nuevamente.' },
        { status: 429 }
      );
    }

    const admin = createAdminClient();
    const primaryEvent = await admin
      .from('events')
      .select(
        'id, organization_id, name, client_company, location, event_date, description, status, quote_status, quote_sent_at, quote_accepted_at, quote_accepted_by_name, currency, exchange_rate, payment_terms, tax_regime, include_company_bank_details, quote_metadata'
      )
      .eq('quote_token', token)
      .is('deleted_at', null)
      .maybeSingle();

    let eventData = primaryEvent.data as Partial<Event> | null;
    let eventErr = primaryEvent.error;

    if (eventErr && isMissingSchemaColumnError(eventErr)) {
      const retryEvent = await admin
        .from('events')
        .select(
          'id, organization_id, name, client_company, location, event_date, description, status, quote_status, quote_sent_at, quote_accepted_at, quote_accepted_by_name, currency, exchange_rate, payment_terms, tax_regime'
        )
        .eq('quote_token', token)
        .is('deleted_at', null)
        .maybeSingle();
      eventData = retryEvent.data as Partial<Event> | null;
      eventErr = retryEvent.error;
    }

    if (eventErr) {
      throw eventErr;
    }

    if (!eventData) {
      return NextResponse.json(
        { error: 'Esta cotización no existe, fue archivada o su enlace expiró.' },
        { status: 404 }
      );
    }

    const event = eventData as Partial<Event>;

    if (event.quote_status === 'draft') {
      return NextResponse.json(
        { error: 'Esta cotización aún es un borrador interno y no está publicada.' },
        { status: 404 }
      );
    }

    const expiresAtRaw = (event.quote_metadata as any)?.quote_expires_at;
    if (
      expiresAtRaw &&
      event.quote_status !== 'accepted' &&
      !Number.isNaN(new Date(expiresAtRaw).getTime()) &&
      new Date(expiresAtRaw).getTime() < Date.now()
    ) {
      return NextResponse.json(
        { error: 'Esta cotización ha vencido. Solicita una versión actualizada al emisor.' },
        { status: 410 }
      );
    }

    const [orgRes, itemsRes, { plans, addons }] = await Promise.all([
      (async () => {
        const primary = await admin
          .from('organizations')
          .select(
            'id, name, slug, legal_name, rut, subtitle, location, contact_email, contact_phone, logo_url, bank_info, is_demo, is_exempt, subscription_tier, subscription_status, selected_modules, current_period_end, industry_type, theme_preset, operation_mode, hide_figura_branding, white_label_footer, secondary_accounts, tax_regime'
          )
          .eq('id', event.organization_id!)
          .single();
        if (primary.error && isMissingSchemaColumnError(primary.error)) {
          return admin
            .from('organizations')
            .select(
              'id, name, slug, legal_name, rut, subtitle, location, contact_email, contact_phone, logo_url, bank_info, is_demo, is_exempt, subscription_tier, subscription_status, selected_modules, current_period_end, industry_type, theme_preset, operation_mode'
            )
            .eq('id', event.organization_id!)
            .single();
        }
        return primary;
      })(),
      admin
        .from('event_items')
        .select(
          'id, servicio, detalle, tipo_evento, cantidad, costo, ganancia, valor_neto, iva, valor_total, tipo_doc_costo, iva_incluido, es_insumo, es_exento, es_exento_compra, is_pass_through, es_reembolsable, currency'
        )
        .eq('event_id', event.id!)
        .eq('approved', true)
        .is('parent_id', null)
        .order('created_at', { ascending: true }),
      fetchPlansAndAddonsServer(),
    ]);

    let itemsData = itemsRes.data as Partial<EventItem>[] | null;
    let itemsErr = itemsRes.error;
    if (itemsErr && isMissingSchemaColumnError(itemsErr)) {
      const retryItems = await admin
        .from('event_items')
        .select(
          'id, servicio, detalle, tipo_evento, cantidad, costo, ganancia, valor_neto, iva, valor_total, tipo_doc_costo, iva_incluido, es_insumo'
        )
        .eq('event_id', event.id!)
        .eq('approved', true)
        .is('parent_id', null)
        .order('created_at', { ascending: true });
      itemsData = retryItems.data as Partial<EventItem>[] | null;
      itemsErr = retryItems.error;
    }
    if (itemsErr) {
      console.error('Error querying public quote event_items:', itemsErr);
      throw itemsErr;
    }

    const rawOrg = orgRes.data as Organization | null;
    const org = hydrateOrganizationSaas(rawOrg);
    const entitlements = org ? resolveOrgEntitlements(org, plans, addons) : null;
    const caps = entitlements
      ? brandingCapabilities(entitlements)
      : { bankInfo: false, logo: false, whiteLabel: false, customLegalFooter: false, multipleBankAccounts: false };

    const allowLogo = canRenderOrgLogo(entitlements, 'portal');
    const includeBankAndBilling = Boolean(event.include_company_bank_details);

    const rawBank = (org?.bank_info || {}) as Record<string, unknown>;
    const publicBankInfo =
      caps.bankInfo && includeBankAndBilling
        ? {
            banco: typeof rawBank.banco === 'string' ? rawBank.banco : '',
            tipo_cuenta: typeof rawBank.tipo_cuenta === 'string' ? rawBank.tipo_cuenta : '',
            numero_cuenta: typeof rawBank.numero_cuenta === 'string' ? rawBank.numero_cuenta : '',
            titular: typeof rawBank.titular === 'string' ? rawBank.titular : '',
            rut: typeof rawBank.rut === 'string' ? rawBank.rut : '',
            email: typeof rawBank.email === 'string' ? rawBank.email : '',
          }
        : null;

    const secondaryAccounts =
      caps.multipleBankAccounts &&
      includeBankAndBilling &&
      Array.isArray(org?.secondary_accounts)
        ? org.secondary_accounts
        : [];

    const eventTaxRegime = (event.tax_regime || org?.tax_regime || 'afecto_iva') as TaxRegime;

    // Proyección estrictamente pública: NUNCA expone costo, ganancia, margen, abonos ni gastos reales
    const publicItems = ((itemsData as Partial<EventItem>[] | null) || [])
      .filter(
        (i) =>
          i.tipo_evento !== 'ABONO_CLIENTE' &&
          i.tipo_evento !== 'GASTO_REAL' &&
          i.servicio !== 'ABONO_CLIENTE' &&
          i.servicio !== 'GASTO_REAL' &&
          !i.es_insumo
      )
      .map((i) => {
        const hasBreakdown =
          (i.costo !== null && i.costo !== undefined) ||
          (i.ganancia !== null && i.ganancia !== undefined);
        const normalizedItem = hasBreakdown
          ? i
          : i.es_reembolsable || i.is_pass_through
          ? {
              ...i,
              costo: Number(i.valor_neto || 0),
              ganancia: 0,
              tipo_doc_costo: 'exento' as const,
            }
          : {
              ...i,
              costo: 0,
              ganancia: Number(i.valor_neto || 0),
            };
        const fin = computeItemFinancials(normalizedItem, { taxRegime: eventTaxRegime });
        return {
          id: i.id,
          servicio: i.servicio,
          detalle: i.detalle || null,
          tipo_evento: i.tipo_evento || null,
          cantidad: fin.cantidad,
          valor_neto_unitario: fin.ventaNetaUnit,
          iva_unitario: fin.ivaDebitoUnit,
          valor_total_unitario: fin.ventaTotalUnit,
          valor_neto_subtotal: fin.ventaNeta,
          iva_subtotal: fin.ivaDebito,
          valor_total_subtotal: fin.ventaTotal,
          iva_incluido: !fin.isExemptSale,
        };
      });

    const totalNeto = publicItems.reduce((sum, i) => sum + i.valor_neto_subtotal, 0);
    const totalIva = publicItems.reduce((sum, i) => sum + i.iva_subtotal, 0);
    const totalVenta = publicItems.reduce((sum, i) => sum + i.valor_total_subtotal, 0);
    const parsedTerms = parsePaymentTerms(event.payment_terms);
    const depositPct = parsedTerms.depositPct;
    const suggestedDepositClp =
      depositPct > 0 ? Math.round(totalVenta * depositPct) : 0;

    const rawQuoteMeta =
      event.quote_metadata && typeof event.quote_metadata === 'object'
        ? (event.quote_metadata as Record<string, unknown>)
        : {};
    const ALLOWED_META_KEYS = new Set([
      'greeting',
      'title',
      'subtitle',
      'intro',
      'technical_sections',
      'conditions',
      'closing_signature',
      'validity_days',
      'quote_expires_at',
      'pricing_mode',
      'deposit_pct',
    ]);
    const sanitizedQuoteMeta = Object.fromEntries(
      Object.entries(rawQuoteMeta).filter(([k]) => ALLOWED_META_KEYS.has(k))
    );

    return NextResponse.json({
      event: {
        id: event.id,
        name: event.name,
        client_company: event.client_company,
        location: event.location,
        event_date: event.event_date,
        description: event.description,
        status: event.status,
        quote_status: event.quote_status || 'sent',
        quote_sent_at: event.quote_sent_at || null,
        quote_accepted_at: event.quote_accepted_at || null,
        quote_accepted_by_name: event.quote_accepted_by_name || null,
        currency: event.currency || 'CLP',
        exchange_rate: Number(event.exchange_rate || 1),
        payment_terms: event.payment_terms || null,
        tax_regime: eventTaxRegime,
        include_company_bank_details: includeBankAndBilling,
        quote_metadata:
          Object.keys(sanitizedQuoteMeta).length > 0 ? sanitizedQuoteMeta : null,
      },
      organization: org
        ? {
            name: org.name,
            legal_name: includeBankAndBilling ? org.legal_name : null,
            rut: includeBankAndBilling ? org.rut : null,
            subtitle: org.subtitle,
            location: org.location,
            contact_email: org.contact_email,
            contact_phone: org.contact_phone,
            logo_url: allowLogo ? org.logo_url || null : null,
            bank_info: publicBankInfo,
            secondary_accounts: secondaryAccounts,
            white_label_footer: caps.customLegalFooter ? org.white_label_footer || null : null,
            hide_figura_branding: caps.whiteLabel && Boolean(org.hide_figura_branding ?? true),
          }
        : null,
      branding: {
        bankInfo: caps.bankInfo && includeBankAndBilling,
        logo: allowLogo,
        whiteLabel: caps.whiteLabel,
        customLegalFooter: caps.customLegalFooter,
        multipleBankAccounts: caps.multipleBankAccounts && includeBankAndBilling,
      },
      items: publicItems,
      totals: {
        valorNeto: totalNeto,
        iva: totalIva,
        valorTotal: totalVenta,
        suggestedDepositClp,
      },
      khipuAvailable: false,
    });
  } catch (err: any) {
    console.error('Error GET /api/quotes/public/[token]:', err);
    return NextResponse.json(
      { error: 'No se pudo cargar la cotización pública.' },
      { status: 500 }
    );
  }
}

/**
 * Radar Comercial: registra apertura real en navegador del cliente (evita falsos positivos
 * de bots de previsualización de WhatsApp/correo sobre GET).
 */
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    if (!token || token.length < 6 || token.length > 100 || token.startsWith('demo-')) {
      return NextResponse.json({ ok: true });
    }
    if (req.nextUrl.searchParams.get('preview') === '1') {
      return NextResponse.json({ ok: true, preview: true });
    }

    const clientIp = extractClientIp(req.headers);
    const allowed = await checkDistributedRateLimit(`quote_view:${clientIp}:${token}`, 10, 60);
    if (!allowed) {
      return NextResponse.json({ ok: true, throttled: true });
    }

    const admin = createAdminClient();
    if (typeof (admin as any).rpc === 'function') {
      try {
        const { data: rpcViews, error: rpcErr } = await (admin as any).rpc(
          'increment_public_quote_view_rpc',
          { p_quote_token: token }
        );
        if (!rpcErr && typeof rpcViews === 'number') {
          return NextResponse.json({ ok: true, viewsCount: rpcViews });
        }
      } catch {
        // Fallback al camino SELECT+UPDATE si la RPC aún no está migrada
      }
    }

    const { data: ev } = await admin
      .from('events')
      .select('id, quote_status, quote_metadata')
      .eq('quote_token', token)
      .is('deleted_at', null)
      .maybeSingle();

    if (ev && (ev as any).id && (ev as any).quote_status !== 'draft') {
      const prevMeta =
        (ev as any).quote_metadata && typeof (ev as any).quote_metadata === 'object'
          ? { ...((ev as any).quote_metadata as Record<string, unknown>) }
          : {};
      const nextViews = Math.min(999, (Number(prevMeta.views_count) || 0) + 1);
      const nextMetadata = {
        ...prevMeta,
        views_count: nextViews,
        last_viewed_at: new Date().toISOString(),
      };
      await (admin.from('events') as any)
        .update({ quote_metadata: nextMetadata })
        .eq('id', (ev as any).id);
      return NextResponse.json({ ok: true, viewsCount: nextViews });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}

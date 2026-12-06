import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { FIGURA_HQ_ORG_SLUG, SUPER_ADMIN_EMAIL } from '@/lib/constants';
import { getDailyFxRates } from '@/lib/fx-rates';
import { isKhipuConfigured, isKhipuWebhookConfigured } from '@/lib/khipu';
import { isResendConfigured } from '@/lib/autonomous-mailer';
import { hydrateOrganizationSaas } from '@/lib/saas-storage';
import { authorizeActiveSuperAdmin, getSaasHqState } from '@/lib/saas-hq-storage';
import {
  computeChronologicalF29Ledger,
  getPreviousPeriodYm,
  getSantiagoPeriodYm,
} from '@/lib/saas-finance-engine';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const ctx = await authorizeActiveSuperAdmin(req);
    if (!ctx) {
      return NextResponse.json(
        { error: 'Acceso restringido al Super Administrador de FIGURA.' },
        { status: 403 }
      );
    }

    const admin = createAdminClient();
    const [hqState, fx, paymentsRes, orgsRes, profilesRes] = await Promise.all([
      getSaasHqState(),
      getDailyFxRates(),
      admin
        .from('billing_payments')
        .select('id, organization_id, tier, amount_clp, status, paid_at, created_at')
        .order('created_at', { ascending: false }),
      admin.from('organizations').select('*').order('created_at', { ascending: true }),
      admin.from('profiles').select('id, organization_id, status'),
    ]);

    const currentPeriodYm = getSantiagoPeriodYm(new Date());
    const prevPeriodYm = getPreviousPeriodYm(currentPeriodYm);
    const allPeriodsSet = new Set<string>([prevPeriodYm, currentPeriodYm]);
    hqState.expenses.forEach((e) => allPeriodsSet.add(e.period_ym));
    (paymentsRes.data || []).forEach((p: any) => {
      if (p.status === 'paid') {
        allPeriodsSet.add(getSantiagoPeriodYm(p.paid_at || p.created_at));
      }
    });

    const f29Ledger = computeChronologicalF29Ledger({
      periodYms: Array.from(allPeriodsSet).sort(),
      revenues: (paymentsRes.data || []) as any[],
      expenses: hqState.expenses,
      taxPeriodsMeta: hqState.taxPeriods,
      dteQueue: hqState.dteQueue,
    });

    const currentF29 =
      f29Ledger.find((p) => p.periodYm === currentPeriodYm) || f29Ledger[f29Ledger.length - 1];
    const previousF29 = f29Ledger.find((p) => p.periodYm === prevPeriodYm) || null;

    const orgList = (orgsRes.data || []).map((o: any) => hydrateOrganizationSaas(o)!);
    const profiles = profilesRes.data || [];

    const aiByOrgMap = new Map<
      string,
      { calls: number; promptTokens: number; outputTokens: number; costUsd: number; costClp: number }
    >();
    for (const row of hqState.aiUsage) {
      const key = row.organization_id || 'demo_or_system';
      const cur = aiByOrgMap.get(key) || {
        calls: 0,
        promptTokens: 0,
        outputTokens: 0,
        costUsd: 0,
        costClp: 0,
      };
      cur.calls += row.calls_count || 0;
      cur.promptTokens += row.prompt_tokens || 0;
      cur.outputTokens += row.output_tokens || 0;
      cur.costUsd = Number((cur.costUsd + Number(row.estimated_cost_usd || 0)).toFixed(6));
      cur.costClp += Math.round(row.estimated_cost_clp || 0);
      aiByOrgMap.set(key, cur);
    }

    const tenantsSummary = orgList.map((org) => {
      const ai = aiByOrgMap.get(org.id) || {
        calls: 0,
        promptTokens: 0,
        outputTokens: 0,
        costUsd: 0,
        costClp: 0,
      };
      const usersCount = profiles.filter((p: any) => p.organization_id === org.id).length;
      return {
        id: org.id,
        name: org.name,
        slug: org.slug,
        is_demo: org.is_demo,
        is_exempt: Boolean(org.is_exempt),
        is_active: org.is_active,
        subscription_tier: org.subscription_tier || 'free',
        subscription_status: org.subscription_status || 'active',
        current_period_end: org.current_period_end || null,
        users_count: usersCount,
        ai_calls: ai.calls,
        ai_cost_usd: ai.costUsd,
        ai_cost_clp: ai.costClp,
      };
    });

    const paidClientsCount = tenantsSummary.filter(
      (t) => !t.is_demo && !t.is_exempt && t.subscription_tier !== 'free' && t.subscription_status === 'active'
    ).length;

    const totalAiCostUsd = hqState.aiUsage.reduce(
      (acc, r) => acc + Number(r.estimated_cost_usd || 0),
      0
    );
    const totalAiCalls = hqState.aiUsage.reduce((acc, r) => acc + Number(r.calls_count || 0), 0);

    const readiness = {
      supabase: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY),
      gemini: Boolean(process.env.GEMINI_API_KEY?.trim()),
      khipuApi: isKhipuConfigured(),
      khipuWebhook: isKhipuWebhookConfigured(),
      cronSecret: Boolean(process.env.CRON_SECRET?.trim()),
      resendAlerts: isResendConfigured(),
      resendWebhook: Boolean(process.env.RESEND_WEBHOOK_SECRET?.trim()),
      inboundInvoiceWebhook: Boolean(process.env.INBOUND_INVOICE_SECRET?.trim()),
      dteApiWebhook: Boolean(
        process.env.DTE_WEBHOOK_URL?.trim() ||
          process.env.SIMPLEAPI_API_KEY?.trim() ||
          process.env.HAULMER_API_KEY?.trim()
      ),
      usingDatabaseTables: hqState.usingDatabaseTables,
    };

    const hqOrg = orgList.find((o) => o.slug === FIGURA_HQ_ORG_SLUG) || null;

    return NextResponse.json({
      currentPeriodYm,
      prevPeriodYm,
      fx,
      currentF29,
      previousF29,
      f29Ledger,
      vendors: hqState.vendors,
      expenses: hqState.expenses,
      aiUsage: hqState.aiUsage.slice(0, 100),
      dteQueue: hqState.dteQueue,
      automationLogs: hqState.automationLogs.slice(0, 40),
      tenantsSummary,
      hqOrganization: hqOrg
        ? {
            id: hqOrg.id,
            name: hqOrg.name,
            legal_name: hqOrg.legal_name || hqOrg.name,
            rut: hqOrg.rut || null,
            contact_email: hqOrg.contact_email || SUPER_ADMIN_EMAIL,
          }
        : null,
      stats: {
        paidClientsCount,
        totalTenants: tenantsSummary.filter((t) => !t.is_demo && t.slug !== FIGURA_HQ_ORG_SLUG).length,
        totalAiCalls,
        totalAiCostUsd: Number(totalAiCostUsd.toFixed(4)),
        totalAiCostClp: Math.round(totalAiCostUsd * fx.usdClp),
      },
      readiness,
    });
  } catch (err: any) {
    console.error('Error GET /api/admin/saas-hq/overview:', err);
    return NextResponse.json(
      { error: err.message || 'No se pudo cargar el Centro de Comando FIGURA HQ.' },
      { status: 500 }
    );
  }
}

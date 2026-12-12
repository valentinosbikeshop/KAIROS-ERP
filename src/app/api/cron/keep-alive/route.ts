import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { createAdminClient } from '@/lib/supabase/admin';
import { cleanupStaleDemoData } from '@/lib/demo-seed';
import { getDailyFxRates } from '@/lib/fx-rates';
import { diffSantiagoDays, getSantiagoDateParts, getSantiagoDateString } from '@/lib/santiago-date';
import {
  computeChronologicalF29Ledger,
  getPreviousPeriodYm,
  getSantiagoPeriodYm,
} from '@/lib/saas-finance-engine';
import {
  accrueDueRecurringVendorsForMonth,
  appendAutomationLog,
  getSaasHqState,
  upsertTaxPeriodMeta,
} from '@/lib/saas-hq-storage';
import {
  processEmailOutboxRetries,
  sendF29ReminderEmail,
  sendTenantRenewalReminderEmail,
} from '@/lib/autonomous-mailer';
import { processDteRetryQueue } from '@/lib/dte-retry-queue';
import { hydrateOrganizationSaas } from '@/lib/saas-storage';
import { DEFAULT_PLANS } from '@/lib/entitlements';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req: Request) {
  try {
    const expected = process.env.CRON_SECRET?.trim();
    if (!expected && process.env.NODE_ENV !== 'test') {
      return NextResponse.json({ error: 'CRON_SECRET no configurado' }, { status: 500 });
    }
    if (expected) {
      const authHeader = req.headers.get('authorization') || '';
      const expectedHeader = `Bearer ${expected}`;
      const a = Buffer.from(authHeader);
      const b = Buffer.from(expectedHeader);
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
      }
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseKey) {
      return NextResponse.json(
        { error: 'Variables de Supabase no configuradas' },
        { status: 500 }
      );
    }

    const supabase = createClient(supabaseUrl, supabaseKey);

    // Consulta ligera a la base de datos pública para registrar actividad y prevenir la pausa automática
    const { data, error } = await supabase
      .from('subscription_plans')
      .select('id')
      .limit(1);

    if (error) {
      console.error('Error en keep-alive Supabase ping:', error);
      return NextResponse.json({ status: 'error', message: 'Error de conexión con base de datos.' }, { status: 500 });
    }

    // Limpieza automática de datos de prueba antiguos (>24h) + Orquestación Autónoma FIGURA HQ
    let demoCleaned = false;
    let expiredSubscriptionsMarked = 0;
    let accruedVendorsCount = 0;
    let f29ReminderSent = false;
    let renewalRemindersSent = 0;
    let emailRetriesProcessed = { processed: 0, sent: 0, failed: 0, suppressed: 0 };
    let dteRetry = {
      processed: 0,
      emitted: 0,
      stillFailing: 0,
      promotedReceipts: 0,
      lowFolioAlerts: 0,
      criticalAlerts: 0,
    };
    if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
      try {
        const admin = createAdminClient();
        const res = await cleanupStaleDemoData(admin);
        demoCleaned = res.cleaned;

        // Soft-Lock automático de suscripciones vencidas (NUNCA borra datos, solo marca past_due)
        const { data: expiredOrgs } = await admin
          .from('organizations')
          .select('id')
          .eq('is_exempt', false)
          .eq('is_demo', false)
          .neq('subscription_tier', 'free')
          .eq('subscription_status', 'active')
          .lt('current_period_end', new Date().toISOString());

        if (expiredOrgs && expiredOrgs.length > 0) {
          const ids = expiredOrgs.map((o: any) => o.id);
          await admin
            .from('organizations')
            .update({ subscription_status: 'past_due' } as any)
            .in('id', ids);
          expiredSubscriptionsMarked = ids.length;
        }

        // Orquestación Autónoma FIGURA HQ: devengo OPEX, alertas F29 (12/18/20) y cobranza D-5/D-1
        const now = new Date();
        const santiagoParts = getSantiagoDateParts(now);
        const santiagoToday = getSantiagoDateString(now);
        const currentPeriodYm = getSantiagoPeriodYm(now);
        const prevPeriodYm = getPreviousPeriodYm(currentPeriodYm);
        const fx = await getDailyFxRates();

        accruedVendorsCount = await accrueDueRecurringVendorsForMonth(
          currentPeriodYm,
          santiagoParts.day,
          fx.usdClp
        );

        if ([12, 18, 20].includes(santiagoParts.day)) {
          const [hqState, paymentsRes] = await Promise.all([
            getSaasHqState(),
            admin.from('billing_payments').select('id, organization_id, amount_clp, paid_at, created_at, status'),
          ]);
          const prevMeta = hqState.taxPeriods.find((t) => t.period_ym === prevPeriodYm);
          const alreadySentToday =
            prevMeta?.last_reminder_sent_at &&
            getSantiagoDateString(prevMeta.last_reminder_sent_at) === santiagoToday;

          if (prevMeta?.status !== 'paid' && !alreadySentToday) {
            const periods = Array.from(
              new Set([
                prevPeriodYm,
                currentPeriodYm,
                ...hqState.expenses.map((e) => e.period_ym),
              ])
            ).sort();
            const f29Ledger = computeChronologicalF29Ledger({
              periodYms: periods,
              revenues: (paymentsRes.data || []) as any[],
              expenses: hqState.expenses,
              taxPeriodsMeta: hqState.taxPeriods,
              dteQueue: hqState.dteQueue,
            });
            const prevSummary = f29Ledger.find((p) => p.periodYm === prevPeriodYm);
            if (prevSummary) {
              await sendF29ReminderEmail(prevSummary, santiagoParts.day);
              await upsertTaxPeriodMeta(prevPeriodYm, {
                last_reminder_sent_at: now.toISOString(),
              });
              f29ReminderSent = true;
            }
          }
        }

        // Recordatorios de renovación D-5 y D-1 para clientes pagados activos (con deduplicación diaria)
        const { data: activePaidOrgs } = await admin
          .from('organizations')
          .select('id, name, slug, contact_email, subscription_tier, subscription_status, current_period_end, bank_info')
          .eq('is_exempt', false)
          .eq('is_demo', false)
          .neq('subscription_tier', 'free')
          .eq('subscription_status', 'active');

        const siteUrl =
          process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, '') || 'https://figura.cl';
        for (const rawOrg of activePaidOrgs || []) {
          const org = hydrateOrganizationSaas(rawOrg as any);
          if (!org || org.subscription_status !== 'active' || org.subscription_tier === 'free') continue;
          if (!org.current_period_end || !org.contact_email) continue;
          const lastRenewalSentAt = (rawOrg as any)?.bank_info?.__saas_config?.last_renewal_reminder_date;
          if (lastRenewalSentAt === santiagoToday) continue;

          const daysLeft = diffSantiagoDays(org.current_period_end, now);
          if (daysLeft === 5 || daysLeft === 1) {
            const tierName =
              DEFAULT_PLANS.find((p) => p.id === org.subscription_tier)?.name ||
              String(org.subscription_tier);
            await sendTenantRenewalReminderEmail({
              to: org.contact_email,
              orgName: org.name,
              tierName,
              daysRemaining: daysLeft,
              siteUrl,
            });
            const prevBank = ((rawOrg as any)?.bank_info || {}) as Record<string, unknown>;
            const prevSaas = (prevBank.__saas_config || {}) as Record<string, unknown>;
            await admin
              .from('organizations')
              .update({
                bank_info: {
                  ...prevBank,
                  __saas_config: {
                    ...prevSaas,
                    last_renewal_reminder_date: santiagoToday,
                  },
                },
              } as any)
              .eq('id', org.id);
            renewalRemindersSent += 1;
          }
        }

        dteRetry = await processDteRetryQueue(admin, now);
        emailRetriesProcessed = await processEmailOutboxRetries(admin);

        await appendAutomationLog({
          job_type: 'daily_cron_heartbeat',
          status: 'sent',
          summary: `Cron diario OK: devengos=${accruedVendorsCount}, softLocks=${expiredSubscriptionsMarked}, f29Alert=${f29ReminderSent}, cobranza=${renewalRemindersSent}, dte=${dteRetry.emitted}/${dteRetry.processed}, emailRetries=${emailRetriesProcessed.sent}/${emailRetriesProcessed.processed}`,
        });
      } catch (cleanupErr) {
        console.error('Error en mantenimiento automático cron:', cleanupErr);
        return NextResponse.json(
          { status: 'error', message: 'Error ejecutando mantenimiento programado.' },
          { status: 500 }
        );
      }
    }

    return NextResponse.json({
      status: 'active',
      timestamp: new Date().toISOString(),
      recordFound: !!data && data.length > 0,
      demoCleaned,
      expiredSubscriptionsMarked,
      accruedVendorsCount,
      f29ReminderSent,
      renewalRemindersSent,
      dteRetry,
      emailRetriesProcessed,
      message: 'Supabase mantenido activo y automatización FIGURA HQ ejecutada.',
    });
  } catch (err: any) {
    console.error('Excepción en keep-alive:', err);
    return NextResponse.json({ status: 'error', message: 'Error interno en tarea programada.' }, { status: 500 });
  }
}

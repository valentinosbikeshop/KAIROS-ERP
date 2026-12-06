import { sendCustomerInvoiceEmail, sendFounderCriticalAlertEmail } from '@/lib/autonomous-mailer';
import { getSantiagoDateString } from '@/lib/santiago-date';
import type { SaasDteQueueItem } from '@/lib/saas-finance-engine';
import {
  BILLING_DOCUMENTS_BUCKET,
  emitOrGenerateBillingDocument,
  isSiiEmissionReady,
  resolveDteProvider,
  sanitizeProviderError,
} from '@/lib/sii-dte-provider';
import { createAdminClient } from '@/lib/supabase/admin';

export const DTE_MAX_RETRIES = 3;
export const DTE_LOW_FOLIO_THRESHOLD = 15;
const DTE_BATCH_LIMIT = 10;
const DTE_STUCK_PROCESSING_MS = 10 * 60 * 1000;

export interface DteRetryQueueResult {
  processed: number;
  emitted: number;
  stillFailing: number;
  permanentFailures: number;
  promotedReceipts: number;
  lowFolioAlerts: number;
  criticalAlerts: number;
  skippedReason?: string;
}

/**
 * Calcula `next_retry_at` con backoff exponencial:
 * intento 1 -> +15 min, intento 2 -> +60 min (1h), intento 3 -> +240 min (4h).
 */
export function computeDteBackoffNextRetryAt(
  retryAttempt: number,
  now: Date = new Date()
): string {
  const safeAttempt = Math.max(1, Math.min(DTE_MAX_RETRIES, Math.round(retryAttempt)));
  const delayMinutes = 15 * Math.pow(4, safeAttempt - 1);
  return new Date(now.getTime() + delayMinutes * 60 * 1000).toISOString();
}

function isMissingTableError(error: any): boolean {
  if (!error) return false;
  const code = String(error.code || '');
  const msg = String(error.message || '').toLowerCase();
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    msg.includes('does not exist') ||
    msg.includes('schema cache')
  );
}

async function wasFounderAlertSentToday(
  admin: ReturnType<typeof createAdminClient>,
  alertKey: string,
  santiagoToday: string
): Promise<boolean> {
  try {
    const { data, error } = await (admin as any)
      .from('saas_automation_logs')
      .select('id, created_at')
      .eq('job_type', `founder_alert_${alertKey}`)
      .eq('status', 'sent')
      .order('created_at', { ascending: false })
      .limit(1);

    if (error || !Array.isArray(data) || data.length === 0) return false;
    return getSantiagoDateString(data[0].created_at) === santiagoToday;
  } catch {
    return false;
  }
}

async function checkLowCafFolios(
  admin: ReturnType<typeof createAdminClient>,
  now: Date
): Promise<{ lowFolioAlerts: number; criticalAlerts: number }> {
  let lowFolioAlerts = 0;
  let criticalAlerts = 0;
  const santiagoToday = getSantiagoDateString(now);
  const lowByType = new Map<number, { remaining: number; source: string; details: Record<string, unknown> }>();

  try {
    const { data: cafRows, error } = await (admin as any)
      .from('saas_dte_caf')
      .select('id, dte_type, folio_from, folio_to, folio_next, expires_at, provider');

    if (!error && Array.isArray(cafRows)) {
      for (const caf of cafRows) {
        const dteType = Number(caf.dte_type);
        const remaining = Math.max(0, Number(caf.folio_to) - Number(caf.folio_next) + 1);
        if (remaining < DTE_LOW_FOLIO_THRESHOLD) {
          const prev = lowByType.get(dteType);
          if (!prev || remaining < prev.remaining) {
            lowByType.set(dteType, {
              remaining,
              source: caf.provider || 'saas_dte_caf',
              details: {
                dteType,
                remaining,
                folioFrom: caf.folio_from,
                folioTo: caf.folio_to,
                folioNext: caf.folio_next,
                expiresAt: caf.expires_at ?? null,
                threshold: DTE_LOW_FOLIO_THRESHOLD,
              },
            });
          }
        }
      }
    }
  } catch {
    // Tabla aún no migrada o inaccesible
  }

  if (isSiiEmissionReady()) {
    const provider = resolveDteProvider();
    if (typeof provider.getFoliosRemaining === 'function') {
      for (const dteType of [33, 39] as const) {
        const remaining = await provider.getFoliosRemaining(dteType).catch(() => null);
        if (typeof remaining === 'number' && remaining < DTE_LOW_FOLIO_THRESHOLD) {
          const prev = lowByType.get(dteType);
          if (!prev || remaining < prev.remaining) {
            lowByType.set(dteType, {
              remaining,
              source: provider.id,
              details: {
                dteType,
                remaining,
                provider: provider.id,
                threshold: DTE_LOW_FOLIO_THRESHOLD,
              },
            });
          }
        }
      }
    }
  }

  for (const [dteType, info] of lowByType.entries()) {
    const alertKey = `caf_low_dte_${dteType}`;
    const alreadySent = await wasFounderAlertSentToday(admin, alertKey, santiagoToday);
    if (alreadySent) continue;

    const mailRes = await sendFounderCriticalAlertEmail({
      alertKey,
      title: `Folios CAF bajos para DTE ${dteType} (${info.remaining} disponibles)`,
      summary: `El inventario de folios CAF para DTE ${dteType} cayó bajo el umbral operativo (${info.remaining} < ${DTE_LOW_FOLIO_THRESHOLD}) en ${info.source}. Cargue un nuevo CAF en SII / proveedor para evitar interrupción de facturación.`,
      details: info.details,
    });
    if (mailRes.status === 'sent' || mailRes.status === 'simulated') {
      lowFolioAlerts += 1;
      criticalAlerts += 1;
    }
  }

  return { lowFolioAlerts, criticalAlerts };
}

/**
 * Cola autónoma 100% Cloud ejecutada desde `/api/cron/keep-alive`:
 * 1) Promueve `receipt_only` cuando SpA + API SII quedan habilitadas.
 * 2) Rescata ítems `'processing'` colgados (> 10 min) y ejecuta claim atómico.
 * 3) Reintenta DTEs de venta (`direction = 'sale'`) con backoff exponencial (15m / 1h / 4h, máx. 3 intentos).
 * 4) Alerta al fundador ante agotamiento de reintentos, caída consecutiva de proveedor o CAF < 15.
 */
export async function processDteRetryQueue(
  adminClient?: ReturnType<typeof createAdminClient>,
  now: Date = new Date()
): Promise<DteRetryQueueResult> {
  const stats: DteRetryQueueResult = {
    processed: 0,
    emitted: 0,
    stillFailing: 0,
    permanentFailures: 0,
    promotedReceipts: 0,
    lowFolioAlerts: 0,
    criticalAlerts: 0,
  };

  let admin: ReturnType<typeof createAdminClient>;
  try {
    admin = adminClient || createAdminClient();
  } catch {
    return { ...stats, skippedReason: 'admin_client_unavailable' };
  }

  const nowIso = now.toISOString();
  const siiReady = isSiiEmissionReady();

  try {
    // 1. Si ya está constituida la SpA + API SII configurada, promover comprobantes provisionales
    if (siiReady) {
      const { data: receiptRows, error: receiptErr } = await (admin as any)
        .from('saas_dte_queue')
        .select('id')
        .eq('direction', 'sale')
        .eq('status', 'receipt_only')
        .order('created_at', { ascending: true })
        .limit(DTE_BATCH_LIMIT);

      if (receiptErr && isMissingTableError(receiptErr)) {
        return { ...stats, skippedReason: 'dte_table_unavailable' };
      }

      if (Array.isArray(receiptRows) && receiptRows.length > 0) {
        for (const r of receiptRows) {
          const { data: promoted } = await (admin as any)
            .from('saas_dte_queue')
            .update({
              status: 'pending_sii',
              next_retry_at: nowIso,
              updated_at: nowIso,
            })
            .eq('id', r.id)
            .eq('status', 'receipt_only')
            .select('id')
            .maybeSingle();
          if (promoted) stats.promotedReceipts += 1;
        }
      }
    }

    // 2. Rescatar filas colgadas en 'processing' > 10 minutos
    const staleCutoffIso = new Date(now.getTime() - DTE_STUCK_PROCESSING_MS).toISOString();
    await (admin as any)
      .from('saas_dte_queue')
      .update({
        status: 'failed_retryable',
        next_retry_at: nowIso,
        last_error: 'Rescatado tras timeout de worker anterior (>10m).',
        updated_at: nowIso,
      })
      .eq('direction', 'sale')
      .eq('status', 'processing')
      .lt('updated_at', staleCutoffIso);

    // 3. Seleccionar DTEs de venta pendientes o reintentables vencidos
    const { data: candidates, error: candErr } = await (admin as any)
      .from('saas_dte_queue')
      .select('*')
      .eq('direction', 'sale')
      .in('status', ['pending_sii', 'failed_retryable'])
      .lt('retry_count', DTE_MAX_RETRIES)
      .or(`next_retry_at.is.null,next_retry_at.lte.${nowIso}`)
      .order('created_at', { ascending: true })
      .limit(DTE_BATCH_LIMIT);

    if (candErr) {
      if (isMissingTableError(candErr)) {
        return { ...stats, skippedReason: 'dte_table_unavailable' };
      }
      return { ...stats, skippedReason: sanitizeProviderError(candErr) };
    }

    let consecutiveRetryableFailures = 0;

    for (const candidate of (candidates || []) as SaasDteQueueItem[]) {
      // Claim atómico anti-TOCTOU
      const { data: claimed, error: claimErr } = await (admin as any)
        .from('saas_dte_queue')
        .update({ status: 'processing', updated_at: nowIso })
        .eq('id', candidate.id)
        .in('status', ['pending_sii', 'failed_retryable'])
        .select('*')
        .maybeSingle();

      if (claimErr || !claimed) continue;

      const dteItem = claimed as SaasDteQueueItem;
      stats.processed += 1;

      const emitResult = await emitOrGenerateBillingDocument(dteItem, { admin });

      if (emitResult.status === 'emitted') {
        consecutiveRetryableFailures = 0;
        const emittedAt = new Date().toISOString();
        await (admin as any)
          .from('saas_dte_queue')
          .update({
            status: 'emitted',
            sii_folio: emitResult.siiFolio || null,
            emitted_at: emittedAt,
            provider: emitResult.provider,
            provider_ref: emitResult.providerRef || null,
            pdf_storage_path: emitResult.pdfStoragePath || dteItem.pdf_storage_path || null,
            last_error: null,
            next_retry_at: null,
            updated_at: emittedAt,
          })
          .eq('id', dteItem.id);

        stats.emitted += 1;

        if (dteItem.counterparty_email && dteItem.counterparty_email.includes('@')) {
          try {
            const docLabel =
              dteItem.dte_type === 33
                ? 'Factura Electrónica (DTE 33)'
                : 'Boleta Electrónica (DTE 39)';
            await sendCustomerInvoiceEmail({
              to: dteItem.counterparty_email,
              orgName: dteItem.counterparty_name,
              rut: dteItem.counterparty_rut,
              documentLabel: docLabel,
              folio: emitResult.siiFolio || dteItem.id.slice(0, 8).toUpperCase(),
              periodYm: dteItem.period_ym,
              netoClp: dteItem.neto_clp,
              ivaClp: dteItem.iva_clp,
              totalClp: dteItem.total_clp,
              pdfBase64: emitResult.pdfBase64,
              pdfBucket: BILLING_DOCUMENTS_BUCKET,
              pdfStoragePath: emitResult.pdfStoragePath || dteItem.pdf_storage_path || null,
              dteId: dteItem.id,
            });
          } catch {
            // No bloquear la cola por falla transitoria de email (ya posee outbox)
          }
        }
        continue;
      }

      if (emitResult.status === 'receipt_only') {
        consecutiveRetryableFailures = 0;
        await (admin as any)
          .from('saas_dte_queue')
          .update({
            status: 'receipt_only',
            provider: emitResult.provider,
            pdf_storage_path: emitResult.pdfStoragePath || dteItem.pdf_storage_path || null,
            next_retry_at: null,
            updated_at: new Date().toISOString(),
          })
          .eq('id', dteItem.id);
        continue;
      }

      const nextRetryCount = Number(dteItem.retry_count || 0) + 1;
      const exhausted =
        emitResult.status === 'failed_permanent' || nextRetryCount >= DTE_MAX_RETRIES;
      const nextRetryAt = exhausted ? null : computeDteBackoffNextRetryAt(nextRetryCount, now);
      const cleanError = sanitizeProviderError(emitResult.error || 'Error emitiendo DTE');

      await (admin as any)
        .from('saas_dte_queue')
        .update({
          status: exhausted ? 'failed_permanent' : 'failed_retryable',
          retry_count: nextRetryCount,
          next_retry_at: nextRetryAt,
          last_error: cleanError,
          provider: emitResult.provider,
          updated_at: new Date().toISOString(),
        })
        .eq('id', dteItem.id);

      if (exhausted) {
        stats.permanentFailures += 1;
        if (!dteItem.alert_sent_at) {
          const mailRes = await sendFounderCriticalAlertEmail({
            alertKey: `dte_failed_permanent_${dteItem.id}`,
            title: `Fallo permanente DTE ${dteItem.dte_type} (${dteItem.counterparty_name})`,
            summary: `El documento DTE ${dteItem.dte_type} por $${Math.round(dteItem.total_clp).toLocaleString('es-CL')} CLP falló definitivamente tras ${nextRetryCount} intento(s).`,
            details: {
              dteId: dteItem.id,
              dteType: dteItem.dte_type,
              organizationId: dteItem.organization_id ?? 'N/A',
              provider: emitResult.provider,
              retryCount: nextRetryCount,
              lastError: cleanError,
            },
          });
          await (admin as any)
            .from('saas_dte_queue')
            .update({ alert_sent_at: new Date().toISOString() })
            .eq('id', dteItem.id);
          if (mailRes.status === 'sent' || mailRes.status === 'simulated') {
            stats.criticalAlerts += 1;
          }
        }
      } else {
        stats.stillFailing += 1;
        consecutiveRetryableFailures += 1;
      }
    }

    if (consecutiveRetryableFailures >= DTE_MAX_RETRIES) {
      const santiagoToday = getSantiagoDateString(now);
      const alreadySent = await wasFounderAlertSentToday(admin, 'dte_provider_down', santiagoToday);
      if (!alreadySent) {
        const mailRes = await sendFounderCriticalAlertEmail({
          alertKey: 'dte_provider_down',
          title: 'Degradación consecutiva en proveedor DTE SII',
          summary: `Se detectaron ${consecutiveRetryableFailures} fallos consecutivos reintentables al emitir DTEs en la cola SII. Verifique disponibilidad de SimpleAPI/Haulmer o credenciales.`,
          details: {
            provider: resolveDteProvider().id,
            consecutiveFailures: consecutiveRetryableFailures,
          },
        });
        if (mailRes.status === 'sent' || mailRes.status === 'simulated') {
          stats.criticalAlerts += 1;
        }
      }
    }

    // 4. Verificación de folios CAF disponibles (< 15)
    const cafStats = await checkLowCafFolios(admin, now);
    stats.lowFolioAlerts += cafStats.lowFolioAlerts;
    stats.criticalAlerts += cafStats.criticalAlerts;

    return stats;
  } catch (err) {
    return {
      ...stats,
      skippedReason: sanitizeProviderError(err),
    };
  }
}

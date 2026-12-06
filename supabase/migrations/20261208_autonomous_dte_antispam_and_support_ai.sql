-- ============================================================================
-- FIGURA ERP — Migración Autónoma Cloud: DTE SII 33/39, Anti-Spam Email & Soporte IA
-- Idempotente, Zero-Trust RLS (AS RESTRICTIVE AAL2) y Storage Privado
-- ============================================================================

-- 1. Perfil Tributario en organizations y snapshot en billing_payments
ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS billing_doc_type TEXT NOT NULL DEFAULT 'dte_39',
  ADD COLUMN IF NOT EXISTS billing_rut TEXT,
  ADD COLUMN IF NOT EXISTS billing_legal_name TEXT,
  ADD COLUMN IF NOT EXISTS billing_giro TEXT,
  ADD COLUMN IF NOT EXISTS billing_address TEXT,
  ADD COLUMN IF NOT EXISTS billing_comuna TEXT,
  ADD COLUMN IF NOT EXISTS billing_email TEXT;

ALTER TABLE public.organizations
  DROP CONSTRAINT IF EXISTS organizations_billing_doc_type_check;
ALTER TABLE public.organizations
  ADD CONSTRAINT organizations_billing_doc_type_check
  CHECK (billing_doc_type IN ('dte_33', 'dte_39'));

ALTER TABLE public.billing_payments
  ADD COLUMN IF NOT EXISTS tax_profile JSONB;

-- 2. Ampliar cola DTE SII con reintentos, PDF privado y estado atomizado
ALTER TABLE public.saas_dte_queue
  DROP CONSTRAINT IF EXISTS saas_dte_queue_status_check;
ALTER TABLE public.saas_dte_queue
  ADD CONSTRAINT saas_dte_queue_status_check
  CHECK (status IN (
    'pending_sii',
    'processing',
    'failed_retryable',
    'failed_permanent',
    'emitted',
    'exempt',
    'receipt_only'
  ));

ALTER TABLE public.saas_dte_queue
  ADD COLUMN IF NOT EXISTS retry_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS next_retry_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_error TEXT,
  ADD COLUMN IF NOT EXISTS provider TEXT,
  ADD COLUMN IF NOT EXISTS provider_ref TEXT,
  ADD COLUMN IF NOT EXISTS counterparty_giro TEXT,
  ADD COLUMN IF NOT EXISTS counterparty_address TEXT,
  ADD COLUMN IF NOT EXISTS counterparty_comuna TEXT,
  ADD COLUMN IF NOT EXISTS counterparty_email TEXT,
  ADD COLUMN IF NOT EXISTS pdf_storage_path TEXT,
  ADD COLUMN IF NOT EXISTS alert_sent_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now();

CREATE UNIQUE INDEX IF NOT EXISTS uq_saas_dte_queue_payment
  ON public.saas_dte_queue (billing_payment_id)
  WHERE billing_payment_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_dte_retry
  ON public.saas_dte_queue (status, next_retry_at);

-- 3. Monitoreo de folios CAF SII
CREATE TABLE IF NOT EXISTS public.saas_dte_caf (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dte_type INTEGER NOT NULL CHECK (dte_type IN (33, 39, 46)),
  folio_from BIGINT NOT NULL,
  folio_to BIGINT NOT NULL,
  folio_next BIGINT NOT NULL,
  expires_at DATE,
  provider TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Supresión de rebotes / quejas (Reputación Anti-Spam)
CREATE TABLE IF NOT EXISTS public.saas_email_suppressions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE CHECK (email = lower(trim(email))),
  reason TEXT NOT NULL CHECK (reason IN ('hard_bounce', 'complaint', 'manual_block')),
  bounce_sub_type TEXT,
  diagnostic TEXT,
  svix_id TEXT,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  suppressed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. Outbox de correos transaccionales en la nube (reintentos sin PC)
CREATE TABLE IF NOT EXISTS public.saas_email_outbox (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_type TEXT NOT NULL,
  recipient TEXT NOT NULL,
  reply_to TEXT,
  subject TEXT NOT NULL,
  html_body TEXT NOT NULL,
  text_body TEXT NOT NULL,
  idempotency_key TEXT NOT NULL UNIQUE,
  entity_ref_id TEXT,
  pdf_bucket TEXT,
  pdf_storage_path TEXT,
  attachment_filename TEXT,
  status TEXT NOT NULL DEFAULT 'retry_pending'
    CHECK (status IN ('retry_pending', 'processing', 'sent', 'failed_permanent', 'suppressed')),
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 3,
  next_retry_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_error TEXT,
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_email_outbox_retry
  ON public.saas_email_outbox (status, next_retry_at);

-- 6. Cuota diaria aislada del Agente IA de Soporte + RPCs atómicas
CREATE TABLE IF NOT EXISTS public.support_ai_daily_usage (
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  usage_date DATE NOT NULL,
  messages_used INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (organization_id, usage_date)
);

CREATE OR REPLACE FUNCTION public.consume_support_quota(p_org UUID, p_limit INTEGER)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_today DATE := (now() AT TIME ZONE 'America/Santiago')::date;
  v_used INTEGER;
BEGIN
  IF p_org IS NULL OR p_limit <= 0 THEN
    RETURN jsonb_build_object('allowed', false, 'used', 0, 'limit', COALESCE(p_limit, 0));
  END IF;

  INSERT INTO public.support_ai_daily_usage (organization_id, usage_date, messages_used)
  VALUES (p_org, v_today, 1)
  ON CONFLICT (organization_id, usage_date)
  DO UPDATE SET messages_used = public.support_ai_daily_usage.messages_used + 1
  WHERE public.support_ai_daily_usage.messages_used < p_limit
  RETURNING messages_used INTO v_used;

  IF v_used IS NULL THEN
    SELECT messages_used INTO v_used
    FROM public.support_ai_daily_usage
    WHERE organization_id = p_org AND usage_date = v_today;

    RETURN jsonb_build_object(
      'allowed', false,
      'used', COALESCE(v_used, p_limit),
      'limit', p_limit
    );
  END IF;

  RETURN jsonb_build_object('allowed', true, 'used', v_used, 'limit', p_limit);
END;
$$;

CREATE OR REPLACE FUNCTION public.refund_support_quota(p_org UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_today DATE := (now() AT TIME ZONE 'America/Santiago')::date;
BEGIN
  IF p_org IS NULL THEN
    RETURN;
  END IF;
  UPDATE public.support_ai_daily_usage
  SET messages_used = GREATEST(0, messages_used - 1)
  WHERE organization_id = p_org AND usage_date = v_today;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_support_quota(UUID, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_support_quota(UUID, INTEGER) TO service_role;

REVOKE ALL ON FUNCTION public.refund_support_quota(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.refund_support_quota(UUID) TO service_role;

-- 7. Eventos de soporte y tickets escalados
CREATE TABLE IF NOT EXISTS public.saas_support_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id UUID,
  session_id TEXT,
  kind TEXT NOT NULL CHECK (kind IN ('user_msg', 'tool_call', 'assistant', 'action', 'khipu_check')),
  tool_name TEXT,
  ok BOOLEAN,
  infra_error BOOLEAN NOT NULL DEFAULT false,
  resolved BOOLEAN,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_support_events_org_session
  ON public.saas_support_events (organization_id, session_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.saas_support_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ref TEXT NOT NULL UNIQUE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  created_by UUID,
  session_id TEXT,
  category TEXT NOT NULL CHECK (category IN ('billing_khipu', 'dte', 'infra', 'auth', 'workspace')),
  severity TEXT NOT NULL CHECK (severity IN ('critical', 'high')),
  subject TEXT NOT NULL,
  diagnostic JSONB NOT NULL DEFAULT '{}'::jsonb,
  dedupe_key TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'ack', 'resolved')),
  alert_status TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_at TIMESTAMPTZ
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_ticket_open
  ON public.saas_support_tickets (organization_id, dedupe_key)
  WHERE status IN ('open', 'ack');

-- 8. Row-Level Security + Políticas AS RESTRICTIVE (AAL2 estricto)
ALTER TABLE public.saas_dte_caf ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saas_email_suppressions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saas_email_outbox ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_ai_daily_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saas_support_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saas_support_tickets ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'saas_dte_caf',
    'saas_email_suppressions',
    'saas_email_outbox',
    'support_ai_daily_usage',
    'saas_support_events',
    'saas_support_tickets'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "mfa_enforce_%s" ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY "mfa_enforce_%s" ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (public.check_mfa_assurance_strict()) WITH CHECK (public.check_mfa_assurance_strict());',
      tbl,
      tbl
    );
  END LOOP;
END $$;

DROP POLICY IF EXISTS "super_admin_only_saas_dte_caf" ON public.saas_dte_caf;
CREATE POLICY "super_admin_only_saas_dte_caf" ON public.saas_dte_caf
  FOR ALL TO authenticated USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "super_admin_only_saas_email_suppressions" ON public.saas_email_suppressions;
CREATE POLICY "super_admin_only_saas_email_suppressions" ON public.saas_email_suppressions
  FOR ALL TO authenticated USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "super_admin_only_saas_email_outbox" ON public.saas_email_outbox;
CREATE POLICY "super_admin_only_saas_email_outbox" ON public.saas_email_outbox
  FOR ALL TO authenticated USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "super_admin_only_support_ai_daily_usage" ON public.support_ai_daily_usage;
CREATE POLICY "super_admin_only_support_ai_daily_usage" ON public.support_ai_daily_usage
  FOR ALL TO authenticated USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "super_admin_only_saas_support_events" ON public.saas_support_events;
CREATE POLICY "super_admin_only_saas_support_events" ON public.saas_support_events
  FOR ALL TO authenticated USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "support_tickets_select_org_or_super" ON public.saas_support_tickets;
CREATE POLICY "support_tickets_select_org_or_super" ON public.saas_support_tickets
  FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR (organization_id = public.get_my_org_id() AND public.get_my_status() = 'active')
  );

DROP POLICY IF EXISTS "support_tickets_write_super" ON public.saas_support_tickets;
CREATE POLICY "support_tickets_write_super" ON public.saas_support_tickets
  FOR ALL TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- 9. Bucket Privado para Facturas/Boletas/Comprobantes de Suscripción
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('billing_documents', 'billing_documents', false, 5242880, ARRAY['application/pdf'])
ON CONFLICT (id) DO UPDATE
  SET public = false,
      file_size_limit = 5242880,
      allowed_mime_types = ARRAY['application/pdf'];

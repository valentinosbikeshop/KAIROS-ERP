-- ============================================================================
-- FIGURA ERP — Migración Turnkey Gold Master Hardening (2026-12-12):
-- 1. RPC atómica public.increment_public_quote_view_rpc(p_quote_token TEXT)
--    para el Radar Comercial de cotizaciones públicas sin race condition.
-- 2. Índices de rendimiento para resolución de tokens públicos de cotización
--    y purga/expiración de cubetas en public.security_rate_limits.
-- 100% Idempotente y No-Destructiva.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.increment_public_quote_view_rpc(p_quote_token TEXT)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_views INTEGER;
BEGIN
  IF p_quote_token IS NULL OR BTRIM(p_quote_token) = '' THEN
    RETURN 0;
  END IF;

  UPDATE public.events
  SET quote_metadata = jsonb_set(
    jsonb_set(
      COALESCE(quote_metadata, '{}'::jsonb),
      '{views_count}',
      to_jsonb(LEAST(999, COALESCE((quote_metadata->>'views_count')::int, 0) + 1)),
      true
    ),
    '{last_viewed_at}',
    to_jsonb(now()::text),
    true
  )
  WHERE quote_token = p_quote_token
    AND deleted_at IS NULL
    AND COALESCE(quote_status, 'draft') <> 'draft'
  RETURNING (quote_metadata->>'views_count')::int INTO v_views;

  RETURN COALESCE(v_views, 0);
END;
$$;

REVOKE ALL ON FUNCTION public.increment_public_quote_view_rpc(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_public_quote_view_rpc(TEXT) TO service_role;

CREATE INDEX IF NOT EXISTS idx_events_quote_token_active
  ON public.events (quote_token)
  WHERE quote_token IS NOT NULL AND deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_security_rate_limits_expires_at
  ON public.security_rate_limits (expires_at);

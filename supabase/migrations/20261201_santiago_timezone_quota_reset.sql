-- ============================================================================
-- FIGURA ERP — Migración v5: Estandarización de Corte Mensual a America/Santiago
-- 100% Idempotente y No-Destructiva. Preserva intacta a DUO Producciones.
-- Corrige el desfase UTC (21:00 CLT) en resets mensuales de IA y cupos Essential.
-- ============================================================================

-- 1. Alinear el valor por defecto de ai_calls_reset_at al 1er día del mes siguiente 00:00 America/Santiago
ALTER TABLE public.organizations
  ALTER COLUMN ai_calls_reset_at
  SET DEFAULT ((date_trunc('month', now() AT TIME ZONE 'America/Santiago') + interval '1 month') AT TIME ZONE 'America/Santiago');

-- 2. RPC atómico increment_org_ai_calls con reinicio al 1er día del mes siguiente 00:00 America/Santiago
CREATE OR REPLACE FUNCTION public.increment_org_ai_calls(p_org_id UUID)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_new_used INTEGER;
BEGIN
  UPDATE public.organizations
  SET ai_calls_used = CASE
    WHEN now() >= COALESCE(ai_calls_reset_at, now()) THEN 1
    ELSE COALESCE(ai_calls_used, 0) + 1
  END,
  ai_calls_reset_at = CASE
    WHEN now() >= COALESCE(ai_calls_reset_at, now())
      THEN ((date_trunc('month', now() AT TIME ZONE 'America/Santiago') + interval '1 month') AT TIME ZONE 'America/Santiago')
    ELSE ai_calls_reset_at
  END
  WHERE id = p_org_id
  RETURNING ai_calls_used INTO v_new_used;

  RETURN COALESCE(v_new_used, 0);
END;
$$;

-- 3. Actualizar can_org_insert_event() para contar cupo mensual de 'essential' desde 00:00 del 1er día del mes en America/Santiago
CREATE OR REPLACE FUNCTION public.can_org_insert_event()
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_org RECORD;
  v_effective_tier TEXT;
  v_max_projects INTEGER;
  v_current_count INTEGER;
BEGIN
  SELECT * INTO v_org FROM public.organizations WHERE id = public.get_my_org_id() LIMIT 1;
  IF NOT FOUND THEN RETURN false; END IF;
  IF v_org.slug = 'duo-producciones' OR v_org.is_exempt = true THEN RETURN true; END IF;

  IF v_org.is_demo = true THEN
    SELECT count(*) INTO v_current_count FROM public.events
    WHERE organization_id = v_org.id
      AND is_demo_base = false
      AND deleted_at IS NULL;
    RETURN v_current_count < COALESCE(v_org.max_demo_events, 10);
  END IF;

  v_effective_tier := COALESCE(v_org.subscription_tier, 'free');
  IF v_effective_tier <> 'free' AND (
    v_org.subscription_status <> 'active'
    OR (v_org.current_period_end IS NOT NULL AND v_org.current_period_end < now())
  ) THEN
    RETURN false;
  END IF;

  IF v_effective_tier = 'custom' THEN
    IF v_org.selected_modules ? 'mod_unlimited_projects' THEN
      RETURN true;
    END IF;
    v_max_projects := 8;
  ELSE
    SELECT max_projects INTO v_max_projects FROM public.subscription_plans WHERE id = v_effective_tier LIMIT 1;
    IF v_max_projects IS NULL AND v_effective_tier = 'free' THEN
      v_max_projects := 2;
    END IF;
  END IF;

  IF v_max_projects IS NULL THEN RETURN true; END IF;

  IF v_effective_tier = 'essential' THEN
    SELECT count(*) INTO v_current_count FROM public.events
    WHERE organization_id = v_org.id
      AND created_at >= (date_trunc('month', now() AT TIME ZONE 'America/Santiago') AT TIME ZONE 'America/Santiago');
    RETURN v_current_count < v_max_projects;
  END IF;

  SELECT count(*) INTO v_current_count FROM public.events
  WHERE organization_id = v_org.id
    AND deleted_at IS NULL
    AND status <> 'completed';
  RETURN v_current_count < v_max_projects;
END;
$$;

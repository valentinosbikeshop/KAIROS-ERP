-- ============================================================================
-- FIGURA ERP — Migración Zero-Trust v6.0:
-- 1. Políticas RLS AS RESTRICTIVE para 2FA (AAL2 / email_mfa_verified_until)
-- 2. Corrección de rol 'owner', status = 'active' en organizations_select,
--    is_super_admin() con status='active' y handle_new_user() -> figura-hq
-- 3. Endurecimiento de Plan-Guards, Soft-Lock, quote_token y RBAC en triggers
-- 4. Tablas security_rate_limits, vertical_workspaces y RPCs atómicas
-- 5. Bucket privado 'facturas' con aislamiento RLS por organization_id
-- 100% Idempotente y No-Destructiva.
-- ============================================================================

-- 1. Tablas nuevas y columnas requeridas (DDL antes de DML)
ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS require_mfa BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS public.security_rate_limits (
  bucket_key TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 1,
  window_start TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL
);
ALTER TABLE public.security_rate_limits ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.vertical_workspaces (
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  industry_type TEXT NOT NULL,
  state_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, industry_type)
);
CREATE INDEX IF NOT EXISTS idx_vertical_workspaces_org ON public.vertical_workspaces(organization_id);
ALTER TABLE public.vertical_workspaces ENABLE ROW LEVEL SECURITY;

-- Índice único compatible con organization_id NULL en saas_ai_usage_ledger
CREATE UNIQUE INDEX IF NOT EXISTS idx_saas_ai_usage_unique_nullsafe
  ON public.saas_ai_usage_ledger (
    usage_date,
    COALESCE(organization_id, '00000000-0000-0000-0000-000000000000'::uuid),
    task_key,
    model
  );

-- 2. Funciones Helper de Seguridad (SECURITY DEFINER + search_path = public)
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (
      SELECT (is_super_admin = true AND status = 'active')
      FROM public.profiles
      WHERE id = auth.uid()
      LIMIT 1
    ),
    false
  );
$$;

CREATE OR REPLACE FUNCTION public.check_mfa_assurance()
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_has_verified_mfa BOOLEAN;
  v_aal TEXT;
  v_email_mfa_until BIGINT;
BEGIN
  IF current_setting('role', true) = 'service_role'
     OR current_user IN ('postgres', 'supabase_admin')
     OR auth.uid() IS NULL THEN
    RETURN true;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM auth.mfa_factors
    WHERE user_id = auth.uid() AND status = 'verified'
  ) INTO v_has_verified_mfa;

  IF NOT v_has_verified_mfa THEN
    RETURN true;
  END IF;

  v_aal := COALESCE(auth.jwt()->>'aal', 'aal1');
  IF v_aal = 'aal2' THEN
    RETURN true;
  END IF;

  BEGIN
    v_email_mfa_until := COALESCE((auth.jwt()->'app_metadata'->>'email_mfa_verified_until')::bigint, 0);
  EXCEPTION WHEN OTHERS THEN
    v_email_mfa_until := 0;
  END;

  RETURN v_email_mfa_until > EXTRACT(EPOCH FROM now())::bigint;
END;
$$;

CREATE OR REPLACE FUNCTION public.check_mfa_assurance_strict()
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_org_id UUID;
  v_status TEXT;
  v_is_demo BOOLEAN;
  v_require_mfa BOOLEAN;
  v_has_verified_mfa BOOLEAN;
  v_aal TEXT;
  v_email_mfa_until BIGINT;
BEGIN
  IF current_setting('role', true) = 'service_role'
     OR current_user IN ('postgres', 'supabase_admin')
     OR auth.uid() IS NULL THEN
    RETURN true;
  END IF;

  SELECT p.organization_id, p.status, COALESCE(o.is_demo, false),
         COALESCE(
           o.require_mfa,
           (o.bank_info->'__saas_config'->>'require_mfa')::boolean,
           false
         )
  INTO v_org_id, v_status, v_is_demo, v_require_mfa
  FROM public.profiles p
  LEFT JOIN public.organizations o ON o.id = p.organization_id
  WHERE p.id = auth.uid()
  LIMIT 1;

  IF v_is_demo THEN
    RETURN true;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM auth.mfa_factors
    WHERE user_id = auth.uid() AND status = 'verified'
  ) INTO v_has_verified_mfa;

  IF v_require_mfa AND v_status = 'active' AND NOT v_has_verified_mfa THEN
    RETURN false;
  END IF;

  IF NOT v_has_verified_mfa THEN
    RETURN true;
  END IF;

  v_aal := COALESCE(auth.jwt()->>'aal', 'aal1');
  IF v_aal = 'aal2' THEN
    RETURN true;
  END IF;

  BEGIN
    v_email_mfa_until := COALESCE((auth.jwt()->'app_metadata'->>'email_mfa_verified_until')::bigint, 0);
  EXCEPTION WHEN OTHERS THEN
    v_email_mfa_until := 0;
  END;

  RETURN v_email_mfa_until > EXTRACT(EPOCH FROM now())::bigint;
END;
$$;

CREATE OR REPLACE FUNCTION public.is_my_org_soft_locked()
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_org RECORD;
  v_is_exempt BOOLEAN;
BEGIN
  IF public.is_super_admin() THEN
    RETURN false;
  END IF;

  SELECT o.slug, o.is_demo, o.is_active, o.is_exempt, o.subscription_tier,
         o.subscription_status, o.current_period_end
  INTO v_org
  FROM public.profiles p
  JOIN public.organizations o ON o.id = p.organization_id
  WHERE p.id = auth.uid()
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN true;
  END IF;

  IF COALESCE(v_org.is_active, true) = false THEN
    RETURN true;
  END IF;

  IF COALESCE(v_org.is_demo, false) = true THEN
    RETURN false;
  END IF;

  v_is_exempt := (v_org.slug IN ('duo-producciones', 'figura-hq') OR COALESCE(v_org.is_exempt, false) = true);
  IF v_is_exempt THEN
    RETURN false;
  END IF;

  IF COALESCE(v_org.subscription_tier, 'free') = 'free' THEN
    RETURN false;
  END IF;

  RETURN (
    COALESCE(v_org.subscription_status, 'past_due') <> 'active'
    OR v_org.current_period_end IS NULL
    OR v_org.current_period_end < now()
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.org_has_module(p_module TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_org RECORD;
  v_modules JSONB;
BEGIN
  IF public.is_super_admin() THEN
    RETURN true;
  END IF;

  SELECT o.slug, o.is_demo, o.is_exempt, o.subscription_tier, o.selected_modules
  INTO v_org
  FROM public.profiles p
  JOIN public.organizations o ON o.id = p.organization_id
  WHERE p.id = auth.uid()
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  IF v_org.slug IN ('duo-producciones', 'figura-hq') OR COALESCE(v_org.is_exempt, false) = true OR COALESCE(v_org.is_demo, false) = true THEN
    RETURN true;
  END IF;

  IF public.is_my_org_soft_locked() THEN
    RETURN false;
  END IF;

  IF COALESCE(v_org.subscription_tier, 'free') = 'custom' THEN
    v_modules := COALESCE(v_org.selected_modules, '[]'::jsonb);
  ELSE
    SELECT included_modules INTO v_modules
    FROM public.subscription_plans
    WHERE id = COALESCE(v_org.subscription_tier, 'free')
    LIMIT 1;
  END IF;

  RETURN COALESCE(v_modules, '[]'::jsonb) ? p_module;
END;
$$;

REVOKE ALL ON FUNCTION public.check_mfa_assurance() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.check_mfa_assurance() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.check_mfa_assurance_strict() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.check_mfa_assurance_strict() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.is_my_org_soft_locked() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_my_org_soft_locked() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.org_has_module(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.org_has_module(TEXT) TO authenticated, service_role;

-- 3. RPC atómica para Rate-Limiting distribuido
CREATE OR REPLACE FUNCTION public.check_rate_limit_rpc(
  p_key TEXT,
  p_limit INTEGER,
  p_window_seconds INTEGER
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_now TIMESTAMPTZ := now();
  v_expires TIMESTAMPTZ := v_now + make_interval(secs => GREATEST(1, p_window_seconds));
  v_new_count INTEGER;
BEGIN
  INSERT INTO public.security_rate_limits (bucket_key, count, window_start, expires_at)
  VALUES (p_key, 1, v_now, v_expires)
  ON CONFLICT (bucket_key) DO UPDATE
  SET
    count = CASE
      WHEN public.security_rate_limits.expires_at <= v_now THEN 1
      ELSE public.security_rate_limits.count + 1
    END,
    window_start = CASE
      WHEN public.security_rate_limits.expires_at <= v_now THEN v_now
      ELSE public.security_rate_limits.window_start
    END,
    expires_at = CASE
      WHEN public.security_rate_limits.expires_at <= v_now THEN v_expires
      ELSE public.security_rate_limits.expires_at
    END
  RETURNING count INTO v_new_count;

  RETURN v_new_count <= GREATEST(1, p_limit);
END;
$$;

REVOKE ALL ON FUNCTION public.check_rate_limit_rpc(TEXT, INTEGER, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_rate_limit_rpc(TEXT, INTEGER, INTEGER) TO service_role;

-- 4. Políticas RLS AS RESTRICTIVE para AAL2 / MFA en todas las tablas sensibles
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['organizations', 'profiles']
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "mfa_enforce_%s" ON public.%I', t, t);
    EXECUTE format('CREATE POLICY "mfa_enforce_%s" ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (public.check_mfa_assurance()) WITH CHECK (public.check_mfa_assurance())', t, t);
  END LOOP;

  FOREACH t IN ARRAY ARRAY[
    'events', 'event_items', 'master_costs', 'billing_payments', 'audit_logs',
    'saas_recurring_vendors', 'saas_expenses', 'saas_ai_usage_ledger',
    'saas_tax_periods', 'saas_dte_queue', 'saas_automation_logs', 'vertical_workspaces'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "mfa_enforce_%s" ON public.%I', t, t);
    EXECUTE format('CREATE POLICY "mfa_enforce_%s" ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (public.check_mfa_assurance_strict()) WITH CHECK (public.check_mfa_assurance_strict())', t, t);
  END LOOP;
END $$;

-- 5. Corregir organizations_select (exigir status='active' para no-superadmin), organizations_update_admin, billing_payments_select y audit_logs_insert_org
DROP POLICY IF EXISTS "organizations_select" ON public.organizations;
CREATE POLICY "organizations_select" ON public.organizations
  FOR SELECT USING (
    public.is_super_admin() OR (
      id = public.get_my_org_id()
      AND public.get_my_status() = 'active'
    )
  );

DROP POLICY IF EXISTS "organizations_update_admin" ON public.organizations;
CREATE POLICY "organizations_update_admin" ON public.organizations
  FOR UPDATE USING (
    public.is_super_admin() OR (
      id = public.get_my_org_id()
      AND public.get_my_role() IN ('owner', 'admin')
      AND public.get_my_status() = 'active'
      AND is_demo = false
      AND is_active = true
    )
  )
  WITH CHECK (
    public.is_super_admin() OR (
      id = public.get_my_org_id()
      AND public.get_my_role() IN ('owner', 'admin')
      AND public.get_my_status() = 'active'
      AND is_demo = false
      AND is_active = true
    )
  );

DROP POLICY IF EXISTS "billing_payments_select" ON public.billing_payments;
CREATE POLICY "billing_payments_select" ON public.billing_payments
  FOR SELECT USING (
    public.is_super_admin() OR (
      organization_id = public.get_my_org_id()
      AND public.get_my_role() IN ('owner', 'admin')
      AND public.get_my_status() = 'active'
    )
  );

-- Impedir inserciones directas falsificadas en audit_logs desde PostgREST cliente (solo service_role / API / triggers)
DROP POLICY IF EXISTS "audit_logs_insert_org" ON public.audit_logs;
CREATE POLICY "audit_logs_insert_org" ON public.audit_logs
  FOR INSERT WITH CHECK (public.is_super_admin());

-- Políticas de vertical_workspaces
DROP POLICY IF EXISTS "vertical_workspaces_select" ON public.vertical_workspaces;
CREATE POLICY "vertical_workspaces_select" ON public.vertical_workspaces
  FOR SELECT USING (
    public.is_super_admin() OR (
      organization_id = public.get_my_org_id()
      AND public.get_my_status() = 'active'
    )
  );

DROP POLICY IF EXISTS "vertical_workspaces_upsert" ON public.vertical_workspaces;
CREATE POLICY "vertical_workspaces_upsert" ON public.vertical_workspaces
  FOR INSERT WITH CHECK (
    public.is_super_admin() OR (
      organization_id = public.get_my_org_id()
      AND public.get_my_status() = 'active'
      AND public.get_my_role() IN ('owner', 'admin', 'comercial', 'finanzas', 'operaciones', 'member')
      AND NOT public.is_my_org_soft_locked()
    )
  );

DROP POLICY IF EXISTS "vertical_workspaces_update" ON public.vertical_workspaces;
CREATE POLICY "vertical_workspaces_update" ON public.vertical_workspaces
  FOR UPDATE USING (
    public.is_super_admin() OR (
      organization_id = public.get_my_org_id()
      AND public.get_my_status() = 'active'
      AND public.get_my_role() IN ('owner', 'admin', 'comercial', 'finanzas', 'operaciones', 'member')
      AND NOT public.is_my_org_soft_locked()
    )
  )
  WITH CHECK (
    public.is_super_admin() OR (
      organization_id = public.get_my_org_id()
      AND public.get_my_status() = 'active'
      AND public.get_my_role() IN ('owner', 'admin', 'comercial', 'finanzas', 'operaciones', 'member')
      AND NOT public.is_my_org_soft_locked()
    )
  );

-- 6. Rotar invite_code internos predecibles y actualizar handle_new_user() hacia figura-hq
UPDATE public.organizations
SET invite_code = 'HQ-' || UPPER(ENCODE(gen_random_bytes(8), 'hex'))
WHERE slug = 'figura-hq' AND invite_code = 'FIGURA-HQ-2026';

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  hq_org_id UUID;
  duo_org_id UUID;
  matched_org_id UUID;
  raw_invite_code TEXT;
BEGIN
  SELECT id INTO hq_org_id FROM public.organizations WHERE slug = 'figura-hq' LIMIT 1;
  SELECT id INTO duo_org_id FROM public.organizations WHERE slug = 'duo-producciones' LIMIT 1;
  raw_invite_code := NULLIF(TRIM(COALESCE(NEW.raw_user_meta_data->>'invite_code', '')), '');

  IF LOWER(COALESCE(NEW.email, '')) = 'valentinosbikeshop@gmail.com' THEN
    INSERT INTO public.profiles (id, email, role, status, organization_id, is_super_admin)
    VALUES (NEW.id, NEW.email, 'owner', 'active', COALESCE(hq_org_id, duo_org_id), true)
    ON CONFLICT (id) DO UPDATE
      SET role = 'owner', status = 'active', organization_id = COALESCE(hq_org_id, duo_org_id), is_super_admin = true;
  ELSE
    IF raw_invite_code IS NOT NULL THEN
      SELECT id INTO matched_org_id
      FROM public.organizations
      WHERE UPPER(invite_code) = UPPER(raw_invite_code)
        AND is_demo = false
        AND is_active = true
        AND slug NOT IN ('figura-hq')
      LIMIT 1;
    END IF;

    INSERT INTO public.profiles (id, email, role, status, organization_id, is_super_admin)
    VALUES (NEW.id, NEW.email, 'member', 'pending', matched_org_id, false)
    ON CONFLICT (id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

-- 7. Endurecer triggers guard_events_write y guard_event_items_write (owner, Soft-Lock, papelera, quote_token, módulos)
CREATE OR REPLACE FUNCTION public.guard_events_write()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_is_admin BOOLEAN;
  v_can_approve BOOLEAN;
BEGIN
  IF current_setting('role', true) = 'service_role'
     OR current_user IN ('postgres', 'supabase_admin')
     OR public.is_super_admin() THEN
    RETURN NEW;
  END IF;

  IF public.is_my_org_soft_locked() THEN
    RAISE EXCEPTION 'Suscripción vencida o inactiva (Soft-Lock). Tus datos están seguros; reactiva tu plan para editar proyectos.'
      USING ERRCODE = '42501';
  END IF;

  v_is_admin := (public.get_my_role() IN ('owner', 'admin') AND public.get_my_status() = 'active');
  v_can_approve := (
    v_is_admin
    OR (
      public.get_my_role() = 'finanzas'
      AND public.get_my_status() = 'active'
      AND public.org_has_module('mod_team_branding')
    )
  );

  IF TG_OP = 'INSERT' THEN
    NEW.organization_id := public.get_my_org_id();
    NEW.created_by := auth.uid();
    NEW.is_demo_base := false;
    NEW.quote_token := NULL;
    NEW.quote_status := 'draft';
    NEW.quote_sent_at := NULL;
    NEW.quote_accepted_at := NULL;
    NEW.quote_accepted_by_name := NULL;
    NEW.quote_accepted_by_rut := NULL;
    NEW.quote_accepted_by_email := NULL;
    IF NOT v_can_approve THEN
      NEW.min_margin_override_approved := false;
      NEW.status := 'planning';
    END IF;
    RETURN NEW;
  END IF;

  NEW.organization_id := OLD.organization_id;
  NEW.created_by := OLD.created_by;
  NEW.is_demo_base := OLD.is_demo_base;

  -- quote_token / quote_status / quote_sent_at / aceptación digital solo vía Route Handlers (service_role)
  NEW.quote_token := OLD.quote_token;
  NEW.quote_status := OLD.quote_status;
  NEW.quote_sent_at := OLD.quote_sent_at;
  NEW.quote_accepted_at := OLD.quote_accepted_at;
  NEW.quote_accepted_by_name := OLD.quote_accepted_by_name;
  NEW.quote_accepted_by_rut := OLD.quote_accepted_by_rut;
  NEW.quote_accepted_by_email := OLD.quote_accepted_by_email;

  -- Re-validar cupo de proyectos si restaura desde papelera o reabre proyecto cerrado
  IF (OLD.deleted_at IS NOT NULL AND NEW.deleted_at IS NULL)
     OR (OLD.status = 'completed' AND NEW.status <> 'completed') THEN
    IF NOT public.can_org_insert_event() THEN
      RAISE EXCEPTION 'Límite de proyectos activos alcanzado para tu plan actual.'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  IF NOT v_can_approve THEN
    NEW.min_margin_override_approved := OLD.min_margin_override_approved;
    IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('approved', 'completed') THEN
      RAISE EXCEPTION 'Solo un administrador o finanzas puede aprobar o cerrar un proyecto.'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.guard_event_items_write()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_is_tx BOOLEAN;
BEGIN
  IF current_setting('role', true) = 'service_role'
     OR current_user IN ('postgres', 'supabase_admin')
     OR public.is_super_admin() THEN
    RETURN NEW;
  END IF;

  IF public.is_my_org_soft_locked() THEN
    RAISE EXCEPTION 'Suscripción vencida (Soft-Lock). Tus datos están seguros; reactiva tu plan para editar partidas.'
      USING ERRCODE = '42501';
  END IF;

  v_is_tx := (
    COALESCE(NEW.tipo_evento, '') IN ('ABONO_CLIENTE', 'GASTO_REAL')
    OR COALESCE(NEW.servicio, '') IN ('ABONO_CLIENTE', 'GASTO_REAL')
  );

  IF v_is_tx THEN
    IF public.get_my_role() NOT IN ('owner', 'admin', 'finanzas') THEN
      RAISE EXCEPTION 'Tu rol no tiene permisos para registrar abonos o gastos reales.'
        USING ERRCODE = '42501';
    END IF;
    IF NOT public.org_has_module('mod_transactions_sii') THEN
      RAISE EXCEPTION 'El registro de abonos y gastos reales requiere el módulo Transacciones y F29.'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  IF (NEW.parent_id IS NOT NULL OR COALESCE(NEW.es_insumo, false) = true)
     AND NOT public.org_has_module('mod_consolidation_retail') THEN
    RAISE EXCEPTION 'La consolidación de partidas e insumos requiere el módulo Consolidación & Retail.'
      USING ERRCODE = '42501';
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.is_demo_base := false;
    RETURN NEW;
  END IF;

  NEW.organization_id := OLD.organization_id;
  NEW.is_demo_base := OLD.is_demo_base;
  RETURN NEW;
END;
$$;

-- 8. Bucket privado 'facturas' en Supabase Storage con aislamiento por organization_id
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'facturas',
  'facturas',
  false,
  10485760,
  ARRAY['application/pdf', 'image/png', 'image/jpeg', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET
  public = false,
  file_size_limit = 10485760,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "facturas_select_org" ON storage.objects;
CREATE POLICY "facturas_select_org" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'facturas'
    AND (
      public.is_super_admin()
      OR (
        (storage.foldername(name))[1] = public.get_my_org_id()::text
        AND public.get_my_status() = 'active'
        AND public.check_mfa_assurance_strict()
      )
    )
  );

DROP POLICY IF EXISTS "facturas_insert_org" ON storage.objects;
CREATE POLICY "facturas_insert_org" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'facturas'
    AND (
      public.is_super_admin()
      OR (
        (storage.foldername(name))[1] = public.get_my_org_id()::text
        AND public.get_my_status() = 'active'
        AND public.get_my_role() IN ('owner', 'admin', 'finanzas', 'operaciones', 'comercial', 'member')
        AND NOT public.is_my_org_soft_locked()
        AND public.check_mfa_assurance_strict()
      )
    )
  );

DROP POLICY IF EXISTS "facturas_delete_org" ON storage.objects;
CREATE POLICY "facturas_delete_org" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'facturas'
    AND (
      public.is_super_admin()
      OR (
        (storage.foldername(name))[1] = public.get_my_org_id()::text
        AND public.get_my_status() = 'active'
        AND public.get_my_role() IN ('owner', 'admin', 'finanzas')
        AND public.check_mfa_assurance_strict()
      )
    )
  );

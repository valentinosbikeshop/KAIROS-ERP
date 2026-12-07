-- ============================================================================
-- FIGURA ERP — Migración Zero-Trust v7.1 (2026-12-11):
-- 1. P0-SQL-1: Helper public.is_service_role_or_postgres() sin bypass por
--    SECURITY DEFINER (reemplaza el chequeo heredado de current_user en
--    check_mfa_assurance, check_mfa_assurance_strict, guard_events_write,
--    guard_event_items_write y guard_profiles_update).
-- 2. P0-SQL-2: Limpieza exhaustiva de políticas heredadas en storage.objects
--    para bucket privado 'facturas' + recreación estricta por organization_id
--    y check_mfa_assurance_strict().
-- 3. P0-SQL-3 & P1-SEC-8: Endurecimiento de guard_organizations_update():
--    inmutabilidad de require_mfa fuera de service_role/postgres y validación
--    anti-SSRF/XSS de logo_url en planes pagados.
-- 4. P0-SQL-4: Función SECURITY DEFINER public.can_org_insert_event_item(UUID)
--    y reemplazo de política event_items_insert para eliminar recursión 42P17.
-- 100% Idempotente y No-Destructiva. Preserva intactos todos los tenants.
-- ============================================================================

-- 1. P0-SQL-1: Helper limpio que jamás evalúa TRUE para llamadas PostgREST anon/authenticated
CREATE OR REPLACE FUNCTION public.is_service_role_or_postgres()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT
    current_setting('role', true) = 'service_role'
    OR (
      auth.uid() IS NULL
      AND COALESCE(current_setting('role', true), '') NOT IN ('anon', 'authenticated')
    );
$$;

REVOKE ALL ON FUNCTION public.is_service_role_or_postgres() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_service_role_or_postgres() TO authenticated, service_role;

-- 1.1 Redefinir check_mfa_assurance() usando is_service_role_or_postgres() (fail-closed)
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
  IF public.is_service_role_or_postgres() THEN
    RETURN true;
  END IF;

  IF auth.uid() IS NULL THEN
    RETURN false;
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

-- 1.2 Redefinir check_mfa_assurance_strict() usando is_service_role_or_postgres() (fail-closed)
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
  IF public.is_service_role_or_postgres() THEN
    RETURN true;
  END IF;

  IF auth.uid() IS NULL THEN
    RETURN false;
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

REVOKE ALL ON FUNCTION public.check_mfa_assurance() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.check_mfa_assurance() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.check_mfa_assurance_strict() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.check_mfa_assurance_strict() TO authenticated, service_role;

-- 1.3 Redefinir guard_events_write() sin bypass por SECURITY DEFINER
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
  IF public.is_service_role_or_postgres()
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

DROP TRIGGER IF EXISTS trg_guard_events_write ON public.events;
CREATE TRIGGER trg_guard_events_write
  BEFORE INSERT OR UPDATE ON public.events
  FOR EACH ROW EXECUTE FUNCTION public.guard_events_write();

-- 1.4 Redefinir guard_event_items_write() sin bypass por SECURITY DEFINER
CREATE OR REPLACE FUNCTION public.guard_event_items_write()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_is_tx BOOLEAN;
BEGIN
  IF public.is_service_role_or_postgres()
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
    IF NEW.organization_id IS NULL THEN
      NEW.organization_id := public.get_my_org_id();
    END IF;
    NEW.is_demo_base := false;
    RETURN NEW;
  END IF;

  NEW.organization_id := OLD.organization_id;
  NEW.is_demo_base := OLD.is_demo_base;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_event_items_write ON public.event_items;
CREATE TRIGGER trg_guard_event_items_write
  BEFORE INSERT OR UPDATE ON public.event_items
  FOR EACH ROW EXECUTE FUNCTION public.guard_event_items_write();

-- 1.5 Alinear guard_profiles_update() con is_service_role_or_postgres()
CREATE OR REPLACE FUNCTION public.guard_profiles_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.is_service_role_or_postgres()
     OR public.is_super_admin() THEN
    RETURN NEW;
  END IF;

  NEW.email := OLD.email;
  NEW.is_super_admin := OLD.is_super_admin;
  NEW.organization_id := OLD.organization_id;

  IF NEW.id = auth.uid() THEN
    NEW.role := OLD.role;
    NEW.status := OLD.status;
  ELSIF public.get_my_role() <> 'owner' AND (NEW.role = 'owner' OR OLD.role = 'owner') THEN
    RAISE EXCEPTION 'Solo el Propietario o Super Administrador puede asignar o modificar el rol Propietario.'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_profiles_update ON public.profiles;
CREATE TRIGGER trg_guard_profiles_update
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profiles_update();

-- 2. P0-SQL-2: Erradicar TODAS las políticas heredadas/permisivas del bucket 'facturas'
--    en storage.objects y recrear aislamiento estricto por organization_id + AAL2 estricto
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

DO $$
DECLARE
  pol RECORD;
BEGIN
  FOR pol IN
    SELECT policyname
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND (
        policyname ILIKE '%facturas%'
        OR COALESCE(qual, '') ILIKE '%facturas%'
        OR COALESCE(with_check, '') ILIKE '%facturas%'
      )
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON storage.objects', pol.policyname);
  END LOOP;
END $$;

CREATE POLICY "facturas_select_org" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'facturas'
    AND public.check_mfa_assurance_strict()
    AND (
      public.is_super_admin()
      OR (
        (storage.foldername(name))[1] = public.get_my_org_id()::text
        AND public.get_my_status() = 'active'
      )
    )
  );

CREATE POLICY "facturas_insert_org" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'facturas'
    AND public.check_mfa_assurance_strict()
    AND (
      public.is_super_admin()
      OR (
        (storage.foldername(name))[1] = public.get_my_org_id()::text
        AND public.get_my_status() = 'active'
        AND public.get_my_role() IN ('owner', 'admin', 'finanzas', 'operaciones', 'comercial', 'member')
        AND NOT public.is_my_org_soft_locked()
      )
    )
  );

CREATE POLICY "facturas_delete_org" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'facturas'
    AND public.check_mfa_assurance_strict()
    AND (
      public.is_super_admin()
      OR (
        (storage.foldername(name))[1] = public.get_my_org_id()::text
        AND public.get_my_status() = 'active'
        AND public.get_my_role() IN ('owner', 'admin', 'finanzas')
      )
    )
  );

-- 3. P0-SQL-3 & P1-SEC-8: Endurecer guard_organizations_update()
--    - require_mfa inmutable cuando NOT is_service_role_or_postgres()
--    - Validación anti-SSRF/XSS de logo_url en planes pagados
CREATE OR REPLACE FUNCTION public.guard_organizations_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_is_exempt BOOLEAN;
  v_tier TEXT;
  v_is_expired BOOLEAN;
  v_modules JSONB;
  v_can_bank_info BOOLEAN;
  v_can_logo BOOLEAN;
  v_can_white_label BOOLEAN;
  v_old_bank JSONB;
  v_new_bank JSONB;
  v_bank_key TEXT;
  v_bank_changed BOOLEAN := false;
  v_white_label_changed BOOLEAN := false;
  v_trimmed_logo TEXT;
BEGIN
  IF public.is_service_role_or_postgres() THEN
    RETURN NEW;
  END IF;

  -- P0-SQL-3: require_mfa solo puede mutarse desde el backend con service_role
  NEW.require_mfa := OLD.require_mfa;

  IF public.is_super_admin() THEN
    RETURN NEW;
  END IF;

  -- Columnas administrativas / facturación / seguridad inmutables desde cliente directo
  NEW.slug := OLD.slug;
  NEW.invite_code := OLD.invite_code;
  NEW.is_demo := OLD.is_demo;
  NEW.is_active := OLD.is_active;
  NEW.max_demo_events := OLD.max_demo_events;
  NEW.max_demo_costs := OLD.max_demo_costs;
  NEW.is_exempt := OLD.is_exempt;
  NEW.subscription_tier := OLD.subscription_tier;
  NEW.subscription_status := OLD.subscription_status;
  NEW.selected_modules := OLD.selected_modules;
  NEW.current_period_start := OLD.current_period_start;
  NEW.current_period_end := OLD.current_period_end;
  NEW.khipu_subscription_id := OLD.khipu_subscription_id;
  NEW.subscription_annual_anchor_at := OLD.subscription_annual_anchor_at;
  NEW.subscription_uf_baseline := OLD.subscription_uf_baseline;
  NEW.subscription_locked_price_clp := OLD.subscription_locked_price_clp;
  NEW.ai_calls_used := OLD.ai_calls_used;
  NEW.ai_calls_reset_at := OLD.ai_calls_reset_at;

  IF OLD.bank_info ? '__saas_config' THEN
    NEW.bank_info := jsonb_set(
      COALESCE(NEW.bank_info, '{}'::jsonb) - '__saas_config',
      '{__saas_config}',
      OLD.bank_info->'__saas_config',
      true
    );
  ELSE
    NEW.bank_info := COALESCE(NEW.bank_info, '{}'::jsonb) - '__saas_config';
  END IF;

  -- Resolver entitlements vigentes de la organización desde OLD
  v_is_exempt := (OLD.slug IN ('duo-producciones', 'figura-hq') OR COALESCE(OLD.is_exempt, false) = true);
  v_tier := COALESCE(OLD.subscription_tier, 'free');
  v_is_expired := (
    v_tier <> 'free'
    AND NOT v_is_exempt
    AND NOT COALESCE(OLD.is_demo, false)
    AND (
      OLD.subscription_status <> 'active'
      OR (OLD.current_period_end IS NOT NULL AND OLD.current_period_end < now())
    )
  );

  IF v_tier = 'custom' THEN
    v_modules := COALESCE(OLD.selected_modules, '[]'::jsonb);
  ELSE
    SELECT included_modules INTO v_modules
    FROM public.subscription_plans
    WHERE id = v_tier
    LIMIT 1;

    IF v_modules IS NULL THEN
      v_modules := CASE v_tier
        WHEN 'essential' THEN '["mod_pdf_quotes","mod_transactions_sii","mod_consolidation_retail","mod_ai_suite"]'::jsonb
        WHEN 'growth' THEN '["mod_unlimited_projects","mod_pdf_quotes","mod_transactions_sii","mod_consolidation_retail","mod_ai_suite","mod_analytics_excel"]'::jsonb
        WHEN 'scale' THEN '["mod_unlimited_projects","mod_pdf_quotes","mod_transactions_sii","mod_consolidation_retail","mod_ai_suite","mod_analytics_excel","mod_team_branding"]'::jsonb
        ELSE '[]'::jsonb
      END;
    END IF;
  END IF;

  v_can_bank_info := v_is_exempt OR (
    NOT v_is_expired AND (
      v_tier IN ('essential', 'growth', 'scale')
      OR v_modules ? 'mod_pdf_quotes'
      OR v_modules ? 'mod_transactions_sii'
      OR v_modules ? 'mod_team_branding'
    )
  );

  v_can_logo := v_is_exempt OR (
    NOT v_is_expired AND (
      v_tier IN ('essential', 'growth', 'scale')
      OR v_modules ? 'mod_pdf_quotes'
      OR v_modules ? 'mod_team_branding'
    )
  );

  v_can_white_label := v_is_exempt OR (
    NOT v_is_expired AND (
      v_tier = 'scale'
      OR v_modules ? 'mod_team_branding'
    )
  );

  -- Plan gating: logo_url (Essential+ / mod_pdf_quotes / mod_team_branding)
  IF NOT v_can_logo AND (NEW.logo_url IS DISTINCT FROM OLD.logo_url) THEN
    RAISE EXCEPTION 'El logo corporativo propio en PDF requiere Plan Operación Esencial ($39.990/mes) o superior.'
      USING ERRCODE = '42501';
  END IF;

  -- P1-SEC-8: Validar formato seguro de logo_url en planes pagados (anti-SSRF / anti-XSS)
  IF NEW.logo_url IS DISTINCT FROM OLD.logo_url
     AND NEW.logo_url IS NOT NULL
     AND BTRIM(NEW.logo_url) <> '' THEN
    v_trimmed_logo := BTRIM(NEW.logo_url);
    IF length(v_trimmed_logo) > 500000
       OR NOT (
         v_trimmed_logo ~* '^data:image/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$'
         OR v_trimmed_logo ~* '^https://[a-z0-9-]+(\.[a-z0-9-]+)*\.supabase\.co/storage/v1/object/public/[^[:space:]]+$'
       ) THEN
      RAISE EXCEPTION 'La URL del logo no es válida: solo se permite NULL, data:image/png|jpeg|webp;base64 o almacenamiento https://*.supabase.co/storage/v1/object/public/.'
        USING ERRCODE = '22023';
    END IF;
  END IF;

  -- Plan gating: bank_info (claves de transferencia bancaria top-level, Essential+)
  v_old_bank := COALESCE(OLD.bank_info, '{}'::jsonb);
  v_new_bank := COALESCE(NEW.bank_info, '{}'::jsonb);
  FOREACH v_bank_key IN ARRAY ARRAY['banco', 'tipo_cuenta', 'numero_cuenta', 'titular', 'rut', 'email']
  LOOP
    IF COALESCE(v_new_bank->>v_bank_key, '') IS DISTINCT FROM COALESCE(v_old_bank->>v_bank_key, '') THEN
      v_bank_changed := true;
    END IF;
  END LOOP;

  IF NOT v_can_bank_info AND v_bank_changed THEN
    RAISE EXCEPTION 'Guardar datos bancarios requiere Plan Operación Esencial o el módulo Cotizador PDF.'
      USING ERRCODE = '42501';
  END IF;

  -- Plan gating: white-label & cuentas secundarias (Scale / mod_team_branding)
  v_white_label_changed := (
    (NEW.hide_figura_branding IS DISTINCT FROM OLD.hide_figura_branding)
    OR (NEW.white_label_footer IS DISTINCT FROM OLD.white_label_footer)
    OR (NEW.secondary_accounts IS DISTINCT FROM OLD.secondary_accounts)
    OR ((v_new_bank->'hide_figura_branding') IS DISTINCT FROM (v_old_bank->'hide_figura_branding'))
    OR ((v_new_bank->'white_label_footer') IS DISTINCT FROM (v_old_bank->'white_label_footer'))
    OR ((v_new_bank->'secondary_accounts') IS DISTINCT FROM (v_old_bank->'secondary_accounts'))
  );

  IF NOT v_can_white_label AND v_white_label_changed THEN
    RAISE EXCEPTION 'La Marca Blanca 100%%, pie legal personalizado y cuentas adicionales requieren Plan Corporativo & Escala o el módulo Marca Blanca.'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_organizations_update ON public.organizations;
CREATE TRIGGER trg_guard_organizations_update
  BEFORE UPDATE ON public.organizations
  FOR EACH ROW EXECUTE FUNCTION public.guard_organizations_update();

-- 4. P0-SQL-4: Eliminar recursión infinita 42P17 en event_items_insert mediante SECURITY DEFINER
CREATE OR REPLACE FUNCTION public.can_org_insert_event_item(p_event_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_org_id UUID;
  v_event_org_id UUID;
  v_is_demo BOOLEAN;
  v_item_count INTEGER;
BEGIN
  IF public.is_service_role_or_postgres() OR public.is_super_admin() THEN
    RETURN true;
  END IF;

  v_org_id := public.get_my_org_id();
  IF v_org_id IS NULL OR p_event_id IS NULL THEN
    RETURN false;
  END IF;

  SELECT e.organization_id INTO v_event_org_id
  FROM public.events e
  WHERE e.id = p_event_id
  LIMIT 1;

  IF v_event_org_id IS NULL OR v_event_org_id <> v_org_id THEN
    RETURN false;
  END IF;

  SELECT COALESCE(o.is_demo, false) INTO v_is_demo
  FROM public.organizations o
  WHERE o.id = v_org_id
  LIMIT 1;

  IF NOT COALESCE(v_is_demo, false) THEN
    RETURN true;
  END IF;

  SELECT count(*) INTO v_item_count
  FROM public.event_items ei
  WHERE ei.organization_id = v_org_id
    AND COALESCE(ei.is_demo_base, false) = false;

  RETURN v_item_count < 120;
END;
$$;

REVOKE ALL ON FUNCTION public.can_org_insert_event_item(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_org_insert_event_item(UUID) TO authenticated, service_role;

DROP POLICY IF EXISTS "event_items_insert" ON public.event_items;
CREATE POLICY "event_items_insert" ON public.event_items
  FOR INSERT WITH CHECK (
    public.is_super_admin() OR (
      organization_id = public.get_my_org_id()
      AND public.get_my_status() = 'active'
      AND public.get_my_role() IN ('owner', 'admin', 'comercial', 'finanzas', 'operaciones', 'member')
      AND public.can_org_insert_event_item(event_id)
    )
  );

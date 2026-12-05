-- ============================================================================
-- FIGURA ERP — Migración v5: Hardening RLS Multi-Rol (Scale RBAC),
-- Eliminación de políticas legadas y Protección de Branding/Banco por Plan
-- 100% Idempotente y No-Destructiva. Preserva intacta a DUO Producciones.
-- ============================================================================

-- 1. Eliminar política legada de UPDATE en public.organizations (20261114)
--    Mantiene exclusivamente "organizations_update_admin" (20261128) para ('owner', 'admin')
DROP POLICY IF EXISTS "organizations_update" ON public.organizations;

-- 2. Alinear políticas RLS de public.master_costs con Scale RBAC (rbac.ts)
--    Roles con edit_catalog = true: owner, admin, finanzas, operaciones, comercial
DROP POLICY IF EXISTS "master_costs_insert_admin" ON public.master_costs;
CREATE POLICY "master_costs_insert_admin" ON public.master_costs
  FOR INSERT WITH CHECK (
    public.is_super_admin() OR (
      organization_id = public.get_my_org_id()
      AND public.get_my_role() IN ('owner', 'admin', 'finanzas', 'operaciones', 'comercial')
      AND public.get_my_status() = 'active'
      AND public.can_org_insert_master_cost()
    )
  );

DROP POLICY IF EXISTS "master_costs_update_admin" ON public.master_costs;
CREATE POLICY "master_costs_update_admin" ON public.master_costs
  FOR UPDATE USING (
    public.is_super_admin() OR (
      organization_id = public.get_my_org_id()
      AND public.get_my_role() IN ('owner', 'admin', 'finanzas', 'operaciones', 'comercial')
      AND public.get_my_status() = 'active'
    )
  )
  WITH CHECK (
    public.is_super_admin() OR (
      organization_id = public.get_my_org_id()
      AND public.get_my_role() IN ('owner', 'admin', 'finanzas', 'operaciones', 'comercial')
      AND public.get_my_status() = 'active'
    )
  );

DROP POLICY IF EXISTS "master_costs_delete_admin" ON public.master_costs;
CREATE POLICY "master_costs_delete_admin" ON public.master_costs
  FOR DELETE USING (
    public.is_super_admin() OR (
      organization_id = public.get_my_org_id()
      AND public.get_my_role() IN ('owner', 'admin', 'finanzas', 'operaciones', 'comercial')
      AND public.get_my_status() = 'active'
      AND NOT is_demo_base
    )
  );

-- 3. Alinear políticas RLS de public.events con visibilidad organizacional y Scale RBAC
--    contador_lectura es estrictamente solo lectura; owner/admin/comercial/finanzas/operaciones/member operan dentro del tenant
DROP POLICY IF EXISTS "events_select" ON public.events;
CREATE POLICY "events_select" ON public.events
  FOR SELECT USING (
    public.is_super_admin() OR (
      organization_id = public.get_my_org_id()
      AND public.get_my_status() = 'active'
    )
  );

DROP POLICY IF EXISTS "events_insert" ON public.events;
CREATE POLICY "events_insert" ON public.events
  FOR INSERT WITH CHECK (
    public.is_super_admin() OR (
      organization_id = public.get_my_org_id()
      AND public.get_my_status() = 'active'
      AND public.get_my_role() IN ('owner', 'admin', 'comercial', 'finanzas', 'operaciones', 'member')
      AND public.can_org_insert_event()
    )
  );

DROP POLICY IF EXISTS "events_update" ON public.events;
CREATE POLICY "events_update" ON public.events
  FOR UPDATE USING (
    public.is_super_admin() OR (
      organization_id = public.get_my_org_id()
      AND public.get_my_status() = 'active'
      AND public.get_my_role() IN ('owner', 'admin', 'comercial', 'finanzas', 'operaciones', 'member')
    )
  )
  WITH CHECK (
    public.is_super_admin() OR (
      organization_id = public.get_my_org_id()
      AND public.get_my_status() = 'active'
      AND public.get_my_role() IN ('owner', 'admin', 'comercial', 'finanzas', 'operaciones', 'member')
    )
  );

DROP POLICY IF EXISTS "events_delete" ON public.events;
CREATE POLICY "events_delete" ON public.events
  FOR DELETE USING (
    public.is_super_admin() OR (
      organization_id = public.get_my_org_id()
      AND public.get_my_status() = 'active'
      AND NOT is_demo_base
      AND (
        public.get_my_role() IN ('owner', 'admin', 'finanzas')
        OR (
          public.get_my_role() IN ('comercial', 'operaciones', 'member')
          AND created_by = auth.uid()
        )
      )
    )
  );

-- 4. Alinear políticas RLS de public.event_items con visibilidad organizacional y Scale RBAC
DROP POLICY IF EXISTS "event_items_select" ON public.event_items;
CREATE POLICY "event_items_select" ON public.event_items
  FOR SELECT USING (
    public.is_super_admin() OR (
      organization_id = public.get_my_org_id()
      AND public.get_my_status() = 'active'
      AND EXISTS (
        SELECT 1 FROM public.events e
        WHERE e.id = event_items.event_id
          AND e.organization_id = public.get_my_org_id()
      )
    )
  );

DROP POLICY IF EXISTS "event_items_insert" ON public.event_items;
CREATE POLICY "event_items_insert" ON public.event_items
  FOR INSERT WITH CHECK (
    public.is_super_admin() OR (
      organization_id = public.get_my_org_id()
      AND public.get_my_status() = 'active'
      AND public.get_my_role() IN ('owner', 'admin', 'comercial', 'finanzas', 'operaciones', 'member')
      AND EXISTS (
        SELECT 1 FROM public.events e
        WHERE e.id = event_items.event_id
          AND e.organization_id = public.get_my_org_id()
      )
      AND (
        NOT public.is_my_org_demo()
        OR (
          SELECT count(*) FROM public.event_items ei
          WHERE ei.organization_id = public.get_my_org_id()
            AND ei.is_demo_base = false
        ) < 120
      )
    )
  );

DROP POLICY IF EXISTS "event_items_update" ON public.event_items;
CREATE POLICY "event_items_update" ON public.event_items
  FOR UPDATE USING (
    public.is_super_admin() OR (
      organization_id = public.get_my_org_id()
      AND public.get_my_status() = 'active'
      AND public.get_my_role() IN ('owner', 'admin', 'comercial', 'finanzas', 'operaciones', 'member')
      AND EXISTS (
        SELECT 1 FROM public.events e
        WHERE e.id = event_items.event_id
          AND e.organization_id = public.get_my_org_id()
      )
    )
  )
  WITH CHECK (
    public.is_super_admin() OR (
      organization_id = public.get_my_org_id()
      AND public.get_my_status() = 'active'
      AND public.get_my_role() IN ('owner', 'admin', 'comercial', 'finanzas', 'operaciones', 'member')
      AND EXISTS (
        SELECT 1 FROM public.events e
        WHERE e.id = event_items.event_id
          AND e.organization_id = public.get_my_org_id()
      )
    )
  );

DROP POLICY IF EXISTS "event_items_delete" ON public.event_items;
CREATE POLICY "event_items_delete" ON public.event_items
  FOR DELETE USING (
    public.is_super_admin() OR (
      organization_id = public.get_my_org_id()
      AND public.get_my_status() = 'active'
      AND public.get_my_role() IN ('owner', 'admin', 'comercial', 'finanzas', 'operaciones', 'member')
      AND EXISTS (
        SELECT 1 FROM public.events e
        WHERE e.id = event_items.event_id
          AND e.organization_id = public.get_my_org_id()
      )
    )
  );

-- 5. Alinear políticas RLS de public.profiles para incluir 'owner' y bloquear escalamiento de privilegios
DROP POLICY IF EXISTS "profiles_select_admin" ON public.profiles;
CREATE POLICY "profiles_select_admin" ON public.profiles
  FOR SELECT USING (
    public.is_super_admin() OR (
      organization_id = public.get_my_org_id()
      AND public.get_my_role() IN ('owner', 'admin')
      AND public.get_my_status() = 'active'
      AND NOT public.is_my_org_demo()
    )
  );

DROP POLICY IF EXISTS "profiles_update_admin" ON public.profiles;
CREATE POLICY "profiles_update_admin" ON public.profiles
  FOR UPDATE USING (
    public.is_super_admin() OR (
      organization_id = public.get_my_org_id()
      AND public.get_my_role() IN ('owner', 'admin')
      AND public.get_my_status() = 'active'
      AND NOT public.is_my_org_demo()
      AND is_super_admin = false
      AND id <> auth.uid()
      AND (public.get_my_role() = 'owner' OR role <> 'owner')
    )
  )
  WITH CHECK (
    public.is_super_admin() OR (
      organization_id = public.get_my_org_id()
      AND public.get_my_role() IN ('owner', 'admin')
      AND public.get_my_status() = 'active'
      AND NOT public.is_my_org_demo()
      AND is_super_admin = false
      AND id <> auth.uid()
      AND (public.get_my_role() = 'owner' OR role <> 'owner')
    )
  );

DROP POLICY IF EXISTS "profiles_delete_admin" ON public.profiles;
CREATE POLICY "profiles_delete_admin" ON public.profiles
  FOR DELETE USING (
    public.is_super_admin() OR (
      organization_id = public.get_my_org_id()
      AND public.get_my_role() IN ('owner', 'admin')
      AND public.get_my_status() = 'active'
      AND NOT public.is_my_org_demo()
      AND is_super_admin = false
      AND id <> auth.uid()
      AND (public.get_my_role() = 'owner' OR role <> 'owner')
    )
  );

CREATE OR REPLACE FUNCTION public.guard_profiles_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF current_setting('role', true) = 'service_role'
     OR auth.uid() IS NULL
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

-- 6. Endurecer public.guard_organizations_update() contra bypass directo de plan gating en branding y banco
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
BEGIN
  IF current_setting('role', true) = 'service_role'
     OR auth.uid() IS NULL
     OR public.is_super_admin() THEN
    RETURN NEW;
  END IF;

  -- Columnas administrativas / facturación inmutables desde cliente directo
  NEW.slug := OLD.slug;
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

  -- Resolver entitlements vigentes de la organización desde OLD (alineado con brandingCapabilities)
  v_is_exempt := (OLD.slug = 'duo-producciones' OR COALESCE(OLD.is_exempt, false) = true);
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
      v_tier IN ('growth', 'scale')
      OR v_modules ? 'mod_team_branding'
      OR (v_modules ? 'mod_pdf_quotes' AND v_modules ? 'mod_analytics_excel')
    )
  );

  v_can_white_label := v_is_exempt OR (
    NOT v_is_expired AND (
      v_tier = 'scale'
      OR v_modules ? 'mod_team_branding'
    )
  );

  -- Plan gating: logo_url (Growth+ / custom logo)
  IF NOT v_can_logo AND (NEW.logo_url IS DISTINCT FROM OLD.logo_url) THEN
    RAISE EXCEPTION 'El logo corporativo propio requiere Plan Crecimiento Inteligente IA o superior.'
      USING ERRCODE = '42501';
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

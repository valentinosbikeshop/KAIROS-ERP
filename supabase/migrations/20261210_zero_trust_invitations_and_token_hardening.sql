-- ============================================================================
-- FIGURA ERP — Migración Zero-Trust v7.0 (2026-12-10):
-- 1. Tabla public.organization_invitations (tokens criptográficos de uso único)
-- 2. Rotación inmediata de todos los organizations.invite_code legados/predecibles
-- 3. Neutralización de invite_code en handle_new_user() (anti-bypass GoTrue)
-- 4. Inmutabilidad de invite_code en guard_organizations_update()
-- 100% Idempotente y No-Destructiva.
-- ============================================================================

-- 1. Tabla de invitaciones criptográficas de uso único
CREATE TABLE IF NOT EXISTS public.organization_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  invited_email TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'comercial' CHECK (
    role IN (
      'owner',
      'admin',
      'comercial',
      'finanzas',
      'operaciones',
      'contador_lectura',
      'member'
    )
  ),
  token_hash TEXT NOT NULL UNIQUE,
  token_hint TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'redeeming', 'accepted', 'revoked', 'expired')
  ),
  expires_at TIMESTAMPTZ NOT NULL,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_by_email TEXT,
  used_at TIMESTAMPTZ,
  used_by_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_org_invitations_org_status
  ON public.organization_invitations (organization_id, status);

CREATE INDEX IF NOT EXISTS idx_org_invitations_email
  ON public.organization_invitations (invited_email);

ALTER TABLE public.organization_invitations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "mfa_enforce_organization_invitations" ON public.organization_invitations;
CREATE POLICY "mfa_enforce_organization_invitations" ON public.organization_invitations
  AS RESTRICTIVE
  FOR ALL
  TO authenticated
  USING (public.check_mfa_assurance_strict())
  WITH CHECK (public.check_mfa_assurance_strict());

DROP POLICY IF EXISTS "organization_invitations_select_super_admin" ON public.organization_invitations;
CREATE POLICY "organization_invitations_select_super_admin" ON public.organization_invitations
  FOR SELECT
  TO authenticated
  USING (public.is_super_admin());

-- 2. Rotación inmediata de todos los invite_code legados/predecibles a sentinela inerte de 192 bits
UPDATE public.organizations
SET invite_code = 'LOCKED-' || UPPER(ENCODE(gen_random_bytes(24), 'hex'))
WHERE invite_code IS NULL OR invite_code NOT LIKE 'LOCKED-%';

-- 3. Neutralizar invite_code en public.handle_new_user() para impedir auto-vinculación vía GoTrue signUp directo
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  hq_org_id UUID;
  duo_org_id UUID;
BEGIN
  SELECT id INTO hq_org_id FROM public.organizations WHERE slug = 'figura-hq' LIMIT 1;
  SELECT id INTO duo_org_id FROM public.organizations WHERE slug = 'duo-producciones' LIMIT 1;

  IF LOWER(COALESCE(NEW.email, '')) = 'valentinosbikeshop@gmail.com' THEN
    INSERT INTO public.profiles (id, email, role, status, organization_id, is_super_admin)
    VALUES (NEW.id, NEW.email, 'owner', 'active', COALESCE(hq_org_id, duo_org_id), true)
    ON CONFLICT (id) DO UPDATE
      SET role = 'owner',
          status = 'active',
          organization_id = COALESCE(hq_org_id, duo_org_id),
          is_super_admin = true;
  ELSE
    -- Zero-Trust: cualquier registro directo fuera de /api/auth/redeem-invite o /api/auth/register-owner
    -- queda estrictamente pendiente y sin organización asignada (ignora raw_user_meta_data->>'invite_code').
    INSERT INTO public.profiles (id, email, role, status, organization_id, is_super_admin)
    VALUES (NEW.id, NEW.email, 'member', 'pending', NULL, false)
    ON CONFLICT (id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

-- 4. Endurecer guard_organizations_update() haciendo invite_code inmutable desde cliente directo
--    y preservando intactas las reglas de plan-gating de 20261205_essential_pdf_logo_trigger.sql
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

  -- Resolver entitlements vigentes de la organización desde OLD (alineado con brandingCapabilities)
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

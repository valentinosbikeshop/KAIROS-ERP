-- ============================================================================
-- FIGURA ERP — Migración: Hogar Super Admin (FIGURA SpA), Blindaje Anti-Demo
-- y Motor Financiero/Tributario Autónomo (/saas-hq)
-- 100% idempotente. Preserva intactos todos los datos de DUO Producciones y clientes.
-- ============================================================================

-- 1. Crear entidad propia del Fundador / SaaS: FIGURA SpA (figura-hq)
INSERT INTO public.organizations (
  name,
  slug,
  invite_code,
  legal_name,
  rut,
  subtitle,
  location,
  contact_email,
  contact_phone,
  bank_info,
  is_demo,
  is_active,
  is_exempt,
  industry_type,
  theme_preset,
  operation_mode,
  onboarding_completed,
  subscription_tier,
  subscription_status,
  tax_regime
)
VALUES (
  'FIGURA SpA',
  'figura-hq',
  'FIGURA-HQ-2026',
  'FIGURA SpA',
  NULL,
  'ARQUITECTURA FINANCIERA SAAS · CENTRO DE COMANDO',
  'Santiago, Chile',
  'valentinosbikeshop@gmail.com',
  NULL,
  jsonb_build_object(
    '__saas_config',
    jsonb_build_object(
      'industry_type', 'consultoria_juridico',
      'theme_preset', 'obsidian_gold',
      'operation_mode', 'project',
      'onboarding_completed', true,
      'is_exempt', true,
      'subscription_tier', 'scale',
      'subscription_status', 'active',
      'selected_modules', jsonb_build_array(
        'mod_unlimited_projects',
        'mod_pdf_quotes',
        'mod_transactions_sii',
        'mod_consolidation_retail',
        'mod_ai_suite',
        'mod_analytics_excel',
        'mod_team_branding'
      ),
      'tax_regime', 'afecto_iva',
      'min_margin_pct', 20
    )
  ),
  false,
  true,
  true,
  'consultoria_juridico',
  'obsidian_gold',
  'project',
  true,
  'scale',
  'active',
  'afecto_iva'
)
ON CONFLICT (slug) DO UPDATE
SET
  is_demo = false,
  is_active = true,
  is_exempt = true,
  onboarding_completed = true,
  subscription_tier = 'scale',
  subscription_status = 'active',
  tax_regime = 'afecto_iva';

-- 2. Reparación inmediata de perfiles oficiales atrapados en organizaciones Demo
DO $$
DECLARE
  hq_org_id UUID;
BEGIN
  SELECT id INTO hq_org_id FROM public.organizations WHERE slug = 'figura-hq' LIMIT 1;

  IF hq_org_id IS NOT NULL THEN
    UPDATE public.profiles
    SET
      organization_id = hq_org_id,
      status = 'active',
      is_super_admin = true
    WHERE lower(email) = 'valentinosbikeshop@gmail.com'
       OR is_super_admin = true;
  END IF;

  -- Cualquier otro perfil oficial (no demo) que por error apunte a un tenant is_demo=true queda desvinculado del demo
  UPDATE public.profiles p
  SET organization_id = NULL,
      status = CASE WHEN p.status = 'active' THEN 'pending' ELSE p.status END
  FROM public.organizations o
  WHERE p.organization_id = o.id
    AND o.is_demo = true
    AND lower(coalesce(p.email, '')) NOT IN ('demo@duoproducciones-erp.cl', 'demo@kairos-erp.cl')
    AND p.is_super_admin = false;
END $$;

-- 3. Trigger Guardián en BD: prohíbe que cualquier cuenta oficial quede asignada a is_demo = true
CREATE OR REPLACE FUNCTION public.prevent_official_profile_in_demo()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  target_is_demo BOOLEAN;
  hq_org_id UUID;
BEGIN
  IF NEW.organization_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF lower(coalesce(NEW.email, '')) IN ('demo@duoproducciones-erp.cl', 'demo@kairos-erp.cl') THEN
    RETURN NEW;
  END IF;

  SELECT is_demo INTO target_is_demo
  FROM public.organizations
  WHERE id = NEW.organization_id;

  IF coalesce(target_is_demo, false) = true THEN
    IF coalesce(NEW.is_super_admin, false) = true OR lower(coalesce(NEW.email, '')) = 'valentinosbikeshop@gmail.com' THEN
      SELECT id INTO hq_org_id FROM public.organizations WHERE slug = 'figura-hq' LIMIT 1;
      IF hq_org_id IS NOT NULL THEN
        NEW.organization_id := hq_org_id;
        NEW.is_super_admin := true;
        NEW.status := 'active';
        RETURN NEW;
      END IF;
    END IF;
    RAISE EXCEPTION 'Una cuenta oficial del servicio no puede asignarse a una organización Demo (is_demo=true).';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_official_profile_in_demo ON public.profiles;
CREATE TRIGGER trg_prevent_official_profile_in_demo
BEFORE INSERT OR UPDATE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.prevent_official_profile_in_demo();

-- 4. Tablas del Centro Financiero y Operación Autónoma FIGURA SpA (/saas-hq)

-- 4.1 Proveedores y Suscripciones Cloud Recurrentes
CREATE TABLE IF NOT EXISTS public.saas_recurring_vendors (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  currency TEXT NOT NULL CHECK (currency IN ('USD', 'CLP')),
  default_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
  billing_day INTEGER NOT NULL DEFAULT 1 CHECK (billing_day >= 1 AND billing_day <= 28),
  tax_treatment TEXT NOT NULL CHECK (tax_treatment IN ('dte_46_cambio_sujeto', 'factura_afecta_cl', 'invoice_sin_rut_alerta', 'factura_exenta_cl')),
  vendor_rut TEXT NOT NULL DEFAULT '55.555.555-5',
  is_active BOOLEAN NOT NULL DEFAULT false,
  tax_guide TEXT,
  billing_url TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.saas_recurring_vendors ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS saas_recurring_vendors_select_super ON public.saas_recurring_vendors;
CREATE POLICY saas_recurring_vendors_select_super ON public.saas_recurring_vendors
  FOR SELECT USING (public.is_super_admin());
DROP POLICY IF EXISTS saas_recurring_vendors_insert_super ON public.saas_recurring_vendors;
CREATE POLICY saas_recurring_vendors_insert_super ON public.saas_recurring_vendors
  FOR INSERT WITH CHECK (public.is_super_admin());
DROP POLICY IF EXISTS saas_recurring_vendors_update_super ON public.saas_recurring_vendors;
CREATE POLICY saas_recurring_vendors_update_super ON public.saas_recurring_vendors
  FOR UPDATE USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());
DROP POLICY IF EXISTS saas_recurring_vendors_delete_super ON public.saas_recurring_vendors;
CREATE POLICY saas_recurring_vendors_delete_super ON public.saas_recurring_vendors
  FOR DELETE USING (public.is_super_admin());

-- Seed idempotente de suscripciones oficiales del proyecto
INSERT INTO public.saas_recurring_vendors (id, name, category, currency, default_amount, billing_day, tax_treatment, vendor_rut, is_active, tax_guide, billing_url)
VALUES
  ('supabase_pro', 'Supabase Pro', 'Base de Datos & Auth', 'USD', 25.00, 5, 'dte_46_cambio_sujeto', '55.555.555-5', false, 'Registrar RUT SpA en Organization -> Billing -> Tax ID para cobro neto USD y emitir DTE 46 al RUT 55.555.555-5.', 'https://supabase.com/dashboard'),
  ('vercel_pro', 'Vercel Pro', 'Hosting & Edge Cron', 'USD', 20.00, 10, 'dte_46_cambio_sujeto', '55.555.555-5', false, 'En Vercel Team Settings -> Billing -> Tax ID ingresar RUT SpA (VAT Registered) para evitar recargo 19% tarjeta + emitir DTE 46.', 'https://vercel.com/dashboard'),
  ('gemini_api', 'Google Gemini API / Cloud', 'Inteligencia Artificial & OCR', 'USD', 0.00, 1, 'dte_46_cambio_sujeto', '55.555.555-5', true, 'Telemetría automática desde tokens reales. Si factura Google Chile SpA en CLP, cambiar a Factura Afecta Nacional (DTE 33).', 'https://aistudio.google.com/'),
  ('khipu_gateway', 'Comisión Pasarela Khipu', 'Recaudación CLP', 'CLP', 0.00, 1, 'factura_afecta_cl', '76.197.434-7', true, 'Se calcula automáticamente por cada pago confirmado en webhook Khipu. Emite DTE 33 nacional con 19% IVA Crédito directo.', 'https://khipu.com/'),
  ('nic_chile', 'Dominio Oficial NIC.cl (.cl)', 'Dominio & DNS', 'CLP', 9950.00, 15, 'factura_afecta_cl', '60.910.000-1', false, 'Boleta o Factura nacional afecta a IVA al renovar dominio .cl.', 'https://www.nic.cl/'),
  ('resend_email', 'Resend Email Transaccional', 'Alertas F29 & Cobranza', 'USD', 20.00, 15, 'dte_46_cambio_sujeto', '55.555.555-5', false, 'Capa gratuita hasta 3.000 correos/mes. Al pasar a Pro USD $20, registrar RUT SpA + DTE 46.', 'https://resend.com/'),
  ('dte_accounting', 'Software DTE / Contabilidad SII', 'Cumplimiento Tributario', 'CLP', 19990.00, 28, 'factura_afecta_cl', '76.000.000-0', false, 'Factura electrónica mensual nacional afecta a 19% IVA Crédito Fiscal.', 'https://www.sii.cl/')
ON CONFLICT (id) DO NOTHING;

-- 4.2 Libro Mayor de Egresos y Facturas Consolidadas
CREATE TABLE IF NOT EXISTS public.saas_expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  period_ym TEXT NOT NULL,
  vendor_id TEXT REFERENCES public.saas_recurring_vendors(id) ON DELETE SET NULL,
  provider_name TEXT NOT NULL,
  provider_rut_or_tax_id TEXT NOT NULL DEFAULT '55.555.555-5',
  category TEXT NOT NULL DEFAULT 'Infraestructura Cloud',
  tax_treatment TEXT NOT NULL CHECK (tax_treatment IN ('dte_46_cambio_sujeto', 'factura_afecta_cl', 'invoice_sin_rut_alerta', 'factura_exenta_cl')),
  invoice_number TEXT,
  currency TEXT NOT NULL CHECK (currency IN ('USD', 'CLP')),
  amount_original NUMERIC(14,4) NOT NULL DEFAULT 0,
  fx_rate_clp NUMERIC(12,4) NOT NULL DEFAULT 1,
  net_clp BIGINT NOT NULL DEFAULT 0,
  iva_credito_clp BIGINT NOT NULL DEFAULT 0,
  iva_cambio_sujeto_cod39_clp BIGINT NOT NULL DEFAULT 0,
  total_clp BIGINT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'accrued' CHECK (status IN ('accrued', 'verified_ocr', 'paid')),
  source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('recurring_auto', 'telemetry_ai', 'khipu_fee', 'ocr_upload', 'inbound_email', 'manual')),
  dte46_folio TEXT,
  due_date DATE,
  paid_at TIMESTAMPTZ,
  notes TEXT,
  raw_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_saas_expenses_period ON public.saas_expenses(period_ym);
CREATE UNIQUE INDEX IF NOT EXISTS idx_saas_expenses_unique_auto_vendor
  ON public.saas_expenses(period_ym, vendor_id)
  WHERE vendor_id IS NOT NULL AND source IN ('recurring_auto', 'telemetry_ai');
ALTER TABLE public.saas_expenses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS saas_expenses_select_super ON public.saas_expenses;
CREATE POLICY saas_expenses_select_super ON public.saas_expenses
  FOR SELECT USING (public.is_super_admin());
DROP POLICY IF EXISTS saas_expenses_insert_super ON public.saas_expenses;
CREATE POLICY saas_expenses_insert_super ON public.saas_expenses
  FOR INSERT WITH CHECK (public.is_super_admin());
DROP POLICY IF EXISTS saas_expenses_update_super ON public.saas_expenses;
CREATE POLICY saas_expenses_update_super ON public.saas_expenses
  FOR UPDATE USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());
DROP POLICY IF EXISTS saas_expenses_delete_super ON public.saas_expenses;
CREATE POLICY saas_expenses_delete_super ON public.saas_expenses
  FOR DELETE USING (public.is_super_admin());

-- 4.3 Telemetría Agregada Diaria de Consumo Gemini API por Organización
CREATE TABLE IF NOT EXISTS public.saas_ai_usage_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usage_date DATE NOT NULL,
  organization_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL,
  task_key TEXT NOT NULL,
  model TEXT NOT NULL,
  calls_count INTEGER NOT NULL DEFAULT 0,
  prompt_tokens BIGINT NOT NULL DEFAULT 0,
  output_tokens BIGINT NOT NULL DEFAULT 0,
  estimated_cost_usd NUMERIC(14,6) NOT NULL DEFAULT 0,
  estimated_cost_clp BIGINT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (usage_date, organization_id, task_key, model)
);
CREATE INDEX IF NOT EXISTS idx_saas_ai_usage_date ON public.saas_ai_usage_ledger(usage_date DESC);
ALTER TABLE public.saas_ai_usage_ledger ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS saas_ai_usage_select_super ON public.saas_ai_usage_ledger;
CREATE POLICY saas_ai_usage_select_super ON public.saas_ai_usage_ledger
  FOR SELECT USING (public.is_super_admin());
DROP POLICY IF EXISTS saas_ai_usage_insert_super ON public.saas_ai_usage_ledger;
CREATE POLICY saas_ai_usage_insert_super ON public.saas_ai_usage_ledger
  FOR INSERT WITH CHECK (public.is_super_admin());
DROP POLICY IF EXISTS saas_ai_usage_update_super ON public.saas_ai_usage_ledger;
CREATE POLICY saas_ai_usage_update_super ON public.saas_ai_usage_ledger
  FOR UPDATE USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- 4.4 Períodos Tributarios F29 Mensuales (SpA Afecta a IVA)
CREATE TABLE IF NOT EXISTS public.saas_tax_periods (
  period_ym TEXT PRIMARY KEY,
  ppm_rate_pct NUMERIC(5,2) NOT NULL DEFAULT 1.00,
  remanente_manual_clp BIGINT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'ready_to_pay', 'paid')),
  f29_folio TEXT,
  paid_amount_clp BIGINT,
  paid_at TIMESTAMPTZ,
  last_reminder_sent_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.saas_tax_periods ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS saas_tax_periods_select_super ON public.saas_tax_periods;
CREATE POLICY saas_tax_periods_select_super ON public.saas_tax_periods
  FOR SELECT USING (public.is_super_admin());
DROP POLICY IF EXISTS saas_tax_periods_insert_super ON public.saas_tax_periods;
CREATE POLICY saas_tax_periods_insert_super ON public.saas_tax_periods
  FOR INSERT WITH CHECK (public.is_super_admin());
DROP POLICY IF EXISTS saas_tax_periods_update_super ON public.saas_tax_periods;
CREATE POLICY saas_tax_periods_update_super ON public.saas_tax_periods
  FOR UPDATE USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- 4.5 Cola SII de Documentos Tributarios Electrónicos (DTE 33/39 Ventas y DTE 46 Compras Extranjeras)
CREATE TABLE IF NOT EXISTS public.saas_dte_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  period_ym TEXT NOT NULL,
  direction TEXT NOT NULL CHECK (direction IN ('sale', 'purchase_foreign')),
  dte_type INTEGER NOT NULL CHECK (dte_type IN (33, 39, 46)),
  billing_payment_id UUID,
  expense_id UUID,
  organization_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL,
  counterparty_rut TEXT NOT NULL DEFAULT '55.555.555-5',
  counterparty_name TEXT NOT NULL,
  description TEXT NOT NULL,
  neto_clp BIGINT NOT NULL DEFAULT 0,
  iva_clp BIGINT NOT NULL DEFAULT 0,
  total_clp BIGINT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending_sii' CHECK (status IN ('pending_sii', 'emitted', 'exempt')),
  sii_folio TEXT,
  emitted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_saas_dte_queue_status ON public.saas_dte_queue(status, period_ym);
ALTER TABLE public.saas_dte_queue ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS saas_dte_queue_select_super ON public.saas_dte_queue;
CREATE POLICY saas_dte_queue_select_super ON public.saas_dte_queue
  FOR SELECT USING (public.is_super_admin());
DROP POLICY IF EXISTS saas_dte_queue_insert_super ON public.saas_dte_queue;
CREATE POLICY saas_dte_queue_insert_super ON public.saas_dte_queue
  FOR INSERT WITH CHECK (public.is_super_admin());
DROP POLICY IF EXISTS saas_dte_queue_update_super ON public.saas_dte_queue;
CREATE POLICY saas_dte_queue_update_super ON public.saas_dte_queue
  FOR UPDATE USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- 4.6 Bitácora de Automatizaciones (Cron, Resend, Webhooks)
CREATE TABLE IF NOT EXISTS public.saas_automation_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_type TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('sent', 'simulated', 'skipped', 'error')),
  recipient TEXT,
  subject TEXT,
  summary TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_saas_automation_logs_created ON public.saas_automation_logs(created_at DESC);
ALTER TABLE public.saas_automation_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS saas_automation_logs_select_super ON public.saas_automation_logs;
CREATE POLICY saas_automation_logs_select_super ON public.saas_automation_logs
  FOR SELECT USING (public.is_super_admin());
DROP POLICY IF EXISTS saas_automation_logs_insert_super ON public.saas_automation_logs;
CREATE POLICY saas_automation_logs_insert_super ON public.saas_automation_logs
  FOR INSERT WITH CHECK (public.is_super_admin());

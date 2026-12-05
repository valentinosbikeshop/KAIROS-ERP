-- ============================================================================
-- FIGURA ERP — Migración v4: Launch Readiness, Precios Competitivos CLP (IVA incl.),
-- Regla de Renovación Anual por UF Observada (Banco Central) y Contratos M3/M4
-- 100% Idempotente y No-Destructiva. Preserva intacta a DUO Producciones.
-- ============================================================================

-- 1. Columnas de vigencia anual CLP fija, tarifa bloqueada del ciclo y línea base UF observada en public.organizations
ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS subscription_annual_anchor_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS subscription_uf_baseline NUMERIC,
  ADD COLUMN IF NOT EXISTS subscription_locked_price_clp INTEGER;

ALTER TABLE public.organizations
  ALTER COLUMN uf_rate_clp SET DEFAULT 41426.11,
  ALTER COLUMN usd_rate_clp SET DEFAULT 1037.91;

-- 2. Columnas en public.events para integración opcional de datos bancarios (desmarcada por defecto) y metadata de cotización
ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS include_company_bank_details BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS quote_metadata JSONB;

-- 3. Endurecer public.guard_organizations_update() incluyendo subscription_annual_anchor_at, subscription_uf_baseline y subscription_locked_price_clp
CREATE OR REPLACE FUNCTION public.guard_organizations_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF current_setting('role', true) = 'service_role' OR public.is_super_admin() THEN
    RETURN NEW;
  END IF;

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

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_organizations_update ON public.organizations;
CREATE TRIGGER trg_guard_organizations_update
  BEFORE UPDATE ON public.organizations
  FOR EACH ROW EXECUTE FUNCTION public.guard_organizations_update();

-- 4. Catálogo v4 definitivo en public.subscription_plans (CLP IVA incl., CLP fijo 12 meses + renovación anual UF observada)
INSERT INTO public.subscription_plans (
  id, name, tagline, description, price_clp, is_recommended, badge_text,
  max_projects, max_costs, max_users, ai_calls_limit, included_modules, features, sort_order, is_active
) VALUES
(
  'free',
  'Semilla',
  'Para validar tu estructura inicial sin costo',
  'Organiza tus primeros presupuestos con cálculo neto/IVA SII automático. Ideal para probar la plataforma antes de escalar.',
  0,
  false,
  'Gratis',
  2,
  25,
  1,
  0,
  '[]'::jsonb,
  '["Hasta 2 proyectos activos en simultáneo","Hasta 25 ítems o tarifas en catálogo maestro","1 usuario administrador","Cálculo automático Neto, IVA 19%, Exento y Margen real","Resguardo histórico garantizado (nunca pierdes datos)"]'::jsonb,
  1,
  true
),
(
  'essential',
  'Operación Esencial',
  'Cotizador PDF, consolidación, caja SII y Suite IA Inicial',
  'Pensado para empresas en marcha que necesitan emitir propuestas PDF con sus datos bancarios, agrupar partidas padre/hijo, controlar abonos/F29 e iniciar con IA y OCR. CLP fijo 12 meses con renovación anual según UF observada.',
  39990,
  false,
  'Inicial',
  20,
  150,
  2,
  30,
  '["mod_pdf_quotes","mod_transactions_sii","mod_consolidation_retail","mod_ai_suite"]'::jsonb,
  '["Hasta 20 proyectos nuevos al mes y 150 tarifas","2 usuarios en tu espacio","Cotizador PDF + Portal web con tus datos bancarios","Consolidación padre/hijo, recetas y prorrateo por unidad","Abonos, Gastos Reales SII, F29 y 30 consultas IA + OCR/mes"]'::jsonb,
  2,
  true
),
(
  'growth',
  'Crecimiento Inteligente IA',
  'Ilimitado + IA Pro + OCR + Analítica P&L y Logo propio',
  'La opción más rentable: automatiza cotizaciones desde PDF/Excel/Fotos con IA, domina tu IVA F29 con conciliador bancario/RCV, luce tu logo y protege tu margen neto. CLP fijo 12 meses con renovación anual según UF observada.',
  79990,
  true,
  'Recomendado',
  NULL,
  NULL,
  5,
  250,
  '["mod_unlimited_projects","mod_pdf_quotes","mod_transactions_sii","mod_consolidation_retail","mod_ai_suite","mod_analytics_excel"]'::jsonb,
  '["Proyectos y catálogo maestro ILIMITADOS","Hasta 5 usuarios colaboradores + logo propio en PDF y Portal","Suite IA Pro (250 consultas/mes) + OCR PDF, Excel y Fotos","Asesor CFO IA, Optimizador de Márgenes y Consolidación avanzada","Conciliador Cartola/RCV SII, Analítica P&L y Excel contable F29"]'::jsonb,
  3,
  true
),
(
  'scale',
  'Corporativo & Escala',
  'Equipo ilimitado, RBAC, auditoría, Marca Blanca 100% y 800 IA',
  'Para productoras, constructoras, consultoras y operaciones consolidadas que exigen roles granulares, auditoría, aprobación de márgenes y Marca Blanca 100%. CLP fijo 12 meses con renovación anual según UF observada.',
  139990,
  false,
  'Enterprise',
  NULL,
  NULL,
  NULL,
  800,
  '["mod_unlimited_projects","mod_pdf_quotes","mod_transactions_sii","mod_consolidation_retail","mod_ai_suite","mod_analytics_excel","mod_team_branding"]'::jsonb,
  '["Todo lo de Crecimiento Inteligente IA incluido","Usuarios ILIMITADOS con roles granulares (RBAC) y auditoría","800 consultas IA/mes con prioridad CFO y control de margen mínimo","Marca Blanca 100% (sin huella FIGURA, pie legal y multi-cuenta)","Gobernanza avanzada, centros de costo y soporte prioritario"]'::jsonb,
  4,
  true
)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  tagline = EXCLUDED.tagline,
  description = EXCLUDED.description,
  price_clp = EXCLUDED.price_clp,
  is_recommended = EXCLUDED.is_recommended,
  badge_text = EXCLUDED.badge_text,
  max_projects = EXCLUDED.max_projects,
  max_costs = EXCLUDED.max_costs,
  max_users = EXCLUDED.max_users,
  ai_calls_limit = EXCLUDED.ai_calls_limit,
  included_modules = EXCLUDED.included_modules,
  features = EXCLUDED.features,
  sort_order = EXCLUDED.sort_order,
  is_active = EXCLUDED.is_active,
  updated_at = now();

-- 5. Catálogo v4 definitivo en public.subscription_addons (A tu Medida)
INSERT INTO public.subscription_addons (
  id, name, description, price_clp, category, ai_calls_bonus, sort_order, is_active
) VALUES
(
  'base_custom',
  'Plataforma Activa Base',
  'Acceso base al ERP personalizado para tu rubro: hasta 8 proyectos activos, 60 tarifas maestras y 1 usuario.',
  16990,
  'base',
  0,
  0,
  true
),
(
  'mod_pdf_quotes',
  'Cotizador PDF Ejecutivo & Portal Cliente',
  'Genera propuestas comerciales en PDF y enlaces de aprobación web (/q) con tus datos bancarios.',
  11990,
  'module',
  0,
  1,
  true
),
(
  'mod_transactions_sii',
  'Flujo de Caja, Abonos, Cartola RCV y F29',
  'Control de abonos de clientes, gastos reales rendidos, retención boletas 15,25%, conciliador SII y cálculo F29.',
  11990,
  'module',
  0,
  2,
  true
),
(
  'mod_consolidation_retail',
  'Consolidación, Recetas y Modo Retail',
  'Agrupa ítems padre/hijo, escandallos y prorrateo unitario ocultando el desglose interno al cliente.',
  14990,
  'module',
  0,
  3,
  true
),
(
  'mod_unlimited_projects',
  'Proyectos y Catálogo Ilimitados',
  'Elimina los topes de proyectos activos y tarifas maestras en tu organización.',
  21990,
  'module',
  0,
  4,
  true
),
(
  'mod_analytics_excel',
  'Analítica P&L & Exportación Excel Contable',
  'Dashboards de rentabilidad neta mensual, distribución de costos y descarga de libro Excel + F29.',
  21990,
  'module',
  0,
  5,
  true
),
(
  'mod_ai_suite',
  'Suite IA + OCR Documental (180 créditos/mes)',
  'Asistente de borradores, desglose automático de costos, optimizador de márgenes, asesor CFO y OCR de PDF/Excel/Fotos.',
  29990,
  'module',
  180,
  6,
  true
),
(
  'mod_team_branding',
  'Equipo Multi-Usuario, RBAC & Marca Blanca 100%',
  'Habilita hasta 8 usuarios con roles, auditoría y documentos 100% Marca Blanca sin huella externa.',
  34990,
  'module',
  0,
  7,
  true
)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  price_clp = EXCLUDED.price_clp,
  category = EXCLUDED.category,
  ai_calls_bonus = EXCLUDED.ai_calls_bonus,
  sort_order = EXCLUDED.sort_order,
  is_active = EXCLUDED.is_active,
  updated_at = now();

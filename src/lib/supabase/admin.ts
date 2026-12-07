import { createClient } from '@supabase/supabase-js';
import { createServerClient } from '@supabase/ssr';
import type { NextRequest } from 'next/server';
import { DEMO_USER_EMAIL, FIGURA_HQ_ORG_SLUG, SUPER_ADMIN_EMAIL } from '@/lib/constants';
import { EMAIL_MFA_COOKIE_NAME, verifyEmailMfaCookie } from '@/lib/mfa-email-token';
import { DEFAULT_PLANS } from '@/lib/entitlements';
import { getNextSantiagoMonthStartIso } from '@/lib/santiago-date';
import type { LogAuditInput } from '@/lib/audit';
import type {
  Database,
  IndustryType,
  Organization,
  Profile,
  SubscriptionTier,
} from '@/types/database';

if (typeof window !== 'undefined' && typeof process?.versions?.node === 'undefined') {
  throw new Error(
    'SECURITY: src/lib/supabase/admin.ts es estrictamente server-only y no puede ejecutarse en el navegador.'
  );
}

const VALID_DEMO_INDUSTRIES = new Set<IndustryType>([
  'eventos_banqueteria',
  'marketing_audiovisual',
  'construccion_arquitectura',
  'catering_foodservice',
  'ferias_stands_b2b',
  'maestranza_muebles',
  'ingenieria_hvac',
  'consultoria_juridico',
  'turismo_mice',
]);

const DEMO_ORG_LABELS: Record<IndustryType, { name: string; slug: string; email: string }> = {
  eventos_banqueteria: {
    name: 'Productora Horizonte (Demo)',
    slug: 'eventos-horizonte-demo',
    email: 'contacto@eventos-demo.cl',
  },
  marketing_audiovisual: {
    name: 'Estudio Vértice Creative (Demo)',
    slug: 'vertice-creative-demo',
    email: 'contacto@vertice-demo.cl',
  },
  construccion_arquitectura: {
    name: 'Constructora Cordillera (Demo)',
    slug: 'constructora-cordillera-demo',
    email: 'contacto@cordillera-demo.cl',
  },
  catering_foodservice: {
    name: 'Atelier Gastronómico Sur (Demo)',
    slug: 'atelier-gastronomico-demo',
    email: 'contacto@atelier-demo.cl',
  },
  ferias_stands_b2b: {
    name: 'ExpoStand Arquitectura (Demo)',
    slug: 'expostand-b2b-demo',
    email: 'contacto@expostand-demo.cl',
  },
  maestranza_muebles: {
    name: 'Maestranza Austral (Demo)',
    slug: 'maestranza-austral-demo',
    email: 'contacto@maestranza-demo.cl',
  },
  ingenieria_hvac: {
    name: 'TermoClima Ingeniería (Demo)',
    slug: 'termoclima-hvac-demo',
    email: 'contacto@termoclima-demo.cl',
  },
  consultoria_juridico: {
    name: 'B&R Consultores (Demo)',
    slug: 'br-consultores-demo',
    email: 'contacto@consultores-demo.cl',
  },
  turismo_mice: {
    name: 'Andes MICE & Travel (Demo)',
    slug: 'andes-mice-demo',
    email: 'contacto@andesmice-demo.cl',
  },
};

const VALID_DEMO_PLANS = new Set<Exclude<SubscriptionTier, 'custom'>>([
  'free',
  'essential',
  'growth',
  'scale',
]);

function resolveDemoIndustryFromRequest(req: NextRequest): IndustryType {
  const raw =
    req.headers.get('x-figura-demo-industry')?.trim() ||
    req.cookies.get('figura_demo_industry')?.value?.trim() ||
    '';
  if (VALID_DEMO_INDUSTRIES.has(raw as IndustryType)) {
    return raw as IndustryType;
  }
  return 'eventos_banqueteria';
}

export function resolveDemoPlanFromRequest(req: NextRequest): Exclude<SubscriptionTier, 'custom'> {
  const raw =
    req.headers.get('x-figura-demo-plan')?.trim() ||
    req.cookies.get('figura_demo_plan')?.value?.trim() ||
    '';
  if (VALID_DEMO_PLANS.has(raw as Exclude<SubscriptionTier, 'custom'>)) {
    return raw as Exclude<SubscriptionTier, 'custom'>;
  }
  return 'growth';
}

function buildLocalDemoAuthenticatedContext(req: NextRequest): AuthenticatedContext {
  const demoOrgId = 'd0000000-0000-4000-8000-000000000000';
  const demoUserId = 'd0000000-0000-4000-8000-000000000099';
  const demoIndustry = resolveDemoIndustryFromRequest(req);
  const demoPlan = resolveDemoPlanFromRequest(req);
  const planDef = DEFAULT_PLANS.find((p) => p.id === demoPlan) || DEFAULT_PLANS[2];
  const selectedModules = [...(planDef?.included_modules || [])];
  const demoMeta = DEMO_ORG_LABELS[demoIndustry];
  return {
    userId: demoUserId,
    email: 'visitante@figura-sandbox.cl',
    profile: {
      id: demoUserId,
      email: 'visitante@figura-sandbox.cl',
      role: 'admin',
      status: 'active',
      organization_id: demoOrgId,
      is_super_admin: false,
      full_name: 'Visitante Demo',
      created_at: new Date().toISOString(),
    },
    organization: {
      id: demoOrgId,
      name: demoMeta.name,
      slug: demoMeta.slug,
      invite_code: '',
      legal_name: demoMeta.name,
      rut: '76.890.123-6',
      subtitle: 'SANDBOX LOCAL',
      location: 'Santiago, Chile',
      contact_email: demoMeta.email,
      contact_phone: '+56 9 8420 1190',
      bank_info: {
        __saas_config: {
          industry_type: demoIndustry,
          theme_preset: 'obsidian_gold',
          operation_mode: 'project',
          onboarding_completed: true,
          is_exempt: false,
          subscription_tier: demoPlan,
          subscription_status: 'active',
          selected_modules: selectedModules,
          current_period_start: null,
          current_period_end: null,
          ai_calls_used: 0,
          ai_calls_reset_at: getNextSantiagoMonthStartIso(),
        },
      },
      industry_type: demoIndustry,
      subscription_tier: demoPlan,
      subscription_status: 'active',
      selected_modules: selectedModules,
      is_demo: true,
      is_active: true,
      max_demo_events: 10,
      max_demo_costs: 25,
      created_at: new Date().toISOString(),
    },
  };
}

/**
 * Creates a privileged Supabase Admin client using SUPABASE_SERVICE_ROLE_KEY.
 * MUST ONLY BE CALLED ON THE SERVER (Route Handlers / Server Actions).
 */
export function createAdminClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      'Faltan variables de entorno NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en el servidor.'
    );
  }

  return createClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

/**
 * Garantiza que exista la organización hogar del Super Admin ("FIGURA SpA", slug: figura-hq)
 * y la retorna. 100% idempotente.
 */
export async function ensureFiguraHqOrganization(
  adminClient?: ReturnType<typeof createAdminClient>
): Promise<Organization | null> {
  const admin = adminClient || createAdminClient();
  const { data: existing } = await admin
    .from('organizations')
    .select('*')
    .eq('slug', FIGURA_HQ_ORG_SLUG)
    .maybeSingle();

  if (existing) {
    return existing as Organization;
  }

  const { data: created, error } = await admin
    .from('organizations')
    .insert({
      name: 'FIGURA SpA',
      slug: FIGURA_HQ_ORG_SLUG,
      invite_code: `LOCKED-${Array.from(globalThis.crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase()}`,
      legal_name: 'FIGURA SpA',
      subtitle: 'ARQUITECTURA FINANCIERA SAAS · CENTRO DE COMANDO',
      location: 'Santiago, Chile',
      contact_email: SUPER_ADMIN_EMAIL,
      is_demo: false,
      is_active: true,
      is_exempt: true,
      industry_type: 'consultoria_juridico',
      theme_preset: 'obsidian_gold',
      operation_mode: 'project',
      onboarding_completed: true,
      subscription_tier: 'scale',
      subscription_status: 'active',
      tax_regime: 'afecto_iva',
      bank_info: {
        __saas_config: {
          industry_type: 'consultoria_juridico',
          theme_preset: 'obsidian_gold',
          operation_mode: 'project',
          onboarding_completed: true,
          is_exempt: true,
          subscription_tier: 'scale',
          subscription_status: 'active',
          selected_modules: [
            'mod_unlimited_projects',
            'mod_pdf_quotes',
            'mod_transactions_sii',
            'mod_consolidation_retail',
            'mod_ai_suite',
            'mod_analytics_excel',
            'mod_team_branding',
          ],
          tax_regime: 'afecto_iva',
          min_margin_pct: 20,
        },
      },
    } as any)
    .select('*')
    .single();

  if (error) {
    console.error('Error creating FIGURA HQ organization:', error);
    return null;
  }
  return created as Organization;
}

export { DEMO_USER_EMAIL };

export interface AuthenticatedContext {
  userId: string;
  email: string;
  profile: Profile | null;
  organization: Organization | null;
}

/**
 * Extracts and validates the authenticated user, their profile, and their organization
 * from an incoming NextRequest without trusting any client-supplied tenant IDs.
 */
export async function getAuthenticatedContext(
  req: NextRequest,
  options: { allowLocalDemo?: boolean } = {}
): Promise<AuthenticatedContext | null> {
  const isLocalDemo =
    Boolean(options.allowLocalDemo) &&
    req.cookies.get('figura_local_demo_mode')?.value === '1';

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;

  if (!supabaseUrl || !anonKey) {
    return isLocalDemo ? buildLocalDemoAuthenticatedContext(req) : null;
  }

  const supabase = createServerClient<Database>(supabaseUrl, anonKey, {
    cookies: {
      getAll() {
        return req.cookies.getAll();
      },
      setAll() {},
    },
  });

  try {
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    const hasUnconfirmedEmail =
      user !== null && 'email_confirmed_at' in user && !user.email_confirmed_at;
    if (userError || !user || hasUnconfirmedEmail) {
      if (isLocalDemo) {
        return buildLocalDemoAuthenticatedContext(req);
      }
      return null;
    }

    // Enforce 2FA (AAL2 or complementary verified Email OTP) when the user has a verified MFA factor enrolled
    const hasVerifiedMfa = Boolean(
      Array.isArray(user.factors) && user.factors.some((f) => f.status === 'verified')
    );
    if (hasVerifiedMfa) {
      const { data: aalData, error: aalError } =
        await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aalError || !aalData || aalData.currentLevel !== 'aal2') {
        const emailMfaOk = await verifyEmailMfaCookie(
          req.cookies.get(EMAIL_MFA_COOKIE_NAME)?.value,
          user.id
        );
        if (!emailMfaOk) {
          return null;
        }
      }
    }

    const admin = createAdminClient();
    const { data: profileData } = await admin
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single();

    const profile = (profileData as Profile | null) ?? null;

    let organization: Organization | null = null;
    if (profile?.organization_id) {
      const { data: orgData } = await admin
        .from('organizations')
        .select('*')
        .eq('id', profile.organization_id)
        .single();
      organization = (orgData as Organization | null) ?? null;
    }

    const orgRequiresMfa =
      organization &&
      !organization.is_demo &&
      Boolean(
        organization?.require_mfa !== undefined
          ? organization.require_mfa
          : (organization?.bank_info as any)?.__saas_config?.require_mfa
      );
    const orgOnboardingCompleted =
      organization?.onboarding_completed !== undefined
        ? Boolean(organization.onboarding_completed)
        : Boolean((organization?.bank_info as any)?.__saas_config?.onboarding_completed);
    const isAllowedBeforeMfaEnrollment =
      req.nextUrl.pathname.startsWith('/api/onboarding/') ||
      (req.nextUrl.pathname === '/api/billing/checkout' && !orgOnboardingCompleted);

    if (
      orgRequiresMfa &&
      profile?.status === 'active' &&
      !hasVerifiedMfa &&
      !isAllowedBeforeMfaEnrollment
    ) {
      return null;
    }

    return {
      userId: user.id,
      email: user.email || '',
      profile,
      organization,
    };
  } catch (err) {
    console.error('Error getting authenticated context:', err);
    if (isLocalDemo) {
      return buildLocalDemoAuthenticatedContext(req);
    }
    return null;
  }
}

const SERVER_AUDIT_WRITER_SYMBOL = Symbol.for('figura.serverAuditWriter');

/**
 * Inserta un registro de auditoría desde servidor utilizando service_role.
 * Se registra automáticamente vía Symbol global para que src/lib/audit.ts
 * jamás importe src/lib/supabase/admin.ts ni lo arrastre al bundle cliente.
 */
export async function writeServerAuditLog(
  payload: LogAuditInput
): Promise<{ ok: boolean; id?: string }> {
  if (!payload.organizationId) {
    return { ok: false };
  }

  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from('audit_logs')
      .insert({
        organization_id: payload.organizationId,
        actor_id: payload.actor?.id ?? null,
        actor_email: payload.actor?.email ?? null,
        actor_role: payload.actor?.role ?? null,
        action: payload.action,
        entity_type: payload.entityType,
        entity_id: payload.entityId ?? null,
        entity_label: payload.entityLabel ?? null,
        before_data: payload.before ?? null,
        after_data: payload.after ?? null,
        metadata: payload.metadata ?? null,
        ip_address: payload.ipAddress ?? null,
      })
      .select('id')
      .single();

    if (error) {
      if (error.code !== '42P01' && error.code !== 'PGRST205') {
        console.warn('[audit] No se pudo insertar audit_log:', error.message);
      }
      return { ok: false };
    }

    return { ok: true, id: data?.id };
  } catch (err) {
    console.warn('[audit] Error registrando auditoría server-side:', err);
    return { ok: false };
  }
}

(globalThis as Record<PropertyKey, unknown>)[SERVER_AUDIT_WRITER_SYMBOL] = writeServerAuditLog;

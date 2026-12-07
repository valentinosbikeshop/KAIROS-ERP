'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CreditCard,
  Download,
  FileText,
  Loader2,
  Mail,
  Palette,
  Receipt,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useWorkspaceConfig } from '@/hooks/use-workspace-config';
import { PlansMatrix } from '@/components/billing/plans-matrix';
import { INDUSTRY_BLUEPRINTS, INDUSTRY_LIST, THEME_PRESETS } from '@/lib/industries';
import {
  calculateAnnualUfRenewalClp,
  calculateCheckoutAmountClp,
  DEFAULT_UF_BASELINE_CLP,
  getAnnualRenewalWindow,
} from '@/lib/entitlements';
import { hydrateOrganizationSaas } from '@/lib/saas-storage-client';
import {
  extractTaxFieldErrors,
  normalizeTaxProfile,
  TaxProfileSchema,
} from '@/lib/tax-profile';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { formatChileanNumber, formatCLP, formatDateCL, formatRutCL, cn } from '@/lib/utils';
import type {
  BillingPayment,
  IndustryType,
  ModuleKey,
  OperationMode,
  SubscriptionTier,
  TaxProfileData,
  ThemePreset,
} from '@/types/database';

type BillingDocumentRow = {
  id: string;
  period_ym: string;
  dte_type: 33 | 39;
  billing_payment_id: string | null;
  counterparty_rut: string;
  counterparty_name: string;
  counterparty_email: string | null;
  description: string;
  neto_clp: number;
  iva_clp: number;
  total_clp: number;
  status: string;
  sii_folio: string | null;
  emitted_at: string | null;
  hasPdf: boolean;
  created_at: string;
};

function BillingPageContent() {
  const searchParams = useSearchParams();
  const {
    loading,
    profile,
    organization,
    industry,
    isAdmin,
    isDuoExempt,
    isSuperAdmin,
    isDemo,
    entitlements,
    plans,
    addons,
    khipuReady,
  } = useWorkspaceConfig();
  const canManageBilling =
    !loading && !isDemo && (isAdmin || isSuperAdmin) && profile?.status === 'active';

  const [checkoutLoading, setCheckoutLoading] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [payments, setPayments] = useState<BillingPayment[]>([]);
  const [documents, setDocuments] = useState<BillingDocumentRow[]>([]);
  const [docActionLoading, setDocActionLoading] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);

  // Estado del Perfil Tributario (Boleta 39 vs Factura 33)
  const taxCardRef = useRef<HTMLDivElement | null>(null);
  const mountedRef = useRef(true);
  const taxProfileSeqRef = useRef(0);
  const taxProfileDirtyRef = useRef(false);
  const [taxExpanded, setTaxExpanded] = useState(false);
  const [siiEmissionReady, setSiiEmissionReady] = useState(false);
  const [savingTaxProfile, setSavingTaxProfile] = useState(false);
  const [taxFieldErrors, setTaxFieldErrors] = useState<Record<string, string>>({});
  const [taxProfile, setTaxProfile] = useState<TaxProfileData>({
    billing_doc_type: 'dte_39',
    billing_rut: '',
    billing_legal_name: '',
    billing_giro: '',
    billing_address: '',
    billing_comuna: '',
    billing_email: '',
  });

  // Estado de re-personalización del ERP
  const [industryType, setIndustryType] = useState<IndustryType>(entitlements.industryType);
  const [themePreset, setThemePreset] = useState<ThemePreset>(entitlements.themePreset);
  const [operationMode, setOperationMode] = useState<OperationMode>(entitlements.operationMode);
  const [savingStyle, setSavingStyle] = useState(false);

  useEffect(() => {
    setIndustryType(entitlements.industryType);
    setThemePreset(entitlements.themePreset);
    setOperationMode(entitlements.operationMode);
  }, [entitlements.industryType, entitlements.themePreset, entitlements.operationMode]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const loadPayments = async (signal?: AbortSignal) => {
    try {
      const [payRes, docRes] = await Promise.all([
        fetch('/api/billing/payments', { signal }),
        fetch('/api/billing/documents', { signal }),
      ]);
      if (signal?.aborted || !mountedRef.current) return;
      const payData = await payRes.json().catch(() => ({}));
      if (!signal?.aborted && mountedRef.current && payRes.ok && Array.isArray(payData.payments)) {
        setPayments(payData.payments);
      }
      const docData = await docRes.json().catch(() => ({}));
      if (!signal?.aborted && mountedRef.current && docRes.ok && Array.isArray(docData.documents)) {
        setDocuments(docData.documents);
      }
    } catch {
      // Ignorar abortos o errores transitorios
    }
  };

  const loadTaxProfile = async (signal?: AbortSignal) => {
    const seq = ++taxProfileSeqRef.current;
    try {
      const res = await fetch('/api/billing/tax-profile', { signal });
      if (
        signal?.aborted ||
        !mountedRef.current ||
        seq !== taxProfileSeqRef.current ||
        taxProfileDirtyRef.current
      ) {
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (
        signal?.aborted ||
        !mountedRef.current ||
        seq !== taxProfileSeqRef.current ||
        taxProfileDirtyRef.current
      ) {
        return;
      }
      if (res.ok && data.taxProfile) {
        setTaxProfile({
          billing_doc_type: data.taxProfile.billing_doc_type === 'dte_33' ? 'dte_33' : 'dte_39',
          billing_rut: data.taxProfile.billing_rut || '',
          billing_legal_name: data.taxProfile.billing_legal_name || '',
          billing_giro: data.taxProfile.billing_giro || '',
          billing_address: data.taxProfile.billing_address || '',
          billing_comuna: data.taxProfile.billing_comuna || '',
          billing_email: data.taxProfile.billing_email || '',
        });
        setSiiEmissionReady(Boolean(data.siiEmissionReady));
        if (data.taxProfile.billing_doc_type === 'dte_33') {
          setTaxExpanded(true);
        }
      }
    } catch {
      // Fallback silencioso a datos de organización
    }
  };

  const isPreviewQuery = searchParams.get('preview') === '1';

  useEffect(() => {
    if (loading || !canManageBilling || (isDuoExempt && !(isSuperAdmin && isPreviewQuery))) {
      return;
    }
    const controller = new AbortController();
    void loadPayments(controller.signal);
    void loadTaxProfile(controller.signal);
    return () => {
      controller.abort();
    };
  }, [loading, canManageBilling, isDuoExempt, isSuperAdmin, isPreviewQuery]);

  // Verificar retorno desde Khipu (?payment=success&tx=...)
  useEffect(() => {
    const paymentStatus = searchParams.get('payment');
    const tx = searchParams.get('tx');
    if (paymentStatus === 'canceled') {
      setBanner({
        type: 'info',
        message: 'El proceso de pago en Khipu fue cancelado. Tus datos siguen intactos.',
      });
      return;
    }

    if (paymentStatus === 'success' && tx) {
      let cancelled = false;
      let pollTimer: ReturnType<typeof setTimeout> | null = null;
      let attempts = 0;
      const maxAttempts = 15; // 15 x 3s = 45s máx de conciliación asíncrona
      const isAnnualTx = tx.includes('-ANNUAL-');

      const verifyOnce = async () => {
        if (cancelled) return;
        try {
          const r = await fetch('/api/billing/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ transactionId: tx }),
          });
          const data = await r.json();
          if (cancelled) return;

          if (data.verified) {
            setVerifying(false);
            setBanner({
              type: 'success',
              message: `¡Pago confirmado con Khipu! Tu suscripción ${isAnnualTx ? 'anual (-15%)' : 'mensual'} ya está activa.`,
            });
            window.dispatchEvent(new Event('figura:org-updated'));
            loadPayments();
            return;
          }

          attempts += 1;
          setVerifying(false);
          setBanner({
            type: 'info',
            message:
              'Tu transferencia está siendo conciliada por Khipu. Estamos verificando la activación automática...',
          });
          if (attempts < maxAttempts) {
            pollTimer = setTimeout(() => {
              void verifyOnce();
            }, 3000);
          }
        } catch {
          if (!cancelled) setVerifying(false);
        }
      };

      setVerifying(true);
      void verifyOnce();

      return () => {
        cancelled = true;
        if (pollTimer) clearTimeout(pollTimer);
      };
    }
  }, [searchParams]);

  const updateTaxField = (field: keyof TaxProfileData, value: string) => {
    taxProfileDirtyRef.current = true;
    setTaxProfile((prev) => ({ ...prev, [field]: value }));
    setTaxFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleSaveTaxProfile = async () => {
    if (isPreviewMode) {
      setBanner({
        type: 'info',
        message: 'Modo Vista Previa SuperAdmin: no se modifican datos tributarios reales.',
      });
      return;
    }

    const parsed = TaxProfileSchema.safeParse(taxProfile);
    if (!parsed.success) {
      const errs = extractTaxFieldErrors(parsed.error.issues);
      setTaxFieldErrors(errs);
      setTaxExpanded(true);
      setBanner({
        type: 'error',
        message: parsed.error.issues[0]?.message || 'Revisa los campos tributarios obligatorios.',
      });
      return;
    }

    setSavingTaxProfile(true);
    setBanner(null);
    setTaxFieldErrors({});
    try {
      const normalized = normalizeTaxProfile(parsed.data);
      const res = await fetch('/api/billing/tax-profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(normalized),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.fieldErrors) setTaxFieldErrors(data.fieldErrors);
        throw new Error(data.error || 'No se pudo guardar el perfil tributario.');
      }
      taxProfileDirtyRef.current = false;
      setTaxProfile({
        billing_doc_type: data.taxProfile.billing_doc_type,
        billing_rut: data.taxProfile.billing_rut || '',
        billing_legal_name: data.taxProfile.billing_legal_name || '',
        billing_giro: data.taxProfile.billing_giro || '',
        billing_address: data.taxProfile.billing_address || '',
        billing_comuna: data.taxProfile.billing_comuna || '',
        billing_email: data.taxProfile.billing_email || '',
      });
      setBanner({
        type: 'success',
        message:
          data.taxProfile.billing_doc_type === 'dte_33'
            ? 'Datos tributarios guardados para emisión de Factura (DTE 33).'
            : 'Preferencia guardada: Boleta Electrónica (DTE 39) sin fricción.',
      });
    } catch (err: any) {
      setBanner({ type: 'error', message: err.message || 'Error guardando perfil tributario.' });
    } finally {
      setSavingTaxProfile(false);
    }
  };

  const handleDownloadDocument = async (dteId: string) => {
    setDocActionLoading(`dl:${dteId}`);
    try {
      const res = await fetch(`/api/billing/documents/${encodeURIComponent(dteId)}`);
      const data = await res.json();
      if (!res.ok || !data.url) {
        throw new Error(data.error || 'No se pudo obtener el PDF.');
      }
      window.open(data.url, '_blank', 'noopener,noreferrer');
    } catch (err: any) {
      setBanner({ type: 'error', message: err.message || 'Error descargando documento.' });
    } finally {
      setDocActionLoading(null);
    }
  };

  const handleResendDocument = async (dteId: string) => {
    setDocActionLoading(`mail:${dteId}`);
    setBanner(null);
    try {
      const res = await fetch(`/api/billing/documents/${encodeURIComponent(dteId)}`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo reenviar el comprobante.');
      }
      setBanner({
        type: 'success',
        message: data.message || 'Comprobante reenviado al correo de facturación.',
      });
    } catch (err: any) {
      setBanner({ type: 'error', message: err.message || 'Error reenviando comprobante.' });
    } finally {
      setDocActionLoading(null);
    }
  };

  const handleCheckout = async (
    tier: SubscriptionTier,
    selectedModules: ModuleKey[],
    simulateSuperAdminPayment = false,
    billingCycle: 'monthly' | 'annual' = 'monthly'
  ) => {
    if (isPreviewMode) {
      setBanner({
        type: 'info',
        message:
          'Modo Vista Previa SuperAdmin: no se ejecutan cobros ni cambios reales sobre la empresa actual.',
      });
      return;
    }

    let validatedTaxProfile: TaxProfileData | undefined;
    if (tier !== 'free') {
      const parsedTax = TaxProfileSchema.safeParse(taxProfile);
      if (!parsedTax.success) {
        const errs = extractTaxFieldErrors(parsedTax.error.issues);
        setTaxFieldErrors(errs);
        setTaxExpanded(true);
        setBanner({
          type: 'error',
          message:
            parsedTax.error.issues[0]?.message ||
            'Completa los datos tributarios requeridos antes de continuar con el pago.',
        });
        taxCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      validatedTaxProfile = normalizeTaxProfile(parsedTax.data);
      setTaxFieldErrors({});
    }

    setCheckoutLoading(tier);
    setBanner(null);
    try {
      const res = await fetch('/api/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tier,
          selectedModules,
          simulateSuperAdminPayment,
          billingCycle,
          ...(validatedTaxProfile ? { taxProfile: validatedTaxProfile } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.fieldErrors) {
          setTaxFieldErrors(data.fieldErrors);
          setTaxExpanded(true);
          taxCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        throw new Error(data.error || 'No se pudo iniciar el pago con Khipu.');
      }
      if (data.paymentUrl) {
        window.location.href = data.paymentUrl;
        return;
      }
      setBanner({
        type: 'success',
        message: data.message || 'Suscripción actualizada exitosamente.',
      });
      window.dispatchEvent(new Event('figura:org-updated'));
      loadPayments();
    } catch (err: any) {
      setBanner({ type: 'error', message: err.message || 'Error procesando suscripción.' });
    } finally {
      setCheckoutLoading(null);
    }
  };

  const handleSavePersonalization = async () => {
    if (isPreviewMode) {
      setBanner({
        type: 'info',
        message:
          'Modo Vista Previa SuperAdmin: la personalización visual se previsualiza sin modificar la base de datos.',
      });
      return;
    }
    setSavingStyle(true);
    setBanner(null);
    try {
      const res = await fetch('/api/onboarding/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          industryType,
          themePreset,
          operationMode,
          seedIndustryCatalog: false,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No se pudo actualizar la personalización.');
      if (data.exempt) {
        setBanner({
          type: 'info',
          message: data.message || 'Organización exenta: conserva su configuración original.',
        });
        return;
      }
      setBanner({
        type: 'success',
        message: 'Personalización del ERP actualizada. El vocabulario y estilo visual ya reflejan tu rubro.',
      });
      window.dispatchEvent(new Event('figura:org-updated'));
    } catch (err: any) {
      setBanner({ type: 'error', message: err.message });
    } finally {
      setSavingStyle(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!canManageBilling) {
    return (
      <div className="max-w-3xl mx-auto py-8">
        <Card className="glass-card border-amber-200/80">
          <CardHeader>
            <div className="flex items-center gap-2 text-amber-800">
              <ShieldAlert className="h-5 w-5" />
              <CardTitle className="text-lg">Acceso restringido por rol</CardTitle>
            </div>
            <CardDescription>
              La administración de suscripción Khipu, perfil tributario de facturación y personalización de empresa está reservada para Propietarios y Administradores.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link href="/dashboard">
              <Button variant="outline" size="sm">
                Volver al Panel Principal
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const isPreviewMode = isSuperAdmin && searchParams.get('preview') === '1';

  if (isDuoExempt && !isPreviewMode) {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <Card className="glass-luxury text-white border-amber-400/30">
          <CardHeader>
            <Badge className="w-fit bg-amber-400 text-slate-950 border-0 font-bold">
              Organización Exenta · Fundadora
            </Badge>
            <CardTitle className="text-2xl text-white mt-2">
              {organization?.name} cuenta con Acceso Total Ilimitado
            </CardTitle>
            <CardDescription className="text-slate-300">
              Esta empresa está exenta de suscripciones, límites de módulos y cobros Khipu. Para editar precios de otros clientes o previsualizar esta vista, ingresa a Gobernanza.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  const hydratedOrg = hydrateOrganizationSaas(organization || null);
  const currentModulesArray = (Object.keys(entitlements.modules) as ModuleKey[]).filter(
    (k) => entitlements.modules[k]
  );
  const currentPlanPriceClp = calculateCheckoutAmountClp(
    entitlements.tier,
    currentModulesArray,
    plans,
    addons
  );
  const contractedMonthlyClp =
    entitlements.tier === 'free'
      ? 0
      : hydratedOrg?.subscription_locked_price_clp && hydratedOrg.subscription_locked_price_clp > 0
      ? hydratedOrg.subscription_locked_price_clp
      : currentPlanPriceClp;
  const annualWindow = getAnnualRenewalWindow(hydratedOrg?.subscription_annual_anchor_at);
  const currentUfRate =
    hydratedOrg?.uf_rate_clp && hydratedOrg.uf_rate_clp > 1
      ? hydratedOrg.uf_rate_clp
      : DEFAULT_UF_BASELINE_CLP;
  const effectiveBaselineUf =
    hydratedOrg?.subscription_uf_baseline && hydratedOrg.subscription_uf_baseline > 1
      ? hydratedOrg.subscription_uf_baseline
      : currentUfRate;
  const estimatedAnnualRenewalClp = calculateAnnualUfRenewalClp(
    contractedMonthlyClp,
    effectiveBaselineUf,
    currentUfRate
  );

  return (
    <div className="max-w-7xl mx-auto space-y-8">
      {isPreviewMode && (
        <div className="p-3.5 rounded-2xl bg-indigo-950 text-white border border-indigo-400/30 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span>
            <strong>Vista Previa SuperAdmin:</strong> Así ven sus clientes el Centro de Suscripción y Estilo (DUO Producciones sigue 100% exenta).
          </span>
          <a href="/governance" className="underline text-amber-300 font-semibold">
            Volver a Gobernanza
          </a>
        </div>
      )}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight">Suscripción Khipu & Personalización</h1>
          <p className="text-muted-foreground text-sm">
            Gestiona tu plan mensual, arma módulos a medida o adapta el ERP al giro de tu negocio.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge
            variant="outline"
            className={cn(
              'px-3 py-1 text-xs font-semibold',
              entitlements.isExpiredLock
                ? 'bg-amber-50 text-amber-800 border-amber-300'
                : 'bg-emerald-50 text-emerald-800 border-emerald-200'
            )}
          >
            {entitlements.isExpiredLock ? 'Soft-Lock Activo · Datos Intactos' : 'Suscripción al día'}
          </Badge>
        </div>
      </div>

      {(verifying || banner) && (
        <div
          className={cn(
            'p-4 rounded-2xl border text-sm font-medium flex items-center gap-3',
            banner?.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-800'
              : banner?.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-blue-50 border-blue-200 text-blue-900'
          )}
        >
          {verifying ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Verificando conciliación de pago con Khipu...</span>
            </>
          ) : (
            <>
              {banner?.type === 'error' ? (
                <ShieldAlert className="h-4 w-4 shrink-0" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              )}
              <span>{banner?.message}</span>
            </>
          )}
        </div>
      )}

      {!khipuReady && (
        <div className="p-4 rounded-2xl border border-amber-300 bg-amber-50/90 text-amber-950 text-xs sm:text-sm flex items-start gap-3">
          <ShieldAlert className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="font-semibold">
              Pasarela de pagos Khipu en configuración en este servidor
            </p>
            <p className="text-xs text-amber-900/90">
              {isSuperAdmin
                ? 'Las variables KHIPU_API_KEY y KHIPU_WEBHOOK_SECRET aún no están configuradas. Puede probar flujos con "Simular Activación (SuperAdmin)" o activar el Plan Semilla ($0).'
                : 'Los pagos en línea con Khipu están temporalmente en mantenimiento porque el administrador aún no configura KHIPU_API_KEY. Puede usar el Plan Semilla ($0) o contactar a soporte para activar un plan.'}
            </p>
          </div>
        </div>
      )}

      {/* Personalización del Rubro y Paleta */}
      <Card className="glass-card">
        <CardHeader className="pb-4">
          <div className="flex items-center gap-2">
            <Palette className="h-5 w-5 text-slate-700" />
            <CardTitle className="text-lg">Identidad de Rubro y Estética del ERP</CardTitle>
          </div>
          <CardDescription>
            Ajusta el giro de tu negocio, el modelo operativo o la paleta ejecutiva en cualquier momento.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
          <div className="space-y-1.5">
            <Label>Tipo de Negocio</Label>
            <Select
              value={industryType}
              onChange={(e) => setIndustryType(e.target.value as IndustryType)}
              options={INDUSTRY_LIST.map((i) => ({ value: i.id, label: i.shortName }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Paleta Ejecutiva</Label>
            <Select
              value={themePreset}
              onChange={(e) => setThemePreset(e.target.value as ThemePreset)}
              options={Object.values(THEME_PRESETS).map((t) => ({ value: t.id, label: t.name }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Modelo Operativo</Label>
            <Select
              value={operationMode}
              onChange={(e) => setOperationMode(e.target.value as OperationMode)}
              options={[
                { value: 'project', label: 'Por Proyecto / Obra' },
                { value: 'retail_mixed', label: 'Mixto / Prorrateo Insumos' },
                { value: 'retainer_hours', label: 'Tarifas Hora & Fee' },
              ]}
            />
          </div>
          <Button
            type="button"
            onClick={handleSavePersonalization}
            disabled={savingStyle}
            className="tactile-press gap-2"
          >
            {savingStyle ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            Aplicar Estilo
          </Button>
        </CardContent>
      </Card>

      {/* Vigencia Anual CLP Fijo & Regla UF Observada */}
      <Card className="glass-card">
        <CardHeader className="pb-3 flex flex-row flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-[#7A5F36]" />
              Vigencia Anual &amp; Regla UF Observada
            </CardTitle>
            <CardDescription className="text-xs mt-0.5">
              Su tarifa mensual en CLP (IVA 19% incl.) se mantiene fija durante 12 meses y se ajusta únicamente en su aniversario anual según la UF observada del Banco Central.
            </CardDescription>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <Link href="/terms" className="underline underline-offset-2 font-medium text-slate-700 hover:text-slate-950">
              Términos de Servicio
            </Link>
            <span className="text-muted-foreground">·</span>
            <Link href="/privacy" className="underline underline-offset-2 font-medium text-slate-700 hover:text-slate-950">
              Privacidad
            </Link>
          </div>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          <div className="p-3 rounded-xl border bg-background/60 space-y-0.5">
            <span className="text-[11px] text-muted-foreground">Inicio Ciclo Anual (Ancla)</span>
            <div className="font-semibold font-mono tabular-nums">
              {annualWindow.anchorDate ? formatDateCL(annualWindow.anchorDate) : 'Sin ciclo pago activo'}
            </div>
          </div>
          <div className="p-3 rounded-xl border bg-background/60 space-y-0.5">
            <span className="text-[11px] text-muted-foreground">Próximo Reajuste UF (+1 año)</span>
            <div className="font-semibold font-mono tabular-nums">
              {annualWindow.nextAnnualAdjustmentAt
                ? `${formatDateCL(annualWindow.nextAnnualAdjustmentAt)}${annualWindow.isAnnualAdjustmentDue ? ' (Vigente)' : ''}`
                : 'Al activar plan pago'}
            </div>
          </div>
          <div className="p-3 rounded-xl border bg-background/60 space-y-0.5">
            <span className="text-[11px] text-muted-foreground">Tarifa CLP Fija Vigente</span>
            <div className="font-semibold font-mono tabular-nums">
              {contractedMonthlyClp > 0
                ? `${formatCLP(contractedMonthlyClp)} / mes`
                : '$0 (Plan Semilla)'}
            </div>
            {contractedMonthlyClp > 0 && contractedMonthlyClp !== currentPlanPriceClp && (
              <div className="text-[10px] text-muted-foreground tabular-nums">
                Catálogo actual: {formatCLP(currentPlanPriceClp)}
              </div>
            )}
          </div>
          <div className="p-3 rounded-xl border bg-background/60 space-y-0.5">
            <span className="text-[11px] text-muted-foreground">UF Base de Contratación</span>
            <div className="font-semibold font-mono tabular-nums">
              {hydratedOrg?.subscription_uf_baseline
                ? `$${formatChileanNumber(hydratedOrg.subscription_uf_baseline, 2)} CLP`
                : `Se fijará al pagar (Ref. $${formatChileanNumber(currentUfRate, 2)})`}
            </div>
          </div>
          <div className="p-3 rounded-xl border bg-background/60 space-y-0.5">
            <span className="text-[11px] text-muted-foreground">Renovación Anual Est. (UF hoy)</span>
            <div className="font-semibold font-mono tabular-nums">
              {contractedMonthlyClp > 0
                ? `${formatCLP(estimatedAnnualRenewalClp)} / mes`
                : '$0 (Plan Semilla)'}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Documento Tributario (Boleta 39 vs Factura 33) */}
      <Card ref={taxCardRef} className="glass-card">
        <CardHeader className="pb-3 flex flex-row flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Receipt className="h-5 w-5 text-[#7A5F36]" />
              <CardTitle className="text-base sm:text-lg">
                Documento Tributario de Facturación
              </CardTitle>
              <Badge variant="outline" className="text-[11px] font-medium">
                {taxProfile.billing_doc_type === 'dte_33'
                  ? 'Factura Afecta (DTE 33)'
                  : 'Boleta Electrónica (DTE 39)'}
              </Badge>
              <Badge
                variant="outline"
                className={cn(
                  'text-[11px]',
                  siiEmissionReady
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                )}
              >
                {siiEmissionReady
                  ? 'Emisión SII automática activa'
                  : 'Comprobante PDF · SII en trámite'}
              </Badge>
            </div>
            <CardDescription className="text-xs">
              Elige Boleta (DTE 39) sin fricción o ingresa los datos de tu empresa para Factura (DTE 33) con IVA crédito fiscal.
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setTaxExpanded((v) => !v)}
            aria-expanded={taxExpanded}
            aria-controls="tax-profile-panel"
            className="gap-1.5 text-xs"
          >
            {taxExpanded ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                Ocultar
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                Configurar Factura / Boleta
              </>
            )}
          </Button>
        </CardHeader>

        {taxExpanded && (
          <CardContent id="tax-profile-panel" className="space-y-5 border-t pt-5">
            <div
              role="radiogroup"
              aria-label="Tipo de documento tributario"
              className="grid grid-cols-1 md:grid-cols-2 gap-3"
            >
              <button
                type="button"
                role="radio"
                aria-checked={taxProfile.billing_doc_type === 'dte_39'}
                onClick={() => {
                  updateTaxField('billing_doc_type', 'dte_39');
                  setTaxFieldErrors({});
                }}
                className={cn(
                  'text-left rounded-xl border p-4 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  taxProfile.billing_doc_type === 'dte_39'
                    ? 'border-[#7A5F36] bg-amber-50/40 shadow-sm'
                    : 'border-border bg-background/60 hover:bg-muted/30'
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm">Boleta Electrónica (DTE 39)</span>
                  <Badge variant="outline" className="text-[10px]">
                    Sin fricción · Default
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Contrata de inmediato sin ingresar Giro ni Comuna. El RUT es opcional.
                </p>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={taxProfile.billing_doc_type === 'dte_33'}
                onClick={() => updateTaxField('billing_doc_type', 'dte_33')}
                className={cn(
                  'text-left rounded-xl border p-4 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  taxProfile.billing_doc_type === 'dte_33'
                    ? 'border-[#7A5F36] bg-amber-50/40 shadow-sm'
                    : 'border-border bg-background/60 hover:bg-muted/30'
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm">Factura Electrónica (DTE 33)</span>
                  <Badge variant="outline" className="text-[10px]">
                    19% IVA Crédito Fiscal
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Requiere RUT empresa (Módulo 11), Razón Social, Giro, Dirección, Comuna y correo tributario.
                </p>
              </button>
            </div>

            {taxProfile.billing_doc_type === 'dte_39' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="tax-rut-39">RUT (opcional)</Label>
                  <Input
                    id="tax-rut-39"
                    placeholder="76.123.456-7"
                    value={taxProfile.billing_rut || ''}
                    onChange={(e) => updateTaxField('billing_rut', e.target.value)}
                    onBlur={() => {
                      if (taxProfile.billing_rut?.trim()) {
                        updateTaxField('billing_rut', formatRutCL(taxProfile.billing_rut));
                      }
                    }}
                    aria-invalid={Boolean(taxFieldErrors.billing_rut)}
                  />
                  {taxFieldErrors.billing_rut && (
                    <p role="alert" className="text-xs text-red-600">
                      {taxFieldErrors.billing_rut}
                    </p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="tax-email-39">Correo para comprobante (opcional)</Label>
                  <Input
                    id="tax-email-39"
                    type="email"
                    placeholder={organization?.contact_email || 'finanzas@tuempresa.cl'}
                    value={taxProfile.billing_email || ''}
                    onChange={(e) => updateTaxField('billing_email', e.target.value)}
                    aria-invalid={Boolean(taxFieldErrors.billing_email)}
                  />
                  {taxFieldErrors.billing_email && (
                    <p role="alert" className="text-xs text-red-600">
                      {taxFieldErrors.billing_email}
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="tax-rut-33">RUT Empresa *</Label>
                  <Input
                    id="tax-rut-33"
                    placeholder="76.123.456-7"
                    value={taxProfile.billing_rut || ''}
                    onChange={(e) => updateTaxField('billing_rut', e.target.value)}
                    onBlur={() => {
                      if (taxProfile.billing_rut?.trim()) {
                        updateTaxField('billing_rut', formatRutCL(taxProfile.billing_rut));
                      }
                    }}
                    aria-invalid={Boolean(taxFieldErrors.billing_rut)}
                  />
                  {taxFieldErrors.billing_rut && (
                    <p role="alert" className="text-xs text-red-600">
                      {taxFieldErrors.billing_rut}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="tax-legal-name">Razón Social *</Label>
                  <Input
                    id="tax-legal-name"
                    placeholder="Mi Empresa SpA"
                    value={taxProfile.billing_legal_name || ''}
                    onChange={(e) => updateTaxField('billing_legal_name', e.target.value)}
                    aria-invalid={Boolean(taxFieldErrors.billing_legal_name)}
                  />
                  {taxFieldErrors.billing_legal_name && (
                    <p role="alert" className="text-xs text-red-600">
                      {taxFieldErrors.billing_legal_name}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="tax-giro">Giro Comercial *</Label>
                  <Input
                    id="tax-giro"
                    placeholder="Producción de eventos y servicios"
                    value={taxProfile.billing_giro || ''}
                    onChange={(e) => updateTaxField('billing_giro', e.target.value)}
                    aria-invalid={Boolean(taxFieldErrors.billing_giro)}
                  />
                  {taxFieldErrors.billing_giro && (
                    <p role="alert" className="text-xs text-red-600">
                      {taxFieldErrors.billing_giro}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="tax-address">Dirección Tributaria *</Label>
                  <Input
                    id="tax-address"
                    placeholder="Av. Providencia 1234, Of. 502"
                    value={taxProfile.billing_address || ''}
                    onChange={(e) => updateTaxField('billing_address', e.target.value)}
                    aria-invalid={Boolean(taxFieldErrors.billing_address)}
                  />
                  {taxFieldErrors.billing_address && (
                    <p role="alert" className="text-xs text-red-600">
                      {taxFieldErrors.billing_address}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="tax-comuna">Comuna *</Label>
                  <Input
                    id="tax-comuna"
                    placeholder="Providencia"
                    value={taxProfile.billing_comuna || ''}
                    onChange={(e) => updateTaxField('billing_comuna', e.target.value)}
                    aria-invalid={Boolean(taxFieldErrors.billing_comuna)}
                  />
                  {taxFieldErrors.billing_comuna && (
                    <p role="alert" className="text-xs text-red-600">
                      {taxFieldErrors.billing_comuna}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="tax-email-33">Correo de Facturación (DTE) *</Label>
                  <Input
                    id="tax-email-33"
                    type="email"
                    placeholder="facturacion@tuempresa.cl"
                    value={taxProfile.billing_email || ''}
                    onChange={(e) => updateTaxField('billing_email', e.target.value)}
                    aria-invalid={Boolean(taxFieldErrors.billing_email)}
                  />
                  {taxFieldErrors.billing_email && (
                    <p role="alert" className="text-xs text-red-600">
                      {taxFieldErrors.billing_email}
                    </p>
                  )}
                </div>
              </div>
            )}

            {!siiEmissionReady && (
              <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 text-xs text-slate-700 leading-relaxed">
                Mientras FIGURA finaliza su habilitación electrónica ante el SII, al pagar recibirás automáticamente un{' '}
                <strong>Comprobante de Pago / Recibo Tributario PDF</strong>. Si seleccionas Factura (DTE 33), tus datos quedan respaldados para regularizar el DTE oficial al activar la emisión SII.
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={handleSaveTaxProfile}
                disabled={savingTaxProfile}
                className="gap-2"
              >
                {savingTaxProfile ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <FileText className="h-4 w-4" />
                )}
                Guardar Datos Tributarios
              </Button>
            </div>
          </CardContent>
        )}
      </Card>

      {/* Matriz de Planes + Paga lo que usas */}
      <PlansMatrix
        plans={plans}
        addons={addons}
        currentTier={entitlements.tier}
        currentModules={currentModulesArray}
        industry={INDUSTRY_BLUEPRINTS[industryType] || industry}
        industryName={(INDUSTRY_BLUEPRINTS[industryType] || industry).shortName}
        khipuReady={khipuReady}
        isSuperAdmin={isSuperAdmin}
        onSelectCheckout={handleCheckout}
        loadingTier={checkoutLoading}
      />

      {/* Historial de Pagos Khipu */}
      <Card className="glass-card">
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-lg flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-slate-700" />
              Historial de Pagos Khipu
            </CardTitle>
            <CardDescription>Registro auditado de tus renovaciones y cambios de plan.</CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={() => loadPayments()} className="gap-1.5">
            <RefreshCw className="h-3.5 w-3.5" />
            Actualizar
          </Button>
        </CardHeader>
        <CardContent>
          {payments.length === 0 ? (
            <div className="text-xs text-muted-foreground py-6 text-center border rounded-xl bg-muted/20">
              Aún no registras pagos en Khipu. Cuando contrates un plan mensual aparecerá aquí con su comprobante.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="py-2 pr-4">Fecha</th>
                    <th className="py-2 pr-4">Transacción</th>
                    <th className="py-2 pr-4">Plan / Modalidad</th>
                    <th className="py-2 pr-4">Monto CLP</th>
                    <th className="py-2 pr-4">Estado</th>
                    <th className="py-2">Comprobante / DTE</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => {
                    const doc = documents.find((d) => d.billing_payment_id === p.id);
                    return (
                      <tr key={p.id} className="border-b last:border-0">
                        <td className="py-2.5 pr-4">{formatDateCL(p.created_at)}</td>
                        <td className="py-2.5 pr-4 font-mono">{p.transaction_id}</td>
                        <td className="py-2.5 pr-4 capitalize font-medium">{p.tier}</td>
                        <td className="py-2.5 pr-4 font-mono font-semibold tabular-nums">
                          {formatCLP(p.amount_clp)}
                        </td>
                        <td className="py-2.5 pr-4">
                          <Badge
                            variant="outline"
                            className={cn(
                              'text-[10px]',
                              p.status === 'paid'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : p.status === 'pending'
                                ? 'bg-amber-50 text-amber-700 border-amber-200'
                                : 'bg-red-50 text-red-700 border-red-200'
                            )}
                          >
                            {p.status === 'paid'
                              ? 'Pagado'
                              : p.status === 'pending'
                              ? 'Pendiente'
                              : p.status}
                          </Badge>
                        </td>
                        <td className="py-2.5">
                          {!doc ? (
                            <span className="text-[11px] text-muted-foreground">
                              {p.status === 'paid' ? 'En proceso' : '—'}
                            </span>
                          ) : (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge
                                variant="outline"
                                className={cn(
                                  'text-[10px]',
                                  doc.status === 'emitted'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : doc.status === 'receipt_only'
                                    ? 'bg-slate-50 text-slate-700 border-slate-200'
                                    : doc.status === 'failed_permanent'
                                    ? 'bg-red-50 text-red-700 border-red-200'
                                    : 'bg-amber-50 text-amber-700 border-amber-200'
                                )}
                              >
                                {doc.status === 'emitted'
                                  ? `DTE ${doc.dte_type} · N° ${doc.sii_folio || 'OK'}`
                                  : doc.status === 'receipt_only'
                                  ? `Recibo PDF (DTE ${doc.dte_type})`
                                  : doc.status === 'failed_permanent'
                                  ? 'Error emisión'
                                  : 'En cola SII'}
                              </Badge>
                              {doc.hasPdf && (
                                <>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => handleDownloadDocument(doc.id)}
                                    disabled={docActionLoading === `dl:${doc.id}`}
                                    className="h-7 px-2 text-[11px] gap-1"
                                    title="Descargar comprobante PDF"
                                  >
                                    {docActionLoading === `dl:${doc.id}` ? (
                                      <Loader2 className="h-3 w-3 animate-spin" />
                                    ) : (
                                      <Download className="h-3 w-3" />
                                    )}
                                    PDF
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => handleResendDocument(doc.id)}
                                    disabled={docActionLoading === `mail:${doc.id}`}
                                    className="h-7 px-2 text-[11px] gap-1"
                                    title="Reenviar por correo electrónico"
                                  >
                                    {docActionLoading === `mail:${doc.id}` ? (
                                      <Loader2 className="h-3 w-3 animate-spin" />
                                    ) : (
                                      <Mail className="h-3 w-3" />
                                    )}
                                    Reenviar
                                  </Button>
                                </>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function BillingPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-[50vh] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      }
    >
      <BillingPageContent />
    </Suspense>
  );
}

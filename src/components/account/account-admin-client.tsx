'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Building2,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Landmark,
  Loader2,
  Lock,
  Percent,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  UploadCloud,
  UserCheck,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useWorkspaceConfig } from '@/hooks/use-workspace-config';
import { DEFAULT_UF_RATE_CLP, DEFAULT_USD_RATE_CLP } from '@/lib/constants';
import { canRenderOrgLogo } from '@/lib/pdf-logo';
import { validateSpreadsheetMagicBytes } from '@/lib/file-validation';
import { logAudit } from '@/lib/audit';
import { formatChileanNumber, formatRutCL, validateRutCL } from '@/lib/utils';
import {
  extractQuoteStyleDeterministic,
  mergeQuoteStyleProfiles,
  type QuoteExampleFileType,
  type QuoteExampleRecord,
  type QuotePricingMode,
} from '@/lib/quote-style';
import {
  addDemoQuoteExamplesLocal,
  deleteDemoQuoteExampleLocal,
  getDemoQuoteExamplesLocal,
  getOrganizationQuoteExamples,
  getOrganizationRepresentative,
  MAX_QUOTE_EXAMPLES,
  MAX_QUOTE_RAW_TEXT,
  syncDemoQuoteStyleCookie,
} from '@/lib/quote-examples-store';
import { LogoUploadField } from '@/components/governance/company-branding-dialog';
import { ChileanNumberInput } from '@/components/ui/chilean-number-input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import type {
  HonorariosRetentionPolicy,
  OrganizationBankInfo,
  TaxRegime,
} from '@/types/database';

const MAX_EXAMPLE_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

const PRICING_MODE_LABELS: Record<QuotePricingMode, string> = {
  consolidated: 'Consolidado',
  multi_option: 'Multi-opción c/dcto',
  itemized: 'Desglose por ítem',
  narrative_schedule: 'Narrativo + Cronograma',
};

function fileTypeIcon(ft: QuoteExampleFileType) {
  if (ft === 'excel') return <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />;
  if (ft === 'image') return <ImageIcon className="h-3.5 w-3.5 text-indigo-600" />;
  return <FileText className="h-3.5 w-3.5 text-[#4A607A]" />;
}

export function AccountAdminClient() {
  const {
    organization,
    profile,
    isAdmin,
    isSuperAdmin,
    isDemo,
    isDuoExempt,
    entitlements,
    brandingCaps,
    plans,
    dailyFx,
    fxRefreshing,
    refreshDailyFx,
  } = useWorkspaceConfig();

  const canEdit = isDemo || isAdmin;
  const canEditLogo = isSuperAdmin || isDuoExempt || canRenderOrgLogo(entitlements);
  const canEditBank = isSuperAdmin || isDuoExempt || brandingCaps.bankInfo;
  const canEditWhiteLabel = isSuperAdmin || isDuoExempt || brandingCaps.whiteLabel;
  const canUseAiOcr = isSuperAdmin || isDuoExempt || entitlements.modules.mod_ai_suite;
  const activePlanName =
    plans.find((p) => p.id === entitlements.effectiveTier)?.name ||
    entitlements.effectiveTier;

  // Company & representative state
  const [name, setName] = useState('');
  const [legalName, setLegalName] = useState('');
  const [rut, setRut] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [location, setLocation] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [representativeName, setRepresentativeName] = useState('');
  const [representativeRole, setRepresentativeRole] = useState('');
  const [logoUrl, setLogoUrl] = useState('');

  // Bank & white-label state
  const [bankInfo, setBankInfo] = useState<OrganizationBankInfo>({});
  const [hideFiguraBranding, setHideFiguraBranding] = useState(false);
  const [whiteLabelFooter, setWhiteLabelFooter] = useState('');

  // Commercial & FX state
  const [minMarginPct, setMinMarginPct] = useState<number | null>(15);
  const [ufRateClp, setUfRateClp] = useState<number | null>(DEFAULT_UF_RATE_CLP);
  const [usdRateClp, setUsdRateClp] = useState<number | null>(DEFAULT_USD_RATE_CLP);
  const [retentionPolicy, setRetentionPolicy] =
    useState<HonorariosRetentionPolicy>('contractor');
  const [taxRegime, setTaxRegime] = useState<TaxRegime>('afecto_iva');

  // Quote examples state
  const [examples, setExamples] = useState<QuoteExampleRecord[]>([]);
  const [loadingExamples, setLoadingExamples] = useState(false);
  const [uploadingExamples, setUploadingExamples] = useState(false);
  const [pasteTitle, setPasteTitle] = useState('');
  const [pasteRawText, setPasteRawText] = useState('');

  // Save & feedback state
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!organization) return;
    const rep = getOrganizationRepresentative(organization);
    setName(organization.name || '');
    setLegalName(organization.legal_name || '');
    setRut(organization.rut || '');
    setSubtitle(organization.subtitle || '');
    setLocation(organization.location || '');
    setContactEmail(organization.contact_email || '');
    setContactPhone(organization.contact_phone || '');
    setRepresentativeName(rep.name);
    setRepresentativeRole(rep.role);
    setLogoUrl(organization.logo_url || '');
    setBankInfo({
      banco: organization.bank_info?.banco || '',
      tipo_cuenta: organization.bank_info?.tipo_cuenta || '',
      numero_cuenta: organization.bank_info?.numero_cuenta || '',
      titular: organization.bank_info?.titular || '',
      rut: organization.bank_info?.rut || '',
      email: organization.bank_info?.email || '',
    });
    setHideFiguraBranding(Boolean(organization.hide_figura_branding));
    setWhiteLabelFooter(organization.white_label_footer || '');
    setMinMarginPct(organization.min_margin_pct ?? 15);
    setUfRateClp(organization.uf_rate_clp ?? DEFAULT_UF_RATE_CLP);
    setUsdRateClp(organization.usd_rate_clp ?? DEFAULT_USD_RATE_CLP);
    setRetentionPolicy(organization.honorarios_retention_policy || 'contractor');
    setTaxRegime(organization.tax_regime || 'afecto_iva');

    if (isDemo) {
      const localExamples = getDemoQuoteExamplesLocal();
      setExamples(localExamples);
      syncDemoQuoteStyleCookie(localExamples);
    } else {
      setExamples(getOrganizationQuoteExamples(organization));
    }
  }, [organization, isDemo]);

  const loadProdExamples = useCallback(async () => {
    if (isDemo || !organization?.id) return;
    setLoadingExamples(true);
    try {
      const res = await fetch('/api/admin/quote-examples', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data?.examples)) {
          setExamples(data.examples);
        }
      }
    } catch {
      // Fall back to hydrated organization examples
    } finally {
      setLoadingExamples(false);
    }
  }, [isDemo, organization?.id]);

  useEffect(() => {
    loadProdExamples();
  }, [loadProdExamples]);

  const mergedProfile = useMemo(() => mergeQuoteStyleProfiles(examples), [examples]);

  const rutTyped = rut.trim().length >= 7;
  const rutValid = !rutTyped || validateRutCL(rut);
  const emailRegex = /^[^\s@]+@(?:[^\s@.]+\.)+[^\s@.]{2,}$/;
  const isValidEmail = (val: string) =>
    emailRegex.test(val) && !val.split('@')[0].includes('..');
  const contactEmailInvalid =
    contactEmail.trim().length > 0 && !isValidEmail(contactEmail.trim());
  const bankEmailInvalid =
    canEditBank &&
    (bankInfo.email || '').trim().length > 0 &&
    !isValidEmail((bankInfo.email || '').trim());

  const handleSyncDailyFx = async () => {
    const fresh = await refreshDailyFx();
    setUfRateClp(fresh?.ufClp ?? dailyFx.ufClp);
    setUsdRateClp(fresh?.usdClp ?? dailyFx.usdClp);
    setSaveMessage('Tasas UF y USD sincronizadas con el valor diario oficial.');
    setTimeout(() => setSaveMessage(null), 2800);
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!organization || !canEdit) return;
    setErrorMessage(null);
    setSaveMessage(null);

    if (!name.trim() || name.trim().length < 2) {
      setErrorMessage('El nombre comercial debe tener al menos 2 caracteres.');
      return;
    }

    const formattedRut = rut.trim() ? formatRutCL(rut.trim()) : '';
    if (formattedRut && !validateRutCL(formattedRut)) {
      setErrorMessage('El RUT de la empresa no es válido según el dígito verificador chileno.');
      return;
    }

    const trimmedEmail = contactEmail.trim();
    if (trimmedEmail && !isValidEmail(trimmedEmail)) {
      setErrorMessage('El correo electrónico comercial ingresado no es válido.');
      return;
    }

    if (canEditBank) {
      const trimmedBankEmail = (bankInfo.email || '').trim();
      if (trimmedBankEmail && !isValidEmail(trimmedBankEmail)) {
        setErrorMessage('El correo electrónico bancario ingresado no es válido.');
        return;
      }
    }

    const parsedMargin =
      minMarginPct === null ? 15 : Math.min(95, Math.max(0, Math.round(minMarginPct * 10) / 10));
    const parsedUf =
      ufRateClp === null
        ? DEFAULT_UF_RATE_CLP
        : Math.min(500000, Math.max(1000, Math.round(ufRateClp * 100) / 100));
    const parsedUsd =
      usdRateClp === null
        ? DEFAULT_USD_RATE_CLP
        : Math.min(10000, Math.max(100, Math.round(usdRateClp * 100) / 100));

    setSaving(true);
    try {
      if (isDemo) {
        const supabase = createClient();
        const prevBank = (organization.bank_info || {}) as Record<string, unknown>;
        const prevSaas = (prevBank.__saas_config || {}) as Record<string, unknown>;

        const nextBankInfo: OrganizationBankInfo = {
          ...prevBank,
          ...(canEditBank
            ? {
                banco: bankInfo.banco?.trim() || '',
                tipo_cuenta: bankInfo.tipo_cuenta?.trim() || '',
                numero_cuenta: bankInfo.numero_cuenta?.trim() || '',
                titular: bankInfo.titular?.trim() || '',
                rut: bankInfo.rut?.trim() ? formatRutCL(bankInfo.rut.trim()) : '',
                email: bankInfo.email?.trim() || '',
              }
            : {}),
          representative_name: representativeName.trim(),
          representative_role: representativeRole.trim(),
          ...(canEditWhiteLabel
            ? {
                hide_figura_branding: hideFiguraBranding,
                white_label_footer: whiteLabelFooter.trim() || null,
              }
            : {}),
          __saas_config: {
            ...prevSaas,
            min_margin_pct: parsedMargin,
            uf_rate_clp: parsedUf,
            usd_rate_clp: parsedUsd,
            honorarios_retention_policy: retentionPolicy,
            tax_regime: taxRegime,
            representative_name: representativeName.trim(),
            representative_role: representativeRole.trim(),
            ...(canEditWhiteLabel
              ? {
                  hide_figura_branding: hideFiguraBranding,
                  white_label_footer: whiteLabelFooter.trim() || null,
                }
              : {}),
          } as any,
        };

        const patch: Record<string, unknown> = {
          name: name.trim(),
          legal_name: legalName.trim() || null,
          rut: formattedRut || null,
          subtitle: subtitle.trim() || null,
          location: location.trim() || null,
          contact_email: contactEmail.trim() || null,
          contact_phone: contactPhone.trim() || null,
          logo_url: logoUrl.trim() || null,
          min_margin_pct: parsedMargin,
          uf_rate_clp: parsedUf,
          usd_rate_clp: parsedUsd,
          honorarios_retention_policy: retentionPolicy,
          tax_regime: taxRegime,
          bank_info: nextBankInfo,
          ...(canEditWhiteLabel
            ? {
                hide_figura_branding: hideFiguraBranding,
                white_label_footer: whiteLabelFooter.trim() || null,
              }
            : {}),
        };

        await (supabase.from('organizations') as any)
          .update(patch)
          .eq('id', organization.id);

        if (formattedRut) setRut(formattedRut);
        window.dispatchEvent(new Event('figura:org-updated'));
        window.dispatchEvent(new Event('figura:local-db-changed'));
        setSaveMessage('Datos de cuenta y empresa guardados en el Sandbox Demo.');
        setTimeout(() => setSaveMessage(null), 3000);
        return;
      }

      // Producción: omitir logo_url cuando !canEditLogo y omitir claves bancarias cuando !canEditBank
      const payload: Record<string, unknown> = {
        id: organization.id,
        name: name.trim(),
        legal_name: legalName.trim() || null,
        rut: formattedRut || null,
        subtitle: subtitle.trim() || null,
        location: location.trim() || null,
        contact_email: contactEmail.trim() || null,
        contact_phone: contactPhone.trim() || null,
        min_margin_pct: parsedMargin,
        uf_rate_clp: parsedUf,
        usd_rate_clp: parsedUsd,
        honorarios_retention_policy: retentionPolicy,
        tax_regime: taxRegime,
        bank_info: {
          ...(canEditBank
            ? {
                banco: bankInfo.banco?.trim() || '',
                tipo_cuenta: bankInfo.tipo_cuenta?.trim() || '',
                numero_cuenta: bankInfo.numero_cuenta?.trim() || '',
                titular: bankInfo.titular?.trim() || '',
                rut: bankInfo.rut?.trim() ? formatRutCL(bankInfo.rut.trim()) : '',
                email: bankInfo.email?.trim() || '',
              }
            : {}),
          representative_name: representativeName.trim(),
          representative_role: representativeRole.trim(),
        },
      };

      if (canEditLogo) {
        payload.logo_url = logoUrl.trim() || null;
      }
      if (canEditWhiteLabel) {
        payload.hide_figura_branding = hideFiguraBranding;
        payload.white_label_footer = whiteLabelFooter.trim() || null;
      }

      const res = await fetch('/api/admin/companies', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMessage(json.error || 'No se pudo actualizar la configuración de la cuenta.');
        return;
      }

      await logAudit('branding_change', 'organization', {
        entityId: organization.id,
        entityLabel: name.trim(),
        after: {
          min_margin_pct: parsedMargin,
          uf_rate_clp: parsedUf,
          usd_rate_clp: parsedUsd,
          representative_name: representativeName.trim(),
        },
        organizationId: organization.id,
        actor: {
          id: profile?.id,
          email: profile?.email,
          role: profile?.role,
        },
      });

      if (formattedRut) setRut(formattedRut);
      window.dispatchEvent(new Event('figura:org-updated'));
      setSaveMessage('Configuración de empresa y cuenta actualizada correctamente.');
      setTimeout(() => setSaveMessage(null), 3000);
    } catch {
      setErrorMessage('Error de conexión al guardar la configuración.');
    } finally {
      setSaving(false);
    }
  };

  const extractDemoFileText = async (
    file: File
  ): Promise<{ rawText: string; fileType: QuoteExampleFileType; fallbackMode: boolean }> => {
    const fileName = file.name.toLowerCase();
    const mime = file.type.toLowerCase();
    if (mime === 'text/plain' || fileName.endsWith('.txt') || fileName.endsWith('.csv') || mime === 'text/csv') {
      const text = await file.text();
      return { rawText: text.slice(0, MAX_QUOTE_RAW_TEXT), fileType: fileName.endsWith('.csv') ? 'excel' : 'text', fallbackMode: false };
    }

    const isExcelBinary =
      fileName.endsWith('.xlsx') ||
      fileName.endsWith('.xls') ||
      mime === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
      mime === 'application/vnd.ms-excel';

    if (isExcelBinary) {
      const ab = await file.arrayBuffer();
      const validation = validateSpreadsheetMagicBytes(new Uint8Array(ab), file.name, file.type);
      if (!validation.valid) {
        throw new Error(
          validation.error || 'La planilla adjunta está dañada o no tiene un formato válido.'
        );
      }
      try {
        const XLSX = await import('xlsx');
        const wb = XLSX.read(ab, { type: 'array' });
        if (!wb.SheetNames || wb.SheetNames.length === 0) {
          throw new Error('La planilla adjunta no contiene hojas válidas.');
        }
        const text = wb.SheetNames.map((sn) => {
          const sheet = wb.Sheets[sn];
          const csv = XLSX.utils.sheet_to_csv(sheet, { blankrows: false }).trim();
          return csv ? `--- Hoja: ${sn} ---\n${csv}` : '';
        })
          .filter(Boolean)
          .join('\n\n');
        return { rawText: text.slice(0, MAX_QUOTE_RAW_TEXT), fileType: 'excel', fallbackMode: false };
      } catch (err: any) {
        if (err instanceof Error && err.message.includes('planilla')) {
          throw err;
        }
        throw new Error('La planilla adjunta está dañada o no tiene un formato válido.');
      }
    }

    const fileType: QuoteExampleFileType =
      fileName.endsWith('.pdf') || mime === 'application/pdf'
        ? 'pdf'
        : fileName.endsWith('.csv') || mime.includes('spreadsheet') || mime.includes('excel')
        ? 'excel'
        : 'image';

    if (fileType === 'image' && !canUseAiOcr) {
      return {
        rawText: `Archivo adjunto: ${file.name}. Cotización de referencia (${fileType.toUpperCase()}) para aprendizaje de estilo y estructura comercial.`,
        fileType,
        fallbackMode: true,
      };
    }

    let res: Response | null = null;
    try {
      const fd = new FormData();
      fd.append('file', file);
      res = await fetch('/api/parse-file', { method: 'POST', body: fd });
    } catch {
      res = null;
    }

    if (res) {
      if (res.ok) {
        const data = await res.json().catch(() => null);
        if (typeof data?.text === 'string' && data.text.trim()) {
          return {
            rawText: data.text.slice(0, MAX_QUOTE_RAW_TEXT),
            fileType,
            fallbackMode: Boolean(data.fallbackMode),
          };
        }
      } else if (res.status === 400) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(
          errData?.error || 'El archivo excede el tamaño máximo de 10 MB o tiene un formato inválido.'
        );
      }
    }

    return {
      rawText: `Archivo adjunto: ${file.name}. Cotización de referencia (${fileType.toUpperCase()}) para aprendizaje de estilo y estructura comercial.`,
      fileType,
      fallbackMode: true,
    };
  };

  const handleUploadFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0 || !canEdit) return;

    const oversized = files.slice(0, 6).find((f) => f.size > MAX_EXAMPLE_FILE_SIZE);
    if (oversized) {
      setSaveMessage(null);
      setErrorMessage(
        `El archivo "${oversized.name}" excede el tamaño máximo permitido de 10 MB.`
      );
      return;
    }

    setUploadingExamples(true);
    setErrorMessage(null);
    setSaveMessage(null);

    try {
      if (isDemo) {
        const newRecords: QuoteExampleRecord[] = [];
        for (const f of files.slice(0, 6)) {
          const { rawText, fileType, fallbackMode } = await extractDemoFileText(f);
          const styleProfile = extractQuoteStyleDeterministic(rawText, f.name, name || organization?.name);
          newRecords.push({
            id: `demo-ex-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            name: f.name,
            fileType,
            rawText,
            styleProfile,
            createdAt: new Date().toISOString(),
            fallbackMode,
          });
        }
        const updated = addDemoQuoteExamplesLocal(newRecords);
        setExamples(updated);
        setSaveMessage(`${newRecords.length} ejemplo(s) procesados y guardados en tu estilo IA.`);
        setTimeout(() => setSaveMessage(null), 3000);
        return;
      }

      const fd = new FormData();
      files.slice(0, 6).forEach((f) => fd.append('files', f));
      const res = await fetch('/api/admin/quote-examples', {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(data.error || 'No se pudieron procesar los archivos adjuntos.');
        return;
      }
      if (Array.isArray(data?.examples)) {
        setExamples(data.examples);
      }
      window.dispatchEvent(new Event('figura:org-updated'));
      setSaveMessage(
        `${data?.added?.length || files.length} ejemplo(s) analizados y guardados para personalizar tus cotizaciones.`
      );
      setTimeout(() => setSaveMessage(null), 3000);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Error al subir ejemplos de cotización.');
    } finally {
      setUploadingExamples(false);
    }
  };

  const handleAddPastedExample = async () => {
    if (!pasteRawText.trim() || !canEdit) return;
    const title = pasteTitle.trim() || `Ejemplo manual ${examples.length + 1}`;
    setUploadingExamples(true);
    setErrorMessage(null);
    setSaveMessage(null);

    try {
      if (isDemo) {
        const styleProfile = extractQuoteStyleDeterministic(
          pasteRawText.trim(),
          title,
          name || organization?.name
        );
        const updated = addDemoQuoteExamplesLocal([
          {
            id: `demo-ex-${Date.now()}`,
            name: title,
            fileType: 'text',
            rawText: pasteRawText.trim().slice(0, MAX_QUOTE_RAW_TEXT),
            styleProfile,
            createdAt: new Date().toISOString(),
            fallbackMode: true,
          },
        ]);
        setExamples(updated);
        setPasteTitle('');
        setPasteRawText('');
        setSaveMessage('Ejemplo de texto guardado y perfil IA actualizado.');
        setTimeout(() => setSaveMessage(null), 3000);
        return;
      }

      const res = await fetch('/api/admin/quote-examples', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: title,
          fileType: 'text',
          rawText: pasteRawText.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(data.error || 'No se pudo guardar el ejemplo pegado.');
        return;
      }
      if (Array.isArray(data?.examples)) {
        setExamples(data.examples);
      }
      setPasteTitle('');
      setPasteRawText('');
      window.dispatchEvent(new Event('figura:org-updated'));
      setSaveMessage('Ejemplo agregado al aprendizaje de estilo IA.');
      setTimeout(() => setSaveMessage(null), 3000);
    } catch {
      setErrorMessage('Error de conexión al guardar ejemplo.');
    } finally {
      setUploadingExamples(false);
    }
  };

  const handleDeleteExample = async (id: string) => {
    if (!canEdit) return;
    setErrorMessage(null);
    if (isDemo) {
      const next = deleteDemoQuoteExampleLocal(id);
      setExamples(next);
      return;
    }

    try {
      const res = await fetch(`/api/admin/quote-examples?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(data.error || 'No se pudo eliminar el ejemplo.');
        return;
      }
      if (Array.isArray(data?.examples)) {
        setExamples(data.examples);
      }
      window.dispatchEvent(new Event('figura:org-updated'));
    } catch {
      setErrorMessage('Error de conexión al eliminar ejemplo.');
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Mi Cuenta y Administración de Empresa
            </h1>
            <Badge variant="outline" className="text-xs font-medium">
              Plan {activePlanName}
            </Badge>
            {isDemo && (
              <Badge className="bg-[#467366]/15 text-[#2E5248] border-[#467366]/30 text-xs">
                Sandbox Demo Local
              </Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Configure logo, datos de facturación, representante comercial, cuentas bancarias y ejemplos previos para personalizar sus cotizaciones IA y PDF.
          </p>
        </div>

        {canEdit && (
          <Button
            type="button"
            onClick={handleSaveAccount}
            disabled={saving}
            className="gap-2 bg-[#4A607A] hover:bg-[#3F536B] text-white shrink-0"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Guardar Cambios
          </Button>
        )}
      </div>

      {!canEdit && (
        <div className="rounded-xl border border-amber-300/70 bg-amber-50/80 dark:bg-amber-950/30 p-3.5 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2.5">
          <Lock className="h-4 w-4 shrink-0 text-amber-600" />
          <span>
            Vista de solo lectura. Solo usuarios con rol <strong>Dueño</strong> o <strong>Administrador</strong> pueden modificar la identidad corporativa, datos bancarios o ejemplos de cotización.
          </span>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/40 bg-destructive/10 p-3.5 text-xs text-destructive font-medium"
        >
          {errorMessage}
        </div>
      )}

      {saveMessage && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3.5 text-xs text-emerald-800 dark:text-emerald-200 font-medium flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{saveMessage}</span>
        </div>
      )}

      <form onSubmit={handleSaveAccount} className="space-y-6">
        {/* 1. Identidad, Logo y Representante */}
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Building2 className="h-4 w-4 text-[#4A607A]" />
              Identidad de Empresa, Logo &amp; Representante
            </CardTitle>
            <CardDescription className="text-xs">
              Los datos de facturación y cuenta bancaria solo se integran en cotizaciones cuando marques manualmente la casilla opcional en el formulario o PDF.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <LogoUploadField
              companyName={name}
              logoUrl={logoUrl}
              onChange={setLogoUrl}
              disabled={!canEditLogo}
              allowUploadWhenLocked={canEdit}
              lockedNotice="Puedes previsualizar tu logo aquí; su impresión oficial en PDF y Orden Operativa se activa desde Operación Esencial ($39.990/mes) y en Portal /q desde Crecimiento Inteligente IA ($79.990/mes)."
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="acc_name" className="text-xs font-medium">
                  Nombre Comercial *
                </Label>
                <Input
                  id="acc_name"
                  required
                  disabled={!canEdit}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="acc_legal_name" className="text-xs font-medium">
                  Razón Social (Facturación)
                </Label>
                <Input
                  id="acc_legal_name"
                  disabled={!canEdit}
                  placeholder="Ej: Productora de Eventos DUO SpA"
                  value={legalName}
                  onChange={(e) => setLegalName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="acc_rut" className="text-xs font-medium flex items-center justify-between">
                  <span>RUT Empresa</span>
                  {rutTyped && (
                    <span
                      className={`text-[10px] font-semibold ${
                        rutValid ? 'text-emerald-600' : 'text-destructive'
                      }`}
                    >
                      {rutValid ? 'RUT válido' : 'Dígito verificador inválido'}
                    </span>
                  )}
                </Label>
                <Input
                  id="acc_rut"
                  disabled={!canEdit}
                  placeholder="76.123.456-7"
                  value={rut}
                  onChange={(e) => setRut(e.target.value)}
                  onBlur={() => {
                    if (rut.trim().length >= 3) setRut(formatRutCL(rut.trim()));
                  }}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="acc_subtitle" className="text-xs font-medium">
                  Giro / Subtítulo Comercial
                </Label>
                <Input
                  id="acc_subtitle"
                  disabled={!canEdit}
                  placeholder="Ej: PRODUCCIÓN INTEGRAL DE EVENTOS & MÚSICA"
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="acc_location" className="text-xs font-medium">
                  Ciudad / Dirección Comercial
                </Label>
                <Input
                  id="acc_location"
                  disabled={!canEdit}
                  placeholder="Santiago, Chile"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="acc_email" className="text-xs font-medium">
                    Email Comercial
                  </Label>
                  <Input
                    id="acc_email"
                    type="email"
                    aria-invalid={contactEmailInvalid}
                    disabled={!canEdit}
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="acc_phone" className="text-xs font-medium">
                    Teléfono / WhatsApp
                  </Label>
                  <Input
                    id="acc_phone"
                    disabled={!canEdit}
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="pt-3 border-t grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="acc_rep_name" className="text-xs font-medium flex items-center gap-1.5">
                  <UserCheck className="h-3.5 w-3.5 text-[#4A607A]" />
                  Nombre Representante / Firma en Cotizaciones
                </Label>
                <Input
                  id="acc_rep_name"
                  disabled={!canEdit}
                  placeholder="Ej: Camila Valdés — Dirección Comercial"
                  value={representativeName}
                  onChange={(e) => setRepresentativeName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="acc_rep_role" className="text-xs font-medium">
                  Cargo / Firma de Cierre
                </Label>
                <Input
                  id="acc_rep_role"
                  disabled={!canEdit}
                  placeholder="Ej: Productora General"
                  value={representativeRole}
                  onChange={(e) => setRepresentativeRole(e.target.value)}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 2. Datos Bancarios y Marca Blanca */}
        <Card>
          <CardHeader className="pb-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <Landmark className="h-4 w-4 text-[#4A607A]" />
                  Datos Bancarios de Transferencia
                </CardTitle>
                <CardDescription className="text-xs">
                  Disponibles como relleno opcional en cotizaciones (la casilla parte desmarcada por defecto).
                </CardDescription>
              </div>
              {!canEditBank && (
                <Badge
                  variant="outline"
                  className="text-[11px] bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30 gap-1"
                >
                  <Lock className="h-3 w-3" />
                  Operación Esencial
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {!canEditBank && (
              <div className="p-3 rounded-lg border border-amber-500/30 bg-amber-500/10 text-xs text-amber-800 dark:text-amber-200 flex items-center justify-between gap-2">
                <span>
                  Los datos bancarios integrados en PDF y Portal /q se desbloquean desde{' '}
                  <strong>Operación Esencial ($39.990/mes)</strong>.
                </span>
                <Link href="/billing" className="underline font-semibold shrink-0">
                  Ver planes
                </Link>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="acc_banco" className="text-xs font-medium">
                  Banco
                </Label>
                <Input
                  id="acc_banco"
                  disabled={!canEdit || !canEditBank}
                  placeholder="Ej: Banco de Chile"
                  value={bankInfo.banco || ''}
                  onChange={(e) => setBankInfo({ ...bankInfo, banco: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="acc_tipo_cuenta" className="text-xs font-medium">
                  Tipo de Cuenta
                </Label>
                <Input
                  id="acc_tipo_cuenta"
                  disabled={!canEdit || !canEditBank}
                  placeholder="Cuenta Corriente"
                  value={bankInfo.tipo_cuenta || ''}
                  onChange={(e) => setBankInfo({ ...bankInfo, tipo_cuenta: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="acc_numero_cuenta" className="text-xs font-medium">
                  N° de Cuenta
                </Label>
                <Input
                  id="acc_numero_cuenta"
                  disabled={!canEdit || !canEditBank}
                  value={bankInfo.numero_cuenta || ''}
                  onChange={(e) => setBankInfo({ ...bankInfo, numero_cuenta: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="acc_titular" className="text-xs font-medium">
                  Titular Cuenta
                </Label>
                <Input
                  id="acc_titular"
                  disabled={!canEdit || !canEditBank}
                  value={bankInfo.titular || ''}
                  onChange={(e) => setBankInfo({ ...bankInfo, titular: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="acc_bank_rut" className="text-xs font-medium">
                  RUT Titular
                </Label>
                <Input
                  id="acc_bank_rut"
                  disabled={!canEdit || !canEditBank}
                  value={bankInfo.rut || ''}
                  onChange={(e) => setBankInfo({ ...bankInfo, rut: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="acc_bank_email" className="text-xs font-medium">
                  Correo Comprobantes
                </Label>
                <Input
                  id="acc_bank_email"
                  type="email"
                  aria-invalid={bankEmailInvalid}
                  disabled={!canEdit || !canEditBank}
                  value={bankInfo.email || ''}
                  onChange={(e) => setBankInfo({ ...bankInfo, email: e.target.value })}
                />
              </div>
            </div>

            {canEditWhiteLabel && (
              <div className="pt-3 border-t space-y-3">
                <label className="flex items-center gap-2.5 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={hideFiguraBranding}
                    onChange={(e) => setHideFiguraBranding(e.target.checked)}
                    className="h-4 w-4 rounded"
                  />
                  <span>Ocultar huella &ldquo;FIGURA&rdquo; en PDFs y Portal /q (Marca Blanca 100%)</span>
                </label>
                <div className="space-y-1.5">
                  <Label htmlFor="acc_wl_footer" className="text-xs font-medium">
                    Pie Legal Personalizado en Documentos
                  </Label>
                  <Input
                    id="acc_wl_footer"
                    disabled={!canEdit}
                    placeholder="Ej: Garantía técnica sujeta a contrato."
                    value={whiteLabelFooter}
                    onChange={(e) => setWhiteLabelFooter(e.target.value)}
                  />
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 3. Moneda diaria y Políticas SII */}
        <Card>
          <CardHeader className="pb-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <Percent className="h-4 w-4 text-[#4A607A]" />
                  Tasas Multimoneda (UF / USD) &amp; Políticas SII
                </CardTitle>
                <CardDescription className="text-xs">
                  Moneda base de la cuenta: CLP (con precisión de 2 decimales en UF y Dólar Observado).
                </CardDescription>
              </div>
              {canEdit && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleSyncDailyFx}
                  disabled={fxRefreshing}
                  className="gap-1.5 text-xs shrink-0"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${fxRefreshing ? 'animate-spin' : ''}`} />
                  Sincronizar FX del día
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="acc_uf_rate" className="text-xs font-medium">
                Valor UF Referencia (CLP)
              </Label>
              <ChileanNumberInput
                id="acc_uf_rate"
                decimals={2}
                min={1000}
                max={500000}
                step={0.01}
                disabled={!canEdit}
                value={ufRateClp}
                onValueChange={setUfRateClp}
              />
              <p className="text-[11px] text-muted-foreground">
                Diaria: ${formatChileanNumber(dailyFx.ufClp, 2)} ({dailyFx.date})
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="acc_usd_rate" className="text-xs font-medium">
                Valor USD Referencia (CLP)
              </Label>
              <ChileanNumberInput
                id="acc_usd_rate"
                decimals={2}
                min={100}
                max={10000}
                step={0.01}
                disabled={!canEdit}
                value={usdRateClp}
                onValueChange={setUsdRateClp}
              />
              <p className="text-[11px] text-muted-foreground">
                Diaria: ${formatChileanNumber(dailyFx.usdClp, 2)} ({dailyFx.date})
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="acc_min_margin" className="text-xs font-medium">
                Piso Margen Mínimo (%)
              </Label>
              <ChileanNumberInput
                id="acc_min_margin"
                decimals={1}
                min={0}
                max={95}
                step={0.5}
                disabled={!canEdit}
                value={minMarginPct}
                onValueChange={setMinMarginPct}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="acc_tax_regime" className="text-xs font-medium">
                Régimen Tributario SII
              </Label>
              <Select
                id="acc_tax_regime"
                disabled={!canEdit}
                value={taxRegime}
                onChange={(e) => setTaxRegime(e.target.value as TaxRegime)}
                options={[
                  { value: 'afecto_iva', label: 'Régimen General Afecto IVA (19%)' },
                  { value: 'sociedad_profesionales', label: 'Sociedad de Profesionales (Exento)' },
                  { value: 'exportacion_turismo', label: 'Exportación / Turismo Exento' },
                ]}
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="acc_retention" className="text-xs font-medium">
                Política Retención Boletas Honorarios 15,25% (2026)
              </Label>
              <Select
                id="acc_retention"
                disabled={!canEdit}
                value={retentionPolicy}
                onChange={(e) => setRetentionPolicy(e.target.value as HonorariosRetentionPolicy)}
                options={[
                  { value: 'contractor', label: 'Prestador asume retención (se descuenta 15,25%)' },
                  { value: 'company', label: 'Empresa asume gross-up completo (líquido pactado)' },
                  { value: 'split_50_50', label: 'Compartida 50% empresa / 50% prestador' },
                ]}
              />
            </div>
          </CardContent>
        </Card>
      </form>

      {/* 4. Ejemplos de Cotizaciones Previas & Aprendizaje IA */}
      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#4A607A]" />
                Ejemplos de Cotizaciones Previas &amp; Estilo IA
              </CardTitle>
              <CardDescription className="text-xs">
                Adjunte sus cotizaciones anteriores (PDF, Excel/CSV, imágenes o texto) para que la IA y el generador PDF adopten su tono, saludo, ficha técnica, reserva 50% y formato económico.
              </CardDescription>
            </div>
            <Badge variant="outline" className="text-xs font-mono shrink-0">
              {examples.length}/{MAX_QUOTE_EXAMPLES} ejemplos
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-5">
          {mergedProfile && (
            <div className="rounded-xl border border-[#4A607A]/25 bg-[#4A607A]/5 p-4 space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-semibold text-[#2E3F54] dark:text-slate-100 flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-[#4A607A]" />
                  Perfil de Estilo IA Aprendido
                </span>
                <Badge variant="secondary" className="text-[11px]">
                  Estructura: {PRICING_MODE_LABELS[mergedProfile.pricingMode]}
                </Badge>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-muted-foreground">
                <p>
                  <strong className="text-foreground">Título:</strong> {mergedProfile.titlePattern}
                </p>
                <p>
                  <strong className="text-foreground">Reserva/Abono:</strong>{' '}
                  {mergedProfile.depositClausePct}%
                </p>
                <p>
                  <strong className="text-foreground">Saludo:</strong> {mergedProfile.greetingStyle}
                </p>
                <p>
                  <strong className="text-foreground">Cierre:</strong>{' '}
                  {mergedProfile.closingSignature}
                </p>
              </div>
              {mergedProfile.discountSubtitle && (
                <p className="text-xs text-[#4A607A] font-medium">
                  Subtítulo promocional detectado: {mergedProfile.discountSubtitle}
                </p>
              )}
              {mergedProfile.technicalSections.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {mergedProfile.technicalSections.map((sec) => (
                    <Badge key={sec} variant="outline" className="text-[10px]">
                      {sec}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          )}

          {canEdit && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <label
                className={`rounded-xl border-2 border-dashed p-5 flex flex-col items-center justify-center text-center gap-2 transition-colors ${
                  uploadingExamples
                    ? 'opacity-60 cursor-wait bg-muted/30'
                    : 'hover:border-[#4A607A]/60 hover:bg-muted/20 cursor-pointer'
                }`}
              >
                {uploadingExamples ? (
                  <Loader2 className="h-6 w-6 animate-spin text-[#4A607A]" />
                ) : (
                  <UploadCloud className="h-6 w-6 text-[#4A607A]" />
                )}
                <div className="space-y-0.5">
                  <p className="text-xs font-semibold text-foreground">
                    Adjuntar archivos de cotizaciones previas (múltiple)
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    PDF, Excel (.xlsx/.xls), CSV, Imágenes (PNG/JPG/WEBP) o TXT
                  </p>
                </div>
                <input
                  type="file"
                  multiple
                  data-testid="quote-examples-input"
                  accept=".pdf,.xlsx,.xls,.csv,.png,.jpg,.jpeg,.webp,.txt"
                  onChange={handleUploadFiles}
                  className="hidden"
                />
              </label>

              <div className="rounded-xl border p-4 space-y-2.5 bg-muted/15">
                <p className="text-xs font-semibold text-foreground">
                  O pegar texto de una cotización anterior
                </p>
                <Input
                  placeholder="Nombre de referencia (Ej: Cotización Matrimonio Cyber)"
                  value={pasteTitle}
                  onChange={(e) => setPasteTitle(e.target.value)}
                  disabled={uploadingExamples}
                  className="h-8 text-xs"
                />
                <textarea
                  rows={3}
                  placeholder="Pega aquí el texto de tu cotización (saludo, tabla de evento, ficha técnica, valores, reserva 50% y cierre)..."
                  value={pasteRawText}
                  onChange={(e) => setPasteRawText(e.target.value)}
                  disabled={uploadingExamples}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={uploadingExamples || !pasteRawText.trim()}
                  onClick={handleAddPastedExample}
                  className="gap-1.5 text-xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Aprender de Texto Pegado
                </Button>
              </div>
            </div>
          )}

          {loadingExamples ? (
            <div className="py-6 flex items-center justify-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Cargando ejemplos guardados...
            </div>
          ) : examples.length === 0 ? (
            <p className="text-xs text-muted-foreground italic py-3">
              Aún no has cargado ejemplos de cotizaciones previas. Sube tus PDFs, planillas o textos para activar la personalización automática.
            </p>
          ) : (
            <div className="space-y-2.5">
              {examples.map((ex) => (
                <div
                  key={ex.id}
                  className="rounded-xl border bg-background p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      {fileTypeIcon(ex.fileType)}
                      <span className="text-xs font-semibold text-foreground truncate">
                        {ex.name}
                      </span>
                      <Badge variant="secondary" className="text-[10px]">
                        {PRICING_MODE_LABELS[ex.styleProfile.pricingMode]}
                      </Badge>
                      <Badge variant="outline" className="text-[10px]">
                        Reserva {ex.styleProfile.depositClausePct}%
                      </Badge>
                      {ex.fallbackMode && (
                        <Badge variant="outline" className="text-[10px] text-amber-700 border-amber-400/50">
                          Análisis local
                        </Badge>
                      )}
                    </div>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {ex.styleProfile.rawNotes || ex.styleProfile.greetingStyle}
                    </p>
                    {ex.styleProfile.technicalSections.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {ex.styleProfile.technicalSections.slice(0, 6).map((sec) => (
                          <span
                            key={sec}
                            className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground"
                          >
                            {sec}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {canEdit && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => handleDeleteExample(ex.id)}
                      className="h-8 px-2.5 text-destructive hover:text-destructive shrink-0 self-end sm:self-center"
                      title="Eliminar ejemplo"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

'use client';

import { useEffect, useState, useCallback } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Sidebar } from '@/components/layout/sidebar';
import { Header } from '@/components/layout/header';
import { DemoBanner } from '@/components/layout/demo-banner';
import { TierWorkspaceBanner } from '@/components/billing/feature-gate';
import { FiguraTourProvider } from '@/components/guide/FiguraTourProvider';

const FiguraGuideBot = dynamic(
  () => import('@/components/guide/FiguraGuideBot').then((m) => m.FiguraGuideBot),
  { ssr: false }
);

const SupportWidget = dynamic(
  () => import('@/components/support/SupportWidget').then((m) => m.SupportWidget),
  { ssr: false }
);
import { Sheet, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useUser } from '@/hooks/use-user';
import { useWorkspaceConfig } from '@/hooks/use-workspace-config';
import { createClient } from '@/lib/supabase/client';
import { disableLocalDemoMode } from '@/lib/supabase/local-demo-client';
import { canCreateProject, countProjectsForQuota } from '@/lib/plan-guards';
import { FIGURA_HQ_ORG_SLUG } from '@/lib/constants';
import { Loader2, Eye, ArrowLeft, Shield, Crown } from 'lucide-react';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [supportMounted, setSupportMounted] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [returningHome, setReturningHome] = useState(false);
  const [quotaCounts, setQuotaCounts] = useState<{ projectCount?: number; costCount?: number }>({});
  const { organization, profile, authUser, loading, isAdmin, isSuperAdmin, isDemo } = useUser();
  const { isDuoExempt, entitlements, terms } = useWorkspaceConfig();

  const refreshQuotaCounts = useCallback(async () => {
    if (isDuoExempt || isDemo || !organization?.id) return;
    try {
      const supabase = createClient();
      const [{ data: eventsRows }, { count: costsTotal }] = await Promise.all([
        supabase
          .from('events')
          .select('id, status, deleted_at, created_at')
          .eq('organization_id', organization.id),
        supabase
          .from('master_costs')
          .select('id', { count: 'exact', head: true })
          .eq('organization_id', organization.id),
      ]);
      const usage = countProjectsForQuota((eventsRows as any[]) || []);
      const projectGuard = canCreateProject(entitlements, usage);
      setQuotaCounts({
        projectCount: projectGuard.current,
        costCount: typeof costsTotal === 'number' ? costsTotal : undefined,
      });
    } catch {
      // Ignorar si falla lectura de contadores auxiliares
    }
  }, [isDuoExempt, isDemo, organization?.id, entitlements]);

  useEffect(() => {
    refreshQuotaCounts();
  }, [refreshQuotaCounts, pathname]);

  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onOpenSupport = () => {
      setSidebarOpen(false);
      setSupportMounted(true);
      setSupportOpen(true);
    };
    const onCloseSupport = () => {
      setSupportOpen(false);
    };
    window.addEventListener('figura:support-open', onOpenSupport);
    window.addEventListener('figura:support-close', onCloseSupport);
    return () => {
      window.removeEventListener('figura:support-open', onOpenSupport);
      window.removeEventListener('figura:support-close', onCloseSupport);
    };
  }, []);

  useEffect(() => {
    const onRefresh = () => refreshQuotaCounts();
    window.addEventListener('figura:local-db-changed', onRefresh);
    window.addEventListener('figura:org-updated', onRefresh);
    return () => {
      window.removeEventListener('figura:local-db-changed', onRefresh);
      window.removeEventListener('figura:org-updated', onRefresh);
    };
  }, [refreshQuotaCounts]);

  const handleSignOut = async () => {
    if (isDemo) {
      disableLocalDemoMode();
      window.location.href = '/';
      return;
    }
    try {
      if (isSuperAdmin && organization && organization.slug !== FIGURA_HQ_ORG_SLUG) {
        await fetch('/api/admin/switch-company', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ returnHome: true }),
        }).catch(() => {});
      }
      await fetch('/api/auth/mfa-email/verify', { method: 'DELETE' }).catch(() => {});
      const supabase = createClient();
      await supabase.auth.signOut();
      if (typeof window !== 'undefined') {
        Object.keys(window.localStorage).forEach((k) => {
          if (k.startsWith('figura_vertical_') || k.startsWith('figura_preselected_')) {
            window.localStorage.removeItem(k);
          }
        });
      }
    } finally {
      window.location.href = '/login';
    }
  };

  const handleReturnHome = async () => {
    setReturningHome(true);
    try {
      const res = await fetch('/api/admin/switch-company', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ returnHome: true }),
      });
      if (res.ok) {
        window.location.href = '/saas-hq';
      } else {
        setReturningHome(false);
      }
    } catch {
      setReturningHome(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const orgName = organization?.name || 'FIGURA';
  const activeEmail = profile?.email || authUser?.email || null;

  return (
    <FiguraTourProvider>
      <div
        data-theme-preset={isDuoExempt ? 'obsidian_gold' : entitlements.themePreset}
        className="min-h-screen bg-background flex"
      >
      {/* Desktop Sidebar */}
      <div className="hidden lg:block">
        <Sidebar
          isAdmin={isAdmin}
          isSuperAdmin={isSuperAdmin}
          isDemo={isDemo}
          isDuoExempt={isDuoExempt}
          organizationName={orgName}
          organizationLogoUrl={organization?.logo_url}
          userEmail={activeEmail}
          profile={profile}
          terms={terms}
          entitlements={entitlements}
          onSignOut={handleSignOut}
        />
      </div>

      <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
        <div className="w-full h-full">
          <SheetHeader className="sr-only">
            <SheetTitle>Navegación del Dashboard</SheetTitle>
          </SheetHeader>
          <Sidebar
            isAdmin={isAdmin}
            isSuperAdmin={isSuperAdmin}
            isDemo={isDemo}
            isDuoExempt={isDuoExempt}
            organizationName={orgName}
            organizationLogoUrl={organization?.logo_url}
            userEmail={activeEmail}
            profile={profile}
            terms={terms}
            entitlements={entitlements}
            onSignOut={handleSignOut}
          />
        </div>
      </Sheet>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:ml-64">
        {isDemo && <DemoBanner isSuperAdmin={isSuperAdmin} onSignOut={handleSignOut} />}
        {!isDuoExempt && !isDemo && (
          <TierWorkspaceBanner
            entitlements={entitlements}
            projectCount={quotaCounts.projectCount}
            costCount={quotaCounts.costCount}
          />
        )}
        {isSuperAdmin && organization && organization.slug !== FIGURA_HQ_ORG_SLUG && (
          <div className="bg-slate-900 text-slate-100 border-b border-indigo-500/30 px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <Badge className="bg-indigo-500 text-white border-0 gap-1">
                <Eye className="h-3 w-3" />
                Modo Observación / Asesoría Super Admin
              </Badge>
              <span className="text-slate-300">
                Visualizando el entorno externo de <strong className="text-white">{organization.name}</strong>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Link href="/saas-hq">
                <Button size="sm" variant="ghost" className="h-7 gap-1 text-xs text-slate-300 hover:text-white hover:bg-slate-800">
                  <Crown className="h-3.5 w-3.5 text-amber-400" />
                  FIGURA HQ
                </Button>
              </Link>
              <Link href="/governance">
                <Button size="sm" variant="ghost" className="h-7 gap-1 text-xs text-slate-300 hover:text-white hover:bg-slate-800">
                  <Shield className="h-3.5 w-3.5" />
                  Gobernanza
                </Button>
              </Link>
              <Button
                type="button"
                size="sm"
                disabled={returningHome}
                onClick={handleReturnHome}
                className="h-7 gap-1.5 text-xs bg-amber-400 text-slate-950 hover:bg-amber-300 font-semibold"
              >
                {returningHome ? <Loader2 className="h-3 w-3 animate-spin" /> : <ArrowLeft className="h-3 w-3" />}
                Volver a FIGURA HQ
              </Button>
            </div>
          </div>
        )}
        <Header onToggleSidebar={() => setSidebarOpen(true)} onSignOut={handleSignOut} />
        <main className="p-6 flex-1 overflow-auto pb-20">
          {children}
        </main>
      </div>
      <FiguraGuideBot />
      {supportMounted && (
        <SupportWidget open={supportOpen} onOpenChange={setSupportOpen} />
      )}
    </div>
    </FiguraTourProvider>
  );
}

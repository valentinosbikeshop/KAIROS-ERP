'use client';

import { Suspense } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { FiguraLogo, CompanyLogoMark } from '@/components/ui/figura-logo';
import { Button } from '@/components/ui/button';
import {
  Activity,
  ArrowLeft,
  Building2,
  CreditCard,
  Crown,
  Eye,
  Landmark,
  LifeBuoy,
  Lock,
  LogOut,
  Receipt,
  Shield,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { navLinks, adminLinks } from './nav-links';
import { canUseAnalytics, canUseTreasury } from '@/lib/plan-guards';
import { resolveSupportAccess } from '@/lib/support-access';
import { can } from '@/lib/rbac';
import { getVerticalModuleIcon, getVerticalModuleMeta } from '@/lib/vertical-modules';
import type { IndustryTerminology } from '@/lib/industries';
import type { Profile } from '@/types/database';
import type { ResolvedEntitlements } from '@/types';

interface SidebarProps {
  isAdmin: boolean;
  isSuperAdmin?: boolean;
  isDemo?: boolean;
  isDuoExempt?: boolean;
  isHqMode?: boolean;
  isTenantInspectionMode?: boolean;
  onReturnHome?: () => void;
  organizationName?: string;
  organizationLogoUrl?: string | null;
  userEmail?: string | null;
  profile?: Profile | null;
  terms?: IndustryTerminology;
  entitlements?: ResolvedEntitlements;
  onSignOut?: () => void;
}

function HqSidebarNav() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const activeTab = searchParams.get('tab');

  const sections = [
    {
      title: 'FINANZAS & SII (FIGURA SpA)',
      items: [
        {
          href: '/saas-hq',
          label: 'Resumen Ejecutivo',
          icon: Crown,
          isActive: pathname === '/saas-hq' && (!activeTab || activeTab === 'resumen'),
        },
        {
          href: '/saas-hq?tab=f29',
          label: 'Declaración F29 & DTE',
          icon: Landmark,
          isActive: pathname === '/saas-hq' && (activeTab === 'f29' || activeTab === 'sii'),
        },
        {
          href: '/saas-hq?tab=opex',
          label: 'Egresos, Facturas & Correo',
          icon: Receipt,
          isActive: pathname === '/saas-hq' && activeTab === 'opex',
        },
      ],
    },
    {
      title: 'CLIENTES & COMERCIAL',
      items: [
        {
          href: '/governance',
          label: 'Clientes & Accesos',
          icon: Shield,
          isActive: pathname === '/governance' && activeTab !== 'plans',
        },
        {
          href: '/governance?tab=plans',
          label: 'Planes, Precios & Khipu',
          icon: Sparkles,
          isActive: pathname === '/governance' && activeTab === 'plans',
        },
      ],
    },
    {
      title: 'SISTEMA & SEGURIDAD',
      items: [
        {
          href: '/saas-hq?tab=autonomia',
          label: 'Automatización & DNS',
          icon: Activity,
          isActive: pathname === '/saas-hq' && activeTab === 'autonomia',
        },
        {
          href: '/security',
          label: 'Seguridad & 2FA',
          icon: ShieldCheck,
          isActive: pathname.startsWith('/security'),
        },
      ],
    },
  ];

  return (
    <div className="space-y-6">
      {sections.map((section) => (
        <div key={section.title} className="px-3.5">
          <h4 className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8C6F42]">
            {section.title}
          </h4>
          <nav className="space-y-1">
            {section.items.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'relative flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 tactile-press',
                    item.isActive
                      ? 'bg-[#0B0E15] text-[#EDE0C8] font-semibold shadow-sm border border-[#D8C39E]/40'
                      : 'text-muted-foreground hover:bg-white/60 hover:text-foreground'
                  )}
                >
                  {item.isActive && (
                    <span
                      className="absolute left-0 top-2 bottom-2 w-[2.5px] rounded-r-full bg-[#D8C39E]"
                      aria-hidden="true"
                    />
                  )}
                  <Icon
                    className={cn(
                      'h-4 w-4 shrink-0 transition-colors',
                      item.isActive ? 'text-[#D8C39E]' : 'text-[#8C6F42]'
                    )}
                  />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      ))}
    </div>
  );
}

export function Sidebar({
  isAdmin,
  isSuperAdmin = false,
  isDemo = false,
  isDuoExempt = false,
  isHqMode = false,
  isTenantInspectionMode = false,
  onReturnHome,
  organizationName = 'FIGURA',
  organizationLogoUrl,
  userEmail,
  profile,
  terms,
  entitlements,
  onSignOut,
}: SidebarProps) {
  const pathname = usePathname();

  const visibleAdminLinks = adminLinks.filter((link) => {
    if (link.href === '/governance') {
      return isSuperAdmin || (!isDemo && isAdmin);
    }
    return true;
  });

  const activeIndustryType = isDuoExempt
    ? 'eventos_banqueteria'
    : entitlements?.industryType || 'eventos_banqueteria';
  const supportAccess = resolveSupportAccess(
    entitlements,
    isDemo ? { id: '', is_demo: true } : null,
    profile?.role,
    isSuperAdmin
  );
  const verticalMeta = getVerticalModuleMeta(activeIndustryType);
  const VerticalIcon = getVerticalModuleIcon(activeIndustryType);

  const resolveNavLabel = (href: string, defaultLabel: string) => {
    if (href === '/especialidad') return verticalMeta.navLabel;
    if (!terms || isDuoExempt) return defaultLabel;
    if (href === '/costs') return terms.catalogLabel;
    if (href === '/events') return terms.projectPlural;
    if (href === '/analytics') return terms.analyticsLabel;
    return defaultLabel;
  };

  return (
    <aside className="w-64 fixed left-0 top-0 bottom-0 h-full border-r border-white/80 bg-white/75 backdrop-blur-2xl flex flex-col z-50 shadow-[0_8px_30px_rgba(71,85,105,0.06)] transition-colors duration-300">
      <div className="h-16 flex items-center px-4 border-b border-slate-200/75 shrink-0 gap-2.5">
        <CompanyLogoMark
          name={organizationName}
          logoUrl={organizationLogoUrl}
          isDemo={isDemo}
          size="sm"
        />
        <div className="min-w-0 flex-1 flex items-center gap-1.5">
          <span className="font-semibold text-sm tracking-tight truncate text-foreground" title={organizationName}>
            {organizationName}
          </span>
          <span
            className={cn(
              'text-[9px] px-1.5 py-0.5 rounded-full font-semibold tracking-wider border shrink-0',
              isHqMode
                ? 'bg-[#0B0E15] text-[#D8C39E] border-[#D8C39E]/40'
                : isDemo
                ? 'bg-[#467366]/12 text-[#2E5248] border-[#467366]/25'
                : 'bg-[#4A607A]/12 text-[#3B4F66] border-[#4A607A]/25'
            )}
          >
            {isHqMode ? 'HQ' : isDemo ? 'DEMO' : 'ERP'}
          </span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto py-4 custom-scrollbar">
        {isHqMode ? (
          <Suspense fallback={null}>
            <HqSidebarNav />
          </Suspense>
        ) : (
          <>
            {isTenantInspectionMode && (
              <div className="mb-4 mx-3.5 rounded-xl bg-slate-900 text-slate-100 border border-indigo-500/30 p-3 space-y-2">
                <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-indigo-300">
                  <Eye className="h-3 w-3 shrink-0" />
                  <span className="truncate">Viendo: {organizationName}</span>
                </div>
                {onReturnHome && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={onReturnHome}
                    className="w-full h-7 justify-center gap-1.5 text-xs bg-amber-400 text-slate-950 hover:bg-amber-300 font-semibold"
                  >
                    <ArrowLeft className="h-3 w-3" />
                    Volver a FIGURA SpA
                  </Button>
                )}
              </div>
            )}
        <nav className="px-3.5 space-y-1" data-tour-id="sidebar-nav">
          {navLinks.map((link) => {
            const isSpecialty = link.href === '/especialidad';
            const Icon = isSpecialty ? VerticalIcon : link.icon;
            const isActive =
              pathname === link.href ||
              (link.href !== '/dashboard' && link.href !== '/' && pathname.startsWith(link.href));
            const label = resolveNavLabel(link.href, link.label);
            const isAnalyticsLocked =
              link.href === '/analytics' && entitlements
                ? !canUseAnalytics(entitlements) ||
                  (profile ? !can(profile, 'view_costs_margins', entitlements) : false)
                : false;
            const isTreasuryLocked =
              link.href === '/treasury' && entitlements
                ? !canUseTreasury(entitlements) ||
                  (profile ? !can(profile, 'view_treasury', entitlements) : false)
                : false;
            const isLocked = isAnalyticsLocked || isTreasuryLocked;

            return (
              <Link
                key={link.href}
                href={link.href}
                data-tour-id={isSpecialty ? 'nav-especialidad' : undefined}
                className={cn(
                  'relative flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 tactile-press',
                  isActive
                    ? 'bg-white/90 text-foreground font-semibold shadow-2xs border border-slate-200/80'
                    : isSpecialty
                    ? 'text-foreground/90 bg-[#1261E0]/[0.04] border border-[#1261E0]/15 hover:bg-[#1261E0]/[0.08] hover:text-foreground'
                    : 'text-muted-foreground hover:bg-white/60 hover:text-foreground'
                )}
              >
                {isActive && (
                  <span
                    className="absolute left-0 top-2 bottom-2 w-[2.5px] rounded-r-full bg-[#4A607A]"
                    aria-hidden="true"
                  />
                )}
                <span className="flex items-center gap-3 truncate">
                  <Icon
                    className={cn(
                      'h-4 w-4 shrink-0 transition-colors',
                      isActive ? 'text-[#4A607A]' : isSpecialty && 'text-[#1261E0]'
                    )}
                  />
                  <span className="truncate">{label}</span>
                </span>
                {isLocked ? (
                  <Lock className="h-3 w-3 opacity-60 shrink-0" />
                ) : isSpecialty ? (
                  <span className="text-[9px] uppercase tracking-wider font-semibold px-1.5 py-0.5 rounded-md bg-[#1261E0]/10 text-[#0F4FB8] shrink-0">
                    Rubro
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="mt-6">
          <h4 className="px-6.5 mb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/80">
            Cuenta
          </h4>
          <nav className="px-3.5 space-y-1">
            <Link
              href="/account"
              data-tour-id="nav-account"
              className={cn(
                'relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 tactile-press',
                pathname.startsWith('/account')
                  ? 'bg-white/90 text-foreground font-semibold shadow-2xs border border-slate-200/80'
                  : 'text-muted-foreground hover:bg-white/60 hover:text-foreground'
              )}
            >
              {pathname.startsWith('/account') && (
                <span
                  className="absolute left-0 top-2 bottom-2 w-[2.5px] rounded-r-full bg-[#4A607A]"
                  aria-hidden="true"
                />
              )}
              <Building2
                className={cn(
                  'h-4 w-4 shrink-0 transition-colors',
                  pathname.startsWith('/account') && 'text-[#4A607A]'
                )}
              />
              <span className="truncate">Mi Cuenta / Empresa</span>
            </Link>
            <button
              type="button"
              onClick={() => {
                if (typeof window !== 'undefined') {
                  window.dispatchEvent(new CustomEvent('figura:support-open'));
                }
              }}
              className="relative w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-sm font-medium text-muted-foreground hover:bg-white/60 hover:text-foreground transition-all duration-200 tactile-press text-left"
            >
              <span className="flex items-center gap-3 truncate">
                <LifeBuoy className="h-4 w-4 shrink-0 text-[#4A607A]" />
                <span className="truncate">Soporte y Ayuda</span>
              </span>
              <span
                className={cn(
                  'text-[9px] uppercase tracking-wider font-semibold px-1.5 py-0.5 rounded-md shrink-0',
                  supportAccess.mode === 'ai'
                    ? 'bg-[#0B0E15] text-[#D8C39E]'
                    : 'bg-slate-100 text-slate-600'
                )}
              >
                {supportAccess.mode === 'ai' ? 'IA' : 'FAQ'}
              </span>
            </button>
          </nav>
        </div>

        {/* En Modo Demo NO se muestra la sección Administración */}
        {!isDemo && (isAdmin || isSuperAdmin) && visibleAdminLinks.length > 0 && (
          <div className="mt-8">
            <h4 className="px-6.5 mb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/80">
              Administración
            </h4>
            <nav className="px-3.5 space-y-1">
              {visibleAdminLinks.map((link) => {
                const Icon = link.icon;
                const isActive =
                  pathname === link.href || (link.href !== '/' && pathname.startsWith(link.href));
                const label =
                  link.href === '/governance'
                    ? isSuperAdmin
                      ? 'Gobernanza y Empresas'
                      : 'Equipo y Accesos'
                    : link.label;

                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={cn(
                      'relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 tactile-press',
                      isActive
                        ? 'bg-white/90 text-foreground font-semibold shadow-2xs border border-slate-200/80'
                        : 'text-muted-foreground hover:bg-white/60 hover:text-foreground'
                    )}
                  >
                    {isActive && (
                      <span
                        className="absolute left-0 top-2 bottom-2 w-[2.5px] rounded-r-full bg-[#4A607A]"
                        aria-hidden="true"
                      />
                    )}
                    <Icon
                      className={cn(
                        'h-4 w-4 transition-colors',
                        isActive && 'text-[#4A607A]'
                      )}
                    />
                    {label}
                  </Link>
                );
              })}

              {!isDuoExempt && (
                <Link
                  href="/billing"
                  className={cn(
                    'relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 tactile-press',
                    pathname.startsWith('/billing')
                      ? 'bg-white/90 text-foreground font-semibold shadow-2xs border border-slate-200/80'
                      : 'text-muted-foreground hover:bg-white/60 hover:text-foreground'
                  )}
                >
                  {pathname.startsWith('/billing') && (
                    <span
                      className="absolute left-0 top-2 bottom-2 w-[2.5px] rounded-r-full bg-[#4A607A]"
                      aria-hidden="true"
                    />
                  )}
                  <CreditCard
                    className={cn(
                      'h-4 w-4 transition-colors',
                      pathname.startsWith('/billing') && 'text-[#4A607A]'
                    )}
                  />
                  Suscripción &amp; Estilo
                </Link>
              )}
            </nav>
          </div>
        )}
          </>
        )}
      </div>

      <div className="px-4 py-3.5 border-t border-slate-200/75 bg-white/50 shrink-0 space-y-2.5">
        {userEmail && (
          <p
            className="text-[11px] truncate px-1 text-muted-foreground"
            title={isDemo ? 'visitante@figura-sandbox.cl' : userEmail}
          >
            {isDemo ? 'visitante@figura-sandbox.cl' : userEmail}
          </p>
        )}
        {onSignOut && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onSignOut}
            className="w-full justify-start gap-2 h-8 text-xs font-medium text-muted-foreground border-slate-200/90 hover:bg-rose-50/80 hover:text-rose-700 hover:border-rose-200"
          >
            <LogOut className="h-3.5 w-3.5" />
            {isDemo ? 'Salir de Demo' : 'Cerrar Sesión'}
          </Button>
        )}
        <div className="flex items-center justify-center pt-1">
          <FiguraLogo size="sm" subtitle="Arquitectura Financiera" />
        </div>
      </div>
    </aside>
  );
}

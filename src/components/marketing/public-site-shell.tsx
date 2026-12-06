'use client';

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { FlaskConical, Menu, Moon, Sun, X } from 'lucide-react';
import { FiguraLogo } from '@/components/ui/figura-logo';
import { ScrollProgressHairline } from '@/components/ui/motion-primitives';
import { CookieConsentBanner } from '@/components/legal/cookie-consent-banner';
import { cn } from '@/lib/utils';

type ThemeMode = 'light' | 'dark';

const THEME_STORAGE_KEY = 'figura_welcome_theme';
// Cache at module scope so client-side navigations between public routes keep the
// chosen surface without a light→dark flash (first hydration still matches SSR).
let cachedTheme: ThemeMode | null = null;

interface SiteThemeValue {
  isDark: boolean;
  setTheme: (mode: ThemeMode) => void;
}

const SiteThemeContext = createContext<SiteThemeValue>({ isDark: false, setTheme: () => {} });

export function useSiteTheme() {
  return useContext(SiteThemeContext);
}

export const PUBLIC_NAV = [
  { href: '/', label: 'Inicio' },
  { href: '/plataforma', label: 'Plataforma' },
  { href: '/rubros', label: 'Rubros' },
  { href: '/planes', label: 'Planes' },
  { href: '/empresa', label: 'Empresa' },
] as const;

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8C6F42] focus-visible:ring-offset-2 focus-visible:ring-offset-transparent';

export function PublicSiteShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() || '/';
  const reduceMotion = useReducedMotion();
  const [mode, setMode] = useState<ThemeMode>(() => cachedTheme ?? 'light');
  const [menuOpen, setMenuOpen] = useState(false);
  const isDark = mode === 'dark';

  useEffect(() => {
    if (cachedTheme) return;
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'dark' || saved === 'light') {
        cachedTheme = saved;
        setMode(saved);
      }
    } catch {
      // Storage unavailable (private mode): keep default surface.
    }
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  const setTheme = useCallback((next: ThemeMode) => {
    cachedTheme = next;
    setMode(next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore storage write errors.
    }
  }, []);

  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href));

  const navLinkCls = (active: boolean) =>
    cn(
      'relative px-3 py-1.5 rounded-full text-[13px] font-medium tracking-wide transition-colors duration-200',
      FOCUS_RING,
      active
        ? isDark
          ? 'text-[#06070A]'
          : 'text-[#EDE0C8]'
        : isDark
        ? 'text-[#A3AFC2] hover:text-[#EEF1F6]'
        : 'text-slate-600 hover:text-slate-950'
    );

  return (
    <SiteThemeContext.Provider value={{ isDark, setTheme }}>
      <div
        className={cn(
          'min-h-screen relative overflow-x-clip transition-colors duration-300 flex flex-col',
          isDark
            ? 'obsidian-canvas text-[#EEF1F6] selection:bg-[#D8C39E]/25 selection:text-[#EDE0C8]'
            : 'alabaster-canvas text-slate-900 selection:bg-[#8C7148]/15 selection:text-slate-900'
        )}
      >
        <ScrollProgressHairline />
        <a
          href="#contenido"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-full focus:bg-[#0F172A] focus:px-4 focus:py-2 focus:text-xs focus:text-[#EDE0C8]"
        >
          Saltar al contenido
        </a>

        <div
          className={cn('pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-grain', isDark ? 'obsidian-grid' : 'alabaster-grid')}
          aria-hidden="true"
        >
          <div
            className={cn(
              'absolute -top-48 -left-32 h-[540px] w-[540px] rounded-full blur-[135px] animate-ambient-drift',
              isDark ? 'bg-[#D8C39E]/[0.06]' : 'bg-[#B59666]/[0.10]'
            )}
          />
          <div
            className={cn(
              'absolute top-[30%] -right-40 h-[500px] w-[500px] rounded-full blur-[140px] animate-ambient-drift',
              isDark ? 'bg-[#5E89E8]/[0.05]' : 'bg-[#4A607A]/[0.08]'
            )}
            style={{ animationDelay: '-10s' }}
          />
        </div>

        <header
          className={cn(
            'sticky top-0 z-50 border-b backdrop-blur-2xl backdrop-saturate-150 transition-colors duration-300',
            isDark
              ? 'border-white/[0.07] bg-[#06070A]/78'
              : 'border-slate-200/70 bg-[#FBFAF7]/78 shadow-[0_1px_20px_-10px_rgba(15,23,42,0.10)]'
          )}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-3">
            <Link href="/" aria-label="FIGURA ERP — Inicio" className={cn('rounded-xl', FOCUS_RING)}>
              <FiguraLogo size="md" surface={isDark ? 'obsidian' : 'light'} responsive />
            </Link>

            <nav aria-label="Navegación principal" className="hidden lg:block">
              <ul
                className={cn(
                  'flex items-center gap-0.5 rounded-full p-1 border',
                  isDark ? 'border-white/[0.08] bg-white/[0.03]' : 'border-slate-200/80 bg-white/60'
                )}
              >
                {PUBLIC_NAV.map((item) => {
                  const active = isActive(item.href);
                  return (
                    <li key={item.href} className="relative">
                      {active && (
                        <motion.span
                          layoutId="public-nav-active"
                          className={cn(
                            'absolute inset-0 rounded-full',
                            isDark ? 'bg-[#D8C39E]' : 'bg-[#0F172A]'
                          )}
                          transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 34 }}
                          aria-hidden="true"
                        />
                      )}
                      <Link href={item.href} aria-current={active ? 'page' : undefined} className={navLinkCls(active)}>
                        <span className="relative z-10">{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>

            <div className="flex items-center gap-1.5 sm:gap-2">
              <ThemeToggle isDark={isDark} onChange={setTheme} />
              <Link
                href="/demo"
                className={cn(
                  'hidden md:inline-flex items-center gap-1.5 h-9 px-3 rounded-full text-xs font-medium transition-colors',
                  FOCUS_RING,
                  isDark ? 'text-[#A3AFC2] hover:text-[#EDE0C8] hover:bg-white/[0.05]' : 'text-slate-600 hover:text-slate-950 hover:bg-slate-900/[0.04]'
                )}
              >
                <FlaskConical className={cn('h-3.5 w-3.5', isDark ? 'text-[#D8C39E]' : 'text-[#7A5F36]')} aria-hidden="true" />
                Demo
              </Link>
              <Link
                href="/login"
                className={cn(
                  'hidden sm:inline-flex items-center h-9 px-3.5 rounded-full text-xs font-semibold border transition-colors',
                  FOCUS_RING,
                  isDark
                    ? 'border-white/15 text-[#EEF1F6] hover:border-[#D8C39E]/45 hover:text-[#EDE0C8]'
                    : 'border-slate-300/90 bg-white/70 text-slate-800 hover:border-[#8C7148]/55 hover:bg-white'
                )}
              >
                Iniciar Sesión
              </Link>
              <Link
                href="/register"
                className={cn(
                  'hidden sm:inline-flex items-center h-9 px-4 rounded-full text-xs font-semibold tactile-press transition-colors',
                  FOCUS_RING,
                  isDark
                    ? 'bg-[#D8C39E] text-[#06070A] hover:bg-[#EDE0C8] shadow-[0_8px_24px_-10px_rgba(216,195,158,0.55)]'
                    : 'bg-[#0F172A] text-[#EDE0C8] hover:bg-[#1E293B] shadow-sm'
                )}
              >
                Crear Cuenta
              </Link>
              <button
                type="button"
                aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
                aria-expanded={menuOpen}
                aria-controls="public-mobile-menu"
                onClick={() => setMenuOpen((v) => !v)}
                className={cn(
                  'lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-full border transition-colors',
                  FOCUS_RING,
                  isDark ? 'border-white/12 text-[#EEF1F6] hover:bg-white/[0.06]' : 'border-slate-300/80 text-slate-800 hover:bg-white'
                )}
              >
                {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <AnimatePresence initial={false}>
            {menuOpen && (
              <motion.nav
                id="public-mobile-menu"
                aria-label="Navegación móvil"
                initial={reduceMotion ? false : { height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                transition={{ type: 'spring', stiffness: 380, damping: 38 }}
                className={cn('lg:hidden overflow-hidden border-t', isDark ? 'border-white/[0.07]' : 'border-slate-200/70')}
              >
                <ul className="px-4 sm:px-8 py-3 grid gap-1">
                  {PUBLIC_NAV.map((item) => {
                    const active = isActive(item.href);
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          aria-current={active ? 'page' : undefined}
                          className={cn(
                            'flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium',
                            FOCUS_RING,
                            active
                              ? isDark
                                ? 'bg-[#D8C39E]/12 text-[#EDE0C8]'
                                : 'bg-[#0F172A] text-[#EDE0C8]'
                              : isDark
                              ? 'text-[#A3AFC2] hover:bg-white/[0.04]'
                              : 'text-slate-700 hover:bg-white'
                          )}
                        >
                          {item.label}
                        </Link>
                      </li>
                    );
                  })}
                  <li className="grid grid-cols-3 gap-2 pt-2">
                    <Link href="/demo" className={cn('rounded-xl border px-3 py-2.5 text-center text-xs font-medium', FOCUS_RING, isDark ? 'border-white/12 text-[#EEF1F6]' : 'border-slate-300 text-slate-800 bg-white/70')}>
                      Demo
                    </Link>
                    <Link href="/login" className={cn('rounded-xl border px-3 py-2.5 text-center text-xs font-semibold', FOCUS_RING, isDark ? 'border-white/12 text-[#EEF1F6]' : 'border-slate-300 text-slate-800 bg-white/70')}>
                      Iniciar Sesión
                    </Link>
                    <Link href="/register" className={cn('rounded-xl px-3 py-2.5 text-center text-xs font-semibold', FOCUS_RING, isDark ? 'bg-[#D8C39E] text-[#06070A]' : 'bg-[#0F172A] text-[#EDE0C8]')}>
                      Crear Cuenta
                    </Link>
                  </li>
                </ul>
              </motion.nav>
            )}
          </AnimatePresence>
        </header>

        <main id="contenido" className="flex-1">
          {children}
        </main>

        <SiteFooter isDark={isDark} />
        <CookieConsentBanner />
      </div>
    </SiteThemeContext.Provider>
  );
}

function ThemeToggle({ isDark, onChange }: { isDark: boolean; onChange: (mode: ThemeMode) => void }) {
  const nextLabel = isDark
    ? 'Cambiar a modo claro (Alabaster)'
    : 'Cambiar a modo oscuro (Obsidian)';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label={nextLabel}
      title={nextLabel}
      onClick={() => onChange(isDark ? 'light' : 'dark')}
      className={cn(
        'inline-flex items-center rounded-full p-0.5 border transition-colors cursor-pointer tactile-press',
        FOCUS_RING,
        isDark
          ? 'bg-white/[0.05] border-white/12 hover:border-[#D8C39E]/45 hover:bg-white/[0.08]'
          : 'bg-slate-200/70 border-slate-300/70 hover:border-[#8C6F42]/55 hover:bg-slate-200'
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'inline-flex h-7 w-7 items-center justify-center rounded-full transition-all',
          !isDark ? 'bg-white text-[#7A5F36] shadow-xs' : 'text-[#A3AFC2]'
        )}
      >
        <Sun className="h-3.5 w-3.5" />
      </span>
      <span
        aria-hidden="true"
        className={cn(
          'inline-flex h-7 w-7 items-center justify-center rounded-full transition-all',
          isDark ? 'bg-[#D8C39E] text-[#06070A] shadow-xs' : 'text-slate-600'
        )}
      >
        <Moon className="h-3.5 w-3.5" />
      </span>
    </button>
  );
}

const FOOTER_COLUMNS = [
  {
    title: 'Producto',
    links: [
      { href: '/plataforma', label: 'Plataforma' },
      { href: '/rubros', label: 'Rubros' },
      { href: '/planes', label: 'Planes y precios' },
      { href: '/demo', label: 'Demo interactiva' },
    ],
  },
  {
    title: 'Institucional',
    links: [
      { href: '/empresa', label: 'Empresa y seguridad' },
      { href: '/terms', label: 'Términos de servicio' },
      { href: '/privacy', label: 'Política de privacidad' },
    ],
  },
  {
    title: 'Acceso',
    links: [
      { href: '/login', label: 'Iniciar sesión' },
      { href: '/register', label: 'Crear cuenta' },
    ],
  },
] as const;

function SiteFooter({ isDark }: { isDark: boolean }) {
  return (
    <footer
      className={cn(
        'border-t px-4 sm:px-8 pt-12 pb-8 transition-colors duration-300',
        isDark ? 'border-white/[0.07] bg-[#06070A]/70 text-[#A3AFC2]' : 'border-slate-200/70 bg-white/55 text-slate-600'
      )}
    >
      <div className="max-w-7xl mx-auto grid gap-10 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div className="space-y-3 max-w-xs">
          <FiguraLogo size="sm" surface={isDark ? 'obsidian' : 'light'} />
          <p className="text-xs leading-relaxed">
            Arquitectura financiera para empresas de proyectos en Chile: cotización, margen, tesorería y proyección F29 en una sola plataforma.
          </p>
        </div>
        {FOOTER_COLUMNS.map((col) => (
          <div key={col.title} className="space-y-3">
            <h2 className={cn('text-[11px] uppercase tracking-[0.16em] font-semibold', isDark ? 'text-[#EDE0C8]' : 'text-slate-900')}>
              {col.title}
            </h2>
            <ul className="space-y-2 text-xs">
              {col.links.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className={cn('rounded transition-colors', FOCUS_RING, isDark ? 'hover:text-[#EDE0C8]' : 'hover:text-slate-950')}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div
        className={cn(
          'max-w-7xl mx-auto mt-10 pt-6 border-t flex flex-wrap items-center justify-between gap-3 text-[11px]',
          isDark ? 'border-white/[0.06]' : 'border-slate-200/70'
        )}
      >
        <span>© {new Date().getFullYear()} FIGURA ERP · Santiago, Chile</span>
        <span>Precios en CLP con IVA incluido · Cálculos tributarios según normativa SII vigente</span>
      </div>
    </footer>
  );
}

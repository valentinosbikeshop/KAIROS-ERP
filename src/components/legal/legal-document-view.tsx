'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import {
  CalendarClock,
  Database,
  FileText,
  Lock,
  Scale,
  ShieldCheck,
  UserCheck,
  type LucideIcon,
} from 'lucide-react';
import { PublicSiteShell, useSiteTheme } from '@/components/marketing/public-site-shell';
import { cn } from '@/lib/utils';

export type LegalIconName =
  | 'calendar'
  | 'database'
  | 'file'
  | 'lock'
  | 'scale'
  | 'shield'
  | 'user-check';

export type LegalTone = 'champagne' | 'slate' | 'emerald';

export interface LegalHighlight {
  icon: LegalIconName;
  tone: LegalTone;
  title: string;
  description: string;
}

export interface LegalSection {
  id: string;
  title: string;
  content: string[];
}

export interface LegalDocumentViewProps {
  eyebrowIcon: LegalIconName;
  eyebrowTone: 'champagne' | 'emerald';
  eyebrowText: string;
  titleLead: string;
  titleAccent: string;
  leadDescription: ReactNode;
  highlights: LegalHighlight[];
  sections: LegalSection[];
  footerContactLabel: string;
  footerContactEmail: string;
  crossLinkHref: string;
  crossLinkLabel: string;
}

const ICON_MAP: Record<LegalIconName, LucideIcon> = {
  calendar: CalendarClock,
  database: Database,
  file: FileText,
  lock: Lock,
  scale: Scale,
  shield: ShieldCheck,
  'user-check': UserCheck,
};

function getToneClass(tone: LegalTone, isDark: boolean): string {
  if (tone === 'champagne') return isDark ? 'text-[#D8C39E]' : 'text-[#7A5F36]';
  if (tone === 'emerald') return isDark ? 'text-[#7CD4B8]' : 'text-[#467366]';
  return isDark ? 'text-[#93B4E8]' : 'text-[#4A607A]';
}

function LegalDocumentContent({
  eyebrowIcon,
  eyebrowTone,
  eyebrowText,
  titleLead,
  titleAccent,
  leadDescription,
  highlights,
  sections,
  footerContactLabel,
  footerContactEmail,
  crossLinkHref,
  crossLinkLabel,
}: LegalDocumentViewProps) {
  const { isDark } = useSiteTheme();
  const EyebrowIcon = ICON_MAP[eyebrowIcon];
  const focusRing = isDark
    ? 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D8C39E] focus-visible:ring-offset-2 focus-visible:ring-offset-transparent'
    : 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8C6F42] focus-visible:ring-offset-2 focus-visible:ring-offset-transparent';

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-8 py-10 sm:py-14 space-y-6">
      <section
        className={cn(
          'rounded-3xl p-6 sm:p-8 space-y-4',
          isDark ? 'obsidian-glass-luxury text-[#EEF1F6]' : 'glass-luxury'
        )}
      >
        <div
          className={cn(
            'flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em]',
            getToneClass(eyebrowTone, isDark)
          )}
        >
          <EyebrowIcon className="h-3.5 w-3.5 shrink-0" />
          <span>{eyebrowText}</span>
        </div>

        <h1
          className={cn(
            'text-3xl sm:text-4xl font-semibold tracking-tight',
            isDark ? 'text-[#EEF1F6]' : 'text-slate-950'
          )}
        >
          {titleLead}{' '}
          <span className={cn('editorial-italic', isDark ? 'text-[#D8C39E]' : 'text-[#7A5F36]')}>
            {titleAccent}
          </span>
        </h1>

        <p className={cn('text-sm leading-relaxed', isDark ? 'text-[#C2CCDC]' : 'text-slate-700')}>
          {leadDescription}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          {highlights.map((item) => {
            const HighlightIcon = ICON_MAP[item.icon];
            return (
              <div
                key={item.title}
                className={cn(
                  'rounded-2xl border p-3.5 text-xs space-y-1 transition-colors',
                  isDark
                    ? 'border-white/[0.10] bg-white/[0.04]'
                    : 'border-slate-200/80 bg-white/75'
                )}
              >
                <div
                  className={cn(
                    'flex items-center gap-1.5 font-semibold',
                    isDark ? 'text-[#EEF1F6]' : 'text-slate-900'
                  )}
                >
                  <HighlightIcon className={cn('h-3.5 w-3.5 shrink-0', getToneClass(item.tone, isDark))} />
                  <span>{item.title}</span>
                </div>
                <p className={cn('leading-snug', isDark ? 'text-[#A3AFC2]' : 'text-slate-600')}>
                  {item.description}
                </p>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap gap-2 pt-2">
          {sections.map((sec) => (
            <a
              key={sec.id}
              href={`#${sec.id}`}
              className={cn(
                'text-[11px] font-medium px-2.5 py-1 rounded-full border transition-colors',
                focusRing,
                isDark
                  ? 'border-white/[0.10] bg-white/[0.04] text-[#D8C39E] hover:bg-white/[0.09] hover:text-[#EDE0C8]'
                  : 'border-slate-200/90 bg-white/70 text-slate-700 hover:bg-white hover:text-slate-950'
              )}
            >
              {sec.title}
            </a>
          ))}
        </div>
      </section>

      <div className="space-y-4">
        {sections.map((section) => (
          <section
            key={section.id}
            id={section.id}
            className={cn(
              'rounded-3xl p-6 sm:p-8 space-y-3 scroll-mt-24 transition-colors',
              isDark
                ? 'border border-white/[0.09] bg-[#0B0D13]/85 text-[#EEF1F6] backdrop-blur-2xl shadow-[0_20px_50px_-22px_rgba(0,0,0,0.75)] hover:border-[#D8C39E]/25'
                : 'glass-card'
            )}
          >
            <h2
              className={cn(
                'text-lg sm:text-xl font-semibold',
                isDark ? 'text-[#EEF1F6]' : 'text-slate-950'
              )}
            >
              {section.title}
            </h2>
            <div
              className={cn(
                'space-y-2.5 text-sm leading-relaxed',
                isDark ? 'text-[#A3AFC2]' : 'text-slate-700'
              )}
            >
              {section.content.map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              ))}
            </div>
          </section>
        ))}
      </div>

      <div
        className={cn(
          'flex flex-wrap items-center justify-between gap-4 pt-2 text-xs',
          isDark ? 'text-[#A3AFC2]' : 'text-slate-600'
        )}
      >
        <span>
          {footerContactLabel}:{' '}
          <a
            href={`mailto:${footerContactEmail}`}
            className={cn(
              'underline rounded',
              focusRing,
              isDark ? 'text-[#D8C39E] hover:text-[#EDE0C8]' : 'hover:text-slate-950'
            )}
          >
            {footerContactEmail}
          </a>
        </span>
        <Link
          href={crossLinkHref}
          className={cn(
            'underline font-medium rounded',
            focusRing,
            isDark ? 'text-[#D8C39E] hover:text-[#EDE0C8]' : 'hover:text-slate-950'
          )}
        >
          {crossLinkLabel}
        </Link>
      </div>
    </div>
  );
}

/**
 * Shared client wrapper for legal documentation pages (/terms, /privacy)
 * synchronized with PublicSiteShell's Alabaster/Obsidian theme context.
 */
export function LegalDocumentView(props: LegalDocumentViewProps) {
  return (
    <PublicSiteShell>
      <LegalDocumentContent {...props} />
    </PublicSiteShell>
  );
}

'use client';

import * as React from 'react';
import { isSafeLogoDisplayUrl } from '@/lib/pdf-logo';
import { cn } from '@/lib/utils';

export { isSafeLogoDisplayUrl };

interface FiguraLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  subtitle?: string;
  responsive?: boolean;
  compactOnMobile?: boolean;
  surface?: 'light' | 'obsidian';
  darkSurface?: boolean;
  className?: string;
  wordmarkClassName?: string;
}

const SIZE_MAP = {
  sm: {
    iconCls: 'w-7 h-7',
    title: 'text-xs sm:text-sm',
    badge: 'text-[9px]',
  },
  md: {
    iconCls: 'w-8 h-8 sm:w-9 sm:h-9',
    title: 'text-sm sm:text-base',
    badge: 'text-[9px] sm:text-[10px]',
  },
  lg: {
    iconCls: 'w-10 h-10 sm:w-11 sm:h-11',
    title: 'text-lg sm:text-xl',
    badge: 'text-[10px] sm:text-[11px]',
  },
};

export function FiguraLogo({
  size = 'md',
  showWordmark = true,
  subtitle,
  responsive = true,
  compactOnMobile = false,
  surface = 'light',
  darkSurface = false,
  className,
  wordmarkClassName,
}: FiguraLogoProps) {
  const dims = SIZE_MAP[size];
  const isObsidian = surface === 'obsidian';

  return (
    <div className={cn('group inline-flex items-center gap-2.5 sm:gap-3 select-none', className)}>
      <FiguraEmblem
        surface={isObsidian ? 'obsidian' : 'light'}
        className={cn(
          'shrink-0',
          responsive ? dims.iconCls : size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-11 h-11' : 'w-9 h-9'
        )}
      />

      {showWordmark && (
        <div className={cn('flex flex-col leading-none', compactOnMobile && 'hidden sm:flex')}>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <span
              className={cn(
                'font-semibold tracking-[0.22em] transition-colors',
                isObsidian
                  ? 'text-[#EEF1F6]'
                  : darkSurface
                  ? 'text-slate-800'
                  : 'text-foreground',
                dims.title,
                wordmarkClassName
              )}
            >
              FIGURA
            </span>
            <span
              className={cn(
                'h-3 sm:h-3.5 w-px',
                isObsidian ? 'bg-[#D8C39E]/30' : 'bg-border'
              )}
              aria-hidden="true"
            />
            <span
              className={cn(
                'font-medium tracking-[0.2em] uppercase',
                isObsidian ? 'text-[#D8C39E]' : 'text-[#7C6847]',
                dims.badge
              )}
            >
              ERP
            </span>
          </div>
          {subtitle && (
            <span
              className={cn(
                'hidden sm:block text-[10px] font-medium tracking-[0.04em] mt-1',
                isObsidian ? 'text-[#96A1B5]' : 'text-muted-foreground'
              )}
            >
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * FIGURA Emblem — Interlocking 3-Facet Isometric Architectural Möbius Prism.
 * Frameless 120° rotational geometry weaving three folded isometric ribbons
 * (Champagne Gold crown, Obsidian/Platinum right flank, Satin Slate left flank)
 * around a hollow hexagonal calibration core. Zero outer box, zero literal 'F'.
 */
interface FiguraEmblemProps {
  surface?: 'light' | 'obsidian';
  className?: string;
  animated?: boolean;
}

export function FiguraEmblem({ surface = 'light', className, animated = true }: FiguraEmblemProps) {
  const uid = React.useId().replace(/:/g, '');
  const isObsidian = surface === 'obsidian';
  const facetMotion = animated
    ? 'transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none'
    : '';

  return (
    <svg
      viewBox="0 0 44 44"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn('overflow-visible', className)}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={`fgCrown-${uid}`} x1="12" y1="3.4" x2="38.1" y2="23.8" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#EDE0C8" />
          <stop offset="52%" stopColor="#D8C39E" />
          <stop offset="100%" stopColor={isObsidian ? '#B89968' : '#9A7B49'} />
        </linearGradient>
        <linearGradient id={`fgRight-${uid}`} x1="22" y1="11.4" x2="38.1" y2="40.6" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={isObsidian ? '#F2F5FA' : '#0F172A'} />
          <stop offset="100%" stopColor={isObsidian ? '#B8C3D4' : '#223049'} />
        </linearGradient>
        <linearGradient id={`fgLeft-${uid}`} x1="5.9" y1="9.9" x2="30.8" y2="36.9" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={isObsidian ? '#93A0B4' : '#334155'} />
          <stop offset="100%" stopColor={isObsidian ? '#596579' : '#4E5E74'} />
        </linearGradient>
      </defs>

      {/* Facet 1 — Champagne Gold interlocking crown ribbon */}
      <path
        d="M17.24 23.8L12.38 26.6L12.38 8.95L22 3.4L38.11 12.7L38.11 18.3L21.18 8.53L21.18 16.97L17.24 19.25Z"
        fill={`url(#fgCrown-${uid})`}
        stroke={isObsidian ? '#EDE0C8' : '#8C6F42'}
        strokeOpacity={isObsidian ? 0.28 : 0.35}
        strokeWidth="0.45"
        strokeLinejoin="round"
        className={cn(facetMotion, animated && 'group-hover:-translate-y-[0.55px]')}
      />

      {/* Facet 2 — Adaptive Obsidian / Platinum right interlocking ribbon */}
      <path
        d="M22.82 16.98L22.83 11.37L38.11 20.19L38.11 31.3L22 40.6L17.15 37.8L34.08 28.02L26.77 23.8L26.76 19.25Z"
        fill={`url(#fgRight-${uid})`}
        className={cn(facetMotion, animated && 'group-hover:translate-x-[0.5px] group-hover:translate-y-[0.35px]')}
      />

      {/* Facet 3 — Sculpted Mineral Slate left interlocking ribbon */}
      <path
        d="M25.94 25.22L30.79 28.03L15.51 36.86L5.89 31.3L5.89 12.7L10.74 9.9L10.74 29.45L18.05 25.23L22 27.5Z"
        fill={`url(#fgLeft-${uid})`}
        stroke="#D8C39E"
        strokeOpacity={isObsidian ? 0.32 : 0.22}
        strokeWidth="0.45"
        strokeLinejoin="round"
        className={cn(facetMotion, animated && 'group-hover:-translate-x-[0.5px] group-hover:translate-y-[0.35px]')}
      />
    </svg>
  );
}

interface CompanyLogoMarkProps {
  name: string;
  logoUrl?: string | null;
  isDemo?: boolean;
  size?: 'sm' | 'md';
  className?: string;
}

export function CompanyLogoMark({
  name,
  logoUrl,
  isDemo = false,
  size = 'sm',
  className,
}: CompanyLogoMarkProps) {
  const [imgError, setImgError] = React.useState(false);

  React.useEffect(() => {
    setImgError(false);
  }, [logoUrl]);

  const boxClass = size === 'md' ? 'h-10 w-10 rounded-xl text-xs' : 'h-8 w-8 rounded-lg text-[11px]';

  if (isSafeLogoDisplayUrl(logoUrl) && !imgError) {
    return (
      <div
        className={cn(
          'shrink-0 overflow-hidden border border-border/70 bg-white/80 backdrop-blur-md flex items-center justify-center p-0.5 shadow-2xs',
          boxClass,
          className
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={logoUrl.trim()}
          alt={`Logo de ${name}`}
          onError={() => setImgError(true)}
          className="h-full w-full object-contain rounded-[6px]"
        />
      </div>
    );
  }

  const words = name.trim().split(/\s+/).filter(Boolean);
  const initials =
    words.length >= 2
      ? `${words[0][0]}${words[1][0]}`.toUpperCase()
      : name.slice(0, 2).toUpperCase() || 'FG';

  return (
    <div
      className={cn(
        'shrink-0 flex items-center justify-center font-semibold tracking-wider border shadow-2xs backdrop-blur-md',
        isDemo
          ? 'bg-[#4A607A]/12 text-[#3B4F66] border-[#4A607A]/25'
          : 'bg-[#0B0E15]/90 text-[#EDE0C8] border-[#D8C39E]/35',
        boxClass,
        className
      )}
      title={name}
    >
      {initials}
    </div>
  );
}

'use client';

import { useEffect, useId, useState } from 'react';
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion';
import { cn } from '@/lib/utils';

const NODES = [
  { id: 'cot', n: '01', title: 'Cotización Ejecutiva', metric: 'PDF + Portal /q · RUT', body: 'Propuesta comercial con consolidación padre/hijo, datos bancarios y aceptación digital.', x: 27, y: 19 },
  { id: 'esp', n: '02', title: 'Módulo Especialista', metric: '9 verticales · Dominio', body: 'Cálculo propio del rubro (PAX, EDP, escandallo, BTU, corte u horas UF) directo al presupuesto.', x: 72, y: 21 },
  { id: 'sii', n: '03', title: 'Motor SII & F29', metric: 'IVA 19% · Ley 21.133 (15,25%)', body: 'Extrae crédito fiscal exacto (/ 1,19), separa ítems exentos y proyecta retenciones en vivo.', x: 73, y: 54 },
  { id: 'tes', n: '04', title: 'Tesorería & Margen', metric: 'Abonos vs. Gastos ex-IVA', body: 'Cruza anticipos recibidos, costos rendidos y conciliación RCV para resguardar la utilidad.', x: 29, y: 56 },
] as const;

const PATHS = ['M173 80C268 36 368 38 461 88', 'M461 88C528 122 532 184 467 227', 'M467 227C392 274 274 276 186 235'];
const LOOP = 'M186 235C116 196 112 118 173 80';
const SPRING = { stiffness: 140, damping: 20, mass: 0.6 };

export function ArchitecturalFlowCanvas({ isDark, className }: { isDark: boolean; className?: string }) {
  const uid = useId().replace(/:/g, '');
  const reduce = useReducedMotion();
  const [active, setActive] = useState(0);
  const [pinned, setPinned] = useState(false);
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const sx = useSpring(px, SPRING);
  const sy = useSpring(py, SPRING);
  const farX = useTransform(sx, (v) => v * 6);
  const farY = useTransform(sy, (v) => v * 6);
  const nearX = useTransform(sx, (v) => v * 13);
  const nearY = useTransform(sy, (v) => v * 13);

  useEffect(() => {
    if (pinned || reduce) return;
    const t = window.setInterval(() => setActive((a) => (a + 1) % NODES.length), 3600);
    return () => window.clearInterval(t);
  }, [pinned, reduce]);

  const node = NODES[active];
  const gold = isDark ? '#D8C39E' : '#8C6F42';
  const ink = isDark ? '#EEF1F6' : '#0F172A';

  return (
    <div
      className={cn(
        'relative w-full min-h-[370px] sm:min-h-[410px] aspect-[5/4] sm:aspect-[16/11] rounded-[28px] border overflow-hidden select-none',
        isDark ? 'obsidian-glass-luxury border-white/[0.09]' : 'glass-luxury border-slate-200/85',
        className
      )}
      onPointerMove={(e) => {
        if (reduce) return;
        const r = e.currentTarget.getBoundingClientRect();
        px.set((e.clientX - r.left) / r.width - 0.5);
        py.set((e.clientY - r.top) / r.height - 0.5);
      }}
      onPointerLeave={() => {
        px.set(0);
        py.set(0);
        setPinned(false);
      }}
      role="group"
      aria-label="Arquitectura operativa interactiva de FIGURA ERP"
    >
      <motion.svg viewBox="0 0 640 420" className="absolute inset-0 h-full w-full" style={{ x: farX, y: farY }} aria-hidden="true">
        <defs>
          <linearGradient id={`afcF-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#EDE0C8" />
            <stop offset="100%" stopColor={gold} />
          </linearGradient>
          <filter id={`afcG-${uid}`} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="4" />
          </filter>
        </defs>
        {[1, 2, 3, 4].map((i) => (
          <line key={i} x1={i * 128} y1="0" x2={i * 128} y2="420" stroke={ink} strokeOpacity="0.045" />
        ))}
        <path d={LOOP} stroke={ink} strokeOpacity="0.14" strokeWidth="1.2" strokeDasharray="3 7" fill="none" />
        {PATHS.map((d, i) => (
          <g key={d}>
            <path d={d} stroke={ink} strokeOpacity="0.11" strokeWidth="1.8" fill="none" />
            <path d={d} stroke={`url(#afcF-${uid})`} strokeWidth="5" fill="none" opacity={i <= active ? 0.34 : 0.12} filter={`url(#afcG-${uid})`} />
            <motion.path
              d={d}
              stroke={`url(#afcF-${uid})`}
              strokeWidth="2"
              strokeLinecap="round"
              fill="none"
              strokeDasharray="64 320"
              animate={reduce ? undefined : { strokeDashoffset: [384, 0] }}
              transition={{ duration: 2.8, ease: 'linear', repeat: Infinity, delay: i * 0.55 }}
            />
          </g>
        ))}
      </motion.svg>

      <motion.div className="absolute inset-0" style={{ x: nearX, y: nearY }}>
        <motion.div aria-hidden="true" className={cn('absolute -translate-x-1/2 -translate-y-1/2 border backdrop-blur-[2px] pointer-events-none', isDark ? 'border-[#D8C39E]/50 bg-[#D8C39E]/[0.06]' : 'border-[#8C6F42]/45 bg-[#8C6F42]/[0.05]')} animate={{ left: `${node.x}%`, top: `${node.y}%`, width: pinned ? 148 : 112, height: pinned ? 66 : 96, borderRadius: pinned ? '22px' : '999px' }} transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 185, damping: 22 }} />
        {NODES.map((n, i) => {
          const on = i === active;
          return (
            <button
              key={n.id}
              type="button"
              aria-pressed={on}
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onClick={() => {
                setActive(i);
                setPinned((p) => (i === active ? !p : true));
              }}
              className={cn(
                'absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-1.5 sm:gap-2 rounded-full border px-2.5 py-1.5 sm:px-3.5 sm:py-2 text-left transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8C6F42]',
                on
                  ? isDark
                    ? 'bg-[#D8C39E] text-[#06070A] border-[#EDE0C8] shadow-[0_10px_28px_-8px_rgba(216,195,158,0.6)]'
                    : 'bg-[#0F172A] text-[#EDE0C8] border-[#0F172A] shadow-[0_10px_28px_-10px_rgba(15,23,42,0.5)]'
                  : isDark
                  ? 'bg-[#0B0E15]/88 text-[#EEF1F6] border-white/12 hover:border-[#D8C39E]/45'
                  : 'bg-white/92 text-slate-900 border-slate-200 hover:border-[#8C7148]/50'
              )}
              style={{ left: `${n.x}%`, top: `${n.y}%` }}
            >
              <span className="font-mono text-[10px] font-semibold opacity-70">{n.n}</span>
              <span className="text-[11px] sm:text-xs font-semibold whitespace-nowrap">{n.title}</span>
            </button>
          );
        })}
      </motion.div>

      <div
        className={cn(
          'absolute inset-x-3 bottom-3 sm:inset-x-4 sm:bottom-4 rounded-2xl border px-4 py-3 backdrop-blur-xl',
          isDark ? 'bg-[#06070A]/86 border-white/10' : 'bg-white/92 border-slate-200/90'
        )}
        aria-live="polite"
      >
        <motion.div
          key={node.id}
          initial={reduce ? false : { opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 280, damping: 26 }}
          className="space-y-1"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className={cn('text-[10px] uppercase tracking-[0.16em] font-semibold', isDark ? 'text-[#D8C39E]' : 'text-[#7A5F36]')}>
              Nodo {node.n} · {pinned ? 'Lente fijada' : 'Inspección activa'}
            </span>
            <span className={cn('font-mono text-[10px] font-medium', isDark ? 'text-[#7FD3B6]' : 'text-[#245A4C]')}>
              {node.metric}
            </span>
          </div>
          <p className={cn('text-xs sm:text-sm font-semibold', isDark ? 'text-[#EEF1F6]' : 'text-slate-950')}>{node.title}</p>
          <p className={cn('text-[11px] sm:text-xs leading-relaxed', isDark ? 'text-[#A3AFC2]' : 'text-slate-600')}>{node.body}</p>
        </motion.div>
      </div>
    </div>
  );
}

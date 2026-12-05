'use client';

import React, { useEffect, useId, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';

export interface SpotlightRect {
  /** Viewport-space CSS coordinates (compensated for root html zoom) */
  top: number;
  left: number;
  width: number;
  height: number;
  /** Viewport dimensions in the same CSS coordinate space */
  vw: number;
  vh: number;
  isInViewport: boolean;
}

export function getRootZoom(): number {
  if (typeof window === 'undefined') return 1;
  const raw = window.getComputedStyle(document.documentElement).zoom;
  const parsed = parseFloat(raw || '1');
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

interface SpotlightOverlayProps {
  targetSelector: string;
  isActive: boolean;
  padding?: number;
  borderRadius?: number;
  onRectChange?: (rect: SpotlightRect | null) => void;
}

export function SpotlightOverlay({
  targetSelector,
  isActive,
  padding = 8,
  borderRadius = 14,
  onRectChange,
}: SpotlightOverlayProps) {
  const maskId = useId();
  const shouldReduceMotion = useReducedMotion();
  const [rect, setRect] = useState<SpotlightRect | null>(null);

  useEffect(() => {
    if (!isActive || !targetSelector) {
      setRect(null);
      onRectChange?.(null);
      return;
    }

    let rafId = 0;
    let resizeObserver: ResizeObserver | null = null;
    let mutationObserver: MutationObserver | null = null;
    let observedTarget: HTMLElement | null = null;

    const updateRect = () => {
      const el = document.querySelector<HTMLElement>(targetSelector);
      if (!el) {
        setRect(null);
        onRectChange?.(null);
        return;
      }

      if (observedTarget !== el && typeof ResizeObserver !== 'undefined') {
        resizeObserver?.disconnect();
        resizeObserver = new ResizeObserver(scheduleUpdate);
        resizeObserver.observe(el);
        resizeObserver.observe(document.body);
        observedTarget = el;
      }

      const z = getRootZoom();
      const domRect = el.getBoundingClientRect();
      const rawVw = window.innerWidth;
      const rawVh = window.innerHeight;
      const isInViewport =
        domRect.bottom > 0 &&
        domRect.top < rawVh &&
        domRect.right > 0 &&
        domRect.left < rawVw;

      const nextRect: SpotlightRect = {
        top: domRect.top / z - padding,
        left: domRect.left / z - padding,
        width: domRect.width / z + padding * 2,
        height: domRect.height / z + padding * 2,
        vw: rawVw / z,
        vh: rawVh / z,
        isInViewport,
      };

      setRect((prev) => {
        if (
          prev &&
          Math.abs(prev.top - nextRect.top) < 0.5 &&
          Math.abs(prev.left - nextRect.left) < 0.5 &&
          Math.abs(prev.width - nextRect.width) < 0.5 &&
          Math.abs(prev.height - nextRect.height) < 0.5 &&
          prev.isInViewport === nextRect.isInViewport
        ) {
          return prev;
        }
        return nextRect;
      });
      onRectChange?.(nextRect);
    };

    const scheduleUpdate = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(updateRect);
    };

    updateRect();
    const t1 = window.setTimeout(updateRect, 140);
    const t2 = window.setTimeout(updateRect, 420);

    if (typeof MutationObserver !== 'undefined') {
      mutationObserver = new MutationObserver(scheduleUpdate);
      mutationObserver.observe(document.body, { childList: true, subtree: true });
    }

    window.addEventListener('scroll', scheduleUpdate, true);
    window.addEventListener('resize', scheduleUpdate);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      if (rafId) cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      mutationObserver?.disconnect();
      window.removeEventListener('scroll', scheduleUpdate, true);
      window.removeEventListener('resize', scheduleUpdate);
    };
  }, [isActive, targetSelector, padding, onRectChange]);

  const springTransition = shouldReduceMotion
    ? { duration: 0 }
    : { type: 'spring' as const, stiffness: 360, damping: 34, mass: 0.7 };

  return (
    <AnimatePresence>
      {isActive && (
        <motion.div
          key="spotlight-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.18 }}
          className="fixed inset-0 z-[90] pointer-events-none"
          aria-hidden="true"
        >
          <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <mask id={maskId}>
                <rect x="0" y="0" width="100%" height="100%" fill="white" />
                {rect && rect.isInViewport && (
                  <motion.rect
                    initial={false}
                    animate={{
                      x: rect.left,
                      y: rect.top,
                      width: rect.width,
                      height: rect.height,
                    }}
                    transition={springTransition}
                    rx={borderRadius}
                    ry={borderRadius}
                    fill="black"
                  />
                )}
              </mask>
            </defs>
            <rect
              x="0"
              y="0"
              width="100%"
              height="100%"
              className="fill-slate-950/60"
              mask={`url(#${maskId})`}
            />
          </svg>

          {rect && rect.isInViewport && (
            <motion.div
              initial={false}
              animate={{
                x: rect.left,
                y: rect.top,
                width: rect.width,
                height: rect.height,
              }}
              transition={springTransition}
              className="fixed top-0 left-0 border-2 border-[#D8C39E] shadow-[0_0_0_4px_rgba(216,195,158,0.28)] pointer-events-none will-change-transform"
              style={{ borderRadius }}
            />
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

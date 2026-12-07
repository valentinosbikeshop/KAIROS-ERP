/**
 * Navigates via full document load so fresh server cookies and client stores
 * reset cleanly without stale RSC flight cache.
 */
export function hardNavigate(destination: string): void {
  if (typeof window === 'undefined') return;
  const target = destination.startsWith('http')
    ? destination
    : new URL(destination, window.location.origin).toString();
  window.location.assign(target);
}

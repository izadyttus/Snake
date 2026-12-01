import type { Point } from '@snake/shared';
import { UI } from '../config';

/** Krzywa ease-out na [0, 1] (wartości spoza przedziału są przycinane). */
export function easeOut(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return 1 - (1 - c) ** UI.easePower;
}

/**
 * Pozycje segmentów w trakcie przesunięcia (t już po krzywej ease-out): segment i jedzie z prev[i]
 * (a gdy wąż urósł — z ostatniego segmentu prev) do next[i]; przy wzroście ogon stoi.
 */
export function segmentPositions(prev: Point[], next: Point[], t: number): { x: number; y: number }[] {
  return next.map((to, i) => {
    const from = prev[i] ?? prev[prev.length - 1] ?? to;
    return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
  });
}

/** Użytkownik prosi o ograniczenie ruchu: bez przesuwania i cząsteczek (stan rysowany od razu). */
export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

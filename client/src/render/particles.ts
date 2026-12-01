import type { Point } from '@snake/shared';
import { UI } from '../config';

interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string }

const P = UI.particles;

/** Cząsteczki we współrzędnych pól (przeżywają zmianę rozmiaru planszy). Najstarsze ustępują nowym ponad limit. */
export class Particles {
  private items: Particle[] = [];

  constructor(private readonly rand: () => number = Math.random) {}

  burst(at: Point, color: string, n: number): void {
    for (let i = 0; i < n; i++) {
      const angle = this.rand() * Math.PI * 2;
      const speed = P.speed * (P.minSpeed + (1 - P.minSpeed) * this.rand());
      const max = P.lifeMs * (1 - P.lifeJitter * this.rand());
      this.items.push({ x: at.x + 0.5, y: at.y + 0.5, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: max, max, color });
    }
    const over = this.items.length - P.max;
    if (over > 0) this.items.splice(0, over);
  }

  update(dtMs: number): void {
    const dt = Math.min(Math.max(0, dtMs), P.maxDtMs);
    const s = dt / UI.msPerSecond;
    const damp = Math.max(0, 1 - P.drag * s);
    let w = 0;
    for (const q of this.items) {
      q.life -= dt;
      if (q.life <= 0) continue;
      q.x += q.vx * s;
      q.y += q.vy * s;
      q.vx *= damp;
      q.vy *= damp;
      this.items[w++] = q;
    }
    this.items.length = w;
  }

  /** Rysuje addytywnie (bez shadowBlur — jasność daje mieszanie 'lighter'). */
  draw(ctx: CanvasRenderingContext2D, cell: number): void {
    if (this.items.length === 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const q of this.items) {
      const k = q.life / q.max;
      ctx.globalAlpha = k;
      ctx.fillStyle = q.color;
      ctx.beginPath();
      ctx.arc(q.x * cell, q.y * cell, P.size * cell * (1 - P.shrink * (1 - k)), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  count(): number { return this.items.length; }

  clear(): void { this.items.length = 0; }
}

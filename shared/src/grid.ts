import type { GameConfig } from './config';
import type { Dir, GameState, Point } from './types';

const DELTAS: Record<Dir, Point> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};
const OPPOSITES: Record<Dir, Dir> = { up: 'down', down: 'up', left: 'right', right: 'left' };

export function step(p: Point, d: Dir): Point {
  const v = DELTAS[d];
  return { x: p.x + v.x, y: p.y + v.y };
}
export function opposite(d: Dir): Dir {
  return OPPOSITES[d];
}
export function key(p: Point): string {
  return `${p.x},${p.y}`;
}
export function inBounds(p: Point, cfg: GameConfig): boolean {
  return p.x >= 0 && p.x < cfg.width && p.y >= 0 && p.y < cfg.height;
}
export function occupied(state: GameState): Set<string> {
  const s = new Set<string>();
  for (const sn of state.snakes) if (sn.alive) for (const b of sn.body) s.add(key(b));
  for (const a of state.apples) s.add(key(a));
  return s;
}
export function freeCells(state: GameState, cfg: GameConfig, extra?: Set<string>): Point[] {
  const occ = occupied(state);
  const out: Point[] = [];
  for (let y = 0; y < cfg.height; y++)
    for (let x = 0; x < cfg.width; x++) {
      const k = `${x},${y}`;
      if (!occ.has(k) && !extra?.has(k)) out.push({ x, y });
    }
  return out;
}

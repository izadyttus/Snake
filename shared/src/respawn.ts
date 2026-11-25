import type { GameConfig } from './config';
import { inBounds, key, occupied, opposite, step } from './grid';
import type { Rng } from './rng';
import type { Dir, GameState, Point } from './types';

const DIRS: Dir[] = ['up', 'down', 'left', 'right'];
const TURNS: Record<Dir, Dir[]> = { up: ['left', 'right'], down: ['left', 'right'], left: ['up', 'down'], right: ['up', 'down'] };

interface Candidate {
  head: Point;
  dir: Dir;
  ahead: Point[];
  score: number;
}

/**
 * Finds a placement for a respawning snake: head on a free cell with `respawnClear` free cells
 * ahead, the rest of the body coiled as a continuous path of free cells behind the head.
 * Prefers heads far from other living heads (ties broken by rng). Search is budget-bounded.
 */
export function findRespawn(
  state: GameState,
  length: number,
  cfg: GameConfig,
  rng: Rng,
  blocked?: Set<string>,
): { body: Point[]; dir: Dir } | null {
  const taken = occupied(state);
  blocked?.forEach(k => taken.add(k));
  const isFree = (c: Point): boolean => inBounds(c, cfg) && !taken.has(key(c));
  const otherHeads = state.snakes.filter(s => s.alive && s.body.length > 0).map(s => s.body[0]!);

  const candidates: Candidate[] = [];
  for (let y = 0; y < cfg.height; y++)
    for (let x = 0; x < cfg.width; x++) {
      const head = { x, y };
      if (!isFree(head)) continue;
      const score = otherHeads.length === 0 ? 0 : Math.min(...otherHeads.map(h => Math.abs(h.x - x) + Math.abs(h.y - y)));
      for (const dir of DIRS) {
        const ahead: Point[] = [];
        let c = head;
        for (let i = 0; i < cfg.respawnClear; i++) {
          c = step(c, dir);
          ahead.push(c);
        }
        if (!ahead.every(isFree)) continue;
        if (length >= 2 && !isFree(step(head, opposite(dir)))) continue;
        candidates.push({ head, dir, ahead, score });
      }
    }
  rng.shuffle(candidates);
  candidates.sort((a, b) => b.score - a.score); // stable: ties keep the shuffled order

  let total = 0;
  for (const cand of candidates) {
    if (length <= 1) return { body: [{ ...cand.head }], dir: cand.dir };
    const excluded = new Set([cand.head, ...cand.ahead].map(key));
    const back = opposite(cand.dir);
    const neck = step(cand.head, back);
    const path: Point[] = [neck];
    const inPath = new Set([key(neck)]);
    let visits = 0;
    let overBudget = false;

    const dfs = (cell: Point, travel: Dir): boolean => {
      visits++;
      total++;
      if (visits > cfg.respawnSearchPerCandidate || total > cfg.respawnSearchTotal) {
        overBudget = true;
        return false;
      }
      if (path.length === length - 1) return true;
      for (const d of [travel, ...TURNS[travel]]) {
        const n = step(cell, d);
        const k = key(n);
        if (!isFree(n) || excluded.has(k) || inPath.has(k)) continue;
        path.push(n);
        inPath.add(k);
        if (dfs(n, d)) return true;
        if (overBudget) return false;
        path.pop();
        inPath.delete(k);
      }
      return false;
    };

    if (dfs(neck, back)) return { body: [{ ...cand.head }, ...path], dir: cand.dir };
    if (total > cfg.respawnSearchTotal) return null;
  }
  return null;
}

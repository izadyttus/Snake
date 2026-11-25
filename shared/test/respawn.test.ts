import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, type GameConfig } from '../src/config';
import { inBounds, key, occupied, opposite, step } from '../src/grid';
import { findRespawn } from '../src/respawn';
import { createRng } from '../src/rng';
import type { GameState } from '../src/types';
import { makeState } from './helpers';

const valid = (res: ReturnType<typeof findRespawn>, length: number, state: GameState) => {
  const { body, dir } = res!;
  expect(body).toHaveLength(length);
  expect(new Set(body.map(key)).size).toBe(length);
  body.forEach(c => expect(inBounds(c, DEFAULT_CONFIG)).toBe(true));
  for (let i = 1; i < body.length; i++) expect(Math.abs(body[i]!.x - body[i-1]!.x) + Math.abs(body[i]!.y - body[i-1]!.y)).toBe(1);
  expect(body[1]).toEqual(step(body[0]!, opposite(dir)));
  const occ = occupied(state);
  body.forEach(c => expect(occ.has(key(c))).toBe(false));
  let ahead = body[0]!; for (let i = 0; i < 3; i++) { ahead = step(ahead, dir); expect(inBounds(ahead, DEFAULT_CONFIG) && !occ.has(key(ahead))).toBe(true); }
};

describe('findRespawn', () => {
  it('short snake on empty board', () => { const s = makeState({ snakes: [] }); valid(findRespawn(s, 3, DEFAULT_CONFIG, createRng(1)), 3, s); });
  it('long snake (25) coils', () => { const s = makeState({ snakes: [] }); valid(findRespawn(s, 25, DEFAULT_CONFIG, createRng(1)), 25, s); });
  it('avoids apples and snakes', () => {
    const s = makeState({ snakes: [{ id: 'b', body: [[7,7],[7,8],[7,9]], dir: 'up' }], apples: [[3,3],[10,10]] });
    for (let seed = 0; seed < 20; seed++) valid(findRespawn(s, 6, DEFAULT_CONFIG, createRng(seed)), 6, s);
  });
  it('prefers far from other heads', () => {
    const s = makeState({ snakes: [{ id: 'b', body: [[1,1],[1,2],[1,3]], dir: 'up' }] });
    const h = findRespawn(s, 3, DEFAULT_CONFIG, createRng(1))!.body[0]!;
    expect(Math.abs(h.x - 1) + Math.abs(h.y - 1)).toBeGreaterThanOrEqual(20);
  });
  it('blocked cells are avoided', () => {
    const s = makeState({ snakes: [] });
    const blocked = new Set<string>();
    for (let y = 0; y < 15; y++) for (let x = 0; x < 15; x++) if (y < 10) blocked.add(key({ x, y }));
    for (let seed = 0; seed < 10; seed++) {
      const res = findRespawn(s, 8, DEFAULT_CONFIG, createRng(seed), blocked)!;
      res.body.forEach(c => expect(blocked.has(key(c))).toBe(false));
    }
  });
  it('no room → null (and fast)', () => {
    const cfg: GameConfig = { ...DEFAULT_CONFIG, width: 5, height: 5 };
    // 'b' fills rows 0–3 (20 cells, serpentine, head first); only row 4 is free
    const body: [number, number][] = [];
    for (let y = 3; y >= 0; y--) for (let i = 0; i < 5; i++) body.push([y % 2 === 1 ? i : 4 - i, y]);
    const s = makeState({ snakes: [{ id: 'b', body, dir: 'down' }] });
    expect(s.snakes[0]!.body).toHaveLength(20);
    const t0 = Date.now();
    expect(findRespawn(s, 5, cfg, createRng(1))).toBeNull();
    expect(Date.now() - t0).toBeLessThan(100);
  });
});

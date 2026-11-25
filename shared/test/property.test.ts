import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../src/config';
import { createGame, resolveTurn, results, snakeLength, type Choices } from '../src/engine';
import { freeCells, inBounds, key } from '../src/grid';
import { createRng } from '../src/rng';
import type { Dir } from '../src/types';

const check = (ok: boolean, msg: string): void => { if (!ok) throw new Error(msg); };

describe('engine properties', () => {
  it('invariants hold over random full games', () => {
    fc.assert(fc.property(
      fc.integer(), fc.integer({ min: 2, max: 3 }),
      fc.array(fc.array(fc.constantFrom<Dir | undefined>('up', 'down', 'left', 'right', undefined), { minLength: 3, maxLength: 3 }), { minLength: 100, maxLength: 100 }),
      (seed, n, moves) => {
        const ids = ['a', 'b', 'c'].slice(0, n); const rng = createRng(seed);
        let s = createGame(ids, DEFAULT_CONFIG, rng);
        for (const turnMoves of moves) {
          const choices: Choices = Object.fromEntries(ids.map((id, i) => [id, turnMoves[i]]));
          s = resolveTurn(s, choices, DEFAULT_CONFIG, rng).state;
          const live = s.snakes.filter(x => x.alive);
          const cells = live.flatMap(x => x.body.map(key));
          const cellSet = new Set(cells);
          check(cellSet.size === cells.length, `overlapping cells at turn ${s.turn}`);
          for (const x of live) for (const c of x.body) check(inBounds(c, DEFAULT_CONFIG), `out of bounds ${key(c)} at turn ${s.turn}`);
          for (const x of s.snakes) check(snakeLength(x) >= 3, `snake ${x.id} shorter than 3 at turn ${s.turn}`);
          for (const a of s.apples) check(!cellSet.has(key(a)), `apple on a snake at ${key(a)} turn ${s.turn}`);
          if (freeCells(s, DEFAULT_CONFIG).length > 0) check(s.apples.length === 2, `apples=${s.apples.length} at turn ${s.turn}`);
        }
        expect(s.turn).toBe(100); expect(s.over).toBe(true);
        expect(results(s).some(r => r.winner)).toBe(true);
      }), { numRuns: 300 });
  }, 60_000);
});

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../src/config';
import { createGame, resolveTurn, results, snakeLength, type Choices } from '../src/engine';
import { freeCells, inBounds, key } from '../src/grid';
import { createRng } from '../src/rng';
import type { Dir } from '../src/types';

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
          const cells = s.snakes.filter(x => x.alive).flatMap(x => x.body.map(key));
          expect(new Set(cells).size).toBe(cells.length);
          s.snakes.filter(x => x.alive).flatMap(x => x.body).forEach(c => expect(inBounds(c, DEFAULT_CONFIG)).toBe(true));
          s.snakes.forEach(x => expect(snakeLength(x)).toBeGreaterThanOrEqual(3));
          s.apples.forEach(a => expect(cells).not.toContain(key(a)));
          if (freeCells(s, DEFAULT_CONFIG).length > 0) expect(s.apples).toHaveLength(2);
        }
        expect(s.turn).toBe(100); expect(s.over).toBe(true);
        expect(results(s).some(r => r.winner)).toBe(true);
      }), { numRuns: 300 });
  });
});

import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../src/config';
import { createGame } from '../src/engine';
import { key } from '../src/grid';
import { createRng } from '../src/rng';
import { p } from './helpers';

describe('createGame', () => {
  it('2 players use starts 1 and 2', () => {
    const g = createGame(['a', 'b'], DEFAULT_CONFIG, createRng(1));
    expect(g.snakes.map(s => s.body)).toEqual([[p(3, 4), p(2, 4), p(1, 4)], [p(11, 10), p(12, 10), p(13, 10)]]);
    expect(g.snakes.map(s => s.dir)).toEqual(['right', 'left']);
    expect(g.turn).toBe(0);
    expect(g.over).toBe(false);
  });
  it('3 players add start 3', () => {
    expect(createGame(['a', 'b', 'c'], DEFAULT_CONFIG, createRng(1)).snakes[2]!.body[0]).toEqual(p(7, 3));
  });
  it('places 2 apples on free, distinct cells', () => {
    const g = createGame(['a', 'b', 'c'], DEFAULT_CONFIG, createRng(7));
    const snakeCells = new Set(g.snakes.flatMap(s => s.body.map(key)));
    expect(g.apples).toHaveLength(2);
    expect(new Set(g.apples.map(key)).size).toBe(2);
    g.apples.forEach(a => expect(snakeCells.has(key(a))).toBe(false));
  });
});

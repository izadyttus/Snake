import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, type GameConfig } from '../src/config';
import { resolveTurn, results, type Choices } from '../src/engine';
import { key } from '../src/grid';
import { createRng } from '../src/rng';
import type { GameState, Snake } from '../src/types';
import { makeState, testConfig } from './helpers';

const r = (s: GameState, c: Choices = {}) => resolveTurn(s, c, testConfig, createRng(1));
const dead = (sn: Snake, respawnTurn: number, pendingLength: number): Snake => ({ ...sn, alive: false, body: [], respawnTurn, pendingLength });

describe('respawn in resolveTurn', () => {
  it('dead in turn 10 absent in 11, back at end of 12', () => {
    let s = makeState({ turn: 9, snakes: [{ id: 'a', body: [[14,3],[13,3],[12,3]], dir: 'right' }] });
    s = r(s).state; expect(s.snakes[0]!.alive).toBe(false);            // turn 10
    s = r(s).state; expect(s.snakes[0]!.alive).toBe(false);            // turn 11
    const res = r(s); expect(res.state.snakes[0]!.alive).toBe(true);   // turn 12
    expect(res.events).toContainEqual({ type: 'respawned', snakeId: 'a' });
    expect(res.state.snakes[0]!.body).toHaveLength(3);
    expect(res.state.snakes[0]!.respawnTurn).toBeNull();
  });
  it('respawned dir is the direction the head faces', () => {
    let s = makeState({ turn: 9, snakes: [{ id: 'a', body: [[14,3],[13,3],[12,3]], dir: 'right' }] });
    for (let i = 0; i < 3; i++) s = r(s).state;
    const a = s.snakes[0]!;
    const back = { up: [0, 1], down: [0, -1], left: [1, 0], right: [-1, 0] }[a.dir];
    expect(a.body[1]).toEqual({ x: a.body[0]!.x + back[0]!, y: a.body[0]!.y + back[1]! });
  });
  it('dead snake choice ignored', () => {
    const s = makeState({ turn: 5, snakes: [{ id: 'a', body: [[3,3],[2,3],[1,3]], dir: 'right' }, { id: 'b', body: [[7,7],[7,8],[7,9]], dir: 'up' }] });
    s.snakes[0] = dead(s.snakes[0]!, 50, 3);
    const res = r(s, { a: 'up' });
    expect(res.state.snakes[0]).toEqual(s.snakes[0]);
    expect(res.events.filter(e => e.snakeId === 'a')).toEqual([]);
  });
  it('second death penalised from reduced length', () => {
    // length 20: row 0 right-to-left from (14,0), then (0,1)..(4,1); heading into the right wall
    const body: [number, number][] = [];
    for (let x = 14; x >= 0; x--) body.push([x, 0]);
    for (let x = 0; x <= 4; x++) body.push([x, 1]);
    let s = makeState({ snakes: [{ id: 'a', body, dir: 'right' }] });
    s = r(s).state;
    expect(s.snakes[0]).toMatchObject({ alive: false, pendingLength: 18 });
    s = r(r(s).state).state;
    expect(s.snakes[0]!.alive).toBe(true); expect(s.snakes[0]!.body).toHaveLength(18);
    for (let i = 0; i < 20 && s.snakes[0]!.alive; i++) s = r(s).state;
    expect(s.snakes[0]).toMatchObject({ alive: false, pendingLength: 16, deaths: 2 });
  });
  it('two respawns same turn do not overlap', () => {
    const s = makeState({ turn: 5, snakes: [{ id: 'a', body: [[3,3],[2,3],[1,3]], dir: 'right' }, { id: 'b', body: [[7,7],[7,8],[7,9]], dir: 'up' }] });
    s.snakes[0] = dead(s.snakes[0]!, 6, 30);
    s.snakes[1] = dead(s.snakes[1]!, 6, 30);
    const res = r(s);
    const [a, b] = res.state.snakes;
    expect(a!.alive).toBe(true); expect(b!.alive).toBe(true);
    expect(a!.body).toHaveLength(30); expect(b!.body).toHaveLength(30);
    const aKeys = new Set(a!.body.map(key));
    b!.body.forEach(c => expect(aKeys.has(key(c))).toBe(false));
    expect(res.events.filter(e => e.type === 'respawned').map(e => e.snakeId)).toEqual(['a', 'b']);
  });
  it('apples are refilled after respawn, never on the respawned snake', () => {
    for (let seed = 0; seed < 20; seed++) {
      const s = makeState({ turn: 5, snakes: [{ id: 'a', body: [[3,3],[2,3],[1,3]], dir: 'right' }] });
      s.snakes[0] = dead(s.snakes[0]!, 6, 40);
      const next = resolveTurn(s, {}, DEFAULT_CONFIG, createRng(seed)).state;
      expect(next.apples).toHaveLength(2);
      const bodyKeys = new Set(next.snakes[0]!.body.map(key));
      next.apples.forEach(ap => expect(bodyKeys.has(key(ap))).toBe(false));
    }
  });
  it('no place → waits one more turn', () => {
    const cfg: GameConfig = { ...testConfig, width: 5, height: 5 };
    // 'b' fills rows 0–3 (head (0,3), tail (0,0)) and moves down; no placement for length 5 fits
    const body: [number, number][] = [];
    for (let y = 3; y >= 0; y--) for (let i = 0; i < 5; i++) body.push([y % 2 === 1 ? i : 4 - i, y]);
    const s = makeState({ turn: 5, snakes: [{ id: 'a', body: [[0,4],[1,4],[2,4]], dir: 'left' }, { id: 'b', body, dir: 'down' }] });
    s.snakes[0] = dead(s.snakes[0]!, 6, 5);
    const res = resolveTurn(s, {}, cfg, createRng(1));
    expect(res.state.snakes[1]!.alive).toBe(true);
    expect(res.state.snakes[0]).toMatchObject({ alive: false, body: [], respawnTurn: 7 });
    expect(res.events.some(e => e.type === 'respawned')).toBe(false);
  });
});

describe('end of game', () => {
  it('game over after turn 100, not 99', () => {
    let s = makeState({ turn: 98, snakes: [{ id: 'a', body: [[2,7],[1,7],[0,7]], dir: 'right' }] });
    s = r(s).state; expect(s.over).toBe(false);
    s = r(s).state; expect(s.over).toBe(true); expect(() => r(s)).toThrow();
  });
  it('results: dead snake counts pendingLength; ties → co-winners', () => {
    const s = makeState({ turn: 100, snakes: [{ id: 'a', body: [[1,1],[1,2],[1,3],[1,4]], dir: 'up' }, { id: 'b', body: [[5,5],[5,6],[5,7],[5,8]], dir: 'up' }] });
    s.snakes[1] = { ...s.snakes[1]!, alive: false, body: [], pendingLength: 4 };
    expect(results(s).filter(x => x.winner).map(x => x.snakeId).sort()).toEqual(['a','b']);
  });
  it('results: sorted by length descending with stats, single winner', () => {
    const s = makeState({ turn: 100, snakes: [
      { id: 'a', body: [[1,1],[1,2],[1,3]], dir: 'up' },
      { id: 'b', body: [[5,5],[5,6],[5,7],[5,8],[5,9]], dir: 'up' },
      { id: 'c', body: [[9,5],[9,6],[9,7]], dir: 'up' },
    ] });
    s.snakes[0] = { ...s.snakes[0]!, apples: 2, deaths: 1 };
    s.snakes[2] = { ...s.snakes[2]!, alive: false, body: [], pendingLength: 4 };
    expect(results(s)).toEqual([
      { snakeId: 'b', length: 5, apples: 0, deaths: 0, winner: true },
      { snakeId: 'c', length: 4, apples: 0, deaths: 0, winner: false },
      { snakeId: 'a', length: 3, apples: 2, deaths: 1, winner: false },
    ]);
  });
});

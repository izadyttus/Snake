import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, type GameConfig } from '../src/config';
import { resolveTurn, type Choices } from '../src/engine';
import { key } from '../src/grid';
import { createRng } from '../src/rng';
import type { Dir, GameState, TurnEvent } from '../src/types';
import { makeState, p, testConfig } from './helpers';

type Body = [number, number][];
const r = (s: GameState, c: Choices = {}) => resolveTurn(s, c, testConfig, createRng(1));
const A = (body: Body, dir: Dir) => ({ id: 'a', body, dir });
const B = (body: Body, dir: Dir) => ({ id: 'b', body, dir });
const C = (body: Body, dir: Dir) => ({ id: 'c', body, dir });
const dx: Record<Dir, [number, number]> = { up: [0,-1], down: [0,1], left: [-1,0], right: [1,0] };
const died = (ev: TurnEvent[], id: string) => ev.find(e => e.type === 'died' && e.snakeId === id);

describe('resolveTurn', () => {
  it('no choice → straight', () => expect(r(makeState({ snakes: [A([[3,3],[2,3],[1,3]],'right')] })).state.snakes[0]!.body[0]).toEqual(p(4,3)));
  it('reverse choice → straight', () => expect(r(makeState({ snakes: [A([[3,3],[2,3],[1,3]],'right')] }), { a: 'left' }).state.snakes[0]!.body[0]).toEqual(p(4,3)));
  it('turn updates dir', () => { const s = r(makeState({ snakes: [A([[3,3],[2,3],[1,3]],'right')] }), { a: 'up' }).state.snakes[0]!; expect(s.body[0]).toEqual(p(3,2)); expect(s.dir).toBe('up'); });
  it.each([['up',[5,0]],['down',[5,14]],['left',[0,5]],['right',[14,5]]] as [Dir, [number, number]][])('wall %s', (dir, [x,y]) => {
    const back = { up: [0,1], down: [0,-1], left: [1,0], right: [-1,0] }[dir] as [number, number];
    const res = r(makeState({ snakes: [A([[x,y],[x+back[0],y+back[1]],[x+2*back[0],y+2*back[1]]], dir)] }));
    expect(died(res.events,'a')).toEqual({ type: 'died', snakeId: 'a', cause: 'wall', at: { x: x + dx[dir][0], y: y + dx[dir][1] } }); expect(res.state.snakes[0]!.alive).toBe(false);
  });
  it('own body', () => expect(died(r(makeState({ snakes: [A([[3,3],[4,3],[4,2],[3,2],[2,2]],'left')] }), { a: 'up' }).events,'a')).toMatchObject({ cause: 'body' }));
  it('other body: only mover dies', () => {
    const res = r(makeState({ snakes: [A([[3,3],[2,3],[1,3]],'right'), B([[5,2],[4,2],[4,3],[4,4]],'right')] }));
    expect(died(res.events,'a')).toMatchObject({ cause: 'body' }); expect(died(res.events,'b')).toBeUndefined();
  });
  it('2 heads same cell', () => { const ev = r(makeState({ snakes: [A([[3,3],[2,3],[1,3]],'right'), B([[5,3],[6,3],[7,3]],'left')] })).events;
    expect(died(ev,'a')).toMatchObject({ cause: 'head' }); expect(died(ev,'b')).toMatchObject({ cause: 'head' }); });
  it('3 heads same cell', () => { const ev = r(makeState({ snakes: [A([[3,3],[2,3],[1,3]],'right'), B([[5,3],[6,3],[7,3]],'left'), C([[4,2],[4,1],[4,0]],'down')] })).events;
    ['a','b','c'].forEach(id => expect(died(ev,id)).toMatchObject({ cause: 'head' })); });
  it('head swap', () => { const ev = r(makeState({ snakes: [A([[3,3],[2,3],[1,3]],'right'), B([[4,3],[5,3],[6,3]],'left')] })).events;
    expect(died(ev,'a')).toMatchObject({ cause: 'swap' }); expect(died(ev,'b')).toMatchObject({ cause: 'swap' }); });
  it('may enter own tail when not eating', () => expect(r(makeState({ snakes: [A([[3,3],[4,3],[4,4],[3,4]],'left')] }), { a: 'down' }).state.snakes[0]!.alive).toBe(true));
  it('dies on tail of a snake that eats', () => {
    const res = r(makeState({ snakes: [A([[3,3],[2,3],[1,3]],'right'), B([[6,4],[5,4],[4,4],[4,3]],'right')], apples: [[7,4]] }));
    // A wjeżdża w (4,3) — ogon B, który je i ogon zostaje
    expect(died(res.events,'a')).toMatchObject({ cause: 'body' });
  });
  it('chasing another tail for 5 turns survives', () => {
    let s = makeState({ snakes: [A([[2,5],[1,5],[0,5]],'right'), B([[5,5],[4,5],[3,5]],'right')] });
    for (let i = 0; i < 5; i++) s = r(s).state;
    expect(s.snakes.every(x => x.alive)).toBe(true);
  });
  it('body of a dying snake still kills', () => {
    // B wjeżdża w ścianę, A w ciało B w tej samej turze
    const ev = r(makeState({ snakes: [A([[3,1],[2,1],[1,1]],'right'), B([[4,0],[4,1],[4,2]],'up')] })).events;
    expect(died(ev,'a')).toMatchObject({ cause: 'body' }); expect(died(ev,'b')).toMatchObject({ cause: 'wall' });
  });
  it('eats: grows by 1, tail stays, stats++', () => {
    const res = r(makeState({ snakes: [A([[3,3],[2,3],[1,3]],'right')], apples: [[4,3]] }));
    expect(res.events).toContainEqual({ type: 'ate', snakeId: 'a', at: p(4,3) });
    const s = res.state;
    expect(s.snakes[0]!.body).toEqual([p(4,3),p(3,3),p(2,3),p(1,3)]); expect(s.snakes[0]!.apples).toBe(1); expect(s.apples).toEqual([]);
  });
  it('2 heads on apple: both die, apple stays, nobody grows', () => {
    const res = r(makeState({ snakes: [A([[3,3],[2,3],[1,3]],'right'), B([[5,3],[6,3],[7,3]],'left')], apples: [[4,3]] }));
    expect(res.state.apples).toEqual([p(4,3)]); expect(res.events.some(e => e.type === 'ate')).toBe(false);
    expect(died(res.events,'a')).toMatchObject({ cause: 'head' }); expect(died(res.events,'b')).toMatchObject({ cause: 'head' });
  });
  it('snake that reached apple and died keeps its tail for collisions', () => {
    // A i B giną głowami na jabłku (4,3); ogon A (1,3) zostaje → C wjeżdża w niego i ginie
    const res = r(makeState({ snakes: [A([[3,3],[2,3],[1,3]],'right'), B([[5,3],[6,3],[7,3]],'left'), C([[1,4],[1,5],[1,6]],'up')], apples: [[4,3]] }));
    expect(died(res.events,'c')).toMatchObject({ cause: 'body' }); expect(res.state.apples).toEqual([p(4,3)]); expect(res.state.snakes[0]!.apples).toBe(0);
  });
  // Uwaga: śmierć „na jabłku” jest możliwa tylko przez zderzenie głów (jabłko nigdy nie leży pod wężem) — pokrywa to test „2 heads on apple”.
  it('death sets penalty and respawn turn', () => {
    const s = r(makeState({ turn: 9, snakes: [A([[14,3],[13,3],[12,3],[11,3]],'right')] })).state.snakes[0]!;
    expect(s).toMatchObject({ alive: false, body: [], deaths: 1, pendingLength: 3, respawnTurn: 12 });
  });
  it('refills apples to cfg.apples on free cells', () => {
    const cfg = { ...DEFAULT_CONFIG };
    const s = resolveTurn(makeState({ snakes: [A([[3,3],[2,3],[1,3]],'right')], apples: [[4,3]] }), {}, cfg, createRng(3)).state;
    expect(s.apples).toHaveLength(2);
    s.apples.forEach(a => expect(s.snakes[0]!.body.map(key)).not.toContain(key(a)));
  });
  it('no free cells for apples → no error', () => {
    // plansza 3×3, wąż długości 8 zjada jabłko na jedynym wolnym polu → plansza pełna
    const cfg: GameConfig = { ...DEFAULT_CONFIG, width: 3, height: 3, apples: 2 };
    const s0 = makeState({ snakes: [A([[1,2],[0,2],[0,1],[1,1],[2,1],[2,0],[1,0],[0,0]],'right')], apples: [[2,2]] });
    const s = resolveTurn(s0, {}, cfg, createRng(1)).state;
    expect(s.snakes[0]!.alive).toBe(true); expect(s.snakes[0]!.body).toHaveLength(9); expect(s.apples).toEqual([]);
  });
  it('does not mutate input', () => { const s0 = makeState({ snakes: [A([[3,3],[2,3],[1,3]],'right')] }); const copy = JSON.parse(JSON.stringify(s0)) as GameState; r(s0); expect(s0).toEqual(copy); });
  it('resolves turn N+1', () => expect(r(makeState({ turn: 4, snakes: [A([[3,3],[2,3],[1,3]],'right')] })).state.turn).toBe(5));
  it('throws on a finished game', () => expect(() => r({ ...makeState({ snakes: [A([[3,3],[2,3],[1,3]],'right')] }), over: true })).toThrow(Error));
});

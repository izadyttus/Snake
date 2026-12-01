import { beforeEach, expect, it } from 'vitest';
import { createRng, DEFAULT_CONFIG, type Dir, type GameConfig } from '@snake/shared';
import { LocalGame } from '../src/local/game';

let t = 0;
beforeEach(() => { t = 0; });

const NICKS = ['Ala', 'Bob', 'Cyd'];
const LOCK = 400;
const RESULT = 1000;   // slide + time for the turn's effects before the curtain

function make(n: number, cfg: GameConfig = DEFAULT_CONFIG): LocalGame {
  return new LocalGame(NICKS.slice(0, n), { cfg, rng: createRng(1), now: () => t, lockMs: LOCK, resultMs: RESULT });
}
function toCurtain(g: LocalGame): LocalGame {
  t += DEFAULT_CONFIG.countdownMs;
  g.tick();
  return g;
}
function toChoosing(g: LocalGame): LocalGame {
  toCurtain(g);
  t += LOCK;
  g.reveal();
  return g;
}
/** From the curtain of the first player: each listed player reveals, optionally chooses, confirms. */
function playTurn(g: LocalGame, dirs: (Dir | null)[], fromCountdown = true): LocalGame {
  if (fromCountdown) toCurtain(g);
  for (const dir of dirs) {
    t += LOCK;
    g.reveal();
    if (dir) g.choose(dir);
    g.confirm();
  }
  return g;
}
function head(g: LocalGame, id: string) {
  return g.snapshot().game!.snakes.find(s => s.id === id)!.body[0];
}
function afterAnim(g: LocalGame): LocalGame {
  t += RESULT;
  g.tick();
  return g;
}

it('countdown then curtain for p1', () => {
  const g = make(2);
  expect(g.stage.t).toBe('countdown');
  t = 3000;
  g.tick();
  expect(g.stage).toEqual({ t: 'curtain', player: 'p1' });
});

it('countdown snapshot: phase, remaining time, members', () => {
  const g = make(2);
  t = 1000;
  const s = g.snapshot();
  expect(s.phase).toBe('countdown');
  expect(s.you).toBe('');
  expect(s.code).toBe('');
  expect(s.hostId).toBeNull();
  expect(s.game!.remainingMs).toBe(2000);
  expect(s.game!.results).toBeNull();
  expect(s.members).toEqual([
    { id: 'p1', nick: 'Ala', color: 0, connected: true, inGame: true },
    { id: 'p2', nick: 'Bob', color: 1, connected: true, inGame: true },
  ]);
  expect(s.game!.snakes.map(sn => sn.length)).toEqual([3, 3]);
});

it('tick reports whether the stage changed', () => {
  const g = make(2);
  t = 2999;
  expect(g.tick()).toBe(false);
  t = 3000;
  expect(g.tick()).toBe(true);
  expect(g.tick()).toBe(false);
});

it('curtain is locked for lockMs', () => {
  const g = toCurtain(make(2));
  expect(g.reveal()).toBe(false);
  t += 400;
  expect(g.reveal()).toBe(true);
  expect(g.stage).toEqual({ t: 'choosing', player: 'p1' });
});

it('choose ignored outside choosing', () => {
  const g = toCurtain(make(2));
  expect(g.choose('up')).toBe(false);
});

it('confirm passes to next player behind a curtain, choice hidden', () => {
  const g = toChoosing(make(2));
  g.choose('down');
  g.confirm();
  expect(g.stage).toEqual({ t: 'curtain', player: 'p2' });
  expect(g.snapshot().game!.myChoice).toBeNull();
  t += 400;
  g.reveal();
  expect(g.snapshot().game!.myChoice).toBeNull();
  expect(g.snapshot().you).toBe('p2');
});

it('own choice is visible while choosing; chosen lists confirmed players', () => {
  const g = toChoosing(make(2));
  expect(g.choose('down')).toBe(true);
  expect(g.snapshot().game!.myChoice).toBe('down');
  expect(g.snapshot().game!.chosen).toEqual([]);
  g.confirm();
  expect(g.snapshot().game!.chosen).toEqual(['p1']);
});

it('second confirm right after first does nothing (double click)', () => {
  const g = toChoosing(make(2));
  g.confirm();
  expect(g.confirm()).toBe(false);
  expect(g.stage.t).toBe('curtain');
});

it('last confirm resolves exactly one turn', () => {
  const g = playTurn(make(2), ['right', 'left']);
  expect(g.stage.t).toBe('animating');
  expect(g.snapshot().game!.turn).toBe(1);
  expect(g.confirm()).toBe(false);
  expect(g.snapshot().you).toBe('');
  expect(g.snapshot().phase).toBe('playing');
  expect(g.snapshot().game!.chosen).toEqual([]);
});

it('board with the turn result stays visible for resultMs before the next curtain', () => {
  const g = playTurn(make(2), [null, null]);
  t += DEFAULT_CONFIG.animMs;
  expect(g.tick()).toBe(false);
  t += RESULT - DEFAULT_CONFIG.animMs - 1;
  expect(g.tick()).toBe(false);
  expect(g.stage.t).toBe('animating');
  t += 1;
  expect(g.tick()).toBe(true);
  expect(g.stage).toEqual({ t: 'curtain', player: 'p1' });
});

it('confirm without choice goes straight', () => {
  const g = playTurn(make(2), [null, null]);
  expect(head(g, 'p1')).toEqual({ x: 4, y: 4 });
});

it('changing choice before confirm uses the last one', () => {
  const g = toChoosing(make(2));
  g.choose('down');
  g.choose('up');
  g.confirm();
  playTurn(g, [null], false);
  expect(head(g, 'p1')).toEqual({ x: 3, y: 3 });
});

const WALL_P1: GameConfig = {
  ...DEFAULT_CONFIG,
  starts: [
    { body: [{ x: 0, y: 4 }, { x: 1, y: 4 }, { x: 2, y: 4 }], dir: 'left' },
    DEFAULT_CONFIG.starts[1]!,
    DEFAULT_CONFIG.starts[2]!,
  ],
};

it('dead players are skipped', () => {
  const g = playTurn(make(2, WALL_P1), [null, null]);
  expect(g.snapshot().game!.events).toContainEqual({ type: 'died', snakeId: 'p1', cause: 'wall', at: { x: -1, y: 4 } });
  afterAnim(g);
  expect(g.stage).toEqual({ t: 'curtain', player: 'p2' });
});

it('all dead resolves by itself after animation', () => {
  const cfg: GameConfig = {
    ...WALL_P1,
    starts: [
      WALL_P1.starts[0]!,
      { body: [{ x: 14, y: 10 }, { x: 13, y: 10 }, { x: 12, y: 10 }], dir: 'right' },
      DEFAULT_CONFIG.starts[2]!,
    ],
  };
  const g = playTurn(make(2, cfg), [null, null]);
  expect(g.snapshot().game!.snakes.every(s => !s.alive)).toBe(true);
  t += RESULT - 1;
  expect(g.tick()).toBe(false);
  t += 1;
  expect(g.tick()).toBe(true);
  expect(g.stage).toEqual({ t: 'animating' });
  expect(g.snapshot().game!.turn).toBe(2);
});

it('game over also waits resultMs', () => {
  const g = make(2, { ...DEFAULT_CONFIG, maxTurns: 1 });
  playTurn(g, [null, null]);
  t += RESULT - 1;
  g.tick();
  expect(g.stage.t).toBe('animating');
  t += 1;
  g.tick();
  expect(g.stage).toEqual({ t: 'over' });
});

it('game ends after maxTurns with results', () => {
  const g = make(2, { ...DEFAULT_CONFIG, maxTurns: 3 });
  playTurn(g, [null, null]);
  afterAnim(g);
  playTurn(g, [null, null], false);
  afterAnim(g);
  playTurn(g, [null, null], false);
  expect(g.snapshot().game!.results).toBeNull();
  afterAnim(g);
  expect(g.stage).toEqual({ t: 'over' });
  const s = g.snapshot();
  expect(s.phase).toBe('over');
  expect(s.game!.turn).toBe(3);
  expect(s.game!.results).toHaveLength(2);
  expect(g.tick()).toBe(false);
  expect(g.confirm()).toBe(false);
});

it('three players choose in order p1, p2, p3', () => {
  const g = toCurtain(make(3));
  const order: string[] = [];
  for (let i = 0; i < 3; i++) {
    const st = g.stage;
    if (st.t === 'curtain') order.push(st.player);
    t += LOCK;
    g.reveal();
    g.confirm();
  }
  expect(order).toEqual(['p1', 'p2', 'p3']);
  expect(g.stage.t).toBe('animating');
});

it('rejects fewer than 2 or more than 3 players', () => {
  expect(() => make(1)).toThrow();
  expect(() => new LocalGame(['a', 'b', 'c', 'd'], { cfg: DEFAULT_CONFIG, rng: createRng(1), now: () => t, lockMs: LOCK, resultMs: RESULT })).toThrow();
});

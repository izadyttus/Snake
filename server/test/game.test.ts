import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_CONFIG, createRng, resolveTurn } from '@snake/shared';
import type { Dir, GameConfig, PublicGame, ServerMsg } from '@snake/shared';
import { Room } from '../src/room';
import { DEFAULT_SERVER_CONFIG } from '../src/serverConfig';

vi.mock('@snake/shared', async importOriginal => {
  const actual = await importOriginal<typeof import('@snake/shared')>();
  return { ...actual, resolveTurn: vi.fn(actual.resolveTurn) };   // passes through unless a test overrides it
});

type Snap = Extract<ServerMsg, { t: 'snapshot' }>;
let sent: Map<string, ServerMsg[]>;
const transport = { send: (id: string, msg: ServerMsg) => { (sent.get(id) ?? sent.set(id, []).get(id)!).push(msg); } };
const sentTo = (id: string) => sent.get(id) ?? [];
const lastSnapshot = (id: string): Snap => [...sentTo(id)].reverse().find((m): m is Snap => m.t === 'snapshot')!;
const game = (id: string): PublicGame => lastSnapshot(id).game!;
const id = (r: ReturnType<Room['addMember']>): string => { if (!r.ok) throw new Error(r.code); return r.member.id; };
const mk = (cfg: GameConfig = DEFAULT_CONFIG) =>
  new Room('ABCD', { cfg, scfg: DEFAULT_SERVER_CONFIG, rng: createRng(1), transport, onDispose: () => {} });

function beginWithoutCountdownAdvance(cfg?: GameConfig) {
  const r = mk(cfg); const a = id(r.addMember('A')), b = id(r.addMember('B')); r.start(a);
  return { r, a, b };
}
function begin(cfg?: GameConfig) {
  const x = beginWithoutCountdownAdvance(cfg); vi.advanceTimersByTime(DEFAULT_CONFIG.countdownMs); return x;
}
function begin3() {
  const r = mk(); const a = id(r.addMember('A')), b = id(r.addMember('B')), c = id(r.addMember('C')); r.start(a);
  vi.advanceTimersByTime(DEFAULT_CONFIG.countdownMs);
  return { r, a, b, c };
}

beforeEach(() => { vi.useFakeTimers(); sent = new Map(); });
afterEach(() => { vi.useRealTimers(); });

describe('Room game loop', () => {
  it('turn resolves at deadline (animMs 0 for turn 1)', () => { const { a } = begin(); vi.advanceTimersByTime(9_999); expect(game(a).turn).toBe(0); vi.advanceTimersByTime(1); expect(game(a).turn).toBe(1); });

  it('later turns deadline = animMs + turnMs', () => { const { a } = begin(); vi.advanceTimersByTime(10_000); vi.advanceTimersByTime(10_299); expect(game(a).turn).toBe(1); vi.advanceTimersByTime(1); expect(game(a).turn).toBe(2); });

  it('early end when all chose, but not before min time', () => {
    const { r, a, b } = begin(); vi.advanceTimersByTime(10_000);       // tura 1 rozstrzygnięta, tura 2 otwarta
    const g = game(a); r.choose(a, g.gameId, 2, 'up'); r.choose(b, g.gameId, 2, 'up');
    vi.advanceTimersByTime(499); expect(game(a).turn).toBe(1); vi.advanceTimersByTime(1); expect(game(a).turn).toBe(2);
  });

  it('hidden choices: other players see only "chosen"', () => {
    const { r, a, b } = begin(); const g = game(a); r.choose(a, g.gameId, 1, 'down');
    const bs = lastSnapshot(b); expect(bs.game!.chosen).toEqual([a]); expect(bs.game!.myChoice).toBeNull();
    expect(JSON.stringify(sentTo(b))).not.toContain('"down"');   // żaden komunikat do B nie zawiera wyboru A
    expect(lastSnapshot(a).game!.myChoice).toBe('down');
  });

  it('last choice wins', () => {
    const { r, a } = begin(); const g = game(a);                    // A: głowa (3,4), jedzie →
    r.choose(a, g.gameId, 1, 'up'); r.choose(a, g.gameId, 1, 'left'); // ← przeciwny do → = prosto
    vi.advanceTimersByTime(10_000);
    expect(game(a).turn).toBe(1);
    expect(game(a).snakes.find(s => s.id === a)!.body[0]).toEqual({ x: 4, y: 4 });
  });

  it('rejects wrong turn / wrong game', () => {
    const { r, a } = begin(); const g = game(a);
    r.choose(a, g.gameId, 2, 'up'); r.choose(a, g.gameId, 0, 'up'); r.choose(a, 'x', 1, 'up');
    expect(game(a).chosen).toEqual([]); expect(game(a).myChoice).toBeNull();
  });

  it('ignores choices from dead, waiting and pre-start members', () => {   // Review Focus 2
    // pre-start: choose w lobby → no-op
    const lobby = mk(); const la = id(lobby.addMember('A')); id(lobby.addMember('B'));
    const before = sentTo(la).length; lobby.choose(la, 'x', 1, 'up');
    expect(sentTo(la).length).toBe(before); expect(lastSnapshot(la).game).toBeNull();

    // waiting: C dołącza po starcie, jego wybór ignorowany i nie blokuje wcześniejszego końca
    const w = begin(); const c = id(w.r.addMember('C')); const g = game(w.a);
    w.r.choose(c, g.gameId, 1, 'up');
    expect(game(w.a).chosen).toEqual([]); expect(game(c).myChoice).toBeNull();
    w.r.choose(w.a, g.gameId, 1, 'up'); w.r.choose(w.b, g.gameId, 1, 'left');
    vi.advanceTimersByTime(DEFAULT_CONFIG.minTurnExtraMs); expect(game(w.a).turn).toBe(1);
  });

  it('ignores choices from a dead snake; living players choosing ends the turn early', () => {
    // A jedzie w górę od (3,4): ściana w turze 5. B i C jadą prosto (bez kolizji).
    const { r, a, b, c } = begin3();
    // Everyone chooses the moment a turn opens, so each turn ends at its minimum time and the next one opens
    // exactly then: turn 1 has no animation (min time 200 ms), later turns animMs + 200 ms.
    const step = (dirs: [string, Dir][]) => {
      const g = game(a); dirs.forEach(([who, d]) => r.choose(who, g.gameId, g.turn + 1, d));
      vi.advanceTimersByTime((g.turn === 0 ? 0 : DEFAULT_CONFIG.animMs) + DEFAULT_CONFIG.minTurnExtraMs);
      expect(game(a).turn).toBe(g.turn + 1);
    };
    for (let t = 1; t <= 5; t++) step([[a, 'up'], [b, 'left'], [c, 'down']]);
    expect(game(a).turn).toBe(5);
    expect(game(a).snakes.find(s => s.id === a)!.alive).toBe(false);
    const g = game(a); r.choose(a, g.gameId, 6, 'up');
    expect(game(b).chosen).toEqual([]);
    r.choose(b, g.gameId, 6, 'left'); r.choose(c, g.gameId, 6, 'down');
    expect(game(b).chosen).toEqual([b, c]);
    vi.advanceTimersByTime(DEFAULT_CONFIG.animMs + DEFAULT_CONFIG.minTurnExtraMs - 1); expect(game(a).turn).toBe(5);
    vi.advanceTimersByTime(1); expect(game(a).turn).toBe(6);
  });

  it('grace: recently disconnected player still blocks early end', () => {
    const { r, a, b } = begin(); r.detach(b); vi.advanceTimersByTime(1_000); r.choose(a, game(a).gameId, 1, 'up');
    vi.advanceTimersByTime(5_000); expect(game(a).turn).toBe(0);   // B rozłączony od 6 s < 30 s
    vi.advanceTimersByTime(4_000); expect(game(a).turn).toBe(1);   // termin 10 s
  });

  it('after grace, disconnected player no longer blocks', () => {
    // B rozłączony w t=0 (ochrona do 30 000); A nie wybiera → tury do terminów: 1 @10 000, 2 @20 300, 3 @30 600
    const { r, a, b } = begin(); r.detach(b); vi.advanceTimersByTime(31_000);
    const t = game(a).turn; expect(t).toBe(3);                       // tura 4 otwarta w 30 600
    r.choose(a, game(a).gameId, t + 1, 'up');                        // B poza ochroną → nikt nie czeka
    vi.advanceTimersByTime(500); expect(game(a).turn).toBe(t + 1);   // koniec po czasie minimalnym (30 600 + 500 = 31 100)
  });

  it('grace expiring mid-turn ends the turn at that moment', () => {
    // t=0: tura 1 otwarta (termin 10 000); B rozłączony → okres ochronny do t=30 000
    const { r, a, b } = begin(); r.detach(b);
    // tura 1 rozstrzygnięta w 10 000; tura 2: termin 20 300; tura 3 otwarta w 20 300, termin 30 600
    vi.advanceTimersByTime(25_000); expect(game(a).turn).toBe(2);
    r.choose(a, game(a).gameId, 3, 'up');   // earliest = max(20 800, 30 000) = 30 000 < termin 30 600
    vi.advanceTimersByTime(4_999); expect(game(a).turn).toBe(2);
    vi.advanceTimersByTime(1); expect(game(a).turn).toBe(3);
  });

  it('choice during countdown counts for turn 1', () => {
    const { r, a } = beginWithoutCountdownAdvance(); const g = lastSnapshot(a).game!;   // phase countdown
    expect(lastSnapshot(a).phase).toBe('countdown');
    r.choose(a, g.gameId, 1, 'down'); vi.advanceTimersByTime(3_000); expect(lastSnapshot(a).game!.myChoice).toBe('down');
    expect(lastSnapshot(a).phase).toBe('playing');
    vi.advanceTimersByTime(10_000);
    expect(game(a).snakes.find(s => s.id === a)!.body[0]).toEqual({ x: 3, y: 5 });   // turn 1 went down
  });

  it('leave mid-game with 2 players ends the game; results without leaver', () => {
    const { r, a, b } = begin(); vi.advanceTimersByTime(30_000); r.leave(b);
    const s = lastSnapshot(a); expect(s.phase).toBe('over'); expect(s.game!.results!.map(x => x.snakeId)).toEqual([a]);
    expect(vi.getTimerCount()).toBe(1);   // only the room sweep is left
  });

  it('leave during countdown with 2 players ends the game', () => {
    const { r, a, b } = beginWithoutCountdownAdvance(); r.leave(b);
    expect(lastSnapshot(a).phase).toBe('over'); expect(vi.getTimerCount()).toBe(1);
  });

  it('leave mid-game with 3 players: game goes on without that snake', () => {
    const { r, a, c } = begin3(); r.leave(c); const s = lastSnapshot(a);
    expect(s.phase).toBe('playing'); expect(s.game!.snakes.map(x => x.id)).not.toContain(c);
  });

  it('pauses when nobody connected, resumes with full time', () => {
    const { r, a, b } = begin(); r.detach(a); r.detach(b); vi.advanceTimersByTime(60_000); r.attach(a);
    expect(game(a).turn).toBe(0); expect(game(a).remainingMs).toBe(10_000);
  });

  it('no double resolve', () => {
    // wszyscy wybierają dokładnie w chwili terminu → turn zwiększa się o 1
    const { r, a, b } = begin(); vi.advanceTimersByTime(9_999);
    vi.setSystemTime(Date.now() + 1);                        // zegar = termin, timer terminu jeszcze nie odpalony
    const g = game(a); r.choose(a, g.gameId, 1, 'up'); r.choose(b, g.gameId, 1, 'left');
    vi.advanceTimersByTime(0); expect(game(a).turn).toBe(1);
    vi.advanceTimersByTime(1_000); expect(game(a).turn).toBe(1);
  });

  it('resume returns full snapshot with remainingMs and own choice', () => {
    const { r, a, b } = begin(); r.choose(b, game(a).gameId, 1, 'up'); vi.advanceTimersByTime(4_000);
    r.detach(b); r.attach(b); const s = lastSnapshot(b);
    expect(s.game).toMatchObject({ turn: 0, remainingMs: 6_000, myChoice: 'up' });
  });

  it('snapshots do not share mutable state with the room', () => {
    const { r, a, b } = begin(); const s = game(a);
    s.apples.push({ x: 0, y: 0 }); s.snakes[0]!.body[0]!.x = 99;
    r.choose(a, s.gameId, 1, 'up');                          // triggers a fresh broadcast
    expect(game(b).apples.length).toBe(DEFAULT_CONFIG.apples);
    expect(game(b).snakes[0]!.body[0]).toEqual({ x: 3, y: 4 });
  });

  it('game over after maxTurns → results; rematch resets with connected players only', () => {
    const { r, a, b } = begin({ ...DEFAULT_CONFIG, maxTurns: 3 });
    const c = id(r.addMember('C'));                                  // dołącza w trakcie → czeka
    const firstId = game(a).gameId;
    vi.advanceTimersByTime(31_000);                                  // tury @10 000, 20 300, 30 600
    expect(lastSnapshot(a).phase).toBe('over'); expect(game(a).turn).toBe(3);
    expect(game(a).results!.length).toBe(2); expect(game(a).remainingMs).toBe(0);
    r.detach(b); r.start(a);
    const s = lastSnapshot(a);
    expect(s.phase).toBe('countdown'); expect(s.game!.gameId).not.toBe(firstId); expect(s.game!.turn).toBe(0);
    expect(s.game!.snakes.map(x => x.id)).toEqual([a, c]); expect(s.game!.results).toBeNull();
    expect(s.members.filter(m => m.inGame).map(m => m.id)).toEqual([a, c]);
  });

  it('a throwing turn resolution finishes the game instead of freezing the room', () => {
    const { a, b } = begin(); const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(resolveTurn).mockImplementationOnce(() => { throw new Error('boom'); });
    vi.advanceTimersByTime(10_000);
    const s = lastSnapshot(a);
    expect(s.phase).toBe('over'); expect(s.game!.turn).toBe(0);
    expect(s.game!.results!.map(r => r.snakeId).sort()).toEqual([a, b].sort());
    expect(spy).toHaveBeenCalled(); spy.mockRestore();
  });

  it('a game paused for roomTtlMs is finished so a connected spectator is not stuck', () => {
    const { r, a, b } = begin(); const c = id(r.addMember('C'));        // spectator, joined mid-game
    r.detach(a); r.detach(b);
    vi.advanceTimersByTime(DEFAULT_SERVER_CONFIG.roomTtlMs - 20_000); expect(lastSnapshot(c).phase).toBe('playing');
    vi.advanceTimersByTime(30_000);
    expect(lastSnapshot(c).phase).toBe('over'); expect(lastSnapshot(c).game!.results).not.toBeNull();
  });

  it('final snapshot has no turn choices', () => {
    const { r, a } = begin({ ...DEFAULT_CONFIG, maxTurns: 1 }); r.choose(a, game(a).gameId, 1, 'up');
    expect(game(a).chosen).toEqual([a]);
    vi.advanceTimersByTime(10_000);
    expect(lastSnapshot(a).phase).toBe('over'); expect(game(a).chosen).toEqual([]); expect(game(a).myChoice).toBeNull();
  });
});

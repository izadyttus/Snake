import { expect, it } from 'vitest';
import type { ServerMsg } from '@snake/shared';
import { applySnapshot, type View } from '../src/store';

type Snap = Extract<ServerMsg, { t: 'snapshot' }>;
function snapAt(o: { turn: number; remainingMs?: number; gameId?: string }): Snap {
  return {
    t: 'snapshot', code: 'ABCD', you: 'p1', hostId: 'p1', phase: 'playing', members: [],
    game: { gameId: o.gameId ?? 'g1', turn: o.turn, maxTurns: 100, remainingMs: o.remainingMs ?? 10_000, snakes: [], apples: [], chosen: [], myChoice: null, events: [], results: null },
  };
}
const prevAtTurn = (turn: number, gameId = 'g1'): View => ({ snap: snapAt({ turn, gameId }), deadlineAt: 0, animate: false, from: null });

it('applySnapshot: next turn animates', () => {
  expect(applySnapshot(prevAtTurn(4), snapAt({ turn: 5 }), 0).animate).toBe(true);
});
it('applySnapshot: jump or new game does not animate', () => {
  expect(applySnapshot(prevAtTurn(4), snapAt({ turn: 7 }), 0).animate).toBe(false);
  expect(applySnapshot(prevAtTurn(4), snapAt({ turn: 5, gameId: 'g2' }), 0).animate).toBe(false);
  expect(applySnapshot(null, snapAt({ turn: 5 }), 0).animate).toBe(false);
});
it('applySnapshot: next turn animates from the previous game state', () => {
  const prev = prevAtTurn(4);
  expect(applySnapshot(prev, snapAt({ turn: 5 }), 0).from).toBe(prev.snap.game);
  expect(applySnapshot(prevAtTurn(4), snapAt({ turn: 7 }), 0).from).toBeNull();
});
it('applySnapshot: an update within the same turn keeps the running animation', () => {
  const moving = applySnapshot(prevAtTurn(4), snapAt({ turn: 5 }), 0);
  const same = applySnapshot(moving, snapAt({ turn: 5, remainingMs: 9_000 }), 100);
  expect(same.animate).toBe(true);
  expect(same.from).toBe(moving.from);
  expect(same.deadlineAt).toBe(9_100);
});
it('lobby snapshot has no deadline', () => {
  const lobby: Snap = { ...snapAt({ turn: 0 }), phase: 'lobby', game: null };
  expect(applySnapshot(null, lobby, 5).deadlineAt).toBeNull();
});
it('background tab return uses server time', () => {
  const v = applySnapshot(prevAtTurn(10), snapAt({ turn: 14, remainingMs: 3_200 }), 1_000_000);
  expect(v.animate).toBe(false); expect(v.deadlineAt).toBe(1_003_200);
});

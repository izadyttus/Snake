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
const prevAtTurn = (turn: number, gameId = 'g1'): View => ({ snap: snapAt({ turn, gameId }), deadlineAt: 0, animate: false });

it('applySnapshot: next turn animates', () => {
  expect(applySnapshot(prevAtTurn(4), snapAt({ turn: 5 }), 0).animate).toBe(true);
});
it('applySnapshot: jump or new game does not animate', () => {
  expect(applySnapshot(prevAtTurn(4), snapAt({ turn: 7 }), 0).animate).toBe(false);
  expect(applySnapshot(prevAtTurn(4), snapAt({ turn: 5, gameId: 'g2' }), 0).animate).toBe(false);
  expect(applySnapshot(null, snapAt({ turn: 5 }), 0).animate).toBe(false);
});
it('lobby snapshot has no deadline', () => {
  const lobby: Snap = { ...snapAt({ turn: 0 }), phase: 'lobby', game: null };
  expect(applySnapshot(null, lobby, 5).deadlineAt).toBeNull();
});
it('background tab return uses server time', () => {
  const v = applySnapshot(prevAtTurn(10), snapAt({ turn: 14, remainingMs: 3_200 }), 1_000_000);
  expect(v.animate).toBe(false); expect(v.deadlineAt).toBe(1_003_200);
});

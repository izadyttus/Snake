import type { ServerMsg } from '@snake/shared';

type Snapshot = Extract<ServerMsg, { t: 'snapshot' }>;

export interface View { snap: Snapshot; deadlineAt: number | null; animate: boolean }

export function applySnapshot(prev: View | null, snap: Snapshot, nowMs: number): View {
  const game = snap.game;
  const pg = prev?.snap.game ?? null;
  return {
    snap,
    deadlineAt: game ? nowMs + game.remainingMs : null,
    animate: !!game && !!pg && game.gameId === pg.gameId && game.turn === pg.turn + 1,
  };
}

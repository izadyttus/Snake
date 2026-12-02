import type { PublicGame, ServerMsg } from '@snake/shared';

type Snapshot = Extract<ServerMsg, { t: 'snapshot' }>;

/** animate: stan jest następną turą po poprzednim; from: stan tury poprzedniej (początek przesunięcia). */
export interface View { snap: Snapshot; deadlineAt: number | null; animate: boolean; from: PublicGame | null }

export function applySnapshot(prev: View | null, snap: Snapshot, nowMs: number): View {
  const game = snap.game;
  const pg = prev?.snap.game ?? null;
  const deadlineAt = game ? nowMs + game.remainingMs : null;
  const sameGame = !!game && !!pg && game.gameId === pg.gameId;
  // Ten sam stan tury (np. ktoś wybrał) nie przerywa trwającej animacji.
  if (sameGame && game.turn === pg.turn) return { snap, deadlineAt, animate: prev!.animate, from: prev!.from };
  const animate = sameGame && game.turn === pg.turn + 1;
  return { snap, deadlineAt, animate, from: animate ? pg : null };
}

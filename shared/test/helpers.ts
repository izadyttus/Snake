import { DEFAULT_CONFIG, type GameConfig } from '../src/config';
import type { Dir, GameState, Point, Snake } from '../src/types';

export const p = (x: number, y: number): Point => ({ x, y });
export const testConfig: GameConfig = { ...DEFAULT_CONFIG, apples: 0 };

export function makeState(opts: {
  snakes: { id: string; body: [number, number][]; dir: Dir }[];
  apples?: [number, number][];
  turn?: number;
}): GameState {
  return {
    turn: opts.turn ?? 0,
    snakes: opts.snakes.map((s): Snake => ({
      id: s.id,
      body: s.body.map(([x, y]) => p(x, y)),
      dir: s.dir,
      alive: true,
      respawnTurn: null,
      pendingLength: s.body.length,
      apples: 0,
      deaths: 0,
    })),
    apples: (opts.apples ?? []).map(([x, y]) => p(x, y)),
    over: false,
  };
}

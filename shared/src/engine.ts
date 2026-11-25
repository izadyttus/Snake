import type { GameConfig } from './config';
import { freeCells } from './grid';
import type { Rng } from './rng';
import type { GameState, Snake } from './types';

export function snakeLength(s: Snake): number {
  return s.alive ? s.body.length : s.pendingLength;
}

export function createGame(playerIds: string[], cfg: GameConfig, rng: Rng): GameState {
  const snakes = playerIds.map((id, i): Snake => {
    const start = cfg.starts[i]!;
    return {
      id,
      body: start.body.map(b => ({ ...b })),
      dir: start.dir,
      alive: true,
      respawnTurn: null,
      pendingLength: start.body.length,
      apples: 0,
      deaths: 0,
    };
  });
  const state: GameState = { turn: 0, snakes, apples: [], over: false };
  for (let i = 0; i < cfg.apples; i++) {
    const free = freeCells(state, cfg);
    if (free.length === 0) break;
    state.apples.push(rng.pick(free));
  }
  return state;
}

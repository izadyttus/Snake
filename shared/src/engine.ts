import type { GameConfig } from './config';
import { freeCells, inBounds, key, opposite, step } from './grid';
import { lengthAfterDeath } from './penalty';
import { findRespawn } from './respawn';
import type { Rng } from './rng';
import type { DeathCause, Dir, GameState, Point, Result, Snake, TurnEvent } from './types';

export type Choices = Partial<Record<string, Dir>>;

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

interface Move {
  snake: Snake;
  dir: Dir;
  head: Point;
  eats: boolean;
  body: Point[]; // after move, head first
}

const CAUSE_PRIORITY: DeathCause[] = ['swap', 'head', 'wall', 'body'];

export function resolveTurn(
  state: GameState,
  choices: Choices,
  cfg: GameConfig,
  rng: Rng,
): { state: GameState; events: TurnEvent[] } {
  if (state.over) throw new Error('Game is over');
  const turn = state.turn + 1;
  const events: TurnEvent[] = [];
  const appleKeys = new Set(state.apples.map(key));

  // 1–4: direction, new head, apple reached, move
  const moves = new Map<string, Move>();
  for (const sn of state.snakes) {
    if (!sn.alive) continue;
    const chosen = choices[sn.id];
    const dir = chosen && chosen !== opposite(sn.dir) ? chosen : sn.dir;
    const head = step(sn.body[0]!, dir);
    const eats = appleKeys.has(key(head));
    const rest = eats ? sn.body : sn.body.slice(0, -1);
    moves.set(sn.id, { snake: sn, dir, head, eats, body: [head, ...rest.map(b => ({ ...b }))] });
  }

  // 5: simultaneous collisions on post-move positions
  const heads = new Map<string, string[]>();
  const segments = new Set<string>();
  for (const m of moves.values()) {
    const k = key(m.head);
    heads.set(k, [...(heads.get(k) ?? []), m.snake.id]);
    for (const b of m.body.slice(1)) segments.add(key(b));
  }
  const causes = new Map<string, DeathCause>();
  for (const m of moves.values()) {
    const found = new Set<DeathCause>();
    const swapped = [...moves.values()].some(
      o => o !== m && key(o.head) === key(m.snake.body[0]!) && key(m.head) === key(o.snake.body[0]!),
    );
    if (swapped) found.add('swap');
    if (heads.get(key(m.head))!.length >= 2) found.add('head');
    if (!inBounds(m.head, cfg)) found.add('wall');
    if (segments.has(key(m.head))) found.add('body');
    const cause = CAUSE_PRIORITY.find(c => found.has(c));
    if (cause) causes.set(m.snake.id, cause);
  }

  // 6–7: deaths, growth
  const eaten = new Set<string>();
  const snakes = state.snakes.map((sn): Snake => {
    const m = moves.get(sn.id);
    if (!m) return { ...sn, body: sn.body.map(b => ({ ...b })) };
    const cause = causes.get(sn.id);
    if (cause) {
      events.push({ type: 'died', snakeId: sn.id, cause, at: { ...m.head } });
      return {
        ...sn,
        dir: m.dir,
        alive: false,
        body: [],
        deaths: sn.deaths + 1,
        pendingLength: lengthAfterDeath(sn.body.length, cfg),
        respawnTurn: turn + cfg.respawnDelayTurns,
      };
    }
    if (m.eats) {
      eaten.add(key(m.head));
      events.push({ type: 'ate', snakeId: sn.id, at: { ...m.head } });
    }
    return { ...sn, dir: m.dir, body: m.body, apples: sn.apples + (m.eats ? 1 : 0) };
  });
  const next: GameState = {
    turn,
    snakes,
    apples: state.apples.filter(a => !eaten.has(key(a))).map(a => ({ ...a })),
    over: false,
  };

  // 8: respawn due snakes in join order; each placed snake blocks the next ones
  next.snakes.forEach((sn, i) => {
    if (sn.alive || sn.respawnTurn === null || sn.respawnTurn > turn) return;
    const placed = findRespawn(next, sn.pendingLength, cfg, rng);
    if (!placed) {
      next.snakes[i] = { ...sn, respawnTurn: turn + 1 };
      return;
    }
    next.snakes[i] = { ...sn, alive: true, body: placed.body, dir: placed.dir, respawnTurn: null, pendingLength: placed.body.length };
    events.push({ type: 'respawned', snakeId: sn.id });
  });

  // 9: refill apples from the list of free cells
  const free = freeCells(next, cfg);
  while (next.apples.length < cfg.apples && free.length > 0) {
    next.apples.push(free.splice(rng.int(free.length), 1)[0]!);
  }

  // 10: end of game
  if (turn >= cfg.maxTurns) next.over = true;
  return { state: next, events };
}

/** Final standings, longest first; a dead snake counts with its post-penalty length; ties share the win. */
export function results(state: GameState): Result[] {
  const rows = state.snakes.map(sn => ({ snakeId: sn.id, length: snakeLength(sn), apples: sn.apples, deaths: sn.deaths }));
  const best = Math.max(...rows.map(r => r.length));
  return rows.sort((a, b) => b.length - a.length).map(r => ({ ...r, winner: r.length === best }));
}

import type { Dir, Point } from './types';

export interface GameConfig {
  width: number;
  height: number;
  maxTurns: number;
  turnMs: number;
  animMs: number;
  minTurnExtraMs: number;
  countdownMs: number;
  apples: number;
  minLength: number;
  penaltyPercent: number;
  respawnDelayTurns: number;
  respawnClear: number;
  respawnSearchPerCandidate: number;
  respawnSearchTotal: number;
  starts: { body: Point[]; dir: Dir }[];
}

export const DEFAULT_CONFIG: GameConfig = {
  width: 15,
  height: 15,
  maxTurns: 100,
  turnMs: 10_000,
  animMs: 300,
  minTurnExtraMs: 200,
  countdownMs: 3000,
  apples: 2,
  minLength: 3,
  penaltyPercent: 10,
  respawnDelayTurns: 2,
  respawnClear: 3,
  respawnSearchPerCandidate: 2000,
  respawnSearchTotal: 50_000,
  starts: [
    { body: [{ x: 3, y: 4 }, { x: 2, y: 4 }, { x: 1, y: 4 }], dir: 'right' },
    { body: [{ x: 11, y: 10 }, { x: 12, y: 10 }, { x: 13, y: 10 }], dir: 'left' },
    { body: [{ x: 7, y: 3 }, { x: 7, y: 2 }, { x: 7, y: 1 }], dir: 'down' },
  ],
};

export const INPUT_LIMITS = {
  nickMaxWire: 64,
  codeMaxWire: 8,
  tokenMaxWire: 64,
  nickMax: 16,
  codeLength: 4,
};

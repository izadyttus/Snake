import type { GameConfig } from './config';

export function lengthAfterDeath(len: number, cfg: GameConfig): number {
  const loss = Math.ceil((len * cfg.penaltyPercent) / 100);
  return Math.max(cfg.minLength, len - loss);
}

import { DEFAULT_CONFIG } from '@snake/shared';
import type { GameConfig } from '@snake/shared';

export interface ServerConfig {
  maxMembers: number;
  roomTtlMs: number;
  memberDropMs: number;
  sweepMs: number;
  disconnectGraceMs: number;
  heartbeatMs: number;
  heartbeatTimeoutMs: number;
  maxPayload: number;
  msgsPerSecDrop: number;
  msgsPerSecKill: number;
  rateWindowMs: number;
  defaultPort: number;
}

export const DEFAULT_SERVER_CONFIG: ServerConfig = {
  maxMembers: 3,
  roomTtlMs: 300_000,
  memberDropMs: 120_000,
  sweepMs: 10_000,
  disconnectGraceMs: 30_000,
  heartbeatMs: 15_000,
  heartbeatTimeoutMs: 30_000,
  maxPayload: 4096,
  msgsPerSecDrop: 20,
  msgsPerSecKill: 50,
  rateWindowMs: 1000,
  defaultPort: 8080,
};

/** SNAKE_FAST=1: short matches for end-to-end runs (2 s turns so the counter can still be read). */
export const FAST_CONFIG: Partial<GameConfig> = { turnMs: 2000, animMs: 50, countdownMs: 0, maxTurns: 5 };

export function fromEnv(env: Record<string, string | undefined>): { port: number; cfg: GameConfig; scfg: ServerConfig } {
  const port = env.PORT ? Number(env.PORT) : DEFAULT_SERVER_CONFIG.defaultPort;
  const cfg = env.SNAKE_FAST === '1' ? { ...DEFAULT_CONFIG, ...FAST_CONFIG } : DEFAULT_CONFIG;
  return { port, cfg, scfg: DEFAULT_SERVER_CONFIG };
}

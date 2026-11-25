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
};

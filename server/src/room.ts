import { randomUUID } from 'node:crypto';
import { createGame, dedupeNick, sanitizeNick, snakeLength } from '@snake/shared';
import type { Dir, GameConfig, GameState, Phase, PublicGame, PublicMember, Rng, ServerMsg } from '@snake/shared';
import type { ServerConfig } from './serverConfig';

export interface Transport { send(memberId: string, msg: ServerMsg): void }
export interface Member {
  id: string; token: string; nick: string; color: number; joinOrder: number;
  connected: boolean; disconnectedAt: number | null;
}
interface RoomDeps { cfg: GameConfig; scfg: ServerConfig; rng: Rng; transport: Transport; onDispose(code: string): void }

export class Room {
  private members: Member[] = [];
  private nextJoinOrder = 0;
  private _phase: Phase = 'lobby';
  private game: GameState | null = null;
  private gameId: string | null = null;
  private countdownEndsAt = 0;
  private countdownTimer: ReturnType<typeof setTimeout> | null = null;
  private sweepTimer: ReturnType<typeof setInterval> | null;
  private emptySince: number | null = Date.now();
  private disposed = false;

  constructor(readonly code: string, private deps: RoomDeps) {
    this.sweepTimer = setInterval(() => this.sweep(), deps.scfg.sweepMs);
  }

  addMember(rawNick: string): { ok: true; member: Member } | { ok: false; code: 'ROOM_FULL' | 'BAD_NICK' } {
    if (this.members.length >= this.deps.scfg.maxMembers) return { ok: false, code: 'ROOM_FULL' };
    const clean = sanitizeNick(rawNick);
    if (clean === null) return { ok: false, code: 'BAD_NICK' };
    const used = new Set(this.members.map(m => m.color));
    let color = 0;
    while (used.has(color)) color++;
    const member: Member = {
      id: randomUUID(), token: randomUUID(), nick: dedupeNick(clean, this.members.map(m => m.nick)),
      color, joinOrder: this.nextJoinOrder++, connected: true, disconnectedAt: null,
    };
    this.members.push(member);
    this.emptySince = null;
    this.broadcast();
    return { ok: true, member };
  }

  byToken(token: string): Member | undefined { return this.members.find(m => m.token === token); }

  attach(memberId: string): void {
    const m = this.find(memberId);
    if (!m || m.connected) return;
    m.connected = true; m.disconnectedAt = null; this.emptySince = null;
    this.broadcast();
  }

  detach(memberId: string): void {
    const m = this.find(memberId);
    if (!m || !m.connected) return;
    m.connected = false; m.disconnectedAt = Date.now();
    this.noteEmpty();
    this.broadcast();
  }

  leave(memberId: string): void {
    if (!this.find(memberId)) return;
    this.members = this.members.filter(m => m.id !== memberId);
    this.noteEmpty();
    this.broadcast();
  }

  hostId(): string | null {
    return this.members.filter(m => m.connected).sort((a, b) => a.joinOrder - b.joinOrder)[0]?.id ?? null;
  }

  phase(): Phase { return this._phase; }

  start(memberId: string): void {
    if (this.hostId() !== memberId) return;
    if (this._phase !== 'lobby' && this._phase !== 'over') return;
    const players = this.members.filter(m => m.connected).sort((a, b) => a.joinOrder - b.joinOrder);
    if (players.length < 2) return;
    this.game = createGame(players.map(m => m.id), this.deps.cfg, this.deps.rng);
    this.gameId = randomUUID();
    this._phase = 'countdown';
    this.countdownEndsAt = Date.now() + this.deps.cfg.countdownMs;
    this.countdownTimer = setTimeout(() => {
      this.countdownTimer = null;
      this._phase = 'playing';
      this.broadcast();
    }, this.deps.cfg.countdownMs);
    this.broadcast();
  }

  // Turn choices and resolution: Task 8.
  choose(_memberId: string, _gameId: string, _turn: number, _dir: Dir): void {}

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.sweepTimer) clearInterval(this.sweepTimer);
    if (this.countdownTimer) clearTimeout(this.countdownTimer);
    this.sweepTimer = null; this.countdownTimer = null;
    this.deps.onDispose(this.code);
  }

  private find(id: string): Member | undefined { return this.members.find(m => m.id === id); }

  private noteEmpty(): void {
    if (this.emptySince === null && !this.members.some(m => m.connected)) this.emptySince = Date.now();
  }

  private sweep(): void {
    const now = Date.now();
    // With nobody connected the room TTL alone decides, so a lone member can still resume.
    if ((this._phase === 'lobby' || this._phase === 'over') && this.members.some(m => m.connected)) {
      const before = this.members.length;
      this.members = this.members.filter(m => m.connected || now - (m.disconnectedAt ?? now) < this.deps.scfg.memberDropMs);
      if (this.members.length !== before) this.broadcast();
    }
    if (this.emptySince !== null && now - this.emptySince >= this.deps.scfg.roomTtlMs) this.dispose();
  }

  private publicGame(): PublicGame | null {
    if (!this.game || !this.gameId) return null;
    return {
      gameId: this.gameId, turn: this.game.turn, maxTurns: this.deps.cfg.maxTurns,
      remainingMs: this._phase === 'countdown' ? Math.max(0, this.countdownEndsAt - Date.now()) : 0,
      snakes: this.game.snakes.map(s => ({ ...s, length: snakeLength(s) })),
      apples: this.game.apples, chosen: [], myChoice: null, events: [], results: null,
    };
  }

  private broadcast(): void {
    if (this.disposed) return;
    const inGame = new Set(this.game?.snakes.map(s => s.id) ?? []);
    const members: PublicMember[] = this.members.map(m => ({
      id: m.id, nick: m.nick, color: m.color, connected: m.connected, inGame: inGame.has(m.id),
    }));
    const game = this.publicGame();
    const hostId = this.hostId();
    for (const m of this.members) {
      if (!m.connected) continue;
      this.deps.transport.send(m.id, { t: 'snapshot', code: this.code, you: m.id, hostId, phase: this._phase, members, game });
    }
  }
}

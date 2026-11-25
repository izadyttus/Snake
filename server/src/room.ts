import { randomUUID } from 'node:crypto';
import { createGame, dedupeNick, resolveTurn, results, sanitizeNick, snakeLength } from '@snake/shared';
import type {
  Dir, GameConfig, GameState, Phase, PublicGame, PublicMember, Result, Rng, ServerMsg, TurnEvent,
} from '@snake/shared';
import type { ServerConfig } from './serverConfig';

export interface Transport { send(memberId: string, msg: ServerMsg): void }
export interface Member {
  id: string; token: string; nick: string; color: number; joinOrder: number;
  connected: boolean; disconnectedAt: number | null;
}
interface RoomDeps { cfg: GameConfig; scfg: ServerConfig; rng: Rng; transport: Transport; onDispose(code: string): void }

/** One match. `timer` is the room's only game timer: the countdown, then the current turn's resolution. */
interface Game {
  gameId: string;
  state: GameState;
  players: string[];          // member ids taking part, join order; leavers removed
  choices: Map<string, Dir>;  // for turn state.turn + 1, hidden from other players until resolved
  openAt: number;
  animMs: number;             // animation time used when the current turn opened
  deadline: number;
  timer: ReturnType<typeof setTimeout> | null;
  paused: boolean;            // no player connected: timer stopped
  pausedAt: number | null;
  lastEvents: TurnEvent[];
  results: Result[] | null;
}

export class Room {
  private members: Member[] = [];
  private nextJoinOrder = 0;
  private _phase: Phase = 'lobby';
  private game: Game | null = null;
  private countdownEndsAt = 0;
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
    const g = this.game;
    if (g && this._phase === 'playing' && g.paused && g.players.includes(memberId)) {
      g.paused = false; g.pausedAt = null;
      this.openTurn(0);
    } else {
      this.reschedule();
    }
    this.broadcast();
  }

  detach(memberId: string): void {
    const m = this.find(memberId);
    if (!m || !m.connected) return;
    m.connected = false; m.disconnectedAt = Date.now();
    this.noteEmpty();
    this.pauseOrReschedule();
    this.broadcast();
  }

  leave(memberId: string): void {
    if (!this.find(memberId)) return;
    this.members = this.members.filter(m => m.id !== memberId);
    this.noteEmpty();
    const g = this.game;
    if (g && this.inGame() && g.players.includes(memberId)) {
      g.players = g.players.filter(p => p !== memberId);
      g.state = { ...g.state, snakes: g.state.snakes.filter(s => s.id !== memberId) };
      g.choices.delete(memberId);
      if (g.players.length < 2) this.finish();
      else this.pauseOrReschedule();
    }
    this.broadcast();
  }

  hostId(): string | null { return this.connectedByJoinOrder()[0]?.id ?? null; }

  phase(): Phase { return this._phase; }

  start(memberId: string): void {
    if (this.hostId() !== memberId) return;
    if (this._phase !== 'lobby' && this._phase !== 'over') return;
    const players = this.connectedByJoinOrder().map(m => m.id);
    if (players.length < 2) return;
    this.clearTimer();
    const now = Date.now();
    const { cfg } = this.deps;
    const g: Game = {
      gameId: randomUUID(), state: createGame(players, cfg, this.deps.rng), players, choices: new Map(),
      openAt: now, animMs: 0, deadline: now + cfg.countdownMs, timer: null, paused: false, pausedAt: null, lastEvents: [], results: null,
    };
    this.game = g;
    this._phase = 'countdown';
    this.countdownEndsAt = now + cfg.countdownMs;
    g.timer = setTimeout(() => this.guarded(() => this.endCountdown(g.gameId)), cfg.countdownMs);
    this.broadcast();
  }

  /** Latest choice wins; ignored unless it is for the current game and turn from a living player. */
  choose(memberId: string, gameId: string, turn: number, dir: Dir): void {
    const g = this.game;
    if (!g || !this.inGame() || gameId !== g.gameId || turn !== g.state.turn + 1) return;
    if (!g.players.includes(memberId) || !this.isAlive(memberId)) return;
    g.choices.set(memberId, dir);
    this.reschedule();
    this.broadcast();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.sweepTimer) clearInterval(this.sweepTimer);
    this.sweepTimer = null;
    this.clearTimer();
    this.deps.onDispose(this.code);
  }

  private find(id: string): Member | undefined { return this.members.find(m => m.id === id); }

  private connectedByJoinOrder(): Member[] {
    return this.members.filter(m => m.connected).sort((a, b) => a.joinOrder - b.joinOrder);
  }

  private inGame(): boolean { return this._phase === 'countdown' || this._phase === 'playing'; }

  private isAlive(id: string): boolean { return this.game?.state.snakes.some(s => s.id === id && s.alive) ?? false; }

  private anyPlayerConnected(): boolean {
    return this.game?.players.some(id => this.find(id)?.connected) ?? false;
  }

  private clearTimer(): void {
    if (this.game?.timer) clearTimeout(this.game.timer);
    if (this.game) this.game.timer = null;
  }

  /** A failure inside a timer callback must not take the whole process (and every other room) down. */
  private guarded(fn: () => void): void {
    try { fn(); } catch (err) { console.error(`room ${this.code}:`, err); }
  }

  private endCountdown(gameId: string): void {
    const g = this.game;
    if (!g || g.gameId !== gameId || this._phase !== 'countdown') return;
    g.timer = null;
    this._phase = 'playing';
    // Choices made during the countdown are moves for turn 1 (spec), so they are kept here.
    this.openTurn(0, false);
    this.broadcast();
  }

  /** animMs: cfg.animMs after a resolved turn; 0 after the countdown and after a pause. */
  private openTurn(animMs: number, clearChoices = true): void {
    const g = this.game!;
    const now = Date.now();
    g.openAt = now; g.animMs = animMs; g.deadline = now + animMs + this.deps.cfg.turnMs;
    if (clearChoices) g.choices.clear();
    this.pauseOrReschedule();
  }

  private pauseOrReschedule(): void {
    const g = this.game;
    if (!g || this._phase !== 'playing') return;
    if (this.anyPlayerConnected()) { this.reschedule(); return; }
    this.clearTimer();
    if (!g.paused) g.pausedAt = Date.now();
    g.paused = true;
  }

  /**
   * End the turn at the deadline, or earlier once nobody needs to choose any more — but never before the
   * minimum turn time, and not before a recently disconnected player's grace period runs out.
   */
  private reschedule(): void {
    const g = this.game;
    if (!g || this._phase !== 'playing' || g.paused) return;
    const now = Date.now();
    const grace = this.deps.scfg.disconnectGraceMs;
    const waiting = g.players
      .filter(id => this.isAlive(id) && !g.choices.has(id))
      .map(id => this.find(id))
      .filter((m): m is Member => !!m && (m.connected || now - (m.disconnectedAt ?? now) < grace));
    if (waiting.some(m => m.connected)) { this.schedule(g.deadline); return; }
    let earliest = g.openAt + g.animMs + this.deps.cfg.minTurnExtraMs;
    for (const m of waiting) earliest = Math.max(earliest, (m.disconnectedAt ?? now) + grace);
    this.schedule(Math.min(g.deadline, earliest));
  }

  private schedule(at: number): void {
    const g = this.game!;
    this.clearTimer();
    const { gameId } = g;
    const turn = g.state.turn + 1;
    g.timer = setTimeout(() => this.guarded(() => this.resolve(gameId, turn)), Math.max(0, at - Date.now()));
  }

  /** Idempotent: a stale (game, turn) pair does nothing. */
  private resolve(gameId: string, turn: number): void {
    const g = this.game;
    if (!g || g.gameId !== gameId || turn !== g.state.turn + 1 || this._phase !== 'playing') return;
    g.timer = null;
    let next: ReturnType<typeof resolveTurn>;
    try {
      next = resolveTurn(g.state, Object.fromEntries(g.choices), this.deps.cfg, this.deps.rng);
    } catch (err) {
      // A faulty turn must not freeze the room: end the game from the last good state.
      console.error(`room ${this.code}: resolving turn ${turn} failed, finishing the game:`, err);
      this.finish();
      this.broadcast();
      return;
    }
    const { state, events } = next;
    g.state = state;
    g.lastEvents = events;
    if (state.over) this.finish();
    else this.openTurn(this.deps.cfg.animMs);
    this.broadcast();
  }

  private finish(): void {
    const g = this.game!;
    this.clearTimer();
    g.paused = false; g.pausedAt = null;
    g.choices.clear();
    g.results = results(g.state);
    this._phase = 'over';
  }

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
    const g = this.game;
    if (this._phase === 'playing' && g?.paused && g.pausedAt !== null && now - g.pausedAt >= this.deps.scfg.roomTtlMs) {
      this.finish();   // nobody is playing any more: don't leave a connected spectator stuck forever
      this.broadcast();
    }
    if (this.emptySince !== null && now - this.emptySince >= this.deps.scfg.roomTtlMs) this.dispose();
  }

  private remainingMs(g: Game): number {
    const now = Date.now();
    if (this._phase === 'countdown') return Math.max(0, this.countdownEndsAt - now);
    if (this._phase !== 'playing') return 0;
    if (g.paused) return this.deps.cfg.turnMs;   // resumes with full time
    return Math.max(0, g.deadline - now);
  }

  /** Built per recipient: only who has chosen, plus the recipient's own choice. Everything is a fresh copy. */
  private publicGame(memberId: string): PublicGame | null {
    const g = this.game;
    if (!g) return null;
    return {
      gameId: g.gameId, turn: g.state.turn, maxTurns: this.deps.cfg.maxTurns, remainingMs: this.remainingMs(g),
      snakes: g.state.snakes.map(s => ({ ...s, body: s.body.map(p => ({ ...p })), length: snakeLength(s) })),
      apples: g.state.apples.map(p => ({ ...p })),
      chosen: g.players.filter(id => g.choices.has(id)),
      myChoice: g.choices.get(memberId) ?? null,
      events: g.lastEvents.map(e => ('at' in e ? { ...e, at: { ...e.at } } : { ...e })),
      results: g.results ? g.results.map(r => ({ ...r })) : null,
    };
  }

  /** Send the current snapshot to one member (used right after a connection binds to it). */
  sendSnapshot(memberId: string): void {
    const m = this.find(memberId);
    if (!m || !m.connected || this.disposed) return;
    this.deps.transport.send(m.id, this.snapshotFor(m, this.publicMembers()));
  }

  private publicMembers(): PublicMember[] {
    const players = new Set(this.game?.players ?? []);
    return this.members.map(m => ({
      id: m.id, nick: m.nick, color: m.color, connected: m.connected, inGame: players.has(m.id),
    }));
  }

  private snapshotFor(m: Member, members: PublicMember[]): ServerMsg {
    return {
      t: 'snapshot', code: this.code, you: m.id, hostId: this.hostId(), phase: this._phase,
      members: members.map(pm => ({ ...pm })), game: this.publicGame(m.id),
    };
  }

  private broadcast(): void {
    if (this.disposed) return;
    const members = this.publicMembers();
    for (const m of this.members) {
      if (m.connected) this.deps.transport.send(m.id, this.snapshotFor(m, members));
    }
  }
}

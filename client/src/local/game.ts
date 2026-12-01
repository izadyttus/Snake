import { createGame, resolveTurn, results, snakeLength } from '@snake/shared';
import type { Choices, Dir, GameConfig, GameState, PublicMember, Rng, ServerMsg, TurnEvent } from '@snake/shared';

export type Snapshot = Extract<ServerMsg, { t: 'snapshot' }>;
export type LocalStage =
  | { t: 'countdown' }
  | { t: 'curtain'; player: string }          // id gracza, który wybiera następny
  | { t: 'choosing'; player: string }
  | { t: 'animating' }
  | { t: 'over' };
export interface LocalOpts {
  cfg: GameConfig; rng: Rng; now(): number;
  lockMs: number;     // jak długo zasłona nie daje się odsłonić
  resultMs: number;   // jak długo po ostatnim zatwierdzeniu plansza z wynikiem tury jest widoczna (przesunięcie + efekty)
}

const MIN_PLAYERS = 2;
let gameSeq = 0;

/**
 * Gra na jednym urządzeniu: gracze kolejno (p1 → p2 → p3, martwi pominięci) wybierają kierunek za zasłoną,
 * po ostatnim zatwierdzeniu wszystkie węże ruszają naraz (jedno resolveTurn). Czas z wstrzykniętego now().
 */
export class LocalGame {
  private readonly o: LocalOpts;
  private readonly ids: string[];
  private readonly members: PublicMember[];
  private readonly gameId = `local-${++gameSeq}`;
  private state: GameState;
  private events: TurnEvent[] = [];
  private choices: Choices = {};
  private chosen: string[] = [];
  private _stage: LocalStage = { t: 'countdown' };
  private stageAt: number;   // chwila wejścia w bieżący etap

  constructor(nicks: string[], o: LocalOpts) {
    if (nicks.length < MIN_PLAYERS || nicks.length > o.cfg.starts.length) throw new Error('Bad player count');
    this.o = o;
    this.ids = nicks.map((_, i) => `p${i + 1}`);
    this.members = nicks.map((nick, i) => ({ id: this.ids[i]!, nick, color: i, connected: true, inGame: true }));
    this.state = createGame(this.ids, o.cfg, o.rng);
    this.stageAt = o.now();
  }

  get stage(): LocalStage { return this._stage; }

  snapshot(): Snapshot {
    const st = this._stage;
    const you = st.t === 'curtain' || st.t === 'choosing' ? st.player : '';
    const over = st.t === 'over';
    const remainingMs = st.t === 'countdown' ? Math.max(0, this.stageAt + this.o.cfg.countdownMs - this.o.now()) : 0;
    return {
      t: 'snapshot', code: '', you, hostId: null,
      phase: st.t === 'countdown' ? 'countdown' : over ? 'over' : 'playing',
      members: this.members.map(m => ({ ...m })),
      game: {
        gameId: this.gameId, turn: this.state.turn, maxTurns: this.o.cfg.maxTurns, remainingMs,
        snakes: this.state.snakes.map(s => ({ ...s, body: s.body.map(p => ({ ...p })), length: snakeLength(s) })),
        apples: this.state.apples.map(p => ({ ...p })),
        chosen: [...this.chosen],
        myChoice: st.t === 'choosing' ? this.choices[st.player] ?? null : null,
        events: this.events.map(e => ('at' in e ? { ...e, at: { ...e.at } } : { ...e })),
        results: over ? results(this.state) : null,
      },
    };
  }

  tick(): boolean {
    const st = this._stage;
    const elapsed = this.o.now() - this.stageAt;
    if (st.t === 'countdown' && elapsed >= this.o.cfg.countdownMs) {
      this.nextPlayerOrResolve(0);
      return true;
    }
    if (st.t === 'animating' && elapsed >= this.o.resultMs) {
      if (this.state.over) this.enter({ t: 'over' });
      else this.nextPlayerOrResolve(0);
      return true;
    }
    return false;
  }

  reveal(): boolean {
    const st = this._stage;
    if (st.t !== 'curtain' || this.o.now() < this.stageAt + this.o.lockMs) return false;
    this.enter({ t: 'choosing', player: st.player });
    return true;
  }

  choose(dir: Dir): boolean {
    const st = this._stage;
    if (st.t !== 'choosing') return false;
    this.choices[st.player] = dir;
    return true;
  }

  confirm(): boolean {
    const st = this._stage;
    if (st.t !== 'choosing') return false;
    this.chosen.push(st.player);
    this.nextPlayerOrResolve(this.ids.indexOf(st.player) + 1);
    return true;
  }

  /** Zasłona dla pierwszego żywego gracza od indeksu `from`; gdy go brak — rozstrzygnięcie tury. */
  private nextPlayerOrResolve(from: number): void {
    const next = this.state.snakes.slice(from).find(s => s.alive);
    if (next) {
      this.enter({ t: 'curtain', player: next.id });
      return;
    }
    const { state, events } = resolveTurn(this.state, this.choices, this.o.cfg, this.o.rng);
    this.state = state;
    this.events = events;
    this.choices = {};
    this.chosen = [];
    this.enter({ t: 'animating' });
  }

  private enter(stage: LocalStage): void {
    this._stage = stage;
    this.stageAt = this.o.now();
  }
}

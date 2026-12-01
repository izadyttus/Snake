import { INPUT_LIMITS } from '@snake/shared';
import type { GameConfig, PublicMember } from '@snake/shared';
import { UI } from './config';
import { headLabels, shownChoice } from './labels';
import { BoardRenderer, colorOf, fitCanvas } from './render/board';
import type { View } from './store';

export interface UiHandlers {
  onCreate(nick: string): void;
  onJoin(code: string, nick: string): void;
  onRetry(): void;
  onStart(): void;
  onLeave(): void;
  linkFor(code: string): string;
  /** Gra lokalna (na jednym urządzeniu): jest → przycisk „Zatwierdź” (i Enter/Spacja) dla gracza, który wybiera. */
  onConfirm?(): void;
}

/** Różnice trybu: online (domyślnie) — licznik czasu, „Wyjdź”, „Rewanż”; lokalnie — bez licznika, własne przyciski końca. */
export interface UiMode { timer: boolean; leaveLabel: string; overActions?: { label: string; run(): void }[] }

const ONLINE: UiMode = { timer: true, leaveLabel: 'Wyjdź' };

type Attrs = Record<string, string | boolean | ((e: Event) => void)>;

/** Buduje element; tekst zawsze przez textContent (nigdy innerHTML). */
export function el(tag: string, attrs: Attrs = {}, ...children: (Node | string)[]): HTMLElement {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (typeof v === 'function') e.addEventListener(k, v);
    else if (k === 'text') e.textContent = String(v);
    else if (v === true) e.setAttribute(k, '');
    else if (v !== false) e.setAttribute(k, v);
  }
  for (const c of children) e.append(typeof c === 'string' ? document.createTextNode(c) : c);
  return e;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

function svg(tag: string, attrs: Record<string, string | number>): SVGElement {
  const e = document.createElementNS(SVG_NS, tag) as SVGElement;
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
}

/** Znacznik koloru gracza; z etykietą — kółko z inicjałem (jak głowa na planszy). */
function swatch(m: PublicMember | undefined, label = ''): HTMLElement {
  const s = el('span', { class: label ? 'swatch dot' : 'swatch', text: label });
  const color = UI.colors[(m?.color ?? 0) % UI.colors.length]!;
  s.style.background = color;
  s.style.setProperty('--c', color);
  return s;
}

function nickEl(nick: string): HTMLElement {
  return el('span', { class: 'nick', text: nick, title: nick });
}

function turnsWord(n: number): string {
  if (n === 1) return 'turę';
  const tens = n % 100;
  const ones = n % 10;
  return ones >= 2 && ones <= 4 && (tens < 12 || tens > 14) ? 'tury' : 'tur';
}

function secondsLeft(deadlineAt: number | null, now: number): number {
  return deadlineAt === null ? 0 : Math.max(0, Math.ceil((deadlineAt - now) / UI.msPerSecond));
}

export class Ui {
  /** Kontener przycisków kierunku (dla bindInput). */
  readonly controls: HTMLElement;
  private readonly screen: HTMLElement;
  private readonly overlayEl: HTMLElement;
  private readonly game: HTMLElement;
  private readonly boardWrap: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly turnEl: HTMLElement;
  private readonly timerEl: HTMLElement;
  private readonly secEl: HTMLElement;
  private readonly ringEl: SVGElement;
  private readonly ringLength = 2 * Math.PI * UI.timerRing.radius;
  private readonly renderer: BoardRenderer;
  private readonly countdownEl: HTMLElement;
  private readonly playersEl: HTMLElement;
  private readonly noteEl: HTMLElement;
  private readonly confirmEl: HTMLElement | null = null;
  private readonly chooserEl: HTMLElement | null = null;   // gra lokalna: „Wybiera: X” w pasku u góry
  private copiedUntil = 0;
  private copiedTimer: ReturnType<typeof setTimeout> | null = null;
  private lastView: View | null = null;
  private observer: ResizeObserver | null = null;
  inGame = false;

  constructor(root: HTMLElement, private readonly h: UiHandlers, private readonly cfg: GameConfig, private readonly mode: UiMode = ONLINE) {
    this.screen = el('main', { class: 'screen' });
    this.overlayEl = el('div', { class: 'overlay', hidden: true });
    this.renderer = new BoardRenderer(cfg);
    this.turnEl = el('div', { class: 'turn' });
    const { size, radius, stroke } = UI.timerRing;
    const c = size / 2;
    const ring = svg('svg', { viewBox: `0 0 ${size} ${size}`, 'aria-hidden': 'true' });
    this.ringEl = svg('circle', { class: 'ring', cx: c, cy: c, r: radius, fill: 'none', 'stroke-width': stroke, 'stroke-linecap': 'round',
      'stroke-dasharray': this.ringLength, transform: `rotate(-90 ${c} ${c})` });
    ring.append(svg('circle', { class: 'track', cx: c, cy: c, r: radius, fill: 'none', 'stroke-width': stroke }), this.ringEl);
    // pierwszy tekst w .timer to liczba sekund (e2e czyta parseInt z textContent)
    this.secEl = el('span', { class: 'sec' });
    this.timerEl = el('div', { class: 'timer', hidden: !mode.timer }, ring, this.secEl, el('span', { class: 'lbl', text: 'do końca tury' }));
    this.canvas = el('canvas', { class: 'board' }) as HTMLCanvasElement;
    this.ctx = this.canvas.getContext('2d');
    this.countdownEl = el('div', { class: 'countdown', hidden: true });
    this.boardWrap = el('div', { class: 'board-wrap' }, this.canvas, this.countdownEl);
    this.playersEl = el('ul', { class: 'players' });
    this.noteEl = el('p', { class: 'note', hidden: true });
    this.controls = el('div', { class: 'controls' },
      el('button', { 'data-dir': 'up', class: 'dir up', 'aria-label': 'w górę', text: '↑' }),
      el('button', { 'data-dir': 'left', class: 'dir left', 'aria-label': 'w lewo', text: '←' }),
      el('button', { 'data-dir': 'down', class: 'dir down', 'aria-label': 'w dół', text: '↓' }),
      el('button', { 'data-dir': 'right', class: 'dir right', 'aria-label': 'w prawo', text: '→' }));
    let below: HTMLElement = this.controls;
    if (h.onConfirm) {
      const confirm = h.onConfirm.bind(h);
      // po kliknięciu bez fokusu: przytrzymany Enter nie „klika” go ponownie za następnego gracza
      this.confirmEl = el('button', { class: 'primary confirm', text: 'Zatwierdź', click: e => { (e.currentTarget as HTMLElement).blur(); confirm(); } });
      below = el('div', { class: 'actions' }, this.controls, this.confirmEl);
      this.chooserEl = el('div', { class: 'chooser', hidden: true });
      root.ownerDocument.addEventListener('keydown', e => this.confirmKey(e, confirm));
    }
    this.game = el('section', { class: 'game', hidden: true },
      el('header', { class: 'hud' }, this.turnEl, ...(this.chooserEl ? [this.chooserEl] : []), this.timerEl, el('button', { class: 'leave', text: mode.leaveLabel, click: () => this.h.onLeave() })),
      this.boardWrap,
      el('aside', { class: 'side' }, el('h2', { text: 'Gracze' }), this.playersEl, this.noteEl,
        el('p', { class: 'keys', text: h.onConfirm ? 'Sterowanie: strzałki lub WASD, Enter — zatwierdź' : 'Sterowanie: strzałki lub WASD' })),
      below);
    root.replaceChildren(this.screen, this.game, this.overlayEl);
    // Plansza dopasowuje się do swojego obszaru: zmienia się on przy obrocie/zmianie okna, ale też gdy
    // pojawiają się/znikają przyciski, komunikat czy wiersze graczy. Bez ResizeObserver: zdarzenia okna
    // plus dopasowanie przy każdym stanie gry (playing()).
    const refit = (): void => this.fit();
    if (typeof ResizeObserver === 'function') {
      this.observer = new ResizeObserver(refit);
      this.observer.observe(this.boardWrap);
    } else {
      window.addEventListener('resize', refit);
      window.addEventListener('orientationchange', refit);
    }
  }

  /** Komunikat na cały ekran, np. „Budzę serwer…”, z opcjonalnym przyciskiem. */
  message(text: string, opts: { busy?: boolean; action?: { label: string; run(): void } } = {}): void {
    this.show(el('div', { class: 'card' },
      el('p', { class: opts.busy ? 'msg busy' : 'msg', text }),
      ...(opts.action ? [el('button', { text: opts.action.label, click: opts.action.run })] : [])));
  }

  /** Ekran startowy: pseudonim → „Stwórz pokój” / „Dołącz kodem”. */
  start(notice?: string): void {
    const nick = el('input', { id: 'nick', maxlength: String(INPUT_LIMITS.nickMax), autocomplete: 'nickname', placeholder: 'Pseudonim' }) as HTMLInputElement;
    const code = el('input', { id: 'code', maxlength: String(INPUT_LIMITS.codeLength), autocapitalize: 'characters', placeholder: 'Kod pokoju' }) as HTMLInputElement;
    this.show(el('div', { class: 'card' },
      el('h1', { text: 'Snake' }),
      ...(notice ? [el('p', { class: 'notice', text: notice })] : []),
      el('label', { for: 'nick', text: 'Pseudonim' }), nick,
      el('button', { class: 'primary', text: 'Stwórz pokój', click: () => this.h.onCreate(nick.value) }),
      el('label', { for: 'code', text: 'Kod pokoju' }), code,
      el('button', { text: 'Dołącz kodem', click: () => this.h.onJoin(code.value, nick.value) })));
    nick.focus();
  }

  /** Ekran dołączania do znanego kodu (link ?room=). */
  join(code: string, notice?: string): void {
    const nick = el('input', { id: 'nick', maxlength: String(INPUT_LIMITS.nickMax), autocomplete: 'nickname', placeholder: 'Pseudonim' }) as HTMLInputElement;
    const submit = (): void => this.h.onJoin(code, nick.value);
    nick.addEventListener('keydown', e => { if ((e as KeyboardEvent).key === 'Enter') submit(); });
    this.show(el('div', { class: 'card' },
      el('h1', { text: `Pokój ${code}` }),
      ...(notice ? [el('p', { class: 'notice', text: notice })] : []),
      el('label', { for: 'nick', text: 'Pseudonim' }), nick,
      el('button', { class: 'primary', text: 'Dołącz', click: submit })));
    nick.focus();
  }

  /** Pasek „Łączę ponownie…” nad bieżącym ekranem; null chowa. */
  overlay(text: string | null): void {
    this.overlayEl.hidden = text === null;
    this.overlayEl.textContent = text ?? '';
  }

  /** Ekran pokoju zależny od fazy: lobby / gra / koniec. */
  room(view: View, now: number): void {
    this.lastView = view;
    const { snap } = view;
    if (snap.phase === 'lobby') this.lobby(view);
    else if (snap.phase === 'over') this.over(view);
    else this.playing(view, now);
  }

  /** Klatka planszy i licznika (wołana z requestAnimationFrame). */
  frame(view: View, now: number): void {
    if (!this.inGame) return;
    const game = view.snap.game;
    if (view.snap.phase === 'countdown') {
      const s = secondsLeft(view.deadlineAt, now);
      this.countdownEl.hidden = s === 0;
      if (this.countdownEl.textContent !== String(s)) {
        this.countdownEl.textContent = String(s);
        // każda cyfra „wskakuje” od nowa (animacja CSS restartowana przez reflow)
        this.countdownEl.classList.remove('pop');
        void this.countdownEl.offsetWidth;
        this.countdownEl.classList.add('pop');
      }
      this.timerEl.classList.add('idle');
      this.secEl.textContent = '';
    } else {
      this.countdownEl.hidden = true;
      // termin obejmuje też animację; licznik pokazuje najwyżej pełny limit tury
      const ms = view.deadlineAt === null ? 0 : Math.min(Math.max(0, view.deadlineAt - now), this.cfg.turnMs);
      const s = Math.ceil(ms / UI.msPerSecond);
      this.timerEl.classList.toggle('idle', !game);
      this.timerEl.classList.toggle('low', s <= UI.timerLowSec);
      this.secEl.textContent = game ? `${s} s` : '';
      this.ringEl.setAttribute('stroke-dashoffset', String(this.ringLength * (1 - ms / this.cfg.turnMs)));
    }
    if (this.ctx) this.renderer.draw(this.ctx, view, now);
  }

  private show(content: HTMLElement): void {
    this.inGame = false;
    this.game.hidden = true;
    this.screen.hidden = false;
    this.screen.replaceChildren(content);
  }

  /** Enter/Spacja = „Zatwierdź”, tylko gdy przycisk jest widoczny; przytrzymany klawisz nic nie robi. */
  private confirmKey(e: KeyboardEvent, confirm: () => void): void {
    if ((e.key !== 'Enter' && e.key !== ' ') || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target;
    // inne przyciski i pola tekstowe obsługują Enter/Spację same
    if (t instanceof HTMLElement && t !== this.confirmEl && (t.closest('button') || t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    if (!this.inGame || !this.confirmEl || this.confirmEl.hidden) return;
    e.preventDefault();
    if (!e.repeat) confirm();
  }

  private fit(): void {
    if (this.inGame) fitCanvas(this.canvas, this.boardWrap, this.cfg);
  }

  private lobby(view: View): void {
    const { snap } = view;
    const isHost = snap.hostId === snap.you;
    const connected = snap.members.filter(m => m.connected).length;
    const copied = Date.now() < this.copiedUntil;
    const copy = el('button', { text: copied ? 'Skopiowano' : 'Kopiuj link', click: () => this.copyLink(snap.code) });
    this.show(el('div', { class: 'card' },
      el('h1', { text: 'Pokój' }),
      el('p', { class: 'code', text: snap.code }),
      copy,
      this.memberList(snap.members, snap.you),
      isHost
        ? el('button', { class: 'primary', text: 'Start', disabled: connected < UI.minPlayersToStart, click: () => this.h.onStart() })
        : el('p', { class: 'hint', text: 'Gospodarz rozpocznie grę' }),
      el('button', { text: 'Wyjdź', click: () => this.h.onLeave() })));
  }

  private memberList(members: PublicMember[], you: string): HTMLElement {
    return el('ul', { class: 'members' }, ...members.map(m => el('li', {},
      swatch(m), nickEl(m.nick),
      ...(m.id === you ? [el('span', { class: 'tag', text: '(ty)' })] : []),
      ...(!m.connected ? [el('span', { class: 'tag off', text: 'rozłączony' })] : []))));
  }

  private async copyLink(code: string): Promise<void> {
    const link = this.h.linkFor(code);
    try { await navigator.clipboard.writeText(link); } catch { window.prompt('Link do pokoju', link); return; }
    this.copiedUntil = Date.now() + UI.copiedFeedbackMs;
    if (this.copiedTimer) clearTimeout(this.copiedTimer);
    this.copiedTimer = setTimeout(() => { if (this.lastView?.snap.phase === 'lobby') this.lobby(this.lastView); }, UI.copiedFeedbackMs);
    if (this.lastView?.snap.phase === 'lobby') this.lobby(this.lastView);
  }

  private playing(view: View, now: number): void {
    const { snap } = view;
    const game = snap.game;
    if (!game) return;
    const entering = !this.inGame;
    if (entering) {
      this.inGame = true;
      this.screen.hidden = true;
      this.screen.replaceChildren();
      this.game.hidden = false;
    }
    this.turnEl.replaceChildren('Tura ', el('b', { text: String(Math.min(game.turn + 1, game.maxTurns)) }), `/${game.maxTurns}`);
    const byId = new Map(snap.members.map(m => [m.id, m]));
    const chosen = new Set(game.chosen);
    const labels = headLabels(game.snakes.map(s => ({ id: s.id, nick: byId.get(s.id)?.nick ?? '?' })));
    this.playersEl.replaceChildren(...game.snakes.map(s => {
      const m = byId.get(s.id);
      const [state, cls] = !m?.connected ? ['rozłączony', 'off'] : !s.alive ? ['czeka na odrodzenie', 'dead']
        : chosen.has(s.id) ? ['wybrał', 'done'] : ['myśli', 'wait'];
      const nick = nickEl(m?.nick ?? '?');
      if (s.id === snap.you) nick.append(' ', el('small', { text: this.confirmEl ? '(wybiera)' : '(ty)' }));
      const li = el('li', { class: s.id === snap.you ? 'me' : '' },
        swatch(m, labels[s.id]), nick,
        el('span', { class: 'len', text: String(s.length) }),
        el('span', { class: `state ${cls}`, text: state }));
      li.style.setProperty('--c', colorOf(view, s.id));
      return li;
    }));

    const mine = game.snakes.find(s => s.id === snap.you);
    let note: string | null = null;
    // gra lokalna: snap.you jest pusty, gdy nikt nie wybiera (odliczanie, animacja) — to nie widz
    if (!mine) note = this.confirmEl ? null : 'Oglądasz — dołączysz w następnej partii';
    else if (!mine.alive) {
      const n = Math.max(1, (mine.respawnTurn ?? game.turn + 1) - game.turn);
      note = `Odrodzenie za ${n} ${turnsWord(n)}`;
    }
    this.noteEl.hidden = note === null;
    this.noteEl.textContent = note ?? '';
    this.controls.hidden = note !== null || !mine;
    if (this.confirmEl) this.confirmEl.hidden = this.controls.hidden;
    if (this.chooserEl) {
      const nick = mine ? byId.get(mine.id)?.nick ?? '?' : '';
      this.chooserEl.hidden = this.controls.hidden;
      this.chooserEl.textContent = this.controls.hidden ? '' : `Wybiera: ${nick}`;
      if (mine) this.chooserEl.style.setProperty('--c', colorOf(view, mine.id));
    }
    // podświetlony przycisk = kierunek, który zostanie wykonany (przeciwny pokazany jako „prosto”)
    const picked = mine && game.myChoice !== null ? shownChoice(game.myChoice, mine.dir) : null;
    for (const b of this.controls.querySelectorAll<HTMLElement>('[data-dir]')) b.classList.toggle('on', b.dataset.dir === picked);
    // dopiero po wypełnieniu HUD, listy graczy, komunikatu i przycisków obszar planszy ma ostateczny rozmiar
    if (entering || !this.observer) this.fit();
    this.frame(view, now);
  }

  private over(view: View): void {
    const { snap } = view;
    const results = [...(snap.game?.results ?? [])].sort((a, b) => b.length - a.length);
    const byId = new Map(snap.members.map(m => [m.id, m]));
    const isHost = snap.hostId === snap.you;
    const connected = snap.members.filter(m => m.connected).length;
    const rows = results.map((r, i) => {
      const m = byId.get(r.snakeId);
      return el('tr', { class: r.winner ? 'winner' : '' },
        el('td', { text: `${i + 1}.` }),
        el('td', { class: 'who' }, swatch(m), nickEl(m?.nick ?? '?'),
          ...(r.winner ? [el('span', { class: 'tag win', text: 'zwycięzca' })] : [])),
        el('td', { text: String(r.length) }),
        el('td', { text: String(r.apples) }),
        el('td', { text: String(r.deaths) }));
    });
    this.show(el('div', { class: 'card' },
      el('h1', { text: 'Koniec gry' }),
      el('table', { class: 'results' },
        el('thead', {}, el('tr', {},
          el('th', { text: '#' }), el('th', { text: 'Gracz' }), el('th', { text: 'Długość' }),
          el('th', { text: 'Jabłka' }), el('th', { text: 'Śmierci' }))),
        el('tbody', {}, ...rows)),
      ...(this.mode.overActions
        ? this.mode.overActions.map((a, i) => el('button', { class: i === 0 && 'primary', text: a.label, click: () => a.run() }))
        : [
          ...(isHost ? [el('button', { class: 'primary', text: 'Rewanż', disabled: connected < UI.minPlayersToStart, click: () => this.h.onStart() })] : []),
          el('button', { text: 'Wyjdź', click: () => this.h.onLeave() })])));
  }
}

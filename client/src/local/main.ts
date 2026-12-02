import '../style.css';
import { createRng, DEFAULT_CONFIG } from '@snake/shared';
import type { Dir, GameConfig } from '@snake/shared';
import { UI } from '../config';
import { bindInput } from '../input';
import { applySnapshot, type View } from '../store';
import { Ui } from '../ui';
import { PausableClock } from './clock';
import { LocalGame } from './game';
import { confirmQuit, Curtain, localStart } from './screens';

// Build testowy (SNAKE_LOCAL_TEST=1, tylko e2e) gra krótką partię; plik dla graczy zawsze z DEFAULT_CONFIG.
const TEST_MAX_TURNS = 3;
const cfg: GameConfig = import.meta.env.SNAKE_LOCAL_TEST === '1' ? { ...DEFAULT_CONFIG, maxTurns: TEST_MAX_TURNS } : DEFAULT_CONFIG;

const startEl = document.getElementById('start')!;
const app = document.getElementById('app')!;
const body = document.body;

let nicks: string[] = [];
let game: LocalGame | null = null;
let view: View | null = null;

// Ui i Curtain wpinają nasłuch klawiszy na stałe → po jednym egzemplarzu na cały czas życia strony.
const ui = new Ui(app, {
  onCreate() {}, onJoin() {}, onRetry() {}, onStart() {}, linkFor: () => '',
  onLeave: () => confirmQuit(body, showStart),
  onConfirm,
}, cfg, {
  timer: false,
  leaveLabel: 'Zakończ partię',
  overActions: [
    { label: 'Zagraj jeszcze raz', run: () => play(nicks) },
    { label: 'Nowa gra', run: showStart },
  ],
});
const curtain = new Curtain(body, onReveal, () => confirmQuit(body, showStart));
bindInput({ onDir, root: body, buttons: ui.controls });

/** Otwarte „Zakończyć partię?” wstrzymuje grę: bez przejść etapów i bez wyborów pod nakładką. */
const paused = (): boolean => confirmQuit.isOpen(body);
/** Czas gry i planszy: stoi, gdy gra jest wstrzymana (odliczanie i animacja po „Nie” biegną dalej, nie przeskakują). */
const clock = new PausableClock(() => performance.now());

function seed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0]!;
}

function play(players: string[]): void {
  nicks = players;
  game = new LocalGame(players, { cfg, rng: createRng(seed()), now: () => clock.now(),
    lockMs: UI.curtainLockMs, resultMs: UI.localResultMs });
  view = null;
  startEl.hidden = true;
  app.hidden = false;
  sync();
}

function showStart(): void {
  game = null;
  view = null;
  hideCurtain();
  app.hidden = true;
  startEl.hidden = false;
  localStart(startEl, play);
}

/** Widok zgodny z etapem gry: plansza/wyniki przez Ui, zasłona przy etapie `curtain`. */
function sync(): void {
  if (!game) return;
  const now = clock.now();
  view = applySnapshot(view, game.snapshot(), now);
  ui.room(view, now);
  const st = game.stage;
  const g = view.snap.game;
  if (st.t !== 'curtain' || !g) return hideCurtain();
  const m = view.snap.members.find(x => x.id === st.player);
  curtain.show(g.turn + 1, g.maxTurns, m?.nick ?? '?', UI.colors[(m?.color ?? 0) % UI.colors.length]!);
  app.inert = true;   // pod zasłoną fokus nie dochodzi do przycisków planszy
}

function hideCurtain(): void {
  const wasVisible = curtain.visible;
  curtain.hide();
  app.inert = false;
  // przycisk „Pokaż planszę” znika — fokus wraca na stronę, żeby Enter trafiał do „Zatwierdź”
  if (wasVisible && document.activeElement instanceof HTMLElement) document.activeElement.blur();
}

function onReveal(): void {
  if (game && !paused() && game.reveal()) sync();
}

function onDir(dir: Dir): void {
  if (game && !paused() && game.choose(dir)) sync();
}

function onConfirm(): void {
  if (game && !paused() && game.confirm()) sync();
}

function loop(): void {
  clock.setPaused(paused());
  if (game && !paused() && game.tick()) sync();
  if (view && ui.inGame) ui.frame(view, clock.now());
  requestAnimationFrame(loop);
}

showStart();
requestAnimationFrame(loop);

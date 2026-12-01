import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createRng, DEFAULT_CONFIG, type GameConfig } from '@snake/shared';
import { LocalGame } from '../src/local/game';
import { confirmQuit, Curtain, localStart, resolveNicks } from '../src/local/screens';
import { applySnapshot } from '../src/store';
import { Ui, type UiHandlers, type UiMode } from '../src/ui';

const LOCK = 400;
const RESULT = 1000;
let t = 0;
let root: HTMLElement;

beforeEach(() => {
  t = 0;
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  document.body.innerHTML = '<div id="app"></div>';
  root = document.getElementById('app')!;
});
afterEach(() => { vi.restoreAllMocks(); });

function handlers(extra: Partial<UiHandlers> = {}): UiHandlers {
  return { onCreate() {}, onJoin() {}, onRetry() {}, onStart() {}, onLeave() {}, linkFor: c => c, ...extra };
}
function game(cfg: GameConfig = DEFAULT_CONFIG): LocalGame {
  return new LocalGame(['Ola', 'Kuba'], { cfg, rng: createRng(1), now: () => t, lockMs: LOCK, resultMs: RESULT });
}
function choosing(g: LocalGame): LocalGame {
  t += DEFAULT_CONFIG.countdownMs;
  g.tick();
  t += LOCK;
  g.reveal();
  return g;
}
const view = (g: LocalGame) => applySnapshot(null, g.snapshot(), t);
const LOCAL: UiMode = { timer: false, leaveLabel: 'Zakończ partię' };
const byText = (text: string) => [...document.querySelectorAll('button')].find(b => b.textContent === text);
const key = (k: string, init: KeyboardEventInit = {}) => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init }));

it('resolveNicks fills defaults and dedupes', () => expect(resolveNicks(['', '  ', 'Ania'])).toEqual(['Gracz 1', 'Gracz 2', 'Ania']));
it('resolveNicks dedupes same names', () => expect(new Set(resolveNicks(['Ola', 'Ola'])).size).toBe(2));

it('curtain shows turn and nick via textContent', () => {
  const c = new Curtain(root, () => {});
  c.show(37, 100, '<b>x</b>', '#0ff');
  expect(c.visible).toBe(true);
  expect(root.textContent).toContain('Tura 37/100');
  expect(root.textContent).toContain('Kolej:');
  expect(root.textContent).toContain('<b>x</b>');
  expect(root.querySelector('b')).toBeNull();
  c.hide();
  expect(c.visible).toBe(false);
});

it('curtain button calls onReveal', () => {
  const fn = vi.fn();
  const c = new Curtain(root, fn);
  c.show(1, 100, 'Ola', '#0ff');
  byText('Pokaż planszę')!.click();
  expect(fn).toHaveBeenCalledTimes(1);
});

it('curtain reacts to Enter/Space presses, not held keys, and swallows them', () => {
  const fn = vi.fn();
  const behind = vi.fn();
  document.addEventListener('keydown', behind);
  const c = new Curtain(root, fn);
  c.show(1, 100, 'Ola', '#0ff');
  key('Enter');
  key(' ');
  key('Enter', { repeat: true });
  expect(fn).toHaveBeenCalledTimes(2);
  expect(behind).not.toHaveBeenCalled();
  c.hide();
  key('Enter');
  expect(fn).toHaveBeenCalledTimes(2);
  expect(behind).toHaveBeenCalledTimes(1);
  document.removeEventListener('keydown', behind);
});

it('local mode hides timer and shows confirm', () => {
  const onConfirm = vi.fn();
  const ui = new Ui(root, handlers({ onConfirm }), DEFAULT_CONFIG, LOCAL);
  const g = choosing(game());
  ui.room(view(g), t);
  expect(root.querySelector<HTMLElement>('.timer')!.hidden).toBe(true);
  const confirm = byText('Zatwierdź')!;
  expect(confirm.closest('[hidden]')).toBeNull();
  expect(root.querySelector('.hud')!.textContent).toContain('Zakończ partię');
  expect(root.querySelector('.players')!.textContent).toContain('(wybiera)');
  expect(root.querySelector('.players')!.textContent).not.toContain('(ty)');
  confirm.click();
  key('Enter');
  key(' ');
  key('Enter', { repeat: true });
  expect(onConfirm).toHaveBeenCalledTimes(3);
});

it('local mode: HUD names the player who is choosing (text only)', () => {
  const ui = new Ui(root, handlers({ onConfirm() {} }), DEFAULT_CONFIG, LOCAL);
  const g = new LocalGame(['<i>Ola</i>', 'Kuba'], { cfg: DEFAULT_CONFIG, rng: createRng(1), now: () => t, lockMs: LOCK, resultMs: RESULT });
  ui.room(view(g), t);   // countdown: nobody chooses
  const chooser = root.querySelector<HTMLElement>('.hud .chooser')!;
  expect(chooser.hidden).toBe(true);
  choosing(g);
  ui.room(view(g), t);
  expect(chooser.hidden).toBe(false);
  expect(chooser.textContent).toBe('Wybiera: <i>Ola</i>');
  expect(chooser.querySelector('i')).toBeNull();
});

it('online mode has no chooser label', () => {
  new Ui(root, handlers(), DEFAULT_CONFIG);
  expect(root.querySelector('.hud .chooser')).toBeNull();
});

it('curtain has Zakończ partię calling onQuit; Enter on it or in a dialog does not reveal', () => {
  const onReveal = vi.fn();
  const onQuit = vi.fn();
  const c = new Curtain(root, onReveal, onQuit);
  c.show(1, 100, 'Ola', '#0ff');
  const quit = byText('Zakończ partię')!;
  expect(quit.closest('.curtain')).not.toBeNull();
  quit.click();
  expect(onQuit).toHaveBeenCalledTimes(1);
  quit.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
  confirmQuit(document.body, () => {});
  byText('Nie')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
  expect(onReveal).not.toHaveBeenCalled();
  byText('Nie')!.click();
  key('Enter');
  expect(onReveal).toHaveBeenCalledTimes(1);
});

it('local mode: no spectator note and no buttons when nobody is choosing', () => {
  const onConfirm = vi.fn();
  const ui = new Ui(root, handlers({ onConfirm }), DEFAULT_CONFIG, LOCAL);
  const g = game();
  ui.room(view(g), t);   // countdown: you = ''
  expect(root.querySelector<HTMLElement>('.note')!.hidden).toBe(true);
  expect(ui.controls.closest('[hidden]')).not.toBeNull();
  expect(byText('Zatwierdź')!.closest('[hidden]')).not.toBeNull();
  key('Enter');
  expect(onConfirm).not.toHaveBeenCalled();
});

it('online mode unchanged', () => {
  new Ui(root, handlers(), DEFAULT_CONFIG);
  expect(root.querySelector<HTMLElement>('.timer')!.hidden).toBe(false);
  expect(root.querySelector('.hud .leave')!.textContent).toBe('Wyjdź');
  expect(byText('Zatwierdź')).toBeUndefined();
});

it('confirmQuit runs onYes only after Tak', () => {
  const onYes = vi.fn();
  confirmQuit(root, onYes);
  expect(root.textContent).toContain('Zakończyć partię?');
  byText('Nie')!.click();
  expect(onYes).not.toHaveBeenCalled();
  expect(byText('Tak')).toBeUndefined();
  confirmQuit(root, onYes);
  byText('Tak')!.click();
  expect(onYes).toHaveBeenCalledTimes(1);
  expect(byText('Tak')).toBeUndefined();
});

it('confirmQuit does not stack a second dialog and reports whether one is open', () => {
  expect(confirmQuit.isOpen(root)).toBe(false);
  confirmQuit(root, () => {});
  confirmQuit(root, () => {});
  expect(root.querySelectorAll('.modal')).toHaveLength(1);
  expect(confirmQuit.isOpen(root)).toBe(true);
  byText('Nie')!.click();
  expect(confirmQuit.isOpen(root)).toBe(false);
});

it('confirmQuit: Escape closes it like Nie, and only while open', () => {
  const onYes = vi.fn();
  const behind = vi.fn();
  document.addEventListener('keydown', behind);
  confirmQuit(root, onYes);
  key('Escape');
  expect(root.querySelector('.modal')).toBeNull();
  expect(onYes).not.toHaveBeenCalled();
  expect(behind).not.toHaveBeenCalled();
  key('Escape');
  expect(behind).toHaveBeenCalledTimes(1);
  document.removeEventListener('keydown', behind);
});

it('over screen shows local actions', () => {
  const again = vi.fn();
  const fresh = vi.fn();
  const ui = new Ui(root, handlers(), DEFAULT_CONFIG,
    { ...LOCAL, overActions: [{ label: 'Zagraj jeszcze raz', run: again }, { label: 'Nowa gra', run: fresh }] });
  const g = choosing(game({ ...DEFAULT_CONFIG, maxTurns: 1 }));
  g.confirm();
  t += LOCK;
  g.reveal();
  g.confirm();
  t += RESULT;
  g.tick();
  expect(g.stage.t).toBe('over');
  ui.room(view(g), t);
  expect(root.textContent).toContain('Koniec gry');
  expect(byText('Rewanż')).toBeUndefined();
  expect(byText('Wyjdź')).toBeUndefined();
  byText('Zagraj jeszcze raz')!.click();
  byText('Nowa gra')!.click();
  expect(again).toHaveBeenCalledTimes(1);
  expect(fresh).toHaveBeenCalledTimes(1);
});

it('localStart: 2 players by default, 3 on demand, Graj and Enter submit resolved nicks', () => {
  const onPlay = vi.fn();
  localStart(root, onPlay);
  const inputs = () => [...root.querySelectorAll<HTMLInputElement>('input')].filter(i => !i.closest('[hidden]'));
  expect(inputs()).toHaveLength(2);
  inputs()[1]!.value = 'Ania';
  byText('Graj')!.click();
  expect(onPlay).toHaveBeenLastCalledWith(['Gracz 1', 'Ania']);
  byText('3')!.click();
  expect(inputs()).toHaveLength(3);
  inputs()[2]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  expect(onPlay).toHaveBeenLastCalledWith(['Gracz 1', 'Ania', 'Gracz 3']);
});

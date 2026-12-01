import { dedupeNick, INPUT_LIMITS, sanitizeNick } from '@snake/shared';
import { el } from '../ui';

const MIN_PLAYERS = 2;
const MAX_PLAYERS = 3;

function isConfirmKey(e: KeyboardEvent): boolean {
  return (e.key === 'Enter' || e.key === ' ') && !e.ctrlKey && !e.metaKey && !e.altKey;
}

/** Puste/nieprawidłowe pseudonimy → „Gracz N” (N = miejsce w kolejności); powtórzenia rozróżnione przez dedupeNick. */
export function resolveNicks(raw: string[]): string[] {
  const out: string[] = [];
  raw.forEach((r, i) => out.push(dedupeNick(sanitizeNick(r) ?? `Gracz ${i + 1}`, out)));
  return out;
}

/** Ekran startu gry lokalnej: liczba graczy (2/3), pseudonimy, „Graj” (lub Enter w polu). Zastępuje zawartość `root`. */
export function localStart(root: HTMLElement, onPlay: (nicks: string[]) => void): void {
  let count = MIN_PLAYERS;
  const inputs = Array.from({ length: MAX_PLAYERS }, (_, i) => el('input', {
    id: `nick${i + 1}`, maxlength: String(INPUT_LIMITS.nickMax), autocomplete: 'off', placeholder: `Gracz ${i + 1}`,
    'aria-label': `Pseudonim gracza ${i + 1}`,
  }) as HTMLInputElement);
  const play = (): void => onPlay(resolveNicks(inputs.slice(0, count).map(i => i.value)));
  const counts = Array.from({ length: MAX_PLAYERS - MIN_PLAYERS + 1 }, (_, k) => MIN_PLAYERS + k);
  const countBtns = counts.map(n => el('button', { class: 'count', text: String(n), click: () => setCount(n) }));
  const setCount = (n: number): void => {
    count = n;
    countBtns.forEach((b, k) => b.setAttribute('aria-pressed', String(counts[k] === n)));
    inputs.forEach((input, i) => { input.hidden = i >= n; });
  };
  for (const input of inputs) input.addEventListener('keydown', e => { if ((e as KeyboardEvent).key === 'Enter') play(); });
  setCount(MIN_PLAYERS);
  root.replaceChildren(el('div', { class: 'card local-start' },
    el('h1', { text: 'Snake' }),
    el('label', { text: 'Liczba graczy' }),
    el('div', { class: 'counts', role: 'group', 'aria-label': 'Liczba graczy' }, ...countBtns),
    el('label', { for: 'nick1', text: 'Pseudonimy' }),
    ...inputs,
    el('button', { class: 'primary', text: 'Graj', click: play })));
  inputs[0]!.focus();
}

/**
 * Zasłona między graczami: zakrywa cały ekran gry. Przycisk „Pokaż planszę” albo Enter/Spacja (bez przytrzymania)
 * wołają onReveal — o tym, czy zasłonę wolno już zdjąć (blokada), decyduje wołający. „Zakończ partię” (onQuit)
 * pozwala wyjść bez odsłaniania planszy.
 */
export class Curtain {
  private readonly el: HTMLElement;
  private readonly turnEl: HTMLElement;
  private readonly nickEl: HTMLElement;
  private readonly button: HTMLElement;

  constructor(private readonly root: HTMLElement, private readonly onReveal: () => void, onQuit?: () => void) {
    this.turnEl = el('p', { class: 'curtain-turn' });
    this.nickEl = el('span', { class: 'nick' });
    this.button = el('button', { class: 'primary', text: 'Pokaż planszę', click: () => this.onReveal() });
    this.el = el('div', { class: 'curtain', role: 'dialog', 'aria-modal': 'true', hidden: true },
      el('div', { class: 'curtain-box' },
        this.turnEl,
        el('p', { class: 'curtain-who' }, el('span', { class: 'curtain-label', text: 'Kolej:' }), el('span', { class: 'swatch' }), this.nickEl),
        this.button,
        ...(onQuit ? [el('button', { class: 'curtain-quit', text: 'Zakończ partię', click: () => onQuit() })] : [])));
    // faza przechwytywania na oknie: klawisz nie dociera do sterowania ani do „Zatwierdź” pod zasłoną
    root.ownerDocument.defaultView?.addEventListener('keydown', this.onKey, true);
  }

  get visible(): boolean { return !this.el.hidden && this.el.isConnected; }

  show(turn: number, maxTurns: number, nick: string, color: string): void {
    if (!this.el.isConnected) this.root.append(this.el);
    this.turnEl.textContent = `Tura ${turn}/${maxTurns}`;
    this.nickEl.textContent = nick;
    this.nickEl.title = nick;
    this.el.style.setProperty('--c', color);
    this.el.hidden = false;
    this.button.focus();
  }

  hide(): void {
    this.el.hidden = true;
  }

  private readonly onKey = (e: KeyboardEvent): void => {
    if (!this.visible || !isConfirmKey(e)) return;
    // inne przyciski (np. „Zakończ partię”, „Nie” w nakładce nad zasłoną) obsługują Enter/Spację same
    const t = e.target;
    if (t instanceof Element && t !== this.button && t.closest('button')) return;
    e.preventDefault();             // bez natywnego „kliknięcia” przycisku z fokusem
    e.stopImmediatePropagation();
    if (!e.repeat) this.onReveal();
  };
}

const QUIT_DIALOG = ':scope > .modal.quit';

/**
 * Nakładka „Zakończyć partię?”: „Tak” zamyka ją i woła onYes, „Nie” albo Escape tylko zamyka.
 * Gdy nakładka jest już otwarta, drugie wywołanie tylko przenosi na nią fokus (bez drugiej warstwy).
 */
export function confirmQuit(root: HTMLElement, onYes: () => void): void {
  const open = root.querySelector<HTMLElement>(QUIT_DIALOG);
  if (open) { open.querySelector<HTMLElement>('button:last-child')?.focus(); return; }
  const win = root.ownerDocument.defaultView;
  const close = (): void => { dialog.remove(); win?.removeEventListener('keydown', onKey, true); };
  const onKey = (e: KeyboardEvent): void => {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    close();
  };
  const no = el('button', { text: 'Nie', click: close });
  const dialog = el('div', { class: 'modal quit', role: 'alertdialog', 'aria-modal': 'true', 'aria-labelledby': 'quit-q' },
    el('div', { class: 'card' },
      el('p', { id: 'quit-q', class: 'msg', text: 'Zakończyć partię?' }),
      el('div', { class: 'row' },
        el('button', { class: 'danger', text: 'Tak', click: () => { close(); onYes(); } }),
        no)));
  win?.addEventListener('keydown', onKey, true);
  root.append(dialog);
  no.focus();
}

/** Czy nakładka „Zakończyć partię?” jest otwarta w `root`. */
confirmQuit.isOpen = (root: HTMLElement): boolean => root.querySelector(QUIT_DIALOG) !== null;

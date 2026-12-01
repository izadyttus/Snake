import { afterEach, expect, it, vi } from 'vitest';
import { DEFAULT_CONFIG } from '@snake/shared';
import type { ServerMsg } from '@snake/shared';
import { Ui } from '../src/ui';

type Snap = Extract<ServerMsg, { t: 'snapshot' }>;
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

function snap(alive: boolean, turn: number): Snap {
  return {
    t: 'snapshot', code: 'ABCD', you: 'p1', hostId: 'p1', phase: 'playing',
    members: [{ id: 'p1', nick: 'Ola', color: 0, connected: true, inGame: true }, { id: 'p2', nick: 'Kuba', color: 1, connected: true, inGame: true }],
    game: {
      gameId: 'g1', turn, maxTurns: 100, remainingMs: 10_000, apples: [], chosen: [], myChoice: null, events: [], results: null,
      snakes: [
        { id: 'p1', body: alive ? [{ x: 3, y: 4 }, { x: 2, y: 4 }, { x: 1, y: 4 }] : [], dir: 'right', alive, respawnTurn: alive ? null : turn + 2, pendingLength: 0, apples: 0, deaths: alive ? 0 : 1, length: 3 },
        { id: 'p2', body: [{ x: 11, y: 10 }, { x: 12, y: 10 }, { x: 13, y: 10 }], dir: 'left', alive: true, respawnTurn: null, pendingLength: 0, apples: 0, deaths: 0, length: 3 },
      ],
    },
  };
}

it('board is fitted after the game layout is filled, and refitted when the layout changes', () => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  let onResize: (() => void) | null = null;
  let observed: Element | null = null;
  vi.stubGlobal('ResizeObserver', class { constructor(cb: () => void) { onResize = cb; } observe(e: Element) { observed = e; } disconnect() {} });
  document.body.innerHTML = '<div id="app"></div>';
  const ui = new Ui(document.getElementById('app')!, { onCreate() {}, onJoin() {}, onRetry() {}, onStart() {}, onLeave() {}, linkFor: c => c }, DEFAULT_CONFIG);
  const wrap = document.querySelector<HTMLElement>('.board-wrap')!;
  expect(observed).toBe(wrap);
  // the board area is taller when the direction buttons are hidden
  Object.defineProperty(wrap, 'clientWidth', { configurable: true, get: () => 1000 });
  Object.defineProperty(wrap, 'clientHeight', { configurable: true, get: () => (ui.controls.hidden ? 450 : 300) });
  const canvas = document.querySelector<HTMLCanvasElement>('canvas')!;

  ui.room({ snap: snap(false, 5), deadlineAt: null, animate: false, from: null }, 0);   // dead on entry: no buttons
  expect(canvas.style.height).toBe('450px');

  ui.room({ snap: snap(true, 7), deadlineAt: null, animate: false, from: null }, 0);    // respawned: buttons back
  onResize!();
  expect(canvas.style.height).toBe('300px');
});

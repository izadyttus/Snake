import type { Dir } from '@snake/shared';

const KEYS: Record<string, Dir> = {
  arrowup: 'up', arrowdown: 'down', arrowleft: 'left', arrowright: 'right',
  w: 'up', s: 'down', a: 'left', d: 'right',
};

function isTextField(t: EventTarget | null): boolean {
  return t instanceof HTMLElement && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
}

/** Strzałki + WASD na `root`, przyciski z `data-dir` w `buttons` (pointerdown). Zwraca funkcję odpinającą. */
export function bindInput(o: { onDir(d: Dir): void; root: HTMLElement; buttons: HTMLElement }): () => void {
  const onKey = (e: KeyboardEvent): void => {
    if (isTextField(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
    const dir = KEYS[e.key.toLowerCase()];
    if (!dir) return;
    e.preventDefault();
    if (e.repeat) return;
    o.onDir(dir);
  };
  const onPointer = (e: PointerEvent): void => {
    const btn = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-dir]') : null;
    const dir = btn?.dataset.dir as Dir | undefined;
    if (!dir || !(dir in { up: 1, down: 1, left: 1, right: 1 })) return;
    e.preventDefault();
    o.onDir(dir);
  };
  o.root.addEventListener('keydown', onKey);
  o.buttons.addEventListener('pointerdown', onPointer);
  return () => {
    o.root.removeEventListener('keydown', onKey);
    o.buttons.removeEventListener('pointerdown', onPointer);
  };
}

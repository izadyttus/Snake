import { expect, it } from 'vitest';
import type { Dir } from '@snake/shared';
import { bindInput } from '../src/input';

it('arrows and WASD map to dirs; typing in input is not hijacked', () => {
  const dirs: Dir[] = []; document.body.innerHTML = '<input id="n"><div id="b"></div>';
  bindInput({ onDir: d => dirs.push(d), root: document.body, buttons: document.getElementById('b')! });
  ['ArrowUp','d','S','ArrowLeft'].forEach(key => document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })));
  expect(dirs).toEqual(['up','right','down','left']);
  const ev = new KeyboardEvent('keydown', { key: 'w', bubbles: true, cancelable: true }); document.getElementById('n')!.dispatchEvent(ev);
  expect(dirs).toHaveLength(4); expect(ev.defaultPrevented).toBe(false);
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', repeat: true, bubbles: true }));
  expect(dirs).toHaveLength(4);
});

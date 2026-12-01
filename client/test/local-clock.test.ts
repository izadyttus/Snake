import { expect, it } from 'vitest';
import { createRng, DEFAULT_CONFIG } from '@snake/shared';
import { PausableClock } from '../src/local/clock';
import { LocalGame } from '../src/local/game';

it('stops while paused and continues from the same moment after resume', () => {
  let src = 1000;
  const c = new PausableClock(() => src);
  expect(c.now()).toBe(1000);
  src = 1500;
  c.setPaused(true);
  src = 9000;
  expect(c.now()).toBe(1500);
  c.setPaused(true);              // repeated pause keeps the original moment
  src = 9500;
  expect(c.now()).toBe(1500);
  c.setPaused(false);
  expect(c.now()).toBe(1500);
  src = 9600;
  expect(c.now()).toBe(1600);
  c.setPaused(false);             // repeated resume changes nothing
  expect(c.now()).toBe(1600);
});

it('a paused countdown does not run out underneath the dialog', () => {
  let src = 0;
  const clock = new PausableClock(() => src);
  const g = new LocalGame(['Ola', 'Kuba'], { cfg: DEFAULT_CONFIG, rng: createRng(1), now: () => clock.now(), lockMs: 400, resultMs: 1000 });
  src = 1000;
  clock.setPaused(true);
  src = 60_000;
  expect(g.tick()).toBe(false);
  clock.setPaused(false);
  expect(g.tick()).toBe(false);
  expect(g.snapshot().game!.remainingMs).toBe(DEFAULT_CONFIG.countdownMs - 1000);
  src += DEFAULT_CONFIG.countdownMs - 1000;
  expect(g.tick()).toBe(true);
  expect(g.stage.t).toBe('curtain');
});

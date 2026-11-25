import { describe, it, expect } from 'vitest';
import { createRng } from '../src/rng';

describe('rng', () => {
  it('same seed → same sequence', () => {
    const a = createRng(42), b = createRng(42);
    expect([a.next(), a.next(), a.int(10)]).toEqual([b.next(), b.next(), b.int(10)]);
  });
  it('int stays in range', () => {
    const r = createRng(1);
    for (let i = 0; i < 1000; i++) { const v = r.int(7); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThan(7); }
  });
});

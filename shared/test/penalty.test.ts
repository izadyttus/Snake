import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../src/config';
import { lengthAfterDeath } from '../src/penalty';

describe('lengthAfterDeath', () => {
  it.each([[3, 3], [4, 3], [10, 9], [11, 9], [15, 13], [20, 18], [21, 18], [30, 27]])('length %i -> %i', (l, r) =>
    expect(lengthAfterDeath(l, DEFAULT_CONFIG)).toBe(r));
});

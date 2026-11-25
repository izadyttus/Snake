import { afterEach, expect, it, vi } from 'vitest';
import { safeStorage, tokenKey } from '../src/storage';

afterEach(() => vi.unstubAllGlobals());

it('storage falls back to memory when localStorage throws', () => {
  vi.stubGlobal('localStorage', { getItem() { throw new Error(); }, setItem() { throw new Error(); }, removeItem() { throw new Error(); } });
  safeStorage.set('k', 'v'); expect(safeStorage.get('k')).toBe('v');
  safeStorage.remove('k'); expect(safeStorage.get('k')).toBeNull();
});
it('uses localStorage when available', () => {
  safeStorage.set('a', '1'); expect(localStorage.getItem('a')).toBe('1');
  safeStorage.remove('a'); expect(safeStorage.get('a')).toBeNull();
});
it('tokenKey', () => { expect(tokenKey('ABCD')).toBe('snake.token.ABCD'); });

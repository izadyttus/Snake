import { describe, it, expect } from 'vitest';
import { normalizeCode, sanitizeNick, dedupeNick } from '../src/names';

describe('names', () => {
  it('normalizeCode', () => { expect(normalizeCode(' abcd ')).toBe('ABCD'); expect(normalizeCode('ABCO')).toBeNull(); expect(normalizeCode('ABC')).toBeNull(); });
  it('sanitizeNick', () => {
    expect(sanitizeNick('  Ola ')).toBe('Ola'); expect(sanitizeNick('   ')).toBeNull(); expect(sanitizeNick('a\u0007b')).toBe('ab');
    expect(sanitizeNick('🐍'.repeat(16))).toBe('🐍'.repeat(16)); expect(sanitizeNick('🐍'.repeat(17))).toBeNull();
    expect(sanitizeNick('<img src=x>')).toBe('<img src=x>');
  });
  it('dedupeNick', () => { expect(dedupeNick('Ola', ['Ola'])).toBe('Ola 2'); expect(dedupeNick('Ola', ['Ola', 'Ola 2'])).toBe('Ola 3'); expect(dedupeNick('Ela', ['Ola'])).toBe('Ela'); });
});

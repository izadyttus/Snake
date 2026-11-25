import { INPUT_LIMITS } from './config';

export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ';

export function normalizeCode(raw: string): string | null {
  const code = raw.trim().toUpperCase();
  if (Array.from(code).length !== INPUT_LIMITS.codeLength) return null;
  return Array.from(code).every(c => CODE_ALPHABET.includes(c)) ? code : null;
}

export function sanitizeNick(raw: string): string | null {
  const nick = raw.replace(/\p{Cc}/gu, '').trim();
  const len = Array.from(nick).length;
  return len >= 1 && len <= INPUT_LIMITS.nickMax ? nick : null;
}

export function dedupeNick(nick: string, taken: string[]): string {
  if (!taken.includes(nick)) return nick;
  for (let n = 2; ; n++) {
    const candidate = `${nick} ${n}`;
    if (!taken.includes(candidate)) return candidate;
  }
}

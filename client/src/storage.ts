const mem = new Map<string, string>();

export const safeStorage = {
  get(k: string): string | null {
    try { return localStorage.getItem(k); } catch { return mem.get(k) ?? null; }
  },
  set(k: string, v: string): void {
    try { localStorage.setItem(k, v); } catch { /* zapas w pamięci */ }
    mem.set(k, v);
  },
  remove(k: string): void {
    try { localStorage.removeItem(k); } catch { /* zapas w pamięci */ }
    mem.delete(k);
  },
};

export function tokenKey(code: string): string {
  return `snake.token.${code}`;
}

// Jedyne miejsce z liczbami sieciowymi klienta.
export const NET = {
  defaultServerUrl: 'http://localhost:8080',
  pingMs: 10_000,
  silenceMs: 25_000,
  keepAliveMs: 300_000,
  wakeBudgetMs: 90_000,
  backoffStartMs: 1_000,
  backoffMaxMs: 8_000,
  stableConnectionMs: 5_000,
  replacedCloseCode: 4001,
} as const;

import { DEFAULT_CONFIG } from '@snake/shared';
// Jedyne miejsce z liczbami klienta (sieć poniżej, interfejs w UI).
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

// Liczby interfejsu klienta (prosta plansza z Task 11).
export const UI = {
  boardAnimMs: DEFAULT_CONFIG.animMs,  // przesunięcie liniowe po rozstrzygniętej turze
  copiedFeedbackMs: 1_500,             // jak długo „Skopiowano” zastępuje „Kopiuj link”
  msPerSecond: 1_000,
  minPlayersToStart: 2,
  segmentInset: 0.08,                  // odstęp kwadratu segmentu od krawędzi pola (ułamek pola)
  appleRadius: 0.32,                   // promień jabłka (ułamek pola)
  headFont: 0.6,                       // wysokość inicjału na głowie (ułamek pola)
  arrowLength: 0.42,                   // długość strzałki wyboru od środka głowy (ułamek pola)
  arrowWidth: 0.12,                    // grubość linii strzałki (ułamek pola)
  gridLineWidth: 1,
  colors: ['#22d3ee', '#e879f9', '#a3e635'],   // wg PublicMember.color
  background: '#0b1020',
  grid: '#1c2540',
  apple: '#f87171',
  headText: '#0b1020',
  arrow: '#ffffff',
} as const;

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

// Efekty cząsteczkowe planszy.
const PARTICLES = {
  max: 300,            // limit cząsteczek naraz
  ateApple: 12,        // rozbłysk przy zjedzeniu: cząsteczki w kolorze jabłka
  ateSnake: 12,        // … i w kolorze węża
  diedPerSegment: 6,   // rozpad: na każdy segment ciała z poprzedniego stanu
  respawn: 18,         // pierścień przy odrodzeniu
  lifeMs: 700,
  lifeJitter: 0.5,     // życie losowane z [lifeMs·(1-j), lifeMs]
  speed: 4,            // pola na sekundę (maksymalnie)
  minSpeed: 0.25,      // ułamek prędkości maksymalnej
  drag: 2.5,           // wygaszanie prędkości na sekundę
  size: 0.09,          // promień (ułamek pola)
  shrink: 0.5,         // pod koniec życia promień maleje o ten ułamek
  maxDtMs: 100,        // dłuższa przerwa między klatkami (karta w tle) liczy się jak tyle
} as const;

// Liczby interfejsu klienta (oprawa neonowa, wariant A).
export const UI = {
  boardAnimMs: DEFAULT_CONFIG.animMs,  // przesunięcie po rozstrzygniętej turze (serwer nie przesyła swojej konfiguracji)
  easePower: 3,                        // ease-out: 1 - (1 - t)^easePower
  copiedFeedbackMs: 1_500,             // jak długo „Skopiowano” zastępuje „Kopiuj link”
  msPerSecond: 1_000,
  minPlayersToStart: 2,
  curtainLockMs: 400,                  // gra lokalna: zasłona nie daje się odsłonić tak długo po pojawieniu się
  // gra lokalna: po ostatnim „Zatwierdź” plansza zostaje odsłonięta na przesunięcie i pełne życie cząsteczek
  // (rozbłysk zjedzenia startuje dopiero po przesunięciu), dopiero potem zasłona
  localResultMs: DEFAULT_CONFIG.animMs + PARTICLES.lifeMs,
  // plansza — wymiary jako ułamek pola
  bodyWidth: 0.56,                     // grubość świecącego ciała
  coreWidth: 0.12,                     // jasny rdzeń wzdłuż ciała
  coreAlpha: 0.55,
  bodyAlpha: 0.9,
  headRadius: 0.42,
  headFont: 0.5,                       // wysokość inicjału na głowie
  headTextNudge: 0.03,                 // przesunięcie inicjału w dół (optyczny środek)
  appleRadius: 0.26,
  appleCoreRadius: 0.1,
  glowBlur: 0.35,                      // shadowBlur (raz na węża/jabłko, nie na segment)
  arrowLength: 0.45,                   // długość strzałki wyboru od krawędzi głowy
  arrowHead: 0.2,                      // długość ramion grotu
  arrowWidth: 0.1,
  gridLineWidth: 0.03,
  gridDotRadius: 0.035,
  offlineAlpha: 0.4,                   // wąż rozłączonego gracza jest przygaszony
  colors: ['#22d3ee', '#f472f6', '#a3e635'],   // wg PublicMember.color
  background: '#050816',
  grid: 'rgba(34, 211, 238, .07)',
  gridDot: 'rgba(34, 211, 238, .25)',
  apple: '#ff4d6d',
  appleCore: '#ffd1da',
  headText: '#050816',
  core: '#ffffff',
  arrow: '#ffffff',
  // efekty
  particles: PARTICLES,
  respawnScaleFrom: 0.3, // pojawienie się: grubość rośnie od tej skali do 1
  // licznik tury (SVG)
  timerRing: { size: 48, radius: 20, stroke: 4 },
  timerLowSec: 3,        // od tylu sekund licznik zmienia kolor na ostrzegawczy
} as const;

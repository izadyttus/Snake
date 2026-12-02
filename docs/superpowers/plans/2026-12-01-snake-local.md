# Snake na jednym komputerze — plan implementacji

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Jeden plik `snake.html` (bez sieci) z grą dla 2–3 osób przy jednym urządzeniu: po kolei, za zasłoną, wybierają ruch; węże ruszają naraz.

**Architecture:** Silnik `shared/` bez zmian. Nowy czysty „prowadzący” `LocalGame` w `client/src/local/` wystawia stan w kształcie snapshotu serwera (`ServerMsg` typu `snapshot`), więc istniejące `applySnapshot`, `Ui` i renderer neonowy działają dalej; `Ui` dostaje tryb lokalny (bez licznika czasu, inne przyciski) i zasłonę. Osobny punkt wejścia `client/local.html` budowany do jednego pliku.

**Tech Stack:** TypeScript, Vite 5, `vite-plugin-singlefile`, Vitest + jsdom, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-01-snake-local-design.md` (bazuje na `docs/superpowers/specs/2026-11-25-snake-design.md`).

**Start:** dopiero po zakończeniu Task 15 planu `2026-11-25-snake.md` (oprawa neonowa) — ten plan modyfikuje te same pliki klienta.

## Global Constraints

- Zasady i liczby gry wyłącznie z `shared/src/config.ts` (`DEFAULT_CONFIG`): 15×15, 100 tur, `animMs` 300, `countdownMs` 3000, kara 10%, odrodzenie po 2 turach; `shared/` się nie zmienia.
- Nowe liczby interfejsu wyłącznie w `client/src/config.ts` (obiekt `UI`): `curtainLockMs: 400`.
- Brak limitu czasu na turę i brak licznika czasu w trybie lokalnym.
- Kolejność wyboru stała: G1 → G2 → G3; martwi (`alive: false`) pomijani.
- Zatwierdzenie bez wyboru = jazda prosto (brak wpisu w `Choices`).
- Wybór gracza nie może być widoczny dla następnego gracza (ani strzałka przy głowie, ani podświetlony przycisk).
- Plik wynikowy `client/dist-local/snake.html`: cały JS/CSS wbudowany, zero żądań sieciowych, działa z `file://`.
- Tekst od użytkownika do DOM wyłącznie przez `textContent`. Interfejs po polsku. Bez `alert/confirm/prompt`.
- Wersja online (`server/`, `client/index.html`, `client/src/main.ts`, `net.ts`, e2e online) zachowuje działanie; `npm test`, `npm run typecheck`, `npm run e2e` przechodzą.
- Commity: stage plików po nazwie (nigdy `git add -A`/`.` — w katalogu głównym są nieśledzone pliki użytkowniczki); stopka `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. Szybkie podwójne kliknięcie „Zatwierdź” / przytrzymany Enter → nie zdejmuje zasłony następnego gracza ani nie zatwierdza za niego (test w Task 1 i Task 2).
2. Przytrzymana strzałka podczas zasłony → nie ustawia wyboru następnemu graczowi (test w Task 1: `choose` ignorowane poza etapem `choosing`).
3. Wszyscy żywi giną w jednej turze → po animacji tura rozstrzyga się sama, gra nie staje (test w Task 1).
4. Puste / same spacje / identyczne pseudonimy na starcie → domyślne „Gracz N” i `dedupeNick`, gra startuje (test w Task 2).
5. Obrót telefonu / zmiana okna podczas zasłony → po „Pokaż planszę” plansza dopasowana do ekranu, bez poziomego przewijania (e2e 375 px w Task 3).

---

### Task 1: Prowadzący lokalny `LocalGame`

**Files:**
- Create: `client/src/local/game.ts`
- Modify: `client/src/config.ts` (dodaj `curtainLockMs: 400` do `UI`)
- Test: `client/test/local-game.test.ts`

**Interfaces:**
- Consumes: `createGame(ids, cfg, rng)`, `resolveTurn(state, choices, cfg, rng)` (sprawdź dokładną sygnaturę w `shared/src/engine.ts`), `results(state)`, `Rng`, `GameConfig`, typy `ServerMsg`, `PublicGame`, `PublicMember`, `Dir` z `@snake/shared`.
- Produces:
  ```ts
  export type Snapshot = Extract<ServerMsg, { t: 'snapshot' }>;
  export type LocalStage =
    | { t: 'countdown' }
    | { t: 'curtain'; player: string }          // id gracza, który wybiera następny
    | { t: 'choosing'; player: string }
    | { t: 'animating' }
    | { t: 'over' };
  export interface LocalOpts { cfg: GameConfig; rng: Rng; now(): number; lockMs: number }
  export class LocalGame {
    constructor(nicks: string[], o: LocalOpts);   // 2..3 pseudonimów już oczyszczonych; ids 'p1','p2','p3', color = indeks
    get stage(): LocalStage;
    snapshot(): Snapshot;      // patrz niżej
    tick(): boolean;           // przejścia czasowe; true, gdy stan się zmienił
    reveal(): boolean;         // curtain → choosing, tylko gdy now() >= początek zasłony + lockMs
    choose(dir: Dir): boolean; // tylko w 'choosing'; nadpisuje wybór bieżącego gracza
    confirm(): boolean;        // tylko w 'choosing'; następny żywy gracz → 'curtain', ostatni → rozstrzygnięcie → 'animating'
  }
  ```
  `snapshot()`: `code: ''`, `hostId: null`, `you`: gracz z `curtain`/`choosing`, inaczej `''`; `phase`: `countdown` w odliczaniu, `over` po końcu, inaczej `playing`; `members`: wszyscy `connected: true, inGame: true`; `game.gameId` stałe dla instancji; `game.remainingMs`: w odliczaniu czas do końca odliczania, inaczej `0`; `game.chosen`: gracze, którzy zatwierdzili w tej turze; `game.myChoice`: wybór bieżącego gracza tylko w `choosing`, inaczej `null`; `game.events`: zdarzenia ostatniej rozstrzygniętej tury; `game.results`: `results(state)` po końcu, inaczej `null`.
  Przejścia `tick()`: `countdown` → po `cfg.countdownMs` → `curtain` pierwszego żywego; `animating` → po `cfg.animMs` → `over` (gdy `state.over`), `curtain` pierwszego żywego, a gdy nikt nie żyje — od razu kolejne rozstrzygnięcie z pustymi wyborami i znowu `animating`.

- [ ] **Step 1: Testy** (zegar wstrzyknięty: `let t = 0; now: () => t`; `rng: createRng(1)`; `cfg: DEFAULT_CONFIG`)

```ts
it('countdown then curtain for p1', () => { const g = make(2); expect(g.stage.t).toBe('countdown'); t = 3000; g.tick(); expect(g.stage).toEqual({ t: 'curtain', player: 'p1' }); });
it('curtain is locked for lockMs', () => { const g = toCurtain(make(2)); expect(g.reveal()).toBe(false); t += 400; expect(g.reveal()).toBe(true); expect(g.stage).toEqual({ t: 'choosing', player: 'p1' }); });
it('choose ignored outside choosing', () => { const g = toCurtain(make(2)); expect(g.choose('up')).toBe(false); });
it('confirm passes to next player behind a curtain, choice hidden', () => { const g = toChoosing(make(2)); g.choose('down'); g.confirm(); expect(g.stage).toEqual({ t: 'curtain', player: 'p2' }); expect(g.snapshot().game!.myChoice).toBeNull(); t += 400; g.reveal(); expect(g.snapshot().game!.myChoice).toBeNull(); expect(g.snapshot().you).toBe('p2'); });
it('second confirm right after first does nothing (double click)', () => { const g = toChoosing(make(2)); g.confirm(); expect(g.confirm()).toBe(false); expect(g.stage.t).toBe('curtain'); });
it('last confirm resolves exactly one turn', () => { const g = playTurn(make(2), ['right', 'left']); expect(g.stage.t).toBe('animating'); expect(g.snapshot().game!.turn).toBe(1); expect(g.confirm()).toBe(false); });
it('confirm without choice goes straight', () => { const g = playTurn(make(2), [null, null]); expect(head(g, 'p1')).toEqual({ x: 4, y: 4 }); });
it('changing choice before confirm uses the last one', () => { /* p1: choose('down'), choose('up'), confirm → głowa p1 (3,3) */ });
it('dead players are skipped', () => { /* stan z martwym p1 (ustaw przez rozgrywkę w ścianę) → po animacji curtain dla p2 */ });
it('all dead resolves by itself after animation', () => { /* oba węże w ścianę w tej samej turze → tick po animMs → kolejne 'animating' z turn+1, bez wejścia w curtain */ });
it('game ends after maxTurns with results', () => { /* cfg z maxTurns 3 → po 3 turach stage 'over', snapshot.phase 'over', results niepuste */ });
it('three players choose in order p1, p2, p3', () => { /* make(3) → kolejne zasłony p1, p2, p3 */ });
```
Helpery `make(n)`, `toCurtain`, `toChoosing`, `playTurn(g, dirs)` (dla każdego gracza: `t += 400; reveal(); dir && choose(dir); confirm()`), `head(g, id)` w pliku testu. Testy z komentarzem `/* … */` wypisz w pełni wg opisu.

- [ ] **Step 2:** `npm test -w client -- local-game` → FAIL (brak modułu).
- [ ] **Step 3:** Implementacja w `client/src/local/game.ts`; `UI.curtainLockMs` w `client/src/config.ts`.
- [ ] **Step 4:** `npm test -w client -- local-game` → PASS; `npm test && npm run typecheck` → PASS.
- [ ] **Step 5:** Commit `feat(client): local hot-seat game controller`.

---

### Task 2: Interfejs trybu lokalnego (start, zasłona, przyciski, koniec)

**Files:**
- Modify: `client/src/ui.ts` (tryb lokalny), `client/src/style.css`
- Create: `client/src/local/screens.ts` (ekran startu lokalnego, zasłona, potwierdzenie końca partii)
- Test: `client/test/local-ui.test.ts`

**Interfaces:**
- Consumes: `Snapshot`/`View` (`applySnapshot` z `store.ts`), `UI.curtainLockMs`, `sanitizeNick`, `dedupeNick`.
- Produces:
  ```ts
  // ui.ts — czwarty parametr konstruktora (po root, handlers, cfg), domyślnie tryb online (bez zmian zachowania):
  export interface UiMode { timer: boolean; leaveLabel: string; overActions?: { label: string; run(): void }[] }
  // screens.ts
  export function localStart(root: HTMLElement, onPlay: (nicks: string[]) => void): void;   // liczba graczy 2/3, pola pseudonimów, „Graj” (też Enter)
  export function resolveNicks(raw: string[]): string[];   // puste/nieprawidłowe → „Gracz N”; duplikaty przez dedupeNick
  export class Curtain {
    constructor(root: HTMLElement, onReveal: () => void);
    show(turn: number, maxTurns: number, nick: string, color: string): void;  // „Tura 37/100”, „Kolej: ANIA”, przycisk „Pokaż planszę” (Enter/Spacja)
    hide(): void;
    readonly visible: boolean;
  }
  export function confirmQuit(root: HTMLElement, onYes: () => void): void;  // nakładka „Zakończyć partię?” — „Tak” / „Nie”
  ```
  Tryb lokalny `Ui`: licznik czasu ukryty; przycisk w nagłówku ma etykietę `leaveLabel` („Zakończ partię”); ekran końca używa `overActions` („Zagraj jeszcze raz”, „Nowa gra”) zamiast przycisków online; dodatkowy przycisk „Zatwierdź” pod planszą (i Enter/Spacja) widoczny, gdy `snap.you` żyje — handler `onConfirm` w `UiHandlers` (opcjonalny). Napis „(ty)” przy bieżącym graczu zastąpiony w trybie lokalnym „(wybiera)”. Zasłona przykrywa cały ekran gry (plansza niewidoczna pod spodem).

- [ ] **Step 1: Testy** (jsdom)

```ts
it('resolveNicks fills defaults and dedupes', () => expect(resolveNicks(['', '  ', 'Ania'])).toEqual(['Gracz 1', 'Gracz 2', 'Ania']));
it('resolveNicks dedupes same names', () => expect(new Set(resolveNicks(['Ola', 'Ola'])).size).toBe(2));
it('curtain shows turn and nick via textContent', () => { const c = new Curtain(root, fn); c.show(37, 100, '<b>x</b>', '#0ff'); expect(root.textContent).toContain('Tura 37/100'); expect(root.querySelector('b')).toBeNull(); });
it('curtain button calls onReveal', () => { /* klik w „Pokaż planszę” → onReveal wywołane raz */ });
it('local mode hides timer and shows confirm', () => { /* Ui z { timer: false, leaveLabel: 'Zakończ partię' } i snapshot z LocalGame w 'choosing' → .timer ukryty, przycisk „Zatwierdź” widoczny, „Zakończ partię” w nagłówku */ });
it('online mode unchanged', () => { /* Ui bez trybu → .timer widoczny, „Wyjdź” */ });
it('confirmQuit runs onYes only after Tak', () => { /* „Nie” zamyka bez wywołania; „Tak” wywołuje */ });
it('over screen shows local actions', () => { /* snapshot phase 'over' + overActions → przyciski „Zagraj jeszcze raz” i „Nowa gra” */ });
```
- [ ] **Step 2:** `npm test -w client -- local-ui` → FAIL.
- [ ] **Step 3:** Implementacja; wygląd zasłony i przycisków w stylu `docs/superpowers/mockups/variant-a.html` (neon, kolor gracza w napisie „Kolej”).
- [ ] **Step 4:** `npm test -w client` → PASS (w tym dotychczasowy `ui.test.ts`); `npm run typecheck` → PASS.
- [ ] **Step 5:** Commit `feat(client): local mode screens and curtain`.

---

### Task 3: Punkt wejścia, plik `snake.html`, E2E

**Files:**
- Create: `client/local.html`, `client/src/local/main.ts`, `client/vite.local.config.ts`, `e2e/local.spec.ts`
- Modify: `client/package.json` (skrypt `build:local`, devDependency `vite-plugin-singlefile`), `e2e/playwright.config.ts` (jeśli potrzeba projektu/ustawień dla `file://`), `README.md` (sekcja „Gra na jednym komputerze”), `.gitignore` (`client/dist-local*`)

**Interfaces:**
- Consumes: `LocalGame` (Task 1), `Ui`/`UiMode`, `localStart`, `Curtain`, `confirmQuit` (Task 2), `bindInput`, `applySnapshot`.
- Produces: `npm run build:local -w client` → `client/dist-local/snake.html`. Przy zmiennej środowiskowej `SNAKE_LOCAL_TEST=1` build idzie do `client/dist-local-test/snake.html` z `maxTurns: 3` (tylko do e2e; plik użytkowniczki zawsze z `DEFAULT_CONFIG`).
  `main.ts`: start → `new LocalGame(resolveNicks(nicks), { cfg, rng: createRng(seed z crypto.getRandomValues), now: () => performance.now(), lockMs: UI.curtainLockMs })`; pętla `requestAnimationFrame`: `tick()`, przy zmianie `applySnapshot` + `ui.room`, `ui.frame`; etap `curtain` → `Curtain.show`, `reveal` → `Curtain.hide` + dopasowanie planszy; `bindInput.onDir` → `choose`; „Zatwierdź”/Enter → `confirm`; „Zakończ partię” → `confirmQuit` → ekran startu; „Zagraj jeszcze raz” → nowy `LocalGame` z tymi samymi pseudonimami; „Nowa gra” → ekran startu.

- [ ] **Step 1: E2E** (`e2e/local.spec.ts`, otwiera `file://` z `path.resolve('client/dist-local-test/snake.html')`; build w `test.beforeAll` lub `globalSetup` z `SNAKE_LOCAL_TEST=1`)

```ts
test('no network requests', /* page.on('request') — tylko file:// i data: */);
test('2 players play to the end', /* start 2 graczy → odliczanie → dla każdej tury: zasłona „Kolej: Gracz 1” → Pokaż planszę → strzałka → Zatwierdź → zasłona „Kolej: Gracz 2” → … → po 3 turach „Koniec gry”, „Zagraj jeszcze raz” wraca do odliczania */);
test('3 players: curtain order', /* kolejno „Kolej: A”, „Kolej: B”, „Kolej: C” */);
test('double click on Zatwierdź does not reveal next player', /* dblclick → zasłona następnego nadal widoczna */);
test('phone 375px: no horizontal scroll, buttons visible', /* viewport 375×812 */);
test('no console errors', /* page.on('console'/'pageerror') */);
```
- [ ] **Step 2:** `npm run e2e -- local` → FAIL (brak pliku).
- [ ] **Step 3:** Implementacja `local.html`, `main.ts`, `vite.local.config.ts` (`vite-plugin-singlefile`, `build.outDir` zależny od `SNAKE_LOCAL_TEST`, `input: local.html`, wynik nazwany `snake.html`), skrypt `build:local`, wpis w README (jak zbudować i że plik otwiera się dwuklikiem).
- [ ] **Step 4:** `npm run build:local -w client` → `client/dist-local/snake.html` istnieje, w środku brak `<script src=` i `<link rel="stylesheet" href=`; `npm test && npm run typecheck && npm run e2e` → PASS (online i lokalne).
- [ ] **Step 5:** Commit `feat(client): single-file local build with e2e`.
- [ ] **Step 6 (użytkowniczka):** otwiera `client/dist-local/snake.html` dwuklikiem i gra partię; wykonawca podaje ścieżkę pliku.

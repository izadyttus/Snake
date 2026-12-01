# Snake na jednym komputerze — projekt

Data: 2026-12-01
Dotyczy: zmiana kierunku względem `2026-11-25-snake-design.md` (wersja online, v3). Zasady gry, konfiguracja liczb i oprawa wizualna (wariant A — neon) pochodzą z tamtego specu; ten dokument opisuje tylko to, co inne.

## Intencja

Użytkowniczka zmieniła zdanie: gra ma działać **na jednym komputerze**, jako **jeden plik `snake.html`** otwierany dwuklikiem z dysku — bez internetu, bez serwera, bez hostingu (Render). 2–3 osoby siedzą przy jednym urządzeniu i **po kolei, w ukryciu** wybierają ruch („podawanie komputera”); po wyborach wszystkich węże ruszają się naraz, jak w wersji online. Sens gry zostaje: przewidywanie ruchów przeciwników, nie refleks.

Sukces: dwuklik na pliku → kilka partii w ciągu wieczoru przy jednym komputerze; wygląda tak samo dopracowanie jak wersja online; nic się nie wiesza.

## Decyzje użytkowniczki

- Jeden komputer, plik HTML (nie strona w internecie).
- Wybór ruchu: **podawanie komputera** z zasłoną między graczami (wariant A z rozmowy), nie osobne klawisze naraz.
- **Bez limitu czasu na turę.**
- Budowa: **osobna wersja lokalna na bazie istniejącego kodu** (podejście 1 poniżej).
- Wygląd: wariant A (neon), jak w specu online.

## Podejścia (rozważone)

1. **Osobny wariant lokalny na bazie istniejącego kodu — wybrane.** Silnik `shared/` bez zmian; nowy punkt wejścia klienta z lokalnym „prowadzącym” zamiast sieci; ponowne użycie renderera, animacji, cząsteczek, stylów, sterowania. Build składa wszystko w jeden plik HTML. Wersja online zostaje w repo nietknięta. Koszt: w repo zostaje nieużywany kod online.
2. Nowa mała gra od zera w jednym pliku (z dotychczasowej pracy tylko silnik). Odrzucone: traci gotową grafikę i testy, więcej pracy.
3. Jedna aplikacja z przełącznikiem „lokalnie / online”. Odrzucone: tryb online niechciany, przełączanie dokłada złożoności i miejsc na błędy.

## Cele

- 2–3 graczy przy jednym urządzeniu (komputer: klawiatura i mysz; telefon/tablet: dotyk).
- Ukryte wybory: osoba wybierająca nie widzi cudzych wyborów z tej tury; między graczami ekran zasłonięty.
- Te same zasady i liczby co online (`shared/src/config.ts`): plansza 15×15, 100 tur, kara 10%, odrodzenie po 2 turach, 2 jabłka, starty G1–G3.
- Ta sama oprawa (neon, płynny ruch ~300 ms, cząsteczki, odrodzenie, inicjały na głowach, panel graczy, tura „37/100”).
- Jeden samowystarczalny plik `snake.html` (cały JS i CSS wewnątrz), działający z `file://` w aktualnym Chrome, Edge, Firefox; bez żadnych żądań sieciowych.

## Poza zakresem

- Gra przez internet w tym wariancie, serwer, pokoje, kody, linki, łączenie ponowne, budzenie serwera.
- Limit czasu na turę, licznik czasu (okrągły licznik z wersji online nie występuje).
- Zapisywanie partii po zamknięciu/odświeżeniu karty (decyzja Claude'a, YAGNI: zamknięcie karty kończy partię).
- Boty, tryb solo, dźwięk, rankingi.
- Usuwanie lub zmiana kodu online (`server/`, `client/src/net.ts` itd.) — zostaje bez zmian i nadal przechodzi swoje testy.

## Anty-cele

- Gracz może zobaczyć cudzy wybór z bieżącej tury (np. strzałka przy cudzej głowie, podświetlony przycisk, wybór „przecieka” po zasłonie).
- Przypadkowe podwójne kliknięcie / przytrzymany klawisz zatwierdza ruch za następnego gracza.
- Plik nie działa po dwukliku (np. wymaga serwera, ładuje skrypty z sieci lub moduły z `file://`).
- Gra wygląda gorzej niż wersja online.

## Przebieg (ekrany)

1. **Start:** liczba graczy (2 lub 3) i pseudonimy (domyślnie „Gracz 1/2/3”; walidacja jak online — `sanitizeNick`, duplikaty przez `dedupeNick`); przycisk „Graj”. Kolory i pozycje startowe w kolejności graczy (G1, G2, G3).
2. **Odliczanie „3, 2, 1”** na planszy (jak online), potem pierwsza zasłona.
3. **Tura** — dla każdego żywego gracza po kolei (stała kolejność G1 → G2 → G3; martwi pomijani):
   - **Zasłona:** pełny ekran zakrywający planszę: „Tura 37/100 — kolej: ANIA” w kolorze gracza, przycisk „Jestem gotowa/gotowy” (neutralnie: „Pokaż planszę”). Zasłona nie pokazuje nic z wyborów.
   - **Wybór:** plansza widoczna (stan publiczny), u góry „Wybiera: ANIA”. Strzałka/WASD/przycisk kierunku ustawia wybór (strzałka przy głowie tylko tego gracza, przeciwny kierunek pokazany jako „prosto” — jak online; można zmieniać). Przycisk „Zatwierdź” (Enter/Spacja) zatwierdza; bez wyboru zatwierdzenie = jazda prosto, jak brak wyboru online.
   - Po zatwierdzeniu natychmiast zasłona następnego gracza.
4. Gdy wszyscy żywi zatwierdzili: **rozstrzygnięcie** (`resolveTurn`) i animacja ruchu oraz efektów widoczna dla wszystkich (bez strzałek wyborów), potem zasłona pierwszego żywego gracza w następnej turze. Gdy żyje 0 graczy (wszyscy czekają na odrodzenie), tura rozstrzyga się sama po animacji.
5. **Koniec** po 100 turach: wyniki jak online (miejsca, długości, remisy), przyciski „Zagraj jeszcze raz” (ci sami gracze) i „Nowa gra” (ekran startu).
6. **Wyjście w trakcie:** przycisk „Zakończ partię” (z potwierdzeniem w interfejsie, nie `confirm()`), przechodzi do ekranu startu.

Szkic zasłony:
```
┌──────────────────────────────┐
│        Tura 37 / 100         │
│                              │
│       Kolej:  ● ANIA         │
│                              │
│      [  Pokaż planszę  ]     │
└──────────────────────────────┘
```

## Ochrona przed przypadkowym zatwierdzeniem

- Zasłonę zdejmuje tylko kliknięcie/dotknięcie przycisku albo Enter/Spacja, i tylko po krótkiej blokadzie od pojawienia się zasłony (`curtainLockMs`, w configu klienta; propozycja 400 ms), żeby rozpędzone kliknięcie poprzedniego gracza jej nie zdjęło.
- Klawisz z `repeat` jest ignorowany (jak teraz w `input.ts`); zatwierdzenie i zdjęcie zasłony reagują na naciśnięcie, nie na przytrzymanie.
- Wybór poprzedniego gracza nie jest nigdzie widoczny po zasłonie (stan wyboru czyszczony przy przejściu do następnego gracza w widoku).

## Architektura (dla wykonawcy)

- **Silnik:** `shared/` bez zmian (`createGame`, `resolveTurn`, `results`, `createRng` z ziarnem z `crypto.getRandomValues`/`Date.now`).
- **Prowadzący lokalny** (`client/src/local/` — nowy): czysty, testowalny stan maszyny: `setup → countdown → choosing(playerIdx) / curtain(playerIdx) → resolving(anim) → … → over`. Wejścia: `start(players)`, `reveal()`, `choose(dir)`, `confirm()`, `quit()`, `rematch()`. Wyjście: widok w kształcie zgodnym z tym, czego oczekuje istniejący `Ui`/`BoardRenderer` (snapshot `PublicGame` + członkowie), żeby renderer, animacja i cząsteczki działały bez zmian lub z minimalnym rozszerzeniem. Czas animacji przez wstrzykiwany zegar (testy z fałszywymi timerami).
- **Interfejs:** ponowne użycie `ui.ts`/`render/*`/`style.css`; nowe elementy: ekran startu lokalnego, zasłona, przycisk „Zatwierdź”, „Zakończ partię”. Elementy tylko-online (kod pokoju, link, status połączenia, licznik czasu) nie pojawiają się w wariancie lokalnym. Jeśli `ui.ts` za mocno łączy oba tryby, wydzielić wspólne części zamiast kopiować.
- **Punkt wejścia i build:** osobny `client/local.html` + `client/src/local/main.ts`; skrypt `npm run build:local -w client` daje `client/dist-local/snake.html` z wbudowanym JS/CSS (np. `vite-plugin-singlefile` lub równoważne ustawienia Vite — wybór wykonawcy). Wersja online (`npm run build -w client`) bez zmian.
- **Liczby:** reguły gry z `shared/src/config.ts`; nowe liczby interfejsu (`curtainLockMs` itp.) w `client/src/config.ts`.

## Testy

- **Prowadzący (jednostkowe):** kolejność graczy; martwi pomijani; wszyscy martwi → tura rozstrzyga się sama; zatwierdzenie bez wyboru = prosto; zmiana wyboru przed zatwierdzeniem; wybór poprzedniego gracza nie występuje w widoku następnego; dokładnie jedno `resolveTurn` na turę; koniec po 100 turach z wynikami; „Zagraj jeszcze raz” zaczyna nową partię z tymi samymi graczami; `quit` w dowolnym stanie.
- **Blokada zasłony:** kliknięcie przed `curtainLockMs` nie zdejmuje zasłony; po — zdejmuje; przytrzymany klawisz nie zatwierdza dwóch graczy.
- **E2E (Playwright, otwarcie `file://…/snake.html`):** brak żądań sieciowych; partia 2 graczy przez kilka tur (zasłona → wybór → zatwierdzenie → ruch); 3 graczy; widok telefonu 375 px bez poziomego przewijania; brak błędów w konsoli. Szybki tryb testowy (np. `maxTurns` 5) przez parametr w URL lub osobny build testowy — wybór wykonawcy, nie w pliku dla użytkownika.
- Istniejące testy (`shared`, `server`, klient online, e2e online) dalej przechodzą.

## Do decyzji wykonawcy

- Dokładna technika wbudowania w jeden plik.
- Podział `ui.ts` na część wspólną i części trybów.
- Wygląd zasłony i przycisków w stylu neon zgodnym z `docs/superpowers/mockups/variant-a.html`.

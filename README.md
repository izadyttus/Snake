# Snake online

Turowa, taktyczna gra w węża dla 2–3 osób, każda na swoim urządzeniu, przez przeglądarkę (komputer lub telefon). W każdej turze wszyscy jednocześnie i w ukryciu wybierają kierunek, po czym wszystkie węże ruszają się naraz o jedno pole na planszy 15×15. Partia trwa 100 tur, wygrywa najdłuższy wąż. Liczy się przewidywanie ruchów przeciwników, nie refleks. Gracz tworzy pokój, wysyła znajomym link lub 4-literowy kod i gra.

Struktura (npm workspaces): `shared/` (czysta logika gry), `server/` (serwer WebSocket), `client/` (Vite, Canvas).

## Uruchomienie lokalne

Wymagany Node.js >= 20.

```
npm install
npm run dev -w server     # serwer na http://localhost:8080
npm run dev -w client     # w drugim terminalu; Vite wypisze adres (zwykle http://localhost:5173)
```

Otwórz adres klienta w przeglądarce. Aby zagrać we dwójkę, otwórz drugą kartę (najlepiej okno incognito) i wejdź przez link z kodem pokoju.

## Testy

```
npm test             # testy jednostkowe i integracyjne (shared, server, client)
npm run typecheck    # sprawdzenie typów
npx playwright install chromium   # jednorazowo, przed pierwszym e2e
npm run e2e          # testy end-to-end w przeglądarce: wersja online, potem gra na jednym komputerze
npm run e2e:online   # tylko wersja online (startuje serwer i klienta)
npm run e2e:local    # tylko gra na jednym komputerze (buduje testowy snake.html, otwiera go z file://)
```

## Gra na jednym komputerze

Wariant bez internetu i bez serwera: 2–3 osoby przy jednym urządzeniu po kolei, za zasłoną, wybierają ruch; po wyborach wszystkich węże ruszają się naraz. Cała gra to jeden plik HTML (JS i CSS w środku).

```
npm install
npm run build:local -w client    # tworzy client/dist-local/snake.html
```

Plik `client/dist-local/snake.html` otwiera się dwuklikiem (Chrome, Edge, Firefox) — można go skopiować gdziekolwiek, np. na pendrive. Nie wykonuje żadnych żądań sieciowych.

## Wdrożenie (Render, darmowy plan)

Repozytorium zawiera `render.yaml` (Blueprint), który tworzy dwie usługi: `snake-server` (Web Service, Node, plan free, WebSocket + `/health`) oraz `snake-client` (Static Site, `client/dist`). Klient jest na osobnym hostingu statycznym, który nie zasypia; zasypia tylko serwer.

1. Załóż konto na https://render.com (może być logowanie przez GitHub).
2. Wypchnij repozytorium na GitHub: utwórz puste repozytorium na github.com, potem lokalnie
   ```
   git remote add origin https://github.com/<twoj-login>/<repo>.git
   git push -u origin <galaz>
   ```
   (Blueprint domyślnie czyta gałąź domyślną repozytorium; jeśli kod jest na innej gałęzi, wybierz ją przy tworzeniu Blueprintu lub scal do `main`.)
3. W Render: **New** → **Blueprint** → połącz GitHub i wybierz repozytorium → **Apply**. Render zbuduje obie usługi (pierwszy build kilka minut).
4. Po pierwszym wdrożeniu sprawdź adres serwera: w panelu usługi `snake-server` zobacz URL u góry (np. `https://snake-server.onrender.com`). Otwórz `<URL>/health` w przeglądarce, powinno odpowiedzieć OK.
5. Sprawdź zmienną `VITE_SERVER_URL`: usługa `snake-client` → **Environment**. Musi mieć dokładnie adres z kroku 4, ze schematem `https://` i bez ukośnika na końcu (klient sam zamienia `https` na `wss` i dopisuje `/ws`). W `render.yaml` wpisano `https://snake-server.onrender.com`; jeśli ta nazwa była zajęta i Render nadał inny adres, popraw wartość w panelu (i dla porządku w `render.yaml`).
6. Jeśli zmieniłeś zmienną: **Manual Deploy** → **Deploy latest commit** w usłudze `snake-client`. Zmienna jest wkompilowywana podczas builda, więc bez ponownego wdrożenia klienta nie zadziała.
7. Otwórz adres `snake-client` (np. `https://snake-client.onrender.com`), utwórz pokój i wyślij link znajomym.

Uwaga: darmowy serwer zasypia po ok. 15 min bez ruchu. Pierwsze wejście po przerwie trwa ok. 30–60 s, a klient pokazuje wtedy „Budzę serwer…”. Gdy ktoś jest w pokoju, klient co 5 min wywołuje `GET /health`, więc serwer nie zasypia w trakcie lobby ani partii.

## Ręczna lista kontrolna (po wdrożeniu)

- [ ] Wygląd i animacje: neon, płynny ruch węży, cząsteczki przy zjedzeniu i śmierci, efekt odrodzenia.
- [ ] Płynność na średnim telefonie (animacje bez szarpania, przyciski kierunków wygodne).
- [ ] Partia 3 osób w różnych sieciach na darmowym hostingu.
- [ ] Pomiar zimnego startu: czas od wejścia na stronę po uśpieniu serwera do wejścia do pokoju (oczekiwane ok. 30–60 s; wpisz wynik: ____ s).
- [ ] Lobby otwarte > 20 min bez gry: serwer nie zasypia (po 20 min start partii działa od razu, bez „Budzę serwer…”).
- [ ] Wczesny test zasad z użytkownikiem: czy 10 s na turę wystarcza, czy kara jest odczuwalna, czy plansza 15×15 nie jest za ciasna.

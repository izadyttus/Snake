# Uwagi: warunki brzegowe w specu „Taktyczny Snake online”

Data: 2026-11-25
Dotyczy: `docs/superpowers/specs/2026-11-25-snake-design.md`
Cel przeglądu: znaleźć momenty, w których aplikacja może się wywalić albo zablokować.

Numery linii odnoszą się do speca.

## 🔴 Krytyczne: gra się wysypie albo zablokuje

**1. Długi wąż nie ma gdzie się odrodzić (l. 69, 92)**
Odrodzenie wymaga ułożenia węża prosto, z kilkoma wolnymi polami przed głową. Na planszy 15×15 prosta linia ma najwyżej 15 pól. Przy zapasie 3 pól wąż dłuższy niż ~12 nie zmieści się nigdzie. Reguła „czeka kolejną turę i próbuje znowu” sprawia wtedy, że **lider po pierwszej śmierci nie wraca już do gry**. Przez 100 tur z 2 jabłkami długość 15–30 jest bardzo realna.
→ Wąż powinien móc się odrodzić „zwinięty” (np. wężyk albo ścieżka BFS po wolnych polach), a prosto ma być ułożony tylko odcinek przy głowie.

**2. Nieskończone pętle losowania pola (l. 66, 69)**
„Losowe wolne pole” dla jabłka i odrodzenia łatwo zaimplementować jako `while(true) random()`. Gdy wolnych pól nie ma, serwer się zawiesza, a z nim wszystkie pokoje, bo Node jest jednowątkowy.
→ Najpierw zbierać listę wolnych pól, potem losować z niej. Gdy lista jest pusta, jabłko się nie pojawia (próba w kolejnej turze).

**3. Pętla tury bez żywych graczy (l. 65)**
Warunek „tura kończy się, gdy wszyscy żywi wybrali” jest spełniony od razu, gdy wszyscy czekają na odrodzenie, np. po zderzeniu głowami w grze dwuosobowej. Tury lecą wtedy natychmiast, jedna za drugą. Ten sam problem, tylko słabszy, występuje, gdy wszyscy klikną szybciej niż trwa animacja (300 ms).
→ Dodać minimalny czas tury (≥ czas animacji plus margines) i licznik ustawiony na sztywne 10 s.

**4. Podwójne rozstrzygnięcie tury (l. 65)**
Wcześniejsze zakończenie tury i timeout 10 s mogą odpalić się w tym samym momencie. Wtedy tura rozstrzyga się dwa razy, a numer tury przeskakuje.
→ Przy wcześniejszym końcu wywołać `clearTimeout`. Dodatkowo `resolveTurn(n)` nic nie robi, jeśli `n !== currentTurn`.

**5. Jeden zły komunikat kładzie cały serwer (brak w specu)**
Nieobsłużony wyjątek w handlerze WebSocket (zły JSON, `direction: "foo"`, brak pola, 10 MB payload) kończy proces Node. Giną wtedy partie we **wszystkich** pokojach.
→ Spec powinien wymagać: `try/catch` wokół parsowania, walidacji schematu każdej wiadomości, `maxPayload`, limitu częstotliwości wiadomości i sprawdzania `readyState` przed `send`.

**6. Ekran „Budzę serwer…” nie zadziała, jeśli klienta serwuje ten sam serwer (l. 38)**
Jeśli Render serwuje też pliki HTML/JS, to przy uśpionym serwerze strona w ogóle się nie wczyta. Nie ma więc JS-a, który mógłby ten ekran pokazać.
→ Klient musi być na hostingu statycznym, który nie zasypia (Render Static Site, GitHub Pages, Netlify), a serwer gry osobno. Dodatkowo backoff przy ponawianiu i komunikat „nie udało się”, zamiast kręcić się w nieskończoność.

**7. Pokój „znika”, a pętla gry dalej działa (l. 89)**
Gdy wszyscy wyjdą w trakcie partii, timer tur kręci się dalej. Po usunięciu pokoju zostaje osierocony timer, który odwołuje się do nieistniejącego stanu albo zamkniętych socketów.
→ Bez podłączonych graczy partia się pauzuje lub kończy. Usunięcie pokoju czyści wszystkie timery.

## 🟠 Niejednoznaczności w rozstrzyganiu tury

Każdą z nich dwie osoby zaimplementują inaczej. Wszystkie powinny mieć osobne testy.

**8. Wąż, który „je” i ginie w tej samej turze (kroki 3–6).** Krok 4 zostawia jego ogon na miejscu. Inny wąż może zginąć na tym ogonie, chociaż zjadający też zginął i jabłka nie dostał. Trzeba to jawnie rozstrzygnąć, proponuję: „decyzja o jedzeniu zapada przed kolizjami i ogon zostaje”.

**9. Czy ciało węża, który ginie w tej turze, nadal zabija?** Przykład: A wjeżdża w ciało B, a B w tej samej turze uderza w ścianę. „Jednocześnie” sugeruje, że giną obaj. Warto to napisać wprost.

**10. Trzy głowy na jednym polu.** Spec mówi „dwie głowy”, trzeba napisać „≥ 2 głowy”. To samo dla jabłka: „jeśli węże zginęły na polu jabłka”, bez „dwa”.

**11. Kierunek po odrodzeniu i na starcie.** Reguła „przeciwny kierunek ignorowany” wymaga znajomości bieżącego kierunku. Trzeba zdefiniować, że po odrodzeniu to kierunek, w którym głowa jest ułożona. Do tego walidować względem kierunku z *ostatniego ruchu*, a nie ostatniego kliknięcia.

**12. Kolejność odrodzeń i jabłek (kroki 7–8).** Kilka węży odradzających się w tej samej turze trzeba układać po kolei, a już ułożone traktować jako zajęte. Odrodzenie nie może wylądować na jabłku. Trzeba też zdefiniować „kilka wolnych pól” jako konkretną liczbę z konfiguracji.

**13. Start „na krawędziach, skierowane do środka” (l. 64).** Trzeba podać dokładne pozycje. Przy 2 i 3 graczach węże z lewej i prawej krawędzi w środkowym wierszu jadą prosto na siebie. To dopuszczalne, ale warto o tym wiedzieć.

## 🟡 Sieć i stan klienta

**14. Rozłączony gracz spowalnia grę.** Nigdy nie wybierze kierunku, więc każda tura trwa pełne 10 s, a 100 tur to ~17 min. Proponuję, żeby rozłączony liczył się jako „wybrał: prosto”.

**15. Wiadomości ze starej tury i starej partii.** Ruch „na turę N” trzeba odrzucić, jeśli N ≠ bieżąca. Po „Rewanżu” numery tur zaczynają się od nowa, więc spóźniony ruch z poprzedniej partii może trafić do nowej. Potrzebny jest identyfikator partii (`gameId`) w każdej wiadomości.

**16. Ten sam token w dwóch kartach.** Dwie kartki z tym samym linkiem przejmują tego samego węża. Trzeba zdecydować, że nowe połączenie wyrzuca stare. Token powinien być w `localStorage` per kod pokoju, a nie globalnie.

**17. `localStorage` może rzucić wyjątek.** Dzieje się tak np. w Safari w trybie prywatnym albo przy zablokowanych ciasteczkach. Trzeba `try/catch` i zapas w pamięci, inaczej strona nie wystartuje.

**18. Martwe połączenia na telefonie.** Po zablokowaniu ekranu albo zmianie Wi-Fi na LTE socket „wisi” bez zdarzenia `close`. Proxy hostingu potrafi też zamknąć nieaktywny socket, np. w lobby. Spec powinien wymagać ping/pong (heartbeat) i wykrywania timeoutu.

**19. Powrót po rozłączeniu i z karty w tle.** Serwer wysyła pełny stan: planszę, numer tury, *pozostały czas w ms* (nie znacznik czasu, bo zegary urządzeń się różnią), kto wybrał i mój bieżący wybór. Klient wtedy nie odtwarza zaległych animacji, tylko przeskakuje do aktualnego stanu. Licznik czasu liczony jest od deadline'u, bo `requestAnimationFrame` w tle stoi.

**20. Stan przychodzi w trakcie animacji.** Klient musi kończyć bieżącą animację natychmiast albo trzymać kolejkę stanów. Inaczej węże „skaczą” albo rysują się w złym miejscu.

**21. Wygasły pokój lub restart serwera.** Token wskazuje pokój, którego nie ma. Klient powinien pokazać „Pokój wygasł”, a nie łączyć się bez końca.

## 🟡 Pokój i lobby

**22. Sprzeczność z limitem 3 graczy (l. 23 vs l. 90).** Przy 3 grających czwarta osoba „czeka na następną partię”, ale partia przyjmuje maksymalnie 3. Trzeba zdecydować: limit 3 osób w pokoju razem z czekającymi i komunikat „Pokój pełny”.

**23. Start i rewanż.** Serwer sprawdza liczbę graczy w chwili kliknięcia Start, bo ktoś mógł właśnie wyjść. Przy rewanżu trzeba ustalić, czy w nowej partii biorą udział gracze rozłączeni w chwili rewanżu.

**24. Gospodarz.** Rozłączenie to nie wyjście, więc trzeba zdecydować, czy rola przechodzi od razu, czy po czasie. „Kolejny gracz” powinien znaczyć „kolejny według kolejności dołączenia”. Gdy nikt nie jest połączony, gospodarza nie ma.

**25. Pseudonim.** Puste lub same spacje, bardzo długie, emoji, duplikaty, HTML (XSS przy `innerHTML`). Potrzebne: trim, limit długości, wyświetlanie przez `textContent`, sufiks przy duplikacie.

**26. Kod pokoju.** Kolizja z istniejącym kodem (wylosować ponownie), wielkość liter bez znaczenia, bez mylących znaków (O/0, I/1), nieistniejący kod daje czytelny błąd.

**27. Gdy zostaje jeden gracz.** Partia trwa dalej, a węże rozłączonych jadą prosto w ścianę. Trzeba zdecydować, czy to OK.

## ⚪ Drobne (klient)

- Strzałki i spacja przewijają stronę: `preventDefault`, ale nie wtedy, gdy fokus jest w polu pseudonimu.
- Szybkie stukanie w przyciski na telefonie powoduje zoom: `touch-action: manipulation`.
- Obrót ekranu i resize w trakcie animacji: przeliczyć skalę oraz uwzględnić `devicePixelRatio` (bez tego Canvas jest rozmyty).
- Wąż zjadający jabłko rośnie, czyli ogon stoi. Animacja musi to uwzględniać.

## Priorytety

Najpilniejsze do poprawy w specu: pkt 1 (odrodzenie długiego węża to realny błąd reguł, nie tylko implementacji), 3, 6 i 22. Pozostałe można dopisać jako sekcję „Warunki brzegowe” z listą przypadków do testów jednostkowych silnika.

Decyzje o regułach (nie techniczne), które musi podjąć użytkownik: pkt 1, 14, 22 i 27.

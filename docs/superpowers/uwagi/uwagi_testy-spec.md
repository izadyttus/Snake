# Uwagi do testów — Taktyczny Snake online

Dotyczy: `docs/superpowers/specs/2026-11-25-snake-design.md`
Data przeglądu: 2026-11-25

## Ocena sekcji testów w specyfikacji

**Spec nie opisuje testów. Jedyna wzmianka to wiersz 112:** *„Logika gry jako czyste funkcje (…), pokryta testami — szczególnie kolizje i kara.”* Dlatego nie ma tam zbędnych testów do usunięcia. Brakuje natomiast prawie całego planu testów. W specu nie ma też kilku decyzji, bez których testów nie da się napisać jednoznacznie.

---

## 1. Problemy w specu, które blokują pisanie testów

Bez tych ustaleń testy będą sprawdzać przypadkowe zachowanie zamiast wymagań:

| # | Gdzie | Problem | Proponowane ustalenie |
|---|---|---|---|
| 1 | wiersz 112 | Brak sterowalnej losowości i czasu, więc jabłka, odrodzenie i timer są niedeterministyczne | Wstrzykiwany generator losowy z ziarnem oraz wstrzykiwany zegar |
| 2 | wiersz 78 | Nie wiadomo, czy ciało węża, który ginie w tej turze, nadal jest przeszkodą dla innych | Przy rozstrzyganiu jednoczesnym tak. Trzeba to zapisać wprost |
| 3 | wiersz 79 | Opisany jest tylko przypadek „dwa węże zginęły na jabłku”. Nie wiadomo, co gdy jeden wąż wjeżdża na jabłko i ginie z innego powodu | Martwy wąż nie je, jabłko zostaje (dowolna przyczyna śmierci) |
| 4 | wiersz 65 | „Wszyscy żywi wybrali”: czy liczy się gracz rozłączony? Jeśli tak, każda tura z rozłączonym graczem trwa pełne 10 s | Rozłączeni nie blokują wcześniejszego końca tury |
| 5 | wiersze 69, 80 | Czy pole z jabłkiem jest „wolne” przy odrodzeniu? Krok 7 (jabłka) jest przed krokiem 8 (odrodzenie) | Jabłko nie jest wolnym polem, albo jabłka dokładamy po odrodzeniu |
| 6 | wiersz 69 | „Co najmniej kilka wolnych pól” i „możliwie daleko” nie dają się sprawdzić | Liczba w konfiguracji (np. 3). „Daleko” jako maksymalizacja dystansu Manhattan |
| 7 | wiersz 64 | Brak rozstawienia dla 2 graczy (które krawędzie?) | Dla 2 graczy krawędzie naprzeciwległe, symetrycznie |
| 8 | wiersz 66 | Co, gdy brak wolnego pola na jabłko? | Jabłka dokładamy, gdy pojawi się miejsce, bez błędu |
| 9 | wiersz 86 | Ruch na turę N wysłany po jej zamknięciu albo z numerem N+1 | Odrzucany, a stan bez zmian |

Drobiazg: w wierszu 82 jest literówka „Rozešlij”.

---

## 2. Proponowane testy

### A. Silnik gry: testy jednostkowe na czystych funkcjach (priorytet krytyczny)

**Ruch i kierunek**
- Brak wyboru oznacza jazdę prosto.
- Wybór przeciwny do bieżącego kierunku działa jak prosto.
- Zmiana wyboru w trakcie tury: liczy się ostatni wybór.
- Wybór „przeciwny” jest liczony względem kierunku z poprzedniej tury, a nie względem wcześniejszego wyboru z tej samej tury. Przykład: wąż jedzie w prawo, gracz wybiera górę, potem lewo. Wynik to jazda prosto, a nie zawrót.

**Kolizje** (każdy przypadek jako osobny test na małej, ręcznie ułożonej planszy)
- Wjazd w każdą z 4 ścian.
- Wjazd we własne ciało.
- Wjazd w cudze ciało: ginie tylko wjeżdżający, a właściciel ciała żyje.
- Dwie głowy na jednym polu: giną obie. Trzy głowy na jednym polu: giną wszystkie trzy.
- Zamiana miejscami głów: giną obie.
- Wjazd w pole własnego ogona, gdy wąż nie je: przeżywa. Gdy je: ginie.
- Wjazd w pole cudzego ogona, gdy właściciel nie je: przeżywa. Gdy je: ginie.
- Wąż „goni” ogon drugiego węża w kółko przez kilka tur bez śmierci.
- Wjazd w ciało węża, który w tej samej turze ginie (zależy od ustalenia nr 2).

**Jedzenie i jabłka**
- Po zjedzeniu długość rośnie o 1, a ogon zostaje na miejscu.
- Zawsze są 2 jabłka. Nowe nigdy nie pojawia się na wężu ani na drugim jabłku.
- Dwie głowy na jabłku: obie giną, jabłko zostaje, nikt nie rośnie.
- Głowa na jabłku i śmierć z innej przyczyny: jabłko zostaje (ustalenie nr 3).
- Jeden wąż zjada oba jabłka w kolejnych turach.
- Plansza prawie pełna: brak miejsca na jabłko nie powoduje błędu (ustalenie nr 8).

**Kara za śmierć**, testy z tabeli `max(3, L − ceil(0,1·L))`:

| L | 3 | 4 | 10 | 11 | 20 | 21 | 30 |
|---|---|---|---|---|---|---|---|
| wynik | 3 | 3 | 9 | 9 | 18 | 18 | 27 |

Najważniejsze są granice: 10/11 i 20/21 pokazują zaokrąglanie w górę, a 3/4 pokazują minimum 3. Minimum 3 to dodatek Claude'a. Użytkownik mówił tylko o 10% z zaokrągleniem w górę.

**Odrodzenie**
- Wąż zginął w turze N, więc nie ma go na planszy i nie wybiera ruchu w turach N+1 i N+2. Pojawia się na koniec rozstrzygania tury N+2.
- Odrodzony wąż ma długość po karze, leży prosto, wszystkie segmenty mieści na planszy, a przed głową ma wymaganą liczbę wolnych pól.
- Brak miejsca na odrodzenie: wąż czeka kolejną turę i próba się powtarza.
- Ponowna śmierć tuż po odrodzeniu: kara liczona od długości po pierwszej karze.

**Koniec gry**
- Po turze 100 gra się kończy, a po 99 jeszcze nie.
- Wąż czekający na odrodzenie liczy się z długością po karze. Przypadek brzegowy: śmierć w turze 99 lub 100.
- Remis 2 lub 3 graczy daje współzwycięzców.
- Statystyki (zjedzone jabłka, liczba śmierci) zgadzają się z historią zdarzeń.

**Zdarzenia**
- Lista zdarzeń zawiera poprawną przyczynę śmierci: ściana, ciało, głowa w głowę, zamiana.

### B. Testy właściwości (np. fast-check): losowe ruchy, setki partii z ziarnami

Po każdej turze sprawdzamy, że:
- żadne dwa żywe segmenty nie zajmują jednego pola,
- wszystkie żywe węże są w granicach planszy,
- długość każdego węża jest ≥ 3,
- liczba jabłek wynosi 2, jeśli jest miejsce,
- jabłka nie leżą na wężach,
- partia zawsze kończy się po 100 turach bez wyjątku.

To najtańszy sposób na wyłapanie nieprzewidzianych kombinacji kolizji przy 3 graczach.

### C. Serwer: testy integracyjne z prawdziwymi klientami WebSocket i skróconą konfiguracją (np. 5 tur, limit 200 ms)

**Ukrycie ruchów** (anty-cel nr 1, priorytet krytyczny)
- Żadna wiadomość wysłana do klienta przed odsłonięciem tury nie zawiera kierunku innego gracza. Test przechwytuje cały ruch sieciowy klienta.
- Klient widzi tylko flagę „wybrał”.
- Gracz nie może wysłać ruchu za cudzego węża: tożsamość pochodzi z połączenia i tokenu, a nie z treści wiadomości.
- Ruch na turę zamkniętą lub przyszłą jest odrzucany (ustalenie nr 9).

**Tura i czas**
- Tura kończy się po limicie czasu.
- Tura kończy się wcześniej, gdy wszyscy żywi wybrali.
- Martwi gracze nie blokują tury, rozłączeni też nie (ustalenie nr 4).

**Pokój i lobby**
- Tworzenie pokoju daje kod 4 liter.
- Dołączenie kodem działa. Nieistniejący kod daje czytelny błąd.
- Czwarty gracz jest odrzucany.
- Start jest niemożliwy przy 1 graczu i możliwy tylko dla gospodarza.
- Dołączenie w trakcie partii: nowa osoba czeka i wchodzi do partii po Rewanżu.

**Rozłączenia** (anty-cel nr 2)
- Rozłączony wąż jedzie prosto, a pozostali grają dalej.
- Powrót z tokenem przywraca tego samego węża, także gdy jest martwy albo partia jest już zakończona.
- Błędny lub cudzy token nie przejmuje węża.
- Wyjście gospodarza przekazuje tę rolę kolejnemu graczowi, w lobby i na ekranie końcowym.
- Wszyscy wyszli: pokój znika po skonfigurowanym czasie (test z udawanym zegarem). Powrót przed upływem tego czasu działa.

**Rewanż**
- Pełny reset stanu, ci sami gracze i oczekujący, nadal maksymalnie 3 osoby.

**Odporność wejścia**
- Uszkodzony JSON, nieznany typ wiadomości i niepoprawny kierunek nie wywracają serwera ani pokoju.
- Pseudonim: pusty, bardzo długi, z HTML/skryptem (lista graczy w lobby to zwykle HTML, więc jest ryzyko XSS), duplikat w pokoju.

### D. Klient: E2E w Playwright, 2–3 konteksty przeglądarki

- Ścieżka główna: A tworzy pokój, B i C dołączają linkiem, A startuje, gra trwa kilka tur, pojawia się ekran końcowy i działa Rewanż.
- Zimny start serwera: serwer niedostępny lub opóźniony. Widać ekran „Budzę serwer…”, klient automatycznie ponawia połączenie i wchodzi do gry bez odświeżania strony.
- Zerwanie połączenia w trakcie gry, potem automatyczny powrót do tego samego węża po odświeżeniu (localStorage).
- Sterowanie: strzałki i WASD na komputerze. Na telefonie 4 przyciski na emulowanym widoku telefonu w pionie.
- Interfejs tury (anty-cel nr 3): licznik odlicza, znacznik „wybrał / myśli” zmienia się u wszystkich graczy, strzałka własnego wyboru pojawia się przy głowie.
- Panel wyników: numer tury „N/100” i długości zgodne ze stanem serwera.
- Układ: telefon w pionie, telefon w poziomie, komputer. Plansza mieści się w ekranie bez przewijania.

### E. Testy ręczne i niefunkcjonalne (nie automatyzować)

- Lista kontrolna wyglądu, związana z anty-celem nr 4: neon i poświata, płynne przesunięcie (~300 ms), cząsteczki przy zjedzeniu i śmierci, animacja odrodzenia.
- Płynność na realnym telefonie średniej klasy (stabilne FPS podczas efektów).
- Prawdziwa sieć: 3 osoby w różnych sieciach na darmowym hostingu, w tym pomiar czasu zimnego startu.
- Wczesny test z użytkownikiem z wiersza 61 jako sesja akceptacyjna zasad z krótką listą pytań (czy 10 s wystarcza, czy kara jest odczuwalna, czy plansza 15×15 nie jest za ciasna dla 3 graczy).

---

## 3. Testów, które nie są warte pisania

- **Porównania zrzutów ekranu efektów cząsteczkowych i animacji** są kruche i losowe. Lepsza jest ręczna lista kontrolna.
- **E2E pełnych 100 tur z prawdziwym limitem 10 s** trwałyby ponad 16 minut. Konfiguracja ma pozwalać na skrócenie partii, a pełną długość partii pokrywają testy silnika.
- **Testy rozkładu losowości** (czy jabłka są „równomiernie” rozłożone) mają małą wartość. Wystarczy niezmiennik „zawsze na wolnym polu”.
- **„Możliwie daleko od innych głów”** nie warto testować dokładnie. Wystarczy sprawdzić, że wybrane miejsce nie jest gorsze od jakiegoś łatwego do policzenia punktu odniesienia, albo zamienić to wymaganie na regułę z ustalenia nr 6.
- **Testy biblioteki WebSocket i bundlera** (ponowne łączenie na poziomie biblioteki itd.) nie są potrzebne. Wystarczy testować własną logikę ponawiania.

---

## Priorytety

1. Testy silnika A i B, razem z ustaleniami 1–3 oraz 5. To sedno gry i wiersz 112.
2. Ukrycie ruchów i rozłączenia z części C, bo pokrywają dwa najważniejsze anty-cele.
3. Ścieżka główna i zimny start z części D.
4. Reszta.

# Taktyczny Snake online — projekt

Data: 2026-11-25
Wersja 3 — uwzględnia uwagi z `docs/superpowers/uwagi/`: przegląd 1 (pliki `*-spec.md`) i przegląd 2 (pliki `*_plan.md`). Priorytet: jakość i niezawodność działania; rozszerzenia bez wpływu na działanie pominięte (YAGNI) — lista na końcu.

## Intencja i cel

Ładna wizualnie gra do „pykania” wieczorem ze znajomymi. Gracze (2–3) są każdy w swoim domu, na swoim urządzeniu, łączą się przez internet. Gra jest **turowa i taktyczna**: w każdej turze wszyscy jednocześnie i w ukryciu wybierają kierunek, po czym wszystkie węże ruszają się naraz o jedno pole. Liczy się przewidywanie ruchów przeciwników, nie refleks.

Sukces: kilka partii w ciągu wieczoru, wejście do gry przez kliknięcie linku, gra wygląda i „czuje się” dopracowanie, nic się nie wiesza ani nie blokuje.

## Cele

- Rozgrywka online dla 2–3 graczy w jednym pokoju gry.
- Jednoczesne, ukryte ruchy rozstrzygane przez serwer.
- Partia trwa 100 tur, wygrywa najdłuższy wąż.
- Działa w przeglądarce na komputerze i telefonie, bez instalacji.
- Atrakcyjna oprawa wizualna z płynnymi animacjami.
- Odporność: żaden komunikat, rozłączenie ani stan planszy nie zawiesza serwera, pokoju ani klienta.

## Poza zakresem (non-goals)

- Konta użytkowników, logowanie, trwałe rankingi.
- Matchmaking z obcymi, publiczna lista pokoi.
- Więcej niż 3 osoby w pokoju.
- Natywne aplikacje mobilne.
- Dźwięk i muzyka.
- Gra z botami / tryb solo.
- Przełączalne warianty reguł (zmieniamy tylko liczby w konfiguracji).

## Anty-cele (porażka, nawet jeśli „działa”)

- Ktokolwiek może poznać wybory przeciwników przed odsłonięciem tury.
- Rozłączenie jednego gracza przerywa, psuje lub spowalnia partię pozostałym.
- Gracze siedzą bez informacji, na co czekają (brak licznika / statusu kto już wybrał).
- Gra wygląda jak surowy prototyp (szare kwadraty, skokowy ruch).
- Jeden zły komunikat lub nietypowy stan planszy kładzie serwer (a z nim wszystkie pokoje).

## Ograniczenia

- Gracze w różnych lokalizacjach → hosting w internecie.
- **Hosting darmowy** (decyzja użytkownika). Serwer gry na darmowym planie z WebSocket (np. Render free) usypia się bez ruchu — pierwsze wejście wieczorem trwa ~30–60 s.
- **Klient (HTML/JS) na osobnym hostingu statycznym, który nie zasypia** (np. Render Static Site, GitHub Pages, Netlify). Tylko wtedy strona wczyta się natychmiast i może pokazać „Budzę serwer…”, gdy serwer gry śpi. Adres serwera gry w konfiguracji klienta. Przejście na płatny plan = zmiana konfiguracji.
- Ekrany od telefonu (pion) do komputera (poziom).

## Rozważone podejścia

| Podejście | Zalety | Wady |
|---|---|---|
| **1. Własny serwer Node.js + TypeScript (WebSocket), klient w przeglądarce (Canvas)** ✅ | Serwer autorytatywny trzyma ukryte ruchy — nikt ich nie podejrzy; rozstrzyganie tury w jednym miejscu; wspólna logika gry w TS dla serwera i testów | Trzeba utrzymać mały serwer (darmowy plan) |
| 2. Firebase/Supabase Realtime bez własnego serwera | Mniej kodu serwerowego | Ruchy w bazie czytelne dla klientów (łamie ukryte wybory), rozstrzyganie tury przez klienta lub funkcje chmurowe — kruche |
| 3. Peer-to-peer WebRTC, gracz-gospodarz | Brak serwera gry | Gospodarz widzi ruchy innych; jego wyjście kończy grę; problemy z NAT |

**Wybór: podejście 1** (decyzja Claude'a — użytkownik zostawił sposób wykonania). Powód: tylko niezależny serwer gwarantuje ukrycie ruchów do odsłonięcia, co jest sednem gry taktycznej.

## Zasady gry

### Ustalone przez użytkownika
- 2–3 graczy, każdy na swoim urządzeniu, przez internet.
- Tura: każdy wybiera kierunek, potem wszystkie węże ruszają się jednocześnie o jedno pole.
- Gra taktyczna: ruchy jednoczesne z limitem czasu.
- Partia trwa **100 tur**; wygrywa **najdłuższy wąż** po ostatniej turze.
- Po śmierci wąż **odradza się po 2 turach**, tracąc **10% długości, zaokrąglone w górę**.
- Rozłączeni gracze nie wstrzymują tury; z jednym podłączonym graczem partia toczy się do końca; pokój mieści maks. 3 osoby łącznie.
- **Ochrona przed krótkim rozłączeniem (decyzja użytkownika, przegląd 2):** przez 30 s od rozłączenia (`DISCONNECT_GRACE_MS` w konfiguracji) gracz liczy się jak podłączony — tura nie kończy się wcześniej bez niego, czeka najwyżej do terminu (10 s). Po 30 s nie wstrzymuje już tury. Przykład: Ola blokuje telefon na 20 s → kolejne tury trwają pełne 10 s, wąż Oli jedzie w tym czasie najwyżej 2–3 pola prosto.
- **Wyjście w trakcie partii (decyzja użytkownika, przegląd 2):** „Wyjdź” w trakcie partii usuwa węża gracza z planszy i z wyników. Jeśli w partii zostaje mniej niż 2 graczy (wliczając rozłączonych, którzy nie wyszli), partia kończy się od razu i pokazuje wyniki. Przykład: Ola i Kuba, Kuba wychodzi w turze 40 → koniec partii, Ola widzi ekran końcowy.

### Ustalenia szczegółowe (propozycje Claude'a, przyjęte przez użytkownika lub dopisane po przeglądzie)

**Pokój**
- Gracz tworzy pokój, dostaje link i kod. Kod: 4 litery z alfabetu bez mylących znaków (bez I, L, O), wielkość liter bez znaczenia; przy kolizji z istniejącym pokojem losowany ponownie. Nieistniejący kod → czytelny błąd „Nie ma takiego pokoju”.
- **Pojemność: maks. 3 osoby łącznie** (grający + oczekujący). Kolejna osoba → „Pokój pełny”.
- **Pseudonim:** przycinany (trim), usuwane znaki sterujące, 1–16 znaków (liczonych jako znaki, nie bajty). Duplikat w pokoju dostaje dopisek („Ola 2”). Wyświetlany wyłącznie jako tekst (nigdy `innerHTML`).
- **Kolor** węża wg kolejności wejścia do pokoju — nowa osoba dostaje najmniejszy wolny kolor, więc dwie osoby nigdy nie mają tego samego (decyzja Claude'a); dodatkowo **inicjał gracza na głowie węża**, by węże dało się rozróżnić bez rozróżniania kolorów. Gdy dwóch graczy w partii ma ten sam inicjał (np. „Ola” i „Olek”), na głowach pokazywany jest numer gracza 1–3 zamiast inicjału (decyzja Claude'a). Inicjał = pierwszy znak widoczny (cały emoji, nie jego fragment).
- **Gospodarz** = pierwszy *podłączony* członek pokoju wg kolejności dołączenia (wyliczany, nie zapisywany). Rozłączenie gospodarza od razu przekazuje rolę; gdy nikt nie jest podłączony, gospodarza nie ma.
- **Start / Rewanż:** tylko gospodarz; serwer sprawdza w chwili kliknięcia, że podłączone są ≥ 2 osoby. W partii biorą udział członkowie pokoju podłączeni w chwili startu; pozostali czekają na kolejną partię.
- **Dołączanie w trakcie partii** niemożliwe — nowa osoba czeka w pokoju i ogląda trwającą partię bez możliwości ruchu (tak jak martwy gracz w czasie oczekiwania na odrodzenie; decyzja Claude'a). Powrót po rozłączeniu do swojego węża możliwy zawsze.
- **Wyjście:** przycisk „Wyjdź” zwalnia miejsce od razu (w trakcie partii — patrz „Wyjście w trakcie partii” wyżej). Poza trwającą partią członek rozłączony dłużej niż 2 min jest usuwany z pokoju (zwalnia miejsce). W trakcie partii nie jest usuwany.
- Pokój bez podłączonych osób znika po 5 min.

**Plansza i start**
- Siatka 15×15, ściany na krawędziach (bez przenikania). Współrzędne (x, y) od 0, y w dół.
- Węże startują z długością 3 (głowa pierwsza):
  - Gracz 1: (3,4) (2,4) (1,4), kierunek →
  - Gracz 2: (11,10) (12,10) (13,10), kierunek ← (symetria środkowa względem gracza 1 — bez czołowego zderzenia na starcie)
  - Gracz 3: (7,3) (7,2) (7,1), kierunek ↓
- 2 jabłka na losowych wolnych polach.
- Przed turą 1 odliczanie „3, 2, 1” (3 s). Wybór kierunku w trakcie odliczania jest przyjmowany jako ruch na turę 1.

**Tura i czas** (liczy wyłącznie serwer)
- Tura N otwiera się w chwili rozstrzygnięcia tury N−1. Ruch na turę N można wysyłać od razu; widoczne odliczanie 10 s rusza po animacji (czas animacji `ANIM_MS` w konfiguracji): **termin = otwarcie + ANIM_MS + 10 s**. Dla tury 1 (po odliczaniu) i dla tury wznowionej po pauzie nie ma animacji, więc ANIM_MS = 0 (decyzja Claude'a).
- **Wcześniejszy koniec:** gdy wybrali wszyscy żywi *i* podłączeni gracze (w tym rozłączeni krócej niż `DISCONNECT_GRACE_MS`), ale nie wcześniej niż **otwarcie + ANIM_MS + 200 ms** (minimalny czas tury). Dzięki temu gdy nikt nie musi wybierać (np. wszyscy czekają na odrodzenie), tury przechodzą szybko, ale nie w pętli bez przerwy.
- **Brak podłączonych graczy → partia pauzuje** (timer zatrzymany). Po powrocie kogokolwiek bieżąca tura rusza z pełnym czasem.
- Wybór można zmieniać do końca tury; liczy się ostatni. Wybory są ukryte do odsłonięcia — klienci widzą tylko, *kto już wybrał*.
- Brak wyboru (także u rozłączonego) = jazda prosto.
- Wybór przeciwny do kierunku **ostatnio wykonanego ruchu** jest traktowany jak jazda prosto (np. wąż jedzie →, gracz klika ↑ potem ← → jedzie prosto).
- Ruch z numerem tury innym niż bieżący lub z innym identyfikatorem partii jest odrzucany bez zmiany stanu.

**Jedzenie**
- Głowa na polu jabłka = zjedzenie: +1 długości (ogon w tej turze zostaje na miejscu).
- Wąż, który w tej turze ginie, **nie je** — jabłko zostaje, nie liczy się do statystyk. W praktyce głowa na jabłku może zginąć tylko w zderzeniu głów (jabłko nigdy nie leży pod wężem, więc ciało nie może „przyjść” na jego pole).
- Docelowo zawsze 2 jabłka. Nowe losowane **z listy wolnych pól** (nie na wężu, nie na innym jabłku). Gdy wolnych pól brak — jabłko nie pojawia się, próba w kolejnej turze.

**Śmierć** (wszystkie kolizje rozstrzygane jednocześnie, na pozycjach po ruchu)
- Wjazd w ścianę → śmierć.
- Wjazd w dowolny segment ciała (własny lub cudzy) → śmierć wjeżdżającego. **Ciało węża, który sam ginie w tej turze, nadal zabija.**
- ≥ 2 głowy na tym samym polu → giną wszystkie.
- Zamiana miejscami dwóch głów → giną obie.
- Ogon węża, który *nie je*, zwalnia pole w tej turze (można w nie wjechać). Ogon węża, który *je*, zostaje i zabija. Decyzja „czy je” zapada **przed** sprawdzeniem kolizji, więc ogon węża, który wjechał na jabłko i zginął, też zostaje na potrzeby kolizji w tej turze.

**Kara i odrodzenie**
- Nowa długość = max(3, L − ceil(0,1·L)) — w górę zaokrąglana jest *strata*. Przykłady: 3→3, 4→3, 10→9, 11→9, 15→13, 20→18, 21→18, 30→27. Wąż o długości 3 nie traci segmentów (świadomie akceptowane).
- Wąż, który zginął w turze N, znika z planszy i nie wybiera ruchu w turach N+1 i N+2; pojawia się na końcu rozstrzygania tury N+2 i gra od tury N+3.
- **Ułożenie po odrodzeniu:** głowa na wolnym polu, przed nią w kierunku jazdy co najmniej `RESPAWN_CLEAR` = 3 wolne pola (w konfiguracji). Reszta ciała **nie musi leżeć prosto** — układana jest jako ciągła ścieżka po wolnych polach za głową (wężyk). Dzięki temu długi wąż zawsze ma szansę wrócić. Pola z jabłkami nie są wolne.
- **Wybór miejsca:** spośród możliwych ułożeń to, które maksymalizuje najmniejszą odległość Manhattan głowy od głów innych żywych węży; remis rozstrzyga RNG. Algorytm musi mieć ograniczony czas (bez nieskończonych pętli).
- Kierunek odrodzonego węża = kierunek, w który ułożona jest głowa.
- Kilka odrodzeń w jednej turze: po kolei wg kolejności dołączenia graczy; już ułożony wąż zajmuje pola.
- Brak możliwego ułożenia → wąż czeka kolejną turę i próba się powtarza.

**Koniec gry**
- Po rozstrzygnięciu tury 100 porównujemy długości; wąż oczekujący na odrodzenie liczy się z długością po karze. Równa długość → współzwycięzcy. Gracze, którzy wyszli w trakcie partii, nie są w wynikach.
- Ekran końcowy: ranking, statystyki (zjedzone jabłka, liczba śmierci), przyciski „Rewanż” (gospodarz) i „Wyjdź”.

### Kolejność rozstrzygania tury (serwer)
1. Ustal kierunek każdego żywego węża (ostatni ważny wybór lub prosto).
2. Wylicz nowe pozycje głów.
3. Ustal, które węże wjechały na jabłko.
4. Przesuń węże: ogony węży, które nie wjechały na jabłko, zwalniają pole.
5. Sprawdź kolizje jednocześnie: ściana, ciało (po przesunięciu, łącznie z ciałami ginących), ≥ 2 głowy na polu, zamiana głów.
6. Węże zabite: znikają; zapisz turę odrodzenia (N + 2), długość po karze i przyczynę śmierci. Ich jabłka zostają.
7. Wzrost dla żywych, które zjadły; zjedzone jabłka znikają.
8. Odrodź węże, których tura odrodzenia ≤ N (po kolei, wg kolejności dołączenia).
9. Uzupełnij jabłka do 2 z listy wolnych pól (po odrodzeniach).
10. Jeśli N = 100 — koniec gry. Wyślij klientom nowy stan + zdarzenia (kto zjadł, kto zginął i dlaczego, kto się odrodził).

## Sieć i niezawodność

**Protokół**
- Serwer autorytatywny; klient wysyła tylko intencje (np. „mój kierunek na turę N w partii G”). Tożsamość gracza wynika z połączenia i tokenu, nigdy z treści wiadomości.
- Każda wiadomość niesie typ; wiadomości gry niosą `gameId` i numer tury.
- Przed odsłonięciem żadna wiadomość do klienta nie zawiera cudzych wyborów.

**Odporność serwera**
- Każda przychodząca wiadomość: parsowanie w `try/catch`, walidacja schematu (typ, pola, dozwolone wartości). Niepoprawna → odrzucona, połączenie i pokój żyją dalej.
- Limit rozmiaru wiadomości (np. 4 KB) i prosty limit częstotliwości: ponad 20 wiadomości/s → nadmiar odrzucany; ponad 50/s → rozłączenie tego klienta (decyzja Claude'a). Klient nie wysyła powtórzeń z przytrzymanego klawisza (`event.repeat`) i wysyła kierunek tylko, gdy się zmienił — przytrzymana strzałka (auto-powtarzanie ~30/s) nie może rozłączyć gracza.
- Wysyłanie tylko do socketów w stanie otwartym.
- Błąd w obsłudze jednego pokoju nie może zatrzymać procesu ani innych pokoi (logowanie błędu).
- Rozstrzygnięcie tury jest idempotentne: `resolveTurn(n)` nic nie robi, gdy `n` ≠ bieżąca tura; przy wcześniejszym końcu tury timer terminu jest kasowany. Jeden timer na pokój.
- Usunięcie pokoju kasuje wszystkie jego timery.
- Losowanie zawsze z listy wolnych pól — żadnych pętli „losuj aż trafisz”.
- Heartbeat: serwer co 15 000 ms wysyła ping; brak odpowiedzi przez 30 000 ms → połączenie uznane za zerwane (wartości w konfiguracji). To też chroni przed zamykaniem bezczynnych połączeń przez proxy hostingu.
- Stan w pamięci serwera (bez bazy). Restart serwera kończy partie — akceptowalne.

**Połączenie i powrót (klient)**
- Token gracza zapisany w `localStorage` **osobno dla każdego kodu pokoju**. Dostęp do `localStorage` w `try/catch` z zapasem w pamięci (np. tryb prywatny Safari).
- Nowe połączenie z tym samym tokenem przejmuje węża i zamyka stare (np. druga karta).
- Po każdym (ponownym) połączeniu serwer wysyła pełny stan: plansza, numer tury, **pozostały czas w ms** (nie znacznik czasu — zegary urządzeń się różnią), kto wybrał, mój bieżący wybór. Klient przeskakuje do tego stanu bez odtwarzania zaległych animacji. Licznik liczony od lokalnego terminu wyliczonego z pozostałego czasu (działa też po powrocie karty z tła).
- Nowy stan w trakcie animacji: bieżąca animacja kończy się natychmiast, potem animowany jest nowy stan.
- **Zimny start:** gdy serwer nie odpowiada, ekran „Budzę serwer…” z animacją i ponawianie z rosnącym odstępem. Po ~90 s bez sukcesu: „Nie udało się połączyć” z przyciskiem „Spróbuj ponownie”.
- Token wskazuje nieistniejący pokój (wygasł / restart serwera) → komunikat „Pokój wygasł” i powrót do ekranu startowego, bez pętli łączenia.
- Pokój o tym kodzie istnieje, ale tokenu w nim nie ma (kod wylosowany ponownie po wygaśnięciu starego pokoju) → klient usuwa stary token i pokazuje ekran dołączania z polem pseudonimu (decyzja Claude'a).
- Wykrycie zerwanego połączenia (heartbeat / zdarzenie zamknięcia / powrót ze stanu uśpienia) → automatyczne ponowne łączenie.
- **Podtrzymanie darmowego serwera:** darmowy hosting może usypiać usługę po ~15 min bez przychodzących żądań HTTP, a nie wiadomo, czy ramki WebSocket się liczą. Dlatego klient, który jest w pokoju, wywołuje `GET /health` co 5 min. Koszt pomijalny, a serwer nie zaśnie w trakcie lobby ani partii.

## Wygląd i odczucia (decyzja Claude'a)

Poniższy kierunek to propozycja. Wygląd jest główną wartością gry, a użytkownik nie widział jeszcze żadnej makiety. Dlatego po teście zasad, a przed dopracowaniem grafiki, użytkownik wybiera spośród 2–3 wariantów wyglądu (zrzuty lub klikalny prototyp). Dopiero wybrany wariant jest dopracowywany.

**Wybór użytkownika (2026-12-01):** wariant A — neon na ciemnym tle (makieta `docs/superpowers/mockups/variant-a.html`), bez dodatkowych uwag. Odrzucone: B (papierowy, płaski), C (retro LCD). Opis poniżej obowiązuje.

- **Styl:** neon na ciemnym tle — ciemna, delikatnie widoczna siatka, węże w żywych kolorach graczy (np. cyjan, magenta, limonka) z poświatą, inicjał gracza na głowie.
- **Animacja tury:** po odsłonięciu wszystkie węże płynnie przesuwają się o pole (~300 ms). Wąż, który je, rośnie (ogon stoi w miejscu).
- **Efekty:** rozbłysk cząsteczek przy zjedzeniu; rozpad węża na cząsteczki przy śmierci; „pojawianie się” przy odrodzeniu.
- **Interfejs tury:** okrągły licznik czasu, przy każdym graczu znacznik „wybrał / myśli” i „rozłączony”, strzałka własnego wyboru przy głowie, odliczanie „3, 2, 1” przed startem. Wybór przeciwny do kierunku jazdy jest pokazywany jako strzałka „prosto” (tak, jak zostanie wykonany), a nie jako zawracanie.
- **Martwy gracz:** zamiast przycisków kierunku komunikat „Odrodzenie za 2 tury” / „Odrodzenie za 1 turę”. **Osoba czekająca na partię:** komunikat „Oglądasz — dołączysz w następnej partii”.
- **Długie pseudonimy** (np. z dopiskiem „ 2” ponad 16 znaków) ucinane w interfejsie z „…”.
- **Panel wyników:** długości graczy na żywo, numer tury „37/100”.
- **Sterowanie:** komputer — strzałki/WASD (z `preventDefault`, ale nie gdy fokus jest w polu tekstowym); telefon — 4 duże przyciski kierunku pod planszą (`touch-action: manipulation`, bez zoomu przy szybkim stukaniu).
- **Skalowanie:** plansza mieści się w ekranie bez przewijania; przeliczenie przy zmianie rozmiaru/obrocie; Canvas z uwzględnieniem `devicePixelRatio` (ostry obraz).
- **Język interfejsu:** polski.
- **Ekrany:** start (pseudonim → „Stwórz pokój” / „Dołącz kodem”), pokój (lista graczy, kod i link do skopiowania, „Start” dla gospodarza, „Wyjdź”), gra, ekran końcowy, „Budzę serwer…”, błędy („Pokój pełny”, „Nie ma takiego pokoju”, „Pokój wygasł”, „Nie udało się połączyć”).

## Testy

Logika gry to czyste funkcje: (stan, ruchy, RNG) → (nowy stan, zdarzenia). **Generator losowy z ziarnem jest wstrzykiwany, a czas w testach serwera kontrolują fałszywe timery Vitest** (`vi.useFakeTimers()` podmienia też `Date.now`) — testy są deterministyczne bez osobnej abstrakcji zegara.

**A. Silnik — testy jednostkowe (priorytet 1)**, każdy przypadek na małej, ręcznie ułożonej planszy:
- Ruch: brak wyboru = prosto; przeciwny = prosto; liczy się ostatni wybór; „przeciwny” względem ostatnio wykonanego ruchu.
- Kolizje: każda z 4 ścian; własne ciało; cudze ciało (ginie tylko wjeżdżający); 2 i 3 głowy na polu; zamiana głów; własny/cudzy ogon gdy właściciel nie je (przeżywa) i gdy je (ginie); gonienie cudzego ogona przez kilka tur; ciało ginącego węża nadal zabija; A i B giną głowami na jabłku — ogon A zostaje, C wjeżdża w niego i ginie, jabłko zostaje.
- Jedzenie: +1 i ogon stoi; zawsze 2 jabłka, nigdy na wężu/jabłku; ≥ 2 głowy na jabłku — giną, jabłko zostaje, nikt nie rośnie; brak wolnych pól — bez błędu.
- Kara: tabela L → wynik: 3→3, 4→3, 10→9, 11→9, 20→18, 21→18, 30→27.
- Odrodzenie: nieobecność w turach N+1, N+2, pojawienie na końcu N+2; długość po karze; `RESPAWN_CLEAR` wolnych pól przed głową; **długi wąż (np. 25) odradza się zwinięty**; nie na jabłku; dwa odrodzenia w jednej turze się nie nakładają; brak miejsca → czeka i próbuje dalej; ponowna śmierć — kara od długości po pierwszej karze; kierunek po odrodzeniu.
- Koniec gry: po turze 99 trwa, po 100 koniec; śmierć w turze 99/100 liczona z długością po karze; remis 2 i 3 graczy; statystyki zgodne ze zdarzeniami; przyczyny śmierci w zdarzeniach.

**B. Testy właściwości (fast-check) — setki partii z losowymi ruchami i ziarnami.** Po każdej turze: żadne dwa segmenty żywych węży na jednym polu; wszystko w granicach planszy; długość ≥ 3; jabłka nie na wężach; 2 jabłka, gdy jest miejsce; partia zawsze kończy się po 100 turach bez wyjątku.

**C. Serwer — testy integracyjne z prawdziwymi klientami WebSocket i skróconą konfiguracją** (np. 5 tur, limit 200 ms, udawany zegar tam, gdzie się da):
- Ukrycie ruchów: przechwycony cały ruch do klienta nie zawiera cudzego kierunku przed odsłonięciem; nie da się wysłać ruchu za cudzego węża; ruch na złą turę / złą partię odrzucony.
- Tura: koniec po terminie; wcześniejszy koniec gdy wszyscy wybrali, ale nie przed minimalnym czasem; martwi nie blokują; brak podwójnego rozstrzygnięcia; pauza gdy nikt nie jest podłączony; wybór w trakcie odliczania liczy się na turę 1.
- Okres ochronny: B rozłączony od 10 s, A wybrał → tura czeka do terminu; B rozłączony od 31 s, A wybrał → tura kończy się po czasie minimalnym; A wybrał, a okres ochronny B mija w trakcie tury → tura kończy się w chwili jego upływu.
- Wyjście w trakcie partii: 2 graczy, B wychodzi w turze 40 → koniec partii, wyniki tylko z A; 3 graczy, C wychodzi → partia trwa, węża C nie ma na planszy ani w wynikach.
- Ignorowane wybory: od osoby czekającej, martwego gracza i w lobby — nie liczą się do „wszyscy wybrali”. Podwójne kliknięcie Start → jedna partia (jeden `gameId`).
- Pokój: kod 4 liter; dołączenie kodem (także małymi literami i ze spacjami); zły kod → błąd; 4. osoba → „Pokój pełny”; Start tylko gospodarz i przy ≥ 2 podłączonych; osoba czekająca wchodzi w Rewanżu; kolory: A(0), B(1), C(2), A wychodzi, D dołącza → kolor 0, nigdy dwa identyczne.
- Kod pokoju istnieje, ale token nie → odpowiedź inna niż „Pokój wygasł” (klient przechodzi do ekranu dołączania).
- Rozłączenia: wąż rozłączonego jedzie prosto, reszta gra; powrót z tokenem przywraca węża (także martwego i po końcu partii); zły token nie przejmuje węża; druga karta zamyka pierwszą; gospodarz przechodzi na kolejnego; pusty pokój znika po czasie, a powrót przed upływem działa; usunięcie pokoju kasuje timery.
- Odporność: zły JSON, nieznany typ, zły kierunek, za duża wiadomość — serwer i pokój żyją; pseudonim pusty / za długi / z HTML / duplikat.
- Limit: 30 wiadomości w 1 s → nadmiar odrzucony, połączenie żyje (kolejny `ping` → `pong`); 60 w 1 s → rozłączenie (kod 1008).

**Klient — testy jednostkowe:**
- Wejście: `keydown` z `repeat: true` nie wysyła wiadomości; ten sam kierunek dwa razy z rzędu → jedna wiadomość; pisanie w polu pseudonimu nie steruje wężem.
- Inicjał: dla „👨‍👩‍👧 Ola” cały emoji (`Intl.Segmenter`), nie fragment; „Ola” i „Olek” w jednej partii → numery 1 i 2.
- Stan: powrót karty z tła → licznik z czasu serwera, bez zaległych animacji.

**D. E2E (Playwright), minimalny zestaw:**
- Ścieżka główna: A tworzy pokój, B i C dołączają linkiem, A startuje, kilka tur, ekran końcowy, Rewanż. Po drodze sprawdzany interfejs tury (anty-cel „gracze wiedzą, na co czekają”): licznik maleje, po kliknięciu A u B pojawia się „wybrał” przy A.
- Przytrzymana strzałka przez 2 s → gracz nie zostaje rozłączony, jego wybór jest widoczny.
- Zimny start: serwer niedostępny → „Budzę serwer…” → serwer wstaje → klient wchodzi bez odświeżania.
- Zerwanie połączenia i odświeżenie strony → powrót do tego samego węża.
- Jeden przebieg na emulowanym telefonie w pionie: plansza bez przewijania, przyciski kierunku działają.

**E. Ręcznie (lista kontrolna):** wygląd i animacje (neon, płynny ruch, cząsteczki, odrodzenie); płynność na średnim telefonie; partia 3 osób w różnych sieciach na darmowym hostingu z pomiarem zimnego startu; lobby otwarte > 20 min bez gry — serwer nie zasypia; **wczesny test zasad z użytkownikiem** po zbudowaniu silnika i prostego klienta, przed dopracowaniem grafiki (czy 10 s wystarcza, czy kara jest odczuwalna, czy 15×15 nie jest za ciasne).

**Świadomie nie testujemy:** zrzutów ekranu animacji i cząsteczek (kruche), pełnych 100 tur z 10 s w E2E (pokrywa silnik), rozkładu losowości, dokładnego „możliwie daleko” (wystarczy reguła maks. odległości), bibliotek WebSocket/bundlera.

## Do decyzji wykonawcy

- Struktura projektu (np. monorepo: `shared/` z czystą logiką gry, `server/`, `client/`), bundler (np. Vite), biblioteka WebSocket, biblioteka walidacji.
- Renderowanie: Canvas 2D lub lekka biblioteka (np. PixiJS) — byle efekty działały płynnie na telefonie.
- Dokładne kolory, czcionki, czasy animacji.
- Konkretne darmowe platformy (serwer z WebSocket + statyczny hosting klienta) i sposób wdrożenia.
- Algorytm układania zwiniętego węża przy odrodzeniu (z ograniczonym czasem działania).
- Wszystkie parametry w jednym miejscu konfiguracji: rozmiar planszy, pozycje startowe, liczba tur, limit czasu, `ANIM_MS`, minimalny czas tury, % kary, minimalna długość, `RESPAWN_CLEAR`, liczba jabłek, czas wygaśnięcia pokoju, czas usunięcia rozłączonego członka, heartbeat, limity wiadomości, `DISCONNECT_GRACE_MS`, odstęp podtrzymania `/health`, adres serwera.

## Uwagi z przeglądu świadomie pominięte (YAGNI)

- Osobne kryteria akceptacji w formacie „dane / gdy / wtedy” — rolę tę pełni lista testów powyżej.
- Przełączalne warianty reguł — zmieniamy tylko liczby; reguły weryfikuje wczesny test z użytkownikiem.
- Testy zrzutów ekranu, rozkładu losowości, pełnych partii w E2E oraz E2E na wielu układach ekranu (zostaje jeden przebieg mobilny + lista ręczna).

# Przegląd 2 — testy

Dotyczy: `docs/superpowers/specs/2026-11-25-snake-design.md` (wersja 2)
Data przeglądu: 2026-11-25
Cel: sprawdzić, czy wersja 2 speca da się jednoznacznie przetestować i czy lista testów pokrywa wszystkie funkcje, cele i anty-cele.
Numery linii według speca przed wprowadzeniem decyzji z tego przeglądu.

## Ocena ogólna

Wersja 2 ma pełną sekcję testów (l. 173–202) i większość blokerów z przeglądu 1 jest rozwiązana. Zostało kilka miejsc bez liczb albo bez zdefiniowanego zachowania. Jeden test opisuje sytuację, która nie może się zdarzyć. Największy brak: anty-cel „gracze nie wiedzą, na co czekają” (l. 35) nie ma żadnego testu automatycznego.

## 1. Blokery testowalności

| # | Gdzie | Problem | Proponowane ustalenie |
|---|---|---|---|
| 1 | l. 143 | Limit częstotliwości nie ma liczby, więc test nie zna progu | 20/s: nadmiar odrzucany; 50/s: rozłączenie (**wprowadzone, decyzja Claude'a**) |
| 2 | l. 89, 91 | Nie wiadomo, ile wynosi ANIM_MS dla tury 1 i dla tury po pauzie. Test terminu tury 1 może oczekiwać 10 000 ms albo 10 300 ms | 0 ms (**wprowadzone, decyzja Claude'a**) |
| 3 | l. 64, 90 | Test „rozłączeni nie blokują” sprawdzałby zachowanie, które użytkownik właśnie zmienił | Okres ochronny 30 s (**wprowadzone, decyzja użytkownika**) |
| 4 | l. 76 | Brak zachowania dla „Wyjdź” w trakcie partii | Wąż znika, przy < 2 graczach koniec partii (**wprowadzone, decyzja użytkownika**) |
| 5 | l. 180, l. 99 | Test „śmierć na jabłku z innej przyczyny — jabłko zostaje” jest **niewykonalny**. Jabłko nigdy nie leży pod wężem, a ciało nie może „przyjść” na pole, na którym wcześniej nie było węża. Głowa na jabłku może więc zginąć tylko w zderzeniu głów | Zastąpić testem: A i B giną głowami na jabłku, ogon A zostaje, C wjeżdża w ten ogon i ginie, jabłko zostaje |
| 6 | l. 149 | „~15 s”, „~30 s” to wartości przybliżone | Dokładne liczby w konfiguracji (15 000 / 30 000 ms), testy z udawanym zegarem |
| 7 | l. 175 | „Wstrzykiwany zegar” | Wystarczą fałszywe timery Vitest (`vi.useFakeTimers()` podmienia też `Date.now`). Osobna abstrakcja zegara jest zbędna (rekomendacja) |

## 2. Testy do dopisania

**A. Silnik**
- Zamiana testu z blokera 5.

**C. Serwer (integracyjne / pokój z udawanym zegarem)**
- Okres ochronny: B rozłączony od 10 s, A wybrał, więc tura czeka do terminu. B rozłączony od 31 s, A wybrał, więc tura kończy się po czasie minimalnym.
- Wyjście w trakcie partii: przy 2 graczach B wychodzi w turze 40, phase = `over`, a wyniki zawierają tylko A. Przy 3 graczach C wychodzi, partia trwa dalej, węża C nie ma na planszy ani w wynikach.
- Limit: 30 wiadomości w 1 s, nadmiar zostaje odrzucony, a połączenie żyje (kolejny `ping` → `pong`). 60 w 1 s → rozłączenie (kod 1008).
- Podwójne kliknięcie Start daje jedną partię (jeden `gameId`).
- Wybór od osoby czekającej, martwego gracza i przed startem jest ignorowany i nie liczy się do „wszyscy wybrali”.
- Kod pokoju istnieje, ale token nie: odpowiedź jest inna niż „Pokój wygasł”, klient przechodzi do ekranu dołączania.
- Kolory: A(0), B(1), C(2), A wychodzi, D dołącza i dostaje kolor 0. Nigdy nie ma dwóch identycznych kolorów.

**Klient (jednostkowe)**
- Inicjał: dla „👨‍👩‍👧 Ola” cały emoji (`Intl.Segmenter`), nie fragment. Gracze „Ola” i „Olek” w jednej partii mają na głowach numery 1 i 2.
- Wejście: zdarzenie `keydown` z `repeat: true` nie wysyła wiadomości. Ten sam kierunek dwa razy z rzędu daje jedną wiadomość.

**D. E2E**
- Ścieżka główna sprawdza też interfejs tury (anty-cel l. 35): licznik maleje, a po kliknięciu A u B pojawia się „wybrał” przy A.
- Przytrzymana strzałka przez 2 s: gracz nie zostaje rozłączony, a jego wybór jest widoczny.

## 3. Pokrycie celów i anty-celów

| Cel / anty-cel | Test |
|---|---|
| Ukryte ruchy (l. 15, 33) | C: ukrycie ruchów |
| 100 tur, najdłuższy wygrywa (l. 16) | A: koniec gry; B: zawsze kończy się po 100 |
| Rozłączenie nie psuje partii (l. 34) | C: rozłączenia + **nowy** test okresu ochronnego |
| Gracze wiedzą, na co czekają (l. 35) | **brak w specu** → dopisać do E2E ścieżki głównej |
| Wygląd (l. 36) | E: lista ręczna |
| Zły komunikat nie kładzie serwera (l. 37) | C: odporność + **nowy** test limitu |
| Telefon i komputer (l. 17) | D: przebieg mobilny |

## 4. Testy niewarte pisania

Bez zmian względem przeglądu 1. Dochodzi jeden test do usunięcia lub zastąpienia: l. 180 „śmierć na jabłku z innej przyczyny” (bloker 5).

## Decyzje

- **Użytkownika:** okres ochronny 30 s; wyjście w trakcie partii.
- **Claude'a:** progi limitu 20/50 na s; ANIM_MS = 0 dla tury 1 i po pauzie; fałszywe timery zamiast własnego zegara (rekomendacja, nie wpisane do speca).

## Priorytety

1. Zastąpić niewykonalny test (bloker 5) i dopisać testy okresu ochronnego oraz wyjścia w trakcie partii.
2. Testy limitu i przytrzymanego klawisza. Bez nich gracz może zostać rozłączony przez zwykłe przytrzymanie strzałki.
3. Interfejs tury w E2E (anty-cel bez testu).
4. Reszta (kolory, inicjały, nieznany token).

Decyzje, na które czeka użytkownik: brak.

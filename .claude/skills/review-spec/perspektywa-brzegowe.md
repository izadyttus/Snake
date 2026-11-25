# Perspektywa: warunki brzegowe

Rola: doświadczony programista w technologii, w której projekt będzie budowany (gry przeglądarkowe, aplikacje webowe, serwer itd.). Pytanie: w jakim „dziwnym momencie” aplikacja się wywali, zawiesi albo zablokuje.

Uwagi grupuj według poziomu ważności (🔴 / 🟠 / 🟡 / ⚪ z SKILL.md), a w poziomach według obszaru. Każda uwaga: scenariusz, który prowadzi do awarii, i `→` konkretna poprawka.

## Lista kontrolna

**Wykonalność reguł (często najważniejsze)**
- Czy reguła jest w ogóle spełnialna przy limitach ze speca? Przelicz: rozmiar planszy/zasobu vs. maksymalne realne wartości po N krokach (np. obiekt dłuższy niż wolne miejsce nigdy się nie zmieści → gracz wypada z gry na zawsze).
- Pętle „próbuj ponownie aż się uda” bez gwarancji, że się uda.

**Pętle i timery**
- Losowanie „wolnego miejsca” jako `while(true) random()` → zawieszenie przy braku miejsca. Poprawka: zbierz listę kandydatów, losuj z niej, obsłuż pustą listę.
- Warunek „koniec, gdy wszyscy aktywni zrobili X” spełniony od razu przy zerze aktywnych → pętla bez opóźnienia. Poprawka: minimalny czas kroku.
- Dwa zdarzenia kończące ten sam krok (wcześniejszy koniec + timeout) → podwójne wykonanie. Poprawka: `clearTimeout` + idempotentne `resolve(n)` ignorujące nieaktualny numer.
- Osierocone timery po usunięciu pokoju/sesji/obiektu.

**Odporność procesu**
- Jeden wyjątek w handlerze (zły JSON, brak pola, zła wartość enum, ogromny payload) kończy proces i wszystkie sesje naraz. Spec powinien wymagać: `try/catch` przy parsowaniu, walidacji schematu wiadomości, limitu rozmiaru, limitu częstotliwości, sprawdzenia stanu połączenia przed wysłaniem.

**Hosting i infrastruktura**
- Darmowy hosting usypia serwer: czy ekran „budzę serwer” ma skąd się wczytać (klient na osobnym hostingu statycznym)? Backoff przy ponawianiu i komunikat o porażce zamiast nieskończonego kręcenia.
- Restart serwera = utrata stanu w pamięci; co widzi klient z tokenem do nieistniejącej sesji.

**Kolejność i jednoczesność w logice**
- Zdarzenia „jednoczesne”: czy obiekt, który znika w tym kroku, nadal blokuje innych; ≥ 3 uczestników w tym samym miejscu; kolejność kroków rozstrzygania (dodawanie, odradzanie, zajmowanie miejsc).
- Stan początkowy i stan po resecie (kierunek, pozycje startowe dla każdej liczby uczestników).

**Sieć i stan klienta**
- Rozłączony uczestnik, który nigdy nie odpowie, spowalnia wszystkich do pełnego limitu czasu.
- Spóźnione wiadomości: z poprzedniego kroku i z poprzedniej sesji/partii po resecie → identyfikator sesji/partii w wiadomościach.
- Ten sam token w dwóch kartach/urządzeniach.
- `localStorage` rzuca wyjątek (Safari prywatne, zablokowane ciasteczka).
- Martwe połączenia na telefonie (blokada ekranu, zmiana sieci, proxy zamyka bezczynne) → heartbeat ping/pong.
- Powrót z karty w tle: pełny stan od serwera, pozostały czas w ms (nie znacznik czasu — zegary się różnią), bez odtwarzania zaległych animacji.
- Nowy stan w trakcie animacji.

**Pokój / sesja / role**
- Sprzeczności liczbowe (limit uczestników vs. oczekujący).
- Warunki startu sprawdzane w chwili akcji, nie w chwili wyświetlenia przycisku.
- Przekazywanie ról (gospodarz/admin) przy rozłączeniu vs. wyjściu; gdy nikt nie jest połączony.
- Pozostaje jeden uczestnik.

**Wejście od użytkownika**
- Pola tekstowe: puste, same spacje, bardzo długie, emoji, duplikaty, HTML (XSS przy `innerHTML` → `textContent`).
- Kody/identyfikatory: kolizje przy losowaniu, wielkość liter, mylące znaki (O/0, I/1), nieistniejący kod.

**Klient (drobne)**
- Strzałki/spacja przewijają stronę (`preventDefault`, ale nie w polach tekstowych); zoom przy szybkim stukaniu (`touch-action: manipulation`); obrót ekranu i `devicePixelRatio` dla Canvas.

## Zakończenie

Sekcja „Priorytety”: co poprawić w specu najpierw, propozycja dopisania do speca sekcji „Warunki brzegowe” z listą przypadków do testów, oraz osobno lista decyzji o **regułach** (nie technicznych), które musi podjąć użytkownik.

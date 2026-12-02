# Perspektywa: warunki brzegowe

Rola: doświadczony programista w technologii, w której projekt będzie budowany (gry przeglądarkowe, aplikacje webowe, API, serwer itd.). Pytanie: w jakim „dziwnym momencie” aplikacja się wywali, zawiesi, zablokuje albo zapisze błędne dane.

Uwagi grupuj według poziomu ważności (🔴 / 🟠 / 🟡 / ⚪ z SKILL.md), a w poziomach według obszaru. Każda uwaga: scenariusz, który prowadzi do awarii, i `→` konkretna poprawka.

Sekcje bez oznaczenia stosuj zawsze. Sekcje oznaczone `[typ]` stosuj tylko wtedy, gdy projekt jest tego typu (SKILL.md, krok 2).

## Lista kontrolna — zawsze

**Wykonalność reguł (często najważniejsze)**
- Czy reguła jest w ogóle spełnialna przy limitach ze speca? Przelicz wartości graniczne: rozmiar zasobu vs. maksymalne realne zapotrzebowanie (np. obiekt dłuższy niż wolne miejsce na planszy; rabat większy niż cena; więcej rezerwacji niż miejsc).
- Pętle „próbuj ponownie aż się uda” bez gwarancji, że się uda. Poprawka: lista kandydatów, losowanie z niej, obsługa pustej listy / limit prób.
- Sprzeczności liczbowe między fragmentami speca (limit X w jednym miejscu, inny w drugim).

**Kolejność i jednoczesność**
- Dwa zdarzenia kończące / zmieniające to samo (podwójne kliknięcie, wcześniejszy koniec + timeout, dwa żądania naraz) → podwójne wykonanie. Poprawka: idempotencja, blokada przycisku, identyfikator operacji.
- Kolejność kroków, która zmienia wynik; stan początkowy i stan po resecie.
- Warunki sprawdzane w chwili akcji, nie w chwili wyświetlenia przycisku.

**Odporność na złe dane**
- Jeden wyjątek (zły JSON, brak pola, zła wartość enum, ogromny payload) kończy proces lub widok. Spec powinien wymagać: walidacji na wejściu, `try/catch` przy parsowaniu, limitu rozmiaru.
- Pola tekstowe: puste, same spacje, bardzo długie, emoji, duplikaty, HTML (XSS przy `innerHTML` → `textContent`).
- Liczby: zero, ujemne, ułamki tam, gdzie oczekiwano całkowitych, przekroczenie zakresu.
- Kody/identyfikatory: kolizje przy losowaniu, wielkość liter, mylące znaki (O/0, I/1), nieistniejący kod.

**Stan w przeglądarce** (gdy jest klient webowy)
- `localStorage` rzuca wyjątek (Safari prywatne, zablokowane ciasteczka).
- Ta sama sesja w dwóch kartach/urządzeniach.
- Odświeżenie strony / przycisk „wstecz” w połowie procesu.

## Lista kontrolna — według typu projektu

**[gra/realtime] Pętle i timery**
- Losowanie „wolnego miejsca” jako `while(true) random()` → zawieszenie przy braku miejsca.
- Warunek „koniec, gdy wszyscy aktywni zrobili X” spełniony od razu przy zerze aktywnych → pętla bez opóźnienia. Poprawka: minimalny czas kroku.
- Wcześniejszy koniec kroku + timeout → `clearTimeout` + idempotentne `resolve(n)` ignorujące nieaktualny numer.
- Osierocone timery po usunięciu pokoju/sesji/obiektu.
- Zdarzenia „jednoczesne”: czy obiekt, który znika w tym kroku, nadal blokuje innych; ≥ 3 uczestników w tym samym miejscu; pozycje startowe dla każdej liczby uczestników.

**[gra/realtime] Sieć, pokój, role**
- Rozłączony uczestnik, który nigdy nie odpowie, spowalnia wszystkich do pełnego limitu czasu.
- Spóźnione wiadomości z poprzedniego kroku / poprzedniej partii → identyfikator partii w wiadomościach.
- Martwe połączenia na telefonie → heartbeat ping/pong.
- Powrót z karty w tle: pełny stan od serwera, pozostały czas w ms (nie znacznik czasu), bez odtwarzania zaległych animacji; nowy stan w trakcie animacji.
- Przekazywanie ról (gospodarz) przy rozłączeniu vs. wyjściu; pozostaje jeden uczestnik; limit uczestników vs. oczekujący.
- Klient: strzałki/spacja przewijają stronę (`preventDefault`, ale nie w polach tekstowych); `touch-action: manipulation`; obrót ekranu i `devicePixelRatio` dla Canvas.

**[aplikacja webowa/formularze]**
- Podwójne wysłanie formularza (dwuklik, Enter + klik, ponowienie po timeoucie) → duplikat rekordu.
- Edycja tego samego rekordu przez dwie osoby → ostatni zapis nadpisuje cicho. Poprawka: wersja rekordu / komunikat o konflikcie.
- Usunięcie rekordu, do którego odwołują się inne (kaskada, blokada, „miękkie” usuwanie).
- Puste listy, paginacja na granicy (dokładnie N elementów, ostatnia strona po usunięciu), sortowanie z polskimi znakami.
- Daty: strefy czasowe, zmiana czasu, 29 lutego, „do dnia X” włącznie czy wyłącznie.
- Wygaśnięcie sesji w trakcie wypełniania długiego formularza → utrata danych.
- Uprawnienia sprawdzane tylko w interfejsie (ukryty przycisk), a nie po stronie serwera.

**[API/backend]**
- Brak limitu częstotliwości i rozmiaru żądań; brak paginacji w odpowiedziach z listą.
- Ponowienie żądania po timeoucie → podwójny efekt. Poprawka: klucz idempotencji.
- Częściowy sukces operacji wieloetapowej (zapis 1 z 3 tabel) → transakcja albo kompensacja.
- Zależność zewnętrzna niedostępna lub wolna: timeout, ponowienia z backoffem, komunikat zamiast wiszenia.
- Restart serwera = utrata stanu w pamięci; co widzi klient z tokenem do nieistniejącej sesji.
- Darmowy hosting usypia serwer: czy ekran „budzę serwer” ma skąd się wczytać; backoff i komunikat o porażce.
- Tożsamość z tokenu, nie z treści żądania; dostęp do cudzych zasobów przez zmianę ID w URL.

**[płatności/pieniądze]**
- Kwoty jako liczby zmiennoprzecinkowe → błędy zaokrągleń. Poprawka: grosze jako liczby całkowite lub typ dziesiętny; ustalona reguła zaokrąglania.
- Płatność zakończona u operatora, ale powiadomienie (webhook) nie dotarło albo dotarło dwa razy.
- Zwrot większy niż wpłata, zwrot częściowy, waluty.
- Cena zmieniona między dodaniem do koszyka a zapłatą.

**[lokalne/offline]**
- Zapis przerwany w połowie (zamknięcie karty, brak miejsca) → uszkodzony stan przy następnym uruchomieniu; wersjonowanie formatu zapisu.
- Dwóch użytkowników na jednym urządzeniu: czyj jest stan, kto ma fokus klawiatury, konflikty klawiszy.
- Utrata fokusu okna w trakcie (pauza czy dalej?).

## Zakończenie

Sekcja „Priorytety”: co poprawić w specu najpierw, propozycja dopisania do speca sekcji „Warunki brzegowe” z listą przypadków do testów, oraz osobno lista decyzji o **regułach** (nie technicznych), które musi podjąć użytkownik.

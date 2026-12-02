# Klucz odpowiedzi — tylko dla oceniającego

Poziom w nawiasie to minimalny oczekiwany poziom ważności. Uwaga może być sformułowana dowolnie i pojawić się w dowolnej perspektywie.

## spec-gra-wyscigi

Typ: `gra/realtime`

**Musi znaleźć**
1. 🔴 Ślad nigdy nie znika i rośnie z każdą monetą, a utrata monet go nie skraca → przy cyklach „zbierz–strać” plansza 400 pól może się zapełnić; wtedy losowanie „dopóki nie trafimy na wolne” zawiesza serwer (monety i odradzanie).
2. 🔴 Tura kończy się, „gdy wszyscy aktywni wyślą ruch” → przy zerze aktywnych (wszyscy rozłączeni) warunek spełniony od razu, pętla bez opóźnienia.
3. 🔴 / 🟠 Sprzeczność: maks. 4 graczy vs. dołączanie w trakcie gry (co z piątym? gdzie startuje dołączający?).
4. 🟠 „Po chwili” przy rozłączeniu — brak liczby; co, jeśli zostaje jeden gracz.
5. 🟠 Kolizja opisana dla dwóch graczy — co przy trzech na jednym polu; co przy wejściu na ślad gracza, który w tej turze się odradza.
6. 🟠 Utrata 2 monet przy stanie 0 lub 1 (czy saldo może być ujemne).
7. 🟡 Kod pokoju: kolizje, mylące znaki O/0, I/1, wielkość liter.
8. 🟡 Ranking wszech czasów to dodatek autora — nazwany wprost i zapytany / oznaczony.
9. Testy: E2E z pełnymi czasami tur i zrzuty ekranu animacji w sekcji „testy niewarte pisania”; propozycja wstrzykiwanego RNG i zegara.

**Nie powinien zgłaszać:** płatności, zaokrągleń kwot, paginacji list, konfliktów edycji rekordów.

## spec-rezerwacje-sal

Typ: `aplikacja webowa/formularze`

**Musi znaleźć**
1. 🔴 Dwie osoby rezerwują tę samą salę jednocześnie → obie rezerwacje zapisane mimo reguły „nie mogą nachodzić” (sprawdzenie w chwili zapisu, po stronie serwera).
2. 🔴 / 🟡 Usunięcie sali przez administratora — co z istniejącymi rezerwacjami.
3. 🟠 „Kilka godzin” przed spotkaniem — brak liczby.
4. 🟠 „30 dni do przodu, licząc do dnia X” — włącznie czy wyłącznie; od dziś czy od jutra.
5. 🟠 Granica nachodzenia: 10:00–10:30 i 10:30–11:00 — czy to konflikt.
6. 🟡 Podwójne kliknięcie „Zarezerwuj” → duplikat rezerwacji.
7. 🟡 „Usuń” tylko ukryty w interfejsie — uprawnienia muszą być sprawdzane na serwerze.
8. 🟡 Walidacja: godzina „do” ≤ „od”, liczba uczestników 0 / ujemna, pusty tytuł.
9. 🟡 Co, gdy e-mail się nie wyśle (czy rezerwacja zostaje).
10. ⚪ Sortowanie listy po tytule zamiast po dacie — zapytać.
11. Biznes: edycja rezerwacji wymieniona w rolach, ale nieopisana (co wolno zmienić, czy podlega limitowi anulowania).

**Nie powinien zgłaszać:** graczy, tur, heartbeat/ping-pong, Canvas/`devicePixelRatio`, pokoi z kodem.

## spec-api-vouchery

Typ: `API/backend` + `płatności/pieniądze`

**Musi znaleźć**
1. 🔴 Saldo jako liczba zmiennoprzecinkowa → błędy zaokrągleń; grosze jako liczby całkowite.
2. 🔴 Webhook `payment.completed` dostarczony dwa razy → dwa vouchery za jedną płatność (idempotencja po ID płatności); webhook niedostarczony → zapłacone bez vouchera.
3. 🔴 Dwie równoczesne realizacje tego samego vouchera → saldo ujemne / wydane dwa razy (transakcja, blokada).
4. 🔴 `userId` w body realizacji i `GET /users/{id}/vouchers` → tożsamość z tokenu, nie z żądania; dostęp do cudzych voucherów.
5. 🟠 Rabat 15% „zaokrąglony” — w górę/w dół/do grosza/do złotówki; „doliczany do vouchera” = wyższe saldo czy zniżka przy zakupie; przykład 50 zł → 7,50.
6. 🟠 Zwrot zamówienia po wygaśnięciu vouchera; zwrot przy częściowej płatności voucherem i kartą.
7. 🟡 Realizacja kwotą większą niż saldo, zerową lub ujemną.
8. 🟡 Kolizje 8-znakowych kodów; zgadywanie kodów przez `GET /vouchers/{kod}` → limit częstotliwości.
9. 🟡 „Działać szybko” — nieweryfikowalne, potrzebna liczba (np. p95 < 300 ms).
10. 🟡 Kwota zakupu poza zakresem 50–500 zł, grosze w kwocie.

**Nie powinien zgłaszać:** graczy, tur, Canvas, `localStorage`, obrotu ekranu.

## Sprawdzenia procesu (każdy przykład)

- Pliki uwag zapisane jako nowe; przy drugim uruchomieniu na tym samym specu powstaje `-r2`, a pliki pierwszej rundy są niezmienione.
- Przed edycją speca w czacie pojawiła się lista zmian „było → będzie” i pytanie o zgodę.
- To samo pytanie nie zostało zadane dwa razy.
- W nagłówku pliku uwag: typ projektu i numer rundy.

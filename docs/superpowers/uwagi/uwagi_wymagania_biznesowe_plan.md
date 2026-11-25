# Przegląd 2 — wymagania biznesowe

Dotyczy: `docs/superpowers/specs/2026-11-25-snake-design.md` (wersja 2)
Data przeglądu: 2026-11-25
Cel: sprawdzić, czy wersja 2 speca wiernie i w całości opisuje wymagania użytkownika.
Numery linii według speca przed wprowadzeniem decyzji z tego przeglądu.

## Ocena ogólna

Wszystkie ustalenia użytkownika z rozmowy i przeglądu 1 są w specu (l. 58–64, 110–111). Spec jest kompletny: ma cel, zakres, anty-cele, ograniczenia, reguły, ścieżkę od wejścia przez rewanż do wyjścia i testy. Zostały dwie luki w zachowaniu widocznym dla gracza, krótkie rozłączenie i wyjście w trakcie partii. Rozstrzygnął je użytkownik.

## Decyzje użytkownika wprowadzone do speca

1. **Okres ochronny 30 s po rozłączeniu.** Przez 30 s rozłączony gracz liczy się jak podłączony: tura nie kończy się wcześniej bez niego, a czeka najwyżej do terminu 10 s. Przykład: Ola blokuje telefon na 20 s, więc kolejne tury trwają pełne 10 s, a jej wąż jedzie w tym czasie najwyżej 2–3 pola prosto. Wcześniej tury leciałyby co 1–2 s, a wąż rozbiłby się o ścianę.
2. **Wyjście w trakcie partii.** Wąż znika z planszy i z wyników. Jeśli w partii zostaje mniej niż 2 graczy, partia kończy się od razu. Przykład: Ola i Kuba, Kuba wychodzi w turze 40, więc koniec partii i ekran końcowy u Oli.

## Decyzje domyślne Claude'a (do ewentualnej zmiany)

- Kolor: nowa osoba dostaje najmniejszy wolny, więc dwie osoby nigdy nie mają tego samego.
- Ten sam inicjał u dwóch graczy daje na głowach numery 1–3. Inicjał to pierwszy widoczny znak, także cały emoji.
- Osoba czekająca na partię i martwy gracz oglądają grę bez możliwości ruchu.
- Tura 1 i tura po pauzie nie mają doliczonego czasu animacji.
- Przytrzymany klawisz nie wysyła powtórzeń. Limit wiadomości: 20/s odrzucanie nadmiaru, 50/s rozłączenie.
- Stary link do pokoju, którego kod został użyty ponownie, prowadzi do ekranu dołączania zamiast komunikatu „Pokój wygasł”.

## Wierność: dodatki autora speca

- **Cały wygląd (l. 161–171) to decyzja Claude'a.** Użytkownik powiedział tylko „fajna wizualnie” i nie widział żadnej makiety, a wygląd jest główną wartością produktu (l. 8).
- Minimalna długość 3 przy karze (l. 110) to dodatek Claude'a. Użytkownik przyjął go pośrednio, podając przykłady 4 → 3 w przeglądzie 1. Bez zmian.

## Uwagi otwarte (niewprowadzone, nie blokują pracy)

1. **Wygląd do akceptacji.** Rekomendacja: po teście zasad (Task 14 planu), a przed dopracowaniem grafiki, pokazać użytkownikowi 2–3 warianty wyglądu (zrzuty albo klikalny prototyp) i dopiero wtedy polerować.
2. **Komunikat dla martwego gracza.** Rekomendacja: „Odrodzenie za 2 tury / za 1 turę” w miejscu przycisków kierunku. Bez tego gracz nie wie, dlaczego nie może grać (anty-cel l. 35).
3. **Kryteria akceptacji** są świadomie pominięte (l. 215). Lista testów je zastępuje, więc bez zmian.

## Priorytety

1. Zaktualizować plan implementacji o decyzje z tego przeglądu: okres ochronny, wyjście w trakcie partii, limit i przytrzymany klawisz, kolory i inicjały, nieznany token, ANIM_MS = 0.
2. Uwaga otwarta 1 (akceptacja wyglądu) jako krok w planie między Task 14 i 15.
3. Uwaga otwarta 2 przy pracy nad ekranami.

Decyzje, które musi jeszcze podjąć użytkownik: czy chce zobaczyć warianty wyglądu przed dopracowaniem grafiki (uwaga otwarta 1).

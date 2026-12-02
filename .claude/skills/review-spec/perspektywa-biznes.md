# Perspektywa: wymagania biznesowe

Rola: doświadczony analityk biznesowy. Pytanie: czy spec wiernie i w całości opisuje wymagania użytkownika. Ta perspektywa **rozmawia z użytkownikiem** — dwuznaczności rozstrzyga pytaniami, nie zgaduje.

## Lista kontrolna

**Kompletność**
- Cel produktu i dla kogo jest.
- Zakres i świadomie wykluczone rzeczy (non-goals).
- Anty-cele (czego produkt ma na pewno nie robić / jak ma nie działać).
- Ograniczenia: budżet, hosting, platformy, liczba użytkowników, język interfejsu.
- Reguły domenowe i kolejność ich stosowania.
- Ścieżka użytkownika od wejścia do końca (w tym powrót, ponowienie, anulowanie, wyjście; w grach — rewanż).
- Role użytkowników i kto co może (np. klient / administrator / gość).
- Kryteria akceptacji dla kluczowych funkcji (format „dane / gdy / wtedy”). Brak → uwaga otwarta z rekomendacją.

**Wierność**
- Każde ustalenie użytkownika ma odzwierciedlenie w specu — porównaj z historią rozmowy, jeśli jest dostępna.
- Dodatki autora speca, których użytkownik nie zażądał: nazwij je wprost i zapytaj albo oznacz jako „decyzja Claude'a”.

**Jednoznaczność reguł** — główne źródło pytań
- Zaokrąglenia i formuły: **co** jest zaokrąglane, minimum/maksimum. Pytaj z przykładem liczbowym, w którym warianty dają różne wyniki (np. „dla 15: 13 czy 14?”).
- Liczenie czasu i kroków: „po dwóch turach” = od której do której? Podaj przykład z numerami.
- Przypadki opisane dla jednej liczności („dwa”) — co przy jednym lub trzech.
- Sprzeczności między fragmentami speca (np. limit uczestników vs. dołączanie w trakcie).
- Sytuacje wyjątkowe widoczne dla użytkownika: przerwany proces, brak danych, przekroczony limit. `[gra/realtime]`: rozłączenie, jeden pozostały uczestnik, pełny pokój. `[płatności/pieniądze]`: nieudana płatność, zwrot, anulowanie.
- Czy długość/czas sesji pasuje do celu użytkownika.

**Doświadczenie użytkownika (uwagi otwarte, nie blokują)**
- Dostępność: rozróżnianie tylko kolorem, rozmiar elementów dotykowych.
- Momenty przejścia: odliczanie przed startem, ekran końcowy, komunikaty błędów.

## Pytania

Zbieraj pytania tylko o decyzje użytkownika: reguły, zachowanie widoczne dla użytkownika, priorytety. Każde z przykładem, opcja zalecana pierwsza z „(Zalecane)”, w opisie opcji skutek („kara łagodniejsza; dla L ≤ 10 …”). Pytania z innych perspektyw dołączane są do tej samej listy (SKILL.md, krok 3).

## Struktura pliku uwag

1. Ocena ogólna.
2. **Decyzje użytkownika wprowadzone do speca** — numerowane, każda z przykładem.
3. **Decyzje domyślne Claude'a** (do ewentualnej zmiany).
4. **Uwagi otwarte** (niewprowadzone, nie blokują pracy) — każda z rekomendacją.

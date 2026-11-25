# Uwagi do wymagań biznesowych — Taktyczny Snake online

Data: 2026-11-25
Dotyczy: `docs/superpowers/specs/2026-11-25-snake-design.md`

## Ocena ogólna

Spec dobrze opisuje wymagania biznesowe: cel, zakres i non-goals, anty-cele, ograniczenie darmowego hostingu, zasady gry i kolejność rozstrzygania tury. Wszystkie ustalenia użytkownika zostały oddane wiernie. Kilka reguł dało się zrozumieć na dwa sposoby — zostały rozstrzygnięte z użytkownikiem i dopisane do specu.

## Decyzje użytkownika wprowadzone do specu

1. **Kara za śmierć** — w górę zaokrąglana jest *strata*: nowa długość = max(3, L − ceil(0,1·L)). Przykłady: 15 → 13, 10 → 9, 4 → 3.
2. **Pauza po śmierci** — wąż, który zginął w turze N, nie gra w turach N+1 i N+2, wraca od tury N+3 (np. śmierć w turze 10 → gra od tury 13). Doprecyzowano krok 8 rozstrzygania tury.
3. **Rozłączony gracz nie wstrzymuje tury** — wcześniejsze zakończenie tury liczy tylko żywych i podłączonych graczy. Bez tego rozłączenie spowalniałoby grę pozostałym (sprzeczne z anty-celem).
4. **Jeden podłączony gracz** — partia toczy się normalnie do tury 100.
5. **Pojemność pokoju** — maks. 3 osoby łącznie (grający + oczekujący na rewanż); kolejna osoba dostaje komunikat „Pokój pełny”. Usuwa sprzeczność między limitem 3 graczy a możliwością czekania na rewanż.
6. **Śmierć na polu jabłka** — jabłko zostaje, gdy zginie na nim choćby jeden wąż (wcześniej opisany był tylko przypadek dwóch węży); nie liczy się do statystyk.
7. **Tania śmierć przy długości 3** — wąż o długości 3 nie traci segmentów; zaakceptowane świadomie.
8. **Długość partii** — 100 tur po maks. 10 s (ok. 8–18 min) potwierdzone jako odpowiednie.

## Decyzje domyślne Claude'a (do ewentualnej zmiany)

- Czas tury liczy serwer; odliczanie rusza po zakończeniu animacji poprzedniej tury; ruch, który dotrze po terminie, jest ignorowany.
- Pseudonim 1–16 znaków; powtórzony w pokoju dostaje dopisek (np. „Ola 2”). Kolor węża wg kolejności wejścia do pokoju.
- Pusty pokój znika po 5 minutach (wartość w konfiguracji).
- Interfejs w języku polskim.

## Uwagi otwarte (niewprowadzone, nie blokują pracy)

1. **Brak kryteriów akceptacji** — spec nie zawiera kryteriów akceptacji dla poszczególnych funkcji. Rekomendacja: dopisać listę scenariuszy w formacie „dane / gdy / wtedy”, szczególnie dla kolizji, kary za śmierć i ponownego połączenia.
2. **Rozróżnienie kolorów** — węże rozróżnia tylko kolor (cyjan, magenta, limonka). Rekomendacja: wyświetlać przy głowie węża inicjał gracza, aby osoby z zaburzeniami widzenia barw mogły rozróżnić węże.
3. **Odliczanie przed startem** — spec nie określa, czy przed pierwszą turą jest odliczanie „3, 2, 1”.

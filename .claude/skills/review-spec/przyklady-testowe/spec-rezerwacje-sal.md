# Rezerwacje sal konferencyjnych — specyfikacja

## Cel

Wewnętrzna aplikacja webowa dla pracowników biura (ok. 80 osób). Pracownik rezerwuje jedną z 5 sal na wybrany dzień i godziny.

## Role

- Pracownik: tworzy, edytuje i anuluje swoje rezerwacje.
- Administrator: zarządza salami i widzi wszystkie rezerwacje.

## Formularz rezerwacji

- Pola: sala (lista), data, godzina od, godzina do, tytuł spotkania, liczba uczestników.
- Rezerwacja jest możliwa w godzinach 8:00–18:00, w blokach po 30 minut.
- Liczba uczestników nie może przekroczyć pojemności sali.
- Po kliknięciu „Zarezerwuj” rezerwacja jest zapisywana i pracownik dostaje e-mail z potwierdzeniem.
- Przycisk „Usuń” jest widoczny tylko dla autora rezerwacji.

## Reguły

- Rezerwacje nie mogą na siebie nachodzić.
- Rezerwację można anulować najpóźniej kilka godzin przed spotkaniem.
- Rezerwację można założyć maksymalnie 30 dni do przodu, licząc do dnia X.
- Administrator może usunąć salę.

## Widoki

- Lista moich rezerwacji, po 20 na stronę, sortowana po tytule.
- Kalendarz sali na tydzień.

## Testy

- Testy jednostkowe walidacji formularza.

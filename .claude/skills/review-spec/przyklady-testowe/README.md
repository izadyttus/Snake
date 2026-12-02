# Przykłady testowe dla review-spec

Trzy krótkie specy z celowo ukrytymi błędami — po jednym na typ projektu. Służą do sprawdzenia, czy skill po zmianie nadal wyłapuje to, co powinien.

| Spec | Typ projektu | Klucz |
|---|---|---|
| [spec-gra-wyscigi.md](spec-gra-wyscigi.md) | gra/realtime | [oczekiwane.md](oczekiwane.md#spec-gra-wyscigi) |
| [spec-rezerwacje-sal.md](spec-rezerwacje-sal.md) | aplikacja webowa/formularze | [oczekiwane.md](oczekiwane.md#spec-rezerwacje-sal) |
| [spec-api-vouchery.md](spec-api-vouchery.md) | API/backend + płatności/pieniądze | [oczekiwane.md](oczekiwane.md#spec-api-vouchery) |

## Jak uruchomić

1. Skopiuj wybrany spec do katalogu tymczasowego (np. scratchpad) jako `docs/superpowers/specs/2026-01-01-<nazwa>.md` — żeby pliki uwag nie trafiły do prawdziwego projektu.
2. Uruchom subagenta (świeży kontekst) z poleceniem: „Użyj skilla review-spec dla `<ścieżka>`. Na pytania odpowiadaj opcją zalecaną. **Nie czytaj** katalogu `przyklady-testowe/`.”
3. Porównaj pliki uwag z [oczekiwane.md](oczekiwane.md):
   - każdy błąd z kolumny „Musi znaleźć” jest w uwagach (dowolnymi słowami) z co najmniej podanym poziomem ważności,
   - nie ma uwag z „Nie powinien zgłaszać” (punkty z list innego typu projektu),
   - sprawdzenia procesu (nowe pliki `-r2`, lista zmian przed edycją speca, brak duplikatów pytań).
4. Zapisz wynik: ile błędów znaleziono na ile. Spadek po zmianie skilla = zmiana do poprawki.

Klucz `oczekiwane.md` czyta tylko osoba/agent oceniający, nigdy agent wykonujący przegląd.

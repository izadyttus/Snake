---
name: review-spec
description: Use when the user asks to review, check or audit a specification or design document (spec) before implementation — test coverage, edge cases / boundary conditions ("czy aplikacja się nie wywali"), or business requirements. Polish triggers: "przejrzyj spec", "sprawdź speca", "review speca", "warunki brzegowe", "wymagania biznesowe", "czy testy są dobrze opisane".
argument-hint: "<ścieżka do speca> [testy|brzegowe|biznes]"
---

# Przegląd specyfikacji z trzech perspektyw

Przegląd speca **przed** implementacją, z trzech perspektyw:

| Perspektywa | Rola | Pytanie | Lista kontrolna |
|---|---|---|---|
| `testy` | doświadczony tester | Czy spec opisuje testy, czy są zbędne, jakie testy pokryją funkcje? | [perspektywa-testy.md](perspektywa-testy.md) |
| `brzegowe` | programista z doświadczeniem w danej technologii | Gdzie aplikacja wywali się albo zablokuje „w dziwnym momencie”? | [perspektywa-brzegowe.md](perspektywa-brzegowe.md) |
| `biznes` | analityk biznesowy | Czy spec wiernie i w całości opisuje wymagania użytkownika? | [perspektywa-biznes.md](perspektywa-biznes.md) |

**Zasada główna:** każda uwaga wskazuje miejsce w specu (numer linii), opisuje konkretny problem i proponuje konkretne ustalenie. Uwaga bez propozycji to tylko narzekanie.

## Argumenty

- Pierwszy argument: ścieżka do speca. Brak → poszukaj w `docs/superpowers/specs/` i weź najnowszy; jeśli jest kilka kandydatów, zapytaj.
- Drugi argument (opcjonalny): `testy`, `brzegowe` lub `biznes` — tylko ta perspektywa. Brak → wszystkie trzy.

## Przebieg

1. **Przeczytaj spec z numerami linii** (Read) i rozejrzyj się po projekcie (czy jest już kod, testy, inne specy). Zanotuj, co pochodzi od użytkownika, a co jest dodatkiem autora speca (jeśli jest dostępna historia rozmowy/brainstormu — sprawdź ją).
2. **Określ typ projektu** — jeden lub kilka: `gra/realtime`, `aplikacja webowa/formularze`, `API/backend`, `płatności/pieniądze`, `lokalne/offline`. Typ wybiera, które sekcje list kontrolnych stosujesz (sekcje oznaczone `[typ]`; sekcje bez oznaczenia stosujesz zawsze). Punkty z sekcji innego typu pomijasz — nie szukasz „rozłączonego gracza” w formularzu zamówień.
3. **Przejdź perspektywy:**
   - **Dwie lub trzy perspektywy i dostępne narzędzie Agent** → uruchom w jednej wiadomości osobnego subagenta na każdą perspektywę (równolegle). Każdy dostaje: ścieżkę speca, typ projektu, ścieżkę swojej listy kontrolnej, rolę z tabeli i notatkę z kroku 1 (co jest od użytkownika, co dodatkiem). Każdy zwraca: projekt uwag w strukturze swojej listy kontrolnej oraz osobną listę kandydatów na pytania do użytkownika. Subagenci **nie edytują speca i nie zapisują plików** — robisz to Ty w krokach 6–7.
   - **Jedna perspektywa albo brak narzędzia Agent** → przeczytaj jej listę kontrolną i przejdź spec sam, w roli z tabeli.
4. **Zbierz pytania do użytkownika z wszystkich perspektyw w jedną listę i usuń duplikaty.** Ta sama luka zwykle wychodzi w każdej perspektywie — pytaj o nią raz. Pytaj tylko o decyzje, które należą do użytkownika (reguły, zachowanie widoczne dla użytkownika końcowego, priorytety). Decyzje czysto techniczne rozstrzygnij sam jako rekomendację.
5. **Zadaj pytania przez AskUserQuestion** (maks. 4 na wywołanie, w razie potrzeby kilka rund). Każde pytanie: konkretny przykład liczbowy lub scenariusz, opcja zalecana na pierwszym miejscu z dopiskiem „(Zalecane)”, w opisie opcji skutek dla użytkownika.
6. **Zmiany w specu — najpierw lista, potem zgoda, potem edycja.**
   1. Pokaż w czacie listę planowanych zmian: numer, miejsce (`l. 42`), treść „było → będzie”, źródło (`decyzja użytkownika` albo `decyzja Claude'a` — drobna luka uzupełniona rozsądnym domyślnym ustawieniem).
   2. Zapytaj przez AskUserQuestion: „Wprowadzić wszystkie (Zalecane)” / „Tylko decyzje użytkownika” / „Nic — tylko pliki uwag”. Inny wybór (np. „bez 3 i 5”) przyjdzie jako „Other”.
   3. Wprowadź (Edit) wyłącznie zaakceptowane zmiany; decyzje Claude'a oznacz w specu dopiskiem „(decyzja Claude'a)”. Pozostałe uwagi zostają tylko w plikach uwag.
7. **Zapisz uwagi** — jeden **nowy** plik na perspektywę (format niżej).
8. **Podsumuj w czacie** krótko: ścieżki plików, liczba uwag krytycznych na perspektywę, co zmieniłeś w specu, które decyzje wciąż czekają na użytkownika.

## Format pliku uwag

Ścieżka: `docs/superpowers/uwagi/uwagi_<perspektywa>-<nazwa-speca>.md`, gdzie `<perspektywa>` to `testy`, `warunki_brzegowe` lub `wymagania_biznesowe`, a `<nazwa-speca>` to nazwa pliku speca bez daty i rozszerzenia (np. `2026-11-25-snake-design.md` → `snake-design`).

**Każdy przegląd to nowe pliki.** Jeśli plik o tej nazwie już istnieje, zapisz kolejną rundę jako `…-<nazwa-speca>-r2.md`, potem `-r3.md` itd. (pierwszy wolny numer). Istniejących plików uwag nie edytujesz i nie dopisujesz do nich — możesz je przeczytać, żeby w ocenie ogólnej napisać, co od poprzedniej rundy poprawiono.

Każdy plik ma części w tej kolejności:

1. **Nagłówek:** tytuł, `Dotyczy: <ścieżka speca>`, `Data przeglądu: <RRRR-MM-DD>`, `Typ projektu: <typ>`, `Runda: <n>` (i plik poprzedniej rundy, jeśli jest), cel przeglądu w jednym zdaniu.
2. **Ocena ogólna:** 2–4 zdania — czy spec jest gotowy do tej perspektywy, największy brak.
3. **Uwagi** w strukturze z listy kontrolnej danej perspektywy. Każda uwaga: numer, miejsce (`l. 65` albo „brak w specu”), problem, `→` proponowane ustalenie. Poziomy ważności tam, gdzie lista kontrolna je przewiduje:
   - 🔴 **Krytyczne** — aplikacja się wysypie, zablokuje, albo reguły są wewnętrznie sprzeczne.
   - 🟠 **Niejednoznaczne** — dwie osoby zaimplementują to inaczej.
   - 🟡 **Ważne** — realny problem, ale lokalny.
   - ⚪ **Drobne.**
4. **Decyzje użytkownika** wprowadzone do speca (jeśli były pytania), **decyzje Claude'a** do ewentualnej zmiany oraz zmiany zaproponowane, ale **odrzucone** przez użytkownika w kroku 6.
5. **Priorytety:** numerowana lista, co poprawić najpierw, i osobno: które decyzje (nie techniczne) musi jeszcze podjąć użytkownik.

Odwołuj się do numerów linii speca **sprzed** edycji z kroku 6 i zaznacz to w nagłówku („Numery linii według speca przed wprowadzeniem decyzji”).

## Testowanie skilla

Po każdej zmianie tego skilla uruchom go na przykładach z [przyklady-testowe/](przyklady-testowe/README.md) i porównaj wynik z kluczem `oczekiwane.md`.

## Częste błędy

| Błąd | Zamiast tego |
|---|---|
| Ogólniki („warto przemyśleć obsługę błędów”) | Konkretny scenariusz + konkretne ustalenie |
| To samo pytanie zadane trzy razy, osobno w każdej perspektywie | Krok 4: jedna lista pytań bez duplikatów |
| Pytanie użytkownika o szczegół techniczny (np. `clearTimeout`) | Rozstrzygnij sam, zapisz jako rekomendację |
| Ciche przyjęcie dodatku autora speca jako wymagania | Nazwij go wprost: „X to dodatek Claude'a, użytkownik mówił tylko o Y” |
| Edycja speca od razu po pytaniach | Krok 6: lista zmian → zgoda → edycja tylko zaakceptowanych |
| Dopisanie nowej rundy do istniejącego pliku uwag | Nowy plik `-r2`, `-r3`… |
| Uwagi z list kontrolnych innego typu projektu (gracze, tury w aplikacji CRUD) | Krok 2: stosuj tylko sekcje swojego typu i sekcje ogólne |
| Subagent edytuje spec albo zapisuje pliki | Subagenci zwracają tylko projekt uwag i pytania |
| Lista 50 równorzędnych uwag | Poziomy ważności i sekcja „Priorytety” |

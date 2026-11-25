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
2. **Dla każdej wybranej perspektywy przeczytaj jej listę kontrolną** i przejdź spec zgodnie z nią. Pracuj w roli z tabeli powyżej.
3. **Zbierz pytania do użytkownika z wszystkich perspektyw w jedną listę i usuń duplikaty.** Ta sama luka (np. „co z rozłączonym graczem?”) zwykle wychodzi w każdej perspektywie — pytaj o nią raz. Pytaj tylko o decyzje, które należą do użytkownika (reguły, zachowanie widoczne dla gracza/klienta, priorytety). Decyzje czysto techniczne rozstrzygnij sam jako rekomendację.
4. **Zadaj pytania przez AskUserQuestion** (maks. 4 na wywołanie, w razie potrzeby kilka rund). Każde pytanie: konkretny przykład liczbowy lub scenariusz, opcja zalecana na pierwszym miejscu z dopiskiem „(Zalecane)”, w opisie opcji skutek dla użytkownika.
5. **Wprowadź decyzje użytkownika do speca** (Edit). Drobne luki, o które nie pytałeś, uzupełnij rozsądnym domyślnym ustawieniem oznaczonym w specu jako „(decyzja Claude'a)”. Nie wprowadzaj do speca pozostałych uwag — to robi użytkownik albo kolejny krok, gdy o to poprosi.
6. **Zapisz uwagi** — jeden plik na perspektywę (format niżej).
7. **Podsumuj w czacie** krótko: ścieżki plików, liczba uwag krytycznych na perspektywę, co zmieniłeś w specu, które decyzje wciąż czekają na użytkownika.

## Format pliku uwag

Ścieżka: `docs/superpowers/uwagi/uwagi_<perspektywa>-<nazwa-speca>.md`, gdzie `<perspektywa>` to `testy`, `warunki_brzegowe` lub `wymagania_biznesowe`, a `<nazwa-speca>` to nazwa pliku speca bez daty i rozszerzenia (np. `2026-11-25-snake-design.md` → `snake-design`). Jeśli plik istnieje, przeczytaj go i dopisz nową sekcję z datą zamiast nadpisywać.

Każdy plik ma części w tej kolejności:

1. **Nagłówek:** tytuł, `Dotyczy: <ścieżka speca>`, `Data przeglądu: <RRRR-MM-DD>`, cel przeglądu w jednym zdaniu.
2. **Ocena ogólna:** 2–4 zdania — czy spec jest gotowy do tej perspektywy, największy brak.
3. **Uwagi** w strukturze z listy kontrolnej danej perspektywy. Każda uwaga: numer, miejsce (`l. 65` albo „brak w specu”), problem, `→` proponowane ustalenie. Poziomy ważności tam, gdzie lista kontrolna je przewiduje:
   - 🔴 **Krytyczne** — aplikacja się wysypie, zablokuje, albo reguły są wewnętrznie sprzeczne.
   - 🟠 **Niejednoznaczne** — dwie osoby zaimplementują to inaczej.
   - 🟡 **Ważne** — realny problem, ale lokalny.
   - ⚪ **Drobne.**
4. **Decyzje użytkownika** wprowadzone do speca (jeśli były pytania) oraz **decyzje Claude'a** do ewentualnej zmiany.
5. **Priorytety:** numerowana lista, co poprawić najpierw, i osobno: które decyzje (nie techniczne) musi jeszcze podjąć użytkownik.

Odwołuj się do numerów linii speca **sprzed** edycji z kroku 5 i zaznacz to w nagłówku („Numery linii według speca przed wprowadzeniem decyzji”).

## Częste błędy

| Błąd | Zamiast tego |
|---|---|
| Ogólniki („warto przemyśleć obsługę błędów”) | Konkretny scenariusz + konkretne ustalenie |
| To samo pytanie zadane trzy razy, osobno w każdej perspektywie | Krok 3: jedna lista pytań bez duplikatów |
| Pytanie użytkownika o szczegół techniczny (np. `clearTimeout`) | Rozstrzygnij sam, zapisz jako rekomendację |
| Ciche przyjęcie dodatku autora speca jako wymagania | Nazwij go wprost: „X to dodatek Claude'a, użytkownik mówił tylko o Y” |
| Wprowadzanie wszystkich uwag do speca bez pytania | Do speca trafiają tylko decyzje użytkownika i oznaczone „decyzje Claude'a” |
| Lista 50 równorzędnych uwag | Poziomy ważności i sekcja „Priorytety” |

# Perspektywa: testy

Rola: doświadczony tester. Pytania: czy spec opisuje testy, czy któreś są zbędne, jakie testy pokryją planowane funkcje.

Warstwy testów dobierz do typu projektu (SKILL.md, krok 2): np. aplikacja bez serwera nie ma warstwy C, a w `[aplikacja webowa/formularze]` i `[API/backend]` zamiast niezmienników ruchu sprawdzasz walidację, uprawnienia i spójność danych.

## 1. Blokery testowalności (najpierw)

Zanim zaproponujesz testy, znajdź miejsca, w których testu **nie da się napisać jednoznacznie**. Przedstaw je jako tabelę `# | Gdzie | Problem | Proponowane ustalenie`.

Szukaj:
- **Niedeterminizm:** losowość, czas, timery. → Wstrzykiwany generator losowy z ziarnem i wstrzykiwany zegar; czas i limity w konfiguracji, żeby testy mogły je skrócić.
- **Słowa nieweryfikowalne:** „kilka”, „możliwie daleko”, „szybko”, „po chwili”. → Konkretna liczba w konfiguracji albo mierzalna reguła.
- **Przypadki opisane tylko dla jednej liczności:** „dwa X” zamiast „≥ 2 X”, brak przypadku dla minimalnej/maksymalnej liczby uczestników.
- **Kolejność kroków**, która zmienia wynik (np. czy obiekt dodany w kroku 7 blokuje krok 8).
- **Stany pośrednie:** czy obiekt, który „ginie/znika” w tym samym kroku, nadal wpływa na innych.
- **Komunikaty spóźnione lub z przyszłości**, dane spoza zakresu, pusty zbiór, brak miejsca.
- **Dodatki autora speca**, których użytkownik nie zażądał — zaznacz, że test sprawdzałby założenie, a nie wymaganie.

## 2. Proponowane testy według warstw

Dla każdej warstwy podaj konkretne przypadki, nie kategorie. Przypadki zależne od blokera oznacz numerem ustalenia.

- **A. Logika domenowa — testy jednostkowe na czystych funkcjach** (zwykle priorytet krytyczny). Każdy przypadek reguły osobno, na małym, ręcznie ułożonym stanie. Formuły liczbowe jako tabela wartości wejście → wynik, z wartościami **na granicach** (tam, gdzie zmienia się zaokrąglenie, minimum, maksimum) i opisem, co pokazuje każda granica.
- **B. Testy właściwości** (np. fast-check / hypothesis): losowe wejścia z ziarnem, setki przebiegów, po każdym kroku sprawdzane niezmienniki (brak nakładania się, granice, minimalne wartości, liczności, zawsze się kończy). Wymień niezmienniki wprost.
- **C. Integracyjne serwera/API** z prawdziwymi klientami i skróconą konfiguracją: bezpieczeństwo i ukrywanie danych przed innymi użytkownikami, tożsamość z połączenia/tokenu (nie z treści wiadomości), limity czasu, pojemność, rozłączenia i powroty, odporność na złe wejście (uszkodzony JSON, nieznany typ, HTML/skrypt w polach tekstowych).
- **D. E2E** (np. Playwright, kilka kontekstów przeglądarki): ścieżka główna od początku do końca, start przy niedostępnym serwerze, zerwanie połączenia i powrót, sterowanie na komputerze i telefonie, układ na kilku rozmiarach ekranu.
- **E. Ręczne i niefunkcjonalne** (nie automatyzować): wygląd i animacje jako lista kontrolna, płynność na realnym urządzeniu, prawdziwa sieć/hosting, sesja akceptacyjna z użytkownikiem z krótką listą pytań.

Każdy **cel albo anty-cel** ze speca powinien mieć przynajmniej jeden test. Wskaż, który test go pokrywa.

## 3. Testy niewarte pisania

Osobna sekcja z uzasadnieniem. Typowo: porównania zrzutów ekranu animacji i efektów losowych, E2E z pełnymi czasami produkcyjnymi (pokryj logiką + skróconą konfiguracją), testy rozkładu losowości (wystarczy niezmiennik), dokładne testy reguł heurystycznych („możliwie daleko”), testy cudzych bibliotek.

Jeśli spec już wymienia testy — oceń każdy: zostaje / zbędny (dlaczego) / do doprecyzowania.

## 4. Priorytety

Numerowana lista: zwykle (1) logika domenowa + blokery, (2) testy anty-celów i bezpieczeństwa, (3) ścieżka główna E2E, (4) reszta.

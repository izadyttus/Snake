# Przegląd 2 — warunki brzegowe

Dotyczy: `docs/superpowers/specs/2026-11-25-snake-design.md` (wersja 2)
Data przeglądu: 2026-11-25
Cel: znaleźć w wersji 2 momenty, w których gra się wywali, zablokuje albo zachowa niezgodnie z anty-celami.
Numery linii według speca przed wprowadzeniem decyzji z tego przeglądu.

## Ocena ogólna

Krytyczne problemy z przeglądu 1 (odrodzenie długiego węża, pętle losowania, pętla tur, podwójne rozstrzygnięcie, odporność serwera, hosting klienta) są rozwiązane w specu. Nowe ryzyka wynikają głównie z połączenia dwóch reguł: rozłączeni nie wstrzymują tury, a serwer rozłącza za zbyt wiele wiadomości. Razem sprawiają, że zwykłe zachowania gracza (zablokowanie telefonu, przytrzymanie klawisza) kończą się utratą węża albo rozłączeniem.

## 🔴 Krytyczne

**1. Przytrzymana strzałka rozłącza gracza (l. 143, l. 168).**
Klawisz przytrzymany w przeglądarce generuje `keydown` z automatycznym powtarzaniem, ok. 30 razy na sekundę. Jeśli każde zdarzenie wysyła `dir`, gracz przekracza limit częstotliwości i serwer go rozłącza. Zdarza się to zupełnie normalnie, gdy ktoś „trzyma” kierunek.
→ Klient ignoruje `event.repeat` i wysyła kierunek tylko wtedy, gdy się zmienił. Serwer powyżej 20/s odrzuca nadmiar, a rozłącza dopiero powyżej 50/s. **Wprowadzone (decyzja Claude'a).**

**2. Krótkie rozłączenie zabija węża, wbrew anty-celowi (l. 64, 90, 93 vs l. 34).**
Odświeżenie strony albo przełączenie Wi-Fi na LTE zamyka socket od razu. Od tej chwili rozłączony nie wstrzymuje tury, więc gdy przeciwnik klika szybko, tury lecą co ~0,5–2 s. Wąż jedzie prosto i w ≤ 14 turach uderza w ścianę, zanim gracz wróci. Reguły przeczą tu anty-celowi „rozłączenie psuje partię”.
→ Okres ochronny 30 s: rozłączony przez 30 s liczy się jak podłączony przy wcześniejszym końcu tury. **Wprowadzone (decyzja użytkownika).**

## 🟠 Niejednoznaczne

**3. „Wyjdź” w trakcie partii (l. 76 vs l. 64, 119).** Nie wiadomo, czy wąż zostaje, czy wychodzący jest w wynikach i co się dzieje, gdy zostaje jeden gracz.
→ Wąż znika z planszy i wyników; przy < 2 graczach partia kończy się od razu. **Wprowadzone (decyzja użytkownika).**

**4. ANIM_MS dla tury 1 i po pauzie (l. 89, 91).** Po odliczaniu i po pauzie nie ma animacji, a wzór dodaje ANIM_MS.
→ 0 ms w obu przypadkach. **Wprowadzone (decyzja Claude'a).**

**5. Kolor „wg kolejności wejścia” po wyjściu (l. 72).** A(0), B(1), C(2); A wychodzi, D dołącza. Indeks 3 nie istnieje, a „kolejność” liczona od nowa może dać D ten sam kolor co B.
→ Najmniejszy wolny kolor. **Wprowadzone (decyzja Claude'a).**

**6. Kod pokoju użyty ponownie (l. 69 + l. 158).** Pokój ABCD wygasa, później ktoś tworzy nowy ABCD. Gracz ze starym tokenem otwiera stary link: pokój istnieje, ale tokenu w nim nie ma. Reguła „Pokój wygasł” nie pasuje, bo pokój istnieje.
→ Klient usuwa token i pokazuje ekran dołączania. **Wprowadzone (decyzja Claude'a).**

## 🟡 Ważne

**7. Usypianie darmowego hostingu w trakcie gry (l. 42).** Render free usypia usługę po ~15 min bez ruchu przychodzącego. Nie wiadomo na pewno, czy ramki WebSocket się liczą. Jeśli nie, serwer może zasnąć w trakcie długiego lobby i zerwać grę.
→ Sprawdzić w teście ręcznym (E). Jeśli usługa zasypia, klient z otwartym pokojem wywołuje `/health` co 5 min. Nie wprowadzone, rekomendacja.

**8. Pauza dłuższa niż czas wygaśnięcia (l. 77, 91).** Wszyscy rozłączeni w trakcie partii na ponad 5 min, więc pokój znika i partia przepada. Zachowanie spójne, ale warto je zapisać jako świadome.
→ Akceptujemy; komunikat „Pokój wygasł” wystarcza.

**9. Co widzi osoba czekająca i martwy gracz (l. 75, 111).** Nieokreślone.
→ Ogląda partię bez możliwości ruchu. **Wprowadzone (decyzja Claude'a).** Rekomendacja UI: martwy gracz widzi „Odrodzenie za N tur”.

## ⚪ Drobne

- **10.** Inicjał z emoji złożonego (np. rodzina z ZWJ). `Array.from` tnie go na kawałki, więc trzeba użyć `Intl.Segmenter`. **Wprowadzone** (pierwszy widoczny znak). Ten sam inicjał u dwóch graczy daje numery 1–3. **Wprowadzone.**
- **11.** Dopisek do duplikatu („Aleksandraaaaaa 2”) daje 18 znaków, czyli powyżej limitu 16. Dopuszczalne, ale UI musi to zmieścić (ucięcie z „…”).
- **12.** Wybór w trakcie odliczania „3, 2, 1” (l. 86): rekomendacja, żeby przyjmować go jako ruch na turę 1.
- **13.** Wybór przeciwny (l. 94): strzałka własnego wyboru przy głowie (l. 166) powinna wtedy pokazywać „prosto”, a nie zawracanie. Inaczej gracz myśli, że zawróci.

## Decyzje

- **Użytkownika:** pkt 2 (okres ochronny 30 s), pkt 3 (wyjście w trakcie partii).
- **Claude'a:** pkt 1, 4, 5, 6, 9, 10.

## Priorytety

1. Pkt 1 i 2: zwykłe zachowanie gracza kończy się rozłączeniem albo śmiercią węża. Oba wprowadzone, trzeba je uwzględnić w planie (Task 8, 9, 11).
2. Pkt 3–6: niejednoznaczności, już rozstrzygnięte w specu.
3. Pkt 7: zweryfikować podczas pierwszego testu na hostingu.
4. Drobne 11–13 przy pracy nad klientem.

Decyzje o regułach, które musi jeszcze podjąć użytkownik: brak.

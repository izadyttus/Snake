# Wyścigi kropek — specyfikacja

## Cel

Prosta gra przeglądarkowa dla 2–4 graczy online. Każdy gracz steruje kropką na planszy 20×20 i zbiera monety. Wygrywa ten, kto pierwszy zbierze 10 monet.

## Pokój

- Gospodarz tworzy pokój i dostaje 4-znakowy kod (litery A–Z i cyfry).
- Do pokoju może dołączyć maksymalnie 4 graczy. Gracze mogą dołączać także w trakcie gry.
- Gospodarz rozpoczyna grę przyciskiem „Start”, gdy w pokoju są co najmniej dwie osoby.

## Rozgrywka

- Gra toczy się w turach po 500 ms. W każdej turze każdy gracz wysyła kierunek ruchu.
- Tura kończy się, gdy wszyscy aktywni gracze wyślą ruch albo minie 500 ms.
- Na planszy zawsze leżą 3 monety. Po zebraniu monety nowa pojawia się w losowym wolnym polu — losujemy pole, dopóki nie trafimy na wolne.
- Każdy gracz zostawia za sobą ślad. Ślad rośnie o 1 pole za każdą zebraną monetę i nigdy nie znika.
- Wejście na ślad (swój lub cudzy) = gracz traci 2 monety i odradza się w losowym wolnym polu.
- Gdy dwóch graczy wejdzie na to samo pole w tej samej turze, obaj się odradzają.

## Rozłączenie

- Rozłączony gracz po chwili zostaje usunięty z gry.

## Dodatki

- Po każdej grze zapisujemy ranking wszech czasów na serwerze.

## Testy

- Testy E2E w Playwright z pełnymi czasami tur.
- Test zrzutów ekranu animacji zbierania monety.

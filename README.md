# Makro dla Maczfit

Rozszerzenie do Chrome i Brave. Na stronie [Moje diety](https://maczfit.pl/moje-konto/moje-diety) w Maczfit dokłada pływający widget z podsumowaniem wybranego dnia: łączne kalorie oraz białko, węglowodany i tłuszcz w gramach i procentach.

Nieoficjalny dodatek. Nie jest powiązany z Maczfit ani przez Maczfit wspierany.

## Co pokazuje

- Datę dnia wybranego w kalendarzu.
- Sumę kalorii wszystkich posiłków tego dnia i kaloryczność wykupionej diety.
- Białko, węglowodany i tłuszcz w gramach.
- Pod gramami procent, czyli udział makroskładnika w kaloriach dnia. Trzy liczby zawsze dają razem 100%.
- Opcjonalnie cele: białko w gramach, tłuszcz jako procent kalorii, a węglowodany wyliczane same jako reszta. Każdy cel ma wiersz „156 / 180 g”, pasek postępu i dopisek, ile brakuje albo ile jest ponad cel.

Widget przelicza się sam po zmianie dnia i po wymianie posiłku.

## Instalacja z folderu

1. Pobierz lub sklonuj to repozytorium.
2. Otwórz `brave://extensions` (Brave) albo `chrome://extensions` (Chrome).
3. Włącz „Tryb dewelopera” w prawym górnym rogu.
4. Kliknij „Załaduj rozpakowane” i wskaż folder `extension/`.
5. Otwórz albo odśwież stronę https://maczfit.pl/moje-konto/moje-diety.

Po zmianie plików rozszerzenia kliknij ikonę odświeżania na jego karcie w `brave://extensions` i odśwież stronę Maczfit.

Żeby przekazać rozszerzenie komuś innemu, wyślij folder `extension/` albo zip z `npm run package`. Odbiorca instaluje je tak samo (zip trzeba najpierw rozpakować).

## Obsługa

- **Przesuwanie:** złap widget w dowolnym miejscu poza przyciskami i przeciągnij. Pozycja jest zapamiętywana.
- **Zwijanie:** strzałka w nagłówku zwija widget do samego paska z datą.
- **Cel białka:** ikona zębatki otwiera ustawienia. Zaznacz „Pokazuj cel białka” i wpisz liczbę gramów (od 1 do 500). Przy odznaczonym polu widget pokazuje tylko dane z Maczfit.
- **Cel tłuszczu:** w tych samych ustawieniach zaznacz „Pokazuj cel tłuszczu” i wpisz procent kalorii (od 1 do 90). Procent liczy się od kaloryczności diety (np. 30% z 2500 kcal to 83 g), a gdy Maczfit jej nie podaje, od kalorii wybranego dnia.
- **Cel węglowodanów:** nie ustawiasz go. Gdy włączone są oba cele powyżej, widget sam wylicza resztę: kalorie diety minus białko (4 kcal na gram) minus tłuszcz, podzielone przez 4 kcal na gram.

## Jak liczone są wartości

- Dane pochodzą z tego samego API, z którego korzysta strona Maczfit, czyli są to wartości odżywcze pokazywane w „Szczegółach posiłku”.
- Kalorie i gramy to suma po wszystkich posiłkach dnia, zaokrąglona do całości.
- Procenty to udział w kaloriach z makroskładników: białko i węglowodany po 4 kcal na gram, tłuszcz 9 kcal na gram.
- Jeśli część posiłków nie ma jeszcze wartości odżywczych, widget pokazuje sumę z pozostałych i informuje, ilu brakuje.

## Prywatność

- Rozszerzenie działa wyłącznie na `maczfit.pl` i tylko odczytuje dane. Nie zmienia zamówienia.
- Niczego nie wysyła poza `maczfit.pl`. Nie ma analityki, zewnętrznych skryptów ani fontów.
- W przeglądarce zapisuje tylko pozycję widgetu, stan zwinięcia oraz cele białka i tłuszczu (`chrome.storage.local`). Danych o zamówieniu i posiłkach nie zapisuje.
- Jedyne uprawnienie to `storage`.

## Ograniczenia

- Dni, dla których Maczfit nie opublikował jeszcze menu, pokazują komunikat zamiast liczb.
- Dodatki (kanapki, koktajle, shoty) są liczone tylko wtedy, gdy Maczfit zwraca je razem z posiłkami i podaje ich wartości odżywcze. Nie zostało to sprawdzone na prawdziwym zamówieniu z dodatkami.
- Przy kilku sztukach tego samego posiłku wartości są mnożone przez liczbę sztuk. To założenie, którego nie udało się sprawdzić na prawdziwym zamówieniu.
- Widget znajduje wybrany dzień po tekście nagłówka na stronie. Większa przebudowa strony Maczfit może wymagać aktualizacji rozszerzenia; w takiej sytuacji widget znika albo pokazuje komunikat, a strona działa dalej.

## Dla deweloperów

Wymagany Node.js 20 lub nowszy. Jedyna zależność to `jsdom`, używana tylko w testach.

```bash
npm install
npm test            # testy logiki, widgetu i manifestu
npm run package     # testy + dist/makro-dla-maczfit-<wersja>.zip
npm run icons       # ponowne wygenerowanie ikon
```

Struktura:

```
extension/           to, co trafia do przeglądarki
  manifest.json
  src/core.js        czysta logika: sumy, procenty, daty, pozycja
  src/api.js         zapytania GET do API Maczfit
  src/page.js        czytanie wybranego dnia i posiłków ze strony
  src/storage.js     pozycja, zwinięcie, ustawienia
  src/styles.js      style widgetu
  src/widget.js      widget, przeciąganie, okno ustawień
  src/controller.js  łączy stronę, API i widget
  src/content.js     uruchomienie
tests/               testy (node --test, jsdom)
scripts/             ikony, paczka, sklejony skrypt do testów na żywej stronie
docs/                projekt, plan wdrożenia, teksty do sklepu
```

Rozszerzenie nie ma kroku budowania. Pliki z `extension/src/` są ładowane przez przeglądarkę w kolejności z manifestu i te same pliki są ładowane w testach.

# Makro dla Maczfit: widget z podsumowaniem makroskładników dnia

Data: 2026-12-27
Status: zaakceptowany przez autora 2026-12-27, z dopisanym wymogiem zgodności wyglądu z Maczfitem

## Po co

Na stronie `https://maczfit.pl/moje-konto/moje-diety` jest kalendarz dostaw i sidebar z posiłkami wybranego dnia. Makro widać tylko dla pojedynczego posiłku, po kliknięciu „Szczegóły posiłku”. Nie ma podsumowania dnia, więc nie wiadomo, czy trzeba wymienić posiłek, żeby makro się spinało.

Rozszerzenie do przeglądarki dokłada na tej stronie pływający widget z sumą makro wybranego dnia. Autor chce używać go sam w Brave, a także móc wysłać je komuś albo wstawić do Chrome Web Store.

## Cele

- Widget pojawia się na `/moje-konto/moje-diety` i pokazuje dla dnia wybranego w kalendarzu:
  - w nagłówku datę dnia,
  - łączną liczbę kalorii,
  - białko, węglowodany i tłuszcz w gramach,
  - pod gramami procent, jaki dany makroskładnik stanowi ze 100%.
- Widget da się złapać i przesunąć w dowolne miejsce ekranu. Pozycja jest zapamiętywana.
- Po zmianie dnia w kalendarzu i po wymianie posiłku widget przelicza się sam.
- Przycisk ustawień w widgecie otwiera modal. W modalu jest checkbox „cel białka” i pole na liczbę gramów. Cel jest opcjonalny:
  - checkbox włączony: widget pokazuje białko na tle celu,
  - checkbox wyłączony: widget pokazuje wyłącznie dane z Maczfitu.
- Działa w Brave i Chrome z jednej paczki. Paczka jest gotowa do wgrania do Chrome Web Store i do wysłania komuś jako folder lub zip.

## Poza zakresem tej wersji

- Podgląd „co będzie, jeśli wybiorę ten posiłek” w oknie wymiany posiłku. Dane na to są (patrz „Co wiemy o stronie”), ale to osobny krok.
- Cele dla węglowodanów, tłuszczu i kalorii.
- Rozbicie na pojedyncze posiłki, podsumowania tygodnia, eksport.
- Firefox, Safari, inne cateringi, angielska wersja interfejsu.

## Czego rozszerzenie nie może robić

- Nie zmienia zamówienia. Wysyła do Maczfitu wyłącznie zapytania odczytujące (GET).
- Nie wysyła żadnych danych poza `maczfit.pl`. Bez analityki, bez zewnętrznych skryptów i fontów.
- Nie psuje strony. Jeśli Maczfit zmieni layout albo API, widget pokazuje komunikat lub znika, a strona działa dalej.
- Nie zasypuje API zapytaniami. Bez odpytywania w pętli.

## Co wiemy o stronie

Ustalone 2026-12-27 na zalogowanym koncie, bez zmieniania zamówienia.

### Technologia

- Next.js (pages router, `#__next`). Przejścia między podstronami odbywają się bez przeładowania, więc skrypt musi być wstrzyknięty na całym `maczfit.pl` i sam pilnować, czy aktualna ścieżka to `/moje-konto/moje-diety`.
- Klasy CSS to Tailwind bez stabilnych nazw. Przyciski dni w kalendarzu nie mają atrybutów `aria-*` ani `data-*`. Elementy trzeba znajdować po tekście, nie po klasach.

### API (to samo źródło, sesja w ciasteczkach)

Wszystkie ścieżki pod `https://maczfit.pl/api/web/v1`. Zapytania z kontekstu strony z `credentials: 'include'` działają bez dodatkowych nagłówków.

`GET /orders/active`: lista aktywnych zamówień.

```
[{ orderId, companyFullName, companyImageUrl, companyName }]
```

`GET /orders/{orderId}`: zamówienie z listą dostaw.

```
{
  orderId, dateFrom, dateTo, status,
  deliveries: [{
    deliveryId, date: "YYYY-MM-DD", deleted,
    deliveryMeals: [{ deliveryMealId, amount, dietCaloriesMealId, addedByUser, deleted }],
    unselectedMeals: [], sideOrders: []
  }],
  diet: { dietName, programName, dietOptionName, calories, ... },
  ...
}
```

`diet.calories` to kaloryczność wykupionej diety (np. 2500). Lista `deliveries` nie jest posortowana.

`GET /orders/deliveries/{deliveryId}/menus`: posiłki jednej dostawy z wartościami odżywczymi.

```
{
  menuVisible: "VISIBLE", showNutrition: true, showIngredients: true,
  deliveryMenuMeal: [{
    deliveryMealId, amount, mealName, mealPriority,
    menuMealId, menuMealName,
    nutrition: {
      weight, calories, fat, protein, carbohydrate,
      dietaryFiber, sugar, salt, saturatedFattyAcids,
      caloriesText, fatKcal, proteinKcal, carbohydrateKcal, ...
    },
    addedByUser, switchable, ...
  }],
  possibleSideOrders: []
}
```

Wartości `calories`, `protein`, `carbohydrate`, `fat` są na całą porcję, jako liczby z ułamkiem. `amount` to liczba sztuk posiłku.

Zaobserwowane warianty odpowiedzi:

| Dzień | Odpowiedź |
|---|---|
| menu opublikowane (np. 29.12, 30.12, 4.01) | 200, każdy posiłek ma `nutrition` |
| menu jeszcze nieopublikowane (np. 15.01) | 200, posiłki mają `menuMealName: null` i `nutrition: null` |
| dzień bardzo odległy (29.01) | 502 |

`GET /orders/{orderId}/deliveries/{deliveryId}/delivery-meals/{deliveryMealId}/switch/new`: opcje w oknie „Zmień”. Każda opcja ma `menuMealDetails.nutrition` w tym samym kształcie. W tej wersji nieużywane.

### Zachowanie strony

- Kliknięcie dnia pobiera `/orders/deliveries/{id}/menus` tylko za pierwszym razem. Powrót do wcześniej oglądanego dnia nie wysyła zapytania (strona trzyma dane w pamięci). Dlatego wybranego dnia nie da się ustalić z samego ruchu sieciowego.
- Nagłówek sidebara z wybranym dniem ma postać: `<p>Wtorek</p><span>, </span><span>29</span><p>grudzień</p>` we wspólnym elemencie. Miesiąc jest w mianowniku, małą literą (wielką robi CSS). Roku nie ma.
- Nad kalendarzem jest nagłówek z tekstem `Zamówienie: #<numer>`.
- Karty posiłków w sidebarze zawierają link z tekstem „Szczegóły posiłku”. Dni, które można jeszcze edytować, mają przy karcie przycisk „Zmień”.
- Pod kartami jest odliczanie („Masz jeszcze 0 dni, 23 godziny, 44 minuty”), które zmienia się co minutę.
- Wymiana posiłku zapisuje się od razu, bez kroku potwierdzenia. Ustalone z kodu strony (RTK Query), bez wykonywania wymiany: wybór opcji wysyła `PUT /orders/{orderId}/deliveries/{deliveryId}/delivery-meals/{deliveryMealId}/switch/{dietCaloriesMealId}?amount=N`, a po sukcesie strona unieważnia swoje dane menu i pobiera `/orders/deliveries/{id}/menus` na nowo. Sidebar pokazuje więc nową nazwę posiłku dopiero wtedy, gdy serwer ma już nowy stan.

### Dane kontrolne

Dzień 29.12.2026, pięć posiłków:

| Posiłek | kcal | białko | węglowodany | tłuszcz |
|---|---|---|---|---|
| Śniadanie | 574.22 | 54.74 | 23.05 | 26.25 |
| 2 Śniadanie | 376.42 | 12.09 | 28.54 | 23.79 |
| Obiad | 750.51 | 52.37 | 72.25 | 26.44 |
| Podwieczorek | 303.55 | 16.22 | 40.13 | 9.06 |
| Kolacja | 497.86 | 20.45 | 49.16 | 22.95 |
| **Suma** | **2502.56** | **155.87** | **213.13** | **108.49** |

Oczekiwany wynik widgetu: 2503 kcal, białko 156 g (25%), węglowodany 213 g (35%), tłuszcz 108 g (40%).

## Podejścia

1. **Skrypt na stronie, który sam pyta API Maczfitu (wybrane).** Skrypt treści czyta wybrany dzień z nagłówka sidebara, znajduje dostawę o tej dacie w danych zamówienia i pobiera jej menu z API. Wymaga tylko uprawnienia `storage`, nie ma kroku budowania, nie ingeruje w kod strony.
2. **Podsłuchiwanie zapytań strony (podmiana `fetch`).** Zero dodatkowych zapytań i dane identyczne z tym, co widzi strona. Odrzucone: strona cache'uje dni, więc i tak trzeba by czytać dzień z nagłówka, a podmiana `fetch` wymaga skryptu w kontekście strony, jest krucha i gorzej widziana przy review w sklepie.
3. **Zczytywanie z wyglądu strony.** Otwieranie „Szczegółów posiłku” za użytkownika i parsowanie tekstu. Odrzucone: wolne, miga interfejsem i psuje się przy każdej zmianie layoutu.

Wybór należał do wykonawcy projektu (autor zostawił sposób budowy).

## Projekt

### Rozszerzenie

- Manifest V3, jedna paczka dla Chrome i Brave.
- Jeden skrypt treści dopasowany do `https://maczfit.pl/*`, w domyślnym odizolowanym kontekście. Aktywuje widget tylko, gdy ścieżka zaczyna się od `/moje-konto/moje-diety`, i usuwa go po przejściu gdzie indziej.
- Uprawnienia: tylko `storage`. Bez `host_permissions`, bez skryptu tła, bez popupu.
- Czysty JavaScript i CSS, bez frameworka i bez bundlera.
- Interfejs po polsku.

### Widget

Element o stałej pozycji na ekranie, w Shadow DOM, żeby style strony i widgetu na siebie nie wpływały.

Bez celu białka:

```
┌────────────────────────────────────────┐
│ Wtorek, 29 grudnia               ⚙  ▾ │  ← za nagłówek się przeciąga
├────────────────────────────────────────┤
│              2503 kcal                 │
│           dieta: 2500 kcal             │
│                                        │
│   Białko    Węglowodany    Tłuszcz     │
│   156 g        213 g        108 g      │
│    25%          35%          40%       │
└────────────────────────────────────────┘
```

Z włączonym celem białka (180 g):

```
│   Białko    Węglowodany    Tłuszcz     │
│ 156 / 180 g    213 g        108 g      │
│    25%          35%          40%       │
│ ▓▓▓▓▓▓▓░░                              │
│ brakuje 24 g                           │
```

Po osiągnięciu celu zamiast „brakuje 24 g” jest „cel osiągnięty” z nadwyżką, np. „+6 g ponad cel”.

Zasady liczenia:

- Suma każdej wartości to suma `nutrition.<pole> × amount` po wszystkich pozycjach `deliveryMenuMeal`, które mają `nutrition`.
- Kalorie to suma `nutrition.calories` z Maczfitu, zaokrąglona do całości.
- Gramy zaokrąglone do całości.
- Procenty to udział makroskładnika w kaloriach z trzech makroskładników: białko i węglowodany po 4 kcal/g, tłuszcz 9 kcal/g, dzielone przez sumę tych trzech. Liczone z niezaokrąglonych gramów. Zaokrąglane tak, żeby trzy liczby zawsze dawały razem 100.
- Pasek celu białka jest wypełniony w proporcji suma/cel, najwyżej do pełna.

Data w nagłówku jest formatowana przez widget z daty dostawy („Wtorek, 29 grudnia”), a nie kopiowana ze strony.

Przeciąganie:

- Łapie się za nagłówek widgetu. Przyciski w nagłówku nie zaczynają przeciągania.
- Widget nie może wyjść poza okno. Po zmianie rozmiaru okna wraca w jego obręb.
- Pozycja zapisuje się po puszczeniu. Domyślnie prawy dolny róg z marginesem.

Stany:

| Sytuacja | Co widać |
|---|---|
| trwa pobieranie pierwszych danych dnia | nagłówek z datą i „Ładowanie…” |
| trwa odświeżanie dnia, który już był pokazany | poprzednie liczby, lekko wyszarzone |
| menu nieopublikowane (żaden posiłek nie ma `nutrition`) | „Menu na ten dzień nie jest jeszcze dostępne” |
| część posiłków bez `nutrition` | suma z dostępnych i dopisek „Brak danych dla N z M posiłków” |
| nazwy posiłków z API nie zgadzają się z sidebarem po ponowieniu | liczby z API, dopisek „Dane mogą być nieaktualne” i przycisk „Odśwież” |
| błąd API (502, brak sieci, 401) | „Nie udało się pobrać danych” i przycisk „Spróbuj ponownie” |
| wybrany dzień bez dostawy | „Brak dostawy w tym dniu” |
| nie ma nagłówka dnia na stronie (np. brak zamówień, trwa ładowanie strony) | widget ukryty |

### Wygląd: integralna część Maczfitu

Wymóg autora: widget ma wyglądać jak natywny element strony Maczfit, nie jak doklejony dodatek. Dotyczy to fontu, kolorów, rozmiarów i grubości tekstu, kształtu przycisków, zaokrągleń i stylu modala. Widget używa wartości zdjętych ze strony 2026-12-27 (style wyliczone przez przeglądarkę):

Font: `Lato, "Lato Fallback", sans-serif`. Strona ładuje Lato sama (grubości 300, 400, 700), a fonty zadeklarowane w dokumencie działają także w Shadow DOM, więc rozszerzenie nie dołącza własnego pliku fontu.

| Rola na stronie | Rozmiar / interlinia | Grubość | Kolor | Uwagi |
|---|---|---|---|---|
| nagłówek dnia w sidebarze („Wtorek, 29 grudzień”) | 20 / 24 px | 700 | `#171717` | |
| nagłówek sekcji („Wybór menu”) | 20 / 24 px | 700 | `#000000` | |
| etykieta posiłku („ŚNIADANIE”) | 14 / 20 px | 600 | `#000000` | wersaliki, odstęp liter −0.16 px |
| etykieta statystyki („KALORYCZNOŚĆ”) | 12 / 16 px | 400 | `#505050` | wersaliki |
| wartość statystyki („2500 kcal”) | 16 / 24 px | 700 | `#142344` | |
| tekst pomocniczy, opisy | 12 / 16 px | 400–500 | `#525252` | odstęp liter −0.16 px |
| link („Szczegóły posiłku”) | 12 / 16 px | 700 | `#C10016` | bez podkreślenia |

| Element na stronie | Styl |
|---|---|
| czerwień marki | `#C10016` |
| tło strony | `#F7F7F7` |
| karta (sidebar, kalendarz) | białe tło, zaokrąglenie 8 px, padding 16 px, bez cienia i bez ramki |
| karta posiłku | ramka 1 px `#D4D4D4`, zaokrąglenie 8 px, padding 8 px |
| przycisk główny („Przedłuż dietę”) | tło i ramka `#C10016`, biały tekst 14 / 16 px 700, pigułka (zaokrąglenie 9999 px), wysokość 54 px |
| przycisk konturowy („Edytuj”) | białe tło, ramka 1 px `#D4D4D4`, czarny tekst 14 / 16 px 700, pigułka |
| mały przycisk („Zmień”) | białe tło, ramka 1 px `#D4D4D4`, czerwony tekst 12 / 16 px 700, pigułka, wysokość 33 px |
| znacznik („dostawa do godz. 07:00”) | ramka 1 px `#8C8C8C`, tekst `#666666` 12 / 16 px 700, pigułka, padding 8 × 12 px |
| odznaka pozytywna („Aktywne”) | tło `#F3FBD2`, ramka 2 px `#588812`, tekst `#588812` 12 / 16 px 700, pigułka |
| wybrany dzień w kalendarzu | ramka 1 px `#C10016`, zaokrąglenie 12 px |
| modal („Zmień”) | białe tło, zaokrąglenie 20 px, cień `0 7px 15px 7px rgba(0,0,0,0.25)`, tło za modalem `rgba(0,0,0,0.4)`, krzyżyk 24 px w prawym górnym rogu, `z-index` 1000 |
| pigułki zakładek w modalu | wybrana: tło `#C10016`, biały tekst; pozostałe: ramka i tekst `#6B6B6B`; 16 / 24 px 400 |

Jak to przekłada się na widget:

- Widget to biała karta jak sidebar: zaokrąglenie 8 px, padding 16 px. Ponieważ pływa nad stroną, dostaje cień, żeby odciąć się od białych kart pod spodem. Cień w tym samym charakterze co modal Maczfitu, ale lżejszy.
- Data w nagłówku ma styl nagłówka dnia (20 / 24, 700, `#171717`).
- Łączna liczba kalorii jest największą liczbą widgetu, w kolorze wartości statystyk (`#142344`), a linijka „dieta: 2500 kcal” ma styl tekstu pomocniczego.
- Nazwy makroskładników mają styl etykiet statystyk (12 / 16, wersaliki, `#505050`), gramy styl wartości statystyk (16 / 24, 700, `#142344`), procenty styl tekstu pomocniczego.
- Pasek celu białka: tor `#D4D4D4`, wypełnienie `#C10016`. Po osiągnięciu celu wypełnienie i dopisek w zieleni odznaki „Aktywne” (`#588812`).
- Modal ustawień kopiuje modal Maczfitu: zaokrąglenie 20 px, ten sam cień i przyciemnienie tła, krzyżyk w prawym górnym rogu. „Zapisz” to przycisk główny, „Anuluj” konturowy.
- Przyciski „Spróbuj ponownie” i „Odśwież” mają styl małego przycisku („Zmień”).
- Ikony (zębatka, zwijanie, krzyżyk) to cienkie, konturowe SVG w kolorze tekstu, jak ikony na stronie.
- Widget jest nad treścią strony i nad oknem „Zmień”, żeby sumy dnia były widoczne także podczas wybierania posiłku.
- Jeśli font Lato się nie załaduje, widget używa systemowego fontu bezszeryfowego.

Zgodność wyglądu sprawdza się na zrzucie ekranu z widgetem obok sidebara Maczfitu.

### Ustawienia

- Ikona zębatki w nagłówku widgetu otwiera modal na środku ekranu, z przyciemnionym tłem, w tym samym Shadow DOM.
- Zawartość: checkbox „Pokazuj cel białka” i pole liczbowe „Cel białka (g)”. Pole jest nieaktywne, gdy checkbox jest odznaczony, ale zachowuje wpisaną wartość.
- Przyciski „Zapisz” i „Anuluj”. Zamknięcie także krzyżykiem, klawiszem Esc i kliknięciem w tło (bez zapisu).
- Dopuszczalny cel: liczba całkowita od 1 do 500. Przy błędnej wartości „Zapisz” nie zapisuje i pole pokazuje komunikat.
- Zapis od razu odświeża widget.

### Skąd widget wie, który dzień i które zamówienie

1. Szuka w stronie elementu, którego tekst po złączeniu ma postać „<dzień tygodnia>, <liczba> <miesiąc>” z polskimi nazwami, bez polegania na klasach CSS.
2. Numer zamówienia bierze z tekstu `Zamówienie: #<numer>`. Jeśli go nie znajdzie, używa zamówień z `/orders/active`.
3. Pobiera `/orders/{orderId}` (raz, wynik trzyma w pamięci) i szuka nieusuniętej dostawy z tym dniem i miesiącem. To daje pełną datę i `deliveryId`.
4. Jeśli dostawy nie ma w pamięci, pobiera zamówienie ponownie jeden raz, zanim uzna, że w tym dniu nie ma dostawy.

### Kiedy widget się odświeża

Widget obserwuje zmiany w drzewie strony (z opóźnieniem ok. 300 ms, żeby nie reagować na każdą drobną zmianę) i po każdej serii zmian wylicza „podpis” tego, co widać: numer zamówienia, wybrany dzień i nazwy posiłków z kart sidebara. Odliczanie czasu do podpisu nie wchodzi.

- Podpis się zmienił: widget pobiera menu tej dostawy na świeżo i przelicza.
- Podpis bez zmian: nic nie robi.

Dzięki temu jedna reguła obsługuje zmianę dnia, wymianę posiłku, dodanie posiłku i przełączenie zamówienia. Odpowiedź, która przyszła dla dnia już niewybranego, jest ignorowana.

Strona pokazuje nową nazwę posiłku dopiero po zapisie na serwerze, więc pobranie menu po zmianie podpisu zwraca już nowy stan. Na wszelki wypadek widget porównuje nazwy posiłków z odpowiedzi API z kartami w sidebarze. Jeżeli się nie zgadzają, ponawia pobranie raz po ok. 1,5 s. Jeżeli nadal się nie zgadzają, pokazuje liczby z API z dopiskiem „Dane mogą być nieaktualne” i przyciskiem „Odśwież”.

### Przechowywanie

`chrome.storage.local`:

- pozycja widgetu,
- stan zwinięcia,
- ustawienia: czy cel białka jest włączony i ile gramów; czy cel tłuszczu jest włączony i ile procent.

Danych o zamówieniu i posiłkach rozszerzenie nie zapisuje nigdzie poza pamięcią otwartej karty.

### Paczka do sklepu i do wysłania

- Nazwa robocza: „Makro dla Maczfit”, z dopiskiem w opisie, że to nieoficjalny dodatek, niepowiązany z Maczfit.
- Ikony 16, 48 i 128 px.
- Skrypt pakujący tworzy zip gotowy do wgrania do Chrome Web Store.
- README z instrukcją instalacji z folderu (Brave i Chrome, tryb dewelopera) oraz z tekstami do sklepu: opis, uzasadnienie uprawnień, oświadczenie o prywatności.
- Samo konto dewelopera i wgranie do sklepu robi autor.

### Układ repozytorium (propozycja)

```
extension/
  manifest.json
  src/core.js       czysta logika: sumy, procenty, parsowanie daty, szukanie dostawy
  src/api.js        zapytania do Maczfitu
  src/page.js       czytanie strony: dzień, numer zamówienia, nazwy posiłków
  src/storage.js    pozycja, zwinięcie, ustawienia
  src/styles.js     style widgetu jako tekst (bez osobnego pliku CSS, żeby nie wystawiać zasobów rozszerzenia stronie)
  src/widget.js     widget, przeciąganie, modal ustawień
  src/controller.js spinanie strony, API i widgetu, pilnowanie ścieżki
  src/content.js    uruchomienie
  icons/
tests/              testy logiki i dane przykładowe
scripts/package.sh
README.md
```

## Sprawdzanie

- Czysta logika (sumy, procenty do 100, parsowanie nagłówka, szukanie dostawy po dniu i miesiącu, stany niepełnych danych) ma testy uruchamiane wbudowanym `node --test`. Dane przykładowe mają kształt prawdziwych odpowiedzi API, ale zmyślone numery zamówień i dostaw. Tabela „Dane kontrolne” jest jednym z testów.
- Na żywej stronie: wstrzyknięcie skryptu przez Claude in Chrome w Brave, zrzuty ekranu dla dnia z danymi, dnia bez opublikowanego menu i dnia z błędem, przełączanie dni, przeciąganie, ustawienia.
- Rozpoznanie API robiono z kontekstu strony, a skrypt treści działa w kontekście odizolowanym. Zapytania do tej samej domeny powinny przechodzić tak samo, ale potwierdzi to dopiero prawdziwe rozszerzenie. Dlatego plan ma wczesny punkt kontrolny: gdy tylko widget pokazuje sumy jednego dnia, autor wczytuje folder w `brave://extensions` i potwierdza, że liczby się pojawiają. Reszta (przeciąganie, ustawienia, paczka) powstaje po tym punkcie.
- Jeśli zapytania ze skryptu treści nie przejdą, ustępuje zasada „jeden skrypt w kontekście odizolowanym”: pobieraniem zajmie się drugi, mały skrypt w kontekście strony, który wykonuje wyłącznie własne zapytania GET i niczego na stronie nie podmienia. Uprawnienia się nie zmieniają.
- Wymiana posiłku zmienia zamówienie, więc Claude jej nie wykonuje bez wyraźnej zgody autora. Ten scenariusz sprawdza autor albo Claude po zgodzie na konkretną wymianę i jej cofnięcie.
- Końcowe wczytanie gotowej paczki w `brave://extensions` robi autor.

## Zostawione wykonawcy

- Szerokość widgetu, odstępy między elementami i dokładna siła cienia, w ramach stylu opisanego w sekcji „Wygląd”.
- Wygląd ikon.
- Sposób współdzielenia `core.js` między przeglądarką a testami w Node.
- Dokładne wartości opóźnień i marginesów.

## Decyzje wykonawcy projektu (nie ustalane z autorem)

Autor ich nie zamawiał wprost. Każdą może odrzucić.

1. Cel tylko dla białka, bo tylko o nim była mowa. Ustawienia są ułożone tak, żeby dało się dopisać kolejne cele.
2. Procenty liczone jako udział w kaloriach z makroskładników (4/4/9 kcal na gram), a nie udział w gramach.
3. Pod kaloriami linijka „dieta: 2500 kcal” z kaloryczności wykupionej diety. To dana z Maczfitu, więc jest widoczna także bez celu białka.
4. Przycisk zwijania widgetu do samego nagłówka.
5. Ustawienia z przyciskami „Zapisz” i „Anuluj”, zamiast zapisu przy każdej zmianie.
6. Dane w `chrome.storage.local`, bez synchronizacji między urządzeniami.
7. Nazwa „Makro dla Maczfit”.
8. Dodatki z sekcji „Dodaj dodatki” (kanapki, koktajle, shoty) są liczone tylko wtedy, gdy API zwraca je w `deliveryMenuMeal` z wartościami odżywczymi. Konto użyte do rozpoznania nie miało dodatków, więc tego nie sprawdzono.
9. Wartości odżywcze są mnożone przez `amount`. To założenie: `nutrition` opisuje jedną porcję (waga w `nutrition.weight` odpowiada pojedynczemu daniu), ale w rozpoznaniu każdy posiłek miał `amount: 1`, więc przypadku dwóch sztuk nie zaobserwowano. Jeśli założenie jest błędne, dzień z podwójnym posiłkiem byłby zawyżony. Mnożenie jest w jednym miejscu w `core.js`, żeby dało się je łatwo poprawić.

## Dodatek z 27.12.2026: cel tłuszczu i węglowodany jako reszta

Prośba autora: w ustawieniach ma być drugi opcjonalny cel, tłuszcz w procentach, z własnym checkboxem. Białko jest sterowane w gramach, tłuszcz w procentach, węglowodany wyliczają się same.

Ustalone przez autora:

- cel tłuszczu jest podawany w procentach i ma własny checkbox,
- węglowodanów się nie ustawia, są resztą.

Decyzje wykonawcy (nie ustalane z autorem):

1. Procent tłuszczu liczy się od kaloryczności diety (`diet.calories`), a gdy jej nie ma, od kalorii wybranego dnia. Cel w gramach: `kcal × procent / 100 / 9`, zaokrąglony.
2. Cel węglowodanów pojawia się tylko wtedy, gdy włączone są oba cele. Wynosi `(kcal − białko × 4 − kcal tłuszczu) / 4`, nie mniej niż 0.
3. Zakres procentu: liczba całkowita od 1 do 90.
4. Cele są rysowane jako osobne wiersze pod tabelą makro (nazwa, „jest / cel g”, pasek, dopisek), w kolejności kolumn: białko, węglowodany, tłuszcz. Tabela makro pokazuje już tylko same gramy; wcześniejsze „156 / 180 g” w kolumnie białka przeniosło się do wiersza celu, bo trzy takie zapisy nie mieszczą się w 300 px.
5. Kolory: białko bez zmian (czerwony do osiągnięcia celu, potem zielony). Tłuszcz i węglowodany: poniżej celu granatowy pasek i szary dopisek „brakuje N g”, równo w celu zielony, powyżej czerwony „N g ponad cel”.


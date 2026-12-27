# Chrome Web Store: materiały do zgłoszenia

Paczka do wgrania: `npm run package` tworzy `dist/makro-dla-maczfit-<wersja>.zip`.

Konto dewelopera (jednorazowa opłata rejestracyjna Google) i samo zgłoszenie robi właściciel rozszerzenia w [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole). Brave instaluje rozszerzenia z Chrome Web Store, więc osobne zgłoszenie nie jest potrzebne.

## Nazwa

Makro dla Maczfit

## Krótki opis (do 132 znaków)

Podsumowanie kalorii i makroskładników wybranego dnia na stronie Moje diety w Maczfit. Nieoficjalny dodatek, niepowiązany z Maczfit.

## Pełny opis

Makro dla Maczfit dodaje na stronie „Moje diety” w Maczfit mały, przesuwalny widget z podsumowaniem wybranego dnia.

Co pokazuje:
• łączną liczbę kalorii wszystkich posiłków dnia i kaloryczność Twojej diety,
• białko, węglowodany i tłuszcz w gramach,
• udział każdego makroskładnika w kaloriach dnia (razem 100%),
• opcjonalnie Twoje cele: białko w gramach, tłuszcz jako procent kalorii, a węglowodany wyliczane same jako reszta; przy każdym pasek postępu i ile brakuje.

Jak działa:
• wybierasz dzień w kalendarzu, widget od razu pokazuje jego sumy,
• wymieniasz posiłek, widget przelicza się sam,
• widget możesz przeciągnąć w dowolne miejsce ekranu i zwinąć do samego paska,
• cele białka i tłuszczu ustawiasz pod ikoną zębatki; oba są opcjonalne.

Prywatność:
• rozszerzenie działa tylko na maczfit.pl i tylko odczytuje dane, nie zmienia zamówienia,
• niczego nie wysyła poza maczfit.pl, nie zawiera analityki ani reklam,
• w przeglądarce zapisuje wyłącznie pozycję widgetu, to, czy jest zwinięty, oraz Twoje cele białka i tłuszczu.

To nieoficjalny dodatek. Nie jest powiązany z Maczfit ani przez Maczfit wspierany. Wartości pochodzą z danych, które Maczfit pokazuje w szczegółach posiłków.

## Kategoria

„Well-being” w grupie Lifestyle (w polskiej wersji panelu nazwa może brzmieć inaczej, np. „Dobre samopoczucie”). Jeśli jej nie będzie na liście: „Tools” / „Narzędzia” w grupie Productivity.

Lista kategorii w Chrome Web Store bywa zmieniana, więc wybierz z tego, co panel pokaże przy wysyłce.

## Język

Polski

## Jedno przeznaczenie (single purpose)

Pokazywanie sumy kalorii i makroskładników posiłków wybranego dnia na stronie zamówienia w maczfit.pl.

## Uzasadnienie uprawnień

**storage:** zapamiętanie pozycji widgetu na ekranie, tego, czy jest zwinięty, oraz opcjonalnych celów białka i tłuszczu wpisanych przez użytkownika. Dane zostają w przeglądarce.

**Dostęp do strony `https://maczfit.pl/*` (skrypt treści):** rozszerzenie wyświetla widget na stronie „Moje diety” i odczytuje z niej wybrany dzień. Wartości odżywcze posiłków pobiera zapytaniami GET do API maczfit.pl, w ramach zalogowanej sesji użytkownika. Skrypt jest dopasowany do całej domeny, ponieważ strona przechodzi między podstronami bez przeładowania; widget pokazuje się wyłącznie pod adresem `/moje-konto/moje-diety`.

**Kod zdalny:** rozszerzenie nie pobiera ani nie wykonuje kodu zdalnego.

## Oświadczenie o danych użytkownika

- Rozszerzenie nie zbiera, nie przesyła i nie sprzedaje danych użytkownika.
- Dane o zamówieniu i posiłkach są odczytywane tylko po to, żeby policzyć sumy widoczne w widgecie, i nie są nigdzie zapisywane.
- Lokalnie (`chrome.storage.local`) zapisywane są wyłącznie: pozycja widgetu, stan zwinięcia, cele białka i tłuszczu.

## Polityka prywatności (treść do opublikowania pod własnym adresem)

Rozszerzenie „Makro dla Maczfit” nie zbiera ani nie przekazuje żadnych danych osobowych. Działa wyłącznie w przeglądarce użytkownika, na stronie maczfit.pl. Odczytuje wartości odżywcze posiłków z konta użytkownika w Maczfit, żeby wyświetlić ich sumę, i nie zapisuje ich ani nie wysyła poza maczfit.pl. W pamięci przeglądarki przechowuje tylko ustawienia widgetu: jego pozycję, stan zwinięcia oraz opcjonalne cele białka i tłuszczu. Usunięcie rozszerzenia usuwa te ustawienia.

## Zrzuty ekranu do przygotowania (1280×800 lub 640×400)

1. Strona „Moje diety” z widgetem obok listy posiłków.
2. Widget z włączonymi celami białka i tłuszczu.
3. Okno ustawień.
4. Widget zwinięty do paska.

Na zrzutach zasłoń numer zamówienia i adres dostawy.

## Uwaga o nazwie

Nazwa zawiera nazwę marki Maczfit. Opis wyraźnie mówi, że dodatek jest nieoficjalny. Jeśli recenzja sklepu zakwestionuje nazwę, bezpieczniejszy wariant to np. „Makro dnia: dodatek do Maczfit”.

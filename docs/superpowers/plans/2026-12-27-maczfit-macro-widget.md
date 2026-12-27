# Makro dla Maczfit: plan wdrożenia

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rozszerzenie Chrome/Brave, które na `maczfit.pl/moje-konto/moje-diety` pokazuje przeciągalny widget z sumą kalorii i makroskładników wybranego dnia oraz opcjonalnym celem białka.

**Architecture:** Jeden skrypt treści (Manifest V3, kontekst odizolowany) złożony z kilku plików bez bundlera. Każdy plik dopisuje się do wspólnej przestrzeni `globalThis.MaczfitMakro` i eksportuje to samo przez `module.exports`, dzięki czemu testy w Node ładują te same pliki co przeglądarka. Kontroler czyta wybrany dzień ze strony, pobiera menu dostawy z API Maczfitu i przekazuje gotowy stan do widgetu w Shadow DOM.

**Tech Stack:** czysty JavaScript (ES2020) i CSS, Manifest V3, `node --test`, jsdom (jedyna zależność, tylko do testów).

**Spec:** `docs/superpowers/specs/2026-12-27-maczfit-macro-widget-design.md`. Wykonawca czyta spec razem z planem. Sekcje „Co wiemy o stronie” i „Wygląd” są źródłem prawdy dla kształtu API i stylów.

## Global Constraints

- Manifest V3. Skrypt treści dopasowany do `https://maczfit.pl/*`, widget aktywny tylko, gdy ścieżka zaczyna się od `/moje-konto/moje-diety`.
- Uprawnienia: wyłącznie `storage`. Bez `host_permissions`, bez skryptu tła, bez popupu, bez `web_accessible_resources`.
- Bez frameworka i bez bundlera. Jedyna zależność deweloperska: `jsdom`.
- Do Maczfitu idą wyłącznie zapytania GET pod `https://maczfit.pl/api/web/v1`. Nic nie jest wysyłane poza `maczfit.pl`. Bez analityki, zewnętrznych skryptów i fontów.
- Bez odpytywania w pętli. Zapytanie o menu idzie tylko po zmianie podpisu strony, po ponowieniu albo po kliknięciu przycisku.
- Żaden wyjątek rozszerzenia nie może wyjść do strony. Błąd kończy się komunikatem w widgecie albo jego ukryciem.
- Interfejs po polsku. Teksty dokładnie jak w tym planie.
- Style dokładnie z tabel w sekcji „Wygląd” specu. Font `Lato, "Lato Fallback", sans-serif`, czerwień `#C10016`.
- W repozytorium nie ma prawdziwych numerów zamówień, dostaw ani adresów. Dane testowe używają numerów zmyślonych (`1000001`, `2000001`…).
- Commit po każdym zadaniu na bieżącym branchu (`hippocamp`), bez pushowania.

## Review Focus

1. Szybkie przełączanie dni: odpowiedź dla dnia A przychodzi po odpowiedzi dla dnia B. Widget ma pokazywać B. Test w zadaniu 6.
2. Niepełne dane liczbowe: `amount` równe `null`/`0`/brak albo pojedyncze pole `nutrition` równe `null`. Suma traktuje brak ilości jak 1, a brak pola jak 0, nigdy `NaN`. Test w zadaniu 1.
3. Wygasła sesja: API zwraca 401 albo stronę HTML zamiast JSON. Widget pokazuje „Nie udało się pobrać danych” z przyciskiem, bez wyjątku. Testy w zadaniach 3 i 6.
4. Pozycja zapisana na większym monitorze albo zmniejszenie okna: widget wraca w obręb okna. Testy w zadaniach 2 i 7.
5. Cel białka wpisany jako `"180,5"`, `" 180 "`, `""`, `"abc"`: spacje są przycinane, reszta dostaje komunikat i nie jest zapisywana. Testy w zadaniach 1 i 8.

---

## Struktura plików

```
extension/
  manifest.json
  src/core.js         MM.core: czysta logika (sumy, procenty, daty, podpis, pozycja)
  src/api.js          MM.createApi: zapytania GET do Maczfitu
  src/page.js         MM.page: czytanie strony i obserwowanie zmian
  src/storage.js      MM.createStore: pozycja, zwinięcie, ustawienia
  src/styles.js       MM.WIDGET_CSS: style widgetu jako tekst
  src/widget.js       MM.createWidget: Shadow DOM, stany, przeciąganie, modal
  src/controller.js   MM.createController: spina stronę, API i widget
  src/content.js      start: tworzy zależności i uruchamia kontroler
  icons/icon-16.png, icon-48.png, icon-128.png
tests/
  fixtures/menus-published.json, menus-unpublished.json, order.json, page.html
  core.test.js, api.test.js, page.test.js, storage.test.js,
  widget.test.js, controller.test.js, manifest.test.js
scripts/
  build-inject.js     skleja źródła w jeden skrypt do wstrzyknięcia na żywą stronę
  make-icons.js       generuje ikony PNG bez zależności
  package.sh          tworzy zip do sklepu
docs/store/listing.md
README.md
package.json
.gitignore
```

Wzorzec każdego pliku w `extension/src/`:

```js
(function (root) {
  const MM = (root.MaczfitMakro = root.MaczfitMakro || {});
  // ...definicje...
  MM.core = { /* ... */ };
  if (typeof module !== 'undefined' && module.exports) module.exports = MM;
})(typeof globalThis !== 'undefined' ? globalThis : this);
```

Wspólne typy używane w zadaniach:

```
Settings    = { proteinGoalEnabled: boolean, proteinGoalGrams: number | null }
DayView     = { kind: 'unpublished' }
            | { kind: 'data', kcal: number, dietKcal: number | null,
                macros: { protein: {grams, percent}, carbs: {grams, percent}, fat: {grams, percent} },
                goal: null | { grams: number, ratio: number, reached: boolean, text: string },
                note: string | null }
WidgetState = { kind: 'hidden' }
            | { kind: 'loading' | 'error' | 'no-delivery' | 'unpublished', title: string }
            | (DayView 'data' & { title: string, refreshing: boolean, stale: boolean })
PageInfo    = { headerText: string | null, orderId: number | null, mealTexts: string[] }
```

---

### Task 1: Projekt i logika liczenia dnia

**Files:**
- Create: `package.json`, `.gitignore`, `extension/src/core.js`, `tests/core.test.js`, `tests/fixtures/menus-published.json`, `tests/fixtures/menus-unpublished.json`

**Interfaces:**
- Produces (`MM.core`):
  - `sumDay(meals) -> { kcal, protein, carbs, fat, mealsTotal, mealsWithData }` (wartości niezaokrąglone)
  - `macroPercents({ protein, carbs, fat }) -> { protein, carbs, fat }` (liczby całkowite, razem 100; same zera, gdy brak makro)
  - `proteinGoal(proteinGrams, goalGrams) -> { grams, ratio, reached, text }`
  - `validateGoal(raw: string) -> { ok: true, value: number } | { ok: false, error: string }`
  - `buildDayView(meals, { dietKcal, settings }) -> DayView`

- [ ] **Step 1: Załóż projekt.** `package.json`: `"private": true`, `"scripts": { "test": "node --test tests/" }`, `devDependencies: { "jsdom": "^25" }`. `.gitignore`: `node_modules/`, `dist/`. Uruchom `npm install`.

- [ ] **Step 2: Dodaj dane przykładowe.** `menus-published.json` ma kształt odpowiedzi `/menus` ze specu (`menuVisible`, `showNutrition`, `deliveryMenuMeal`, `possibleSideOrders: []`) i pięć posiłków z tabeli „Dane kontrolne” specu: `mealName`, `menuMealName` (dowolne polskie nazwy dań, każda inna), `amount: 1`, `deliveryMealId` od `3000001`, `nutrition` z polami `calories`, `protein`, `carbohydrate`, `fat` dokładnie z tabeli. `menus-unpublished.json`: te same pięć pozycji z `menuMealName: null` i `nutrition: null`.

- [ ] **Step 3: Napisz testy, które nie przechodzą** (`tests/core.test.js`):

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const { core } = require('../extension/src/core.js');
const published = require('./fixtures/menus-published.json').deliveryMenuMeal;
const unpublished = require('./fixtures/menus-unpublished.json').deliveryMenuMeal;
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.005, `${a} != ${b}`);

test('sumDay: dzień kontrolny', () => {
  const s = core.sumDay(published);
  near(s.kcal, 2502.56); near(s.protein, 155.87); near(s.carbs, 213.13); near(s.fat, 108.49);
  assert.equal(s.mealsTotal, 5); assert.equal(s.mealsWithData, 5);
});
test('sumDay: mnoży przez amount, brak amount to 1, brak pola to 0', () => {
  const n = { calories: 100, protein: 10, carbohydrate: null, fat: 5 };
  const s = core.sumDay([{ amount: 2, nutrition: n }, { amount: null, nutrition: n }, { amount: 0, nutrition: n }, { nutrition: null }]);
  assert.equal(s.kcal, 400); assert.equal(s.protein, 40); assert.equal(s.carbs, 0); assert.equal(s.fat, 20);
  assert.equal(s.mealsTotal, 4); assert.equal(s.mealsWithData, 3);
});
test('macroPercents: zawsze razem 100', () => {
  assert.deepEqual(core.macroPercents({ protein: 155.87, carbs: 213.13, fat: 108.49 }), { protein: 25, carbs: 35, fat: 40 });
  assert.deepEqual(core.macroPercents({ protein: 1, carbs: 1, fat: 1 }), { protein: 24, carbs: 23, fat: 53 });
  assert.deepEqual(core.macroPercents({ protein: 0, carbs: 0, fat: 0 }), { protein: 0, carbs: 0, fat: 0 });
});
test('proteinGoal: teksty', () => {
  assert.equal(core.proteinGoal(155.87, 180).text, 'brakuje 24 g');
  assert.equal(core.proteinGoal(155.87, 180).reached, false);
  near(core.proteinGoal(155.87, 180).ratio, 0.866);
  assert.equal(core.proteinGoal(155.87, 156).text, 'cel osiągnięty');
  assert.equal(core.proteinGoal(155.87, 150).text, 'cel osiągnięty, +6 g ponad cel');
  assert.equal(core.proteinGoal(300, 150).ratio, 1);
});
test('validateGoal', () => {
  assert.deepEqual(core.validateGoal('180'), { ok: true, value: 180 });
  assert.deepEqual(core.validateGoal(' 180 '), { ok: true, value: 180 });
  for (const bad of ['', '0', '501', '180,5', '180.5', 'abc', '-5'])
    assert.deepEqual(core.validateGoal(bad), { ok: false, error: 'Wpisz liczbę całkowitą od 1 do 500' });
});
test('buildDayView: dane, cel, braki', () => {
  const off = { proteinGoalEnabled: false, proteinGoalGrams: 180 };
  const v = core.buildDayView(published, { dietKcal: 2500, settings: off });
  assert.equal(v.kind, 'data'); assert.equal(v.kcal, 2503); assert.equal(v.dietKcal, 2500);
  assert.deepEqual(v.macros, { protein: { grams: 156, percent: 25 }, carbs: { grams: 213, percent: 35 }, fat: { grams: 108, percent: 40 } });
  assert.equal(v.goal, null); assert.equal(v.note, null);
  const on = core.buildDayView(published, { dietKcal: null, settings: { proteinGoalEnabled: true, proteinGoalGrams: 180 } });
  assert.equal(on.goal.grams, 180); assert.equal(on.goal.text, 'brakuje 24 g'); assert.equal(on.dietKcal, null);
  assert.equal(core.buildDayView(published, { dietKcal: 2500, settings: { proteinGoalEnabled: true, proteinGoalGrams: null } }).goal, null);
  assert.deepEqual(core.buildDayView(unpublished, { dietKcal: 2500, settings: off }), { kind: 'unpublished' });
  assert.deepEqual(core.buildDayView([], { dietKcal: 2500, settings: off }), { kind: 'unpublished' });
  const partial = core.buildDayView([...published.slice(0, 3), ...unpublished.slice(3)], { dietKcal: 2500, settings: off });
  assert.equal(partial.note, 'Brak danych dla 2 z 5 posiłków');
});
```

- [ ] **Step 4: Uruchom `npm test`.** Oczekiwane: FAIL, brak `core.js`.

- [ ] **Step 5: Zaimplementuj funkcje w `extension/src/core.js`.** `macroPercents` liczy udział z 4/4/9 kcal na gram metodą największych reszt; przy równych resztach pierwszeństwo ma kolejność białko, węglowodany, tłuszcz. `proteinGoal` porównuje zaokrąglone gramy białka z celem, a `ratio` liczy z niezaokrąglonych, najwyżej 1. Mnożenie przez `amount` jest w jednym miejscu, w `sumDay`.

- [ ] **Step 6: Uruchom `npm test`.** Oczekiwane: PASS.

- [ ] **Step 7: Commit** `feat: day totals, macro percents and protein goal logic`.

### Task 2: Logika dat, podpisu i pozycji

**Files:**
- Modify: `extension/src/core.js`, `tests/core.test.js`
- Create: `tests/fixtures/order.json`

**Interfaces:**
- Produces (`MM.core`):
  - `parseDayHeader(text) -> { day, month } | null` (miesiąc 1–12)
  - `findDelivery(order, { day, month }) -> { deliveryId, date } | null`
  - `formatDayTitle(isoDate) -> string`
  - `buildSignature({ orderId, headerText, mealTexts }) -> string`
  - `namesMatch(meals, mealTexts) -> boolean`
  - `clampPosition({ x, y }, { width, height }, viewport: { width, height }, margin = 8) -> { x, y }`

- [ ] **Step 1: Dodaj `order.json`** w kształcie `/orders/{orderId}` ze specu: `orderId: 1000001`, `diet: { calories: 2500 }`, `deliveries` w kolejności nieposortowanej: `2027-01-04` → `2000004`, `2026-12-29` → `2000001`, `2027-01-15` → `2000003`, `2026-12-30` → `2000002`, oraz usunięta (`deleted: true`) dostawa `2026-12-29` → `2000009` umieszczona przed nieusuniętą.

- [ ] **Step 2: Dopisz testy, które nie przechodzą:**

```js
const order = require('./fixtures/order.json');
test('parseDayHeader', () => {
  assert.deepEqual(core.parseDayHeader('Wtorek, 29grudzień'), { day: 29, month: 12 });
  assert.deepEqual(core.parseDayHeader('  Środa,  30 Grudzień '), { day: 30, month: 12 });
  assert.deepEqual(core.parseDayHeader('Piątek, 1 stycznia'), { day: 1, month: 1 });
  for (const bad of ['Moje diety', 'Wtorek, 32 grudzień', 'Wtorek, 0 grudzień', 'Wtorek', '', null])
    assert.equal(core.parseDayHeader(bad), null);
});
test('findDelivery', () => {
  assert.deepEqual(core.findDelivery(order, { day: 29, month: 12 }), { deliveryId: 2000001, date: '2026-12-29' });
  assert.deepEqual(core.findDelivery(order, { day: 4, month: 1 }), { deliveryId: 2000004, date: '2027-01-04' });
  assert.equal(core.findDelivery(order, { day: 24, month: 12 }), null);
  assert.equal(core.findDelivery({ deliveries: null }, { day: 29, month: 12 }), null);
});
test('formatDayTitle', () => {
  assert.equal(core.formatDayTitle('2026-12-29'), 'Wtorek, 29 grudnia');
  assert.equal(core.formatDayTitle('2027-01-04'), 'Poniedziałek, 4 stycznia');
});
test('buildSignature: zmienia się z dniem, zamówieniem i posiłkami', () => {
  const base = { orderId: 1000001, headerText: 'Wtorek, 29 grudzień', mealTexts: ['a', 'b'] };
  const sig = core.buildSignature(base);
  assert.equal(core.buildSignature({ ...base }), sig);
  assert.notEqual(core.buildSignature({ ...base, headerText: 'Środa, 30 grudzień' }), sig);
  assert.notEqual(core.buildSignature({ ...base, orderId: 1000002 }), sig);
  assert.notEqual(core.buildSignature({ ...base, mealTexts: ['a', 'c'] }), sig);
});
test('namesMatch', () => {
  const meals = [{ menuMealName: 'Pizza z serem pleśniowym' }, { menuMealName: null }];
  assert.equal(core.namesMatch(meals, ['KOLACJA Pizza  z serem\n pleśniowym']), true);
  assert.equal(core.namesMatch(meals, ['KOLACJA Sałatka z indykiem']), false);
  assert.equal(core.namesMatch(meals, []), true);
});
test('clampPosition', () => {
  const size = { width: 300, height: 200 }, vp = { width: 1440, height: 900 };
  assert.deepEqual(core.clampPosition({ x: 5000, y: 5000 }, size, vp), { x: 1132, y: 692 });
  assert.deepEqual(core.clampPosition({ x: -50, y: -50 }, size, vp), { x: 8, y: 8 });
  assert.deepEqual(core.clampPosition({ x: 100, y: 100 }, size, { width: 200, height: 100 }), { x: 8, y: 8 });
});
```

- [ ] **Step 3: Uruchom `npm test`.** Oczekiwane: FAIL na nowych testach.

- [ ] **Step 4: Zaimplementuj.** `parseDayHeader` przyjmuje miesiąc w mianowniku i dopełniaczu, bez względu na wielkość liter i spacje. `findDelivery` pomija `deleted: true` i przy kilku trafieniach bierze najwcześniejszą datę. `formatDayTitle` używa własnych tablic nazw i `Date.UTC`, bez `Intl`. `namesMatch` normalizuje białe znaki i wielkość liter; zwraca `true`, gdy każda niepusta `menuMealName` jest fragmentem któregoś tekstu karty, albo gdy `mealTexts` jest puste.

- [ ] **Step 5: Uruchom `npm test`.** Oczekiwane: PASS.

- [ ] **Step 6: Commit** `feat: day header parsing, delivery lookup, signature, position clamp`.

### Task 3: Klient API

**Files:**
- Create: `extension/src/api.js`, `tests/api.test.js`

**Interfaces:**
- Produces:
  - `MM.ApiError` (`extends Error`, pole `status: number`; `0` dla błędu sieci)
  - `MM.createApi(fetchFn = fetch) -> { getActiveOrders(), getOrder(orderId), getMenus(deliveryId) }`, każda metoda zwraca `Promise` z odczytanym JSON-em albo odrzuca z `ApiError`

- [ ] **Step 1: Napisz testy, które nie przechodzą.** Sztuczny `fetchFn` zapisuje wywołania i zwraca `{ ok, status, json }`:

```js
test('getMenus: adres i opcje', async () => {
  const calls = [];
  const api = MM.createApi(async (url, opts) => { calls.push([url, opts]); return { ok: true, status: 200, json: async () => ({ a: 1 }) }; });
  assert.deepEqual(await api.getMenus(2000001), { a: 1 });
  assert.deepEqual(calls[0], ['https://maczfit.pl/api/web/v1/orders/deliveries/2000001/menus',
    { method: 'GET', credentials: 'include', headers: { Accept: 'application/json' } }]);
});
test('getOrder i getActiveOrders: adresy', async () => { /* .../orders/1000001 oraz .../orders/active */ });
test('502 odrzuca z ApiError.status 502', async () => { /* ok: false, status: 502 */ });
test('401 odrzuca z ApiError.status 401', async () => { /* ok: false, status: 401 */ });
test('HTML zamiast JSON odrzuca z ApiError', async () => { /* json: async () => { throw new SyntaxError('x') } → instanceof MM.ApiError */ });
test('błąd sieci odrzuca z ApiError.status 0', async () => { /* fetchFn rzuca TypeError */ });
```

- [ ] **Step 2: Uruchom `npm test`.** Oczekiwane: FAIL.
- [ ] **Step 3: Zaimplementuj `extension/src/api.js`.** Wspólna funkcja `get(path)`; żadnych innych metod HTTP w pliku.
- [ ] **Step 4: Uruchom `npm test`.** Oczekiwane: PASS.
- [ ] **Step 5: Commit** `feat: read-only Maczfit API client`.

### Task 4: Czytanie strony

**Files:**
- Create: `extension/src/page.js`, `tests/page.test.js`, `tests/fixtures/page.html`

**Interfaces:**
- Consumes: `MM.core.parseDayHeader`
- Produces (`MM.page`):
  - `readPage(doc) -> PageInfo`
  - `observePage(doc, onChange, debounceMs = 300) -> () => void` (zwraca funkcję wyłączającą)

- [ ] **Step 1: Dodaj `page.html`**, wycinek odwzorowujący strukturę ze specu, z klasami w stylu Tailwind (bez znaczenia dla testów):

```html
<main>
  <section><div><p>Zamówienie: #1000001</p><span>Aktywne</span></div></section>
  <div class="sidebar">
    <div class="flex items-center"><p>Wtorek</p><span>, </span><span>29</span><p>grudzień</p></div>
    <p>Masz jeszcze 0 dni, 23 godziny, 44 minuty na zmianę posiłków</p>
    <div class="card"><div><p>ŚNIADANIE</p><p>Bułki proteinowe z wołowiną</p><p>Szczegóły posiłku</p></div>
      <div><button><p>Zmień</p></button></div></div>
    <div class="card"><div><p>OBIAD</p><p>Kurczak w sosie szpinakowym</p><a><p>Szczegóły posiłku</p></a></div></div>
  </div>
  <div role="dialog"><div><p>Pancakes kakaowe</p><p>Szczegóły posiłku</p></div></div>
</main>
```

- [ ] **Step 2: Napisz testy, które nie przechodzą** (jsdom: `new JSDOM(html).window.document`):

```js
test('readPage: dzień, zamówienie, posiłki', () => {
  const info = MM.page.readPage(doc);
  assert.equal(info.headerText, 'Wtorek, 29 grudzień');
  assert.equal(info.orderId, 1000001);
  assert.equal(info.mealTexts.length, 2);
  assert.match(info.mealTexts[0], /Bułki proteinowe z wołowiną/);
  assert.match(info.mealTexts[1], /Kurczak w sosie szpinakowym/);
});
test('readPage: pomija okno dialogowe i odliczanie', () => {
  const all = MM.page.readPage(doc).mealTexts.join(' ');
  assert.doesNotMatch(all, /Pancakes/); assert.doesNotMatch(all, /Masz jeszcze/);
});
test('readPage: strona bez nagłówka dnia', () => {
  assert.deepEqual(MM.page.readPage(new JSDOM('<main><p>Moje dane</p></main>').window.document),
    { headerText: null, orderId: null, mealTexts: [] });
});
test('readPage: pomija własny widget', () => { /* element #maczfit-makro-root z tekstem "Wtorek" nie jest brany za nagłówek */ });
test('observePage: jedna seria zmian daje jedno wywołanie, po wyłączeniu żadnego', async () => { /* debounceMs = 10 */ });
```

- [ ] **Step 3: Uruchom `npm test`.** Oczekiwane: FAIL.

- [ ] **Step 4: Zaimplementuj `extension/src/page.js`.** Szukanie wyłącznie po tekście, nigdy po klasach:
  - nagłówek: `<p>` bez dzieci, którego tekst to polska nazwa dnia tygodnia; tekst rodzica musi przejść `parseDayHeader`; wynik w postaci `"<Dzień>, <liczba> <miesiąc>"`,
  - zamówienie: element bez dzieci z tekstem `Zamówienie: #<liczba>`,
  - posiłki: dla każdego elementu bez dzieci z tekstem „Szczegóły posiłku” poza `[role=dialog]` bierze najbliższego przodka, którego tekst jest dłuższy niż sam link, i zwraca jego tekst bez „Szczegóły posiłku” i „Zmień”,
  - `observePage`: `MutationObserver` na `doc.body` (`childList`, `subtree`, `characterData`, bez `attributes`).

- [ ] **Step 5: Uruchom `npm test`.** Oczekiwane: PASS.
- [ ] **Step 6: Commit** `feat: read selected day, order and meals from the page`.

### Task 5: Widget: stany i wygląd

**Files:**
- Create: `extension/src/styles.js`, `extension/src/widget.js`, `tests/widget.test.js`

**Interfaces:**
- Produces:
  - `MM.WIDGET_CSS: string`
  - `MM.createWidget(doc, handlers) -> { host, render(state: WidgetState), destroy() }`, gdzie `handlers = { onRetry() }` (kolejne zadania dokładają pola)
  - `host` to `<div id="maczfit-makro-root">` dopięty do `doc.documentElement`, z otwartym Shadow DOM
  - zaczepy dla testów i kolejnych zadań, atrybut `data-mm`: `header`, `title`, `body`, `kcal`, `diet-kcal`, `protein-grams`, `protein-percent`, `carbs-grams`, `carbs-percent`, `fat-grams`, `fat-percent`, `note`, `message`, `action`

- [ ] **Step 1: Napisz testy, które nie przechodzą** (jsdom, `q = s => widget.host.shadowRoot.querySelector('[data-mm="' + s + '"]')`):

```js
const data = { kind: 'data', title: 'Wtorek, 29 grudnia', kcal: 2503, dietKcal: 2500, goal: null, note: null, refreshing: false, stale: false,
  macros: { protein: { grams: 156, percent: 25 }, carbs: { grams: 213, percent: 35 }, fat: { grams: 108, percent: 40 } } };
test('data: liczby i podpisy', () => {
  widget.render(data);
  assert.equal(q('title').textContent, 'Wtorek, 29 grudnia');
  assert.equal(q('kcal').textContent, '2503 kcal');
  assert.equal(q('diet-kcal').textContent, 'dieta: 2500 kcal');
  assert.equal(q('protein-grams').textContent, '156 g'); assert.equal(q('protein-percent').textContent, '25%');
  assert.equal(q('carbs-grams').textContent, '213 g');   assert.equal(q('fat-percent').textContent, '40%');
  assert.match(q('body').textContent, /Białko/); assert.match(q('body').textContent, /Węglowodany/); assert.match(q('body').textContent, /Tłuszcz/);
  assert.equal(q('note'), null); assert.equal(q('message'), null);
});
test('data bez kaloryczności diety nie pokazuje linijki diety', () => { /* dietKcal: null → q('diet-kcal') === null */ });
test('data z dopiskiem o brakach', () => { /* note: 'Brak danych dla 2 z 5 posiłków' → q('note').textContent */ });
test('stale: dopisek i przycisk Odśwież woła onRetry', () => { /* 'Dane mogą być nieaktualne', q('action').textContent === 'Odśwież' */ });
test('refreshing: liczby zostają, body ma klasę is-refreshing', () => {});
test('loading / unpublished / no-delivery: komunikaty', () => {
  /* 'Ładowanie…', 'Menu na ten dzień nie jest jeszcze dostępne', 'Brak dostawy w tym dniu'; tytuł widoczny; brak q('kcal') */
});
test('error: komunikat i Spróbuj ponownie woła onRetry', () => { /* 'Nie udało się pobrać danych' */ });
test('hidden: host niewidoczny; kolejny render data pokazuje go znowu', () => { /* host.style.display === 'none' */ });
test('destroy usuwa host z dokumentu', () => {});
test('style: wartości marki są w arkuszu', () => {
  for (const token of ['Lato', '#C10016', '#142344', '#505050', '#525252', '#171717', '#D4D4D4', '9999px'])
    assert.ok(MM.WIDGET_CSS.includes(token), token);
});
```

- [ ] **Step 2: Uruchom `npm test`.** Oczekiwane: FAIL.

- [ ] **Step 3: Zaimplementuj `styles.js` i `widget.js`.** Treść wstawiana wyłącznie przez `textContent`, nigdy `innerHTML` z danymi. Style według sekcji „Wygląd” specu: karta biała, zaokrąglenie 8 px, padding 16 px, cień lżejszy od modala Maczfitu; tytuł 20/24 700 `#171717`; kalorie jako największa liczba w `#142344`; nazwy makro 12/16 wersalikami `#505050`; gramy 16/24 700 `#142344`; procenty i teksty pomocnicze 12/16 `#525252`; przycisk akcji jak „Zmień” (pigułka 33 px, ramka `#D4D4D4`, tekst `#C10016` 12/16 700). `:host` resetuje dziedziczone style (`all: initial`), `position: fixed`, `z-index: 2147483000`, domyślnie prawy dolny róg z marginesem 24 px, szerokość 300 px.

- [ ] **Step 4: Uruchom `npm test`.** Oczekiwane: PASS.
- [ ] **Step 5: Commit** `feat: widget states rendered in Maczfit style`.

### Task 6: Kontroler, manifest i pierwsza działająca wersja

**Files:**
- Create: `extension/src/controller.js`, `extension/src/content.js`, `extension/manifest.json`, `scripts/build-inject.js`, `tests/controller.test.js`, `tests/manifest.test.js`

**Interfaces:**
- Consumes: `MM.core.*`, `MM.createApi`, `MM.page.readPage`, `MM.page.observePage`, `MM.createWidget`
- Produces:
  - `MM.createController({ doc, win, api, widget, getSettings, delay }) -> { tick(): Promise<void>, refresh(): Promise<void>, stop() }`
    - `getSettings(): Settings` (w tym zadaniu `content.js` podaje stałe `{ proteinGoalEnabled: false, proteinGoalGrams: null }`)
    - `delay(ms): Promise<void>` (do ponowienia po 1500 ms; testy podają natychmiastowe)
    - `tick()` czyta stronę i odświeża tylko przy zmianie podpisu; `refresh()` wymusza pobranie
  - `scripts/build-inject.js`: wypisuje na stdout jeden skrypt z wszystkimi plikami `extension/src/` w kolejności z manifestu, poprzedzony atrapą `chrome.storage.local` opartą o `localStorage` (tylko do wstrzyknięć testowych)

- [ ] **Step 1: Napisz testy kontrolera, które nie przechodzą.** jsdom z `page.html`, sztuczne `api` liczące wywołania, sztuczny `widget` zapisujący stany, `win.location.pathname` ustawiane w teście:

```js
test('pokazuje sumy wybranego dnia', async () => {
  await controller.tick();
  const s = lastState();
  assert.equal(s.kind, 'data'); assert.equal(s.title, 'Wtorek, 29 grudnia');
  assert.equal(s.kcal, 2503); assert.equal(s.dietKcal, 2500);
  assert.deepEqual(api.calls, ['getOrder:1000001', 'getMenus:2000001']);
});
test('ten sam podpis nie wysyła zapytań', async () => { /* drugi tick() → api.calls bez zmian */ });
test('zmiana dnia pobiera menu nowej dostawy, zamówienie z pamięci', async () => { /* nagłówek na "Środa, 30 grudzień" → dochodzi tylko 'getMenus:2000002' */ });
test('zmiana posiłku pobiera menu tej samej dostawy ponownie', async () => {});
test('pierwsze pobranie pokazuje loading, odświeżanie znanego dnia pokazuje refreshing', async () => {});
test('poza /moje-konto/moje-diety widget jest hidden i nie ma zapytań', async () => {});
test('brak nagłówka dnia: hidden', async () => {});
test('brak numeru zamówienia na stronie: używa getActiveOrders', async () => {});
test('dzień bez dostawy: ponawia getOrder raz, potem no-delivery z tytułem ze strony', async () => {});
test('menu nieopublikowane: unpublished', async () => {});
test('502: error; refresh() pobiera ponownie i pokazuje dane', async () => {});
test('wygasła sesja (ApiError 401): error, bez wyjątku z tick()', async () => {});
test('odpowiedź dla starego dnia nie nadpisuje nowego', async () => {
  /* getMenus(2000001) rozwiązywane ręcznie po getMenus(2000002); ostatni stan ma tytuł 'Środa, 30 grudnia' */
});
test('nazwy z API niezgodne z sidebarem: jedno ponowienie po delay(1500), potem stale: true', async () => {});
test('wyjątek w readPage nie wychodzi z tick(), widget hidden', async () => {});
```

- [ ] **Step 2: Napisz test manifestu, który nie przechodzi** (`tests/manifest.test.js`): `manifest_version === 3`; `permissions` równe `['storage']`; brak kluczy `host_permissions`, `background`, `action`, `web_accessible_resources`; jeden wpis `content_scripts` z `matches` równym `['https://maczfit.pl/*']`; każdy plik z `js` istnieje; `controller.js` jest po plikach, których używa, a `content.js` ostatni.

- [ ] **Step 3: Uruchom `npm test`.** Oczekiwane: FAIL.

- [ ] **Step 4: Zaimplementuj.** Kontroler trzyma w pamięci zamówienia według numeru, ostatni podpis i licznik żądań do odrzucania spóźnionych odpowiedzi. `content.js`: usuwa istniejący `#maczfit-makro-root` (ponowne wstrzyknięcie), tworzy zależności, podpina `observePage(doc, () => controller.tick())` i wywołuje pierwszy `tick()`; całość w `try/catch`. Manifest: `name: "Makro dla Maczfit"`, `version: "1.0.0"`, opis „Podsumowanie kalorii i makroskładników wybranego dnia na stronie Moje diety w Maczfit. Nieoficjalny dodatek, niepowiązany z Maczfit.”, `run_at: "document_idle"`.

- [ ] **Step 5: Uruchom `npm test`.** Oczekiwane: PASS.

- [ ] **Step 6: Sprawdzenie na żywej stronie (sesja główna, Claude in Chrome w Brave).** Wstrzyknij wynik `node scripts/build-inject.js` na `https://maczfit.pl/moje-konto/moje-diety`. Oczekiwane dla 29.12.2026: „2503 kcal”, 156 g / 213 g / 108 g, 25% / 35% / 40%. Kliknij inny dzień z opublikowanym menu i dzień bez menu (15.01): widget przelicza się i pokazuje komunikat. Bez klikania „Zmień” i bez wybierania posiłków.

- [ ] **Step 7: Commit** `feat: controller, manifest and first working slice`.

- [ ] **Step 8: PUNKT KONTROLNY Z AUTOREM.** Poproś autora o wczytanie folderu `extension/` w `brave://extensions` (tryb dewelopera, „Załaduj rozpakowane”) i potwierdzenie, że na stronie Moje diety widać sumy. To jedyne potwierdzenie, że zapytania ze skryptu w kontekście odizolowanym przechodzą. Nie zaczynaj zadania 7 bez odpowiedzi. Jeśli sumy się nie pojawiają, a w konsoli są błędy zapytań: przenieś `api.js` do drugiego wpisu `content_scripts` z `"world": "MAIN"` i połącz go z kontrolerem przez `window.postMessage` (tylko GET, bez podmiany `fetch`), zgodnie z sekcją „Sprawdzanie” specu.

### Task 7: Przeciąganie, zwijanie i pamięć pozycji

**Files:**
- Create: `extension/src/storage.js`, `tests/storage.test.js`
- Modify: `extension/src/widget.js`, `extension/src/styles.js`, `extension/src/content.js`, `extension/manifest.json`, `tests/widget.test.js`

**Interfaces:**
- Consumes: `MM.core.clampPosition`
- Produces:
  - `MM.createStore(area) -> { load(): Promise<Stored>, save(partial): Promise<void> }`, `Stored = { position: { x, y } | null, collapsed: boolean, settings: Settings }`; klucz `maczfitMakro`; domyślnie `{ position: null, collapsed: false, settings: { proteinGoalEnabled: false, proteinGoalGrams: null } }`; `area` ma interfejs `chrome.storage.local` (`get(key)`, `set(obj)` zwracające `Promise`)
  - widget: nowe metody `setPosition(pos | null)`, `setCollapsed(bool)`; nowe pola `handlers`: `onPositionChange(pos)`, `onCollapseChange(bool)`; nowe zaczepy `data-mm`: `collapse`

- [ ] **Step 1: Napisz testy, które nie przechodzą.**
  - `storage.test.js` (sztuczne `area` na obiekcie): pusty magazyn daje wartości domyślne; `save({ collapsed: true })` nie kasuje `position` ani `settings`; uszkodzony wpis (np. tekst zamiast obiektu) daje wartości domyślne; odrzucenie `area.get` daje wartości domyślne, bez wyjątku.
  - `widget.test.js`: `setPosition({ x: 5000, y: 5000 })` przy oknie 1024×768 ustawia `host.style.left/top` na wartości z `clampPosition`; `setPosition(null)` wraca do prawego dolnego rogu; zdarzenie `resize` na oknie przycina pozycję; `setCollapsed(true)` ukrywa `body`, zostawia `header`, a przycisk `collapse` ma `aria-label` „Rozwiń” (rozwinięty: „Zwiń”); kliknięcie `collapse` woła `onCollapseChange(true)`; sekwencja `pointerdown` na `header` → `pointermove` → `pointerup` przesuwa host i woła `onPositionChange` raz, z pozycją końcową; `pointerdown` na przycisku w nagłówku nie zaczyna przeciągania.

- [ ] **Step 2: Uruchom `npm test`.** Oczekiwane: FAIL.

- [ ] **Step 3: Zaimplementuj.** Przeciąganie na zdarzeniach wskaźnika z `setPointerCapture` na nagłówku (jeśli jsdom nie ma `PointerEvent`, testy wysyłają `MouseEvent` o tych samych nazwach typów, a kod czyta tylko `clientX`/`clientY`). Kursor `grab`/`grabbing`, `user-select: none` na nagłówku. `content.js` wczytuje `Stored` przed pierwszym renderem i zapisuje zmiany. `storage.js` dochodzi do `content_scripts` w manifeście przed `controller.js`.

- [ ] **Step 4: Uruchom `npm test`.** Oczekiwane: PASS.
- [ ] **Step 5: Sprawdzenie na żywej stronie (sesja główna):** przeciągnij widget, przeładuj stronę, pozycja zostaje; zwiń i rozwiń.
- [ ] **Step 6: Commit** `feat: draggable, collapsible widget with remembered position`.

### Task 8: Ustawienia i cel białka

**Files:**
- Modify: `extension/src/widget.js`, `extension/src/styles.js`, `extension/src/content.js`, `tests/widget.test.js`, `tests/controller.test.js`

**Interfaces:**
- Consumes: `MM.core.validateGoal`, `MM.createStore`, `DayView.goal`
- Produces:
  - widget: metoda `setSettings(settings)`; pole `handlers.onSaveSettings(settings)`; zaczepy `data-mm`: `settings-open`, `goal`, `goal-bar`, `goal-text`, `modal`, `modal-backdrop`, `modal-close`, `goal-enabled`, `goal-grams`, `goal-error`, `save`, `cancel`
  - kontroler: metoda `settingsChanged()` przelicza i renderuje ostatni dzień z nowymi ustawieniami bez zapytania do API

- [ ] **Step 1: Napisz testy, które nie przechodzą.**
  - Widok celu: stan `data` z `goal: { grams: 180, ratio: 0.866, reached: false, text: 'brakuje 24 g' }` daje `protein-grams` równe „156 / 180 g”, `goal-text` równe „brakuje 24 g”, szerokość wypełnienia `goal-bar` równą `86.6%`; przy `reached: true` element `goal` ma klasę `is-reached`; przy `goal: null` nie ma `goal`, a `protein-grams` to „156 g”.
  - Modal: kliknięcie `settings-open` pokazuje `modal` z tytułem „Ustawienia”, checkboxem „Pokazuj cel białka” i polem „Cel białka (g)” wypełnionymi z `setSettings`; pole jest `disabled` przy odznaczonym checkboxie i zachowuje wartość; „Zapisz” z `'180'` woła `onSaveSettings({ proteinGoalEnabled: true, proteinGoalGrams: 180 })` i zamyka modal; „Zapisz” z `'180,5'`, `''`, `'abc'` przy zaznaczonym checkboxie nie woła `onSaveSettings`, a `goal-error` ma tekst „Wpisz liczbę całkowitą od 1 do 500”; „Zapisz” z odznaczonym checkboxem i niepoprawnym polem zapisuje `proteinGoalEnabled: false` z poprzednią poprawną liczbą; „Anuluj”, `modal-close`, klawisz Esc i kliknięcie `modal-backdrop` zamykają bez zapisu, a ponowne otwarcie pokazuje wartości zapisane, nie porzucone.
  - Kontroler: po zmianie `getSettings()` i `settingsChanged()` ostatni stan ma `goal.text` „brakuje 24 g”, a `api.calls` się nie zmienia.

- [ ] **Step 2: Uruchom `npm test`.** Oczekiwane: FAIL.

- [ ] **Step 3: Zaimplementuj.** Modal w tym samym Shadow DOM, wyśrodkowany, styl z sekcji „Wygląd”: zaokrąglenie 20 px, cień `0 7px 15px 7px rgba(0,0,0,0.25)`, tło `rgba(0,0,0,0.4)`, krzyżyk 24 px w prawym górnym rogu; „Zapisz” jako przycisk główny, „Anuluj” konturowy. Pasek celu: tor `#D4D4D4`, wypełnienie `#C10016`, po osiągnięciu celu `#588812`. Ikony jako konturowe SVG. `content.js`: `onSaveSettings` zapisuje do magazynu, podmienia ustawienia i woła `controller.settingsChanged()`.

- [ ] **Step 4: Uruchom `npm test`.** Oczekiwane: PASS.
- [ ] **Step 5: Sprawdzenie na żywej stronie (sesja główna):** włącz cel 180 g dla 29.12 → „156 / 180 g” i „brakuje 24 g”; wyłącz → znika; ustawienia przetrwają przeładowanie.
- [ ] **Step 6: Commit** `feat: settings modal with optional protein goal`.

### Task 9: Zgodność wyglądu z Maczfitem

**Files:**
- Modify: `extension/src/styles.js` (i `extension/src/widget.js`, jeśli trzeba zmienić strukturę)

- [ ] **Step 1: Zrób zrzut porównawczy (sesja główna):** widget ustawiony obok sidebara dnia na żywej stronie, z włączonym celem; osobno otwarty modal ustawień. Zapisz oba zrzuty na dysk, żeby pokazać je autorowi.

- [ ] **Step 2: Porównaj wyliczone style widgetu ze stroną** (`getComputedStyle` na elementach widgetu i na ich odpowiednikach z tabel „Wygląd”). Lista kontrolna, każdy punkt musi się zgadzać co do wartości:
  - font rodziny Lato faktycznie użyty w widgecie (nie font zastępczy),
  - tytuł widgetu = nagłówek dnia w sidebarze (rozmiar, grubość, kolor),
  - nazwy makro = etykiety statystyk, gramy = wartości statystyk,
  - teksty pomocnicze = opisy posiłków,
  - małe przyciski = przycisk „Zmień”, przyciski modala = „Przedłuż dietę” i „Edytuj”,
  - zaokrąglenia karty i modala, kolor czerwieni, przyciemnienie tła modala.

- [ ] **Step 3: Popraw rozbieżności** i powtórz krok 2, aż lista jest czysta. Sprawdź też widget na tle białej karty i szarego tła strony oraz nad otwartym oknem „Zmień” (otwarcie okna jest dozwolone, wybór posiłku nie).

- [ ] **Step 4: Uruchom `npm test`.** Oczekiwane: PASS.
- [ ] **Step 5: Commit** `style: match Maczfit typography, colors and components`.

### Task 10: Ikony, paczka i dokumentacja

**Files:**
- Create: `scripts/make-icons.js`, `scripts/package.sh`, `extension/icons/icon-16.png`, `icon-48.png`, `icon-128.png`, `README.md`, `docs/store/listing.md`
- Modify: `extension/manifest.json`, `tests/manifest.test.js`, `package.json`

- [ ] **Step 1: Dopisz testy manifestu, które nie przechodzą:** `icons` ma klucze `16`, `48`, `128`; każdy plik istnieje, zaczyna się sygnaturą PNG i ma w nagłówku IHDR wymiary zgodne z kluczem.

- [ ] **Step 2: Uruchom `npm test`.** Oczekiwane: FAIL.

- [ ] **Step 3: Napisz `scripts/make-icons.js`** (czysty Node, `zlib`, bez zależności): czerwony (`#C10016`) kwadrat z zaokrąglonymi rogami i trzema białymi pionowymi słupkami różnej wysokości. Bez logo i liternictwa Maczfitu. Wygeneruj trzy pliki i wpisz je do manifestu.

- [ ] **Step 4: Napisz `scripts/package.sh`:** uruchamia `npm test`, potem pakuje zawartość `extension/` (manifest w korzeniu archiwum) do `dist/makro-dla-maczfit-<version>.zip`, z wersją czytaną z manifestu. Dodaj skrypty `npm run icons` i `npm run package`.

- [ ] **Step 5: Napisz `README.md` po polsku:** co robi rozszerzenie; instalacja z folderu w Brave i Chrome; jak ustawić cel białka; jak liczone są procenty; prywatność (tylko odczyt, nic poza `maczfit.pl`, dane tylko w przeglądarce); ograniczenia ze specu (dodatki, wiele sztuk posiłku); jak uruchomić testy i zbudować zip; dopisek, że to nieoficjalny dodatek.

- [ ] **Step 6: Napisz `docs/store/listing.md`:** nazwa, krótki opis (do 132 znaków), pełny opis, uzasadnienie uprawnienia `storage`, uzasadnienie dopasowania do `maczfit.pl`, oświadczenie o prywatności, lista zrzutów ekranu do zrobienia przez autora.

- [ ] **Step 7: Uruchom `npm test` i `npm run package`.** Oczekiwane: PASS; `unzip -l dist/*.zip` pokazuje `manifest.json` w korzeniu, pliki `src/` i `icons/`, bez `tests/` i `node_modules/`.

- [ ] **Step 8: Commit** `chore: icons, packaging script, README and store listing`.

### Task 11: Sprawdzenie końcowe

- [ ] **Step 1: `npm test`.** Oczekiwane: wszystkie testy przechodzą.
- [ ] **Step 2: Przeszukaj repozytorium** pod kątem prawdziwych numerów zamówień i dostaw oraz adresu (`git grep -nE` z prawdziwym numerem zamówienia, początkiem identyfikatorów dostaw i nazwą ulicy, wpisanymi tylko w terminalu). Oczekiwane: brak trafień.
- [ ] **Step 3: Sprawdzenie na żywej stronie (sesja główna):** dzień z danymi, dzień bez menu, dzień z błędem 502 (29.01), przełączanie dni tam i z powrotem, przejście na inną podstronę konta i powrót (widget znika i wraca), przeciąganie, ustawienia. Zrzuty ekranu na dysk.
- [ ] **Step 4: Przekaż autorowi do sprawdzenia:** wczytanie gotowego `extension/` w `brave://extensions`; jedna prawdziwa wymiana posiłku z obserwacją, że widget się przelicza. Zapisz w odpowiedzi, czego nie dało się sprawdzić bez autora.

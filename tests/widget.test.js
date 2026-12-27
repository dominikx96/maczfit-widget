const test = require('node:test');
const assert = require('node:assert/strict');
const { JSDOM } = require('jsdom');
require('../extension/src/core.js');
require('../extension/src/styles.js');
const MM = require('../extension/src/widget.js');

const DATA = {
  kind: 'data',
  title: 'Wtorek, 29 grudnia',
  kcal: 2503,
  dietKcal: 2500,
  macros: { protein: { grams: 156, percent: 25 }, carbs: { grams: 213, percent: 35 }, fat: { grams: 108, percent: 40 } },
  goal: null,
  note: null,
  refreshing: false,
  stale: false,
};

function setup(handlers = {}) {
  const dom = new JSDOM('<!doctype html><html><body><main></main></body></html>', { pretendToBeVisual: true });
  const doc = dom.window.document;
  const widget = MM.createWidget(doc, handlers);
  const q = (name) => widget.host.shadowRoot.querySelector(`[data-mm="${name}"]`);
  return { dom, doc, widget, q };
}

test('host: jeden element z otwartym Shadow DOM, poza treścią strony', () => {
  const { doc, widget } = setup();
  assert.equal(widget.host.id, 'maczfit-makro-root');
  assert.equal(widget.host.parentNode, doc.documentElement);
  assert.ok(widget.host.shadowRoot);
  assert.equal(doc.querySelectorAll('#maczfit-makro-root').length, 1);
});

test('data: liczby i podpisy', () => {
  const { widget, q } = setup();
  widget.render(DATA);
  assert.equal(q('title').textContent, 'Wtorek, 29 grudnia');
  assert.equal(q('kcal').textContent, '2503 kcal');
  assert.equal(q('diet-kcal').textContent, 'dieta: 2500 kcal');
  assert.equal(q('protein-grams').textContent, '156 g');
  assert.equal(q('protein-percent').textContent, '25%');
  assert.equal(q('carbs-grams').textContent, '213 g');
  assert.equal(q('carbs-percent').textContent, '35%');
  assert.equal(q('fat-grams').textContent, '108 g');
  assert.equal(q('fat-percent').textContent, '40%');
  assert.match(q('body').textContent, /Białko/);
  assert.match(q('body').textContent, /Węglowodany/);
  assert.match(q('body').textContent, /Tłuszcz/);
  assert.equal(q('note'), null);
  assert.equal(q('message'), null);
  assert.equal(q('action'), null);
});

test('data bez kaloryczności diety nie pokazuje linijki diety', () => {
  const { widget, q } = setup();
  widget.render({ ...DATA, dietKcal: null });
  assert.equal(q('diet-kcal'), null);
  assert.equal(q('kcal').textContent, '2503 kcal');
});

test('data z dopiskiem o brakach', () => {
  const { widget, q } = setup();
  widget.render({ ...DATA, note: 'Brak danych dla 2 z 5 posiłków' });
  assert.equal(q('note').textContent, 'Brak danych dla 2 z 5 posiłków');
});

test('stale: dopisek i przycisk Odśwież woła onRetry', () => {
  let retries = 0;
  const { widget, q } = setup({ onRetry: () => { retries += 1; } });
  widget.render({ ...DATA, stale: true });
  assert.equal(q('message').textContent, 'Dane mogą być nieaktualne');
  assert.equal(q('action').textContent, 'Odśwież');
  assert.equal(q('kcal').textContent, '2503 kcal');
  q('action').click();
  assert.equal(retries, 1);
});

test('refreshing: liczby zostają, body ma klasę is-refreshing', () => {
  const { widget, q } = setup();
  widget.render({ ...DATA, refreshing: true });
  assert.equal(q('kcal').textContent, '2503 kcal');
  assert.ok(q('body').classList.contains('is-refreshing'));
  widget.render(DATA);
  assert.ok(!q('body').classList.contains('is-refreshing'));
});

test('loading / unpublished / no-delivery: komunikaty', () => {
  const { widget, q } = setup();
  const cases = {
    loading: 'Ładowanie…',
    unpublished: 'Menu na ten dzień nie jest jeszcze dostępne',
    'no-delivery': 'Brak dostawy w tym dniu',
  };
  for (const [kind, text] of Object.entries(cases)) {
    widget.render({ kind, title: 'Środa, 30 grudnia' });
    assert.equal(q('title').textContent, 'Środa, 30 grudnia');
    assert.equal(q('message').textContent, text);
    assert.equal(q('kcal'), null);
    assert.equal(q('action'), null);
  }
});

test('error: komunikat i Spróbuj ponownie woła onRetry', () => {
  let retries = 0;
  const { widget, q } = setup({ onRetry: () => { retries += 1; } });
  widget.render({ kind: 'error', title: 'Wtorek, 29 grudnia' });
  assert.equal(q('message').textContent, 'Nie udało się pobrać danych');
  assert.equal(q('action').textContent, 'Spróbuj ponownie');
  q('action').click();
  assert.equal(retries, 1);
});

test('wyjątek w onRetry nie wychodzi z kliknięcia', () => {
  const { widget, q, dom } = setup({ onRetry: () => { throw new Error('boom'); } });
  let pageErrors = 0;
  dom.window.addEventListener('error', () => { pageErrors += 1; });
  widget.render({ kind: 'error', title: 'Wtorek, 29 grudnia' });
  q('action').click();
  assert.equal(pageErrors, 0);
});

test('hidden: host niewidoczny; kolejny render data pokazuje go znowu', () => {
  const { widget } = setup();
  widget.render({ kind: 'hidden' });
  assert.equal(widget.host.style.display, 'none');
  widget.render(DATA);
  assert.notEqual(widget.host.style.display, 'none');
});

test('tekst z danych nie jest interpretowany jako HTML', () => {
  const { widget, q } = setup();
  widget.render({ ...DATA, title: '<img src=x onerror=alert(1)>', note: '<b>x</b>' });
  assert.equal(q('title').children.length, 0);
  assert.equal(q('note').children.length, 0);
});

test('destroy usuwa host z dokumentu', () => {
  const { doc, widget } = setup();
  widget.destroy();
  assert.equal(doc.getElementById('maczfit-makro-root'), null);
});

test('style: wartości marki są w arkuszu', () => {
  for (const token of ['Lato', '#C10016', '#142344', '#505050', '#525252', '#171717', '#D4D4D4', '9999px'])
    assert.ok(MM.WIDGET_CSS.includes(token), token);
  const { widget } = setup();
  assert.equal(widget.host.shadowRoot.querySelector('style').textContent, MM.WIDGET_CSS);
});

// --- Zadanie 7: pozycja, przeciąganie, zwijanie ---

function setupSized(handlers = {}) {
  const t = setup(handlers);
  const host = t.widget.host;
  host.getBoundingClientRect = () => ({
    width: 300,
    height: 200,
    left: host.style.left ? parseFloat(host.style.left) : 600,
    top: host.style.top ? parseFloat(host.style.top) : 400,
  });
  t.widget.render(DATA);
  const fire = (target, type, x, y) =>
    target.dispatchEvent(new t.dom.window.MouseEvent(type, { clientX: x, clientY: y, bubbles: true, composed: true, cancelable: true }));
  return { ...t, host, fire };
}

test('setPosition: przycina pozycję do okna 1024×768', () => {
  const { widget, host } = setupSized();
  widget.setPosition({ x: 5000, y: 5000 });
  assert.equal(host.style.left, '716px');
  assert.equal(host.style.top, '560px');
  assert.equal(host.style.right, 'auto');
  assert.equal(host.style.bottom, 'auto');
});

test('setPosition(null): wraca do domyślnego prawego dolnego rogu', () => {
  const { widget, host } = setupSized();
  widget.setPosition({ x: 100, y: 100 });
  widget.setPosition(null);
  for (const side of ['left', 'top', 'right', 'bottom']) assert.equal(host.style[side], '');
});

test('zmniejszenie okna przycina pozycję', () => {
  const { widget, host, dom } = setupSized();
  widget.setPosition({ x: 700, y: 500 });
  assert.equal(host.style.left, '700px');
  dom.window.innerWidth = 800;
  dom.window.innerHeight = 600;
  dom.window.dispatchEvent(new dom.window.Event('resize'));
  assert.equal(host.style.left, '492px');
  assert.equal(host.style.top, '392px');
});

test('zwijanie: ukrywa body, zostawia nagłówek, zmienia opis przycisku', () => {
  const { widget, q } = setupSized();
  assert.equal(q('collapse').getAttribute('aria-label'), 'Zwiń');
  assert.equal(q('collapse').getAttribute('aria-expanded'), 'true');
  widget.setCollapsed(true);
  assert.equal(q('body').hidden, true);
  assert.ok(q('header'));
  assert.equal(q('title').textContent, 'Wtorek, 29 grudnia');
  assert.equal(q('collapse').getAttribute('aria-label'), 'Rozwiń');
  assert.equal(q('collapse').getAttribute('aria-expanded'), 'false');
  widget.setCollapsed(false);
  assert.equal(q('body').hidden, false);
});

test('kliknięcie przycisku zwijania woła onCollapseChange', () => {
  const changes = [];
  const { q } = setupSized({ onCollapseChange: (value) => changes.push(value) });
  q('collapse').click();
  assert.equal(q('body').hidden, true);
  q('collapse').click();
  assert.deepEqual(changes, [true, false]);
});

test('przeciąganie za nagłówek przesuwa widget i raz zgłasza pozycję końcową', () => {
  const positions = [];
  const { host, q, fire, dom } = setupSized({ onPositionChange: (pos) => positions.push(pos) });
  fire(q('header'), 'pointerdown', 100, 100);
  fire(dom.window, 'pointermove', 130, 110);
  assert.equal(host.style.left, '630px');
  assert.equal(host.style.top, '410px');
  fire(dom.window, 'pointermove', 150, 130);
  fire(dom.window, 'pointerup', 150, 130);
  assert.equal(host.style.left, '650px');
  assert.equal(host.style.top, '430px');
  assert.deepEqual(positions, [{ x: 650, y: 430 }]);
  fire(dom.window, 'pointermove', 300, 300);
  assert.equal(host.style.left, '650px', 'po puszczeniu ruch myszy nie przesuwa widgetu');
});

test('przeciąganie nie wychodzi poza okno', () => {
  const positions = [];
  const { host, q, fire, dom } = setupSized({ onPositionChange: (pos) => positions.push(pos) });
  fire(q('header'), 'pointerdown', 100, 100);
  fire(dom.window, 'pointermove', 5000, 5000);
  fire(dom.window, 'pointerup', 5000, 5000);
  assert.equal(host.style.left, '716px');
  assert.equal(host.style.top, '560px');
  assert.deepEqual(positions, [{ x: 716, y: 560 }]);
});

test('pointerdown na przycisku w nagłówku nie zaczyna przeciągania', () => {
  const positions = [];
  const { host, q, fire, dom } = setupSized({ onPositionChange: (pos) => positions.push(pos) });
  fire(q('collapse'), 'pointerdown', 100, 100);
  fire(dom.window, 'pointermove', 200, 200);
  fire(dom.window, 'pointerup', 200, 200);
  assert.equal(host.style.left, '');
  assert.deepEqual(positions, []);
});

test('kliknięcie nagłówka bez ruchu nie zgłasza pozycji', () => {
  const positions = [];
  const { q, fire, dom } = setupSized({ onPositionChange: (pos) => positions.push(pos) });
  fire(q('header'), 'pointerdown', 100, 100);
  fire(dom.window, 'pointerup', 100, 100);
  assert.deepEqual(positions, []);
});

test('destroy odpina nasłuchiwanie zmiany rozmiaru okna', () => {
  const { widget, host, dom } = setupSized();
  widget.setPosition({ x: 700, y: 500 });
  widget.destroy();
  dom.window.innerWidth = 800;
  dom.window.dispatchEvent(new dom.window.Event('resize'));
  assert.equal(host.style.left, '700px');
});

// --- Zadanie 8: cel białka i ustawienia ---

const GOAL = { grams: 180, ratio: 0.866, reached: false, text: 'brakuje 24 g' };

test('cel białka: gramy na tle celu, pasek i dopisek', () => {
  const { widget, q } = setup();
  widget.render({ ...DATA, goal: GOAL });
  assert.equal(q('protein-grams').textContent, '156 / 180 g');
  assert.equal(q('goal-text').textContent, 'brakuje 24 g');
  assert.equal(q('goal-bar').style.width, '86.6%');
  assert.ok(!q('goal').classList.contains('is-reached'));
  assert.equal(q('carbs-grams').textContent, '213 g');
});

test('cel osiągnięty: klasa is-reached i pełny pasek', () => {
  const { widget, q } = setup();
  widget.render({ ...DATA, goal: { grams: 150, ratio: 1, reached: true, text: 'cel osiągnięty, +6 g ponad cel' } });
  assert.ok(q('goal').classList.contains('is-reached'));
  assert.equal(q('goal-bar').style.width, '100%');
  assert.equal(q('goal-text').textContent, 'cel osiągnięty, +6 g ponad cel');
});

test('bez celu nie ma paska, a białko to same gramy', () => {
  const { widget, q } = setup();
  widget.render({ ...DATA, goal: GOAL });
  widget.render(DATA);
  assert.equal(q('goal'), null);
  assert.equal(q('goal-bar'), null);
  assert.equal(q('protein-grams').textContent, '156 g');
});

function openSettings(handlers = {}, settings = { proteinGoalEnabled: true, proteinGoalGrams: 180 }) {
  const saved = [];
  const t = setup({ onSaveSettings: (value) => saved.push(value), ...handlers });
  t.widget.render(DATA);
  t.widget.setSettings(settings);
  t.q('settings-open').click();
  const type = (value) => {
    t.q('goal-grams').value = value;
    t.q('goal-grams').dispatchEvent(new t.dom.window.Event('input', { bubbles: true }));
  };
  const check = (value) => {
    t.q('goal-enabled').checked = value;
    t.q('goal-enabled').dispatchEvent(new t.dom.window.Event('change', { bubbles: true }));
  };
  return { ...t, saved, type, check };
}

test('modal: otwiera się z zapisanymi wartościami i polskimi podpisami', () => {
  const { q } = openSettings();
  assert.ok(q('modal'));
  assert.equal(q('modal').getAttribute('role'), 'dialog');
  assert.match(q('modal').textContent, /Ustawienia/);
  assert.match(q('modal').textContent, /Pokazuj cel białka/);
  assert.match(q('modal').textContent, /Cel białka \(g\)/);
  assert.equal(q('goal-enabled').checked, true);
  assert.equal(q('goal-grams').value, '180');
  assert.equal(q('goal-grams').disabled, false);
  assert.equal(q('save').textContent, 'Zapisz');
  assert.equal(q('cancel').textContent, 'Anuluj');
  assert.equal(q('goal-error').textContent, '');
});

test('modal: przed otwarciem i po zamknięciu nie ma go w drzewie', () => {
  const t = setup();
  t.widget.render(DATA);
  assert.equal(t.q('modal'), null);
  t.q('settings-open').click();
  assert.ok(t.q('modal'));
  t.q('cancel').click();
  assert.equal(t.q('modal'), null);
  assert.equal(t.q('modal-backdrop'), null);
});

test('modal: pole celu nieaktywne przy odznaczonym checkboxie, wartość zostaje', () => {
  const { q, check } = openSettings();
  check(false);
  assert.equal(q('goal-grams').disabled, true);
  assert.equal(q('goal-grams').value, '180');
  check(true);
  assert.equal(q('goal-grams').disabled, false);
});

test('modal: bez zapisanego celu pole jest puste i nieaktywne', () => {
  const { q } = openSettings({}, { proteinGoalEnabled: false, proteinGoalGrams: null });
  assert.equal(q('goal-enabled').checked, false);
  assert.equal(q('goal-grams').value, '');
  assert.equal(q('goal-grams').disabled, true);
});

test('modal: Zapisz z poprawnym celem woła onSaveSettings i zamyka', () => {
  const { q, saved, type } = openSettings({}, { proteinGoalEnabled: false, proteinGoalGrams: null });
  q('goal-enabled').checked = true;
  q('goal-enabled').dispatchEvent(new (q('goal-enabled').ownerDocument.defaultView.Event)('change', { bubbles: true }));
  type(' 180 ');
  q('save').click();
  assert.deepEqual(saved, [{ proteinGoalEnabled: true, proteinGoalGrams: 180 }]);
  assert.equal(q('modal'), null);
});

test('modal: niepoprawny cel przy zaznaczonym checkboxie nie jest zapisywany', () => {
  for (const bad of ['180,5', '', 'abc', '0', '501']) {
    const { q, saved, type } = openSettings();
    type(bad);
    q('save').click();
    assert.deepEqual(saved, [], bad);
    assert.equal(q('goal-error').textContent, 'Wpisz liczbę całkowitą od 1 do 500', bad);
    assert.ok(q('modal'), bad);
    assert.equal(q('goal-grams').getAttribute('aria-invalid'), 'true', bad);
  }
});

test('modal: poprawienie wartości czyści komunikat błędu', () => {
  const { q, type } = openSettings();
  type('abc');
  q('save').click();
  type('170');
  assert.equal(q('goal-error').textContent, '');
});

test('modal: odznaczony checkbox z niepoprawnym polem zapisuje wyłączenie z poprzednią liczbą', () => {
  const { q, saved, type, check } = openSettings();
  type('abc');
  check(false);
  q('save').click();
  assert.deepEqual(saved, [{ proteinGoalEnabled: false, proteinGoalGrams: 180 }]);
});

test('modal: odznaczony checkbox z poprawnym polem zapisuje nową liczbę', () => {
  const { q, saved, type, check } = openSettings();
  type('200');
  check(false);
  q('save').click();
  assert.deepEqual(saved, [{ proteinGoalEnabled: false, proteinGoalGrams: 200 }]);
});

test('modal: Anuluj, krzyżyk, Esc i kliknięcie w tło zamykają bez zapisu', () => {
  const closers = {
    cancel: (t) => t.q('cancel').click(),
    close: (t) => t.q('modal-close').click(),
    escape: (t) => t.dom.window.dispatchEvent(new t.dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })),
    backdrop: (t) => {
      t.q('modal-backdrop').dispatchEvent(new t.dom.window.MouseEvent('pointerdown', { bubbles: true, composed: true }));
      t.q('modal-backdrop').click();
    },
  };
  for (const [name, close] of Object.entries(closers)) {
    const t = openSettings();
    t.type('250');
    close(t);
    assert.equal(t.q('modal'), null, name);
    assert.deepEqual(t.saved, [], name);
    t.q('settings-open').click();
    assert.equal(t.q('goal-grams').value, '180', `${name}: porzucona wartość nie wraca`);
  }
});

test('modal: kliknięcie wewnątrz okna go nie zamyka', () => {
  const { q } = openSettings();
  q('modal').click();
  assert.ok(q('modal'));
});

test('modal: po zapisie ponowne otwarcie pokazuje zapisane wartości', () => {
  const { q, type } = openSettings();
  type('165');
  q('save').click();
  q('settings-open').click();
  assert.equal(q('goal-grams').value, '165');
  assert.equal(q('goal-enabled').checked, true);
});

test('modal: klawisze wpisywane w polu nie docierają do strony', () => {
  const { q, dom, doc } = openSettings();
  let pageKeys = 0;
  doc.addEventListener('keydown', () => { pageKeys += 1; });
  q('goal-grams').dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: '1', bubbles: true, composed: true }));
  assert.equal(pageKeys, 0);
});

// --- Poprawki po sprawdzeniu na żywej stronie ---

test('modal: Enter w polu zapisuje i wstrzymuje domyślną akcję klawisza', () => {
  // W przeglądarce niewstrzymany Enter aktywował przycisk ustawień, który dostawał fokus po zamknięciu okna.
  const { q, saved, type, dom } = openSettings();
  type('170');
  const enter = new dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, composed: true, cancelable: true });
  q('goal-grams').dispatchEvent(enter);
  assert.deepEqual(saved, [{ proteinGoalEnabled: true, proteinGoalGrams: 170 }]);
  assert.equal(enter.defaultPrevented, true);
  assert.equal(q('modal'), null);
});

test('przeciąganie za treść widgetu też go przesuwa', () => {
  const positions = [];
  const { host, q, fire, dom } = setupSized({ onPositionChange: (pos) => positions.push(pos) });
  fire(q('kcal'), 'pointerdown', 100, 100);
  fire(dom.window, 'pointermove', 150, 130);
  fire(dom.window, 'pointerup', 150, 130);
  assert.equal(host.style.left, '650px');
  assert.deepEqual(positions, [{ x: 650, y: 430 }]);
});

test('pointerdown w oknie ustawień nie zaczyna przeciągania', () => {
  const positions = [];
  const { host, q, fire, dom } = setupSized({ onPositionChange: (pos) => positions.push(pos) });
  q('settings-open').click();
  fire(q('modal'), 'pointerdown', 100, 100);
  fire(dom.window, 'pointermove', 200, 200);
  fire(dom.window, 'pointerup', 200, 200);
  assert.equal(host.style.left, '');
  assert.deepEqual(positions, []);
});

// --- Poprawki po końcowej recenzji ---

test('długa data w nagłówku nie jest ucinana: tytuł może się zawijać i ma pełny tekst w podpowiedzi', () => {
  const { widget, q } = setup();
  widget.render({ ...DATA, title: 'Poniedziałek, 26 października' });
  assert.equal(q('title').textContent, 'Poniedziałek, 26 października');
  assert.equal(q('title').getAttribute('title'), 'Poniedziałek, 26 października');
  const titleRule = /\.title \{([^}]*)\}/.exec(MM.WIDGET_CSS)[1];
  assert.doesNotMatch(titleRule, /nowrap/);
  assert.doesNotMatch(titleRule, /ellipsis/);
});

test('modal: zaznaczanie tekstu w polu z puszczeniem myszy nad tłem nie zamyka okna', () => {
  const t = openSettings();
  const press = (target) => target.dispatchEvent(new t.dom.window.MouseEvent('pointerdown', { bubbles: true, composed: true }));
  press(t.q('goal-grams'));
  t.q('modal-backdrop').click();
  assert.ok(t.q('modal'), 'naciśnięcie zaczęło się w polu, więc okno zostaje');
  press(t.q('modal-backdrop'));
  t.q('modal-backdrop').click();
  assert.equal(t.q('modal'), null, 'naciśnięcie i puszczenie na tle zamyka okno');
});

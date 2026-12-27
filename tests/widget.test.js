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

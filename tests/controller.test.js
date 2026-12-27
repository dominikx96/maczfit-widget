const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
require('../extension/src/core.js');
require('../extension/src/api.js');
require('../extension/src/page.js');
const MM = require('../extension/src/controller.js');

const html = fs.readFileSync(path.join(__dirname, 'fixtures/page.html'), 'utf8');
const order = require('./fixtures/order.json');
const published = require('./fixtures/menus-published.json');
const unpublished = require('./fixtures/menus-unpublished.json');
const flush = () => new Promise((resolve) => setImmediate(resolve));

function setup(options = {}) {
  const doc = new JSDOM(html).window.document;
  const win = { location: { pathname: '/moje-konto/moje-diety' } };
  const calls = [];
  const api = {
    calls,
    getActiveOrders: async () => { calls.push('getActiveOrders'); return [{ orderId: 1000001 }]; },
    getOrder: async (id) => { calls.push(`getOrder:${id}`); return order; },
    getMenus: async (id) => { calls.push(`getMenus:${id}`); return published; },
    ...options.api,
  };
  const states = [];
  const widget = { render: (state) => states.push(state) };
  const delays = [];
  let settings = { proteinGoalEnabled: false, proteinGoalGrams: null };
  const controller = MM.createController({
    doc,
    win,
    api,
    widget,
    getSettings: () => settings,
    delay: async (ms) => { delays.push(ms); },
  });
  const setDay = (weekday, day) => {
    const header = [...doc.querySelectorAll('p')].find((p) => /^(Wtorek|Środa|Czwartek)$/.test(p.textContent)).parentElement;
    header.children[0].textContent = weekday;
    header.children[2].textContent = String(day);
  };
  return {
    doc, win, api, calls, states, delays, controller, setDay,
    last: () => states[states.length - 1],
    setSettings: (next) => { settings = next; },
  };
}

test('pokazuje sumy wybranego dnia', async () => {
  const t = setup();
  await t.controller.tick();
  const s = t.last();
  assert.equal(s.kind, 'data');
  assert.equal(s.title, 'Wtorek, 29 grudnia');
  assert.equal(s.kcal, 2503);
  assert.equal(s.dietKcal, 2500);
  assert.deepEqual(s.goals, []);
  assert.equal(s.refreshing, false);
  assert.equal(s.stale, false);
  assert.deepEqual(t.calls, ['getOrder:1000001', 'getMenus:2000001']);
  assert.deepEqual(t.delays, []);
});

test('ten sam podpis nie wysyła zapytań', async () => {
  const t = setup();
  await t.controller.tick();
  const before = t.calls.length;
  await t.controller.tick();
  await t.controller.tick();
  assert.equal(t.calls.length, before);
});

test('zmiana dnia pobiera menu nowej dostawy, zamówienie z pamięci', async () => {
  const t = setup();
  await t.controller.tick();
  t.setDay('Środa', 30);
  await t.controller.tick();
  assert.deepEqual(t.calls, ['getOrder:1000001', 'getMenus:2000001', 'getMenus:2000002']);
  assert.equal(t.last().title, 'Środa, 30 grudnia');
});

test('zmiana posiłku pobiera menu tej samej dostawy ponownie', async () => {
  const t = setup();
  await t.controller.tick();
  const changed = JSON.parse(JSON.stringify(published));
  changed.deliveryMenuMeal[4].menuMealName = 'Sałatka z indykiem';
  changed.deliveryMenuMeal[4].nutrition.protein = 40.45;
  t.api.getMenus = async (id) => { t.calls.push(`getMenus:${id}`); return changed; };
  t.doc.querySelectorAll('.name')[4].textContent = 'Sałatka z indykiem';
  await t.controller.tick();
  assert.deepEqual(t.calls, ['getOrder:1000001', 'getMenus:2000001', 'getMenus:2000001']);
  assert.equal(t.last().macros.protein.grams, 176);
  assert.equal(t.last().stale, false);
});

test('pierwsze pobranie pokazuje loading, odświeżanie znanego dnia pokazuje refreshing', async () => {
  const t = setup();
  await t.controller.tick();
  assert.deepEqual(t.states[0], { kind: 'loading', title: 'Wtorek, 29 grudnia' });
  const count = t.states.length;
  await t.controller.refresh();
  assert.equal(t.states[count].kind, 'data');
  assert.equal(t.states[count].refreshing, true);
  assert.equal(t.states[count].kcal, 2503);
  assert.equal(t.last().refreshing, false);
});

test('powrót do dnia oglądanego wcześniej pokazuje od razu jego liczby jako refreshing', async () => {
  const t = setup();
  await t.controller.tick();
  t.setDay('Środa', 30);
  await t.controller.tick();
  const count = t.states.length;
  t.setDay('Wtorek', 29);
  await t.controller.tick();
  assert.equal(t.states[count].kind, 'data');
  assert.equal(t.states[count].title, 'Wtorek, 29 grudnia');
  assert.equal(t.states[count].refreshing, true);
});

test('poza /moje-konto/moje-diety widget jest hidden i nie ma zapytań', async () => {
  const t = setup();
  t.win.location.pathname = '/moje-konto/moje-dane';
  await t.controller.tick();
  assert.deepEqual(t.last(), { kind: 'hidden' });
  assert.deepEqual(t.calls, []);
});

test('powrót na stronę diet po wyjściu pokazuje dane ponownie', async () => {
  const t = setup();
  await t.controller.tick();
  t.win.location.pathname = '/moje-konto/historia';
  await t.controller.tick();
  assert.deepEqual(t.last(), { kind: 'hidden' });
  t.win.location.pathname = '/moje-konto/moje-diety';
  await t.controller.tick();
  assert.equal(t.last().kind, 'data');
});

test('brak nagłówka dnia: hidden', async () => {
  const t = setup();
  t.doc.querySelector('.__className_fdd588').remove();
  await t.controller.tick();
  assert.deepEqual(t.last(), { kind: 'hidden' });
  assert.deepEqual(t.calls, []);
});

test('brak numeru zamówienia na stronie: używa getActiveOrders', async () => {
  const t = setup();
  t.doc.querySelector('p.h20').remove();
  await t.controller.tick();
  assert.deepEqual(t.calls, ['getActiveOrders', 'getOrder:1000001', 'getMenus:2000001']);
  assert.equal(t.last().kcal, 2503);
});

test('dzień bez dostawy przy świeżo pobranym zamówieniu: no-delivery z tytułem ze strony, bez drugiego pobrania', async () => {
  const t = setup();
  t.setDay('Czwartek', 24);
  await t.controller.tick();
  assert.deepEqual(t.calls, ['getOrder:1000001']);
  assert.deepEqual(t.last(), { kind: 'no-delivery', title: 'Czwartek, 24 grudzień' });
});

test('dzień bez dostawy przy zamówieniu z pamięci: ponawia getOrder raz', async () => {
  const t = setup();
  await t.controller.tick();
  t.setDay('Czwartek', 24);
  await t.controller.tick();
  assert.deepEqual(t.calls, ['getOrder:1000001', 'getMenus:2000001', 'getOrder:1000001']);
  assert.deepEqual(t.last(), { kind: 'no-delivery', title: 'Czwartek, 24 grudzień' });
});

test('dostawa dodana po pobraniu zamówienia jest znajdowana po ponownym pobraniu', async () => {
  const t = setup();
  await t.controller.tick();
  const extended = JSON.parse(JSON.stringify(order));
  extended.deliveries.push({ deliveryId: 2000024, date: '2026-12-24', deleted: false });
  t.api.getOrder = async (id) => { t.calls.push(`getOrder:${id}`); return extended; };
  t.setDay('Czwartek', 24);
  await t.controller.tick();
  assert.equal(t.calls[t.calls.length - 1], 'getMenus:2000024');
  assert.equal(t.last().title, 'Czwartek, 24 grudnia');
});

test('menu nieopublikowane: unpublished', async () => {
  const t = setup({ api: { getMenus: async () => unpublished } });
  await t.controller.tick();
  assert.deepEqual(t.last(), { kind: 'unpublished', title: 'Wtorek, 29 grudnia' });
});

test('502: error; refresh() pobiera ponownie i pokazuje dane', async () => {
  const t = setup();
  let fail = true;
  t.api.getMenus = async (id) => {
    t.calls.push(`getMenus:${id}`);
    if (fail) throw new MM.ApiError('502', 502);
    return published;
  };
  await t.controller.tick();
  assert.deepEqual(t.last(), { kind: 'error', title: 'Wtorek, 29 grudnia' });
  await t.controller.tick();
  assert.equal(t.calls.filter((c) => c.startsWith('getMenus')).length, 1, 'bez ponawiania w pętli');
  fail = false;
  await t.controller.refresh();
  assert.equal(t.last().kind, 'data');
});

test('wygasła sesja (ApiError 401): error, bez wyjątku z tick()', async () => {
  const t = setup({ api: { getOrder: async () => { throw new MM.ApiError('401', 401); } } });
  await assert.doesNotReject(t.controller.tick());
  assert.deepEqual(t.last(), { kind: 'error', title: 'Wtorek, 29 grudzień' });
});

test('odpowiedź dla starego dnia nie nadpisuje nowego', async () => {
  const t = setup();
  let releaseOld;
  t.api.getMenus = (id) => {
    t.calls.push(`getMenus:${id}`);
    if (id === 2000001) return new Promise((resolve) => { releaseOld = () => resolve(published); });
    return Promise.resolve(published);
  };
  const oldTick = t.controller.tick();
  await flush();
  t.setDay('Środa', 30);
  await t.controller.tick();
  assert.equal(t.last().title, 'Środa, 30 grudnia');
  releaseOld();
  await oldTick;
  assert.equal(t.last().title, 'Środa, 30 grudnia');
  assert.equal(t.last().kind, 'data');
});

test('nazwy z API niezgodne z sidebarem: jedno ponowienie po delay(1500), potem stale: true', async () => {
  const t = setup();
  const other = JSON.parse(JSON.stringify(published));
  other.deliveryMenuMeal[0].menuMealName = 'Owsianka z malinami';
  t.api.getMenus = async (id) => { t.calls.push(`getMenus:${id}`); return other; };
  await t.controller.tick();
  assert.deepEqual(t.delays, [1500]);
  assert.deepEqual(t.calls, ['getOrder:1000001', 'getMenus:2000001', 'getMenus:2000001']);
  assert.equal(t.last().kind, 'data');
  assert.equal(t.last().stale, true);
});

test('nazwy zgodne po ponowieniu: stale: false', async () => {
  const t = setup();
  const other = JSON.parse(JSON.stringify(published));
  other.deliveryMenuMeal[0].menuMealName = 'Owsianka z malinami';
  let n = 0;
  t.api.getMenus = async () => (n++ === 0 ? other : published);
  await t.controller.tick();
  assert.deepEqual(t.delays, [1500]);
  assert.equal(t.last().stale, false);
});

test('wyjątek w czytaniu strony nie wychodzi z tick(), widget hidden', async () => {
  const t = setup();
  t.doc.querySelectorAll = () => { throw new Error('boom'); };
  await assert.doesNotReject(t.controller.tick());
  assert.deepEqual(t.last(), { kind: 'hidden' });
});

test('stop(): kolejne tick() nic nie robią', async () => {
  const t = setup();
  t.controller.stop();
  await t.controller.tick();
  assert.deepEqual(t.calls, []);
});

test('settingsChanged: przelicza pokazany dzień z nowym celem bez zapytania', async () => {
  const t = setup();
  await t.controller.tick();
  const before = t.calls.length;
  t.setSettings({ proteinGoalEnabled: true, proteinGoalGrams: 180 });
  t.controller.settingsChanged();
  assert.equal(t.last().goals[0].text, 'brakuje 24 g');
  assert.equal(t.last().refreshing, false);
  assert.equal(t.calls.length, before);
  t.setSettings({ proteinGoalEnabled: false, proteinGoalGrams: 180 });
  t.controller.settingsChanged();
  assert.deepEqual(t.last().goals, []);
});

test('settingsChanged: gdy nie ma pokazanego dnia, niczego nie rysuje', async () => {
  const t = setup({ api: { getMenus: async () => { throw new MM.ApiError('502', 502); } } });
  t.controller.settingsChanged();
  assert.equal(t.states.length, 0);
  await t.controller.tick();
  const count = t.states.length;
  t.controller.settingsChanged();
  assert.equal(t.states.length, count, 'stan błędu zostaje');
});

const test = require('node:test');
const assert = require('node:assert/strict');
const MM = require('../extension/src/storage.js');

const DEFAULTS = { position: null, collapsed: false, settings: { proteinGoalEnabled: false, proteinGoalGrams: null, fatGoalEnabled: false, fatGoalPercent: null } };

function fakeArea(initial = {}) {
  const data = { ...initial };
  return {
    data,
    get: async (key) => (key in data ? { [key]: data[key] } : {}),
    set: async (items) => { Object.assign(data, items); },
  };
}

test('pusty magazyn daje wartości domyślne', async () => {
  assert.deepEqual(await MM.createStore(fakeArea()).load(), DEFAULTS);
});

test('save zapisuje pod kluczem maczfitMakro i nie kasuje pozostałych pól', async () => {
  const area = fakeArea();
  const store = MM.createStore(area);
  await store.save({ position: { x: 10, y: 20 } });
  await store.save({ settings: { proteinGoalEnabled: true, proteinGoalGrams: 180 } });
  await store.save({ collapsed: true });
  assert.deepEqual(Object.keys(area.data), ['maczfitMakro']);
  assert.deepEqual(await store.load(), {
    position: { x: 10, y: 20 },
    collapsed: true,
    settings: { proteinGoalEnabled: true, proteinGoalGrams: 180, fatGoalEnabled: false, fatGoalPercent: null },
  });
});

test('nowy store czyta to, co zapisał poprzedni', async () => {
  const area = fakeArea();
  await MM.createStore(area).save({ collapsed: true });
  assert.equal((await MM.createStore(area).load()).collapsed, true);
});

test('uszkodzony wpis daje wartości domyślne', async () => {
  assert.deepEqual(await MM.createStore(fakeArea({ maczfitMakro: 'śmieci' })).load(), DEFAULTS);
  const partial = { maczfitMakro: { position: { x: 'a', y: 2 }, collapsed: 'tak', settings: { proteinGoalEnabled: 1, proteinGoalGrams: 9999 } } };
  assert.deepEqual(await MM.createStore(fakeArea(partial)).load(), DEFAULTS);
});

test('błąd magazynu: load daje wartości domyślne, save nie rzuca', async () => {
  const broken = { get: async () => { throw new Error('boom'); }, set: async () => { throw new Error('boom'); } };
  const store = MM.createStore(broken);
  assert.deepEqual(await store.load(), DEFAULTS);
  await assert.doesNotReject(store.save({ collapsed: true }));
});

test('zapisy różnych pól jeden po drugim bez czekania nie gubią żadnego', async () => {
  const area = fakeArea();
  const store = MM.createStore(area);
  const first = store.save({ position: { x: 1, y: 2 } });
  const second = store.save({ collapsed: true });
  const third = store.save({ settings: { proteinGoalEnabled: true, proteinGoalGrams: 175 } });
  await Promise.all([first, second, third]);
  assert.deepEqual(await store.load(), {
    position: { x: 1, y: 2 },
    collapsed: true,
    settings: { proteinGoalEnabled: true, proteinGoalGrams: 175, fatGoalEnabled: false, fatGoalPercent: null },
  });
});

test('nieudany zapis nie blokuje kolejnych', async () => {
  const area = fakeArea();
  const realSet = area.set;
  let fail = true;
  area.set = async (items) => { if (fail) { fail = false; throw new Error('boom'); } return realSet(items); };
  const store = MM.createStore(area);
  await store.save({ collapsed: true });
  await store.save({ position: { x: 5, y: 6 } });
  assert.deepEqual((await store.load()).position, { x: 5, y: 6 });
});

test('cel tłuszczu: zapis i odczyt, wartości spoza zakresu 1–90 są odrzucane', async () => {
  const area = fakeArea();
  const store = MM.createStore(area);
  await store.save({ settings: { proteinGoalEnabled: true, proteinGoalGrams: 180, fatGoalEnabled: true, fatGoalPercent: 30 } });
  assert.deepEqual((await store.load()).settings, { proteinGoalEnabled: true, proteinGoalGrams: 180, fatGoalEnabled: true, fatGoalPercent: 30 });

  for (const bad of [0, 91, 30.5, '30', null]) {
    const raw = { maczfitMakro: { settings: { fatGoalEnabled: 'tak', fatGoalPercent: bad } } };
    assert.deepEqual((await MM.createStore(fakeArea(raw)).load()).settings, DEFAULTS.settings, String(bad));
  }
});

test('ustawienia zapisane przed dodaniem celu tłuszczu wczytują się z wyłączonym celem tłuszczu', async () => {
  const old = { maczfitMakro: { settings: { proteinGoalEnabled: true, proteinGoalGrams: 175 } } };
  assert.deepEqual((await MM.createStore(fakeArea(old)).load()).settings, {
    proteinGoalEnabled: true, proteinGoalGrams: 175, fatGoalEnabled: false, fatGoalPercent: null,
  });
});

const test = require('node:test');
const assert = require('node:assert/strict');
const MM = require('../extension/src/storage.js');

const DEFAULTS = { position: null, collapsed: false, settings: { proteinGoalEnabled: false, proteinGoalGrams: null } };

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
    settings: { proteinGoalEnabled: true, proteinGoalGrams: 180 },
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

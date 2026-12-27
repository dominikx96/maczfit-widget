const test = require('node:test');
const assert = require('node:assert/strict');
const MM = require('../extension/src/api.js');

const BASE = 'https://maczfit.pl/api/web/v1';
const OPTIONS = { method: 'GET', credentials: 'include', headers: { Accept: 'application/json' } };
const okJson = (body) => ({ ok: true, status: 200, json: async () => body });

function recordingApi(response) {
  const calls = [];
  const api = MM.createApi(async (url, opts) => {
    calls.push([url, opts]);
    return typeof response === 'function' ? response() : response;
  });
  return { api, calls };
}

test('getMenus: adres i opcje', async () => {
  const { api, calls } = recordingApi(okJson({ a: 1 }));
  assert.deepEqual(await api.getMenus(2000001), { a: 1 });
  assert.deepEqual(calls, [[`${BASE}/orders/deliveries/2000001/menus`, OPTIONS]]);
});

test('getOrder i getActiveOrders: adresy', async () => {
  const { api, calls } = recordingApi(okJson([]));
  await api.getOrder(1000001);
  await api.getActiveOrders();
  assert.deepEqual(calls.map((c) => c[0]), [`${BASE}/orders/1000001`, `${BASE}/orders/active`]);
  assert.deepEqual(calls.map((c) => c[1]), [OPTIONS, OPTIONS]);
});

test('502 odrzuca z ApiError.status 502', async () => {
  const { api } = recordingApi({ ok: false, status: 502, json: async () => ({}) });
  await assert.rejects(api.getMenus(1), (err) => err instanceof MM.ApiError && err.status === 502);
});

test('401 odrzuca z ApiError.status 401', async () => {
  const { api } = recordingApi({ ok: false, status: 401, json: async () => ({}) });
  await assert.rejects(api.getOrder(1), (err) => err instanceof MM.ApiError && err.status === 401);
});

test('HTML zamiast JSON odrzuca z ApiError', async () => {
  const { api } = recordingApi({ ok: true, status: 200, json: async () => { throw new SyntaxError('Unexpected token <'); } });
  await assert.rejects(api.getMenus(1), (err) => err instanceof MM.ApiError && err.status === 200);
});

test('błąd sieci odrzuca z ApiError.status 0', async () => {
  const { api } = recordingApi(() => { throw new TypeError('Failed to fetch'); });
  await assert.rejects(api.getActiveOrders(), (err) => err instanceof MM.ApiError && err.status === 0);
});

test('identyfikator spoza liczb nie trafia do adresu', async () => {
  const { api, calls } = recordingApi(okJson({}));
  await assert.rejects(api.getMenus('1/../../profiles'), (err) => err instanceof MM.ApiError);
  assert.equal(calls.length, 0);
});

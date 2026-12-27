const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
require('../extension/src/core.js');
const MM = require('../extension/src/page.js');

const html = fs.readFileSync(path.join(__dirname, 'fixtures/page.html'), 'utf8');
const load = (source = html) => new JSDOM(source).window.document;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test('readPage: dzień, zamówienie, posiłki', () => {
  const info = MM.page.readPage(load());
  assert.equal(info.headerText, 'Wtorek, 29 grudzień');
  assert.equal(info.orderId, 1000001);
  assert.equal(info.mealTexts.length, 5);
  assert.match(info.mealTexts[0], /Bułki proteinowe z szarpaną wołowiną/);
  assert.match(info.mealTexts[1], /Sałatka z burakiem, pomarańczą i kozim serem/);
  assert.match(info.mealTexts[4], /Pizza z serem pleśniowym i szpinakiem/);
});

test('readPage: teksty kart nie zawierają linku ani przycisku', () => {
  for (const text of MM.page.readPage(load()).mealTexts) {
    assert.doesNotMatch(text, /Szczegóły posiłku/);
    assert.doesNotMatch(text, /Zmień/);
  }
});

test('readPage: pomija okno dialogowe i odliczanie', () => {
  const all = MM.page.readPage(load()).mealTexts.join(' ');
  assert.doesNotMatch(all, /Pancakes/);
  assert.doesNotMatch(all, /Masz jeszcze/);
});

test('readPage: strona bez nagłówka dnia', () => {
  assert.deepEqual(MM.page.readPage(load('<main><p>Moje dane</p></main>')), { headerText: null, orderId: null, mealTexts: [] });
});

test('readPage: numer zamówienia rozbity na elementy', () => {
  const doc = load('<main><p>Zamówienie: <span>#1000002</span></p></main>');
  assert.equal(MM.page.readPage(doc).orderId, 1000002);
});

test('readPage: nazwa dnia tygodnia poza nagłówkiem nie jest brana za dzień', () => {
  const doc = load('<main><div><p>Wtorek</p><p>to dobry dzień na zmianę diety</p></div></main>');
  assert.equal(MM.page.readPage(doc).headerText, null);
});

test('readPage: pomija własny widget', () => {
  const doc = load('<main></main><div id="maczfit-makro-root"><div><p>Wtorek</p><span>, </span><span>29</span><p>grudzień</p></div></div>');
  assert.equal(MM.page.readPage(doc).headerText, null);
});

test('observePage: jedna seria zmian daje jedno wywołanie, po wyłączeniu żadnego', async () => {
  const doc = load();
  let calls = 0;
  const stop = MM.page.observePage(doc, () => { calls += 1; }, 10);
  doc.body.appendChild(doc.createElement('div'));
  doc.body.appendChild(doc.createElement('div'));
  doc.querySelector('.name').firstChild.data = 'Inne danie';
  await wait(40);
  assert.equal(calls, 1);
  stop();
  doc.body.appendChild(doc.createElement('div'));
  await wait(40);
  assert.equal(calls, 1);
});

test('observePage: wyłączenie anuluje oczekujące wywołanie', async () => {
  const doc = load();
  let calls = 0;
  const stop = MM.page.observePage(doc, () => { calls += 1; }, 10);
  doc.body.appendChild(doc.createElement('div'));
  await wait(0);
  stop();
  await wait(40);
  assert.equal(calls, 0);
});

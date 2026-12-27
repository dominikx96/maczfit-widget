const test = require('node:test');
const assert = require('node:assert/strict');
const { core } = require('../extension/src/core.js');
const published = require('./fixtures/menus-published.json').deliveryMenuMeal;
const unpublished = require('./fixtures/menus-unpublished.json').deliveryMenuMeal;
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.005, `${a} != ${b}`);

test('sumDay: dzień kontrolny', () => {
  const s = core.sumDay(published);
  near(s.kcal, 2502.56);
  near(s.protein, 155.87);
  near(s.carbs, 213.13);
  near(s.fat, 108.49);
  assert.equal(s.mealsTotal, 5);
  assert.equal(s.mealsWithData, 5);
});

test('sumDay: mnoży przez amount, brak amount to 1, brak pola to 0', () => {
  const n = { calories: 100, protein: 10, carbohydrate: null, fat: 5 };
  const s = core.sumDay([
    { amount: 2, nutrition: n },
    { amount: null, nutrition: n },
    { amount: 0, nutrition: n },
    { nutrition: null },
  ]);
  assert.equal(s.kcal, 400);
  assert.equal(s.protein, 40);
  assert.equal(s.carbs, 0);
  assert.equal(s.fat, 20);
  assert.equal(s.mealsTotal, 4);
  assert.equal(s.mealsWithData, 3);
});

test('sumDay: brak listy posiłków daje zera', () => {
  assert.deepEqual(core.sumDay(null), { kcal: 0, protein: 0, carbs: 0, fat: 0, mealsTotal: 0, mealsWithData: 0 });
});

test('macroPercents: zawsze razem 100', () => {
  assert.deepEqual(core.macroPercents({ protein: 155.87, carbs: 213.13, fat: 108.49 }), { protein: 25, carbs: 35, fat: 40 });
  assert.deepEqual(core.macroPercents({ protein: 1, carbs: 1, fat: 1 }), { protein: 24, carbs: 23, fat: 53 });
  assert.deepEqual(core.macroPercents({ protein: 0, carbs: 0, fat: 0 }), { protein: 0, carbs: 0, fat: 0 });
});

test('proteinGoal: teksty', () => {
  assert.equal(core.proteinGoal(155.87, 180).text, 'brakuje 24 g');
  assert.equal(core.proteinGoal(155.87, 180).reached, false);
  assert.equal(core.proteinGoal(155.87, 180).grams, 180);
  near(core.proteinGoal(155.87, 180).ratio, 0.866);
  assert.equal(core.proteinGoal(155.87, 156).text, 'cel osiągnięty');
  assert.equal(core.proteinGoal(155.87, 156).reached, true);
  assert.equal(core.proteinGoal(155.87, 150).text, 'cel osiągnięty, +6 g ponad cel');
  assert.equal(core.proteinGoal(300, 150).ratio, 1);
});

test('validateGoal', () => {
  assert.deepEqual(core.validateGoal('180'), { ok: true, value: 180 });
  assert.deepEqual(core.validateGoal(' 180 '), { ok: true, value: 180 });
  assert.deepEqual(core.validateGoal('1'), { ok: true, value: 1 });
  assert.deepEqual(core.validateGoal('500'), { ok: true, value: 500 });
  for (const bad of ['', '0', '501', '180,5', '180.5', 'abc', '-5', null, undefined])
    assert.deepEqual(core.validateGoal(bad), { ok: false, error: 'Wpisz liczbę całkowitą od 1 do 500' });
});

test('buildDayView: dane, cel, braki', () => {
  const off = { proteinGoalEnabled: false, proteinGoalGrams: 180 };
  const v = core.buildDayView(published, { dietKcal: 2500, settings: off });
  assert.equal(v.kind, 'data');
  assert.equal(v.kcal, 2503);
  assert.equal(v.dietKcal, 2500);
  assert.deepEqual(v.macros, {
    protein: { grams: 156, percent: 25 },
    carbs: { grams: 213, percent: 35 },
    fat: { grams: 108, percent: 40 },
  });
  assert.deepEqual(v.goals, []);
  assert.equal(v.note, null);

  const on = core.buildDayView(published, { dietKcal: null, settings: { proteinGoalEnabled: true, proteinGoalGrams: 180 } });
  assert.deepEqual(on.goals.map((g) => g.key), ['protein']);
  assert.equal(on.goals[0].grams, 180);
  assert.equal(on.goals[0].text, 'brakuje 24 g');
  assert.equal(on.dietKcal, null);

  const noGrams = core.buildDayView(published, { dietKcal: 2500, settings: { proteinGoalEnabled: true, proteinGoalGrams: null } });
  assert.deepEqual(noGrams.goals, []);

  assert.deepEqual(core.buildDayView(unpublished, { dietKcal: 2500, settings: off }), { kind: 'unpublished' });
  assert.deepEqual(core.buildDayView([], { dietKcal: 2500, settings: off }), { kind: 'unpublished' });

  const partial = core.buildDayView([...published.slice(0, 3), ...unpublished.slice(3)], { dietKcal: 2500, settings: off });
  assert.equal(partial.kind, 'data');
  assert.equal(partial.note, 'Brak danych dla 2 z 5 posiłków');
});

const order = require('./fixtures/order.json');

test('parseDayHeader', () => {
  assert.deepEqual(core.parseDayHeader('Wtorek, 29grudzień'), { day: 29, month: 12 });
  assert.deepEqual(core.parseDayHeader('  Środa,  30 Grudzień '), { day: 30, month: 12 });
  assert.deepEqual(core.parseDayHeader('Piątek, 1 stycznia'), { day: 1, month: 1 });
  assert.deepEqual(core.parseDayHeader('Niedziela, 14 Luty'), { day: 14, month: 2 });
  for (const bad of ['Moje diety', 'Wtorek, 32 grudzień', 'Wtorek, 0 grudzień', 'Wtorek', 'Wtorek, 29 brumaire', '', null])
    assert.equal(core.parseDayHeader(bad), null);
});

test('findDelivery', () => {
  assert.deepEqual(core.findDelivery(order, { day: 29, month: 12 }), { deliveryId: 2000001, date: '2026-12-29' });
  assert.deepEqual(core.findDelivery(order, { day: 4, month: 1 }), { deliveryId: 2000004, date: '2027-01-04' });
  assert.equal(core.findDelivery(order, { day: 24, month: 12 }), null);
  assert.equal(core.findDelivery({ deliveries: null }, { day: 29, month: 12 }), null);
  assert.equal(core.findDelivery(null, { day: 29, month: 12 }), null);
});

test('findDelivery: przy kilku trafieniach bierze najwcześniejszą datę', () => {
  const twoYears = { deliveries: [{ deliveryId: 2, date: '2027-12-29' }, { deliveryId: 1, date: '2026-12-29' }] };
  assert.deepEqual(core.findDelivery(twoYears, { day: 29, month: 12 }), { deliveryId: 1, date: '2026-12-29' });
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
  assert.notEqual(core.buildSignature({ ...base, mealTexts: ['ab'] }), sig);
});

test('namesMatch', () => {
  const meals = [{ menuMealName: 'Pizza z serem pleśniowym' }, { menuMealName: null }];
  assert.equal(core.namesMatch(meals, ['KOLACJA Pizza  z serem\n pleśniowym']), true);
  assert.equal(core.namesMatch(meals, ['KOLACJA Sałatka z indykiem']), false);
  assert.equal(core.namesMatch(meals, []), true);
  assert.equal(core.namesMatch(null, ['cokolwiek']), true);
});

test('clampPosition', () => {
  const size = { width: 300, height: 200 };
  const vp = { width: 1440, height: 900 };
  assert.deepEqual(core.clampPosition({ x: 5000, y: 5000 }, size, vp), { x: 1132, y: 692 });
  assert.deepEqual(core.clampPosition({ x: -50, y: -50 }, size, vp), { x: 8, y: 8 });
  assert.deepEqual(core.clampPosition({ x: 100, y: 120 }, size, vp), { x: 100, y: 120 });
  assert.deepEqual(core.clampPosition({ x: 100, y: 100 }, size, { width: 200, height: 100 }), { x: 8, y: 8 });
});

// --- Cel tłuszczu w procentach i węglowodany jako reszta ---

test('validateFatPercent', () => {
  assert.deepEqual(core.validateFatPercent('30'), { ok: true, value: 30 });
  assert.deepEqual(core.validateFatPercent(' 30 '), { ok: true, value: 30 });
  assert.deepEqual(core.validateFatPercent('1'), { ok: true, value: 1 });
  assert.deepEqual(core.validateFatPercent('90'), { ok: true, value: 90 });
  for (const bad of ['', '0', '91', '100', '30,5', '30.5', '30%', 'abc', '-5', null, undefined])
    assert.deepEqual(core.validateFatPercent(bad), { ok: false, error: 'Wpisz liczbę całkowitą od 1 do 90' }, String(bad));
});

const BOTH = { proteinGoalEnabled: true, proteinGoalGrams: 180, fatGoalEnabled: true, fatGoalPercent: 30 };
const goalsOf = (settings, dietKcal = 2500) => core.buildDayView(published, { dietKcal, settings }).goals;
const byKey = (goals, key) => goals.find((goal) => goal.key === key);

test('cele: białko w gramach, tłuszcz w procentach kalorii diety, węglowodany to reszta', () => {
  const goals = goalsOf(BOTH);
  assert.deepEqual(goals.map((g) => g.key), ['protein', 'carbs', 'fat']);

  const protein = byKey(goals, 'protein');
  assert.equal(protein.actual, 156);
  assert.equal(protein.grams, 180);
  assert.equal(protein.hint, null);
  assert.equal(protein.text, 'brakuje 24 g');
  assert.equal(protein.tone, 'warn');
  near(protein.ratio, 0.866);

  // 30% z 2500 kcal to 750 kcal, czyli 83 g tłuszczu
  const fat = byKey(goals, 'fat');
  assert.equal(fat.actual, 108);
  assert.equal(fat.grams, 83);
  assert.equal(fat.hint, '30% kalorii');
  assert.equal(fat.text, '25 g ponad cel');
  assert.equal(fat.tone, 'warn');
  assert.equal(fat.ratio, 1);

  // reszta: 2500 − 180·4 − 750 = 1030 kcal, czyli 258 g i 41% kalorii
  const carbs = byKey(goals, 'carbs');
  assert.equal(carbs.actual, 213);
  assert.equal(carbs.grams, 258);
  assert.equal(carbs.hint, 'reszta, 41%');
  assert.equal(carbs.text, 'brakuje 45 g');
  assert.equal(carbs.tone, 'neutral');
  near(carbs.ratio, 213.13 / 258);
});

test('cele: sam tłuszcz nie daje celu węglowodanów ani białka', () => {
  const goals = goalsOf({ proteinGoalEnabled: false, proteinGoalGrams: 180, fatGoalEnabled: true, fatGoalPercent: 30 });
  assert.deepEqual(goals.map((g) => g.key), ['fat']);
  assert.equal(goals[0].grams, 83);
});

test('cele: samo białko działa jak dotąd, a wyłączony lub pusty tłuszcz nic nie dodaje', () => {
  for (const fatPart of [{ fatGoalEnabled: false, fatGoalPercent: 30 }, { fatGoalEnabled: true, fatGoalPercent: null }, {}]) {
    const goals = goalsOf({ proteinGoalEnabled: true, proteinGoalGrams: 150, ...fatPart });
    assert.deepEqual(goals.map((g) => g.key), ['protein']);
    assert.equal(goals[0].text, 'cel osiągnięty, +6 g ponad cel');
    assert.equal(goals[0].tone, 'ok');
  }
});

test('cele: tłuszcz poniżej celu jest neutralny, równo w celu zielony', () => {
  // 50% z 2500 kcal to 139 g
  const under = byKey(goalsOf({ ...BOTH, fatGoalPercent: 50 }), 'fat');
  assert.equal(under.grams, 139);
  assert.equal(under.text, 'brakuje 31 g');
  assert.equal(under.tone, 'neutral');
  near(under.ratio, 108.49 / 139);

  const meal = [{ amount: 1, nutrition: { calories: 1800, protein: 100, carbohydrate: 215, fat: 60 } }];
  const exact = core.buildDayView(meal, { dietKcal: 1800, settings: { fatGoalEnabled: true, fatGoalPercent: 30 } }).goals;
  assert.equal(exact[0].grams, 60);
  assert.equal(exact[0].text, 'cel osiągnięty');
  assert.equal(exact[0].tone, 'ok');
  assert.equal(exact[0].ratio, 1);
});

test('cele: bez kaloryczności diety procent liczy się od kalorii dnia', () => {
  // 30% z 2502,56 kcal to 83 g
  const fat = byKey(goalsOf(BOTH, null), 'fat');
  assert.equal(fat.grams, 83);
  const half = byKey(goalsOf({ ...BOTH, fatGoalPercent: 50 }, null), 'fat');
  assert.equal(half.grams, 139);
});

test('cele: białko i tłuszcz ponad kalorie diety zostawiają węglowodanom zero', () => {
  const carbs = byKey(goalsOf({ proteinGoalEnabled: true, proteinGoalGrams: 500, fatGoalEnabled: true, fatGoalPercent: 90 }), 'carbs');
  assert.equal(carbs.grams, 0);
  assert.equal(carbs.hint, 'reszta, 0%');
  assert.equal(carbs.text, '213 g ponad cel');
  assert.equal(carbs.tone, 'warn');
  assert.equal(carbs.ratio, 1);
});

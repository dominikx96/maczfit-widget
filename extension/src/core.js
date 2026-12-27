// Czysta logika: sumy dnia, procenty makroskładników, cel białka.
(function (root) {
  const MM = (root.MaczfitMakro = root.MaczfitMakro || {});

  const KCAL_PER_GRAM = { protein: 4, carbs: 4, fat: 9 };
  const MACRO_KEYS = ['protein', 'carbs', 'fat'];
  const GOAL_ERROR = 'Wpisz liczbę całkowitą od 1 do 500';

  const num = (value) => (typeof value === 'number' && Number.isFinite(value) ? value : 0);

  // Jedyne miejsce, w którym wartości odżywcze są mnożone przez liczbę sztuk posiłku.
  function sumDay(meals) {
    const total = { kcal: 0, protein: 0, carbs: 0, fat: 0, mealsTotal: 0, mealsWithData: 0 };
    for (const meal of Array.isArray(meals) ? meals : []) {
      total.mealsTotal += 1;
      const nutrition = meal && meal.nutrition;
      if (!nutrition) continue;
      const amount = num(meal.amount) > 0 ? meal.amount : 1;
      total.mealsWithData += 1;
      total.kcal += num(nutrition.calories) * amount;
      total.protein += num(nutrition.protein) * amount;
      total.carbs += num(nutrition.carbohydrate) * amount;
      total.fat += num(nutrition.fat) * amount;
    }
    return total;
  }

  // Udział w kaloriach z makroskładników, zaokrąglony metodą największych reszt do sumy 100.
  function macroPercents(grams) {
    const kcal = MACRO_KEYS.map((key) => num(grams[key]) * KCAL_PER_GRAM[key]);
    const totalKcal = kcal[0] + kcal[1] + kcal[2];
    if (totalKcal <= 0) return { protein: 0, carbs: 0, fat: 0 };
    const exact = kcal.map((value) => (value / totalKcal) * 100);
    const result = exact.map(Math.floor);
    let missing = 100 - (result[0] + result[1] + result[2]);
    const byRemainder = [0, 1, 2].sort((a, b) => exact[b] - result[b] - (exact[a] - result[a]) || a - b);
    for (let i = 0; missing > 0; i += 1, missing -= 1) result[byRemainder[i % 3]] += 1;
    return { protein: result[0], carbs: result[1], fat: result[2] };
  }

  function proteinGoal(proteinGrams, goalGrams) {
    const rounded = Math.round(num(proteinGrams));
    const diff = rounded - goalGrams;
    let text;
    if (diff < 0) text = `brakuje ${-diff} g`;
    else if (diff === 0) text = 'cel osiągnięty';
    else text = `cel osiągnięty, +${diff} g ponad cel`;
    return {
      grams: goalGrams,
      ratio: Math.max(0, Math.min(1, num(proteinGrams) / goalGrams)),
      reached: diff >= 0,
      text,
    };
  }

  function validateGoal(raw) {
    const text = String(raw == null ? '' : raw).trim();
    if (!/^\d{1,3}$/.test(text)) return { ok: false, error: GOAL_ERROR };
    const value = Number(text);
    if (value < 1 || value > 500) return { ok: false, error: GOAL_ERROR };
    return { ok: true, value };
  }

  function buildDayView(meals, options) {
    const { dietKcal, settings } = options || {};
    const sum = sumDay(meals);
    if (sum.mealsWithData === 0) return { kind: 'unpublished' };
    const percents = macroPercents(sum);
    const macros = {};
    for (const key of MACRO_KEYS) macros[key] = { grams: Math.round(sum[key]), percent: percents[key] };
    const goalOn = settings && settings.proteinGoalEnabled && num(settings.proteinGoalGrams) > 0;
    const missing = sum.mealsTotal - sum.mealsWithData;
    return {
      kind: 'data',
      kcal: Math.round(sum.kcal),
      dietKcal: num(dietKcal) > 0 ? dietKcal : null,
      macros,
      goal: goalOn ? proteinGoal(sum.protein, settings.proteinGoalGrams) : null,
      note: missing > 0 ? `Brak danych dla ${missing} z ${sum.mealsTotal} posiłków` : null,
    };
  }

  MM.core = Object.assign(MM.core || {}, { sumDay, macroPercents, proteinGoal, validateGoal, buildDayView });

  if (typeof module !== 'undefined' && module.exports) module.exports = MM;
})(typeof globalThis !== 'undefined' ? globalThis : this);

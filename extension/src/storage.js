// Pamięć rozszerzenia: pozycja widgetu, stan zwinięcia i ustawienia. Nic o zamówieniu ani posiłkach.
(function (root) {
  const MM = (root.MaczfitMakro = root.MaczfitMakro || {});

  const KEY = 'maczfitMakro';

  const isCoordinate = (value) => typeof value === 'number' && Number.isFinite(value);

  // Zwraca zawsze kompletny, poprawny obiekt, cokolwiek leży w magazynie.
  function sanitize(raw) {
    const data = raw && typeof raw === 'object' ? raw : {};
    const position = data.position && isCoordinate(data.position.x) && isCoordinate(data.position.y)
      ? { x: data.position.x, y: data.position.y }
      : null;
    const settings = data.settings && typeof data.settings === 'object' ? data.settings : {};
    const grams = settings.proteinGoalGrams;
    const fatPercent = settings.fatGoalPercent;
    return {
      position,
      collapsed: data.collapsed === true,
      settings: {
        proteinGoalEnabled: settings.proteinGoalEnabled === true,
        proteinGoalGrams: Number.isInteger(grams) && grams >= 1 && grams <= 500 ? grams : null,
        fatGoalEnabled: settings.fatGoalEnabled === true,
        fatGoalPercent: Number.isInteger(fatPercent) && fatPercent >= 1 && fatPercent <= 90 ? fatPercent : null,
      },
    };
  }

  function createStore(area) {
    async function load() {
      try {
        const items = await area.get(KEY);
        return sanitize(items && items[KEY]);
      } catch (error) {
        return sanitize(null);
      }
    }

    // Zapisy idą jeden po drugim. Dwa równoległe czytałyby ten sam stan i drugi kasowałby zmianę pierwszego.
    let queue = Promise.resolve();

    function save(partial) {
      queue = queue.then(async () => {
        try {
          const current = await load();
          await area.set({ [KEY]: sanitize({ ...current, ...partial }) });
        } catch (error) {
          /* brak zapisu nie może zepsuć widgetu */
        }
      });
      return queue;
    }

    return { load, save };
  }

  MM.createStore = createStore;

  if (typeof module !== 'undefined' && module.exports) module.exports = MM;
})(typeof globalThis !== 'undefined' ? globalThis : this);

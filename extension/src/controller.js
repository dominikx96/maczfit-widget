// Kontroler: czyta stronę, pobiera menu wybranego dnia i przekazuje stan do widgetu.
(function (root) {
  const MM = (root.MaczfitMakro = root.MaczfitMakro || {});

  const ROUTE = '/moje-konto/moje-diety';
  const RETRY_DELAY_MS = 1500;

  function createController(deps) {
    const { doc, win, api, widget, getSettings, delay } = deps;
    const core = MM.core;

    const orders = new Map(); // orderId -> zamówienie
    const days = new Map(); // deliveryId -> { title, meals, dietKcal, stale }
    let lastSignature = null;
    let requestId = 0;
    let shownDeliveryId = null;
    let shownIsDay = false; // czy widget pokazuje teraz dane dnia (a nie ładowanie lub błąd)
    let stopped = false;

    const hide = () => {
      lastSignature = null;
      shownDeliveryId = null;
      shownIsDay = false;
      requestId += 1; // odpowiedzi w drodze stają się nieaktualne
      widget.render({ kind: 'hidden' });
    };

    function dayState(day, refreshing) {
      const view = core.buildDayView(day.meals, { dietKcal: day.dietKcal, settings: getSettings() });
      if (view.kind !== 'data') return { kind: 'unpublished', title: day.title };
      return { ...view, title: day.title, refreshing, stale: day.stale };
    }

    // Ustawienia się zmieniły: przelicz pokazany dzień z danych w pamięci, bez pytania API.
    function settingsChanged() {
      if (stopped || shownDeliveryId == null || !shownIsDay) return;
      const day = days.get(shownDeliveryId);
      if (day) widget.render(dayState(day, false));
    }

    async function getOrder(orderId, fresh) {
      if (!fresh && orders.has(orderId)) return orders.get(orderId);
      const order = await api.getOrder(orderId);
      orders.set(orderId, order);
      return order;
    }

    // Szuka dostawy z wybranego dnia. Zamówienie z pamięci może być nieaktualne,
    // więc przy braku trafienia jest pobierane ponownie, ale tylko raz.
    async function findDay(page, wanted) {
      let orderIds = page.orderId != null ? [page.orderId] : null;
      if (!orderIds) {
        const active = await api.getActiveOrders();
        orderIds = (Array.isArray(active) ? active : []).map((item) => item && item.orderId).filter((id) => id != null);
      }
      const fromMemory = [];
      for (const orderId of orderIds) {
        if (orders.has(orderId)) fromMemory.push(orderId);
        const order = await getOrder(orderId, false);
        const delivery = core.findDelivery(order, wanted);
        if (delivery) return { order, delivery };
      }
      for (const orderId of fromMemory) {
        const order = await getOrder(orderId, true);
        const delivery = core.findDelivery(order, wanted);
        if (delivery) return { order, delivery };
      }
      return null;
    }

    async function load(page) {
      const myId = ++requestId;
      const current = () => myId === requestId && !stopped;
      let title = page.headerText;
      try {
        const wanted = core.parseDayHeader(page.headerText);
        const found = await findDay(page, wanted);
        if (!current()) return;
        if (!found) {
          shownDeliveryId = null;
          shownIsDay = false;
          widget.render({ kind: 'no-delivery', title });
          return;
        }
        const { order, delivery } = found;
        title = core.formatDayTitle(delivery.date);
        shownDeliveryId = delivery.deliveryId;
        const known = days.get(delivery.deliveryId);
        const knownState = known ? dayState(known, true) : null;
        shownIsDay = Boolean(knownState && knownState.kind === 'data');
        widget.render(shownIsDay ? knownState : { kind: 'loading', title });

        let menus = await api.getMenus(delivery.deliveryId);
        if (!current()) return;
        let stale = false;
        if (!core.namesMatch(menus && menus.deliveryMenuMeal, page.mealTexts)) {
          await delay(RETRY_DELAY_MS);
          if (!current()) return;
          menus = await api.getMenus(delivery.deliveryId);
          if (!current()) return;
          stale = !core.namesMatch(menus && menus.deliveryMenuMeal, MM.page.readPage(doc).mealTexts);
        }
        const day = {
          title,
          meals: (menus && menus.deliveryMenuMeal) || [],
          dietKcal: order && order.diet ? order.diet.calories : null,
          stale,
        };
        days.set(delivery.deliveryId, day);
        shownIsDay = true;
        widget.render(dayState(day, false));
      } catch (error) {
        if (current()) {
          shownIsDay = false;
          widget.render({ kind: 'error', title });
        }
      }
    }

    function readActivePage() {
      if (!String(win.location.pathname || '').startsWith(ROUTE)) return null;
      const page = MM.page.readPage(doc);
      return page.headerText ? page : null;
    }

    // Wołane po każdej serii zmian na stronie. Pobiera dane tylko, gdy zmienił się podpis.
    async function tick() {
      if (stopped) return;
      try {
        const page = readActivePage();
        if (!page) {
          hide();
          return;
        }
        const signature = core.buildSignature(page);
        if (signature === lastSignature) return;
        lastSignature = signature;
        await load(page);
      } catch (error) {
        try {
          hide();
        } catch (inner) {
          /* celowo pominięte */
        }
      }
    }

    // Wymuszone pobranie (przyciski „Spróbuj ponownie” i „Odśwież”).
    async function refresh() {
      if (stopped) return;
      lastSignature = null;
      await tick();
    }

    function stop() {
      stopped = true;
    }

    return { tick, refresh, settingsChanged, stop };
  }

  MM.createController = createController;

  if (typeof module !== 'undefined' && module.exports) module.exports = MM;
})(typeof globalThis !== 'undefined' ? globalThis : this);

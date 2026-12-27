// Widget w Shadow DOM. Dostaje gotowy stan i tylko go rysuje.
(function (root) {
  const MM = (root.MaczfitMakro = root.MaczfitMakro || {});

  const HOST_ID = 'maczfit-makro-root';
  const MACROS = [
    ['protein', 'Białko'],
    ['carbs', 'Węglowodany'],
    ['fat', 'Tłuszcz'],
  ];
  const MESSAGES = {
    loading: 'Ładowanie…',
    unpublished: 'Menu na ten dzień nie jest jeszcze dostępne',
    'no-delivery': 'Brak dostawy w tym dniu',
    error: 'Nie udało się pobrać danych',
  };

  function createWidget(doc, handlers) {
    const on = handlers || {};

    // Błąd w obsłudze zdarzenia nie może wyjść do strony.
    const safely = (fn) => (...args) => {
      try {
        if (typeof fn === 'function') return fn(...args);
      } catch (error) {
        /* celowo pominięte */
      }
      return undefined;
    };

    function el(tag, className, mm, text) {
      const node = doc.createElement(tag);
      if (className) node.className = className;
      if (mm) node.setAttribute('data-mm', mm);
      if (text != null) node.textContent = String(text);
      return node;
    }

    const host = doc.createElement('div');
    host.id = HOST_ID;
    const shadow = host.attachShadow({ mode: 'open' });
    const style = doc.createElement('style');
    style.textContent = MM.WIDGET_CSS;

    const card = el('div', 'card', 'card');
    const header = el('div', 'header', 'header');
    const title = el('div', 'title', 'title');
    const body = el('div', 'body', 'body');
    header.append(title);
    card.append(header, body);
    shadow.append(style, card);
    doc.documentElement.appendChild(host);

    function actionButton(label) {
      const button = el('button', 'action', 'action', label);
      button.type = 'button';
      button.addEventListener('click', safely(() => on.onRetry && on.onRetry()));
      return button;
    }

    function renderData(state) {
      const kcal = el('div', 'kcal', 'kcal');
      kcal.append(el('span', 'kcal-value', null, state.kcal), ' ', el('span', 'kcal-unit', null, 'kcal'));
      body.append(kcal);
      if (state.dietKcal != null) body.append(el('div', 'diet', 'diet-kcal', `dieta: ${state.dietKcal} kcal`));

      const macros = el('div', 'macros');
      for (const [key, label] of MACROS) {
        const macro = el('div', 'macro');
        macro.append(
          el('div', 'macro-label', null, label),
          el('div', 'macro-grams', `${key}-grams`, `${state.macros[key].grams} g`),
          el('div', 'macro-percent', `${key}-percent`, `${state.macros[key].percent}%`)
        );
        macros.append(macro);
      }
      body.append(macros);

      if (state.note) body.append(el('p', 'note', 'note', state.note));
      if (state.stale) {
        body.append(el('p', 'message', 'message', 'Dane mogą być nieaktualne'), actionButton('Odśwież'));
      }
    }

    function render(state) {
      if (!state || state.kind === 'hidden') {
        host.style.display = 'none';
        return;
      }
      host.style.display = '';
      title.textContent = state.title || '';
      body.replaceChildren();
      body.classList.toggle('is-refreshing', state.kind === 'data' && Boolean(state.refreshing));
      if (state.kind === 'data') {
        renderData(state);
        return;
      }
      body.append(el('p', 'message is-main', 'message', MESSAGES[state.kind] || MESSAGES.error));
      if (state.kind === 'error') body.append(actionButton('Spróbuj ponownie'));
    }

    function destroy() {
      host.remove();
    }

    return { host, render, destroy };
  }

  MM.createWidget = createWidget;

  if (typeof module !== 'undefined' && module.exports) module.exports = MM;
})(typeof globalThis !== 'undefined' ? globalThis : this);

// Widget w Shadow DOM. Dostaje gotowy stan i tylko go rysuje.
(function (root) {
  const MM = (root.MaczfitMakro = root.MaczfitMakro || {});

  const HOST_ID = 'maczfit-makro-root';
  const MACROS = [
    ['protein', 'Białko'],
    ['carbs', 'Węglowodany'],
    ['fat', 'Tłuszcz'],
  ];
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const ICONS = {
    chevron: 'M6 15l6-6 6 6',
  };
  const DRAG_THRESHOLD_PX = 3;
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

    // Konturowa ikona 24 px w kolorze tekstu, jak ikony na stronie Maczfit.
    function icon(name) {
      const svg = doc.createElementNS(SVG_NS, 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('class', `icon icon-${name}`);
      svg.setAttribute('aria-hidden', 'true');
      const path = doc.createElementNS(SVG_NS, 'path');
      path.setAttribute('d', ICONS[name]);
      svg.appendChild(path);
      return svg;
    }

    function iconButton(mm, iconName, label) {
      const button = el('button', 'icon-button', mm);
      button.type = 'button';
      button.setAttribute('aria-label', label);
      button.title = label;
      button.appendChild(icon(iconName));
      return button;
    }

    const view = doc.defaultView;
    const host = doc.createElement('div');
    host.id = HOST_ID;
    const shadow = host.attachShadow({ mode: 'open' });
    const style = doc.createElement('style');
    style.textContent = MM.WIDGET_CSS;

    const card = el('div', 'card', 'card');
    const header = el('div', 'header', 'header');
    const title = el('div', 'title', 'title');
    const body = el('div', 'body', 'body');
    const actions = el('div', 'header-actions');
    const collapseButton = iconButton('collapse', 'chevron', 'Zwiń');
    collapseButton.setAttribute('aria-expanded', 'true');
    actions.append(collapseButton);
    header.append(title, actions);
    card.append(header, body);
    shadow.append(style, card);
    doc.documentElement.appendChild(host);

    // --- Pozycja i przeciąganie ---
    let position = null; // null = domyślny prawy dolny róg ze stylów
    let collapsed = false;

    function viewport() {
      return {
        width: doc.documentElement.clientWidth || view.innerWidth,
        height: doc.documentElement.clientHeight || view.innerHeight,
      };
    }

    function applyPosition() {
      if (!position) {
        for (const side of ['left', 'top', 'right', 'bottom']) host.style[side] = '';
        return;
      }
      const rect = host.getBoundingClientRect();
      position = MM.core.clampPosition(position, { width: rect.width, height: rect.height }, viewport());
      host.style.left = `${position.x}px`;
      host.style.top = `${position.y}px`;
      host.style.right = 'auto';
      host.style.bottom = 'auto';
    }

    function setPosition(next) {
      position = next ? { x: next.x, y: next.y } : null;
      applyPosition();
    }

    let drag = null;

    const onDragMove = safely((event) => {
      if (!drag) return;
      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;
      if (!drag.moved && Math.abs(dx) < DRAG_THRESHOLD_PX && Math.abs(dy) < DRAG_THRESHOLD_PX) return;
      drag.moved = true;
      position = { x: drag.originX + dx, y: drag.originY + dy };
      applyPosition();
    });

    const onDragEnd = safely(() => {
      if (!drag) return;
      const moved = drag.moved;
      drag = null;
      header.classList.remove('is-dragging');
      view.removeEventListener('pointermove', onDragMove, true);
      view.removeEventListener('pointerup', onDragEnd, true);
      view.removeEventListener('pointercancel', onDragEnd, true);
      if (moved && position && on.onPositionChange) on.onPositionChange({ x: position.x, y: position.y });
    });

    header.addEventListener('pointerdown', safely((event) => {
      if (drag || (event.button != null && event.button !== 0)) return;
      if (event.target && event.target.closest && event.target.closest('button')) return;
      const rect = host.getBoundingClientRect();
      drag = { startX: event.clientX, startY: event.clientY, originX: rect.left, originY: rect.top, moved: false };
      header.classList.add('is-dragging');
      if (event.pointerId != null && header.setPointerCapture) {
        try {
          header.setPointerCapture(event.pointerId);
        } catch (error) {
          /* brak przechwycenia nie przeszkadza: ruch i tak jest słuchany na oknie */
        }
      }
      view.addEventListener('pointermove', onDragMove, true);
      view.addEventListener('pointerup', onDragEnd, true);
      view.addEventListener('pointercancel', onDragEnd, true);
      event.preventDefault();
    }));

    const onResize = safely(() => applyPosition());
    view.addEventListener('resize', onResize);

    // --- Zwijanie ---
    function setCollapsed(next) {
      collapsed = Boolean(next);
      body.hidden = collapsed;
      card.classList.toggle('is-collapsed', collapsed);
      const label = collapsed ? 'Rozwiń' : 'Zwiń';
      collapseButton.setAttribute('aria-label', label);
      collapseButton.title = label;
      collapseButton.setAttribute('aria-expanded', String(!collapsed));
      applyPosition();
    }

    collapseButton.addEventListener('click', safely(() => {
      setCollapsed(!collapsed);
      if (on.onCollapseChange) on.onCollapseChange(collapsed);
    }));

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
      } else {
        body.append(el('p', 'message is-main', 'message', MESSAGES[state.kind] || MESSAGES.error));
        if (state.kind === 'error') body.append(actionButton('Spróbuj ponownie'));
      }
      applyPosition(); // treść zmienia wysokość, więc pozycja jest przycinana na nowo
    }

    function destroy() {
      onDragEnd();
      view.removeEventListener('resize', onResize);
      host.remove();
    }

    return { host, render, setPosition, setCollapsed, destroy };
  }

  MM.createWidget = createWidget;

  if (typeof module !== 'undefined' && module.exports) module.exports = MM;
})(typeof globalThis !== 'undefined' ? globalThis : this);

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
    close: 'M6 6l12 12M18 6L6 18',
    settings:
      'M10.343 3.94c.09-.542.56-.94 1.11-.94h1.093c.55 0 1.02.398 1.11.94l.149.894c.07.424.384.764.78.93.398.164.855.142 1.205-.108l.737-.527a1.125 1.125 0 011.45.12l.773.774c.39.389.44 1.002.12 1.45l-.527.737c-.25.35-.272.806-.107 1.204.165.397.505.71.93.78l.893.15c.543.09.94.56.94 1.109v1.094c0 .55-.397 1.02-.94 1.11l-.893.149c-.425.07-.765.383-.93.78-.165.398-.143.854.107 1.204l.527.738c.32.447.269 1.06-.12 1.45l-.774.773a1.125 1.125 0 01-1.449.12l-.738-.527c-.35-.25-.806-.272-1.203-.107-.397.165-.71.505-.781.929l-.149.894c-.09.542-.56.94-1.11.94h-1.094c-.55 0-1.019-.398-1.11-.94l-.148-.894c-.071-.424-.384-.764-.781-.93-.398-.164-.854-.142-1.204.108l-.738.527c-.447.32-1.06.269-1.45-.12l-.773-.774a1.125 1.125 0 01-.12-1.45l.527-.737c.25-.35.273-.806.108-1.204-.165-.397-.505-.71-.93-.78l-.894-.15c-.542-.09-.94-.56-.94-1.109v-1.094c0-.55.398-1.02.94-1.11l.894-.149c.424-.07.765-.383.93-.78.165-.398.143-.854-.107-1.204l-.527-.738a1.125 1.125 0 01.12-1.45l.773-.773a1.125 1.125 0 011.45-.12l.737.527c.35.25.807.272 1.204.107.397-.165.71-.505.78-.929l.15-.894zM15 12a3 3 0 11-6 0 3 3 0 016 0z',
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
    const settingsButton = iconButton('settings-open', 'settings', 'Ustawienia');
    actions.append(settingsButton, collapseButton);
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
      card.classList.remove('is-dragging');
      view.removeEventListener('pointermove', onDragMove, true);
      view.removeEventListener('pointerup', onDragEnd, true);
      view.removeEventListener('pointercancel', onDragEnd, true);
      if (moved && position && on.onPositionChange) on.onPositionChange({ x: position.x, y: position.y });
    });

    // Widget łapie się za dowolne miejsce karty poza przyciskami.
    card.addEventListener('pointerdown', safely((event) => {
      if (drag || (event.button != null && event.button !== 0)) return;
      if (event.target && event.target.closest && event.target.closest('button, input, a')) return;
      const rect = host.getBoundingClientRect();
      drag = { startX: event.clientX, startY: event.clientY, originX: rect.left, originY: rect.top, moved: false };
      card.classList.add('is-dragging');
      if (event.pointerId != null && card.setPointerCapture) {
        try {
          card.setPointerCapture(event.pointerId);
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

    // --- Ustawienia ---
    let settings = { proteinGoalEnabled: false, proteinGoalGrams: null };
    let modal = null; // { backdrop, onKeydown }

    function setSettings(next) {
      settings = {
        proteinGoalEnabled: Boolean(next && next.proteinGoalEnabled),
        proteinGoalGrams: next && next.proteinGoalGrams != null ? next.proteinGoalGrams : null,
      };
    }

    function closeSettings() {
      if (!modal) return;
      view.removeEventListener('keydown', modal.onKeydown, true);
      modal.backdrop.remove();
      modal = null;
      if (settingsButton.focus) settingsButton.focus();
    }

    function openSettings() {
      if (modal) return;
      const backdrop = el('div', 'modal-backdrop', 'modal-backdrop');
      const dialog = el('div', 'modal', 'modal');
      dialog.setAttribute('role', 'dialog');
      dialog.setAttribute('aria-modal', 'true');
      dialog.setAttribute('aria-labelledby', 'mm-settings-title');

      const heading = el('h2', 'modal-title', null, 'Ustawienia');
      heading.id = 'mm-settings-title';
      const closeButton = iconButton('modal-close', 'close', 'Zamknij');
      closeButton.classList.add('modal-close');

      const enabledRow = el('label', 'field-check');
      const enabled = el('input', null, 'goal-enabled');
      enabled.type = 'checkbox';
      enabled.checked = settings.proteinGoalEnabled;
      enabledRow.append(enabled, el('span', null, null, 'Pokazuj cel białka'));

      const gramsRow = el('label', 'field');
      const grams = el('input', 'input', 'goal-grams');
      grams.type = 'text';
      grams.setAttribute('inputmode', 'numeric');
      grams.setAttribute('autocomplete', 'off');
      grams.setAttribute('aria-describedby', 'mm-goal-error');
      grams.value = settings.proteinGoalGrams != null ? String(settings.proteinGoalGrams) : '';
      grams.disabled = !enabled.checked;
      gramsRow.append(el('span', 'field-label', null, 'Cel białka (g)'), grams);

      const error = el('p', 'field-error', 'goal-error', '');
      error.id = 'mm-goal-error';
      error.setAttribute('role', 'alert');

      const buttons = el('div', 'modal-buttons');
      const cancel = el('button', 'button button-outline', 'cancel', 'Anuluj');
      cancel.type = 'button';
      const save = el('button', 'button button-primary', 'save', 'Zapisz');
      save.type = 'button';
      buttons.append(cancel, save);

      const clearError = () => {
        error.textContent = '';
        grams.removeAttribute('aria-invalid');
      };

      enabled.addEventListener('change', safely(() => {
        grams.disabled = !enabled.checked;
        clearError();
      }));
      grams.addEventListener('input', safely(clearError));

      const submit = safely(() => {
        const result = MM.core.validateGoal(grams.value);
        if (enabled.checked && !result.ok) {
          error.textContent = result.error;
          grams.setAttribute('aria-invalid', 'true');
          if (grams.focus) grams.focus();
          return;
        }
        setSettings({
          proteinGoalEnabled: enabled.checked,
          proteinGoalGrams: result.ok ? result.value : settings.proteinGoalGrams,
        });
        closeSettings();
        if (on.onSaveSettings) on.onSaveSettings({ ...settings });
      });

      save.addEventListener('click', submit);
      cancel.addEventListener('click', safely(closeSettings));
      closeButton.addEventListener('click', safely(closeSettings));
      // Zamykamy tylko wtedy, gdy naciśnięcie też zaczęło się na tle. Inaczej zaznaczanie
      // tekstu w polu z puszczeniem myszy poza oknem gubiłoby niezapisaną wartość.
      let pressedOnBackdrop = false;
      backdrop.addEventListener('pointerdown', (event) => {
        pressedOnBackdrop = event.target === backdrop;
      });
      backdrop.addEventListener('click', safely((event) => {
        if (event.target === backdrop && pressedOnBackdrop) closeSettings();
        pressedOnBackdrop = false;
      }));
      // Klawisze wpisywane w oknie ustawień nie mogą uruchamiać skrótów strony.
      dialog.addEventListener('keydown', safely((event) => {
        event.stopPropagation();
        if (event.key === 'Escape') {
          closeSettings();
        } else if (event.key === 'Enter' && event.target === grams) {
          // Bez tego Enter aktywuje przycisk ustawień, który dostaje fokus po zamknięciu okna.
          event.preventDefault();
          submit();
        }
      }));
      const onKeydown = safely((event) => {
        if (event.key === 'Escape') closeSettings();
      });
      view.addEventListener('keydown', onKeydown, true);

      dialog.append(closeButton, heading, enabledRow, gramsRow, error, buttons);
      backdrop.append(dialog);
      shadow.append(backdrop);
      modal = { backdrop, onKeydown };
      if (enabled.focus) enabled.focus();
    }

    settingsButton.addEventListener('click', safely(openSettings));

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
        const grams = el('div', 'macro-grams', `${key}-grams`);
        if (key === 'protein' && state.goal) {
          grams.append(String(state.macros[key].grams), el('span', 'macro-goal', null, ` / ${state.goal.grams} g`));
        } else {
          grams.textContent = `${state.macros[key].grams} g`;
        }
        macro.append(
          el('div', 'macro-label', null, label),
          grams,
          el('div', 'macro-percent', `${key}-percent`, `${state.macros[key].percent}%`)
        );
        macros.append(macro);
      }
      body.append(macros);

      if (state.goal) {
        const goal = el('div', state.goal.reached ? 'goal is-reached' : 'goal', 'goal');
        const track = el('div', 'goal-track');
        const bar = el('div', 'goal-bar', 'goal-bar');
        const ratio = Math.max(0, Math.min(1, Number(state.goal.ratio) || 0));
        bar.style.width = `${Math.round(ratio * 1000) / 10}%`;
        track.append(bar);
        goal.append(track, el('div', 'goal-text', 'goal-text', state.goal.text));
        body.append(goal);
      }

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
      title.setAttribute('title', state.title || '');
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
      closeSettings();
      onDragEnd();
      view.removeEventListener('resize', onResize);
      host.remove();
    }

    return { host, render, setPosition, setCollapsed, setSettings, destroy };
  }

  MM.createWidget = createWidget;

  if (typeof module !== 'undefined' && module.exports) module.exports = MM;
})(typeof globalThis !== 'undefined' ? globalThis : this);

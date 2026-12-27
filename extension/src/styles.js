// Style widgetu. Wartości zdjęte ze strony Maczfit (sekcja „Wygląd” w dokumencie projektu).
(function (root) {
  const MM = (root.MaczfitMakro = root.MaczfitMakro || {});

  MM.WIDGET_CSS = `
:host {
  all: initial;
  position: fixed;
  right: 24px;
  bottom: 24px;
  z-index: 2147483000;
  display: block;
  width: 300px;
  font-family: Lato, "Lato Fallback", -apple-system, "Segoe UI", Roboto, Arial, sans-serif;
  color: #171717;
  -webkit-font-smoothing: antialiased;
}
*, *::before, *::after { box-sizing: border-box; }

.card {
  background: #FFFFFF;
  border: 1px solid #D4D4D4;
  border-radius: 8px;
  padding: 16px;
  box-shadow: 0 6px 16px 2px rgba(0, 0, 0, 0.12);
  cursor: grab;
  user-select: none;
  -webkit-user-select: none;
  touch-action: none;
}
.card.is-dragging { cursor: grabbing; }

.header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}
.header-actions { display: flex; align-items: center; gap: 4px; flex: none; }
.icon-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  background: transparent;
  border: 0;
  border-radius: 9999px;
  color: #171717;
  cursor: pointer;
}
.icon-button:hover { background: #F7F7F7; color: #C10016; }
.icon-button:focus-visible { outline: 2px solid #C10016; outline-offset: 1px; }
.icon {
  width: 20px;
  height: 20px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.5;
  stroke-linecap: round;
  stroke-linejoin: round;
  transition: transform 0.15s ease;
}
.is-collapsed .icon-chevron { transform: rotate(180deg); }
[hidden] { display: none !important; }
.title {
  margin: 0;
  flex: 1 1 auto;
  min-width: 0;
  font-size: 20px;
  line-height: 24px;
  font-weight: 700;
  color: #171717;
  overflow-wrap: anywhere;
}

.body { margin-top: 12px; transition: opacity 0.15s ease; }
.body.is-refreshing { opacity: 0.45; }

.kcal {
  font-size: 32px;
  line-height: 40px;
  font-weight: 700;
  color: #142344;
}
.kcal-unit { font-size: 16px; line-height: 24px; }
.diet {
  font-size: 12px;
  line-height: 16px;
  font-weight: 500;
  letter-spacing: -0.16px;
  color: #525252;
}

.macros {
  display: grid;
  grid-template-columns: auto auto auto;
  justify-content: space-between;
  gap: 12px;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid #D4D4D4;
}
.macro-label {
  font-size: 12px;
  line-height: 16px;
  font-weight: 400;
  text-transform: uppercase;
  color: #505050;
  white-space: nowrap;
}
.macro-grams {
  font-size: 16px;
  line-height: 24px;
  font-weight: 700;
  color: #142344;
  white-space: nowrap;
}
.macro-percent {
  font-size: 12px;
  line-height: 16px;
  font-weight: 500;
  letter-spacing: -0.16px;
  color: #525252;
}

.goals {
  display: grid;
  gap: 10px;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid #D4D4D4;
}
.goal-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}
.goal-label { min-width: 0; font-size: 12px; line-height: 16px; }
.goal-name {
  font-size: 12px;
  line-height: 16px;
  font-weight: 400;
  text-transform: uppercase;
  color: #505050;
}
.goal-hint {
  margin-left: 6px;
  font-size: 12px;
  line-height: 16px;
  font-weight: 500;
  letter-spacing: -0.16px;
  color: #525252;
  white-space: nowrap;
}
.goal-value {
  flex: none;
  font-size: 12px;
  line-height: 16px;
  font-weight: 700;
  color: #142344;
  white-space: nowrap;
}
.goal-track {
  height: 6px;
  margin-top: 4px;
  background: #D4D4D4;
  border-radius: 9999px;
  overflow: hidden;
}
.goal-bar {
  height: 100%;
  background: #142344;
  border-radius: 9999px;
  transition: width 0.2s ease;
}
.goal-text {
  margin-top: 4px;
  font-size: 12px;
  line-height: 16px;
  font-weight: 700;
  letter-spacing: -0.16px;
  color: #525252;
}
.goal.is-warn .goal-bar { background: #C10016; }
.goal.is-warn .goal-text { color: #C10016; }
.goal.is-ok .goal-bar { background: #588812; }
.goal.is-ok .goal-text { color: #588812; }

.modal-backdrop {
  position: fixed;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background: rgba(0, 0, 0, 0.4);
  cursor: default;
}
.modal {
  position: relative;
  width: 100%;
  max-width: 400px;
  padding: 32px 24px 24px;
  background: #FFFFFF;
  border-radius: 20px;
  box-shadow: 0 7px 15px 7px rgba(0, 0, 0, 0.25);
  color: #171717;
}
.modal-close { position: absolute; top: 16px; right: 16px; }
.modal-close .icon { width: 24px; height: 24px; }
.modal-title {
  margin: 0 0 20px;
  font-size: 20px;
  line-height: 24px;
  font-weight: 700;
  color: #000000;
}
.field-check {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 16px;
  line-height: 24px;
  font-weight: 500;
  letter-spacing: -0.16px;
  color: #000000;
  cursor: pointer;
}
.field-check input {
  width: 20px;
  height: 20px;
  margin: 0;
  accent-color: #C10016;
  cursor: pointer;
}
.field-check-next { margin-top: 12px; padding-top: 16px; border-top: 1px solid #D4D4D4; }
.field { display: block; margin-top: 16px; }
.field-label {
  display: block;
  margin-bottom: 6px;
  font-size: 12px;
  line-height: 16px;
  font-weight: 400;
  text-transform: uppercase;
  color: #505050;
}
.input {
  display: block;
  width: 100%;
  height: 48px;
  padding: 0 16px;
  background: #FFFFFF;
  border: 1px solid #D4D4D4;
  border-radius: 8px;
  font-family: inherit;
  font-size: 16px;
  line-height: 24px;
  font-weight: 700;
  color: #142344;
}
.input:focus { outline: none; border-color: #C10016; }
.input:disabled { background: #F7F7F7; color: #8C8C8C; cursor: not-allowed; }
.input[aria-invalid="true"] { border-color: #C10016; }
.field-error {
  min-height: 16px;
  margin: 6px 0 0;
  font-size: 12px;
  line-height: 16px;
  font-weight: 500;
  letter-spacing: -0.16px;
  color: #C10016;
}
.field-hint {
  margin: 10px 0 0;
  font-size: 12px;
  line-height: 16px;
  font-weight: 500;
  letter-spacing: -0.16px;
  color: #525252;
}
.modal-buttons { display: flex; gap: 12px; margin-top: 16px; }
.button {
  flex: 1 1 0;
  height: 54px;
  padding: 0 16px;
  border-radius: 9999px;
  font-family: inherit;
  font-size: 14px;
  line-height: 16px;
  font-weight: 700;
  letter-spacing: -0.16px;
  cursor: pointer;
}
.button-primary { background: #C10016; border: 1px solid #C10016; color: #FFFFFF; }
.button-outline { background: #FFFFFF; border: 1px solid #D4D4D4; color: #000000; }
.button:focus-visible { outline: 2px solid #C10016; outline-offset: 2px; }

.note, .message {
  margin: 12px 0 0;
  font-size: 12px;
  line-height: 16px;
  font-weight: 500;
  letter-spacing: -0.16px;
  color: #525252;
}
.message.is-main { margin-top: 0; }

.action {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 33px;
  margin-top: 12px;
  padding: 0 16px;
  background: #FFFFFF;
  border: 1px solid #D4D4D4;
  border-radius: 9999px;
  font-family: inherit;
  font-size: 12px;
  line-height: 16px;
  font-weight: 700;
  letter-spacing: -0.16px;
  color: #C10016;
  cursor: pointer;
}
.action:hover { border-color: #C10016; }
.action:focus-visible { outline: 2px solid #C10016; outline-offset: 2px; }
`;

  if (typeof module !== 'undefined' && module.exports) module.exports = MM;
})(typeof globalThis !== 'undefined' ? globalThis : this);

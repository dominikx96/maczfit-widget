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
}

.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  cursor: grab;
  user-select: none;
  -webkit-user-select: none;
  touch-action: none;
}
.header.is-dragging { cursor: grabbing; }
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
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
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
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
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
  overflow: hidden;
  text-overflow: ellipsis;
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

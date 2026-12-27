// Czytanie strony Maczfitu. Elementy są znajdowane po tekście, bo klasy CSS strony nie są stabilne.
(function (root) {
  const MM = (root.MaczfitMakro = root.MaczfitMakro || {});

  const WIDGET_ID = 'maczfit-makro-root';
  const WEEKDAY = /^(Poniedziałek|Wtorek|Środa|Czwartek|Piątek|Sobota|Niedziela)$/i;
  const HEADER_PARTS = /^(\S+?)\s*,\s*(\d{1,2})\s*(\S+)$/;
  const ORDER_TITLE = /^Zamówienie:\s*#(\d+)$/;
  const DETAILS_LINK = 'Szczegóły posiłku';
  const CHANGE_BUTTON = 'Zmień';

  const clean = (text) => String(text == null ? '' : text).replace(/\s+/g, ' ').trim();
  const isOwn = (element) => Boolean(element.closest('#' + WIDGET_ID));

  function readHeader(doc) {
    for (const p of doc.querySelectorAll('p')) {
      if (p.children.length > 0 || !WEEKDAY.test(clean(p.textContent))) continue;
      if (!p.parentElement || isOwn(p)) continue;
      const text = clean(p.parentElement.textContent);
      if (!MM.core.parseDayHeader(text)) continue;
      const parts = HEADER_PARTS.exec(text);
      return `${parts[1]}, ${parts[2]} ${parts[3].toLowerCase()}`;
    }
    return null;
  }

  function readOrderId(doc) {
    for (const element of doc.querySelectorAll('p, span, h1, h2, h3, h4')) {
      const match = ORDER_TITLE.exec(clean(element.textContent));
      if (match && !isOwn(element)) return Number(match[1]);
    }
    return null;
  }

  // Tekst karty posiłku: etykieta i nazwa dania, bez linku i przycisku.
  function cardText(link) {
    let card = link.parentElement;
    while (card && clean(card.textContent) === DETAILS_LINK) card = card.parentElement;
    if (!card) return '';
    const parts = [];
    const walker = card.ownerDocument.createTreeWalker(card, 4 /* NodeFilter.SHOW_TEXT */);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = clean(node.data);
      if (text && text !== DETAILS_LINK && text !== CHANGE_BUTTON) parts.push(text);
    }
    return parts.join(' ');
  }

  function readMealTexts(doc) {
    const texts = [];
    for (const element of doc.querySelectorAll('p, span, a, button')) {
      if (element.children.length > 0 || clean(element.textContent) !== DETAILS_LINK) continue;
      if (element.closest('[role="dialog"]') || isOwn(element)) continue;
      const text = cardText(element);
      if (text) texts.push(text);
    }
    return texts;
  }

  function readPage(doc) {
    return { headerText: readHeader(doc), orderId: readOrderId(doc), mealTexts: readMealTexts(doc) };
  }

  // Woła onChange raz po każdej serii zmian w drzewie strony. Zwraca funkcję wyłączającą.
  function observePage(doc, onChange, debounceMs = 300) {
    const view = doc.defaultView;
    let timer = null;
    const observer = new view.MutationObserver(() => {
      if (timer !== null) view.clearTimeout(timer);
      timer = view.setTimeout(() => {
        timer = null;
        onChange();
      }, debounceMs);
    });
    observer.observe(doc.body, { childList: true, subtree: true, characterData: true });
    return function stop() {
      observer.disconnect();
      if (timer !== null) view.clearTimeout(timer);
      timer = null;
    };
  }

  MM.page = { readPage, observePage, WIDGET_ID };

  if (typeof module !== 'undefined' && module.exports) module.exports = MM;
})(typeof globalThis !== 'undefined' ? globalThis : this);

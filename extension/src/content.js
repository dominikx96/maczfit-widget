// Uruchomienie: tworzy zależności i podpina kontroler pod zmiany na stronie.
(function (root) {
  const MM = root.MaczfitMakro;
  try {
    const doc = root.document;
    const previous = doc.getElementById(MM.page.WIDGET_ID);
    if (previous) previous.remove(); // ponowne wstrzyknięcie, np. po aktualizacji rozszerzenia

    const settings = { proteinGoalEnabled: false, proteinGoalGrams: null };
    let controller = null;
    const widget = MM.createWidget(doc, {
      onRetry: () => controller && controller.refresh(),
    });
    widget.render({ kind: 'hidden' });

    controller = MM.createController({
      doc,
      win: root,
      api: MM.createApi(),
      widget,
      getSettings: () => settings,
      delay: (ms) => new Promise((resolve) => root.setTimeout(resolve, ms)),
    });

    MM.page.observePage(doc, () => controller.tick());
    controller.tick();
  } catch (error) {
    /* rozszerzenie nie może zepsuć strony */
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);

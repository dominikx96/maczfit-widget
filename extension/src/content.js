// Uruchomienie: tworzy zależności i podpina kontroler pod zmiany na stronie.
(function (root) {
  const MM = root.MaczfitMakro;

  async function start() {
    const doc = root.document;
    const previous = doc.getElementById(MM.page.WIDGET_ID);
    if (previous) previous.remove(); // ponowne wstrzyknięcie, np. po aktualizacji rozszerzenia

    const store = MM.createStore(root.chrome.storage.local);
    const stored = await store.load();
    let settings = stored.settings;

    let controller = null;
    const widget = MM.createWidget(doc, {
      onRetry: () => controller && controller.refresh(),
      onPositionChange: (position) => store.save({ position }),
      onCollapseChange: (collapsed) => store.save({ collapsed }),
      onSaveSettings: (next) => {
        settings = next;
        store.save({ settings: next });
        if (controller) controller.settingsChanged();
      },
    });
    widget.setSettings(settings);
    widget.render({ kind: 'hidden' });
    widget.setCollapsed(stored.collapsed);
    widget.setPosition(stored.position);

    controller = MM.createController({
      doc,
      win: root,
      api: MM.createApi(),
      widget,
      getSettings: () => settings,
      delay: (ms) => new Promise((resolve) => root.setTimeout(resolve, ms)),
    });

    MM.page.observePage(doc, () => controller.tick());
    await controller.tick();
  }

  // Rozszerzenie nie może zepsuć strony: każdy błąd uruchomienia kończy się po cichu.
  start().catch(() => {});
})(typeof globalThis !== 'undefined' ? globalThis : this);

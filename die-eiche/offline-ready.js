(() => {
  const status = document.getElementById('offline-status');
  if (!status || !('serviceWorker' in navigator) || !('caches' in window)) {
    if (status) status.textContent = 'Offline-Speicherung wird von diesem Browser nicht unterstützt.';
    return;
  }
  const scope = new URL('./', location.href).href;
  const cacheName = 'die-eiche:' + scope + ':complete-20261219-v6';
  const marker = new URL('__offline-ready__', scope).href;
  const workerUrl = new URL('sw.js', scope).href;
  async function ready() {
    const cache = await caches.open(cacheName);
    const controller = navigator.serviceWorker.controller;
    if (!(await cache.match(marker)) || controller?.scriptURL !== workerUrl) return false;
    return new Promise(resolve => {
      const channel = new MessageChannel();
      const finish = value => { clearTimeout(timeout); channel.port1.close(); resolve(value); };
      const timeout = setTimeout(() => finish(false), 700);
      channel.port1.onmessage = event => finish(event.data === cacheName);
      controller.postMessage('EICHE_OFFLINE_VERSION', [channel.port2]);
    });
  }
  async function refresh() {
    if (await ready()) {
      status.textContent = 'Die Eiche ist offline bereit.';
      return true;
    }
    status.textContent = navigator.onLine
      ? 'Offline-Inhalte werden geladen (etwa 93 MB). Bitte online bleiben.'
      : 'Offline-Inhalte noch nicht vollständig gespeichert. Bitte einmal online öffnen.';
    return false;
  }
  let running = false;
  async function prepare() {
    if (running) return;
    running = true;
    try {
      if (await refresh() || !navigator.onLine) return;
      const registration = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
      // Do not cancel a worker that is already downloading offline content.
      let checking = false;
      const checkUpdate = () => {
        if (checking || !registration.active || registration.installing || registration.waiting) return;
        checking = true;
        registration.update().catch(error => console.warn('Eiche Update:', error)).finally(() => { checking = false; });
      };
      // Retry an aborted automatic update after reconnecting an offline tab,
      // but never compete with a currently running offline download.
      for (let attempt = 0; attempt < 150; attempt++) {
        if (await refresh()) return;
        if (!navigator.onLine) return;
        // A waiting worker has already completed its entire install. Ask it
        // to take control even if the browser kept the old tab open.
        if (registration.waiting) registration.waiting.postMessage('EICHE_ACTIVATE');
        else if (attempt % 5 === 0) checkUpdate();
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
      status.textContent = 'Offline-Speicherung noch nicht abgeschlossen. Bitte mit Internet erneut öffnen.';
    } finally { running = false; }
  }
  const run = () => prepare().catch(error => {
    console.warn('Eiche Offline-Speicherung:', error);
    status.textContent = 'Offline-Speicherung nicht abgeschlossen. Bitte mit Internet erneut öffnen.';
  });
  navigator.serviceWorker.addEventListener('controllerchange', () => refresh().catch(() => {}));
  window.addEventListener('online', run);
  window.addEventListener('offline', () => refresh().catch(() => {}));
  run();
})();

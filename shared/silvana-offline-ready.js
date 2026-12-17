(() => {
  const status = document.getElementById('silvana-offline-status');
  if (!status || !('serviceWorker' in navigator) || !('caches' in window)) {
    if (status) status.textContent = 'Offline-Speicherung wird von diesem Browser nicht unterstützt.';
    return;
  }
  const scope = new URL('../',location.href).href;
  const workerUrl = new URL('sw.js',scope).href;
  const cacheName = 'silvana:'+scope+':game-20261217-v2';
  const marker = new URL('__silvana_offline_ready__',scope).href;
  async function ready() {
    const controller = navigator.serviceWorker.controller;
    if (controller?.scriptURL !== workerUrl || !await caches.match(marker,{cacheName})) return false;
    return new Promise(resolve => {
      const channel = new MessageChannel();
      const finish = value => {clearTimeout(timeout);channel.port1.close();resolve(value);};
      const timeout = setTimeout(()=>finish(false),1000);
      channel.port1.onmessage = event => finish(event.data === cacheName);
      controller.postMessage('SILVANA_OFFLINE_VERSION',[channel.port2]);
    });
  }
  async function refresh() {
    if (await ready()) {
      status.textContent = 'Silvana ist offline bereit.';
      return true;
    }
    status.textContent = navigator.onLine ?
      'Offline-Inhalte werden geladen (etwa 42 MB zusätzlich). Bitte online bleiben.' :
      'Offline-Inhalte noch nicht vollständig gespeichert. Bitte einmal online öffnen.';
    return false;
  }
  let running = false;
  async function prepare() {
    if (running) return;
    running = true;
    try {
      if (await refresh() || !navigator.onLine) return;
      const registration = await navigator.serviceWorker.register('../sw.js',{updateViaCache:'none'});
      // Do not start a competing update if an install is already in progress.
      if (registration.active && !registration.installing && !registration.waiting) {
        await registration.update().catch(()=>{});
      }
      for(let attempt=0;attempt<240;attempt++){
        if(await refresh() || !navigator.onLine) return;
        await new Promise(resolve=>setTimeout(resolve,1000));
      }
      status.textContent='Offline-Speicherung noch nicht abgeschlossen. Bitte mit Internet erneut öffnen.';
    }catch(error){
      console.warn('Silvana Offline-Speicherung:',error);
      status.textContent='Offline-Speicherung nicht abgeschlossen. Bitte mit Internet erneut öffnen.';
    }finally{running=false;}
  }
  navigator.serviceWorker.addEventListener('controllerchange',()=>refresh().catch(()=>{}));
  window.addEventListener('online',prepare);
  window.addEventListener('offline',()=>refresh().catch(()=>{}));
  prepare();
})();

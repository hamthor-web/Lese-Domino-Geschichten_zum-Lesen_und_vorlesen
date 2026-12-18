'use strict';

const install = document.querySelector('#installieren');
const help = document.querySelector('#installationshilfe');
const standalone = window.matchMedia('(display-mode: standalone)');
const userAgent = navigator.userAgent;
const appleMobile = /iPad|iPhone|iPod/.test(userAgent)
  || (/Macintosh/.test(userAgent) && navigator.maxTouchPoints > 1);
const mobileSafari = appleMobile && /Version\/[\d.]+.*Safari\//.test(userAgent)
  && !/(?:CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo|GSA)\//.test(userAgent);
let promptEvent;
let installed = false;

function showInstallActions() {
  const inApp = installed || standalone.matches || navigator.standalone === true;
  install.hidden = inApp || !promptEvent;
  help.hidden = inApp || !!promptEvent || !mobileSafari;
}

showInstallActions();
standalone.addEventListener('change', showInstallActions);
window.addEventListener('pageshow', showInstallActions);

window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  promptEvent = event;
  showInstallActions();
});

window.addEventListener('appinstalled', () => {
  installed = true;
  promptEvent = undefined;
  showInstallActions();
});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js', {updateViaCache: 'none'}).catch(() => {});
}

// The Eiche worker has a narrower scope than the common start page. Prepare
// it here as well, so the first offline navigation from the app can succeed
// without an earlier online visit to the Eiche. Preserve the separate caches.
const oakStatus = document.getElementById('eiche-offline-status');
if (oakStatus && 'serviceWorker' in navigator && 'caches' in window) {
  const oakScope = new URL('./die-eiche/', location.href).href;
  const oakWorker = new URL('sw.js', oakScope).href;
  const oakCache = 'die-eiche:' + oakScope + ':complete-20261218-v4';
  const oakMarker = new URL('__offline-ready__', oakScope).href;
  let preparingOak = false;
  async function oakReady(registration) {
    if (registration?.scope !== oakScope || registration.active?.scriptURL !== oakWorker) return false;
    const complete = await caches.match(oakMarker, {cacheName: oakCache});
    if (!complete) return false;
    return new Promise(resolve => {
      const channel = new MessageChannel();
      const finish = value => { clearTimeout(timeout); channel.port1.close(); resolve(value); };
      const timeout = setTimeout(() => finish(false), 1000);
      channel.port1.onmessage = event => finish(event.data === oakCache);
      try { registration.active.postMessage('EICHE_OFFLINE_VERSION', [channel.port2]); }
      catch { finish(false); }
    });
  }
  async function prepareOak() {
    if (preparingOak) return;
    preparingOak = true;
    try {
      let registration = await navigator.serviceWorker.getRegistration(oakScope);
      for (let attempt = 0; attempt < 180; attempt++) {
        if (await oakReady(registration)) {
          oakStatus.textContent = 'Die Eiche ist offline bereit.';
          return;
        }
        if (!navigator.onLine) break;
        oakStatus.textContent = 'Die Eiche wird offline vorbereitet (ca. 93 MB). Bitte online bleiben.';
        // Finish the common app's first installation before downloading
        // another large media set. An existing active root worker is enough.
        const rootRegistration = await navigator.serviceWorker.getRegistration(location.href);
        if (rootRegistration?.active) {
          if (registration?.scope !== oakScope) {
            registration = await navigator.serviceWorker.register(oakWorker, {scope: oakScope, updateViaCache: 'none'});
          } else if (registration.waiting) {
            registration.waiting.postMessage('EICHE_ACTIVATE');
          } else if (!registration.installing && attempt % 5 === 0) {
            await registration.update().catch(() => {});
            registration = await navigator.serviceWorker.getRegistration(oakScope);
          }
        }
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
      oakStatus.textContent = 'Die Eiche ist noch nicht offline bereit. Bitte mit Internet erneut öffnen.';
    } finally { preparingOak = false; }
  }
  const runOak = () => prepareOak().catch(() => {
    oakStatus.textContent = 'Die Eiche ist noch nicht offline bereit. Bitte mit Internet erneut öffnen.';
  });
  window.addEventListener('online', runOak);
  window.addEventListener('pageshow', event => { if (event.persisted) runOak(); });
  runOak();
}

install.addEventListener('click', async () => {
  if (!promptEvent) return;
  const event = promptEvent;
  promptEvent = undefined;
  install.disabled = true;
  try {
    const {outcome} = await event.prompt();
    if (outcome === 'accepted') installed = true;
  } catch {
    // A later browser prompt can offer installation again.
  } finally {
    install.disabled = false;
    showInstallActions();
  }
});

const update = document.querySelector('#aktualisieren');
const versionPattern = /^[a-f0-9]{40}$/;
const currentVersion = document.querySelector('meta[name="app-version"]').content;
const pageUrl = new URL(location.href);
let availableVersion;
let checkController;

if (pageUrl.searchParams.has('aktualisiert')) {
  pageUrl.searchParams.delete('aktualisiert');
  history.replaceState(null, '', pageUrl);
}

function showAvailableUpdate(version) {
  availableVersion = version;
  update.hidden = !version;
}

async function checkForUpdate() {
  if (checkController) return;
  if (!navigator.onLine || !versionPattern.test(currentVersion)) {
    showAvailableUpdate();
    return;
  }

  const controller = new AbortController();
  checkController = controller;
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const endpoint = new URL('./app-version.json', pageUrl);
    endpoint.searchParams.set('prüfung', Date.now());
    const response = await fetch(endpoint, {cache: 'no-store', signal: controller.signal});
    if (!response.ok) throw new Error('Die Versionsdatei ist nicht erreichbar.');
    const {version} = await response.json();
    if (typeof version !== 'string' || !versionPattern.test(version)) throw new Error('Die Versionskennung fehlt.');
    if (controller !== checkController) return;
    showAvailableUpdate(version === currentVersion ? undefined : version);
  } catch {
    if (controller === checkController) showAvailableUpdate();
  } finally {
    clearTimeout(timeout);
    if (controller === checkController) checkController = undefined;
  }
}

update.addEventListener('click', () => {
  if (!availableVersion) return;
  const fresh = new URL(pageUrl);
  fresh.searchParams.set('aktualisiert', availableVersion);
  checkController?.abort();
  checkController = undefined;
  showAvailableUpdate();
  location.replace(fresh);
});

window.addEventListener('online', checkForUpdate);
window.addEventListener('offline', () => {
  checkController?.abort();
  checkController = undefined;
  showAvailableUpdate();
});
window.addEventListener('pageshow', event => {
  if (event.persisted) checkForUpdate();
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') checkForUpdate();
});
checkForUpdate();

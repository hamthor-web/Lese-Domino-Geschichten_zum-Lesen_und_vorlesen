'use strict';

const scope = self.registration.scope;
const root = new URL('../', scope).href;
const prefix = 'die-eiche:' + scope + ':';
// Keep the existing visit cache, and store a complete, versioned set separately.
// Bump the complete cache version (and offline-ready.js) on media replacements
// or changes to the precache inventory.
const visitCacheName = prefix + 'v1';
const completeCacheName = prefix + 'complete-20261219-v6';
const previousCompleteCache = prefix + 'complete-20261219-v5';
const changedFiles = new Set(["die-eiche/vorlesen.css","shared/eiche-narration.js","shared/installieren.js","die-eiche/","die-eiche/offline-ready.js","die-eiche/spielstand.js","die-eiche/abschnitt-9/abschnitt.js","die-eiche/abschnitt-1/","die-eiche/abschnitt-2/","die-eiche/abschnitt-3/","die-eiche/abschnitt-4/","die-eiche/abschnitt-5/","die-eiche/abschnitt-6/","die-eiche/abschnitt-7/","die-eiche/abschnitt-8/","die-eiche/abschnitt-9/","die-eiche/abschnitt-10/"].map(file => new URL(file,root).href));
const marker = new URL('__offline-ready__', scope).href;
const files =
[
  "assets/button-glanz.webp",
  "assets/button-pergament.webp",
  "assets/die-eiche/abschnitt-1/aktionsbutton.png",
  "assets/die-eiche/abschnitt-1/banana.mp4",
  "assets/die-eiche/abschnitt-1/banner-button.png",
  "assets/die-eiche/abschnitt-1/blaettern.mp3",
  "assets/die-eiche/abschnitt-1/blitz-und-donner.mp3",
  "assets/die-eiche/abschnitt-1/blitze.mp4",
  "assets/die-eiche/abschnitt-1/blumen.mp4",
  "assets/die-eiche/abschnitt-1/branches.mp4",
  "assets/die-eiche/abschnitt-1/buchtitel.png",
  "assets/die-eiche/abschnitt-1/eiche-winter.mp4",
  "assets/die-eiche/abschnitt-1/einfuehrung-standbild.jpg",
  "assets/die-eiche/abschnitt-1/lake.mp4",
  "assets/die-eiche/abschnitt-1/lesekartenhintergrund.png",
  "assets/die-eiche/abschnitt-1/meisen-ab-2s.mp3",
  "assets/die-eiche/abschnitt-1/meisen.mp3",
  "assets/die-eiche/abschnitt-1/roots.mp4",
  "assets/die-eiche/abschnitt-1/socks.mp4",
  "assets/die-eiche/abschnitt-1/traum-01.png",
  "assets/die-eiche/abschnitt-1/traum-02.png",
  "assets/die-eiche/abschnitt-1/traum-03.png",
  "assets/die-eiche/abschnitt-1/traum-04.png",
  "assets/die-eiche/abschnitt-1/traum-05.png",
  "assets/die-eiche/abschnitt-1/traum-06.png",
  "assets/die-eiche/abschnitt-1/traum-07.png",
  "assets/die-eiche/abschnitt-1/traum-08.png",
  "assets/die-eiche/abschnitt-1/traum-09.png",
  "assets/die-eiche/abschnitt-1/traum-10.png",
  "assets/die-eiche/abschnitt-1/traum-11.png",
  "assets/die-eiche/abschnitt-1/traum-12.png",
  "assets/die-eiche/abschnitt-1/traum-hintergrund.jpg",
  "assets/die-eiche/abschnitt-1/vorleseton.mp3",
  "assets/die-eiche/abschnitt-1/weiter-knetanimation.mp4",
  "assets/die-eiche/abschnitt-1/weiter-knetanimation.webm",
  "assets/die-eiche/abschnitt-1/weizen.mp4",
  "assets/die-eiche/abschnitt-1/werkzeug-button.png",
  "assets/die-eiche/abschnitt-1/wind.mp3",
  "assets/die-eiche/abschnitt-1/winter.png",
  "assets/die-eiche/abschnitt-1/zoom.mp4",
  "assets/die-eiche/abschnitt-10/04ab45e40c76.webp",
  "assets/die-eiche/abschnitt-10/433831511df2.webp",
  "assets/die-eiche/abschnitt-10/522eea04cb1c.jpg",
  "assets/die-eiche/abschnitt-10/55a163aff2ad.webp",
  "assets/die-eiche/abschnitt-10/58983274ec80.jpg",
  "assets/die-eiche/abschnitt-10/a0fe0417c773.webp",
  "assets/die-eiche/abschnitt-10/abschied-vorleseton.mp3",
  "assets/die-eiche/abschnitt-10/b4e21267a983.mp3",
  "assets/die-eiche/abschnitt-10/b797ac9366ec.webp",
  "assets/die-eiche/abschnitt-10/c5e30861d56d.webp",
  "assets/die-eiche/abschnitt-10/c5f6d7a26075.mp4",
  "assets/die-eiche/abschnitt-10/f2baf3eef1c8.png",
  "assets/die-eiche/abschnitt-10/letztes-eichenblatt.mp4",
  "assets/die-eiche/abschnitt-2/buch-standbild.jpg",
  "assets/die-eiche/abschnitt-2/buchoeffnen.mp4",
  "assets/die-eiche/abschnitt-2/groesse.webp",
  "assets/die-eiche/abschnitt-2/knetrahmen.webp",
  "assets/die-eiche/abschnitt-2/kringel.png",
  "assets/die-eiche/abschnitt-2/lesekarte.webp",
  "assets/die-eiche/abschnitt-2/vorleseton.flac",
  "assets/die-eiche/abschnitt-2/weiter-huepfen.webm",
  "assets/die-eiche/abschnitt-2/weiter-standbild.png",
  "assets/die-eiche/abschnitt-2/wintereiche.webp",
  "assets/die-eiche/abschnitt-3/aeste-hellblau.webp",
  "assets/die-eiche/abschnitt-3/aeste.webp",
  "assets/die-eiche/abschnitt-3/eisflaeche.webp",
  "assets/die-eiche/abschnitt-3/gravur-ha.webp",
  "assets/die-eiche/abschnitt-3/papierkorb-deckel.webp",
  "assets/die-eiche/abschnitt-3/papierkorb.webp",
  "assets/die-eiche/abschnitt-3/schlittschuh.mp4",
  "assets/die-eiche/abschnitt-3/voegel.mp4",
  "assets/die-eiche/abschnitt-3/vorleseton.mp3",
  "assets/die-eiche/abschnitt-3/winterbild.webp",
  "assets/die-eiche/abschnitt-4/domino.webp",
  "assets/die-eiche/abschnitt-4/eiche.webp",
  "assets/die-eiche/abschnitt-4/einstellungen.webp",
  "assets/die-eiche/abschnitt-4/knospe-start.webp",
  "assets/die-eiche/abschnitt-4/knospe.mp4",
  "assets/die-eiche/abschnitt-4/lesekarte.webp",
  "assets/die-eiche/abschnitt-5/fisch.mp4",
  "assets/die-eiche/abschnitt-5/fruehling.webp",
  "assets/die-eiche/abschnitt-5/knospe.mp4",
  "assets/die-eiche/abschnitt-5/korrektur-baeume.webp",
  "assets/die-eiche/abschnitt-5/korrektur-fische.webp",
  "assets/die-eiche/abschnitt-5/korrektur-initialen.webp",
  "assets/die-eiche/abschnitt-5/korrektur-see.webp",
  "assets/die-eiche/abschnitt-5/suchbild.webp",
  "assets/die-eiche/abschnitt-6/eiche-blaetter.mp4",
  "assets/die-eiche/abschnitt-6/eiche-blaetter.webp",
  "assets/die-eiche/abschnitt-6/sockenwolken.mp4",
  "assets/die-eiche/abschnitt-6/sockenwolken.webp",
  "assets/die-eiche/abschnitt-6/wolkensocken.mp4",
  "assets/die-eiche/abschnitt-6/wolkensocken.webp",
  "assets/die-eiche/abschnitt-7/eiche-daumen-hoch.mp4",
  "assets/die-eiche/abschnitt-7/eiche-daumen-hoch.webp",
  "assets/die-eiche/abschnitt-7/eier.webp",
  "assets/die-eiche/abschnitt-7/kueken.webp",
  "assets/die-eiche/abschnitt-7/nest.webp",
  "assets/die-eiche/abschnitt-7/rinde.webp",
  "assets/die-eiche/abschnitt-7/sommer-eiche.webp",
  "assets/die-eiche/abschnitt-7/sommer-hoch.webp",
  "assets/die-eiche/abschnitt-7/sommer-kaefer-krabbelt.mp4",
  "assets/die-eiche/abschnitt-7/sommer-kaefer-krabbelt.webp",
  "assets/die-eiche/abschnitt-7/sommer-kaefer.webp",
  "assets/die-eiche/abschnitt-7/sommer-muecken-still.webp",
  "assets/die-eiche/abschnitt-7/sommer-muecken-tanzen.mp4",
  "assets/die-eiche/abschnitt-7/sommer-muecken-tanzen.webp",
  "assets/die-eiche/abschnitt-7/sommer-muecken.webp",
  "assets/die-eiche/abschnitt-7/sommer-quer.webp",
  "assets/die-eiche/abschnitt-7/sommer-rosenkaefer-krabbelt.mp4",
  "assets/die-eiche/abschnitt-7/sommer-rosenkaefer-krabbelt.webp",
  "assets/die-eiche/abschnitt-7/sommer-rosenkaefer.webp",
  "assets/die-eiche/abschnitt-7/sommer-schmetterlinge.webp",
  "assets/die-eiche/abschnitt-7/sommer-specht-haemmert.mp4",
  "assets/die-eiche/abschnitt-7/sommer-specht-haemmert.webp",
  "assets/die-eiche/abschnitt-7/sommer-specht.webp",
  "assets/die-eiche/abschnitt-7/sommer-stare.webp",
  "assets/die-eiche/abschnitt-7/sommer-tauben.webp",
  "assets/die-eiche/abschnitt-7/sonne.webp",
  "assets/die-eiche/abschnitt-7/specht.webp",
  "assets/die-eiche/abschnitt-7/tauben.webp",
  "assets/die-eiche/abschnitt-8/eiche-herbst.mp4",
  "assets/die-eiche/abschnitt-8/herbst-107f52e8ab.webp",
  "assets/die-eiche/abschnitt-8/herbst-2d64e94fec.webp",
  "assets/die-eiche/abschnitt-8/herbst-4aa2258b65.webp",
  "assets/die-eiche/abschnitt-8/herbst-84dfcb9161.webp",
  "assets/die-eiche/abschnitt-8/herbst-dd92cecb05.webp",
  "assets/die-eiche/abschnitt-8/herbstblaetter.mp4",
  "assets/die-eiche/abschnitt-8/wuerstchen-weiter-animation.webp",
  "assets/die-eiche/abschnitt-8/wuerstchen-weiter-frei.webm",
  "assets/die-eiche/abschnitt-8/wuerstchen-weiter-standbild.webp",
  "assets/die-eiche/abschnitt-8/wuerstchen-weiter.mp4",
  "assets/die-eiche/abschnitt-9/057d399b1fcb.webp",
  "assets/die-eiche/abschnitt-9/0884d04a615f.jpg",
  "assets/die-eiche/abschnitt-9/22896784a741.webp",
  "assets/die-eiche/abschnitt-9/2a0b3d6d239a.webp",
  "assets/die-eiche/abschnitt-9/3b70825b59fb.webp",
  "assets/die-eiche/abschnitt-9/431be3839788.jpg",
  "assets/die-eiche/abschnitt-9/433831511df2.webp",
  "assets/die-eiche/abschnitt-9/50f28dafe86c.webp",
  "assets/die-eiche/abschnitt-9/a0fe0417c773.webp",
  "assets/die-eiche/abschnitt-9/a3764200cf99.webp",
  "assets/die-eiche/abschnitt-9/b018b66b95a3.jpg",
  "assets/die-eiche/abschnitt-9/b797ac9366ec.webp",
  "assets/die-eiche/abschnitt-9/b9996062edcc.webp",
  "assets/die-eiche/abschnitt-9/baum_und_kraehe.mp4",
  "assets/die-eiche/abschnitt-9/c01d16f8ef66.webp",
  "assets/die-eiche/abschnitt-9/c5e30861d56d.webp",
  "assets/die-eiche/abschnitt-9/d3888da5cf29.jpg",
  "assets/die-eiche/abschnitt-9/da0fc246d0c6.jpg",
  "assets/die-eiche/abschnitt-9/dc9107880017.webp",
  "assets/die-eiche/abschnitt-9/eb0db0d4926c.webp",
  "assets/die-eiche/abschnitt-9/edff8c5fa023.jpg",
  "assets/die-eiche/abschnitt-9/frau_und_igel.mp4",
  "assets/die-eiche/abschnitt-9/gold_und_mueckenschwarm.mp4",
  "assets/die-eiche/abschnitt-9/herbststurm.mp4",
  "assets/die-eiche/abschnitt-9/nebel_und_kaefer.mp4",
  "assets/die-eiche/abschnitt-9/veraenderung-vorleseton.mp3",
  "assets/die-eiche/abschnitt-9/wind.mp4",
  "assets/die-eiche/abschnittsuebergang_wuerstchen_oeffnet_buch_mit_ton.mp4",
  "assets/die-eiche/buttons/Die_Eiche_Weiter_Knetanimation-1.mp4",
  "assets/die-eiche/die-eiche-sprachfassung.mp3",
  "assets/silvana-icon-192.png",
  "assets/silvana-icon-512.png",
  "assets/willkommen-pergament.webp",
  "assets/willkommen-wuerstchen-animiert.webp",
  "assets/willkommen-wuerstchen.webp",
  "die-eiche/",
  "die-eiche/abschnitt-1/",
  "die-eiche/abschnitt-10/",
  "die-eiche/abschnitt-10/abschnitt.css",
  "die-eiche/abschnitt-10/abschnitt.js",
  "die-eiche/abschnitt-2/",
  "die-eiche/abschnitt-3/",
  "die-eiche/abschnitt-4/",
  "die-eiche/abschnitt-4/abschnitt.css",
  "die-eiche/abschnitt-4/abschnitt.js",
  "die-eiche/abschnitt-5/",
  "die-eiche/abschnitt-5/abschnitt.css",
  "die-eiche/abschnitt-5/abschnitt.js",
  "die-eiche/abschnitt-6/",
  "die-eiche/abschnitt-6/abschnitt.css",
  "die-eiche/abschnitt-6/abschnitt.js",
  "die-eiche/abschnitt-7/",
  "die-eiche/abschnitt-7/kreuzwortraetsel.js",
  "die-eiche/abschnitt-7/sommer-geschichte.js",
  "die-eiche/abschnitt-7/sommer.css",
  "die-eiche/abschnitt-8/",
  "die-eiche/abschnitt-8/herbst.js",
  "die-eiche/abschnitt-9/",
  "die-eiche/abschnitt-9/abschnitt.css",
  "die-eiche/abschnitt-9/abschnitt.js",
  "die-eiche/aufgaben-feedback.js",
  "die-eiche/buch-weiter.css",
  "die-eiche/buch-weiter.js",
  "die-eiche/eiche-app.webmanifest",
  "die-eiche/filmsteuerung.css",
  "die-eiche/filmsteuerung.js",
  "die-eiche/info-quellen.js",
  "die-eiche/lesetreppen.js",
  "die-eiche/manifest.webmanifest",
  "die-eiche/offline-ready.js",
  "die-eiche/page-turn.css",
  "die-eiche/page-turn.js",
  "die-eiche/spielstand.js",
  "die-eiche/start.js",
  "die-eiche/vorlesen.css",
  "die-eiche/wiederholung.css",
  "manifest.webmanifest",
  "shared/app-info.css",
  "shared/app-info.js",
  "shared/eiche-narration.js",
  "shared/game-selection.css",
  "shared/geschichte-reset.js",
  "shared/geschichtenauswahl.js",
  "shared/installieren.js",
  "shared/parchment-actions.css",
  "shared/parchment-actions.js",
  "shared/progress.js",
  "shared/scene-10-menu.js",
  "shared/scene-menu.css",
  "shared/scene-menu.js",
  "shared/spielerauswahl.js",
  "shared/spielerprofile.js",
  "shared/story-speech.js",
  "shared/story-welcome.css",
  "vorschau-einfuehrung/assets/fonts/Andika-Bold.ttf",
  "vorschau-einfuehrung/assets/fonts/Andika-Regular.ttf"
];
const urls = files.map(file => new URL(file, root).href);
const known = new Set(urls);
const mediaPattern = /\.(mp4|webm|mp3|flac|m4a|wav)$/i;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(completeCacheName);
    if (!await cache.match(marker)) {
      // Limit parallel downloads; a failed batch never marks a partial set ready.
      const previous = await caches.has(previousCompleteCache) ? await caches.open(previousCompleteCache) : null;
      for (let index = 0; index < urls.length; index += 8) {
        const batch = urls.slice(index, index + 8);
        const missing = [];
        for (const url of batch) {
          if ((await cache.match(url))?.status !== 200) {
            const prior = previous && !changedFiles.has(url) ? await previous.match(url) : null;
            if (prior?.status === 200) await cache.put(url, prior);
            else missing.push(url);
          }
        }
        if (missing.length) await cache.addAll(missing.map(url => new Request(url, {cache:'reload'})));
      }
      await cache.put(marker, new Response('complete'));
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(prefix + 'complete-') && name !== completeCacheName)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

function canonicalUrl(url) {
  const clean = new URL(url.pathname, url.origin);
  if (clean.href.startsWith(scope)) clean.pathname = clean.pathname.replace(/\/index\.html$/, '/');
  return clean.href;
}

async function rangeResponse(response, range) {
  const blob = await response.blob();
  const total = blob.size;
  const headers = new Headers({'Accept-Ranges':'bytes','Content-Type':response.headers.get('Content-Type') || 'application/octet-stream'});
  const invalid = () => {
    headers.set('Content-Range','bytes */' + total);
    headers.set('Content-Length','0');
    return new Response(null,{status:416,headers});
  };
  const match = /^bytes=(\d*)-(\d*)$/i.exec(range.trim());
  if (!match || (!match[1] && !match[2]) || total === 0) return invalid();
  let start, end;
  if (!match[1]) {
    const count = Number(match[2]);
    if (!Number.isSafeInteger(count) || count <= 0) return invalid();
    start = Math.max(0,total-count); end = total-1;
  } else {
    start = Number(match[1]); end = match[2] ? Number(match[2]) : total-1;
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || start >= total || end < start) return invalid();
    end = Math.min(end,total-1);
  }
  const bytes = blob.slice(start,end+1);
  headers.set('Content-Range','bytes '+start+'-'+end+'/'+total);
  headers.set('Content-Length',String(bytes.size));
  return new Response(bytes,{status:206,headers});
}

async function serveMedia(request, canonical) {
  const cache = await caches.open(completeCacheName);
  let response = await cache.match(canonical);
  if (!response || response.status !== 200) {
    try {
      response = await fetch(canonical,{cache:'no-cache'});
      if (response.status !== 200) return fetch(request);
      try { await cache.put(canonical,response.clone()); } catch {}
    } catch { return Response.error(); }
  }
  const range = request.headers.get('Range');
  return range ? rangeResponse(response, range) : response;
}

self.addEventListener('message', event => {
  if (event.data === 'EICHE_ACTIVATE') { event.waitUntil(self.skipWaiting()); return; }
  if (event.data === 'EICHE_OFFLINE_VERSION') event.ports[0]?.postMessage(completeCacheName);
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.cache === 'no-store') return;
  const url = new URL(request.url);
  const canonical = canonicalUrl(url);
  const isChapterFile = url.href.startsWith(scope) && !url.searchParams.has('aktualisiert');
  // Clients of this worker also request images, fonts and scripts in sibling
  // directories; the old scope-only filter missed those requests entirely.
  if (!known.has(canonical) && !isChapterFile) return;
  if (known.has(canonical) && mediaPattern.test(url.pathname)) {
    event.respondWith(serveMedia(request,canonical));
    return;
  }
  if (request.headers.has('range')) return;
  event.respondWith((async () => {
    const cache = await caches.open(visitCacheName);
    try {
      const response = await fetch(request,{cache:'no-cache'});
      if (response.ok && response.status === 200) {
        try {
          if (known.has(canonical)) {
            const complete = await caches.open(completeCacheName);
            await complete.put(canonical,response.clone());
          } else await cache.put(request,response.clone());
        } catch {}
      }
      return response;
    } catch {
      return (known.has(canonical) && await caches.match(canonical,{cacheName:completeCacheName})) ||
        await cache.match(request) ||
        Response.error();
    }
  })());
});

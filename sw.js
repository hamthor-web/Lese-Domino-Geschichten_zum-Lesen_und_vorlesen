'use strict';

const scope = self.registration.scope;
const prefix = 'silvana:' + scope + ':';
const cacheName = prefix + 'v1';
// Separate versioned cache for the unchanged Silvana recordings. Bump this
// version if the recording files are replaced under the same URLs.
const narrationCacheName = prefix + 'audio-20261213-v1';
const narrationFiles = [
  ...Array.from({length: 14}, (_, index) => 'szene-' + (index + 1) + '.mp3'),
  'silvana.mp3'
];
const narrationUrls = narrationFiles.map(file =>
  new URL('silvana/endbearbeitung-20261213/' + file, scope).href);
const narrationSet = new Set(narrationUrls);

// The common start screen belongs to both stories. Keep the existing original
// video, still and Koshi recording in a separate versioned cache.
const introCacheName = prefix + 'intro-blick1-v1';
const introTypes = new Map([
  [new URL('assets/wuerstchen-liest.mp4', scope).href, 'video/mp4'],
  [new URL('assets/wuerstchen-sitzt.webp', scope).href, 'image/webp'],
  [new URL('assets/KoshiIntro.m4a', scope).href, 'audio/mp4']
]);

// Full current Silvana gameplay, excluding the previous narration editions,
// the Eiche media and the independently cached original intro/recordings.
// Bump the game-cache version when replacing a game media file.
const gameCacheName = prefix + 'game-20261218-v3';
const previousGameCache = prefix + 'game-20261217-v2';
const changedGameFiles = new Set(['szene-3/', 'szene-3/answers.js', 'silvana/', 'shared/silvana-offline-ready.js'].map(file => new URL(file,scope).href));
const gameMarker = new URL('__silvana_offline_ready__', scope).href;
const gameFiles = [
  "",
  "assets/button-glanz.webp",
  "assets/button-pergament.webp",
  "assets/kiste-marktplatz-oeffnet.gif",
  "assets/kiste-marktplatz.png",
  "assets/kiste-stoff-animation.gif",
  "assets/kiste-stoff.png",
  "assets/kiste-wege-animation.gif",
  "assets/kiste-wege.png",
  "assets/marktplatz-regen.png",
  "assets/marktplatz-sonne.png",
  "assets/rolle-oeffnet.gif",
  "assets/rolle-schliesst.gif",
  "assets/silvana-begruessung.mp4",
  "assets/silvana-begruessung.webp",
  "assets/silvana-icon-192.png",
  "assets/silvana-icon-512.png",
  "assets/spinnen-blau.png",
  "assets/spinnen-grau.png",
  "assets/weiter-einmalig.mp4",
  "assets/willkommen-knopf.webp",
  "assets/willkommen-pergament.webp",
  "assets/willkommen-wuerstchen-animiert.webp",
  "assets/willkommen-wuerstchen.webp",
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
  "shared/silvana-offline-ready.js",
  "shared/spielerauswahl.js",
  "shared/spielerprofile.js",
  "shared/story-speech.js",
  "shared/story-welcome.css",
  "silvana/",
  "silvana/start.js",
  "silvana/vorlesen.js",
  "szene-10/",
  "szene-10/assets/himmel.webp",
  "szene-10/assets/krone.webp",
  "szene-10/assets/wald.webp",
  "szene-10/assets/weiter-zu-szene-11.mp4",
  "szene-10/scene.css",
  "szene-10/scene.js",
  "szene-11/",
  "szene-11/assets/duenn.webp",
  "szene-11/assets/fliege.webp",
  "szene-11/assets/grau.webp",
  "szene-11/assets/netz.webp",
  "szene-11/assets/sonne.webp",
  "szene-11/assets/spinne-im-netz.webp",
  "szene-11/assets/spinne.webp",
  "szene-11/assets/tannennadel.webp",
  "szene-11/assets/tropfen-1.mp4",
  "szene-11/assets/tropfen-2.mp4",
  "szene-11/assets/tropfen-3.mp4",
  "szene-11/assets/tropfen-4.mp4",
  "szene-11/assets/tropfen-5.mp4",
  "szene-11/assets/tropfen-6.mp4",
  "szene-11/assets/tropfen.webp",
  "szene-11/assets/weiter-zu-szene-12.mp4",
  "szene-11/scene.css",
  "szene-11/scene.js",
  "szene-12/",
  "szene-12/assets/heimreise.webp",
  "szene-12/assets/kiste.webp",
  "szene-12/assets/weiter-zu-szene-13.mp4",
  "szene-12/scene.css",
  "szene-12/scene.js",
  "szene-13/",
  "szene-13/assets/koenigin-sprechblase.webp",
  "szene-13/assets/koenigin.webp",
  "szene-13/assets/pergament-button.webp",
  "szene-13/assets/sprechblase.webp",
  "szene-13/assets/weiter-zu-szene-14.mp4",
  "szene-13/assets/zu-hause.webp",
  "szene-13/scene.css",
  "szene-13/scene.js",
  "szene-14/",
  "szene-14/assets/ende-glitzernd.mp4",
  "szene-14/assets/lernsatz.webp",
  "szene-14/assets/puzzle-konturen.webp",
  "szene-14/assets/tautropfen.webp",
  "szene-14/assets/teil-1.webp",
  "szene-14/assets/teil-2.webp",
  "szene-14/assets/teil-3.webp",
  "szene-14/assets/teil-4.webp",
  "szene-14/assets/teil-5.webp",
  "szene-14/assets/teil-6.webp",
  "szene-14/assets/vorlesetext.json",
  "szene-14/scene.css",
  "szene-14/scene.js",
  "szene-2/",
  "szene-3/",
  "szene-3/answers.js",
  "szene-3/assets/wuerstchen-haekelt-weiter.mp4",
  "szene-3/content.json",
  "szene-3/scene.css",
  "szene-3/scene.js",
  "szene-4/",
  "szene-4/assets/haendler-faeden.webp",
  "szene-4/assets/haendler-netz.webp",
  "szene-4/assets/haendler-rest.webp",
  "szene-4/assets/wuerstchen-weiter.mp4",
  "szene-4/content.json",
  "szene-4/scene.css",
  "szene-4/scene.js",
  "szene-5/",
  "szene-5/assets/koenig-spinnweben.webp",
  "szene-5/assets/wuerstchen-kutsche-weiter.mp4",
  "szene-5/content.json",
  "szene-5/scene.css",
  "szene-5/scene.js",
  "szene-6/",
  "szene-6/assets/dorf.webp",
  "szene-6/assets/sprechblase.webp",
  "szene-6/assets/wuerstchen-weiter.mp4",
  "szene-6/content.json",
  "szene-6/scene.css",
  "szene-6/scene.js",
  "szene-7/",
  "szene-7/assets/wald-a.png",
  "szene-7/assets/wald-b.png",
  "szene-7/content.json",
  "szene-7/scene.css",
  "szene-7/scene.js",
  "szene-8/",
  "szene-8/assets/Wuerstchen_Animation.mp4",
  "szene-8/assets/koenig-enttaeuscht.png",
  "szene-8/assets/wuerstchen-uebergang.jpg",
  "szene-8/content.json",
  "szene-8/scene.css",
  "szene-8/scene.js",
  "szene-9/",
  "szene-9/assets/elin.webp",
  "szene-9/assets/weiter-zu-szene-10.mp4",
  "szene-9/scene.css",
  "szene-9/scene.js",
  "vorschau-einfuehrung/",
  "vorschau-einfuehrung/assets/button-parchment.svg",
  "vorschau-einfuehrung/assets/button-spiderweb.svg",
  "vorschau-einfuehrung/assets/fonts/Andika-Bold.ttf",
  "vorschau-einfuehrung/assets/fonts/Andika-Regular.ttf",
  "vorschau-einfuehrung/assets/silvana-illustration-bisher.svg",
  "vorschau-einfuehrung/assets/silvana-karte.png",
  "vorschau-einfuehrung/assets/spinnweben-button.png",
  "vorschau-einfuehrung/assets/weiter-boden-stampfen.mp4",
  "vorschau-einfuehrung/content.json",
  "vorschau-einfuehrung/game.js",
  "vorschau-einfuehrung/styles.css"
];
const gameUrls = gameFiles.map(file => new URL(file,scope).href);
const gameSet = new Set(gameUrls);
const gameMediaTypes = {'.mp4':'video/mp4','.webm':'video/webm','.mp3':'audio/mpeg','.m4a':'audio/mp4','.flac':'audio/flac','.wav':'audio/wav'};

async function ensureComplete(cacheName, urls, previousCache) {
  const cache = await caches.open(cacheName);
  const missing = [];
  for (const url of urls) {
    const cached = await cache.match(url);
    if (!cached || cached.status !== 200) {
      // Reuse verified complete files from the preceding installation; only
      // the changed scripts (and missing files) need a new download.
      const prior = previousCache && !changedGameFiles.has(url) ? await previousCache.match(url) : null;
      if (prior?.status === 200) await cache.put(url, prior);
      else missing.push(url);
    }
  }
  if (missing.length) {
    await cache.addAll(missing.map(url => new Request(url, {cache: 'reload'})));
  }
}

self.addEventListener('install', event => {
  // Existing narration is not downloaded twice. Activate only after the
  // original intro files and the narration files are cached in full.
  event.waitUntil((async () => {
    await ensureComplete(narrationCacheName, narrationUrls);
    await ensureComplete(introCacheName, introTypes.keys());
    // Limit concurrency, retaining successfully downloaded batches on retry.
    const previous = await caches.has(previousGameCache) ? await caches.open(previousGameCache) : null;
    for (let index = 0; index < gameUrls.length; index += 8) {
      await ensureComplete(gameCacheName, gameUrls.slice(index, index + 8), previous);
    }
    const gameCache = await caches.open(gameCacheName);
    await gameCache.put(gameMarker, new Response('complete'));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(prefix) && name !== cacheName && name !== narrationCacheName && name !== introCacheName && name !== gameCacheName)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

// Media players use byte ranges even for local playback. CacheStorage must
// hold complete responses and send a correctly sized 206 for each request.
async function mediaRange(response, range, contentType) {
  const blob = await response.blob();
  const total = blob.size;
  const headers = new Headers({'Accept-Ranges': 'bytes', 'Content-Type': contentType});
  const invalid = () => {
    headers.set('Content-Range', 'bytes */' + total);
    headers.set('Content-Length', '0');
    return new Response(null, {status: 416, headers});
  };
  const match = /^bytes=(\d*)-(\d*)$/i.exec(range.trim());
  if (!match || (!match[1] && !match[2]) || total === 0) return invalid();
  let start, end;
  if (!match[1]) {
    const count = Number(match[2]);
    if (!Number.isSafeInteger(count) || count <= 0) return invalid();
    start = Math.max(0, total - count);
    end = total - 1;
  } else {
    start = Number(match[1]);
    end = match[2] ? Number(match[2]) : total - 1;
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) ||
        start < 0 || start >= total || end < start) return invalid();
    end = Math.min(end, total - 1);
  }
  const bytes = blob.slice(start, end + 1);
  headers.set('Content-Range', 'bytes ' + start + '-' + end + '/' + total);
  headers.set('Content-Length', String(bytes.size));
  return new Response(bytes, {status: 206, headers});
}

async function serveMedia(request, url, mediaCacheName, contentType) {
  let cache, response;
  try {
    cache = await caches.open(mediaCacheName);
    response = await cache.match(url);
  } catch {
    // CacheStorage can be unavailable (for example during storage pressure).
  }
  if (!response || response.status !== 200) {
    // Never store partial ranges. Fetch the entire original if evicted.
    try {
      response = await fetch(url, {cache: 'no-cache'});
    } catch {
      return Response.error();
    }
    if (response.status !== 200) return fetch(request);
    if (cache) {
      try { await cache.put(url, response.clone()); } catch {}
    }
  }
  const range = request.headers.get('Range');
  if (range) return mediaRange(response, range, contentType);
  const headers = new Headers(response.headers);
  headers.set('Accept-Ranges', 'bytes');
  headers.set('Content-Type', contentType);
  return new Response(response.body, {status: 200, headers});
}

function canonicalUrl(url) {
  const clean = new URL(url.pathname,url.origin);
  clean.pathname = clean.pathname.replace(/\/index\.html$/, '/');
  return clean.href;
}
async function knownHead(request, canonical) {
  try {
    return await fetch(request);
  } catch {
    const cached = await caches.match(canonical,{cacheName:gameCacheName});
    return cached ? new Response(null,{status:200,headers:cached.headers}) : Response.error();
  }
}
self.addEventListener('message', event => {
  if (event.data === 'SILVANA_OFFLINE_VERSION') event.ports[0]?.postMessage(gameCacheName);
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (!request.url.startsWith(scope)) return;
  const canonical = canonicalUrl(url);
  const known = gameSet.has(canonical);

  // The three later scene transitions check an HTML page via HEAD/no-store.
  // Answer those checks from the complete copy if offline, not arbitrary HEADs.
  if (request.method === 'HEAD' && known && canonical.endsWith('/')) {
    event.respondWith(knownHead(request,canonical));
    return;
  }
  if (request.method !== 'GET') return;
  if (narrationSet.has(canonical)) {
    event.respondWith(serveMedia(request, canonical, narrationCacheName, 'audio/mpeg'));
    return;
  }
  if (introTypes.has(canonical)) {
    event.respondWith(serveMedia(request, canonical, introCacheName, introTypes.get(canonical)));
    return;
  }
  const extension = url.pathname.match(/\.[^.\/]+$/)?.[0].toLowerCase();
  if (known && gameMediaTypes[extension]) {
    event.respondWith(serveMedia(request,canonical,gameCacheName,gameMediaTypes[extension]));
    return;
  }
  // The scene-2 GIF replay uses ?play=Date.now() or ?retry=Date.now().
  // Serve the same original full GIF at every unique replay URL.
  if (known && extension === '.gif' && (url.searchParams.has('play') || url.searchParams.has('retry'))) {
    event.respondWith(serveMedia(request,canonical,gameCacheName,'image/gif'));
    return;
  }
  if (request.cache === 'no-store' ||
      request.headers.has('range') ||
      request.destination === 'video' || request.destination === 'audio') return;

  // Preserve the established visit cache and update semantics.
  const cacheUrl = new URL(url);
  if (request.mode === 'navigate') cacheUrl.searchParams.delete('aktualisiert');
  event.respondWith((async () => {
    try {
      const response = await fetch(request, {cache: 'no-cache'});
      if (response.ok && response.status === 200) {
        try {
          const cache = await caches.open(cacheName);
          await cache.put(cacheUrl, response.clone());
          // The complete set also tracks currently loaded non-video files;
          // known version-query URLs fall back to their canonical originals.
          if (known) {
            const gameCache = await caches.open(gameCacheName);
            await gameCache.put(canonical,response.clone());
          }
        } catch {
          // A full cache must not prevent loading the online response.
        }
      }
      return response;
    } catch {
      return (known && await caches.match(canonical,{cacheName:gameCacheName})) ||
        await caches.match(cacheUrl, {cacheName}) || Response.error();
    }
  })());
});

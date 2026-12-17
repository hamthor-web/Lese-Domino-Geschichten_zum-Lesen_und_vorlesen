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

async function ensureComplete(cacheName, urls) {
  const cache = await caches.open(cacheName);
  const missing = [];
  for (const url of urls) {
    const cached = await cache.match(url);
    if (!cached || cached.status !== 200) missing.push(url);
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
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(prefix) && name !== cacheName && name !== narrationCacheName && name !== introCacheName)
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

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return;
  // Handle only the explicitly listed media, including versioned intro URLs.
  const canonical = new URL(url.pathname, url.origin).href;
  if (narrationSet.has(canonical)) {
    event.respondWith(serveMedia(request, canonical, narrationCacheName, 'audio/mpeg'));
    return;
  }
  if (introTypes.has(canonical)) {
    event.respondWith(serveMedia(request, canonical, introCacheName, introTypes.get(canonical)));
    return;
  }
  if (request.cache === 'no-store' ||
      request.headers.has('range') ||
      request.destination === 'video' || request.destination === 'audio') return;

  // A refreshed start page also becomes the normal offline entry.
  const cacheUrl = new URL(url);
  if (request.mode === 'navigate') cacheUrl.searchParams.delete('aktualisiert');

  event.respondWith((async () => {
    try {
      const response = await fetch(request, {cache: 'no-cache'});
      if (response.ok && response.status === 200) {
        try {
          const cache = await caches.open(cacheName);
          await cache.put(cacheUrl, response.clone());
        } catch {
          // A full cache must not prevent loading the online response.
        }
      }
      return response;
    } catch {
      return await caches.match(cacheUrl, {cacheName}) || Response.error();
    }
  })());
});

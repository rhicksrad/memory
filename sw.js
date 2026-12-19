import { audioFile } from './js/voice-files.js';
import clips from './js/george-index.js?packed';
import { publicFiles, optionalFile } from './js/site-files.js';
const VERSION = 'kim-v46';
const checks = /* SHA256 */ {};
const FILES = ['./', ...publicFiles, 'js/george-index.js']
  .filter(path => !path.startsWith('assets/music/travels/'));
// Everything needed to open and play. A failure here keeps the old release.
const SHELL = FILES.filter(path => !optionalFile(path));
// Reading-room art and music. Fetched after activation; never blocks an install.
const LATER = FILES.filter(optionalFile);
async function cacheLater() {
  const cache = await caches.open(VERSION);
  for (let i = 0; i < LATER.length; i += 6) {
    await Promise.all(LATER.slice(i, i + 6).map(async (path) => {
      try {
        const url = new URL(path, self.registration.scope);
        if (await cache.match(url)) return;
        const response = await fetch(url);
        const html = /^text\/html\b/i.test(response.headers.get('Content-Type') || '');
        if (response.ok && !response.redirected && !html) await cache.put(url, response);
      } catch { /* Tried again when the room is opened. */ }
    }));
  }
}

// A transient error should retry only that file and leave the previous
// release in control if the new cache cannot be completed.
async function cacheAsset(cache, path) {
  for (let attempt = 0; ; attempt++) {
    try {
      const request = new Request(new URL(path, self.registration.scope), {
        cache: attempt || !path.startsWith('assets/') ? 'reload' : 'default',
      });
      // A Pages edge may still serve the last build with a 200 status.
      // Verify the HTML, modules and styles before switching to this cache.
      const expected = checks[path === './' ? 'index.html' : path];
      if (!expected) return await cache.add(request);
      const source = new URL(request.url);
      if (attempt) source.searchParams.set('revision', VERSION + '-' + attempt);
      const response = await fetch(source, { cache: 'reload' });
      if (!response.ok) throw Error('Failed to install ' + path);
      const bytes = await response.clone().arrayBuffer();
      const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
      if ([...hash].map(b => b.toString(16).padStart(2, '0')).join('') !== expected)
        throw Error('Release mismatch for ' + path);
      await cache.put(request, response);
      return;
    } catch (error) {
      if (attempt >= 3) throw error;
      await new Promise(resolve => setTimeout(resolve, 500 * 2 ** attempt));
    }
  }
}

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(VERSION)
      .then(async (c) => {
        const paths = [...new Set([...SHELL, ...Object.values(clips).map(audioFile)])];
        for (let i = 0; i < paths.length; i += 12) {
          await Promise.all(paths.slice(i, i + 12).map(path => cacheAsset(c, path)));
        }
      }), // Wait for open games to close before switching releases.
  );
});

// The page asks for this only when the player is on Home with no game open.
self.addEventListener('message', (e) => {
  if (e.data?.type === 'apply-update') self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k.startsWith('kim-') && k !== VERSION).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim())
      .then(() => cacheLater().catch(() => {})),
  );
});

self.addEventListener('fetch', (e) => {
  if (
    e.request.method !== 'GET' ||
    e.request.url.startsWith(self.registration.scope + 'assets/music/travels/') ||
    !e.request.url.startsWith(self.registration.scope) ||
    new URL(e.request.url).pathname.includes('/api/')
  )
    return;
  e.respondWith(
    caches.open(VERSION).then(async (cache) => {
      // Pages varies responses by Accept-Encoding. Media requests may
      // ask for identity encoding even though the installer fetched gzip.
      const audio = ['assets/george/', 'assets/music/'].some(path => e.request.url.startsWith(self.registration.scope + path));
      const cached = await cache.match(e.request, { ignoreSearch: true, ignoreVary: audio });
      // Install is the update boundary. Revalidating individual modules here
      // used to mix releases and download the app again on every visit.
      // Phones ask for film in byte ranges and some refuse a whole file in reply.
      const range = /^bytes=(\d+)-(\d*)$/.exec(e.request.headers?.get('range') || '');
      if (cached && range && /\.mp4$/.test(new URL(e.request.url).pathname)) {
        const all = await cached.blob();
        const from = Number(range[1]), to = Math.min(range[2] ? Number(range[2]) : all.size - 1, all.size - 1);
        if (from > to) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${all.size}` } });
        return new Response(all.slice(from, to + 1, 'video/mp4'), { status: 206, headers: {
          'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes', 'Content-Length': String(to - from + 1),
          'Content-Range': `bytes ${from}-${to}/${all.size}`,
        } });
      }
      if (cached) return cached;
      const response = await fetch(e.request);
      // Keep a reading room's art and music the first time it is opened online.
      const path = new URL(e.request.url).href.slice(self.registration.scope.length).split('?')[0];
      if (optionalFile(path) && response.status === 200 && !response.redirected &&
          !/^text\/html\b/i.test(response.headers.get('Content-Type') || ''))
        cache.put(e.request.url.split('?')[0], response.clone()).catch(() => {});
      return response;
    }),
  );
});

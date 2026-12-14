import { audioFile } from './js/voice-files.js';
import clips from './js/george-index.js?packed';
import { publicFiles } from './js/site-files.js';
const VERSION = 'kim-v41';
const checks = /* SHA256 */ {};
const SHELL = ['./', ...publicFiles, 'js/george-index.js']
  .filter(path => !path.startsWith('assets/music/travels/'));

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

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k.startsWith('kim-') && k !== VERSION).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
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
      return cached || fetch(e.request);
    }),
  );
});

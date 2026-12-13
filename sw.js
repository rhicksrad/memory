import { audioFile } from './js/voice-files.js';
import clips from './js/george-index.js?packed';
import { sample } from './js/chapters.js';
import { classicArtFiles } from './js/classic-art.js';
// Offline support: cache the app shell, serve it cache-first, and refresh
// the cache in the background so updates arrive on the next visit.
const VERSION = 'kim-v30';
const SHELL = [
  ...classicArtFiles,
  'assets/art/games/scenes.webp',
  'assets/art/games/puzzles.webp',
  'assets/art/games/letters.webp',
  ...sample.pictures.map((id) => 'assets/art/' + id + '.webp'),
  ...sample.art.map((id) => 'assets/art/scenes/' + id + '.webp'),
  './',
  'index.html',
  'js/book.js',
  'js/flip.js',
  'js/narration.js',
  'js/voice-files.js',
  'js/george-index.js',
  'js/puzzles.js',
  'js/word-clues.js',
  'js/classics.js',
  'js/classics-en.js',
  'js/en-cross.js',
  'js/en-groups.js',
  'js/parlour.js',
  'js/catalog.js',
  'js/everyday.js',
  ...Array.from({ length: 8 }, (_, i) => 'assets/art/everyday/' + (i + 1) + '.webp'),
  'js/entry.js',
  'js/chapters.js',
  'js/book-storage.js',
  'css/book.css',
  'css/english-boards.css',
  'about.html',
  'manifest.webmanifest',
  'css/styles.css',
  'css/about.css',
  'js/app.js',
  'js/ui.js',
  'js/icons.js',
  'js/art.js',
  'js/classic-art.js',
  'js/i18n.js',
  'js/vocab.js',
  'js/advanced.js',
  'js/difficulty.js',
  'js/screens/pairs.js',
  'js/store.js',
  'js/scheduler.js',
  'js/progress.js',
  'js/content.js',
  'js/screens/home.js',
  'js/screens/welcome.js',
  'js/screens/things.js',
  'js/screens/practice.js',
  'js/screens/words.js',
  'js/screens/places.js',
  'js/screens/speed.js',
  'js/screens/session.js',
  'js/screens/settings.js',
  'assets/fonts/atkinson-400.woff2',
  'assets/fonts/atkinson-700.woff2',
  'assets/fonts/fraunces-var.woff2',
  'assets/fonts/vazirmatn-400.woff2',
  'assets/fonts/vazirmatn-700.woff2',
  'assets/fonts/naskh-400.woff2',
  'assets/fonts/naskh-700.woff2',
  'assets/sounds/confirmation_001.ogg',
  'assets/sounds/select_001.ogg',
  'assets/sounds/open_001.ogg',
  'assets/sounds/switch_002.ogg',
  'assets/icons/icon.svg',
  'assets/icons/icon-192.png',
  'assets/icons/icon-512.png',
];

// A transient error should retry only that file and leave the previous
// release in control if the new cache cannot be completed.
async function cacheAsset(cache, path) {
  for (let attempt = 0; ; attempt++) {
    try {
      const request = new Request(new URL(path, self.registration.scope), {
        cache: attempt || !path.startsWith('assets/') ? 'reload' : 'default',
      });
      await cache.add(request);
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
      })
      .then(() => self.skipWaiting()),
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
    !e.request.url.startsWith(self.registration.scope) ||
    new URL(e.request.url).pathname.includes('/api/')
  )
    return;
  e.respondWith(
    caches.open(VERSION).then(async (cache) => {
      // Pages varies responses by Accept-Encoding. Media requests may
      // ask for identity encoding even though the installer fetched gzip.
      const audio = e.request.url.startsWith(self.registration.scope + 'assets/george/');
      const cached = await cache.match(e.request, { ignoreSearch: true, ignoreVary: audio });
      if (audio && cached) return cached;
      const network = fetch(e.request)
        .then((res) => {
          if (res.ok && res.status !== 206) cache.put(e.request, res.clone());
          return res;
        })
        .catch(() => cached);
      return cached || network;
    }),
  );
});

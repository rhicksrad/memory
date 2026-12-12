// The build embeds a content hash and paths. Activate only after a complete download.
const prefix = 'family-release-';
const release = prefix + '__VERSION__';
const assets = __FILES__;
self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(release)
      .then((cache) =>
        cache.addAll(
          assets.map((path) => new Request(new URL(path, self.registration.scope), { cache: 'reload' })),
        ),
      ),
  );
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k.startsWith(prefix) && k !== release).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  const path =
    e.request.mode === 'navigate' ? new URL('./index.html', self.registration.scope).href : e.request.url;
  e.respondWith(
    caches
      .open(release)
      .then(async (cache) => (await cache.match(path, { ignoreSearch: true })) || fetch(e.request)),
  );
});

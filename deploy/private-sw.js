// The build embeds a content hash and paths. Activate only after a complete download.
const prefix = 'family-release-';
const release = prefix + '__VERSION__';
// Pages redirects /index.html to /. A redirected response cannot fulfill
// a WebKit navigation through respondWith, even when its body is cached.
const assets = __FILES__.map((path) => (path === 'index.html' ? './' : path));
self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(release)
      .then(async (cache) => {
        for (let i = 0; i < assets.length; i += 32) {
          await cache.addAll(assets.slice(i, i + 32).map(
            path => new Request(new URL(path, self.registration.scope), {cache: 'reload'}),
          ));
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
        Promise.all(keys.filter((k) => k.startsWith(prefix) && k !== release).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  const path = e.request.mode === 'navigate' ? new URL('./', self.registration.scope).href : e.request.url;
  e.respondWith(
    caches
      .open(release)
      .then(async (cache) => (await cache.match(path, { ignoreSearch: true, ignoreVary: path.includes('/assets/george/') })) || fetch(e.request)),
  );
});

// Safari requires an immediately visible notification. Keep the lock screen
// independent of both the payload and the contents of the encrypted book.
self.addEventListener('push', (event) => {
  event.waitUntil(
    self.registration.showNotification('یادآوری · برای باز کردن بزنید', {
      body: 'Reminder · Tap to open the app',
      tag: 'reminder',
      renotify: true,
    }),
  );
});

async function openReminder() {
  const home = new URL('./', self.registration.scope);
  const windows = await self.clients
    .matchAll({ type: 'window', includeUncontrolled: true })
    .catch(() => []);
  for (const client of windows) {
    try {
      const url = new URL(client.url);
      if (url.origin !== home.origin || client.frameType === 'nested') continue;
      if (url.pathname !== home.pathname && url.pathname !== home.pathname + 'index.html') continue;
      await client.focus();
      client.postMessage({ type: 'open-reminder' });
      return;
    } catch {
      // A window can close or become unavailable while the phone wakes up.
    }
  }
  await self.clients.openWindow(new URL('?reminder=1', home).href);
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(openReminder());
});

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
      .then((cache) =>
        cache.addAll(
          assets.map((path) => new Request(new URL(path, self.registration.scope), { cache: 'reload' })),
        ),
      )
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
      .then(async (cache) => (await cache.match(path, { ignoreSearch: true })) || fetch(e.request)),
  );
});

// Safari requires an immediately visible notification. Keep the lock screen
// independent of both the payload and the contents of the encrypted book.
self.addEventListener('push', (event) => {
  event.waitUntil(
    self.registration.showNotification('یادآوری شما آماده است', {
      body: 'Your reminder is ready',
      tag: 'reminder',
      data: Date.now(),
      renotify: true,
    }),
  );
});

async function openReminder(receivedAt) {
  const recent = Number.isSafeInteger(receivedAt) && receivedAt > 0 && receivedAt <= Date.now();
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
      client.postMessage(recent ? { type: 'open-reminder', receivedAt } : { type: 'open-reminder' });
      return;
    } catch {
      // A window can close or become unavailable while the phone wakes up.
    }
  }
  const url = new URL('?reminder=1', home);
  // Keep the local notification time out of HTTP requests.
  if (recent) url.hash = 'bell=' + receivedAt;
  await self.clients.openWindow(url.href);
}

self.addEventListener('notificationclick', (event) => {
  const { data } = event.notification;
  event.notification.close();
  event.waitUntil(openReminder(data));
});

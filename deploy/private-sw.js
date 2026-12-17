// The build embeds a content hash and paths. Activate only after a complete download.
const prefix = 'family-release-';
const release = prefix + '__VERSION__';
// Pages redirects /index.html to /. A redirected response cannot fulfill
// a WebKit navigation through respondWith, even when its body is cached.
const files = __FILES__.map((path) => (path === 'index.html' ? './' : path))
  .filter(path => !path.startsWith('assets/music/travels/'));
// Keep in step with optionalFile in js/site-files.js. The reading rooms' art
// and music never block an install: they follow once the release is active.
const optional = (path) => /^assets\/(?:audio\/|art\/(?:hafez|avalon|khayyam|rumi|tarot|iching|fx)\/)/.test(path);
const assets = files.filter((path) => !optional(path));
const later = files.filter(optional);
const upgrades = '__REMINDER_UPGRADES__'.split(',').filter(Boolean);
const bellOrigin = '__BELL_ORIGIN__';
const hasBell = bellOrigin.startsWith('https://');
const announcedCache = 'family-announced';
// Never mix two versions of the app, even when a CDN returns stale JS
// with the correct content type. Copy only verified bytes into this release.
const digests = /* SHA256 */ {};
async function matches(response,expected) {
  if (!response || response.status!==200 || response.redirected) return false;
  if (!expected) return true;
  const bytes = await response.clone().arrayBuffer();
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
  return [...hash].map(b=>b.toString(16).padStart(2,'0')).join('')===expected;
}
// During a Pages rollout, an edge on the previous build can return the
// old HTML landing page with a 200 for a new asset. Never activate it.
async function installFile(cache, path) {
  const url = new URL(path, self.registration.scope);
  const expected = digests[path];
  // Always fetch the root with its current security headers.
  if (expected && self.registration.active && path!=='./') {
    try {
      const prior = await caches.match(url,{ignoreVary:true});
      if (await matches(prior,expected)) {
        await cache.put(url,prior);
        return;
      }
    } catch { /* Read failures or missing entries fall through to the network. */ }
  }
  for (let attempt = 0; ; attempt++) {
    try {
      const source = new URL(url);
      if (attempt) source.searchParams.set('revision', release + '-' + attempt);
      const response = await fetch(source, {cache:'reload'});
      const html = /^text\/html\b/i.test(response.headers.get('Content-Type') || '');
      if ((path !== './' && html) || !await matches(response,expected)) throw Error('Incomplete release file ' + path);
      await cache.put(url, response);
      return;
    } catch (error) {
      if (attempt >= 3) throw error;
      await new Promise(resolve => setTimeout(resolve, 750 * 2 ** attempt));
    }
  }
}
self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(release)
      .then(async (cache) => {
        for (let i = 0; i < assets.length; i += 6) {
          await Promise.all(assets.slice(i, i + 6).map(path => installFile(cache, path)));
        }
      })
      .then(() => {
        // Routine upgrades wait for open games to close. Only the explicit
        // one-time reminder migration can request an immediate switch.
        if (!self.registration.active || upgrades.length) return self.skipWaiting();
      }),
  );
});
// The old shell has no controllerchange handler. A dedicated release can
// name exact predecessors for one refresh on an already subscribed phone.
// Never restart a pairing link, notification launch, frame or background tab.
async function refreshSubscribedWindow(previous) {
  if (!previous.some((name) => upgrades.includes(name.slice(prefix.length)))) return;
  if (!(await self.registration.pushManager?.getSubscription())) return;
  const windows = await self.clients.matchAll({ type: 'window' });
  if (windows.length !== 1) return;
  const [app] = windows;
  if (app.frameType !== 'top-level' || app.visibilityState !== 'visible' ||
      app.url !== self.registration.scope) return;
  // Do not block activation on a navigation the new worker must itself serve.
  app.navigate(self.registration.scope).catch(() => {});
}

async function wasAnnounced(id) {
  if (typeof caches?.open !== 'function') return false;
  try {
    const cache = await caches.open(announcedCache);
    return !!(await cache.match(new URL('./__announced/' + encodeURIComponent(id), self.registration.scope)));
  } catch {
    return false;
  }
}

async function markAnnounced(id) {
  if (typeof caches?.open !== 'function') return;
  try {
    const cache = await caches.open(announcedCache);
    const url = new URL('./__announced/' + encodeURIComponent(id), self.registration.scope);
    const marker = typeof Response === 'function' ? new Response('1', { headers: { 'Content-Type': 'text/plain' } }) : { ok: true };
    await cache.put(url, marker);
  } catch {
    // Non-fatal if cache storage is unavailable.
  }
}

async function announceRelease(previous) {
  if (!previous.length || !hasBell || typeof caches?.open !== 'function') return;
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  try {
    const cache = await caches.open(release);
    const res = await cache.match(new URL('./new-games.json', self.registration.scope));
    if (!res) return;
    const item = await res.json();
    if (!item?.id || !item?.title || !item?.body) return;
    if (await wasAnnounced(item.id)) return;
    await markAnnounced(item.id);
    await self.registration.showNotification(item.title, {
      body: item.body,
      tag: 'new-games',
      renotify: true,
      data: { kind: 'new-games', id: item.id },
    });
  } catch {
    // Never block activation on release announcement errors.
  }
}

// Verified bytes only, from the previous release when unchanged and from the
// network otherwise. One missing painting must not disturb anything else.
async function keepLater(networked) {
  const cache = await caches.open(release);
  for (let i = 0; i < later.length; i += 6) {
    await Promise.all(later.slice(i, i + 6).map(async (path) => {
      try {
        const url = new URL(path, self.registration.scope);
        if (await cache.match(url)) return;
        const prior = digests[path] && await caches.match(url, { ignoreVary: true });
        if (prior && await matches(prior, digests[path])) return await cache.put(url, prior);
        if (!networked) return;
        const response = await fetch(url);
        const html = /^text\/html\b/i.test(response.headers.get('Content-Type') || '');
        if (!html && await matches(response, digests[path])) await cache.put(url, response);
      } catch { /* Tried again when the room is opened. */ }
    }));
  }
}
async function activate() {
  const previous = (await caches.keys()).filter((k) => k.startsWith(prefix) && k !== release);
  // Carry unchanged art across before the old release is removed.
  await keepLater(false).catch(() => {});
  await Promise.all(previous.map((k) => caches.delete(k)));
  await self.clients.claim();
  await refreshSubscribedWindow(previous).catch(() => {});
  await announceRelease(previous).catch(() => {});
  await keepLater(true).catch(() => {});
}
self.addEventListener('activate', (e) => e.waitUntil(activate()));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  if (e.request.url.startsWith(self.registration.scope + 'assets/music/travels/')) return;
  const path = e.request.mode === 'navigate' ? new URL('./', self.registration.scope).href : e.request.url;
  e.respondWith(
    caches
      .open(release)
      .then(async (cache) => {
        const cached = await cache.match(path, { ignoreSearch: true, ignoreVary: path.includes('/assets/george/') || path.includes('/assets/music/') });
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
        // Keep a reading room's art the first time it is opened online, once verified.
        const name = path.slice(self.registration.scope.length).split('?')[0];
        if (optional(name) && digests[name]) {
          const copy = response.clone();
          matches(copy, digests[name]).then((good) => good && cache.put(path.split('?')[0], copy)).catch(() => {});
        }
        return response;
      }),
  );
});

// Safari requires an immediately visible notification. Keep the lock screen
// independent of both the payload and the contents of the encrypted book.
function showReminder() {
  return self.registration.showNotification('یادآوری · برای باز کردن بزنید', {
    body: 'Reminder · Tap to open the app',
    tag: 'reminder',
    renotify: true,
  });
}

async function readAnnouncement() {
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = typeof setTimeout === 'function' ? setTimeout(() => controller?.abort(), 2000) : null;
  try {
    const res = await fetch(bellOrigin + '/announcement', {
      cache: 'no-store',
      signal: controller?.signal,
    });
    if (!res?.ok) throw Error('unavailable');
    const item = await res.json();
    return item?.active === true &&
      typeof item.id === 'string' &&
      typeof item.title === 'string' &&
      typeof item.body === 'string'
      ? item
      : null;
  } finally {
    if (timer !== null && typeof clearTimeout === 'function') clearTimeout(timer);
  }
}

// Ask twice before giving up, so a brief network slip on waking does not
// turn a game announcement into a pill reminder.
async function fetchAnnouncement() {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return await readAnnouncement();
    } catch {
      // Offline or timeout. The generic bilingual reminder is the fallback.
    }
  }
  return null;
}

// A push has no payload. The server is the only judge of what it meant: it
// withdraws an announcement before every scheduled reminder and refuses to
// announce near one. So while an announcement is active, this push is about
// games, never medication, however many times it arrives.
async function handlePush() {
  const item = await fetchAnnouncement();
  if (!item) return showReminder();
  const repeat = await wasAnnounced(item.id);
  if (!repeat) await markAnnounced(item.id);
  return self.registration.showNotification(item.title, {
    body: item.body,
    tag: 'new-games',
    renotify: !repeat,
    data: { kind: 'new-games', id: item.id },
  });
}

self.addEventListener('push', (event) => {
  if (!hasBell || typeof fetch !== 'function') {
    event.waitUntil(showReminder());
    return;
  }
  event.waitUntil(handlePush());
});

async function openTarget(kind) {
  const home = new URL('./', self.registration.scope);
  const messageType = kind === 'new-games' ? 'open-new-games' : 'open-reminder';
  const queryParam = kind === 'new-games' ? '?newgames=1' : '?reminder=1';
  const windows = await self.clients
    .matchAll({ type: 'window', includeUncontrolled: true })
    .catch(() => []);
  for (const client of windows) {
    try {
      const url = new URL(client.url);
      if (url.origin !== home.origin || client.frameType === 'nested') continue;
      if (url.pathname !== home.pathname && url.pathname !== home.pathname + 'index.html') continue;
      await client.focus();
      client.postMessage({ type: messageType });
      return;
    } catch {
      // A window can close or become unavailable while the phone wakes up.
    }
  }
  await self.clients.openWindow(new URL(queryParam, home).href);
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const kind =
    event.notification?.tag === 'new-games' || event.notification?.data?.kind === 'new-games'
      ? 'new-games'
      : 'reminder';
  event.waitUntil(openTarget(kind));
});

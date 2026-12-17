import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const scope = 'https://example.test/book/';
const source = readFileSync(new URL('../deploy/private-sw.js', import.meta.url), 'utf8')
  .replace('__VERSION__', 'test')
  .replace('__FILES__', '["index.html"]');

function worker(windows = []) {
  const calls = [];
  const handlers = {};
  const self = {
    addEventListener(type, handler) {
      handlers[type] = handler;
    },
    registration: {
      scope,
      async showNotification(title, options) {
        calls.push(['show', title, JSON.parse(JSON.stringify(options))]);
      },
    },
    clients: {
      async matchAll(options) {
        calls.push(['windows', { ...options }]);
        return windows;
      },
      async openWindow(url) {
        calls.push(['open', url]);
      },
    },
  };
  const caches = {
    async open() {
      return {
        async match(path) {
          calls.push(['cache', path]);
          return 'shell';
        },
      };
    },
  };
  runInNewContext(source, { self, caches, URL });
  const click = () => {
    let task;
    handlers.notificationclick({
      notification: {
        data: { url: 'https://elsewhere.test/' },
        close() {
          calls.push(['close']);
        },
      },
      waitUntil(promise) {
        task = promise;
      },
    });
    assert.ok(task);
    return task;
  };
  return { handlers, calls, click };
}

test('push shows a generic bilingual reminder immediately, even offline and without a payload', async () => {
  const { handlers, calls } = worker();
  for (const data of [
    null,
    {
      text() {
        throw Error('Push data must not appear on the lock screen');
      },
    },
  ]) {
    let task;
    handlers.push({
      data,
      waitUntil(promise) {
        task = promise;
      },
    });
    assert.ok(task);
    assert.deepEqual(calls.shift(), [
      'show',
      'یادآوری · برای باز کردن بزنید',
      {
        body: 'Reminder · Tap to open the app',
        tag: 'reminder',
        renotify: true,
      },
    ]);
    await task;
  }
  assert.equal(calls.length, 0);
});

test('a tap opens the reminder screen in the current app, never records a dose or follows payload URLs', async () => {
  const { calls, click } = worker([
    {
      url: scope + '?open#pair=example',
      async focus() {
        calls.push(['focus']);
      },
      postMessage(message) {
        calls.push(['message', { ...message }]);
      },
    },
  ]);
  await click();
  assert.deepEqual(calls, [
    ['close'],
    ['windows', { type: 'window', includeUncontrolled: true }],
    ['focus'],
    ['message', { type: 'open-reminder' }],
  ]);
});

test('only the app receives the reminder, even with other tabs, frames or a stale iOS window', async () => {
  const available = {
    async focus() {
      calls.push(['unexpected']);
    },
    postMessage() {
      calls.push(['unexpected']);
    },
  };
  const { calls, click } = worker([
    { ...available, url: 'https://other.test/book/' },
    { ...available, url: scope + 'admin' },
    { ...available, url: scope, frameType: 'nested' },
    {
      ...available,
      url: scope,
      async focus() {
        throw Error('Window closed');
      },
    },
    {
      url: scope + 'index.html',
      async focus() {
        calls.push(['focus']);
      },
      postMessage(m) {
        calls.push(['message', m.type]);
      },
    },
  ]);
  await click();
  assert.deepEqual(calls.slice(2), [['focus'], ['message', 'open-reminder']]);
});

test('cold launch carries only an open intent and still loads the cached shell offline', async () => {
  const { handlers, calls, click } = worker();
  await click();
  const url = scope + '?reminder=1';
  assert.deepEqual(calls.at(-1), ['open', url]);
  let response;
  handlers.fetch({
    request: { url, method: 'GET', mode: 'navigate' },
    respondWith(promise) {
      response = promise;
    },
  });
  assert.equal(await response, 'shell');
  assert.deepEqual(calls.at(-1), ['cache', scope]);
  handlers.fetch({
    request: { url: scope + 'api/save', method: 'POST' },
    respondWith() {
      assert.fail('cached a subscription');
    },
  });
});

const previous = '0123456789abcdef';
const older = 'fedcba9876543210';
const currentCache = 'family-release-test';

// Keep cache state between activations. A removed release cannot trigger another reload.
function upgrade({
  versions = [previous],
  allow = [older, previous],
  windows = [{}],
  subscribed = true,
  failure,
} = {}) {
  const calls = [];
  const keys = new Set(['unrelated', currentCache, ...versions.map((v) => 'family-release-' + v)]);
  const caches = {
    async keys() { return [...keys]; },
    async delete(name) { return keys.delete(name); },
  };
  const step = (name, result) => async () => {
    calls.push(name);
    if (name === failure) throw Error(name);
    return result;
  };
  const clients = windows.map((options) => ({
    url: scope,
    type: 'window',
    frameType: 'top-level',
    visibilityState: 'visible',
    ...options,
    async navigate(target) {
      calls.push('navigate ' + target);
      if (failure === 'navigate') throw Error('Tab closed');
      if (failure === 'pending') return new Promise(() => {});
    },
  }));
  let activate;
  const self = {
    addEventListener(type, handler) {
      if (type === 'activate') activate = handler;
    },
    registration: {
      scope,
      pushManager: subscribed === null ? undefined : {
        getSubscription: step('subscription', subscribed ? { endpoint: 'https://push.invalid/example' } : null),
        subscribe: step('prompt'),
      },
      showNotification: step('show'),
    },
    clients: { claim: step('claim'), matchAll: step('windows', clients), openWindow: step('open') },
  };
  runInNewContext(source.replace('__REMINDER_UPGRADES__', allow.join(',')), {
    self, caches, URL, Notification: { requestPermission: step('prompt') }, fetch: step('fetch'),
  });
  return async () => {
    calls.length = 0;
    const tasks = [];
    activate({ waitUntil: (task) => tasks.push(task) });
    assert(tasks.length);
    await Promise.all(tasks);
    assert.deepEqual([...keys], ['unrelated', currentCache]);
    assert.equal(calls[0], 'claim');
    assert(!calls.some((name) => ['prompt', 'show', 'open', 'fetch'].includes(name)));
    return calls.filter((name) => name.startsWith('navigate '));
  };
}

test('a known release refreshes a single visible subscribed app once, after claiming clients', async () => {
  for (const versions of [[previous], [older], [previous, older]]) {
    const activate = upgrade({ versions });
    assert.deepEqual(await activate(), ['navigate ' + scope]);
    assert.deepEqual(await activate(), []);
  }
});

test('fresh installs, other releases and phones without a subscription never navigate', async () => {
  for (const options of [
    { versions: [] },
    { versions: ['0123456789abcdee'] },
    { allow: [] },
    { subscribed: false },
    { subscribed: null },
  ]) assert.deepEqual(await upgrade(options)(), []);
});

test('activation leaves multiple windows, hidden apps, frames and non-root URLs alone', async () => {
  for (const windows of [
    [], [{}, {}],
    [{ visibilityState: 'hidden' }],
    [{ frameType: 'nested' }],
    [{ frameType: 'auxiliary' }],
    [{ url: scope + 'index.html' }],
    [{ url: scope + 'other' }],
    [{ url: scope + '?reminder=1' }],
    [{ url: scope + '#pair=example' }],
    [{ url: 'https://elsewhere.test/book/' }],
  ]) assert.deepEqual(await upgrade({ windows })(), [], JSON.stringify(windows));
});

test('a failed subscription lookup, client lookup or navigation cannot reject cache activation', async () => {
  for (const failure of ['subscription', 'windows', 'navigate']) {
    const activate = upgrade({ failure });
    assert.deepEqual(await activate(), failure === 'navigate' ? ['navigate ' + scope] : []);
    assert.deepEqual(await activate(), []);
  }
});

test('activation finishes even when navigation waits for the new worker', { timeout: 1500 }, async () => {
  const activate = upgrade({ failure: 'pending' });
  assert.deepEqual(await activate(), ['navigate ' + scope]);
});

function simulateInstall(staleRequests, updating = false) {
  const saved = new Map(), requests = [];
  let install, active = false;
  runInNewContext(source.replace('__REMINDER_UPGRADES__','')
    .replace('["index.html"]','["index.html","js/game.js","assets/music/travels/test.mp3"]'), {
    URL, setTimeout:resolve=>resolve(),
    self: {
      registration:{scope,active:updating},
      addEventListener(type,fn){if(type==='install')install=fn;},
      skipWaiting(){active=true;},
    },
    fetch:async url=>{
      const home=url.pathname==='/book/';
      if(!home)requests.push(url.href);
      return home || requests.length<=staleRequests ? new Response('old home',{headers:{'Content-Type':'text/html; charset=utf-8'}}) :
        new Response('actual game',{headers:{'Content-Type':'text/javascript'}});
    },
    caches:{async open(){return {async put(url,res){saved.set(url.href,await res.text());}};}},
  });
  let done;
  install({waitUntil(task){done=task;}});
  return {done,requests,saved,active:()=>active};
}

test('An edge returning the home page for game code is retried before activation',async()=>{
  const run=simulateInstall(1);
  await run.done;
  assert.equal(run.requests.length,2);
  assert.ok(run.requests[1].includes('revision='));
  assert.equal(run.saved.get(scope+'js/game.js'),'actual game');
  assert.equal(run.saved.get(scope),'old home');
  assert.equal(run.active(),true);
});

test('Persistent HTML fallbacks leave the working offline release active',async()=>{
  const run=simulateInstall(Infinity);
  await assert.rejects(run.done,/Incomplete release file/);
  assert.equal(run.requests.length,4);
  assert.equal(run.saved.has(scope+'js/game.js'),false);
  assert.equal(run.active(),false);
});

test('routine updates wait for open games and leave optional music on demand',async()=>{
  const run=simulateInstall(0,true);
  await run.done;
  assert.deepEqual(run.requests,[scope+'js/game.js']);
  assert.equal(run.active(),false);
});

test('bell-enabled push shows game announcements while the server holds one and reminders otherwise', async () => {
  const calls = [];
  const handlers = {};
  const stores = new Map();
  let announcement = {
    active: true,
    id: '2026-12-16-11-games',
    title: 'بازی‌های تازه آماده است ✦',
    body: '11 new games are waiting in Keep in Mind',
  };
  let failures = 0;
  const bell = 'https://bell.example';
  const self = {
    addEventListener(type, fn) {
      handlers[type] = fn;
    },
    registration: {
      scope,
      async showNotification(title, options) {
        calls.push(['show', title, JSON.parse(JSON.stringify(options))]);
      },
    },
    clients: {
      async matchAll() {
        return [];
      },
      async openWindow(url) {
        calls.push(['open', url]);
      },
    },
  };
  const caches = {
    async open(name) {
      if (!stores.has(name)) stores.set(name, new Map());
      const map = stores.get(name);
      return {
        async match(url) {
          return map.get(String(url));
        },
        async put(url, res) {
          map.set(String(url), res);
        },
      };
    },
  };
  runInNewContext(source.replace('__BELL_ORIGIN__', bell), {
    self,
    caches,
    URL,
    Response,
    AbortController,
    setTimeout,
    clearTimeout,
    fetch: async (url) => {
      calls.push(['fetch', url]);
      if (failures-- > 0) throw Error('offline');
      return new Response(JSON.stringify(announcement), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    },
  });

  const firePush = async () => {
    let task;
    handlers.push({ waitUntil(p) { task = p; } });
    await task;
  };

  // First push announces new games
  await firePush();
  assert.deepEqual(calls.at(-1), [
    'show',
    'بازی‌های تازه آماده است ✦',
    {
      body: '11 new games are waiting in Keep in Mind',
      tag: 'new-games',
      renotify: true,
      data: { kind: 'new-games', id: '2026-12-16-11-games' },
    },
  ]);

  // A repeated announcement push stays a quiet game notice. It must never
  // surface as a medication reminder at an unscheduled time.
  await firePush();
  assert.equal(calls.at(-1)[1], 'بازی‌های تازه آماده است ✦');
  assert.deepEqual([calls.at(-1)[2].tag, calls.at(-1)[2].renotify], ['new-games', false]);
  assert.equal(calls.filter((c) => c[0] === 'show' && c[2].tag === 'reminder').length, 0);

  // Once the server withdraws the announcement, a push is a reminder again.
  announcement = { active: false };
  await firePush();
  assert.equal(calls.at(-1)[2].tag, 'reminder');

  // One failed lookup is retried before deciding.
  announcement = { active: true, id: 'rel-2', title: 'More', body: 'Games' };
  failures = 1;
  await firePush();
  assert.deepEqual([calls.at(-1)[1], calls.at(-1)[2].renotify], ['More', true]);

  // With the server unreachable, the reminder remains the fallback.
  failures = Infinity;
  await firePush();
  assert.equal(calls.at(-1)[1], 'یادآوری · برای باز کردن بزنید');
  assert.equal(calls.at(-1)[2].tag, 'reminder');

  // Clicking new-games notification cold-launches ?newgames=1 (never follows data.url)
  let clickTask;
  handlers.notificationclick({
    notification: {
      tag: 'new-games',
      data: { kind: 'new-games', url: 'https://evil.invalid/' },
      close() { calls.push(['close']); },
    },
    waitUntil(p) { clickTask = p; },
  });
  await clickTask;
  assert.deepEqual(calls.at(-1), ['open', scope + '?newgames=1']);
});

test('new-games notification click messages an already open window', async () => {
  const { handlers, calls } = worker([
    {
      url: scope,
      async focus() { calls.push(['focus']); },
      postMessage(m) { calls.push(['message', { ...m }]); },
    },
  ]);
  let task;
  handlers.notificationclick({
    notification: {
      tag: 'new-games',
      data: { kind: 'new-games' },
      close() { calls.push(['close']); },
    },
    waitUntil(p) { task = p; },
  });
  await task;
  assert.deepEqual(calls, [
    ['close'],
    ['windows', { type: 'window', includeUncontrolled: true }],
    ['focus'],
    ['message', { type: 'open-new-games' }],
  ]);
});

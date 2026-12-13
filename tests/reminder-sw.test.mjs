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
        calls.push(['show', title, { ...options }]);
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
  const click = (data = { url: 'https://elsewhere.test/' }) => {
    let task;
    handlers.notificationclick({
      notification: {
        data,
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
    assert.ok(Number.isSafeInteger(calls[0][2].data));
    const stamp = calls[0][2].data;
    assert.deepEqual(calls.shift(), [
      'show',
      'یادآوری شما آماده است',
      {
        body: 'Your reminder is ready',
        tag: 'reminder',
        data: stamp,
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

test('the local alert time stays in memory or in a fragment, including offline launches', async () => {
  const stamp = Date.parse('2025-07-01T16:00:01Z');
  const cold = worker();
  await cold.click(stamp);
  assert.deepEqual(cold.calls.at(-1), ['open', scope + '?reminder=1#bell=' + stamp]);
  const warm = worker([
    {
      url: scope,
      focus: async () => {},
      postMessage: (msg) => assert.deepEqual({ ...msg }, { type: 'open-reminder', receivedAt: stamp }),
    },
  ]);
  await warm.click(stamp);
  assert.equal(warm.calls.length, 2);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reminderClient } from '../deploy/reminder-client.js';

const config = { origin: 'https://service.example', capability: 'example' };
const endpoint = 'https://web.push.apple.com/example';
const key = Uint8Array.from({ length: 65 }, (_, idx) => (idx === 0 ? 4 : idx + 160));

function setup(t) {
  const calls = [];
  const saved = new Map();
  const state = { times: [], endpoint: null, sub: null, prompts: 0 };
  const pushManager = {
    async subscribe(options) {
      state.prompts++;
      state.options = options;
      Notification.permission = 'granted';
      return (state.sub = {
        endpoint,
        async unsubscribe() {
          state.sub = null;
          return true;
        },
      });
    },
    async getSubscription() {
      return state.sub;
    },
  };
  const browser = {
    navigator: {
      standalone: true,
      userAgent: 'iPhone',
      onLine: true,
      serviceWorker: { ready: Promise.resolve({ pushManager }) },
    },
    isSecureContext: true,
    localStorage: { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v) },
    Notification: { permission: 'default' },
    async fetch(url, init) {
      const path = new URL(url).pathname;
      const data = JSON.parse(init.body);
      calls.push({ url, path, init, data });
      if (state.down) throw Error('network');
      if (state.reject === path)
        return Response.json({ error: 'unavailable' }, { status: state.code || 503 });
      if (path === '/config') return Response.json({ key: Buffer.from(key).toString('base64url') });
      if (path === '/status')
        return Response.json({ times: state.times, current: data.endpoint === state.endpoint });
      if (path === '/save') {
        state.times = data.times;
        state.endpoint = data.endpoint;
      }
      if (path === '/remove') state.times = [];
      return Response.json({ ok: true });
    },
  };
  for (const [prop, value] of Object.entries(browser)) {
    const old = Object.getOwnPropertyDescriptor(globalThis, prop);
    Object.defineProperty(globalThis, prop, { configurable: true, value });
    t.after(() => (old ? Object.defineProperty(globalThis, prop, old) : delete globalThis[prop]));
  }
  return { client: reminderClient(config), state, calls, pushManager, saved };
}

test('preparation is silent, a tap immediately requests a visible test, and confirmation schedules this device only', async (t) => {
  const { client, state, calls, saved } = setup(t);
  assert.deepEqual(await client.status(), { times: [] });
  await client.prepare();
  assert.equal(state.prompts, 0);
  await assert.rejects(client.enable(), /retest/);
  const testRequest = client.test();
  assert.equal(state.prompts, 1, 'subscribe must run in the original click before any await');
  await assert.rejects(client.test(), /busy/);
  assert.deepEqual(await testRequest, { ok: true });
  assert.deepEqual(state.options, { userVisibleOnly: true, applicationServerKey: key });
  assert.deepEqual(state.times, []);
  assert.deepEqual(await client.enable(), { ok: true });
  const reopened = reminderClient(config);
  assert.deepEqual(await reopened.status(), { times: ['09:00', '19:00'] });
  assert.deepEqual(await reopened.disable(), { ok: true });
  assert.equal(state.sub, null);
  assert.deepEqual(await reopened.status(), { times: [] });
  assert.deepEqual(
    calls.map((c) => c.path),
    ['/status', '/config', '/test', '/save', '/status', '/remove', '/status'],
  );
  const device = calls[0].data.device;
  assert.match(device, /^[A-Za-z0-9_-]{43}$/);
  assert.deepEqual([...saved.values()], [device]);
  assert.deepEqual(
    calls.map((c) => c.data),
    [
      { device },
      {},
      { device, endpoint },
      { device, endpoint, times: ['09:00', '19:00'] },
      { device, endpoint },
      { device },
      { device },
    ],
  );
  for (const { init, url, path } of calls) {
    assert.equal(url, config.origin + path);
    assert.equal(init.headers.Authorization, 'Bearer ' + config.capability);
    assert.equal(init.method, 'POST');
    assert.equal(init.credentials, 'omit');
    assert.equal(init.cache, 'no-store');
    assert.equal(init.redirect, 'error');
    assert.equal(init.referrerPolicy, 'no-referrer');
  }
});

test('unsupported, uninstalled, blocked or nonpersistent phones do not subscribe', async (t) => {
  const { client, calls, state } = setup(t);
  navigator.standalone = false;
  await assert.rejects(client.prepare(), /install/);
  navigator.standalone = true;
  Notification.permission = 'denied';
  await assert.rejects(client.prepare(), /denied/);
  Notification.permission = 'default';
  localStorage.setItem = () => {};
  await assert.rejects(client.prepare(), /storage/);
  delete navigator.serviceWorker;
  await assert.rejects(client.prepare(), /unsupported/);
  assert.deepEqual(calls, []);
  assert.equal(state.prompts, 0);
});

test('permission denial, failed test and a changed subscription cannot start a schedule', async (t) => {
  const { client, state, calls, pushManager } = setup(t);
  await client.prepare();
  const subscribe = pushManager.subscribe;
  pushManager.subscribe = async () => {
    throw new DOMException('blocked', 'NotAllowedError');
  };
  await assert.rejects(client.test(), /denied/);
  pushManager.subscribe = subscribe;
  state.reject = '/test';
  await assert.rejects(client.test(), /unavailable/);
  await assert.rejects(client.enable(), /retest/);
  state.reject = null;
  await client.test();
  state.sub.endpoint += '/changed';
  await assert.rejects(client.enable(), /retest/);
  assert(!calls.some((c) => c.path === '/save'));
});

test('failed removal is not reported as off, and unavailable or revoked subscriptions never report success', async (t) => {
  const { client, state } = setup(t);
  await client.prepare();
  await client.test();
  await client.enable();
  state.down = true;
  navigator.onLine = false;
  await assert.rejects(client.status(), /offline/);
  await assert.rejects(client.disable(), /offline/);
  state.down = false;
  navigator.onLine = true;
  Notification.permission = 'denied';
  await assert.rejects(client.status(), /stale/);
  Notification.permission = 'granted';
  state.sub.endpoint += '/changed';
  await assert.rejects(client.status(), /stale/);
  state.sub = null;
  await assert.rejects(client.status(), /stale/);
  await client.disable();
  assert.deepEqual(await client.status(), { times: [] });
});

test('a misconfigured transport will not send the capability to a non-HTTPS address', async (t) => {
  const { calls } = setup(t);
  const client = reminderClient({ ...config, origin: 'http://service.example' });
  await assert.rejects(client.prepare(), /unavailable/);
  assert.deepEqual(calls, []);
});

test('a stale address requires a new test and cannot be presented as off', async (t) => {
  const { client, state } = setup(t);
  await client.prepare();
  state.reject = '/test';
  state.code = 410;
  await assert.rejects(client.test(), /stale/);
  await assert.rejects(client.enable(), /retest/);
  state.reject = '/status';
  state.code = 409;
  await assert.rejects(client.status(), /stale/);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reminderClient } from '../deploy/reminder-client.js';

const config = { origin: 'https://service.example', capability: 'private-reminder-token' };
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
    localStorage: {
      getItem: (k) => saved.get(k) ?? null,
      setItem: (k, v) => saved.set(k, String(v)),
      removeItem: (k) => saved.delete(k),
    },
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
        state.afterSave?.();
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

async function reopen(settings = config) {
  const client = reminderClient(settings);
  assert.deepEqual((await client.status()).times, []);
  await client.prepare();
  return client;
}

test('a previously subscribed phone with no schedule gets a setup offer, never auto-enrollment', async (t) => {
  const { client, state, calls } = setup(t);
  Notification.permission = 'granted';
  assert.deepEqual(await client.status(), { times: [] });
  state.sub = { endpoint };
  assert.deepEqual(await client.status(), { times: [], unfinished: true });
  await assert.rejects(client.enable(), /retest/);
  assert.deepEqual(calls.map((c) => c.path), ['/status', '/status']);
});

async function resumeAfterReopening() {
  const client = await reopen();
  return client.resume();
}

test('reopening resumes an accepted test without prompting or enabling the daily schedule', async (t) => {
  const { client, state, calls, saved } = setup(t);
  assert.equal(client.hasDevice(), false);
  assert.equal(client.hasPending(), false);
  assert.equal(saved.size, 0);
  assert.deepEqual(await client.status(), { times: [] });
  await client.prepare();
  assert.equal(await client.resume(), false);
  await client.test();
  const stored = JSON.stringify([...saved]);
  assert(!stored.includes(endpoint));
  assert(!stored.includes(config.capability));

  const reopened = await reopen();
  assert.equal(reopened.hasDevice(), true);
  assert.equal(reopened.hasPending(), true);
  assert.equal(await reopened.resume(), true);
  assert.equal(state.prompts, 1);
  assert.deepEqual(state.times, []);
  assert.deepEqual(calls.map((c) => c.path), ['/status', '/config', '/test', '/status', '/config']);

  await reopened.enable();
  const device = calls.find((c) => c.path === '/test').data.device;
  assert.deepEqual(calls.at(-1).data, { device, endpoint, times: ['09:00', '19:00'] });
  assert.deepEqual(state.times, ['09:00', '19:00']);
  assert.equal(reopened.hasPending(), false);
  assert.deepEqual([...saved.values()], [device]);
  await assert.rejects(reopened.enable(), /retest/);
  assert.equal(calls.filter((c) => c.path === '/save').length, 1);
});

test('the ten-minute test window runs from acceptance, including while the confirmation is open', async (t) => {
  const { client, calls } = setup(t);
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  await client.prepare();
  await client.test();
  now += 10 * 60_000 - 1;
  const reopened = await reopen();
  assert.equal(await reopened.resume(), true);
  now += 1;
  await assert.rejects(reopened.enable(), /retest/);
  assert.equal(reopened.hasPending(), false);
  assert.equal(await resumeAfterReopening(), false);
  assert(!calls.some((c) => c.path === '/save'));
});

test('expired tests cannot be resumed after a cold start or enabled in the original window', async (t) => {
  const { client, calls, saved } = setup(t);
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  await client.prepare();
  await client.test();
  now += 11 * 60_000;
  assert.equal(await resumeAfterReopening(), false);
  assert.deepEqual([...saved.values()], [calls.find((c) => c.path === '/test').data.device]);
  await assert.rejects(client.enable(), /retest/);
  assert(!calls.some((c) => c.path === '/save'));
});

for (const mismatch of ['permission', 'endpoint', 'expired subscription', 'missing subscription', 'device', 'origin']) {
  test(`a pending test is invalidated when reopening with a mismatch (${mismatch})`, async (t) => {
    const { client, state, calls, saved } = setup(t);
    await client.prepare();
    await client.test();
    const device = calls.find((c) => c.path === '/test').data.device;
    const reopened = await reopen(mismatch === 'origin' ? { ...config, origin: 'https://other.example' } : config);
    const sub = { ...state.sub };
    if (mismatch === 'permission') Notification.permission = 'denied';
    if (mismatch === 'endpoint') state.sub.endpoint += '/changed';
    if (mismatch === 'expired subscription') state.sub.expirationTime = Date.now() - 1;
    if (mismatch === 'missing subscription') state.sub = null;
    if (mismatch === 'device') localStorage.setItem('daily-reminder-device-v1', 'X'.repeat(43));
    assert.equal(await reopened.resume(), false);

    // Restoring the old values must not revive a discarded confirmation.
    state.sub = sub;
    Notification.permission = 'granted';
    localStorage.setItem('daily-reminder-device-v1', device);
    assert.deepEqual([...saved.values()], [device]);
    await assert.rejects(reopened.enable(), /retest/);
    assert.equal(await resumeAfterReopening(), false);
    assert(!calls.some((c) => c.path === '/save'));
  });
}

test('an active status, turning off, and an unsuccessful replacement test each retire a pending test', async (t) => {
  const { client, state, calls } = setup(t);
  await client.prepare();
  await client.test();
  state.times = ['09:00', '19:00'];
  state.endpoint = endpoint;
  assert.deepEqual(await client.status(), { times: state.times });
  await assert.rejects(client.enable(), /retest/);
  state.times = [];
  assert.equal(await resumeAfterReopening(), false);

  await client.test();
  const sub = state.sub;
  await client.disable();
  state.sub = sub;
  assert.equal(await resumeAfterReopening(), false);

  await client.test();
  state.reject = '/test';
  await assert.rejects(client.test(), /unavailable/);
  await assert.rejects(client.enable(), /retest/);
  assert.equal(await resumeAfterReopening(), false);
  assert(!calls.some((c) => c.path === '/save'));
});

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

const automatic = { ...config, automatic: true };
const daily = ['09:00', '19:00'];
const existingDevice = 'D'.repeat(43);

function existingPhone(t) {
  const fixture = setup(t);
  fixture.saved.set('daily-reminder-device-v1', existingDevice);
  Notification.permission = 'granted';
  fixture.state.sub = { endpoint };
  return { ...fixture, client: reminderClient(automatic) };
}

test('sync never registers a fresh install, even when the browser already has a subscription', async (t) => {
  const { state, calls, saved } = setup(t);
  Notification.permission = 'granted';
  state.sub = { endpoint };
  assert.deepEqual(await reminderClient(automatic).sync(), { times: [] });
  assert.equal(state.prompts, 0);
  assert.equal(saved.size, 0);
  assert.deepEqual(calls, []);
});

test('only automatic mode restores the existing phone, once across concurrent checks and reopening', async (t) => {
  const { client, state, calls } = existingPhone(t);
  assert.deepEqual((await reminderClient(config).sync()).times, []);
  assert.deepEqual(state.times, []);
  const results = await Promise.all([client.sync(), client.sync()]);
  for (const result of results) assert.deepEqual(result.times, daily);
  const saves = calls.filter((c) => c.path === '/save');
  assert.equal(saves.length, 1);
  assert.deepEqual(saves[0].data, { device: existingDevice, endpoint, times: daily });
  assert.equal(calls.at(-1).path, '/status');
  assert.deepEqual(calls.at(-1).data, { device: existingDevice, endpoint });
  assert.deepEqual((await reminderClient(automatic).sync()).times, daily);
  assert.equal(calls.filter((c) => c.path === '/save').length, 1);
  assert.equal(state.prompts, 0);
  assert(!calls.some((c) => c.path === '/test'));
});

test('an accepted test from the older flow can be restored without another prompt or test', async (t) => {
  const { client, state, calls } = setup(t);
  await client.prepare();
  await client.test();
  assert.equal(client.hasPending(), true);
  const upgraded = reminderClient(automatic);
  assert.deepEqual((await upgraded.sync()).times, daily);
  assert.equal(upgraded.hasPending(), false);
  assert.equal(state.prompts, 1);
  assert.equal(calls.filter((c) => c.path === '/test').length, 1);
});

test('sync checks the subscription’s VAPID key before writing a schedule', async (t) => {
  const { client, state, calls } = existingPhone(t);
  const different = key.slice();
  different[32] ^= 1;
  state.sub.options = { applicationServerKey: different.buffer };
  await assert.rejects(client.sync(), /stale/);
  assert(!calls.some((c) => c.path === '/save'));
  state.sub.options.applicationServerKey = key.buffer;
  assert.deepEqual((await client.sync()).times, daily);
  assert.equal(state.prompts, 0);
});

test('explicit turn-on leaves an existing verified schedule unchanged', async (t) => {
  const { client, state, calls } = existingPhone(t);
  state.times = daily;
  state.endpoint = endpoint;
  await client.prepare();
  assert.deepEqual((await client.turnOn()).times, daily);
  assert.deepEqual(calls.map((c) => c.path), ['/config', '/status']);
});

test('a missing, expired or unapproved subscription cannot start a schedule during sync', async (t) => {
  const { client, state, calls } = existingPhone(t);
  for (const permission of ['default', 'denied']) {
    Notification.permission = permission;
    assert.deepEqual((await client.sync()).times, []);
  }
  Notification.permission = 'granted';
  state.sub.expirationTime = Date.now() - 1;
  assert.deepEqual((await client.sync()).times, []);
  state.sub = null;
  assert.deepEqual((await client.sync()).times, []);
  assert.equal(state.prompts, 0);
  assert(!calls.some((c) => ['/test', '/save'].includes(c.path)));
});

for (const failure of ['remove', 'unsubscribe']) {
  test(`the opt-out survives a failed ${failure} and reopening until an explicit tap turns reminders on`, async (t) => {
    const { client, state, calls } = existingPhone(t);
    state.times = daily;
    state.endpoint = endpoint;
    if (failure === 'remove') state.reject = '/remove';
    state.sub.unsubscribe = async () => false;
    await assert.rejects(client.disable(), /unavailable/);
    // Even if the response was lost, the server may have processed removal.
    state.reject = null;
    state.times = [];
    const reopened = reminderClient(automatic);
    assert.deepEqual((await reopened.sync()).times, []);
    assert.equal(state.prompts, 0);
    assert(!calls.some((c) => c.path === '/save'));

    await reopened.prepare();
    assert.equal(state.prompts, 0);
    const activation = reopened.turnOn();
    assert.equal(state.prompts, 1, 'subscribe must start in the original tap');
    await activation;
    assert.deepEqual(state.options, { userVisibleOnly: true, applicationServerKey: key });
    assert.deepEqual(state.times, daily);
    assert.equal(calls.at(-1).path, '/status');
    // Losing the schedule again demonstrates that the opt-out was cleared.
    state.times = [];
    assert.deepEqual((await reminderClient(automatic).sync()).times, daily);
    assert.equal(state.prompts, 1);
    assert(!calls.some((c) => c.path === '/test'));
  });
}

test('failed status and save calls never report activation and can be retried', async (t) => {
  const { client, state, calls } = existingPhone(t);
  state.reject = '/status';
  await assert.rejects(client.sync(), /unavailable/);
  assert(!calls.some((c) => c.path === '/save'));
  state.reject = '/save';
  await assert.rejects(client.sync(), /unavailable/);
  assert.deepEqual(state.times, []);
  state.reject = null;
  assert.deepEqual((await client.sync()).times, daily);
  assert.equal(state.prompts, 0);
});

for (const method of ['sync', 'turnOn']) {
  test(`${method} requires a matching schedule after save and cannot overwrite a stale subscription`, async (t) => {
    const { client, state, calls } = existingPhone(t);
    if (method === 'turnOn') await client.prepare();
    state.afterSave = () => { state.endpoint = endpoint + '/different'; };
    await assert.rejects(client[method](), /stale/);
    await assert.rejects(client.sync(), /stale/);
    assert.equal(calls.filter((c) => c.path === '/save').length, 1);
    assert(!calls.some((c) => c.path === '/test'));
  });
}

test('after an unavailable readback a later sync verifies the saved schedule without duplicating it', async (t) => {
  const { client, state, calls } = existingPhone(t);
  state.afterSave = () => { state.reject = '/status'; };
  await assert.rejects(client.sync(), /unavailable/);
  state.reject = null;
  assert.deepEqual((await client.sync()).times, daily);
  assert.equal(calls.filter((c) => c.path === '/save').length, 1);
});

test('a first-time turn-on cannot report success when the saved times are missing', async (t) => {
  const { state, calls } = setup(t);
  const client = reminderClient(automatic);
  await client.prepare();
  assert.equal(state.prompts, 0);
  state.afterSave = () => { state.times = []; };
  const activation = client.turnOn();
  assert.equal(state.prompts, 1);
  await assert.rejects(activation, /unavailable|stale/);
  assert.deepEqual(calls.map((c) => c.path), ['/config', '/status', '/save', '/status']);
});

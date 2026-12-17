// Run: node --test tests/reminder-worker.test.mjs. Only SQLite :memory: and mock fetch.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { createHash, randomBytes } from 'node:crypto';
const token = randomBytes(32).toString('base64url'),
  site = 'https://home.example';
const source = readFileSync(new URL('../deploy/reminder-worker.mjs', import.meta.url), 'utf8')
  .replace('PLACEHOLDER_ORIGIN', site)
  .replace('PLACEHOLDER_DIGEST', createHash('sha256').update(token).digest('base64url'));
const loadWorker = async (n) =>
  (await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64') + '#' + n)).default;
const worker = await loadWorker(1),
  second = await loadWorker(2);
function setup(t) {
  const sqlite = new DatabaseSync(':memory:');
  const DB = {
    batch: async (queries) => Promise.all(queries.map((q) => q.run())),
    prepare(sql) {
      const stmt = sqlite.prepare(sql);
      let args = [];
      return {
        bind(...params) {
          args = params;
          return this;
        },
        async run() {
          return stmt.run(...args);
        },
        async first(field) {
          const row = stmt.get(...args);
          return (field ? row?.[field] : row) ?? null;
        },
        async all() {
          return { results: stmt.all(...args) };
        },
      };
    },
  };
  const env = { DB };
  let now = Date.parse('2026-12-13T14:02:46Z'),
    responseCode = 201;
  const calls = [];
  t.mock.method(Date, 'now', () => now);
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    calls.push({ url, init });
    if (responseCode === 0) throw Error('provider suppressed');
    return new Response(null, { status: responseCode });
  });
  const request = (path, data = {}, options = {}, instance = worker) =>
    instance.fetch(
      new Request('https://worker.example/' + path, {
        method: options.method || 'POST',
        headers: {
          Origin: options.origin || site,
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + (options.token || token),
        },
        body: options.method ? undefined : JSON.stringify(data),
      }),
      env,
    );
  const post = async (path, data, status = 200, instance = worker) => {
    const response = await request(path, data, {}, instance);
    assert.equal(response.headers.get('Access-Control-Allow-Origin'), site);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    const value = await response.json();
    assert.equal(response.status, status, JSON.stringify(value));
    return value;
  };
  const tick = (date, instance = worker, delayed = 0) => {
    const scheduledTime = Date.parse(date);
    now = scheduledTime + delayed;
    return instance.scheduled({ scheduledTime }, env);
  };
  t.after(() => sqlite.close());
  return { sqlite, env, request, post, tick, calls, code: (n) => (responseCode = n) };
}
const device = randomBytes(32).toString('base64url'),
  other = randomBytes(32).toString('base64url');
const endpoint = 'https://web.push.apple.com/QM11-apple_foo',
  firebase = 'https://fcm.googleapis.com/fcm/send/abc:def',
  mozilla = 'https://updates.push.services.mozilla.com/wpush/v2/abcd';
const sub = { device, endpoint },
  schedule = { ...sub, times: ['08:00', '19:00'] };
test('auth, origin, strict body, endpoint and time validation', async (t) => {
  const { request, post, calls } = setup(t);
  assert.equal((await request('config', {}, { token: 'x'.repeat(43) })).status, 403);
  assert.equal((await request('config', {}, { origin: 'https://other.invalid' })).status, 403);
  assert.equal((await request('config', {}, { method: 'OPTIONS' })).status, 200);
  await post('config', { extra: true }, 400);
  await post('test', { ...sub, drug: 'unknown' }, 400);
  await post('save', { ...schedule, device: 'x' }, 400);
  for (const endpoint of [
    'http://web.push.apple.com/foo',
    'https://user@web.push.apple.com/foo',
    'https://web.push.apple.com:443/foo',
    'https://web.push.apple.com:4433/foo',
    'https://web.push.apple.com.evil.invalid/x',
    'https://web.push.apple.com/a/../b',
    'https://web.push.apple.com/',
    'https://web.push.apple.com/foo#data',
    'https://fcm.googleapis.com@bad.invalid/abc',
    'https://localhost/a',
    'https://updates.push.services.mozilla.com/a\\foo',
    'https://web.push.apple.com/' + 'x'.repeat(2048),
  ]) {
    await post('test', { device, endpoint }, 400);
    await post('save', { ...schedule, endpoint }, 400);
  }
  for (const times of [
    [],
    ['7:00'],
    ['25:00'],
    ['02:60'],
    ['19:00', '19:00'],
    ['08:00', '14:00', '17:00'],
    [null],
    ['24:00'],
  ]) {
    await post('save', { ...sub, times }, 400);
  }
  assert.deepEqual(calls, []);
});
test('VAPID key persistence, ES256 signatures, per-audience reuse across isolates, test stores no devices', async (t) => {
  const { post, sqlite, calls, code } = setup(t);
  const [{ key }, also] = await Promise.all([post('config', {}), post('config', {}, 200, second)]);
  assert.equal(key, also.key);
  assert.equal(Buffer.from(key, 'base64url').length, 65);
  await Promise.all([post('test', sub), post('test', sub, 200, second)]);
  await post('test', { device, endpoint: firebase });
  await post('test', { device, endpoint: mozilla });
  assert.equal(calls[0].init.headers.Authorization, calls[1].init.headers.Authorization);
  const pub = await crypto.subtle.importKey(
    'raw',
    Buffer.from(key, 'base64url'),
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['verify'],
  );
  for (const { url, init } of calls) {
    const { Authorization, TTL } = init.headers;
    assert.equal(init.method, 'POST');
    assert.equal(init.redirect, 'manual');
    assert.equal(TTL, '300');
    assert.equal(init.body, undefined);
    const [, jwt, raw] = Authorization.match(/^vapid t=(.+), k=(.+)$/);
    assert.equal(raw, key);
    const [header, payload, sig] = jwt.split('.');
    assert.equal(
      await crypto.subtle.verify(
        { name: 'ECDSA', hash: 'SHA-256' },
        pub,
        Buffer.from(sig, 'base64url'),
        Buffer.from(header + '.' + payload),
      ),
      true,
    );
    const claims = JSON.parse(Buffer.from(payload, 'base64url'));
    assert.equal(claims.aud, new URL(url).origin);
    assert.equal(claims.sub, site);
    assert.equal(claims.exp, Math.floor(Date.now() / 1000) + 43200);
  }
  assert.equal(sqlite.prepare('SELECT count(*) n FROM subscriptions').get().n, 0);
  assert.equal(sqlite.prepare('SELECT count(*) n FROM tokens').get().n, 3);
  code(302);
  await post('test', sub, 502);
  code(410);
  await post('test', sub, 410);
  code(0);
  assert.deepEqual(await post('test', sub, 503), { error: 'unavailable' });
});
test('save, replacement, status, device isolation and removal', async (t) => {
  const { post, sqlite } = setup(t);
  assert.deepEqual(await post('status', { device }), { times: [] });
  assert.deepEqual(await post('save', schedule), { ok: true });
  assert.deepEqual(await post('status', { device }), { times: schedule.times });
  assert.deepEqual(await post('status', sub), { times: schedule.times, current: true });
  assert.deepEqual(await post('status', { device, endpoint: firebase }), {
    times: schedule.times,
    current: false,
  });
  assert.deepEqual(await post('status', { device: other }), { times: [] });
  await post('save', { ...schedule, device: other }, 409);
  assert.notEqual(sqlite.prepare('SELECT id FROM subscriptions').get().id, device);
  await post('save', { device, endpoint: firebase, times: ['07:30'] });
  assert.deepEqual(await post('status', { device }), { times: ['07:30'] });
  await post('remove', { device: other });
  assert.deepEqual(await post('status', { device }), { times: ['07:30'] });
  await post('remove', { device });
  await post('remove', { device });
  assert.deepEqual(await post('status', { device }), { times: [] });
});
test('Vancouver winter/summer, UTC date change, concurrent ticks, fresh tokens, heartbeat', async (t) => {
  const { request, post, tick, calls } = setup(t);
  const health = async () => (await request('health', {}, { method: 'GET' })).json();
  assert.deepEqual(await health(), { ok: true, lastTick: null });
  await post('save', schedule);
  await tick('2026-12-13T14:59:00Z');
  assert.equal(calls.length, 0);
  const date = '2026-12-13T15:00:00Z';
  await Promise.all([tick(date), tick(date, second)]);
  assert.equal(calls.length, 1);
  assert.deepEqual(await health(), { ok: true, lastTick: Date.parse(date) });
  await tick(date);
  assert.equal(calls.length, 1);
  await tick('2026-12-14T02:00:00Z');
  assert.equal(calls.length, 2);
  await tick('2026-12-14T15:00:00Z');
  assert.equal(calls.length, 3);
  assert.notEqual(calls[0].init.headers.Authorization, calls[2].init.headers.Authorization);
  await tick('2027-07-14T15:00:00Z');
  assert.equal(calls.length, 4);
  await tick('2027-07-15T15:00:00Z', worker, 300000);
  assert.equal(calls.length, 4);
  await post('remove', { device });
  await tick('2027-07-15T15:00:00Z');
  assert.equal(calls.length, 4);
});
test('expired endpoints are removed and cannot send again', async (t) => {
  const { post, tick, calls, code } = setup(t);
  await post('save', schedule);
  code(404);
  await tick('2026-12-13T15:00:00Z');
  assert.deepEqual(await post('status', { device }), { times: [] });
  await tick('2026-12-14T02:00:00Z');
  assert.equal(calls.length, 1);
  await post('save', schedule);
  code(410);
  await post('test', sub, 410);
  assert.deepEqual(await post('status', { device }), { times: [] });
});

test('Vancouver 9 AM and 7 PM registration after the morning slot skips backfill and survives duplicate ticks',async t=>{
  const {post,tick,calls}=setup(t);
  await tick('2026-12-14T16:00:00Z');
  await tick('2026-12-14T19:22:00Z');
  await post('save',{...sub,times:['09:00','19:00']});
  await tick('2026-12-14T19:23:00Z');
  await tick('2026-12-15T01:59:00Z');
  assert.equal(calls.length,0);
  for (const slot of ['2026-12-15T02:00:00Z','2026-12-15T16:00:00Z']) {
    const before=calls.length;
    await Promise.all([tick(slot,worker),tick(slot,second)]);
    await tick(slot,worker,59000);
    assert.equal(calls.length,before+1);
  }
  assert.deepEqual(await post('status',sub),{times:['09:00','19:00'],current:true});
});

test('game announcements authenticate with ANNOUNCE_KEY, preserve pillbox schedule, expire, and yield to scheduled ticks', async (t) => {
  const { env, post, sqlite, tick, calls } = setup(t);
  const announceKey = randomBytes(24).toString('base64url');
  const getAnnouncement = async () =>
    (await worker.fetch(new Request('https://worker.example/announcement', { method: 'GET' }), env)).json();
  const announce = (body, auth = 'Bearer ' + announceKey) =>
    worker.fetch(
      new Request('https://worker.example/announce', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(auth ? { Authorization: auth } : {}) },
        body: JSON.stringify(body),
      }),
      env,
    );

  // Inactive by default and rejected when ANNOUNCE_KEY is unset
  assert.deepEqual(await getAnnouncement(), { active: false });
  assert.equal((await announce({ id: 'rel-1', title: 'New', body: 'Ready' })).status, 403);

  env.ANNOUNCE_KEY = announceKey;
  assert.equal((await announce({ id: 'rel-1', title: 'New', body: 'Ready' }, 'Bearer ' + token)).status, 403);
  assert.equal((await announce({ id: 'bad id!', title: 'New', body: 'Ready' })).status, 400);
  assert.equal((await announce({ id: 'rel-1', title: 'New', body: 'Ready', extra: 1 })).status, 400);

  // Register a device on 09:00 / 19:00 Vancouver schedule
  await post('save', { ...sub, times: ['09:00', '19:00'] });
  const beforeLast = sqlite.prepare('SELECT last FROM subscriptions').get().last;

  // Dry run validates and counts subscribers without pushing or mutating D1
  const dry = await announce({ id: 'rel-1', title: 'بازی‌های تازه', body: 'New games', dryRun: true });
  assert.equal(dry.status, 200);
  assert.deepEqual(await dry.json(), {
    ok: true,
    dryRun: true,
    id: 'rel-1',
    total: 1,
    delivered: 0,
    expired: 0,
    failed: 0,
  });
  assert.equal(calls.length, 0);
  assert.deepEqual(await getAnnouncement(), { active: false });

  // Live announce delivers push, exposes GET /announcement, and leaves subscriptions.last untouched
  const live = await announce({
    id: '2026-12-16-11-games',
    title: 'بازی‌های تازه آماده است ✦',
    body: '11 new games are waiting in Keep in Mind',
    ttlSeconds: 600,
  });
  assert.equal(live.status, 200);
  const liveJson = await live.json();
  assert.equal(liveJson.ok, true);
  assert.equal(liveJson.delivered, 1);
  assert.equal(liveJson.total, 1);
  assert.equal(calls.length, 1);
  assert.equal(sqlite.prepare('SELECT last FROM subscriptions').get().last, beforeLast);

  const active = await getAnnouncement();
  assert.equal(active.active, true);
  assert.equal(active.id, '2026-12-16-11-games');
  assert.equal(active.title, 'بازی‌های تازه آماده است ✦');

  // Scheduled medication reminder clears any lingering announcement so meds always take priority
  await tick('2026-12-13T16:00:00Z');
  assert.equal(calls.length, 2);
  assert.deepEqual(await getAnnouncement(), { active: false });
});

test('a failed or skipped reminder is tried again inside its five-minute window, and never twice', async (t) => {
  const { post, tick, calls, code, request } = setup(t);
  const health = async () => (await request('health', {}, { method: 'GET' })).json();
  await post('save', schedule);
  // The push service is down at 08:00 Vancouver: the tick fails loudly and keeps the reminder due.
  for (const failure of [503, 0]) {
    code(failure);
    const before = calls.length;
    await assert.rejects(tick(failure ? '2026-12-13T15:00:00Z' : '2026-12-13T15:01:00Z'));
    assert.equal(calls.length, before + 1);
  }
  assert.equal((await health()).lastTick, null);
  code(201);
  await tick('2026-12-13T15:02:00Z');
  assert.equal(calls.length, 3);
  // Delivered once: later minutes in the window stay quiet.
  await tick('2026-12-13T15:03:00Z');
  await tick('2026-12-13T15:04:00Z');
  assert.equal(calls.length, 3);
  // The scheduler skips 19:00 and 19:01 entirely. 19:02 still delivers the evening reminder.
  await tick('2026-12-14T02:02:00Z');
  assert.equal(calls.length, 4);
  await tick('2026-12-14T02:03:00Z');
  assert.equal(calls.length, 4);
  // Outside the window the missed reminder is not sent late.
  await tick('2026-12-14T15:05:00Z');
  assert.equal(calls.length, 4);
});

test('announcements are refused close to a scheduled reminder', async (t) => {
  const { env, post, calls } = setup(t);
  env.ANNOUNCE_KEY = randomBytes(24).toString('base64url');
  const announce = (body) =>
    worker.fetch(
      new Request('https://worker.example/announce', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + env.ANNOUNCE_KEY },
        body: JSON.stringify(body),
      }),
      env,
    );
  // The mock clock reads 07:02 in Vancouver.
  for (const [times, status] of [[['07:10', '19:00'], 409], [['06:55'], 409], [['07:13'], 200], [['23:58', '06:51'], 200]]) {
    await post('save', { ...sub, times });
    for (const dryRun of [true, false]) {
      const response = await announce({ id: 'rel-1', title: 'New', body: 'Ready', dryRun });
      assert.equal(response.status, status, times.join());
      if (status === 409) assert.equal((await response.json()).error, 'reminder_window');
    }
  }
  assert.equal(calls.length, 2);
});

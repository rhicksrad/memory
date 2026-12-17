// Worker module. Bind a dedicated D1 database as DB. Configure * * * * *.
// The VAPID signing key is created once inside D1, independently of all family credentials.
const SITE = 'PLACEHOLDER_ORIGIN';
const AUTH_DIGEST = 'PLACEHOLDER_DIGEST';
const utf = new TextEncoder();
const b64 = (bytes) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes)))
    .replace(/=+$/, '')
    .replaceAll('+', '-')
    .replaceAll('/', '_');
const encoded = (value) => b64(utf.encode(JSON.stringify(value)));
const hash = async (value) => b64(await crypto.subtle.digest('SHA-256', utf.encode(value)));
async function sameSecret(a, b) {
  const [da, db] = await Promise.all([
    crypto.subtle.digest('SHA-256', utf.encode(a)),
    crypto.subtle.digest('SHA-256', utf.encode(b)),
  ]);
  const x = new Uint8Array(da);
  const y = new Uint8Array(db);
  let diff = x.length ^ y.length;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}
const algo = { name: 'ECDSA', namedCurve: 'P-256' };
const initialized = new WeakSet();

async function init(db) {
  if (initialized.has(db)) return;
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS configuration (name TEXT PRIMARY KEY, value TEXT NOT NULL)'),
    db.prepare(
      'CREATE TABLE IF NOT EXISTS tokens (aud TEXT PRIMARY KEY, jwt TEXT NOT NULL, expiry INTEGER NOT NULL)',
    ),
    db.prepare(
      'CREATE TABLE IF NOT EXISTS subscriptions (id TEXT PRIMARY KEY, url TEXT UNIQUE NOT NULL, a TEXT NOT NULL, b TEXT, since INTEGER NOT NULL, last INTEGER NOT NULL DEFAULT 0)',
    ),
  ]);
  initialized.add(db);
}
async function identity(db) {
  const read = () => db.prepare("SELECT value FROM configuration WHERE name='signer'").first('value');
  let data = await read();
  if (!data) {
    const pair = await crypto.subtle.generateKey(algo, true, ['sign', 'verify']);
    const key = b64(await crypto.subtle.exportKey('raw', pair.publicKey));
    const jwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
    await db
      .prepare("INSERT OR IGNORE INTO configuration(name,value) VALUES ('signer',?)")
      .bind(JSON.stringify({ key, jwk }))
      .run();
    data = await read();
  }
  return JSON.parse(data);
}
async function authorization(db, aud) {
  const now = Math.floor(Date.now() / 1000);
  const signer = await identity(db);
  const read = () =>
    db
      .prepare('SELECT jwt FROM tokens WHERE aud=? AND expiry>?')
      .bind(aud, now + 3600)
      .first('jwt');
  let jwt = await read();
  if (!jwt) {
    const exp = now + 43200;
    const body = encoded({ typ: 'JWT', alg: 'ES256' }) + '.' + encoded({ aud, exp, sub: SITE });
    const key = await crypto.subtle.importKey('jwk', signer.jwk, algo, false, ['sign']);
    const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, utf.encode(body));
    // Persist across isolates; a racing refresh must use the same winning token.
    await db
      .prepare(
        'INSERT INTO tokens(aud,jwt,expiry) VALUES (?,?,?) ON CONFLICT(aud) DO UPDATE SET jwt=excluded.jwt,expiry=excluded.expiry WHERE expiry<=?',
      )
      .bind(aud, body + '.' + b64(signature), exp, now + 3600)
      .run();
    jwt = await read();
  }
  return 'vapid t=' + jwt + ', k=' + signer.key;
}
function validEndpoint(url) {
  if (
    typeof url !== 'string' ||
    url.length > 2048 ||
    !/^https:\/\/(?:web\.push\.apple\.com|fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com)\/[A-Za-z0-9_~%:+.=@/-]+$/.test(
      url,
    )
  )
    return false;
  try {
    const parsed = new URL(url);
    return parsed.href === url && parsed.pathname.length > 1;
  } catch {
    return false;
  }
}
async function deliver(db, id, url) {
  if (!validEndpoint(url)) return 502;
  const result = await fetch(url, {
    method: 'POST',
    redirect: 'manual',
    headers: { Authorization: await authorization(db, new URL(url).origin), TTL: '300', Urgency: 'high' },
    signal: AbortSignal.timeout(10000),
  });
  if (result.ok) return 200;
  if (result.status === 404 || result.status === 410) {
    await db.prepare('DELETE FROM subscriptions WHERE id=? AND url=?').bind(id, url).run();
    return 410;
  }
  return 502;
}
function reply(status, data) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      Vary: 'Origin',
      'Access-Control-Allow-Origin': SITE,
      'Access-Control-Allow-Methods': 'POST,GET,OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization,Content-Type',
      'Access-Control-Max-Age': '600',
    },
  });
}
const ok = () => reply(200, { ok: true });
const bad = () => reply(400, { error: 'invalid' });
const denied = () => reply(403, { error: 'denied' });
// No announcement within this many minutes of anyone's scheduled reminder.
const QUIET_MINUTES = 10;
const timesOK = (times) =>
  Array.isArray(times) &&
  (times.length === 1 || times.length === 2) &&
  new Set(times).size === times.length &&
  times.every((t) => typeof t === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(t));

async function request(req, db, env = {}) {
  const { pathname: path, search } = new URL(req.url);
  const origin = req.headers.get('Origin');
  if (origin && origin !== SITE) return denied();
  if (path === '/health' && req.method === 'GET') {
    await init(db);
    const tick = await db.prepare("SELECT value FROM configuration WHERE name='tick'").first('value');
    return reply(200, { ok: true, lastTick: tick ? Number(tick) : null });
  }
  if (path === '/announcement' && req.method === 'GET' && !search) {
    await init(db);
    const raw = await db.prepare("SELECT value FROM configuration WHERE name='announcement'").first('value');
    if (raw) {
      try {
        const item = JSON.parse(raw);
        if (
          item &&
          typeof item.id === 'string' &&
          typeof item.title === 'string' &&
          typeof item.body === 'string' &&
          Number.isFinite(item.expiresAt) &&
          item.expiresAt > Date.now()
        ) {
          return reply(200, {
            active: true,
            id: item.id,
            title: item.title,
            body: item.body,
            expiresAt: item.expiresAt,
          });
        }
      } catch {
        // Ignore malformed configuration entries.
      }
    }
    return reply(200, { active: false });
  }
  if (path === '/announce' && req.method === 'POST' && !search) {
    const secret = typeof env?.ANNOUNCE_KEY === 'string' && env.ANNOUNCE_KEY.length >= 24 ? env.ANNOUNCE_KEY : '';
    const auth = /^Bearer ([A-Za-z0-9_-]{24,128})$/.exec(req.headers.get('Authorization') || '');
    if (!secret || !auth || !(await sameSecret(auth[1], secret))) return denied();
    if (
      req.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json' ||
      Number(req.headers.get('Content-Length')) > 4096
    )
      return bad();
    let data;
    try {
      const body = await req.text();
      if (body.length > 4096) return bad();
      data = JSON.parse(body);
    } catch {
      return bad();
    }
    if (!data || typeof data !== 'object' || Array.isArray(data)) return bad();
    const allowed = new Set(['id', 'title', 'body', 'ttlSeconds', 'dryRun']);
    if (!Object.keys(data).every((k) => allowed.has(k))) return bad();
    const { id, title, body, ttlSeconds = 1800, dryRun = false } = data;
    if (
      typeof id !== 'string' ||
      !/^[A-Za-z0-9._-]{1,64}$/.test(id) ||
      typeof title !== 'string' ||
      !title.trim() ||
      title.length > 120 ||
      typeof body !== 'string' ||
      !body.trim() ||
      body.length > 240 ||
      !Number.isInteger(ttlSeconds) ||
      ttlSeconds < 60 ||
      ttlSeconds > 86400 ||
      typeof dryRun !== 'boolean'
    )
      return bad();
    await init(db);
    const { results } = await db.prepare('SELECT id,url,a,b FROM subscriptions').all();
    // A push carries no payload, so the phone cannot tell an announcement from
    // a pill reminder that is still in transit. Keep the two well apart.
    const minutes = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));
    const nowMinutes = minutes(timeAt(Date.now()));
    const gap = (hhmm) => {
      const d = Math.abs(minutes(hhmm) - nowMinutes);
      return Math.min(d, 1440 - d);
    };
    const nearest = Math.min(Infinity, ...results.flatMap(({ a, b }) => [a, b].filter(Boolean).map(gap)));
    if (nearest <= QUIET_MINUTES)
      return reply(409, { error: 'reminder_window', retryAfterSeconds: (QUIET_MINUTES - nearest + 1) * 60 });
    if (dryRun) {
      return reply(200, {
        ok: true,
        dryRun: true,
        id,
        total: results.length,
        delivered: 0,
        expired: 0,
        failed: 0,
      });
    }
    const expiresAt = Date.now() + ttlSeconds * 1000;
    await db
      .prepare(
        "INSERT INTO configuration(name,value) VALUES ('announcement',?) ON CONFLICT(name) DO UPDATE SET value=excluded.value",
      )
      .bind(JSON.stringify({ id, title: title.trim(), body: body.trim(), expiresAt }))
      .run();
    const outcomes = await Promise.allSettled(results.map(({ id: subId, url }) => deliver(db, subId, url)));
    let delivered = 0,
      expired = 0,
      failed = 0;
    for (const outcome of outcomes) {
      if (outcome.status === 'fulfilled' && outcome.value === 200) delivered++;
      else if (outcome.status === 'fulfilled' && outcome.value === 410) expired++;
      else failed++;
    }
    return reply(200, { ok: true, dryRun: false, id, expiresAt, total: results.length, delivered, expired, failed });
  }
  if (origin !== SITE) return denied();
  if (req.method === 'OPTIONS') return ok();
  if (
    req.method !== 'POST' ||
    search ||
    !['/config', '/test', '/save', '/status', '/remove'].includes(path)
  )
    return reply(404, { error: 'unknown' });
  const auth = /^Bearer ([A-Za-z0-9_-]{32,128})$/.exec(req.headers.get('Authorization') || '');
  if (!auth || (await hash(auth[1])) !== AUTH_DIGEST) return denied();
  if (
    req.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json' ||
    Number(req.headers.get('Content-Length')) > 4096
  )
    return bad();
  let data;
  try {
    const body = await req.text();
    if (body.length > 4096) return bad();
    data = JSON.parse(body);
  } catch {
    return bad();
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return bad();
  const fields =
    path === '/config'
      ? []
      : path === '/save'
        ? ['device', 'endpoint', 'times']
        : path === '/test' || (path === '/status' && Object.hasOwn(data, 'endpoint'))
          ? ['device', 'endpoint']
          : ['device'];
  if (Object.keys(data).length !== fields.length || !fields.every((f) => Object.hasOwn(data, f)))
    return bad();
  await init(db);
  if (path === '/config') return reply(200, { key: (await identity(db)).key });
  const { device, endpoint, times } = data;
  if (typeof device !== 'string' || !/^[A-Za-z0-9_-]{32,128}$/.test(device)) return bad();
  const id = await hash(device);
  if (path === '/remove') {
    await db.prepare('DELETE FROM subscriptions WHERE id=?').bind(id).run();
    return ok();
  }
  if (path === '/status') {
    if (endpoint !== undefined && !validEndpoint(endpoint)) return bad();
    const row = await db.prepare('SELECT a,b,url FROM subscriptions WHERE id=?').bind(id).first();
    const status = { times: row ? [row.a, row.b].filter(Boolean) : [] };
    if (endpoint !== undefined) status.current = row?.url === endpoint;
    return reply(200, status);
  }
  if (!validEndpoint(endpoint)) return bad();
  if (path === '/test') {
    const status = await deliver(db, id, endpoint);
    return status === 200 ? ok() : reply(status, { error: status === 410 ? 'expired' : 'push_failed' });
  }
  if (!timesOK(times)) return bad();
  const [a, b = null] = times.sort();
  const saved = await db
    .prepare(
      'INSERT INTO subscriptions(id,url,a,b,since) SELECT ?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM subscriptions WHERE url=? AND id<>?) ON CONFLICT(id) DO UPDATE SET url=excluded.url,a=excluded.a,b=excluded.b,since=excluded.since RETURNING id',
    )
    .bind(id, endpoint, a, b, Date.now(), endpoint, id)
    .first();
  return saved ? ok() : reply(409, { error: 'in_use' });
}

// Vancouver has observed UTC-7 year-round since March 8, 2026. Use the
// IANA zone on current hosts, correcting older ICU builds for this change.
const clock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'America/Vancouver',
  hourCycle: 'h23',
  hour: '2-digit',
  minute: '2-digit',
});
function timeAt(ms) {
  const local = clock.format(ms);
  if (ms < Date.UTC(2026, 2, 8, 10)) return local;
  const fixed = new Date(ms - 7 * 3600000).toISOString().slice(11, 16);
  return local === fixed ? local : fixed;
}
// A reminder stays due for five minutes. Each tick also looks back over that
// window, so a skipped cron minute or a failed delivery is tried again.
const WINDOW = 300000;
async function tick(db, scheduledTime) {
  await init(db);
  const now = Date.now();
  const slot = Math.floor(scheduledTime / 60000) * 60000;
  if (!Number.isFinite(slot) || slot > now || now - slot >= WINDOW) return;
  let failed = false;
  // Oldest first, so a late morning reminder never hides behind a newer one.
  for (let due = slot - WINDOW + 60000; due <= slot; due += 60000) {
    const at = timeAt(due);
    const { results } = await db
      .prepare('SELECT id,url,last FROM subscriptions WHERE (a=? OR b=?) AND since<=? AND last<?')
      .bind(at, at, due, due)
      .all();
    if (!results.length) continue;
    // Scheduled medication reminders always take priority over any active game announcement.
    await db.prepare("DELETE FROM configuration WHERE name='announcement'").run();
    const outcomes = await Promise.allSettled(
      results.map(async ({ id, url, last }) => {
        // Claim once before delivery. Re-check against concurrent edits or removals.
        const claim = await db
          .prepare(
            'UPDATE subscriptions SET last=? WHERE id=? AND url=? AND (a=? OR b=?) AND since<=? AND last<? RETURNING id',
          )
          .bind(due, id, url, at, at, due, due)
          .first();
        if (!claim) return;
        let status = 502;
        try {
          status = await deliver(db, id, url);
        } catch {
          // A network error counts as a failed delivery.
        }
        if (status !== 502) return;
        // Release the claim so the next minute can try this reminder again.
        await db.prepare('UPDATE subscriptions SET last=? WHERE id=? AND last=?').bind(last, id, due).run();
        throw Error();
      }),
    );
    if (outcomes.some((r) => r.status === 'rejected')) failed = true;
  }
  if (failed) throw Error();
  await db
    .prepare(
      "INSERT INTO configuration(name,value) VALUES ('tick',?) ON CONFLICT(name) DO UPDATE SET value=excluded.value WHERE CAST(value AS INTEGER)<CAST(excluded.value AS INTEGER)",
    )
    .bind(String(slot))
    .run();
}
export default {
  async fetch(req, env) {
    try {
      return await request(req, env.DB, env);
    } catch {
      return reply(503, { error: 'unavailable' });
    }
  },
  async scheduled(event, env) {
    try {
      await tick(env.DB, event.scheduledTime);
    } catch {
      throw Error('Reminder tick failed');
    }
  },
};

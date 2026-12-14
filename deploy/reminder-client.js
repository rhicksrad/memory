// Private edition only. The device ID is independent of both family pairing
// and the local checkmarks. The push service never receives the book.
const storageKey = 'daily-reminder-device-v1';
const pendingKey = 'daily-reminder-test-v1';
const disabledKey = 'daily-reminder-disabled-v1';
const testWindow = 10 * 60_000;
const times = ['09:00', '19:00'];
const ok = () => ({ ok: true });

function deviceId() {
  try {
    let id = localStorage.getItem(storageKey);
    if (id === null) {
      const bytes = crypto.getRandomValues(new Uint8Array(32));
      id = btoa(String.fromCharCode(...bytes))
        .replaceAll('+', '-')
        .replaceAll('/', '_')
        .slice(0, 43);
      localStorage.setItem(storageKey, id);
    }
    if (/^[A-Za-z0-9_-]{43}$/.test(id) && localStorage.getItem(storageKey) === id) return id;
  } catch {
    // An unsaved ID would make the schedule impossible to manage after reload.
  }
  throw Error('storage');
}

function checkSupport() {
  const ios =
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (ios && !navigator.standalone && !globalThis.matchMedia?.('(display-mode: standalone)').matches)
    throw Error('install');
  if (!globalThis.isSecureContext || !navigator.serviceWorker || !globalThis.Notification)
    throw Error('unsupported');
}

async function pushManager() {
  checkSupport();
  // serviceWorker.ready can remain pending if installation failed.
  let timer;
  try {
    const registration = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise((resolve) => {
        timer = setTimeout(resolve, 15000);
      }),
    ]);
    if (!registration) throw Error('unavailable');
    if (!registration.pushManager?.subscribe) throw Error('unsupported');
    return registration.pushManager;
  } finally {
    clearTimeout(timer);
  }
}

function endpointOf(subscription) {
  if (!subscription || (subscription.expirationTime != null && subscription.expirationTime <= Date.now()))
    return null;
  return subscription.endpoint || null;
}

export function reminderClient({ origin, capability, automatic }) {
  let manager,
    applicationServerKey,
    syncing,
    busy = false;

  // A tap on a notification can start a fresh copy of the app. Remember
  // enough to re-check that exact test without storing a push URL or token.
  function clearTest() {
    localStorage.removeItem(pendingKey);
    return false;
  }

  function pending() {
    try {
      const record = JSON.parse(localStorage.getItem(pendingKey));
      if (!record) return false;
      const age = Date.now() - record.at;
      if (Number.isSafeInteger(record.at) && age >= 0 && age < testWindow) return record;
      return clearTest();
    } catch {
      return false;
    }
  }

  async function fingerprint(device, endpoint, at) {
    const bytes = new TextEncoder().encode(JSON.stringify([origin, device, endpoint, at]));
    return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))));
  }

  async function verifiedTest() {
    const record = pending();
    if (!record || !manager) return false;
    if (Notification.permission !== 'granted') return clearTest();
    const device = deviceId();
    const sub = await manager.getSubscription().catch(() => {
      throw Error('unavailable');
    });
    const endpoint = endpointOf(sub);
    if (!endpoint || record.id !== (await fingerprint(device, endpoint, record.at))) return clearTest();
    if (pending()?.id !== record.id) return false;
    return { device, endpoint };
  }

  async function resume() {
    return !!(await verifiedTest());
  }

  function hasDevice() {
    try {
      return !!localStorage.getItem(storageKey);
    } catch {
      return false;
    }
  }

  async function post(path, body) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const base = new URL(origin);
      if (base.protocol !== 'https:' || base.origin !== origin || !capability) throw Error();
      const response = await fetch(origin + '/' + path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + capability },
        body: JSON.stringify(body),
        cache: 'no-store',
        credentials: 'omit',
        redirect: 'error',
        referrerPolicy: 'no-referrer',
        signal: controller.signal,
      });
      if (response.status === 409 || response.status === 410) throw Error('stale');
      if (!response.ok) throw Error();
      return await response.json();
    } catch (error) {
      if (error.message === 'stale') throw error;
      throw Error(navigator.onLine === false ? 'offline' : 'unavailable');
    } finally {
      clearTimeout(timer);
    }
  }

  // Do not await anything before calling the task. Safari needs subscribe()
  // in the original tap, even if preparing the screen took several seconds.
  const exclusive = (task) => async () => {
    if (busy) throw Error('busy');
    busy = true;
    try {
      return await task();
    } finally {
      busy = false;
    }
  };

  async function prepare() {
    checkSupport();
    if (Notification.permission === 'denied') throw Error('denied');
    deviceId();
    const [push, config] = await Promise.all([pushManager(), post('config', {})]);
    if (!/^[A-Za-z0-9_-]{87}$/.test(config?.key)) throw Error('unavailable');
    const key = atob(config.key.replaceAll('-', '+').replaceAll('_', '/') + '=');
    if (key.charCodeAt(0) !== 4) throw Error('unavailable');
    applicationServerKey = Uint8Array.from(key, (c) => c.charCodeAt(0));
    manager = push;
    return ok();
  }

  async function subscribe() {
    clearTest();
    if (!manager) throw Error('retest');
    if (Notification.permission === 'denied') throw Error('denied');
    const device = deviceId();
    let subscription;
    try {
      subscription = await manager.subscribe({ userVisibleOnly: true, applicationServerKey });
    } catch (error) {
      if (error.name === 'NotAllowedError' || Notification.permission === 'denied') throw Error('denied');
      if (error.name === 'InvalidStateError') throw Error('stale');
      throw Error('unavailable');
    }
    const endpoint = endpointOf(subscription);
    if (!endpoint) throw Error('stale');
    return { device, endpoint };
  }

  const test = exclusive(async () => {
    const { device, endpoint } = await subscribe();
    if ((await post('test', { device, endpoint }))?.ok !== true) throw Error('unavailable');
    // In the test-first flow only a separate user confirmation can save.
    const at = Date.now();
    const id = await fingerprint(device, endpoint, at);
    try {
      localStorage.setItem(pendingKey, JSON.stringify({ at, id }));
      if (pending()?.id !== id) throw Error();
    } catch {
      throw Error('storage');
    }
    return ok();
  });

  const enable = exclusive(async () => {
    const tested = await verifiedTest();
    if (!tested) throw Error('retest');
    if ((await post('save', { ...tested, times }))?.ok !== true) throw Error('unavailable');
    clearTest();
    return ok();
  });

  async function inspect() {
    const push = await pushManager();
    const sub = await push.getSubscription().catch(() => {
      throw Error('unavailable');
    });
    const endpoint = endpointOf(sub);
    const id = deviceId();
    const result = await post('status', { device: id, ...(endpoint ? { endpoint } : {}) });
    if (!Array.isArray(result?.times)) throw Error('unavailable');
    if (result.times.length || Notification.permission !== 'granted') clearTest();
    if (
      result.times.length &&
      (Notification.permission !== 'granted' ||
        !endpoint ||
        result.current !== true ||
        result.times.join() !== times.join())
    )
      throw Error('stale');
    return { times: result.times, device: id, endpoint };
  }

  async function status() {
    const { times, endpoint } = await inspect();
    // Older builds could leave a working push subscription with no schedule.
    // Offer setup on that phone, without treating an old test as consent.
    if (!times.length && endpoint && Notification.permission === 'granted' && !pending())
      return { times: [], unfinished: true };
    return { times };
  }

  async function saveAndVerify(device, endpoint) {
    if ((await post('save', { device, endpoint, times }))?.ok !== true) throw Error('unavailable');
    const saved = await inspect();
    if (saved.device !== device || saved.endpoint !== endpoint || !saved.times.length)
      throw Error('unavailable');
    return { times: saved.times };
  }

  // On a dedicated edition an already paired, subscribed device can finish
  // the old test-only setup. Never call subscribe() from a background check.
  async function restore() {
    if (!hasDevice()) return { times: [] };
    if (automatic !== true) return status();
    const current = await inspect();
    if (current.times.length || !current.endpoint || Notification.permission !== 'granted' ||
        localStorage.getItem(disabledKey)) return { times: current.times };

    await prepare();
    const sub = await manager.getSubscription();
    if (endpointOf(sub) !== current.endpoint || deviceId() !== current.device) throw Error('stale');
    // Check the server key where exposed. Older WebKit versions can omit it.
    const key = sub.options?.applicationServerKey;
    if (key) {
      const bytes = new Uint8Array(key);
      if (bytes.length !== applicationServerKey.length ||
          bytes.some((v, i) => v !== applicationServerKey[i])) throw Error('stale');
    }
    if (Notification.permission !== 'granted' || localStorage.getItem(disabledKey))
      return { times: [] };
    return saveAndVerify(current.device, current.endpoint);
  }

  function sync() {
    if (!syncing) {
      syncing = restore().finally(() => { syncing = undefined; });
    }
    return syncing;
  }

  const turnOn = exclusive(async () => {
    if (automatic !== true) throw Error('retest');
    const { device, endpoint } = await subscribe();
    if (Notification.permission !== 'granted') throw Error('denied');
    const current = await inspect();
    if (current.device !== device || current.endpoint !== endpoint) throw Error('stale');
    const result = current.times.length ? { times: current.times } : await saveAndVerify(device, endpoint);
    localStorage.removeItem(disabledKey);
    return result;
  });

  const disable = exclusive(async () => {
    // Keep the decision even if the network or browser fails during removal.
    if (automatic === true) {
      localStorage.setItem(disabledKey, '1');
      // A removal must be the last write even if a save is already in flight.
      if (syncing) await syncing.catch(() => {});
    }
    clearTest();
    const result = await post('remove', { device: deviceId() });
    if (result?.ok !== true) throw Error('unavailable');
    const push = await pushManager();
    try {
      const sub = await push.getSubscription();
      if (sub && !(await sub.unsubscribe()) && (await push.getSubscription())) throw Error();
    } catch {
      throw Error('unavailable');
    }
    return ok();
  });

  return { prepare, test, resume, hasPending: () => !!pending(), hasDevice, enable, disable, status, sync, turnOn };
}

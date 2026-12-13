// Private edition only. The device ID is independent of both family pairing
// and the local checkmarks. The push service never receives the book.
const storageKey = 'daily-reminder-device-v1';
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

export function reminderClient({ origin, capability }) {
  let manager,
    applicationServerKey,
    tested,
    busy = false;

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

  const test = exclusive(async () => {
    tested = null;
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
    if ((await post('test', { device, endpoint }))?.ok !== true) throw Error('unavailable');
    // Acceptance is not delivery. Only the separate user confirmation can save.
    tested = { device, endpoint };
    return ok();
  });

  const enable = exclusive(async () => {
    if (!tested) throw Error('retest');
    if (Notification.permission !== 'granted') throw Error('denied');
    const device = deviceId();
    const sub = await manager.getSubscription().catch(() => {
      throw Error('unavailable');
    });
    if (device !== tested.device || endpointOf(sub) !== tested.endpoint) throw Error('retest');
    if ((await post('save', { ...tested, times }))?.ok !== true) throw Error('unavailable');
    tested = null;
    return ok();
  });

  async function status() {
    const push = await pushManager();
    const sub = await push.getSubscription().catch(() => {
      throw Error('unavailable');
    });
    const endpoint = endpointOf(sub);
    const result = await post('status', { device: deviceId(), ...(endpoint ? { endpoint } : {}) });
    if (!Array.isArray(result?.times)) throw Error('unavailable');
    if (
      result.times.length &&
      (Notification.permission !== 'granted' ||
        !endpoint ||
        result.current === false ||
        result.times.join() !== times.join())
    )
      throw Error('stale');
    return { times: result.times };
  }

  const disable = exclusive(async () => {
    tested = null;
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

  return { prepare, test, enable, disable, status };
}

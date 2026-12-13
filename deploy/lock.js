import { localMedia } from './js/book-storage.js';
import { validate } from './js/chapters.js';
const ref = 'family-reader-v1';
const requested = location.hash.slice(1);
let pending = new URL(location.href).searchParams.get('reminder') === '1';
let receivedAt = /^bell=\d{13}$/.test(requested) ? Number(requested.slice(5)) : null;
let companion;
if (location.hash || pending) history.replaceState(null, '', location.pathname);
navigator.serviceWorker?.addEventListener('message', (event) => {
  if (event.data?.type !== 'open-reminder') return;
  receivedAt = event.data.receivedAt;
  if (companion) companion.open(receivedAt);
  else pending = true;
});
const form = document.querySelector('#unlock');
const message = document.querySelector('#message');
const input = document.querySelector('#invite');
const remember = document.querySelector('#remember');
const submit = form.querySelector('button');
const show = (text = '') => {
  form.hidden = false;
  message.textContent = text;
  submit.disabled = false;
};
let key;
async function unlock(invite) {
  submit.disabled = true;
  try {
    if (invite) {
      const raw = invite.trim().split('#').pop();
      if (!/^pair=[a-zA-Z0-9_-]{43}$/.test(raw)) throw Error();
      const decoded = atob(raw.substring(5).replaceAll('-', '+').replaceAll('_', '/') + '=');
      key = await crypto.subtle.importKey(
        'raw',
        Uint8Array.from(decoded, (c) => c.charCodeAt(0)),
        'AES-GCM',
        false,
        ['decrypt'],
      );
    } else key = await localMedia(ref).catch(() => null);
    if (!key) return show();
  } catch {
    return show('پیوند را بررسی کنید. · Check the complete pairing link.');
  }
  let bytes;
  try {
    const r = await fetch('./book.bin', { redirect: 'error' });
    if (!r.ok) throw Error();
    bytes = new Uint8Array(await r.arrayBuffer());
  } catch {
    return show('دوباره وصل شوید. · Reconnect and open the book again.');
  }
  let reminders;
  try {
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: bytes.subarray(0, 12) },
      key,
      bytes.subarray(12),
    );
    const data = new TextDecoder().decode(plain);
    reminders = validate(JSON.parse(data)).reminders;
    document.querySelector('#edition').textContent = data;
  } catch {
    return show('پیوند را بررسی کنید. · This device needs the current family link.');
  }
  if (invite && remember.checked) {
    try {
      await localMedia(ref, key);
      navigator.storage?.persist?.().catch(() => {});
    } catch {
      alert('ذخیره نشد. · This browser cannot remember the device. Keep your private link.');
    }
  }
  input.value = '';
  form.remove();
  try {
    const { installCompanion } = await import('./js/book.js');
    if (reminders) {
      const { mountReminders } = await import('./reminders.js');
      companion = mountReminders(reminders);
      installCompanion(companion);
      if (pending) companion.open(receivedAt);
    }
  } catch {
    const app = document.querySelector('#app');
    if (!app.querySelector('.hero')) app.textContent = 'دوباره باز کنید. · Please reopen the game.';
    else app.append('یادآورها در دسترس نیستند. · Reminders unavailable. Please reopen.');
  }
}
// A pairing link can also be opened in the tab already showing the lock screen.
window.addEventListener('hashchange', () => {
  if (!location.hash.startsWith('#pair=')) return;
  const invite = location.hash.slice(1);
  history.replaceState(null, '', location.pathname);
  if (form.isConnected) unlock(invite);
});
form.addEventListener('submit', (e) => {
  e.preventDefault();
  unlock(input.value);
});
if ('serviceWorker' in navigator)
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {});
unlock(requested.startsWith('pair=') ? requested : '');

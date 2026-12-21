import { soundtrack } from './music.js';
import { createGameAudio } from './game-audio.js';
import { h } from './ui.js';
import { speak as read, stopSpeech, useEditionVoices } from './narration.js';
import { sample, validate } from './chapters.js';
import { localMedia } from './book-storage.js';
import { familyWords } from '../family-words.js';
import { familyAlbum } from '../family-album.js';
import { arcade } from './arcade.js';
import { games } from './game-list.js';
import { glyph } from './tiles.js';

const app = document.querySelector('#app');
const source = document.querySelector('#edition');
let embedded = source && JSON.parse(source.textContent);
const audio = createGameAudio();
let library, music, book, state, companion, home, saved, track, leave, warning = false;
const key = () => 'story-v1-' + book.id;
const savedKey = () => 'my-words-v1-' + book.id;
const t = pair => Array.isArray(pair) ? pair[state.lang] : pair;
const num = value => value.toLocaleString(t(['fa', 'en']));
const speak = (text, automatic = false) => { if (!automatic || state.sound) read(text); };
const button = (label, onClick, cls = '', attrs = {}) =>
  h('button', {type:'button', class:cls, onClick, ...attrs}, t(label));
const labelled = (icon, text, fn, cls) =>
  button(h('span', {class:'with-icon'}, glyph(icon), t(text)), fn, cls);
const title = ['به خاطر بسپار', 'Keep in Mind'];
const preferences = ['تنظیمات', 'Settings'];
const family = ['یادداشت برای شما', 'A note for you'];

function load(id, initial) {
  try { return JSON.parse(localStorage.getItem(id)) ?? initial; }
  catch { return initial; }
}
function store(id, data) {
  try { localStorage.setItem(id, JSON.stringify(data)); }
  catch {
    warning = true;
    const message = app.querySelector('.save-warning');
    if (message) message.hidden = false;
  }
}
const save = () => store(key(), state);

function stop() {
  stopSpeech();
  if (track) {
    track.pause();
    track.remove();
    URL.revokeObjectURL(track.src);
    track = null;
  }
}
function frame(name, redraw, content, cls = '') {
  leave?.();
  leave = null;
  stop();
  const root = document.documentElement;
  root.lang = t(['fa', 'en']);
  root.dir = t(['rtl', 'ltr']);
  for (const field of ['large', 'contrast', 'dark']) root.classList.toggle(field, !!state[field]);
  root.classList.toggle('illuminated', !!state.art && !state.contrast);
  const start = cls === 'welcome';
  const language = button(t(['English', 'فارسی']), () => {
    state.lang = 1 - state.lang;
    save();
    redraw();
  }, 'plain language', {lang: t(['en','fa']), dir:'auto'});
  const setting = button(glyph('settings'), settings, 'icon', {'aria-label': t(preferences)});
  const heading = h('h1', {class:start ? 'hero' : '',tabindex:-1}, start && glyph('brand'), t(name));
  const header = h('header', {class:'bar'},
    !start && labelled('home', ['خانه', 'Home'], () => home(), 'home'),
    heading, (start || cls === 'playing') && music.control(), language, start && setting);
  app.className = cls;

  app.replaceChildren(header, h('main', {id:'main', tabindex:-1},
    h('p', {class:'save-warning',role:'alert',hidden:!warning},
      t(['ذخیره روی این دستگاه امکان‌پذیر نیست.', 'This device can’t save changes right now.'])), content));
  music.screen(cls === 'playing');
  const shelf = t(book === sample ? title : book.title);
  document.title = t(name) === shelf ? shelf : t(name) + ' · ' + shelf;
  scrollTo(0,0);
  heading.focus({preventScroll:true});
}
const page = (name, redraw, ...content) => frame(name, redraw, content, 'reader');

function openBook(b) {
  book = b;
  useEditionVoices(book, () => {
    const el = document.querySelector('#live');
    el.className = 'voice-status';
    el.textContent = t(['برای این متن صدای جورج موجود نیست.', 'No George recording available for this line.']);
    clearTimeout(el.hide);
    el.hide = setTimeout(() => { el.className = 'sr-only'; el.textContent = ''; }, 4000);
  });
  // Persian first (Ryan, 2026-12-20); English stays one tap away.
  state = { lang:0, large:false, art:true, contrast:false, sound:true, effects:true, ...load(key(),{}) };
  state.lang = state.lang === 0 ? 0 : 1;
  music?.destroy();
  music = soundtrack({t,button,state,save});
  const ids = load(savedKey(), []);
  saved = new Set(Array.isArray(ids) ? ids : []);
  const reader = { book, page, button, t, speak,
    isSaved:id => saved.has(id), savedIds:() => [...saved],
    toggleSaved(id) {
      if (saved.has(id)) saved.delete(id);
      else saved.add(id);
      store(savedKey(), [...saved]);
      return saved.has(id);
    },
  };
  const album = familyAlbum(reader), words = familyWords(reader);
  const shortcuts = () => companion?.shortcut(state.lang);
  library = () =>
    h('nav', {class:'library', 'aria-label': t(['کتاب من', 'My book'])},
      labelled('album', ['عکس‌ها','Photos'], album, 'album'),
      labelled('word', ['واژه‌ها','Words'], words, 'words'),
      labelled('note', ['یادداشت','Family note'], note, 'note'));
  home = arcade({ frame, title, t, num, button, speak, shortcuts, state, save, load, store,
    audio, book, onLeave: fn => { leave = fn; } });
  home();
}

// The private shell supplies its already validated book and shortcuts
// together, avoiding another parse and a second render of all 80 covers.
export function openPrivate(edition, service) {
  embedded = edition;
  companion = service;
  openBook(edition);
}

export function openNewGames() {
  home?.('new');
}

const slots = ['song','second','voice'];
function note() {
  const audio = h('div', {class:'flow'});
  const labels = [book.singers?.[0] || ['آهنگ اول','First recording'],
    book.singers?.[1] || ['آهنگ دوم','Second recording'], ['پیام خانواده','A family message']];
  page(family, note, h('article',{class:'letter flow'},
    h('img',{src:book.cover || 'assets/art/scenes/theme-garden.webp', alt:''}),
    h('h2',{},t(book.greeting)),h('p',{},t(book.closing)),audio,
    book.notes?.map((pair,i) => h('section',{},h('h3',{},t(book.titles[i])),h('p',{},t(pair))))));
  slots.forEach(async (name, i) => {
    const file = await localMedia(book.id + '-' + name).catch(() => null);
    if (!file || !audio.isConnected) return;
    audio.append(button(labels[i], () => {
      stop();
      track = new Audio(URL.createObjectURL(file));
      track.controls = true;
      audio.append(track);
      track.play().catch(() => {});
    }));
  });
}

function settings() {
  const status = h('p', {role:'status'});
  const toggle = (field, label) => button(h('span',{class:'setting-row'},t(label),
    h('span',{},t(state[field] ? ['روشن','On'] : ['خاموش','Off']))), () => {
      const y = scrollY;
      state[field] = !state[field];
      save();
      settings();
      scrollTo(0,y);
      app.querySelector('[data-preference="' + field + '"]').focus({preventScroll:true});
    },'switch', {'aria-pressed':String(!!state[field]), 'data-preference':field});
  const recordings = slots.map((name, i) => {
    const label = [book.singers?.[0] || ['آهنگ اول', 'First recording'],
      book.singers?.[1] || ['آهنگ دوم', 'Second recording'], ['پیام صوتی خانواده','Family voice message']][i];
    const input = h('input',{type:'file',hidden:true,accept:'audio/*',onChange:async () => {
      const f = input.files[0];
      if (!f) return;
      try {
        if (!f.type.startsWith('audio/')) throw Error();
        await localMedia(book.id + '-' + name, f);
        status.textContent = t(['ذخیره شد','Saved']);
      } catch {
        status.textContent = t(['ذخیره نشد. فایل یا فضای دستگاه را بررسی کنید.', 'Couldn’t save. Check the file and storage space.']);
      }
      input.value = '';
    }});
    return [input,button(label, () => input.click())];
  });
  async function remove(all) {
    const question = all ? ['کتاب، پیشرفت و صداها حذف شوند؟','Remove this book, progress and recordings?']
      : ['همهٔ صداها حذف شوند؟','Remove all three recordings?'];
    if (!confirm(t(question))) return;
    try {
      await Promise.all(slots.map(name => localMedia(book.id + '-' + name, null)));
      if (all) {
        await localMedia('book', null);
        for (const id of [key(), savedKey(), 'recent-v1-' + book.id, 'album-page-v1-' + book.id,
          ...games.map(g => 'arcade-v1-' + book.id + '-' + g.id)]) localStorage.removeItem(id);
        openBook(sample);
      } else status.textContent = t(['حذف شد','Removed']);
    } catch { status.textContent = t(['ذخیره نشد', 'Storage unavailable']); }
  }
  page(preferences, settings, h('section', {class:'flow prefs'},
    library(),
    toggle('large',['نوشتهٔ بزرگ‌تر','Larger text']),toggle('dark',['حالت تاریک','Dark mode']),
    toggle('contrast',['کنتراست بالا','High contrast']),toggle('art',['پس‌زمینه‌های ایرانی','Persian backgrounds']),
    toggle('effects',['صدای بازی','Game sounds']),
    labelled('music',['موسیقی','Music'],music.open),
    toggle('sound',['تلفظ خودکار','Read words aloud']),
    !embedded && h('a',{href:'?classic#/things'},t(['کارت‌های من','My cards'])),
    !embedded && h('a',{href:'about.html'},t(['درباره','About'])),
    h('h2',{},t(['کتاب خانوادگی','Family edition'])),
    !embedded && button(['باز کردن کتاب خانوادگی','Import family edition'],importPage),
    h('p',{},t(['فایل‌های صوتی در این دستگاه و در یادداشت خانواده می‌مانند.', 'Play personal recordings in Family note. They stay on this device.'])),
    recordings,status,button(['حذف صداهای شخصی','Remove all recordings'],()=>remove(false),'remove-media'),
    !embedded && book !== sample && button(['برداشتن کتاب از این دستگاه','Remove imported book'],()=>remove(true),'remove-media')));
}
function importPage() {
  const txt = t;
  const status = h('div', { role: 'status' });
  const input = h('input', {
    type: 'file',
    accept: '.json,application/json,text/html,.html',
    hidden: true,
    onChange: async () => {
      const f = input.files[0];
      if (!f) return;
      try {
        if (f.size > 24000000) throw Error();
        status.replaceChildren(txt(['در حال باز کردن…', 'Opening…']));
        const source = await f.text();
        const data = source.trimStart().startsWith('{')
          ? source
          : source.split('<script id="edition" type="application/json">')[1]?.split('</script>')[0];
        const b = validate(JSON.parse(data));
        for (const src of new Set([b.cover, b.scenes, b.tiles, ...b.album.map((a) => a[2])])) {
          const image = new Image();
          image.src = src;
          await image.decode();
        }
        if (!input.isConnected) return;
        if (
          book !== sample &&
          !confirm(state.lang ? 'Replace the book on this device?' : 'کتاب این دستگاه جایگزین شود؟')
        )
          return importPage();
        await localMedia('book', b);
        navigator.storage?.persist?.().catch(() => {});
        openBook(b);
      } catch {
        status.replaceChildren(
          txt([
            'کتاب باز نشد. فایل یا فضای دستگاه را بررسی کنید.',
            'The book could not be opened. Check the file and available storage.',
          ]),
        );
      } finally {
        input.value = '';
      }
    },
  });
  page(
    ['کتاب خانوادگی', 'Family edition'],
    importPage,
    h('p',{},t(['فایل کتاب را از دستگاه خود انتخاب کنید.', 'Choose the family book saved on this device.'])),
    input,button(['انتخاب فایل','Choose file'], () => input.click(), 'primary'),status,
  );
}

async function boot() {
  if (embedded) return openBook(validate(embedded));
  let b;
  try {
    const saved = await localMedia('book');
    if (saved) b = validate(saved);
  } catch { warning = true; }
  openBook(b || sample);
  if (new URL(location.href).searchParams.get('newgames') === '1') {
    history.replaceState(null, '', location.pathname);
    openNewGames();
  }
  if (!b && location.hash === '#family') importPage();
  if ('serviceWorker' in navigator && location.protocol === 'https:')
    navigator.serviceWorker.register('sw.js', {type:'module',updateViaCache:'none'}).then(applyUpdates).catch(() => {});
}
// A new release waits while a game is open, so a board is never swapped
// mid-play. A phone's Home Screen app is rarely closed for good, so waiting
// for every window to close could hold an update back for weeks. Instead the
// new release takes over, and the page reloads, once the player is back on
// Home with nothing open. Coming back to the app also checks for a release.
function applyUpdates(reg) {
  // A first visit gains its worker without a reload; later releases reload.
  let claimed = !!navigator.serviceWorker.controller, reloading = false;
  const idle = () => !document.querySelector('.game-area, dialog[open]') && document.visibilityState === 'visible';
  const tryApply = () => {
    if (reg.waiting && claimed && idle()) reg.waiting.postMessage({type:'apply-update'});
  };
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!claimed) { claimed = true; return; }
    if (reloading) return;
    reloading = true;
    location.reload();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') reg.update().catch(() => {});
    tryApply();
  });
  setInterval(tryApply, 4000);
  tryApply();
}
window.addEventListener('pagehide',stop);
if (source) boot();

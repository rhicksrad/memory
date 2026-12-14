import { h } from './js/ui.js';

const title = ['آلبوم عکس', 'Photo album'];
const all = ['همهٔ عکس‌ها', 'All photos'];
const words = ['واژه‌های عکس', 'Photo words'];
const saved = ['واژه‌های ذخیره‌شدهٔ عکس‌ها', 'Saved photo words'];
const back = ['بازگشت به عکس', 'Back to photo'];
const enlarge = ['بزرگ کردن عکس', 'Enlarge photo'];

export function familyAlbum({ book, page, button, t, speak, toggleSaved, isSaved, savedIds }) {
  const key = 'album-page-v1-' + book.id;
  const groups = book.album.map((_, i) => (book.photoWords?.[i] || []).map((line, j) =>
    ({ line, i, j, id: 'photo-' + i + '-' + j })));
  const byId = new Map(groups.flat().map(item => [item.id, item]));
  const image = (i, alt = '') => h('img', {
    src: book.album[i][2] || 'assets/art/scenes/' + book.art[i ? 0 : 5] + '.webp', alt,
  });
  const layout = (...items) => h('section', { class: 'fa-album' }, ...items);
  const row = (...items) => h('div', { class: 'fa-row' }, ...items);
  let pos = 0, storyOpen = false;

  function go(i) {
    pos = i;
    storyOpen = false;
    try { localStorage.setItem(key, String(i)); } catch { /* Still keep the page in memory. */ }
    show();
  }

  function navigation(index, count, move, isWord = false) {
    const prev = button(isWord ? ['واژهٔ قبلی', 'Previous word'] : ['عکس قبلی', 'Previous photo'],
      () => move(index - 1), 'fa-prev');
    const next = button(isWord ? ['واژهٔ بعدی', 'Next word'] : ['عکس بعدی', 'Next photo'],
      () => move(index + 1), 'fa-next');
    prev.disabled = index === 0;
    next.disabled = index + 1 === count;
    const locale = t(['fa', 'en']);
    return row(prev, h('span', { dir: 'ltr' }, (index + 1).toLocaleString(locale) + ' / ' + count.toLocaleString(locale)), next);
  }

  function view(i) {
    const close = () => dialog.close();
    const dialog = h('dialog', { class: 'fa-viewer', 'aria-label': t(title), onClose: () => dialog.remove() },
      button(['بستن', 'Close'], close, 'fa-close'), image(i, t(book.album[i])));
    dialog.addEventListener('click', e => { if (e.target.tagName === 'IMG') close(); });
    document.body.append(dialog);
    dialog.showModal();
  }

  function index() {
    page(all, index, layout(button(back, show, 'fa-back'),
      h('div', { class: 'fa-grid' }, book.album.map((entry, i) => {
        const img = image(i);
        img.loading = 'lazy';
        const tile = button(h('span', {}, img, t(book.albumLabels?.[i] || entry)), () => go(i), 'fa-thumb');
        if (pos === i) tile.setAttribute('aria-current', 'true');
        return tile;
      }))));
  }

  function photo(i, action, label, cls) {
    const control = button(image(i, t(book.album[i])), action, cls);
    control.setAttribute('aria-label', t(label));
    control.append(h('span', { class: 'fa-lens' }, t(label)));
    return control;
  }

  function show() {
    const entry = book.album[pos];
    const favorites = savedIds().map(id => byId.get(id)).filter(Boolean);
    const pins = (book.photoPins?.[pos] || []).map(j => {
      const [x, y] = book.photoFocus[pos][j];
      const label = t(groups[pos][j].line);
      const pin = button('', () => detail(groups[pos], j, true), 'fa-pin');
      pin.dataset.detail = j;
      pin.setAttribute('aria-label', label);
      pin.title = label;
      pin.style.left = 'clamp(22px, ' + x + '%, 100% - 22px)';
      pin.style.top = 'clamp(22px, ' + y + '%, 100% - 22px)';
      return pin;
    });
    page(title, show, layout(
      h('div', { class: 'fa-frame' }, photo(pos, () => view(pos), enlarge, 'fa-photo'), pins),
      h('p', { class: 'fa-caption' }, t(entry)),
      navigation(pos, book.album.length, go),
      row(button(all, index, 'fa-all'), groups[pos].length ? button(words, () => detail(groups[pos], 0), 'fa-words') : null),
      entry[3] && h('details', { class: 'fa-story', open: storyOpen,
        onToggle: e => { if (e.target.isConnected) storyOpen = e.target.open; } },
        h('summary', {}, t(['داستان این عکس', 'The story behind it'])), h('p', {}, t(entry[3]))),
      favorites.length ? button(saved, () => detail(favorites, 0, false, true), 'fa-saved') : null,
    ));
  }

  function spoken(pair) {
    const content = h('span');
    const play = button(content, () => speak(pair[1]), 'fa-speak');
    play.setAttribute('aria-label', t(['شنیدن انگلیسی', 'Listen in English']) + ' · ' + pair[1]);
    const flip = button('', () => update(content.lang === 'fa'), 'fa-flip');
    function update(en) {
      content.lang = en ? 'en' : 'fa';
      content.dir = en ? 'ltr' : 'rtl';
      content.textContent = pair[+en];
      flip.lang = en ? 'fa' : 'en';
      flip.textContent = en ? 'فا' : 'EN';
      flip.setAttribute('aria-label', t(en ? ['نمایش فارسی', 'Show Farsi'] : ['نمایش انگلیسی', 'Show English']));
    }
    update(t(['fa', 'en']) === 'en');
    return row(play, flip);
  }

  function detail(list, n, zoomed = false, favorites = false) {
    const { i, j, id, line } = list[n];
    const redraw = () => detail(list, n, zoomed, favorites);
    const focus = book.photoFocus?.[i]?.[j];
    const frame = photo(i, () => {
      if (!focus) return view(i);
      zoomed = !zoomed;
      redraw();
    }, !focus ? enlarge : zoomed ? ['عکس کامل', 'Whole photo'] : ['از نزدیک', 'Look closer'], 'fa-detail');
    if (focus && zoomed) {
      const [x, y, scale] = focus;
      // Center the chosen point as far as the edges of the photo allow.
      const origin = p => Math.max(0, Math.min(100, (p * scale - 50) / (scale - 1))) + '%';
      frame.classList.add('fa-zoomed');
      Object.assign(frame.querySelector('img').style, {
        transformOrigin: origin(x) + ' ' + origin(y), transform: 'scale(' + scale + ')',
      });
    }
    const save = button('', () => mark(toggleSaved(id)), 'fa-save');
    function mark(on) {
      save.setAttribute('aria-pressed', String(on));
      save.textContent = on ? '♥ ' + t(['ذخیره شد', 'Saved']) : '♡ ' + t(['ذخیرهٔ واژه', 'Save word']);
    }
    mark(isSaved(id));
    page(favorites ? saved : words, redraw, layout(
      row(button(back, () => go(i), 'fa-back'), save), frame,
      spoken(line), spoken(line.slice(2)),
      navigation(n, list.length, k => detail(list, k, zoomed, favorites), true),
    ));
  }

  return function open() {
    try {
      const page = Number(localStorage.getItem(key));
      if (Number.isInteger(page) && book.album[page]) pos = page;
    } catch { /* Storage is optional. */ }
    storyOpen = false;
    show();
  };
}

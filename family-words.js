import { h } from './js/ui.js';
import { icon } from './js/icons.js';
import { topics } from './js/catalog.js';
import { first, painting, vocabulary, wordMatches } from './js/everyday.js';

const find = ['پیدا کردن واژه', 'Find a word'];
const mine = ['واژه‌های من', 'My words'];
const browse = ['مرور موضوع‌ها', 'Browse by topic'];
const photos = ['واژه‌های عکس‌ها', 'Photo words'];
const back = ['بازگشت', 'Back'];

export function familyWords({ book, page, button, t, speak, toggleSaved, isSaved, savedIds }) {
  // Keep the same IDs as the original dictionary, including its album entries.
  const words = new Map();
  const add = (id, line, photo) => words.set(id, { name: line.slice(0, 2), example: line.slice(2), photo });
  book.words.forEach(([fa, en, , sentence], i) => add(i, [fa, en, book.examples?.[i], sentence]));
  vocabulary.forEach(([fa, en, , sentence, meaning], i) => add(first + i, [fa, en, meaning, sentence]));
  const photoIds = [];
  book.photoWords?.forEach((lines, i) => lines.forEach((line, j) => {
    const id = 'photo-' + i + '-' + j;
    photoIds.push(id);
    add(id, line, i);
  }));
  const all = [...words.keys()];
  const names = all.map(id => words.get(id).name);
  let query, scope;

  function picture(id) {
    const { photo } = words.get(id);
    if (photo != null || (id < first && !book.tiles)) {
      const src = photo != null ? book.album[photo][2] : 'assets/art/' + book.pictures[id] + '.webp';
      return h('img', { class: 'fw-image', alt: '', src, loading: 'lazy' });
    }
    if (id >= first)
      return h('span', { class: 'fw-image fw-painting' }, h('span', { style: painting(id) }));
    return h('span', { class: 'fw-image', style: {
      backgroundImage: 'url(' + book.tiles + ')',
      backgroundPosition: (id % 4) * 100 / 3 + '% ' + Math.floor(id / 4) * 100 / 3 + '%',
    } });
  }

  // A translation changes only this label. The speaker always reads English.
  function line(pair, action, cls, art) {
    let en = !pair[0] || t(['fa', 'en']) === 'en';
    const text = h('span', { class: 'fw-label' });
    const control = button(h('span', { class: 'fw-content' }, art || icon('speaker'), text), action, cls);
    const flip = pair[0] && button('', () => { en = !en; update(); }, 'fw-flip');
    function update() {
      text.lang = en ? 'en' : 'fa';
      text.dir = en ? 'ltr' : 'rtl';
      text.textContent = pair[+en];
      if (!art) control.setAttribute('aria-label', t(['شنیدن انگلیسی', 'Listen in English']) + ' · ' + pair[1]);
      if (!flip) return;
      flip.lang = en ? 'fa' : 'en';
      flip.textContent = en ? 'فا' : 'EN';
      flip.setAttribute('aria-label', t(en ? ['نمایش فارسی', 'Show Farsi'] : ['نمایش انگلیسی', 'Show English']));
    }
    update();
    return h('div', { class: art ? 'fw-tile' : 'fw-line' }, control, flip);
  }

  function detail(ids, index, play = false) {
    const id = ids[index], { name, example } = words.get(id);
    const save = button('', () => mark(toggleSaved(id)), 'fw-save');
    function mark(saved) {
      save.setAttribute('aria-pressed', String(saved));
      save.textContent = saved ? '♥ ' + t(['ذخیره شد', 'Saved']) : '♡ ' + t(['ذخیره', 'Save']);
    }
    mark(isSaved(id));
    const previous = button(['واژهٔ قبلی', 'Previous word'], () => detail(ids, index - 1, true));
    const next = button(['واژهٔ بعدی', 'Next word'], () => detail(ids, index + 1, true));
    previous.disabled = index === 0;
    next.disabled = index + 1 === ids.length;
    page(title(), () => detail(ids, index),
      h('div', { class: 'fw-detail' },
        h('div', { class: 'fw-row' }, button(back, () => list(id)), save),
        picture(id),
        line(name, () => speak(name[1]), 'fw-word'),
        example[1] && line(example, () => speak(example[1]), 'fw-example'),
        h('div', { class: 'fw-row' }, previous, next),
      ),
    );
    if (play) speak(name[1], true);
  }

  function title() {
    if (scope === 'saved') return mine;
    if (scope === 'topics') return browse;
    if (scope === 'photos') return photos;
    return topics[scope]?.title || find;
  }

  function go(next) {
    scope = next;
    list();
  }

  function list(focusId) {
    const grid = h('div', { class: 'fw-grid' });
    const label = t(['جستجو به فارسی یا انگلیسی', 'Search in English or Farsi']);
    const input = h('input', {
      class: 'fw-search', type: 'search', dir: 'auto', placeholder: label, 'aria-label': label,
      value: query, autocomplete: 'off', onInput: () => { query = input.value; update(); },
      onKeydown: e => { if (e.key === 'Enter') input.blur(); },
    });
    function update() {
      if (scope === 'topics') {
        const topic = (key, pair, id) => button(
          h('span', { class: 'fw-content' }, picture(id), t(pair)), () => go(key), 'fw-topic',
        );
        grid.append(...topics.map((item, i) => topic(i, item.title, first + i * 36)));
        if (photoIds.length) grid.append(topic('photos', photos, photoIds[0]));
        return;
      }
      let ids;
      if (scope === 'saved') ids = savedIds().filter(id => words.has(id));
      else if (scope === 'photos') ids = photoIds;
      else if (typeof scope === 'number') ids = all.slice(first + scope * 36, first + (scope + 1) * 36);
      else ids = query.trim() ? wordMatches(names, query).map(i => all[i]) : all.slice(0, first);

      grid.replaceChildren(...ids.map((id, i) => {
        const item = line(words.get(id).name, () => detail(ids, i, true), 'fw-card', picture(id));
        item.dataset.word = id;
        return item;
      }));
      if (!ids.length) grid.append(h('p', { class: 'fw-empty', role: 'status' }, t(scope === 'saved'
        ? ['برای افزودن واژه، آن را باز کنید و ذخیره را بزنید.', 'Open a word and tap Save to keep it here.']
        : ['حروف کمتری بنویسید یا موضوعی را انتخاب کنید.', 'Try fewer letters or browse by topic.'])));
    }
    update();
    const controls = scope === 'home'
      ? [button(browse, () => go('topics'), 'fw-topics'), button(mine, () => go('saved'), 'fw-saved')]
      : [button(back, () => go(typeof scope === 'number' || scope === 'photos' ? 'topics' : 'home'))];
    page(title(), () => list(), h('div', { class: 'fw-list' },
      scope === 'home' && input, h('div', { class: 'fw-row' }, controls), grid,
    ));
    if (focusId != null) grid.querySelector('[data-word="' + focusId + '"] .fw-card')?.focus();
  }

  return () => { query = ''; go('home'); };
}

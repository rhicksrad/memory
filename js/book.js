import { topics } from './catalog.js';
import {
  first,
  sets,
  vocabulary,
  painting,
  daily,
  lesson,
  roundSet,
  exampleParts,
  wordMatches,
  relatedPhoto,
} from './everyday.js';
import {
  sample,
  backdrops,
  groups,
  schedule,
  plan,
  validate,
  tripKey,
  practiceKey,
  switchTrip,
  photoRotation,
} from './chapters.js';
import { localMedia } from './book-storage.js';
import { h, shuffle } from './ui.js';

const root = document.querySelector('#app');
const embedded = JSON.parse(document.querySelector('#edition').textContent);
let book,
  state,
  warning = false,
  audio,
  track,
  playing,
  view;
const key = () => 'story-v1-' + book.id;
const initial = () => ({
  lang: 0,
  large: false,
  contrast: false,
  sound: true,
  minutes: 3,
  round: 0,
  games: 0,
  history: {},
  visits: {},
  trip: null,
});
function save() {
  try {
    localStorage.setItem(key(), JSON.stringify(state));
  } catch {
    warning = true;
  }
}
const txt = (p, cls = '', tag = 'span') =>
  h(
    tag,
    { class: 'text ' + cls },
    [state.lang, 1 - state.lang].map((i) =>
      p[i] ? h('span', { lang: i ? 'en' : 'fa', dir: i ? 'ltr' : 'rtl' }, p[i]) : null,
    ),
  );
const btn = (label, click, cls = '', attrs = {}) =>
  h(
    'button',
    { type: 'button', class: cls, onClick: click, ...attrs },
    Array.isArray(label) ? txt(label) : label,
  );
const row = (...kids) => h('div', { class: 'row' }, kids);
function icon(name) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  el.setAttribute('viewBox', '0 0 24 24');
  el.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(el.namespaceURI, 'path');
  path.setAttribute(
    'd',
    {
      heart: 'M12 21 3.5 12.4C-1 7.5 5.3 0 10.5 4.9L12 6.4 13.5 4.9C18.7 0 25 7.5 20.5 12.4Z',
      bookmark: 'M6 3H18V21L12 17L6 21Z',
      clock: 'M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12 M12 6V12L16 15',
      search: 'M16 16L22 22 M18 10A8 8 0 1 1 2 10A8 8 0 1 1 18 10',
      letter: 'M2 5H22V19H2Z M2 5L12 13L22 5',
      grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
      shrink: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6M7 10h6',
      zoom: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6M7 10h6M10 7v6',
      home: 'M2 11 12 3 22 11 M5 9V21H10V14H14V21H19V9',
      settings:
        'M3 7H8 M13 7H21 M3 17H13 M18 17H21 M8 7a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0 M13 17a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0',
      sound: 'M3 9H7L12 5V19L7 15H3Z M16 8Q20 12 16 16 M19 5Q26 12 19 19',
      play: 'M6 4 20 12 6 20Z',
    }[name],
  );
  el.append(path);
  return el;
}
const symbol = (name, p, fn) => btn(icon(name), fn, 'icon', { 'aria-label': p[state.lang] });
function stop() {
  window.speechSynthesis?.cancel();
  if (track) {
    track.pause();
    track.remove();
    URL.revokeObjectURL(track.src);
    track = null;
  }
  playing?.disconnect();
  playing = null;
}
// Actions occupy a separate row so long translations never displace navigation.
function actions(...buttons) {
  return h('div', { class: 'play-actions' }, buttons);
}
const topicScenes = ['bazaar', 'tea', 'courtyard', 'home', 'orchard', 'garden', 'coast', 'guests'];
const gameScenes = ['tea', 'dinner', 'coast', 'bazaar', 'music', 'album'];
function setting() {
  if (state.contrast) return 'night';
  if (view === myWords || view === savedCard) return 'orchard';
  if (view === run) {
    const { scene, set } = state.trip.tasks[state.trip.at];
    return set == null ? gameScenes[scene] : topicScenes[Math.floor(set / 6)];
  }
  if (view === shelves || view === spread || (view === lookup && returnGrid === spread))
    return topicScenes[selectedTopic];
  if ([browse, albumIndex, photoWords, wordMemory, note, finish].includes(view)) return 'album';
  if ([pictures, recentWords, lookup, library].includes(view)) return 'terrace';
  if (view === places) return 'garden';
  return 'courtyard';
}
function page(title, ...body) {
  stop();
  const main = view === home;
  const inGame = [
    run,
    finish,
    browse,
    albumIndex,
    pictures,
    recentWords,
    myWords,
    savedCard,
    lookup,
    places,
    library,
    shelves,
    spread,
    photoWords,
    wordMemory,
    note,
  ].includes(view);
  root.classList.toggle('welcome', main);
  root.classList.toggle('playing', inGame);
  const controls = body.at(-1)?.classList?.contains('play-actions') ? body.pop() : null;
  const html = document.documentElement;
  const [path, focalPoint] = backdrops[setting()];
  const paintingURL = new URL('assets/art/' + path + '.webp', document.baseURI);
  html.style.setProperty('--painting', 'url("' + paintingURL.href + '")');
  html.style.setProperty('--focus', focalPoint + '%');
  html.dir = state.lang ? 'ltr' : 'rtl';
  html.lang = state.lang ? 'en' : 'fa';
  html.className = [state.large ? 'large' : '', state.contrast ? 'contrast' : ''].join(' ');
  const top = h(
    'header',
    {},
    main
      ? symbol('settings', ['تنظیمات', 'Settings'], settings)
      : btn(h('span', { class: 'home' }, icon('home'), state.lang ? 'Home' : 'خانه'), home, 'plain'),
    inGame ? txt(title, 'brand', 'h1') : txt(book.title, 'brand'),
    btn(
      state.lang ? 'فارسی' : 'English',
      () => {
        state.lang = 1 - state.lang;
        save();
        view();
      },
      'plain',
      { lang: state.lang ? 'fa' : 'en' },
    ),
  );
  const content = [
    warning
      ? txt(
          ['ذخیره‌سازی ممکن نیست. می‌توانید بازی کنید.', 'Saving unavailable. You can still play.'],
          'notice',
        )
      : null,
    ...body,
  ];
  root.replaceChildren(
    top,
    h(
      'main',
      { id: 'main' },
      title && !inGame ? txt(title, 'heading', 'h1') : null,
      inGame ? h('div', { class: 'play-body' }, content) : content,
      controls,
    ),
  );
  scrollTo(0, 0);
  const focus = root.querySelector('h1') || root.querySelector('main');
  focus.tabIndex = -1;
  focus.focus({ preventScroll: true });
}
function banner(i) {
  return h('div', { class: 'banner' }, art(i));
}
function art(i) {
  return book.scenes
    ? h('span', {
        class: 'scene',
        style: {
          backgroundImage: 'url(' + book.scenes + ')',
          backgroundPosition: (i % 2) * 100 + '% ' + Math.floor(i / 2) * 50 + '%',
        },
      })
    : h('img', { alt: '', class: 'scene', src: 'assets/art/scenes/' + book.art[i] + '.webp' });
}
const wordAt = (id) => (id < first ? book.words[id] : vocabulary[id - first]);
const titleFor = (task) =>
  task.review
    ? ['یک واژهٔ آشنا', 'A familiar word']
    : task.set == null
      ? book.titles[task.scene]
      : sets[task.set].title;
const pool = (task) => (task.set == null ? groups[task.scene] : sets[task.set].ids);
function tile(i, alt = true) {
  const lang = state.lang ? 'en' : 'fa';
  const a = alt ? wordAt(i)[state.lang] : '';
  if (i >= first)
    return h(
      'span',
      { class: 'tile painting', role: alt ? 'img' : null, 'aria-label': a || null, lang },
      h('span', { style: painting(i) }),
    );
  return book.tiles
    ? h('span', {
        class: 'tile',
        role: alt ? 'img' : null,
        'aria-label': a || null,
        lang,
        style: {
          backgroundImage: 'url(' + book.tiles + ')',
          backgroundPosition: ((i % 4) * 100) / 3 + '% ' + (Math.floor(i / 4) * 100) / 3 + '%',
        },
      })
    : h('img', { class: 'tile', lang, alt: a, src: 'assets/art/' + book.pictures[i] + '.webp' });
}
// Browsing family photos should never reset a game that is in progress.
let photoPage;
function browse() {
  view = browse;
  album(photoPage);
}
const albumKey = () => 'album-page-v1-' + book.id;
const allPhotos = ['همهٔ عکس‌ها', 'All photos'];
function openAlbum() {
  let pos = 0;
  try {
    const saved = Number(localStorage.getItem(albumKey()));
    if (Number.isInteger(saved) && book.album[saved]) pos = saved;
  } catch {
    warning = true;
  }
  photoPage = { pos };
  browse();
}
function rememberPhoto(pos) {
  try {
    localStorage.setItem(albumKey(), String(pos));
  } catch {
    warning = true;
  }
}
function albumIndex() {
  view = albumIndex;
  const current = photoPage.pos;
  page(
    allPhotos,
    h(
      'div',
      { class: 'album-index' },
      book.album.map((entry, pos) => {
        const label = book.albumLabels?.[pos] || entry;
        return btn(
          h('span', { class: 'print' }, h('img', { src: entry[2], alt: '' }), txt(label)),
          () => {
            photoPage = { pos };
            rememberPhoto(pos);
            browse();
          },
          'print-button',
          { 'aria-current': pos === current ? 'true' : null },
        );
      }),
    ),
    actions(btn(['بازگشت به عکس', 'Back to photo'], browse, 'primary')),
  );
}
const wordTitle = ['پیدا کردن واژه', 'Find a word'];
const placeTitle = ['بازی‌های دیگر', 'More games'];
function shortcuts() {
  const family = book !== sample;
  const prints = family
    ? Array.from(
        { length: Math.min(3, book.album.length) },
        (_, i) =>
          book.album[
            (state.games + book.album.length - Math.min(3, book.album.length) + i) % book.album.length
          ],
      ).map((entry) => h('img', { src: entry[2], alt: '' }))
    : [art(5)];
  return h(
    'div',
    { class: 'shortcuts' },
    btn(
      h(
        'span',
        { class: 'shortcut' },
        h(
          'span',
          { class: 'samples' },
          [0, 4, 3].map((i) => tile(i, false)),
        ),
        txt(wordTitle),
      ),
      () => {
        query = '';
        resultOffset = 0;
        pictures();
      },
      'word-link',
    ),
    btn(
      h(
        'span',
        { class: 'shortcut' },
        h('span', { class: family ? 'prints' : 'garden' }, prints),
        txt(book.titles[5]),
      ),
      openAlbum,
      'album-button',
    ),
  );
}
function duration() {
  return row(
    ...[3, 5, 10].map((m) =>
      btn(
        [String(m).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]) + ' دقیقه', m + ' min'],
        () => {
          state.minutes = m;
          save();
          settings();
        },
        'time',
        { 'aria-pressed': String(m === state.minutes) },
      ),
    ),
  );
}
const continueTitle = ['ادامهٔ بازی', 'Continue playing'];
const todayTitle = ['بازی امروز', 'Today’s game'];
function hasGame(id) {
  return tripKey(state.trip) === id || !!state.paused?.[id];
}
function bookmark() {
  return h(
    'span',
    { class: 'bookmark', role: 'img', 'aria-label': ['ادامه دارد', 'In progress'][state.lang] },
    icon('bookmark'),
  );
}
function home() {
  view = home;
  const trip = state.trip;
  const current = trip?.tasks[trip.at];
  // These six panoramas come from the edition. Choose the same one on resume.
  const set = current?.set ?? roundSet(state.round);
  const s =
    current && current.set == null
      ? current.scene
      : book.greetings
        ? [0, 1, 3, 5, 5, 2, 2, 4][Math.floor(set / 6)]
        : 0;

  const hero = h(
    'section',
    { class: 'hero' },
    h('div', { class: 'panorama' }, art(s)),
    h(
      'div',
      { class: 'invitation' },
      txt(current ? titleFor(current) : (book.greetings?.[s] ?? book.greeting), 'heading', 'h1'),
      btn(
        h(
          'span',
          { class: 'launch' },
          icon('play'),
          txt(trip ? continueTitle : ['بازی امروز', 'Play today']),
        ),
        trip ? run : startDaily,
        'primary',
      ),
    ),
  );
  page(
    null,
    hero,
    shortcuts(),
    h(
      'div',
      { class: 'other-games' },
      btn(h('span', { class: 'launch' }, icon('grid'), txt(placeTitle)), places, 'more'),
      trip && tripKey(trip) !== 'daily' ? btn(todayTitle, startDaily, 'today-link') : savedLink(),
    ),
    book === sample ? btn(['باز کردن کتاب خانوادگی', 'Import family edition'], importPage, 'plain') : null,
  );
}
function places() {
  view = places;
  page(
    placeTitle,
    h(
      'div',
      { class: 'places' },
      book.titles.map((title, i) =>
        btn(
          h(
            'span',
            {},
            h('span', { class: 'landscape' }, art(i)),
            txt(title),
            hasGame(practiceKey(i)) ? bookmark() : null,
          ),
          i === 5 ? openAlbum : () => begin(i),
          'place',
          {
            'data-place': i,
          },
        ),
      ),
    ),
  );
}
function startDaily() {
  switchTrip(state, 'daily', () => daily(state.round, state.minutes, state.history));
  save();
  run();
}
function begin(scene, set) {
  switchTrip(state, practiceKey(scene, set), () =>
    set == null ? plan(scene, 3, state.history, state.visits) : lesson(set, state.visits['set' + set] || 0),
  );
  save();
  run();
}
function run() {
  const task = state.trip.tasks[state.trip.at];
  view = run;
  ({ word, tray, find, choice, match, music, album })[task.type](task);
}
const next = ['بعدی', 'Next'];
function advance(credit) {
  const t = state.trip,
    task = t.tasks[t.at];
  if (task.type === 'word' || (task.set != null && task.chosen !== undefined)) {
    const grade = credit ?? Number(!task.assisted && task.chosen === task.id);
    state.history[task.id] = {
      ...schedule(state.history[task.id], task.retry && grade < 0 ? 0 : grade),
      help: grade <= 0,
    };
  }
  if (task.completedRound != null) state.round = task.completedRound + 1;
  t.at++;
  if (
    !task.review &&
    (t.tasks[t.at]?.scene !== task.scene || t.tasks[t.at]?.set !== task.set || t.tasks[t.at]?.review)
  ) {
    const k = task.set == null ? task.scene : 'set' + task.set;
    state.visits[k] = (state.visits[k] || 0) + 1;
  }
  if (t.at === t.tasks.length) {
    state.trip = state.paused?.daily ?? null;
    if (state.trip) delete state.paused.daily;
    state.games++;
    save();
    finish();
  } else {
    save();
    run();
  }
}
const homeLabel = ['بازگشت به خانه', 'Back home'];
const noteTitle = ['برای شما', 'A note for you'];
function note() {
  view = note;
  page(
    noteTitle,
    h('section', { class: 'letter' }, tile(2, false), txt(book.closing, 'prompt')),
    recordings(['voice']),
    actions(btn(back, finish, 'primary')),
  );
}
function finish() {
  view = finish;
  const count = state.games - 1;
  const rotation = photoRotation(book.photoWords);
  const { i: index, j } = rotation.length
    ? rotation[count % rotation.length]
    : { i: count % book.album.length };
  const memory = book.album[index];
  const line = book.photoWords?.[index][j];
  page(
    line ? memory : ['این بار نوبت ماست', 'This time, it’s our turn'],
    memory?.[2]
      ? line
        ? detailPhoto(index, j)
        : albumPhoto(memory)
      : book.cover
        ? h('img', { class: 'photo', src: book.cover, alt: book.title[state.lang] })
        : art(0),
    ...(line
      ? [
          photoLine(line, photoId(index, j)),
          btn(h('span', { class: 'listen' }, icon('letter'), txt(noteTitle)), note, 'note-link'),
        ]
      : [txt(book.closing, 'prompt'), recordings(['voice'])]),
    actions(
      btn(homeLabel, home, 'primary'),
      state.trip ? btn(continueTitle, run) : btn(['یک بازی دیگر', 'Play more'], startDaily),
    ),
  );
}
const photoId = (i, j) => 'photo-' + i + '-' + j;
function photoLine(line, id) {
  const listen = (pair, cls, rate) =>
    window.speechSynthesis
      ? btn(
          h('span', { class: 'listen' }, icon('sound'), txt(pair, cls)),
          () => speak(pair[1], rate),
          'photo-listen',
        )
      : txt(pair, cls);
  return h(
    'div',
    { class: 'photo-line' },
    saveControl(id, listen(line, 'answer', 0.68)),
    listen(line.slice(2), 'phrase', 0.86),
  );
}
let photoIndex, lineIndex, returnTo;
function photoWords() {
  view = photoWords;
  const lines = book.photoWords[photoIndex],
    last = lineIndex === lines.length - 1;
  const turn = (delta) => {
    lineIndex += delta;
    photoWords();
    if (state.sound) speak(lines[lineIndex][1]);
  };
  page(
    ['واژه‌های عکس', 'Photo words'],
    detailPhoto(photoIndex, lineIndex),
    photoLine(lines[lineIndex], photoId(photoIndex, lineIndex)),
    actions(
      btn(
        last
          ? returnTo === pictures
            ? ['نتایج جستجو', 'Results']
            : ['بازگشت به آلبوم', 'Back to album']
          : ['واژهٔ بعدی', 'Next word'],
        last ? returnTo : () => turn(1),
        'primary',
      ),
      returnTo === pictures && lineIndex && !last
        ? btn(['نتایج جستجو', 'Results'], pictures, 'photo-results')
        : null,
      btn(lineIndex ? ['واژهٔ قبلی', 'Previous word'] : back, lineIndex ? () => turn(-1) : returnTo),
    ),
  );
}
function speak(text, rate = 0.84) {
  if (!window.speechSynthesis) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-CA';
  u.rate = rate;
  const local = speechSynthesis.getVoices().filter((v) => v.localService && v.lang.startsWith('en'));
  const voice = local.find((v) => v.lang === 'en-CA') || local.find((v) => v.default) || local[0];
  if (voice) u.voice = voice;
  speechSynthesis.speak(u);
}
// This detour never starts a game or changes the album bookmark.
let linkedPhoto;
function wordMemory() {
  view = wordMemory;
  const { i, j, origin } = linkedPhoto;
  page(
    book.albumLabels?.[i] || book.album[i],
    detailPhoto(i, j),
    photoLine(book.photoWords[i][j], photoId(i, j)),
    actions(
      btn(
        origin === run ? ['بازگشت به بازی', 'Back to game'] : ['بازگشت به واژه', 'Back to word'],
        origin,
        'primary',
      ),
    ),
  );
}
function illustration(id, revealed = false) {
  const match = revealed && relatedPhoto(book.photoWords, wordAt(id));
  const origin = view;
  const link = match
    ? btn(
        h(
          'span',
          { class: 'memory-title' },
          h('img', { src: book.album[match.i][2], alt: '' }),
          txt(['عکس ما', 'Our photo']),
        ),
        () => {
          linkedPhoto = { ...match, origin };
          wordMemory();
          if (state.sound) speak(book.photoWords[match.i][match.j][3]);
        },
        'memory-link',
      )
    : null;
  return h(
    'div',
    { class: 'picture-space' + (link ? ' linked' : '') },
    h('div', { class: 'object' }, tile(id)),
    link,
  );
}
function board(cards, layout = '') {
  return h('div', { class: 'board ' + layout }, h('div', { class: 'grid' }, cards));
}
// Picture lookup is independent of recall practice. No history or credit changes.
let selectedWord,
  selectedTopic,
  selectedSet,
  query = '',
  resultOffset = 0,
  wordList,
  returnGrid;
// The lookup shelf stores local IDs only. Searching never writes a query or awards credit.
const recentKey = () => 'recent-v1-' + book.id;
const recentTitle = ['واژه‌های اخیر', 'Recent words'];
let recent = [];
function rememberWord(id) {
  if (id === recent[0]) return;
  recent = [id, ...recent.filter((other) => other !== id)].slice(0, 12);
  try {
    localStorage.setItem(recentKey(), JSON.stringify(recent));
  } catch {
    warning = true;
  }
}
// A short, ungraded look through chosen words. Snapshot one page so removing
// a heart doesn't skip a card, move a button or disturb a paused game.
const myTitle = ['واژه‌های من', 'My words'];
const savedKey = () => 'my-words-v1-' + book.id;
const perPage = 6;
let savedIds, photoEntries, shelfOffset, review;
function saveControl(id, content) {
  const heart = btn(
    null,
    () => {
      if (savedIds.includes(id)) savedIds = savedIds.filter((other) => other !== id);
      else savedIds.unshift(id);
      refresh();
      try {
        localStorage.setItem(savedKey(), JSON.stringify(savedIds));
      } catch {
        warning = true;
        document.querySelector('#live').textContent = ['ذخیره‌سازی ممکن نیست.', 'Saving unavailable.'][
          state.lang
        ];
      }
    },
    'save-word',
  );
  function refresh() {
    const on = savedIds.includes(id);
    const label = (on ? ['ذخیره شد', 'Saved'] : ['ذخیره', 'Save'])[state.lang];
    heart.setAttribute('aria-pressed', String(on));
    heart.setAttribute('aria-label', ['ذخیره در واژه‌های من', 'Save to My words'][state.lang]);
    heart.replaceChildren(icon('heart'), h('span', {}, label));
  }
  refresh();
  return h('div', { class: 'save-row' }, content, heart);
}
function savedLink() {
  if (!savedIds.length) return null;
  return btn(
    h('span', { class: 'listen' }, icon('heart'), txt(myTitle)),
    () => {
      query = '';
      resultOffset = 0;
      shelfOffset = 0;
      myWords();
    },
    'saved-link',
  );
}
function myWords() {
  if (!savedIds.length) return pictures();
  view = myWords;
  shelfOffset = Math.min(shelfOffset, Math.floor((savedIds.length - 1) / perPage) * perPage);
  const ids = savedIds.slice(shelfOffset, shelfOffset + perPage);
  const start = (pos, practise) => {
    review = { ids, pos, practise, shown: !practise };
    savedCard();
    if (review.shown && state.sound) speak(savedPair(ids[pos])[1]);
  };
  const turn = (delta) => {
    shelfOffset += delta;
    myWords();
  };
  page(
    myTitle,
    h(
      'div',
      { class: 'keepsakes' + (ids.length <= 3 ? ' few' : '') },
      ids.map((id, pos) => {
        const photo = photoEntries.get(id);
        const art = photo
          ? h('img', { class: 'tile', src: book.album[photo.i][2], alt: '' })
          : tile(id, false);
        return btn(
          h('span', { class: 'keepsake' }, thumbnail(art), txt(savedPair(id))),
          () => start(pos, false),
          'kept-word',
        );
      }),
    ),
    actions(
      btn(['تمرین', 'Practise'], () => start(0, true), 'primary'),
      shelfOffset + perPage < savedIds.length
        ? btn(['صفحهٔ بعد', 'Next page'], () => turn(perPage), 'more-words')
        : null,
      shelfOffset
        ? btn(['صفحهٔ قبل', 'Previous page'], () => turn(-perPage), 'earlier-words')
        : btn(wordTitle, pictures),
    ),
  );
}
const savedPair = (id) => photoEntries.get(id)?.line ?? wordAt(id);
function savedCard() {
  view = savedCard;
  const { ids, pos, shown, practise } = review;
  const id = ids[pos],
    photo = photoEntries.get(id),
    [fa, en] = savedPair(id);
  const more = pos + 1 < ids.length;
  const open = (nextPos, reveal) => {
    review.pos = nextPos;
    review.shown = reveal;
    savedCard();
    if (reveal && state.sound) speak(savedPair(ids[nextPos])[1]);
  };
  page(
    myTitle,
    photo ? detailPhoto(photo.i, photo.j) : illustration(id, shown),
    ...(shown
      ? photo
        ? [photoLine(photo.line, id)]
        : translation(id)
      : [txt([fa, ''], 'answer'), txt(['به انگلیسی چه می‌شود؟', 'What’s this in English?'], 'prompt')]),
    actions(
      !shown
        ? btn(['دیدن پاسخ', 'Show the word'], () => open(pos, true), 'primary')
        : more
          ? btn(['واژهٔ بعدی', 'Next word'], () => open(pos + 1, !practise), 'primary')
          : null,
      btn(savedIds.length ? myTitle : wordTitle, myWords, shown && !more ? 'primary' : ''),
      pos > 0 ? btn(['واژهٔ قبلی', 'Previous word'], () => open(pos - 1, true), 'previous-word') : null,
    ),
  );
}

function recentWords() {
  view = recentWords;
  const entries =
    recent.length <= 3
      ? recent.map((id) =>
          btn(h('span', { class: 'preview-word' }, tile(id, false), txt(wordAt(id))), () =>
            selectWord(id, recent, recentWords),
          ),
        )
      : recent.map(pictureButton);
  page(
    recentTitle,
    h('div', { class: recent.length <= 3 ? 'recent-grid compact-list' : 'recent-grid' }, entries),
    actions(btn(wordTitle, pictures, 'primary')),
  );
}
function selectWord(id, list, origin) {
  if (origin !== recentWords) rememberWord(id);
  selectedWord = id;
  wordList = list;
  returnGrid = origin;
  lookup();
  if (state.sound) speak(wordAt(id)[1]);
}
const topicsTitle = ['موضوع‌ها', 'Topics'];
const back = ['بازگشت', 'Back'];
const shortCaptions = new Map([
  ['کفش پاشنه‌بلند', 'پاشنه بلند'],
  ['کفش ورزشی', 'کتانی'],
  ['چتر ساحلی', 'چتر'],
]);
const thumbnail = (art) => h('span', { class: 'thumbnail' }, art);
function pictureButton(id, _, list) {
  const origin = view;
  // Short labels on picture tiles only. Keep the full word on the listening card.
  const fa = wordAt(id)[0];
  const caption = h(
    'span',
    { class: 'picture-label', lang: 'fa', dir: 'rtl' },
    shortCaptions.get(fa) ?? fa,
  );
  const button = btn(thumbnail(tile(id, false)), () => selectWord(id, list, origin), 'card', {
    'aria-label': wordAt(id)[state.lang],
  });
  button.append(caption);
  return button;
}
function pictures() {
  view = pictures;
  const names = [...book.words, ...vocabulary];
  const photos = [...photoEntries.values()];
  const searchList = names.concat(photos.map((p) => p.line));
  const holder = h('div', { class: 'results' });
  const label = ['جستجو به فارسی یا انگلیسی', 'Search in Farsi or English'][state.lang];
  const input = h('input', {
    type: 'search',
    dir: 'auto',
    placeholder: label,
    'aria-label': label,
    value: query,
    autocomplete: 'off',
    autocapitalize: 'off',
    spellcheck: 'false',
    maxlength: 70,
    enterkeyhint: 'search',
    onInput: () => {
      resultOffset = 0;
      query = input.value;
      update();
    },
    onKeydown: (e) => {
      if (e.key === 'Enter') input.blur();
    },
  });
  const field = h('div', { class: 'search-field' }, icon('search'), input);
  function update() {
    const ids = wordMatches(searchList, query);
    const regular = ids.filter((id) => id < names.length);
    holder.scrollTop = 0;
    holder.replaceChildren();
    if (!query.trim()) {
      holder.className = 'results empty';
      holder.append(h('div', { class: 'picture-index' }, book.words.map((_, id) => id).map(pictureButton)));
      return;
    }
    holder.className = 'results';
    if (!ids.length) {
      holder.append(
        txt(
          ['واژهٔ کوتاه‌تری بنویسید یا از موضوع‌ها انتخاب کنید.', 'Try fewer letters or browse by topic.'],
          'prompt',
        ),
      );
      return;
    }
    holder.append(
      ...ids.map((id) => {
        const photo = photos[id - names.length];
        const open = () => {
          resultOffset = holder.scrollTop;
          if (!photo) return selectWord(id, regular, pictures);
          photoIndex = photo.i;
          lineIndex = photo.j;
          returnTo = pictures;
          photoWords();
          if (state.sound) speak(photo.line[1]);
        };
        return btn(
          h(
            'span',
            { class: 'result' },
            photo ? h('img', { class: 'tile', alt: '', src: book.album[photo.i][2] }) : tile(id, false),
            txt(searchList[id]),
            icon(window.speechSynthesis ? 'sound' : 'zoom'),
          ),
          open,
        );
      }),
    );
  }
  update();
  page(
    wordTitle,
    field,
    holder,
    actions(
      btn(['مرور موضوع‌ها', 'Browse by topic'], library, 'primary'),
      savedLink(),
      recent.length
        ? btn(h('span', { class: 'listen' }, icon('clock'), txt(recentTitle)), recentWords, 'recent-link')
        : null,
    ),
  );
  if (query && resultOffset) holder.scrollTop = resultOffset;
}
function shelfButton(title, id, open, paused = false) {
  return btn(
    h('span', { class: 'shelf' }, tile(id, false), txt(title), paused ? bookmark() : null),
    open,
    'topic',
  );
}
function library() {
  view = library;
  page(
    topicsTitle,
    h(
      'div',
      { class: 'shelves' },
      topics.map((topic, i) =>
        shelfButton(
          topic.title,
          first + i * 36 + [3, 0, 1, 0, 0, 0, 3, 24][i],
          () => {
            selectedTopic = i;
            shelves();
          },
          topic.sets.some((_, j) => hasGame(practiceKey(0, i * 6 + j))),
        ),
      ),
    ),
    actions(
      btn(wordTitle, () => {
        query = '';
        resultOffset = 0;
        pictures();
      }),
    ),
  );
}
function shelves() {
  view = shelves;
  const topic = topics[selectedTopic];
  page(
    topic.title,
    h(
      'div',
      { class: 'shelves sections' },
      topic.sets.map((set, i) => {
        const index = selectedTopic * 6 + i;
        return shelfButton(
          set.title,
          sets[index].ids[0],
          () => {
            selectedSet = index;
            spread();
          },
          hasGame(practiceKey(0, index)),
        );
      }),
    ),
    actions(btn(topicsTitle, library)),
  );
}
function spread() {
  view = spread;
  const set = sets[selectedSet];
  page(
    set.title,
    board(set.ids.map(pictureButton), 'spread'),
    actions(
      btn(
        hasGame(practiceKey(0, selectedSet)) ? continueTitle : ['بازی با این واژه‌ها', 'Play these words'],
        () => begin(0, selectedSet),
        'primary',
      ),
      btn(back, shelves),
    ),
  );
}
function lookup() {
  view = lookup;
  const pos = wordList.indexOf(selectedWord),
    hasNext = pos < wordList.length - 1;
  const grid = btn(
    returnGrid === recentWords
      ? recentTitle
      : query && returnGrid === pictures
        ? ['نتایج جستجو', 'Results']
        : ['همهٔ تصویرها', 'All pictures'],
    returnGrid,
    hasNext ? '' : 'primary',
  );
  page(
    returnGrid === spread ? sets[selectedSet].title : returnGrid === recentWords ? recentTitle : wordTitle,
    illustration(selectedWord, true),
    ...translation(selectedWord),
    actions(
      hasNext
        ? btn(
            ['واژهٔ بعدی', 'Next word'],
            () => selectWord(wordList[pos + 1], wordList, returnGrid),
            'primary',
          )
        : null,
      grid,
      pos > 0
        ? btn(
            ['واژهٔ قبلی', 'Previous word'],
            () => selectWord(wordList[pos - 1], wordList, returnGrid),
            'previous-word',
          )
        : null,
    ),
  );
}
const exampleFor = (id) => (id < first ? book.examples?.[id] : wordAt(id)[4]);
function englishLine(id, blank = false) {
  const [, en, , phrase] = wordAt(id);
  const parts = exampleParts(en, phrase);
  const text = parts
    ? [
        parts[0],
        blank
          ? h('span', { class: 'blank', role: 'img', 'aria-label': 'missing word' })
          : h('strong', {}, parts[1]),
        parts[2],
      ]
    : phrase;
  return h('span', { class: 'english-line', dir: 'ltr', lang: 'en' }, text);
}
function translation(id) {
  const [fa, en, , phrase] = wordAt(id);
  const meaning = exampleFor(id);
  const playLine = (content, spoken, rate, cls) => {
    if (!window.speechSynthesis) return h('div', { class: cls }, content);
    return btn(h('span', { class: 'say-line' }, content, icon('sound')), () => speak(spoken, rate), cls);
  };
  const example = h(
    'span',
    { class: 'example-text' },
    englishLine(id),
    meaning ? h('span', { lang: 'fa', dir: 'rtl' }, meaning) : null,
  );
  return [
    saveControl(id, playLine(txt([fa, en], 'answer'), en, 0.64, 'say-word')),
    playLine(example, phrase, 0.84, 'say-example'),
  ];
}
function sentenceClue(id) {
  return h(
    'div',
    { class: 'sentence-clue' },
    h('span', { lang: 'fa', dir: 'rtl' }, exampleFor(id)),
    englishLine(id, true),
  );
}
function word(task) {
  const { scene, id } = task,
    [fa, en, cue] = wordAt(id);
  const stage = task.stage || 0;
  const reveal = (n) => {
    if (n === 3) rememberWord(id);
    task.stage = n;
    save();
    run();
  };
  page(
    titleFor(task),
    illustration(id, stage === 3),
    ...(stage < 3
      ? [
          stage && exampleFor(id) && exampleParts(en, wordAt(id)[3])
            ? sentenceClue(id)
            : txt(['به انگلیسی چه می‌شود؟', 'What’s this in English?'], 'prompt'),
          stage ? txt([fa, stage === 2 ? en.slice(0, 2) + '…' : ''], 'answer') : null,
          stage === 2 ? txt([cue + '…', ''], 'prompt') : null,
          actions(
            btn(
              ['دیدن پاسخ', 'Show the word'],
              () => {
                reveal(3);
                if (state.sound) speak(en);
              },
              'primary',
            ),
            stage < 2
              ? btn(stage ? ['صدای اول', 'First sound'] : ['راهنمای فارسی', 'Farsi hint'], () => {
                  task.hint = true;
                  reveal(stage + 1);
                })
              : null,
          ),
        ]
      : [
          ...translation(id),
          actions(
            btn(next, () => advance(task.hint ? 0 : 1), 'primary'),
            btn(
              task.retry ? ['فردا مرور کنیم', 'Review tomorrow'] : ['دوباره تمرین کنیم', 'Practise again'],
              () => {
                const t = state.trip;
                const context = {
                  scene: task.review && id < first ? groups.findIndex((g) => g.includes(id)) : scene,
                  set: task.set,
                  id,
                };
                // Put it back shortly, without adding unrelated games to the end.
                if (!task.retry) t.tasks.splice(t.at + 3, 0, { type: 'word', ...context, retry: true });
                advance(-1);
              },
            ),
          ),
        ]),
  );
}
function choose(task, prompt, ids, target, lead) {
  const { scene } = task;
  if (task.chosen !== undefined) {
    const ok = task.chosen === target;
    const more = scene === 1 && task.type === 'choice' && book.supper?.[1 + (task.course || 0)];
    const proceed = () => {
      if (!more) return advance();
      task.course = (task.course || 0) + 1;
      delete task.chosen;
      delete task.order;
      save();
      run();
    };
    const feedback = ok ? ['همین است!', 'That’s the one!'] : ['با هم ببینیم', 'Here it is'];
    page(
      task.set == null ? titleFor(task) : feedback,
      task.set == null ? txt(feedback, 'prompt') : null,
      illustration(target, true),
      ...translation(target),
      actions(
        btn(next, proceed, 'primary'),
        !ok
          ? btn(['دوباره ببینیم', 'Look again'], () => {
              delete task.chosen;
              task.assisted = true;
              save();
              run();
            })
          : null,
      ),
    );
    return;
  }
  const select = (i) => {
    rememberWord(target);
    task.chosen = i;
    save();
    run();
    if (state.sound) speak(wordAt(target)[task.phrase ? 3 : 1]);
  };
  task.order ??= shuffle(ids);
  save();
  page(
    titleFor(task),
    ...(task.phrase
      ? [
          txt(prompt, 'prompt'),
          sentenceClue(target),
          h(
            'div',
            { class: 'phrase-pair' },
            task.order.map((id) =>
              btn(
                h(
                  'span',
                  { class: 'option-content' },
                  tile(id, false),
                  h('span', { lang: 'en', dir: 'ltr' }, wordAt(id)[1]),
                ),
                () => select(id),
                'card',
              ),
            ),
          ),
        ]
      : task.type === 'tray' && task.set != null
        ? [
            txt(prompt, 'prompt'),
            previewTray(
              task.items,
              task.missing,
              task.order.map((i) => btn(tile(i), () => select(i), 'card')),
            ),
          ]
        : [
            lead,
            task.type === 'choice' && !task.course && book.notes ? txt(book.notes[scene], 'sub') : null,
            txt(prompt, 'prompt'),
            board(
              task.order.map((i) => btn(tile(i), () => select(i), 'card')),
              ids.length === 2 ? 'two' : '',
            ),
          ]),
    actions(
      task.type === 'tray'
        ? btn(['دوباره ببینیم', 'Look again'], () => {
            task.hidden = false;
            task.assisted = true;
            save();
            run();
          })
        : null,
      btn(['نشانم بده', 'Show me'], () => select(null)),
    ),
  );
}
function find(task) {
  const word = wordAt(task.id);
  const others = shuffle(pool(task).filter((x) => x !== task.id)).slice(0, 3);
  if (task.phrase) {
    return choose(task, ['کدام واژه جا افتاده؟', 'Which word fits?'], [task.id, others[0]], task.id);
  }
  const hear = window.speechSynthesis
    ? btn(h('span', { class: 'listen' }, icon('sound'), txt(word)), () => speak(word[1], 0.7), 'hear')
    : txt(word, 'answer');
  choose(task, ['کدام تصویر است؟', 'Which picture?'], [task.id, ...others], task.id, hear);
}
function choice(task) {
  const q =
    task.scene === 1 && book.supper?.length ? book.supper[task.course || 0] : book.questions[task.scene];
  choose(task, q, groups[task.scene], q[2], art(task.scene));
}
function previewTray(items, missing, options) {
  const sound = window.speechSynthesis;
  return h(
    'div',
    { class: 'tray preview' },
    items.map((id, index) => {
      if (index === missing)
        return h(
          'div',
          {
            class: 'missing-choices',
            role: 'group',
            'aria-label': ['یکی را انتخاب کنید', 'Choose a picture'][state.lang],
          },
          options,
        );
      const pair = wordAt(id);
      const content = h(
        'span',
        { class: 'preview-word' },
        tile(id, false),
        txt(pair),
        sound ? icon('sound') : null,
      );
      return sound ? btn(content, () => speak(pair[1], 0.72)) : h('div', {}, content);
    }),
  );
}
function tray(task) {
  const ids = pool(task);
  if (task.set != null && !task.items) {
    task.items = shuffle([task.id, ...shuffle(ids.filter((x) => x !== task.id)).slice(0, 2)]);
    task.missing = task.items.indexOf(task.id);
  }
  task.items ??= shuffle(ids).slice(0, 3);
  task.missing ??= task.order ? 0 : Math.floor(Math.random() * 3);
  const show = () =>
    h(
      'div',
      { class: 'tray' },
      task.items.map((id, index) =>
        task.hidden && index === task.missing
          ? h('span', { class: 'tile missing', 'aria-hidden': 'true' }, state.lang ? '?' : '؟')
          : tile(id),
      ),
    );
  if (!task.hidden) {
    save();
    page(
      titleFor(task),
      task.set == null ? banner(task.scene) : null,
      task.set == null && book.notes ? txt(book.notes[task.scene], 'sub') : null,
      txt(
        task.set != null && window.speechSynthesis
          ? ['بزنید و گوش کنید.', 'Tap a picture to hear it.']
          : ['به این سه تصویر نگاه کنید.', 'Take a look at these three.'],
        'prompt',
      ),
      task.set == null ? show() : previewTray(task.items),
      actions(
        btn(
          ['آماده‌ام', 'I’m ready'],
          () => {
            task.hidden = true;
            save();
            run();
          },
          'primary',
        ),
      ),
    );
  } else
    choose(
      task,
      ['کدام تصویر کم است؟', 'Which picture is missing?'],
      [task.items[task.missing], ids.find((i) => !task.items.includes(i))],
      task.items[task.missing],
      task.set == null ? show() : null,
    );
}
// Eight petals around a central star, like the decoration on a tea saucer.
function cardBack() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '-50 -50 100 100');
  svg.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 8; i++) {
    const petal = document.createElementNS(svg.namespaceURI, 'path');
    petal.setAttribute('d', 'M0 -12 Q-16 -24 0 -39 Q16 -24 0 -12 M0 -22V-30 M-13 -32L-16 -39');
    petal.setAttribute('transform', 'rotate(' + i * 45 + ')');
    svg.append(petal);
  }
  const center = document.createElementNS(svg.namespaceURI, 'path');
  center.setAttribute(
    'd',
    'M0 -13 3 -7 9 -9 7 -3 13 0 7 3 9 9 3 7 0 13 -3 7 -9 9 -7 3 -13 0 -7 -3 -9 -9 -3 -7Z',
  );
  svg.append(center);
  return h('span', { class: 'motif' }, svg);
}
function match(task) {
  task.deck ??= shuffle(
    shuffle(pool(task))
      .slice(0, 3)
      .flatMap((x) => [x, x]),
  );
  task.found ??= [];
  const complete = task.found.length === 3;
  const peek = () => {
    task.peek = !task.peek;
    save();
    run();
  };
  const flip = (i) => {
    if (task.open === undefined) task.open = i;
    else if (task.deck[task.open] === task.deck[i]) {
      task.found.push(task.deck[i]);
      delete task.open;
    } else task.other = i;
    save();
    run();
  };
  save();
  page(
    titleFor(task),
    task.set == null && book.notes ? txt(book.notes[task.scene], 'sub') : null,
    txt(
      complete
        ? ['همه جفت شدند!', 'All paired up!']
        : task.peek
          ? ['جفت‌ها را با هم ببینیم', 'Here are the pairs']
          : ['تصویرهای یکسان را پیدا کنید', 'Find the matching pairs'],
      'prompt',
    ),
    board(
      task.deck.map((x, i) => {
        const found = task.found.includes(x),
          open = task.peek || found || i === task.open || i === task.other;
        return btn(
          open ? tile(x) : cardBack(),
          () => flip(i),
          'card ' +
            (task.scene === 3 && task.deck.indexOf(x) !== i ? 'mirror ' : '') +
            (found ? 'paired' : ''),
          {
            disabled: open || task.other !== undefined,
            'aria-label': open ? wordAt(x)[state.lang] : ['کارت ' + (i + 1), 'Card ' + (i + 1)][state.lang],
          },
        );
      }),
      'pairs',
    ),
    complete
      ? actions(btn(next, () => advance(), 'primary'))
      : task.peek
        ? actions(
            btn(['ادامهٔ بازی', 'Keep playing'], peek, 'primary'),
            btn(next, () => advance()),
          )
        : task.other !== undefined
          ? actions(
              btn(
                ['یک بار دیگر', 'Try another pair'],
                () => {
                  delete task.open;
                  delete task.other;
                  save();
                  run();
                },
                'primary',
              ),
            )
          : actions(
              btn(['دیدن جفت‌ها', 'Show pairs'], peek),
              btn(['رد شدن', 'Skip'], () => advance()),
            ),
  );
}
// Short original plucked phrases. A local song can also be played without uploading it.
function melody(notes) {
  stop();
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  if (!AudioEngine) return;
  audio ??= new AudioEngine();
  audio.resume();
  playing = audio.createGain();
  playing.connect(audio.destination);
  notes.forEach((n, i) => {
    const at = audio.currentTime + 0.04 + i * 0.43;
    for (const harmonic of [1, 2, 3]) {
      const o = audio.createOscillator(),
        g = audio.createGain();
      o.frequency.value = [293.66, 329.63, 369.99, 440, 493.88][n] * harmonic;
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.15 / harmonic, at + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 1.25);
      o.connect(g).connect(playing);
      o.start(at);
      o.stop(at + 1.3);
    }
  });
}
const slots = ['song', 'second', 'voice'];
function recordings(names) {
  const box = h('div', { class: 'flow' });
  // Only offer playback when a family member has supplied a file.
  for (const name of names) {
    localMedia(book.id + '-' + name)
      .then((file) => {
        if (!file || !box.isConnected) return;
        const label = {
          voice: ['پیام خانواده', 'A family message'],
          song: book.singers?.[0] || ['آهنگ اول', 'First recording'],
          second: book.singers?.[1] || ['آهنگ دوم', 'Second recording'],
        }[name];
        box.append(
          btn(label, () => {
            stop();
            track = new Audio(URL.createObjectURL(file));
            track.controls = true;
            box.append(track);
            track.play().catch(() => {});
          }),
        );
      })
      .catch(() => {});
  }
  return box;
}
function music(task) {
  const notes = [
    [0, 1, 2, 3],
    [3, 2, 1, 0],
    [0, 2, 3, 4],
    [4, 3, 1, 0],
  ][task.index % 4];
  const controls = h('div', {});
  const showNotes = () => {
    controls.replaceChildren(
      ...notes.map((n, i) =>
        h('span', { class: 'note', style: { height: 16 + 10 * n + 'px', animationDelay: i * 0.43 + 's' } }),
      ),
    );
  };
  controls.className = 'melody';
  const play = () => {
    melody(notes);
    showNotes();
  };
  if (task.pick !== undefined) showNotes();
  const ask = (i) => {
    task.pick = i;
    save();
    run();
    melody(notes);
  };
  const up = notes[0] < notes.at(-1);
  page(
    book.titles[4],
    banner(4),
    task.pick === undefined && book.notes ? txt(book.notes[4], 'sub') : null,
    task.pick === undefined
      ? txt(['آهنگ بالا می‌رود یا پایین؟', 'Does the tune rise or fall?'], 'prompt')
      : txt(
          up ? ['نت‌ها بالا می‌روند.', 'The notes rise.'] : ['نت‌ها پایین می‌آیند.', 'The notes fall.'],
          'prompt',
        ),
    controls,
    btn(
      h('span', { class: 'launch' }, icon('sound'), txt(['شنیدن ملودی', 'Play the tune'])),
      play,
      task.pick === undefined ? 'primary' : '',
    ),
    task.pick !== undefined ? txt(book.artists, 'sub') : null,
    recordings(['song', 'second']),
    task.pick === undefined
      ? actions(
          btn(['بالا', 'Rises'], () => ask(true)),
          btn(['پایین', 'Falls'], () => ask(false)),
        )
      : actions(btn(next, () => advance(), 'primary')),
  );
}
// Frame a detail of the original photo without making a separate image.
// The focal point stays relative to the photo even when the phone rotates.
function detailPhoto(i, j) {
  const entry = book.album[i],
    focus = book.photoFocus?.[i]?.[j];
  if (!focus) return albumPhoto(entry);
  const [x, y, scale] = focus;
  const img = h('img', { alt: entry[state.lang] });
  const frame = h('span', { class: 'detail-frame' }, img);
  frame.style.setProperty('--cx', x / 100);
  frame.style.setProperty('--cy', y / 100);
  frame.style.setProperty('--scale', scale);
  img.onload = () => frame.style.setProperty('--ratio', img.naturalWidth / img.naturalHeight);
  img.src = entry[2];
  const label = h('span', { class: 'detail-label' });
  const button = btn(
    h('span', { class: 'detail-stack' }, frame, label),
    () => refresh(!button.classList.contains('close-up')),
    'snapshot detail',
  );
  function refresh(near) {
    button.classList.toggle('close-up', near);
    const text = (near ? ['عکس کامل', 'Whole photo'] : ['از نزدیک', 'Look closer'])[state.lang];
    label.replaceChildren(icon(near ? 'shrink' : 'zoom'), text);
  }
  refresh(false);
  return button;
}
function albumPhoto(entry) {
  const title = entry[state.lang];
  const image = () => h('img', { class: 'photo', src: entry[2], alt: title });
  const expand = () => {
    const dialog = h(
      'dialog',
      { class: 'viewer', 'aria-label': title },
      image(),
      btn(['بازگشت به آلبوم', 'Back to album'], () => dialog.close(), 'primary'),
    );
    dialog.querySelector('img').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => dialog.remove(), { once: true });
    root.append(dialog);
    dialog.showModal();
  };
  return btn(h('span', {}, image(), icon('zoom')), expand, 'snapshot', {
    'aria-label': ['بزرگ کردن عکس', 'Enlarge photo'][state.lang] + ' · ' + title,
  });
}
function album(task) {
  const index = task.pos || 0,
    entry = book.album[index];
  const last = index === book.album.length - 1;
  const turn = (pos, read = false) => {
    task.pos = pos;
    task.read = read;
    if (view === run) save();
    else rememberPhoto(pos);
    view();
  };
  const caption = entry[3]
    ? btn(
        task.read ? entry[3] : ['قصهٔ این عکس', 'The story behind it'],
        () => turn(index, !task.read),
        task.read ? 'story' : '',
        { 'aria-expanded': String(!!task.read) },
      )
    : null;
  page(
    book.titles[5],
    entry[2] ? albumPhoto(entry) : art(5),
    !task.read ? txt(entry, 'prompt') : null,
    book.photoWords && !task.read
      ? row(
          caption,
          btn(['واژه‌های عکس', 'Photo words'], () => {
            photoIndex = index;
            lineIndex = 0;
            returnTo = view;
            photoWords();
            if (state.sound) speak(book.photoWords[index][0][1]);
          }),
        )
      : caption,
    actions(
      btn(
        !last
          ? ['صفحهٔ بعد', 'Next page']
          : view === browse
            ? ['بازگشت به خانه', 'Back home']
            : ['پایان آلبوم', 'Finish album'],
        () => {
          if (!last) turn(index + 1);
          else if (view === browse) {
            rememberPhoto(0);
            home();
          } else advance();
        },
        'primary',
      ),
      view === browse && entry[2] && book.album.length > 1
        ? btn(allPhotos, albumIndex, 'photo-index-link')
        : null,
      index ? btn(['صفحهٔ قبل', 'Previous page'], () => turn(index - 1)) : null,
    ),
  );
}
function importPage() {
  view = importPage;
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
    art(0),
    txt(['فایل کتاب را از دستگاه خود انتخاب کنید.', 'Choose the family book saved in Files.'], 'prompt'),
    input,
    btn(['انتخاب فایل', 'Choose file'], () => input.click(), 'primary'),
    status,
    txt(
      [
        'عکس‌ها روی این دستگاه می‌مانند. فایل اصلی را نگه دارید.',
        'Pictures stay on this device. Keep the original file as a backup.',
      ],
      'sub',
    ),
  );
}
function settings() {
  view = settings;
  const status = h('div', { role: 'status' });
  const toggle = (field, p) =>
    btn(
      p,
      () => {
        state[field] = !state[field];
        save();
        settings();
      },
      'switch',
      { 'aria-pressed': String(state[field]) },
    );
  const file = (label, accept, fn) => {
    const input = h('input', {
      type: 'file',
      hidden: true,
      accept,
      onChange: async () => {
        const f = input.files[0];
        if (!f) return;
        try {
          await fn(f);
          status.replaceChildren(txt(['ذخیره شد', 'Saved']));
        } catch {
          status.replaceChildren(
            txt([
              'ذخیره نشد. فایل یا فضای دستگاه را بررسی کنید.',
              'Couldn’t save. Check the file and storage space.',
            ]),
          );
        }
        input.value = '';
      },
    });
    return h(
      'div',
      {},
      input,
      btn(label, () => input.click()),
    );
  };
  page(
    ['تنظیمات', 'Settings'],
    txt(['مدت بازی', 'Game length'], 'divider', 'h2'),
    duration(),
    toggle('large', ['نوشتهٔ بزرگ‌تر', 'Larger text']),
    toggle('contrast', ['کنتراست بالا', 'High contrast']),
    toggle('sound', ['تلفظ خودکار', 'Automatic pronunciation']),
    txt(['فایل‌های صوتی فقط روی این دستگاه می‌مانند.', 'Audio stays on this device.'], 'sub'),
    ...slots.map((name, i) =>
      file(
        [
          book.singers?.[0] || ['آهنگ اول', 'First recording'],
          book.singers?.[1] || ['آهنگ دوم', 'Second recording'],
          ['پیام صوتی خانواده', 'Family voice message'],
        ][i],
        'audio/*',
        async (f) => {
          if (!f.type.startsWith('audio/')) throw Error();
          await localMedia(book.id + '-' + name, f);
        },
      ),
    ),
    btn(['حذف صداهای شخصی', 'Remove all recordings'], async () => {
      if (!confirm(state.lang ? 'Remove all three recordings?' : 'همهٔ صداها حذف شوند؟')) return;
      try {
        await Promise.all(slots.map((name) => localMedia(book.id + '-' + name, null)));
        status.replaceChildren(txt(['حذف شد', 'Removed']));
      } catch {
        status.textContent = 'Storage unavailable';
      }
    }),
    !embedded ? btn(['باز کردن کتاب خانوادگی', 'Import family edition'], importPage) : null,
    !embedded && book !== sample
      ? btn(['برداشتن کتاب از این دستگاه', 'Remove imported book'], async () => {
          if (
            !confirm(
              state.lang ? 'Remove this book, progress and recordings?' : 'کتاب، پیشرفت و صداها حذف شوند؟',
            )
          )
            return;
          try {
            await localMedia('book', null);
            await Promise.all(slots.map((name) => localMedia(book.id + '-' + name, null)));
            localStorage.removeItem(key());
            localStorage.removeItem(recentKey());
            localStorage.removeItem(savedKey());
            localStorage.removeItem(albumKey());
            openBook(sample);
          } catch {
            status.textContent = 'Storage unavailable';
          }
        })
      : null,
    status,
    !embedded ? h('a', { href: '?classic' }, txt(['بازی‌های قبلی', 'Classic games'])) : null,
  );
}
function openBook(b) {
  book = b;
  state = initial();
  recent = [];
  savedIds = [];
  photoEntries = new Map();
  book.photoWords?.forEach((section, i) =>
    section.forEach((line, j) => photoEntries.set(photoId(i, j), { line, i, j })),
  );
  try {
    const raw = JSON.parse(localStorage.getItem(key()));
    if (raw && raw.history && raw.visits && (!raw.trip || raw.trip.tasks?.[raw.trip.at]))
      Object.assign(state, raw);
    const saved = JSON.parse(localStorage.getItem(recentKey()));
    const previous = Object.keys(state.history)
      .map(Number)
      .sort((a, b) => state.history[b].last - state.history[a].last);
    recent = (Array.isArray(saved) ? saved : previous)
      .filter((id) => Number.isInteger(id) && id >= 0 && id < first + vocabulary.length)
      .slice(0, 12);
    const ids = JSON.parse(localStorage.getItem(savedKey()));
    if (Array.isArray(ids))
      savedIds = [...new Set(ids)].filter(
        (id) => photoEntries.has(id) || (Number.isInteger(id) && id >= 0 && id < first + vocabulary.length),
      );
  } catch {
    warning = true;
  }
  document.title = book.title.join(' · ');
  home();
}
async function boot() {
  if (embedded) return openBook(validate(embedded));
  try {
    const b = await localMedia('book');
    openBook(b ? validate(b) : sample);
    if (!b && location.hash === '#family') importPage();
  } catch {
    warning = true;
    openBook(sample);
  }
  if ('serviceWorker' in navigator && location.protocol === 'https:')
    navigator.serviceWorker.register('sw.js', { type: 'module' }).catch(() => {});
}
window.addEventListener('pagehide', stop);
boot();

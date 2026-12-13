import { crossword as englishCrossword } from './en-cross.js';
import { linkPuzzle as englishLinks, wordSearch as englishSearch } from './en-groups.js';
import { flipButton } from './flip.js';
import { speak, stopSpeech, useEditionVoices } from './narration.js';
import { ladder } from './classics.js';
import { games, parlour } from './parlour.js';
import {
  crossView,
  playCross,
  wordSearch,
  selectEnd,
  evaluateGuess,
  wordView,
  playLetter,
  linkPuzzle,
  playLink,
} from './puzzles.js';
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
  lang: 1,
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
      forward: 'M4 12H20 M13 5L20 12L13 19',
      previous: 'M20 12H4 M11 5L4 12L11 19',
      globe: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M2 12H22 M12 2C6 7 6 17 12 22C18 17 18 7 12 2Z',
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
  stopSpeech();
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
  if ([browse, albumIndex, photoWords, postcardWord, wordMemory, note, finish].includes(view))
    return 'album';
  if ([pictures, recentWords, lookup, library].includes(view)) return 'terrace';
  if (view === classicPuzzle) return games[mode][1];
  if (view === cross) return 'tea';
  if (view === hunt) return 'coast';
  if (view === hidden) return 'guests';
  if (view === links) return 'music';
  if (view === places) return 'garden';
  return 'courtyard';
}
function position(label, index, total) {
  const number = (n) => n.toLocaleString(state.lang ? 'en' : 'fa-IR');
  return label[state.lang] + ' ' + number(index + 1) +
    (total ? (state.lang ? ' of ' : ' از ') + number(total) : '');
}
function tripProgress(trip) {
  if (trip.tasks.length < 2 || tripKey(trip) === practiceKey(3)) return '';
  return position(['مرحلهٔ', 'Step'], trip.at, trip.tasks.length);
}
const roundLabel = ['دور', 'Round'];
const pageLabel = ['صفحهٔ', 'Page'];
const wordLabel = ['واژهٔ', 'Word'];
function progressLabel() {
  if (view === run) return tripProgress(state.trip);
  if ([cross, hunt, links, hidden, classicPuzzle].includes(view))
    return position(roundLabel, puzzleState()[mode].round);
  if (view === browse) return position(pageLabel, photoPage.pos, book.album.length);
  if (view === photoWords) return position(wordLabel, lineIndex, book.photoWords[photoIndex].length);
  if (view === savedCard) return position(wordLabel, review.pos, review.ids.length);
  if (view === myWords && savedIds.length > perPage)
    return position(pageLabel, shelfOffset / perPage, Math.ceil(savedIds.length / perPage));
  return '';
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
    hidden,
    links,
    cross,
    hunt,
    classicPuzzle,
    library,
    shelves,
    spread,
    photoWords,
    postcardWord,
    wordMemory,
    note,
  ].includes(view);
  root.classList.toggle('welcome', main);
  root.classList.toggle('preferences', view === settings || view === importPage);
  root.classList.toggle('dictionary', view === pictures);
  root.classList.toggle('lesson', view === run && state.trip.tasks[state.trip.at].set != null);
  root.classList.toggle('reading', view === lookup);
  root.classList.toggle('collection', [library, shelves, spread, recentWords, myWords].includes(view));
  root.classList.toggle(
    'quiet',
    view === places ||
      view === postcardWord ||
      (view === browse && book.photoPins?.[photoPage.pos]?.length) ||
      [cross, hunt, links, hidden, classicPuzzle].includes(view) ||
      (view === run && state.trip.tasks[state.trip.at].type === 'match'),
  );
  root.classList.toggle('playing', inGame);
  const controls = body.at(-1)?.classList?.contains('play-actions') ? body.pop() : null;
  const html = document.documentElement;
  const [path, focalPoint] = backdrops[setting()];
  const paintingURL = new URL('assets/art/' + path + '.webp', document.baseURI);
  html.style.setProperty('--painting', 'url("' + paintingURL.href + '")');
  html.style.setProperty('--focus', focalPoint + '%');
  document.title = (title ? [title[state.lang], book.title[state.lang]]
    : [book.title[state.lang], book.title[1 - state.lang]]).join(' · ');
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
      h('span', { class: 'language' }, icon('globe'), state.lang ? 'فارسی' : 'English'),
      () => {
        state.lang = 1 - state.lang;
        save();
        view();
      },
      'plain',
      { lang: state.lang ? 'fa' : 'en' },
    ),
  );
  const progress = progressLabel();
  if (progress) top.querySelector('h1').append(h('small', { class: 'progress-label', ...script() }, progress));
  const content = [
    warning
      ? txt(
          ['ذخیره‌سازی ممکن نیست. می‌توانید بازی کنید.', 'Saving unavailable. You can still play.'],
          'notice',
        )
      : null,
    ...body,
  ];
  photoObserver?.disconnect();
  photoObserver = undefined;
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
  root.querySelector('.postcard')?.attachLights();
  if (main) top.querySelector('.brand').prepend(rosette());
  scrollTo(0, 0);
  const focus = root.querySelector('h1') || root.querySelector('main');
  focus.tabIndex = -1;
  focus.focus({ preventScroll: true });
}
function banner(i) {
  if (i === 4 && book === sample)
    return h('div', { class: 'banner game-picture' }, coverArt('scenes', 5));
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
const pairTitle = () => (book === sample ? ['جفت‌یابی', 'Matching pairs'] : ['جفت کفش‌ها', 'Shoe pairs']);
const titleFor = (task) =>
  task.review
    ? ['یک واژهٔ آشنا', 'A familiar word']
    : task.set == null
      ? task.type === 'match'
        ? pairTitle()
        : book.titles[task.scene]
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
const wordTitle = ['واژه‌نامهٔ تصویری', 'Find a word'];
const placeTitle = ['همهٔ بازی‌ها', 'All games'];
// One stable landmark per destination, even after a save or a language change.
function shortcuts() {
  const sampleBook = book === sample;

  const card = (title, cls, content, action) =>
    btn(
      h(
        'span',
        { class: 'shortcut' },
        h('span', { class: 'keepsake-art', 'aria-hidden': true }, content),
        txt(title),
      ),
      action,
      cls,
    );
  const shoes = sampleBook ? 4 : book.words.findIndex(([, en]) => /heel/i.test(en));
  const pair = shoes >= 0 ? shoes : 8;
  return h(
    'div',
    { class: 'shortcuts' },
    card(wordTitle, 'word-link', tile(sampleBook ? 0 : 4, false), () => {
      query = '';
      resultOffset = 0;
      pictures();
    }),
    card(
      book.titles[5],
      'album-button',
      sampleBook ? art(5) : h('img', { src: book.album[0][2], alt: '' }),
      openAlbum,
    ),
    card(pairTitle(), 'pair-link', [tile(pair, false), tile(pair, false)], () => begin(3)),
    card(placeTitle, 'more', [cardBack(), cardBack()], () => {
      shelf = 0;
      places();
    }),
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
          root.querySelector('.time[aria-pressed=true]').focus();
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
let companion;
export function installCompanion(service) {
  companion = service;
  if (view === home) home();
}
// A small floral tile from the book's palette.
function rosette() {
  const ns = 'http://www.w3.org/2000/svg';
  const mark = document.createElementNS(ns, 'svg');
  mark.setAttribute('viewBox', '-22 -22 44 44');
  mark.setAttribute('class', 'rosette');
  mark.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 8; i++) {
    const petal = document.createElementNS(ns, 'path');
    petal.setAttribute('d', 'M0 -5Q-7 -10 0 -21Q7 -10 0 -5');
    petal.setAttribute('transform', 'rotate(' + i * 45 + ')');
    petal.setAttribute('fill', i % 2 ? '#bb722f' : 'currentColor');
    mark.append(petal);
  }
  const centre = document.createElementNS(ns, 'circle');
  centre.setAttribute('r', '3.7');
  centre.setAttribute('fill', '#bb722f');
  mark.append(centre);
  return mark;
}
function home() {
  // Browsing a side game doesn't take over Continue. This survives a reload.
  if ('previewReturn' in state) {
    const { previous, existed } = state.previewReturn;
    if (existed) (state.paused ??= {})[tripKey(state.trip)] = state.trip;
    state.trip = state.paused?.[previous] ?? null;
    if (state.trip) delete state.paused[previous];
    delete state.previewReturn;
    save();
  }
  if (state.trip?.tasks[state.trip.at]?.type === 'match') {
    const task = state.trip.tasks[state.trip.at];
    if (tripKey(state.trip) === practiceKey(3) && task.deck && task.found.length === task.deck.length / 2) {
      state.trip = state.paused?.daily ?? null;
      if (state.trip) delete state.paused.daily;
      state.visits[3] = (state.visits[3] || 0) + 1;
      save();
    }
  }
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

  const last = puzzleState().resumeOrder?.find((id) => (id === 'story' ? !!trip : inProgress(id)));
  const puzzle = inProgress(last) ? puzzleList()[last] : null;
  const wordCount = state.minutes === 10 ? 18 : state.minutes === 5 ? 12 : 6;
  const heading = puzzle?.title ?? (current ? titleFor(current) : (book.greetings?.[s] ?? book.greeting));
  const progress = puzzle ? position(roundLabel, puzzleState()[last].round) : trip && tripProgress(trip);
  const cover = puzzle ? coverArt(...miniatures[last].slice(0, 2))
    : book === sample && current && current.set == null && !current.review
      ? coverArt('scenes', current.scene + 1) : null;
  const hero = h(
    'section',
    { class: 'hero' },
    h(
      'div',
      { class: 'panorama' + (cover ? ' game-picture' : '') },
      cover || art(s),
    ),
    h(
      'div',
      { class: 'invitation' + (puzzle || trip ? ' resuming' : '') },
      txt(heading, 'heading', 'h1'),
      progress ? h('div', { class: 'session-note', ...script() }, progress)
        : puzzle || trip ? null : h('div', { class: 'session-note' }, icon('clock'),
        state.lang ? state.minutes + ' min' : state.minutes.toLocaleString('fa-IR') + ' دقیقه',
        h('span', { 'aria-hidden': true }, '·'),
        state.lang ? wordCount + ' words'
          : wordCount.toLocaleString('fa-IR') + ' واژه'),
      btn(
        h(
          'span',
          { class: 'launch' },
          icon('play'),
          txt(puzzle || trip ? continueTitle : ['بازی امروز', 'Play today']),
        ),
        puzzle ? () => enterPuzzle(last) : trip ? run : startDaily,
        'primary',
      ),
    ),
  );
  page(
    null,
    hero,
    shortcuts(),
    companion?.shortcut(state.lang),
  );
}
// Legacy boards contain Persian letters. Never feed a saved guess to a
// different alphabet. The surrounding story, album and shoe game stay shared.
const puzzleState = () => (state.lang ? (state.englishPuzzles ??= {}) : state);
const script = () => (state.lang ? { lang: 'en', dir: 'ltr' } : { lang: 'fa', dir: 'rtl' });
const crosswordSource = () => (state.lang ? englishCrossword : undefined);
const hiddenTitle = ['واژهٔ پنهان', 'Hidden word'];
const linksTitle = ['واژه‌های مرتبط', 'Word links'];
const crossTitle = ['جدول کلمات', 'Crossword'];
const searchTitle = ['واژه‌یابی', 'Word search'];
const nextRound = ['دور بعد', 'Next round'];
function cross() {
  view = cross;
  const game = (puzzleState().cross ??= { round: 0, at: 0, input: '', fixed: [] });
  const { entries, entry, empty, cells, done } = crossView(game, crosswordSource());
  const play = (action) => {
    playCross(game, action, crosswordSource());
    savePuzzle();
    cross();
  };
  const again = () => {
    puzzleState().cross = { round: game.round + 1, at: 0, input: '', fixed: [] };
    savePuzzle();
    cross();
  };
  const direction = entry.across ? ['افقی', 'Across'] : ['عمودی', 'Down'];
  const cue = game.miss
    ? ['حروف را عوض کنید', 'Try different letters'][state.lang]
    : position(direction, game.at, entries.length);
  const ready = empty.length === game.input.length;
  page(
    crossTitle,
    h(
      'div',
      { class: 'crossword' + (done ? ' solved' : '') },
      done
        ? txt(['جدول کامل شد', 'Puzzle complete'], 'puzzle-instruction')
        : h(
            'div',
            { class: 'puzzle-instruction clue', ...script() },
            h('strong', {}, cue + ' · '),
            entry.clue,
          ),
      h(
        'div',
        { class: 'cross-grid', ...script() },
        cells.map((letter, i) => {
          if (!entries.some((e) => e.cells.includes(i))) return h('span', { class: 'block' });
          const active = entry.cells.includes(i) && !done;
          return btn(
            letter,
            () => play(i),
            'cross-cell' +
              (active ? ' active' : '') +
              (empty[game.input.length] === i ? ' cursor' : '') +
              (game.fixed.includes(i) ? ' filled' : ''),
            {
              'aria-label': letter || (state.lang ? 'Square ' + (i + 1) : 'خانهٔ ' + (i + 1).toLocaleString('fa-IR')),
              disabled: done,
            },
          );
        }),
      ),
      !done
        ? h(
            'div',
            { class: 'cross-bank', ...script() },
            entry.bank.map((c) => btn(c, () => play(c), '', { disabled: ready && !game.miss })),
          )
        : null,
    ),
    done
      ? actions(btn(nextRound, again, 'primary'), btn(placeTitle, places))
      : actions(
          btn(['بررسی', 'Check'], () => play('check'), 'primary', { disabled: !ready || game.miss }),
          btn(['پاک کردن', 'Undo'], () => play('undo'), '', { disabled: !game.input }),
          btn(['نمایش حرف', 'Show letter'], () => play('hint')),
        ),
  );
}
function hunt() {
  view = hunt;
  const game = (puzzleState().hunt ??= { round: 0, found: {} });
  const puzzle = (state.lang ? englishSearch : wordSearch)(game.round);
  const { board, lines } = puzzle;
  const done = Object.keys(game.found).length === lines.length;
  const target = lines.findIndex((_, i) => !game.found[i]);
  const play = (i) => {
    selectEnd(game, i, puzzle);
    savePuzzle();
    hunt();
  };
  const again = () => {
    puzzleState().hunt = { round: game.round + 1, found: {} };
    savePuzzle();
    hunt();
  };
  const hint = () => {
    const { path } = lines[target];
    if (game.hint) return play(path.at(-1));
    game.start = path[0];
    game.hint = true;
    game.miss = false;
    savePuzzle();
    hunt();
  };
  const prompt = done
    ? ['همهٔ واژه‌ها پیدا شدند', 'All words found']
    : game.hint
      ? ['حرف آخر «' + lines[target].word + '» را بزنید', 'Tap the last letter of ' + lines[target].word]
      : game.start != null
        ? ['حرف آخر را بزنید', 'Tap the last letter']
        : game.miss
          ? ['دوباره حرف اول را بزنید', 'Try again. Tap the first letter.']
          : ['حرف اول و آخر را بزنید', 'Tap the first and last letters'];
  page(
    searchTitle,
    h(
      'div',
      { class: 'hunt' },
      txt(prompt, 'puzzle-instruction'),
      h(
        'div',
        { class: 'targets', ...script() },
        lines.map(({ word }, i) =>
          h(
            'span',
            {
              class: game.found[i]
                ? 'found'
                : game.hint && target === i
                  ? 'seeking'
                  : '',
            },
            word,
          ),
        ),
      ),
      h(
        'div',
        { class: 'hunt-grid', ...script() },
        board.map((c, i) =>
          btn(
            c,
            () => play(i),
            'hunt-cell' + (Object.values(game.found).some((path) => path.includes(i)) ? ' found' : ''),
            { disabled: done, 'aria-pressed': String(game.start === i) },
          ),
        ),
      ),
    ),
    done
      ? actions(btn(nextRound, again, 'primary'), btn(placeTitle, places))
      : actions(btn(game.hint ? ['نمایش واژه', 'Show word'] : ['راهنما', 'Hint'], hint), btn(placeTitle, places)),
  );
}

function hidden() {
  view = hidden;
  const game = (puzzleState().hidden ??= { round: 0, input: '', used: '', fixed: [], last: '' });
  const { id, answer, clue, slots, available, locked, letters, solved } = wordView(game, state.lang);
  const play = (action) => {
    playLetter(game, action, state.lang);
    savePuzzle();
    hidden();
    if (wordView(game, state.lang).solved && state.sound) speak(wordAt(id)[1]);
  };
  const next = () => {
    puzzleState().hidden = { round: game.round + 1, input: '', used: '', fixed: [], last: '' };
    savePuzzle();
    hidden();
  };
  if (solved)
    return page(
      hiddenTitle,
      illustration(id, true),
      ...translation(id),
      actions(btn(['واژهٔ بعدی', 'Next word'], next, 'primary'), btn(placeTitle, places)),
    );
  const ready = !slots.includes('');
  const marks = evaluateGuess(answer, game.last);
  const theme = sets[Math.floor((id - first) / 6)].title[state.lang];
  // Skip a theme that names the word, such as "A cup of coffee".
  const topic = theme.toUpperCase().includes(answer) ? '' : ' · ' + theme;
  const caption = game.last
    ? marks.includes('move')
      ? ['حروف طلایی را در جای دیگری بزنید', 'Try the gold letters in new spots']
      : ['با حروف باقی‌مانده ادامه دهید', 'Use the remaining letters']
    : game.clue
      ? state.lang ? [null, clue] : [clue, null]
      : ready
        ? ['واژه را بررسی کنید', 'Check your word']
        : state.lang
          ? [null, 'Find a ' + answer.length + '-letter word' + topic]
          : ['واژه‌ای ' + answer.length.toLocaleString('fa-IR') + ' حرفی بسازید' + topic, null];
  page(
    hiddenTitle,
    h(
      'div',
      { class: 'riddle' },
      txt(caption, 'puzzle-instruction'),
      h(
        'div',
        { class: 'spelling', ...script() },
        slots.map((letter, i) =>
          h(
            'span',
            { class: 'letter-cell ' + (locked[i] ? 'fixed' : marks[i] || '') },
            game.last[i] || letter || '',
          ),
        ),
      ),
      h(
        'div',
        { class: 'letter-bank', ...script() },
        letters.map((c) => {
          const known = game.used.includes(c);
          return btn(c, () => play(c), known && available.includes(c) ? 'needed' : '', {
            disabled: (known && !available.includes(c)) || ready,
          });
        }),
      ),
    ),
    actions(
      btn(['بررسی', 'Check'], () => play('check'), 'primary', { disabled: !ready }),
      btn(['پاک کردن', 'Undo'], () => play('undo'), '', { disabled: !game.input && !game.last }),
      btn(game.clue ? ['نمایش حرف', 'Show letter'] : ['راهنما', 'Hint'], () => play('hint')),
    ),
  );
}
function links() {
  view = links;
  const game = (puzzleState().links ??= { round: 0, picks: [], solved: [] });
  const puzzle = (state.lang ? englishLinks : linkPuzzle)(game.round);
  const { groups, order } = puzzle;
  const done = game.solved.length === groups.length;
  const play = (action) => {
    playLink(game, action, puzzle);
    savePuzzle();
    links();
  };
  const next = () => {
    puzzleState().links = { round: game.round + 1, picks: [], solved: [] };
    savePuzzle();
    links();
  };
  const count = game.picks.length;
  const category = game.clue != null ? groups[game.clue].title : ['واژه‌های مرتبط', 'Related words'];
  const caption = game.miss
    ? ['یکی از واژه‌های انتخاب‌شده را بردارید', 'Tap a chosen word to remove it']
    : count === 4
      ? ['گروه را بررسی کنید', 'Check this group']
      : count || game.clue != null
        ? [count.toLocaleString('fa-IR') + ' از ۴ · ' + category[0], count + '/4 · ' + category[1]]
        : ['چهار واژهٔ مرتبط را پیدا کنید', 'Find four related words'];
  page(
    linksTitle,
    h(
      'div',
      { class: 'threads' + (done ? ' solved' : '') },
      !done ? txt(caption, 'puzzle-instruction') : null,
      game.solved.map((i) =>
        h(
          'div',
          { class: 'thread' },
          txt(groups[i].title),
          h('span', script(), groups[i].words.join(' · ')),
        ),
      ),
      !done
        ? h(
            'div',
            { class: 'word-bank', ...script() },
            order
              .filter((id) => !game.solved.includes(Math.floor(id / 4)))
              .map((id) =>
                btn(groups[Math.floor(id / 4)].words[id % 4], () => play(id), 'link-word', {
                  'aria-pressed': String(game.picks.includes(id)),
                  disabled: count === 4 && !game.picks.includes(id),
                }),
              ),
          )
        : null,
    ),
    done
      ? actions(btn(['دور بعد', 'Next round'], next, 'primary'), btn(placeTitle, places))
      : actions(
          btn(['بررسی', 'Check'], () => play('check'), 'primary', {
            disabled: count !== 4 || game.miss,
          }),
          btn(
            ['پاک کردن', 'Clear'],
            () => {
              game.picks = [];
              game.miss = false;
              savePuzzle();
              links();
            },
            '',
            { disabled: !game.picks.length },
          ),
          btn(game.clue != null ? ['نمایش واژه', 'Show word'] : ['راهنما', 'Hint'], () => play('hint'), '', {
            disabled: count === 4 && !game.miss,
          }),
        ),
  );
}

// Never let opening a game by accident, or finishing it, displace the main bookmark.
function inProgress(id) {
  const g = puzzleState()[id];
  if (!g || g.done) return false;
  switch (id) {
    case 'cross':
      return !!(g.input || g.fixed.length || g.at) && !crossView(g, crosswordSource()).done;
    case 'hunt':
      return g.start != null || (Object.keys(g.found).length > 0 && Object.keys(g.found).length < 5);
    case 'links':
      return g.solved.length < 3 && !!(g.solved.length || g.picks.length || g.clue != null);
    case 'hidden':
      return !!(g.input || g.used || g.fixed.length || g.clue) && !wordView(g, state.lang).solved;
    case 'ladder':
      return !!(g.steps.length || g.hint) && !ladder(g, state.lang).done;
    case 'rack':
    case 'trail':
    case 'duet':
      return !!(g.turn || g.path.length || g.found.length);
    case 'covered':
      return !!(g.used || g.help);
    case 'cipher':
      return !!(Object.keys(g.map).length || g.at);
    default:
      return false;
  }
}
function puzzleList() {
  const list = {
    cross: { title: crossTitle, setting: 'tea', open: cross },
    hunt: { title: searchTitle, setting: 'coast', open: hunt },
    hidden: { title: hiddenTitle, setting: 'guests', open: hidden },
    links: { title: linksTitle, setting: 'music', open: links },
  };
  for (const [id, [title, setting]] of Object.entries(games))
    list[id] = { title, setting, open: classicPuzzle };
  return list;
}
function enterPuzzle(id) {
  const entry = puzzleList()[id];
  mode = id;
  shelf = entry.open === classicPuzzle ? 2 : 1;

  entry.open();
}
// Only keep activity IDs. The boards and their answers stay in their own slots.
function rememberMove(id) {
  // A shared story can be resumed in either language. Each puzzle belongs to one.
  const targets = id === 'story' ? [state, state.englishPuzzles].filter(Boolean) : [puzzleState()];
  for (const target of targets) {
    const order = (target.resumeOrder ?? []).filter((item) => item !== id);
    if (id === 'story' || inProgress(id)) order.unshift(id);
    target.resumeOrder = order;
  }
}
function savePuzzle() {
  rememberMove(mode);
  save();
}
const shelfTitles = [
  ['روزمره', 'Scenes'],
  ['معماها', 'Puzzles'],
  ['حروف', 'Letters'],
];
let shelf = 0;
let mode;
function classicPuzzle() {
  view = classicPuzzle;
  parlour(mode, state, {
    boards: puzzleState(),
    page,
    btn,
    txt,
    actions,
    places,
    save: savePuzzle,
    render: classicPuzzle,
    placeTitle,
  });
}
// The paintings contain no type. Draw the tiles in the player's current alphabet.
function coverArt(sheet, index) {
  const columns = sheet === 'puzzles' ? 2 : 3;
  return h('span', {
    class: 'cover-art',
    'aria-hidden': true,
    style: {
      backgroundImage: 'url("assets/art/games/' + sheet + '.webp")',
      backgroundSize: columns * 100 + '% 200%',
      backgroundPosition: (index % columns) * 100 / (columns - 1) + '% ' + Math.floor(index / columns) * 100 + '%',
    },
  });
}
const miniatures = {
  cross: ['puzzles', 0, '.ت.بار.ر.', '.H.COT.T.', '010121010'],
  hunt: ['puzzles', 1, 'بسنهریتیگ', 'OLEGAIRUK', '100010001'],
  hidden: ['puzzles', 2, 'گلاـی', 'P_AR', '10021'],
  links: ['puzzles', 3, 'موج|چای|دریا|قند', 'Sea|Tea|Bay|Cup', '1010'],
  rack: ['letters', 0, 'پرتقالی', 'ORANGES', '0021000'],
  trail: ['letters', 1, 'باکدغمنان', 'ROTESILYA', '110110000'],
  duet: ['letters', 2, 'سفر', 'WIN', '102'],
  ladder: ['letters', 3, 'تار|بار|باد', 'CAT|COT|DOT', '102'],
  covered: ['letters', 4, 'قـیق', 'B_AT', '1011'],
  cipher: ['letters', 5, '۲۱۴۳', '2143', '1020'],
};
function puzzleTile(id, title) {
  const [sheet, index, fa, en, shades] = miniatures[id];
  const preview = state.lang ? en : fa;
  const tokens = preview.includes('|') ? preview.split('|') : [...preview];
  return btn(
    h(
      'span',
      {},
      h(
        'span',
        { class: 'landscape' },
        coverArt(sheet, index),
        h(
          'span',
          { class: 'mini mini-' + id, ...script(), 'aria-hidden': true },
          tokens.map((c, j) => h('span', { class: c === '.' ? 'hole' : 'tone-' + shades[j] }, c)),
        ),
      ),
      txt(title),
      inProgress(id) ? bookmark() : null,
    ),
    () => enterPuzzle(id),
    'place puzzle-cover',
    { 'data-puzzle': id },
  );
}
function places() {
  view = places;
  const tabs = h(
    'div',
    { class: 'shelf-tabs' },
    shelfTitles.map((title, i) =>
      btn(
        title,
        () => {
          shelf = i;
          places();
        },
        'shelf-tab',
        { 'aria-pressed': String(shelf === i), 'data-shelf': i },
      ),
    ),
  );
  const cards =
    shelf === 0
      ? [
          btn(
            h(
              'span',
              {},
              h('span', { class: 'landscape' }, coverArt('scenes', 0)),
              txt(todayTitle),
              hasGame('daily') ? bookmark() : null,
            ),
            startDaily,
            'place today-link',
          ),
          ...book.titles
            .slice(0, 5)
            .map((title, i) =>
              btn(
                h(
                  'span',
                  {},
                  h('span', { class: 'landscape' }, book === sample ? coverArt('scenes', i + 1) : art(i)),
                  txt(i === 3 ? pairTitle() : title),
                  hasGame(practiceKey(i)) ? bookmark() : null,
                ),
                () => begin(i),
                'place',
                { 'data-place': i },
              ),
            ),
        ]
      : Object.entries(puzzleList())
          .filter(([, entry]) => (entry.open === classicPuzzle) === (shelf === 2))
          .map(([id, entry]) => puzzleTile(id, entry.title));
  page(
    placeTitle,
    h(
      'div',
      { class: 'gallery' },
      tabs,
      h('div', { class: 'places' + (cards.length === 4 ? ' four' : '') }, cards),
    ),
  );
}
function startDaily() {
  const previous = tripKey(state.trip);
  if (previous && previous !== 'daily') state.previewReturn = { previous, existed: !!state.paused?.daily };
  switchTrip(state, 'daily', () => daily(state.round, state.minutes, state.history));
  save();
  run();
}
function begin(scene, set) {
  const opening = () =>
    set == null ? plan(scene, 3, state.history, state.visits) : lesson(set, state.visits['set' + set] || 0);
  const previous = tripKey(state.trip);
  const target = practiceKey(scene, set);
  if (previous !== target) state.previewReturn = { previous, existed: !!state.paused?.[target] };
  switchTrip(state, target, opening);
  // Older editions followed a completed matching board with word prompts.
  if (scene === 3 && set == null && state.trip.tasks[state.trip.at].type !== 'match') {
    state.trip = { tasks: opening(), at: 0 };
  }
  save();
  run();
}
// Navigation and language changes should never replace a puzzle bookmark.
function move() {
  delete state.previewReturn;
  rememberMove('story');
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
  delete state.previewReturn;
  rememberMove('story');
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
    finishedGame = tripKey(t) === 'daily' ? { title: todayTitle, cover: 0 }
      : { title: titleFor(t.tasks[0]), cover: task.set == null ? task.scene + 1 : 0 };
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
let finishedGame;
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
    line ? memory : ['بازی تمام شد', 'Game complete'],
    book === sample ? h('div', { class: 'game-picture finish-picture' }, coverArt('scenes', finishedGame.cover))
    : memory?.[2]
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
      : [txt(book === sample ? finishedGame.title : book.closing, 'prompt'), recordings(['voice'])]),
    actions(
      btn(homeLabel, home, 'primary'),
      state.trip ? btn(['ادامهٔ بازی امروز', 'Continue today’s game'], run) :
        btn(finishedGame.title === todayTitle ? ['بازی بعدی', 'Next game'] : todayTitle, startDaily),
    ),
  );
}
const photoId = (i, j) => 'photo-' + i + '-' + j;
function flippable(control, cls = '') {
  const english = control.querySelector(':is(.text, .example-text) > [lang=en]');
  const farsi = control.querySelector(':is(.text, .example-text) > [lang=fa]');
  if (!english || !farsi) return control;
  return h('div', { class: 'flip-row ' + cls }, control, flipButton(english, farsi, !state.lang));
}
function photoLine(line, id) {
  const listen = (pair, cls, rate) =>
    flippable(btn(
      h('span', { class: 'listen' }, icon('sound'), txt(pair, cls)),
      () => speak(pair[1], rate),
      'photo-listen',
    ));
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
        return flippable(btn(
          h('span', { class: 'keepsake' }, thumbnail(art), txt(savedPair(id))),
          () => start(pos, false),
          'kept-word',
        ), 'flip-kept');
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
          flippable(btn(h('span', { class: 'preview-word' }, tile(id, false), txt(wordAt(id))), () =>
            selectWord(id, recent, recentWords),
          )),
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
  const [fa, en] = wordAt(id);
  const english = h('span', { class: 'picture-label', lang: 'en', dir: 'ltr' }, en);
  if (en.length >= 10) english.classList.add('long-label');
  // Allow a natural line break on the narrowest four-column screens.
  const split = { Pomegranate: 4, Watermelon: 5 }[en];
  if (typeof split === 'number') english.replaceChildren(en.slice(0, split), h('wbr'), en.slice(split));
  const farsi = h('span', { class: 'picture-label', lang: 'fa', dir: 'rtl' }, shortCaptions.get(fa) ?? fa);
  const button = btn(thumbnail(tile(id, false)), () => {
    if (origin === pictures) resultOffset = root.querySelector('.results').scrollTop;
    selectWord(id, list, origin);
  }, 'card');
  button.append(english, farsi);
  const flip = flipButton(english, farsi, !state.lang, true);
  return h('div', { class: 'word-tile' }, button, flip);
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
        return flippable(btn(
          h(
            'span',
            { class: 'result' },
            photo ? h('img', { class: 'tile', alt: '', src: book.album[photo.i][2] }) : tile(id, false),
            txt(searchList[id]),
            icon('sound'),
          ),
          open,
        ));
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
  if (resultOffset) holder.scrollTop = resultOffset;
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
    hasNext ? 'back-grid' : 'back-grid primary',
  );
  page(
    returnGrid === spread ? sets[selectedSet].title : returnGrid === recentWords ? recentTitle : wordTitle,
    illustration(selectedWord, true),
    h('section', { class: 'reading-copy' },
      saveControl(selectedWord, h('div', { class: 'word-position' },
        position(wordLabel, pos, wordList.length))),
      ...translation(selectedWord, false)),
    actions(
      pos > 0 ? btn(h('span', {class: 'step'}, icon('previous'), txt(['قبلی', 'Previous'])),
        () => selectWord(wordList[pos - 1], wordList, returnGrid),
        'previous-word', { 'aria-label': state.lang ? 'Previous word' : 'واژهٔ قبلی' }) : null,
      grid,
      hasNext ? btn(h('span', {class: 'step'}, txt(['واژهٔ بعدی', 'Next word']), icon('forward')),
        () => selectWord(wordList[pos + 1], wordList, returnGrid), 'primary next-word') : null,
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
function translation(id, withSave = true) {
  const [fa, en, , phrase] = wordAt(id);
  const meaning = exampleFor(id);
  const playLine = (content, spoken, rate, cls) => {
    return flippable(btn(h('span', { class: 'say-line' }, content, icon('sound')), () => speak(spoken, rate), cls));
  };
  const example = h(
    'span',
    { class: 'example-text' },
    englishLine(id),
    meaning ? h('span', { lang: 'fa', dir: 'rtl' }, meaning) : null,
  );
  const word = playLine(txt([fa, en], 'answer'), en, 0.64, 'say-word');
  return [
    withSave ? saveControl(id, word) : word,
    playLine(example, phrase, 0.84, 'say-example'),
  ];
}
function sentenceClue(id) {
  const english = englishLine(id, true);
  const farsi = h('span', { lang: 'fa', dir: 'rtl' }, exampleFor(id));
  return h('div', { class: 'sentence-clue' }, english, farsi, flipButton(english, farsi, !state.lang));
}
function wordChoice(id, select) {
  const [fa, en] = wordAt(id);
  const english = h('span', { lang: 'en', dir: 'ltr' }, en);
  const farsi = h('span', { lang: 'fa', dir: 'rtl' }, fa);
  const content = h('span', { class: 'option-content' }, tile(id, false), english, farsi);
  return h('div', { class: 'word-tile' },
    btn(content, () => select(id), 'card'), flipButton(english, farsi, false, true));
}
function word(task) {
  const { scene, id } = task,
    [fa, en, cue] = wordAt(id);
  const stage = task.stage || 0;
  const reveal = (n) => {
    if (n === 3) rememberWord(id);
    task.stage = n;
    move();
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
      move();
    };
    const feedback = ok ? ['همین است!', 'That’s the one!'] : ['با هم ببینیم', 'Here it is'];
    page(
      titleFor(task),
      txt(feedback, 'prompt'),
      illustration(target, true),
      ...translation(target),
      actions(
        btn(next, proceed, 'primary'),
        !ok
          ? btn(['دوباره ببینیم', 'Look again'], () => {
              delete task.chosen;
              task.assisted = true;
              move();
            })
          : null,
      ),
    );
    return;
  }
  const select = (i) => {
    rememberWord(target);
    task.chosen = i;
    move();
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
            task.order.map((id) => wordChoice(id, select)),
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
            move();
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
    return choose(task, ['کدام واژه جا افتاده؟', 'Which word fits?'], [task.id, ...others], task.id);
  }
  const hear = flippable(btn(h('span', { class: 'listen' }, icon('sound'), txt(word)), () => speak(word[1], 0.7), 'hear'));
  choose(task, ['کدام تصویر است؟', 'Which picture?'], [task.id, ...others], task.id, hear);
}
function choice(task) {
  const q =
    task.scene === 1 && book.supper?.length ? book.supper[task.course || 0] : book.questions[task.scene];
  choose(task, q, groups[task.scene], q[2], art(task.scene));
}
function previewTray(items, missing, options) {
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
        icon('sound'),
      );
      return flippable(btn(content, () => speak(pair[1], 0.72)));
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
        task.set != null
          ? ['این سه تصویر را به خاطر بسپارید.', 'Remember these three pictures.']
          : ['به این سه تصویر نگاه کنید.', 'Take a look at these three.'],
        'prompt',
      ),
      task.set == null ? show() : previewTray(task.items),
      actions(
        btn(
          ['آماده‌ام', 'I’m ready'],
          () => {
            task.hidden = true;
            move();
          },
          'primary',
        ),
      ),
    );
  } else
    choose(
      task,
      ['کدام تصویر کم است؟', 'Which picture is missing?'],
      [task.items[task.missing], ...ids.filter((i) => !task.items.includes(i))],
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
  const standalone = task.set == null;
  const shop = standalone && tripKey(state.trip) === practiceKey(3);
  const sizes = standalone ? [8, 12, 16] : [8, 12];
  const deal = (size) => {
    // The illustrated edition has four shoes. Add slippers, flats, rain boots
    // and skates. The public sample instead has everyday personal accessories.
    const extra = book === sample ? [94, 97, 100, 117] : [106, 107, 108, 260];
    const candidates = standalone ? [...pool(task), ...extra] : pool(task);
    const ids = shuffle(candidates).slice(0, size / 2);
    task.deck = shuffle(ids.flatMap((x) => [x, x]));
    task.found = [];
    delete task.open;
    delete task.other;
    delete task.peek;
    delete task.ending;
  };
  if (
    !task.deck ||
    (task.deck.length === 6 && !task.found?.length && task.open === undefined && !task.peek)
  )
    deal(sizes.includes(state.cards) ? state.cards : 12);
  task.found ??= [];
  const total = task.deck.length / 2;
  const start = (size) => {
    state.cards = size;
    deal(size);
    move();
  };
  const complete = task.found.length === total;
  if (shop && complete && book.pairEndings?.length) {
    // Select once per deal, including when switching the language at the end.
    if (task.ending == null) {
      task.ending = (state.pairStory || 0) % book.pairEndings.length;
      state.pairStory = task.ending + 1;
      save();
    }
    const [i, j, question, caption] = book.pairEndings[task.ending % book.pairEndings.length];
    const photo = detailPhoto(i, j, false, [question, caption]);
    photo.classList.add('pair-story');
    page(
      titleFor(task),
      txt(
        [
          'هر ' + String(total).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]) + ' جفت را پیدا کردید!',
          'All ' + total + ' pairs found!',
        ],
        'prompt match-heading',
      ),
      photo,
      actions(
        btn(['یک دست دیگر', 'Play again'], () => start(task.deck.length), 'primary'),
        btn(homeLabel, home),
      ),
    );
    return;
  }
  const fresh = !task.peek && !task.found.length && task.open === undefined;
  const peek = () => {
    task.peek = !task.peek;
    move();
  };
  const flip = (i) => {
    // A mismatch stays visible until her next tap. That tap starts the next pair.
    if (task.other !== undefined) {
      delete task.open;
      delete task.other;
    }
    if (task.open === undefined) task.open = i;
    else if (task.deck[task.open] === task.deck[i]) {
      task.found.push(task.deck[i]);
      delete task.open;
    } else task.other = i;
    move();
  };
  save();
  page(
    titleFor(task),
    fresh && standalone
      ? h(
          'div',
          { class: 'match-toolbar' },
          shop ? txt(['دو کارت را برگردانید', 'Turn over two cards'], 'deal-tip') : null,
          txt(['کارت‌ها', 'Cards']),
          sizes.map((size) =>
            btn(String(size), () => start(size), 'board-size', {
              'aria-pressed': String(task.deck.length === size),
              disabled: task.deck.length === size,
            }),
          ),
        )
      : txt(
          complete
            ? ['همه جفت شدند!', 'All paired up!']
            : task.peek
              ? ['جفت‌ها را با هم ببینیم', 'Here are the pairs']
              : task.other !== undefined
                ? ['این دو جفت نیستند', 'These two don’t match']
                : standalone
                  ? [
                      'جفت‌های پیدا شده: ' + task.found.length + ' از ' + total,
                      task.found.length + ' of ' + total + ' pairs',
                    ]
                  : ['تصویرهای یکسان را پیدا کنید', 'Find the matching pairs'],
          'prompt match-heading',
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
            disabled: open,
            'aria-label': open ? wordAt(x)[state.lang] : ['کارت ' + (i + 1), 'Card ' + (i + 1)][state.lang],
          },
        );
      }),
      'pairs deck-' + task.deck.length,
    ),
    complete
      ? shop
        ? actions(
            btn(['یک دست دیگر', 'Play again'], () => start(task.deck.length), 'primary'),
            btn(homeLabel, home),
          )
        : actions(btn(next, () => advance(), 'primary'))
      : task.peek
        ? actions(
            btn(['ادامهٔ بازی', 'Keep playing'], peek, 'primary'),
            shop ? null : btn(next, () => advance()),
          )
        : task.other !== undefined
          ? actions(
              btn(
                ['برگرداندن دو کارت', 'Turn both back'],
                () => {
                  delete task.open;
                  delete task.other;
                  move();
                },
                'primary',
              ),
            )
          : actions(
              btn(['نمایش همهٔ کارت‌ها', 'Reveal all cards'], peek, 'peek-cards'),
              shop ? null : btn(['رد شدن', 'Skip'], () => advance()),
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
  const controls = h('div', { role: 'status' });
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
  else controls.append(txt(['گوش کنید، سپس انتخاب کنید.', 'Listen, then choose.'], 'tune-tip'));
  const ask = (i) => {
    task.pick = i;
    move();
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
    task.pick !== undefined && book !== sample ? txt(book.artists, 'sub') : null,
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
// Fit the lights to the actual image, including letterboxing on a rotated phone.
// All coordinates and sentences come from the paired book, never a network lookup.
let spotlight, photoObserver;
function postcard(i) {
  const photo = albumPhoto(book.album[i]);
  const stage = h('div', { class: 'postcard' }, photo);
  const img = photo.querySelector('img');
  const origin = view;
  const wash = h('span', { class: 'photo-wash', 'aria-hidden': true });
  wash.style.backgroundImage = 'url("' + img.src + '")';
  photo.prepend(wash);
  const dots = book.photoPins[i].map((j) => {
    const focus = book.photoFocus[i][j];
    const word = book.photoWords[i][j][state.lang];
    const marker = btn(
      null,
      () => {
        spotlight = { i, j, origin };
        postcardWord();
        const [, name, , phrase] = book.photoWords[i][j];
        speak(name + '. ' + phrase, 0.8);
      },
      'photo-pin',
      { 'aria-label': word, 'data-detail': j },
    );
    return { marker, focus };
  });
  const place = () => {
    if (!stage.isConnected || !img.naturalWidth) return;
    const box = stage.getBoundingClientRect(),
      pic = img.getBoundingClientRect();
    const factor = Math.min(pic.width / img.naturalWidth, pic.height / img.naturalHeight);
    const w = img.naturalWidth * factor,
      h = img.naturalHeight * factor;
    if (!w || !h) return;
    const left = pic.left - box.left + (pic.width - w) / 2,
      top = pic.top - box.top + (pic.height - h) / 2;
    // A short list of distinct objects leaves room for faces and fingers.
    const chosen = [];
    for (const {
      marker,
      focus: [x, y],
    } of dots) {
      const px = Math.max(25, Math.min(box.width - 25, left + (x * w) / 100));
      const py = Math.max(25, Math.min(box.height - 25, top + (y * h) / 100));
      if (
        chosen.length >= 4 ||
        chosen.some(([a, b]) => Math.hypot(px - a, py - b) < 67) ||
        (px < 72 && py < 72)
      ) {
        marker.remove();
        continue;
      }
      chosen.push([px, py]);
      marker.style.left = px + 'px';
      marker.style.top = py + 'px';
      if (!marker.isConnected) stage.append(marker);
    }
  };
  img.addEventListener('load', place, { once: true });
  stage.attachLights = () => {
    photoObserver = new ResizeObserver(place);
    photoObserver.observe(stage);
    place();
  };
  return stage;
}
function postcardWord() {
  view = postcardWord;
  const { i, j, origin } = spotlight;
  const backToPhoto = () => {
    origin();
    const pin = root.querySelector('[data-detail="' + j + '"]');
    pin?.focus({ preventScroll: true });
  };
  const detail = detailPhoto(i, j, true);
  page(
    book.albumLabels?.[i] || book.album[i],
    detail,
    photoLine(book.photoWords[i][j], photoId(i, j)),
    actions(btn(['بازگشت به عکس', 'Back to photo'], backToPhoto, 'primary')),
  );
}

function detailPhoto(i, j, near = false, surprise) {
  const entry = book.album[i],
    focus = book.photoFocus?.[i]?.[j];
  if (!focus) return albumPhoto(entry);
  const [x, y, scale] = focus;
  const img = h('img', { alt: entry[state.lang] });
  const frame = h('span', { class: 'detail-frame' }, img);
  frame.style.setProperty('--cx', x / 100);
  frame.style.setProperty('--cy', y / 100);
  frame.style.setProperty('--scale', scale);
  const zoomIn = () => {
    frame.style.setProperty('--ratio', img.naturalWidth / img.naturalHeight);
    if (
      !frame.isConnected ||
      !button.classList.contains('close-up') ||
      matchMedia('(prefers-reduced-motion: reduce)').matches ||
      !img.animate
    )
      return;
    const a = frame.getBoundingClientRect(),
      b = img.getBoundingClientRect();
    if (!b.width || !b.height) return;
    const start = Math.min(a.width / b.width, a.height / b.height);
    const dx = a.left - b.left + (a.width - b.width) / 2,
      dy = a.top - b.top + (a.height - b.height) / 2;
    img.animate(
      [{ transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + start + ')' }, { transform: 'none' }],
      { duration: 640, easing: 'cubic-bezier(.2,.73,.25,1)' },
    );
  };
  img.onload = zoomIn;
  img.src = entry[2];
  const label = h('span', { class: 'detail-label' });
  const button = btn(
    h('span', { class: 'detail-stack' }, frame, label),
    () => {
      const close = !button.classList.contains('close-up');
      img.getAnimations?.().forEach((animation) => animation.cancel());
      refresh(close);
      if (close && img.naturalWidth) zoomIn();
      if (surprise && close) speak(surprise[1][1]);
    },
    'snapshot detail',
  );
  function refresh(near) {
    button.classList.toggle('close-up', near);
    const text = (
      surprise ? surprise[Number(near)] : near ? ['عکس کامل', 'Whole photo'] : ['از نزدیک', 'Look closer']
    )[state.lang];
    label.replaceChildren(icon(near ? 'shrink' : 'zoom'), text);
  }
  refresh(near);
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
  const explore = view === browse && !task.read && book.photoPins?.[index]?.length;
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
    explore ? postcard(index) : entry[2] ? albumPhoto(entry) : art(5),
    explore
      ? h(
          'div',
          { class: 'prompt photo-caption' },
          txt(entry),
          txt(['حلقه‌های طلایی را لمس کنید', 'Tap a gold ring'], 'pin-tip'),
        )
      : !task.read
        ? txt(entry, 'prompt')
        : null,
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
      h('span', { class: 'switch-content' }, txt(p), h('span', { class: 'switch-value', 'aria-hidden': true },
        (state[field] ? ['روشن', 'On'] : ['خاموش', 'Off'])[state.lang])),
      () => {
        const y = scrollY;
        state[field] = !state[field];
        save();
        settings();
        scrollTo(0, y);
        root.querySelector('[data-preference="' + field + '"]').focus({preventScroll:true});
      },
      'switch',
      { 'aria-pressed': String(state[field]), 'data-preference': field },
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
    txt(['نمایش و صدا', 'Display and sound'], 'divider', 'h2'),
    toggle('large', ['نوشتهٔ بزرگ‌تر', 'Larger text']),
    toggle('contrast', ['کنتراست بالا', 'High contrast']),
    toggle('sound', ['تلفظ خودکار', 'Read words aloud']),
    txt(['کتاب خانوادگی', 'Family edition'], 'divider', 'h2'),
    !embedded ? btn(['باز کردن کتاب خانوادگی', 'Import family edition'], importPage) : null,
    txt(['فایل‌های صوتی فقط روی این دستگاه می‌مانند.', 'Personal recordings stay on this device.'], 'sub'),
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
    }, 'remove-media'),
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
        }, 'remove-media')
      : null,
    status,
    !embedded ? h('a', { href: '?classic' }, txt(['بازی‌های قبلی', 'Classic games'])) : null,
  );
}
function openBook(b) {
  useEditionVoices(b);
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

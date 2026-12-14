// Text is always [Persian, English]. The public book uses only existing paintings.
export const sample = {
  id: 'garden',
  title: ['یک روز دلنشین', 'A lovely day'],
  greeting: ['خوش آمدید', 'Welcome'],
  closing: ['حالا چای‌تان آماده است. نوش جان!', 'Your tea is ready. Enjoy a quiet moment.'],
  titles: [
    ['وقت چای', 'Tea time'],
    ['سفرهٔ یلدا', 'A winter feast'],
    ['کنار دریا', 'By the sea'],
    ['بازار', 'The bazaar'],
    ['موسیقی', 'Music'],
    ['باغچه', 'The garden'],
  ],
  art: ['theme-teahouse', 'theme-yalda', 'theme-caspian', 'theme-bazaar', 'hero-autumn', 'theme-garden'],
  pictures: [
    'finds/pear',
    'finds/apple',
    'words/tea',
    'finds/kettle',
    'finds/goldfish',
    'objects/umbrella',
    'objects/glasses',
    'objects/watch',
    'objects/wallet',
    'objects/keys',
    'objects/phone',
    'objects/pen',
    'words/watermelon',
    'words/pomegranate',
    'words/pistachio',
    'words/dates',
  ],
  words: [
    ['گلابی', 'Pear', 'پِ', 'A ripe pear'],
    ['سیب', 'Apple', 'اَ', 'A crisp apple'],
    ['چای', 'Tea', 'تی', 'A glass of tea'],
    ['کتری', 'Kettle', 'کِ', 'The kettle is boiling.'],
    ['ماهی قرمز', 'Goldfish', 'گُلد', 'Look at the goldfish.'],
    ['چتر', 'Umbrella', 'آم', 'Open the umbrella.'],
    ['عینک', 'Glasses', 'گِلَ', 'Here are my glasses.'],
    ['ساعت مچی', 'Watch', 'وا', 'What a lovely watch!'],
    ['کیف پول', 'Wallet', 'وا', 'My wallet is in my bag.'],
    ['کلیدها', 'Keys', 'کی', 'Here are my keys.'],
    ['تلفن', 'Phone', 'فُ', 'My phone is ringing.'],
    ['خودکار', 'Pen', 'پِ', 'May I borrow a pen?'],
    ['هندوانه', 'Watermelon', 'وا', 'A slice of watermelon'],
    ['انار', 'Pomegranate', 'پا', 'Pomegranate seeds'],
    ['پسته', 'Pistachio', 'پی', 'A handful of pistachios'],
    ['خرما', 'Dates', 'دِی', 'Dates with tea'],
  ],
  examples: [
    'یک گلابی رسیده',
    'یک سیب ترد',
    'یک استکان چای',
    'آب کتری دارد می\u200cجوشد.',
    'ماهی قرمز را ببین.',
    'چتر را باز کن.',
    'این هم عینکم.',
    'چه ساعت مچی قشنگی!',
    'کیف پولم توی کیفم است.',
    'این هم کلیدهایم.',
    'تلفنم زنگ می\u200cخورد.',
    'می\u200cشود یک خودکار قرض بگیرم؟',
    'یک برش هندوانه',
    'دانه\u200cهای انار',
    'یک مشت پسته',
    'خرما با چای',
  ],
  questions: [
    ['کدام را دم کنیم؟', 'What shall we brew?', 2],
    ['کدام را دانه کنیم؟', 'Which fruit has ruby seeds?', 13],
    ['باران می‌آید. چه چیزی باز کنیم؟', 'It’s raining. What should we open?', 5],
    ['برای باز کردن در چه لازم داریم؟', 'What opens the door?', 9],
  ],
  album: [
    ['در باغ چه میوه‌ای دوست دارید بچینید؟', 'What would you pick in a garden?'],
    ['دوست دارید با چه کسی چای بخورید؟', 'Who would you share tea with?'],
  ],
  artists: ['آواز', 'Song'],
};
export function validate(b) {
  const list = (x, n) => Array.isArray(x) && x.length === n;
  const pair = (x) => Array.isArray(x) && typeof x[0] === 'string' && typeof x[1] === 'string';
  const image = (x) =>
    typeof x === 'string' && /^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/]+=*$/.test(x);
  const guestBook = g => list(g.seats,3) && g.seats.every(pair) && pair(g.note) && pair(g.signature) &&
    [g.portraits,g.cardBack,g.postcard].every(src=>src==null||image(src)) &&
    (g.album==null || (pair(g.album.title) && Array.isArray(g.album.pages) &&
      g.album.pages.length>0 && g.album.pages.length<=6 &&
      g.album.pages.every(page=>image(page?.src) && pair(page.caption) && pair(page.alt))));
  if (
    !b ||
    !/^book-[a-z0-9-]{1,48}$/.test(b.id) ||
    ![b.title, b.greeting, b.closing, b.artists].every(pair) ||
    (b.gameGuests != null && !guestBook(b.gameGuests)) ||
    !list(b.titles, 6) ||
    !b.titles.every(pair) ||
    (b.greetings != null && (!list(b.greetings, 6) || !b.greetings.every(pair))) ||
    !list(b.words, 16) ||
    !b.words.every((w) => list(w, 4) && w.every((v) => typeof v === 'string')) ||
    (b.examples != null &&
      (!list(b.examples, 16) || !b.examples.every((x) => typeof x === 'string' && x.trim()))) ||
    !list(b.questions, 4) ||
    !b.questions.every((q, i) => pair(q) && Number.isInteger(q[2]) && groups[i].includes(q[2])) ||
    !image(b.scenes) ||
    !image(b.tiles) ||
    !image(b.cover) ||
    !Array.isArray(b.album) ||
    !b.album.length ||
    (b.albumLabels != null && (!list(b.albumLabels, b.album.length) || !b.albumLabels.every(pair))) ||
    !b.album.every((a) => pair(a) && image(a[2]) && (!a[3] || pair(a[3]))) ||
    (b.photoWords != null &&
      (!list(b.photoWords, b.album.length) ||
        !b.photoWords.every(
          (section) =>
            Array.isArray(section) &&
            section.length > 0 &&
            section.every((w) => list(w, 4) && w.every((x) => typeof x === 'string' && x.trim())),
        ))) ||
    (b.photoFocus != null &&
      (!b.photoWords ||
        !list(b.photoFocus, b.album.length) ||
        !b.photoFocus.every(
          (row, i) =>
            list(row, b.photoWords[i].length) &&
            row.every(
              (point) =>
                point === null ||
                (list(point, 3) &&
                  point.every(Number.isFinite) &&
                  point[0] >= 0 &&
                  point[0] <= 100 &&
                  point[1] >= 0 &&
                  point[1] <= 100 &&
                  point[2] > 1 &&
                  point[2] <= 10),
            ),
        ))) ||
    (b.singers && (!list(b.singers, 2) || !b.singers.every(pair))) ||
    (b.notes && (!list(b.notes, 6) || !b.notes.every(pair))) ||
    (b.photoPins != null &&
      (!b.photoFocus ||
        !list(b.photoPins, b.album.length) ||
        !b.photoPins.every(
          (indices, i) =>
            Array.isArray(indices) &&
            indices.length === new Set(indices).size &&
            indices.every((j) => Number.isInteger(j) && !!b.photoFocus[i][j]),
        ))) ||
    (b.pairEndings != null &&
      (!Array.isArray(b.pairEndings) ||
        !b.pairEndings.every(
          (item) =>
            list(item, 4) &&
            Number.isInteger(item[0]) &&
            Number.isInteger(item[1]) &&
            b.photoFocus?.[item[0]]?.[item[1]] &&
            pair(item[2]) &&
            pair(item[3]),
        ))) ||
    (b.supper && (!Array.isArray(b.supper) || !b.supper.every((q) => pair(q) && groups[1].includes(q[2]))))
  )
    throw Error('Invalid book');
  return b;
}
export const groups = [
  [0, 1, 2, 3],
  [12, 13, 14, 15],
  [4, 5, 6, 7],
  [8, 9, 10, 11],
];
export function schedule(previous = {}, credit, now = Date.now()) {
  const level = Math.max(0, Math.min(6, (previous.level || 0) + credit));
  const date = new Date(now);
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + (credit === 0 ? 1 : [1, 1, 3, 7, 14, 30, 60][level]));
  return { level, due: +date, last: now };
}
// Preserve the requested opening scene. Prefer overdue reviews and rotate unseen words.
export function plan(start, minutes, history, visits, now = Date.now()) {
  const order = [0, 3, 2, 1, 4, 5],
    pos = order.indexOf(start);
  const route = order.slice(pos).concat(order.slice(0, pos));
  const tasks = [];
  for (const scene of route.slice(0, minutes === 3 ? 1 : minutes === 5 ? 3 : 6)) {
    const visit = visits[scene] || 0;
    if (scene >= 4) {
      tasks.push({ scene, type: scene === 4 ? 'music' : 'album', index: visit });
      continue;
    }
    const ids = groups[scene].slice().sort((a, b) => (history[a]?.due ?? now) - (history[b]?.due ?? now));
    tasks.push({ scene, type: ['tray', 'choice', 'word', 'match'][scene], id: ids[0] });
    if (scene !== 2) tasks.push({ scene, type: 'word', id: ids[0] });
    else tasks.push({ scene, type: 'choice', id: ids[0] });
    if (minutes === 3 || minutes === 10) tasks.push({ scene, type: 'word', id: ids[1] });
  }
  return tasks;
}

// Derive the bookmark from the original tasks, including games saved by earlier versions.
// A daily trip may be stopped on its review, or on a retry after its last set.
export function tripKey(trip) {
  if (!trip) return null;
  if (trip.tasks.some((t) => t.completedRound != null)) return 'daily';
  const { scene, set } = trip.tasks[0];
  return practiceKey(scene, set);
}
export function practiceKey(scene, set) {
  return set == null ? 'scene-' + scene : 'set-' + set;
}

// One slot per activity, with no copies of the active trip or of the book's media.
export function switchTrip(state, key, makeTasks) {
  const active = tripKey(state.trip);
  if (active === key) return;
  if (active) {
    state.paused ??= {};
    state.paused[active] = state.trip;
  }
  const saved = state.paused?.[key];
  if (saved?.tasks?.[saved.at]) {
    state.trip = saved;
    delete state.paused[key];
  } else state.trip = { tasks: makeTasks(), at: 0 };
}

// Space each photo's words through one complete cycle, even for unequal sections.
export function photoRotation(sections) {
  return (sections || [])
    .flatMap((section, i) => section.map((_, j) => ({ i, j, position: j / section.length })))
    .sort((a, b) => a.position - b.position)
    .map(({ i, j }) => ({ i, j }));
}

// Shared by the renderer and both offline builds. The second value keeps the
// subject in frame when a wide painting is cropped to a phone screen.
export const backdrops = {
  courtyard: ['scenes/hero-spring', 68],
  garden: ['scenes/theme-garden', 50],
  terrace: ['scenes/hero-summer', 72],
  orchard: ['scenes/hero-autumn', 71],
  home: ['scenes/hero-winter', 84],
  bazaar: ['scenes/theme-bazaar', 59],
  coast: ['scenes/theme-caspian', 35],
  tea: ['scenes/theme-teahouse', 29],
  dinner: ['scenes/theme-yalda', 59],
  guests: ['scenes/theme-nowruz', 53],
  music: ['scenes/rest', 33],
  album: ['scenes/welcome', 62],
  night: ['bg/night', 61],
};
export const backdropFiles = [
  'assets/art/bg/tiles.webp',
  ...Object.values(backdrops).map(([path]) => 'assets/art/' + path + '.webp'),
];

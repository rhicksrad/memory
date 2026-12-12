import { sample, groups, schedule, plan, validate } from './chapters.js';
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
function page(title, ...body) {
  stop();
  const main = view === home;
  const html = document.documentElement;
  html.dir = state.lang ? 'ltr' : 'rtl';
  html.lang = state.lang ? 'en' : 'fa';
  html.className = [state.large ? 'large' : '', state.contrast ? 'contrast' : ''].join(' ');
  const top = h(
    'header',
    {},
    main
      ? symbol('settings', ['تنظیمات', 'Settings'], settings)
      : btn(h('span', { class: 'home' }, icon('home'), state.lang ? 'Home' : 'خانه'), home, 'plain'),
    txt(book.title, 'brand'),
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
  root.replaceChildren(
    top,
    h(
      'main',
      { id: 'main' },
      warning
        ? txt(
            ['ذخیره‌سازی ممکن نیست. می‌توانید بازی کنید.', 'Saving unavailable. You can still play.'],
            'notice',
          )
        : null,
      title ? txt(title, 'heading', 'h1') : null,
      ...body,
    ),
  );
  scrollTo(0, 0);
  const focus = root.querySelector('h1') || root.querySelector('main');
  focus.tabIndex = -1;
  focus.focus({ preventScroll: true });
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
function tile(i, alt = true) {
  const a = alt ? book.words[i][0] : '';
  return book.tiles
    ? h('span', {
        class: 'tile',
        role: alt ? 'img' : null,
        'aria-label': a || null,
        lang: 'fa',
        style: {
          backgroundImage: 'url(' + book.tiles + ')',
          backgroundPosition: ((i % 4) * 100) / 3 + '% ' + (Math.floor(i / 4) * 100) / 3 + '%',
        },
      })
    : h('img', { class: 'tile', lang: 'fa', alt: a, src: 'assets/art/' + book.pictures[i] + '.webp' });
}
function home() {
  view = home;
  const trip = state.trip,
    s = trip?.tasks[trip.at]?.scene ?? 0;
  const pick = () => begin(0);
  const hero = h(
    'section',
    { class: 'hero' },
    art(s),
    h(
      'div',
      { class: 'invitation' },
      txt(trip ? ['خوش برگشتید', 'Welcome back'] : book.greeting, 'heading', 'h1'),
      btn(
        h(
          'span',
          { class: 'launch' },
          icon('play'),
          txt(trip ? ['ادامهٔ بازی', 'Continue playing'] : ['با یک چای شروع کنیم', 'Start with tea']),
        ),
        trip ? run : pick,
        'primary',
      ),
      trip
        ? txt(book.titles[s], 'sub')
        : row(
            ...[3, 5, 10].map((m) =>
              btn(
                [String(m).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]) + ' دقیقه', m + ' min'],
                () => {
                  state.minutes = m;
                  save();
                  home();
                },
                'time',
                { 'aria-pressed': m === state.minutes ? 'true' : 'false' },
              ),
            ),
          ),
    ),
  );
  page(
    null,
    hero,
    book === sample ? btn(['باز کردن کتاب خانوادگی', 'Import family edition'], importPage) : null,
    txt(['یا جایی را انتخاب کنید', 'Or choose a place'], 'divider', 'h2'),
    h(
      'div',
      { class: 'places' },
      book.titles.map((p, i) =>
        btn(h('span', {}, art(i), txt(p)), () => begin(i, true), 'place', { 'data-place': i }),
      ),
    ),
  );
}
function begin(scene, single = false) {
  if (state.trip) {
    view = () => begin(scene, single);
    page(
      ['بازی قبلی را ادامه بدهیم؟', 'Continue your last game?'],
      art(state.trip.tasks[state.trip.at].scene),
      btn(['ادامه', 'Continue'], run, 'primary'),
      btn(['شروع بازی تازه', 'Start a new game'], () => {
        state.trip = null;
        begin(scene, single);
      }),
    );
    return;
  }
  state.trip = { tasks: plan(scene, single ? 3 : state.minutes, state.history, state.visits), at: 0 };
  save();
  run();
}
function run() {
  const task = state.trip.tasks[state.trip.at];
  view = run;
  ({ word, tray, choice, match, music, album })[task.type](task);
}
const next = ['ادامه', 'Continue'];
function advance(credit) {
  const t = state.trip,
    task = t.tasks[t.at];
  if (task.type === 'word') state.history[task.id] = schedule(state.history[task.id], credit);
  t.at++;
  if (t.tasks[t.at]?.scene !== task.scene) state.visits[task.scene] = (state.visits[task.scene] || 0) + 1;
  if (t.at === t.tasks.length) {
    state.trip = null;
    save();
    finish();
  } else {
    save();
    run();
  }
}
function finish() {
  view = finish;
  page(
    ['این بار نوبت ماست', 'This time, it’s our turn'],
    book.cover ? h('img', { class: 'photo', src: book.cover, alt: book.title[state.lang] }) : art(0),
    txt(book.closing, 'prompt'),
    recordings(['voice']),
    btn(['بازگشت به خانه', 'Back home'], home, 'primary'),
  );
}
function speak(text, rate = 0.84) {
  if (!window.speechSynthesis) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-CA';
  u.rate = rate;
  const voice = speechSynthesis.getVoices().find((v) => v.localService && v.lang.startsWith('en'));
  if (voice) u.voice = voice;
  speechSynthesis.speak(u);
}
function word(task) {
  const { scene, id } = task,
    [fa, en, cue, phrase] = book.words[id];
  const stage = task.stage || 0;
  const reveal = (n) => {
    task.stage = n;
    save();
    run();
  };
  const listen = window.speechSynthesis
    ? row(
        btn(['آهسته', 'Slowly'], () => speak(en, 0.58)),
        btn(['گوش کنید', 'Listen'], () => speak(phrase)),
      )
    : null;
  page(
    book.titles[scene],
    h('div', { class: 'object' }, tile(id)),
    ...(stage < 3
      ? [
          txt(['به انگلیسی چه می‌شود؟', 'What’s this in English?'], 'prompt'),
          stage ? txt([fa, stage === 2 ? en.slice(0, 2) + '…' : ''], 'answer') : null,
          stage === 2 ? txt([cue + '…', ''], 'prompt') : null,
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
        ]
      : [
          txt([fa, en], 'answer'),
          txt(['', phrase], 'sentence'),
          listen,
          btn(['یادم آمد', 'I remembered'], () => advance(task.hint ? 0 : 1), 'primary'),
          btn(['دوباره تمرین کنیم', 'Practise again'], () => {
            const t = state.trip;
            if (!task.retry) {
              // Leave at least two other turns between presentations.
              if (t.tasks.length - t.at < 4)
                t.tasks.push({ type: 'tray', scene, id }, { type: 'match', scene, id });
              t.tasks.push({ type: 'word', scene, id, retry: true });
            }
            advance(-1);
          }),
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
    page(
      book.titles[scene],
      lead,
      txt(ok ? ['همین است!', 'That’s the one!'] : ['با هم ببینیم', 'Here it is'], 'prompt'),
      h('div', { class: 'object' }, tile(target)),
      txt(book.words[target], 'answer'),
      btn(next, proceed, 'primary'),
    );
    return;
  }
  task.order ??= shuffle(ids);
  save();
  page(
    book.titles[scene],
    lead,
    task.type === 'choice' && !task.course && book.notes ? txt(book.notes[scene], 'sub') : null,
    txt(prompt, 'prompt'),
    h(
      'div',
      { class: 'grid' },
      task.order.map((i) =>
        btn(
          tile(i),
          () => {
            task.chosen = i;
            save();
            run();
            if (state.sound) speak(book.words[target][1]);
          },
          'card',
        ),
      ),
    ),
  );
}
function choice(task) {
  const q =
    task.scene === 1 && book.supper?.length ? book.supper[task.course || 0] : book.questions[task.scene];
  choose(task, q, groups[task.scene], q[2], art(task.scene));
}
function tray(task) {
  const ids = groups[task.scene];
  task.items ??= shuffle(ids).slice(0, 3);
  task.missing ??= task.order ? 0 : Math.floor(Math.random() * 3);
  const show = (which) =>
    h(
      'div',
      { class: 'tray' },
      which.map((i) => tile(i)),
    );
  if (!task.hidden) {
    save();
    page(
      book.titles[task.scene],
      art(task.scene),
      book.notes ? txt(book.notes[task.scene], 'sub') : null,
      txt(['به این سه تصویر نگاه کنید.', 'Take a look at these three.'], 'prompt'),
      show(task.items),
      btn(
        ['آماده‌ام', 'I’m ready'],
        () => {
          task.hidden = true;
          save();
          run();
        },
        'primary',
      ),
    );
  } else
    choose(
      task,
      ['کدام تصویر را برداشتیم؟', 'Which picture is missing?'],
      [task.items[task.missing], ids.find((i) => !task.items.includes(i))],
      task.items[task.missing],
      show(task.items.filter((_, i) => i !== task.missing)),
    );
}
function match(task) {
  task.deck ??= shuffle(
    shuffle(groups[task.scene])
      .slice(0, 3)
      .flatMap((x) => [x, x]),
  );
  task.found ??= [];
  const complete = task.found.length === 3;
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
    book.titles[task.scene],
    book.notes ? txt(book.notes[task.scene], 'sub') : null,
    txt(
      complete
        ? ['همه جفت شدند!', 'All paired up!']
        : ['تصویرهای یکسان را پیدا کنید', 'Find the matching pairs'],
      'prompt',
    ),
    h(
      'div',
      { class: 'grid three' },
      task.deck.map((x, i) => {
        const found = task.found.includes(x),
          open = found || i === task.open || i === task.other;
        return btn(
          open ? tile(x) : h('span', { class: 'motif' }, '✦'),
          () => flip(i),
          'card ' +
            (task.scene === 3 && task.deck.indexOf(x) !== i ? 'mirror ' : '') +
            (found ? 'paired' : ''),
          {
            disabled: open || task.other !== undefined,
            'aria-label': open
              ? book.words[x][state.lang]
              : ['کارت ' + (i + 1), 'Card ' + (i + 1)][state.lang],
          },
        );
      }),
    ),
    complete
      ? btn(next, () => advance(), 'primary')
      : task.other !== undefined
        ? btn(
            ['یک بار دیگر', 'Try another pair'],
            () => {
              delete task.open;
              delete task.other;
              save();
              run();
            },
            'primary',
          )
        : null,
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
    art(4),
    book.notes ? txt(book.notes[4], 'sub') : null,
    txt(['آهنگ بالا می‌رود یا پایین؟', 'Does the tune rise or fall?'], 'prompt'),
    controls,
    btn(['شنیدن ملودی', 'Play the tune'], play, task.pick === undefined ? 'primary' : ''),
    task.pick === undefined
      ? row(
          btn(['بالا', 'Rises'], () => ask(true)),
          btn(['پایین', 'Falls'], () => ask(false)),
        )
      : h(
          'div',
          { class: 'flow' },
          task.pick === up ? txt(['درست است', 'That’s it!']) : null,
          txt(
            up ? ['نت‌ها بالا می‌روند.', 'The notes rise.'] : ['نت‌ها پایین می‌آیند.', 'The notes fall.'],
            'prompt',
          ),
          btn(next, () => advance(), 'primary'),
        ),
    txt(book.artists, 'sub'),
    recordings(['song', 'second']),
  );
}
function album(task) {
  const index = task.pos || 0,
    entry = book.album[index];
  const caption = entry[3]
    ? task.read
      ? txt(entry[3], 'story')
      : btn(['قصهٔ این عکس', 'The story behind it'], () => {
          task.read = true;
          save();
          run();
        })
    : null;
  page(
    book.titles[5],
    entry[2] ? h('img', { class: 'photo', src: entry[2], alt: entry[state.lang] }) : art(5),
    txt(entry, 'prompt'),
    caption,
    btn(
      index + 1 < book.album.length ? ['صفحهٔ بعد', 'Next page'] : ['پایان آلبوم', 'Finish album'],
      () => {
        if (index + 1 === book.album.length) advance();
        else {
          task.read = false;
          task.pos = index + 1;
          save();
          run();
        }
      },
      'primary',
    ),
    index
      ? btn(['صفحهٔ قبل', 'Previous page'], () => {
          task.read = false;
          task.pos = index - 1;
          save();
          run();
        })
      : null,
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
  try {
    const raw = JSON.parse(localStorage.getItem(key()));
    if (raw && raw.history && raw.visits && (!raw.trip || raw.trip.tasks?.[raw.trip.at]))
      Object.assign(state, raw);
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

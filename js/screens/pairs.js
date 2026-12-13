// Two languages: the English word deck. Each word comes back on the same
// spaced schedule as the player's own cards: learn it with its picture, then
// meet it again a few cards later, then on later days. Two kinds of question
// take turns: from Farsi to English (pick the English word), and from English
// to meaning (pick the picture). A wrong tap just shows the right one.
import * as store from '../store.js';
import { h, button, cardProgress, render, screen, play, sayEnglish, shuffle, pick } from '../ui.js';
import { wordFlip, bi, en as enText, PRAISE } from '../i18n.js';
import { painting, praiseBlock } from '../art.js';
import { VOCAB, PAIR_LEVELS } from '../vocab.js';
import { ADVANCED, KINDS, gapOf } from '../advanced.js';
import { hiddenChoices, letterClue } from '../difficulty.js';
import { pickSessionItems, SessionQueue, review, isNew, newSchedule, adjustLevel } from '../scheduler.js';

const TITLE = ['دو زبان', 'Two languages'];

// The deck depends on the English level: idioms, phrasal verbs and harder
// words by default, or everyday picture words.
export function currentDeck(settings) {
  return settings.english === 'basic' ? VOCAB : ADVANCED;
}

export function deckItems(cards, deck = ADVANCED) {
  return deck.map((v, i) => ({ id: v.id, created: i, schedule: cards[v.id] || newSchedule(0) }));
}

function soundOn() {
  return store.get().settings.sound;
}

function listenBtn(word) {
  return button(['گوش کنید', 'Listen'], () => sayEnglish(word), 'btn-quiet listen');
}

export function runPairs({ onFinish, maxItems = 6 } = {}) {
  const now = Date.now();
  const s = store.get();
  const deck = currentDeck(s.settings);
  const byId = new Map(deck.map((v) => [v.id, v]));
  const ids = pickSessionItems(deckItems(s.vocab.cards, deck), now, { maxItems, maxNew: 3 });

  if (!ids.length) {
    render(
      screen(
        { title: TITLE, game: true },
        bi('فعلاً همه را مرور کرده‌اید', 'All caught up', { tag: 'h1' }),
        bi('وقتی زمان مرور برسد، کلمه‌ها دوباره می‌آیند.', 'Your words will return when they’re due for review.', { tag: 'p' }),
        h('div', { class: 'stack' }, onFinish ? button(['بازگشت به بازی‌ها', 'Back to games'], () => onFinish({}), 'btn-primary btn-big') : h('a', { class: 'btn btn-primary btn-big', href: '#/' }, bi('برگشت به خانه', 'Back to the start'))),
      ),
    );
    return;
  }

  const queue = new SessionQueue(ids.map((id) => ({ id, isNew: isNew(s.vocab.cards[id] || newSchedule(0)) })));
  const total = ids.length;
  let turn = 0;

  function next() {
    if (queue.done) return finish();
    const card = queue.current;
    const v = byId.get(card.id);
    if (v.ex) {
      if (card.mode === 'learn') showLearnX(v);
      else if (turn++ % 2 === 0) askGap(v);
      else askMeaning(v);
      return;
    }
    if (card.mode === 'learn') showLearn(v);
    else if (turn++ % 2 === 0) askEnglish(v);
    else askPicture(v);
  }

  function wordCard(v, { showEn = true } = {}) {
    return h(
      'div',
      { class: 'word-card' },
      h('span', { class: 'word-pic' }, painting(v.art, { alt: '', eager: true })),
      h('div', { class: 'word-names' },
        showEn ? wordFlip(
          enText(v.en, 'w-en'),
          h('span', { lang: 'fa', dir: 'rtl' },
            h('span', { class: 'w-fa' }, v.fa),
            h('span', { class: 'w-say' }, `تلفظ: ${v.say}`)),
        ) : h('span', { class: 'w-fa', lang: 'fa', dir: 'rtl' }, v.fa),
      ),
    );
  }

  function showLearn(v) {
    render(
      screen(
        { title: TITLE, game: true },
        cardProgress(queue, ids),
        bi('یک کلمهٔ تازه:', 'A new word:', { tag: 'p' }),
        wordCard(v),
        bi('چند لحظه نگاهش کنید و بلند بگویید. کمی بعد دوباره می‌آید.', 'Take a moment with it and say it out loud. It will come back in a little while.', { tag: 'p', cls: 'muted' }),
        h('div', { class: 'stack' }, listenBtn(v.en), button(['یاد گرفتم', 'Got it'], () => { play('tap'); queue.learned(); next(); }, 'btn-primary btn-big', { 'data-autofocus': true })),
      ),
    );
    if (soundOn()) sayEnglish(v.en);
  }

  function level() {
    return PAIR_LEVELS[Math.min(store.get().vocab.level, PAIR_LEVELS.length - 1)];
  }

  function others(v, n) {
    return shuffle(deck.filter((x) => x.id !== v.id && x.en !== v.en)).slice(0, n);
  }

  // Farsi to English: pick the English word.
  function askEnglish(v) {
    const cfg = level();
    const options = shuffle([v, ...others(v, cfg.choices - 1)]);
    const fb = h('p', { class: 'feedback', role: 'status' });
    let missed = false;
    const nextBtn = button(['بعدی', 'Next'], () => done(v, !missed), 'btn-primary btn-big', { hidden: true });
    const tiles = options.map((o) =>
      h('button', { type: 'button', class: 'tile tile-word', lang: 'en', dir: 'ltr', onClick: (e) => choose(o, e.currentTarget) }, o.en),
    );
    function settle() {
      tiles.forEach((t, k) => {
        t.disabled = true;
        if (options[k] === v) t.classList.add(missed ? 'is-shown' : 'is-right');
      });
      nextBtn.hidden = false;
      nextBtn.focus();
      if (soundOn()) sayEnglish(v.en);
    }
    function choose(o, el) {
      if (o === v) {
        const p = pick(PRAISE);
        fb.className = 'feedback good';
        fb.replaceChildren(bi(p[0], p[1]));
        play('good');
      } else {
        missed = true;
        el.classList.add('nudge');
        play('soft');
        fb.className = 'feedback gentle';
        fb.replaceChildren(bi(`«${v.fa}» به انگلیسی می‌شود:`, `In English, “${v.fa}” is:`), h('span', { class: 'fb-word', lang: 'en' }, v.en));
      }
      settle();
    }
    render(
      screen(
        { title: TITLE, game: true },
        cardProgress(queue, ids),
        cfg.picture ? wordCard(v, { showEn: false }) : h('div', { class: 'word' }, h('span', { lang: 'fa', dir: 'rtl' }, v.fa)),
        bi('به انگلیسی چه می‌شود؟', 'What is it in English?', { tag: 'p', cls: 'prompt' }),
        hiddenChoices(h('div', { class: `grid ${options.length > 2 ? 'cols-2' : ''}` }, tiles), { clue: letterClue(v.en) }).el,
        fb,
        h('div', { class: 'stack' }, nextBtn),
      ),
    );
  }

  // English to meaning: hear and read the English word, pick its picture.
  function askPicture(v) {
    const cfg = level();
    const options = shuffle([v, ...others(v, Math.max(2, cfg.choices) - 1)]);
    const fb = h('p', { class: 'feedback', role: 'status' });
    let missed = false;
    const nextBtn = button(['بعدی', 'Next'], () => done(v, !missed), 'btn-primary btn-big', { hidden: true });
    const tiles = options.map((o) =>
      h('button', { type: 'button', class: 'tile tile-art', 'aria-label': o.fa, 'data-word': o.id, onClick: (e) => choose(o, e.currentTarget) }, painting(o.art)),
    );
    function choose(o, el) {
      tiles.forEach((t, k) => {
        t.disabled = true;
        if (options[k] === v) t.classList.add(o === v ? 'is-right' : 'is-shown');
      });
      if (o === v) {
        const p = pick(PRAISE);
        fb.className = 'feedback good';
        fb.replaceChildren(bi(`${p[0]} «${v.en}» یعنی ${v.fa}.`, `${p[1]} “${v.en}” means ${v.fa}.`));
        play('good');
      } else {
        missed = true;
        el.classList.add('nudge');
        play('soft');
        fb.className = 'feedback gentle';
        fb.replaceChildren(bi(`«${v.en}» یعنی ${v.fa}. این است.`, `“${v.en}” means ${v.fa}. It’s this one.`));
      }
      nextBtn.hidden = false;
      nextBtn.focus();
    }
    render(
      screen(
        { title: TITLE, game: true },
        cardProgress(queue, ids),
        h('div', { class: 'word' }, enText(v.en)),
        h('div', { class: 'stack' }, listenBtn(v.en)),
        bi('کدام است؟', 'Which one is it?', { tag: 'p', cls: 'prompt' }),
        hiddenChoices(h('div', { class: `grid ${options.length > 2 ? 'cols-3' : ''}` }, tiles), { clue: [`با «${v.fa.charAt(0)}» شروع می‌شود.`, `In Farsi it starts with “${v.fa.charAt(0)}”.`] }).el,
        fb,
        h('div', { class: 'stack' }, nextBtn),
      ),
    );
    if (soundOn()) sayEnglish(v.en);
  }

  // ---- Advanced items: phrasal verbs, idioms and harder words ----------
  function kindTag(v) {
    const [kf, ke] = KINDS[v.kind];
    return bi(kf, ke, { tag: 'p', cls: 'kind-tag' });
  }

  function example(v) {
    return h('div', { class: 'example' }, wordFlip(enText(v.ex, 'ex-en'), h('span', { class: 'ex-fa', lang: 'fa', dir: 'rtl' }, v.exFa)));
  }

  function showLearnX(v) {
    render(
      screen(
        { title: TITLE, game: true },
        cardProgress(queue, ids),
        h('div', { class: 'x-card' },
          kindTag(v),
          wordFlip(enText(v.en, 'x-en'), h('span', { class: 'x-fa', lang: 'fa', dir: 'rtl' }, v.fa)),
          example(v),
        ),
        bi('جمله را یک بار بلند بخوانید. کمی بعد دوباره می‌آید.', 'Read the sentence out loud once. It will come back in a little while.', { tag: 'p', cls: 'muted' }),
        h('div', { class: 'stack' }, listenBtn(v.ex), button(['یاد گرفتم', 'Got it'], () => { play('tap'); queue.learned(); next(); }, 'btn-primary btn-big', { 'data-autofocus': true })),
      ),
    );
    if (soundOn()) sayEnglish(v.ex);
  }

  function choicesFor(n) {
    return Math.max(3, Math.min(4, n));
  }

  function reply(fb, ok, v) {
    if (ok) {
      const p = pick(PRAISE);
      fb.className = 'feedback good';
      fb.replaceChildren(bi(p[0], p[1]));
      play('good');
    } else {
      fb.className = 'feedback gentle';
      fb.replaceChildren(bi(`جواب: «${v.en}»، یعنی ${v.fa}.`, `“${v.en}” means ${v.fa}.`));
      play('soft');
    }
    fb.append(h('span', { class: 'fb-ex', lang: 'en', dir: 'ltr' }, v.ex));
    if (soundOn()) sayEnglish(v.ex);
  }

  // Fill the gap: the Farsi meaning and the sentence; pick the English.
  function askGap(v) {
    const n = choicesFor(level().choices);
    const options = shuffle([v.ans, ...shuffle(v.wrong).slice(0, n - 1)]);
    const fb = h('div', { class: 'feedback', role: 'status' });
    let missed = false;
    const nextBtn = button(['بعدی', 'Next'], () => done(v, !missed), 'btn-primary btn-big', { hidden: true });
    const tiles = options.map((o) => h('button', { type: 'button', class: 'tile tile-word tile-phrase', lang: 'en', dir: 'ltr', onClick: (e) => choose(o, e.currentTarget) }, o));
    function choose(o, el) {
      const ok = o === v.ans;
      if (!ok) { missed = true; el.classList.add('nudge'); }
      tiles.forEach((t, k) => { t.disabled = true; if (options[k] === v.ans) t.classList.add(ok ? 'is-right' : 'is-shown'); });
      reply(fb, ok, v);
      nextBtn.hidden = false;
      nextBtn.focus();
    }
    render(
      screen(
        { title: TITLE, game: true },
        cardProgress(queue, ids),
        kindTag(v),
        h('div', { class: 'x-card' },
          bi(`معنی: ${v.fa}`, '', { tag: 'p', cls: 'x-hint' }),
          h('p', { class: 'x-gap', lang: 'en', dir: 'ltr' }, gapOf(v)),
        ),
        bi('کدام جای خالی را پر می‌کند؟', 'Which words fill the gap?', { tag: 'p', cls: 'prompt' }),
        hiddenChoices(h('div', { class: 'stack choices' }, tiles), { clue: letterClue(v.ans) }).el,
        fb,
        h('div', { class: 'stack' }, nextBtn),
      ),
    );
  }

  // Meaning: the English and its sentence; pick the Farsi meaning.
  function askMeaning(v) {
    const n = choicesFor(level().choices);
    const same = deck.filter((x) => x.ex && x.id !== v.id && x.kind === v.kind);
    const options = shuffle([v, ...shuffle(same).slice(0, n - 1)]);
    const fb = h('div', { class: 'feedback', role: 'status' });
    let missed = false;
    const nextBtn = button(['بعدی', 'Next'], () => done(v, !missed), 'btn-primary btn-big', { hidden: true });
    const tiles = options.map((o) => h('button', { type: 'button', class: 'tile tile-meaning', lang: 'fa', dir: 'rtl', onClick: (e) => choose(o, e.currentTarget) }, o.fa));
    function choose(o, el) {
      const ok = o === v;
      if (!ok) { missed = true; el.classList.add('nudge'); }
      tiles.forEach((t, k) => { t.disabled = true; if (options[k] === v) t.classList.add(ok ? 'is-right' : 'is-shown'); });
      reply(fb, ok, v);
      nextBtn.hidden = false;
      nextBtn.focus();
    }
    render(
      screen(
        { title: TITLE, game: true },
        cardProgress(queue, ids),
        kindTag(v),
        h('div', { class: 'x-card' },
          h('p', { class: 'x-en', lang: 'en', dir: 'ltr' }, v.en),
          h('p', { class: 'ex-en', lang: 'en', dir: 'ltr' }, v.ex),
        ),
        h('div', { class: 'stack' }, listenBtn(v.ex)),
        bi('یعنی چه؟', 'Which Farsi meaning matches?', { tag: 'p', cls: 'prompt' }),
        hiddenChoices(h('div', { class: 'stack choices' }, tiles), { clue: [`معنی‌اش با «${v.fa.split(/\s+/)[0]}» شروع می‌شود.`, `In Farsi, its meaning starts with “${v.fa.split(/\s+/)[0]}”.`] }).el,
        fb,
        h('div', { class: 'stack' }, nextBtn),
      ),
    );
  }

  function done(v, remembered) {
    const firstTime = !queue.results.has(v.id);
    queue.answer(remembered);
    if (firstTime) {
      const t = Date.now();
      store.update((st) => {
        st.vocab.cards[v.id] = review(st.vocab.cards[v.id] || newSchedule(t), remembered, t);
        st.vocab.history = [...st.vocab.history, remembered].slice(-20);
        const d = adjustLevel(st.vocab.history);
        if (d !== 0) {
          st.vocab.level = Math.min(PAIR_LEVELS.length - 1, Math.max(0, st.vocab.level + d));
          st.vocab.history = [];
        }
      });
    }
    next();
  }

  function finish() {
    store.markGamePlayed('pairs');
    if (onFinish) return onFinish({ practiced: total });
    render(
      screen(
        { title: TITLE, game: true },
        praiseBlock(['آفرین.', 'Well done.']),
        bi(`امروز ${total} کلمه را تمرین کردید. در روزهای آینده دوباره می‌آیند تا در یادتان بمانند.`, `You practiced ${total} words today. They’ll come back over the next few days so they stay in mind.`, { tag: 'p' }),
        h('div', { class: 'stack' }, h('a', { class: 'btn btn-primary btn-big', href: '#/' }, bi('برگشت به خانه', 'Back to the start')), h('a', { class: 'btn btn-big', href: '#/add/word' }, bi('اضافه کردن کلمهٔ خودم', 'Add a word of my own'))),
      ),
    );
  }

  next();
}

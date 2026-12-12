// Two languages: the English word deck. Each word comes back on the same
// spaced schedule as the player's own cards: learn it with its picture, then
// meet it again a few cards later, then on later days. Two kinds of question
// take turns: from Farsi to English (pick the English word), and from English
// to meaning (pick the picture). A wrong tap just shows the right one.
import * as store from '../store.js';
import { h, button, render, screen, play, sayEnglish, shuffle, pick } from '../ui.js';
import { bi, en as enText, PRAISE } from '../i18n.js';
import { painting, praiseBlock } from '../art.js';
import { VOCAB, vocabById, PAIR_LEVELS } from '../vocab.js';
import { pickSessionItems, SessionQueue, review, isNew, newSchedule, adjustLevel } from '../scheduler.js';

const TITLE = ['دو زبان', 'Two languages'];

export function deckItems(cards) {
  return VOCAB.map((v, i) => ({ id: v.id, created: i, schedule: cards[v.id] || newSchedule(0) }));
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
  const ids = pickSessionItems(deckItems(s.vocab.cards), now, { maxItems, maxNew: 3 });

  if (!ids.length) {
    render(
      screen(
        { title: TITLE },
        bi('فعلاً همه را مرور کرده‌اید', 'All caught up', { tag: 'h1' }),
        bi('کلمه‌ها یکی دو روز دیگر برمی‌گردند.', 'The words will come back in a day or two.', { tag: 'p' }),
        h('div', { class: 'stack' }, onFinish ? button(['بعدی', 'Next'], () => onFinish({}), 'btn-primary btn-big') : h('a', { class: 'btn btn-primary btn-big', href: '#/' }, bi('برگشت به خانه', 'Back to the start'))),
      ),
    );
    return;
  }

  const queue = new SessionQueue(ids.map((id) => ({ id, isNew: isNew(s.vocab.cards[id] || newSchedule(0)) })));
  const total = ids.length;
  let turn = 0;

  function header() {
    const seen = total - new Set(queue.cards.map((c) => c.id)).size;
    const n = Math.min(seen + 1, total);
    return bi(`کلمهٔ ${n} از ${total}`, `Word ${n} of ${total}`, { tag: 'p', cls: 'progress-text' });
  }

  function next() {
    if (queue.done) return finish();
    const card = queue.current;
    const v = vocabById(card.id);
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
        h('span', { class: 'w-fa', lang: 'fa', dir: 'rtl' }, v.fa),
        showEn ? h('span', { class: 'w-en', lang: 'en', dir: 'ltr' }, v.en) : null,
        showEn ? h('span', { class: 'w-say', lang: 'fa', dir: 'rtl' }, `تلفظ: ${v.say}`) : null,
      ),
    );
  }

  function showLearn(v) {
    render(
      screen(
        { title: TITLE },
        header(),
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
    return shuffle(VOCAB.filter((x) => x.id !== v.id && x.en !== v.en)).slice(0, n);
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
        { title: TITLE },
        header(),
        cfg.picture ? wordCard(v, { showEn: false }) : h('div', { class: 'word' }, h('span', { lang: 'fa', dir: 'rtl' }, v.fa)),
        bi('به انگلیسی چه می‌شود؟', 'What is it in English?', { tag: 'p', cls: 'prompt' }),
        h('div', { class: `grid ${options.length > 2 ? 'cols-2' : ''}` }, tiles),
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
        { title: TITLE },
        header(),
        h('div', { class: 'word' }, enText(v.en)),
        h('div', { class: 'stack' }, listenBtn(v.en)),
        bi('کدام است؟', 'Which one is it?', { tag: 'p', cls: 'prompt' }),
        h('div', { class: `grid ${options.length > 2 ? 'cols-3' : ''}` }, tiles),
        fb,
        h('div', { class: 'stack' }, nextBtn),
      ),
    );
    if (soundOn()) sayEnglish(v.en);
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
    store.markPlayedToday();
    if (onFinish) return onFinish({ practiced: total });
    render(
      screen(
        { title: TITLE },
        praiseBlock(['آفرین.', 'Well done.']),
        bi(`امروز ${total} کلمه را تمرین کردید. در روزهای آینده دوباره می‌آیند تا در یادتان بمانند.`, `You practiced ${total} words today. They’ll come back over the next few days so they stay in mind.`, { tag: 'p' }),
        h('div', { class: 'stack' }, h('a', { class: 'btn btn-primary btn-big', href: '#/' }, bi('برگشت به خانه', 'Back to the start')), h('a', { class: 'btn btn-big', href: '#/add/word' }, bi('اضافه کردن کلمهٔ خودم', 'Add a word of my own'))),
      ),
    );
  }

  next();
}

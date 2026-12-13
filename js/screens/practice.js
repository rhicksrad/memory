// The core: spaced retrieval of the player's own content, failure-free.
// Think of the answer, ask for a hint if you like, then look. The player says
// whether they knew it; a wrong answer is never shown or marked.
import * as store from '../store.js';
import { h, button, cardProgress, render, screen, play, speak, speakButton, pick, sayEnglish } from '../ui.js';
import { bi, PRAISE } from '../i18n.js';
import { praiseBlock } from '../art.js';
import { pickSessionItems, SessionQueue, review, isNew } from '../scheduler.js';

const TITLE = ['آدم‌ها و چیزهای من', 'My people and things'];

export function runPractice({ onFinish, maxItems } = {}) {
  const now = Date.now();
  const s = store.get();
  const ids = pickSessionItems(s.items, now, maxItems ? { maxItems } : {});

  if (!ids.length) {
    const hasAny = s.items.length > 0;
    render(
      screen(
        { title: TITLE, game: true },
        hasAny ? bi('فعلاً همه را مرور کرده‌اید', 'All caught up', { tag: 'h1' }) : bi('هنوز چیزی برای تمرین نیست', 'Nothing to practice yet', { tag: 'h1' }),
        hasAny
          ? bi('هر چه اضافه کرده‌اید، فعلاً تازه در یادتان است. وقتی زمان مرور برسد، دوباره می‌آید.', 'Everything you’ve added is fresh in mind for now. Your cards will return when they’re due for review.', { tag: 'p' })
          : bi('یک آدم، یک جا، یک برنامه یا یک کلمه اضافه کنید تا اینجا بیاید.', 'Add a person, a place, a routine or a word, and it will show up here.', { tag: 'p' }),
        h(
          'div',
          { class: 'stack' },
          onFinish ? button(['بازگشت به بازی‌ها', 'Back to games'], () => onFinish({ practiced: 0 }), 'btn-primary btn-big') : null,
          h('a', { class: `btn btn-big ${onFinish ? '' : 'btn-primary'}`, href: '#/add' }, bi('اضافه کردن آدم یا چیزی تازه', 'Add a person or thing')),
        ),
      ),
    );
    return;
  }

  const byId = new Map(s.items.map((it) => [it.id, it]));
  const queue = new SessionQueue(ids.map((id) => ({ id, isNew: isNew(byId.get(id).schedule) })));
  const total = ids.length;
  let rememberedCount = 0;

  function photo(item) {
    return item.photo ? h('img', { class: 'photo', src: item.photo, alt: 'Photo' }) : null;
  }

  function promptBlock(item) {
    return item.promptFa ? bi(item.promptFa, item.prompt, { tag: 'p', cls: 'prompt' }) : h('p', { class: 'prompt', dir: 'auto' }, item.prompt);
  }

  function spokenAnswer(item, includeDetail = false) {
    // The missing half of a Persian saying belongs to the Farsi voice.
    if (item.deck === 'sayings-fa') return item.prompt + '. ' + item.detail;
    return item.prompt + ' ' + item.answer + (includeDetail && item.detail ? '. ' + item.detail : '');
  }

  function answerBlock(item) {
    const detail = item.detailFa || item.detail ? bi(item.detailFa || '', item.detail || '', { cls: 'detail' }) : null;
    return h('div', { class: 'answer', role: 'status' }, h('span', { dir: 'auto', lang: item.kind === 'word' ? 'en' : null }, item.answer), detail);
  }

  function next() {
    if (queue.done) return finish();
    const card = queue.current;
    const item = byId.get(card.id);
    if (card.mode === 'learn') showLearn(item);
    else showRecall(item);
  }

  function showLearn(item) {
    render(
      screen(
        { title: TITLE, game: true },
        cardProgress(queue, ids),
        bi('چیز تازه‌ای برای به خاطر سپردن:', 'Something new to remember:', { tag: 'p' }),
        photo(item),
        promptBlock(item),
        answerBlock(item),
        bi('چند لحظه با آن بمانید. اگر دوست دارید، بلند بگویید. کمی بعد دوباره می‌آید.', 'Take a moment with it. Say it out loud if you like. It will come back in a little while.', { tag: 'p', cls: 'muted' }),
        speakButton(`${item.promptFa || item.prompt} ${item.answer}`, spokenAnswer(item, true)),
        h('div', { class: 'stack' }, button(['یادم ماند', 'Got it'], () => { play('tap'); queue.learned(); next(); }, 'btn-primary btn-big', { 'data-autofocus': true })),
      ),
    );
    speak(`${item.promptFa || item.prompt} ${item.answer}`, spokenAnswer(item));
  }

  function showRecall(item) {
    let hinted = false;
    const hintBox = h('div');
    const hintBtn = button(['راهنمایی', 'Give me a hint'], () => {
      hinted = true;
      hintBtn.remove();
      const [hf, he] = hintFor(item.answer);
      hintBox.append(bi(hf, he, { tag: 'p', cls: 'hint', attrs: { role: 'status' } }));
      play('soft');
    }, 'btn-big');
    render(
      screen(
        { title: TITLE, game: true },
        cardProgress(queue, ids),
        photo(item),
        promptBlock(item),
        bi('جواب را در ذهن بیاورید یا بلند بگویید. بعد نگاه کنید.', 'Think of the answer, or say it out loud. Then have a look.', { tag: 'p', cls: 'muted' }),
        hintBox,
        speakButton(item.promptFa || item.prompt, item.prompt),
        h('div', { class: 'stack' }, button(['جواب را نشانم بده', 'Show me the answer'], () => reveal(item, hinted), 'btn-primary btn-big', { 'data-autofocus': true }), hintBtn),
      ),
    );
    speak(item.promptFa || item.prompt, item.prompt);
  }

  function reveal(item, hinted) {
    play('reveal');
    render(
      screen(
        { title: TITLE, game: true },
        cardProgress(queue, ids),
        photo(item),
        promptBlock(item),
        answerBlock(item),
        bi('یادتان آمد؟', 'Did you remember it?', { tag: 'p' }),
        h(
          'div',
          { class: 'stack' },
          button(['بله، یادم آمد', 'Yes, I remembered'], () => answered(item, true), 'btn-primary btn-big', { 'data-autofocus': true }),
          button(hinted ? ['با راهنمایی، یا نه کاملاً', 'With the hint, or not quite'] : ['این بار نه', 'Not this time'], () => answered(item, false), 'btn-big'),
        ),
      ),
    );
    if (item.kind === 'word' && store.get().settings.sound) sayEnglish(item.answer);
    else if (item.deck === 'sayings-fa') speak(`${item.answer}. یادتان آمد؟`, item.detail + ' Did you remember it?');
    else speak(`${item.answer}. یادتان آمد؟`, `${item.answer}. Did you remember it?`);
  }

  function answered(item, remembered) {
    const firstTime = !queue.results.has(item.id);
    queue.answer(remembered);
    if (firstTime) {
      if (remembered) rememberedCount += 1;
      const now2 = Date.now();
      store.update((st) => {
        const it = st.items.find((x) => x.id === item.id);
        if (it) it.schedule = review(it.schedule, remembered, now2);
      });
      if (!item.deck) store.logRecall(item, remembered, now2);
    }
    if (remembered) {
      play('good');
      interlude(pick(PRAISE), null);
    } else {
      const again = queue.cards.some((card) => card.id === item.id);
      interlude(['اشکالی ندارد.', 'That’s fine.'], again
        ? [`${item.answer}. کمی بعد دوباره سراغش می‌آییم.`, `${item.answer}. We’ll come back to it in a moment.`]
        : [`${item.answer}. روز دیگری دوباره تمرین می‌کنیم.`, `${item.answer}. We’ll practice this another day.`]);
    }
  }

  function interlude(title, text) {
    render(
      screen(
        { title: TITLE, game: true },
        praiseBlock(title, text ? 'forgetmenots' : undefined),
        text ? bi(text[0], text[1], { tag: 'p', cls: 'answer' }) : null,
        h('div', { class: 'stack' }, button(queue.done ? ['تمام', 'Finish'] : ['بعدی', 'Next'], next, 'btn-primary btn-big', { 'data-autofocus': true })),
      ),
    );
  }

  function finish() {
    store.markGamePlayed('practice');
    const result = { practiced: total, remembered: rememberedCount };
    if (onFinish) return onFinish(result);
    render(
      screen(
        { title: TITLE, game: true },
        praiseBlock(['فعلاً تمام شد.', 'All done for now.']),
        bi(`${total} مورد را تمرین کردید. در روزهای آینده دوباره می‌آیند تا تازه بمانند.`, `You practiced ${total} ${total === 1 ? 'thing' : 'things'}. They’ll come back over the next few days so they stay fresh.`, { tag: 'p' }),
        h('div', { class: 'stack' }, h('a', { class: 'btn btn-primary btn-big', href: '#/' }, bi('برگشت به خانه', 'Back to the start')), h('a', { class: 'btn btn-big', href: '#/add' }, bi('اضافه کردن چیز تازه', 'Add something new'))),
      ),
    );
  }

  next();
}

// A gentle hint, in both languages: the first letter and how many letters
// for one word, or the first few words of a longer answer.
export function hintFor(answer) {
  const words = answer.trim().split(/\s+/);
  if (words.length === 1) {
    const w = words[0];
    const firstCh = /[a-z]/i.test(w.charAt(0)) ? w.charAt(0).toUpperCase() : w.charAt(0);
    const n = [...w.replace(/\u200c/g, '')].length;
    return [`با «${firstCh}» شروع می‌شود و ${n} حرف دارد.`, `It starts with “${firstCh}” and has ${n} letters.`];
  }
  const start = words.slice(0, Math.ceil(words.length / 3)).join(' ');
  return [`این‌طور شروع می‌شود: «${start}…»`, `It starts: “${start}…”`];
}

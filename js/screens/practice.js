// The core: spaced retrieval of the player's own content, failure-free.
// Think of the answer, ask for a hint if you like, then look. The player says
// whether they knew it; a wrong answer is never shown or marked.
import * as store from '../store.js';
import { h, button, render, screen, play, speak, speakButton, pick, PRAISE } from '../ui.js';
import { praiseBlock } from '../art.js';
import { pickSessionItems, SessionQueue, review, isNew } from '../scheduler.js';

export function runPractice({ onFinish, maxItems } = {}) {
  const now = Date.now();
  const s = store.get();
  const ids = pickSessionItems(s.items, now, maxItems ? { maxItems } : {});

  if (!ids.length) {
    const hasAny = s.items.length > 0;
    render(
      screen(
        { title: 'My people and things' },
        h('h1', {}, hasAny ? 'All caught up' : 'Nothing to practice yet'),
        h('p', {}, hasAny ? 'Everything you’ve added is fresh in mind for now. It will come back in a day or two.' : 'Add a person, a place or a routine, and it will show up here.'),
        h(
          'div',
          { class: 'stack' },
          onFinish ? button('Next', () => onFinish({ practiced: 0 }), 'btn-primary btn-big') : null,
          h('a', { class: `btn btn-big ${onFinish ? '' : 'btn-primary'}`, href: '#/add' }, 'Add a person or thing'),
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

  function answerBlock(item) {
    return h('div', { class: 'answer', role: 'status' }, item.answer, item.detail ? h('span', { class: 'detail' }, item.detail) : null);
  }

  function header() {
    const seen = total - new Set(queue.cards.map((c) => c.id)).size;
    return h('p', { class: 'progress-text' }, `${Math.min(seen + 1, total)} of ${total}`);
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
        { title: 'My people and things' },
        header(),
        h('p', {}, 'Something new to remember:'),
        photo(item),
        h('p', { class: 'prompt' }, item.prompt),
        answerBlock(item),
        h('p', { class: 'muted' }, 'Take a moment with it. Say it out loud if you like. It will come back in a little while.'),
        speakButton(`${item.prompt} ${item.answer}. ${item.detail || ''}`),
        h('div', { class: 'stack' }, button('Got it', () => { play('tap'); queue.learned(); next(); }, 'btn-primary btn-big', { 'data-autofocus': true })),
      ),
    );
    speak(`${item.prompt} ${item.answer}`);
  }

  function showRecall(item) {
    let hinted = false;
    const hintBox = h('div');
    const hintBtn = button('Give me a hint', () => {
      hinted = true;
      hintBtn.remove();
      hintBox.append(h('p', { class: 'hint', role: 'status' }, hintFor(item.answer)));
      play('soft');
    }, 'btn-big');
    render(
      screen(
        { title: 'My people and things' },
        header(),
        photo(item),
        h('p', { class: 'prompt' }, item.prompt),
        h('p', { class: 'muted' }, 'Think of the answer, or say it out loud. Then have a look.'),
        hintBox,
        speakButton(item.prompt),
        h('div', { class: 'stack' }, button('Show me the answer', () => reveal(item, hinted), 'btn-primary btn-big', { 'data-autofocus': true }), hintBtn),
      ),
    );
    speak(item.prompt);
  }

  function reveal(item, hinted) {
    play('reveal');
    render(
      screen(
        { title: 'My people and things' },
        header(),
        photo(item),
        h('p', { class: 'prompt' }, item.prompt),
        answerBlock(item),
        h('p', {}, 'Did you remember it?'),
        h(
          'div',
          { class: 'stack' },
          button('Yes, I remembered', () => answered(item, true), 'btn-primary btn-big', { 'data-autofocus': true }),
          button(hinted ? 'With the hint, or not quite' : 'Not this time', () => answered(item, false), 'btn-big'),
        ),
      ),
    );
    speak(`${item.answer}. Did you remember it?`);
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
      interlude('That’s fine.', `${item.answer}. We’ll come back to it in a moment.`);
    }
  }

  function interlude(title, text) {
    render(
      screen(
        { title: 'My people and things' },
        praiseBlock(title, text ? 'forgetmenots' : undefined),
        text ? h('p', { class: 'answer' }, text) : null,
        h('div', { class: 'stack' }, button(queue.done ? 'Finish' : 'Next', next, 'btn-primary btn-big', { 'data-autofocus': true })),
      ),
    );
  }

  function finish() {
    store.markPlayedToday();
    const result = { practiced: total, remembered: rememberedCount };
    if (onFinish) return onFinish(result);
    render(
      screen(
        { title: 'My people and things' },
        h('h1', {}, 'All done for now.'),
        h('p', {}, `You practiced ${total} ${total === 1 ? 'thing' : 'things'}. They’ll come back over the next few days so they stay fresh.`),
        h('div', { class: 'stack' }, h('a', { class: 'btn btn-primary btn-big', href: '#/' }, 'Back to the start'), h('a', { class: 'btn btn-big', href: '#/add' }, 'Add something new')),
      ),
    );
  }

  next();
}

// A gentle hint: the first letter of each word, the rest as dots.
export function hintFor(answer) {
  const words = answer.trim().split(/\s+/);
  if (words.length === 1) {
    const w = words[0];
    return `It starts with “${w.charAt(0).toUpperCase()}” and has ${w.length} letters.`;
  }
  return `It starts: “${words.slice(0, Math.ceil(words.length / 3)).join(' ')}…”`;
}

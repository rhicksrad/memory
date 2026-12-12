// Word sort: a calm verbal game. A word appears; tap the group it belongs to.
// Difficulty adapts gently toward ~80% first-try success, and never climbs
// past four steps.
import * as store from '../store.js';
import { h, button, render, screen, play, speak, speakButton, shuffle, pick, PRAISE } from '../ui.js';
import { WORD_GROUPS, CATEGORY_ART } from '../content.js';
import { painting } from '../art.js';
import { adjustLevel } from '../scheduler.js';

export const WORD_LEVELS = [
  { cats: 2, sameGroup: false },
  { cats: 2, sameGroup: true },
  { cats: 3, sameGroup: false },
  { cats: 3, sameGroup: true },
];

export function chooseCategories(level, rand = Math.random) {
  const cfg = WORD_LEVELS[level];
  const groups = Object.keys(WORD_GROUPS);
  const r = (arr) => arr[Math.floor(rand() * arr.length)];
  if (cfg.sameGroup) {
    const g = r(groups);
    const names = Object.keys(WORD_GROUPS[g]);
    return shuffleWith(names, rand).slice(0, cfg.cats).map((n) => ({ name: n, words: WORD_GROUPS[g][n] }));
  }
  const gs = shuffleWith(groups, rand).slice(0, cfg.cats);
  return gs.map((g) => {
    const n = r(Object.keys(WORD_GROUPS[g]));
    return { name: n, words: WORD_GROUPS[g][n] };
  });
}

function shuffleWith(arr, rand) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function runWords({ rounds = 8, onFinish, easeOff = false } = {}) {
  let level = store.get().words.level;
  if (easeOff) level = Math.max(0, level - 1);
  const cats = chooseCategories(level);
  const deck = shuffle(cats.flatMap((c) => shuffle(c.words).slice(0, Math.ceil(rounds / cats.length) + 1).map((w) => ({ word: w, cat: c.name }))))
    .slice(0, rounds);
  let i = 0;
  let firstTry = 0;

  function showRound() {
    const { word, cat } = deck[i];
    let missed = false;
    const fb = h('p', { class: 'feedback', role: 'status' });
    const tiles = cats.map((c) =>
      h('button', { type: 'button', class: 'tile tile-art tile-cat', onClick: (e) => choose(c.name, e.currentTarget) }, painting(`categories/${CATEGORY_ART[c.name]}`), h('span', { class: 'label' }, c.name)),
    );
    const hintBtn = button('Show me', () => {
      missed = true;
      showAnswer();
    }, 'btn-quiet');

    function showAnswer() {
      tiles.forEach((t, k) => {
        t.disabled = true;
        if (cats[k].name === cat) t.classList.add('is-right');
      });
      fb.className = 'feedback gentle';
      fb.textContent = `“${cap(word)}” goes with ${cat}.`;
      hintBtn.remove();
      nextBtn.hidden = false;
      nextBtn.focus();
    }

    function choose(name, el) {
      if (name === cat) {
        tiles.forEach((t) => (t.disabled = true));
        el.classList.add('is-right');
        if (!missed) firstTry += 1;
        fb.className = 'feedback good';
        fb.textContent = pick(PRAISE);
        play('good');
        hintBtn.remove();
        nextBtn.hidden = false;
        nextBtn.focus();
      } else {
        // No buzzer, no red cross: show where it goes and carry on.
        missed = true;
        el.classList.add('nudge');
        play('soft');
        showAnswer();
      }
    }

    const nextBtn = button(i + 1 < deck.length ? 'Next word' : 'Finish', () => {
      record(!missed);
      i += 1;
      if (i < deck.length) showRound();
      else finish();
    }, 'btn-primary btn-big', { hidden: true });

    render(
      screen(
        { title: 'Word sort' },
        h('p', { class: 'progress-text' }, `Word ${i + 1} of ${deck.length}`),
        h('p', {}, 'Which group does this word belong to?'),
        h('div', { class: 'word', 'aria-live': 'polite' }, cap(word)),
        h('div', { class: `grid ${cats.length === 3 ? 'cols-3' : ''}` }, tiles),
        fb,
        h('div', { class: 'stack' }, nextBtn, hintBtn, speakButton(word)),
      ),
    );
    speak(word);
  }

  function record(ok) {
    store.update((s) => {
      s.words.history = [...s.words.history, ok].slice(-20);
      const d = adjustLevel(s.words.history);
      if (d !== 0) {
        s.words.level = Math.min(WORD_LEVELS.length - 1, Math.max(0, s.words.level + d));
        s.words.history = [];
      }
    });
  }

  function finish() {
    store.markPlayedToday();
    if (onFinish) return onFinish({ firstTry, total: deck.length });
    render(
      screen(
        { title: 'Word sort' },
        h('h1', {}, 'Nicely done.'),
        h('p', {}, `You sorted ${deck.length} words into ${cats.map((c) => c.name.toLowerCase()).join(', ')}.`),
        h('div', { class: 'stack' }, button('Another round', () => runWords({ rounds }), 'btn-primary btn-big'), h('a', { class: 'btn btn-big', href: '#/' }, 'Back to the start')),
      ),
    );
  }

  showRound();
}

function cap(w) {
  return w.charAt(0).toUpperCase() + w.slice(1);
}

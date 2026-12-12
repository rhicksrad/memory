// Quick find: a light speed game. Find the picture that matches. There is no
// countdown and no penalty; times are only shown if the player turns them on,
// and only ever as a personal best.
import * as store from '../store.js';
import { h, button, render, screen, play, shuffle, pick, PRAISE } from '../ui.js';
import { FINDS } from '../content.js';
import { painting } from '../art.js';
import { adjustLevel } from '../scheduler.js';

export const SPEED_LEVELS = [4, 6, 9];

export function runSpeed({ rounds = 10, onFinish } = {}) {
  let i = 0;
  const times = [];

  function showRound() {
    const size = SPEED_LEVELS[store.get().speed.level];
    const pool = shuffle(FINDS).slice(0, size);
    const target = pick(pool);
    const fb = h('p', { class: 'feedback', role: 'status' });
    let start = 0;
    let missed = false;
    const tiles = pool.map((sym) =>
      h('button', { type: 'button', class: 'tile tile-art', 'aria-label': sym, 'data-find': sym, onClick: (e) => choose(sym, e.currentTarget) }, painting(`finds/${sym}`)),
    );

    function choose(sym, el) {
      if (sym !== target) {
        // Just a soft nudge. Keep looking.
        missed = true;
        el.classList.remove('nudge');
        void el.offsetWidth;
        el.classList.add('nudge');
        return;
      }
      const ms = performance.now() - start;
      tiles.forEach((t) => (t.disabled = true));
      el.classList.add('is-right');
      play('good');
      times.push(ms);
      fb.className = 'feedback good';
      fb.textContent = pick(PRAISE);
      store.update((s) => {
        // "Success" here means found first time in a comfortable time.
        s.speed.history = [...s.speed.history, !missed && ms < 2500 + 600 * size].slice(-20);
        const d = adjustLevel(s.speed.history, { window: 5, up: 0.8, down: 0.6 });
        if (d !== 0) {
          s.speed.level = Math.min(SPEED_LEVELS.length - 1, Math.max(0, s.speed.level + d));
          s.speed.history = [];
        }
      });
      setTimeout(() => {
        i += 1;
        if (i < rounds) showRound();
        else finish();
      }, 900);
    }

    render(
      screen(
        { title: 'Quick find' },
        h('p', { class: 'progress-text' }, `${i + 1} of ${rounds}`),
        h('div', { class: 'target' }, h('span', {}, 'Find this one:'), h('span', { class: 'target-pic', 'data-target': target }, painting(`finds/${target}`, { alt: `a ${target}` }))),
        h('div', { class: `grid ${size > 4 ? 'cols-3' : ''}` }, tiles),
        fb,
      ),
    );
    start = performance.now();
  }

  function finish() {
    store.markPlayedToday();
    const best = Math.min(...times);
    const s = store.get();
    const isNewBest = s.speed.best === null || best < s.speed.best;
    if (isNewBest) store.update((st) => (st.speed.best = best));
    if (onFinish) return onFinish({ rounds });
    const showTimes = s.settings.showTimes;
    render(
      screen(
        { title: 'Quick find' },
        h('h1', {}, 'Good spotting.'),
        h('p', {}, `You found all ${rounds}.`),
        showTimes ? h('p', {}, `Your quickest find today: ${(best / 1000).toFixed(1)} seconds.${isNewBest && s.speed.best !== null ? ' Your quickest yet.' : ''}`) : null,
        h('div', { class: 'stack' }, button('Play again', () => runSpeed({ rounds }), 'btn-primary btn-big'), h('a', { class: 'btn btn-big', href: '#/' }, 'Back to the start')),
      ),
    );
  }

  showRound();
}

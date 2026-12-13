// Quick find: a light speed game. Find the picture that matches. There is no
// countdown and no penalty; times are only shown if the player turns them on,
// and only ever as a personal best.
import * as store from '../store.js';
import { h, button, render, screen, play, shuffle, pick, sayEnglish } from '../ui.js';
import { wordFlip, bi, tx, PRAISE } from '../i18n.js';
import { FINDS } from '../content.js';
import { painting, praiseBlock } from '../art.js';
import { adjustLevel } from '../scheduler.js';

export const SPEED_LEVELS = [4, 6, 9];

const TITLE = ['پیدا کن', 'Quick find'];
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);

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
    const tiles = pool.map((f) =>
      h('button', { type: 'button', class: 'tile tile-art', 'aria-label': tx(f.fa, f.en), 'data-find': f.id, onClick: (e) => choose(f, e.currentTarget) }, painting(`finds/${f.id}`)),
    );

    function choose(f, el) {
      const s0 = store.get();
      if (f !== target) {
        fb.className = 'feedback gentle';
        fb.replaceChildren(bi('دوباره نگاه کنید. عکس مثل نمونه را پیدا کنید.', 'Keep looking for the same picture.'));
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
      const p = pick(PRAISE);
      fb.replaceChildren(bi(`${p[0]} ${target.fa}`, `${p[1]} ${cap(target.en)}.`));
      if (s0.settings.sound) sayEnglish(target.en);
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
        if (!fb.isConnected) return;
        i += 1;
        if (i < rounds) showRound();
        else finish();
      }, 900);
    }

    render(
      screen(
        { title: TITLE, game: true },
        bi(`${i + 1} از ${rounds}`, `${i + 1} of ${rounds}`, { tag: 'p', cls: 'progress-text' }),
        h('div', { class: 'target find-target' }, bi('این را پیدا کنید:', 'Find this one:'), h('span', { class: 'target-pic', 'data-target': target.id }, painting(`finds/${target.id}`, { alt: tx(target.fa, target.en) })), wordFlip(h('span', { class: 'target-name', lang: 'en', dir: 'ltr' }, target.en), h('span', { class: 'target-name', lang: 'fa', dir: 'rtl' }, target.fa))),
        h('div', { class: `grid find-grid ${size > 4 ? 'cols-3' : ''}` }, tiles),
        fb,
      ),
    );
    start = performance.now();
  }

  function finish() {
    store.markGamePlayed('speed');
    const best = Math.min(...times);
    const s = store.get();
    const isNewBest = s.speed.best === null || best < s.speed.best;
    if (isNewBest) store.update((st) => (st.speed.best = best));
    const showTimes = s.settings.showTimes;
    if (onFinish && !showTimes) return onFinish({ rounds });
    render(
      screen(
        { title: TITLE, game: true },
        praiseBlock(['خوب پیدا کردید.', 'Good spotting.']),
        bi(`هر ${rounds} تا را پیدا کردید.`, `You found all ${rounds}.`, { tag: 'p' }),
        showTimes ? bi(`بهترین زمان شما در این بازی: ${(best / 1000).toFixed(1)} ثانیه.`, `Your quickest find this game: ${(best / 1000).toFixed(1)} seconds.${isNewBest && s.speed.best !== null ? ' Your quickest yet.' : ''}`, { tag: 'p' }) : null,
        h('div', { class: 'stack' }, onFinish ? button(['بازگشت به بازی‌ها', 'Back to games'], onFinish, 'btn-primary btn-big') : button(['دوباره بازی کنیم', 'Play again'], () => runSpeed({ rounds }), 'btn-primary btn-big'), h('a', { class: 'btn btn-big', href: '#/' }, bi('برگشت به خانه', 'Back to the start'))),
      ),
    );
  }

  showRound();
}

// Today's session: a short, varied mix rather than one drill. Personal recall
// first, then English words, then a word game, then a place game, with Quick find as an optional
// extra. After a few days away everything starts a step easier, without
// comment.
import * as store from '../store.js';
import { h, button, render, screen } from '../ui.js';
import { bi } from '../i18n.js';
import { runPairs } from './pairs.js';
import { reasonText } from '../content.js';
import { daysSinceLastPlay } from '../progress.js';
import { runPractice } from './practice.js';
import { runWords } from './words.js';
import { runPlaces } from './places.js';
import { runSpeed } from './speed.js';
import { sceneBanner, themeOfDay } from '../art.js';

export function runSession() {
  const s = store.get();
  const gap = daysSinceLastPlay(s.playedDays);
  const easeOff = gap !== null && gap >= 3;
  const hasItems = s.items.length > 0;

  const steps = [
    hasItems && { fa: 'آدم‌ها و چیزهای من', en: 'My people and things', run: (done) => runPractice({ onFinish: done, maxItems: easeOff ? 4 : 6 }) },
    { fa: 'دو زبان', en: 'Two languages', run: (done) => runPairs({ onFinish: done, maxItems: easeOff ? 3 : 5 }) },
    { fa: 'دسته‌بندی کلمه‌ها', en: 'Word sort', run: (done) => runWords({ rounds: 5, onFinish: done, easeOff }) },
    { fa: 'کجا رفت؟', en: 'Where did it go?', run: (done) => runPlaces({ rounds: 2, onFinish: done, easeOff }) },
  ].filter(Boolean);

  let k = 0;
  const theme = themeOfDay();
  const TITLE = ['جلسهٔ امروز', 'Today’s session'];

  function intro() {
    render(
      screen(
        { title: TITLE },
        sceneBanner(`scenes/theme-${theme.id}`, [theme.fa, theme.en], easeOff ? ['خوش برگشتید. آرام شروع کنیم.', 'Welcome back. Let’s ease in.'] : TITLE),
        bi(`${steps.length} بازی کوتاه، روی هم حدود ۱۰ دقیقه:`, `${steps.length} short games, about 10 minutes in all:`, { tag: 'p' }),
        h('ol', { class: 'big-list' }, steps.map((st) => h('li', {}, bi(st.fa, st.en)))),
        bi('هر وقت خواستید، با «برای امروز بس است» دست بکشید.', 'You can stop at any time with “Done for today”.', { tag: 'p', cls: 'muted' }),
        h('div', { class: 'stack' }, button(['شروع', 'Start'], runStep, 'btn-primary btn-big', { 'data-autofocus': true })),
      ),
    );
  }

  function runStep() {
    steps[k].run(() => {
      k += 1;
      if (k < steps.length) between();
      else end();
    });
  }

  function between() {
    render(
      screen(
        { title: TITLE },
        bi(`${k} از ${steps.length} انجام شد`, `${k} of ${steps.length} done`, { tag: 'p', cls: 'progress-text' }),
        sceneBanner(`scenes/theme-${theme.id}`, ['خیلی خوب بود.', 'Nicely done.'], [theme.fa, theme.en]),
        bi(`بعدی: ${steps[k].fa}`, `Next: ${steps[k].en}.`, { tag: 'p', cls: 'prompt' }),
        h('div', { class: 'stack' }, button(['ادامه بدهیم', 'Carry on'], runStep, 'btn-primary btn-big', { 'data-autofocus': true }), h('a', { class: 'btn btn-big', href: '#/done' }, bi('برای امروز کافی است', 'That’s enough for today'))),
      ),
    );
  }

  function end() {
    store.markPlayedToday();
    const reason = reasonText(store.get().profile.reason);
    render(
      screen(
        { title: TITLE, showDone: false, bg: 'night' },
        sceneBanner('scenes/rest', ['جلسهٔ امروز تمام شد.', 'That’s today’s session done.'], [theme.fa, theme.en]),
        bi('ممنون که وقت گذاشتید.', 'Thank you for taking the time.', { tag: 'p', cls: 'on-night' }),
        reason ? bi(`هر جلسه قدمی است به سوی چیزی که گفتید مهم است: «${reason.fa}»`, reason.en ? `Every session is a step toward what you said matters: “${reason.en}”` : '', { tag: 'p', cls: 'note' }) : null,
        h(
          'div',
          { class: 'stack' },
          h('a', { class: 'btn btn-primary btn-big', href: '#/done' }, bi('تمام برای امروز', 'Finish for today')),
          button(['یکی دیگر: پیدا کن', 'One more: Quick find'], () => runSpeed({ rounds: 8 }), 'btn-big'),
        ),
      ),
    );
  }

  intro();
}

// Today's session: a short, varied mix rather than one drill. Personal recall
// first, then a word game, then a place game, with Quick find as an optional
// extra. After a few days away everything starts a step easier, without
// comment.
import * as store from '../store.js';
import { h, button, render, screen } from '../ui.js';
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
    hasItems && { name: 'My people and things', run: (done) => runPractice({ onFinish: done, maxItems: easeOff ? 5 : undefined }) },
    { name: 'Word sort', run: (done) => runWords({ rounds: 6, onFinish: done, easeOff }) },
    { name: 'Where did it go?', run: (done) => runPlaces({ rounds: 3, onFinish: done, easeOff }) },
  ].filter(Boolean);

  let k = 0;
  const theme = themeOfDay();

  function intro() {
    render(
      screen(
        { title: 'Today’s session' },
        sceneBanner(`scenes/theme-${theme.id}`, theme.title, easeOff ? 'Welcome back. Let’s ease in.' : 'Today’s session'),
        h('p', {}, `${steps.length} short games, about 10 minutes in all:`),
        h('ol', { class: 'big-list' }, steps.map((st) => h('li', {}, st.name))),
        h('p', { class: 'muted' }, 'You can stop at any time with “Done for today”.'),
        h('div', { class: 'stack' }, button('Start', runStep, 'btn-primary btn-big', { 'data-autofocus': true })),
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
        { title: 'Today’s session' },
        h('p', { class: 'progress-text' }, `${k} of ${steps.length} done`),
        sceneBanner(`scenes/theme-${theme.id}`, 'Nicely done.', theme.title),
        h('p', { class: 'prompt' }, `Next: ${steps[k].name}.`),
        h('div', { class: 'stack' }, button('Carry on', runStep, 'btn-primary btn-big', { 'data-autofocus': true }), h('a', { class: 'btn btn-big', href: '#/done' }, 'That’s enough for today')),
      ),
    );
  }

  function end() {
    store.markPlayedToday();
    const reason = store.get().profile.reason;
    render(
      screen(
        { title: 'Today’s session', showDone: false },
        sceneBanner('scenes/rest', 'That’s today’s session done.', theme.title),
        h('p', {}, 'Thank you for taking the time.'),
        reason ? h('p', { class: 'note' }, `Every session is a step toward what you said matters: “${reason}”`) : null,
        h(
          'div',
          { class: 'stack' },
          h('a', { class: 'btn btn-primary btn-big', href: '#/done' }, 'Finish for today'),
          button('One more: Quick find', () => runSpeed({ rounds: 8 }), 'btn-big'),
        ),
      ),
    );
  }

  intro();
}

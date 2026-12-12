// First run: one short question per screen. Every step can be skipped.
import * as store from '../store.js';
import { h, button, render, applySettings, speakButton, play } from '../ui.js';
import { GOALS, REASONS, PLAY_TIMES } from '../content.js';
import { icon } from '../icons.js';

export function showWelcome() {
  const draft = { ...store.get().profile };
  let step = 0;

  const steps = [
    () => [
      h('div', { class: 'praise', style: { paddingTop: '0.6rem' } }, icon('logo', { size: '5.5rem' })),
      h('h1', {}, 'Welcome to Keep in Mind'),
      h('p', {}, 'A few calm games to practice remembering the people and things that matter to you.'),
      h('p', {}, 'There are no timers and nothing to lose. You can stop whenever you like.'),
      h('p', { class: 'muted' }, 'Everything you add stays on this device.'),
      speakButton('Welcome to Keep in Mind. A few calm games to practice remembering the people and things that matter to you. There are no timers and nothing to lose.'),
      nav(button('Let’s begin', next, 'btn-primary btn-big', { 'data-autofocus': true })),
    ],
    () => {
      const input = h('input', { type: 'text', id: 'name', autocomplete: 'given-name', value: draft.name || '', 'data-autofocus': true });
      return [
        h('h1', {}, 'What should we call you?'),
        h('label', { for: 'name' }, 'Your first name', h('span', { class: 'help' }, 'You can leave this empty.')),
        input,
        nav(
          button('Next', () => {
            draft.name = input.value.trim();
            next();
          }, 'btn-primary btn-big'),
        ),
      ];
    },
    () => {
      const boxes = GOALS.map((g) => {
        const cb = h('input', { type: 'checkbox', value: g.id, checked: draft.goals.includes(g.id) });
        return { g, cb, el: h('label', { class: 'choice' }, cb, icon(g.icon, { size: '2.4rem' }), g.label) };
      });
      return [
        h('h1', {}, 'What would you like to remember better?'),
        h('p', { class: 'muted' }, 'Pick one or more. You can change this later.'),
        h('fieldset', { class: 'plain' }, h('legend', { class: 'sr-only' }, 'Goals'), boxes.map((b) => b.el)),
        nav(
          button('Next', () => {
            draft.goals = boxes.filter((b) => b.cb.checked).map((b) => b.g.id);
            next();
          }, 'btn-primary btn-big'),
        ),
      ];
    },
    () => {
      const name = 'reason';
      const radios = REASONS.map((r) => {
        const rb = h('input', { type: 'radio', name, value: r, checked: draft.reason === r });
        return { r, rb, el: h('label', { class: 'choice' }, rb, r) };
      });
      const own = h('input', { type: 'text', id: 'own-reason', value: REASONS.includes(draft.reason) ? '' : draft.reason || '' });
      return [
        h('h1', {}, 'Why do you want to play?'),
        h('p', { class: 'muted' }, 'We’ll remind you of this now and then.'),
        radios.map((x) => x.el),
        h('label', { for: 'own-reason' }, 'Or in your own words'),
        own,
        nav(
          button('Next', () => {
            const chosen = radios.find((x) => x.rb.checked);
            draft.reason = own.value.trim() || (chosen ? chosen.r : '');
            next();
          }, 'btn-primary btn-big'),
        ),
      ];
    },
    () => {
      const radios = PLAY_TIMES.map((t) => {
        const rb = h('input', { type: 'radio', name: 'time', value: t, checked: draft.playTime === t });
        return { t, rb, el: h('label', { class: 'choice' }, rb, t) };
      });
      return [
        h('h1', {}, 'When would you like to play each day?'),
        h('p', { class: 'muted' }, 'Picking a regular moment makes it easier to remember. About 10 minutes is plenty.'),
        radios.map((x) => x.el),
        nav(
          button('Next', () => {
            const chosen = radios.find((x) => x.rb.checked);
            draft.playTime = chosen ? chosen.t : '';
            next();
          }, 'btn-primary btn-big'),
        ),
      ];
    },
    () => {
      const sizes = [
        ['Normal', 1],
        ['Bigger', 1.2],
        ['Biggest', 1.4],
      ];
      return [
        h('h1', {}, 'Is this text easy to read?'),
        h('p', {}, 'Choose the size that feels comfortable.'),
        h(
          'div',
          { class: 'row' },
          sizes.map(([label, v]) =>
            button(label, () => {
              store.update((s) => (s.settings.textSize = v));
              applySettings();
              play('tap');
            }, store.get().settings.textSize === v ? 'btn-primary' : ''),
          ),
        ),
        nav(button('This is good', next, 'btn-primary btn-big')),
      ];
    },
    () => {
      const first = draft.goals[0];
      return [
        h('h1', {}, draft.name ? `All set, ${draft.name}.` : 'All set.'),
        h('p', {}, 'The games work best with your own people and things. Adding one takes a minute.'),
        nav(
          first ? h('a', { class: 'btn btn-primary btn-big', href: `#/add/${first}`, onClick: finish }, 'Add my first one') : null,
          h('a', { class: first ? 'btn btn-big' : 'btn btn-primary btn-big', href: '#/', onClick: finish }, first ? 'Not now, show me the games' : 'Show me the games'),
        ),
      ];
    },
  ];

  function nav(...buttons) {
    const back = step > 0 ? button('← Back', () => { step -= 1; draw(); }, 'btn-quiet') : null;
    return h('div', { class: 'stack', style: { marginTop: '1.5rem' } }, ...buttons, back);
  }

  function next() {
    store.update((s) => {
      s.profile = { ...s.profile, ...draft };
    });
    step += 1;
    draw();
  }

  function finish() {
    store.update((s) => {
      s.profile = { ...s.profile, ...draft, onboarded: true };
    });
  }

  function draw() {
    render(
      h('main', { class: 'screen', id: 'main' },
        h('div', { class: 'steps', role: 'img', 'aria-label': `Step ${step + 1} of ${steps.length}` }, steps.map((_, i) => h('span', { class: i <= step ? 'on' : '' }))),
        steps[step](),
      ),
    );
  }

  draw();
}

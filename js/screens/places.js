// Where did it go? A gentle point-and-click place-memory game. Look at where
// a few everyday things have been put (as long as you like), then find them.
import * as store from '../store.js';
import { h, button, render, screen, play, speak, speakButton, shuffle, pick, PRAISE } from '../ui.js';
import { PLACES, OBJECTS } from '../content.js';
import { icon } from '../icons.js';
import { adjustLevel } from '../scheduler.js';

export const PLACE_LEVELS = [
  { objects: 1, places: 4 },
  { objects: 2, places: 4 },
  { objects: 2, places: 6 },
  { objects: 3, places: 6 },
  { objects: 3, places: 8 },
];

export function runPlaces({ rounds = 4, onFinish, easeOff = false } = {}) {
  let round = 0;
  let allFound = 0;

  function startRound() {
    let level = store.get().places.level;
    if (easeOff) level = Math.max(0, level - 1);
    const cfg = PLACE_LEVELS[level];
    const places = shuffle(PLACES).slice(0, cfg.places);
    const objects = shuffle(OBJECTS).slice(0, cfg.objects);
    const spots = shuffle(places).slice(0, cfg.objects);
    const where = new Map(objects.map((o, k) => [o.name, spots[k].name]));
    showLook(places, objects, where);
  }

  function placeTile(p, contents, attrs = {}) {
    return h(
      'button',
      { type: 'button', class: 'tile', ...attrs },
      icon(p.icon, { size: '3.4rem' }),
      h('span', { class: 'label' }, p.name),
      h('span', { class: 'holds' }, contents ? icon(contents.icon, { label: contents.name, size: '2.6rem' }) : ''),
    );
  }

  function showLook(places, objects, where) {
    const list = objects.map((o) => `the ${o.name} ${verb(o)} ${at(places, where.get(o.name))}`);
    const sentence = `${cap(joinAnd(list))}.`;
    render(
      screen(
        { title: 'Where did it go?' },
        h('p', { class: 'progress-text' }, `Round ${round + 1} of ${rounds}`),
        h('h1', {}, objects.length === 1 ? 'Look where this has been put.' : 'Look where these have been put.'),
        h('p', { class: 'prompt' }, sentence),
        h('p', { class: 'muted' }, 'Take as long as you like.'),
        h(
          'div',
          { class: `grid ${places.length > 4 ? 'cols-3' : ''}` },
          places.map((p) => placeTile(p, objects.find((o) => where.get(o.name) === p.name), { tabindex: '-1', 'aria-disabled': 'true' })),
        ),
        speakButton(sentence),
        h('div', { class: 'stack' }, button('I’m ready', () => ask(places, shuffle(objects), where, 0, true), 'btn-primary btn-big', { 'data-autofocus': true })),
      ),
    );
    speak(sentence);
  }

  function ask(places, order, where, k, perfect) {
    const obj = order[k];
    const answer = where.get(obj.name);
    let missed = false;
    const fb = h('p', { class: 'feedback', role: 'status' });
    const tiles = places.map((p) => placeTile(p, null, { onClick: (e) => choose(p, e.currentTarget) }));

    const nextBtn = button(k + 1 < order.length ? 'Next' : 'Done', () => {
      const ok = !missed;
      const stillPerfect = perfect && ok;
      if (k + 1 < order.length) ask(places, order, where, k + 1, stillPerfect);
      else endRound(stillPerfect);
    }, 'btn-primary btn-big', { hidden: true });

    const hintBtn = button('Show me', () => {
      missed = true;
      reveal();
    }, 'btn-quiet');

    function reveal() {
      tiles.forEach((t, i) => {
        t.disabled = true;
        if (places[i].name === answer) {
          t.classList.add('is-shown');
          t.querySelector('.holds').replaceChildren(icon(obj.icon, { label: obj.name, size: '2.6rem' }));
        }
      });
      fb.className = 'feedback gentle';
      fb.textContent = `The ${obj.name} ${verb(obj)} ${at(places, answer)}.`;
      hintBtn.remove();
      nextBtn.hidden = false;
      nextBtn.focus();
    }

    function choose(p, el) {
      if (p.name === answer) {
        tiles.forEach((t) => (t.disabled = true));
        el.classList.add('is-right');
        el.querySelector('.holds').replaceChildren(icon(obj.icon, { label: obj.name, size: '2.6rem' }));
        fb.className = 'feedback good';
        fb.textContent = `${pick(PRAISE)} The ${obj.name} ${obj.name.endsWith('s') ? 'were' : 'was'} there.`;
        play('good');
        hintBtn.remove();
        nextBtn.hidden = false;
        nextBtn.focus();
      } else {
        missed = true;
        el.classList.add('nudge');
        play('soft');
        reveal();
      }
    }

    const q = `Where did the ${obj.name} go?`;
    render(
      screen(
        { title: 'Where did it go?' },
        h('p', { class: 'progress-text' }, `Round ${round + 1} of ${rounds}`),
        h('div', { class: 'target' }, h('span', { class: 'target-pic' }, icon(obj.icon, { size: '4rem' })), h('span', {}, q)),
        h('div', { class: `grid ${places.length > 4 ? 'cols-3' : ''}` }, tiles),
        fb,
        h('div', { class: 'stack' }, nextBtn, hintBtn, speakButton(q)),
      ),
    );
    speak(q);
  }

  function endRound(perfect) {
    if (perfect) allFound += 1;
    store.update((s) => {
      s.places.history = [...s.places.history, perfect].slice(-20);
      const d = adjustLevel(s.places.history, { window: 3, up: 1, down: 0.5 });
      if (d !== 0) {
        s.places.level = Math.min(PLACE_LEVELS.length - 1, Math.max(0, s.places.level + d));
        s.places.history = [];
      }
    });
    round += 1;
    if (round < rounds) startRound();
    else finish();
  }

  function finish() {
    store.markPlayedToday();
    if (onFinish) return onFinish({ rounds, allFound });
    render(
      screen(
        { title: 'Where did it go?' },
        h('h1', {}, 'Well played.'),
        h('p', {}, allFound > 0 ? `You found everything in ${allFound} of ${rounds} rounds.` : 'Thanks for playing. Every round is good practice.'),
        h('div', { class: 'stack' }, button('Play again', () => runPlaces({ rounds }), 'btn-primary btn-big'), h('a', { class: 'btn btn-big', href: '#/' }, 'Back to the start')),
      ),
    );
  }

  startRound();
}

function at(places, name) {
  const p = places.find((x) => x.name === name);
  return `${p?.prep || 'in'} the ${name.toLowerCase()}`;
}

function verb(o) {
  return o.name.endsWith('s') ? 'are' : 'is';
}

function joinAnd(list) {
  if (list.length <= 1) return list.join('');
  return `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`;
}

function cap(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

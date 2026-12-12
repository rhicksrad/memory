// Where did it go? A painted room. Look, for as long as you like, at where a
// few everyday things have been put, then tap where each one is.
import * as store from '../store.js';
import { h, button, render, screen, play, speak, speakButton, shuffle, pick, PRAISE } from '../ui.js';
import { ROOMS, OBJECTS } from '../content.js';
import { painting } from '../art.js';
import { adjustLevel } from '../scheduler.js';

export const PLACE_LEVELS = [{ objects: 1 }, { objects: 2 }, { objects: 3 }, { objects: 4 }];

function at(place) {
  return place.prep ? `${place.prep} ${place.name.toLowerCase()}` : place.name.toLowerCase();
}
function verb(o) {
  return o.name.endsWith('s') ? 'are' : 'is';
}
function joinAnd(list) {
  if (list.length <= 1) return list.join('');
  return `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`;
}
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

function token(obj, extra = '') {
  return h('span', { class: `token ${extra}`.trim() }, painting(obj.art, { alt: obj.name, eager: true }));
}

// The room with a hotspot over each place.
function roomView(room, { contents = new Map(), onTap = null } = {}) {
  const spots = room.places.filter((p) => onTap || contents.has(p.name)).map((p) => {
    const inner = [contents.has(p.name) ? token(contents.get(p.name)) : null, h('span', { class: 'spot-label' }, p.name)];
    const style = { left: `${p.x}%`, top: `${p.y}%`, width: `${p.w}%`, height: `${p.h}%` };
    return onTap
      ? h('button', { type: 'button', class: 'spot', style, 'aria-label': p.name, onClick: (e) => onTap(p, e.currentTarget) }, inner)
      : h('div', { class: 'spot is-static', style }, inner);
  });
  return h('div', { class: 'room' }, painting(`rooms/${room.id}`, { alt: `A painting of ${room.name}`, eager: true }), spots);
}

export function runPlaces({ rounds = 4, onFinish, easeOff = false } = {}) {
  let round = 0;
  let allFound = 0;

  function startRound() {
    let level = store.get().places.level;
    if (easeOff) level = Math.max(0, level - 1);
    const cfg = PLACE_LEVELS[Math.min(level, PLACE_LEVELS.length - 1)];
    const room = pick(ROOMS);
    const objects = shuffle(OBJECTS).slice(0, cfg.objects);
    const spots = shuffle(room.places).slice(0, cfg.objects);
    const where = new Map(objects.map((o, k) => [o.name, spots[k]]));
    showLook(room, objects, where);
  }

  function showLook(room, objects, where) {
    const contents = new Map(objects.map((o) => [where.get(o.name).name, o]));
    const sentence = `${cap(joinAnd(objects.map((o) => `the ${o.name} ${verb(o)} ${at(where.get(o.name))}`)))}.`;
    render(
      screen(
        { title: 'Where did it go?' },
        h('p', { class: 'progress-text' }, `Round ${round + 1} of ${rounds} · ${cap(room.name)}`),
        h('h1', {}, objects.length === 1 ? 'Look where this has been put.' : 'Look where these have been put.'),
        roomView(room, { contents }),
        h('p', { class: 'prompt' }, sentence),
        h('p', { class: 'muted' }, 'Take as long as you like.'),
        h('div', { class: 'stack' }, button('I’m ready', () => ask(room, shuffle(objects), where, 0, true), 'btn-primary btn-big', { 'data-autofocus': true }), speakButton(sentence)),
      ),
    );
    speak(sentence);
  }

  function ask(room, order, where, k, perfect) {
    const obj = order[k];
    const answer = where.get(obj.name);
    let missed = false;
    const fb = h('p', { class: 'feedback', role: 'status' });
    const found = new Map(order.slice(0, k).map((o) => [where.get(o.name).name, o]));
    let view;

    const nextBtn = button(k + 1 < order.length ? 'Next' : 'Done', () => {
      const still = perfect && !missed;
      if (k + 1 < order.length) ask(room, order, where, k + 1, still);
      else endRound(still);
    }, 'btn-primary btn-big', { hidden: true });

    const hintBtn = button('Show me', () => {
      missed = true;
      reveal();
    }, 'btn');

    function settle(spotEl, cls) {
      view.querySelectorAll('.spot').forEach((s) => (s.disabled = true));
      spotEl.classList.add(cls);
      spotEl.prepend(token(obj, 'pop'));
      hintBtn.remove();
      nextBtn.hidden = false;
      nextBtn.focus();
    }

    function reveal() {
      const i = room.places.indexOf(answer);
      settle(view.querySelectorAll('.spot')[i], 'is-shown');
      fb.className = 'feedback gentle';
      fb.textContent = `The ${obj.name} ${verb(obj)} ${at(answer)}.`;
    }

    function choose(p, el) {
      if (p === answer) {
        settle(el, 'is-right');
        fb.className = 'feedback good';
        fb.textContent = `${pick(PRAISE)} The ${obj.name} ${verb(obj) === 'are' ? 'were' : 'was'} there.`;
        play('good');
      } else {
        missed = true;
        el.classList.add('nudge');
        play('soft');
        reveal();
      }
    }

    view = roomView(room, { contents: found, onTap: choose });
    const q = `Where did the ${obj.name} go?`;
    render(
      screen(
        { title: 'Where did it go?' },
        h('p', { class: 'progress-text' }, `Round ${round + 1} of ${rounds} · ${cap(room.name)}`),
        h('div', { class: 'target' }, token(obj, 'big'), h('h1', { class: 'target-q' }, q)),
        view,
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

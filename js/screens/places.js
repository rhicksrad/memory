// Where did it go? A painted room. Look, for as long as you like, at where a
// few everyday things have been put, then tap where each one is.
import * as store from '../store.js';
import { h, button, render, screen, play, speak, speakButton, shuffle, pick, sayEnglish } from '../ui.js';
import { bi, tx, PRAISE } from '../i18n.js';
import { ROOMS, OBJECTS, sentence } from '../content.js';
import { painting, praiseBlock } from '../art.js';
import { adjustLevel } from '../scheduler.js';
import { hidesChoices, level as difficulty } from '../difficulty.js';

export const PLACE_LEVELS = [{ objects: 1 }, { objects: 2 }, { objects: 3 }, { objects: 4 }];

const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
export { sentence };

function token(obj, extra = '') {
  return h('span', { class: `token ${extra}`.trim() }, painting(obj.art, { alt: tx(obj.fa, obj.en), eager: true }));
}

// The room with a hotspot over each place.
function roomView(room, { contents = new Map(), onTap = null } = {}) {
  const spots = room.places.filter((p) => onTap || contents.has(p.en)).map((p) => {
    const taken = contents.has(p.en);
    const n = room.places.indexOf(p) + 1;
    const inner = [taken ? token(contents.get(p.en)) : null, bi(p.fa, p.en, { cls: 'spot-label' }),
      onTap && !taken ? bi(n, n, { cls: 'spot-number', attrs: { 'aria-hidden': 'true' } }) : null];
    const style = { left: `${p.x}%`, top: `${p.y}%`, width: `${p.w}%`, height: `${p.h}%` };
    return onTap
      ? h('button', { type: 'button', class: 'spot', disabled: taken, 'aria-label': tx(`${n}. ${p.fa}`, `${n}. ${p.en}`), style, onClick: (e) => onTap(p, e.currentTarget) }, inner)
      : h('div', { class: 'spot is-static', style }, inner);
  });
  return h('div', { class: 'room' }, painting(`rooms/${room.id}`, { alt: tx(`نقاشی ${room.fa}`, `A painting of ${room.en}`), eager: true }), spots);
}

const TITLE = ['کجا رفت؟', 'Where did it go?'];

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
    const where = new Map(objects.map((o, k) => [o.en, spots[k]]));
    showLook(room, objects, where);
  }

  function roundLine(room) {
    return bi(`دور ${round + 1} از ${rounds} · ${room.fa}`, `Round ${round + 1} of ${rounds} · ${cap(room.en)}`, { tag: 'p', cls: 'progress-text' });
  }

  function showLook(room, objects, where) {
    const contents = new Map(objects.map((o) => [where.get(o.en).en, o]));
    const lines = objects.map((o) => sentence(o, where.get(o.en)));
    render(
      screen(
        { title: TITLE, game: true },
        roundLine(room),
        objects.length === 1 ? bi('ببینید این را کجا گذاشته‌اند.', 'Look where this has been put.', { tag: 'h1' }) : bi('ببینید این‌ها را کجا گذاشته‌اند.', 'Look where these have been put.', { tag: 'h1' }),
        roomView(room, { contents }),
        h('ul', { class: 'look-lines' }, lines.map(([f, e]) => h('li', { class: 'prompt' }, bi(f, e)))),
        bi('هر قدر که دوست دارید نگاه کنید.', 'Take as long as you like.', { tag: 'p', cls: 'muted' }),
        h('div', { class: 'stack' }, button(['آماده‌ام', 'I’m ready'], () => countdown(room, () => ask(room, shuffle(objects), where, 0, true)), 'btn-primary btn-big', { 'data-autofocus': true }), speakButton(lines.map((l) => l[0]).join(' '), lines.map((l) => l[1]).join(' '))),
      ),
    );
    speak(lines.map((l) => l[0]).join(' '), lines.map((l) => l[1]).join(' '));
  }

  // A quiet pause with nothing to look at, so the picture has time to fade
  // before the question.
  function countdown(room, then) {
    const total = window.__kimFast ? 1 : 15;
    let left = total;
    const num = h('span', { class: 'count-num', 'aria-hidden': 'true' }, String(left));
    const ring = h('div', { class: 'count-ring', style: { '--p': '1' } }, num);
    const live = h('p', { class: 'sr-only', 'aria-live': 'polite' }, `${left} seconds`);
    render(
      screen(
        { title: TITLE, game: true, bg: 'garden' },
        roundLine(room),
        bi('کمی صبر کنید…', 'Wait a moment…', { tag: 'h1' }),
        bi('یک نفس بکشید. بعد می‌پرسیم هر چیز کجا بود.', 'Take a breath. When the circle empties, we’ll ask where each thing was.', { tag: 'p' }),
        h('div', { class: 'countdown' }, ring),
        live,
      ),
    );
    const timer = setInterval(() => {
      if (!document.body.contains(ring)) return clearInterval(timer);
      left -= 1;
      num.textContent = String(Math.max(left, 0));
      ring.style.setProperty('--p', String(Math.max(left, 0) / total));
      if (left === 10 || left === 5) live.textContent = `${left} seconds`;
      if (left <= 0) {
        clearInterval(timer);
        then();
      }
    }, 1000);
  }

  function ask(room, order, where, k, perfect) {
    const obj = order[k];
    const answer = where.get(obj.en);
    let missed = false;
    const fb = h('p', { class: 'feedback', role: 'status' });
    const found = new Map(order.slice(0, k).map((o) => [where.get(o.en).en, o]));
    let view;

    const nextLabel = k + 1 < order.length ? ['وسیلهٔ بعدی', 'Next item'] :
      round + 1 < rounds ? ['دور بعدی', 'Next round'] : ['تمام', 'Finish'];
    const nextBtn = button(nextLabel, () => {
      const still = perfect && !missed;
      if (k + 1 < order.length) ask(room, order, where, k + 1, still);
      else endRound(still);
    }, 'btn-primary btn-big', { hidden: true });

    const hintBtn = button(['نشانم بده', 'Show me'], () => {
      missed = true;
      reveal();
    }, 'btn');

    function settle(spotEl, cls) {
      view.querySelectorAll('.spot').forEach((sp) => (sp.disabled = true));
      spotEl.classList.add(cls);
      spotEl.prepend(token(obj, 'pop'));
      spotEl.querySelector('.spot-number')?.remove();
      choices.remove();
      instruction.remove();
      hintBtn.remove();
      hintRow?.remove();
      view.classList.remove('spots-hidden');
      nextBtn.hidden = false;
      nextBtn.focus();
      if (store.get().settings.sound) sayEnglish(sentence(obj, answer)[1]);
    }

    function reveal() {
      const i = room.places.indexOf(answer);
      fb.className = 'feedback gentle';
      const [f, e] = sentence(obj, answer);
      fb.replaceChildren(bi(f, e));
      settle(view.querySelectorAll('.spot')[i], 'is-shown');
    }

    function choose(p, el) {
      if (p === answer) {
        const pr = pick(PRAISE);
        const [f, e] = sentence(obj, answer);
        fb.className = 'feedback good';
        fb.replaceChildren(bi(`${pr[0]} ${f}`, `${pr[1]} ${e}`));
        play('good');
        settle(el, 'is-right');
      } else {
        missed = true;
        el.classList.add('nudge');
        play('soft');
        reveal();
      }
    }

    view = roomView(room, { contents: found, onTap: choose });
    // Small screens have room for numbered markers and a separate tap list.
    const instruction = bi('روی جای آن در نقاشی بزنید.', 'Tap its place in the painting.', { tag: 'p', cls: 'muted' });
    const choices = h('div', { class: 'place-choices', hidden: hidesChoices() },
      room.places.map((p, i) => found.has(p.en) ? null : button(
        [`${i + 1}. ${p.fa}`, `${i + 1}. ${p.en}`], () => view.querySelectorAll('.spot')[i].click(),
      )),
    );
    // Medium and Hard: the places aren't marked until "Show hint".
    let hintRow = null;
    if (hidesChoices()) {
      view.classList.add('spots-hidden');
      let clued = false;
      const hb = button(['راهنمایی', 'Show hint'], () => {
        play('soft');
        if (difficulty() === 'hard' && !clued) {
          clued = true;
          fb.className = 'feedback gentle';
          fb.replaceChildren(bi(`${answer.faPrep} …`, `It’s ${answer.prep} …`));
          hb.replaceChildren(bi('جاها را نشان بده', 'Show the places'));
          return;
        }
        view.classList.remove('spots-hidden');
        choices.hidden = false;
        hb.remove();
      }, 'btn');
      hintRow = hb;
    }
    const q = [`${obj.fa} کجا بود؟`, `Where ${obj.plural ? 'were' : 'was'} the ${obj.en}?`];
    render(
      screen(
        { title: TITLE, game: true },
        roundLine(room),
        h('div', { class: 'target' }, token(obj, 'big'), bi(q[0], q[1], { tag: 'h1', cls: 'target-q' })),
        order.length > 1 ? bi(`وسیلهٔ ${k + 1} از ${order.length}`, `Item ${k + 1} of ${order.length}`, { tag: 'p', cls: 'progress-text' }) : null,
        instruction,
        view,
        choices,
        fb,
        h('div', { class: 'stack' }, nextBtn, hintRow, hintBtn, speakButton(q[0], q[1])),
      ),
    );
    speak(q[0], q[1]);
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
    store.markGamePlayed('places');
    if (onFinish) return onFinish({ rounds, allFound });
    render(
      screen(
        { title: TITLE, game: true },
        praiseBlock(['خوب بازی کردید.', 'Well played.']),
        allFound > 0
          ? bi(`در ${allFound} دور از ${rounds} دور، همه چیز را پیدا کردید.`, `You found everything in ${allFound} of ${rounds} rounds.`, { tag: 'p' })
          : bi('ممنون که بازی کردید. هر دور تمرین خوبی است.', 'Thanks for playing. Every round is good practice.', { tag: 'p' }),
        h('div', { class: 'stack' }, button(['دوباره بازی کنیم', 'Play again'], () => runPlaces({ rounds }), 'btn-primary btn-big'), h('a', { class: 'btn btn-big', href: '#/' }, bi('برگشت به خانه', 'Back to the start'))),
      ),
    );
  }

  startRound();
}

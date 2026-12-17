// The reader at the tarot and Avalon tables: a face and a voice at the top
// of the cloth, cards that travel from the reader's hand to the fan and from
// the fan to the cloth, and painted light when a card lands or turns.
//
// The light is flip-book animation: each effect is one Gemini painting of 16
// frames (docs/art/fx-briefs.json), laid out as a strip in assets/art/fx and
// stepped through with a single CSS animation. Nothing here changes the size
// or place of anything on the table: effects float above it, fixed to the
// screen, and ambient ones sit inside boxes whose size never changes.
// High contrast keeps the words and drops everything else. Reduced motion
// keeps the light, which glows in place, and drops what travels or sways:
// cards appear where they land instead of flying there.
import { h } from './ui.js';

const FX = {
  // One-shot effects: name -> playing time in ms.
  'gold-reveal': 820, 'gold-sigil': 1250, 'gold-dust': 720, 'gold-twinkle': 620,
  'moon-reveal': 900, 'moon-knot': 1300, 'moon-dust': 760,
  // Loops play forward then back, so the seam never shows.
  'gold-swirl': 900, 'moon-swirl': 1000,
  'candle-flame': 1500, 'incense-smoke': 4200, 'fireflies': 3600,
  'gold-motes': 3600, 'violet-mist': 5600, 'moon-mist': 5600, 'gold-aura': 1700, 'moon-aura': 1700,
};
const THEMES = {
  gold: { reveal: 'gold-reveal', major: 'gold-sigil', dust: 'gold-dust', swirl: 'gold-swirl',
    mist: 'violet-mist', motes: 'gold-motes', aura: 'gold-aura', twinkle: 'gold-twinkle' },
  moon: { reveal: 'moon-reveal', major: 'moon-knot', dust: 'moon-dust', swirl: 'moon-swirl',
    mist: 'moon-mist', motes: 'fireflies', aura: 'moon-aura', twinkle: 'gold-twinkle' },
};
const FRAMES = 16;
const url = name => new URL(`../assets/art/fx/${name}.webp`, import.meta.url).href;
const center = r => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });

export function quiet() {
  return document.documentElement.classList.contains('contrast') || document.hidden;
}
// Reduced motion: light still glows in place, but nothing travels.
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// A flip-book element. Loops keep their place in the cycle across the
// table's redraws, so a candle never restarts its flicker on a tap.
export function flipbook(name, cls = '', { loop = false } = {}) {
  const ms = FX[name] || 800;
  const style = { '--fx-n': FRAMES, '--fx-ms': ms + 'ms', backgroundImage: `url("${url(name)}")` };
  if (loop) style.animationDelay = -(performance.now() % (ms * 2)) + 'ms';
  return h('span', { class: 'kfx ' + (loop ? 'kfx-loop ' : '') + cls, 'aria-hidden': 'true', style });
}

// One frame of a flip-book held still: the seal at its brightest, say.
export function still(name, frame, cls = '') {
  return h('span', {
    class: 'kfx kfx-still ' + cls, 'aria-hidden': 'true',
    style: { '--fx-n': FRAMES, backgroundImage: `url("${url(name)}")`, backgroundPositionX: (frame / (FRAMES - 1) * 100) + '%' },
  });
}

// A glowing seal that turns slowly under an empty place on the cloth.
export const seal = theme => still(THEMES[theme].major, theme === 'moon' ? 9 : 9, 'kfx-seal');
// Light rising round a card that is waiting to be turned.
export const aura = theme => flipbook(THEMES[theme].aura, 'kfx-aura', { loop: true });

const live = new Set();
// Play an effect once, centred on an element or a rectangle, `size` times its width.
export function play(name, target, { size = 1.6, delay = 0, dy = 0, square = true } = {}) {
  if (quiet() || !target) return;
  const rect = target.getBoundingClientRect ? target.getBoundingClientRect() : target;
  if (!rect.width) return;
  if (live.size > 8) live.values().next().value();
  const w = Math.round(rect.width * size), hgt = square ? w : Math.round(rect.height * size);
  const c = center(rect);
  const el = flipbook(name, 'kfx-once' + (name.endsWith('swirl') ? ' kfx-spin' : ''));
  Object.assign(el.style, {
    width: w + 'px', height: hgt + 'px',
    left: Math.round(c.x - w / 2) + 'px', top: Math.round(c.y - hgt / 2 + dy * rect.height) + 'px',
    animationDelay: delay + 'ms',
  });
  const done = () => { clearTimeout(timer); live.delete(done); el.remove(); };
  const timer = setTimeout(done, delay + (FX[name] || 800) + 400);
  live.add(done);
  el.addEventListener('animationend', done, { once: true });
  (document.querySelector('dialog[open]') || document.body).append(el);
}

// A card back that travels between two places on the screen.
function fly(src, from, to, { delay = 0, duration = 520, turn = 0, onLand } = {}) {
  const a = center(from), b = center(to);
  const card = h('img', { class: 'kfx-fly', src, alt: '', 'aria-hidden': 'true' });
  Object.assign(card.style, { left: to.left + 'px', top: to.top + 'px', width: to.width + 'px', height: to.height + 'px' });
  document.body.append(card);
  const s = Math.max(0.3, from.width / to.width);
  const lift = Math.min(90, Math.abs(a.y - b.y) * 0.35 + 24);
  const anim = card.animate([
    { transform: `translate(${a.x - b.x}px, ${a.y - b.y}px) rotate(${turn}deg) scale(${s})`, opacity: 0.85 },
    { transform: `translate(${(a.x - b.x) / 2}px, ${(a.y - b.y) / 2 - lift}px) rotate(${turn / 2}deg) scale(${(s + 1) / 2 * 1.08})`, opacity: 1, offset: 0.5 },
    { transform: 'none', opacity: 1 },
  ], { duration, delay, easing: 'cubic-bezier(.3,.7,.3,1)', fill: 'backwards' });
  const end = () => { card.remove(); onLand?.(); };
  anim.onfinish = end;
  anim.oncancel = end;
  return anim;
}

// The reader's seat: their face, the light beside them, and what they say.
// `say` is the visible line; it is also the table's status message.
export function dealerSeat({ face, focus = [480, 140], name, say, theme, sayClass }) {
  // The portraits are 960 by 560 paintings; zoom to the face at `focus`.
  const zoom = 0.52, box = 76;
  const portrait = h('span', {
    class: 'kfx-portrait', role: 'img', 'aria-label': name,
    style: {
      backgroundImage: `url("${face}")`,
      backgroundSize: Math.round(960 * zoom) + 'px auto',
      backgroundPosition: `${Math.round(box / 2 - focus[0] * zoom)}px ${Math.round(box / 2 - focus[1] * zoom)}px`,
    },
  });
  const text = h('p', { class: `kfx-say ${sayClass}`, role: 'status' }, h('span', { class: 'kfx-said' }, say));
  return h('div', { class: `kfx-seat kfx-${theme}` },
    h('div', { class: 'kfx-face' },
      still(THEMES[theme].major, 9, 'kfx-halo'),
      portrait,
      flipbook('incense-smoke', 'kfx-smoke', { loop: true })),
    h('div', { class: 'kfx-bubble' }, text),
  );
}

// The room around the cards: candles in the corners, a slow veil of mist,
// and drifting motes of light (gold dust at the tarot table, fireflies in Avalon).
export function ambience(theme) {
  const t = THEMES[theme];
  return h('div', { class: 'kfx-ambience kfx-amb-' + theme, 'aria-hidden': 'true' },
    flipbook(t.mist, 'kfx-mist kfx-mist-a', { loop: true }),
    flipbook(t.mist, 'kfx-mist kfx-mist-b', { loop: true }),
    flipbook(t.motes, 'kfx-motes kfx-motes-a', { loop: true }),
    flipbook(t.motes, 'kfx-motes kfx-motes-b', { loop: true }),
    h('span', { class: 'kfx-halo-light kfx-candle-l' }),
    h('span', { class: 'kfx-halo-light kfx-candle-r' }),
    flipbook('candle-flame', 'kfx-candle kfx-candle-l', { loop: true }),
    flipbook('candle-flame', 'kfx-candle kfx-candle-r', { loop: true }),
  );
}

// Slide a finger along the fan: the card under it rises and glows, and
// letting go chooses it, like running a hand along a real spread. A plain
// tap still chooses the card tapped.
export function fanGestures(fan, prefix, choose) {
  let over = null, moved = false;
  const cardAt = (x, y) => document.elementFromPoint(x, y)?.closest(`.${prefix}-fan-card:not(.is-picked)`);
  const mark = card => {
    if (card === over) return;
    over?.classList.remove('is-over');
    over = card;
    over?.classList.add('is-over');
  };
  fan.addEventListener('pointerdown', e => { moved = false; mark(cardAt(e.clientX, e.clientY)); });
  fan.addEventListener('pointermove', e => {
    if (!over && e.pointerType !== 'mouse') return;
    const card = cardAt(e.clientX, e.clientY);
    if (card && card !== over && over) moved = true;
    if (card || e.pointerType === 'mouse') mark(card);
  });
  fan.addEventListener('pointerleave', () => mark(null));
  fan.addEventListener('pointercancel', () => mark(null));
  fan.addEventListener('pointerup', e => {
    const card = over;
    mark(null);
    if (moved && card) {
      e.preventDefault();
      choose(Number(card.dataset.fan));
      // The browser's own click would land on the card the finger started on.
      fan.addEventListener('click', ev => { ev.stopPropagation(); ev.preventDefault(); }, { capture: true, once: true });
      setTimeout(() => { moved = false; }, 0);
    }
  });
}

// One table's effects. The game redraws its whole table on every change, so
// it tells this object what just happened, redraws, then calls `after()`.
export function tableFx({ shell, prefix, theme, back }) {
  const fx = THEMES[theme];
  const q = sel => shell.querySelector(sel);
  const all = sel => [...shell.querySelectorAll(sel)];
  let pending = [];
  let lastSaid = '';
  const landing = new Set(); // slots whose card is still in the air

  // Words appear a few letters at a time, only when they change.
  function voice() {
    const line = q('.kfx-say');
    if (!line) return;
    const said = line.querySelector('.kfx-said')?.textContent || line.textContent;
    const seat = q('.kfx-seat');
    if (said === lastSaid) return;
    lastSaid = said;
    if (quiet()) return;
    seat?.classList.add('is-speaking');
    play('gold-twinkle', q('.kfx-face'), { size: 1.25 });
    const shown = h('span', { class: 'kfx-typed', 'aria-hidden': 'true' });
    const words = [...said];
    let n = 0;
    line.classList.add('is-typing');
    line.append(shown);
    const tick = setInterval(() => {
      n = Math.min(words.length, n + 2);
      shown.textContent = words.slice(0, n).join('');
      if (n >= words.length || !shown.isConnected) {
        clearInterval(tick);
        line.classList.remove('is-typing');
        shown.remove();
        seat?.classList.remove('is-speaking');
      }
    }, 22);
  }

  const api = {
    // The reader deals the fan from their hand.
    deal() {
      // From the shuffled deck if it is on the table, else from the reader's hand.
      const deck = q(`.${prefix}-riffle-stage`) || q('.kfx-face');
      const r = deck?.getBoundingClientRect();
      const from = r && { left: r.left + r.width / 2 - 30, top: r.top + r.height / 2 - 45, width: 60, height: 90 };
      pending.push({ kind: 'deal', from });
    },
    // A fan card was chosen: remember where it was before the redraw.
    pick(fanIdx, slotIdx) {
      const from = q(`.${prefix}-fan-card[data-fan="${fanIdx}"]`);
      if (from) pending.push({ kind: 'pick', from: from.getBoundingClientRect(), slotIdx });
    },
    turn(slotIdx, major) { pending.push({ kind: 'turn', slotIdx, major }); },
    shuffle() { pending.push({ kind: 'shuffle' }); },
    open() { pending.push({ kind: 'open' }); },
    // Call after every redraw.
    after() {
      const jobs = pending;
      pending = [];
      if (quiet()) { landing.clear(); voice(); return; }
      for (const i of landing) q(`.${prefix}-slot-card[data-slot="${i}"]`)?.classList.add('kfx-hidden');
      for (const job of jobs) run(job);
      voice();
    },
    reset() { pending = []; landing.clear(); lastSaid = ''; },
  };

  function run(job) {
    if (job.kind === 'deal') {
      const cards = all(`.${prefix}-fan-card`);
      const from = job.from || q('.kfx-face')?.getBoundingClientRect();
      if (!cards.length) return;
      if (calm() || !from) { play(fx.dust, cards[0].parentElement, { size: 0.9, dy: 0.25 }); return; }
      cards.forEach((card, i) => {
        const to = card.getBoundingClientRect();
        card.classList.add('kfx-hidden');
        fly(back, from, to, {
          delay: 60 + i * 85, duration: 520, turn: (i % 2 ? 1 : -1) * 24,
          onLand: () => {
            card.classList.remove('kfx-hidden');
            if (i === cards.length - 1) play(fx.dust, card.parentElement, { size: 0.9, dy: 0.25 });
          },
        });
      });
    } else if (job.kind === 'pick') {
      const slot = q(`.${prefix}-slot-card[data-slot="${job.slotIdx}"]`);
      if (!slot) return;
      play('gold-twinkle', job.from, { size: 1.1 });
      if (calm()) { play(fx.dust, slot, { size: 2.1, dy: 0.32 }); return; }
      landing.add(job.slotIdx);
      slot.classList.add('kfx-hidden');
      fly(back, job.from, slot.getBoundingClientRect(), {
        duration: 560, turn: -10,
        onLand: () => {
          landing.delete(job.slotIdx);
          const now = q(`.${prefix}-slot-card[data-slot="${job.slotIdx}"]`);
          now?.classList.remove('kfx-hidden');
          if (now) play(fx.dust, now, { size: 2.1, dy: 0.32 });
        },
      });
    } else if (job.kind === 'turn') {
      const slot = q(`.${prefix}-slot-card[data-slot="${job.slotIdx}"]`);
      if (!slot) return;
      spotlight(slot);
      if (!calm()) slot.classList.add('kfx-lift');
      setTimeout(() => slot.classList.remove('kfx-lift'), 1300);
      if (job.major) play(fx.major, slot, { size: 2.6, delay: 80 });
      play(fx.reveal, slot, { size: 2.5, delay: 300 });
      play(fx.dust, slot, { size: 2.2, delay: 700, dy: 0.4 });
    } else if (job.kind === 'shuffle') {
      const stage = q(`.${prefix}-riffle-stage`);
      if (stage) play(fx.swirl, stage, { size: 0.9, square: true });
    } else if (job.kind === 'open') {
      const cards = q(`.${prefix}-triptych`);
      if (cards) play(fx.major, cards, { size: 1.05 });
      all(`.${prefix}-trip-card`).forEach((card, i) => {
        card.style.setProperty('--kfx-d', 250 + i * 260 + 'ms');
        card.classList.add('kfx-rise');
      });
    }
  }

  // The room darkens for a moment around the card being turned.
  function spotlight(el) {
    const r = el.getBoundingClientRect();
    const dim = h('span', { class: 'kfx-spot', 'aria-hidden': 'true', style: {
      '--x': Math.round(r.left + r.width / 2) + 'px', '--y': Math.round(r.top + r.height / 2) + 'px',
      '--r': Math.round(r.height * 0.9) + 'px',
    } });
    document.body.append(dim);
    setTimeout(() => dim.remove(), 1700);
  }
  return api;
}

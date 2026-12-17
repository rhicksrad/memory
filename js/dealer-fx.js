// The reader at the tarot and Avalon tables: a face and a voice at the top
// of the cloth, cards that travel from the reader's hand to the fan and from
// the fan to the cloth, and painted light when a card lands or turns.
//
// The light is flip-book animation: each effect is one Gemini painting of 16
// frames (docs/art/fx-briefs.json), laid out as a strip in assets/art/fx and
// stepped through with a single CSS animation. Nothing here changes the size
// or place of anything on the table: effects float above it, fixed to the
// screen, and ambient ones sit inside boxes whose size never changes.
// Reduced motion and high contrast keep the words and drop everything else.
import { h } from './ui.js';

const FX = {
  // One-shot effects: name -> playing time in ms.
  'gold-reveal': 820, 'gold-sigil': 1250, 'gold-dust': 720, 'gold-twinkle': 620,
  'moon-reveal': 900, 'moon-knot': 1300, 'moon-dust': 760,
  // Loops play forward then back, so the seam never shows.
  'gold-swirl': 900, 'moon-swirl': 1000,
  'candle-flame': 1500, 'incense-smoke': 4200, 'fireflies': 3600,
};
const FRAMES = 16;
const url = name => new URL(`../assets/art/fx/${name}.webp`, import.meta.url).href;
const center = r => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });

export function quiet() {
  return matchMedia('(prefers-reduced-motion: reduce)').matches ||
    document.documentElement.classList.contains('contrast') || document.hidden;
}

// A flip-book element. Loops keep their place in the cycle across the
// table's redraws, so a candle never restarts its flicker on a tap.
export function flipbook(name, cls = '', { loop = false } = {}) {
  const ms = FX[name] || 800;
  const style = { '--fx-n': FRAMES, '--fx-ms': ms + 'ms', backgroundImage: `url("${url(name)}")` };
  if (loop) style.animationDelay = -(performance.now() % (ms * 2)) + 'ms';
  return h('span', { class: 'kfx ' + (loop ? 'kfx-loop ' : '') + cls, 'aria-hidden': 'true', style });
}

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
    h('div', { class: 'kfx-face' }, portrait, flipbook('incense-smoke', 'kfx-smoke', { loop: true })),
    h('div', { class: 'kfx-bubble' }, text),
  );
}

// Candles at the table's top corners, and fireflies over the Avalon cloth.
export function ambience(theme) {
  return h('div', { class: 'kfx-ambience', 'aria-hidden': 'true' },
    flipbook('candle-flame', 'kfx-candle kfx-candle-l', { loop: true }),
    flipbook('candle-flame', 'kfx-candle kfx-candle-r', { loop: true }),
    theme === 'moon' ? flipbook('fireflies', 'kfx-fireflies', { loop: true }) : null,
  );
}

// One table's effects. The game redraws its whole table on every change, so
// it tells this object what just happened, redraws, then calls `after()`.
export function tableFx({ shell, prefix, theme, back }) {
  const fx = theme === 'moon'
    ? { reveal: 'moon-reveal', major: 'moon-knot', dust: 'moon-dust', swirl: 'moon-swirl' }
    : { reveal: 'gold-reveal', major: 'gold-sigil', dust: 'gold-dust', swirl: 'gold-swirl' };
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
    deal() { pending.push({ kind: 'deal' }); },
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
      const hand = q('.kfx-face');
      const cards = all(`.${prefix}-fan-card`);
      if (!hand || !cards.length) return;
      const from = hand.getBoundingClientRect();
      cards.forEach((card, i) => {
        const to = card.getBoundingClientRect();
        card.classList.add('kfx-hidden');
        fly(back, from, to, {
          delay: 120 + i * 70, duration: 460, turn: (i % 2 ? 1 : -1) * 14,
          onLand: () => card.classList.remove('kfx-hidden'),
        });
      });
    } else if (job.kind === 'pick') {
      const slot = q(`.${prefix}-slot-card[data-slot="${job.slotIdx}"]`);
      if (!slot) return;
      play('gold-twinkle', job.from, { size: 1.1 });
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
      if (job.major) play(fx.major, slot, { size: 2.3, delay: 120 });
      play(fx.reveal, slot, { size: 2.2, delay: 260 });
    } else if (job.kind === 'shuffle') {
      const stage = q(`.${prefix}-riffle-stage`);
      if (stage) play(fx.swirl, stage, { size: 0.9, square: true });
    } else if (job.kind === 'open') {
      const cards = q(`.${prefix}-triptych`);
      if (cards) play(fx.major, cards, { size: 1.05 });
    }
  }
  return api;
}

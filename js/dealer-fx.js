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

// The reader moves. Each reader has eight poses painted from their own
// portrait (docs/art/dealer-poses.md); an act is a run of poses, each held
// for some milliseconds and cross-faded into the next, like a flip-book.
export const POSES = [
  'pickup', 'shuffle-a', 'shuffle-b', 'square', 'spread', 'offer', 'turn', 'speak',
  'reach', 'lift', 'shuffle-c', 'cut', 'spread-start', 'spread-end', 'offer-b', 'turn-b', 'speak-b', 'nod',
];
const ACTS = {
  shuffle: [['reach', 200], ['pickup', 200], ['lift', 200], ['shuffle-a', 180], ['shuffle-b', 180], ['shuffle-c', 220], ['shuffle-a', 180], ['shuffle-b', 180], ['cut', 240], ['square', 300]],
  deal: [['spread-start', 240], ['spread', 280], ['spread-end', 300], ['offer', 500]],
  turn: [['turn', 650], ['turn-b', 750], ['speak', 800], ['speak-b', 900]],
  speak: [['speak', 800], ['speak-b', 900], ['nod', 900]],
};
// 'faces/face-01.webp' -> '.../poses/face-01-offer.webp'
export const poseUrl = (face, pose) => face.replace(/(?:faces\/)?([^/]+)\.webp$/, `poses/$1-${pose}.webp`);

// Tonight's moon at its real phase. `at` is [x%, y%, size px] in the painting:
// where the sky is, so the moon hangs in the reader's own window.
function moonMark(moon, at) {
  if (!moon || !at) return null;
  const lit = Math.max(0, Math.min(100, moon.illum)) / 100;
  const waxing = moon.idx >= 1 && moon.idx <= 4;
  const rx = Math.abs(1 - 2 * lit) * 10;
  const half = waxing ? 'M10 0 A10 10 0 0 1 10 20' : 'M10 0 A10 10 0 0 0 10 20';
  const term = `A${rx.toFixed(2)} 10 0 0 ${(lit > 0.5) === waxing ? 0 : 1} 10 0`;
  const el = h('span', { class: 'kfx-moonmark', 'aria-hidden': 'true', style: { left: at[0] + '%', top: at[1] + '%', width: at[2] + 'px', height: at[2] + 'px' } });
  el.innerHTML = `<svg viewBox="-1 -1 22 22"><circle cx="10" cy="10" r="10" fill="#1b2440"/><path d="${half} ${term} Z" fill="#f4edd2"/></svg>`;
  return el;
}

// The reader's room. Nothing here is a box or a row of buttons: the painting
// itself is touched. Touching the reader asks them to do the next thing for
// you (`onReader`, labelled `readerLabel`); touching the candle begins again.
// `say` is the visible line, floating under the painting; it is also the
// table's status message.
export function dealerSeat({ face, focus = [480, 140], name, say, theme, sayClass, artClass = '', rest = 'idle',
  onReader = null, readerLabel = '', readerClass = '', onCandle = null, candleLabel = '', moon = null, moonAt = null, candle = null }) {
  // The portraits are 960 by 560 paintings; `focus` is where the face is.
  const fx = (focus[0] / 960 * 100).toFixed(1) + '%', fy = (focus[1] / 560 * 100).toFixed(1) + '%';
  const text = h('p', { class: `kfx-say ${sayClass}`, role: 'status' }, h('span', { class: 'kfx-said' }, say));
  return h('div', { class: `kfx-seat kfx-${theme}` },
    h('div', { class: `kfx-face ${artClass}` },
      h('span', {
        class: 'kfx-portrait', role: 'img', 'aria-label': name,
        style: { backgroundImage: `url("${rest === 'idle' ? face : poseUrl(face, rest)}")`, backgroundPosition: `${fx} 22%` },
      }),
      h('span', { class: 'kfx-halo', style: { left: fx, top: fy } }),
      moonMark(moon, moonAt),
      onReader ? h('button', { type: 'button', class: 'kfx-reader-hot ' + readerClass, 'aria-label': readerLabel, onClick: onReader }) : null,
      candle && onCandle ? h('button', { type: 'button', class: 'kfx-candle-hot', 'aria-label': candleLabel, onClick: onCandle,
        style: { left: candle[0] + '%', top: candle[1] + '%' } }, flipbook('candle-flame', 'kfx-flame', { loop: true })) : null),
    text,
  );
}

// Bring the reader to the top of the screen, so the whole table is in view.
export function frameScene() {
  requestAnimationFrame(() => {
    const scene = document.querySelector('.kfx-scene');
    if (!scene) return;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    scene.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
  });
}

// At the foot of a reading: a second candle, so beginning again never means
// scrolling back up to find the one beside the reader.
export function endCandle({ say, onClick }) {
  return h('button', { type: 'button', class: 'kfx-end', onClick },
    h('span', { class: 'kfx-end-candle', 'aria-hidden': 'true' }, flipbook('candle-flame', 'kfx-end-flame', { loop: true })),
    h('span', { class: 'kfx-end-say' }, say));
}

// The way in: a seal of light hanging in the dark. Touch it to step through.
export function portal({ theme, say, onEnter, cls = '' }) {
  return h('button', { type: 'button', class: 'kfx-portal ' + cls, onClick: onEnter },
    h('span', { class: 'kfx-portal-ring' },
      still(THEMES[theme].major, 9, 'kfx-portal-seal'),
      flipbook(THEMES[theme].swirl, 'kfx-portal-swirl', { loop: true })),
    h('span', { class: 'kfx-portal-say' }, say));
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
export function tableFx({ shell, prefix, theme, back, face = '' }) {
  const fx = THEMES[theme];
  const q = sel => shell.querySelector(sel);
  const all = sel => [...shell.querySelectorAll(sel)];
  let pending = [];
  let lastSaid = '';
  const landing = new Set(); // slots whose card is still in the air

  // The act the reader is in the middle of. The table is redrawn often, so
  // the act lives here and is painted back onto the fresh portrait each time.
  let act = null;
  let actTimer = 0;
  if (face && !quiet()) for (const p of ['offer', 'speak']) new Image().src = poseUrl(face, p);
  function paintPose(fade) {
    clearTimeout(actTimer);
    if (!act) return;
    let at = performance.now() - act.t0;
    let frame = null;
    for (const [pose, ms] of act.frames) {
      if (at < ms) { frame = [pose, ms - at]; break; }
      at -= ms;
    }
    const art = q('.kfx-portrait');
    if (!frame || !art) {
      act = null;
      art?.querySelectorAll('.kfx-pose').forEach(el => el.classList.add('is-leaving'));
      setTimeout(() => !act && q('.kfx-portrait')?.querySelectorAll('.kfx-pose').forEach(el => el.remove()), 420);
      return;
    }
    const layer = h('span', { class: 'kfx-pose' + (fade ? ' is-in' : ''), style: {
      backgroundImage: `url("${poseUrl(face, frame[0])}")`, backgroundPosition: art.style.backgroundPosition,
    } });
    const old = [...art.querySelectorAll('.kfx-pose')];
    art.append(layer);
    setTimeout(() => old.forEach(el => el.remove()), 260);
    actTimer = setTimeout(() => paintPose(true), frame[1]);
  }
  // Better than poses: a filmed clip of the reader, made from their painting.
  // "shuffle" runs from the portrait to the offered fan, "turn" from the fan
  // to the reader's closing words, so each clip ends on the pose the room
  // rests in next and nothing jumps when it is taken away.
  const films = {};
  let film = null;
  if (face && !quiet()) {
    for (const [name, rate] of [['shuffle', 2], ['turn', 1.5]]) {
      const v = h('video', { class: 'kfx-film', muted: '', playsinline: '', preload: 'auto', 'aria-hidden': 'true' });
      v.muted = true; v.playsInline = true;
      v.src = poseUrl(face, name).replace(/\.webp$/, '.mp4');
      v.defaultPlaybackRate = rate;
      v.addEventListener('error', () => { delete films[name]; if (film === v) endFilm(); });
      v.addEventListener('ended', () => { if (film === v) endFilm(); });
      films[name] = v;
    }
  }
  function endFilm() {
    const v = film;
    film = null;
    if (!v) return;
    v.classList.add('is-leaving');
    setTimeout(() => { if (film !== v) { v.remove(); v.classList.remove('is-leaving'); } }, 420);
  }
  function mountFilm() {
    const art = q('.kfx-portrait');
    if (!film || !art || film.parentNode === art) return;
    film.style.objectPosition = art.style.backgroundPosition;
    art.append(film);
    if (!film.ended) film.play().catch(() => {});
  }
  function screen(name) {
    if (name === 'deal') name = 'shuffle'; // the shuffle clip ends with the deal
    const v = films[name];
    if (!v) return false;
    if (film === v && !v.ended) return true; // already mid-gesture
    if (film && film !== v) { film.pause(); film.remove(); }
    film = v;
    v.classList.remove('is-leaving');
    try { v.currentTime = 0; } catch { /* not loaded yet: it starts at 0 anyway */ }
    v.playbackRate = v.defaultPlaybackRate;
    mountFilm();
    v.play().catch(() => { if (film === v) { film = null; v.remove(); } });
    return true;
  }
  function perform(name) {
    if (screen(name)) return;
    if (Object.keys(films).length) return; // filmed readers keep still between clips
    if (!face || quiet() || !ACTS[name]) return;
    act = { frames: ACTS[name], t0: performance.now() };
    paintPose(true);
  }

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
    if (!act) perform('speak');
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
      mountFilm();
      paintPose(false); // the redraw wiped the portrait; put the reader back mid-gesture
      for (const job of jobs) run(job);
      voice();
    },
    reset() { pending = []; landing.clear(); lastSaid = ''; act = null; clearTimeout(actTimer); if (film) { film.pause(); film.remove(); film = null; } },
  };

  function run(job) {
    if (job.kind === 'deal') {
      perform('deal');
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
      perform('turn');
      spotlight(slot);
      if (!calm()) slot.classList.add('kfx-lift');
      setTimeout(() => slot.classList.remove('kfx-lift'), 1300);
      if (job.major) play(fx.major, slot, { size: 2.6, delay: 80 });
      play(fx.reveal, slot, { size: 2.5, delay: 300 });
      play(fx.dust, slot, { size: 2.2, delay: 700, dy: 0.4 });
    } else if (job.kind === 'shuffle') {
      perform('shuffle');
      const stage = q(`.${prefix}-riffle-stage`);
      if (stage) play(fx.swirl, stage, { size: 0.9, square: true });
    } else if (job.kind === 'open') {
      perform('speak');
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

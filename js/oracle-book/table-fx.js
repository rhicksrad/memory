// The reader at the Tarot and Avalon tables (card-room.js): their poses and
// films, a fan of cards dealt in an arc, and painted light when a card is
// chosen or turned.
//
// The light is flip-book animation: each effect is one painting of 16 frames
// in a strip (publicassets/art/fx), stepped through with a CSS animation. The
// views redraw with innerHTML, so one-shot effects float above the page,
// fixed to the screen, and looping ones keep their place in the cycle across
// redraws. Reduced motion keeps the light, which glows in place, and drops
// what travels: cards appear in the fan instead of being dealt into it.

import { esc } from "./shared.js";

const FX = {
  "gold-reveal": 820, "gold-sigil": 1250, "gold-dust": 720, "gold-twinkle": 620,
  "moon-reveal": 900, "moon-knot": 1300, "moon-dust": 760,
  "gold-swirl": 900, "moon-swirl": 1000,
  "candle-flame": 1500, "incense-smoke": 4200, fireflies: 3600,
  "gold-motes": 3600, "violet-mist": 5600, "moon-mist": 5600, "gold-aura": 1700, "moon-aura": 1700,
};
const THEMES = {
  gold: { reveal: "gold-reveal", major: "gold-sigil", dust: "gold-dust", swirl: "gold-swirl",
    mist: "violet-mist", motes: "gold-motes", aura: "gold-aura" },
  moon: { reveal: "moon-reveal", major: "moon-knot", dust: "moon-dust", swirl: "moon-swirl",
    mist: "moon-mist", motes: "fireflies", aura: "moon-aura" },
};
const FRAMES = 16;
const url = (name) => `assets/art/fx/${name}.webp`;
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function flip(name, cls, loop = false) {
  const ms = FX[name] || 800;
  const delay = loop ? `animation-delay:${-Math.round(performance.now() % (ms * 2))}ms;` : "";
  return `<span class="tfx ${loop ? "tfx-loop " : ""}${cls}" aria-hidden="true" style="--fx-n:${FRAMES};--fx-ms:${ms}ms;background-image:url('${url(name)}');${delay}"></span>`;
}
function still(name, frame, cls) {
  return `<span class="tfx tfx-still ${cls}" aria-hidden="true" style="--fx-n:${FRAMES};background-image:url('${url(name)}');background-position-x:${(frame / (FRAMES - 1)) * 100}%"></span>`;
}

// Where one-shot effects are drawn. In a room drawn as a book stage
// (.fg-sp-stage), they go inside the stage, which an upright phone turns on
// its side; screen rectangles are turned into the stage's own coordinates.
let surfaceEl = null;
function surface() {
  const st = surfaceEl?.isConnected ? surfaceEl.querySelector(".fg-sp-stage") : null;
  if (!st) return { el: document.body, map: (r) => r };
  const turned = getComputedStyle(st).transform !== "none";
  const h = st.offsetHeight;
  return {
    el: st,
    map: (r) => (turned ? { left: r.top, top: h - r.left - r.width, width: r.height, height: r.width } : { left: r.left, top: r.top, width: r.width, height: r.height }),
  };
}

// Play an effect once, centred on an element or rectangle, `size` times its width.
const live = new Set();
function play(name, target, { size = 1.6, delay = 0, dy = 0 } = {}) {
  if (!target || document.hidden) return;
  const sf = surface();
  const rect = sf.map(target.getBoundingClientRect ? target.getBoundingClientRect() : target);
  if (!rect.width) return;
  if (live.size > 8) live.values().next().value();
  const w = Math.round(rect.width * size);
  const holder = document.createElement("div");
  holder.innerHTML = flip(name, "tfx-once" + (name.endsWith("swirl") ? " tfx-spin" : ""));
  const el = holder.firstChild;
  Object.assign(el.style, {
    width: w + "px", height: w + "px",
    left: Math.round(rect.left + rect.width / 2 - w / 2) + "px",
    top: Math.round(rect.top + rect.height / 2 - w / 2 + dy * rect.height) + "px",
    animationDelay: delay + "ms",
  });
  const done = () => { clearTimeout(timer); live.delete(done); el.remove(); };
  const timer = setTimeout(done, delay + (FX[name] || 800) + 400);
  live.add(done);
  sf.el.append(el);
}

// Tonight's moon, drawn at its real phase. `at` is [x%, y%, size px] in the
// painting: where the sky is, so the moon hangs in the reader's own window.
export function moonHtml(moon, at) {
  if (!moon || !at) return "";
  const lit = Math.max(0, Math.min(100, moon.illumination)) / 100;
  const waxing = moon.idx >= 1 && moon.idx <= 4;
  // The lit part: a half disc plus (or minus) an ellipse along the terminator.
  const rx = Math.abs(1 - 2 * lit) * 10;
  const half = waxing ? "M10 0 A10 10 0 0 1 10 20" : "M10 0 A10 10 0 0 0 10 20";
  const term = `A${rx.toFixed(2)} 10 0 0 ${(lit > 0.5) === waxing ? 0 : 1} 10 0`;
  return `<span class="tfx-moon" aria-hidden="true" style="left:${at[0]}%;top:${at[1]}%;width:${at[2]}px;height:${at[2]}px">
    <svg viewBox="-1 -1 22 22"><circle cx="10" cy="10" r="10" fill="#1b2440"/><path d="${half} ${term} Z" fill="#f4edd2"/></svg>
  </span>`;
}

// The way in: a seal of light hanging in the dark. Touch it to step through.
export function portalHtml({ theme, cmd, say, label = "", fa = false }) {
  return `<div class="tfx-portal" ${cmd}="enter" role="button" tabindex="0" aria-label="${esc(label || say)}">
    <span class="tfx-portal-ring">${still(THEMES[theme].major, 9, "tfx-portal-seal")}${flip(THEMES[theme].swirl, "tfx-portal-swirl", true)}</span>
    <p class="tfx-portal-say ${fa ? "oh-fa-text" : ""}" ${fa ? 'dir="rtl"' : ""}>${esc(say)}</p>
  </div>`;
}

// The reader moves. Each reader has eighteen poses painted from their own
// portrait; an act is a run of poses, each held for some milliseconds and
// cross-faded into the next, like leafing through a flip-book.
export const POSES = [
  "pickup", "shuffle-a", "shuffle-b", "square", "spread", "offer", "turn", "speak",
  "reach", "lift", "shuffle-c", "cut", "spread-start", "spread-end", "offer-b", "turn-b", "speak-b", "nod",
];
const ACTS = {
  shuffle: [["reach", 200], ["pickup", 200], ["lift", 200], ["shuffle-a", 180], ["shuffle-b", 180], ["shuffle-c", 220], ["shuffle-a", 180], ["shuffle-b", 180], ["cut", 240], ["square", 260],
    ["spread-start", 220], ["spread", 260], ["spread-end", 280], ["offer", 300]],
  turn: [["turn", 650], ["turn-b", 750], ["speak", 800], ["speak-b", 900]],
  speak: [["speak", 800], ["speak-b", 900], ["nod", 900]],
  offer: [["offer", 700], ["offer-b", 800], ["offer", 300]],
};

// Where one card sits in the arc: its turn about a point far below the fan.
export function arcStyle(i, n) {
  const spread = Math.min(44, 8 + n * 3.2);
  const step = n > 1 ? spread / (n - 1) : 0;
  return `--k:${(i - (n - 1) / 2).toFixed(2)};--step:${step.toFixed(2)}deg;--i:${i}`;
}

// The shuffle: a swirl of light over the deck while the reader shuffles.
export const swirlHtml = (theme) => flip(THEMES[theme].swirl, "tfx-swirl", true);
export const sealHtml = (theme) => still(THEMES[theme].major, 9, "tfx-seal");
export const auraHtml = (theme) => flip(THEMES[theme].aura, "tfx-aura", true);

// A card back that travels between two places on the screen.
function fly(src, from, to, { duration = 560, turn = 0, onLand } = {}) {
  const sf = surface();
  from = sf.map(from);
  to = sf.map(to);
  const card = document.createElement("img");
  card.className = "tfx-fly";
  card.src = src;
  card.alt = "";
  card.setAttribute("aria-hidden", "true");
  Object.assign(card.style, { left: to.left + "px", top: to.top + "px", width: to.width + "px", height: to.height + "px" });
  sf.el.append(card);
  const ax = from.left + from.width / 2, ay = from.top + from.height / 2;
  const bx = to.left + to.width / 2, by = to.top + to.height / 2;
  const sc = Math.max(0.3, from.width / to.width);
  const lift = Math.min(70, Math.abs(ay - by) * 0.3 + 20);
  const anim = card.animate([
    { transform: `translate(${ax - bx}px, ${ay - by}px) rotate(${turn}deg) scale(${sc})`, opacity: 0.9 },
    { transform: `translate(${(ax - bx) / 2}px, ${(ay - by) / 2 - lift}px) rotate(${turn / 2}deg) scale(${((sc + 1) / 2) * 1.1})`, opacity: 1, offset: 0.5 },
    { transform: "none", opacity: 1 },
  ], { duration, easing: "cubic-bezier(.3,.7,.3,1)" });
  const end = () => { card.remove(); onLand?.(); };
  anim.onfinish = end;
  anim.oncancel = end;
}

// One table's effects. The view says what just happened, redraws, then
// calls `after()`.
export function tableFx(root, { theme, choose, back, poses = "" }) {
  const t = THEMES[theme];
  surfaceEl = root;
  const q = (sel) => root.querySelector(sel);
  let pending = [];
  let lastSaid = "";
  const landing = new Set(); // slots whose card is still in the air

  // The act the reader is in the middle of. The table is redrawn often, so
  // the act lives here and is painted back onto the fresh painting each time.
  let act = null;
  let actTimer = 0;
  if (poses) for (const p of calm() ? POSES : ["offer", "speak"]) new Image().src = `${poses}-${p}.webp`;
  function paintPose(fade) {
    clearTimeout(actTimer);
    if (!act) return;
    let at = performance.now() - act.t0;
    let frame = null;
    for (const [pose, ms] of act.frames) {
      if (at < ms) { frame = [pose, ms - at]; break; }
      at -= ms;
    }
    const art = q(".tfx-stage-art");
    if (!frame || !art) { act = null; art?.querySelectorAll(".tfx-pose").forEach((el) => el.classList.add("is-leaving")); setTimeout(() => !act && q(".tfx-stage-art")?.querySelectorAll(".tfx-pose").forEach((el) => el.remove()), 420); return; }
    const layer = document.createElement("span");
    layer.className = "tfx-pose" + (fade ? " is-in" : "");
    layer.style.backgroundImage = `url('${poses}-${frame[0]}.webp')`;
    layer.style.backgroundPosition = art.style.backgroundPosition;
    const old = [...art.querySelectorAll(".tfx-pose")];
    art.prepend(layer);
    for (const el of old) art.prepend(el); // older layers stay underneath
    setTimeout(() => old.forEach((el) => el.remove()), 260);
    actTimer = setTimeout(() => paintPose(true), frame[1]);
  }
  // Better than poses: a filmed clip of the reader, made from their painting.
  // "shuffle" runs from the portrait to the offered fan, "turn" from the fan
  // to the reader's closing words, so each clip ends on the pose the room
  // rests in next and nothing jumps when it is taken away.
  const films = {};
  let film = null;
  if (poses && !calm()) {
    for (const [name, rate] of [["shuffle", 2], ["turn", 1.5]]) {
      const v = document.createElement("video");
      v.className = "tfx-film";
      v.muted = true; v.playsInline = true; v.preload = "auto";
      v.setAttribute("muted", ""); v.setAttribute("playsinline", ""); v.setAttribute("aria-hidden", "true");
      v.src = `${poses}-${name}.mp4`;
      v.defaultPlaybackRate = rate;
      v.addEventListener("error", () => { delete films[name]; if (film === v) endFilm(); });
      v.addEventListener("ended", () => { if (film === v) endFilm(); });
      films[name] = v;
    }
  }
  function endFilm() {
    const v = film;
    film = null;
    if (!v) return;
    v.classList.add("is-leaving");
    setTimeout(() => { if (film !== v) { v.remove(); v.classList.remove("is-leaving"); } }, 420);
  }
  function mountFilm() {
    const art = q(".tfx-stage-art");
    if (!film || !art || film.parentNode === art) return;
    film.style.objectPosition = art.style.backgroundPosition;
    art.prepend(film);
    if (!film.ended) film.play().catch(() => {});
  }
  function screen(name) {
    const v = films[name];
    if (!v) return false;
    if (film === v && !v.ended) return true; // already mid-gesture
    if (film && film !== v) { film.pause(); film.remove(); }
    film = v;
    v.classList.remove("is-leaving");
    try { v.currentTime = 0; } catch { /* not loaded yet: it starts at 0 anyway */ }
    v.playbackRate = v.defaultPlaybackRate;
    mountFilm();
    v.play().catch(() => { if (film === v) { film = null; v.remove(); } });
    return true;
  }
  function perform(name) {
    if (screen(name)) return;
    if (Object.keys(films).length) return; // filmed readers keep still between clips
    if (!poses || !ACTS[name]) return;
    act = { frames: ACTS[name], t0: performance.now() };
    paintPose(true);
  }

  function voice() {
    const line = q(".tfx-say");
    if (!line) return;
    const said = line.querySelector(".tfx-said")?.textContent || "";
    if (said === lastSaid) return;
    lastSaid = said;
    const seat = q(".tfx-stage");
    seat?.classList.add("is-speaking");
    if (!act) perform("speak");
    const shown = document.createElement("span");
    shown.className = "tfx-typed";
    shown.setAttribute("aria-hidden", "true");
    const chars = [...said];
    let n = 0;
    line.classList.add("is-typing");
    line.append(shown);
    const tick = setInterval(() => {
      n = Math.min(chars.length, n + 2);
      shown.textContent = chars.slice(0, n).join("");
      if (n >= chars.length || !shown.isConnected) {
        clearInterval(tick);
        line.classList.remove("is-typing");
        shown.remove();
        seat?.classList.remove("is-speaking");
      }
    }, 24);
  }

  function spotlight(el) {
    const sf = surface();
    const r = sf.map(el.getBoundingClientRect());
    const dim = document.createElement("span");
    dim.className = "tfx-spot";
    dim.setAttribute("aria-hidden", "true");
    dim.style.cssText = `--x:${Math.round(r.left + r.width / 2)}px;--y:${Math.round(r.top + r.height / 2)}px;--r:${Math.round(r.height * 0.85)}px`;
    sf.el.append(dim);
    setTimeout(() => dim.remove(), 1700);
    return sf;
  }

  function run(job) {
    if (job.kind === "deal") {
      perform("shuffle");
      frame();
      const fan = q(".tfx-arc");
      if (!fan) return;
      if (!calm()) {
        fan.classList.add("is-dealing");
        setTimeout(() => fan.isConnected && fan.classList.remove("is-dealing"), 2600);
      }
      setTimeout(() => play(t.dust, fan, { size: 0.8, dy: 0.15 }), 1200);
    } else if (job.kind === "pick") {
      const slot = q(`[data-slot="${job.slot}"]`);
      if (job.rect) play("gold-twinkle", job.rect, { size: 1.5 });
      if (!slot) return;
      if (calm() || !job.rect) { play(t.dust, slot, { size: 1.9, dy: 0.3 }); return; }
      landing.add(job.slot);
      slot.classList.add("tfx-hidden");
      fly(back, job.rect, slot.getBoundingClientRect(), {
        turn: -12,
        onLand: () => {
          landing.delete(job.slot);
          const now = q(`[data-slot="${job.slot}"]`);
          now?.classList.remove("tfx-hidden");
          if (now) play(t.dust, now, { size: 1.9, dy: 0.3 });
        },
      });
    } else if (job.kind === "turn") {
      const slot = q(`[data-slot="${job.idx}"]`);
      if (!slot) return;
      perform("turn");
      spotlight(slot);
      if (!calm()) slot.classList.add("tfx-turning");
      if (job.major) play(t.major, slot, { size: 2.2, delay: 60 });
      play(t.reveal, slot, { size: 2.1, delay: 280 });
      play(t.dust, slot, { size: 1.9, delay: 650, dy: 0.35 });
    } else if (job.kind === "reading") {
      perform("speak");
      const box = q(".oh-reading-box");
      if (!box) return;
      frame();
      setTimeout(() => box.isConnected && play(t.major, box, { size: 0.8, dy: -0.2 }), 500);
    }
  }

  // Slide a finger along the fan: the card under it rises and glows, and
  // letting go chooses it. A plain tap still chooses the card tapped.
  function gestures() {
    const fan = q(".tfx-arc");
    if (!fan || fan.dataset.bound) return;
    fan.dataset.bound = "1";
    let over = null, moved = false;
    const cardAt = (x, y) => document.elementFromPoint(x, y)?.closest(".tfx-arc .oh-fan-card:not(.picked)");
    const mark = (card) => {
      if (card === over) return;
      over?.classList.remove("is-over");
      over = card;
      over?.classList.add("is-over");
    };
    fan.addEventListener("pointerdown", (e) => { moved = false; mark(cardAt(e.clientX, e.clientY)); });
    fan.addEventListener("pointermove", (e) => {
      if (!over && e.pointerType !== "mouse") return;
      const card = cardAt(e.clientX, e.clientY);
      if (card && over && card !== over) moved = true;
      if (card || e.pointerType === "mouse") mark(card);
    });
    fan.addEventListener("pointerleave", () => mark(null));
    fan.addEventListener("pointercancel", () => mark(null));
    fan.addEventListener("pointerup", (e) => {
      const card = over;
      mark(null);
      if (moved && card) {
        e.preventDefault();
        fan.addEventListener("click", (ev) => { ev.stopPropagation(); ev.preventDefault(); }, { capture: true, once: true });
        choose(Number(card.dataset.idx));
      }
    });
  }

  // Bring the reader to the top of the screen, so the whole table is in view.
  function frame() {
    if (q(".fg-sp-stage")) return; // a book stage is always the whole screen
    const scene = q(".tfx-scene");
    if (!scene) return;
    const top = scene.getBoundingClientRect().top;
    if (Math.abs(top - 48) > 24) scene.scrollIntoView({ behavior: calm() ? "auto" : "smooth", block: "start" });
  }

  return {
    frame,
    deal() { pending.push({ kind: "deal" }); },
    pick(idx, slot) {
      const el = q(`.tfx-arc [data-idx="${idx}"]`);
      pending.push({ kind: "pick", slot, rect: el?.getBoundingClientRect() });
    },
    reset() { pending = []; landing.clear(); act = null; clearTimeout(actTimer); if (film) { film.pause(); film.remove(); film = null; } },
    turn(idx, major) { pending.push({ kind: "turn", idx, major }); },
    reading() { pending.push({ kind: "reading" }); },
    after() {
      const jobs = pending;
      pending = [];
      for (const i of landing) q(`[data-slot="${i}"]`)?.classList.add("tfx-hidden");
      mountFilm();
      paintPose(false); // the redraw wiped the painting; put the reader back mid-gesture
      jobs.forEach(run);
      voice();
      gestures();
    },
  };
}

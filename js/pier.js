import { h } from './ui.js';
import { actionClock, fitPlayfield, saveOnExit } from './leisure.js';

const range = n => Array.from({ length: n }, (_, i) => i);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const ink = '#173f43', cream = '#fff5cb', coral = '#d4563d', gold = '#ffd35e';
const btn = (label, onClick, cls, attrs = {}) =>
  h('button', { type: 'button', class: 'pier-button ' + cls, onClick, ...attrs }, label);

function svg(tag, attrs, ...children) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  node.append(...children.flat(Infinity));
  return node;
}
const group = (...nodes) => svg('g', {}, ...nodes);
const circle = (cx, cy, r, fill, stroke = 'none', width = 1) =>
  svg('circle', { cx, cy, r, fill, stroke, 'stroke-width': width });
const rect = (x, y, width, height, fill, rx = 0) => svg('rect', { x, y, width, height, fill, rx });
const path = (d, fill, stroke = 'none', width = 2) =>
  svg('path', { d, fill, stroke, 'stroke-width': width, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' });
const place = (el, x, y) => el.setAttribute('transform', 'translate(' + x + ' ' + y + ')');
const scene = (title, ...nodes) => svg('svg', { viewBox: '0 0 320 320', class: 'pier-scene', role: 'img', 'aria-label': title }, nodes);
const hintLabel = ['راهنمایی', 'Hint'];
const pauseLabel = ['مکث', 'Pause'];
const resumeLabel = ['ادامه', 'Resume'];

function mount(ctx, id) {
  const message = h('p', { class: 'pier-prompt', role: 'status' });
  const progress = h('p', { class: 'pier-count' });
  const stage = h('div', { class: 'pier-stage' });
  const controls = h('div', { class: 'pier-controls' });
  const readout = h('div', { class: 'pier-readout' }, message, progress);
  const shell = h('section', { class: 'pier-game pier-' + id }, readout, stage, controls);
  ctx.root.replaceChildren(shell);
  return { message, progress, stage, controls };
}

function counter(node, caption, value) {
  node.replaceChildren(h('span', { class: 'sr-only' }, caption + ' '), h('bdi', { dir: 'ltr' }, value));
  node.title = caption;
}

function spark(ctx, node, x = .5, y = .5) {
  const box = node.getBoundingClientRect();
  ctx.burst?.(box.x + x * box.width, box.y + y * box.height, 'spark');
}

// In the harbor each count is the number of undiscovered boats on that line.
// Searching empty water leaves a current pointing toward a remaining boat.
export function harborRound(level, rng, adaptive = true) {
  const n = Math.min(7, 4 + Math.floor(level / 4));
  const cells = range(n * n);
  const fleet = [];
  // Keep cells large enough to tap. Later boards spread the fleet across
  // the map so fewer empty rows give the answer away at the start.
  const count = Math.min(n + (adaptive ? 6 : 3), 2 + Math.ceil(level / 2));
  for (let i = 0; i < count; i++) {
    const pool = adaptive && level >= 18 && i < n ? cells.filter(cell => !fleet.some(other =>
      Math.floor(other / n) === Math.floor(cell / n) || other % n === cell % n)) : cells;
    const chosen = pool[Math.floor(rng() * pool.length)];
    fleet.push(chosen);
    cells.splice(cells.indexOf(chosen), 1);
  }
  return { id: 'harbor', level, n, fleet, searched: [] };
}

export function harborClues(s) {
  const rows = Array(s.n).fill(0), cols = rows.slice();
  const hidden = s.fleet.filter(i => !s.searched.includes(i));
  for (const i of hidden) {
    rows[Math.floor(i / s.n)]++;
    cols[i % s.n]++;
  }
  const possible = i => !s.searched.includes(i) && rows[Math.floor(i / s.n)] > 0 && cols[i % s.n] > 0;
  function current(i) {
    const across = hidden.filter(j => Math.floor(i / s.n) === Math.floor(j / s.n));
    const toward = across.length ? across : hidden.filter(j => i % s.n === j % s.n);
    if (!toward.length) return null;
    const j = toward.sort((a, b) => Math.abs(a - i) - Math.abs(b - i))[0];
    return across.length ? (j < i ? '←' : '→') : (j < i ? '↑' : '↓');
  }
  return { rows, cols, hidden, possible, current };
}

function sail(index) {
  const color = [coral, '#237377', '#8b4f99', '#de8b28'][index % 4];
  return svg('svg', { viewBox: '0 0 50 50', 'aria-hidden': 'true' },
    path('M5 44 Q10 42 16 44 T28 44 T44 44 M13 48 Q25 46 36 48', 'none', '#55afbd', 2),
    path('M24 6 V38', 'none', ink, 2.5),
    path('M21 9 L5 31 H21 Z', cream, ink),
    path('M27 5 Q42 16 43 31 H27 Z', color, ink),
    path('M30 13 Q37 21 37 27', 'none', '#fff8', 2),
    path('M4 35 L46 35 Q42 46 33 46 H17 Q9 46 4 35 Z', '#c26a35', ink),
    path('M11 38 H39', 'none', cream, 2));
}
const waves = () => svg('svg', { viewBox: '0 0 50 50', 'aria-hidden': 'true' },
  circle(32, 11, 2, 'none', '#ffffff99', 1.4),
  circle(38, 14, 1, '#fff8'),
  path('M5 24 Q11 19 16 24 T25 24 T34 24 T44 24 M13 33 Q18 28 23 33 T33 33', 'none', '#145b79', 3),
  path('M7 22 Q11 17 16 22 T25 22 T34 22 T43 22 M13 31 Q18 26 23 31 T33 31', 'none', '#e3fff8', 3));

export function harbor(ctx) {
  const { state, level, rng, t, num, save, sound, win } = ctx;
  const s = state?.id === 'harbor' && state.level === level ? structuredClone(state) : harborRound(level, rng, ctx.adaptive);
  const { stage, controls, message, progress } = mount(ctx, 'harbor');
  const { n } = s;
  let hint, closed = false;
  const board = h('div', { class: 'pier-sea', dir: 'ltr', style: '--pier-size:' + n });
  const show = btn(t(['یک قایق را نشان بده', 'Show one boat']), () => {
    if (closed || hint != null) return;
    hint = harborClues(s).hidden[0];
    ctx.assist?.('hint');
    sound?.('hint');
    draw();
    board.querySelector('[data-hint]')?.focus({ preventScroll: true });
  }, 'pier-hint');
  stage.append(board);
  controls.append(show);

  function draw(focus = false) {
    const { rows, cols, hidden, possible, current } = harborClues(s);
    const last = s.searched.at(-1);
    const done = !hidden.length;
    const found = s.fleet.length - hidden.length;
    message.textContent = t(done ? ['همهٔ قایق‌ها پیدا شدند!', 'You found every boat!']
      : hint != null ? ['خانهٔ زرد را لمس کنید.', 'Tap the golden square.']
      : last == null ? ['زیر عددها به دنبال قایق‌ها بگردید.', 'Look where two numbers meet.']
      : s.fleet.includes(last) ? ['یک قایق پیدا کردید! باز هم بگردید.', 'You found a boat! Keep looking.']
      : current(last) ? ['پیکان را به سمت قایق دنبال کنید.', 'Follow the arrow toward a boat.']
      : ['خانه‌های روشن دیگر خالی‌اند.', 'Pale squares are clear. Try blue water.']);
    counter(progress, t(['قایق‌های پیدا شده', 'Boats found']), num(found) + ' / ' + num(s.fleet.length));
    const number = (count, i, row) => h('span', { class: 'pier-clue', role: 'img', 'data-clear': count === 0,
      'aria-label': t(row ? ['ردیف ', 'Row '] : ['ستون ', 'Column ']) + num(i + 1) + ' · ' + num(count) }, num(count));
    const compass = svg('svg', { viewBox:'0 0 48 48' },
      circle(24,24,16,cream,ink,2), circle(24,24,13,'none','#dab46f',1),
      path('M24 3 L28 20 L45 24 L28 28 L24 45 L20 28 L3 24 L20 20 Z',ink),
      path('M24 3 L29 24 L24 22 L19 24 Z',coral), circle(24,24,3,gold,ink));
    const across = rows.map((v,i) => number(v,i,true));
    const down = cols.map((v,i) => number(v,i,false));
    const cells = [h('span', { 'aria-hidden': 'true' }, compass), down];
    let first = true;
    for (let i = 0; i < n * n; i++) {
      const y = Math.floor(i / n), x = i % n;
      if (!x) cells.push(across[y]);
      const active = possible(i);
      const searched = s.searched.includes(i);
      const boat = searched && s.fleet.includes(i);
      const direction = searched && !boat && current(i);
      const coords = t(['ردیف ', 'Row ']) + num(y + 1) + t(['، ستون ', ', column ']) + num(x + 1);
      const counts = t(['، قایق‌های این ردیف ', ', boats in row ']) + num(rows[y]) +
        t(['، در ستون ', ', in column ']) + num(cols[x]);
      const label = boat ? t(['قایق', 'Boat']) : active ? t(['جستجو', 'Search']) + counts : direction || t(['خالی', 'Clear']);
      const cell = btn(boat ? sail(i) : direction || (active ? waves() : '·'), (event) => {
        if (closed || !board.contains(cell)) return;
        s.searched.push(i);
        hint = null;
        const hit = s.fleet.includes(i);
        if (hit) spark(ctx, cell);
        sound?.(hit ? 'good' : 'pour');
        save(structuredClone(s));
        draw(event.detail === 0);
      }, 'pier-water' + (first && active ? ' pier-first' : ''), {
        'data-cell': i, 'aria-label': coords + '. ' + label, disabled: !active,
        'data-hint': i === hint, 'data-boat': boat, 'data-last': i === last, 'data-current': !!direction,
      });
      if (active) {
        first = false;
        const highlight = visible => {
          for (const clue of [across[y], down[x]]) clue.classList.toggle('pier-lit', visible);
        };
        cell.onfocus = () => highlight(true);
        cell.onblur = () => highlight(false);
        cell.onpointerenter = event => { if (event.pointerType === 'mouse') highlight(true); };
        cell.onpointerleave = () => highlight(document.activeElement === cell);
        cell.onkeydown = event => {
          const dir = { ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0] }[event.key];
          if (!dir || event.ctrlKey || event.altKey || event.metaKey) return;
          event.preventDefault();
          for (let a=x+dir[0],b=y+dir[1]; a>=0&&a<n&&b>=0&&b<n; a+=dir[0],b+=dir[1]) {
            if (possible(b*n+a)) {
              board.querySelector('[data-cell="' + (b*n+a) + '"]').focus();
              break;
            }
          }
        };
      }
      cells.push(cell);
    }
    board.replaceChildren(...cells.flat());
    show.disabled = done;
    if (focus) board.querySelector('button:enabled')?.focus({ preventScroll: true });
    if (done) win();
  }
  draw();
  return () => { closed = true; };
}

// Predict continuous contact between a rolling ball and the four rails or
// a round bumper. The same path is used for hints, previews and playback.
const ballRadius = 9;
const bounds = { left: 22, right: 298, top: 36, bottom: 298 };
const degree = Math.PI / 180;
export function footballPath(s, angle = s.angle) {
  let { x, y } = s.start;
  let dx = Math.sin(angle * degree), dy = -Math.cos(angle * degree);
  const segments = [];
  let remaining = 840, distance = 0;
  for (let hits = 0; hits <= 6 && remaining > 0; hits++) {
    const tx = dx > 0 ? (bounds.right - x) / dx : dx < 0 ? (bounds.left - x) / dx : Infinity;
    const ty = dy > 0 ? (bounds.bottom - y) / dy : dy < 0 ? (bounds.top - y) / dy : Infinity;
    let length = Math.min(tx, ty, remaining);
    let obstacle;
    for (const bumper of s.bumpers) {
      const bx = bumper.x - x, by = bumper.y - y;
      const parallel = bx * dx + by * dy;
      const across = bx * dy - by * dx;
      const discriminant = (bumper.r + ballRadius) ** 2 - across ** 2;
      if (discriminant <= 0) continue;
      const contact = parallel - Math.sqrt(discriminant);
      if (contact > .0001 && contact < length) {
        length = contact;
        obstacle = bumper;
      }
    }
    const end = { x: x + dx * length, y: y + dy * length };
    const goal = !obstacle && dy < 0 && length === ty && Math.abs(end.x - s.goal.x) <= s.goal.width / 2 - ballRadius;
    distance += length;
    segments.push({ x, y, end, length, distance, goal });
    if (goal || length === remaining) break;
    if (obstacle) {
      const nx = (end.x - obstacle.x) / (obstacle.r + ballRadius);
      const ny = (end.y - obstacle.y) / (obstacle.r + ballRadius);
      const impulse = 2 * (dx * nx + dy * ny);
      dx -= impulse * nx;
      dy -= impulse * ny;
    } else {
      if (length === tx) dx = -dx;
      if (length === ty) dy = -dy;
    }
    remaining = (remaining - length) * .88;
    x = end.x;
    y = end.y;
  }
  return { segments, distance, goal: segments.at(-1).goal };
}

export function footballHint(s) {
  let best = null;
  for (let angle = -72; angle <= 72; angle++) {
    const path = footballPath(s, angle);
    if (!path.goal) continue;
    const score = path.segments.length * 40 + Math.abs(path.segments.at(-1).end.x - s.goal.x) + Math.abs(angle) * .12;
    if (!best || score < best.score) best = { angle, score };
  }
  return best?.angle;
}

export function footballRound(level, rng, adaptive = true) {
  const count = Math.min(adaptive ? 7 : 6, 1 + Math.floor(level / 2));
  const start = { x: 125 + Math.round(rng() * 70), y: 268 };
  const width = adaptive && level > 12 ? Math.max(52, 78 - level) : Math.max(66, 104 - level * 3);
  const goal = { x: 104 + Math.round(rng() * 112), width };
  const s = { id: 'football', level, start, goal, bumpers: [], angle: 0, shots: 0, traveled: null };
  const block = { x: (start.x + goal.x) / 2, y: 152, r: 21 };
  // Later boards block the direct run. Keep only layouts with a confirmed
  // solution on the one-degree keyboard slider.
  if (level === 1) block.x += goal.x > 160 ? -61 : 61;
  s.bumpers.push(block);
  for (let i = 0; i < 120 && s.bumpers.length < count; i++) {
    const spot = { x: 46 + Math.floor(rng() * 228), y: 79 + Math.floor(rng() * 148), r: 14 + Math.floor(rng() * 8) };
    if (Math.hypot(spot.x - start.x, spot.y - start.y) < 60 ||
        s.bumpers.some(b => Math.hypot(b.x - spot.x, b.y - spot.y) < b.r + spot.r + 25)) continue;
    s.bumpers.push(spot);
    if (footballHint(s) == null) s.bumpers.pop();
  }
  // Opening the round leaves the player an aiming decision.
  if (footballPath(s).goal) {
    s.angle = [-13, 13, -22, 22, -34, 34].find(a => !footballPath(s, a).goal) ?? 0;
  }
  return s;
}

function pitch(s, title) {
  const { width, x } = s.goal;
  const left = x - width / 2, right = x + width / 2;
  const field = scene(title,
    rect(0, 0, 320, 320, '#195349', 18),
    rect(12, 25, 296, 283, '#278361', 6),
    range(4).map(i => rect(13 + i * 74, 27, 36, 279, '#32926c')),
    range(18).map(i => rect(14, 28 + i * 15, 292, 1, '#ffffff0e')),
    range(2).map(i => range(14).map(j => rect(i ? 310 : 4, 36 + j * 19, 6, 10, j % 3 ? '#387965' : '#dfa83e', 3))),
    path('M13 165 H307 M206 165 A46 46 0 1 1 114 165 A46 46 0 1 1 206 165 M13 27 H307 V307 H13 Z', 'none', '#c1ebbb', 1.7),
    path('M14 45 Q30 43 31 28 M289 28 Q291 44 306 45 M14 288 Q29 290 31 306 M289 306 Q291 290 306 288', 'none', '#c1ebbb', 1.8),
    path('M88 306 V271 H232 V306 M121 306 V288 H199 V306', 'none', '#b4e7b5', 1.8),
    circle(160,165,4,'#d8ffcb'),
    rect(left, 7, width, 20, '#153a40'),
    path('M' + (left - 21) + ' 28 V72 H' + (right + 21) + ' V28', 'none', '#d4f2ca', 1.7),
    range(7).map(i => rect(left + width * (i + 1) / 8, 8, 1.5, 18, '#7bb8aa')),
    [13,20].map(y=>rect(left, y, width, 1.3, '#7bb8aa')),
    [left, right].map((at,i) => path('M'+(at+(i ? 10 : -10))+' 7 v14 l'+(i ? 12 : -12)+' -7Z',gold,ink,1)),
    path('M' + left + ' 29 V7 H' + right + ' V29', 'none', '#fff6de', 5),
    [left, right].map(at => circle(at, 28, 5, gold, ink, 1.5)),
    s.bumpers.map(({ x, y, r }) => group(circle(x, y + 3, r + 1, '#14463588'), circle(x, y, r, coral, '#70302a', 2),
      circle(x, y, r - 2, 'none', '#a0392d', 2), circle(x, y, r - 5, 'none', cream, 2),
      circle(x, y, 5, '#8a391f'), circle(x, y-1, 4, '#ea8d53'),
      circle(x-r*.36, y-r*.42, 2, '#ffdfa1'))));
  return field;
}

function footballSprite() {
  const pattern = group(circle(0, 0, 10.5, '#fff9e6', ink, 1.3),
    path('M0 -4 L4 -1 L2 4 H-2 L-4 -1 Z', ink),
    range(5).map(i => svg('path', { d: 'M-3 -9 L0 -6 L3 -9 Z M0 -7 V-3', fill: ink, stroke: ink,
      transform: 'rotate(' + (72 * i) + ')' })));
  // The painted edge and its collision radius coincide, even on a graze.
  const face = svg('g', { transform: 'scale(' + ballRadius / 11.15 + ')' }, pattern);
  return { pattern, ball: group(circle(0, 2, ballRadius, '#12332f66'), face) };
}

export function football(ctx) {
  const { state, t, num, level, rng, sound, save, win } = ctx;
  const s = state?.id === 'football' && state.level === level ? structuredClone(state) : footballRound(level, rng, ctx.adaptive);
  const { stage, message, progress, controls } = mount(ctx, 'football');
  const field = pitch(s, t(['زمین فوتبال و دروازهٔ بالا', 'Pitch with the goal at the top']));
  const trace = svg('polyline', { fill: 'none', stroke: '#fff4a4', 'stroke-width': 3.1, 'stroke-linecap': 'round', 'stroke-dasharray': '3 7' });
  const { ball, pattern } = footballSprite();
  const contact = circle(0, 0, ballRadius, '#fff5', cream, 2);
  field.append(trace, contact, ball);
  stage.append(field);
  let path = footballPath(s), running = false, completed = false, previousSegment = 0;
  const persist = () => save(structuredClone(s));
  const shot = btn('', kick, 'pier-main pier-first');
  const help = btn(t(hintLabel), () => {
    if (completed || running || s.hint) return;
    ctx.assist?.('hint');
    s.angle = footballHint(s);
    s.hint = true;
    sound?.('hint');
    persist();
    draw();
  }, 'pier-hint');
  const angle = h('input', { type: 'range', min: -72, max: 72, step: 1, dir: 'ltr',
    'aria-label': t(['زاویه', 'Angle']), onInput: () => aim(Number(angle.value)), onChange: persist });
  const degrees = h('output', { dir: 'ltr' });
  // At higher levels a shot can require one exact degree. A thumb drag
  // along the narrowest phone slider cannot reliably reach every angle.
  const minus = btn('−', () => nudge(-1), 'pier-minus', { 'aria-label': t(['یک درجه به چپ','One degree left']) });
  const plus = btn('+', () => nudge(1), 'pier-plus', { 'aria-label': t(['یک درجه به راست','One degree right']) });
  const adjust = h('div', { class: 'pier-range', dir: 'ltr' }, minus, angle, degrees, plus);
  const penalty = h('div', { class: 'pier-actions' }, shot, help);
  controls.append(adjust, penalty);
  const flight = actionClock((dt) => {
    // Integrate the slowing ball over the interval, independent of frame rate.
    s.traveled += (408 * path.distance / 152 - s.traveled) * -Math.expm1(-152 * dt / path.distance);
    const segment = position();
    if (s.traveled >= path.distance) {
      running = false;
      s.traveled = null;
      if (path.goal) {
        completed = true;
        place(ball, path.segments.at(-1).end.x, 19);
        spark(ctx, field, s.goal.x / 320, .07);
        message.textContent = t(['گل!', 'Goal!']);
        win();
      } else {
        s.missed = true;
        ctx.assist?.('retry');
        sound?.('wall');
        persist();
        draw();
      }
      return false;
    }
    if (segment !== previousSegment) {
      previousSegment = segment;
      sound?.('wall');
    }
    return true;
  });

  function position() {
    const travel = s.traveled || 0;
    const index = path.segments.findIndex(seg => seg.distance >= travel);
    const segment = path.segments[index < 0 ? path.segments.length - 1 : index];
    const portion = segment.length > 0 ? clamp(1 - (segment.distance - travel) / segment.length, 0, 1) : 1;
    place(ball, segment.x + (segment.end.x - segment.x) * portion, segment.y + (segment.end.y - segment.y) * portion);
    pattern.setAttribute('transform', 'rotate(' + travel * 1.9 + ')');
    return index;
  }

  function aim(next) {
    s.angle = clamp(Math.round(next), -72, 72);
    s.missed = s.hint = false;
    draw();
  }
  function nudge(step) {
    if (s.traveled != null || completed) return;
    aim(s.angle + step);
    persist();
  }
  function aimAt(event) {
    if (s.traveled != null || completed) return;
    const box = field.getBoundingClientRect();
    const x = 320 * (event.clientX - box.left) / box.width;
    const y = 320 * (event.clientY - box.top) / box.height;
    aim(Math.atan2(x - s.start.x, Math.max(1, s.start.y - y)) / degree);
  }
  field.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || s.traveled != null || completed) return;
    field.setPointerCapture(event.pointerId);
    aimAt(event);
  });
  field.addEventListener('pointermove', event => {
    if (field.hasPointerCapture(event.pointerId)) aimAt(event);
  });
  field.addEventListener('pointerup', event => {
    if (field.hasPointerCapture(event.pointerId) && !completed && s.traveled == null) {
      aimAt(event);
      persist();
    }
  });

  function kick() {
    if (completed) return;
    running = !running;
    if (running) {
      if (s.traveled == null) {
        s.traveled = 0;
        s.shots++;
        previousSegment = 0;
        sound?.('launch');
      }
      flight.start();
    } else flight.stop();
    persist();
    draw();
  }

  function draw() {
    const moving = s.traveled != null;
    progress.textContent = t(['ضربه‌ها', 'Kicks']) + ' · ' + num(s.shots);
    message.textContent = t(running ? ['توپ در حرکت است…', 'Ball in play…'] : moving ? ['بازی متوقف شده است.', 'Paused. Resume when ready.']
      : s.hint ? ['مسیر تا دروازه آماده است. ضربه بزنید.', 'The path is lined up. Take your kick.']
      : s.missed ? ['زاویه را تغییر دهید یا راهنمایی بگیرید.', 'Try a new angle or use a hint.']
      : ['با لمس یا کشیدن به سمت دروازه نشانه بگیرید.', 'Tap or drag to aim at the goal.']);
    shot.textContent = t(running ? pauseLabel : moving ? resumeLabel : ['ضربه', 'Kick']);
    minus.disabled = moving || s.angle <= -72;
    plus.disabled = moving || s.angle >= 72;
    angle.disabled = help.disabled = moving;
    angle.value = s.angle;
    degrees.value = num(s.angle) + '°';
    path = footballPath(s);
    // A short exit line makes the first bank readable. Hints show the whole shot.
    const [first, second] = path.segments;
    const points = [s.start, first.end];
    place(contact, first.end.x, first.end.y);
    contact.setAttribute('visibility', moving ? 'hidden' : 'visible');
    if (s.hint) points.push(...path.segments.slice(1).map(seg => seg.end));
    else if (second) {
      const portion = Math.min(1, 58 / second.length);
      points.push({x:second.x+(second.end.x-second.x)*portion, y:second.y+(second.end.y-second.y)*portion});
    }
    trace.setAttribute('points', points.map(p => p.x + ',' + p.y).join(' '));
    trace.setAttribute('visibility', moving ? 'hidden' : 'visible');
    previousSegment = position();
  }
  draw();
  const unwatch = saveOnExit(ctx.root, () => { if (running && !completed) persist(); });
  return () => { unwatch(); completed = true; flight.stop(); };
}

export function spotRound(level, rng, adaptive = true) {
  const radius = Math.max(adaptive ? 41 : 44, 67 - level);
  return { id: 'bullseye', level, radius, score: 0, goal: Math.min(adaptive ? 25 : 22, 6 + 2 * Math.floor(level / 2)), turns: 0,
    phase: -Math.PI / 2, direction: rng() < .5 ? 1 : -1, pace: Math.min(2.3, 1.15 + level * .07),
    lift: Math.min(54, (level - 1) * 6), mode: 'ready', manual: false };
}

// Both waves pass through the same center. Every half cycle therefore
// includes a perfect mark, including at the highest difficulty.
export function spotPosition(s) {
  const x = s.direction * 86 * Math.sin(s.phase);
  const y = s.lift * Math.sin(2 * s.phase);
  const fraction = Math.hypot(x, y) / s.radius;
  const points = fraction <= .34 ? 5 : fraction <= .67 ? 3 : fraction <= 1 ? 1 : 0;
  return { x: 160 + x, y: 151 + y, points };
}

export function markSpot(s) {
  s.last = spotPosition(s).points;
  s.score += s.last;
  s.turns++;
  s.mode = 'marked';
  return s.score >= s.goal;
}

function spotScene(t, num) {
  const defs = svg('defs', {});
  for (const [name, a, b] of [['ivory','#fffbe8','#f3db9b'],['ruby','#f27f4c','#ae3232'],['gold','#ffe996','#ed9a21']]) {
    defs.append(svg('radialGradient', { id:'pier-'+name, cx:'.34', cy:'.2', r:'.87' },
      svg('stop', { offset:0, 'stop-color':a }), svg('stop', { offset:1, 'stop-color':b })));
  }
  return scene(t(['حلقه‌های متحرک و نقطهٔ ثابت', 'Moving rings and fixed dot']), defs,
    rect(65, 16, 190, 34, '#08253bee', 17),
    [cream,coral,gold].map((fill,i) => group(circle(88+61*i,33,10,fill,'#fff9de',1.2),
      svg('text',{x:104+61*i,y:39,'font-size':18,'font-weight':700,fill:'white',direction:'ltr'},'+'+num(1+2*i)))));
}

export function bullseye(ctx) {
  const { state, t, num, level, rng, sound, save, win } = ctx;
  const s = state?.id === 'bullseye' && state.level === level ? structuredClone(state) : spotRound(level, rng, ctx.adaptive);
  if (!state) s.manual = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (s.mode === 'moving' && !s.manual) s.mode = 'paused';
  const { stage, message, progress, controls } = mount(ctx, 'bullseye');
  const field = spotScene(t, num);
  const rings = group(circle(1, 3, s.radius+2, '#03132999'),
    circle(0,0,s.radius,'url(#pier-ivory)','#5a2418',2),
    circle(0,0,s.radius*.94,'none','#b17939',1),
    circle(0,0,s.radius*.67,'url(#pier-ruby)','#873920'),
    circle(0,0,s.radius*.55,'none','#ffc184',1),
    circle(0,0,s.radius*.34,'url(#pier-gold)','#993d1a'),
    circle(0,0,s.radius*.26,'none','#fff4b7',1),
    range(16).map(i=>svg('path', { d:'M0 -3 L2 0 L0 3 L-2 0 Z', fill:'#a6552a',
      transform:'rotate('+i*22.5+') translate(0 '+s.radius*.82+')' })));
  const meter = rect(29,4,0,gold,9);
  const gauge = group(rect(25,0,270,26,'#08253bee',13),
    range(13).map(i=>circle(40+i*20,13,2,'#558e8e')),meter);
  const cursor = group(circle(160,151,12,'none','#173f43aa',2),circle(160,151,8,ink,'#fff',3),circle(158,149,2,'#fff'));
  const track = group(path('M160 63 V83 M160 218 V238 M71 151 H92 M228 151 H249','none','#ffdf97',2),
    rings, cursor);
  field.append(track, gauge);
  // The scoring legend belongs to the artwork, not the tap action's name.
  field.setAttribute('aria-description', t(['امتیاز حلقه‌ها از بیرون به داخل', 'Points from outer ring to center']) +
    ' ' + [1,3,5].map(num).join(', '));
  const pad = btn('', toggle, 'pier-pad');
  stage.append(field, pad);
  let finished = false;
  const primary = btn('', toggle, 'pier-main pier-first');
  const pause = btn('', freeze, 'pier-pause');
  const assist = btn(t(['حرکت گام‌به‌گام', 'Step mode']), manual, 'pier-step');
  controls.append(h('div', { class: 'pier-actions' }, primary, pause), assist);
  const unfit = fitPlayfield(ctx.root,field,ratio=>{
    const height = 320 * ratio;
    field.setAttribute('viewBox','0 0 320 '+height);
    place(gauge,0,height-42);
    // In portrait, turn the entire path including the fixed dot. Uniform
    // scaling preserves ring boundaries, timing and saved scoring geometry.
    const tall = height > 405;
    const scale = tall ? Math.min((height-115)/(2*(86+s.radius)),148/(s.lift+s.radius),1.8) : 1;
    track.setAttribute('transform','translate(160 '+(height/2)+') rotate('+(tall?90:0)+') scale('+scale+') translate(-160 -151)');
  });
  const clock = actionClock(dt => {
    s.phase = (s.phase + dt * s.pace) % (2 * Math.PI);
    paint();
    return true;
  });
  function persist() { save(structuredClone(s)); }

  function paint() {
    const { x, y, points } = spotPosition(s);
    place(rings, x, y);
    if (s.mode === 'moving' && primary.dataset.points !== String(points)) {
      primary.textContent = t(['ثبت', 'Mark']) + (points ? ' +' + num(points) : '');
      primary.dataset.points = points;
      pad.setAttribute('aria-label', primary.textContent);
    }
  }
  function draw() {
    const moving = s.mode === 'moving';
    const marked = s.mode === 'marked';
    const paused = s.mode === 'paused';
    const last = marked ? num(s.last) + ' · ' : '';
    counter(progress, t(['امتیاز', 'Score']), num(s.score) + ' / ' + num(s.goal));
    meter.setAttribute('width', Math.min(262, 262 * s.score / s.goal));
    message.textContent = last + t(finished ? ['به هدف رسیدید!', 'Target reached!']
      : marked && s.last ? ['امتیاز گرفتید. دوباره بازی کنید.', 'Points earned. Go again.']
      : marked ? ['این بار نزدیک‌تر به مرکز امتحان کنید.', 'Try again nearer the center.']
      : paused ? ['بازی متوقف شده است.', 'Paused. Resume when ready.']
      : s.manual && !moving ? ['شروع و سپس «یک گام» را بزنید.', 'Press Start, then Step.']
      : s.manual ? ['با «یک گام» به نقطه نزدیک شوید.', 'Step until the dot is on gold.']
      : ['وقتی نقطه در مرکز است ثبت کنید.', 'Mark when the dot is in the center.']);
    pad.disabled = primary.disabled = pause.disabled = assist.disabled = finished;
    if (!moving) {
      primary.textContent = t(marked ? ['دوباره', 'Go again'] : paused ? resumeLabel : ['شروع', 'Start']);
      pad.setAttribute('aria-label', primary.textContent);
      delete primary.dataset.points;
    }
    pause.hidden = !moving;
    pause.textContent = t(s.manual ? ['یک گام', 'Step'] : pauseLabel);
    assist.setAttribute('aria-pressed', String(s.manual));
    paint();
  }
  function toggle() {
    if (finished) return;
    if (s.mode === 'moving') {
      clock.stop();
      finished = markSpot(s);
      if (s.last) spark(ctx, field);
      else ctx.assist?.('miss');
      sound?.(s.last ? 'good' : 'tap');
    } else {
      if (s.mode === 'marked') {
        s.phase = -Math.PI / 2;
        s.direction *= -1;
      }
      s.mode = 'moving';
      if (!s.manual) clock.start();
      sound?.('tap');
    }
    persist();
    draw();
    if (finished) win();
  }
  function freeze() {
    if (s.manual) s.phase = (s.phase + Math.PI / 12) % (2 * Math.PI);
    else {
      s.mode = 'paused';
      clock.stop();
      primary.focus();
    }
    sound?.('tap');
    persist();
    draw();
  }
  function manual() {
    s.manual = !s.manual;
    if (s.mode === 'moving') {
      if (s.manual) clock.stop();
      else clock.start();
    }
    sound?.('tap');
    persist();
    draw();
  }
  draw();
  const unwatch = saveOnExit(ctx.root, () => { if (!s.manual && s.mode === 'moving') persist(); });
  return () => { unwatch(); unfit(); clock.stop(); finished = true; };
}

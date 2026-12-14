import { h } from './ui.js';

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
  const shell = h('section', { class: 'pier-game pier-' + id }, message, progress, stage, controls);
  ctx.root.replaceChildren(shell);
  return { message, progress, stage, controls };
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
    path('M24 6 V38', 'none', ink, 2.5),
    path('M21 9 L5 31 H21 Z', cream, ink),
    path('M27 5 Q42 16 43 31 H27 Z', color, ink),
    path('M4 35 L46 35 Q42 46 33 46 H17 Q9 46 4 35 Z', '#c26a35', ink),
    path('M11 38 H39', 'none', cream, 2));
}
const waves = () => svg('svg', { viewBox: '0 0 50 50', 'aria-hidden': 'true' },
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
    progress.textContent = t(['قایق‌های پیدا شده', 'Boats found']) + ' · ' + num(found) + ' / ' + num(s.fleet.length);
    const number = (count, i, row) => h('span', { class: 'pier-clue', role: 'img', 'data-clear': count === 0,
      'aria-label': t(row ? ['ردیف ', 'Row '] : ['ستون ', 'Column ']) + num(i + 1) + ' · ' + num(count) }, num(count));
    const cells = [h('span', { 'aria-hidden': 'true' }, sail(1)), cols.map((v, i) => number(v, i, false))];
    let first = true;
    for (let i = 0; i < n * n; i++) {
      const y = Math.floor(i / n), x = i % n;
      if (!x) cells.push(number(rows[y], y, true));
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
      if (active) first = false;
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

// Suspend time while the instructions cover a game or the tab is hidden.
function motion(advance) {
  let last, frame;
  function tick(time) {
    if (document.hidden || document.querySelector('dialog[open]')) last = null;
    else {
      const dt = Math.min(.05, (time - (last ?? time)) / 1000);
      last = time;
      if (!advance(dt)) return;
    }
    frame = requestAnimationFrame(tick);
  }
  return {
    start() {
      cancelAnimationFrame(frame);
      last = null;
      frame = requestAnimationFrame(tick);
    },
    stop() { cancelAnimationFrame(frame); },
  };
}

function pitch(s, title) {
  const { width, x } = s.goal;
  const left = x - width / 2, right = x + width / 2;
  const field = scene(title,
    rect(0, 0, 320, 320, '#195349', 18),
    rect(12, 25, 296, 283, '#278361', 6),
    range(4).map(i => rect(13 + i * 74, 27, 36, 279, '#32926c')),
    path('M13 165 H307 M206 165 A46 46 0 1 1 114 165 A46 46 0 1 1 206 165 M13 27 H307 V307 H13 Z', 'none', '#c1ebbb', 1.7),
    rect(left, 7, width, 20, '#153a40'),
    path('M' + (left - 21) + ' 28 V72 H' + (right + 21) + ' V28', 'none', '#d4f2ca', 1.7),
    range(7).map(i => rect(left + width * (i + 1) / 8, 8, 1.5, 18, '#7bb8aa')),
    rect(left, 15, width, 1.3, '#7bb8aa'),
    path('M' + left + ' 29 V7 H' + right + ' V29', 'none', '#fff6de', 5),
    [left, right].map(at => circle(at, 28, 5, gold, ink, 1.5)),
    s.bumpers.map(({ x, y, r }) => group(circle(x, y + 3, r + 1, '#14463588'), circle(x, y, r, coral, '#70302a', 2),
      circle(x, y, r - 5, 'none', cream, 2), circle(x, y, 4, '#8a391f'))));
  return field;
}

function footballSprite() {
  const pattern = group(circle(0, 0, 10.5, '#fff9e6', ink, 1.3),
    path('M0 -4 L4 -1 L2 4 H-2 L-4 -1 Z', ink),
    range(5).map(i => svg('path', { d: 'M-3 -9 L0 -6 L3 -9 Z M0 -7 V-3', fill: ink, stroke: ink,
      transform: 'rotate(' + (72 * i) + ')' })));
  return { pattern, ball: group(circle(0, 2.5, 11, '#12332f66'), pattern) };
}

export function football(ctx) {
  const { state, t, num, level, rng, sound, save, win } = ctx;
  const s = state?.id === 'football' && state.level === level ? structuredClone(state) : footballRound(level, rng, ctx.adaptive);
  const { stage, message, progress, controls } = mount(ctx, 'football');
  const field = pitch(s, t(['زمین فوتبال و دروازهٔ بالا', 'Pitch with the goal at the top']));
  const trace = svg('polyline', { fill: 'none', stroke: '#fff4a4', 'stroke-width': 3.1, 'stroke-linecap': 'round', 'stroke-dasharray': '3 7' });
  const { ball, pattern } = footballSprite();
  field.append(trace, ball);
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
  const adjust = h('label', { class: 'pier-range' }, t(['زاویه', 'Angle']), angle, degrees);
  const penalty = h('div', { class: 'pier-actions' }, shot, help);
  controls.append(adjust, penalty);
  const flight = motion((dt) => {
    s.traveled += dt * (408 - 152 * s.traveled / path.distance);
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
  function aimAt(event) {
    if (s.traveled != null || completed) return;
    const box = field.getBoundingClientRect();
    const x = 320 * (event.clientX - box.left) / box.width;
    const y = 320 * (event.clientY - box.top) / box.height;
    aim(Math.atan2(x - s.start.x, Math.max(1, s.start.y - y)) / degree);
  }
  field.addEventListener('pointerdown', event => {
    field.setPointerCapture(event.pointerId);
    aimAt(event);
  });
  field.addEventListener('pointermove', event => {
    if (field.hasPointerCapture(event.pointerId)) aimAt(event);
  });
  field.addEventListener('pointerup', () => { if (!completed && s.traveled == null) persist(); });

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
      : ['توپ را به دروازهٔ بالا برسانید.', 'Aim for the goal at the top.']);
    shot.textContent = t(running ? pauseLabel : moving ? resumeLabel : ['ضربه', 'Kick']);
    angle.disabled = help.disabled = moving;
    angle.value = s.angle;
    degrees.value = num(s.angle) + '°';
    path = footballPath(s);
    const points = [s.start, ...(s.hint ? path.segments : path.segments.slice(0, 1)).map(seg => seg.end)];
    trace.setAttribute('points', points.map(p => p.x + ',' + p.y).join(' '));
    trace.setAttribute('visibility', moving ? 'hidden' : 'visible');
    previousSegment = position();
  }
  draw();
  return () => { completed = true; flight.stop(); };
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

function spotScene(t) {
  const field = scene(t(['حلقه‌های متحرک و نقطهٔ ثابت', 'Moving rings and fixed dot']),
    rect(0, 0, 320, 320, '#16484f', 20),
    rect(7, 7, 306, 306, '#25636b', 16),
    range(9).map(i => path('M9 ' + (33 + i * 31) + ' q19 -9 38 0 t38 0 t38 0 t38 0 t38 0 t38 0 t38 0 t38 0', 'none', '#377780', 2)),
    range(4).map(i => circle(i % 2 ? 298 : 22, i < 2 ? 22 : 298, 5.3, '#efbb59', '#123f45', 2)),
    rect(25, 264, 270, 26, '#123e44', 13));
  return field;
}

export function bullseye(ctx) {
  const { state, t, num, level, rng, sound, save, win } = ctx;
  const s = state?.id === 'bullseye' && state.level === level ? structuredClone(state) : spotRound(level, rng, ctx.adaptive);
  if (!state) s.manual = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (s.mode === 'moving' && !s.manual) s.mode = 'paused';
  const { stage, message, progress, controls } = mount(ctx, 'bullseye');
  const field = spotScene(t);
  const rings = group(circle(1, 5, s.radius + 2, '#10333666'), circle(0, 0, s.radius, cream, '#102f39', 3),
    circle(0, 0, s.radius * .67, coral, '#873920'), circle(0, 0, s.radius * .34, gold, '#993d1a'),
    range(8).map(i => circle(Math.cos(i * Math.PI / 4) * s.radius * .83, Math.sin(i * Math.PI / 4) * s.radius * .83, 2, '#cf8051')));
  const meter = rect(29, 268, 0, gold, 9);
  field.append(rings, circle(160, 151, 8, ink, '#fff', 3), circle(158, 149, 2, '#fff'), meter);
  stage.append(field);
  let finished = false;
  const primary = btn('', toggle, 'pier-main pier-first');
  const pause = btn('', freeze, 'pier-pause');
  const assist = btn(t(['حرکت گام‌به‌گام', 'Step mode']), manual, 'pier-step');
  controls.append(h('div', { class: 'pier-actions' }, primary, pause), assist);
  const clock = motion(dt => {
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
    }
  }
  function draw() {
    const moving = s.mode === 'moving';
    const marked = s.mode === 'marked';
    const paused = s.mode === 'paused';
    const last = marked ? num(s.last) + ' · ' : '';
    progress.textContent = t(['امتیاز', 'Score']) + ' · ' + num(s.score) + ' / ' + num(s.goal);
    meter.setAttribute('width', Math.min(262, 262 * s.score / s.goal));
    message.textContent = last + t(finished ? ['به هدف رسیدید!', 'Target reached!']
      : marked && s.last ? ['امتیاز گرفتید. دوباره بازی کنید.', 'Points earned. Go again.']
      : marked ? ['این بار نزدیک‌تر به مرکز امتحان کنید.', 'Try again nearer the center.']
      : paused ? ['بازی متوقف شده است.', 'Paused. Resume when ready.']
      : s.manual && !moving ? ['شروع کنید و با «یک گام» حلقه‌ها را حرکت دهید.', 'Press Start, then use Step to move the rings.']
      : s.manual ? ['با «یک گام» حلقه‌ها را نزدیک نقطه ببرید.', 'Use Step to move the rings onto the dot.']
      : ['وقتی نقطه در مرکز است ثبت کنید.', 'Mark when the dot is in the center.']);
    primary.disabled = pause.disabled = assist.disabled = finished;
    if (!moving) {
      primary.textContent = t(marked ? ['دوباره', 'Go again'] : paused ? resumeLabel : ['شروع', 'Start']);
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
      if (s.last) spark(ctx, field, .5, 151 / 320);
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
  return () => { clock.stop(); finished = true; };
}

import { h } from './ui.js';

const range = n => Array.from({ length: n }, (_, i) => i);
const pick = (items, rng) => items[Math.floor(rng() * items.length)];
const shuffle = (items, rng) => {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
};
const restored = (ctx, game) => ctx.state?.kind === game && ctx.state.level === ctx.level;
const control = (label, fn, cls, tip = false, props = {}) =>
  h('button', { type: 'button', class: cls + (tip ? ' leisure-tip' : ''), onClick: fn, ...props }, label);
const status = text => h('p', { class: 'leisure-status', role: 'status' }, text);
const shell = (root, kind, ...parts) =>
  root.replaceChildren(h('div', { class: 'leisure', 'data-game': kind }, parts));
const svg = (tag, attrs, ...nodes) => {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  node.append(...nodes);
  return node;
};
const motion = () => !matchMedia('(prefers-reduced-motion: reduce)').matches;

// Action games share a clock. Park it behind a modal instead of polling
// every frame. The first frame back never includes time spent away.
export function actionClock(advance) {
  let frame, last, active = false;
  const blocked = () => document.hidden || document.querySelector('dialog[open]');
  const dialogs = new MutationObserver(sync);
  function sync() {
    if (!active) return;
    last = null;
    if (blocked()) {
      cancelAnimationFrame(frame);
      frame = null;
      // Also wake up if the dialog is removed without a close event.
      dialogs.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['open'] });
    } else {
      dialogs.disconnect();
      if (frame == null) frame = requestAnimationFrame(tick);
    }
  }
  function tick(now) {
    frame = null;
    if (!active) return;
    if (blocked()) return sync();
    const dt = Math.min(.05, Math.max(0, now - (last ?? now)) / 1000);
    last = now;
    if (advance(dt) === false) stop();
    else if (active) frame = requestAnimationFrame(tick);
  }
  function start() {
    if (active) return;
    active = true;
    document.addEventListener('visibilitychange', sync);
    sync();
  }
  function stop() {
    if (!active) return;
    active = false;
    document.removeEventListener('visibilitychange', sync);
    dialogs.disconnect();
    cancelAnimationFrame(frame);
    frame = null;
  }
  return { start, stop };
}

// Painted enamel in the four corners leaves the numeral completely clear.
function inlay() {
  return svg('svg', { viewBox: '0 0 100 100', 'aria-hidden': true, class: 'leisure-inlay' },
    ...range(4).map(i => svg('g', { transform: 'rotate(' + 90 * i + ' 50 50)' },
      svg('path', { d: 'M9 32V17Q9 9 17 9H47M13 25Q22 18 25 13', fill: 'none', stroke: '#b1773c' }),
      svg('path', { d: 'M13 13Q22 11 20 20Q11 22 13 13M14 20Q20 26 13 30M20 14Q26 20 30 13',
        fill: '#28847b' }), svg('circle', { cx: 24, cy: 24, r: 2, fill: '#be593e' }))));
}

// Pour from the raised lip into the receiving glass. These elements belong
// to the current board and disappear immediately when the next move starts.
function transfer(root, from, to, amount, colour, burst) {
  const tray = root.querySelector('.leisure-tubes');
  const glass = i => tray.querySelector('[data-tube="' + i + '"] .leisure-glass');
  const source = glass(from), target = glass(to);
  const bounds = tray.getBoundingClientRect();
  const a = source.getBoundingClientRect(), b = target.getBoundingClientRect();
  const x = b.x - bounds.x + b.width / 2, y = b.y - bounds.y;
  const side = x < bounds.width / 2 ? -1 : 1;
  const shift = 26 * side;
  const travel = 'translate(' + (b.x - a.x - shift) + 'px,' + (b.y - a.y - 26) + 'px) rotate(' + side * 56 + 'deg)';
  source.parentElement.style.zIndex = '4';
  source.animate([
    { transform: 'translateY(-7px)' }, { transform: travel, offset: .32 },
    { transform: travel, offset: .65 }, { transform: 'none' },
  ], { duration: 560, easing: 'ease-in-out' }).onfinish = () => { source.parentElement.style.zIndex = ''; };
  const jet = svg('svg', { class: 'leisure-jet', 'aria-hidden': true, viewBox: '0 0 ' + bounds.width + ' ' + bounds.height },
    svg('path', { d: 'M' + (x - shift) + ' ' + (y - 26) + 'q' + shift + ' 0 ' + shift + ' 32',
      stroke: colour, 'stroke-width': 7, 'stroke-linecap': 'round', fill: 'none' }));
  tray.append(jet);
  jet.animate([{ opacity: 0 }, { opacity: 1, offset: .18 }, { opacity: 1, offset: .78 }, { opacity: 0 }],
    { delay: 185, duration: 210, fill: 'both' }).onfinish = () => jet.remove();
  [...target.children].slice(-amount).forEach((layer, i) => {
    const filling = layer.animate([{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }],
      { delay: 185 + i * 50, duration: 130, fill: 'backwards' });
    if (!i) filling.onfinish = () => {
      if (!target.isConnected) return;
      const lip = target.getBoundingClientRect();
      burst?.(lip.left + lip.width / 2, lip.top, 'splash');
    };
  });
  target.lastElementChild.animate([{ transform: 'skewY(-6deg)' }, { transform: 'skewY(5deg)' },
    { transform: 'skewY(-2deg)' }, { transform: 'none' }], { delay: 410, duration: 235 });
}

const inks = [
  ['#147b80', 'دایرهٔ سبز', 'Teal circle', 'M50 13a37 37 0 1 0 .01 0Z'],
  ['#c95638', 'لوزی نارنجی', 'Orange diamond', 'M50 6 94 50 50 94 6 50Z'],
  ['#564d9c', 'ستارهٔ بنفش', 'Purple star', 'M50 3 63 34 97 36 70 58 79 91 50 72 21 91 30 58 3 36 37 34Z'],
  ['#376599', 'مثلث آبی', 'Blue triangle', 'M50 10 92 84 8 84Z'],
  ['#a63468', 'قلب صورتی', 'Pink heart', 'M50 88 16 53C-9 22 32 1 50 29 68 1 109 22 84 53Z'],
  ['#647837', 'مربع زیتونی', 'Olive square', 'M17 17H83V83H17Z'],
];

// Slide numbered tiles. A legal walk from the goal always preserves parity.
const goal = [1, 2, 3, 4, 5, 6, 7, 8, 0];
const neighbours = range(9).map(i => [i - 3, i + 3, i % 3 ? i - 1 : -1, i % 3 < 2 ? i + 1 : -1]
  .filter(j => j >= 0 && j < 9));
const exchange = (cells, a, b) => {
  const copy = cells.slice();
  [copy[a], copy[b]] = [copy[b], copy[a]];
  return copy;
};
function slideWalk(level, rng) {
  let cells = goal, seen = new Set([goal.join('')]);
  for (let i = 0; i < Math.min(38, 2 * level); i++) {
    const gap = cells.indexOf(0);
    const next = neighbours[gap].map(j => exchange(cells, gap, j)).filter(v => !seen.has(v.join('')));
    if (!next.length) break;
    cells = pick(next, rng);
    seen.add(cells.join(''));
  }
  return cells;
}
const distance = (from, to) => Math.abs(from % 3 - to % 3) + Math.abs(Math.floor(from / 3) - Math.floor(to / 3));
// A long shuffle can land two moves from home. Prefer the board with
// the largest lower bound on the number of moves at higher challenges.
export function slideLevel(level,rng) {
  let best, score = -1;
  for (let attempt=0;attempt<Math.min(8,1+Math.floor(level/3));attempt++) {
    const cells = slideWalk(level,rng);
    const cost = cells.reduce((n,tile,i)=>n+(tile ? distance(i,tile-1) : 0),0);
    if (cost>score) { best=cells; score=cost; }
  }
  return best;
}
// Iterative deepening keeps the hint optimal even after a long detour, without
// loading a table of every board. Any solvable 3x3 position takes at most 31.
export function slideHint(cells) {
  const board = cells.slice();
  const estimate = board.reduce((sum, v, i) => sum + (v ? distance(i, v - 1) : 0), 0);
  if (!estimate) return -1;
  function search(gap, previous, remaining, cost) {
    if (cost > remaining) return -1;
    if (!cost) return gap;
    for (const i of neighbours[gap]) {
      if (i === previous) continue;
      const tile = board[i];
      board[gap] = tile;
      board[i] = 0;
      const result = search(i, gap, remaining - 1,
        cost - distance(i, tile - 1) + distance(gap, tile - 1));
      board[i] = tile;
      board[gap] = 0;
      if (result >= 0) return i;
    }
    return -1;
  }
  for (let depth = estimate; depth <= 31; depth += 2) {
    const move = search(board.indexOf(0), -1, depth, estimate);
    if (move >= 0) return move;
  }
  return -1;
}

// Each tube is an array ordered from bottom to top. A pour moves the entire
// matching surface, up to the free space in the receiving tube.
const capacity = 4;
const plain = tube => tube.every(x => x === tube[0]);
const full = tube => tube.length === capacity && plain(tube);
const sorted = tubes => tubes.every(tube => !tube.length || full(tube));
export function pourInto(tubes, from, to) {
  const a = tubes[from], b = tubes[to];
  if (a === b || !a.length || b.length === capacity || (b.length && b.at(-1) !== a.at(-1))) return null;
  let count = 1;
  while (count + b.length < capacity && a.at(-1 - count) === a.at(-1)) count++;
  const result = tubes.slice();
  result[from] = a.slice(0, -count);
  result[to] = b.concat(a.slice(-count));
  return result;
}

// Identical tube contents are interchangeable. Bound the search so that
// difficult candidate deals can be discarded without blocking a phone.
export function pourPlan(tubes) {
  const seen = new Set();
  function visit(board, depth) {
    if (sorted(board)) return [];
    if (depth > 64 || seen.size >= 1800) return null;
    const key = board.map(tube => tube.join('')).sort().join('/');
    if (seen.has(key)) return null;
    seen.add(key);
    const choices = [];
    for (const [i, a] of board.entries()) {
      if (!a.length || full(a)) continue;
      for (const [j, b] of board.entries()) {
        if (!b.length && (plain(a) || j !== board.findIndex(x => !x.length))) continue;
        const next = pourInto(board, i, j);
        if (next) choices.push({ i, j, next, rank: 3 * full(next[j]) + Number(!!b.length) });
      }
    }
    for (const choice of choices.sort((a, b) => b.rank - a.rank)) {
      const rest = visit(choice.next, depth + 1);
      if (rest) return [[choice.i, choice.j], ...rest];
    }
    return null;
  }
  return visit(tubes, 0);
}
export function pourLevel(level, rng) {
  const size = Math.min(6, 2 + Math.ceil((level - 1) / 4));
  const colours = shuffle(range(size), rng);
  if (level > 1) {
    let best, splits = -1;
    for (let attempt = 0; attempt < 8; attempt++) {
      const run = level <= 4 ? 2 : 1;
      const pool = shuffle(colours.flatMap(c => Array(capacity / run).fill(c)), rng)
        .flatMap(c => Array(run).fill(c));
      const tubes = range(size).map(i => pool.slice(i * capacity, (i + 1) * capacity));
      if (tubes.some(full)) continue;
      tubes.push([], []);
      const plan = pourPlan(tubes);
      if (!plan) continue;
      if (level < 10) return { tubes, plan };
      const boundaries = tubes.reduce((n,tube)=>n+tube.filter((c,i)=>i && c!==tube[i-1]).length,0);
      if (boundaries>splits) { best = {tubes,plan}; splits = boundaries; }
      if (attempt>=Math.floor(level/4)) break;
    }
    if (best) return best;
  }
  // One displaced layer per colour gives a simple guaranteed cycle.
  const tubes = colours.map((c, i) => [c, c, c, colours[(i + 1) % size]]);
  tubes.push([], []);
  return { tubes, plan: pourPlan(tubes) };
}

function tabletop(ctx, kind) {
  const { root, t, num, level, rng, save, sound, win } = ctx;
  const sorting = kind === 'pour';
  let state = restored(ctx, kind) ? ctx.state : {
    kind, level, history: [],
    ...(sorting ? pourLevel(level, rng) : { cells: slideLevel(level, rng) }),
  };
  let selected = null, tip = null;
  function commit(next, complete = false, to) {
    const from = selected;
    selected = tip = null;
    state = next;
    save(state);
    render();
    if (to != null && motion()) {
      if (sorting) {
        const amount = next.tubes[to].length - next.history.at(-1)[to].length;
        transfer(root, from, to, amount, inks[next.tubes[to].at(-1)][0], ctx.burst);
      } else {
        const tile = root.querySelector('[data-tile="' + state.cells[to] + '"]');
        const { x, y } = tile.getBoundingClientRect();
        const space = root.querySelector('.leisure-space').getBoundingClientRect();
        tile.animate?.([{ transform: 'translate(' + (space.x - x) + 'px,' + (space.y - y) + 'px)' },
          { transform: 'none' }], { duration: 175, easing: 'cubic-bezier(.3,.65,.32,1.15)' });
      }
    }
    sound?.(to == null ? 'undo' : sorting ? 'pour' : complete ? 'good' : 'tap');
    if (complete) win();
  }
  function undo() {
    if (!state.history.length) return;
    ctx.assist?.('undo');
    const previous = state.history.at(-1);
    commit({ ...state, history: state.history.slice(0, -1), ...(sorting
      ? { tubes: previous, plan: null } : { cells: previous }) });
  }
  function move(i) {
    const { tubes, cells, plan } = state;
    const history = [...state.history.slice(-47), sorting ? tubes : cells];
    if (!sorting) {
      const gap = cells.indexOf(0);
      if (!neighbours[gap].includes(i)) return;
      const next = exchange(cells, gap, i);
      return commit({ ...state, history, cells: next }, next.every((x, j) => x === goal[j]), gap);
    }
    if (selected == null) {
      if (!tubes[i].length) return;
      selected = i;
      tip = tip === i ? plan[0][1] : null;
      sound?.('tap');
      return render();
    }
    if (selected === i) {
      selected = tip = null;
      return render();
    }
    const next = pourInto(tubes, selected, i);
    if (!next) return render(t(['یک ظرف خالی یا هم‌رنگ را انتخاب کنید', 'Pick an empty tube or match the top symbol']));
    const follows = plan?.[0]?.[0] === selected && plan[0][1] === i;
    commit({ ...state, history, tubes: next, plan: follows ? plan.slice(1) : null }, sorted(next), i);
  }
  function hint() {
    if (tip === 'undo') return undo();
    if (tip != null) return move(tip);
    ctx.assist?.('hint');
    sound?.('hint');
    if (sorting) {
      if (!state.plan) state = { ...state, plan: pourPlan(state.tubes) };
      const pair = state.plan?.[0];
      if (!pair) {
        selected = null;
        tip = 'undo';
      } else if (selected === pair[0]) tip = pair[1];
      else { selected = null; tip = pair[0]; }
    } else tip = slideHint(state.cells);
    render();
  }
  function render(message) {
    const focus = root.contains(document.activeElement) ? document.activeElement : null;
    const undoButton = control(t(['برگشت', 'Undo']), undo, 'leisure-undo', tip === 'undo',
      { disabled: !state.history.length });
    const help = control(t(tip == null ? ['راهنما', 'Hint'] : ['نشانم بده', 'Show me']), hint, 'leisure-hint');
    const buttons = h('div', { class: 'leisure-actions' }, undoButton, help);
    let prompt, board;
    if (sorting) {
      prompt = tip === 'undo' ? ['یک مرحله برگردید', 'Undo a pour to make room']
        : selected != null ? ['ظرف مقصد را انتخاب کنید', 'Tap a second tube to pour']
          : ['ابتدا یک ظرف را انتخاب کنید', 'Choose a tube to pour from'];
      board = h('div', { class: 'leisure-tubes', dir: 'ltr', style: {
        gridTemplateColumns: 'repeat(' + (state.tubes.length <= 6 ? (state.tubes.length === 4 ? 4 : 3) : 4) + ', 1fr)',
      } }, state.tubes.map((tube, i) => {
        const contents = tube.slice().reverse().map(c => t(inks[c].slice(1, 3))).join(', ');
        const name = t(['ظرف ', 'Tube ']) + num(i + 1) + ' · ' + (contents || t(['خالی', 'Empty']));
        const layers = tube.map(c => h('span', { class: 'leisure-water', style: { backgroundColor: inks[c][0] } },
          svg('svg', { viewBox: '0 0 100 100', 'aria-hidden': true }, svg('path', { fill: 'white', d: inks[c][3] }))));
        const glass = h('span', { class: 'leisure-glass' }, layers);
        return control(glass, () => move(i), 'leisure-tube', tip === i, {
          'aria-label': name, 'aria-pressed': String(selected === i), 'data-tube': i,
          disabled: selected == null && !tube.length,
        });
      }));
    } else {
      prompt = tip != null ? ['خانهٔ مشخص‌شده را بزنید', 'Tap the outlined tile']
        : ['عدد کنار جای خالی را بزنید', 'Tap a number beside the empty space'];
      const gap = state.cells.indexOf(0);
      board = h('div', { class: 'leisure-slider', dir: 'ltr' }, state.cells.map((value, i) => value
        ? control([inlay(), num(value)], () => move(i), 'leisure-tile', i === tip, {
            'data-tile': value, disabled: !neighbours[gap].includes(i),
          })
        : h('span', { class: 'leisure-space', role: 'img', 'aria-label': t(['جای خالی', 'Empty space']) })));
    }
    shell(root, kind, status(message || t(prompt)), board, buttons);
    if (focus) {
      const { tile, tube } = focus.dataset;
      const selector = tile ? '[data-tile="' + tile + '"]' : tube ? '[data-tube="' + tube + '"]'
        : focus.classList.contains('leisure-undo') ? '.leisure-undo' : '.leisure-hint';
      (root.querySelector(selector + ':enabled') || help).focus({ preventScroll: true });
    }
  }
  render();
}

export const pour = ctx => tabletop(ctx, 'pour');
export const slide = ctx => tabletop(ctx, 'slide');

// A round of Bounce is played in fixed logical coordinates, regardless of
// device scale or orientation. Only the unfinished targets and aim are saved.
const width = 360, height = 320, radius = 8, speed = 255, startY = height - 26;
const degrees = 180 / Math.PI;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export function bounceLevel(level, rng) {
  const count = Math.min(18, 2 * level + 1);
  const columns = count <= 3 ? 3 : 5;
  return range(count).map(id => {
    const row = Math.floor(id / columns);
    const across = Math.min(columns, count - row * columns);
    const step = (width - 22) / columns;
    // Once the field fills up, leave wider gaps for bank shots.
    const inset = 4 + Math.min(13, Math.max(0, level-9)*.8);
    return {
      id, x: width / 2 + (id % columns - across / 2) * step + inset,
      y: 23 + row * 43, w: step - 2*inset, h: 31, colour: Math.floor(rng() * inks.length),
    };
  });
}
export function launchBall(angle) {
  return { x: width / 2, y: startY, vx: speed * Math.sin(angle / degrees), vy: -speed * Math.cos(angle / degrees) };
}
export function bounceHint(bricks) {
  const last = bricks.at(-1);
  return degrees * Math.atan2(last.x + last.w / 2 - width / 2, startY - last.y - last.h / 2);
}

// Preview and live shots use the same fixed steps, even at different frame
// rates. A step moves just over one pixel, less than a quarter radius.
const physicsHz = 240;
export function bounceStep(ball, bricks, seconds, impact) {
  const hits = [];
  const ticks = (ball.fraction || 0) + physicsHz * seconds;
  const steps = Math.floor(ticks + 1e-9);
  ball.fraction = Math.max(0, ticks - steps);
  for (let i = 0; i < steps && bricks.length; i++) {
    ball.x += ball.vx / physicsHz;
    ball.y += ball.vy / physicsHz;
    const side = ball.x <= radius || ball.x >= width - radius;
    if (side || ball.y <= radius) impact?.('wall');
    if (side) {
      ball.x = clamp(ball.x, radius, width - radius);
      ball.vx *= -1;
    }
    if (ball.y <= radius) {
      ball.y = radius;
      ball.vy = Math.abs(ball.vy);
    }
    if (ball.y > height + radius) break;
    for (const [j, brick] of bricks.entries()) {
      const x = ball.x - clamp(ball.x, brick.x, brick.x + brick.w);
      const y = ball.y - clamp(ball.y, brick.y, brick.y + brick.h);
      const length = Math.hypot(x, y);
      if (length > radius || !length) continue;
      const nx = x / length, ny = y / length, dot = nx * ball.vx + ny * ball.vy;
      if (dot >= 0) continue;
      ball.vx -= 2 * dot * nx;
      ball.vy -= 2 * dot * ny;
      // Guarantee a return even after an almost horizontal corner rebound.
      if (Math.abs(ball.vy) < speed * .25) {
        ball.vy = Math.sign(ball.vy || 1) * speed * .25;
        ball.vx = Math.sign(ball.vx) * Math.sqrt(speed ** 2 - ball.vy ** 2);
      }
      hits.push(brick.id);
      bricks.splice(j, 1);
      impact?.('brick');
      break;
    }
  }
  return { hits, returned: ball.y > height + radius };
}

function guidePath(angle, bricks) {
  const ghost = launchBall(angle), tiles = bricks.slice();
  let d = 'M' + ghost.x + ' ' + ghost.y;
  for (let i = 0; i < 250; i++) {
    const { hits, returned } = bounceStep(ghost, tiles, 1 / 55);
    d += 'L' + ghost.x.toFixed(1) + ' ' + ghost.y.toFixed(1);
    if (hits.length || returned || ghost.vy > 0) break;
  }
  return d;
}

// A small painted valley. Everything is static except the player's own shot.
function valley() {
  const art = svg('g', {});
  art.innerHTML = `
    <g transform="translate(285 183)">
      <circle r="53" fill="#fff8c6" opacity=".48"/>
      <circle r="36" fill="#ffcf79"/><circle r="31" fill="#ffe59c"/>
      ${range(20).map(i => '<path d="M0 -39V-48" stroke="#eda54e" stroke-width="2" transform="rotate(' + i * 18 + ')"/>').join('')}
    </g>
    <path fill="#fffdfa" opacity=".8" d="M-10 92Q0 75 24 78C31 58 69 59 73 81Q103 75 115 92Z
      M227 112Q233 99 252 101Q268 76 295 99Q316 99 321 112Z"/>
    <path d="M122 128q9 -6 16 4q7 -12 17 -9M99 147q6 -4 10 2q5 -8 11 -6M132 158q6 -3 10 2q4 -9 11 -7"
      fill="none" stroke="#356462" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M0 209 80 144 158 214 207 176 287 232 360 188V320H0Z" fill="#83b6bc"/>
    <path d="M47 171 80 144 113 174 92 166 83 175 69 164Z M184 194 207 176 238 198 211 191 202 197Z" fill="#f8f7df"/>
    <path d="M0 202Q90 183 189 239 281 194 360 218V320H0Z" fill="#4c9698"/>
    <path d="M0 237Q107 213 201 256Q276 276 360 226V320H0Z" fill="#37827a"/>
    <path d="M0 279Q88 263 181 266 274 234 360 257V320H0Z" fill="#9bbd71"/>
    <path d="M213 253Q159 268 202 270T263 282Q217 291 204 320H96Q126 287 227 282Q240 279 182 276T213 253"
      fill="#b7edeb"/>
    <g stroke="#fff3c1" stroke-linecap="round"><path d="M199 273h22m-38 21h25m-58 11h38m25 -19h12"/></g>
    <g transform="translate(72 207)">
      <path d="M0 41V15H55V41Z" fill="#ffe0a3"/><path d="M-4 16 26 -1 60 16Z" fill="#ae4c35"/>
      <path d="M11 40V25H23V40M32 24H43V32H32Z" fill="#3e6058"/>
    </g>
    <path d="M0 276Q110 287 175 320H0M360 262Q315 272 238 320H360" fill="#28665c"/>
    <path d="M152 320A28 28 0 0 1 208 320" fill="#194c47" stroke="#ffe0a3" stroke-width="3"/>`;
  for (const [x, y, s] of [[23, 277, 1], [50, 266, .75], [139, 252, .49], [311, 263, .67], [340, 263, .98]]) {
    art.append(svg('g', { transform: 'translate(' + x + ' ' + y + ') scale(' + s + ')' },
      svg('path', { d: 'M0 0V-41', stroke: '#624931', 'stroke-width': 5 }),
      svg('path', { d: 'M0 -90C-8 -71 -31 -14 0 -12C32 -14 10 -74 0 -90Z', fill: '#19574f' }),
      svg('path', { d: 'M0 -80Q-21 -29 0 -18V-35L-6 -44L0 -41Z', fill: '#498761' })));
  }
  for (const i of range(18)) {
    const x = i < 9 ? i * 13 : 360 - (i - 9) * 13;
    const y = 288 + i * 17 % 24;
    art.append(svg('path', { d: 'M' + x + ' ' + y + 'q-8 3 -7 9q5 1 7 -9q6 2 5 8q-3 0 -5 -8',
      fill: '#91c88b' }), svg('circle', { cx: x, cy: y, r: 3, fill: i % 2 ? '#ffc964' : '#ff9779' }));
  }
  return art;
}

export function bounce(ctx) {
  const { root, t, num, level, rng, save, win, sound } = ctx;
  const old = restored(ctx, 'bounce') && ctx.state;
  const bricks = old ? old.bricks.slice() : bounceLevel(level, rng);
  let angle = old ? old.angle : 0;
  let flight, moving = false, active = true;
  const remember = () => save({ kind: 'bounce', level, angle, bricks: bricks.slice() });
  const guide = svg('path', { class: 'leisure-guide', fill: 'none', stroke: '#164744', 'stroke-linecap': 'round',
    'stroke-width': 5, 'stroke-dasharray': '1 13' });
  const ball = svg('g', {},
    svg('circle', { r: radius + 1, fill: '#be4723', stroke: '#fff7d1', 'stroke-width': 2 }),
    svg('circle', { cx: -2, cy: -3, r: 3, fill: '#ffbd82' }));
  const pieces = new Map();
  for (const { id, x, y, w, h, colour } of bricks) {
    pieces.set(id, svg('g', { class: 'leisure-brick', transform: 'translate(' + x + ' ' + y + ')' },
      svg('rect', { y: 3, width: w, height: h, rx: 9, fill: '#173b3944' }),
      svg('rect', { width: w, height: h, rx: 9, fill: inks[colour][0] }),
      svg('rect', { x: 3, y: 3, width: w - 6, height: h - 6, rx: 7, fill: 'none', stroke: '#fff8' }),
      svg('rect', { x: 5, y: 5, width: w - 10, height: 8, rx: 5, fill: '#ffffff32' }),
      svg('circle', { cx: 10, cy: h / 2, r: 2.5, fill: '#ffe6a9' }),
      svg('circle', { cx: w - 10, cy: h / 2, r: 2.5, fill: '#ffe6a9' }),
      svg('path', { d: inks[4][3], fill: '#fff3dc', transform: 'translate(' + (w / 2 - 10) + ' 5) scale(.2)' })));
  }
  const trail = range(8).map(i => svg('circle', {
    r: 6 - i * .6, fill: i < 3 ? '#ffac56' : '#fff3bd', opacity: 0,
  }));
  const scene = svg('svg', { viewBox: '0 0 ' + width + ' ' + height, 'aria-hidden': true },
    valley(), guide, ...pieces.values(), ...trail, ball);
  const message = status('');
  function position(x, y) { ball.setAttribute('transform', 'translate(' + x + ' ' + y + ')'); }
  function report() {
    message.textContent = t(['برای نشانه‌گیری صفحه را بزنید', 'Tap the board to aim']) +
      ' · ' + num(bricks.length) + t([' آجر مانده', ' left']);
  }
  function aim(value, hint = false) {
    if (moving || !active || !bricks.length) return;
    angle = clamp(value, -68, 68);
    launch.classList.toggle('leisure-tip', hint);
    guide.setAttribute('d', guidePath(angle, bricks));
    scene.setAttribute('data-angle', angle.toFixed(1));
    position(width / 2, startY);
    report();
  }
  function shoot() {
    if (moving || !active || !bricks.length) return;
    moving = true;
    remember();
    sound?.('launch');
    const before = bricks.length;
    const body = launchBall(angle);
    const points = [];
    const effects = motion();
    launch.classList.remove('leisure-tip');
    guide.setAttribute('d', '');
    buttons.forEach(b => { b.disabled = true; });
    message.textContent = t(['توپ در حرکت است', 'Ball in play']);
    flight = actionClock(elapsed => {
      if (!active || !root.contains(scene)) return false;
      const { hits, returned } = bounceStep(body, bricks, elapsed, sound);
      position(body.x, body.y);
      if (effects && (!points.length || Math.hypot(body.x - points[0].x, body.y - points[0].y) > 4)) {
        points.unshift({ x: body.x, y: body.y });
        if (points.length > trail.length) points.pop();
        points.forEach(({ x, y }, i) => {
          trail[i].setAttribute('cx', x);
          trail[i].setAttribute('cy', y);
          trail[i].setAttribute('opacity', .85 - i * .09);
        });
      }
      if (hits.length) {
        hits.forEach(id => {
          const piece = pieces.get(id);
          if (effects) {
            const box = piece.getBoundingClientRect();
            ctx.burst?.(box.left + box.width / 2, box.top + box.height / 2, 'star');
          }
          piece.remove();
        });
        remember();
      }
      if (returned || !bricks.length) trail.forEach(dot => dot.setAttribute('opacity', 0));
      if (!bricks.length) { win(); return false; }
      if (returned) {
        if (before===bricks.length) ctx.assist?.('miss');
        moving = false;
        buttons.forEach(b => { b.disabled = false; });
        aim(angle);
        return false;
      }
    });
    flight.start();
  }
  const field = control(scene, event => {
    if (moving) return;
    const rect = scene.getBoundingClientRect();
    const dx = (event.clientX - rect.left) * width / rect.width - width / 2;
    const dy = startY - (event.clientY - rect.top) * height / rect.height;
    aim(degrees * Math.atan2(dx, Math.max(12, dy)));
    remember();
  }, 'leisure-aim', false, { 'aria-label': t(['نشانه‌گیری با لمس صفحه', 'Tap the board to aim']) });
  const turn = step => {
    if (moving) return;
    aim(angle + step);
    remember();
  };
  const left = control('←', () => turn(-5), 'leisure-left', false, { 'aria-label': t(['به چپ', 'Aim left']) });
  const right = control('→', () => turn(5), 'leisure-right', false, { 'aria-label': t(['به راست', 'Aim right']) });
  const launch = control(t(['پرتاب', 'Launch']), shoot, 'leisure-launch');
  const help = control(t(['راهنما', 'Hint']), () => {
    ctx.assist?.('hint');
    sound?.('hint');
    aim(bounceHint(bricks), true);
    remember();
  }, 'leisure-hint');
  const buttons = [left, right, launch, help];
  const keys = event => {
    if (!active || !root.contains(scene) || moving || document.querySelector('dialog[open]')) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') turn(event.key === 'ArrowLeft' ? -5 : 5);
    else if ((event.key === ' ' || event.key === 'Enter') &&
      (event.target === field || event.target === document.body)) shoot();
    else return;
    event.preventDefault();
  };
  window.addEventListener('keydown', keys);
  shell(root, 'bounce', message, field, h('div', { class: 'leisure-actions', dir: 'ltr' }, buttons));
  aim(angle);
  return () => {
    active = false;
    flight?.stop();
    window.removeEventListener('keydown', keys);
  };
}

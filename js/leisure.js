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

// A frame-by-frame game also needs a checkpoint before the shell rebuilds
// it in another language or the player leaves. No writes on ordinary frames.
export function saveOnExit(root, checkpoint) {
  const header = root.closest('#app.playing')?.querySelector('header');
  function save(event) {
    if (!root.isConnected) return;
    if (event.type === 'click' && !event.target.closest('.home,.language')) return;
    if (event.type === 'visibilitychange' && !document.hidden) return;
    checkpoint();
  }
  header?.addEventListener('click', save, true);
  document.addEventListener('visibilitychange', save);
  window.addEventListener('pagehide', save);
  return () => {
    header?.removeEventListener('click', save, true);
    document.removeEventListener('visibilitychange', save);
    window.removeEventListener('pagehide', save);
  };
}

// Read the actual space below the game toolbar, including a wrapped title.
// The playing surface chooses its own proportions. Only positions change,
// so a circle stays round and input uses the same geometry as rendering.
export function fitPlayfield(root, field, layout) {
  const app = root.closest('#app.playing');
  function measure() {
    if (!field.isConnected) return;
    if (app) {
      const top = Math.ceil(root.getBoundingClientRect().top + window.scrollY);
      root.style.setProperty('--play-top', top + 'px');
    }
    const box = field.getBoundingClientRect();
    if (box.width && box.height) layout(box.height / box.width);
  }
  // Updating --play-top can itself change the observed field when a
  // toolbar wraps. Wait until after observer delivery to resize it.
  let pending;
  const resize = new ResizeObserver(() => {
    if (pending == null) pending = requestAnimationFrame(() => {
      pending = null;
      measure();
    });
  });
  resize.observe(field);
  for (const element of app?.querySelectorAll('.bar,.game-tools') || []) resize.observe(element);
  window.addEventListener('resize', measure);
  measure();
  return () => {
    resize.disconnect();
    if (pending != null) cancelAnimationFrame(pending);
    window.removeEventListener('resize', measure);
    root.style.removeProperty('--play-top');
  };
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
  // Keep a tall glass inside the board. Aim the lower rim at the stream
  // even on a short phone, where the tube's proportions change.
  const room = b.top - root.querySelector('.leisure-status').getBoundingClientRect().bottom;
  const scale = Math.min(.95, (Math.max(x, bounds.width - x) - 35) / a.height, Math.max(.58, (room - 12) / a.width));
  const angle = 70 * Math.PI / 180;
  const radius = a.width / 2 * scale;
  const rise = Math.max(11, Math.min(26, room - scale * a.width - 3));
  const shift = side * Math.min(22, rise);
  const dx = b.x - a.x - shift - side * Math.cos(angle) * radius;
  const dy = b.y - a.y - rise - Math.sin(angle) * radius;
  const at = (x, y, angle) => 'translate(' + x + 'px,' + y + 'px) rotate(' + side * angle + 'deg) scale(' + scale + ')';
  const lift = at(.75 * dx, .6 * dy, 12);
  const travel = at(dx, dy, 70);
  const layers = [...target.children].slice(-amount);
  // The move was saved before rendering. Keep its water visible in the
  // lifted glass until the jet starts flowing, draining from the top down.
  layers.forEach((layer, i) => {
    const drop = layer.cloneNode(true);
    source.append(drop);
    drop.animate([{ transform: 'none' }, { transform: 'scaleY(0)' }],
      { delay: 180 + (amount - 1 - i) * 45, duration: 60, fill: 'forwards' }).onfinish = () => drop.remove();
  });
  source.parentElement.style.zIndex = '4';
  source.animate([
    { transform: 'translateY(-10px)' }, { transform: lift, offset: .17 }, { transform: travel, offset: .32 },
    { transform: travel, offset: .65 }, { transform: lift, offset: .8 }, { transform: 'none' },
  ], { duration: 560, easing: 'ease-in-out' }).onfinish = () => { source.parentElement.style.zIndex = ''; };
  const jet = svg('svg', { class: 'leisure-jet', 'aria-hidden': true, viewBox: '0 0 ' + bounds.width + ' ' + bounds.height },
    ...[colour, '#ffffff90'].map((stroke,i) => svg('path', {
      d: 'M' + (x - shift) + ' ' + (y - rise) + 'q' + shift + ' 0 ' + shift + ' ' + (rise + 6),
      stroke, 'stroke-width': i ? 2 : 8, 'stroke-linecap': 'round', fill: 'none' })));
  tray.append(jet);
  jet.animate([{ opacity: 0 }, { opacity: 1, offset: .18 }, { opacity: 1, offset: .78 }, { opacity: 0 }],
    { delay: 185, duration: 210, fill: 'both' }).onfinish = () => jet.remove();
  layers.forEach((layer, i) => {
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
      ? { tubes: previous, plan: null, spare: state.spare && previous.length === state.tubes.length }
      : { cells: previous }) });
  }
  // One spare tube per board, as sorting apps offer, but free and without
  // an advert. It is a helping hand, so the next board is a little gentler.
  function spare() {
    if (!sorting || state.spare || sorted(state.tubes)) return;
    ctx.assist?.('hint');
    selected = null;
    commit({ ...state, history: [...state.history.slice(-47), state.tubes],
      tubes: [...state.tubes, []], plan: null, spare: true });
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
        // Undo history is bounded. A long detour can leave even its oldest
        // layout stuck. Don't point the player at a disabled Undo button.
        if (!state.history.length) {
          tip = null;
          return render(t(['راهنمایی دیگری نیست. با دکمهٔ بالا از نو شروع کنید.', 'No hint available. Try Restart above.']));
        }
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
    const extra = sorting && !state.spare && control(t(['ظرف کمکی', 'Extra tube']), spare, 'leisure-spare');
    const buttons = h('div', { class: 'leisure-actions' }, undoButton, help, extra);
    let prompt, board, total, completed;
    const badge = h('strong', { class: 'leisure-count', dir: 'ltr' });
    if (sorting) {
      completed = state.tubes.filter(full).length;
      total = state.tubes.reduce((sum,tube) => sum + tube.length, 0) / capacity;
      const eligible = state.tubes.map((_,i) => selected != null && !!pourInto(state.tubes, selected, i));
      prompt = tip === 'undo' ? ['یک مرحله برگردید', 'Undo a pour to make room']
        : tip != null && selected == null ? ['از ظرف ' + num(tip+1) + ' بریزید', 'Pour from tube ' + num(tip+1)]
        : tip != null ? ['در ظرف ' + num(tip+1) + ' بریزید', 'Pour into tube ' + num(tip+1)]
        : selected != null && !eligible.some(Boolean) ? ['این ظرف جا ندارد. برای لغو دوباره بزنید', 'No room. Tap the same tube to cancel']
        : selected != null ? ['یک ظرف با پیکان را بزنید', 'Tap a tube with an arrow']
          : ['ابتدا یک ظرف را انتخاب کنید', 'Choose a tube to pour from'];
      // Half-width tracks center a short last row without changing tap order.
      const count = state.tubes.length;
      const columns = count === 4 || count > 6 ? 4 : 3;
      board = h('div', { class: 'leisure-tubes', dir: 'ltr', 'data-single': count === 4,
        style: { gridTemplateColumns: 'repeat(' + columns * 2 + ', minmax(0, 1fr))' },
      }, state.tubes.map((tube, i) => {
        const contents = tube.slice().reverse().map(c => t(inks[c].slice(1, 3))).join(', ');
        const name = t(['ظرف ', 'Tube ']) + num(i + 1) + ' · ' + (contents || t(['خالی', 'Empty'])) +
          (eligible[i] ? t(['، مقصد', ', pour here']) : full(tube) ? t(['، کامل', ', complete']) : '');
        const layers = tube.map(c => h('span', { class: 'leisure-water', style: { backgroundColor: inks[c][0] } },
          svg('svg', { viewBox: '0 0 100 100', 'aria-hidden': true }, svg('path', { fill: 'white', d: inks[c][3] }))));
        const glass = h('span', { class: 'leisure-glass' }, layers);
        return control(glass, () => move(i), 'leisure-tube', tip === i, {
          'aria-label': name, 'aria-pressed': String(selected === i), 'data-tube': i,
          'data-tip-number': tip === i ? num(i+1) : null,
          style: { gridColumn: i === columns && count % 2 ? '2 / span 2' : 'span 2' },
          'data-receive': eligible[i], 'data-complete': full(tube),
          disabled: selected == null && !tube.length,
        });
      }));
    } else {
      total = 8;
      completed = state.cells.filter((v,i) => v === i+1).length;
      prompt = tip != null ? ['خانهٔ مشخص‌شده را بزنید', 'Tap the outlined tile']
        : ['عددها را به ترتیب بچینید', 'Slide the numbers into order'];
      const gap = state.cells.indexOf(0);
      const arrows = { '-1':'←', '1':'→', '-3':'↑', '3':'↓' };
      board = h('div', { class: 'leisure-slider', dir: 'ltr' }, state.cells.map((value, i) => value
        ? control([inlay(), num(value)], () => move(i), 'leisure-tile', i === tip, {
            'data-tile': value, disabled: !neighbours[gap].includes(i), 'data-correct': value === i+1,
            'aria-label': num(value) + (value === i+1 ? t(['، جای درست', ', in place']) : ''),
          })
        : h('span', { class: 'leisure-space', role: 'img', 'aria-label': t(['جای خالی', 'Empty space']) },
          neighbours[gap].map(j => h('span', { 'data-side':j-gap, 'aria-hidden':'true' }, arrows[gap-j])))));
      let start, swiped;
      board.addEventListener('click', event => {
        if (swiped && event.detail) event.stopPropagation();
      }, true);
      board.onpointerdown = event => {
        swiped = false;
        if (event.isPrimary && event.button === 0) start = event;
      };
      board.onpointercancel = () => { start = null; };
      board.onpointerup = event => {
        if (event.pointerId !== start?.pointerId) return;
        const x = event.clientX - start.clientX, y = event.clientY - start.clientY;
        start = null;
        if (Math.max(Math.abs(x), Math.abs(y)) < 24) return;
        // A completed swipe should never double as a click on the tile.
        swiped = true;
        move(gap - (Math.abs(x) > Math.abs(y) ? Math.sign(x) : 3*Math.sign(y)));
      };
    }
    badge.textContent = num(completed) + ' / ' + num(total);
    const description = t(sorting ? ['ظرف‌های کامل','Completed tubes'] : ['عددهای در جای درست','Tiles in place']);
    const readout = status([h('span', {}, message || t(prompt)), h('span', { class:'sr-only' }, description), badge]);
    shell(root, kind, readout, board, buttons);
    if (focus) {
      const { tile, tube } = focus.dataset;
      const selector = tile ? '[data-tile="' + tile + '"]' : tube ? '[data-tube="' + tube + '"]'
        : focus.classList.contains('leisure-undo') ? '.leisure-undo' : '.leisure-hint';
      (root.querySelector(selector + ':enabled') || help).focus({ preventScroll: true });
    }
  }
  render();
  if (!sorting) {
    const keys = e => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented ||
          !root.isConnected || document.querySelector('dialog[open]')) return;
      const delta = { ArrowLeft:-1, ArrowRight:1, ArrowUp:-3, ArrowDown:3 }[e.key];
      if (!delta) return;
      e.preventDefault();
      if (!e.repeat) move(state.cells.indexOf(0)-delta);
    };
    document.addEventListener('keydown', keys);
    return () => document.removeEventListener('keydown', keys);
  }
}

export const pour = ctx => tabletop(ctx, 'pour');
export const slide = ctx => tabletop(ctx, 'slide');

// Keep brick geometry and speed in fixed units. Taller courts move the
// launch point down and extend the rails while preserving every angle.
const width = 360, height = 320, radius = 8, speed = 255;
const launchY = courtHeight => courtHeight - 26;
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
export function launchBall(angle, courtHeight = height) {
  return { x: width / 2, y: launchY(courtHeight), courtHeight, vx: speed * Math.sin(angle / degrees), vy: -speed * Math.cos(angle / degrees) };
}
export function bounceHint(bricks, courtHeight = height) {
  const last = bricks.at(-1);
  return degrees * Math.atan2(last.x + last.w / 2 - width / 2, launchY(courtHeight) - last.y - last.h / 2);
}

// Preview and live shots use the same fixed steps, even at different frame
// rates. A step moves just over one pixel, less than a quarter radius.
const physicsHz = 240;
export function bounceStep(ball, bricks, seconds, impact) {
  const hits = [];
  const floor = (ball.courtHeight ?? height) + radius;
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
    if (ball.y > floor) break;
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
  return { hits, returned: ball.y > floor };
}

export function bouncePreview(angle, bricks, courtHeight = height) {
  const ghost = launchBall(angle, courtHeight), tiles = bricks.slice();
  let d = 'M' + ghost.x + ' ' + ghost.y;
  // A narrow shot can slip between bricks, rebound off the ceiling, and
  // hit the back of a brick. Stop only once the return path is clear.
  const clear = Math.max(...bricks.map(b => b.y + b.h)) + radius;
  const frames = Math.ceil(2 * courtHeight * 55 / -ghost.vy) + 2;
  for (let i = 0; i < frames; i++) {
    const { hits, returned } = bounceStep(ghost, tiles, 1 / 55);
    d += 'L' + ghost.x.toFixed(1) + ' ' + ghost.y.toFixed(1);
    if (hits.length || returned || (ghost.vy > 0 && ghost.y > clear)) return { d, hit:hits[0] };
  }
  return { d };
}

// The launch dial sits at the actual pivot of the preview and the ball.
function dial() {
  const ring = svg('g', { class:'leisure-dial' },
    svg('circle', { r:43, fill:'#081f32bd', stroke:'#ebc582', 'stroke-width':1.2 }),
    svg('circle', { r:29, fill:'#0c4755', stroke:'#eaca84', 'stroke-width':1 }),
    svg('circle', { r:22, fill:'#072836', stroke:'#b38a50', 'stroke-width':1 }));
  for (let a = -65; a <= 65; a += 5) {
    ring.append(svg('path', { d: a%15 ? 'M0 -39v3' : 'M0 -40v8', stroke:'#ffe6af',
      'stroke-width':a%15 ? 1 : 1.8, transform:'rotate(' + a + ')' }));
  }
  return ring;
}

function enamel() {
  const defs = svg('defs', {});
  const colours = [
    ['#75ded2','#16777d','#033d51'], ['#ffae78','#cb513e','#671d2a'],
    ['#b4a4f7','#6c5cb5','#332058'], ['#82c7eb','#2c6eae','#0d325a'],
    ['#fc9ab5','#ad396b','#591934'], ['#bfde79','#648a3a','#334517'],
  ];
  for (const [index, stops] of colours.entries()) {
    defs.append(svg('linearGradient', { id:'bounce-glaze-'+index, x2:0, y2:1 },
      ...stops.map((colour,i) => svg('stop', { offset:i/2, 'stop-color':colour }))));
  }
  defs.append(svg('radialGradient', { id:'bounce-pearl', cx:'.32', cy:'.26', r:'.76' },
    ...['#fffadd','#ffbc58','#da4e28','#951f26'].map((colour,i)=>
      svg('stop', { offset:i/3, 'stop-color':colour }))));
  return defs;
}

function jewel({x,y,w,h,colour}) {
  const centre = 'translate(' + w/2 + ' ' + h/2 + ')';
  return svg('g', { class:'leisure-brick', transform:'translate(' + x + ' ' + y + ')' },
    svg('rect', { y:3, width:w, height:h, rx:8, fill:'#072035b8' }),
    svg('rect', { width:w, height:h, rx:8, fill:'url(#bounce-glaze-' + colour + ')', stroke:'#472516', 'stroke-width':1.2 }),
    svg('rect', { x:1.5, y:1.5, width:w-3, height:h-3, rx:7, fill:'none', stroke:'#ffdfa1', 'stroke-width':1.4 }),
    svg('rect', { x:5, y:4, width:w-10, height:4, rx:2, fill:'#fff5' }),
    svg('g', { transform:centre },
      ...[-1,1].map(side=>svg('path', { d:'M12 0H'+(w/2-6)+'l-4 -3v6l4 -3', fill:'#fff2ba', stroke:'#f9e2a0',
        transform:'scale('+ side +' 1)' })),
      ...range(8).map(i=>svg('path', { d:'M0 -11 Q5 -7 0 -2 Q-5 -7 0 -11', fill:i%2?'#ffce70':'#fff1c7',
        transform:'rotate('+45*i+')' })),
      svg('circle', { r:3.4, fill:'#ffe679', stroke:'#73351c' })),
    svg('rect', { class:'leisure-hit', x:-2, y:-2, width:w+4, height:h+4, rx:10, fill:'none',
      stroke:'#fff0a9', 'stroke-width':3 }));
}

export function bounce(ctx) {
  const { root, t, num, level, rng, save, win, sound } = ctx;
  const old = restored(ctx, 'bounce') && ctx.state;
  const bricks = old ? old.bricks.slice() : bounceLevel(level, rng);
  let angle = old ? old.angle : 0;
  let courtHeight = height, nextHeight = height;
  let flight, moving = false, paused = false, active = true, target;
  let shot = old?.shot ? structuredClone(old.shot) : null;
  const remember = () => save({
    kind:'bounce', level, angle, bricks:bricks.slice(),
    ...(shot ? { shot:structuredClone(shot) } : launch.classList.contains('leisure-tip') ? { hint:true } : {}),
  });
  const guide = svg('path', { class:'leisure-guide', fill:'none', stroke:'#ffecb2', 'stroke-linecap':'round',
    'stroke-width':4.4, 'stroke-dasharray':'.1 13' });
  const base = dial();
  const needle = svg('path', { d:'M-6 -14 L0 -31 L6 -14 L0 -17 Z', fill:'#ffe287', stroke:'#945516', 'stroke-width':1 });
  const ball = svg('g', { class:'leisure-ball' },
    svg('circle', { r:radius+2, fill:'#402017', stroke:'#ffffff', 'stroke-width':1.6 }),
    svg('circle', { r:radius+1, fill:'url(#bounce-pearl)' }),
    svg('circle', { cx:-2.7, cy:-3.5, r:2.2, fill:'#fff' }));
  const pieces = new Map(bricks.map(brick=>[brick.id, jewel(brick)]));
  const trail = range(8).map(i => svg('circle', {
    r: 6 - i * .6, fill: i < 3 ? '#ffac56' : '#fff3bd', opacity: 0,
  }));
  const scene = svg('svg', { viewBox: '0 0 ' + width + ' ' + height, 'aria-hidden': true },
    enamel(), base, guide, needle, ...pieces.values(), ...trail, ball);
  const degreesBadge = h('strong', { class:'leisure-count', dir:'ltr' });
  const caption = h('span');
  const message = status([caption,degreesBadge]);
  function position(x, y) { ball.setAttribute('transform', 'translate(' + x + ' ' + y + ')'); }
  function report() {
    const label = moving ? paused ? ['مکث','Paused'] : ['توپ در حرکت است','Ball in play']
      : ['برای نشانه‌گیری بکشید','Drag to aim'];
    const remaining = num(bricks.length) + t([' آجر مانده',' left']);
    const angleText = num(Math.round(angle)) + '°';
    const text = t(label)+' · '+remaining;
    const action = t(moving ? paused ? ['ادامه','Resume'] : ['مکث','Pause'] : ['پرتاب','Launch']);
    if (degreesBadge.textContent !== angleText) degreesBadge.textContent = angleText;
    if (caption.textContent !== text) caption.textContent = text;
    if (launch.textContent !== action) launch.textContent = action;
  }
  function setCourt(size) {
    courtHeight = size;
    scene.setAttribute('viewBox','0 0 ' + width + ' ' + courtHeight);
    const origin = 'translate(' + width/2 + ' ' + launchY(courtHeight) + ')';
    base.setAttribute('transform',origin);
    needle.setAttribute('transform',origin + ' rotate(' + angle + ')');
  }
  function aim(value, hint = false) {
    if (moving || !active || !bricks.length) return;
    angle = clamp(value, -68, 68);
    launch.classList.toggle('leisure-tip', hint);
    setCourt(nextHeight);
    needle.setAttribute('visibility','visible');
    const { d, hit } = bouncePreview(angle, bricks, courtHeight);
    target?.classList.remove('leisure-target');
    target = pieces.get(hit);
    target?.classList.add('leisure-target');
    guide.setAttribute('d', d);
    scene.setAttribute('data-angle', angle.toFixed(1));
    position(width / 2, launchY(courtHeight));
    report();
  }
  function shoot() {
    if (!active || !bricks.length) return;
    if (moving) {
      paused = !paused;
      if (paused) flight.stop();
      else flight.start();
      remember();
      report();
      return;
    }
    shot = { body:launchBall(angle,courtHeight), before:bricks.length };
    remember();
    sound?.('launch');
    startFlight(false);
  }
  function returnBall() {
    flight?.stop();
    shot = null;
    moving = paused = false;
    trail.forEach(dot => dot.setAttribute('opacity', 0));
    left.disabled = right.disabled = false;
    help.textContent = t(['راهنما', 'Hint']);
    aim(angle);
    remember();
  }
  function startFlight(restoring) {
    moving = true;
    paused = restoring;
    const { before, body } = shot;
    if (restoring) {
      setCourt(body.courtHeight);
      position(body.x,body.y);
    }
    target?.classList.remove('leisure-target');
    needle.setAttribute('visibility','hidden');
    const points = [];
    const effects = motion();
    launch.classList.remove('leisure-tip');
    guide.setAttribute('d', '');
    left.disabled = right.disabled = true;
    help.textContent = t(['بازگشت','Recall']);
    report();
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
        report();
        if (!bricks.length) {
          trail.forEach(dot => dot.setAttribute('opacity', 0));
          win();
          return false;
        }
        remember();
      }
      if (returned) {
        if (before === bricks.length) ctx.assist?.('miss');
        returnBall();
        return false;
      }
    });
    if (!restoring) flight.start();
  }
  const field = control(scene, event => {
    if (!event.detail) shoot();
  }, 'leisure-aim', false, { 'aria-label': t(['نشانه‌گیری با کشیدن، پرتاب یا مکث با کلید ورود', 'Drag to aim, Enter to launch or pause']) });
  function aimAt(event) {
    const rect = scene.getBoundingClientRect();
    const dx = (event.clientX - rect.left) * width / rect.width - width / 2;
    const dy = launchY(courtHeight) - (event.clientY - rect.top) * courtHeight / rect.height;
    const value = clamp(degrees * Math.atan2(dx, Math.max(12, dy)), -68, 68);
    if (Math.abs(value-angle) >= .05) aim(value);
  }
  field.onpointerdown = event => {
    if (moving || !event.isPrimary || event.button !== 0) return;
    field.setPointerCapture(event.pointerId);
    aimAt(event);
  };
  field.onpointermove = event => {
    if (!moving && field.hasPointerCapture(event.pointerId)) aimAt(event);
  };
  field.onpointerup = event => {
    if (!moving && field.hasPointerCapture(event.pointerId)) {
      aimAt(event);
      remember();
    }
  };
  const turn = step => {
    if (moving) return;
    aim(angle + step);
    remember();
  };
  const left = control('←', () => turn(-5), 'leisure-left', false, { 'aria-label': t(['به چپ', 'Aim left']) });
  const right = control('→', () => turn(5), 'leisure-right', false, { 'aria-label': t(['به راست', 'Aim right']) });
  const launch = control(t(['پرتاب', 'Launch']), shoot, 'leisure-launch');
  const help = control(t(['راهنما', 'Hint']), () => {
    if (!active || !bricks.length) return;
    if (moving) return returnBall();
    if (launch.classList.contains('leisure-tip')) return;
    ctx.assist?.('hint');
    sound?.('hint');
    aim(bounceHint(bricks, courtHeight), true);
    remember();
  }, 'leisure-hint');
  const buttons = [left, right, launch, help];
  const keys = event => {
    if (!active || !root.contains(scene) || event.altKey || event.metaKey || event.ctrlKey ||
        event.defaultPrevented || document.querySelector('dialog[open]')) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') turn(event.key === 'ArrowLeft' ? -5 : 5);
    else if ((event.key === ' ' || event.key === 'Enter') &&
      (event.target === field || event.target === document.body)) { if (!event.repeat) shoot(); }
    else return;
    event.preventDefault();
  };
  window.addEventListener('keydown', keys);
  shell(root, 'bounce', message, field, h('div', { class: 'leisure-actions', dir: 'ltr' }, buttons));
  // While a shot is airborne the current geometry is locked. A rotation
  // takes effect at the next launch instead of changing a shot in flight.
  if (old?.hint) launch.classList.add('leisure-tip');
  const unfit = fitPlayfield(root, scene, ratio => {
    nextHeight = width * ratio;
    if (!moving) {
      const hint = launch.classList.contains('leisure-tip');
      aim(hint ? bounceHint(bricks, nextHeight) : angle, hint);
    }
  });
  if (shot) startFlight(true);
  const unwatch = saveOnExit(root, () => {
    if (moving && !paused && bricks.length) remember();
  });
  return () => {
    active = false;
    unwatch();
    unfit();
    flight?.stop();
    window.removeEventListener('keydown', keys);
  };
}

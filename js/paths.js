import { h } from './ui.js';

const seq = n => Array.from({ length: n }, (_, i) => i);
const pick = (list, rng) => list[Math.floor(rng() * list.length)];
const row = (i, n) => Math.floor(i / n);
const directions = [['بالا', 'Up'], ['راست', 'Right'], ['پایین', 'Down'], ['چپ', 'Left']];

// Blocks never turn or change lanes, so a complete board needs just one
// coordinate per block. Every legal slide is reversible.
function blocksAt(block, pos, n) {
  return seq(block.size).map(j => block.vertical ? (pos + j) * n + block.lane : block.lane * n + pos + j);
}

function escapeLayout(n, rng, compact) {
  const lane = Math.floor((n - 1) / 2);
  const blocks = [{ vertical: false, size: 2, lane }, { vertical: true, size: 2, lane: 2 }];
  const start = [n - 2, lane + 1];
  const taken = new Set([...seq(n).map(i => lane * n + i), ...blocksAt(blocks[1], start[1], n)]);
  const possible = [];
  for (const size of [2, 3]) for (const vertical of [false, true]) {
    for (const line of seq(n)) for (let pos = 0; pos <= n - size; pos++) {
      const block = { size, vertical, lane: line };
      possible.push({ block, pos, cells: blocksAt(block, pos, n) });
    }
  }
  // Bounded layouts for seeds that repeatedly produce enormous graphs.
  // These extra blocks are [vertical, lane, length, initial coordinate].
  const reserve = {
    4: [[0, 3, 2, 0], [0, 0, 2, 2]],
    5: [[0, 0, 3, 1], [1, 1, 2, 3], [0, 1, 2, 1], [0, 4, 2, 3], [1, 4, 2, 0]],
    6: [[1, 5, 3, 3], [0, 0, 3, 1], [0, 1, 3, 1], [0, 5, 3, 2], [1, 4, 2, 0],
      [0, 4, 2, 0], [1, 0, 2, 0], [1, 4, 2, 3], [0, 5, 2, 0], [1, 5, 2, 0]],
  };
  if (compact) for (const [vertical, line, size, pos] of reserve[n]) {
    blocks.push({ vertical: !!vertical, lane: line, size });
    start.push(pos);
  }
  const count = compact ? blocks.length : n === 6 ? 15 : 3 * n - 8;
  while (blocks.length < count) {
    const options = possible.filter(p => !p.cells.some(i => taken.has(i)));
    if (!options.length) break;
    const next = pick(options, rng);
    blocks.push(next.block);
    start.push(next.pos);
    for (const i of next.cells) taken.add(i);
  }

  const positions = blocks.map(b => seq(n - b.size + 1).map(p => blocksAt(b, p, n)));
  function moves(at) {
    const occupied = new Uint8Array(n * n);
    for (let i = 0; i < at.length; i++) for (const k of positions[i][at[i]]) occupied[k] = 1;
    const options = [];
    blocks.forEach((b, i) => {
      for (const by of [-1, 1]) {
        const edge = at[i] + (by === 1 ? b.size : -1);
        if (edge < 0 || edge >= n) continue;
        if (!occupied[b.vertical ? edge * n + b.lane : b.lane * n + edge]) options.push({ i, by });
      }
    });
    return options;
  }
  function shifted(at, a) {
    const next = [...at];
    next[a.i] += a.by;
    return next;
  }
  const solved = at => at[0] === n - 2;
  const nodes = new Map([[start.join(''), { at: start }]]);
  // Enumerate the entire connected component. Reject oversized layouts so a
  // hint is always immediate, even after the player takes a long detour.
  for (const node of nodes.values()) {
    node.links = moves(node.at).map(a => {
      const at = shifted(node.at, a), key = at.join('');
      if (!nodes.has(key)) nodes.set(key, { at });
      return { ...a, to: nodes.get(key) };
    });
    if (!compact && nodes.size > 930) return null;
  }
  const queue = [...nodes.values()].filter(item => solved(item.at));
  for (const item of queue) item.distance = 0;
  for (const item of queue) {
    for (const { i, by, to } of item.links) {
      if (to.distance != null) continue;
      to.distance = item.distance + 1;
      to.next = { i, by: -by };
      queue.push(to);
    }
  }
  const openings = queue.filter(item => item.at[0] === 0 && item.distance > n - 2);
  const guidance = new Map([...nodes].map(([k, item]) => [k, item.next]));
  return { blocks, lane, openings, guidance, moves, shifted, solved };
}

function exitGame(level, rng) {
  const n = level <= 4 ? 4 : level <= 12 ? 5 : 6;
  const target = n - 1 + Math.min(12, Math.floor(level / 2));
  let layout, depth = 0;
  for (let attempt = 0; attempt < 5 && depth < target; attempt++) {
    const option = escapeLayout(n, rng);
    if (!option) continue;
    const best = option.openings.at(-1)?.distance || 0;
    if (best > depth) { layout = option; depth = best; }
  }
  const { blocks, lane, openings, guidance, moves, shifted, solved } = layout || escapeLayout(n, rng, true);
  const distance = Math.min(target, openings.at(-1).distance);
  const { at } = pick(openings.filter(item => item.distance === distance), rng) || openings.at(-1);
  function move(s, a) {
    if (typeof a === 'number') return blocks[a] ? { ...s, selected: a } : null;
    let at = s.at;
    // A longer drag may slide through several open squares, never a blocker.
    for (let step = 0; step < Math.min(a.distance || 1, n); step++) {
      if (!moves(at).some(m => m.i === a.i && m.by === a.by)) break;
      at = shifted(at, a);
      if (solved(at)) break;
    }
    return at === s.at ? null : { at, selected: a.i };
  }
  return { n, blocks, lane, moves, start: { at, selected: guidance.get(at.join('')).i }, move,
    solved: s => solved(s.at), hint: s => guidance.get(s.at.join('')) };
}

function neighbor(i, dir, n) {
  if ((dir === 1 && i % n === n - 1) || (dir === 3 && i % n === 0)) return -1;
  const j = i + [-n, 1, n, -1][dir];
  return j < 0 || j >= n * n ? -1 : j;
}

function arrowGame(level, rng) {
  const n = Math.min(8, 5 + Math.floor(level / 6));
  const slots = Array(n * n).fill(-1), arrows = [];
  function ray(i, dir) {
    const path = [];
    for (let j = neighbor(i, dir, n); j !== -1; j = neighbor(j, dir, n)) path.push(j);
    return path;
  }
  // Place head-first on an empty ray. Removing arrows in reverse order
  // therefore always works. Any other clear arrow can only free more space.
  const options = slots.flatMap((_, i) => seq(4).map(dir => ({ i, dir, ahead: ray(i, dir) })));
  const count = Math.min(18, 6 + Math.floor(level / 2));
  while (arrows.length < count) {
    const candidates = options.filter(a => slots[a.i] < 0 && a.ahead.every(j => slots[j] < 0));
    if (!candidates.length) break;
    const withTail = candidates.filter(a => slots[neighbor(a.i, (a.dir + 2) % 4, n)] === -1);
    const pool = withTail.length ? withTail : candidates;
    const obstruct = pool.filter(a => a.ahead.length && arrows.some(b => b.ahead.includes(a.i)));
    const { i, dir, ahead } = pick(obstruct.length ? obstruct : pool, rng);
    const path = [i];
    const len = 2 + Math.floor(rng() * (level < 4 ? 2 : 4));
    while (path.length < len) {
      const next = (path.length === 1 ? [(dir + 2) % 4] : seq(4)).map(d => neighbor(path.at(-1), d, n))
        .filter(j => j !== -1 && slots[j] < 0 && !path.includes(j) && !ahead.includes(j));
      if (!next.length) break;
      path.push(pick(next, rng));
    }
    for (const j of path) slots[j] = arrows.length;
    arrows.push({ path, dir, ahead });
  }
  const blocker = (removed, k) => arrows[k].ahead.find(j => slots[j] !== -1 && !removed.includes(slots[j]));
  const clear = (removed, k) => !removed.includes(k) && blocker(removed, k) == null;
  return { n, slots, arrows, blocker, start: [],
    move: (s, k) => arrows[k] && clear(s, k) ? [...s, k] : null,
    solved: s => s.length === arrows.length,
    hint: s => arrows.findIndex((_, k) => clear(s, k)),
  };
}

const same = stack => stack.every(c => c === stack[0]);
function transfer(stacks, a, b) {
  return stacks.map((s, i) => i === a ? s.slice(0, -1) : i === b ? [...s, stacks[a].at(-1)] : s);
}
const code = stacks => stacks.map(s => s.join('')).join('.');
const unordered = stacks => stacks.map(s => s.join('')).sort().join('.');

function spoolGame(level, rng) {
  const colors = Math.min(6, 3 + Math.floor(level / 6)), capacity = level < 4 ? 3 : 4;
  const size = colors + 2, known = new Map();
  const complete = stacks => stacks.every(s => !s.length || (s.length === capacity && same(s)));
  const legal = (stacks, a, b) => a !== b && stacks[a]?.length && stacks[b]?.length < capacity &&
    (!stacks[b].length || stacks[b].at(-1) === stacks[a].at(-1));
  let stacks = seq(size).map(i => i < colors ? Array(capacity).fill(i) : []);
  // Shuffle backwards. Each removed spool must be able to return to its
  // old spindle, so the inverse move builds an explicit solution.
  const seen = new Set([unordered(stacks)]);
  for (let step = 0; step < Math.min(22, 4 + level); step++) {
    const options = [];
    for (const a of seq(size)) {
      const from = stacks[a];
      if (!from.length || (from.length > 1 && from.at(-1) !== from.at(-2))) continue;
      for (const b of seq(size)) {
        if (a === b || stacks[b].length === capacity) continue;
        const next = transfer(stacks, a, b);
        if (!next.some(s => !s.length) || seen.has(unordered(next))) continue;
        const score = Number(stacks[b].length > 0 && stacks[b].at(-1) !== from.at(-1));
        options.push({ next, a, b, score });
      }
    }
    if (!options.length) break;
    const mixed = options.filter(o => o.score);
    const { next, a, b } = pick(mixed.length ? mixed : options, rng);
    stacks = next;
    seen.add(unordered(stacks));
    known.set(code(stacks), { from: b, to: a });
  }
  // Search new positions by their contents, independent of spindle order.
  // A full monochrome stack never needs to be undone to find a solution.
  function plan(initial) {
    if (known.has(code(initial))) return known.get(code(initial));
    const queue = [{ stacks: initial }], visited = new Set([unordered(initial)]);
    for (let j = 0; j < queue.length && j < 2500; j++) {
      const node = queue[j], board = node.stacks;
      if (complete(board) || known.has(code(board))) {
        for (let k = node; k.parent; k = k.parent) known.set(code(k.parent.stacks), k.move);
        return known.get(code(initial));
      }
      for (const from of seq(size)) {
        const stack = board[from];
        if (!stack.length || (stack.length === capacity && same(stack))) continue;
        for (const to of seq(size)) {
          if (!legal(board, from, to) || (!board[to].length && same(stack))) continue;
          const next = transfer(board, from, to), key = unordered(next);
          if (visited.has(key)) continue;
          visited.add(key);
          queue.push({ stacks: next, parent: node, move: { from, to } });
        }
      }
    }
    return null;
  }
  function move(s, a) {
    if (a === 'undo') return s.previous;
    if (typeof a === 'number') {
      if (s.selected === a) return { ...s, selected: -1 };
      if (s.selected < 0) return s.stacks[a]?.length ? { ...s, selected: a } : null;
      a = { from: s.selected, to: a };
    }
    if (!legal(s.stacks, a.from, a.to)) return null;
    const stacks = transfer(s.stacks, a.from, a.to);
    const next = { stacks, selected: -1 };
    // Even a legal transfer can hide the last available color. Let people
    // explore freely, and have Hint back up if it cannot find a route.
    if (!complete(stacks) && !plan(stacks)) next.previous = s;
    return next;
  }
  return { colors, capacity, start: { stacks, selected: -1 }, move,
    solved: s => complete(s.stacks), hint: s => s.previous ? 'undo' : plan(s.stacks) };
}

export function pathsRound(id, level, rng) {
  return { id, ...({ escape: exitGame, pointers: arrowGame, spools: spoolGame }[id](level, rng)) };
}

const colors = ['#af3652', '#1d658f', '#117157', '#7248a5', '#9a570c', '#933975'];
const threads = [
  ['قرمز', 'Red'], ['آبی', 'Blue'], ['سبز', 'Green'],
  ['بنفش', 'Purple'], ['نارنجی', 'Orange'], ['ارغوانی', 'Plum'],
];
const marks = ['●', '◆', '▲', '✦', '✚', '♥'];
const piece = (cls, content) => h('span', { class: 'paths-' + cls, 'aria-hidden': 'true' }, content);
const button = (cls, title, onClick, attrs = {}) =>
  h('button', { class: 'paths-' + cls, type: 'button', onClick, ...attrs }, title);
const select = (el, flag) => el.setAttribute('aria-pressed', String(flag));

function exitBoard(game, s, ui) {
  const { n, blocks, lane, moves } = game;
  const { t, num, board, tray, act, tell } = ui;
  const gate = piece('gate', '➜');
  gate.style.top = (lane + .5) * 100 / n + '%';
  board.append(gate);
  blocks.forEach((b, i) => {
    const label = i === 0 ? t(['قطعهٔ قرمز', 'Red block']) :
      t(b.vertical ? ['قطعهٔ عمودی ', 'Vertical block '] : ['قطعهٔ افقی ', 'Horizontal block ']) + num(i);
    const first = blocksAt(b, s.at[i], n)[0];
    const where = t(['، ردیف ', ', row ']) + num(row(first, n) + 1) + t(['، ستون ', ', column ']) + num(first % n + 1);
    let dragged = false;
    const el = button('block', piece('grip', i === 0 ? '➜' : ''), e => {
      // A blocked drag still emits a click. Keep its explanation and avoid
      // silently changing the selection or adding an undo step.
      if (!dragged || !e.detail) act(i);
    }, {
      'data-block': i, 'data-axis': b.vertical ? 'y' : 'x', 'aria-label': label + where,
    });
    el.style.gridColumn = first % n + 1 + ' / span ' + (b.vertical ? 1 : b.size);
    el.style.gridRow = row(first, n) + 1 + ' / span ' + (b.vertical ? b.size : 1);
    el.style.setProperty('--piece', i === 0 ? '#c63b39' : ['#267883', '#578b64', '#4776af', '#845a98', '#a26538'][i % 5]);
    select(el, s.selected === i);
    const axis = b.vertical ? 'clientY' : 'clientX';
    let start;
    el.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button) return;
      dragged = false;
      start = e[axis];
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener('pointermove', e => {
      if (start == null || !e.isPrimary) return;
      const delta = e[axis] - start;
      const far = game.move(s, { i, by: Math.sign(delta), distance: n });
      if (!far) return el.style.removeProperty('translate');
      const limit = Math.abs(far.at[i] - s.at[i]) * board.clientWidth / n;
      const offset = Math.sign(delta) * Math.min(limit, Math.abs(delta));
      el.style.translate = b.vertical ? '0 ' + offset + 'px' : offset + 'px 0';
    });
    el.addEventListener('pointercancel', () => { start = null; el.style.removeProperty('translate'); });
    el.addEventListener('pointerup', e => {
      if (start == null || !e.isPrimary) return;
      const delta = e[axis] - start;
      start = null;
      el.style.removeProperty('translate');
      dragged = Math.abs(delta) > 18;
      if (dragged) act({ i, by: Math.sign(delta), distance: Math.max(1, Math.round(Math.abs(delta) * n / board.clientWidth)) });
    });
    board.append(el);
  });
  const choices = moves(s.at), i = s.selected;
  for (const by of [-1, 1]) {
    const d = blocks[i].vertical ? by < 0 ? 0 : 2 : by < 0 ? 3 : 1;
    tray.append(button('slide', ['↑', '→', '↓', '←'][d], () => act({ i, by }), {
      'data-by': by, 'aria-label': t(directions[d]), disabled: !choices.some(m => m.i === i && m.by === by),
    }));
  }
  tell(!choices.some(m => m.i === i) ? ['این قطعه گیر کرده است. قطعهٔ دیگری را بزنید.', 'This block is stuck. Select another one.']
    : s === game.start && i ? ['قطعهٔ مشخص‌شده را بلغزانید تا راه قرمز باز شود.', 'Slide the outlined block to free the red one.']
    : i ? ['با پیکان‌ها قطعهٔ انتخاب‌شده را حرکت دهید.', 'Use the arrows to move the outlined block.']
    : ['قطعهٔ قرمز را به خروجی طلایی برسانید.', 'Move the red block to the gold exit.']);
}

function vector(tag, attrs, ...children) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  node.append(...children);
  return node;
}

function arrowBoard(game, s, ui, leaving) {
  const { t, num, board, act, tell } = ui;
  const { n, arrows } = game;
  const svg = vector('svg', { viewBox: '0 0 ' + n * 100 + ' ' + n * 100, 'aria-hidden': 'true', class: 'paths-ink' });
  board.append(svg);
  const point = i => [i % n * 100 + 50, row(i, n) * 100 + 50];
  arrows.forEach(({ path, dir, ahead }, k) => {
    if (s.includes(k) && k !== leaving) return;
    const [x, y] = point(path[0]), dx = [0, 1, 0, -1][dir], dy = [-1, 0, 1, 0][dir];
    const color = colors[k % colors.length];
    const points = [...path].reverse().map(point);
    const end = (ahead.length + 1) * 100, length = Math.max(30, (path.length - 1) * 100);
    if (path.length === 1) points.unshift([x - 30 * dx, y - 30 * dy]);
    if (k === leaving) points.push([x + dx * end, y + dy * end]);
    const stem = vector('polyline', { points: points.map(p => p.join(',')).join(' '),
      fill: 'none', stroke: color, 'stroke-width': 21, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' });
    const head = vector('g', {}, vector('path', {
      transform: 'translate(' + x + ' ' + y + ') rotate(' + dir * 90 + ')',
      d: 'M0 -39L31 8L0 1L-31 8Z', fill: color, stroke: color, 'stroke-width': 4, 'stroke-linejoin': 'round',
    }));
    if (k === leaving) {
      // A dash as long as the original arrow slides along the polyline.
      // This lets the tail follow each bend on its way out.
      stem.setAttribute('stroke-dasharray', length + ' 3000');
      stem.style.setProperty('--travel', -(length + end + 30));
      stem.classList.add('paths-trail');
      head.style.setProperty('--dx', dx * end + 'px');
      head.style.setProperty('--dy', dy * end + 'px');
      head.classList.add('paths-flying');
    }
    const glint = stem.cloneNode();
    glint.setAttribute('stroke', '#ffffff6b');
    glint.setAttribute('stroke-width', 5);
    glint.setAttribute('transform', 'translate(-2 -3)');
    head.append(vector('path', {
      transform: 'translate(' + x + ' ' + y + ') rotate(' + dir * 90 + ')',
      d: 'M0 -30L-20 0 0 -7Z', fill: '#fff6',
    }));
    svg.append(stem, glint, head);
    if (k !== leaving && path.length > 1) {
      const [cx, cy] = points[0];
      svg.append(vector('circle', { cx, cy, r: 14, fill: color }),
        vector('circle', { cx, cy, r: 6, fill: '#ffe7ad' }));
    }
    if (k === leaving) return;
    path.forEach((i, j) => {
      const el = button('arrow', '', () => act(k), {
        'data-arrow': k, 'data-point': i, tabindex: j ? -1 : 0,
        'aria-label': t(['پیکان ', 'Arrow ']) + num(k + 1) + ', ' + t(directions[dir]),
      });
      el.style.gridArea = (row(i, n) + 1) + ' / ' + (i % n + 1);
      board.append(el);
    });
  });
  tell(['پیکانی با راه باز را بزنید. ', 'Tap an arrow with a clear path. '], num(s.length) + ' / ' + num(arrows.length));
}

function spoolBoard(game, s, ui) {
  const { t, num, board, act, tell } = ui;
  const { capacity } = game;
  board.style.setProperty('--columns', Math.ceil(s.stacks.length / 2));
  board.style.setProperty('--capacity', capacity);
  s.stacks.forEach((stack, i) => {
    const name = t(['میلهٔ ', 'Spindle ']) + num(i + 1);
    const contents = stack.length ? t(['، از بالا ', ', from the top ']) + [...stack].reverse().map(c => t(threads[c])).join(', ')
      : t(['، خالی', ', empty']);
    const yarn = stack.map(c => {
      const el = piece('reel', piece('mark', marks[c]));
      el.style.setProperty('--thread', colors[c]);
      return el;
    });
    const buttonEl = button('spindle', [piece('rod'), piece('base'), yarn], () => act(i), {
      'data-spindle': i, 'aria-label': name + contents,
    });
    select(buttonEl, i === s.selected);
    buttonEl.classList.toggle('paths-sorted', stack.length === capacity && same(stack));
    const selected = s.stacks[s.selected];
    if (selected && i !== s.selected && stack.length < capacity && (!stack.length || stack.at(-1) === selected.at(-1)))
      buttonEl.classList.add('paths-fit');
    if (!selected && !stack.length) buttonEl.disabled = true;
    board.append(buttonEl);
  });
  const complete = s.stacks.filter(stack => stack.length === capacity && same(stack)).length;
  tell(s.previous ? ['با راهنما یا برگردان یک گام به عقب بروید.', 'Try Undo or Hint to go back a step.']
    : s.selected === -1 ? ['قرقرهٔ بالایی را بزنید یا بکشید.', 'Tap or drag a top spool.']
    : ['میلهٔ خالی یا همرنگ را بزنید.', 'Choose an empty spindle or a matching top.'],
    num(complete) + ' / ' + num(game.colors));
}

function play(ctx, id) {
  const { t, num, root, level, rng, state } = ctx;
  const game = pathsRound(id, level, rng);
  const steps = [], history = [game.start], current = () => history.at(-1);
  function add(a) {
    const next = game.move(current(), a);
    if (!next) return false;
    history.push(next);
    steps.push(a);
    return true;
  }
  if (Array.isArray(state?.steps)) {
    for (const a of state.steps) if (!add(a)) break;
  }
  const status = h('p', { class: 'paths-status', role: 'status' });
  const board = h('div', { class: 'paths-board', dir: 'ltr' });
  const tray = h('div', { class: 'paths-tray', dir: 'ltr' });
  if (game.n) board.style.setProperty('--paths-n', game.n);
  const tell = (pair, extra = '') => status.replaceChildren(h('span', {}, t(pair)), extra && h('bdi', { dir: 'ltr' }, extra));
  const hint = button('hint paths-first', t(['راهنما', 'Hint']), () => act(game.hint(current()), true));
  const undo = button('undo', t(['برگردان', 'Undo']), () => {
    if (!steps.length) return;
    ctx.assist?.('undo');
    reverse();
  });
  function reverse() {
    history.pop();
    steps.pop();
    update();
  }
  const panel = h('section', { class: 'paths-game', 'data-game': id },
    status, board, tray, h('div', { class: 'paths-controls' }, undo, hint));
  root.append(panel);
  const render = { escape: exitBoard, pointers: arrowBoard, spools: spoolBoard }[id];
  function draw(leaving) {
    const focused = document.activeElement;
    const key = ['block', 'arrow', 'spindle', 'by'].find(k => focused?.dataset[k] != null);
    board.replaceChildren();
    tray.replaceChildren();
    undo.disabled = !steps.length;
    render(game, current(), { board, tray, t, num, act, tell }, leaving);
    if (key) {
      const el = panel.querySelector('[data-' + key + '="' + focused.dataset[key] + '"]:enabled') ||
        panel.querySelector('button[tabindex="0"], .paths-block[aria-pressed=true]');
      el?.focus({ preventScroll: true });
    }
    if (game.solved(current())) {
      panel.inert = true;
      tell(['آفرین، کامل شد!', 'You solved it!']);
    }
  }
  function update(leaving) {
    ctx.save({ steps: [...steps] });
    draw(leaving);
    const won = game.solved(current());
    ctx.sound?.(won ? 'good' : 'tap');
    if (won) ctx.win();
  }
  function act(a, helped = false) {
    if (game.solved(current())) return;
    if (helped) ctx.assist?.('hint');
    if (a === 'undo') {
      // Hint should undo a stranded transfer, even if the player has since
      // selected several spindles. Skip those taps without extra sounds.
      while (history.length > 1 && current().stacks === history.at(-2).stacks) {
        history.pop();
        steps.pop();
      }
      return reverse();
    }
    const before = current();
    if (!add(a)) {
      if (!helped) ctx.assist?.('miss');
      if (id === 'pointers') {
        const blocker = game.blocker(current(), a);
        board.querySelectorAll('.paths-obstacle').forEach(el => el.classList.remove('paths-obstacle'));
        board.querySelector('[data-point="' + blocker + '"]')?.classList.add('paths-obstacle');
        tell(['پیکان مشخص‌شده راه را بسته است.', 'The outlined arrow is in the way.']);
      } else if (id === 'escape') tell(['راه بسته است. قطعهٔ دیگری را حرکت دهید.', 'The way is blocked. Move another piece.']);
      else tell(['میله‌ای خالی یا همرنگ با جای کافی انتخاب کنید.', 'Choose an empty or matching spindle with room.']);
      return;
    }
    update(id === 'pointers' ? a : undefined);
    if (id === 'spools' && current().stacks !== before.stacks) {
      const to = typeof a === 'number' ? a : a.to;
      const stack = current().stacks[to];
      if (stack.length === game.capacity && same(stack)) {
        const rect = board.querySelector('[data-spindle="' + to + '"]').getBoundingClientRect();
        ctx.burst?.(rect.x + rect.width / 2, rect.y + rect.height / 2, 'spark');
      }
    }
  }
  if (id === 'spools') {
    let drag;
    board.addEventListener('pointerdown', e => {
      const spindle = e.target.closest('[data-spindle]');
      if (!e.isPrimary || e.button || !spindle) return;
      const from = Number(spindle.dataset.spindle);
      if (current().stacks[from].length) drag = { id: e.pointerId, from, x: e.clientX, y: e.clientY };
    });
    board.addEventListener('pointermove', e => {
      if (drag?.id !== e.pointerId || Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 10) return;
      board.setPointerCapture(e.pointerId);
      const spindle = board.children[drag.from];
      const reel = spindle.querySelector('.paths-reel:last-child');
      spindle.classList.add('paths-lift');
      reel.style.translate = (e.clientX - drag.x) + 'px ' + (e.clientY - drag.y) + 'px';
    });
    const release = e => {
      if (drag?.id !== e.pointerId) return;
      const { from } = drag;
      drag = null;
      const spindle = board.children[from];
      if (!spindle.classList.contains('paths-lift')) return;
      spindle.classList.remove('paths-lift');
      spindle.querySelector('.paths-reel:last-child').style.removeProperty('translate');
      const target = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-spindle]');
      if (e.type === 'pointerup' && target && target !== spindle && board.contains(target))
        act({ from, to: Number(target.dataset.spindle) });
    };
    board.addEventListener('pointerup', release);
    board.addEventListener('pointercancel', release);
  }
  if (id === 'escape') panel.addEventListener('keydown', e => {
    const i = current().selected;
    const keys = game.blocks[i].vertical ? ['ArrowUp', 'ArrowDown'] : ['ArrowLeft', 'ArrowRight'];
    const k = keys.indexOf(e.key);
    if (k < 0) return;
    e.preventDefault();
    act({ i, by: k === 0 ? -1 : 1 });
  });
  draw();
}

export const escape = ctx => play(ctx, 'escape');
export const pointers = ctx => play(ctx, 'pointers');
export const spools = ctx => play(ctx, 'spools');

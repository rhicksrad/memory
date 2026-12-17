import { h } from './ui.js';

const range = n => Array.from({ length: n }, (_, i) => i);
const shuffled = (items, rng) => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

// Each painted square has a color, but clues count all colors as one ink.
const paintings = [
  ['قلب', 'Heart', '.r.r./rrrrr/rrrrr/.rrr./..r..'],
  ['درخت کاج', 'Pine tree', '..g../.ggg./.lll./ggggg/..t..'],
  ['خانه', 'House', '..r../.rrr./rrrrr/yytyy/yytyy'],
  ['گل', 'Flower', '..p../.pyp./..p../.lgl./..g..'],
  ['بادبان', 'Sailboat', '..b../.cb../ccb../...../tooot'],
  ['جام', 'Trophy', 'yyyyy/y.y.y/.yyy./..o../.ooo.'],
  ['ماهی', 'Fish', '.cc.b/ccbbb/cbbyb/.bb.b/.....'],
  ['الماس', 'Diamond', '.ccc./cbbbc/.bbb./..b../.....'],
  ['تاج', 'Crown', 'y.y.y/yyryy/yoyoy/yyyyy/.....'],
  ['پروانه', 'Butterfly', 'p...p/pptpp/.yty./pptpp/p...p'],
  ['چتر', 'Umbrella', '.rrrr./rrrrrr/..t.../..t.../t.t.../ttt...'],
  ['فنجان چای', 'Teacup', '.o.o../....../rrrrr./rccr.r/rrrrr./tttttt'],
  ['گربه', 'Cat', 'o....o/oo..oo/oooooo/oboobo/oorroo/oooooo'],
  ['لاله', 'Tulip', 'r.rr.r/rrrrrr/.rrrr./..g.../.lgll./..gg..'],
  ['قارچ', 'Mushroom', '..rr../.ryrr./rrryrr/rrrrrr/..tt../..tt..'],
  ['سیب', 'Apple', '...lg./..t.../.rrrr./ryrrrr/rrrrrr/.rrrr.'],
  ['چکمه', 'Boot', 'yyy.../bbb.../bbb.../bbbb../bbbbbb/tttttt'],
  ['شمع', 'Candle', '...y.../..yoy../...o.../..ppp../..ppp../..ppp../.ttttt.'],
  ['بادبادک', 'Kite', '...y.../..yyb../.rrbbb./..rrb../...r.../....g../...g...'],
  ['صدف', 'Seashell', '..ppp../.ppopp./ppoyopp/ppooypp/.pooop./..ooo../..ttt..'],
  ['ستاره', 'Star', '...y.../..yyy../yyyyyyy/.yyyyy./..yyy../.yy.yy./.y...y.'],
  ['لاله‌های باغ', 'Tulips', 'r.r.p.p/rrr.ppp/.r...p./.g...g./lg.g.gl/.ggggg./..ggg..'],
  ['بستنی', 'Ice cream', '..ppp../.ppppp./.ppopp./.yyyyy./..oto../..ooo../...t...'],
  ['دوربین', 'Camera', '..ttt../ttttttt/tbbccbt/tbcbbct/tbbccbt/ttttttt/.......'],
];
const rows = n => range(n).map(y => range(n).map(x => y * n + x));
const columns = n => range(n).map(x => range(n).map(y => y * n + x));

function runs(line) {
  const groups = [];
  let count = 0;
  for (const value of line) {
    if (value === 1) count++;
    else if (count) { groups.push(count); count = 0; }
  }
  if (count) groups.push(count);
  return groups.length ? groups : [0];
}

const linesBySize = new Map();
function patterns(n) {
  if (!linesBySize.has(n)) {
    const options = new Map();
    for (const mask of range(1 << n)) {
      const bits = range(n).map(k => (mask >> k) & 1);
      const key = runs(bits).join();
      if (!options.has(key)) options.set(key, []);
      options.get(key).push(bits);
    }
    linesBySize.set(n, options);
  }
  return linesBySize.get(n);
}

// A square common to every possible reading of a clue is guaranteed.
// If repeated passes fill the grid, no guessing or second solution is possible.
function picture(name, colors, n) {
  const answer = colors.map(c => Number(c !== '.'));
  const lines = [...rows(n), ...columns(n)].map(cells => {
    const clue = runs(cells.map(i => answer[i]));
    return { cells, clue, options: patterns(n).get(clue.join()) };
  });
  const known = Array(n * n).fill(-1);
  const order = [];
  let start;
  do {
    start = order.length;
    for (const { cells, options } of lines) {
      const valid = options.filter(bits => cells.every((i, k) => known[i] < 0 || known[i] === bits[k]));
      cells.forEach((i, k) => {
        if (known[i] < 0 && valid.every(bits => bits[k] === valid[0][k])) {
          known[i] = valid[0][k];
          order.push(i);
        }
      });
    }
  } while (order.length !== start);
  if (order.length === n * n) return { name, colors, n, answer, order, lines };
}

export function nonogramBoard(level, rng, stage) {
  // Keep changing the picture even when the challenge holds steady.
  // Existing saves without a stage still reconstruct the original artwork.
  if (stage && level <= paintings.length) {
    const [base,count] = level<6 ? [1,10] : level<14 ? [11,7] : [18,7];
    level = base + (stage-1)%count;
  }
  if (level > paintings.length) {
    // Two-fold symmetry evokes patterned tiles, with new colors and shapes.
    const palette = shuffled(['b', 'g', 'y', 'p', 'c', 'r'], rng);
    const n = stage || level % 2 ? 7 : 6;
    for (let attempt = 0; attempt < 40; attempt++) {
      const colors = range(n).flatMap(y => {
        const half = range(Math.ceil(n / 2)).map(x =>
          rng() < .48 ? '.' : palette[(x + Math.abs(n - 1 - y * 2)) % palette.length]);
        return [...half, ...half.slice(0, n >> 1).reverse()];
      });
      const count = colors.filter(c => c !== '.').length;
      if (count < n * n / 3 || count > n * n * .75) continue;
      const result = picture(['کاشی نقش‌دار', 'Patterned tile'], colors, n);
      // Keep the stacked number guides legible on narrow phone screens.
      if (result && result.lines.slice(n).every(line => line.clue.length <= 3)) return result;
    }
  }
  const [fa, en, art] = paintings[(level - 1) % paintings.length];
  const grid = art.split('/');
  return picture([fa, en], [...grid.join('')], grid.length);
}

const digits = [1, 2, 3, 4];
const houses = [...rows(4), ...columns(4), ...[0, 2, 8, 10].map(i => [i, i + 1, i + 4, i + 5])];
const peers = range(16).map(i => [...new Set(houses.filter(line => line.includes(i)).flat())].filter(j => j !== i));
const choices = (values, i) => digits.filter(d => !peers[i].some(j => values[j] === d));
const single = values => values.findIndex((value, i) => !value && choices(values, i).length === 1);

function forced(values) {
  const copy = [...values];
  let i;
  while ((i = single(copy)) !== -1) copy[i] = choices(copy, i)[0];
  return !copy.includes(0);
}

export function sudokuBoard(level, rng, adaptive=false) {
  const answer = Array(16).fill(0);
  function fill(i) {
    if (i === 16) return true;
    for (const value of shuffled(choices(answer, i), rng)) {
      answer[i] = value;
      if (fill(i + 1)) return true;
    }
    answer[i] = 0;
    return false;
  }
  fill(0);
  // Only remove numbers if the player can still solve by forced digits.
  const target = Math.min(adaptive && level>=14 ? 12 : 11, level+3);
  let given, best = -1;
  for (let attempt=0; attempt<(adaptive && level>=10 ? 8 : 1); attempt++) {
    const puzzle = [...answer];
    let removed = 0;
    for (const i of shuffled(range(16), rng)) {
      puzzle[i] = 0;
      if (!forced(puzzle)) puzzle[i] = answer[i];
      else if (++removed===target) break;
    }
    // Prefer fewer immediately obvious choices on advanced boards.
    const obvious = puzzle.filter((v,i)=>!v && choices(puzzle,i).length===1).length;
    const score = 16*removed-obvious;
    if (score>best) { given = puzzle; best = score; }
  }
  return { answer, given };
}

export function toggleLanterns(values, n, i) {
  values[i] ^= 1;
  if (i >= n) values[i - n] ^= 1;
  if (i < n * (n - 1)) values[i + n] ^= 1;
  if (i % n) values[i - 1] ^= 1;
  if (i % n !== n - 1) values[i + 1] ^= 1;
}

// Once the top row's presses are chosen, every dark lantern above the
// next row requires one press immediately below it. Try all 2^n starts.
export function lanternSolution(values, n) {
  let best;
  for (let start = 0; start < 1 << n; start++) {
    const board = [...values], moves = [];
    for (let i = 0; i < values.length; i++) {
      if (i < n ? (start >> i) & 1 : !board[i - n]) {
        moves.push(i);
        toggleLanterns(board, n, i);
      }
    }
    if (board.every(Boolean) && (!best || moves.length < best.length)) best = moves;
  }
  return best;
}

export function lanternBoard(level, rng) {
  const n = level < 6 ? 3 : level < 15 ? 4 : 5;
  const count = level < 6 ? level : n === 4 ? Math.min(6, level - 3) : Math.min(10, level - 10);
  let values;
  for (let attempt = 0; attempt < 12; attempt++) {
    const order = level === 1 ? [4] : shuffled(range(n * n), rng);
    values = Array(n * n).fill(1);
    for (const i of order.slice(0, count)) toggleLanterns(values, n, i);
    if (lanternSolution(values, n).length === count) return { n, values };
  }
  // Even an RNG that repeats the same constant cannot give an empty level.
  if (values.every(Boolean)) toggleLanterns(values, n, Math.floor(n * n / 2));
  return { n, values };
}

function restored(state, size, max) {
  const a = state?.values;
  return Array.isArray(a) && a.length === size && a.every(x => Number.isInteger(x) && x >= 0 && x <= max)
    ? [...a] : null;
}

function action(label, cls, onClick) {
  return h('button', { type: 'button', class: 'logic-' + cls, onClick }, label);
}

// A paint stroke is one change, as is an entry followed by auto-selection.
// Keep previous values with the saved board so Undo survives a language switch.
function edits(ctx, controls, values, restore) {
  const stack = Array.isArray(ctx.state?.edits)
    ? ctx.state.edits.filter(a => Array.isArray(a?.values) && a.values.length === values.length) : [];
  const undo = action(ctx.t(['برگردان', 'Undo']), 'undo', () => {
    if (!stack.length) return;
    ctx.assist?.('undo');
    const old = stack.pop();
    undo.disabled = !stack.length;
    values.splice(0, values.length, ...old.values);
    restore(old);
  });
  undo.disabled = !stack.length;
  controls.prepend(undo);
  return {
    remember(extra) {
      stack.push({ values: [...values], ...extra });
      if (stack.length > 32) stack.shift();
      undo.disabled = false;
    },
    save: extra => ({ values: [...values], edits: [...stack], ...extra }),
  };
}

function panel(ctx, kind, n, onMove, onHint) {
  const { root, t, num } = ctx;
  const status = h('p', { class: 'logic-status', role: 'status' });
  const board = h('div', { class: 'logic-grid', dir: 'ltr' });
  board.style.setProperty('--logic-n', n);
  const cells = range(n * n).map(i => {
    const cell = action('', 'cell', () => onMove(i));
    cell.dataset.index = i;
    return cell;
  });
  const hint = action(t(['راهنما', 'Hint']), 'hint', () => { ctx.assist?.('hint'); onHint(); });
  const controls = h('div', { class: 'logic-actions' }, hint);
  const wrap = h('section', { class: 'logic-panel logic-' + kind }, status, board, controls);
  root.append(wrap);

  function describe(i, text) {
    const y = num(Math.floor(i / n) + 1), x = num(i % n + 1);
    const where = t(['ردیف ' + y + '، ستون ' + x, 'Row ' + y + ', column ' + x]);
    cells[i].setAttribute('aria-label', where + '. ' + text);
  }
  function finish(state, won) {
    ctx.save(state);
    ctx.sound?.(won ? 'good' : 'tap');
    if (won) {
      wrap.classList.add('logic-complete');
      wrap.querySelectorAll('button').forEach(el => { el.disabled = true; });
      ctx.win();
    }
  }
  return { board, cells, status, controls, describe, finish };
}

export function nonogram(ctx) {
  const { t, num, level, rng, state } = ctx;
  const { answer, colors, n, name, order, lines } = nonogramBoard(level, rng, ctx.adaptive && ctx.stage);
  const values = restored(state, n * n, 2) || Array(n * n).fill(0);
  let mode = state?.mode === 2 ? 2 : 1;
  const { board, cells, status, controls, describe, finish } = panel(ctx, 'picture', n, move, hint);
  const history = edits(ctx, controls, values, old => {
    mode = old.mode;
    guide(-1);
    finish(history.save({ mode }), draw());
  });
  const paint = action(t(['رنگ', 'Paint']), 'paint', () => choose(1));
  const mark = action(t(['ضربدر', 'Mark ×']), 'mark', () => choose(2));
  controls.prepend(paint, mark);
  const clues = lines.map(({ clue }, i) => h('span', {
    class: 'logic-clue' + (i < n ? ' logic-row' : ' logic-col'),
  }, clue.map(k => h('span', {}, num(k)))));
  const counter = h('bdi', { class: 'logic-corner', dir: 'ltr' });
  const total = answer.filter(Boolean).length;
  board.append(counter, ...clues.slice(n));
  cells.forEach((cell, i) => {
    if (!(i % n)) board.append(clues[i / n]);
    board.append(cell);
    const row = Math.floor(i / n), col = i % n;
    const text = (k) => lines[k].clue.map(x => num(x)).join(', ');
    const label = t(['ردیف ' + text(row) + '، ستون ' + text(n + col), 'Across ' + text(row) + '. Down ' + text(n + col)]);
    cell.dataset.guide = label;
    cell.addEventListener('focus', () => guide(i));
  });

  function guide(i) {
    clues.forEach((node, k) => {
      node.classList.toggle('logic-guide', i >= 0 && (Math.floor(i / n) === k || n + i % n === k));
    });
  }
  function choose(value) {
    mode = value;
    ctx.save(history.save({ mode }));
    draw();
  }
  function move(i, end = i) {
    history.remember({ mode });
    guide(end);
    const value = values[i] === mode ? 0 : mode;
    const stroke = segment(i, end);
    // A plausible stroke is exploration. Only a newly contradicted clue
    // counts as a mistake, even if the row was already in conflict.
    const checked = lines.filter(line => line.cells.some(i => stroke.includes(i)) && !impossible(line));
    stroke.forEach(j => { values[j] = value; });
    if (value && checked.some(impossible)) ctx.assist?.('miss');
    tidy();
    finish(history.save({ mode }), draw());
  }
  // When a row or column is painted exactly right, cross out the rest of it,
  // as the best picture-puzzle apps do. Nothing is crossed on a line that
  // only looks finished, so this never hides a mistake.
  function tidy() {
    for (const { cells: indices } of lines) {
      if (!indices.every(i => (values[i] === 1) === !!answer[i])) continue;
      for (const i of indices) if (!values[i]) values[i] = 2;
    }
  }
  function impossible({ cells, options }) {
    return !options.some(bits => cells.every((i, j) => !values[i] || bits[j] === Number(values[i] === 1)));
  }
  function segment(i, end) {
    const step = (i % n === end % n ? n : 1) * (i > end ? -1 : 1);
    return range((end - i) / step + 1).map(k => i + step * k);
  }
  // Keep taps intact. Once a drag crosses a cell boundary, preview the
  // chosen row or column, then commit the whole stroke with one sound.
  let stroke;
  board.addEventListener('pointerdown', e => {
    const cell = e.target.closest('.logic-cell:enabled');
    if (e.isPrimary && e.button === 0 && cell) stroke = { id: e.pointerId, i: Number(cell.dataset.index) };
  });
  board.addEventListener('pointermove', e => {
    if (e.pointerId !== stroke?.id) return;
    const cell = document.elementFromPoint(e.clientX, e.clientY)?.closest('.logic-cell');
    if (!cell || !board.contains(cell)) return;
    const { i } = stroke, j = Number(cell.dataset.index);
    if (j === i && stroke.end == null) return;
    if (!stroke.axis) {
      stroke.axis = Math.abs(j % n - i % n) >= Math.abs(Math.floor(j / n) - Math.floor(i / n)) ? 'row' : 'column';
      board.setPointerCapture(e.pointerId);
    }
    stroke.end = stroke.axis === 'row' ? Math.floor(i / n) * n + j % n : Math.floor(j / n) * n + i % n;
    const marked = segment(i, stroke.end);
    cells.forEach((tile, k) => tile.classList.toggle('logic-stroke', marked.includes(k)));
    guide(stroke.end);
  });
  function release(e) {
    if (e.pointerId !== stroke?.id) return;
    if (stroke.end != null && e.type === 'pointerup') move(stroke.i, stroke.end);
    cells.forEach(tile => tile.classList.remove('logic-stroke'));
    stroke = null;
  }
  board.addEventListener('pointerup', release);
  board.addEventListener('pointercancel', release);
  function hint() {
    // Repair an incorrect mark first. Otherwise paint a forced square.
    const wrong = order.find(i => values[i] && (values[i] === 1) !== !!answer[i]);
    const i = wrong ?? order.find(i => !values[i] && answer[i]);
    if (i == null) return;
    guide(i);
    history.remember({ mode });
    values[i] = answer[i] ? 1 : 2;
    tidy();
    finish(history.save({ mode }), draw(i));
  }
  function draw(hinted) {
    const won = values.every((v, i) => (v === 1) === !!answer[i]);
    counter.textContent = num(values.filter(v => v === 1).length) + '/' + num(total);
    paint.setAttribute('aria-pressed', String(mode === 1));
    mark.setAttribute('aria-pressed', String(mode === 2));
    let conflict = false;
    lines.forEach(({ cells: indices, clue }, k) => {
      const done = runs(indices.map(i => values[i])).join() === clue.join();
      const invalid = impossible(lines[k]);
      conflict ||= invalid;
      clues[k].classList.toggle('logic-done', done);
      clues[k].classList.toggle('logic-check', invalid);
    });
    cells.forEach((cell, i) => {
      const v = values[i];
      cell.dataset.color = v === 1 ? (won ? colors[i] : 'ink') : '';
      cell.textContent = v === 2 && !won ? '×' : '';
      cell.classList.toggle('logic-tip', i === hinted);
      describe(i, t([['خالی', 'رنگی', 'ضربدر'][v], ['Blank', 'Painted', 'Crossed out'][v]]) + '. ' + cell.dataset.guide);
    });
    status.textContent = t(won ? name : conflict ? ['عدد مشخص‌شده را بررسی کنید یا راهنما را بزنید.', 'Check the outlined clue or tap Hint.']
      : hinted != null && values[hinted] === 2 ? ['این خانه خالی می‌ماند.', 'This square stays empty.']
      : mode === 2 ? ['با ضربدر جای خالی را مشخص کنید.', 'Mark squares that stay empty.']
      : ['به اندازهٔ هر عدد بزنید یا بکشید.', 'Tap or drag to paint the length shown.']);
    return won;
  }
  draw();
}

export function sudoku(ctx) {
  const { t, num, level, rng, state } = ctx;
  const { answer, given } = sudokuBoard(level, rng, ctx.adaptive);
  const saved = restored(state, 16, 4);
  const values = saved && given.every((v, i) => !v || saved[i] === v) ? saved : [...given];
  let selected = Number.isInteger(state?.selected) && given[state.selected] === 0 ? state.selected : single(values);
  const { board, cells, controls, status, describe, finish } = panel(ctx, 'sudoku', 4, select, hint);
  board.append(...cells);
  const pad = h('div', { class: 'logic-digits', dir: 'ltr' }, [...digits, 0].map(value => {
    const button = action(value ? num(value) : '⌫', 'digit', () => play(value));
    button.dataset.value = value;
    if (!value) button.setAttribute('aria-label', t(['پاک کردن', 'Erase']));
    return button;
  }));
  controls.before(pad);
  // Pencil marks are candidates, never guesses. Keep them separate from
  // entered digits so erasing, hinting and undoing can't corrupt a puzzle.
  let marks = saved && state?.marks?.length === 16 ? [...state.marks] : Array(16).fill(0);
  let pencil = !!state?.pencil;
  const notes = action(t(['یادداشت', 'Notes']), 'notes', () => {
    pencil = !pencil;
    ctx.save(snapshot());
    draw();
  });
  controls.prepend(notes);
  const history = edits(ctx, controls, values, old => {
    selected = old.selected;
    marks = old.marks || Array(16).fill(0);
    pencil = !!old.pencil;
    finish(snapshot(), draw());
  });
  const extra = () => ({ selected, marks: [...marks], pencil });
  const snapshot = () => history.save(extra());
  function enter(i, value) {
    values[i] = value;
    marks[i] = 0;
    if (value) for (const j of peers[i]) marks[j] &= ~(1 << value);
  }
  board.parentNode.addEventListener('keydown', event => {
    if (event.ctrlKey || event.altKey || event.metaKey || event.repeat) return;
    const value = '۱۲۳۴'.includes(event.key) ? '۱۲۳۴'.indexOf(event.key) + 1 :
      /^[1-4]$/.test(event.key) ? Number(event.key) : ['Delete', 'Backspace'].includes(event.key) ? 0 : null;
    if (value == null || selected < 0) return;
    event.preventDefault();
    play(value);
  });
  function select(i) {
    selected = i;
    ctx.save(snapshot());
    draw();
  }
  const blocked = () => values.some((v, i) => !v && !choices(values, i).length);
  function play(value) {
    if (selected < 0) return;
    if (pencil) {
      if (values[selected]) {
        status.textContent = t(['یک خانهٔ خالی را بزنید.', 'Pick a blank square for notes.']);
        return;
      }
      if (!value && !marks[selected]) return;
      history.remember(extra());
      marks[selected] = value ? marks[selected] ^ (1 << value) : 0;
      finish(snapshot(), draw());
      return;
    }
    if (values[selected] === value && (value || !marks[selected])) return;
    if (value && !choices(values, selected).includes(value)) {
      ctx.assist?.('miss');
      status.textContent = t(['این عدد در ردیف، ستون یا کادر هست.', 'That number is already in this row, column or box.']);
      return;
    }
    history.remember(extra());
    const wasBlocked = blocked();
    enter(selected, value);
    if (value && !wasBlocked && blocked()) ctx.assist?.('miss');
    if (value) advance();
    finish(snapshot(), draw());
  }
  function advance() {
    const next = single(values);
    selected = next >= 0 ? next : values.indexOf(0);
  }
  function hint() {
    // Wrong guesses can block one another. Prefer a correction that still
    // fits every peer. Break a cycle by erasing just one blocking digit.
    const wrong = range(16).filter(i => values[i] && values[i] !== answer[i]);
    const fix = wrong.find(i => choices(values, i).includes(answer[i]));
    const erase = wrong.length && fix == null;
    const i = erase ? wrong[0] : fix ?? single(values);
    if (i < 0) return;
    history.remember(extra());
    pencil = false;
    enter(i, erase ? 0 : answer[i]);
    if (erase) selected = i;
    else advance();
    finish(snapshot(), draw(i));
    if (erase) status.textContent = t(['یک عدد مانع بود و پاک شد. دوباره راهنما را بزنید.', 'Cleared a blocking digit. Tap Hint again for the next step.']);
  }
  function draw(hinted) {
    const won = values.every((v, i) => v === answer[i]);
    notes.setAttribute('aria-pressed', String(pencil));
    for (const digit of pad.children) {
      const value = Number(digit.dataset.value);
      digit.classList.toggle('logic-used', value > 0 && values.filter(v => v === value).length === 4);
    }
    cells.forEach((cell, i) => {
      cell.disabled = !!given[i];
      cell.classList.toggle('logic-given', !!given[i]);
      cell.classList.toggle('logic-near', peers[selected]?.includes(i) || false);
      // Show every copy of the chosen number, as the leading sudoku apps do.
      cell.classList.toggle('logic-same', i !== selected && !!values[selected] && values[i] === values[selected]);
      cell.classList.toggle('logic-tip', i === hinted);
      cell.setAttribute('aria-pressed', String(i === selected));
      cell.textContent = values[i] ? num(values[i]) : '';
      if (!values[i] && marks[i]) {
        const candidates = digits.map(d => marks[i] & (1 << d) ? num(d) : '');
        cell.append(h('span', { class: 'logic-pencil' }, candidates.map(v => h('span', {}, v))));
        describe(i, t(['یادداشت', 'Notes']) + ' ' + candidates.filter(Boolean).join(', '));
      } else describe(i, (cell.textContent || t(['خالی', 'Blank'])) + (given[i] ? t(['، ثابت', ', fixed']) : ''));
    });
    status.textContent = t(won ? ['جدول کامل شد!', 'Every square fits!']
      : pencil ? ['شماره‌ای را بزنید. برای ثبت پاسخ یادداشت را خاموش کنید.', 'Tap digits to pencil them in. Tap Notes again to enter answers.']
      : blocked() ? ['یکی از عددها را عوض کنید یا راهنما را بزنید.', 'A square is blocked. Change a number or tap Hint.']
      : ['برای خانهٔ مشخص‌شده عددی انتخاب کنید.', 'Pick a number for the outlined square.']);
    return won;
  }
  draw();
}

export function lanterns(ctx) {
  const { t, num, level, rng, state } = ctx;
  const { n, values: start } = lanternBoard(level, rng);
  const saved = restored(state, n * n, 1);
  const values = saved && lanternSolution(saved, n) ? saved : start;
  const history = Array.isArray(state?.history) && state.history.every(i => Number.isInteger(i) && i >= 0 && i < n * n)
    ? [...state.history] : [];
  const { board, cells, controls, status, describe, finish } = panel(ctx, 'lanterns', n, move, hint);
  const undo = action(t(['برگردان', 'Undo']), 'undo', () => { ctx.assist?.('undo'); move(history.pop(), false); });
  controls.prepend(undo);
  board.append(...cells);
  for (const cell of cells) {
    const lamp = h('span', { class: 'logic-lantern', 'aria-hidden': 'true' });
    lamp.innerHTML = `<svg viewBox="0 0 80 96" fill="none" stroke-linejoin="round">
      <path d="M40 0v11M35 14V9a5 5 0 0 1 10 0v5M40 76v8" stroke="currentColor" stroke-width="3"/>
      <path d="M40 11Q37 18 23 22L18 29H62L57 22Q43 18 40 11ZM18 66L26 74 40 78 54 74 62 66Z"
        fill="var(--metal)" stroke="currentColor" stroke-width="2.4"/>
      <path d="M19 30 15 49 19 66H61L65 49 61 30Z" fill="var(--glass)" stroke="currentColor" stroke-width="3"/>
      <path d="M28 31 24 48 29 65M52 31 56 48 51 65M18 48H62" stroke="var(--metal)" stroke-width="2"/>
      <path d="M40 31 45 40 53 48 45 56 40 65 35 56 27 48 35 40Z" fill="var(--light)" stroke="currentColor" stroke-width="1.7"/>
      <path d="M19 25H61M21 69H59" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
      <path d="M40 80Q35 85 34 90L40 93 46 90Q45 85 40 80Z" fill="var(--pendant)" stroke="currentColor" stroke-width="1.5"/>
    </svg>`;
    cell.append(lamp);
    const preview = on => {
      const i = Number(cell.dataset.index);
      cells.forEach((other, j) => {
        const near = Math.abs(i % n - j % n) + Math.abs(Math.floor(i / n) - Math.floor(j / n)) <= 1;
        other.classList.toggle('logic-linked', on && near);
      });
    };
    cell.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') preview(true); });
    cell.addEventListener('pointerleave', () => preview(false));
    cell.addEventListener('focus', () => preview(true));
    cell.addEventListener('blur', () => preview(false));
  }
  function move(i, record = true, hinted = false) {
    toggleLanterns(values, n, i);
    if (record) {
      history.push(i);
      if (history.length > 100) history.shift();
    }
    finish({ values: [...values], history: [...history] }, draw(hinted ? i : null));
  }
  function hint() {
    const [i] = lanternSolution(values, n);
    if (i != null) move(i, true, true);
  }
  function draw(hinted) {
    const dark = values.filter(v => !v).length;
    undo.disabled = !history.length;
    cells.forEach((cell, i) => {
      cell.setAttribute('aria-pressed', String(!!values[i]));
      const last = history.at(-1);
      cell.classList.toggle('logic-last', last === i);
      cell.classList.toggle('logic-tip', hinted === i);
      describe(i, t(values[i] ? ['فانوس روشن', 'Lantern on'] : ['فانوس خاموش', 'Lantern off']));
    });
    status.textContent = t(!dark ? ['همهٔ فانوس‌ها روشن شدند!', 'All lanterns are lit!']
      : level === 1 && !history.length ? ['فانوس وسط را بزنید.', 'Tap the middle lantern.']
      : ['همهٔ فانوس‌ها را روشن کنید. هنوز ' + num(dark) + ' تا خاموش است.', 'Light all the lanterns. ' + num(dark) + ' still dark.']);
    return !dark;
  }
  draw();
}

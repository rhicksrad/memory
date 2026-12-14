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
  const paint = action(t(['رنگ', 'Paint']), 'paint', () => choose(1));
  const mark = action(t(['ضربدر', 'Mark ×']), 'mark', () => choose(2));
  controls.prepend(paint, mark);
  const clues = lines.map(({ clue }, i) => h('span', {
    class: 'logic-clue' + (i < n ? ' logic-row' : ' logic-col'),
  }, clue.map(k => h('span', {}, num(k)))));
  board.append(h('span', { class: 'logic-corner', 'aria-hidden': 'true' }, '↘'), ...clues.slice(n));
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
      node.classList.toggle('logic-guide', Math.floor(i / n) === k || n + i % n === k);
    });
  }
  function choose(value) {
    mode = value;
    ctx.save({ values: [...values], mode });
    draw();
  }
  function move(i) {
    guide(i);
    values[i] = values[i] === mode ? 0 : mode;
    if (values[i] && (values[i]===1)!==!!answer[i]) ctx.assist?.('miss');
    finish({ values: [...values], mode }, draw());
  }
  function hint() {
    // Repair an incorrect mark first. Otherwise paint a forced square.
    const wrong = order.find(i => values[i] && (values[i] === 1) !== !!answer[i]);
    const i = wrong ?? order.find(i => !values[i] && answer[i]);
    if (i == null) return;
    guide(i);
    values[i] = answer[i] ? 1 : 2;
    finish({ values: [...values], mode }, draw(i));
  }
  function draw(hinted) {
    const won = values.every((v, i) => (v === 1) === !!answer[i]);
    paint.setAttribute('aria-pressed', String(mode === 1));
    mark.setAttribute('aria-pressed', String(mode === 2));
    let conflict = false;
    lines.forEach(({ cells: indices, clue, options }, k) => {
      const done = runs(indices.map(i => values[i])).join() === clue.join();
      const invalid = !options.some(bits => indices.every((i, j) => !values[i] || bits[j] === (values[i] === 1 ? 1 : 0)));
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
      : ['عددها طول هر خط رنگی را نشان می‌دهند.', 'Each number gives a run of painted squares.']);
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
  const snapshot = () => ({ values: [...values], selected });
  function select(i) {
    selected = i;
    ctx.save(snapshot());
    draw();
  }
  function play(value) {
    if (selected < 0) return;
    if (value && value!==answer[selected]) ctx.assist?.('miss');
    if (value && !choices(values, selected).includes(value)) {
      status.textContent = t(['این عدد در ردیف، ستون یا کادر هست.', 'That number is already in this row, column or box.']);
      return;
    }
    values[selected] = value;
    if (value) advance();
    finish(snapshot(), draw());
  }
  function advance() {
    const next = single(values);
    selected = next >= 0 ? next : values.indexOf(0);
  }
  function hint() {
    const wrong = values.findIndex((v, i) => v && v !== answer[i]);
    const i = wrong < 0 ? single(values) : wrong;
    if (i < 0) return;
    values[i] = answer[i];
    advance();
    finish(snapshot(), draw(i));
  }
  function draw(hinted) {
    const won = values.every((v, i) => v === answer[i]);
    cells.forEach((cell, i) => {
      cell.disabled = !!given[i];
      cell.classList.toggle('logic-given', !!given[i]);
      cell.classList.toggle('logic-near', peers[selected]?.includes(i) || false);
      cell.classList.toggle('logic-tip', i === hinted);
      cell.setAttribute('aria-pressed', String(i === selected));
      cell.textContent = values[i] ? num(values[i]) : '';
      describe(i, (cell.textContent || t(['خالی', 'Blank'])) + (given[i] ? t(['، ثابت', ', fixed']) : ''));
    });
    status.textContent = t(won ? ['جدول کامل شد!', 'Every square fits!']
      : values.some((v, i) => !v && !choices(values, i).length) ? ['یکی از عددها را عوض کنید یا راهنما را بزنید.', 'A square is blocked. Change a number or tap Hint.']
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
  for (const cell of cells) cell.append(h('span', { class: 'logic-lantern', 'aria-hidden': 'true' }));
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

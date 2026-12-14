import { h } from './ui.js';

// Empty cells are 0, the person is 1 and the computer is 2. Only the moves
// are saved. Replaying them restores turns, passes and claimed boxes together.
const empty = (length) => Array(length).fill(0);
const count = (cells, player) => cells.filter((cell) => cell === player).length;
const open = (cells) => cells.flatMap((cell, i) => cell ? [] : [i]);
const best = (moves, score, rng) => {
  const ranked = moves.map((move) => ({ move, value: score(move) + rng() }));
  return ranked.sort((a, b) => b.value - a.value)[0].move;
};
// Pass the score to beat down the tree. A reply that already rules a move
// out needn't be explored further, even with seeded tie breaks.
function searchBest(moves, score, rng) {
  let chosen, high = -Infinity;
  for (const move of moves) {
    const tie = rng();
    const value = score(move, high - tie) + tie;
    if (value > high) { chosen = move; high = value; }
  }
  return chosen;
}

function lineGame(level) {
  const board = empty(42);
  const choices = () => open(board.slice(0, 7));
  function landing(col) {
    let i = col;
    while (i < 35 && !board[i + 7]) i += 7;
    return i;
  }
  function line(i, player) {
    for (const [dy, dx] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
      const cells = [i];
      for (const sign of [1, -1]) {
        let x = i % 7, y = Math.floor(i / 7);
        while (true) {
          x += sign * dx;
          y += sign * dy;
          if (x < 0 || x >= 7 || board[7 * y + x] !== player) break;
          cells.push(7 * y + x);
        }
      }
      if (cells.length >= 4) return cells;
    }
    return [];
  }
  // Count unblocked four-cell windows, looking ahead an extra ply at each
  // challenge tier. Search centre columns first to prune weaker replies.
  const windows = [];
  if (level >= 6) for (let i = 0; i < board.length; i++) {
    for (const step of [1, 6, 7, 8]) {
      if (i + 3 * step >= board.length || (step === 6 ? i % 7 < 3 : step !== 7 && i % 7 > 3)) continue;
      windows.push([i, i + step, i + 2 * step, i + 3 * step]);
    }
  }
  function potential(player) {
    let value = 0;
    const weights = [0, 1, 6, 36];
    for (const cells of windows) {
      let mine = 0, theirs = 0;
      for (const at of cells) {
        if (board[at] === player) mine++;
        else if (board[at]) theirs++;
      }
      if (!theirs) value += weights[mine];
      if (!mine) value -= weights[theirs];
    }
    return value;
  }
  function forecast(col, player, depth, alpha, beta) {
    const i = landing(col);
    if (line(i, player).length) return 10000 + depth;
    board[i] = player;
    // This move is already on the board. Its value is set by the
    // opponent's best reply, i.e. our worst remaining continuation.
    let value = Infinity;
    if (depth === 0) value = potential(player);
    else for (const reply of [3, 2, 4, 1, 5, 0, 6]) {
      if (board[reply]) continue;
      value = Math.min(value, -forecast(reply, 3 - player, depth - 1, -Math.min(beta, value), -alpha));
      if (value <= alpha) break;
    }
    board[i] = 0;
    return value === Infinity ? 0 : value;
  }
  return {
    board, choices,
    place(col, player) {
      this.last = landing(col);
      board[this.last] = player;
      this.line = line(this.last, player);
      if (this.line.length) this.winner = player;
      else if (!choices().length) this.winner = 0;
    },
    pick(rng) {
      const options = choices();
      if (level >= 6) {
        const depth = Math.min(5, Math.floor((level - 2) / 4));
        options.sort((a, b) => Math.abs(a - 3) - Math.abs(b - 3));
        return searchBest(options, (col, alpha) => forecast(col, 2, depth, alpha, Infinity), rng);
      }
      if (level === 1 && rng() < 0.78) return options[Math.floor(rng() * options.length)];
      return best(options, (col) => {
        const i = landing(col);
        if (line(i, 2).length) return 500;
        if (line(i, 1).length) return 300;
        if (level <= 2) return 0;
        // Prefer the middle and avoid building a platform for a winning reply.
        board[i] = 2;
        const threats = choices().filter((c) => line(landing(c), 2).length).length;
        const unsafe = i >= 7 && line(i - 7, 1).length;
        board[i] = 0;
        return unsafe ? -100 : threats * 5 - Math.abs(col - 3) * 0.6;
      }, rng);
    },
  };
}

function discGame(level, size = level < 4 ? 6 : 8) {
  const board = empty(size * size);
  const mid = (size * size + size) / 2;
  board[mid - size - 1] = board[mid] = 2;
  board[mid - size] = board[mid - 1] = 1;
  const corners = [0, size - 1, board.length - size, board.length - 1];

  function flips(i, player, test = false) {
    const captured = test ? null : [];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        let x = i % size, y = Math.floor(i / size);
        let n = 0;
        while (true) {
          x += dx;
          y += dy;
          if (x < 0 || x >= size || y < 0 || y >= size) break;
          const at = y * size + x;
          if (board[at] !== 3 - player) {
            if (board[at] === player && n) {
              if (test) return true;
              for (let step = 1; step <= n; step++) captured.push(i + step * (dy * size + dx));
            }
            break;
          }
          n++;
        }
      }
    }
    return test ? false : captured;
  }
  function choices(player) {
    const moves = [];
    for (let i = 0; i < board.length; i++) if (!board[i] && flips(i, player, true)) moves.push(i);
    return moves;
  }
  // Early on, keep access to moves and avoid exposing corners. As the board
  // fills, a disc lead becomes worth more. Passes keep the same side to play.
  const risks = corners.map(c => {
    const dx = c % size ? -1 : 1, dy = c < size ? size : -size;
    return [c + dx, c + dy, c + dx + dy];
  });
  function position(player, free) {
    const sign = i => !board[i] ? 0 : board[i] === player ? 1 : -1;
    let score = (count(board, player) - count(board, 3 - player)) * (free <= 10 ? 6 : 1);
    corners.forEach((c, k) => {
      const [a, b, x] = risks[k];
      score += board[c] ? 60 * sign(c) : -12 * (sign(a) + sign(b)) - 25 * sign(x);
    });
    return score;
  }
  function forecast(i, player, depth, free, alpha, beta) {
    const captured = flips(i, player);
    board[i] = player;
    for (const at of captured) board[at] = player;
    const replies = choices(3 - player);
    const mine = !replies.length || !depth ? choices(player) : null;
    let score;
    if (!replies.length && !mine.length) {
      const margin = count(board, player) - count(board, 3 - player);
      score = Math.sign(margin) * 10000 + margin;
    } else if (!depth) {
      score = position(player, free) + 4 * (mine.length - replies.length);
    } else if (!replies.length) {
      score = -Infinity;
      for (const next of mine) {
        score = Math.max(score, forecast(next, player, depth - 1, free - 1, Math.max(alpha, score), beta));
        if (score >= beta) break;
      }
    } else {
      score = Infinity;
      for (const reply of replies) {
        score = Math.min(score, -forecast(reply, 3 - player, depth - 1, free - 1, -Math.min(score, beta), -alpha));
        if (score <= alpha) break;
      }
    }
    board[i] = 0;
    for (const at of captured) board[at] = 3 - player;
    return score;
  }
  return {
    size, board, choices, flips,
    place(i, player) {
      this.last = i;
      board[i] = player;
      for (const at of flips(i, player)) board[at] = player;
      if (!choices(3 - player).length) {
        if (!choices(player).length) this.winner = compare(board);
        else this.passed = 3 - player;
      }
    },
    pick(rng) {
      const options = choices(2);
      if (level === 1) return options[Math.floor(rng() * options.length)];
      if (level >= 6) {
        const free = count(board, 0);
        const depth = free <= Math.min(7, Math.floor(level / 3)) ? free - 1 :
          level >= 22 && options.length <= 7 ? 3 : level >= 14 ? 2 : 1;
        options.sort((a, b) => Number(corners.includes(b)) - Number(corners.includes(a)));
        return searchBest(options, (i, alpha) => forecast(i, 2, depth, free - 1, alpha, Infinity), rng);
      }
      return best(options, (i) => {
        const captures = flips(i, 2);
        if (corners.includes(i)) return 500;
        if (level === 2) return captures.length;
        board[i] = 2;
        captures.forEach((at) => { board[at] = 2; });
        const replies = choices(1);
        board[i] = 0;
        captures.forEach((at) => { board[at] = 1; });
        const givesCorner = replies.some((reply) => corners.includes(reply));
        return captures.length - replies.length * 0.65 - (givesCorner ? 100 : 0);
      }, rng);
    },
  };
}

function boxGame(level, size = level < 2 ? 2 : level < 5 ? 3 : 4) {
  // Horizontal edges first, then vertical edges, each in reading order.
  const half = size * (size + 1);
  const board = empty(2 * half);
  const owners = empty(size * size);
  const sides = owners.map((_, i) => {
    const left = half + i + Math.floor(i / size);
    return [i, i + size, left, left + 1];
  });
  const adjacent = board.map((_, edge) => sides.flatMap((edges, i) => edges.includes(edge) ? [i] : []));
  const filled = (i) => sides[i].filter((edge) => board[edge]).length;
  const choices = () => open(board);
  // As soon as a side is offered, the opponent can claim the entire chain
  // on the same turn. Temporarily fill those edges, then roll the trial back.
  function chain(edge) {
    const gain = adjacent[edge].filter(i => filled(i) === 3).length;
    const trial = [edge];
    let boxes = gain;
    for (const e of trial) {
      board[e] = 2;
      for (const i of adjacent[e]) {
        if (filled(i) !== 3) continue;
        const next = sides[i].find(side => !board[side]);
        if (!trial.includes(next)) trial.push(next);
        boxes++;
      }
    }
    for (const e of trial) board[e] = 0;
    return gain ? boxes : -boxes;
  }
  // With few edges left solve the endgame exactly. A completed box keeps
  // the turn, so subtract the next score only when the turn passes across.
  function closeOut(options, rng) {
    const memo = new Map([[0, 0]]);
    function forecast(mask, j) {
      const edge = options[j];
      const gain = adjacent[edge].filter(i => filled(i) === 3).length;
      board[edge] = 2;
      const left = mask ^ (1 << j);
      if (!memo.has(left)) {
        let score = -Infinity;
        for (let k = 0; k < options.length; k++) if (left & (1 << k)) score = Math.max(score, forecast(left, k));
        memo.set(left, score);
      }
      board[edge] = 0;
      return gain ? gain + memo.get(left) : -memo.get(left);
    }
    return best(options, edge => forecast((1 << options.length) - 1, options.indexOf(edge)), rng);
  }
  return {
    size, board, choices, owners,
    place(edge, player) {
      this.last = edge;
      board[edge] = player;
      for (const i of adjacent[edge]) {
        if (filled(i) === 4) {
          owners[i] = player;
          this.extra = true;
        }
      }
      if (!choices().length) this.winner = compare(owners);
    },
    pick(rng) {
      const options = choices();
      if (level >= 10 && options.length <= Math.min(12, Math.floor(level / 2))) return closeOut(options, rng);
      if (level >= 6) return best(options, chain, rng);
      if (level === 1 && rng() < 0.65) return options[Math.floor(rng() * options.length)];
      return best(options, (edge) => adjacent[edge].reduce((score, i) => {
        if (filled(i) === 3) return score + 10;
        if (filled(i) === 2 && level >= 3) return score - 2;
        return score;
      }, 0), rng);
    },
  };
}

function compare(cells) {
  const diff = count(cells, 1) - count(cells, 2);
  return diff === 0 ? 0 : diff > 0 ? 1 : 2;
}

export function newTable(name, level, moves = []) {
  const create = { four: lineGame, reversi: discGame, boxes: boxGame }[name];
  const game = create(level);
  game.turn = 1;
  game.winner = null;
  game.moves = [];
  game.undoAt = null;
  // Mirror the sides on a separate board. A suggestion never consumes a
  // random draw, changes a saved position or resizes a beginner board.
  game.suggest = () => {
    if (game.turn !== 1 || game.winner != null) return null;
    const trial = create(Math.max(14, level), game.size);
    game.board.forEach((v, i) => { trial.board[i] = v ? 3 - v : 0; });
    return trial.pick(() => .5);
  };
  game.play = (move) => {
    if (game.winner !== null || !game.choices(game.turn).includes(move)) return false;
    if (game.turn === 1) game.undoAt = game.moves.length;
    game.extra = false;
    game.passed = null;
    game.place(move, game.turn);
    if (!game.passed && !game.extra) game.turn = 3 - game.turn;
    game.moves.push(move);
    return true;
  };
  if (Array.isArray(moves)) {
    for (const move of moves) if (!game.play(move)) break;
  }
  return game;
}

const players = [null, ['شما', 'You'], ['رایانه', 'Computer']];
const prompts = {
  four: ['نوبت شماست. یک ستون انتخاب کنید.', 'Your turn. Choose a column.'],
  reversi: ['نوبت شماست. یک خانهٔ علامت‌دار را بزنید.', 'Your turn. Choose a marked square.'],
  boxes: ['نوبت شماست. یک خط نقطه‌چین را بزنید.', 'Your turn. Choose a dotted line.'],
};

function message(game, name, t) {
  if (game.winner === 0) return t(['مساوی شد!', 'It’s a draw!']);
  if (game.winner === 1) return t(['شما بردید!', 'You won!']);
  if (game.winner === 2) return t(['رایانه این بار برد.', 'The computer won this round.']);
  if (game.passed === 1) return t(['حرکتی برای شما نیست. نوبت رایانه است.', 'No move for you. The computer goes again.']);
  if (game.passed === 2) return t(['رایانه حرکتی ندارد. دوباره بازی کنید.', 'No move for the computer. Go again.']);
  if (game.extra) return t(game.turn === 1
    ? ['مربع ساختید! دوباره بازی کنید.', 'You made a box! Go again.']
    : ['رایانه مربع ساخت و دوباره بازی می‌کند.', 'The computer made a box and goes again.']);
  return t(game.turn === 1 ? prompts[name] : ['نوبت رایانه است…', 'Computer’s turn…']);
}

function piece(owner, last = false) {
  return h('span', { class: 'table-piece', 'data-owner': owner, 'data-last': last, 'aria-hidden': 'true' });
}

function fourBoard(game, { t, num }, control) {
  const columns = empty(7).map((_, col) => {
    const chips = [];
    const entries = [];
    for (let i = col; i < 42; i += 7) {
      const owner = game.board[i];
      chips.push(h('span', { class: 'table-slot', 'data-win': game.line?.includes(i),
        'data-landing': !owner && (i >= 35 || !!game.board[i + 7]) }, piece(owner, game.last === i)));
      if (owner) entries.unshift(t(players[owner]));
    }
    const title = t(['ستون ', 'Column ']) + num(col + 1);
    const detail = entries.length ? t(['از پایین ', 'From bottom ']) + entries.join(', ') : t(['خالی', 'Empty']);
    return control('col', col, title + '. ' + detail, h('span', { 'aria-hidden': 'true' }, num(col + 1)), chips);
  });
  return h('div', { class: 'table-four', dir: 'ltr' }, columns);
}

function coords(row, col, { t, num }) {
  return t(['ردیف ', 'Row ']) + num(row + 1) + t(['، ستون ', ', column ']) + num(col + 1);
}

function reversiBoard(game, ctx, control) {
  const { size, board, last, flips } = game;
  const { t, num } = ctx;
  return h('div', { class: 'table-reversi', dir: 'ltr', style: '--n:' + size }, board.map((owner, i) => {
    const gain = !owner && game.turn === 1 && game.winner === null ? flips(i, 1).length : 0;
    const title = coords(Math.floor(i / size), i % size, ctx);
    const detail = gain ? t(['تعداد مهره‌هایی که برمی‌گردد ', 'Pieces to flip ']) + num(gain) : t(players[owner] || ['خالی', 'Empty']);
    return control('cell', i, title + '. ' + detail, gain ? h('span', { class: 'table-hint' }, '+' + num(gain)) : piece(owner, i === last));
  }));
}

function boxesBoard(game, ctx, control) {
  const { size, board, owners, last } = game;
  const { t } = ctx;
  const cells = [];
  for (let row = 0; row <= size * 2; row++) {
    for (let col = 0; col <= size * 2; col++) {
      const y = row >> 1, x = col >> 1;
      if (!(row % 2) && !(col % 2)) cells.push(h('span', { class: 'table-dot', 'aria-hidden': 'true' }));
      else if (row % 2 && col % 2) {
        const owner = owners[y * size + x];
        cells.push(h('span', { class: 'table-box', role: 'img', 'data-box': owner,
          'aria-label': coords(y, x, ctx) + '. ' + t(players[owner] || ['خالی', 'Empty']) }, piece(owner)));
      } else {
        const vertical = !!(row % 2);
        const i = vertical ? size * (size + 1) + y * (size + 1) + x : y * size + x;
        const direction = vertical ? ['خط عمودی', 'Vertical edge'] : ['خط افقی', 'Horizontal edge'];
        const owner = board[i];
        const title = t(direction) + '. ' + coords(y, x, ctx) + (owner ? '. ' + t(players[owner]) : '');
        const edge = control('edge', i, title);
        edge.className = vertical ? 'table-v' : 'table-h';
        edge.dataset.owner = owner;
        if (i === last) edge.dataset.last = '';
        cells.push(edge);
      }
    }
  }
  const grid = h('div', { class: 'table-boxes', dir: 'ltr', style: '--n:' + (2 * size + 1) }, cells);
  if (game.turn === 1 && game.winner == null) connectDots(grid, size);
  return grid;
}

// Drawing from dot to dot uses exactly the same edge control as a tap.
// Only adjacent endpoints qualify, so a diagonal or canceled drag is safe.
function connectDots(grid, size) {
  grid.classList.add('table-draw');
  const dots = [...grid.querySelectorAll('.table-dot')];
  const n = size + 1;
  let start, preview;
  function edgeAt(e) {
    const end = document.elementFromPoint(e.clientX, e.clientY)?.closest('.table-dot');
    const i = dots.indexOf(start.dot), j = dots.indexOf(end);
    if (j < 0 || Math.abs(i % n - j % n) + Math.abs(Math.floor(i/n) - Math.floor(j/n)) !== 1) return;
    const k = Math.min(i, j);
    const index = Math.abs(i-j) === 1 ? k - Math.floor(k/n) : size*n + k;
    return grid.querySelector('[data-edge="' + index + '"]:enabled');
  }
  grid.onpointerdown = e => {
    const dot = e.target.closest('.table-dot');
    if (!dot || !e.isPrimary || e.button !== 0) return;
    dot.setPointerCapture(e.pointerId);
    dot.classList.add('table-origin');
    start = { dot, id:e.pointerId };
  };
  grid.onpointermove = e => {
    if (start?.id !== e.pointerId) return;
    preview?.classList.remove('table-trace');
    preview = edgeAt(e);
    preview?.classList.add('table-trace');
  };
  grid.onpointerup = grid.onpointercancel = grid.onlostpointercapture = e => {
    if (start?.id !== e.pointerId) return;
    const edge = e.type === 'pointerup' && edgeAt(e);
    start.dot.classList.remove('table-origin');
    preview?.classList.remove('table-trace');
    start = preview = null;
    if (edge && grid.isConnected) edge.click();
  };
}

function mount(ctx, name, buildBoard) {
  const { root, t, num, level, rng, state, save, win, sound } = ctx;
  let game = newTable(name, level, state?.moves);
  let seed = state?.seed ?? Math.floor(rng() * 4294967296);
  const persist = () => save({ moves: game.moves.slice(), seed });
  // Give each ply its own tie breaks. Undoing, reopening or switching
  // languages during a computer turn must not reroll the reply.
  function reply() {
    let x = seed ^ Math.imul(game.moves.length, 2654435761);
    return game.pick(() => ((x = Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296);
  }
  let timer, stopped = false, focusIndex = null, tip = null;
  const prompt = h('p', { class: 'table-prompt', role: 'status', 'aria-live': 'polite' });
  const legend = h('div', { class: 'table-legend' });
  const board = h('div', { class: 'table-board' });
  const undo = h('button', { type: 'button', class: 'table-undo', onClick: () => {
    if (game.undoAt == null || stopped) return;
    // Rewind to the last human turn, including any computer combo or pass.
    clearTimeout(timer);
    tip = focusIndex = null;
    game = newTable(name, level, game.moves.slice(0, game.undoAt));
    ctx.assist?.('undo');
    sound?.('undo');
    persist();
    draw();
  } }, t(['برگردان', 'Undo']));
  const hint = h('button', { type: 'button', class: 'table-suggest', onClick: () => {
    if (tip == null) {
      tip = game.suggest();
      if (tip == null) return;
      ctx.assist?.('hint');
      sound?.('hint');
      draw();
    }
    board.querySelector('[data-suggested]')?.focus({ preventScroll: true });
  } }, t(['راهنما', 'Hint']));
  const replay = h('button', { class: 'table-replay', type: 'button', onClick: () => {
    if (ctx.ease?.()) return;
    game = newTable(name, level);
    seed = Math.floor(rng() * 4294967296);
    persist();
    focusIndex = 0;
    draw();
  } }, t(['دوباره بازی کنیم', 'Play again']));
  const wrap = h('div', { class: 'table-game', 'data-board': name }, prompt, legend, board,
    h('div', { class: 'table-actions' }, undo, hint, replay));
  root.replaceChildren(wrap);

  function move(i) {
    const player = game.turn;
    const flips = game.flips?.(i,player);
    if (stopped || !game.play(i)) return;
    tip = null;
    if (game.winner === 2 || game.winner === 0) ctx.assist?.(game.winner === 2 ? 'retry' : 'miss');
    persist();
    sound?.(game.extra || game.winner === 1 ? 'good' : player === 2 ? 'turn' : 'tap');
    draw();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const last = board.querySelector('[data-last]');
    if (name === 'four' && last) {
      const drop = last.getBoundingClientRect().top - board.getBoundingClientRect().top;
      last.animate([
        {transform:'translateY(-' + drop + 'px)',easing:'ease-in'},
        {transform:'translateY(0)',offset:.74},
        {transform:'translateY(-6px)',offset:.87},
        {transform:'translateY(0)'},
      ],300);
    }
    flips?.forEach((cell,n) => {
      board.querySelector('[data-cell="' + cell + '"] .table-piece')?.animate(
        [{transform:'rotateY(90deg)'},{transform:'rotateY(0)'}],{duration:235,delay:n*25,fill:'backwards'});
    });
    if (last && (game.extra || game.winner === 1)) {
      const rect = last.getBoundingClientRect();
      ctx.burst?.(rect.x+rect.width/2,rect.y+rect.height/2,'spark');
    }
  }

  function draw() {
    const done = game.winner !== null;
    const options = done || game.turn !== 1 ? [] : game.choices(1);
    function control(key, i, label, ...children) {
      return h('button', {
        type: 'button', ['data-' + key]: i, 'data-index': i, 'data-suggested': tip === i,
        'aria-label': label, disabled: !options.includes(i),
        onClick: (event) => {
          if (game.turn !== 1 || !board.contains(event.currentTarget)) return;
          focusIndex = event.detail === 0 ? i : null;
          move(i);
        },
      }, ...children);
    }

    prompt.textContent = tip != null ? t(['حرکت طلایی را امتحان کنید.', 'Try the highlighted move.']) : message(game, name, t);
    wrap.dataset.turn = done ? 'over' : game.turn === 1 ? 'you' : 'computer';
    replay.hidden = !done || game.winner === 1;
    undo.disabled = game.undoAt == null || game.winner === 1;
    hint.disabled = !options.length;
    hint.hidden = done && game.winner !== 1;
    legend.replaceChildren(...[1, 2].map((player) => {
      const score = name === 'four' ? '' : ' ' + num(count(game.owners || game.board, player));
      return h('span', { class: 'table-player', 'data-active': !done && player === game.turn },
        piece(player), t(players[player]) + score);
    }));
    board.replaceChildren(buildBoard(game, ctx, control));
    if (focusIndex !== null && (done || options.length)) {
      const nearest = options.reduce((a, b) => Math.abs(a - focusIndex) < Math.abs(b - focusIndex) ? a : b, options[0]);
      if (done && !replay.hidden) replay.focus();
      else if (!done) board.querySelector('[data-index="' + nearest + '"]').focus({ preventScroll: true });
      focusIndex = null;
    }
    if (game.winner === 1) win();
    else if (!done && game.turn === 2) {
      timer = setTimeout(function opponent() {
        if (stopped || !root.isConnected) return;
        if (document.hidden || document.querySelector('dialog[open]')) timer = setTimeout(opponent, 350);
        else move(reply());
      }, 520);
    }
  }

  draw();
  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}

export const four = (ctx) => mount(ctx, 'four', fourBoard);
export const reversi = (ctx) => mount(ctx, 'reversi', reversiBoard);
export const boxes = (ctx) => mount(ctx, 'boxes', boxesBoard);

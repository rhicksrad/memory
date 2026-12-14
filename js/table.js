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

function discGame(level) {
  const size = level < 4 ? 6 : 8;
  const board = empty(size * size);
  const mid = (size * size + size) / 2;
  board[mid - size - 1] = board[mid] = 2;
  board[mid - size] = board[mid - 1] = 1;
  const corners = [0, size - 1, board.length - size, board.length - 1];

  function flips(i, player) {
    const captured = [];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const ray = [];
        let x = i % size, y = Math.floor(i / size);
        while (true) {
          x += dx;
          y += dy;
          if (x < 0 || x >= size || y < 0 || y >= size) break;
          const at = y * size + x;
          if (board[at] !== 3 - player) {
            if (board[at] === player) captured.push(...ray);
            break;
          }
          ray.push(at);
        }
      }
    }
    return captured;
  }
  const choices = (player) => open(board).filter((i) => flips(i, player).length);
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

function boxGame(level) {
  const size = level < 2 ? 2 : level < 5 ? 3 : 4;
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
  const game = { four: lineGame, reversi: discGame, boxes: boxGame }[name](level);
  game.turn = 1;
  game.winner = null;
  game.moves = [];
  game.play = (move) => {
    if (game.winner !== null || !game.choices(game.turn).includes(move)) return false;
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
      chips.push(h('span', { class: 'table-slot', 'data-win': game.line?.includes(i) }, piece(owner, game.last === i)));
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
        cells.push(h('span', { class: 'table-box', role: 'img', 'aria-label': coords(y, x, ctx) + '. ' + t(players[owner] || ['خالی', 'Empty']) }, piece(owner)));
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
  return h('div', { class: 'table-boxes', dir: 'ltr', style: '--n:' + (2 * size + 1) }, cells);
}

function mount(ctx, name, buildBoard) {
  const { root, t, num, level, rng, state, save, win, sound } = ctx;
  let game = newTable(name, level, state?.moves);
  let timer, stopped = false, focusIndex = null;
  const prompt = h('p', { class: 'table-prompt', role: 'status', 'aria-live': 'polite' });
  const legend = h('div', { class: 'table-legend' });
  const board = h('div', { class: 'table-board' });
  const replay = h('button', { class: 'table-replay', type: 'button', onClick: () => {
    game = newTable(name, level);
    save({ moves: [] });
    focusIndex = 0;
    draw();
  } }, t(['دوباره بازی کنیم', 'Play again']));
  const wrap = h('div', { class: 'table-game' }, prompt, legend, board, replay);
  root.replaceChildren(wrap);

  function move(i) {
    const player = game.turn;
    const flips = game.flips?.(i,player);
    if (stopped || !game.play(i)) return;
    save({ moves: game.moves.slice() });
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
        type: 'button', ['data-' + key]: i, 'aria-label': label, disabled: !options.includes(i),
        onClick: (event) => {
          if (game.turn !== 1 || !board.contains(event.currentTarget)) return;
          focusIndex = event.detail === 0 ? i : null;
          move(i);
        },
      }, ...children);
    }

    prompt.textContent = message(game, name, t);
    wrap.dataset.turn = done ? 'over' : game.turn === 1 ? 'you' : 'computer';
    replay.hidden = !done || game.winner === 1;
    legend.replaceChildren(...[1, 2].map((player) => {
      const score = name === 'four' ? '' : ' ' + num(count(game.owners || game.board, player));
      return h('span', { class: 'table-player', 'data-active': !done && player === game.turn },
        piece(player), t(players[player]) + score);
    }));
    board.replaceChildren(buildBoard(game, ctx, control));
    if (focusIndex !== null && (done || options.length)) {
      const nearest = options.reduce((a, b) => Math.abs(a - focusIndex) < Math.abs(b - focusIndex) ? a : b, options[0]);
      if (done && !replay.hidden) replay.focus();
      else if (!done) board.querySelectorAll('button')[nearest].focus({ preventScroll: true });
      focusIndex = null;
    }
    if (game.winner === 1) win();
    else if (!done && game.turn === 2) {
      timer = setTimeout(() => { if (!stopped) move(game.pick(rng)); }, 520);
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

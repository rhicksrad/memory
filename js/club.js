import { h } from './ui.js';
import { actionClock } from './leisure.js';

// A position is plain JSON, including its own dice stream. A reload during
// the computer's turn therefore picks up the same board and the same roll.
const range = n => Array.from({ length: n }, (_, i) => i);
const zeros = n => Array(n).fill(0);
const sum = list => list.reduce((a, b) => a + b, 0);
const copy = state => structuredClone(state);
const owner = value => value % 3;
const compare = (a, b) => a === b ? 0 : a > b ? 1 : 2;
const cellsOf = (board, value) => board.flatMap((v, i) => v === value ? [i] : []);
const pick = (s, list) => list[Math.floor(random(s) * list.length)];
function random(s) {
  s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0;
  return s.seed / 4294967296;
}
function shuffle(s, list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random(s) * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
const sides = [[0, 1], [0, -1], [1, 0], [-1, 0]];
const diagonals = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
const leaps = diagonals.flatMap(([x, y]) => [[2 * x, y], [x, 2 * y]]);
function step(n, i, dx, dy) {
  const x = i % n + dx, y = Math.floor(i / n) + dy;
  return x >= 0 && x < n && y >= 0 && y < n ? y * n + x : -1;
}
const neighbors = (n, i, directions) => directions.map(dir => step(n, i, ...dir)).filter(j => j >= 0);
const lines = [[0,1,2], [3,4,5], [6,7,8], [0,3,6], [1,4,7], [2,5,8], [0,4,8], [2,4,6]];
const lineOf = (board, side) => lines.find(line => line.every(i => board[i] === side));

function slides(s) {
  const { board, turn, n } = s;
  const moves = [], jumps = [];
  for (const [i, piece] of board.entries()) {
    if (owner(piece) !== turn || (s.chain != null && s.chain !== i)) continue;
    for (const [dx, dy] of diagonals) {
      if (piece < 3 && dy !== (turn === 1 ? -1 : 1)) continue;
      const near = step(n, i, dx, dy);
      const far = step(n, i, dx * 2, dy * 2);
      if (board[near] === 0) moves.push([i, near]);
      else if (owner(board[near]) === 3 - turn && board[far] === 0) jumps.push([i, far]);
    }
  }
  return jumps.length || s.chain != null ? jumps : moves;
}

function draughtMove(s, [from, to]) {
  const { board, turn, n } = s;
  const jump = Math.abs(to % n - from % n) === 2;
  board[to] = board[from];
  board[from] = 0;
  if (jump) board[(from + to) / 2] = 0;
  const crowned = board[to] < 3 && (to < n || to >= n * (n - 1));
  if (crowned) board[to] += 3;
  s.quiet = jump || crowned ? 0 : s.quiet + 1;
  s.last = to;
  s.chain = jump && !crowned ? to : null;
  if (s.chain != null && slides(s).length) return;
  s.chain = null;
  s.turn = 3 - turn;
  if (!slides(s).length) s.result = turn;
  else if (s.quiet >= 36) s.result = 0;
}

const pits = (s, turn) => range(s.n).map(i => i + (turn - 1) * (s.n + 1));
function scatter(s, i) {
  const { board, n, turn } = s;
  const store = turn === 1 ? n : 2 * n + 1;
  const theirs = turn === 1 ? 2 * n + 1 : n;
  let seeds = board[i];
  board[i] = 0;
  while (seeds) {
    i = (i + 1) % board.length;
    if (i === theirs) continue;
    board[i]++;
    seeds--;
  }
  s.last = i;
  const opposite = 2 * n - i;
  s.taken = 0;
  if (board[i] === 1 && pits(s, turn).includes(i) && board[opposite]) {
    s.taken = board[i] + board[opposite];
    board[store] += s.taken;
    board[i] = board[opposite] = 0;
  }
  const rows = [pits(s, 1), pits(s, 2)];
  if (rows.some(row => row.every(pit => board[pit] === 0))) {
    rows.forEach((row, side) => row.forEach(pit => {
      board[n + side * (n + 1)] += board[pit];
      board[pit] = 0;
    }));
    s.result = compare(board[n], board.at(-1));
  }
  s.extra = i === store;
  if (!s.extra) s.turn = 3 - turn;
}

// Flood-fill both the connected stones and the distinct empty points that
// keep a group alive. Remove captures before testing the new stone's group.
function groupAt(board, n, start) {
  const stones = new Set([start]), air = new Set();
  for (const i of stones) {
    for (const j of neighbors(n, i, sides)) {
      if (!board[j]) air.add(j);
      else if (board[j] === board[start]) stones.add(j);
    }
  }
  return { stones, air };
}

function surround(s, i) {
  const board = s.board.slice();
  board[i] = s.turn;
  let captures = 0;
  for (const j of neighbors(s.n, i, sides)) {
    if (board[j] !== 3 - s.turn) continue;
    const group = groupAt(board, s.n, j);
    if (!group.air.size) {
      captures += group.stones.size;
      group.stones.forEach(at => { board[at] = 0; });
    }
  }
  const air = groupAt(board, s.n, i).air.size;
  if (!air || board.join('') === s.previous) return null;
  return { board, captures, air };
}

function diceValues(dice) {
  const counts = range(7).map(i => cellsOf(dice, i).length);
  const pair = counts.findLastIndex(n => n >= 2);
  const run = [1, 2, 3].some(i => counts.slice(i, i + 4).every(Boolean));
  return [sum(dice), Math.max(0, pair * 2), Math.max(...counts) >= 3 ? sum(dice) : 0,
    run ? 25 : 0, counts.includes(2) && counts.includes(3) ? 30 : 0, counts.includes(5) ? 50 : 0];
}
function roll(s) {
  s.board = s.board.map((v, i) => s.held[i] ? v : 1 + Math.floor(random(s) * 6));
  s.rolls++;
}

// With one unscored row, preserve the dice which can still build that hand.
// Holding every duplicate can otherwise force a zero with rolls to spare.
function lastHand(s, row, need) {
  const values = [...new Set(s.board)].sort((a, b) =>
    cellsOf(s.board, b).length - cellsOf(s.board, a).length || b - a);
  const keep = new Set();
  // A low total, pair or triple can already score points while guaranteeing
  // a loss. Keep only dice that still leave enough room to hit the target.
  if (row === 0 || (row === 2 && need <= 30 && cellsOf(s.board, values[0]).length >= 3)) {
    if (row === 2) {
      const face = values.find(v => 3 * v + 12 >= need);
      if (face) cellsOf(s.board, face).slice(0, 3).forEach(i => keep.add(i));
    }
    if (row === 0 || keep.size === 3) {
      let maximum = 30 - sum([...keep].map(i => 6 - s.board[i]));
      for (const i of range(5).sort((a, b) => s.board[b] - s.board[a])) {
        if (keep.has(i) || s.board[i] < 4 || maximum - (6 - s.board[i]) < need) continue;
        maximum -= 6 - s.board[i];
        keep.add(i);
      }
    }
  } else if (row === 1 && need <= 12) {
    const face = Math.max(...s.board);
    if (face * 2 >= need) keep.add(s.board.indexOf(face));
  } else if (row === 3) {
    const runs = [1, 2, 3].map(start => values.filter(v => v >= start && v < start + 4));
    const longest = runs.sort((a, b) => b.length - a.length)[0];
    longest.forEach(v => keep.add(s.board.indexOf(v)));
  } else {
    cellsOf(s.board, values[0]).slice(0, row === 4 ? 3 : 5).forEach(i => keep.add(i));
    if (row === 4) cellsOf(s.board, values[1]).slice(0, 2).forEach(i => keep.add(i));
  }
  const adjust = s.held.findIndex((held, i) => !!held !== keep.has(i));
  return adjust < 0 ? 'roll' : 'hold' + adjust;
}

function pegMoves(board, n, reverse = false) {
  const result = [];
  for (const i of cellsOf(board, 1)) {
    for (const [dx, dy] of sides) {
      const j = step(n, i, 2 * dx, 2 * dy);
      if (j >= 0 && !board[j] && board[(i + j) / 2] === (reverse ? 0 : 1)) result.push([i, j]);
    }
  }
  return result;
}
function pegJump(board, [from, to], reverse = false) {
  board[from] = 0;
  board[(from + to) / 2] = reverse ? 1 : 0;
  board[to] = 1;
}

function queensFit(board, n, at) {
  for (const i of cellsOf(board, 1)) {
    const dx = Math.abs(at % n - i % n);
    const dy = Math.abs(Math.floor(at / n) - Math.floor(i / n));
    if (!dx || !dy || dx === dy) return false;
  }
  return true;
}
function solveQueens(board, n, firstRow = 0) {
  for (let y = firstRow; y < n; y++) {
    if (board.slice(y * n, (y + 1) * n).includes(1)) continue;
    for (let i = y * n; i < (y + 1) * n; i++) {
      if (!queensFit(board, n, i)) continue;
      board[i] = 1;
      const result = solveQueens(board, n, y + 1);
      board[i] = 0;
      if (result) return result;
    }
    return null;
  }
  return board.slice();
}

// Prefixes of a complete knight's tour form progressively longer puzzles.
function knightRoute(s, length) {
  const { n } = s;
  const corners = [0, n - 1, n * (n - 1), n * n - 1];
  let stream = s, budget = 500;
  const route = [pick(stream, corners)];
  const options = i => neighbors(n, i, leaps).filter(j => !route.includes(j));
  function extend() {
    if (route.length === length) return true;
    if (--budget <= 0) return false;
    const next = shuffle(stream, options(route.at(-1)));
    next.sort((a, b) => options(a).length - options(b).length);
    for (const i of next) {
      route.push(i);
      if (extend()) return true;
      route.pop();
    }
    return false;
  }
  // Certain tie breaks lead into a very large dead end on a 7×7 board.
  // Fall back to a verified tour seed for all three sizes, still bounded.
  if (!extend()) {
    stream = { seed: 0 };
    budget = 500;
    route.length = 0;
    route.push(pick(stream, corners));
    extend();
  }
  return route;
}

function trail(s) {
  let a = Math.floor(random(s) * 7);
  const length = Math.min(11, 4 + s.level) + Math.min(4, Math.floor(s.level / 6));
  const tiles = [];
  while (tiles.length < length) {
    const options = range(7).filter(b => !tiles.some(pair => pair.includes(a) && pair.includes(b) && (a !== b || pair[0] === pair[1])));
    if (!options.length) {
      tiles.length = 0;
      a = (a + 1) % 7;
      continue;
    }
    const b = pick(s, options);
    tiles.push([a, b]);
    a = b;
  }
  s.trail = [tiles.shift()];
  s.board = shuffle(s, tiles.map(pair => random(s) < .5 ? pair.reverse() : pair));
}

export function clubRound(id, level, rng) {
  const s = { id, level, seed: Math.floor(rng() * 4294967296), turn: 1, result: null, last: null, ply: 0 };
  switch (id) {
    case 'noughts':
    case 'mill':
      s.n = 3;
      s.board = zeros(9);
      break;
    case 'draughts':
      s.n = level < 6 ? 6 : 8;
      s.board = range(s.n ** 2).map(i => {
        const y = Math.floor(i / s.n);
        if ((y + i) % 2 === 0) return 0;
        return y < s.n / 2 - 1 ? 2 : y > s.n / 2 ? 1 : 0;
      });
      s.quiet = 0;
      break;
    case 'sow':
      s.n = Math.min(6, 4 + Math.floor(level / 4));
      s.board = range(2 * s.n + 2).map(i => (i + 1) % (s.n + 1) ? level < 3 ? 3 : 4 : 0);
      break;
    case 'capture':
      s.n = level < 5 ? 5 : 7;
      s.board = zeros(s.n ** 2);
      s.score = [0, 0];
      s.target = Math.min(5, 1 + Math.floor(level / 2));
      break;
    case 'race':
      s.board = [0, 0, 0, 0];
      s.n = Math.min(6, 4 + Math.floor(level / 5));
      s.goal = 4 * s.n - 4;
      break;
    case 'dice':
      s.board = zeros(5);
      s.held = zeros(5);
      s.card = Array(6).fill(null);
      s.target = Math.min(72, 22 + 2 * level);
      s.rolls = 0;
      roll(s);
      break;
    case 'bones':
      trail(s);
      break;
    case 'knights': {
      s.n = level < 10 ? 5 : level < 18 ? 6 : 7;
      s.route = knightRoute(s, Math.min(s.n ** 2, 6 + 2 * level));
      s.board = range(s.n ** 2).map(i => s.route.includes(i) ? 0 : -1);
      s.last = s.route[0];
      s.board[s.last] = 1;
      break;
    }
    case 'queens':
      s.n = Math.min(8, 4 + Math.floor(level / 3));
      s.board = zeros(s.n ** 2);
      // A pre-placed queen is a clue, always drawn from a valid solution.
      if (level > 1 && level < 18) s.board[pick(s, cellsOf(solveQueens(s.board, s.n), 1))] = 1;
      break;
    case 'frogs': {
      const count = level >= 18 ? 5 : Math.min(4, 2 + Math.floor(level / 4));
      s.n = 2 * count + 1;
      s.board = [...Array(count).fill(1), 0, ...Array(count).fill(2)];
      break;
    }
    case 'pegs': {
      s.n = level < 7 ? 5 : 7;
      s.board = zeros(s.n ** 2);
      s.board[Math.floor(s.board.length / 2)] = 1;
      s.route = [];
      for (let i = 0; i < Math.min(20, 3 + level); i++) {
        const choices = pegMoves(s.board, s.n, true);
        if (!choices.length) break;
        const jump = pick(s, choices);
        pegJump(s.board, jump, true);
        s.route.unshift(jump.reverse());
      }
      break;
    }
  }
  return s;
}

export function clubMoves(s) {
  if (s.result != null) return [];
  const { id, board, n, turn } = s;
  switch (id) {
    case 'noughts': return cellsOf(board, 0);
    case 'mill':
      if (s.ply < 6) return cellsOf(board, 0);
      return cellsOf(board, turn).flatMap(i => neighbors(3, i, [...sides, ...diagonals])
        .filter(j => !board[j] && lines.some(line => line.includes(i) && line.includes(j))).map(j => [i, j]));
    case 'draughts': return slides(s);
    case 'sow': return pits(s, turn).filter(i => board[i]);
    case 'capture': return cellsOf(board, 0).filter(i => surround(s, i));
    case 'race': return !s.die ? ['roll'] : [turn * 2 - 2, turn * 2 - 1].filter(i => board[i] < s.goal);
    case 'dice':
      return [
        ...s.card.flatMap((v, i) => v == null ? [i] : []),
        ...(s.rolls < 3 ? range(5).map(i => 'hold' + i) : []),
        ...(s.rolls < 3 && !s.held.every(Boolean) ? ['roll'] : []),
      ];
    case 'bones': return board.flatMap((tile, i) => tile.includes(s.trail.at(-1)[1]) ? [i] : []);
    case 'knights': return neighbors(n, s.last, leaps).filter(i => !board[i]);
    case 'queens': return range(n * n).filter(i => board[i] || queensFit(board, n, i));
    case 'pegs': return pegMoves(board, n);
    case 'frogs': {
      const blank = board.indexOf(0);
      return range(n).filter(i => (board[i] === 1 && [1, 2].includes(blank - i)) ||
        (board[i] === 2 && [1, 2].includes(i - blank)));
    }
  }
}

export function clubAct(s, move) {
  const { board, turn, id } = s;
  s.ply++;
  s.last = move;
  switch (id) {
    case 'noughts':
    case 'mill': {
      const [from, to] = Array.isArray(move) ? move : [null, move];
      if (from != null) board[from] = 0;
      board[to] = turn;
      s.last = to;
      s.turn = 3 - turn;
      s.line = lineOf(board, turn);
      if (s.line) s.result = turn;
      else if (!clubMoves(s).length || s.ply >= 42) s.result = 0;
      break;
    }
    case 'draughts': draughtMove(s, move); break;
    case 'sow': scatter(s, move); break;
    case 'capture': {
      const next = surround(s, move);
      s.previous = board.join('');
      s.board = next.board;
      s.score[turn - 1] += next.captures;
      s.taken = next.captures;
      s.turn = 3 - turn;
      if (s.score[turn - 1] >= s.target) s.result = turn;
      else if (!clubMoves(s).length || s.ply >= 2 * board.length) s.result = compare(...s.score);
      break;
    }
    case 'race':
      if (move === 'roll') {
        s.die = 1 + Math.floor(random(s) * 6);
        break;
      }
      board[move] = Math.min(s.goal, board[move] + s.die);
      s.sent = false;
      for (const i of [4 - turn * 2, 5 - turn * 2]) {
        if (board[i] === board[move] && board[i] < s.goal) {
          board[i] = 0;
          s.sent = true;
        }
      }
      if (board[turn * 2 - 2] === s.goal && board[turn * 2 - 1] === s.goal) s.result = turn;
      s.rolled = s.die;
      s.die = 0;
      s.turn = 3 - turn;
      break;
    case 'dice':
      if (move === 'roll') roll(s);
      else if (typeof move === 'string') {
        const i = Number(move.slice(4));
        s.held[i] = 1 - s.held[i];
      } else {
        s.card[move] = diceValues(board)[move];
        if (!s.card.includes(null)) s.result = sum(s.card) >= s.target ? 1 : 2;
        else {
          s.rolls = 0;
          s.held.fill(0);
          roll(s);
        }
      }
      break;
    case 'bones': {
      const [tile] = board.splice(move, 1);
      s.trail.push(tile[0] === s.trail.at(-1)[1] ? tile : [tile[1], tile[0]]);
      if (!board.length) s.result = 1;
      break;
    }
    case 'knights':
      board[move] = s.ply + 1;
      if (!board.includes(0)) s.result = 1;
      break;
    case 'queens':
      board[move] = 1 - board[move];
      if (sum(board) === s.n) s.result = 1;
      break;
    case 'pegs':
      pegJump(board, move);
      s.last = move[1];
      if (sum(board) === 1) s.result = 1;
      break;
    case 'frogs':
      [board[board.indexOf(0)], board[move]] = [board[move], 0];
      if (board.every((v, i) => v === (i < (s.n - 1) / 2 ? 2 : i > (s.n - 1) / 2 ? 1 : 0))) s.result = 1;
      break;
  }
}

// Each domino is an edge. After the proposed play the remaining edges must
// still form an Euler trail beginning at the newly exposed end.
function dominoFinish(s, move) {
  const [a, b] = s.board[move];
  const start = a === s.trail.at(-1)[1] ? b : a;
  const edges = range(7).map(() => []);
  s.board.forEach(([u, v], i) => {
    if (i !== move) { edges[u].push(v); edges[v].push(u); }
  });
  const seen = new Set([start]);
  for (const u of seen) for (const v of edges[u]) seen.add(v);
  if (edges.some((list, n) => list.length && !seen.has(n))) return false;
  const odd = edges.filter(list => list.length % 2).length;
  return odd === 0 || (odd === 2 && edges[start].length % 2 === 1);
}

// Solitary puzzles can backtrack through a wrong turn. Look for a finish
// from the current position before suggesting Undo. Bound work on large tours.
function solvePuzzle(s) {
  if (s.id === 'pegs') {
    // Independent jumps can be played out of order. Try the remaining
    // route, skipping already played jumps, before budgeted backtracking.
    for (let start = s.ply; start >= 0; start--) {
      const board = s.board.slice();
      let first;
      for (const jump of s.route.slice(start)) {
        const [i, j] = jump;
        if (!board[i] || !board[(i + j) / 2] || board[j]) continue;
        first ??= jump;
        pegJump(board, jump);
      }
      if (first && sum(board) === 1) return first;
    }
  }
  const seen = new Set();
  let budget = 12000;
  function visit(position) {
    const { board, id, last } = position;
    const key = board.join(',') + (id === 'knights' ? '/' + last : '');
    if (--budget < 0 || seen.has(key)) return null;
    seen.add(key);
    const moves = clubMoves(position);
    if (id === 'knights') {
      const choices = i => neighbors(position.n, i, leaps).filter(j => !board[j]).length;
      moves.sort((a, b) => choices(a) - choices(b));
      const next = position.route[position.ply + 1];
      if (moves.includes(next) && position.route.slice(position.ply + 1).every(i => !board[i])) return next;
    }
    if (id === 'pegs') {
      const route = position.route[position.ply];
      if (route && moves.some(move => move[0] === route[0] && move[1] === route[1])) {
        const check = board.slice();
        if (position.route.slice(position.ply).every(([i, j]) => {
          if (!check[i] || !check[(i + j) / 2] || check[j]) return false;
          pegJump(check, [i, j]);
          return true;
        })) return route;
      }
    }
    for (const move of moves) {
      if (budget < 0) break;
      const next = { ...position, board: board.slice() };
      clubAct(next, move);
      if (next.result === 1 || visit(next) != null) return move;
    }
    return null;
  }
  return visit(s);
}

// Evaluate from the original player's point of view. A jump or store bonus
// can leave that player on move, so alternate only when the rules do.
function boardValue(s, player) {
  const { id, n, board } = s;
  const sign = v => owner(v) === player ? 1 : -1;
  if (id === 'sow') {
    const stores = board[n] - board.at(-1);
    const seeds = sum(board.slice(0, n)) - sum(board.slice(n + 1, -1));
    return (player === 1 ? 1 : -1) * (12 * stores + seeds) + sign(s.turn) * 8;
  }
  if (id === 'draughts') {
    let score = 0;
    board.forEach((piece, i) => {
      if (!piece) return;
      const y = Math.floor(i / n);
      const rank = owner(piece) === 1 ? n - 1 - y : y;
      const center = n - Math.abs(i % n - n / 2) - Math.abs(y - n / 2);
      score += sign(piece) * (piece > 3 ? 170 + center : 100 + rank * 3 + (rank === 0 ? 5 : 0));
    });
    return score + (s.chain != null ? sign(s.turn) * 85 : 0);
  }
  let score = board[4] ? 3 * sign(board[4]) : 0;
  for (const line of lines) {
    const mine = line.filter(i => board[i] === player).length;
    const theirs = line.filter(i => board[i] === 3 - player).length;
    if (!theirs) score += mine * mine;
    if (!mine) score -= theirs * theirs;
  }
  return score;
}

function forecast(s, moves, stream) {
  const depth = Math.min(7, 1 + Math.floor((s.level - 2) / 4));
  let budget = Math.min(1050, 42 * s.level);
  function visit(position, nextMove, left, alpha, beta) {
    if (--budget < 0) return 0;
    const next = { ...position, board: position.board.slice() };
    clubAct(next, nextMove);
    if (next.result != null) return !next.result ? 0 : (next.result === s.turn ? 1 : -1) * (10000 + left);
    if (left === 1) return boardValue(next, s.turn);
    const maximize = next.turn === s.turn;
    let value = maximize ? -Infinity : Infinity;
    for (const reply of clubMoves(next)) {
      const score = visit(next, reply, left - 1, alpha, beta);
      value = maximize ? Math.max(value, score) : Math.min(value, score);
      if (maximize) alpha = Math.max(alpha, value);
      else beta = Math.min(beta, value);
      if (alpha >= beta || budget < 0) break;
    }
    return value;
  }
  // Iterate by depth and keep the last *complete* result when the shared
  // node allowance runs out. Search the previous best move first next time.
  const choices = moves.map(move => ({ move, tie: random(stream) }));
  let best = choices[0];
  for (let left = 1; left <= depth; left++) {
    let high = -Infinity;
    for (const option of choices) {
      option.value = option.tie + visit(s, option.move, left, high - option.tie, Infinity);
      if (budget < 0) return best.move;
      high = Math.max(high, option.value);
    }
    choices.sort((a, b) => b.value - a.value);
    best = choices[0];
    if (high >= 10000) break;
  }
  return best.move;
}

// A single free point can put a whole connected group at risk. Count the
// stones on either side of that point, rather than just immediate captures.
function stoneValue(s, play) {
  const { n, turn, score, target } = s;
  if (score[turn - 1] + play.captures >= target) return 10000;
  let value = play.captures * 100;
  const seen = new Set();
  play.board.forEach((side, i) => {
    if (!side || seen.has(i)) return;
    const { stones, air } = groupAt(play.board, n, i);
    stones.forEach(at => seen.add(at));
    if (air.size === 1) {
      const loses = score[2 - turn] + stones.size >= target;
      value += side === turn ? (loses ? -5000 : -95 * stones.size) : 34 * stones.size;
    } else if (s.level >= 10) value += (side === turn ? 1 : -1) * Math.min(5, air.size) * stones.size;
  });
  return value;
}

// Account for all six possible rolls. The opponent never peeks at the
// seeded die to choose which runner to move.
function raceValue(s, player) {
  const lead = p => s.board.slice(2 * p - 2, 2 * p).reduce((v, at) => v + at + (at === s.goal ? 3 : 0), 0);
  if (s.result) return s.result === player ? 1000 : -1000;
  const progress = lead(player) - lead(3 - player);
  if (s.turn === player || s.level < 10) return progress;
  return sum(range(6).map(i => {
    const option = { ...s, die: i + 1 };
    return Math.min(...clubMoves(option).map(move => {
      const next = { ...option, board: option.board.slice() };
      clubAct(next, move);
      return raceValue(next, player);
    }));
  })) / 6;
}

function evaluateMove(s, move) {
  const { board, turn, id, n } = s;
  if (id === 'capture') {
    const play = surround(s, move);
    if (s.level >= 6) return stoneValue(s, play);
    const block = surround({ ...s, turn: 3 - turn }, move);
    const pressure = neighbors(n, move, sides).filter(i => board[i] === 3 - turn).length;
    return play.captures * 40 + (block?.captures || 0) * 20 + pressure * 2 + Math.min(3, play.air) - (play.air === 1 ? 6 : 0);
  }
  const next = copy(s);
  clubAct(next, move);
  if (next.result === turn) return 1000;
  if (next.result === 3 - turn) return -1000;
  if (id === 'race') return s.level >= 6 ? raceValue(next, turn)
    : (next.sent ? 50 : 0) + (next.board[move] === s.goal ? 25 : 0) + board[move];
  if (id === 'sow') {
    const store = turn === 1 ? n : 2 * n + 1;
    return next.board[store] - board[store] + (next.extra ? 3 : 0);
  }
  if (id === 'draughts') {
    const [from, to] = move;
    const king = next.board[to] > board[from];
    const vulnerable = !next.chain && slides(next).some(([a, b]) => (a + b) / 2 === to && Math.abs(a - b) > n + 1);
    return (king ? 5 : 0) + (next.chain != null ? 4 : 0) - (vulnerable ? 3 : 0);
  }
  const replyWins = clubMoves(next).some(reply => {
    const after = copy(next);
    clubAct(after, reply);
    return after.result === 3 - turn;
  });
  return (replyWins ? -10 : 0) + (next.last === 4 ? 1 : 0);
}

export function clubAdvice(s, computer = false) {
  const moves = clubMoves(s);
  if (!moves.length) return null;
  if (s.id === 'queens') {
    const solution = solveQueens(s.board.slice(), s.n);
    if (solution) return solution.findIndex((value, i) => value && !s.board[i]);
    const existing = cellsOf(s.board, 1);
    return existing.find(i => {
      const board = s.board.slice();
      board[i] = 0;
      return solveQueens(board, s.n);
    }) ?? existing.at(-1);
  }
  if (s.id === 'bones') return moves.find(move => dominoFinish(s, move)) ?? null;
  if (['pegs', 'knights', 'frogs'].includes(s.id)) return solvePuzzle(s);
  if (s.id === 'dice') {
    const values = diceValues(s.board);
    const ranked = moves.filter(i => typeof i === 'number').sort((a, b) => values[b] - values[a] || b - a);
    if (ranked.length === 1 && s.rolls < 3) {
      const row = ranked[0], need = s.target - sum(s.card);
      if (values[row] >= need) return row;
      if (!values[row] || need <= [30, 12, 30][row]) return lastHand(s, row, need);
    }
    if (!moves.includes('roll') || values[ranked[0]] >= 20) return ranked[0];
    const repeated = s.board.findIndex((v, i) => !s.held[i] && cellsOf(s.board, v).length > 1);
    return repeated < 0 ? 'roll' : 'hold' + repeated;
  }
  if (moves.length === 1) return moves[0];
  const stream = computer && s.id !== 'race' ? s : { ...s };
  // A forced runner move and a choice between two runners must leave the
  // same die on the next turn. Keep AI tie breaks off the die's stream.
  if (s.id === 'race') stream.seed ^= Math.imul(s.ply + 1, 2654435761);
  // Perfect play can force endless draws on a small grid. Keep an occasional
  // opening there while gradually retiring random moves in the larger games.
  const floor = s.id === 'noughts' || s.id === 'mill' ? .07 : 0;
  const chance = s.level <= 5 ? Math.max(.14, .82 - .16 * s.level) : Math.max(floor, .17 - .007 * s.level);
  if (computer && random(stream) < chance) return pick(stream, moves);
  if (s.level >= 6 && ['noughts', 'mill', 'sow', 'draughts'].includes(s.id)) return forecast(s, moves, stream);
  return moves.map(move => ({ move, score: evaluateMove(s, move) + random(stream) }))
    .sort((a, b) => b.score - a.score)[0].move;
}

const playerNames = [['شما', 'You'], ['رایانه', 'Computer']];
const help = ['راهنمایی', 'Hint'];
const undo = ['برگردان', 'Undo'];
const replay = ['دوباره بازی کنید', 'Play again'];
const drawLabel = ['مساوی شد.', 'It’s a draw.'];
const lostLabel = ['این دور رایانه برد.', 'The computer won this round.'];
const solo = ['frogs', 'pegs', 'knights', 'queens', 'bones'];
const scoreLabel = [['جمع همه', 'Total'], ['بزرگ‌ترین جفت', 'Best pair'], ['سه یکسان', 'Three alike'],
  ['چهار پیاپی', 'Run of four'], ['سه و دو', 'Full house'], ['پنج یکسان', 'Five alike']];
const el = (name, ...children) => h('div', { class: 'club-' + name }, children);
const pill = (...children) => h('span', { class: 'club-pill' },
  children.map(part => typeof part === 'string' ? h('span', {}, part) : part));
const small = (text) => h('span', { class: 'club-small' }, text);
const act = (label, click, cls = '', attrs = {}) =>
  h('button', { type: 'button', class: 'club-act ' + cls, onClick: click, ...attrs }, label);

function counter(side, value = '') {
  return h('span', { class: 'club-counter', 'data-side': side, 'aria-hidden': 'true' }, value);
}
// Hand-drawn marks remain sharp even on the small, late-game boards.
function artwork(name, body, box = '0 0 72 72') {
  const art = svg('svg', { class: 'club-' + name, viewBox: box, 'aria-hidden': 'true', focusable: 'false' });
  art.innerHTML = body;
  return art;
}
const crown = () => artwork('crown', '<title>♛</title><g stroke="#522b27" stroke-linejoin="round" stroke-width="3">'+
  '<path fill="#f4ab3c" d="M12 21L25 32 36 12 47 32 60 21 53 51H19Z"/>'+
  '<path fill="#ffdb78" d="M18 49H54L58 59H14Z"/><path fill="#0c6967" d="M36 27L42 35 36 43 30 35Z"/>'+
  '<g fill="#fff0b5"><circle cx="11" cy="19" r="5"/><circle cx="36" cy="11" r="5"/><circle cx="61" cy="19" r="5"/></g></g>');
const horse = () => artwork('horse','<g stroke="#1c3039" stroke-linejoin="round" stroke-width="3">'+
  '<path fill="#0d635e" d="M18 54Q38 41 30 32L18 42 8 35 14 22 24 16 26 7 35 13 43 8 43 17Q62 25 55 54Z"/>'+
  '<path fill="#473025" d="M35 16Q60 18 61 44L55 39 53 48Q54 23 35 16"/>'+
  '<path fill="#eeb35a" d="M16 53H57L61 62H11Z"/><path fill="none" stroke="#f6d78c" d="M20 20L26 36M32 29Q43 26 45 21"/>'+
  '<circle fill="#fff6d8" cx="30" cy="22" r="3"/></g>');
function markPiece(side) {
  const path = side === 1 ? 'M17 17L55 55M17 55L55 17' : 'M36 12A24 24 0 1 1 35.99 12';
  return artwork('mark','<title>'+(side === 1 ? '×' : '○')+'</title><g fill="none" stroke-linecap="round"><path d="'+path+'" stroke="'+
    (side === 1 ? '#073d43' : '#963610')+'" stroke-width="14"/><path transform="translate(0,-1)" d="'+path+
    '" stroke="'+(side === 1 ? '#1b9389' : '#e6753a')+'" stroke-width="9"/><path transform="translate(-1,-3)" d="'+path+
    '" stroke="#fff0bb" stroke-opacity=".7" stroke-width="2"/></g>');
}
function scores(ctx, pair) {
  return el('scores', playerNames.map((name, i) => pill(counter(i + 1), ctx.t(name), ctx.num(pair[i]))));
}

function pips(value) {
  const indices = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]][value];
  return h('span', { class: 'club-pips', 'aria-hidden': 'true' }, indices.map(i =>
    h('i', { style: { gridArea: (1 + Math.floor(i / 3)) + ' / ' + (1 + i % 3) } })));
}

// Dragging a checker, peg or mill counter is one move, just like tapping
// its two squares. An abandoned drag never selects the starting square.
function dragCounters(grid, cells, { moves, apply }) {
  let drag, suppress = false;
  for (const [from] of moves) cells[from].classList.add('club-grab');
  grid.addEventListener('click', event => {
    if (suppress && event.detail) event.stopPropagation();
  }, true);
  grid.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0) return;
    suppress = false;
    const cell = e.target.closest('.club-grab');
    if (!cell) return;
    const options = moves.filter(([from]) => cells[from] === cell);
    cell.setPointerCapture(e.pointerId);
    drag = { cell, options, id: e.pointerId, x: e.clientX, y: e.clientY };
  };
  function destination(e) {
    const at = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-cell]');
    return drag.options.find(([, to]) => cells[to] === at);
  }
  grid.onpointermove = e => {
    if (drag?.id !== e.pointerId) return;
    const { cell, options, x, y } = drag;
    const dx = e.clientX - x, dy = e.clientY - y;
    if (!suppress && Math.hypot(dx, dy) < 8) return;
    suppress = true;
    cell.classList.add('club-lift');
    cell.firstElementChild.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
    const target = destination(e);
    for (const [, to] of options) {
      cells[to].classList.add('club-reach');
      cells[to].classList.toggle('club-over', to === target?.[1]);
    }
  };
  grid.onpointerup = grid.onpointercancel = grid.onlostpointercapture = e => {
    if (drag?.id !== e.pointerId) return;
    const move = suppress && e.type === 'pointerup' && destination(e);
    const { cell, options } = drag;
    drag = null;
    if (!suppress) return;
    cell.firstElementChild.style.transform = '';
    cell.classList.remove('club-lift');
    for (const [, to] of options) cells[to].classList.remove('club-reach','club-over');
    if (move && grid.isConnected) apply(move, cells[move[1]]);
  };
}

function grid(s, ctx, view) {
  const { board, n, id, last } = s;
  const { t, num } = ctx;
  const { selected, moves, control } = view;
  const two = id === 'pegs' || id === 'draughts' || (id === 'mill' && s.ply >= 6);
  const cells = board.map((value, i) => {
    const from = two && moves.some(m => m[0] === i);
    const pair = two && moves.find(m => m[0] === selected && m[1] === i);
    const allowed = two ? from || !!pair : moves.includes(i);
    const side = owner(value);
    const name = t(playerNames[side - 1] || ['خالی', 'Empty']);
    let mark = null;
    let label = name;
    const row = Math.floor(i / n), col = i % n;
    const pos = t(['ردیف ', 'Row ']) + num(row + 1) + t(['، ستون ', ', column ']) + num(col + 1);
    const attrs = { 'data-cell': i, 'data-side': side, 'data-dark': (row + col) % 2 === 1, 'data-last': i === last,
      'data-chosen': i === selected, 'data-win': s.line?.includes(i), 'data-hole': value === -1 };
    if (id === 'noughts') {
      mark = value ? markPiece(value) : null;
      label = value ? name + ' ' + (value === 1 ? '×' : '○') : name;
    } else if (id === 'queens') {
      mark = value ? crown() : allowed ? h('span',{class:'club-jewel'}) : null;
      label = value ? t(['برداشتن وزیر', 'Remove queen']) : t(['خالی', 'Empty']);
    } else if (id === 'knights') {
      mark = value > 0 ? (i === last ? horse() : h('span',{class:'club-visited'},num(value))) : '';
      label = value === -1 ? t(['بیرون', 'Off the path']) : value > 0
        ? (i === last ? t(['اسب', 'Knight']) : num(value)) : t(['خالی', 'Empty']);
    } else if (id === 'pegs') {
      mark = value ? counter(1) : h('span', { class: 'club-hole' });
      label = t(value ? ['مهره', 'Peg'] : ['حفره', 'Hole']);
    } else if (value) {
      mark = counter(side, value > 3 ? crown() : '');
      if (value > 3) label = name + ' ' + t(['شاه', 'King']);
    }
    if (pair || (id === 'knights' && allowed)) {
      mark = h('span', { class: 'club-target', 'aria-hidden': 'true' });
      label = t(['حرکت به اینجا', 'Move here']);
    }
    attrs['aria-label'] = pos + '. ' + label;
    return control(i, mark, allowed, 'club-cell', attrs, pair || i, !!from);
  });
  const grid = h('div', { class: 'club-grid', style: '--cols:' + n, dir: 'ltr' }, cells);
  if (two && moves.length) dragCounters(grid, cells, view);
  if (s.line) {
    const [start,,end] = s.line;
    grid.append(svg('svg',{class:'club-win-line',viewBox:'0 0 300 300','aria-hidden':'true'},
      svg('line',{x1:50+start%3*100,y1:50+Math.floor(start/3)*100,x2:50+end%3*100,
        y2:50+Math.floor(end/3)*100,stroke:'#fff7ce','stroke-width':7,'stroke-linecap':'round'})));
  }
  return grid;
}

function seedBoard(s, ctx, view) {
  const { t, num } = ctx;
  const { board, n } = s;
  function pit(i, store, side) {
    const title = t(playerNames[side - 1]) + ' · ' + t(store ? ['انبار', 'Store'] : ['گودال', 'Pit']) + ' ' + num(i + 1) + ' · ' + num(board[i]);
    return view.control(i, [
      h('span', { class: 'club-seeds', 'aria-hidden': 'true' }, range(Math.min(store?14:8, board[i])).map(() => h('i'))),
      h('strong',{},num(board[i])),
    ], view.moves.includes(i), 'club-pit', { 'aria-label': title, 'data-store': store, 'data-player': side, 'data-last': s.last === i });
  }
  return h('div', { class: 'club-seed-board', style: '--cols:' + n, dir: 'ltr' },
    pit(2 * n + 1, true, 2), pits(s, 2).reverse().map(i => pit(i, false, 2)),
    pit(n, true, 1), pits(s, 1).map(i => pit(i, false, 1)));
}

function domino(tile, num) {
  return h('span', { class: 'club-domino', 'aria-label': tile.map(num).join(' · '), role: 'img' }, tile.map(pips));
}

function diceBoard(s, ctx, view) {
  const { t, num } = ctx;
  const values = diceValues(s.board);
  return [
    el('dice-row', s.board.map((v, i) => view.control('hold' + i, [pips(v), small(s.held[i] ? t(['نگه دار', 'Held']) : num(v))],
      s.rolls < 3, 'club-die', { 'aria-pressed': String(!!s.held[i]), 'aria-label': t(['تاس ', 'Die ']) + num(i + 1) + ' · ' + num(v) }))),
    view.control('roll', t(['پرتاب دوباره', 'Roll again']) + ' · ' + num(3 - s.rolls), view.moves.includes('roll'), 'club-primary'),
    el('scorecard', s.card.map((value, i) => view.control(i,
      [t(scoreLabel[i]), h('strong', {}, value == null ? '+' + num(values[i]) : '✓ ' + num(value))],
      value == null, 'club-category', { 'data-scoring': value == null && values[i] > 0 }))),
  ];
}

function raceBoard(s, ctx, view) {
  const { t, num } = ctx;
  const { n, board, goal } = s;
  const track = [
    ...range(n), ...range(n - 1).map(i => (i + 2) * n - 1),
    ...range(n - 1).map(i => n * n - 2 - i), ...range(n - 2).map(i => (n - 2 - i) * n),
  ];
  const targets = s.die && s.turn === 1 ? view.moves.map(move => Math.min(goal,board[move]+s.die)) : [];
  const race = h('div', { class: 'club-raceway', dir: 'ltr', style: '--cols:' + n },
    track.map((at, i) => {
      const here = cellsOf(board, i);
      return h('div', { class: 'club-step', style: { gridArea: (1 + Math.floor(at / n)) + ' / ' + (at % n + 1) },
        'data-full': here.length > 1, 'data-last': here.includes(s.last), 'data-goal': targets.includes(i) },
        here.length ? here.map(player => counter(player < 2 ? 1 : 2, num(player % 2 + 1))) : (i ? num(i) : '⚑'));
    }),
    h('div', { class: 'club-center', style: { gridArea: '2 / 2 / ' + n + ' / ' + n } },
      s.die || s.rolled ? pips(s.die || s.rolled) : artwork('flag',
        '<circle cx="36" cy="36" r="32" fill="#fff0c7" stroke="#eab459" stroke-width="3"/>'+
        '<path d="M24 16V56M16 56H34" fill="none" stroke="#393634" stroke-width="5" stroke-linecap="round"/>'+
        '<path d="M26 17Q31 12 40 18T56 18V40Q46 46 40 40T26 39Z" fill="#c1552a"/>'+
        '<path d="M27 27Q31 22 40 28T55 28" stroke="#fff8e1" fill="none" stroke-width="4"/>'),
      small(t(['پایان ', 'Finish ']) + num(goal))));
  const buttons = s.die ? [2 * s.turn - 2, 2 * s.turn - 1].map(i => view.control(i, [counter(s.turn, num(i % 2 + 1)),
    board[i] === goal ? '✓' : num(board[i]) + ' → ' + num(Math.min(goal, board[i] + s.die))],
    view.moves.includes(i), 'club-runner', { dir: 'ltr' }))
    : view.control('roll', t(['تاس بیندازید', 'Roll the die']), view.moves.includes('roll'), 'club-primary');
  return [race, el('actions', buttons)];
}

// The rules still operate on one ordered row. Bend that row between the
// banks so the large touch targets and their jump paths fit a narrow phone.
const pondRoutes = {
  5:  [[24,82],[74,72],[50,51],[25,31],[73,19]],
  7:  [[23,88],[68,82],[79,61],[50,51],[21,41],[32,20],[77,14]],
  9:  [[18,87],[50,85],[81,79],[75,59],[50,51],[24,43],[19,23],[51,17],[82,15]],
  11: [[23,91],[66,89],[79,71],[35,69],[17,49],[50,51],[83,53],[65,33],[21,31],[34,13],[77,11]],
};

function frogBoard(s, { t, num }, view) {
  const pads = pondRoutes[s.board.length];
  const blank = s.board.indexOf(0);
  const [tx,ty] = pads[blank];
  // Keep the trail under the artwork and out of the movement observer.
  const trail = svg('svg',{class:'club-trail-water',viewBox:'0 0 100 100',preserveAspectRatio:'none','aria-hidden':'true'});
  for (let i=1;i<pads.length;i++) {
    const [x,y]=pads[i-1], [x2,y2]=pads[i];
    const bend = i%2 ? .11 : -.11;
    const cx = (x+x2)/2 + (y2-y)*bend, cy = (y+y2)/2 - (x2-x)*bend;
    trail.append(svg('path',{d:'M'+x+' '+y+' Q'+cx+' '+cy+' '+x2+' '+y2,
      'vector-effect':'non-scaling-stroke'}));
  }
  const buttons = s.board.map((side,i) => {
    const [x,y]=pads[i], movable=view.moves.includes(i);
    const aim = movable ? pads[blank] : pads[i+(side===1?1:-1)];
    const mirror = aim && (side===1 ? aim[0]<x : aim[0]>x);
    const label = t(['برگ ', 'Pad ']) + num(i+1) + ' · ' +
      t(side ? side===1 ? ['قورباغهٔ سبز','Green frog'] : ['قورباغهٔ طلایی','Golden frog'] : ['خالی','Empty']);
    const move = Math.abs(i-blank)===2 ? ['پرش به برگ ', 'Jump to pad '] : ['رفتن به برگ ', 'Step to pad '];
    return view.control(i, [
      h('span',{class:'club-lily','aria-hidden':'true'}),
      side ? h('span',{class:'club-frog','aria-hidden':'true'},
        h('span',{class:'club-frog-face','data-mirror':!!mirror})) :
        h('span',{class:'club-vacant','aria-hidden':'true'}),
      movable && h('span',{class:'club-hop','aria-hidden':'true',
        style:'--aim:'+Math.atan2((ty-y)*1.45,tx-x)+'rad'},
        svg('svg',{viewBox:'0 0 36 32'},svg('path',{d:'M3 12H20L14 6L19 1L34 16L19 31L14 26L20 20H3Z'}))),
    ],movable,'club-pad',{
      'data-side':side,
      'aria-label':label+(movable?' · '+t(move)+num(blank+1):''),
      style:'left:'+x+'%;top:'+y+'%',
    });
  });
  return h('div',{class:'club-pond',dir:'ltr','data-count':pads.length},trail,buttons);
}

function summary(s, { t, num }) {
  const { board, id } = s;
  const count = (a, b) => num(a) + ' / ' + num(b);
  const track = (label,text,progress) => {
    const item = pill(t(label), text);
    item.classList.add('club-progress');
    item.style.setProperty('--progress', Math.min(100,100*progress)+'%');
    return item;
  };
  switch (id) {
    case 'dice':
      return el('scores', track(['امتیاز', 'Score'], num(sum(s.card)),sum(s.card)/s.target), pill(t(['هدف', 'Target']), num(s.target)));
    case 'sow': return scores({ t, num }, [board[s.n], board.at(-1)]);
    case 'draughts': return scores({ t, num }, [1, 2].map(p => board.filter(v => owner(v) === p).length));
    case 'race': return scores({ t, num }, [0, 2].map(i => board.slice(i, i + 2).filter(v => v === s.goal).length));
    case 'capture': return el('scores', playerNames.map((name,i)=>pill(counter(i+1),t(name),count(s.score[i],s.target))));
    case 'pegs': return track(['مهره‌های باقی‌مانده', 'Pegs left'],num(sum(board)),s.ply/s.route.length);
    case 'knights': return track(['خانه‌های طی‌شده', 'Visited'],count(s.ply+1,s.route.length),(s.ply+1)/s.route.length);
    case 'queens': return track(['وزیرها', 'Queens'],count(sum(board),s.n),sum(board)/s.n);
    case 'bones': return track(['باقی‌مانده', 'Tiles left'],num(board.length),s.ply/(s.ply+board.length));
    case 'frogs': return pill(t(['حرکت‌ها', 'Moves']), num(s.ply));
    case 'noughts':
      return el('scores', pill(markPiece(1), t(playerNames[0])), pill(markPiece(2), t(playerNames[1])));
    case 'mill': return el('scores',playerNames.map((name,i)=>pill(counter(i+1),t(name),count(cellsOf(board,i+1).length,3))));
    default: return el('scores', playerNames.map((name, i) => pill(counter(i + 1), t(name))));
  }
}

function prompt(s, { t, num }, selected, noMove, hint) {
  if (s.result != null) return t(s.result === 1 ? ['شما بردید!', 'You won!'] : s.result === 0 ? drawLabel :
    s.id === 'dice' ? ['این بار به هدف نرسیدید.', 'Just short of the target.'] : lostLabel);
  if (s.turn === 2) return s.taken ? t(['تعداد گرفته‌شدهٔ شما ', 'You captured ']) + num(s.taken)
    : t(['نوبت رایانه است…', 'Computer’s turn…']);
  if (noMove || hint === 'undo') return t(['یک حرکت برگردید و راه دیگری را امتحان کنید.', 'Undo a move to try another path.']);
  if (selected != null) return t(['حالا جای علامت‌دار را انتخاب کنید.', 'Now choose a marked destination.']);
  if (hint != null) return t(['پیشنهاد ما با ستاره مشخص شده است.', 'The star shows a suggested move.']);
  if (s.taken) return t(['رایانه گرفت ', 'Computer captured ']) + num(s.taken) + t(['. نوبت شماست.', '. Your turn.']);
  switch (s.id) {
    case 'noughts': return t(['نوبت شماست. ضربدر بگذارید.', 'Your turn. Place a cross.']);
    case 'mill': return t(s.ply < 6 ? ['مهره‌ای روی نقطهٔ خالی بگذارید.', 'Place a counter on an empty dot.'] :
      ['مهره‌ای را برای جابه‌جایی انتخاب کنید.', 'Choose a counter to slide.']);
    case 'draughts':
      if (s.chain != null) return t(['با همان مهره دوباره بپرید.', 'Jump again with the same piece.']);
      return t(slides(s).some(([a, b]) => Math.abs(a - b) > s.n + 1)
        ? ['باید بپرید. یک مهره انتخاب کنید.', 'A jump is available. Choose a piece to jump.']
        : ['مهره‌ای برای حرکت انتخاب کنید.', 'Choose a piece to move.']);
    case 'sow': return t(s.extra ? ['دوباره بازی کنید. یکی از گودال‌های پایین را بزنید.', 'Go again. Choose a bottom pit.'] :
      ['یکی از گودال‌های پایین را بزنید.', 'Choose a bottom pit. Your store is on the right.']);
    case 'capture': return t(['با بستن راه‌های مهره‌های حریف، آن‌ها را بگیرید.', 'Surround the golden stones.']);
    case 'race': return t(s.die ? ['یک مهره برای حرکت انتخاب کنید.', 'Choose a runner to move.'] :
      s.sent ? ['به آغاز برگشتید. تاس بیندازید.', 'Sent back to start. Roll again.'] :
        ['هر دو مهره را به پایان برسانید.', 'Bring both runners home.']);
    case 'dice': return t(s.rolls === 3 || s.held.every(Boolean) ? ['یک ردیف امتیاز را انتخاب کنید.', 'Choose a scoring row.'] :
      ['تاس‌ها را نگه دارید یا امتیاز بگیرید.', 'Tap dice to hold them, or pick a score.']);
    case 'bones': return t(['مهرهٔ بعدی باید این عدد را داشته باشد', 'Match the open end']) + ' · ' + num(s.trail.at(-1)[1]);
    case 'frogs': return t(['قورباغه‌ای را که فلش دارد بزنید.', 'Tap a frog with an arrow.']);
    case 'knights': return t(['یک خانهٔ علامت‌دار را برای اسب انتخاب کنید.', 'Choose a marked square for the knight.']);
    case 'queens': return t(['وزیر را روی نقطه بگذارید یا برای برداشتن لمس کنید.', 'Place a queen on a dot. Tap a queen to remove it.']);
    case 'pegs': return t(['یک مهره برای پرش انتخاب کنید.', 'Choose a peg to jump.']);
  }
}

function boardGame(id, ctx) {
  const { t, num, root, rng, state, sound, save, win } = ctx;
  const restored = state?.position?.id === id;
  const level = restored ? state.position.level : ctx.level;
  let s = restored ? copy(state.position) : clubRound(id, level, rng);
  let history = restored && state.history ? state.history.slice() : [];
  let selected = restored ? state.selected ?? null : null;
  let timer, stopped = false, hint = null, keyboard = null;
  const stage = el('stage');
  const status = h('p', { class: 'club-prompt', role: 'status', 'aria-live': 'polite' });
  const wrap = h('div', { class: 'club-game club-' + id }, status, stage);
  root.replaceChildren(wrap);

  function persist() {
    save({ position: copy(s), history: history.slice(), selected });
  }
  function apply(move, button) {
    if (stopped || s.result != null) return;
    if (s.turn === 1 && !(id === 'dice' && String(move).startsWith('hold'))) {
      history.push(copy(s));
      if (history.length > 48) history.shift();
    }
    const actor = s.turn;
    const wasRunner = id === 'race' && move !== 'roll';
    clubAct(s, move);
    if (s.result === 2) ctx.assist?.('retry');
    else if (s.result === 0 || (s.result == null && solo.includes(id) && !clubMoves(s).length)) ctx.assist?.('miss');
    const good = s.result === 1 || s.taken || (id === 'dice' && typeof move === 'number' && s.card[move]) ||
      (id === 'draughts' && Math.abs(move[0] - move[1]) > s.n + 1) || (wasRunner && s.sent);
    selected = null;
    hint = null;
    sound?.(actor === 2 ? 'turn' : good ? 'good' : 'tap');
    if (button && good) {
      const rect = button.getBoundingClientRect();
      ctx.burst?.(rect.left + rect.width / 2, rect.top + rect.height / 2, 'spark');
    }
    persist();
    draw();
  }
  function draw() {
    const done = s.result != null;
    const moves = s.turn === 1 ? clubMoves(s) : [];
    let first = true;
    function control(key, mark, allowed, cls, attrs = {}, move = key, from = false) {
      const enabled = allowed && !done && s.turn === 1;
      const suggested = Array.isArray(hint) ? key === hint[selected === hint[0] ? 1 : 0] : key === hint;
      const button = act(mark, (event) => {
        if (!stage.contains(button) || stopped || !enabled) return;
        keyboard = event.detail === 0 ? String(key) : null;
        if (from) {
          selected = selected === key ? null : key;
          if (hint?.[0] !== selected) hint = null;
          sound?.('tap');
          persist();
          draw();
        } else apply(move, button);
      }, cls + (enabled && first ? ' club-first' : ''), {
        'data-move': key, 'data-advice': suggested, disabled: !enabled, ...attrs,
      });
      if (enabled) first = false;
      return button;
    }
    const view = { moves, selected, control, apply };
    let board;
    switch (id) {
      case 'dice': board = diceBoard(s, ctx, view); break;
      case 'sow': board = seedBoard(s, ctx, view); break;
      case 'race': board = raceBoard(s, ctx, view); break;
      case 'frogs': board = frogBoard(s, ctx, view); break;
      case 'bones':
        board = [
          h('div', { class: 'club-trail', dir: 'ltr' }, s.trail.map(tile => domino(tile, num))),
          h('div', { class: 'club-hand', dir: 'ltr', 'aria-label': t(['مهره‌های شما','Your tiles']), role:'group' }, s.board.map((tile, i) =>
            control(i, domino(tile, num), moves.includes(i), 'club-tile', { 'aria-label': tile.map(num).join(' · ') }))),
        ];
        break;
      default: board = grid(s, ctx, view);
    }
    status.textContent = prompt(s, ctx, selected, !moves.length, hint);
    const actions = [];
    if (!done) {
      actions.push(act(t(undo), () => {
        clearTimeout(timer);
        keyboard = null;
        if (selected != null) selected = null;
        else {
          ctx.assist?.('undo');
          s = history.pop();
        }
        hint = null;
        sound?.('undo');
        persist();
        draw();
      }, 'club-undo', { disabled: !history.length && selected == null, 'data-advice': hint === 'undo' }));
      actions.push(act(t(help), () => {
        if (hint == null) ctx.assist?.('hint');
        hint = clubAdvice(s) ?? 'undo';
        selected = null;
        sound?.('hint');
        draw();
        stage.querySelector('[data-advice]')?.focus({ preventScroll: true });
      }, 'club-hint', { disabled: !moves.length }));
    } else if (s.result !== 1) {
      actions.push(act(t(replay), () => {
        if (ctx.ease?.()) return;
        s = clubRound(id, level, rng);
        history = [];
        selected = hint = null;
        persist();
        draw();
      }, 'club-primary club-replay'));
    }
    wrap.dataset.turn = done ? 'over' : s.turn === 1 ? 'you' : 'computer';
    stage.replaceChildren(summary(s, ctx), ...[board].flat(), el('actions', actions));
    if (keyboard !== null && (s.turn === 1 || done)) {
      const next = stage.querySelector('[data-move="' + keyboard + '"]:enabled') || stage.querySelector('button:enabled');
      next?.focus({ preventScroll: true });
      keyboard = null;
    }
    if (s.result === 1) win();
    else if (!done && s.turn === 2) {
      timer = setTimeout(function opponent() {
        if (stopped || !root.isConnected) return;
        if (document.hidden || document.querySelector('dialog[open]')) timer = setTimeout(opponent, 350);
        else apply(clubAdvice(s, true));
      }, 500);
    }
  }
  draw();
  return () => { stopped = true; clearTimeout(timer); };
}

export const noughts = ctx => boardGame('noughts', ctx);
export const draughts = ctx => boardGame('draughts', ctx);
export const sow = ctx => boardGame('sow', ctx);
export const dice = ctx => boardGame('dice', ctx);
export const bones = ctx => boardGame('bones', ctx);
export const race = ctx => boardGame('race', ctx);
export const capture = ctx => boardGame('capture', ctx);
export const knights = ctx => boardGame('knights', ctx);
export const queens = ctx => boardGame('queens', ctx);
export const pegs = ctx => boardGame('pegs', ctx);
export const mill = ctx => boardGame('mill', ctx);
export const frogs = ctx => boardGame('frogs', ctx);

// The three physical tables use one coordinate system and a fixed simulation
// step. The state is independent of display density and animation frame rate.
const W = 300, H = 320;
const holes = [12, H / 2, H - 12].flatMap(y => [12, W - 12].map(x => ({ x, y })));
const home = { x: 150, y: 82 };
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (x, low, high) => Math.max(low, Math.min(high, x));
const disk = (x, y, side) => ({ x, y, side, vx: 0, vy: 0 });
const radial = angle => [Math.sin(angle * Math.PI / 180), -Math.cos(angle * Math.PI / 180)];
const bearing = (a, b) => Math.atan2(b.x - a.x, a.y - b.y) * 180 / Math.PI;
const stopRate = 195;
const timeStep = 1 / 120;
const closest = (s, side) => Math.min(...s.balls.filter(b => b.side === side).map(b => distance(b, home)));

export function clubSport(id, level, rng) {
  const s = { id, level, seed: Math.floor(rng() * 4294967296), active: false, result: null,
    score: [0, 0], turn: 1, shots: 0, angle: 0, power: 64, balls: [] };
  if (id === 'rally') {
    s.bottom = s.top = W / 2;
    s.balls.push(disk(s.bottom, H - 35, 0));
  } else if (id === 'pockets') {
    s.radius = 10;
    const cue = disk(W / 2, H - 72, 0);
    s.balls.push(cue);
    const count = level >= 18 ? 6 : level >= 10 ? 5 : Math.min(4, 1 + Math.floor(level / 2));
    const first = level % 2 ? 0 : 1;
    for (const k of [first, 1 - first, first + 2, 3 - first, first + 4, 5 - first].slice(0, count)) {
      const hole = holes[k];
      const a = .52 + random(s) * .16;
      s.balls.push(disk(cue.x + (hole.x - cue.x) * a, cue.y + (hole.y - cue.y) * a, k + 1));
    }
    s.angle = bearing(cue, s.balls[1]);
  } else {
    s.radius = 12;
    s.power = 61;
  }
  return s;
}

function spawn(s) {
  for (const y of [278, 250, 222]) {
    for (const x of [150, 118, 182, 86, 214, 54, 246]) {
      const shot = disk(x, y, s.turn);
      if (s.balls.every(b => b.gone || distance(b, shot) > 2 * s.radius + 1)) return shot;
    }
  }
}

function curlingAim(s, uncertainty = 0) {
  const b = spawn(s);
  const target = { x: home.x + (random(s) - .5) * uncertainty, y: home.y + (random(s) - .5) * uncertainty };
  return { angle: Math.round(bearing(b, target)), power: Math.round(distance(b, target) / 3) };
}

export function launchClub(s) {
  if (s.active || s.result != null) return;
  s.active = true;
  s.shots++;
  s.clock = 0;
  if (s.id === 'rally') {
    const ball = s.balls[0];
    const sign = s.shots % 2 ? 1 : -1;
    ball.vx = (126 + random(s) * 28) * sign;
    ball.vy = -Math.min(275, 161 + s.level * 6);
    return;
  }
  if (s.id === 'curls') {
    if (s.turn === 2) Object.assign(s, curlingAim(s, Math.max(15, 93 - s.level * 4)));
    s.balls.push(spawn(s));
  }
  const b = s.id === 'curls' ? s.balls.at(-1) : s.balls[0];
  const speed = s.id === 'curls' ? Math.sqrt(2 * stopRate * 3 * s.power) : s.power * 5.8;
  const [x, y] = radial(s.angle);
  b.vx = x * speed;
  b.vy = y * speed;
}

function rallyTick(s) {
  const b = s.balls[0];
  b.x += b.vx * timeStep;
  b.y += b.vy * timeStep;
  // Longer rallies gradually tire the opponent, keeping even high levels playable.
  const speed = Math.min(195, 67 + 9 * s.level) * Math.max(.31, 1 - s.clock / 15) * timeStep;
  const aim = b.vy < 0 ? b.x + Math.min(72, 10 + s.clock * 4) * Math.sin(s.clock * 5) : 150;
  s.top = clamp(s.top + clamp(aim - s.top, -speed, speed), 34, W - 34);
  let event;
  if (b.x < 8 || b.x > W - 8) {
    b.x = clamp(b.x, 8, W - 8);
    b.vx *= -1;
    event = 'wall';
  }
  const returning = b.vy > 0;
  const center = returning ? s.bottom : s.top;
  const away = returning ? H - b.y : b.y;
  if (away <= 31 && away > 22 && Math.abs(b.x - center) <= (returning ? 49 : 40)) {
    b.vy = (returning ? -1 : 1) * Math.min(295, Math.abs(b.vy) * 1.04);
    b.vx = clamp((b.x - center) * 4.8 + b.vx * .33, -238, 238);
    event = 'tap';
  } else if (b.y > H + 6 || b.y < -6) {
    const player = b.y < 0 ? 1 : 2;
    s.score[player - 1]++;
    s.last = player;
    s.active = false;
    if (s.score[player - 1] >= 3) s.result = player;
    s.balls[0] = disk(s.bottom, H - 35, 0);
    event = player === 1 ? 'good' : 'turn';
  }
  return event;
}

// Equal-mass impacts retain tangential velocity. Correct each overlap before
// exchanging normal velocity so two nearly stationary stones don't vibrate.
function collide(a, b, radius) {
  const d = distance(a, b);
  if (!d || d >= 2 * radius) return false;
  const x = (b.x - a.x) / d, y = (b.y - a.y) / d;
  const overlap = radius - d / 2;
  a.x -= x * overlap;
  a.y -= y * overlap;
  b.x += x * overlap;
  b.y += y * overlap;
  const impulse = ((a.vx - b.vx) * x + (a.vy - b.vy) * y) * .965;
  if (impulse <= 0) return false;
  a.vx -= impulse * x;
  a.vy -= impulse * y;
  b.vx += impulse * x;
  b.vy += impulse * y;
  return impulse > 26;
}

export function tickClub(s) {
  if (!s.active) return;
  s.clock += timeStep;
  if (s.id === 'rally') return rallyTick(s);
  let event;
  const edge = 12 + s.radius;
  for (const [i, b] of s.balls.entries()) {
    if (b.gone) continue;
    b.x += b.vx * timeStep;
    b.y += b.vy * timeStep;
    const speed = Math.hypot(b.vx, b.vy);
    const drag = speed < 5 ? 0 : 1 - stopRate * timeStep / speed;
    b.vx *= drag;
    b.vy *= drag;
    if (s.id === 'pockets' && holes.some(hole => distance(b, hole) < 18)) {
      b.gone = true;
      event = i === 0 ? 'turn' : 'good';
      continue;
    }
    if (b.x < edge || b.x > W - edge) {
      b.x = clamp(b.x, edge, W - edge);
      b.vx *= -.79;
      if (speed > 36) event ??= 'wall';
    }
    if (b.y < edge || b.y > H - edge) {
      b.y = clamp(b.y, edge, H - edge);
      b.vy *= -.79;
      if (speed > 36) event ??= 'wall';
    }
    for (let k = 0; k < i; k++) {
      if (!s.balls[k].gone && collide(b, s.balls[k], s.radius)) event ??= 'tap';
    }
  }
  if (s.balls.some(b => !b.gone && (b.vx || b.vy))) return event;
  s.active = false;
  if (s.id === 'pockets') {
    const left = s.balls.filter(b => !b.gone && b.side).length;
    if (!left) s.result = 1;
    if (s.balls[0].gone) s.balls[0] = { ...spawn(s), side: 0 };
    s.balls = s.balls.filter(b => !b.gone);
    if (left) s.angle = bearing(s.balls[0], s.balls[1]);
  } else {
    if (s.shots >= 6) s.result = compare(Math.round(closest(s, 2)), Math.round(closest(s, 1)));
    s.turn = 3 - s.turn;
    s.angle = 0;
    s.power = 61;
  }
  return event;
}

// Aim the cue at a point one ball diameter behind the target, on the line
// from the pocket. Check the candidate against the same cushion physics.
export function poolAim(s) {
  const cue = s.balls[0], plans = [];
  for (const ball of s.balls.slice(1)) {
    for (const hole of holes) {
      const d = distance(ball, hole);
      const ghost = { x: ball.x + (ball.x - hole.x) * 20 / d, y: ball.y + (ball.y - hole.y) * 20 / d };
      const alignment = ((ghost.x - cue.x) * (hole.x - ball.x) + (ghost.y - cue.y) * (hole.y - ball.y)) /
        (distance(cue, ghost) * d);
      if (alignment > .25) plans.push({ alignment, angle: bearing(cue, ghost), power: 75 });
    }
  }
  plans.sort((a, b) => b.alignment - a.alignment);
  for (const { angle } of plans) {
    const test = { ...copy(s), angle, power: 75 };
    launchClub(test);
    while (test.active) tickClub(test);
    if (test.balls.length < s.balls.length) return { angle, power: 75 };
  }
  return { angle: bearing(cue, s.balls[1]), power: 85 };
}

function svg(tag, attrs, ...children) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  node.append(...children);
  return node;
}
const circle = (cx, cy, r, fill, attrs = {}) => svg('circle', { cx, cy, r, fill, ...attrs });
const rect = (x, y, width, height, rx, fill) => svg('rect', { x, y, width, height, rx, fill });

// The same viewBox drives the artwork, aiming guide and physical table.
function playfield(id, title) {
  const pool = id === 'pockets', rally = id === 'rally';
  const key = 'club-' + id + '-';
  const fade = (name, colors, radial = false) => svg(radial ? 'radialGradient' : 'linearGradient',
    radial ? {id:key+name, cx:'.38',cy:'.25',r:'.8'} : {id:key+name,x1:0,y1:0,x2:1,y2:1},
    ...colors.map((color,i) => svg('stop',{offset:i/(colors.length-1),'stop-color':color})));
  const ink = name => 'url(#' + key + name + ')';
  const field = svg('svg', {viewBox:'0 0 300 320',role:'img','aria-label':title,class:'club-field'},
    svg('defs',{},
      fade('rail',pool?['#59311b','#b97941','#653019','#ab6335','#411c17']:['#1e626b','#113750','#31586a','#0e3349']),
      fade('surface',pool?['#319a77','#17715a','#0b4843']:rally?['#337bb4','#1a5b80','#123457']:['#fff','#dcf4f8','#aed6e1'],true),
      fade('ticket',['#ffedab','#b87c28','#feeabc','#bd791e']),
      svg('pattern',{id:key+'grain',width:8,height:8,patternUnits:'userSpaceOnUse'},
        svg('path',{d:'M0 8L8 0M-4 4L4 -4M4 12L12 4',stroke:pool?'#f6ffd1':'#6fa3ba','stroke-opacity':'.1','stroke-width':'.6'}))),
    rect(0,0,W,H,20,ink('rail')),rect(5,5,W-10,H-10,15,ink('ticket')),
    rect(7,7,W-14,H-14,14,pool?'#0b392c':'#174150'),
    rect(11,11,W-22,H-22,12,ink('surface')),rect(11,11,W-22,H-22,12,ink('grain')));
  if (pool) {
    for (const x of [11,289]) {
      for (const y of [45,82,119,201,238,275]) {
        field.append(svg('path',{d:'M'+x+' '+y+'l3 4-3 4-3-4Z',fill:'#ffe8aa'}));
      }
    }
    field.append(svg('path',{d:'M13 248H287M110 248a40 40 0 0 0 80 0',fill:'none',stroke:'#fff6c0','stroke-opacity':'.33'}));
    for (const {x,y} of holes) {
      field.append(circle(x,y,12.3,ink('ticket')),circle(x,y,10.5,'#07181c'),
        svg('path',{d:'M'+(x-7)+' '+(y+4)+'q7 8 14 0',fill:'none',stroke:'#354949','stroke-width':2}));
    }
  } else if (rally) {
    field.append(
      svg('path',{d:'M16 81H284M16 239H284M150 40V280',stroke:'#85cfe9','stroke-opacity':'.36',fill:'none'}),
      circle(150,160,46,'#0e3b6466',{stroke:'#9acfd7','stroke-width':2}),
      circle(150,160,39,'none',{stroke:'#9acfd766'}),
      svg('path',{d:'M12 160H288',stroke:'#f7f4ce','stroke-width':2,'stroke-dasharray':'6 6'}));
    for (const x of [18,282]) {
      field.append(rect(x-3,149,6,22,3,ink('ticket')));
      for (const y of [45,245]) field.append(rect(x-1.5,y,3,30,1.5,'#8fcee3'));
    }
    for (const y of [75,232]) {
      field.append(svg('path',{d:'M126 '+y+'l12 -7 12 7 12 -7 12 7',fill:'none',stroke:'#9dddf8','stroke-opacity':'.4','stroke-width':3}));
    }
  } else {
    for (const [radius,color] of [[67,'#204d78'],[64,'#3185b0'],[49,'#fffcf1'],[32,'#d95937'],[13,'#fffdf7']])
      field.append(circle(home.x,home.y,radius,color));
    field.append(rect(149,12,2,296,0,'#49728366'),rect(12,81,276,2,0,'#49728366'),
      rect(12,173,276,4,0,'#dd7659'),rect(13,295,274,2,1,'#76adbf'),
      rect(121,292,22,8,3,'#527286'),rect(157,292,22,8,3,'#527286'));
    for (const x of [52,248]) {
      const strokes = range(6).map(i=>svg('path',{d:'M0 0V-24M-6-18L0-12 6-18M-4-10L0-6 4-10',
        transform:'rotate('+i*60+')',stroke:'#79afc3','stroke-width':2,fill:'none'}));
      field.append(svg('g',{transform:'translate('+x+' 226)',opacity:'.5'},...strokes));
    }
  }
  return field;
}

// Show where the cue will first make contact, including the expected
// outgoing line on the object ball. Cushions and spin are not predicted.
function cueGuide(s, cue, dx, dy) {
  const edge=12+s.radius;
  const wall=(at,dir,span)=>dir===0?Infinity:((dir>0?span-edge:edge)-at)/dir;
  let travel=Math.min(wall(cue.x,dx,W),wall(cue.y,dy,H)), hit=null;
  for (const b of s.balls.slice(1)) {
    const x=b.x-cue.x, y=b.y-cue.y, along=x*dx+y*dy;
    const chord=(2*s.radius)**2-(x*dy-y*dx)**2;
    if (along<=0||chord<0) continue;
    const start=Math.max(0,along-Math.sqrt(chord));
    if (start<travel) { travel=start; hit=b; }
  }
  const x=cue.x+travel*dx, y=cue.y+travel*dy;
  const guide=svg('g',{},
    svg('line',{x1:cue.x,y1:cue.y,x2:x,y2:y,stroke:'#fff7c6','stroke-width':2,'stroke-dasharray':'5 4'}),
    circle(x,y,s.radius,'#ffffff14',{stroke:'#fff7c6','stroke-width':1.3}),
    svg('g',{transform:'translate('+cue.x+' '+cue.y+')rotate('+s.angle+')'},
      svg('path',{d:'M-1.8 16H1.8L4 124H-4Z',fill:'#f3cf89',stroke:'#5c381c','stroke-width':1}),
      rect(-2,14,4,5,1,'#72cbd5'),rect(-2.6,45,5.2,8,0,'#844025')));
  if (hit) {
    guide.append(svg('line',{x1:hit.x,y1:hit.y,x2:hit.x+(hit.x-x)*1.9,y2:hit.y+(hit.y-y)*1.9,
      stroke:'#ffdc7c','stroke-width':2.5,'stroke-linecap':'round'}));
  }
  return guide;
}

function paddleArt(center,y,width,color) {
  return svg('g',{transform:'translate('+(center-width/2)+' '+y+')'},
    rect(0,2,width,11,5,'#0d223e99'),rect(0,0,width,10,5,color),
    rect(4,1,width-8,2,1,'#fff3d4ab'),rect(width/2-12,4,24,4,2,'#6c312553'),
    ...[8,width-11].map(x=>rect(x,1,3,8,1.5,'#fff4e6bb')));
}

function sports(id, ctx) {
  const { t, num, rng, state, root, sound, save, win } = ctx;
  const rallyMode = id === 'rally', pool = id === 'pockets';
  const restored = state?.position?.id === id;
  const level = restored ? state.position.level : ctx.level;
  let s = restored ? copy(state.position) : clubSport(id, level, rng);
  let before = restored ? state.before : null;
  let paused = s.active, closed = false, timer, rest = 0;
  const clock = actionClock(tick);
  const wrap = el('game');
  wrap.classList.add('club-' + id);
  const title = t(rallyMode ? ['راکت پایین برای شماست', 'Your paddle is at the bottom'] :
    pool ? ['میز بیلیارد', 'Pool table'] : ['هدف کرلینگ', 'Curling target']);
  const field = playfield(id, title);
  const status = h('p', { class: 'club-prompt', role: 'status' });
  const tally = el('tally'), controls = el('controls');
  const sprites = svg('g', {});
  field.append(sprites);
  const action = act('', toggle, 'club-primary club-first');
  wrap.append(status, tally, field, controls);
  root.replaceChildren(wrap);
  const knobs = {};
  const slider = (key, label, min, max) => {
    const output = h('span');
    const input = h('input', { type: 'range', min, max, step: pool && key === 'angle' ? .1 : 1, value: s[key],
      'aria-label': t(label), onInput: () => { s[key] = Number(input.value); paint(); }, onChange: persist });
    knobs[key] = { output, input };
    return h('label', { class: 'club-slider' }, t(label), input, output);
  };
  const sliders = rallyMode ? [] : [slider('angle', ['زاویه', 'Angle'], pool ? -180 : -40, pool ? 180 : 40),
    slider('power', ['قدرت', 'Power'], 12, 100)];
  const paintKnobs = () => {
    for (const [key, { output, input }] of Object.entries(knobs)) {
      const factor = pool && key === 'angle' ? 10 : 1;
      input.value = Math.round(s[key] * factor) / factor;
      output.textContent = num(Number(input.value)) + (key === 'angle' ? '°' : '%');
    }
  };

  function persist() { save({ position: copy(s), before }); }
  function paint() {
    const nodes = [];
    if (rallyMode) {
      nodes.push(paddleArt(s.bottom,H-24,84,'#ffcf66'),paddleArt(s.top,14,68,'#fc835f'));
    }
    const aiming = !rallyMode && !s.active && s.turn === 1 && s.result == null;
    const balls = s.balls.slice();
    if (aiming) {
      const cue = pool ? balls[0] : spawn(s);
      if (!pool) balls.push(cue);
      const [x, y] = radial(s.angle);
      if (pool) nodes.push(cueGuide(s,cue,x,y));
      else {
        const length = 3*s.power, tx=cue.x+length*x, ty=cue.y+length*y;
        nodes.push(svg('line',{x1:cue.x,y1:cue.y,x2:tx,y2:ty,
          stroke:'#18506b','stroke-width':2.2,'stroke-dasharray':'5 6'}),
          circle(tx,ty,s.radius,'#2c988735',{stroke:'#18506b','stroke-width':2}),
          circle(tx,ty,2.5,'#18506b'));
      }
      paintKnobs();
    }
    for (const ball of balls) {
      if (ball.gone) continue;
      const { x, y, side } = ball;
      const radius = s.radius || 7;
      const color = pool ? ['#fffef5', '#ffb43b', '#ec6550', '#9ccaff', '#f1a2da', '#bcabfa', '#6be0bc'][side]
        : rallyMode ? '#ffffff' : side === 1 ? '#137c77' : '#f1952a';
      nodes.push(circle(x, y + 2, radius, '#08222c55'), circle(x, y, radius, color, { stroke: '#123d3a', 'stroke-width': 1.5 }));
      if (!pool && !rallyMode) {
        nodes.push(circle(x, y, radius * .63, 'none', { stroke: '#fffdf1', 'stroke-width': 1.5 }),
          rect(x - 5, y - 2.5, 10, 5, 2.5, side === 1 ? '#e8fff9' : '#743f1c'));
      } else {
        nodes.push(svg('path',{d:'M'+(x-radius*.8)+' '+(y+2)+'q'+(radius*.75)+' '+(radius*1.15)+' '+(radius*1.55)+' 0',
          stroke:'#031b3e35','stroke-width':2.4,fill:'none'}));
        if (pool&&side) nodes.push(circle(x,y,5.3,'#fffde1'),
          svg('text',{x,y:y+3,'text-anchor':'middle',fill:'#1b3034','font-size':9,'font-weight':800},num(side)));
        nodes.push(circle(x-radius*.39,y-radius*.45,radius*.23,'#ffffffc2'));
      }
    }
    sprites.replaceChildren(...nodes);
  }

  function paddle(x, commit = true) {
    if (paused || closed) return;
    s.bottom = clamp(x, 43, W - 43);
    if (!s.active) s.balls[0].x = s.bottom;
    paint();
    if (commit && !s.active) persist();
  }
  function aim(event) {
    if (s.result != null || paused || s.turn !== 1 || (s.active && !rallyMode)) return;
    const rect = field.getBoundingClientRect();
    const point = { x: W * (event.clientX - rect.left) / rect.width, y: H * (event.clientY - rect.top) / rect.height };
    if (rallyMode) paddle(point.x, false);
    else {
      const cue = pool ? s.balls[0] : spawn(s);
      s.angle = clamp(pool ? bearing(cue, point) : Math.round(bearing(cue, point)), pool ? -180 : -40, pool ? 180 : 40);
      if (!pool) s.power = clamp(Math.round(distance(cue, point) / 3), 12, 100);
      paint();
    }
  }
  field.addEventListener('pointerdown', event => {
    field.setPointerCapture(event.pointerId);
    aim(event);
  });
  field.addEventListener('pointermove', event => {
    if (field.hasPointerCapture(event.pointerId) || (rallyMode && event.pointerType === 'mouse')) aim(event);
  });
  field.addEventListener('pointerup', () => { if (!s.active && s.result == null) persist(); });

  function keydown(event) {
    if (paused || s.result != null || document.querySelector('dialog[open]')) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      paddle(s.bottom + (event.key === 'ArrowLeft' ? -28 : 28));
    }
  }
  if (rallyMode) window.addEventListener('keydown', keydown);

  function tick(dt) {
    if (closed || paused) return false;
    rest += dt;
    while (rest >= timeStep && s.active) {
      const cue = tickClub(s);
      if (cue) sound?.(cue);
      if (cue === 'good') {
        const rect = field.getBoundingClientRect();
        ctx.burst?.(rect.x + rect.width / 2, rect.y + rect.height * .25, 'spark');
      }
      rest -= timeStep;
    }
    paint();
    if (!s.active) {
      if (s.result === 2) ctx.assist?.('retry');
      else if (s.result === 0 || (pool && s.balls.length === before?.balls.length) ||
        (rallyMode && s.last === 2)) ctx.assist?.('miss');
      persist();
      draw();
      return false;
    }
  }

  function toggle() {
    if (closed || s.result != null) return;
    if (s.active && !paused) {
      paused = true;
      clock.stop();
    } else {
      if (!s.active) {
        if (s.turn === 1) before = copy(s);
        launchClub(s);
        sound?.('launch');
      }
      paused = false;
      rest = 0;
      clock.start();
    }
    persist();
    draw();
  }

  function draw() {
    const done = s.result != null;
    wrap.dataset.turn = done ? 'over' : s.turn === 2 ? 'computer' : 'you';
    const promptText = done ? (s.result === 1 ? ['شما بردید!', 'You won!'] : s.result === 0 ? drawLabel : lostLabel)
      : paused ? ['بازی متوقف شده است.', 'Paused. Resume when ready.']
      : s.turn === 2 ? ['نوبت رایانه است…', 'Computer’s turn…']
      : rallyMode ? s.active ? ['راکت پایین را حرکت دهید.', 'Move the bottom paddle.']
        : s.last ? s.last === 1 ? ['یک امتیاز برای شما! سرویس بزنید.', 'Your point! Serve again.']
          : ['امتیاز برای رایانه. سرویس بزنید.', 'Computer’s point. Serve again.']
          : ['اولین نفر با سه امتیاز برنده است.', 'Serve and be first to three.']
      : s.active ? ['در حال حرکت…', 'In motion…']
      : pool ? ['برای نشانه‌گیری میز را لمس کنید.', 'Tap the table to aim your shot.']
      : ['برای نشانه‌گیری هدف را لمس کنید.', 'Tap the rings to aim. Closest wins.'];
    status.textContent = t(promptText);
    if (rallyMode) tally.replaceChildren(scores(ctx, s.score));
    else if (pool) tally.replaceChildren(pill(t(['توپ‌های رنگی', 'Balls left']), num(s.balls.length - 1)),
      pill(t(['ضربه‌ها', 'Shots']), num(s.shots)));
    else tally.replaceChildren(el('scores', playerNames.map((name, i) => {
      const d = closest(s, i + 1);
      return pill(counter(i + 1), t(name), Number.isFinite(d) ? num(Math.round(d)) : '–');
    })), small(t(['فاصله تا مرکز · پرتاب', 'Distance to center · Throw']) + ' ' + num(Math.min(3, 1 + Math.floor(s.shots / 2))) + ' / ' + num(3)));
    action.textContent = t(paused ? ['ادامه', 'Resume'] : s.active ? ['مکث', 'Pause'] :
      rallyMode ? ['سرویس', 'Serve'] : pool ? ['ضربه', 'Shoot'] : ['پرتاب', 'Slide']);
    const buttons = [];
    if (done && s.result !== 1) {
      buttons.push(act(t(replay), () => {
        if (ctx.ease?.()) return;
        s = clubSport(id, level, rng);
        before = null;
        persist();
        draw();
      }, 'club-primary club-replay'));
    } else if (!done && (s.turn === 1 || s.active)) {
      if (rallyMode) {
        buttons.push(act('←', () => paddle(s.bottom - 32), 'club-left', { 'aria-label': t(['چپ', 'Left']) }),
          action, act('→', () => paddle(s.bottom + 32), 'club-right', { 'aria-label': t(['راست', 'Right']) }));
        buttons[0].disabled = buttons[2].disabled = paused;
      } else {
        buttons.push(action);
        if (!s.active) {
          buttons.push(act(t(help), () => {
            ctx.assist?.('hint');
            Object.assign(s, pool ? poolAim(s) : curlingAim({ ...s }));
            sound?.('hint');
            paint();
            persist();
          }, 'club-hint'));
          if (before) buttons.push(act(t(undo), () => {
            ctx.assist?.('undo');
            s = before;
            before = null;
            sound?.('undo');
            persist();
            draw();
          }, 'club-undo'));
        }
      }
    }
    controls.replaceChildren(...(!done && !s.active && s.turn === 1 ? sliders : []), el('actions', buttons));
    paint();
    if (s.result === 1) win();
    else if (!done && s.turn === 2 && !s.active) {
      timer = setTimeout(function opponent() {
        if (closed || s.turn !== 2 || s.active) return;
        if (document.hidden || document.querySelector('dialog[open]')) timer = setTimeout(opponent, 350);
        else toggle();
      }, 550);
    }
  }
  draw();
  return () => {
    closed = true;
    clearTimeout(timer);
    clock.stop();
    if (rallyMode) window.removeEventListener('keydown', keydown);
  };
}
export const rally = ctx => sports('rally', ctx);
export const pockets = ctx => sports('pockets', ctx);
export const curls = ctx => sports('curls', ctx);

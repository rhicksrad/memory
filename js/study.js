import { h } from './ui.js';

// All moves are serializable. Replaying them on the seeded opening board
// restores selections as well as finished moves, without storing answers.
const seq = n => Array.from({ length: n }, (_, i) => i);
const zeros = n => Array(n).fill(0);
const sum = values => values.reduce((a, b) => a + b, 0);
const pick = (a, rng) => a[Math.floor(rng() * a.length)];
function shuffled(a, rng) {
  const copy = [...a];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
const changed = (a, i, value) => a.map((v, j) => j === i ? value : v);
const row = (i, n) => Math.floor(i / n);
const near = (i, j, n) => Math.abs(i % n - j % n) + Math.abs(row(i, n) - row(j, n)) === 1;
const neighbors = (i, n) => [i - n, i + 1, i + n, i - 1].filter(j => j >= 0 && j < n * n && near(i, j, n));
const square = (n, f) => seq(n * n).map(i => f(i % n, row(i, n), i));

// A path through every square. Reversing a prefix joined to the first
// square bends the path without creating a crossing or a missed square.
function ribbon(n, rng) {
  let path = square(n, (x, y) => y * n + (y % 2 ? n - 1 - x : x));
  for (let i = 0; i < n * n * 2; i++) {
    const turns = neighbors(path[0], n).filter(v => v !== path[1]);
    const k = path.indexOf(pick(turns, rng));
    path = [...path.slice(0, k).reverse(), ...path.slice(k)];
    if (rng() < .5) path.reverse();
  }
  return path;
}

// Doubles is a finite sliding puzzle. No new tiles appear after a move.
function slide(values, n, dir) {
  const out = zeros(n * n);
  for (const i of seq(n)) {
    const cells = seq(n).map(j => dir % 2 ? i * n + j : j * n + i);
    if (dir === 1 || dir === 2) cells.reverse();
    const line = cells.map(j => values[j]).filter(Boolean);
    let at = 0;
    for (let k = 0; k < line.length; k++) {
      const value = line[k];
      if (line[k + 1] === value) {
        out[cells[at++]] = 2 * value;
        k++;
      } else out[cells[at++]] = value;
    }
  }
  return out;
}

function doubleBoard(level, rng, adaptive) {
  const n = level < 5 ? 3 : 4;
  const goal = 2 ** Math.min(7, 3 + Math.floor((level + 1) / 3));
  const tiles = [goal];
  while (tiles.length < Math.min(goal / 2, level + 3, adaptive && level >= 18 ? 11 : 9)) {
    const i = pick(seq(tiles.length).filter(j => tiles[j] > 2), rng);
    tiles.splice(i, 1, tiles[i] / 2, tiles[i] / 2);
  }
  const solved = s => s.includes(goal);
  const plans = new Map();
  function plan(start) {
    if (plans.has(start.join())) return plans.get(start.join());
    const seen = new Set([start.join()]);
    const queue = [{ s: start }];
    for (let k = 0; k < queue.length && k < 1800; k++) {
      const node = queue[k];
      if (solved(node.s)) {
        for (let leaf = node; leaf.parent; leaf = leaf.parent) plans.set(leaf.parent.s.join(), leaf.dir);
        return plans.get(start.join());
      }
      for (const dir of seq(4)) {
        const s = slide(node.s, n, dir), key = s.join();
        if (seen.has(key)) continue;
        seen.add(key);
        queue.push({ s, dir, parent: node });
      }
    }
    return null;
  }
  let start = shuffled([...tiles, ...zeros(n * n - tiles.length)], rng);
  for (let k = 0; k < 5 && plan(start) == null; k++) start = shuffled(start, rng);
  if (plan(start) == null) {
    // A guaranteed solution for unusual seeds: pair identical quarters.
    start = zeros(n * n);
    for (const i of [0, 1, n, n + 1]) start[i] = goal / 4;
  }
  return { n, goal, start, solved, hint: plan,
    move(s, dir) {
      const next = slide(s, n, dir);
      if (next.join() === s.join() || (!solved(next) && plan(next) == null)) return null;
      return next;
    },
    invalid: ['جهت دیگری را امتحان کنید.', 'Try another direction.'],
  };
}

function chainBoard(level, rng, adaptive) {
  const n = Math.min(adaptive ? 7 : 6, 4 + Math.floor(level / 6));
  const goal = Math.min(adaptive ? 13 : 10, 3 + Math.floor(level / 2));
  const route = ribbon(n, rng).slice(0, goal);
  const values = square(n, () => 1 + Math.floor(rng() * 4));
  for (const i of route) values[i] = values[route[0]];
  function extend(path) {
    if (path.length === goal) return path;
    for (const j of neighbors(path.at(-1), n)) {
      if (values[j] !== values[path[0]] || path.includes(j)) continue;
      const found = extend([...path, j]);
      if (found) return found;
    }
  }
  return { n, values, goal, start: [], solved: s => s.length === goal,
    move(s, i) {
      if (!s.length) return [i];
      if (s.includes(i)) return s.slice(0, s.indexOf(i) + Number(i !== s.at(-1)));
      if (values[s[0]] === values[i] && near(i, s.at(-1), n)) return [...s, i];
      return null;
    },
    hint: s => s.length ? extend(s)?.[s.length] ?? s.at(-1) : route[0],
    invalid: ['عدد یکسان در خانهٔ کناری را بزنید.', 'Choose a matching neighbor, or tap the end to go back.'],
  };
}

const around = (i, n) => seq(n * n).filter(j => i !== j && Math.abs(i % n - j % n) <= 1 && Math.abs(row(i, n) - row(j, n)) <= 1);

function safeBoard(level, rng, adaptive) {
  const n = Math.min(7, 5 + Math.floor(level / 7));
  const cells = seq(n * n), adjacent = cells.map(i => around(i, n));
  const rocks = shuffled(cells, rng).slice(0, Math.min(adaptive ? 12 : 10, 3 + Math.floor(level / 2)));
  const clues = adjacent.map(links => links.filter(i => rocks.includes(i)).length);
  const solved = s => cells.every(i => rocks.includes(i) || s.tiles[i] === 1);
  function open(tiles, i) {
    if (tiles[i]) return;
    tiles[i] = 1;
    if (clues[i] === 0) for (const j of adjacent[i]) open(tiles, j);
  }
  function move(s, a) {
    if (a === 'flag') return { ...s, flag: !s.flag };
    const i = typeof a === 'number' ? a : a.cell;
    const tiles = [...s.tiles];
    const flag = a.flag ?? s.flag;
    if (tiles[i] === 1 || (tiles[i] === 2 && !flag)) return null;
    if (flag || rocks.includes(i)) tiles[i] = tiles[i] === 2 ? 0 : 2;
    else open(tiles, i);
    return { ...s, tiles };
  }
  function hint(s) {
    const fix = cells.find(i => s.tiles[i] === 2 && !rocks.includes(i));
    if (fix != null) return { cell: fix, flag: true };
    for (const i of cells) {
      if (s.tiles[i] !== 1) continue;
      const rest = adjacent[i].filter(j => !s.tiles[j]);
      const count = clues[i] - adjacent[i].filter(j => s.tiles[j] === 2).length;
      if (rest.length && (!count || rest.length === count)) return { cell: rest[0], flag: !!count };
    }
    return null;
  }
  // Expose another starting clue only if the opening cannot be solved by
  // counting known flags and unopened squares around visible numbers.
  const start = { tiles: zeros(n * n), flag: false };
  const order = shuffled(cells.filter(i => !rocks.includes(i)), rng).sort((a, b) => clues[b] - clues[a]);
  let test = start;
  while (!solved(test)) {
    const forced = hint(test);
    if (forced) test = move(test, forced);
    else {
      const i = order.find(j => !test.tiles[j]);
      start.tiles[i] = 1;
      test = { ...test, tiles: changed(test.tiles, i, 1) };
    }
  }
  return { n, rocks, clues, start, solved, move, hint,
    invalid: ['برای برداشتن پرچم، دکمهٔ پرچم را بزنید.', 'Use Flag to remove a flag.'],
  };
}

function rectangle(a, b, n) {
  const inside = (x, p, q) => x >= Math.min(p, q) && x <= Math.max(p, q);
  return seq(n * n).filter(i => inside(i % n, a % n, b % n) && inside(row(i, n), row(a, n), row(b, n)));
}

function rectangles(level, rng, adaptive) {
  const n = Math.min(adaptive ? 7 : 6, 4 + Math.floor(level / 6));
  const groups = [seq(n * n)];
  while (groups.length < Math.min(11, n + Math.min(5, Math.floor(level / 3)))) {
    const region = groups.sort((a, b) => b.length - a.length)[0];
    const cuts = [];
    for (let k = 1; k < n; k++) {
      for (const f of [i => i % n < k, i => row(i, n) < k]) {
        const left = region.filter(f), right = region.filter(i => !f(i));
        if (left.length >= 2 && right.length >= 2) cuts.push([left, right]);
      }
    }
    if (!cuts.length) break;
    groups.splice(0, 1, ...pick(cuts, rng));
  }
  const tags = groups.map(g => pick(g, rng));
  const start = { tiles: zeros(n * n), from: -1 };
  function move(s, i) {
    const tag = s.tiles[i];
    if (tag) return { tiles: s.tiles.map(x => x === tag ? 0 : x), from: -1 };
    if (s.from < 0) return { ...s, from: i };
    if (s.from === i) return { ...s, from: -1 };
    const area = rectangle(s.from, i, n);
    const found = tags.filter(j => area.includes(j)), id = tags.indexOf(found[0]);
    if (found.length !== 1 || groups[id].length !== area.length || area.some(j => s.tiles[j])) return null;
    return { tiles: s.tiles.map((v, j) => area.includes(j) ? id + 1 : v), from: -1 };
  }
  function hint(s) {
    const wrong = s.tiles.findIndex((v, i) => v && !groups[v - 1].includes(i));
    if (wrong !== -1) return wrong;
    const group = groups.find(g => !s.tiles[g[0]]);
    if (s.from === -1) return group[0];
    return s.from === group[0] ? group.at(-1) : s.from;
  }
  return { n, groups, tags, start, hint, move, solved: s => s.tiles.every(Boolean),
    invalid: ['فقط یک عدد و به همان تعداد خانه لازم است.', 'Include one number and that many empty squares.'],
  };
}

function permutations(items, length) {
  if (!length) return [[]];
  return items.flatMap(v => permutations(items.filter(x => x !== v), length - 1).map(p => [v, ...p]));
}
const distinct = values => new Set(values).size === values.length;
const visible = values => values.filter((v, i) => values.slice(0, i).every(other => other < v)).length;
const pairView = line => [visible(line), visible([...line].reverse())];
const chunk = (list, n) => seq(n).map(i => list.slice(i * n, i * n + n));
const transpose = lines => lines[0].map((_, i) => lines.map(line => line[i]));
const rowsAndColumns = (values, n) => {
  const rows = chunk(values, n);
  return [...rows, ...transpose(rows)];
};
const validBinary = line => sum(line) === line.length * 1.5 && line.every((v, i) => i < 2 || v !== line[i - 1] || v !== line[i - 2]);

// Sum Sudoku, Cross Sums, Towers and Zeros and Ones all constrain entire
// lines. Enumerate legal lines, then prune at each incomplete column.
function numberBoard(id, level, rng) {
  const binary = id === 'binary', cages = id === 'cages', towers = id === 'towers';
  const n = cages ? 4 : binary ? (level < 6 ? 4 : 6) : level < 5 ? 3 : towers && level >= 14 ? 5 : 4;
  const digits = seq(binary ? 2 : id === 'sums' ? n + 2 : n).map(i => i + 1);
  const order = () => shuffled(seq(digits.length), rng);
  const a = order(), b = order(), symbols = shuffled(digits, rng);
  let answer;
  const groups = [];
  if (cages) {
    const bands = () => shuffled([0, 2], rng).flatMap(v => shuffled([v, v + 1], rng));
    const h = bands(), v = bands();
    answer = square(n, (x, y) => symbols[(h[x] + 2 * v[y] + row(v[y], 2)) % 4]);
    const path = ribbon(n, rng);
    while (path.length) {
      const size = 2 + Math.floor(rng() * (level < 5 ? 2 : 3));
      groups.push(path.splice(0, path.length <= size + 1 ? path.length : size).sort((a, b) => a - b));
    }
  } else if (!binary) answer = square(n, (x, y) => symbols[(a[x] + b[y]) % digits.length]);

  const targets = groups.map(g => sum(g.map(i => answer[i])));
  const groupSum = values => groups.every((group, g) => {
    const filled = group.filter(i => values[i]);
    const partial = sum(filled.map(i => values[i]));
    const missing = group.length - filled.length;
    return partial + missing <= targets[g] && partial + missing * 4 >= targets[g];
  });
  const clues = binary ? zeros(n * 2) : rowsAndColumns(answer, n).map(line => towers ? pairView(line) : sum(line));
  const candidates = binary
    ? shuffled(seq(2 ** n).map(mask => seq(n).map(k => 1 + ((mask >> k) & 1))).filter(validBinary), rng)
    : permutations(digits, n);
  const lines = clues.map(clue => candidates.filter(line => towers ? pairView(line).join() === clue.join()
    : id === 'sums' ? sum(line) === clue : true));
  const solutions = values => {
    const known = rowsAndColumns(values, n);
    const valid = lines.map((options, k) => options.filter(line => line.every((v, j) => !known[k][j] || known[k][j] === v)));
    const prefixes = valid.slice(n).map(list => new Set(list.flatMap(line => line.map((_, i) => line.slice(0, i + 1).join('')))));
    const found = [];
    function search(rows, columns) {
      const y = rows.length;
      if (y === n) {
        if (!binary || distinct(columns)) found.push(rows.flat());
        return;
      }
      for (const line of valid[y]) {
        if (binary && rows.includes(line)) continue;
        if (cages && y % 2 && [0, 2].some(x =>
          !distinct([line[x], line[x + 1], rows[y - 1][x], rows[y - 1][x + 1]]))) continue;
        const next = columns.map((col, i) => col + line[i]);
        if (!next.every((s, i) => prefixes[i].has(s))) continue;
        const extended = [...rows, line];
        if (cages && !groupSum(extended.flat())) continue;
        search(extended, next);
        if (found.length === 2) return;
      }
    }
    search([], Array(n).fill(''));
    return found;
  };

  if (binary) answer = solutions(zeros(n * n))[0];
  const given = [...answer];
  const maxMissing = Math.min(n * n, Math.ceil(n * n * (.45 + .02 * level)));
  for (const i of shuffled(seq(given.length), rng)) {
    given[i] = 0;
    if (solutions(given).length > 1) given[i] = answer[i];
    if (given.filter(v => !v).length >= maxMissing) break;
  }
  const start = { tiles: given, active: given.indexOf(0) };
  function legal(s) {
    const current = rowsAndColumns(s.tiles, n);
    if (binary && [current.slice(0, n), current.slice(n)].some(axis =>
      !distinct(axis.filter(line => !line.includes(0)).map(line => line.join())))) return false;
    if (cages && [0, 2, 8, 10].some(i =>
      !distinct([0, 1, 4, 5].map(j => s.tiles[i + j]).filter(Boolean)))) return false;
    return groupSum(s.tiles) && current.every((line, k) =>
      lines[k].some(option => line.every((v, j) => !v || option[j] === v)));
  }
  function move(s, a) {
    if (typeof a === 'number') {
      if (given[a]) return null;
      if (!binary) return { ...s, active: a };
      return { tiles: changed(s.tiles, a, (s.tiles[a] + 1) % 3), active: a };
    }
    const i = a.index ?? s.active;
    if (given[i] || i < 0) return null;
    const tiles = changed(s.tiles, i, a.value);
    const next = tiles.findIndex((v, j) => !v && j > i);
    return { tiles, active: !a.value ? i : next >= 0 ? next : tiles.indexOf(0) };
  }
  function hint(s) {
    let i = s.tiles.findIndex((v, j) => v && v !== answer[j]);
    if (i < 0) i = s.active >= 0 && !s.tiles[s.active] ? s.active : s.tiles.indexOf(0);
    return { index: i, value: answer[i] };
  }
  return { n, answer, groups, targets, digits, given, clues, solutions, legal, start, move, hint,
    solved: s => s.tiles.every((v, i) => v === answer[i]),
    invalid: ['یک خانهٔ قابل تغییر انتخاب کنید.', 'Select an editable square.'],
  };
}

function connected(links, nodes) {
  const seen = new Set([nodes[0]]);
  for (const k of seen) {
    for (const [a, b] of links) {
      if (a === k) seen.add(b);
      if (b === k) seen.add(a);
    }
  }
  return nodes.every(v => seen.has(v));
}

function bridgeBoard(level, rng, adaptive) {
  const n = level < 7 ? 5 : 7;
  const spots = seq(n * n).filter(i => !(row(i, n) % 2 || i % 2));
  const interior = spots.filter(i => i % n && row(i, n) && i % n < n - 1 && row(i, n) < n - 1);
  const gaps = shuffled(interior, rng).slice(0, level < 3 ? 0 : n === 5 ? 1 : 2);
  const islands = spots.filter(i => !gaps.includes(i));
  const edges = [];
  for (const a of islands) {
    for (const step of [1, n]) {
      for (let b = a + step; b < n * n && (step === n || row(b, n) === row(a, n)); b += step) {
        if (islands.includes(b)) { edges.push([a, b]); break; }
      }
    }
  }
  const inside = edges.map(([a, b]) => rectangle(a, b, n).slice(1, -1));
  const crosses = (i, j) => i !== j && inside[i].some(v => inside[j].includes(v));
  const answer = zeros(edges.length);
  const order = shuffled(seq(edges.length), rng);
  // Grow a crossing-free tree, then add a few extra bridges.
  const seen = new Set([islands[0]]);
  while (seen.size < islands.length) {
    const k = order.find(i => seen.has(edges[i][0]) !== seen.has(edges[i][1]) && !answer.some((v, j) => v && crosses(i, j)));
    if (k == null) throw Error('Island layout disconnected');
    answer[k] = 1;
    edges[k].forEach(v => seen.add(v));
  }
  for (const i of order) {
    if (!answer[i] && rng() < .3 && !answer.some((v, j) => v && crosses(i, j))) answer[i] = 1;
    if (answer[i] && rng() < Math.min(adaptive && level >= 14 ? .7 : .5, level / 13)) answer[i] = 2;
  }
  const degree = (links, k) => sum(edges.map((e, i) => e.includes(k) ? links[i] : 0));
  const goals = islands.map(k => degree(answer, k));
  const full = (s, j) => degree(s.links, islands[j]) === goals[j];
  const solved = s => islands.every((_, j) => full(s, j)) && connected(edges.filter((_, i) => s.links[i]), islands);
  function move(s, a) {
    if (typeof a === 'number') {
      if (!islands.includes(a)) return null;
      if (s.from < 0 || a === s.from) return { ...s, from: s.from === a ? -1 : a };
      const i = edges.findIndex(e => e.includes(s.from) && e.includes(a));
      if (i < 0 || s.links.some((v, j) => v && crosses(i, j))) return null;
      const maxed = edges[i].some(k => full(s, islands.indexOf(k)));
      if (maxed && !s.links[i]) return null;
      return { from: -1, links: changed(s.links, i, maxed ? 0 : (s.links[i] + 1) % 3) };
    }
    return { from: -1, links: changed(s.links, a.edge, a.value) };
  }
  function hint(s) {
    let i = answer.findIndex((v, j) => v < s.links[j]);
    if (i < 0) i = answer.findIndex((v, j) => v > s.links[j]);
    return { edge: i, value: answer[i] };
  }
  return { n, islands, edges, goals, answer, full, degree, start: { from: -1, links: zeros(edges.length) },
    solved, move, hint, invalid: ['پل‌ها نباید از هم بگذرند یا از عدد جزیره بیشتر شوند.', 'Choose a clear straight path with room at both ends.'],
  };
}

function wireBoard(level, rng, adaptive) {
  const n = Math.min(adaptive ? 7 : 6, 4 + Math.floor(level / 6));
  const route = ribbon(n, rng), paths = [];
  const count = level < 3 ? 3 : Math.min(n, 6);
  for (let j = count; j > 0; j--) {
    const allowance = route.length - 3 * (j - 1);
    const size = j === 1 ? route.length : Math.min(allowance, Math.max(3, Math.floor(route.length / j + rng() * 4 - 2)));
    paths.push(route.splice(0, size));
  }
  const endpoints = paths.map(p => [p[0], p.at(-1)]);
  const owner = i => endpoints.findIndex(pair => pair.includes(i));
  const closed = p => p.length > 1 && owner(p.at(-1)) !== -1;
  const start = { active: -1, lines: paths.map(() => []) };
  function move(s, i) {
    const who = owner(i), j = s.active, line = s.lines[j] || [];
    const k = s.lines.findIndex(p => p.includes(i));
    if (who >= 0 && (who !== j || !line.length || closed(line))) {
      return { active: who, lines: changed(s.lines, who, [i]) };
    }
    if (k >= 0) return { active: k, lines: changed(s.lines, k, s.lines[k].slice(0, s.lines[k].indexOf(i) + 1)) };
    if (j < 0 || k >= 0 || !near(line.at(-1), i, n)) return null;
    return { active: who === j ? -1 : j, lines: changed(s.lines, j, [...line, i]) };
  }
  function hint(s) {
    const oriented = paths.map((p, k) => s.lines[k][0] === p.at(-1) ? [...p].reverse() : p);
    const wrong = s.lines.findIndex((p, k) => !p.every((v, i) => oriented[k][i] === v));
    if (wrong !== -1) return s.lines[wrong][0];
    const j = s.active !== -1 ? s.active : s.lines.findIndex(p => !closed(p));
    return oriented[j][s.active === j ? s.lines[j].length : 0];
  }
  return { n, paths, endpoints, owner, closed, start, move, hint,
    solved: s => s.lines.every(closed) && s.lines.flat().length === n * n,
    invalid: ['خانهٔ خالی کنار سر سیم را بزنید.', 'Tap an empty neighbor or restart at a number.'],
  };
}

function pairBoard(id, level, rng) {
  const ten = id === 'matchnum';
  const n = ten ? Math.min(6, 4 + Math.floor(level / 6)) : 2;
  const count = ten ? n * (n % 2 ? 6 : n) / 2 : Math.min(6, 3 + Math.floor(level / 4));
  let cards;
  if (ten) {
    const values = shuffled(seq(9).map(i => i + 1), rng);
    cards = shuffled(seq(count).flatMap(i => {
      const v = values[i % 9];
      return [{ value: v }, { value: 10 - v }];
    }), rng);
  } else {
    const targets = shuffled(seq(Math.min(34, 7 + level * 2)).map(i => i + 4), rng).slice(0, count);
    let right = shuffled(targets, rng);
    if (right.filter((v, i) => v === targets[i]).length > 1) right = [...targets.slice(1), targets[0]];
    function expression(value, other) {
      const factors = seq(value).filter(i => i > 1 && i < 10 && value % i === 0 && value / i <= 10);
      if (level >= 7 && other && factors.length && rng() < .5) {
        const a = pick(factors, rng);
        return { value, a, op: '×', b: value / a };
      }
      const b = 1 + Math.floor(rng() * Math.min(12, value - 1));
      return other ? { value, a: value + b, op: '−', b } : { value, a: value - b, op: '+', b };
    }
    cards = seq(count).flatMap(j => [expression(targets[j], false), expression(right[j], true)]);
  }
  const match = (i, j) => ten ? cards[i].value + cards[j].value === 10
    : i % 2 !== j % 2 && cards[i].value === cards[j].value;
  function move(s, i) {
    if (s.gone.includes(i)) return null;
    if (s.from < 0 || s.from === i || (!ten && i % 2 === s.from % 2)) return { ...s, from: i === s.from ? -1 : i };
    if (!match(s.from, i)) return null;
    return { from: -1, gone: [...s.gone, s.from, i] };
  }
  const hint = s => cards.findIndex((_, j) => j !== s.from && !s.gone.includes(j) && (s.from < 0 || match(s.from, j)));
  return { n, cards, match, start: { from: -1, gone: [] }, move, hint, solved: s => s.gone.length === cards.length,
    invalid: ten ? ['جمع این دو عدد ده نیست. دوباره امتحان کنید.', 'That pair does not make ten. Try another partner.']
      : ['جواب‌ها برابر نیستند. دوباره امتحان کنید.', 'Different answers. Try another partner.'],
  };
}

function loopBoard(level, rng) {
  const n = Math.min(5, 3 + Math.floor(level / 6)), stride = n + 1;
  const links = [], sides = [];
  for (let i = 0; i < stride * stride; i++) {
    if (i % stride < n) links.push([i, i + 1]);
    if (row(i, stride) < n) links.push([i, i + stride]);
  }
  for (const i of seq(n * n)) {
    const v = i + row(i, n);
    sides.push(links.flatMap(([a, b], k) => [v, v + 1, v + stride, v + stride + 1].includes(a) &&
      [v, v + 1, v + stride, v + stride + 1].includes(b) ? [k] : []));
  }
  function loop(tiles) {
    const edges = links.filter((_, i) => tiles[i]);
    const points = [...new Set(edges.flat())];
    return points.length > 0 && points.every(i => edges.filter(e => e.includes(i)).length === 2) && connected(edges, points);
  }
  // Toggle the perimeter of one adjacent square at a time. Shared edges
  // disappear, and an expansion is accepted only for a single simple loop.
  let answer = zeros(links.length);
  const filled = [];
  const goal = Math.ceil(n * n * (.42 + .25 * rng()));
  while (filled.length < goal) {
    const choices = shuffled(seq(n * n).filter(i => !filled.includes(i) &&
      (!filled.length || filled.some(j => near(i, j, n)))), rng);
    const i = choices.find(j => loop(answer.map((v, k) => sides[j].includes(k) ? 1 - v : v)));
    if (i == null) break;
    for (const k of sides[i]) answer[k] = 1 - answer[k];
    filled.push(i);
  }
  const totals = s => sides.map(group => sum(group.map(i => s[i])));
  const clues = totals(answer);
  const solved = s => totals(s).every((v, i) => v === clues[i]) && loop(s);
  function hint(s) {
    const wrong = s.findIndex((v, i) => v && !answer[i]);
    if (wrong >= 0) return wrong;
    const joined = new Set(links.filter((_, i) => s[i]).flat());
    return links.findIndex((edge, i) => !s[i] && answer[i] && (!joined.size || edge.some(v => joined.has(v))));
  }
  return { n, links, clues, totals, answer, start: zeros(links.length), move: (s, i) => changed(s, i, 1 - s[i]), solved, hint };
}

function starBoard(level, rng) {
  const n = Math.min(7, 4 + Math.floor(level / 6));
  const layouts = permutations(seq(n), n).filter(cols => cols.every((x, y) => !y || Math.abs(x - cols[y - 1]) > 1))
    .map(cols => cols.map((x, y) => y * n + x));
  const answer = pick(layouts, rng);
  let areas, solutions;
  for (let attempt = 0; attempt < 12; attempt++) {
    const candidate = seq(n * n).map(i => answer.indexOf(i));
    while (candidate.includes(-1)) {
      const border = candidate.flatMap((g, i) => g === -1 ? [] :
        neighbors(i, n).filter(j => candidate[j] === -1).map(j => [j, g]));
      const [i, g] = pick(border, rng);
      candidate[i] = g;
    }
    const options = layouts.filter(layout => distinct(layout.map(i => candidate[i])));
    if (!solutions || options.length < solutions.length) {
      solutions = options;
      areas = candidate;
    }
    if (solutions.length === 1) break;
  }
  const blocked = (s, i) => s.some(j => j % n === i % n || row(i, n) === row(j, n) || areas[i] === areas[j] || around(j, n).includes(i));
  function move(s, i) {
    if (s.includes(i)) return s.filter(j => i !== j);
    return blocked(s, i) ? null : [...s, i];
  }
  function hint(s) {
    const solution = solutions.find(candidate => s.every(i => candidate.includes(i)));
    return solution ? solution.find(i => !s.includes(i)) : s.at(-1);
  }
  return { n, areas, answer, solutions, blocked, start: [], move, hint, solved: s => s.length === n,
    invalid: ['ستاره‌ها باید ردیف، ستون و بخش جدا داشته باشند و به هم نرسند.', 'Leave space between stars and use each row, column and region once.'],
  };
}

function feedback(secret, guess) {
  const exact = guess.filter((v, i) => v === secret[i]).length;
  return [exact, guess.filter(v => secret.includes(v)).length - exact];
}
function lockBoard(level, rng, adaptive) {
  const n = Math.min(5, 3 + Math.floor(level / 7));
  const digits = seq(n + (level < 4 ? 2 : adaptive && level >= 22 ? 4 : 3)).map(v => v + 1);
  const secret = shuffled(digits, rng).slice(0, n);
  const candidates = permutations(digits, n);
  const solved = s => s.guesses.at(-1)?.exact === n;
  function move(s, a) {
    if (a === 0) return s.entry.length ? { ...s, entry: s.entry.slice(0, -1) } : null;
    if (a === 'check') {
      if (s.entry.length !== n) return null;
      const [exact, misplaced] = feedback(secret, s.entry);
      return { guesses: [...s.guesses, { code: s.entry, exact, misplaced }], entry: [] };
    }
    if (s.entry.includes(a) || s.entry.length >= n) return null;
    return { ...s, entry: [...s.entry, a] };
  }
  // A suggested digit is selected only from the feedback the player sees.
  function hint(s) {
    const next = candidates.find(code => s.entry.every((v, i) => code[i] === v) && s.guesses.every(g => {
      const [exact, misplaced] = feedback(code, g.code);
      return exact === g.exact && misplaced === g.misplaced;
    }));
    if (!next) return 0;
    return next[s.entry.length] ?? 'check';
  }
  return { n, digits, secret, start: { entry: [], guesses: [] }, solved, move, hint,
    invalid: ['هر رقم را فقط یک بار انتخاب کنید.', 'Choose a different digit for each place.'],
  };
}

const factories = { doubles: doubleBoard, chain: chainBoard, safe: safeBoard, regions: rectangles,
  bridges: bridgeBoard, wires: wireBoard, loops: loopBoard, stars: starBoard, locks: lockBoard };
export function studyRound(id, level, rng, adaptive = true) {
  const game = factories[id] ? factories[id](level, rng, adaptive) :
    ['matchnum', 'balance'].includes(id) ? pairBoard(id, level, rng) : numberBoard(id, level, rng);
  return { ...game, id };
}

// Shared board drawing utilities. Numeric boards keep their physical order
// in both languages, so a language change never mirrors a saved move.
const hues = ['#bfddec', '#ffd5b8', '#bbebca', '#e3d1fb', '#ffe694', '#fac4d0', '#aaebe6', '#e5e5bd', '#f0d4c1', '#d2dcf8', '#cdf0a8'];
const cable = ['#b03843', '#2462b8', '#087a62', '#8149ae', '#995209', '#a63279'];
const text = (label, cls = '') => h('span', { class: 'study-' + cls }, label);
function tint(cell, index) {
  cell.style.setProperty('--study-tone', hues[index % hues.length]);
}
function boundary(cell, i, regions, n) {
  const group = regions[i];
  tint(cell, group);
  const sides = [i < n || regions[i - n] !== group, i % n === n - 1 || regions[i + 1] !== group,
    i + n >= n * n || regions[i + n] !== group, i % n === 0 || regions[i - 1] !== group];
  cell.style.borderColor = sides.map(on => on ? '#345150' : '#ffffff83').join(' ');
  cell.style.borderWidth = sides.map(on => on ? '2px' : '1px').join(' ');
}
function routes(board, n, paths) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 ' + n * 100 + ' ' + n * 100);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'study-paths');
  for (const [points, color, width] of paths) {
    if (points.length < 2) continue;
    const line = document.createElementNS(ns, 'polyline');
    line.setAttribute('points', points.map(i => (i % n * 100 + 50) + ',' + (row(i, n) * 100 + 50)).join(' '));
    line.setAttribute('fill', 'none');
    line.setAttribute('stroke', color);
    line.setAttribute('stroke-width', width);
    line.setAttribute('stroke-linecap', 'round');
    line.setAttribute('stroke-linejoin', 'round');
    svg.append(line);
  }
  board.append(svg);
}

function numberGrid(game, s, ui) {
  const { id, n, clues, given, groups, targets, digits } = game;
  const { t, num, board, cell, key, tray, tell } = ui;
  const towers = id === 'towers', binary = id === 'binary', sums = id === 'sums';
  const edge = Number(towers || sums);
  const width = n + edge + Number(towers);
  board.style.setProperty('--study-n', width);
  const regions = given.map((_, i) => groups.findIndex(g => g.includes(i)));
  for (const slot of seq(width * width)) {
    const x = slot % width - edge, y = row(slot, width) - edge;
    if (x < 0 || y < 0 || x === n || y === n) {
      const col = x >= 0 && x < n, line = y >= 0 && y < n;
      if (!col && !line) board.append(text('', 'corner'));
      else {
        const clue = clues[col ? x + n : y], side = Number(x === n || y === n);
        const arrow = col ? side ? '↑' : '↓' : side ? '←' : '→';
        board.append(text([num(towers ? clue[side] : clue), text(arrow, 'arrow')], 'clue'));
      }
      continue;
    }
    const i = y * n + x, value = s.tiles[i], g = regions[i], label = value ? num(value - Number(binary)) : '';
    const tag = g >= 0 && groups[g][0] === i;
    let desc = label || t(['خالی', 'Empty']);
    if (g >= 0) desc += t(['، جمع ', ', sum ']) + num(targets[g]);
    if (sums) desc += t(['، جمع ردیف ', ', row sum ']) + num(clues[y]) + t(['، جمع ستون ', ', column sum ']) + num(clues[n + x]);
    if (towers) {
      const [left, right] = clues[y], [top, bottom] = clues[n + x];
      desc += t(['، چپ ', ', left ']) + num(left) + t(['، راست ', ', right ']) + num(right)
        + t(['، بالا ', ', top ']) + num(top) + t(['، پایین ', ', bottom ']) + num(bottom);
    }
    const total = tag && h('span', { class: 'study-total', 'aria-hidden': 'true', 'data-total': num(targets[g]) });
    const tile = cell(i, [total, text(label, 'value')], {
      selected: s.active === i, label: desc, disabled: !!given[i], cls: 'study-number',
    });
    tile.dataset.value = label ? String(value) : '';
    if (g >= 0) boundary(tile, i, regions, n);
    if (towers && value) tile.style.setProperty('--study-height', (value / n) * 80 + '%');
  }
  if (id === 'cages') board.append(text('', 'boxes'));
  if (!binary) {
    for (const v of [...digits, 0]) tray.append(key(v ? num(v) : '⌫', { value: v }, 'digit', v ? null : t(['پاک کردن', 'Erase'])));
  }
  const warning = !game.legal(s) || !s.tiles.includes(0);
  tell(warning ? ['یک خانه را عوض کنید یا راهنما را بزنید.', 'Check your entries or tap Hint.']
    : binary ? ['با لمس خانه، صفر و یک را عوض کنید.', 'Tap a square to cycle through 0, 1 and blank.']
    : sums ? ['جمع هر خط باید برابر عدد کنار پیکان باشد.', 'Make each line add up to its arrow clue.']
    : towers ? ['از هر طرف چند برج دیده می‌شود؟', 'How many towers can you see from each side?']
    : ['به جمع هر رنگ و کادرهای دو در دو دقت کنید.', 'Match each color’s sum. Check the 2 × 2 boxes.']);
}

function drawLoop(game, s, ui) {
  const { n, clues, links } = game;
  const { board, cell, tell, num, t } = ui;
  const used = game.totals(s), stride = n + 1;
  const layer = h('div', { class: 'study-lattice' });
  board.append(layer);
  const position = (element, x, y) => {
    element.style.left = x * 100 / n + '%';
    element.style.top = y * 100 / n + '%';
    layer.append(element);
  };
  clues.forEach((v, i) => {
    const tag = text(num(v), 'count');
    tag.classList.toggle('study-complete', used[i] === v);
    tag.classList.toggle('study-over', used[i] > v);
    position(tag, i % n + .5, row(i, n) + .5);
  });
  links.forEach(([a, b], i) => {
    const flat = b - a === 1;
    const label = t(flat ? ['خط افقی', 'Horizontal edge'] : ['خط عمودی', 'Vertical edge']);
    const adjacent = flat ? [a - row(a, stride) - n, a - row(a, stride)] :
      [a % stride ? a - row(a, stride) - 1 : -1, a % stride < n ? a - row(a, stride) : -1];
    const counts = adjacent.filter(k => k >= 0 && k < clues.length).map(k => num(clues[k])).join(', ');
    const button = cell(i, '', { cls: 'study-edge ' + (flat ? 'study-horizontal' : 'study-vertical'),
      selected: !!s[i], label: label + ' ' + num(i + 1) + t(['، عددها ', ', clues ']) + counts, noPosition: true });
    position(button, a % stride + (flat ? .5 : 0), row(a, stride) + (flat ? 0 : .5));
  });
  for (const i of seq(stride * stride)) position(text('', 'joint'), i % stride, row(i, stride));
  tell(used.every((v, i) => v === clues[i]) ? ['همهٔ خط‌ها باید یک حلقه بسازند.', 'Join all the edges into a single loop.']
    : used.some((v, i) => v > clues[i]) ? ['کنار عدد نارنجی خطی را بردارید.', 'Remove an edge beside an orange clue.']
    : ['لبه‌ها را بزنید و یک حلقه ببندید.', 'Tap edges to draw one unbroken loop.']);
}

function drawLock(game, s, ui) {
  const { n, digits } = game;
  const { t, num, board, cell, key, tray, tell } = ui;
  const entry = h('div', { class: 'study-code' }, seq(n).map(i => text(s.entry[i] ? num(s.entry[i]) : '·', 'slot')));
  const keypad = h('div', { class: 'study-keypad' });
  keypad.style.gridTemplateColumns = 'repeat(' + Math.ceil(digits.length / 2) + ', 1fr)';
  for (const v of digits) keypad.append(cell(v, num(v), { disabled: s.entry.includes(v) || s.entry.length === n, label: num(v), noPosition: true }));
  const guesses = h('div', { class: 'study-attempts' },
    h('div', { class: 'study-guess' }, t(['حدس', 'Guess']), text(t(['درست', 'Exact']), 'exact'), text(t(['جای دیگر', 'Elsewhere']), 'elsewhere')),
    [...s.guesses].reverse().map(g => h('div', { class: 'study-guess' },
      text(g.code.map(v => num(v)).join(' '), 'entry'), text(num(g.exact), 'exact'), text(num(g.misplaced), 'elsewhere'))));
  board.append(entry, keypad, guesses);
  const undo = key(t(['پاک کردن', 'Erase']), 0, 'erase'), check = key(t(['بررسی', 'Check']), 'check', 'check');
  undo.disabled = !s.entry.length;
  check.disabled = s.entry.length < n;
  tray.append(undo, check);
  tell(s.entry.length === n ? ['برای دیدن نتیجه، بررسی را بزنید.', 'Check this guess to see how close it is.']
    : ['رمز ' + num(n) + ' رقمی بسازید. تکرار نکنید.', 'Make a ' + num(n) + '-digit code. No repeats.']);
}

function drawGrid(game, s, ui) {
  const { id, n } = game;
  const { num, board, cell, key, tray, tell, t } = ui;
  const blank = t(['خالی', 'Empty']);
  if (id === 'doubles') {
    s.forEach((v, i) => {
      const tile = text(v ? num(v) : '', 'tile');
      tile.dataset.value = v;
      if (v) tint(tile, Math.log2(v));
      tile.dataset.index = i;
      board.append(tile);
    });
    const arrows = ['↑', '→', '↓', '←'];
    const names = [['بالا', 'Up'], ['راست', 'Right'], ['پایین', 'Down'], ['چپ', 'Left']];
    for (const dir of [3, 0, 2, 1]) tray.append(key(arrows[dir], dir, 'slide', t(names[dir])));
    tell(['کاشی‌ها را بلغزانید تا به ' + num(game.goal) + ' برسید.', 'Slide and merge to make ' + num(game.goal) + '.']);
  } else if (id === 'chain') {
    game.values.forEach((v, i) => {
      const tile = cell(i, num(v), { selected: s.includes(i), cls: 'study-dot', label: num(v) });
      tint(tile, v);
      if (s.at(-1) === i) tile.classList.add('study-head');
    });
    routes(board, n, [[s, '#18594d', 14]]);
    tell(['زنجیرهٔ همسان بسازید. ', 'Join matching neighbors. '], num(s.length) + ' / ' + num(game.goal));
  } else if (id === 'safe') {
    s.tiles.forEach((v, i) => {
      const count = game.clues[i];
      const tile = cell(i, v === 2 ? '⚑' : v ? num(count) : '', {
        cls: v === 1 ? 'study-open' : 'study-hidden', disabled: v === 1, selected: v === 2,
        label: v === 2 ? t(['پرچم', 'Flagged']) : v ? num(count) : t(['بسته', 'Covered']),
      });
      if (v === 1) tile.style.color = ['#51776e', ...cable][count] || '#67314e';
    });
    const flag = key('⚑ ' + t(['پرچم', 'Flag']), 'flag', 'flag');
    flag.setAttribute('aria-pressed', String(s.flag));
    tray.append(flag);
    tell(s.flag ? ['برای نشانه‌گذاری سنگ‌ها بزنید.', 'Tap to mark rocks. Tap Flag again to open squares.']
      : [num(game.rocks.length) + ' سنگ پنهان است. خانه‌های امن را باز کنید.', num(game.rocks.length) + ' hidden rocks. Open the safe squares.']);
  } else if (id === 'regions') {
    s.tiles.forEach((v, i) => {
      const g = game.tags.indexOf(i);
      const label = g >= 0 ? num(game.groups[g].length) : '';
      const tile = cell(i, label, { label: label || blank, selected: i === s.from, cls: v ? 'study-filled' : '' });
      if (v) boundary(tile, i, s.tiles, n);
    });
    tell(s.from < 0 ? ['گوشهٔ اول را بزنید. برای پاک کردن، مستطیل را بزنید.', 'Tap a first corner. Tap a colored rectangle to erase it.']
      : ['حالا گوشهٔ روبه‌رو را بزنید.', 'Now tap the opposite corner.']);
  } else if (id === 'bridges') {
    const paths = [];
    s.links.forEach((count, i) => {
      if (!count) return;
      paths.push([game.edges[i], '#724d2b', count === 1 ? 12 : 32]);
      if (count === 2) paths.push([game.edges[i], '#ffe6a4', 11]);
    });
    routes(board, n, paths);
    for (const [j, i] of game.islands.entries()) {
      const have = num(game.degree(s.links, i)), total = num(game.goals[j]);
      const tile = cell(i, total, { selected: i === s.from, label: have + ' / ' + total, cls: 'study-island' });
      tile.style.gridArea = (row(i, n) + 1) + ' / ' + (i % n + 1);
      tile.classList.toggle('study-complete', game.full(s, j));
    }
    tell(s.from < 0 && game.islands.every((_, j) => game.full(s, j))
      ? ['پل‌ها را تغییر دهید تا همهٔ جزیره‌ها به هم وصل شوند.', 'Change a bridge to connect the separate groups.']
      : s.from < 0 ? ['برای افزودن یا تغییر پل دو جزیره را بزنید.', 'Tap two islands to build or change a bridge.']
      : ['جزیرهٔ دوم را بزنید. ', 'Choose the other island. '],
      s.from < 0 ? '' : num(game.degree(s.links, s.from)) + ' / ' + num(game.goals[game.islands.indexOf(s.from)]));
  } else if (id === 'wires') {
    for (const i of seq(n * n)) {
      const j = game.owner(i), k = s.lines.findIndex(path => path.includes(i));
      const label = j >= 0 ? num(j + 1) : k >= 0 ? num(k + 1) : blank;
      const tile = cell(i, j < 0 ? '' : label, { label, selected: s.active >= 0 && i === s.lines[s.active].at(-1),
        cls: j < 0 ? 'study-track' : 'study-terminal' });
      if (j >= 0) tile.style.backgroundColor = cable[j];
    }
    routes(board, n, s.lines.map((line, j) => [line, cable[j], 24]));
    tell(s.active < 0 ? ['برای شروع یک عدد را بزنید.', 'Start a wire at a number. Fill every square.']
      : ['مسیر را با لمس خانهٔ کناری ادامه دهید.', 'Tap a neighbor to extend your wire.']);
  } else if (id === 'stars') {
    game.areas.forEach((g, i) => {
      const star = s.includes(i), blocked = !star && game.blocked(s, i);
      const label = t(['بخش ', 'Region ']) + num(g + 1) + ' ' + t(star ? ['ستاره', 'Star'] : blocked ? ['بسته', 'Blocked'] : ['خالی', 'Empty']);
      const tile = cell(i, star ? '★' : blocked ? '·' : '', { selected: star, label, cls: 'study-region' });
      boundary(tile, i, game.areas, n);
    });
    tell(['در هر بخش یک ستاره بگذارید. ', 'One star per region. '], num(s.length) + ' / ' + num(n));
  } else if (id === 'balance' || id === 'matchnum') {
    const ten = id === 'matchnum';
    game.cards.forEach((card, i) => {
      const gone = s.gone.includes(i);
      const label = ten ? num(card.value) : num(card.a) + ' ' + card.op + ' ' + num(card.b);
      const tile = cell(i, gone ? '✓' : label, { label: gone ? t(['جفت شد', 'Matched']) : label, selected: s.from === i,
        cls: 'study-pair', disabled: gone });
      if (!gone) tint(tile, ten ? card.value % 5 : i % 2);
    });
    tell(ten ? ['جفت‌هایی پیدا کنید که جمعشان ده باشد. ', 'Make ten. '] : ['جواب‌های مساوی را جفت کنید. ', 'Match equal answers. '],
      num(s.gone.length / 2) + ' / ' + num(game.cards.length / 2));
  }
}

function play(ctx, id) {
  const { root, t, num, level, rng, state } = ctx;
  const game = studyRound(id, level, rng, ctx.adaptive);
  const log = [], history = [game.start];
  const current = () => history.at(-1);
  function record(action) {
    if (action == null || game.solved(current())) return false;
    const next = game.move(current(), action);
    if (!next) return false;
    log.push(action);
    history.push(next);
    return true;
  }
  if (Array.isArray(state?.moves)) {
    for (const action of state.moves) {
      if (!record(action)) break;
    }
  }
  const button = (label, cls, fn, attrs = {}) =>
    h('button', { type: 'button', class: 'study-' + cls, onClick: fn, ...attrs }, label);
  const status = h('p', { class: 'study-status', role: 'status' });
  const tell = (pair, extra = '') => status.replaceChildren(t(pair), extra && h('bdi', { dir: 'ltr' }, extra));
  const board = h('div', { class: 'study-board', dir: 'ltr' });
  const tray = h('div', { class: 'study-tray', dir: 'ltr' });
  const undo = button(t(['برگردان', 'Undo']), 'undo', () => {
    if (!log.length) return;
    ctx.assist?.('undo');
    log.pop();
    history.pop();
    update();
  });
  const hint = button(t(['راهنما', 'Hint']), 'hint', () => dispatch(game.hint(current()), true));
  const panel = h('section', { class: 'study-game', 'data-game': id },
    status, board, tray, h('div', { class: 'study-controls' }, undo, hint));
  root.append(panel);

  function cell(i, content, { label, selected, disabled, cls = '', noPosition } = {}) {
    const y = num(row(i, game.n) + 1), x = num(i % game.n + 1);
    const where = noPosition ? '' : t(['ردیف ' + y + '، ستون ' + x + '. ', 'Row ' + y + ', column ' + x + '. ']);
    const el = button(content, 'cell ' + cls, () => dispatch(i), {
      'data-index': i, 'aria-label': where + label, disabled,
      'aria-pressed': selected == null ? null : String(selected),
    });
    board.append(el);
    return el;
  }
  const key = (label, action, cls, name) => button(label, cls, () => dispatch(action),
    { 'data-key': action.value ?? action, 'aria-label': name });
  const ui = { t, num, cell, key, board, tray, tell };
  function draw(last) {
    board.replaceChildren();
    tray.replaceChildren();
    undo.disabled = !log.length;
    board.style.setProperty('--study-n', game.n);
    const s = current();
    if (game.given) numberGrid(game, s, ui);
    else if (id === 'loops') drawLoop(game, s, ui);
    else if (id === 'locks') drawLock(game, s, ui);
    else drawGrid(game, s, ui);
    if (game.solved(s)) {
      tell(['آفرین، کامل شد!', 'You solved it!']);
      panel.inert = true;
    }
    if (last) {
      const target = panel.querySelector(last);
      if (target && !target.disabled) target.focus({ preventScroll: true });
    }
  }
  function update(last) {
    ctx.save({ moves: [...log] });
    draw(last);
    const won = game.solved(current());
    ctx.sound?.(won ? 'good' : 'tap');
    if (won) ctx.win();
  }
  function dispatch(action, helped = false) {
    const before = current();
    if (game.solved(before)) return;
    if (helped) ctx.assist?.('hint');
    const focused = document.activeElement?.dataset;
    const last = focused?.index != null ? '[data-index="' + focused.index + '"]'
      : focused?.key != null ? '[data-key="' + focused.key + '"]' : null;
    if (!record(action)) {
      if (!helped) ctx.assist?.('miss');
      tell(game.invalid || ['دوباره امتحان کنید.', 'Try another move.']);
      return;
    }
    const after = current();
    const rock = id === 'safe' && !helped && !before.flag && !before.tiles[action] && after.tiles[action] === 2;
    // Cycling a binary tile and testing a new lock combination are ordinary moves.
    const conflict = game.given && id !== 'binary' && action.value && game.legal(before) && !game.legal(after);
    if (!helped && (rock || conflict)) ctx.assist?.('miss');
    update(last);
    if (game.solved(after)) return;
    if (rock) {
      tell(['سنگ پیدا شد و برایتان پرچم گذاشتیم.', 'A rock! It’s flagged for you.']);
    }
    const paired = after.gone && after.gone.length > before.gone.length;
    const changed = helped ? [...board.querySelectorAll('.study-cell,.study-tile')].find(node => {
      const i = Number(node.dataset.index);
      if (game.given || ['regions', 'safe'].includes(id)) return before.tiles[i] !== after.tiles[i] || after.from === i;
      if (id === 'doubles') return before[i] !== after[i] && after[i];
      if (id === 'bridges') return game.edges[action.edge].includes(i);
      return action === i;
    }) : null;
    if (changed) changed.classList.add('study-tip');
    if (paired || (id === 'stars' && before.length < after.length)) {
      const el = board.querySelector('[data-index="' + action + '"]');
      const rect = el.getBoundingClientRect();
      ctx.burst?.(rect.x + rect.width / 2, rect.y + rect.height / 2, 'spark');
    }
  }
  if (id === 'doubles') {
    let start;
    board.addEventListener('pointerdown', event => {
      board.setPointerCapture(event.pointerId);
      start = [event.clientX, event.clientY];
    });
    board.addEventListener('pointerup', event => {
      if (!start) return;
      const dx = event.clientX - start[0], dy = event.clientY - start[1];
      start = null;
      if (Math.max(Math.abs(dx), Math.abs(dy)) > 20) dispatch(Math.abs(dx) > Math.abs(dy) ? dx > 0 ? 1 : 3 : dy > 0 ? 2 : 0);
    });
    panel.addEventListener('keydown', event => {
      const dir = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'].indexOf(event.key);
      if (dir < 0) return;
      event.preventDefault();
      dispatch(dir);
    });
  }
  draw();
}

export const doubles = ctx => play(ctx, 'doubles');
export const chain = ctx => play(ctx, 'chain');
export const safe = ctx => play(ctx, 'safe');
export const regions = ctx => play(ctx, 'regions');
export const cages = ctx => play(ctx, 'cages');
export const sums = ctx => play(ctx, 'sums');
export const bridges = ctx => play(ctx, 'bridges');
export const wires = ctx => play(ctx, 'wires');
export const matchnum = ctx => play(ctx, 'matchnum');
export const towers = ctx => play(ctx, 'towers');
export const binary = ctx => play(ctx, 'binary');
export const loops = ctx => play(ctx, 'loops');
export const balance = ctx => play(ctx, 'balance');
export const stars = ctx => play(ctx, 'stars');
export const locks = ctx => play(ctx, 'locks');

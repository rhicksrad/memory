import test from 'node:test';
import assert from 'node:assert/strict';
import { studyRound } from '../js/study.js';
import { studyGames } from '../js/study-list.js';

function seeded(id, level) {
  let x = level;
  for (const c of id) x = Math.imul(x ^ c.charCodeAt(0), 16777619);
  return () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296;
}
const seq = n => Array.from({ length: n }, (_, i) => i);
const sum = a => a.reduce((x, y) => x + y, 0);
const row = (i, n) => Math.floor(i / n);
const unique = a => assert.equal(new Set(a).size, a.length);
const adjacent = (a, b, n) => Math.abs(row(a, n) - row(b, n)) + Math.abs(a % n - b % n) === 1;

function checkNumbers(g, values) {
  const { n, id } = g;
  const rows = seq(n).map(r => values.slice(r * n, r * n + n));
  const cols = seq(n).map(x => rows.map(line => line[x]));
  assert.ok(values.every((v, i) => g.digits.includes(v) && (!g.given[i] || v === g.given[i])));
  if (id === 'binary') {
    unique(rows.map(a => a.join()));
    unique(cols.map(a => a.join()));
    for (const line of [...rows, ...cols]) {
      assert.equal(line.filter(v => v === 1).length, n / 2);
      assert.doesNotMatch(line.join(''), /111|222/);
    }
  } else {
    const visible = line => line.reduce(([seen, high], v) => v > high ? [seen + 1, v] : [seen, high], [0, 0])[0];
    [...rows, ...cols].forEach((line, k) => {
      unique(line);
      if (id === 'sums') assert.equal(sum(line), g.clues[k]);
      if (id === 'towers') assert.deepEqual([visible(line), visible([...line].reverse())], g.clues[k]);
    });
    if (id === 'cages') {
      for (const i of [0, 2, 8, 10]) unique([0, 1, 4, 5].map(j => values[i + j]));
      g.groups.forEach((cells, k) => assert.equal(sum(cells.map(i => values[i])), g.targets[k]));
    }
  }
  assert.deepEqual(g.solutions(g.given), [values]);
}

function checkConnected(edges, nodes) {
  const visited = new Set();
  function visit(i) {
    if (visited.has(i)) return;
    visited.add(i);
    edges.filter(e => e.includes(i)).flat().forEach(visit);
  }
  visit(nodes[0]);
  assert.deepEqual(visited, new Set(nodes));
}

function checkResult(g, s) {
  const { n, id } = g;
  if (g.given) return checkNumbers(g, s.tiles);
  if (id === 'doubles') {
    assert.equal(Math.max(...s), g.goal);
    assert.equal(sum(s), sum(g.start));
  } else if (id === 'chain') {
    assert.equal(s.length, g.goal);
    unique(s);
    assert.ok(s.every((i, k) => g.values[i] === g.values[s[0]] && (!k || adjacent(i, s[k - 1], n))));
  } else if (id === 'safe') {
    s.tiles.forEach((v, i) => {
      assert.equal(v === 1, !g.rocks.includes(i));
      const neighbors = g.rocks.filter(j => j !== i && Math.abs(i % n - j % n) <= 1 && Math.abs(row(i, n) - row(j, n)) <= 1);
      assert.equal(g.clues[i], neighbors.length);
    });
  } else if (id === 'regions') {
    assert.ok(s.tiles.every(Boolean));
    g.tags.forEach((tag, k) => {
      const cells = seq(n * n).filter(i => s.tiles[i] === k + 1);
      assert.ok(cells.includes(tag));
      assert.equal(cells.length, g.groups[k].length);
      const width = new Set(cells.map(i => i % n)).size;
      const height = new Set(cells.map(i => row(i, n))).size;
      assert.equal(width * height, cells.length);
    });
  } else if (id === 'bridges') {
    const links = g.edges.filter((_, i) => s.links[i]);
    const inside = [];
    g.islands.forEach((i, j) => assert.equal(sum(g.edges.map((e, k) => e.includes(i) ? s.links[k] : 0)), g.goals[j]));
    for (const [a, b] of links) {
      assert.ok(a % n === b % n || row(a, n) === row(b, n));
      for (let i = a + (a % n === b % n ? n : 1); i < b; i += a % n === b % n ? n : 1) inside.push(i);
    }
    unique([...inside, ...g.islands]);
    checkConnected(links, g.islands);
  } else if (id === 'wires') {
    unique(s.lines.flat());
    assert.equal(s.lines.flat().length, n * n);
    s.lines.forEach((path, i) => {
      assert.deepEqual(new Set([path[0], path.at(-1)]), new Set(g.endpoints[i]));
      assert.ok(path.every((v, j) => !j || adjacent(v, path[j - 1], n)));
    });
  } else if (id === 'loops') {
    const links = g.links.filter((_, i) => s[i]);
    const points = [...new Set(links.flat())];
    checkConnected(links, points);
    assert.ok(points.every(i => links.filter(e => e.includes(i)).length === 2));
    g.clues.forEach((target, i) => {
      const k = row(i, n) * (n + 1) + i % n;
      const corners = [k, k + 1, k + n + 1, k + n + 2];
      assert.equal(links.filter(e => e.every(v => corners.includes(v))).length, target);
    });
  } else if (id === 'stars') {
    assert.equal(s.length, n);
    unique(s.map(i => i % n));
    unique(s.map(i => row(i, n)));
    unique(s.map(i => g.areas[i]));
    for (const i of s) for (const j of s) {
      if (i !== j && Math.abs(i % n - j % n) === 1) assert.ok(Math.abs(row(i, n) - row(j, n)) > 1);
    }
  } else if (id === 'locks') {
    for (const guess of s.guesses) {
      unique(guess.code);
      assert.equal(guess.code.length, n);
      assert.equal(guess.exact, guess.code.filter((v, i) => g.secret[i] === v).length);
      assert.equal(guess.misplaced, guess.code.filter((v, i) => g.secret.includes(v) && g.secret[i] !== v).length);
    }
    assert.deepEqual(s.guesses.at(-1).code, g.secret);
  } else {
    unique(s.gone);
    assert.equal(s.gone.length, g.cards.length);
    const value = ({ a, b, op }) => op === '+' ? a + b : op === '×' ? a * b : a - b;
    for (let i = 0; i < s.gone.length; i += 2) {
      const [a, b] = s.gone.slice(i, i + 2).map(k => g.cards[k]);
      if (id === 'balance') assert.equal(value(a), value(b));
      else assert.equal(a.value + b.value, 10);
    }
  }
}

// Hints may set a bridge, change flag mode, or enter a digit directly.
// Demonstrate that the ordinary player controls can reach the same board.
function manual(g, s, a) {
  if (typeof a !== 'object') return g.move(s, a);
  if (g.id === 'bridges') {
    for (let times = 0; times < 3 && s.links[a.edge] !== a.value; times++) {
      for (const k of g.edges[a.edge]) s = g.move(s, k);
    }
  } else if (g.id === 'safe') {
    if (a.flag) s = g.move(s, 'flag');
    s = g.move(s, a.cell);
    if (a.flag) s = g.move(s, 'flag');
  } else if (g.id === 'binary') {
    for (let times = 0; times < 3 && s.tiles[a.index] !== a.value; times++) s = g.move(s, a.index);
  } else {
    s = g.move(s, a.index);
    s = g.move(s, { value: a.value });
  }
  return s;
}

for (const [id] of studyGames) {
  test(id + ' has deterministic openings and solvable ordinary controls', () => {
    for (let level = 1; level <= 30; level++) {
      const g = studyRound(id, level, seeded(id, level));
      const copy = studyRound(id, level, seeded(id, level));
      assert.deepEqual(JSON.parse(JSON.stringify(g)), JSON.parse(JSON.stringify(copy)));
      let s = g.start, count = 0;
      while (!g.solved(s)) {
        const action = g.hint(s);
        assert.ok(action != null && count++ < 80, id + ' level ' + level);
        s = manual(g, s, action);
        assert.ok(s);
      }
      assert.ok(count > 1);
      checkResult(g, s);
    }
  });
}

test('hints recover from arbitrary moves, including wrong guesses, flags and incomplete paths', () => {
  for (const [id] of studyGames) {
    for (const level of [1, 4, 7, 12, 19, 25, 39, 88]) {
      const rng = seeded('mixed-' + id, level);
      const g = studyRound(id, level, rng);
      const random = n => Math.floor(rng() * n);
      const pick = a => a[random(a.length)];
      let s = g.start;
      for (let i = 0; i < 35 && !g.solved(s); i++) {
        let a = random(g.n * g.n);
        if (id === 'doubles') a = random(4);
        if (id === 'safe' && rng() < .2) a = 'flag';
        if (g.given && id !== 'binary' && rng() < .5) a = { value: pick(g.digits) };
        if (id === 'bridges') a = pick(g.islands);
        if (id === 'loops') a = random(g.links.length);
        if (id === 'locks') a = s.entry.length === g.n ? 'check' : pick(g.digits);
        if (g.cards) a = random(g.cards.length);
        s = g.move(s, a) || s;
      }
      const seen = new Set();
      while (!g.solved(s)) {
        const snapshot = JSON.stringify(s);
        assert.ok(!seen.has(snapshot) && seen.size < 90, id + ' level ' + level);
        seen.add(snapshot);
        const action = g.hint(s);
        assert.ok(action != null, id + ' level ' + level);
        s = g.move(s, action);
        assert.ok(s);
      }
      checkResult(g, s);
    }
  }
});

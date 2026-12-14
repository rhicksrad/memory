import assert from 'node:assert/strict';
import test from 'node:test';
import { createGarden, gardenHint, gardenSwap, remixGarden, resizeGarden } from '../js/shiraz-engine.js';

const indices = s => Array.from(s.tiles.keys());
const sorted = tiles => tiles.slice().sort((a, b) => a - b);

function triples(tiles) {
  const hits = new Set(), cols = tiles.length === 81 ? 9 : 6;
  for (const i of tiles.keys()) {
    for (const d of [1, cols]) {
      if (d === 1 ? i % cols > cols - 3 : i >= tiles.length - 2 * cols) continue;
      if (tiles[i] === tiles[i + d] && tiles[i] === tiles[i + 2 * d])
        hits.add(i).add(i + d).add(i + 2 * d);
    }
  }
  return hits;
}

function swapped(tiles, a, b) {
  const result = tiles.slice();
  [result[a], result[b]] = [tiles[b], tiles[a]];
  return result;
}

function checkMove(s, a, b, { state, waves, remixed }) {
  const { cols, rows } = s, cells = indices(s);
  let board = swapped(s.tiles, a, b);
  let score = s.score, collected = s.collected;
  assert(waves.length >= 1 && waves.length <= 8);
  for (const [k, { tiles, from, cleared, points, bonus }] of waves.entries()) {
    const runs = triples(board);
    assert(runs.size >= 3);
    for (const i of runs) assert(cleared.includes(i));
    assert.equal(new Set(cleared).size, cleared.length);
    if (!bonus) assert.deepEqual(sorted(cleared), sorted([...runs]));
    assert.equal(points, 10 * cleared.length * (k + 1));
    score += points;
    collected += cleared.length;
    assert.equal(tiles.length, cols * rows);
    assert.equal(from.length, cols * rows);
    assert(tiles.every(c => Number.isInteger(c) && c >= 0 && c < s.kinds));
    for (let x = 0; x < cols; x++) {
      const column = cells.filter(i => i % cols === x);
      const survivors = column.filter(i => !cleared.includes(i));
      const arrivals = rows - survivors.length;
      const sources = column.slice(0, arrivals).map(i => i - cols * arrivals).concat(survivors);
      assert.deepEqual(column.map(i => from[i]), sources);
      for (const i of column) if (from[i] >= 0) assert.equal(tiles[i], board[from[i]]);
    }
    board = tiles;
  }
  assert.equal(triples(board).size, 0);
  assert.equal(triples(state.tiles).size, 0);
  assert.equal(state.moves, s.moves + 1);
  assert.equal(state.goal, s.goal);
  assert.equal(state.collected, collected);
  assert.equal(state.score, score);
  if (remixed) {
    assert.equal(gardenHint({ cols, tiles: board }), null);
    assert.notDeepEqual(state.tiles, board);
    assert.deepEqual(sorted(state.tiles), sorted(board));
  } else assert.deepEqual(state.tiles, board);
  assert(gardenHint(state));
}

test('Shiraz opens without runs and accepts exactly the adjacent swaps that make a match', () => {
  for (const cols of [6, 9]) for (const level of [1, 3, 5, 10, 12, 26, 99]) {
    const s = createGarden(level, () => .417, cols), cells = indices(s);
    const rows = cols === 6 ? 7 : 9;
    assert.deepEqual([s.cols, s.rows, s.tiles.length, s.moves, s.score, s.collected], [cols, rows, cols * rows, 0, 0, 0]);
    assert.equal(triples(s.tiles).size, 0);
    Object.freeze(s.tiles);
    Object.freeze(s);
    let best = 0;
    for (const i of cells) for (const j of cells.slice(i)) {
      const valid = Math.abs(i % cols - j % cols) + Math.abs(Math.floor(i / cols) - Math.floor(j / cols)) === 1 &&
        triples(swapped(s.tiles, i, j)).size > 0;
      const move = gardenSwap(s, i, j);
      assert.equal(!!move, valid);
      if (!move) continue;
      assert.deepEqual(gardenSwap(s, j, i), move);
      checkMove(s, i, j, move);
      best = Math.max(best, move.waves[0].cleared.length);
    }
    assert(best > 0);
    assert.equal(gardenSwap(s, ...gardenHint(s)).waves[0].cleared.length, best);
    for (const bad of [-1, cells.length, NaN, '2', .5, null]) assert.equal(gardenSwap(s, bad, 1), null);
  }
});

test('Shiraz is reproducible from constant sources, playable to goal and reloadable mid-round', () => {
  for (const cols of [6, 9]) for (const value of [0, .5, 1 - Number.EPSILON]) {
    let lastGoal = 0;
    for (const level of [1, 2, 3, 5, 6, 10, 14, 18, 22, 26, 1000]) {
      let s = createGarden(level, () => value, cols);
      assert.deepEqual(s, createGarden(level, () => value, cols));
      assert.equal(s.kinds, level < 5 ? 4 : level < 12 ? 5 : 6);
      assert(s.goal >= lastGoal && s.goal <= 110);
      if (level === 1) assert.equal(s.goal, 24);
      lastGoal = s.goal;
      while (s.collected < s.goal) {
        assert(s.moves < Math.ceil(s.goal / 3));
        const [a, b] = gardenHint(s);
        const saved = JSON.stringify(s);
        const move = gardenSwap(s, a, b);
        assert.equal(JSON.stringify(s), saved);
        assert.deepEqual(gardenSwap(JSON.parse(saved), a, b), move);
        checkMove(s, a, b, move);
        s = move.state;
      }
    }
    assert.equal(lastGoal, 110);
  }
});

function fixture(rows, seed = 0, kinds = 6) {
  const tiles = rows.replaceAll(' ', '').split('').map(Number);
  const cols = rows.split(' ')[0].length;
  assert.equal(tiles.length, cols === 6 ? 42 : 81);
  assert.equal(triples(tiles).size, 0);
  return { ...createGarden(15, () => 0, cols), tiles, seed, kinds, moves: 9, score: 430, collected: 36 };
}

test('Shiraz sweeps full lines, clears a matched color and clips intersection blooms at the edge', () => {
  for (const [rows, a, b, bonus, cleared] of [
    ['414412 441245 520054 044341 305314 210102 450105', 1, 7, 'line', [0, 1, 2, 3, 4, 5]],
    ['455232 501151 030024 515305 023351 030534 232312', 33, 34, 'line', [3, 9, 15, 21, 27, 33, 39]],
    ['131330 313121 113030 122122 220221 110031 301033', 20, 26, 'color', [10, 19, 22, 23, 24, 25, 26, 27, 28, 29]],
    ['121145 013450 214501 345012 450123 501234 012345', 0, 1, 'burst', [0, 1, 2, 3, 6, 7, 8, 13]],
    ['121145012 013450123 214501234 345012345 450123450 501234501 012345012 123450123 234501234',
      0, 1, 'burst', [0, 1, 2, 3, 9, 10, 11, 19]],
    ['420435 331341 522514 430502 550055 335351 235224', 21, 27, null, [20, 21, 22, 27, 28, 29]],
  ]) {
    const s = fixture(rows);
    const move = gardenSwap(s, a, b);
    assert.equal(move.waves[0].bonus, bonus);
    assert.deepEqual(move.waves[0].cleared, cleared);
    checkMove(s, a, b, move);
  }
});

test('Shiraz cascades settle naturally or finish with an eighth-wave garden bloom', () => {
  const s = fixture('122001 323211 200313 213202 322022 302213 003202', 3149603671, 4);
  const move = gardenSwap(s, 21, 27);
  assert.equal(move.waves.length, 8);
  assert.equal(move.waves[7].bonus, 'burst');
  assert.deepEqual(move.waves[7].cleared, indices(s));
  checkMove(s, 21, 27, move);
});

for (const [s, a, b] of [
  [fixture('033543 120115 454500 355052 424154 310244 245305', 3723983307), 15, 21],
  [fixture('011345012 123450123 234501234 345012345 450123450 501234501 012345012 123450123 234501234', 5), 0, 9],
]) test('Shiraz automatically and manually remixes the ' + s.cols + '-column board for free', () => {
  const move = gardenSwap(s, a, b);
  assert(move.remixed);
  checkMove(s, a, b, move);
  Object.freeze(s.tiles);
  Object.freeze(s);
  const shuffled = remixGarden(s);
  assert.deepEqual(shuffled, remixGarden(s));
  assert.deepEqual({ ...shuffled, tiles: s.tiles, seed: s.seed }, s);
  assert.notDeepEqual(shuffled.tiles, s.tiles);
  assert.deepEqual(sorted(shuffled.tiles), sorted(s.tiles));
  assert.equal(triples(shuffled.tiles).size, 0);
  assert(gardenHint(shuffled));
});

for (const cols of [6, 9]) test('Shiraz preserves a lopsided bag on the ' + cols + '-column board', () => {
  const row = ['001', '010', '100'];
  const tiles = Array.from({ length: cols === 6 ? 7 : 9 }, (_, i) => row[i % 3].repeat(cols / 3));
  let s = fixture(tiles.join(' '), 17, 4);
  for (let i = 0; i < 4; i++) {
    const next = remixGarden(s);
    assert.notDeepEqual(next.tiles, s.tiles);
    assert.deepEqual(sorted(next.tiles), sorted(s.tiles));
    assert.equal(triples(next.tiles).size, 0);
    assert(gardenHint(next));
    s = next;
  }
});

test('Shiraz defaults to nine columns and resizing deals a fresh board without losing progress', () => {
  let s = createGarden(8, () => .23);
  assert.deepEqual(s, createGarden(8, () => .23, 9));
  s = gardenSwap(s, ...gardenHint(s)).state;
  for (const cols of [6, 9, 6, 9]) {
    Object.freeze(s.tiles);
    Object.freeze(s);
    assert.equal(resizeGarden(s, s.cols), s);
    const next = resizeGarden(s, cols);
    assert.deepEqual(next, resizeGarden(JSON.parse(JSON.stringify(s)), cols));
    assert.deepEqual({ ...next, cols: s.cols, rows: s.rows, seed: s.seed, tiles: s.tiles }, s);
    assert.notEqual(s.seed, next.seed);
    assert.equal(next.cols, cols);
    assert.equal(next.rows, cols === 6 ? 7 : 9);
    assert.equal(next.tiles.length, next.cols * next.rows);
    assert.equal(triples(next.tiles).size, 0);
    const [a, b] = gardenHint(next);
    const move = gardenSwap(next, a, b);
    checkMove(next, a, b, move);
    s = move.state;
  }
});

test('Shiraz keeps the original six-column seed sequence across a three-wave turn', () => {
  const s = createGarden(1, () => .25, 6);
  assert.equal(s.tiles.join(''), '210131100223322030201221201131330100301221');
  assert.deepEqual(gardenHint(s), [32, 33]);
  const { state, waves } = gardenSwap(s, 32, 33);
  assert.equal(waves.length, 3);
  assert.equal(state.seed, 2519029031);
  assert.equal(state.tiles.join(''), '212332102032320100203021203221330133303220');
});

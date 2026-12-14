import assert from 'node:assert/strict';
import test from 'node:test';
import { nonogramBoard, sudokuBoard, lanternBoard, lanternSolution, toggleLanterns } from '../js/logic.js';

function random(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// Count solutions independently, trying every row still compatible with
// the prefixes of the column clues, including clues for entirely blank lines.
function pictureSolutions({ n, lines }) {
  const options = Array.from({ length: 1 << n }, (_, i) => i.toString(2).padStart(n, '0'));
  const groups = bits => bits.match(/1+/g)?.map(s => s.length).join() ?? '0';
  const candidates = lines.map(({ clue }) => options.filter(bits => groups(bits) === clue.join()));
  const cols = candidates.slice(n).map(choices => new Set(choices.flatMap(s => [...s].map((_, i) => s.slice(0, i + 1)))));
  const found = [];
  function tryRow(y, bits, prefixes) {
    if (y === n) return found.push(bits);
    for (const row of candidates[y]) {
      const next = prefixes.map((start, i) => start + row[i]);
      if (next.every((s, i) => cols[i].has(s))) tryRow(y + 1, bits + row, next);
    }
  }
  tryRow(0, '', Array(n).fill(''));
  return found;
}

test('the 24 painted pictures and 200 seeded tiles have exactly one solution', () => {
  const seen = new Set();
  for (let level = 1; level <= 224; level++) {
    const board = nonogramBoard(level, random(level));
    assert.ok(board, 'unresolved picture ' + level);
    const { colors, answer, n, order } = board;
    assert.equal(colors.length, n * n);
    assert.match(colors.join(''), /^[.rygbclopt]+$/);
    assert.ok(board.lines.slice(n).every(line => line.clue.length <= 3));
    assert.equal(new Set(order).size, n * n);
    assert.deepEqual(pictureSolutions(board), [answer.join('')], 'picture ' + level);
    seen.add(answer.join(''));
  }
  assert.ok(seen.size > 210);
});

function sudokuSolutions(given) {
  const board = [...given], results = [];
  function fill(i) {
    if (i === 16) return results.push([...board]);
    for (let digit = 1; digit <= 4; digit++) {
      if (given[i] && given[i] !== digit) continue;
      const box = index => Math.floor(index / 8) * 2 + ((index % 4) >> 1);
      if (board.slice(0, i).some((v, j) => v === digit &&
          ((i >> 2) === (j >> 2) || i % 4 === j % 4 || box(i) === box(j)))) continue;
      board[i] = digit;
      fill(i + 1);
    }
  }
  fill(0);
  return results;
}

test('mini Sudoku gives unique 4×4 boards with a gentle start', () => {
  const seen = new Set();
  for (let level = 1; level <= 250; level++) {
    const { given, answer } = sudokuBoard(level, random(level));
    assert.deepEqual(sudokuSolutions(given), [answer]);
    assert.ok(given.includes(0));
    if (level === 1) assert.equal(given.filter(v => !v).length, 4);
    seen.add(given.join(''));
  }
  assert.ok(seen.size > 235);
});

test('lanterns toggle only orthogonal neighbors, never across an edge', () => {
  for (const n of [3, 4, 5]) {
    for (let i = 0; i < n * n; i++) {
      const values = Array(n * n).fill(0);
      toggleLanterns(values, n, i);
      values.forEach((value, j) => {
        const dx = Math.abs((i % n) - (j % n));
        const dy = Math.abs(Math.floor(i / n) - Math.floor(j / n));
        assert.equal(value, Number(dx + dy <= 1));
      });
      toggleLanterns(values, n, i);
      assert.ok(values.every(v => !v));
    }
  }
});

test('every lantern hint moves toward a win, even after arbitrary presses', () => {
  const seen = new Set();
  for (let level = 1; level <= 250; level++) {
    const rng = random(level);
    const { n, values } = lanternBoard(level, rng);
    seen.add(values.join(''));
    assert.ok(values.includes(0));
    if (level === 1) assert.deepEqual(lanternSolution(values, n), [4]);
    for (let k = 0; k < 13; k++) toggleLanterns(values, n, Math.floor(rng() * n * n));
    let path = lanternSolution(values, n);
    while (path.length) {
      toggleLanterns(values, n, path[0]);
      const next = lanternSolution(values, n);
      assert.equal(next.length, path.length - 1);
      path = next;
    }
    assert.ok(values.every(Boolean));
  }
  assert.ok(seen.size > 235);
});

test('even a constant seed cannot produce a broken or pre-solved round', () => {
  for (const rng of [() => 0, () => .5, () => .99999]) {
    for (const level of [1, 7, 24, 25, 100]) {
      const art = nonogramBoard(level, rng);
      assert.ok(art.answer.includes(1));
      assert.deepEqual(sudokuSolutions(sudokuBoard(level, rng).given), [sudokuBoard(level, rng).answer]);
      const { n, values } = lanternBoard(level, rng);
      assert.ok(lanternSolution(values, n).length);
    }
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { linkPuzzle, wordSearch } from '../js/en-groups.js';
import { playLink, selectEnd } from '../js/puzzles.js';

test('English Word Links rotates 48 groups and 240 distinct tiles with stable deals', () => {
  const tiles = new Set(),
    families = new Set(),
    deals = new Set();
  for (let round = 0; round < 1280; round++) {
    const { groups, order } = linkPuzzle(round);
    assert.equal(groups.length, 3);
    assert.deepEqual(
      [...order].sort((a, b) => a - b),
      Array.from({ length: 12 }, (_, i) => i),
    );
    assert.equal(new Set(groups.flatMap((g) => g.words)).size, 12);
    for (const { title, words } of groups) {
      assert.equal(words.length, 4);
      assert.match(title[0], /\p{Script=Arabic}/u);
      assert.match(title[1], /[a-z]/);
      families.add(title[1]);
      for (const tile of words) {
        assert.match(tile, /^[A-Z][a-z]{2,5}$/);
        tiles.add(tile);
      }
    }
    if (round < 16) assert.equal(families.size, 3 * (round + 1));
    deals.add(JSON.stringify(groups));
  }
  assert.equal(deals.size, 1280);
  assert.equal(tiles.size, 240);
  assert.equal(families.size, 48);
});

test('Word Links hints and mixed guesses use the visible English deal', () => {
  for (let round = 0; round < 1280; round++) {
    const puzzle = linkPuzzle(round);
    const game = { round, picks: [], solved: [] };
    const tap = (action) => playLink(game, action, puzzle);
    for (const action of [0, 1, 2, 5, 'check']) tap(action);
    assert.equal(game.miss, true);
    tap('hint');
    assert.deepEqual(game.picks, [0, 1, 2]);
    tap('hint');
    tap('check');
    for (const group of [2, 1]) {
      for (const i of puzzle.order.filter((id) => Math.floor(id / 4) === group)) tap(i);
      tap('check');
    }
    assert.deepEqual(game.solved, [0, 2, 1]);
    assert.deepEqual(puzzle, linkPuzzle(round));
  }
});

test('English Word Search has six weeks of distinct targets and five playable paths per board', () => {
  const targets = new Set();
  const allTargets = new Set();
  const deals = new Set();
  for (let round = 0; round < 320; round++) {
    const puzzle = wordSearch(round);
    const { board, lines } = puzzle;
    assert.equal(board.length, 36);
    assert.match(board.join(''), /^[A-Z]{36}$/);
    assert.equal(lines.length, 5);
    const words = lines.map((line) => line.word);
    assert.equal(new Set(words).size, 5);
    deals.add(words.sort().join(' '));
    const directions = new Set();
    const game = { round, found: {} };
    for (const [i, { word, path }] of lines.entries()) {
      assert.match(word, /^[A-Z]{4,6}$/);
      allTargets.add(word);
      if (round < 42) targets.add(word);
      assert.equal(path.map((k) => board[k]).join(''), word);
      const step = path[1] - path[0];
      directions.add(step);
      for (let j = 1; j < path.length; j++) {
        assert.equal(path[j] - path[j - 1], step);
        assert(Math.abs((path[j] % 6) - (path[j - 1] % 6)) <= 1, 'No row wrapping');
      }
      const selection = (i + round) % 2 ? path.slice().reverse() : path;
      selectEnd(game, selection[0], puzzle);
      selectEnd(game, selection.at(-1), puzzle);
      assert.deepEqual(game.found[i], selection);
    }
    assert.deepEqual(directions, new Set([1, 6, 7, 5]));
    assert.deepEqual(puzzle, wordSearch(round));
  }
  assert.equal(targets.size, 42 * 5);
  assert.equal(allTargets.size, 217);
  assert.equal(deals.size, 320);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newTable } from '../js/table.js';

test('Four stacks from the bottom, ignores full columns and checks all line directions', () => {
  const game = newTable('four', 1, [4, 4, 4, 4, 4, 4]);
  assert.equal(game.board[39], 1);
  assert.equal(game.board[4], 2);
  assert.equal(game.play(4), false);
  assert.equal(game.turn, 1);
  for (const moves of [
    [0, 1, 0, 1, 0, 1, 0],
    [1, 0, 4, 1, 2, 0, 3],
    [0, 1, 1, 2, 3, 2, 2, 3, 4, 3, 3],
    [6, 5, 5, 4, 3, 4, 4, 3, 2, 3, 3],
  ]) {
    const end = newTable('four', 1, moves);
    assert.equal(end.winner, 1);
    assert.equal(end.line.length, 4);
    assert.equal(end.play(2), false);
  }
  const draw = newTable('four', 1, [0,0,4,6,5,3,1,2,3,4,6,6,3,0,6,5,4,4,2,1,4,2,5,5,6,5,6,3,2,1,1,2,0,1,1,0,4,2,5,0,3,3]);
  assert.equal(draw.winner, 0);
});

test('Four computer can take its winning move or block an immediate threat', () => {
  assert.equal(newTable('four', 2, [0, 3, 1, 3, 1, 3, 1]).pick(() => 0.5), 3);
  assert.equal(newTable('four', 2, [0, 3, 0, 3, 0]).pick(() => 0.5), 0);
});

test('Reversi flips only enclosed pieces and skips a side with no move', () => {
  const game = newTable('reversi', 1);
  assert.deepEqual(game.choices(1), [8, 13, 22, 27]);
  assert.equal(game.play(0), false);
  assert.equal(game.play(8), true);
  assert.equal(game.board[14], 1);
  assert.equal(game.board[21], 2);
  const pass = newTable('reversi', 1, [27,28,22,26,7,8,34,16,19,13,11,0,9,10,12,6,25,29,4,24,32,17,35,31,2,5,23,1,18,3,30]);
  assert.equal(pass.passed, 2);
  assert.equal(pass.turn, 1);
  assert.deepEqual(pass.choices(2), []);
  assert.equal(pass.play(pass.choices(1)[0]), true);
  assert.notEqual(pass.winner, null);
});

test('Boxes awards both shared boxes, grants another move and scores a draw', () => {
  const game = newTable('boxes', 1, [0, 1, 2, 3, 6, 8, 7]);
  assert.deepEqual(game.owners, [1, 1, 0, 0]);
  assert.equal(game.turn, 1);
  assert.equal(game.extra, true);
  assert.equal(game.play(6), false);
  assert.equal(game.play(4), true);
  assert.equal(game.turn, 2);
  assert.equal(newTable('boxes', 1, [5,10,9,7,4,2,1,3,8,6,11,0]).winner, 0);
});

test('Every board resumes exactly and always offers a legal move until the result', () => {
  let seed = 17;
  const rng = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (const name of ['four', 'reversi', 'boxes']) {
    for (const level of [1, 2, 3, 4, 5, 15]) {
      const game = newTable(name, level);
      while (game.winner === null) {
        const options = game.choices(game.turn);
        const move = game.turn === 1 ? options[Math.floor(rng() * options.length)] : game.pick(rng);
        assert.ok(game.play(move));
        assert.ok(game.moves.length <= game.board.length);
        const restored = newTable(name, level, game.moves);
        for (const key of ['turn', 'board', 'owners', 'winner', 'extra', 'passed', 'line']) {
          assert.deepEqual(restored[key], game[key]);
        }
      }
      assert.ok([0, 1, 2].includes(game.winner));
    }
  }
});

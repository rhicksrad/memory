import test from 'node:test';
import assert from 'node:assert/strict';
import { newTable } from '../js/table.js';

test('Hints match the current board, survive restores and leave both sides untouched', () => {
  for (const id of ['four', 'reversi', 'boxes']) {
    for (const level of [1, 6, 26]) {
      const game = newTable(id, level);
      let previous = null;
      let sawHuman = false;
      while (game.winner == null) {
        const snapshot = JSON.stringify(game);
        const hint = game.suggest();
        assert.equal(JSON.stringify(game), snapshot);
        assert.equal(hint, newTable(id, level, game.moves).suggest());
        if (game.turn === 1) {
          previous = game.moves.slice();
          sawHuman = true;
          assert.ok(game.choices(1).includes(hint));
          assert.ok(game.play(hint));
        } else {
          assert.equal(hint, null);
          assert.ok(game.play(game.pick(() => .43)));
        }
        assert.deepEqual(game.moves.slice(0, game.undoAt), previous);
      }
      assert.ok(sawHuman);
      assert.equal(game.suggest(), null);
    }
  }
});

test('A beginner can request both a winning column and a defensive one', () => {
  assert.equal(newTable('four', 1, [0,4,1,5,2,4]).suggest(), 3);
  assert.equal(newTable('four', 1, [0,4,1,4,6,4]).suggest(), 4);
});

test('Undo keeps a human bonus turn and undoes the entire computer response', () => {
  const extra = newTable('boxes', 1, [0,1,2,3,6,8,7,4]);
  assert.deepEqual(extra.moves.slice(0, extra.undoAt), [0,1,2,3,6,8,7]);
  const chain = newTable('boxes', 1, [0,1,2,3,6,7,8,4]);
  const prior = newTable('boxes', 1, chain.moves.slice(0, chain.undoAt));
  assert.equal(prior.turn, 1);
  assert.deepEqual(prior.moves, [0,1,2,3]);
});

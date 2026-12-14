import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clubRound, clubAdvice, clubAct, clubMoves } from '../js/club.js';

test('Peg hints finish a hard board after an independent jump was played early', () => {
  const s = clubRound('pegs', 26, () => 0);
  assert.deepEqual(s.route[2], [3, 17]);
  clubAct(s, [3, 17]);
  const saved = JSON.parse(JSON.stringify(s));
  assert.deepEqual(clubAdvice(s), [47, 33]);
  assert.deepEqual(s, saved);
  while (s.result == null) {
    const jump = clubAdvice(s);
    assert.ok(clubMoves(s).some(m => String(m) === String(jump)));
    clubAct(s, jump);
  }
  assert.equal(s.result, 1);
  assert.equal(s.ply, 20);
});

test('The last dice row never recommends a forced zero with a useful reroll available', () => {
  for (const [row, dice, kept] of [
    [1, [1,2,3,4,5], [5]], [2, [4,4,2,2,1], [4,4]],
    [3, [3,3,3,2,4], [3,2,4]], [4, [5,5,5,5,5], [5,5,5]],
    [5, [2,2,2,4,4], [2,2,2]],
  ]) {
    for (const held of [0, 1]) {
      const s = clubRound('dice', 26, () => .4);
      s.board = dice;
      s.held.fill(held);
      s.card = [14,8,14,25,0,0];
      s.card[row] = null;
      for (let i = 0; i <= 5; i++) {
        const hint = clubAdvice(s);
        assert.ok(clubMoves(s).includes(hint));
        if (hint === 'roll') break;
        assert.match(hint, /^hold/);
        clubAct(s, hint);
      }
      assert.deepEqual(s.board.filter((_, i) => s.held[i]), kept);
      assert.equal(clubAdvice(s), 'roll');
    }
  }
});

test('Dice advice banks a winning final pair without risking another roll', () => {
  const s = clubRound('dice', 26, () => .4);
  s.board = [2,2,3,4,5];
  s.card = [24,null,20,25,0,0];
  assert.equal(clubAdvice(s), 1);
  clubAct(s, 1);
  assert.equal(s.result, 1);
});

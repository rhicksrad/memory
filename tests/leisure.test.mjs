import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  bounceHint, bounceLevel, bounceStep, launchBall,
  pourInto, pourLevel, pourPlan, slideHint, slideLevel,
} from '../js/leisure.js';

const seeded = seed => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);

test('all sliding puzzles can be solved by legal slides, including after a detour', () => {
  for (let level = 1; level <= 160; level++) {
    const cells = slideLevel(level, seeded(level));
    assert.deepEqual(cells, slideLevel(level, seeded(level)));
    assert.notEqual(cells.join(''), '123456780');
    let moves = 0;
    while (moves <= 31) {
      const from = slideHint(cells), to = cells.indexOf(0);
      if (from === -1) break;
      assert.equal(Math.abs(from % 3 - to % 3) + Math.abs(Math.floor(from / 3) - Math.floor(to / 3)), 1);
      [cells[from], cells[to]] = [cells[to], cells[from]];
      moves++;
    }
    if (level === 1) assert.equal(moves, 2);
    assert.equal(cells.join(''), '123456780');
    assert(moves <= 31);
  }
  const hardest = [8, 6, 7, 2, 5, 4, 3, 0, 1];
  for (let k = 0; k < 31; k++) {
    const from = slideHint(hardest), to = hardest.indexOf(0);
    assert(from >= 0);
    [hardest[from], hardest[to]] = [hardest[to], hardest[from]];
  }
  assert.equal(hardest.join(''), '123456780');
});

test('pours preserve layers and respect capacity and matching top symbols', () => {
  const tubes = [[1, 0, 0], [0, 0, 0], [1], [], [2, 2, 2, 2]];
  assert.deepEqual(pourInto(tubes, 0, 1), [[1, 0], [0, 0, 0, 0], [1], [], [2, 2, 2, 2]]);
  assert.deepEqual(pourInto(tubes, 0, 3), [[1], [0, 0, 0], [1], [0, 0], [2, 2, 2, 2]]);
  for (const [a, b] of [[0, 0], [0, 2], [3, 0], [0, 4]]) assert.equal(pourInto(tubes, a, b), null);
  assert.deepEqual(tubes[0], [1, 0, 0], 'Undo keeps the original tube');
});

test('every water sort deal has a replayable solution with two empty starting tubes', () => {
  for (let level = 1; level <= 180; level++) {
    const { tubes, plan } = pourLevel(level, seeded(level));
    assert.equal(tubes.filter(t => !t.length).length, 2);
    assert(plan.length >= 3);
    let board = tubes;
    for (const [from, to] of plan) {
      board = pourInto(board, from, to);
      assert(board && board.every(t => t.length <= 4));
    }
    assert(board.every(t => !t.length || (t.length === 4 && t.every(x => x === t[0]))));
    assert.deepEqual(pourPlan(tubes), plan);
  }
});

test('fast shots cannot skip bricks, walls reflect, and corners deflect', () => {
  const ball = launchBall(0);
  const bricks = [{ id: 8, x: 159, y: 205, w: 40, h: 5 }];
  assert.deepEqual(bounceStep(ball, bricks, .8).hits, [8]);
  assert(ball.vy > 0);
  const corner = launchBall(0);
  const targets = [{ id: 1, x: 185, y: 205, w: 50, h: 5 }];
  assert.deepEqual(bounceStep(corner, targets, .5).hits, [1]);
  assert(corner.vx < 0);
  const side = launchBall(65);
  bounceStep(side, bounceLevel(1, seeded(1)), 1);
  assert(side.vx < 0);
});

test('every bounce level can be cleared, even with long frame intervals', () => {
  for (let level = 1; level <= 20; level++) {
    const bricks = bounceLevel(level, seeded(level));
    while (bricks.length) {
      const before = bricks.length, angle = bounceHint(bricks);
      assert(Math.abs(angle) <= 68);
      const ball = launchBall(angle);
      let returned = false;
      for (let i = 0; i < 240 && bricks.length && !returned; i++) {
        returned = bounceStep(ball, bricks, .125).returned;
        assert(ball.x >= 8 && ball.x <= 352 && ball.y >= 8);
        assert(Math.abs(Math.hypot(ball.vx, ball.vy) - 255) < 1e-7);
      }
      assert(returned || !bricks.length);
      assert(bricks.length < before);
    }
  }
});

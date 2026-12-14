import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bouncePreview, launchBall, bounceLevel, bounceStep } from '../js/leisure.js';
import { fairRound } from '../js/fair.js';

const random = x => () => ((x = Math.imul(x, 1664525) + 1013904223) >>> 0) / 2**32;

test('the first highlighted brick matches the real shot including a rebound off the ceiling', () => {
  assert.equal(bouncePreview(-4, bounceLevel(26, random(7)), 580).hit, 6);
  for (const height of [320, 437.5, 580, 720, 790]) {
    for (const level of [1, 14, 26]) {
      const board = bounceLevel(level, random(7));
      for (const angle of [-61, -10, -4, -3, 0, 7, 31, 65]) {
        const target = bouncePreview(angle, board, height).hit;
        for (const hz of [20, 60, 120]) {
          const ball = launchBall(angle, height), bricks = board.slice();
          let result;
          for (let n = 0; n < 20*hz; n++) {
            result = bounceStep(ball, bricks, 1/hz);
            if (result.hits.length || result.returned) break;
          }
          assert.ok(result.hits.length || result.returned);
          assert.equal(result.hits[0], target, [height, level, angle, hz].join('/'));
        }
      }
    }
  }
});

test('all first courses need steering, while a legacy course keeps its original open lanes', () => {
  for (let seed=0; seed<100; seed++) {
    for (const id of ['sails','catch']) {
      const g = fairRound(id, 1, random(seed));
      for (const lane of [0,1,2]) assert.ok(g.routes.some(row => !row.includes(lane)));
    }
  }
  let x = 1;
  for (const c of 'sails') x = Math.imul(x ^ c.charCodeAt(0),16777619);
  const legacy = fairRound('sails',1,random(x)), s = legacy.initial;
  delete s.course;
  legacy.press(s,1);
  for(let n=0; n<300 && s.score<legacy.goal && s.running; n++) legacy.tick(s,.05);
  assert.equal(s.score,legacy.goal);
});

test('last-second steering is judged at contact at both low and high frame rates', () => {
  for (const id of ['catch','sails']) {
    const g = fairRound(id,26,random(7)), lane=g.routes[0][0];
    for (const offset of [29,40]) {
      const state = { ...g.initial, x:60+lane*60+(lane===4?-offset:offset), y:238 };
      g.press(state,lane);
      const slow={...state}, fast={...state};
      g.tick(slow,.05);
      for(let n=0;n<5 && fast.running;n++) g.tick(fast,.01);
      assert.equal(slow.score,Number(offset===29));
      assert.equal(fast.score,slow.score);
      assert.ok(Math.abs(fast.x-slow.x)<1e-7 && Math.abs(fast.y-slow.y)<1e-7);
    }
  }
});

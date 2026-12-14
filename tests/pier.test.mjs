import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  harborRound, harborClues, footballRound, footballHint, footballPath, spotRound, spotPosition, markSpot,
} from '../js/pier.js';

function stream() {
  let seed = 8421;
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
}

test('Every harbor keeps all remaining boats searchable and updates both edge counts', () => {
  const rng = stream();
  for (const level of [1, 5, 12, 25]) {
    const s = harborRound(level, rng);
    assert.equal(new Set(s.fleet).size, s.fleet.length);
    while (true) {
      const { rows, cols, hidden, possible, current } = harborClues(s);
      for (const list of [rows, cols]) assert.equal(list.reduce((a, b) => a + b), hidden.length);
      if (!hidden.length) break;
      assert.ok(hidden.every(possible));
      for (const i of s.searched.filter(i => !s.fleet.includes(i))) {
        const dir = current(i);
        if (!dir) continue;
        const step = { '↑': -s.n, '↓': s.n, '→': 1, '←': -1 }[dir];
        assert.ok(hidden.some(j => (j - i) / step > 0 && Number.isInteger((j - i) / step) &&
          (Math.abs(step) !== 1 || Math.floor(i / s.n) === Math.floor(j / s.n))));
      }
      const choices = Array.from({ length: s.n ** 2 }, (_, i) => i).filter(possible);
      s.searched.push(choices[Math.floor(rng() * choices.length)]);
    }
    assert.deepEqual(s.searched.filter(i => s.fleet.includes(i)).sort(), s.fleet.sort());
  }
});

test('Aiming at the goal from a clear pitch works, bumpers redirect the ball, and missed shots end', () => {
  const s = { angle: 0, start: { x: 160, y: 270 }, goal: { x: 160, width: 80 }, bumpers: [] };
  const direct = footballPath(s);
  assert.equal(direct.goal, true);
  assert.equal(direct.segments.length, 1);
  s.bumpers.push({ x: 160, y: 150, r: 16 });
  const bounced = footballPath(s);
  assert.equal(bounced.goal, false);
  assert.equal(bounced.segments[0].end.y, 175);
  assert.ok(bounced.segments[1].end.y > 175);
  assert.ok(bounced.distance <= 840);
});

test('Every sampled football level has a scoring angle on the accessible slider', () => {
  const rng = stream();
  let multiple = false;
  for (let i = 0; i < 240; i++) {
    const s = footballRound(1 + i % 30, rng);
    const angle = footballHint(s);
    assert.ok(Number.isInteger(angle) && Math.abs(angle) <= 72);
    const { segments, goal } = footballPath(s, angle);
    assert.ok(goal);
    if (segments.length >= 3) multiple = true;
    for (const { length, end } of segments) {
      assert.ok(Number.isFinite(length) && length >= 0);
      assert.ok(end.x >= 21.999 && end.x <= 298.001);
      assert.ok(end.y >= 35.999 && end.y <= 298.001);
    }
  }
  assert.ok(multiple);
});

test('Center Spot scores all three rings and permits a perfect mark at every level', () => {
  const s = spotRound(1, stream());
  for (const [dx, score] of [[0, 5], [35, 3], [50, 1], [86, 0]]) {
    s.phase = Math.asin(dx / 86);
    assert.equal(spotPosition(s).points, score);
  }
  for (let level = 1; level <= 50; level++) {
    const s = spotRound(level, stream());
    assert.equal(markSpot(s), false);
    assert.equal(s.score, 0);
    let done = false;
    for (let i = 0; i < 5 && !done; i++) {
      s.phase = i * Math.PI;
      assert.equal(spotPosition(s).points, 5);
      done = markSpot(s);
    }
    assert.ok(done);
  }
});

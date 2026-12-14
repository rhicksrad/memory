import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fairRound } from '../js/fair.js';
import { fairGames } from '../js/fair-list.js';
import { harborRound, harborClues, footballRound, footballHint, footballPath, spotRound } from '../js/pier.js';

const random = (seed = 849) => () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
const round = (id, level, adaptive = true) => fairRound(id, level, random(), adaptive);
const layout = game => JSON.parse(JSON.stringify(game));

test('New challenge settings keep the introduction and legacy board sizes', () => {
  for (const [id] of fairGames) assert.deepEqual(layout(round(id, 1)), layout(round(id, 1, false)), id);
  for (const factory of [harborRound, footballRound, spotRound]) {
    assert.deepEqual(factory(1, random()), factory(1, random(), false));
  }
  const legacy = id => round(id, 26, false);
  assert.equal(legacy('balloons').values.length, 12);
  assert.equal(legacy('chimes').melody.length, 7);
  assert.equal(legacy('fruit').target, 5);
  assert.equal(legacy('clouds').goal, 13);
  assert.equal(harborRound(26, random(), false).fleet.length, 10);
  assert.equal(footballRound(26, random(), false).goal.width, 66);
  assert.equal(spotRound(26, random(), false).goal, 22);
});

test('Later challenges stay bounded and require active routing and steering', () => {
  for (const [id] of fairGames) {
    assert.deepEqual(layout(round(id, 26)), layout(round(id, 200)), id);
  }
  for (const id of ['clouds','sand','shapes','sails','catch','chimes','balloons']) {
    const goals = [1,3,6,10,14,18,22,26].map(n => round(id, n).goal);
    assert.ok(goals.every((g,i) => !i || g > goals[i-1]), id);
  }
  for (const level of [14,18,22,26]) {
    const { targets } = round('sand', level);
    assert.ok(targets.every((t,i) => !i || t !== targets[i-1]));
    for (const id of ['catch','sails']) {
      const { routes } = round(id, level);
      assert.ok(routes.every(([lane], i) => !i || lane !== routes[i-1][0]));
    }
  }
  assert.equal(round('fruit', 26).target, 6);
  assert.ok(round('stack', 26).initial.blocks[0][1] < round('stack', 10).initial.blocks[0][1]);
});

test('Only deliberate reveals, corrections and failed attempts request help', () => {
  const g = round('paint', 26), s = g.initial;
  assert.equal(g.press(s, 'undo'), undefined);
  assert.equal(g.press(s, 'hint').assist, 'hint');
  assert.equal(g.press(s, 'hint').assist, undefined);
  assert.equal(g.press(s, s.tip).assist, undefined);
  assert.equal(g.press(s, 'undo').assist, 'undo');
  const bells = round('chimes', 26), song = bells.initial;
  assert.equal(bells.press(song, 'play').assist, undefined);
  while (song.running) bells.tick(song,.05);
  assert.equal(bells.press(song, (bells.melody[0]+1)%6).assist, 'miss');
  assert.equal(bells.press(song, 'play').assist, 'retry');
  const sand = round('sand', 26), gates = sand.initial;
  assert.equal(sand.press(gates, 'release').assist, undefined);
  assert.equal(sand.tick(gates, 2).assist, 'retry');
});

test('Sound Pairs keeps six unique notes and never penalizes the initial search', () => {
  let previous = Infinity;
  for (const level of [14,18,22,26]) {
    const game = round('echo', level), s = game.initial;
    const other = game.cards.findIndex(k => k !== game.cards[0]);
    assert.equal(new Set(game.cards).size, 6);
    assert.equal(game.press(s, 0).assist, undefined);
    assert.equal(game.press(s, other).assist, undefined);
    let steps = 0;
    while (s.running && ++steps < 100) assert.equal(game.tick(s, .05)?.assist, undefined);
    assert.ok(steps < previous && steps >= 40);
    assert.deepEqual(s.open, []);
    previous = steps;
    game.press(s, 0);
    assert.equal(game.press(s, other).assist, 'miss');
    game.press(s, 0);
    game.press(s, game.cards.lastIndexOf(game.cards[0]));
    assert.equal(s.score, 1);
    assert.equal(s.running, false);
  }
});

test('Advanced Pier boards remain accessible at the highest challenge', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const boats = harborRound(26, random(seed));
    const clues = harborClues(boats);
    assert.ok(clues.rows.every(Boolean) && clues.cols.every(Boolean));
    assert.equal(boats.fleet.length, 13);
    const pitch = footballRound(26, random(seed));
    const angle = footballHint(pitch);
    assert.ok(Number.isInteger(angle) && footballPath(pitch,angle).goal);
    assert.ok(pitch.goal.width < footballRound(14, random(seed)).goal.width);
  }
  assert.equal(spotRound(26, random()).goal, 25);
});

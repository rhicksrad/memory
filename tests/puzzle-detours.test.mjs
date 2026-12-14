import test from 'node:test';
import assert from 'node:assert/strict';
import { studyRound } from '../js/study.js';
import { gardenLevel, gardenView } from '../js/garden.js';

const seeded = (x = 1) => () => ((x = Math.imul(x, 1664525) + 1013904223) >>> 0) / 2 ** 32;
const play = (game, actions) => actions.reduce((s, i) => game.move(s, i), game.start);

test('Rectangles keeps an alternative partition and honors a selected opposite corner', () => {
  const g = studyRound('regions', 1, seeded());
  let s = play(g, [11, 13]);
  assert(s.tiles.some((v, i) => v && !g.groups[v - 1].includes(i)));
  const started = s.tiles;
  for (let k = 0; k < 10 && !g.solved(s); k++) {
    s = g.move(s, g.hint(s));
    assert(started.every((v, i) => !v || s.tiles[i] === v));
  }
  assert(g.solved(s));
  const reverse = play(g, [g.groups[1].at(-1)]);
  assert.equal(g.hint(reverse), g.groups[1][0]);
});

test('Bridges can finish an alternative network without removing a viable bridge', () => {
  const g = studyRound('bridges', 1, seeded());
  let s = play(g, [22, 24]);
  assert.equal(g.answer[11], 0);
  for (let k = 0; k < 24 && !g.solved(s); k++) {
    const { edge, value } = g.hint(s);
    assert(value > s.links[edge]);
    for (let n = 0; n < 2 && s.links[edge] < value; n++)
      for (const i of g.edges[edge]) s = g.move(s, i);
    assert.equal(s.links[11], 1);
  }
  assert(g.solved(s));
});

test('Interrupting a wire or straying by one square keeps the correct stretch intact', () => {
  const g = studyRound('wires', 14, seeded());
  const first = [27, 28, 29];
  const interrupted = play(g, [...first, ...g.paths[1]]);
  assert.equal(interrupted.active, -1);
  assert.equal(g.hint(interrupted), 29);
  const resumed = g.move(interrupted, g.hint(interrupted));
  assert.deepEqual(resumed.lines[0], first);
  assert.equal(g.hint(resumed), 35);
  const bent = g.move(resumed, 23);
  assert.deepEqual(g.move(bent, g.hint(bent)).lines[0], first);
});

test('Star hints remove the incompatible star, even when the last placement was correct', () => {
  const g = studyRound('stars', 14, seeded());
  const s = play(g, [35, 18]);
  assert(g.solutions.every(option => !option.includes(35)));
  assert.deepEqual(g.move(s, g.hint(s)), [18]);
});

test('The whole neighboring Flood patch is tappable and every tap captures that square', () => {
  for (const level of [1, 6, 14, 26]) for (let seed = 1; seed <= 12; seed++) {
    let s = gardenLevel('flood', level, seeded(seed)), view = gardenView(s);
    while (!view.done) {
      assert(view.reachable.size);
      for (const color of view.choices) {
        const grown = gardenView(view.move(color));
        const reached = [...view.reachable].filter(i => s.cells[i] === color);
        assert.deepEqual(new Set(reached), new Set([...grown.joined.keys()].filter(i => !view.joined.has(i))));
      }
      s = view.move(view.choices.at(-1));
      view = gardenView(s);
    }
  }
});

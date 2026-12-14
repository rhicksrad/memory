import assert from 'node:assert/strict';
import test from 'node:test';
import { gardenLevel, gardenView } from '../js/garden.js';

function seeded(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
}

for (const kind of ['streams', 'maze', 'flood']) {
  test(kind + ' levels are stable, solvable and recoverable after detours', () => {
    for (let level = 1; level <= 150; level++) {
      const rng = seeded(level);
      let state = gardenLevel(kind, level, rng);
      assert.deepEqual(state, gardenLevel(kind, level, seeded(level)));
      let view = gardenView(state);
      assert.equal(view.done, false);
      if (kind === 'streams' && level === 1) assert(gardenView(view.move(view.tip)).done);
      for (let i = 0; i < 4 && !view.done; i++) {
        state = view.move(view.choices[Math.floor(rng() * view.choices.length)]);
        view = gardenView(state);
      }
      state = JSON.parse(JSON.stringify(state));
      for (let step = 0; step <= 3 * state.cells.length; step++) {
        view = gardenView(state);
        if (view.done) break;
        assert(view.choices.includes(view.tip), 'Hints must always be legal');
        state = view.move(view.tip);
        if (kind === 'flood') assert(gardenView(state).joined.size > view.joined.size);
      }
      assert(view.done, 'Unsolvable level ' + level);
      if (kind === 'maze') assert.equal(state.path.at(-1), state.n ** 2 - 1);
      if (kind === 'streams') assert(view.wet > 0 && view.wet === view.total);
      if (kind === 'flood') assert.equal(new Set(state.cells).size, 1);
    }
  });
}

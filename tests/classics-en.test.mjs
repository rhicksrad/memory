import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  adjacent,
  cipher,
  covered,
  ladder,
  newBoard,
  playBoard,
  playCipher,
  playCovered,
  playLadder,
  wordBoard,
} from '../js/classics.js';
import { racks, sayings } from '../js/classics-en.js';

test('every English deal has six usable answers and no borrowed Persian tiles', () => {
  assert(racks.length >= 60);
  for (const mode of ['rack', 'trail', 'duet']) {
    for (const [round, rack] of racks.entries()) {
      const g = newBoard(round);
      const { letters, solutions } = wordBoard(mode, round, true);
      assert.match(letters.join(''), mode === 'trail' ? /^[A-Z]{16}$/ : /^[A-Z]{7}$/);
      assert(solutions.length >= 6);
      if (mode !== 'trail') assert(solutions.some(({ word }) => word === rack));
      assert.equal(new Set(solutions.map(({ word }) => word)).size, solutions.length);
      for (const { word, path } of solutions.slice(0, 6)) {
        assert.match(word, /^[A-Z]{3,7}$/);
        assert.equal(word, path.map((i) => letters[i]).join(''));
        assert.equal(new Set(path).size, path.length);
        if (mode === 'trail') assert(path.every((v, i) => !i || adjacent(v, path[i - 1])));
        for (const i of path) playBoard(mode, g, i, true);
        playBoard(mode, g, 'check', true);
        assert.equal(g.found.at(-1), word);
      }
      if (mode === 'duet') assert(g.points.every((points) => points >= 9));
      else playBoard(mode, g, 'finish', true);
      assert(g.done);
    }
  }
});

test('English and Persian games at the same round keep independent boards and paths', () => {
  for (const mode of ['rack', 'trail', 'duet']) {
    const saved = JSON.parse(JSON.stringify(wordBoard(mode, 0, true)));
    assert(!/[A-Z]/.test(wordBoard(mode, 0).letters.join('')));
    wordBoard(mode, 1, true);
    assert.deepEqual(wordBoard(mode, 0, true), saved);
  }
  assert.match(ladder({ round: 0, steps: [] }).goal, /^[^A-Z]+$/);
  assert.match(ladder({ round: 0, steps: [] }, true).goal, /^[A-Z]+$/);
});

test('English ladders always offer a four-step route with single-letter changes', () => {
  const goals = new Set();
  for (let round = 0; round < 303; round++) {
    const g = { round, steps: [] };
    for (let n = 0; n < 4; n++) {
      const { current, options, tip, goal } = ladder(g, true);
      goals.add(goal);
      assert(options.includes(tip));
      for (const option of options) {
        assert.match(option, /^[A-Z]{3}$/);
        assert.equal([...option].filter((letter, i) => letter !== current[i]).length, 1);
      }
      playLadder(g, tip, true);
    }
    assert(ladder(g, true).done);
  }
  assert.equal(goals.size, 303);
  assert.equal(ladder({ round: goals.size, steps: [] }, true).goal, ladder({ round: 0, steps: [] }, true).goal);
});

test('each English saying can be decoded using the displayed Latin keys', () => {
  assert(new Set(sayings).size >= 40);
  for (const [round, phrase] of sayings.entries()) {
    const { letters, keys } = cipher(round, true);
    assert.equal(keys.length, letters.length);
    assert(keys.length <= 17);
    assert.match(keys.join(''), /^[A-Z]+$/);
    assert(phrase.split(' ').every((w) => w.length <= 8));
    const g = { round, at: 0, map: {} };
    for (const c of letters) playCipher(g, c, true);
    playCipher(g, 'check', true);
    assert(g.done);
  }
});

test('English Guess letters uses English clues and accepts MANGO on the first deal', () => {
  assert.equal(covered(0, true).word, 'MANGO');
  assert.equal(covered(9).word, 'دلفین');
  const seen = new Set();
  for (let round = 0; round < 167; round++) {
    const { word, keys, clue } = covered(round, true);
    assert.match(word, /^[A-Z]{5,9}$/);
    assert.match(keys.join(''), /^[A-Z]{20}$/);
    assert.equal(new Set(keys).size, keys.length);
    assert(!clue.toUpperCase().includes(word));
    assert(clue.includes('____'));
    assert(!/[\u0600-\u06ff]/.test(clue));
    const g = { round, used: '', misses: 0 };
    for (const c of word) playCovered(g, c, true);
    assert(g.done);
    assert.equal(g.misses, 0);
    seen.add(word);
  }
  assert.equal(seen.size, 167);
});

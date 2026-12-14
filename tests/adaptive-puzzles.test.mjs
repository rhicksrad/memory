import test from 'node:test';
import assert from 'node:assert/strict';
import { cardDeal, chessDeal, chessMoves, checkmate, heartsPossible, takeTrick, trickDeal, wordDeal } from '../js/parlor.js';
import { studyRound } from '../js/study.js';
import { catGarden, catSolutions } from '../js/cats.js';

const seeded = x => () => ((x = Math.imul(x, 1664525) + 1013904223) >>> 0) / 2 ** 32;

test('Longer words in both scripts still give Word Finder exactly one answer', () => {
  for (const lang of [0, 1]) for (const level of [1, 3, 6, 10, 14, 18, 22, 26]) {
    for (let i = 1; i <= 32; i++) {
      const { word, grid, n, deck } = wordDeal('finder', level, seeded(i * 7777), lang);
      assert.ok(word.length >= (level >= 18 ? 6 : level >= 10 ? 5 : level >= 3 ? 4 : 3));
      assert.equal(deck.length - new Set(word).size, 7 + Math.min(5, Math.floor(level / 4)));
      let matches = 0;
      for (let j = 0; j < grid.length; j++) for (const step of [1, n]) {
        if (step === 1 && j % n + word.length > n) continue;
        if (word.every((c, k) => c === grid[j + k * step])) matches++;
      }
      assert.equal(matches, 1);
    }
  }
});

test('Harder deals have a legal parking place for every card blocking its predecessor', () => {
  for (const kind of ['freecell', 'solitaire']) for (const level of [6, 10, 18, 26]) {
    const { stacks, free, source, guards } = cardDeal(kind, level, seeded(level));
    const pile = stacks[source];
    assert.equal(Object.keys(guards).length, Math.min(4, Math.floor(level / 5)));
    for (let i = 0; i < Object.keys(guards).length; i++) {
      const card = pile.pop(), support = guards[card];
      assert.equal(pile.pop(), card - 1);
      if (kind === 'freecell') assert.ok(free.some(p => !p.length));
      else {
        assert.ok(stacks.some(p => p.at(-1) === support));
        assert.equal(support % 13, card % 13 + 1);
        assert.notEqual(Math.floor(card / 13) % 2, Math.floor(support / 13) % 2);
      }
    }
  }
});

test('Even a zero-heart target and a four-trick bid are attainable', () => {
  for (let i = 1; i <= 24; i++) {
    assert.ok(heartsPossible(trickDeal(7, false, seeded(i), 1, 0), 0));
    const spades = trickDeal(7, true, seeded(i), 4);
    for (let j = 0; j < spades.minBid; j++) {
      const card = 39 + 6 - j;
      assert.ok(spades.hands[0].includes(card));
      spades.table = [];
      takeTrick(spades, card, true);
      assert.equal(spades.lead, 0);
    }
    assert.equal(spades.score[0], 4);
  }
});

test('Advanced chess templates have a unique queen mate, across all reflections', () => {
  for (const level of [6, 10, 14, 18, 26]) for (let flags = 0; flags < 32; flags++) {
    const values = [flags & 1, flags & 2, (flags >> 2) % 4 / 4, flags & 16];
    const s = chessDeal(() => Math.min(.99, values.shift()), level);
    assert.ok(!chessMoves({ ...s, black: -1 }, s.queen).includes(s.black));
    const solutions = chessMoves(s, s.queen).filter(queen => checkmate({ ...s, queen }));
    assert.deepEqual(solutions, [s.target]);
  }
});

test('Legacy move logs keep their original grid sizes and number choices', () => {
  for (const adaptive of [false, true]) {
    for (const id of ['chain', 'wires', 'regions']) {
      assert.equal(studyRound(id, 26, seeded(5), adaptive).n, adaptive ? 7 : 6);
    }
    assert.equal(studyRound('locks', 26, seeded(5), adaptive).digits.length, adaptive ? 9 : 8);
    assert.equal(catGarden(26, seeded(5), adaptive).n, adaptive ? 7 : 6);
  }
  for (const level of [1, 3, 6, 10, 22, 26]) {
    for (const value of [0, .5, .999]) assert.equal(catSolutions(catGarden(level, () => value)).length, 1);
  }
});

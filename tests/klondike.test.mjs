import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HOME, WASTE, banked, cardHint, destinations, foundation, klondikeDeal,
  playCard, points, rank, solveDeal, suit,
} from '../js/klondike.js';

const deck = Array.from({ length: 52 }, (_, i) => i);
const color = card => Math.floor(card / 13) % 2;
function seeded(stage) {
  for (const c of 'solitaire') stage = Math.imul(stage ^ c.charCodeAt(0), 16777619);
  return () => ((stage = Math.imul(stage, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// Expand the four implicit foundations independently of the engine. Check
// every card, the face-down boundaries and all exposed tableau runs.
function checkBoard(s) {
  const homes = s.home.flatMap((count, i) => {
    assert.ok(Number.isInteger(count) && count >= 0 && count <= 13);
    const pile = deck.slice(i * 13, i * 13 + count);
    assert.equal(foundation(s, i), pile.at(-1) ?? null);
    return pile;
  });
  assert.equal(banked(s), homes.length);
  assert.deepEqual([...s.pack, ...s.waste, ...s.stacks.flat(), ...homes].sort((a, b) => a - b), deck);
  s.stacks.forEach((pile, i) => {
    assert.ok(s.hidden[i] >= 0 && s.hidden[i] <= Math.max(0, pile.length - 1));
    for (let j = s.hidden[i] + 1; j < pile.length; j++) {
      assert.equal(pile[j - 1] % 13, pile[j] % 13 + 1);
      assert.notEqual(color(pile[j - 1]), color(pile[j]));
    }
  });
}

test('Every tier produces deterministic, solvable deals even with a fixed random source', () => {
  for (let level = 1; level <= 26; level++) {
    const fixed = [0, .5, 1 - Number.EPSILON][level % 3];
    for (const random of [() => seeded(level), () => () => fixed]) {
      const start = klondikeDeal(level, random());
      assert.deepEqual(klondikeDeal(level, random()), start);
      assert.deepEqual(start.stacks.map(p => p.length), [1, 2, 3, 4, 5, 6, 7]);
      assert.deepEqual(start.hidden, [0, 1, 2, 3, 4, 5, 6]);
      assert.equal(start.pack.length, 24);
      assert.equal(points(start), 0);
      checkBoard(start);
      let s = structuredClone(start);
      const path = solveDeal(s);
      assert.ok(path?.length, 'No solution at level ' + level);
      assert.equal(solveDeal(s, path.length - 1), null);
      assert.deepEqual(cardHint(s), path[0]);
      assert.deepEqual(s, start, 'Planning or asking for help changed the deal');
      for (const [index, move] of path.entries()) {
        if (index === Math.floor(path.length / 2)) {
          s = JSON.parse(JSON.stringify(s));
          assert.deepEqual(solveDeal(s), path.slice(index));
          assert.deepEqual(cardHint(s), move);
        }
        if (move !== 'draw') assert.ok(destinations(s, move[0], move[1]).includes(move[2]));
        assert.equal(playCard(s, move), true);
        assert.equal(s.moves, index + 1);
        checkBoard(s);
      }
      assert.deepEqual(s.home, [13, 13, 13, 13]);
      assert.equal(points(s), 745 + 2 * Math.max(0, 180 - path.length));
      assert.deepEqual(solveDeal(s), []);
      assert.equal(playCard(s, 'draw'), false);
      assert.equal(s.moves, path.length);
    }
  }
});

test('Draw one, recycle the waste in order, and never score for cycling the pack', () => {
  const s = klondikeDeal(10, seeded(55));
  const stock = s.pack.slice();
  for (let cycle = 0; cycle < 2; cycle++) {
    for (const card of stock.slice().reverse()) {
      assert.ok(playCard(s, 'draw'));
      assert.equal(s.waste.at(-1), card);
      if (s.waste.length > 1) assert.deepEqual(destinations(s, WASTE, s.waste.length - 2), []);
      assert.equal(points(s), 0);
    }
    assert.deepEqual(s.pack, []);
    assert.ok(playCard(s, 'draw'));
    assert.deepEqual(s.pack, stock);
    assert.deepEqual(s.waste, []);
    assert.equal(s.moves, (cycle + 1) * 25);
    assert.equal(points(s), 0);
    checkBoard(s);
  }
});

test('Only exposed alternating runs move, and only kings can refill an empty column', () => {
  // A red six, black five and red four sit above a hidden black two.
  const stacks = [[40, 5, 17, 3], [19], [6], [31], [], [12], [23]];
  const waste = [13, 0];
  const dealt = new Set([...stacks.flat(), ...waste]);
  const s = { stacks, waste, pack: deck.filter(c => !dealt.has(c)), moves: 0,
    hidden: [1, 0, 0, 0, 0, 0, 0], home: [0, 0, 0, 0] };
  checkBoard(s);
  assert.equal(rank(12), 13);
  assert.equal(suit(13), 1);
  assert.deepEqual(destinations(s, 0, 0), []);
  assert.deepEqual(destinations(s, 0, 1), [1]);
  assert.deepEqual(destinations(s, 0, 2), [3]);
  assert.deepEqual(destinations(s, 5, 0), [4]);
  const before = structuredClone(s);
  for (const move of [[0, 1, 2], [0, 1, 4], [0, 0, 1], [WASTE, 0, HOME + 1], [WASTE, 1, HOME + 1]]) {
    assert.equal(playCard(s, move), false);
    assert.deepEqual(s, before);
  }
  assert.ok(playCard(s, [0, 1, 1]));
  assert.deepEqual(s.stacks[1], [19, 5, 17, 3]);
  assert.equal(s.hidden[0], 0);
  assert.equal(points(s), points(before) + 5);
  assert.ok(playCard(s, [WASTE, 1, HOME]));
  assert.equal(foundation(s, 0), 0);
  assert.equal(points(s), points(before) + 20);
  assert.ok(playCard(s, [HOME, 0, 0]));
  assert.deepEqual(s.stacks[0], [40, 0]);
  assert.equal(foundation(s, 0), null);
  assert.equal(points(s), points(before) + 10);
  checkBoard(s);
});

test('The last king earns a move bonus without penalizing longer games', () => {
  for (const [moves, bonus] of [[177, 4], [179, 0], [250, 0]]) {
    const s = { stacks: [[12], [], [], [], [], [], []], hidden: Array(7).fill(0),
      waste: [], pack: [], home: [12, 13, 13, 13], moves };
    assert.equal(points(s), 735);
    assert.deepEqual(cardHint(s), [0, 0, HOME]);
    assert.ok(playCard(s, [0, 0, HOME]));
    assert.equal(points(s), 745 + bonus);
    checkBoard(s);
  }
});

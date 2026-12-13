import test from 'node:test';
import assert from 'node:assert/strict';
import { clues, crossword } from '../js/en-cross.js';
import { crossView, playCross } from '../js/puzzles.js';

const start = (round) => ({ round, at: 0, input: '', fixed: [] });
const view = (game) => crossView(game, crossword);
const play = (game, action) => playCross(game, action, crossword);

test('English clues are short and the first three months have distinct boards', () => {
  for (const [word, clue] of Object.entries(clues)) {
    assert.match(word, /^[A-Z]{3,5}$/);
    assert.match(clue, /^[A-Za-z]/);
    assert.doesNotMatch(clue, /\p{Script=Arabic}/u);
    assert.doesNotMatch(clue, new RegExp('\\b' + word + '\\b', 'i'));
    assert(clue.length <= 40, clue);
  }
  const words = new Set();
  const centres = new Set();
  for (let round = 0; round < 90; round++) {
    const entries = crossword(round);
    centres.add(entries[0].word);
    for (const e of entries) words.add(e.word);
  }
  assert.equal(centres.size, 90);
  assert(words.size >= 180);
});

test('Every five-letter centre produces full 5x5 layouts with matching crossings and usable keys', () => {
  const count = Object.keys(clues).filter((w) => w.length === 5).length;
  const centres = new Set();
  for (let round = 0; round < 6 * count; round++) {
    const entries = crossword(round);
    assert.deepEqual(entries, crossword(round));
    assert.equal(entries.length, 4);
    assert.equal(new Set(entries.map((e) => e.word)).size, 4);
    assert.equal(entries[0].word.length, 5);
    centres.add(entries[0].word);
    const grid = new Map();
    const crossed = new Set();
    for (const e of entries) {
      assert.equal(e.clue, clues[e.word]);
      assert.equal(e.bank.length, 8);
      assert.equal(new Set(e.bank).size, 8);
      assert.match(e.bank.join(''), /^[A-Z]{8}$/);
      assert.equal(e.cells.length, e.word.length);
      for (const [j, i] of e.cells.entries()) {
        assert(Number.isInteger(i) && i >= 0 && i < 25);
        assert(e.bank.includes(e.word[j]), 'Missing key in ' + e.word);
        if (j > 0) {
          assert.equal(i - e.cells[j - 1], e.across ? 1 : 5);
          if (e.across) assert.notEqual(i % 5, 0, 'Word wraps onto next line');
        }
        if (grid.has(i)) {
          assert.equal(grid.get(i), e.word[j]);
          assert.notEqual(e.across, entries[0].across);
          assert(entries[0].cells.includes(i));
          crossed.add(i);
        }
        grid.set(i, e.word[j]);
      }
    }
    assert.equal(crossed.size, 3);
    assert.equal(new Set([...grid.keys()].map((i) => Math.floor(i / 5))).size, 5);
    assert.equal(new Set([...grid.keys()].map((i) => i % 5)).size, 5);
  }
  assert.equal(centres.size, count);
});

test('Every centre solves in both orders using only its bank, including repeated letters', () => {
  const count = Object.keys(clues).filter((w) => w.length === 5).length;
  const seen = new Set();
  for (let round = 0; round < 5 * count; round++) {
    for (const order of [[0, 1, 2, 3], [3, 2, 1, 0]]) {
      const game = start(round);
      const { entries } = view(game);
      for (const index of order) {
        const target = entries[index];
        const own = target.cells.find((cell) => entries.filter((e) => e.cells.includes(cell)).length === 1);
        play(game, own);
        const { entry, cells, empty } = view(game);
        seen.add(entry.word);
        assert.equal(entry.word, target.word);
        for (const [j, cell] of entry.cells.entries()) {
          const letter = entry.word[j];
          if (!empty.includes(cell)) assert.equal(cells[cell], letter);
          else play(game, entry.bank.find((c) => c === letter));
        }
        assert.deepEqual(view(structuredClone(game)), view(game));
        play(game, 'check');
        assert.equal(game.miss, false);
      }
      assert(view(game).done);
      assert.equal(new Set(game.fixed).size, game.fixed.length);
    }
  }
  assert.deepEqual(seen, new Set(Object.keys(clues)));
});

test('Wrong answers, undo, hints and switching at an intersection never strand the player', () => {
  const game = start(0);
  const { entry } = view(game);
  const wrong = entry.bank.find((letter) => !entry.word.includes(letter));
  play(game, wrong);
  play(game, 'undo');
  assert.equal(game.input, '');
  for (const [i, letter] of [...entry.word].entries()) play(game, i % 2 ? wrong : letter);
  play(game, 'check');
  assert(game.miss);
  play(game, 'hint');
  assert.deepEqual(view(game).empty, [entry.cells[3]]);
  play(game, entry.cells[0]);
  assert.equal(game.at, 1);
  assert.equal(view(game).cells[entry.cells[0]], entry.word[0]);
  for (let i = 0; i < 25 && !view(game).done; i++) play(game, 'hint');
  assert(view(game).done);
  assert.equal(new Set(game.fixed).size, game.fixed.length);
});

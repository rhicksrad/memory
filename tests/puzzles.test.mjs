import test from 'node:test';
import assert from 'node:assert/strict';
import {
  crossView,
  playCross,
  wordSearch,
  selectEnd,
  evaluateGuess,
  wordView,
  playLetter,
  linkPuzzle,
  playLink,
  wordCount,
  englishWordCount,
  linkCount,
} from '../js/puzzles.js';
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

test('Hidden word reserves exact matches and counts repeated letters only once', () => {
  assert.deepEqual(evaluateGuess('باران', 'ااباب'), ['absent', 'fixed', 'move', 'fixed', 'absent']);
  const words = new Set();
  for (let round = 0; round < wordCount; round++) {
    const g = { round, input: '', used: '', fixed: [], last: '' };
    const { answer, letters } = wordView(g);
    words.add(answer);
    for (const c of answer) playLetter(g, letters[0]);
    playLetter(g, 'check');
    for (const c of wordView(g).available) playLetter(g, c);
    playLetter(g, 'check');
    assert(wordView(g).solved);
  }
  assert.equal(words.size, wordCount);
});
test('Word links has 12 distinct tiles, one from each slot, and recovers from a mixed guess', () => {
  const rounds = new Set();
  for (let round = 0; round < linkCount; round++) {
    const g = { round, picks: [], solved: [] };
    const { groups, order } = linkPuzzle(round);
    assert.equal(new Set(groups.flatMap((r) => r.words)).size, 12);
    assert.equal(new Set(order).size, 12);
    rounds.add(JSON.stringify(groups));
    for (const a of [0, 4, 8, 9, 'check']) playLink(g, a);
    assert(g.miss);
    playLink(g, 'hint');
    playLink(g, 'hint');
    assert.equal(g.picks.length, 2);
    for (let i = 0; i < 12; i++) {
      if (!g.picks.includes(i)) playLink(g, i);
      if (i % 4 === 3) playLink(g, 'check');
    }
    assert.deepEqual(g.solved, [0, 1, 2]);
  }
  assert.equal(rounds.size, linkCount);
});
test('Every crossword crossing agrees regardless of solving order', () => {
  for (let round = 0; round < 150; round++) {
    const g = { round, at: 0, input: '', fixed: [] };
    const { entries } = crossView(g);
    assert.equal(entries.length, 4);
    playCross(
      g,
      entries[3].cells.find((i) => !entries[0].cells.includes(i)),
    );
    assert.equal(g.at, 3);
    for (let k = 0; k < 4; k++) {
      const { entry, cells } = crossView(g);
      entry.cells.forEach((i, j) => {
        assert(i >= 0 && i < 25);
        if (cells[i]) assert.equal(cells[i], entry.word[j]);
        else playCross(g, entry.word[j]);
      });
      playCross(g, 'check');
    }
    assert(crossView(g).done);
  }
});
test('Crossword hints keep a partial answer and reveal only the next letter', () => {
  const g = { round: 0, at: 0, input: '', fixed: [] };
  const { entry } = crossView(g);
  for (const c of entry.word.slice(0, 2)) playCross(g, c);
  playCross(g, 'hint');
  assert.deepEqual(g.fixed, entry.cells.slice(0, 3));
  assert.equal(g.input, '');
  const { cells, empty } = crossView(g);
  assert.deepEqual(empty, entry.cells.slice(3));
  assert.equal(entry.cells.map((i) => cells[i]).join(''), entry.word.slice(0, 3));
  for (const c of entry.word.slice(3)) playCross(g, c);
  playCross(g, 'check');
  assert.equal(g.at, 1);
});
test('Crossword hints repair one mistake and keep later correct letters and crossings', () => {
  const g = { round: 1, at: 0, input: '', fixed: [] };
  const { entry, entries } = crossView(g);
  const wrong = entry.bank.find((c) => !entry.word.includes(c));
  for (const [j, c] of [...entry.word].entries()) playCross(g, j === 1 || j === 3 ? wrong : c);
  playCross(g, 'check');
  assert(g.miss);
  playCross(g, 'hint');
  assert.equal(g.miss, false);
  assert.equal(g.input, '');
  const { cells, empty } = crossView(g);
  assert.deepEqual(empty, [entry.cells[3]]);
  entry.cells.forEach((i, j) => assert.equal(cells[i], j === 3 ? '' : entry.word[j]));
  playCross(g, 'hint');
  assert.equal(g.at, 1);
  const next = crossView(g).empty;
  assert.equal(next.length, entries[1].cells.length - 1);
  playCross(g, 'hint');
  assert.deepEqual(crossView(g).empty, next.slice(1));
  assert.equal(new Set(g.fixed).size, g.fixed.length);
});
test('Find all five words from either endpoint', () => {
  for (let round = 0; round < 150; round++) {
    const g = { round, found: {} };
    const { lines, board } = wordSearch(round);
    assert.equal(lines.length, 5);
    assert.equal(board.length, 36);
    for (const { word, path } of lines) {
      assert.equal(path.map((i) => board[i]).join(''), word);
      selectEnd(g, path.at(-1));
      selectEnd(g, path[0]);
    }
    assert.equal(Object.keys(g.found).length, 5);
  }
});
test('Letter boards have distinct playable paths, no tile reuse and a working finish', () => {
  for (const mode of ['trail', 'rack', 'duet'])
    for (let round = 0; round < 100; round++) {
      const g = newBoard(round);
      const { letters, solutions } = wordBoard(mode, round);
      assert.equal(letters.length, mode === 'trail' ? 16 : 7);
      assert(solutions.length >= 6);
      for (const { word, path } of solutions.slice(0, 6)) {
        assert.equal(word, path.map((i) => letters[i]).join(''));
        assert.equal(new Set(path).size, path.length);
        if (mode === 'trail') assert(path.every((v, i) => !i || adjacent(v, path[i - 1])));
        for (const i of path) playBoard(mode, g, i);
        playBoard(mode, g, 'check');
        assert.equal(g.found.at(-1), word);
      }
      if (mode === 'duet') assert(g.points.every((n) => n >= 9));
      else playBoard(mode, g, 'finish');
      assert(g.done);
    }
});
test('Ladders have a solution in four single letter moves', () => {
  for (let round = 0; round < 300; round++) {
    const g = { round, steps: [] };
    for (let k = 0; k < 4; k++) {
      const { options, current, tip } = ladder(g);
      assert(options.includes(tip));
      assert.equal([...tip].filter((c, i) => c !== current[i]).length, 1);
      playLadder(g, tip);
    }
    assert(ladder(g).done);
  }
});
test('Sayings have reversible substitutions and no unplayable letters', () => {
  for (let round = 0; round < 40; round++) {
    const { letters, keys } = cipher(round);
    const g = { round, map: {}, at: 0 };
    assert.equal(letters.length, keys.length);
    playCipher(g, letters[1]);
    playCipher(g, letters[1]);
    assert.equal(g.map[0], undefined);
    for (const [i, c] of letters.entries()) {
      playCipher(g, i);
      playCipher(g, c);
    }
    playCipher(g, 'check');
    assert(g.done);
  }
});
test('Guess letters opens repeated letters together and ignores duplicate taps', () => {
  for (let round = 0; round < 120; round++) {
    const g = { round, used: '', misses: 0 };
    const { word, keys } = covered(round);
    const miss = keys.find((c) => !word.includes(c));
    playCovered(g, miss);
    playCovered(g, miss);
    assert.equal(g.misses, 1);
    for (const c of word) playCovered(g, c);
    assert(g.done);
  }
});

test('English Hidden word always supplies English keys and exactly enough spaces', () => {
  assert(englishWordCount >= 140);
  for (let round = 0; round < englishWordCount; round++) {
    const g = { round, fixed: [], input: '', last: '', used: '' };
    const { answer, letters, slots } = wordView(g, true);
    if (!round) assert.equal(answer, 'DOLPHIN');
    assert.match(answer, /^[A-Z]{4,7}$/);
    assert.match(letters.join(''), /^[A-Z]{12}$/);
    assert.equal(slots.length, answer.length);
    for (const c of answer) playLetter(g, c, true);
    playLetter(g, 'check', true);
    assert(wordView(g, true).solved);
  }
});

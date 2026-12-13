import test from 'node:test';
import assert from 'node:assert/strict';
import {
  alphabet,
  clues,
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
import { vocabulary } from '../js/everyday.js';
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
  const tiles = new Set();
  for (let round = 0; round < linkCount; round++) {
    const g = { round, picks: [], solved: [] };
    const { groups, order } = linkPuzzle(round);
    for (const { title, words } of groups) {
      assert.match(title[0], /\p{Script=Arabic}/u);
      for (const word of words) {
        assert.match(word, /^[\p{Script=Arabic}\u200c]+$/u);
        tiles.add(title[0] + ' ' + word);
      }
    }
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
  assert.equal(rounds.size, 1280);
  assert.deepEqual(linkPuzzle(linkCount).groups, linkPuzzle(0).groups);
  assert.equal(tiles.size, 240);
});
test('Every crossword crossing agrees regardless of solving order', () => {
  const seen = new Set();
  for (let round = 0; round < 320; round++) {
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
      seen.add(entry.word);
      assert.match(entry.clue, /\p{Script=Arabic}/u);
      assert(!entry.clue.includes(entry.word));
      assert.equal(new Set(entry.bank).size, 8);
      assert(entry.bank.every((letter) => alphabet.includes(letter)));
      entry.cells.forEach((i, j) => {
        assert(i >= 0 && i < 25);
        if (cells[i]) assert.equal(cells[i], entry.word[j]);
        else playCross(g, entry.word[j]);
      });
      playCross(g, 'check');
    }
    assert(crossView(g).done);
  }
  assert.deepEqual(seen, new Set(Object.keys(clues)));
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
  const targets = new Set();
  for (let round = 0; round < 512; round++) {
    const g = { round, found: {} };
    const { lines, board } = wordSearch(round);
    assert.equal(lines.length, 5);
    assert.equal(board.length, 36);
    for (const { word, path } of lines) {
      targets.add(word);
      assert.equal(path.map((i) => board[i]).join(''), word);
      const selection = round % 2 ? path : path.slice().reverse();
      selectEnd(g, selection[0]);
      selectEnd(g, selection.at(-1));
    }
    assert.equal(Object.keys(g.found).length, 5);
  }
  assert.deepEqual(targets, new Set(Object.keys(clues)));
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
  const goals = new Set();
  for (let round = 0; round < 306; round++) {
    const g = { round, steps: [] };
    goals.add(ladder(g).goal);
    for (let k = 0; k < 4; k++) {
      const { options, current, tip } = ladder(g);
      assert(options.includes(tip));
      assert.equal([...tip].filter((c, i) => c !== current[i]).length, 1);
      playLadder(g, tip);
    }
    assert(ladder(g).done);
  }
  assert.equal(goals.size, 306);
  assert.equal(ladder({ round: goals.size, steps: [] }).goal, ladder({ round: 0, steps: [] }).goal);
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

for (const en of [false, true]) {
  const language = en ? 'English' : 'Farsi';
  test(language + ' spelling games give a distinct clue for every picture without giving away the word', () => {
    const cards = vocabulary
      .map(([fa, label]) => en ? label.toUpperCase() : fa)
      .filter((word) => en ? /^[A-Z]{4,9}$/.test(word)
        : word.length >= 4 && word.length <= 9 && [...word].every((c) => alphabet.includes(c)));
    const seen = new Map();
    function check(word, clue) {
      assert(clue?.length <= 46, word);
      assert(!clue.toUpperCase().includes(word), clue);
      if (en) {
        assert.doesNotMatch(clue, /\p{Script=Arabic}/u);
        assert.equal(clue.split('____').length, 2, clue);
      } else {
        assert.match(clue, /\p{Script=Arabic}/u);
        assert.doesNotMatch(clue, /[a-z]/i);
      }
      if (seen.has(word)) assert.equal(seen.get(word), clue);
      seen.set(word, clue);
    }
    for (let round = 0; round < (en ? englishWordCount : wordCount); round++) {
      const g = { round, fixed: [], input: '', used: '', last: '' };
      const { answer, clue, letters } = wordView(g, en);
      check(answer, clue);
      playLetter(g, answer[0], en);
      playLetter(g, 'hint', en);
      assert.equal(g.input, answer[0], 'Reading the clue should keep the partial answer');
      playLetter(g, letters.find((c) => !answer.includes(c)), en);
      playLetter(g, answer[2], en);
      playLetter(g, 'hint', en);
      assert.deepEqual(g.fixed, [0, 1, 2], 'Keep correct letters on both sides of one correction');
      for (const c of wordView(g, en).available) playLetter(g, c, en);
      playLetter(g, 'check', en);
      assert(wordView(g, en).solved);
    }
    const deck = cards.filter((word) => word.length >= 5);
    const guesses = new Set();
    for (let round = 0; round < deck.length; round++) {
      const { word, keys, clue } = covered(round, en);
      check(word, clue);
      guesses.add(word);
      const g = { round, used: '', misses: 0 };
      for (const c of keys.filter((c) => !word.includes(c))) playCovered(g, c, en);
      for (const c of new Set(word)) {
        assert(keys.includes(c));
        playCovered(g, 'hint', en);
        assert(g.used.includes(c));
      }
      assert(g.done);
    }
    assert.deepEqual(guesses, new Set(deck));
    assert.deepEqual(new Set(seen.keys()), new Set(cards));
    assert.equal(new Set(seen.values()).size, seen.size, 'Clues must distinguish different pictures');
  });

  test(language + ' tile hints recover after an extra tile and can finish five words', () => {
    for (const mode of ['rack', 'trail']) {
      const g = newBoard();
      const { letters, solutions } = wordBoard(mode, 0, en);
      const extra = solutions.flatMap(({ path }) => letters.flatMap((_, i) => {
        if (path.includes(i) || path.length >= 7 || (mode === 'trail' && !adjacent(path.at(-1), i))) return [];
        const longer = [...path, i];
        const word = longer.map((tile) => letters[tile]).join('');
        return solutions.some((s) => s.word.startsWith(word)) ? [] : [longer];
      }))[0];
      assert(extra);
      const play = (action) => playBoard(mode, g, action, en);
      for (const tile of extra) play(tile);
      play('check');
      assert.equal(g.notice, 'outside');
      play('finish');
      assert(!g.done);
      for (let turn = 0; turn < 5; turn++) {
        for (let step = 0; step < 9 && g.notice !== 'ready'; step++) {
          play('hint');
          assert(g.path.every((tile) => Number.isInteger(tile) && letters[tile]));
        }
        assert.equal(g.notice, 'ready');
        play('check');
        assert.equal(g.found.length, turn + 1);
      }
      play('finish');
      assert(g.done);
    }
  });

  test(language + ' ladder hints call for undo when there are too few steps left', () => {
    const g = { round: 0, steps: [] };
    const { options, tip } = ladder(g, en);
    const detour = options.find((word) => !ladder({ round: 0, steps: [word] }, en).tip);
    assert(detour);
    playLadder(g, detour, en);
    playLadder(g, 'hint', en);
    assert(g.hint && !ladder(g, en).tip);
    playLadder(g, 'undo', en);
    assert.equal(ladder(g, en).tip, tip);
    assert(!g.hint);
  });

  test(language + ' sayings recover after an incorrect substitution, erase and hint', () => {
    const seen = new Set();
    const count = en ? 52 : 40;
    for (let round = 0; round < count; round++) {
      const g = { round, map: {}, at: 0 };
      const { phrase, letters } = cipher(round, en);
      seen.add(phrase);
      const play = (action) => playCipher(g, action, en);
      for (const c of [...letters].reverse()) play(c);
      play('check');
      assert(g.miss);
      play('undo');
      assert(!g.miss);
      for (let i = 0; i < letters.length; i++) {
        play(i);
        play('hint');
      }
      play('check');
      assert(g.done);
    }
    assert.equal(seen.size, count);
    assert.equal(cipher(count, en).phrase, cipher(0, en).phrase);
  });
}

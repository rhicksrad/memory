import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { topics } from '../js/catalog.js';
import {
  daily,
  first,
  lesson,
  exampleParts,
  painting,
  roundSet,
  sets,
  vocabulary,
  wordMatches,
} from '../js/everyday.js';
import { schedule } from '../js/chapters.js';

test('every new word has two names, a cue, a sentence and an illustration within its sheet', () => {
  assert.equal(sets.length, 48);
  assert.equal(vocabulary.length, 288);
  for (const column of [0, 1]) assert.equal(new Set(vocabulary.map((w) => w[column])).size, 288);
  topics.forEach(({ width, height, sets, rects }, page) => {
    assert.equal(sets.length, 6);
    assert.equal(rects.length, 36);
    const sheet = readFileSync(new URL('../assets/art/everyday/' + (page + 1) + '.webp', import.meta.url));
    assert.equal(sheet.toString('ascii', 8, 12), 'WEBP');
    sets.forEach((set) => assert.equal(set.words.length, 6));
    rects.forEach(([x, y, w, h], i) => {
      assert(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= width && y + h <= height);
      const id = page * 36 + i;
      const [fa, en, hint, line] = vocabulary[id];
      assert(fa && en && hint && line.toLowerCase().includes(en.toLowerCase()), en);
      assert(painting(first + id).backgroundImage.includes('/' + (page + 1) + '.webp'));
    });
  });
});
test('96 daily games cover every picture twice and give each one a recall turn', () => {
  const history = {},
    recall = new Set();
  for (let cycle = 0; cycle < 2; cycle++) {
    const seen = new Set();
    for (let day = 0; day < 48; day++) {
      const round = 48 * cycle + day;
      const now = +new Date(2026, 0, 1 + round, 11);
      const tasks = daily(round, 3, history, now);
      const fresh = tasks.filter((t) => !t.review && t.id != null);
      assert.equal(fresh.length, 6);
      assert.equal(fresh.at(-1).completedRound, round);
      const reviews = tasks.filter((t) => t.review);
      assert(reviews.length <= 1);
      if (reviews.length) assert(!fresh.some((t) => t.id === reviews[0].id));
      for (const t of fresh) {
        assert(!seen.has(t.id));
        seen.add(t.id);
        if (t.type === 'word') recall.add(t.id);
      }
      for (const t of tasks) if (t.id != null) history[t.id] = schedule(history[t.id], 1, now);
    }
    assert.equal(seen.size, 288);
  }
  assert.equal(recall.size, 288);
});
test('manual practice leaves the rotation alone and longer games cross cycle boundaries', () => {
  for (let i = 0; i < 48; i++) assert(lesson(i).every((t) => t.completedRound == null));
  for (const [duration, count] of [
    [3, 1],
    [5, 2],
    [10, 3],
  ]) {
    const tasks = daily(47, duration, {});
    assert.deepEqual(
      tasks.filter((t) => t.completedRound != null).map((t) => t.completedRound),
      Array.from({ length: count }, (_, i) => 47 + i),
    );
    assert.equal(new Set(tasks.map((t) => t.set)).size, count);
  }
  for (let i = 0; i < 96; i += 8)
    assert.equal(new Set(Array.from({ length: 8 }, (_, j) => Math.floor(roundSet(i + j) / 6))).size, 8);
});
test('only due words can return for review, with help requests first', () => {
  const history = { 0: { due: 3 }, 1: { due: 5, help: true }, 16: { due: 1, help: true }, 20: { due: 9 } };
  assert.equal(daily(0, 3, history, 5).at(-1).id, 1);
  assert.equal(daily(0, 3, history, 4).at(-1).id, 0);
  assert(!daily(0, 3, history, 2).some((t) => t.review));
});

test('lookup understands spacing, keyboard variants, equivalent names and partial matches', () => {
  const words = [
    ['شاه‌میگو', 'Lobster'],
    ['میگو', 'Shrimp'],
    ['کفش ورزشی', 'Running shoes'],
    ['سیب', 'Apple'],
    ['پای سیب', 'Apple pie'],
  ];
  for (const term of ['شاه ميگو', 'شَاه‌مِیگو', 'LobST', 'خرچنگ دریایی'])
    assert.deepEqual(wordMatches(words, term), [0]);
  assert.deepEqual(wordMatches([...words, ['خرچنگ', 'Crab']], 'خرچنگ'), [0, words.length]);
  assert.deepEqual(wordMatches(words, 'میگو'), [1, 0]);
  assert.deepEqual(wordMatches(words, 'كفش'), [2]);
  assert.deepEqual(wordMatches(words, 'sneakers'), [2]);
  assert.deepEqual(wordMatches(words, 'apple'), [3, 4]);
  assert.deepEqual(wordMatches(words, 'crane'), []);
  assert.deepEqual(wordMatches(words, '  '), []);
});

test('each example has a Persian translation and a complete English word to fill in', () => {
  for (const [, en, , line, meaning] of vocabulary) {
    assert.match(meaning, /\p{Script=Arabic}/u);
    const parts = exampleParts(en, line);
    assert.equal(parts[1].toLowerCase(), en.toLowerCase());
    assert.equal(parts.join(''), line);
  }
  assert.deepEqual(exampleParts('Tea', 'A teaspoon for my tea.'), ['A teaspoon for my ', 'tea', '.']);
  assert.equal(exampleParts('Tea', 'A teaspoon.'), null);
});
test('all six pictures get a sentence turn and a listening turn across visits', () => {
  for (const [id, set] of sets.entries()) {
    const turns = Array.from({ length: 6 }, (_, i) => lesson(id, i)).flat();
    for (const type of ['phrase', 'tray', 'find']) {
      const ids = turns.filter((t) => (t.phrase ? 'phrase' : t.type) === type).map((t) => t.id);
      assert.deepEqual(
        ids.sort((a, b) => a - b),
        set.ids,
      );
    }
  }
});

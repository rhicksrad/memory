import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  sample,
  plan,
  schedule,
  validate,
  photoRotation,
  switchTrip,
  tripKey,
  practiceKey,
} from '../js/chapters.js';
import { daily, first, lesson, relatedPhoto, vocabulary } from '../js/everyday.js';
import { dealPairs, matchSizes, pairShoes } from '../js/pair-decks.js';

test('every board has distinct pairs, familiar art and complete bilingual labels', () => {
  assert.deepEqual(matchSizes, [8, 12, 16, 24, 30]);
  assert.throws(() => dealPairs(32, true), RangeError);
  for (const isSample of [true, false]) {
    for (const size of matchSizes) {
      const deck = dealPairs(size, isSample);
      const ids = [...new Set(deck)];
      assert.equal(deck.length, size);
      assert.equal(ids.length, size / 2);
      assert(ids.some((id) => id >= 8 && id <= 11));
      for (const id of ids) {
        assert.equal(deck.filter((card) => card === id).length, 2);
        if (id < 0) {
          assert(!isSample && size > 16);
          const [fa, en, url] = pairShoes[id];
          assert(fa && en);
          assert.match(url, /^data:image\/svg\+xml,/);
        } else if (id >= first) assert(vocabulary[id - first]);
        else assert(sample.pictures[id]);
      }
    }
  }
  for (const column of [0, 1, 2]) {
    const tiles = Object.values(pairShoes);
    assert.equal(new Set(tiles.map((tile) => tile[column])).size, tiles.length);
  }
});

test('resuming a large shoe board preserves its exact deal, matches and first open card', () => {
  const deck = dealPairs(30, false);
  const open = deck.findIndex((id) => id < 0 && id !== -1);
  const task = { scene: 3, type: 'match', deck, found: [-1], open };
  const state = { trip: { tasks: [task], at: 0 } };
  switchTrip(state, practiceKey(0), () => plan(0, 3, {}, {}));
  const restored = JSON.parse(JSON.stringify(state));
  switchTrip(restored, practiceKey(3), () => assert.fail('unexpected redeal'));
  assert.deepEqual(restored.trip.tasks[0], task);
  assert.equal(pairShoes[restored.trip.tasks[0].deck[open]][1], pairShoes[deck[open]][1]);
});

test('each activity keeps its own place across restarts, including a daily review', () => {
  const tasks = daily(0, 3, { 24: { due: 0 } });
  assert.equal(tasks.at(-1).review, true);
  const old = { tasks, at: tasks.length - 1 };
  const state = { trip: old };
  const noRestart = () => assert.fail('restarted an existing game');
  switchTrip(state, 'daily', noRestart);
  const match = practiceKey(3);
  switchTrip(state, match, () => plan(3, 3, {}, {}));
  Object.assign(state.trip.tasks[0], { deck: [4, 2, 3, 4, 3, 2], found: [4], open: [2] });
  const deck = state.trip;
  const set = practiceKey(0, 0);
  switchTrip(state, set, () => lesson(0));
  state.trip.at = 1;
  state.trip.tasks[1].stage = 2;
  const practice = state.trip;
  const restored = JSON.parse(JSON.stringify(state));
  for (const [id, trip] of [
    ['daily', old],
    [match, deck],
    [set, practice],
  ]) {
    switchTrip(restored, id, noRestart);
    assert.equal(tripKey(restored.trip), id);
    assert.deepEqual(restored.trip, trip);
    assert.equal(restored.paused[id], undefined);
    assert.equal(Object.keys(restored.paused).length, 2);
  }
});
test('choose a place or take a short, medium or full tour', () => {
  for (const [m, count] of [
    [3, 1],
    [5, 3],
    [10, 6],
  ]) {
    for (let i = 0; i < 6; i++) {
      const tasks = plan(i, m, {}, {});
      assert.equal(tasks[0].scene, i);
      assert.equal(new Set(tasks.map((t) => t.scene)).size, count);
    }
  }
});
test('hints hold the level, next review is tomorrow, overdue words come first', () => {
  const now = new Date(2026, 0, 15, 17).getTime();
  const held = schedule({ level: 4 }, 0, now);
  assert.equal(held.level, 4);
  assert.equal(held.due, +new Date(2026, 0, 16));
  assert.equal(schedule(held, 1).level, 5);
  assert.equal(schedule(held, -1).level, 3);
  const words = plan(2, 3, { 4: held, 6: { due: now - 1 } }, {}, now).filter((t) => t.type === 'word');
  assert.deepEqual(
    words.map((t) => t.id),
    [6, 5],
  );
});
test('family books cannot contain external image URLs', () => {
  const data = 'data:image/jpeg;base64,YQ==';
  const b = {
    ...sample,
    id: 'book-demo',
    cover: data,
    tiles: data,
    scenes: data,
    album: [['الف', 'A', data]],
  };
  assert.equal(validate(b), b);
  assert.throws(() => validate({ ...b, albumLabels: [] }));
  assert.throws(() => validate({ ...b, albumLabels: [['single']] }));
  const labelled = { ...b, albumLabels: [['عکس', 'Photo']] };
  assert.equal(validate(labelled), labelled);
  const legacy = { ...b, examples: undefined };
  assert.equal(validate(legacy), legacy);
  assert.throws(() => validate({ ...b, examples: ['one'] }));
  const welcomes = { ...b, greetings: b.titles };
  assert.equal(validate(welcomes), welcomes);
  assert.throws(() => validate({ ...b, greetings: [b.greeting] }));
  const expanded = { ...b, photoWords: [[['باغ', 'Garden', 'باغ ما', 'Our garden']]] };
  assert.equal(validate(expanded), expanded);
  for (const value of [null, [0, 100, 1.5], [50, 25, 4]]) {
    const version = { ...expanded, photoFocus: [[value]] };
    assert.equal(validate(version), version);
  }
  const pinned = { ...expanded, photoFocus: [[[50, 25, 4]]], photoPins: [[0]] };
  assert.equal(validate(pinned), pinned);
  const special = { ...pinned, pairEndings: [[0, 0, b.greeting, b.greeting]] };
  assert.equal(validate(special), special);
  assert.throws(() => validate({ ...special, pairEndings: [[1, 0, b.greeting, b.greeting]] }));
  for (const photoPins of [[], [[-1]], [[0, 0]], [[1]], [['0']]]) {
    assert.throws(() => validate({ ...pinned, photoPins }));
  }
  assert.throws(() => validate({ ...pinned, photoFocus: [[null]] }));
  for (const photoFocus of [
    [],
    [[]],
    [[[1, 1, 0]]],
    [[[101, 0, 3]]],
    [[[20, 20, '3']]],
    [[[20, 20, Infinity]]],
  ]) {
    assert.throws(() => validate({ ...expanded, photoFocus }));
  }
  assert.throws(() => validate({ ...b, photoWords: [] }));
  assert.throws(() => validate({ ...b, photoWords: [[['باغ', 'Garden']]] }));
  assert.throws(() => validate({ ...b, tiles: 'https://example.com/pixel.jpg' }));
});

test('finish cards cover every word once with unequal photo word counts', () => {
  const groups = [
    [1, 2],
    [1, 2, 3, 4],
    [1, 2, 3],
  ];
  const cycle = photoRotation(groups);
  assert.deepEqual(cycle.slice(0, 3), [
    { i: 0, j: 0 },
    { i: 1, j: 0 },
    { i: 2, j: 0 },
  ]);
  assert.equal(cycle.length, 9);
  for (const [index, row] of groups.entries()) {
    assert.deepEqual(
      cycle.filter(({ i }) => i === index).map(({ j }) => j),
      row.map((_, i) => i),
    );
  }
  assert.deepEqual(photoRotation(undefined), []);
});
test('photo links match a complete English or Persian name without matching partial words', () => {
  const photos = [
    [
      ['چای', 'Tea'],
      ['ته‌چین', 'Tahchin'],
    ],
    [['میز', 'Table']],
  ];
  assert.deepEqual(relatedPhoto(photos, ['ته چین', 'Saffron rice cake']), { i: 0, j: 1 });
  assert.deepEqual(relatedPhoto(photos, ['میز غذاخوری', 'table']), { i: 1, j: 0 });
  assert.equal(relatedPhoto(photos, ['قاشق چای‌خوری', 'Teaspoon']), null);
  assert.equal(relatedPhoto(undefined, ['چای', 'Tea']), null);
});

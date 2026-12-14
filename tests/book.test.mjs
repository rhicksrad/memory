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
import { daily, lesson, relatedPhoto } from '../js/everyday.js';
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
  const album = {title:b.title,pages:[{src:data,caption:b.greeting,alt:b.title}]};
  const gameGuests = {seats:[b.title,b.title,b.title],note:b.greeting,signature:b.title,
    portraits:data,cardBack:data,postcard:data,album};
  const privateBook = {...b, gameGuests};
  assert.equal(validate(privateBook), privateBook);
  const external='https://example.com/picture.jpg';
  for(const key of ['portraits','cardBack','postcard'])
    assert.throws(()=>validate({...b,gameGuests:{...gameGuests,[key]:external}}));
  assert.throws(()=>validate({...b,gameGuests:{...gameGuests,album:{...album,pages:[{...album.pages[0],src:external}]}}}));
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

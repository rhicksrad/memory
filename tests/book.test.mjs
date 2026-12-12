import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sample, plan, schedule, validate } from '../js/chapters.js';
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
  const legacy = { ...b, examples: undefined };
  assert.equal(validate(legacy), legacy);
  assert.throws(() => validate({ ...b, examples: ['one'] }));
  const welcomes = { ...b, greetings: b.titles };
  assert.equal(validate(welcomes), welcomes);
  assert.throws(() => validate({ ...b, greetings: [b.greeting] }));
  const expanded = { ...b, photoWords: [[['باغ', 'Garden', 'باغ ما', 'Our garden']]] };
  assert.equal(validate(expanded), expanded);
  assert.throws(() => validate({ ...b, photoWords: [] }));
  assert.throws(() => validate({ ...b, photoWords: [[['باغ', 'Garden']]] }));
  assert.throws(() => validate({ ...b, tiles: 'https://example.com/pixel.jpg' }));
});

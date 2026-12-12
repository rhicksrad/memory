import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  newSchedule, review, pickSessionItems, SessionQueue, adjustLevel, addDays, startOfDay, MAX_LEVEL,
} from '../js/scheduler.js';

const NOW = new Date(2026, 11, 12, 10, 0).getTime();

test('remembering moves an item up; intervals follow 1, 3, 7, 14 days', () => {
  let s = newSchedule(NOW);
  const gaps = [];
  for (let i = 0; i < 5; i++) {
    s = review(s, true, NOW);
    gaps.push(Math.round((s.due - startOfDay(NOW)) / 864e5));
  }
  assert.deepEqual(gaps, [1, 3, 7, 14, 30]);
});

test('not remembering steps back one level and comes back tomorrow at level 0', () => {
  let s = { ...newSchedule(NOW), level: 3, reviews: 4 };
  s = review(s, false, NOW);
  assert.equal(s.level, 2);
  s = review(review(s, false, NOW), false, NOW);
  assert.equal(s.level, 0);
  assert.equal(s.due, addDays(NOW, 1));
});

test('items never retire: the top level still schedules a review', () => {
  let s = { ...newSchedule(NOW), level: MAX_LEVEL, reviews: 10 };
  s = review(s, true, NOW);
  assert.equal(s.level, MAX_LEVEL);
  assert.ok(Number.isFinite(s.due));
});

test('session picks due items and a few new ones, capped', () => {
  const items = [];
  for (let i = 0; i < 10; i++) items.push({ id: `n${i}`, created: i, schedule: newSchedule(NOW) });
  for (let i = 0; i < 10; i++) items.push({ id: `d${i}`, created: i, schedule: { ...newSchedule(NOW), reviews: 1, level: 1, due: NOW - i } });
  items.push({ id: 'later', created: 0, schedule: { ...newSchedule(NOW), reviews: 1, due: NOW + 864e5 } });
  const ids = pickSessionItems(items, NOW);
  assert.equal(ids.length, 8);
  assert.ok(!ids.includes('later'));
  assert.ok(ids.filter((x) => x.startsWith('n')).length >= 1);
  assert.ok(ids.filter((x) => x.startsWith('n')).length <= 3);
});

test('a new item is learned, then recalled twice at growing gaps', () => {
  const q = new SessionQueue([{ id: 'a', isNew: true }, { id: 'b', isNew: false }, { id: 'c', isNew: false }, { id: 'd', isNew: false }]);
  assert.deepEqual(q.current, { id: 'a', mode: 'learn' });
  q.learned();
  assert.deepEqual(q.cards.map((c) => c.id), ['b', 'c', 'a', 'd']);
  q.answer(true); // b
  q.answer(true); // c
  assert.equal(q.current.id, 'a');
  q.answer(true); // a, step 1 -> back after 4 (capped to end)
  assert.deepEqual(q.cards.map((c) => c.id), ['d', 'a']);
  q.answer(true); // d
  q.answer(true); // a, step 2 -> done
  assert.ok(q.done);
  assert.equal(q.results.get('a'), true);
});

test('an unsure answer brings the item back soon, at most twice, and the first outcome counts', () => {
  const q = new SessionQueue([{ id: 'a', isNew: false }]);
  q.answer(false);
  assert.equal(q.current.id, 'a');
  q.answer(false);
  assert.equal(q.current.id, 'a');
  q.answer(false);
  assert.ok(q.done);
  assert.equal(q.results.get('a'), false);
});

test('difficulty aims for ~80%: up after a strong run, down after a weak one', () => {
  assert.equal(adjustLevel([true, true, true]), 0);
  assert.equal(adjustLevel([true, true, true, true, true]), 1);
  assert.equal(adjustLevel([true, false, true, true, true]), 1);
  assert.equal(adjustLevel([true, true, true, true, false]), 0);
  assert.equal(adjustLevel([false, false, true, false, true]), -1);
});

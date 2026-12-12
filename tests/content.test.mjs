import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WORD_GROUPS, PLACES, OBJECTS } from '../js/content.js';
import { PLACE_LEVELS } from '../js/screens/places.js';

test('no word appears in two categories', () => {
  const seen = new Map();
  for (const cats of Object.values(WORD_GROUPS)) {
    for (const [name, words] of Object.entries(cats)) {
      for (const w of words) {
        assert.ok(!seen.has(w), `"${w}" is in ${seen.get(w)} and ${name}`);
        seen.set(w, name);
      }
    }
  }
});

test('places levels fit the built-in places and objects', () => {
  for (const l of PLACE_LEVELS) {
    assert.ok(l.places <= PLACES.length);
    assert.ok(l.objects <= OBJECTS.length && l.objects <= l.places);
  }
});

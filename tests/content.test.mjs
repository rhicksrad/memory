import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WORD_GROUPS, ROOMS, OBJECTS, CATEGORY_ART } from '../js/content.js';
import fs from 'node:fs';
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

test('places levels fit every room', () => {
  for (const l of PLACE_LEVELS) {
    for (const r of ROOMS) assert.ok(l.objects <= r.places.length && l.objects <= OBJECTS.length);
  }
});

test('room hotspots stay on the painting and do not overlap', () => {
  for (const r of ROOMS) {
    for (const p of r.places) {
      assert.ok(p.x >= 0 && p.y >= 0 && p.x + p.w <= 100 && p.y + p.h <= 100, `${r.id}/${p.name} is off the painting`);
    }
    for (let i = 0; i < r.places.length; i++) {
      for (let j = i + 1; j < r.places.length; j++) {
        const a = r.places[i];
        const b = r.places[j];
        const overlap = a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
        assert.ok(!overlap, `${r.id}: ${a.name} overlaps ${b.name}`);
      }
    }
  }
});

test('every word category has a painting brief', () => {
  const briefs = JSON.parse(fs.readFileSync(new URL('../docs/art/briefs.json', import.meta.url))).images.map((b) => b.path);
  for (const name of Object.values(CATEGORY_ART)) assert.ok(briefs.includes(`assets/art/categories/${name}.webp`), name);
  for (const cats of Object.values(WORD_GROUPS)) for (const c of Object.keys(cats)) assert.ok(CATEGORY_ART[c], c);
});

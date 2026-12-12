import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WORD_GROUPS, ROOMS, OBJECTS, CATEGORY_ART, CATEGORY_FA, FINDS, SAYINGS } from '../js/content.js';
import { VOCAB } from '../js/vocab.js';
import fs from 'node:fs';
import { PLACE_LEVELS } from '../js/screens/places.js';

test('no word appears in two categories', () => {
  const seen = new Map();
  for (const cats of Object.values(WORD_GROUPS)) {
    for (const [name, words] of Object.entries(cats)) {
      for (const [en, fa] of words) {
        for (const w of [en, fa]) {
          assert.ok(!seen.has(w), `"${w}" is in ${seen.get(w)} and ${name}`);
          seen.set(w, name);
        }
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
      assert.ok(p.x >= 0 && p.y >= 0 && p.x + p.w <= 100 && p.y + p.h <= 100, `${r.id}/${p.en} is off the painting`);
    }
    for (let i = 0; i < r.places.length; i++) {
      for (let j = i + 1; j < r.places.length; j++) {
        const a = r.places[i];
        const b = r.places[j];
        const overlap = a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
        assert.ok(!overlap, `${r.id}: ${a.en} overlaps ${b.en}`);
      }
    }
  }
});

test('every word category has a painting brief', () => {
  const briefs = JSON.parse(fs.readFileSync(new URL('../docs/art/briefs.json', import.meta.url))).images.map((b) => b.path);
  for (const name of Object.values(CATEGORY_ART)) assert.ok(briefs.includes(`assets/art/categories/${name}.webp`), name);
  for (const cats of Object.values(WORD_GROUPS)) for (const c of Object.keys(cats)) assert.ok(CATEGORY_ART[c], c);
});

const hasFa = (t) => /[\u0600-\u06FF]/.test(t);

test('everything built in has Farsi and English', () => {
  for (const [en, fa] of Object.entries(CATEGORY_FA)) assert.ok(hasFa(fa) && CATEGORY_ART[en], en);
  for (const r of ROOMS) {
    assert.ok(hasFa(r.fa) && r.en, r.id);
    for (const p of r.places) assert.ok(hasFa(p.fa) && hasFa(p.faPrep) && p.en && p.prep, `${r.id}/${p.en}`);
  }
  for (const o of OBJECTS) assert.ok(hasFa(o.fa) && o.en, o.en);
  for (const f of FINDS) assert.ok(hasFa(f.fa) && f.en, f.id);
  for (const [start, end, english] of SAYINGS) assert.ok(hasFa(start) && hasFa(end) && english && !hasFa(english), start);
  for (const v of VOCAB) assert.ok(hasFa(v.fa) && hasFa(v.say) && v.en && !hasFa(v.en), v.id);
});

test('every word in the English deck has its painting', () => {
  const ids = new Set();
  for (const v of VOCAB) {
    assert.ok(!ids.has(v.id), `${v.id} twice`);
    ids.add(v.id);
    assert.ok(fs.existsSync(new URL(`../assets/art/${v.art}.webp`, import.meta.url)), `${v.id}: no picture at ${v.art}`);
  }
  assert.ok(VOCAB.length >= 20);
});

test('advanced deck: every gap fits its sentence and the wrong answers differ', async () => {
  const { ADVANCED, KINDS, gapOf } = await import('../js/advanced.js');
  const ids = new Set();
  assert.ok(ADVANCED.length >= 50);
  for (const x of ADVANCED) {
    assert.ok(!ids.has(x.id), `${x.id} twice`);
    ids.add(x.id);
    assert.ok(KINDS[x.kind], x.id);
    assert.ok(x.ex.includes(x.ans) && gapOf(x).includes('_____'), `${x.id}: answer not in sentence`);
    assert.equal(x.wrong.length, 3, x.id);
    assert.ok(!x.wrong.includes(x.ans) && new Set(x.wrong).size === 3, `${x.id}: wrong answers`);
    assert.ok(hasFa(x.fa) && hasFa(x.exFa) && !hasFa(x.ex), x.id);
  }
});

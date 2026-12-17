// Run: node --test tests/hearth.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// hearth.js draws with the page's helpers. Load only its rules.
const source = readFileSync(new URL('../js/hearth.js', import.meta.url), 'utf8')
  .replace(/^import .*$/gm, '').replace(/^export function /gm, 'function ').replace('export const hearthRules', 'const hearthRules');
const rules = new Function(source + '\nreturn hearthRules;')();
const { silkDeck, silkTile, mahjongLayout, isTileFree, assignSolvableMotifs, carpetConfig, buildCarpetPattern, PROVERBS, DISHES, INGREDIENTS, TREATS, SILK_MOTIFS } = rules;
// The challenge values the arcade hands a game as a player keeps winning.
const stages = [1, 3, 6, 10, 14, 18, 22, 26];
function random(seed) {
  return () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
}

test('Silk Tiles grows through six boards, every upper tile rests on tiles below, and each board can be cleared', () => {
  const sizes = stages.map(level => mahjongLayout(level).slots.length);
  assert.deepEqual(sizes, [12, 16, 20, 28, 36, 48, 48, 48]);
  for (const level of stages) {
    const { slots, cols, rows } = mahjongLayout(level);
    assert.equal(new Set(slots.map(String)).size, slots.length, 'no two tiles share a place');
    for (const [x, y, z] of slots) {
      assert.ok(x >= 0 && x + 2 <= cols && y >= 0 && y + 2 <= rows, 'inside the board');
      if (z > 0) assert.ok(slots.some(([a, b, c]) => c === z - 1 && Math.abs(a - x) < 2 && Math.abs(b - y) < 2), 'level ' + level + ' tile ' + [x, y, z] + ' floats');
    }
    for (let seed = 1; seed <= 12; seed++) {
      const deal = random(seed * 97 + level);
      const tiles = assignSolvableMotifs(slots, silkDeck(slots.length / 2, deal), deal);
      const counts = {};
      for (const tile of tiles) counts[tile.motif] = (counts[tile.motif] || 0) + 1;
      // Each kind exactly twice: with no third copy to mismatch, a free pair is always safe to take.
      assert.ok(Object.values(counts).every(n => n === 2), 'each kind of tile appears exactly twice');
      assert.equal(Object.keys(counts).length, slots.length / 2);
      for (const kind of Object.keys(counts)) assert.ok(silkTile(kind).fullEn && silkTile(kind).svg, kind);
      // Any order of free matching pairs clears the board, so a hint can never lead into a dead end.
      for (let attempt = 0; attempt < 6; attempt++) {
        const pick = random(seed * 31 + attempt * 7 + 1);
        let left = tiles.map(tile => ({ ...tile }));
        for (;;) {
          const free = left.filter(tile => isTileFree(tile, left));
          const pairs = [];
          for (let i = 0; i < free.length; i++) for (let j = i + 1; j < free.length; j++)
            if (free[i].motif === free[j].motif) pairs.push([free[i].id, free[j].id]);
          if (!pairs.length) break;
          const gone = pairs[Math.floor(pick() * pairs.length)];
          left = left.filter(tile => !gone.includes(tile.id));
        }
        assert.equal(left.length, 0, 'level ' + level + ' seed ' + seed + ' attempt ' + attempt + ' got stuck');
      }
    }
  }
});

test('Persian Loom grows to a 10 by 8 carpet whose left half uses only its own yarns', () => {
  const areas = stages.map(level => { const c = carpetConfig(level); return c.rows * c.cols; });
  assert.deepEqual(areas, [16, 20, 36, 48, 64, 80, 80, 80]);
  for (const level of stages) {
    const { rows, cols, colorCount, knots } = carpetConfig(level);
    assert.equal(cols % 2, 0);
    const palette = ['a', 'b', 'c', 'd', 'e'].slice(0, colorCount);
    const grid = buildCarpetPattern(rows, cols, palette, random(level + 5), knots);
    assert.equal(grid.length, rows);
    for (const row of grid) {
      assert.equal(row.length, cols / 2);
      for (const cell of row) assert.ok(palette.includes(cell));
    }
    assert.ok(new Set(grid.flat()).size >= 2, 'a carpet of one colour is no puzzle');
  }
});

test('forty proverbs, each with one true ending, two false ones and a note in both languages', () => {
  assert.equal(PROVERBS.length, 40);
  assert.equal(new Set(PROVERBS.map(p => p.startFa)).size, 40);
  assert.equal(new Set(PROVERBS.map(p => p.endFa)).size, 40);
  for (const p of PROVERBS) {
    for (const key of ['startFa', 'endFa', 'noteFa']) assert.match(p[key], /[\u0600-\u06FF]/, p.startEn);
    for (const key of ['startEn', 'endEn', 'noteEn']) assert.doesNotMatch(p[key], /[\u0600-\u06FF]/, p.startEn);
    assert.equal(p.wrong.length, 2);
    for (const [fa, en] of p.wrong) assert.ok(fa && en && fa !== p.endFa && en !== p.endEn, p.startEn);
  }
});

test('the kitchen and the tea tray have enough to fill their fullest stages', () => {
  const pantry = Object.keys(INGREDIENTS);
  for (const dish of DISHES) {
    for (const id of [...dish.need, ...dish.extra]) assert.ok(INGREDIENTS[id], dish.en + ' needs ' + id);
    assert.equal(dish.need.filter(id => dish.extra.includes(id)).length, 0);
    // Three more strangers join the tray at the top stage.
    assert.ok(pantry.length - dish.need.length - dish.extra.length >= 3, dish.en);
  }
  assert.ok(DISHES.length >= 5, 'five dishes in the longest round');
  // Eight treats on the tray plus two more to choose from.
  assert.ok(TREATS.length >= 10);
  assert.equal(new Set(TREATS.map(x => x.id)).size, TREATS.length);
});

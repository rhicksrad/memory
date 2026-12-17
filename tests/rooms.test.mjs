// Run: node --test tests/rooms.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { games, newGames, rooms, searchGames, shelves } from '../js/game-list.js';
import { RUMI_POEMS, RUMI_REALMS } from '../js/rumi-deck.js';

const persian = /^[\u0600-\u06FF\u200c\s«»،؛؟!.\-:]+$/u;

test('every Rumi card is four Persian lines with a matching reading, translation and a real source', () => {
  assert.equal(RUMI_POEMS.length, 64);
  assert.deepEqual(RUMI_POEMS.map(p => p.id), Array.from({ length: 64 }, (_, i) => i + 1));
  const realms = new Set(RUMI_REALMS.map(r => r.id));
  for (const p of RUMI_POEMS) {
    for (const lines of [p.fa, p.translit, p.en]) assert.equal(lines.length, 4, 'card ' + p.id);
    for (const line of p.fa) assert.match(line, persian, 'card ' + p.id + ': ' + line);
    for (const line of [...p.translit, ...p.en]) assert.doesNotMatch(line, /[\u0600-\u06FF]/u, 'card ' + p.id);
    assert.ok(realms.has(p.realm), 'card ' + p.id);
    assert.match(p.sourceEn, /^(Masnavi|Divān-e Shams · (Ghazal|Rubāʿī)|Rubāʿī · |Ghazal · )/, 'card ' + p.id);
    assert.match(p.sourceFa, /^(مثنوی معنوی|دیوان شمس|رباعی|غزل)/, 'card ' + p.id);
    assert.ok(p.noteEn && p.noteFa && p.prompts.length === 2, 'card ' + p.id);
  }
  // Each passage appears once.
  assert.equal(new Set(RUMI_POEMS.map(p => p.fa[0])).size, 64);
});

test('lines by other poets and Persian back-translations of English "Rumi quotes" stay out', () => {
  const all = RUMI_POEMS.flatMap(p => p.fa).join('\n').replace(/[\u064B-\u0652]/g, '');
  for (const stray of [
    'عاشق شو ار نه روزی کار جهان سر آید', // Hafez
    'ای ساربان آهسته ران', // Saadi
    'بیرون ز قیاس بد و نیک است دشتی', // from an English paraphrase
    'تا درآید نور خورشید از شیار', // "the wound is where the light enters"
    'سخن را بلند کن نه آواز را', // "raise your words, not your voice"
    'این تن خاکی چو مهمان‌خانه‌ای‌ست', // not the Masnavi's wording
  ]) assert.equal(all.includes(stray), false, stray);
  const text = id => RUMI_POEMS[id - 1].fa.join(' ').replace(/[\u064B-\u0652]/g, '');
  assert.match(text(51), /هست مهمان‌خانه این تن ای جوان/);
  assert.match(text(63), /از کفر و ز اسلام برون صحرایی‌ست/);
  assert.match(text(57), /ما روان را بنگریم و حال را/);
  assert.match(RUMI_POEMS[8].sourceEn, /Ghazal 1674/);
});

test('reading rooms are games on a shelf, new until opened and found under familiar names', () => {
  const ids = new Set(games.map(g => g.id));
  assert.equal(games.length, 92);
  for (const id of rooms) assert.ok(ids.has(id) && newGames.has(id), id);
  for (const game of games) assert.equal(shelves.filter(s => s.items.includes(game.id)).length, 1, game.id);
  const find = query => searchGames(games, query).map(g => g.id);
  assert.deepEqual(find('بی‌دل'), ['hearts']);
  assert.ok(find('دل‌ها').includes('hearts') && find('bidel').includes('hearts'));
  assert.ok(find('پاسور').includes('solitaire') && find('سالیتر').includes('solitaire'));
  assert.deepEqual(find('ورق تک‌نفره'), ['solitaire']);
});

test('the printed guide names every game', () => {
  const guide = readFileSync(new URL('../docs/game-guide.md', import.meta.url), 'utf8');
  for (const { title: [fa, en] } of games) {
    assert.ok(guide.includes('| ' + en + ' | ' + fa + ' |'), en);
  }
});

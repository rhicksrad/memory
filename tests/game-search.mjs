// Real, local game picker in a clean phone profile. Favorites and in-progress
// saves are created through play, so filters see the same data as the player.
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { games, shelves } from '../js/game-list.js';
import { serve } from '../tools/serve.mjs';

process.env.MEMORY_HOST = '127.0.0.1';
const server = await serve(0);
const all = games.map(g => g.id);
const garden = games.filter(g => g.title[1].includes('Garden')).map(g => g.id);
const shelf = name => shelves.find(s => s.id === name).items;
try {
  for (const engine of process.env.WEBKIT === '1' ? [chromium, webkit] : [chromium]) {
    const browser = await engine.launch({ executablePath: engine === chromium ? process.env.CHROMIUM_PATH : undefined });
    try {
      const page = await browser.newPage({
        viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true,
        reducedMotion: 'reduce', serviceWorkers: 'block',
      });
      const errors = [];
      page.setDefaultTimeout(4500);
      page.on('pageerror', e => errors.push(e.message));
      await page.addInitScript(() => localStorage.setItem('story-v1-garden',
        JSON.stringify({ music: false, effects: false, sound: false, lang: 1 })));
      await page.goto('http://127.0.0.1:' + server.address().port + '/');
      const input = page.locator('input.game-search-input[type=search]');
      const clear = page.locator('.game-search-clear');
      const count = page.locator('.game-search-count');
      const reset = page.locator('.game-search-reset');
      const category = page.locator('.shelves');
      const tiles = page.locator('.tile:visible');
      const ids = async () => tiles.evaluateAll(els => els.map(el => el.dataset.game).sort());
      const results = async expected => {
        await page.waitForFunction(n => [...document.querySelectorAll('.tile')].filter(el => el.getClientRects().length).length === n,
          expected.length);
        assert.deepEqual(await ids(), [...expected].sort(), 'Search for ' + await input.inputValue());
      };
      const search = async (query, expected) => {
        await input.fill(query);
        await results(expected);
      };
      const fit = async () => {
        const overflow = await page.evaluate(() => {
          const nodes = document.querySelectorAll('.game-search-input,.game-search-clear,.game-search-reset,.shelves');
          const out = [...nodes].filter(el => {
            const r = el.getBoundingClientRect();
            return r.width && (r.left < -1 || r.right > innerWidth + 1);
          }).map(el => el.className);
          if (document.documentElement.scrollWidth > innerWidth + 1) out.push('page');
          return out;
        });
        assert.deepEqual(overflow, []);
      };
      const home = async query => {
        await page.tap('header .home');
        assert.equal(await input.inputValue(), query);
      };
      await input.waitFor();
      assert.equal(await page.getByRole('searchbox', { name: /\S/ }).count(), 1);
      await results(all);
      await fit();

      // The search stays reachable after browsing to the end of the gallery.
      await tiles.last().scrollIntoViewIfNeeded();
      await input.tap();
      await page.keyboard.type('sHiRaZ');
      await results(['shiraz']);
      assert(await input.evaluate(el => document.activeElement === el));
      assert.equal(await count.getAttribute('role'), 'status');
      assert.equal(await count.textContent(), '1 game');
      const r = await tiles.first().boundingBox();
      const bar = await input.boundingBox();
      assert(r.y >= bar.y + bar.height - 1 && r.y < 568, 'First result hidden behind the sticky search');
      await fit();
      await page.keyboard.press('Enter');
      await page.waitForSelector('.shz-grid');
      await page.tap('.favorite');
      await page.tap('.shz-hint');
      await home('sHiRaZ');
      await results(['shiraz']);
      assert.equal(await tiles.locator('.starred').count(), 1);
      assert.equal(await tiles.locator('.resume').count(), 1);
      assert(!(await page.locator('.game-return').isVisible()));

      await clear.tap();
      assert.equal(await input.inputValue(), '');
      await results(all);
      assert(await page.locator('.game-return').isVisible());
      assert.equal(await count.textContent(), '');
      await search('   MiNi    SUDOK   ', ['sudoku']);
      await input.press('Escape');
      assert.equal(await input.inputValue(), '');
      await results(all);
      await search('Dots   &   Boxes!', ['boxes']);
      await search('Match ۳', ['shiraz']);
      await search('connect ٤', ['four']);
      await search('Chess', ['royal', 'chess']);
      assert.equal(await tiles.first().getAttribute('data-game'), 'royal', 'Exact matches precede partial matches');
      await search('Arcade', shelf('arcade'));
      await search('كاشي ها', ['slide']);
      await search('باغ شيراز', ['shiraz']);
      await page.tap('header .language');
      assert.equal(await page.locator('html').getAttribute('dir'), 'rtl');
      assert.equal(await input.inputValue(), 'باغ شيراز');
      await results(['shiraz']);
      assert.equal(await tiles.locator('.tile-label').textContent(), 'باغ شیراز');
      await search('GardEN', garden);
      assert((await count.textContent()).includes(garden.length.toLocaleString('fa')));
      await fit();
      await search('تصوير پنهان', ['nonogram']);
      await tiles.first().tap();
      await page.tap('.favorite');
      await page.locator('.logic-cell').first().tap();
      await home('تصوير پنهان');
      await page.tap('header .language');
      await page.setViewportSize({ width: 390, height: 844 });

      for (const id of ['stars', 'active']) {
        await category.selectOption(id);
        await results(['nonogram']);
        await search('garden', ['shiraz']);
        await clear.tap();
        await results(['shiraz', 'nonogram']);
        assert.equal(await category.inputValue(), id);
        await search('تصوير پنهان', ['nonogram']);
      }
      await category.selectOption('all');
      await search('solitaire', ['solitaire', 'pegs']);
      await input.press('Enter');
      await results(['solitaire', 'pegs']);
      assert(await tiles.first().evaluate(el => document.activeElement === el));
      await category.selectOption('cards');
      await results(['solitaire']);
      await tiles.first().tap();
      await page.waitForSelector('.game-area');
      await home('solitaire');
      assert.equal(await category.inputValue(), 'cards');
      await clear.tap();
      await results(shelf('cards'));
      await search('shiraz', []);
      await reset.waitFor();
      await fit();
      await reset.tap();
      await results(all);
      assert.equal(await category.inputValue(), 'all');
      assert.equal(await input.inputValue(), '');
      await page.setViewportSize({ width: 320, height: 568 });
      await search('no such game ٩٩٩٩٩٩٩٩٩٩٩٩٩٩٩٩٩٩٩٩', []);
      await reset.waitFor();
      assert.equal(await count.textContent(), 'No games found');
      await fit();
      await input.press('Enter');
      assert(await reset.evaluate(el => document.activeElement === el));
      await page.keyboard.press('Enter');
      assert.equal(await input.inputValue(), '');
      await results(all);
      assert.equal(await reset.isVisible(), false);
      assert.deepEqual(errors, []);
      console.log(engine.name(), 'bilingual game search, keyboard, touch, shelves, saves, favorites and reset passed');
    } finally { await browser.close(); }
  }
} finally { server.close(); }

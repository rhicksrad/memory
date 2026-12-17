// Complete rounds of the five hearth games and one full reading in each of the six rooms,
// on a small phone. Run: node tests/hearth.mjs (WEBKIT=1 adds WebKit).
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { serve } from '../tools/serve.mjs';

process.env.MEMORY_HOST = '127.0.0.1';
const server = await serve(0);
// Steps to a finished reading: the room's marked button, pressed this many times.
const readings = { hafez: 1, khayyam: 1, rumi: 1, iching: 7, tarot: 5, avalon: 5 };
const marked = { hafez: '.hfz-first', khayyam: '.khy-first', rumi: '.rum-first', iching: '.ich-first', tarot: '.trt-first', avalon: '.avl-first' };
const stage = { hafez: '.hfz-book-stage', khayyam: '.khy-dial-stage', rumi: '.rum-dial-stage', iching: '.ich-coin-stage', tarot: '.trt-prompt', avalon: '.avl-prompt' };
const art = { hafez: '.hfz-poet-cycle', khayyam: '.khy-portrait-cycle', rumi: '.rum-portrait-cycle', iching: '.ich-hero-art', tarot: '.trt-reader-art', avalon: '.avl-keeper-art' };
try {
  for (const engine of process.env.WEBKIT === '1' ? [chromium, webkit] : [chromium]) {
    const browser = await engine.launch({ executablePath: engine === chromium ? process.env.CHROMIUM_PATH : undefined });
    try {
      const page = await browser.newPage({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      page.on('response', r => { if (r.status() >= 400) errors.push(r.url() + ' ' + r.status()); });
      page.setDefaultTimeout(5000);
      await page.addInitScript(() => localStorage.getItem('story-v1-garden') ||
        localStorage.setItem('story-v1-garden', JSON.stringify({ music: false, effects: false, lang: 1 })));
      const base = 'http://127.0.0.1:' + server.address().port + '/';
      const open = async id => {
        await page.goto(base);
        await page.locator('.tile[data-game=' + id + ']').evaluate(el => el.click());
        await page.waitForSelector('.game-area');
      };
      const wins = id => page.evaluate(id => JSON.parse(localStorage.getItem('arcade-wins-v1-garden-' + id))?.wins || 0, id);
      const fits = async name => {
        const excess = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        assert.ok(excess <= 1, name + ' is ' + excess + 'px too wide');
      };
      const dismiss = async () => {
        const close = page.locator('.game-dialog[open] button').last();
        if (await close.count()) await close.click();
      };
      // Play a hearth game to its first recorded win with the given step.
      const finish = async (id, step, limit) => {
        await open(id);
        await fits(id);
        assert.equal(await page.locator('.game-tools .level').count(), 1, id + ' keeps its level');
        for (let i = 0; i < limit && !(await wins(id)); i++) await step();
        assert.equal(await wins(id), 1, id + ' should finish a round');
        await fits(id + ' after a win');
        await dismiss();
      };
      const first = () => page.locator('.hrt-first').first().click();
      await finish('tahdig', first, 40);
      await finish('proverbs', first, 40);
      await finish('teatable', first, 40);
      await finish('carpet', () => page.getByRole('button', { name: /Weave One Thread/ }).click(), 80);
      await finish('mahjong', async () => {
        if (!(await page.locator('.is-hint').count())) await page.getByRole('button', { name: 'Gentle Hint' }).click();
        await page.locator('.is-hint').first().click();
      }, 120);
      // Tile names stay readable on the smallest phone.
      await open('mahjong');
      const sizes = await page.locator('.hrt-mj-name').evaluateAll(nodes => nodes.map(n => parseFloat(getComputedStyle(n).fontSize)));
      assert.ok(sizes.length && Math.min(...sizes) >= 14, 'tile names at ' + Math.min(...sizes) + 'px');

      for (const [id, steps] of Object.entries(readings)) {
        await open(id);
        await fits(id);
        assert.equal(await page.locator('.game-tools .level, .game-tools .restart').count(), 0, id);
        assert.match(await page.locator('.room-note').innerText(), /does not foretell/, id);
        // The thing to touch starts on the first screen, ahead of the portrait.
        const top = await page.locator(stage[id]).first().evaluate(el => el.getBoundingClientRect().top);
        assert.ok(top < 568, id + ' starts at ' + Math.round(top) + 'px');
        const portrait = await page.locator(art[id]).first().evaluate(el => el.getBoundingClientRect().top);
        assert.ok(portrait > top, id + ' portrait follows the action');
        const before = await page.locator('.game-area').innerText();
        for (let i = 0; i < steps; i++) {
          await page.locator(marked[id]).first().click();
          await page.waitForTimeout(id === 'tarot' || id === 'avalon' ? 250 : 900);
        }
        const reading = await page.locator('.game-area').innerText();
        assert.ok(reading.length > 400 && reading !== before, id + ' should show a reading');
        if (id === 'rumi') assert.match(reading, /Masnavi|Divān-e Shams|Rubāʿī|Ghazal ·/, 'a Rumi reading names its source');
        await fits(id + ' reading');
        // The reading survives leaving and coming back, in Farsi too.
        await page.reload();
        await page.locator('.tile[data-game=' + id + ']').evaluate(el => el.click());
        await page.waitForSelector('.game-area');
        await page.locator('header .language').click();
        assert.equal(await page.locator('html').getAttribute('dir'), 'rtl');
        assert.match(await page.locator('.room-note').innerText(), /پیش‌گویی نمی‌کند/, id);
        await fits(id + ' in Farsi');
        await page.locator('header .language').click();
      }
      assert.deepEqual(errors, []);
      console.log(engine.name(), 'five hearth rounds and six readings passed');
    } finally { await browser.close(); }
  }
} finally { server.close(); }

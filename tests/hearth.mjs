// Complete rounds of the five hearth games and one full reading in each of the six rooms,
// on a small phone. Run: node tests/hearth.mjs (WEBKIT=1 adds WebKit).
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { serve } from '../tools/serve.mjs';

process.env.MEMORY_HOST = '127.0.0.1';
const server = await serve(0);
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
      const finish = async (id, step, limit, top = false) => {
        await open(id);
        if (top) {
          // The fullest stage of the game: more dishes, a three-layer board,
          // a 10 by 8 carpet, turned-round proverbs and two hidden treats.
          await page.locator('.game-tools .level').click();
          await page.locator('.level-picker button').last().click();
          if (await page.locator('.game-dialog[open] .primary').count()) await page.locator('.game-dialog .primary').click();
          await page.locator('.level').getByText('Level 25').waitFor();
        }
        await fits(id);
        assert.equal(await page.locator('.game-tools .level').count(), 1, id + ' keeps its level');
        const before = await wins(id);
        for (let i = 0; i < limit && (await wins(id)) === before; i++) await step();
        assert.equal(await wins(id), before + 1, id + (top ? ' at its top stage' : '') + ' should finish a round');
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
      const weave = () => page.getByRole('button', { name: /Weave One Thread/ }).click();
      const match = async () => {
        if (!(await page.locator('.is-hint').count())) await page.getByRole('button', { name: 'Gentle Hint' }).click();
        await page.locator('.is-hint').first().click();
      };
      await finish('tahdig', first, 80, true);
      await finish('proverbs', first, 80, true);
      await finish('teatable', first, 80, true);
      assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('arcade-v1-garden-teatable') || '{}').level > 1), true);
      // The loom really is eight knots wide: the left half and the right half share each row.
      await open('carpet');
      await page.locator('.game-tools .level').click();
      await page.locator('.level-picker button').last().click();
      if (await page.locator('.game-dialog[open] .primary').count()) await page.locator('.game-dialog .primary').click();
      await page.locator('.level').getByText('Level 25').waitFor();
      const loom = await page.locator('.hrt-loom-grid').evaluate(el => ({
        columns: getComputedStyle(el).gridTemplateColumns.split(' ').length,
        knots: el.querySelectorAll('.hrt-knot').length,
        tops: new Set([...el.querySelectorAll('.hrt-knot')].slice(0, 8).map(k => Math.round(k.getBoundingClientRect().top))).size,
      }));
      assert.deepEqual(loom, { columns: 8, knots: 80, tops: 1 });
      await finish('carpet', weave, 120, true);
      await finish('mahjong', match, 200, true);
      await open('mahjong');
      const board = await page.locator('.hrt-mj-board').evaluate(el => {
        const tiles = [...el.querySelectorAll('.hrt-mj-tile')].map(t => t.getBoundingClientRect());
        return { ratio: el.clientWidth / el.clientHeight, tiles: tiles.length, tall: Math.min(...tiles.map(r => r.height)) };
      });
      // 48 tiles in a 10 by 12 field, each tall enough to show its picture and name.
      assert.equal(board.tiles, 48);
      assert.ok(board.ratio < 0.9 && board.tall >= 48, JSON.stringify(board));
      // Tile names stay readable on the smallest phone.
      await open('mahjong');
      const sizes = await page.locator('.hrt-mj-name').evaluateAll(nodes => nodes.map(n => parseFloat(getComputedStyle(n).fontSize)));
      // 14px on the roomy boards, never under 11.5px on the 48-tile board.
      assert.ok(sizes.length && Math.min(...sizes) >= 11.5, 'tile names at ' + Math.min(...sizes) + 'px');

      // Hafez: the poem, then its interpretation on the next spread.
      await open('hafez');
      await fits('hafez');
      assert.match(await page.locator('.room-note').innerText(), /does not foretell/, 'hafez');
      const hafezTop = await page.locator('.hfz-book-stage').first().evaluate(el => el.getBoundingClientRect().top);
      assert.ok(hafezTop < 568, 'hafez starts at ' + Math.round(hafezTop) + 'px');
      let spreads = '';
      for (let i = 0; i < 2; i++) {
        await page.locator('.hfz-first').first().click();
        await page.waitForTimeout(900);
        if (i < 1) spreads += await page.locator('.game-area').innerText();
      }
      assert.ok((spreads + await page.locator('.game-area').innerText()).length > 400, 'hafez should show a reading');

      // The other five rooms are set as the Hafez book: one painted scene with
      // the thing to touch in it, then the verse and the reading as spreads.
      for (const id of ['khayyam', 'rumi', 'iching', 'tarot', 'avalon']) {
        await open(id);
        await fits(id);
        assert.equal(await page.locator('.game-tools .level, .game-tools .restart').count(), 0, id);
        assert.match(await page.locator('.room-note').innerText(), /does not foretell/, id);
        const cards = id === 'tarot' || id === 'avalon';
        if (cards) await page.locator('.tfx-portal').click();
        // The painting fills the screen and the thing to touch lies on it.
        const touch = await page.locator('.fg-op-touch').evaluate(el => el.getBoundingClientRect());
        assert.ok(touch.width > 10 && touch.height > 10 && touch.top < 568 && touch.left < 320, id + ' has a touch point on screen');
        await page.locator('.fg-op-touch').click();
        if (cards) {
          // The reader asks how many cards; three, then the reader lays and turns them.
          await page.locator('.tfx-answer').nth(2).click();
          for (let i = 0; i < 12 && !(await page.locator('.fg-sp-next').count()); i++) {
            await page.waitForTimeout(900);
            if (await page.locator('.fg-sp-next').count()) break;
            // "Or touch me, and I will choose": the reader lays and turns them.
            await page.locator('.oh-reader').evaluate(el => el.click()).catch(() => {});
          }
        }
        await page.locator('.fg-sp-next').waitFor({ timeout: 15000 });
        const verse = await page.locator('.game-area').innerText();
        await page.locator('.fg-sp-next').click();
        await page.locator('.fg-sp-reading').waitFor();
        await page.waitForTimeout(600);
        const reading = verse + await page.locator('.game-area').innerText();
        assert.ok(reading.length > 400, id + ' should show a reading');
        if (id === 'rumi') assert.match(reading, /Masnavi|Divān-e Shams|Rubāʿī|Ghazal ·/, 'a Rumi reading names its source');
        await fits(id + ' reading');
        // The page's language switch is in the room's menu.
        const language = async label => {
          if (!(await page.locator('.fg-menu').count())) await page.locator('.fg-op-menu, .fg-sp-stage [aria-label=Menu], .fg-sp-stage [aria-label=منو]').first().click();
          await page.locator('.fg-menu .fg-menu-row').getByText(label, { exact: true }).click();
        };
        await page.reload();
        await page.locator('.tile[data-game=' + id + ']').evaluate(el => el.click());
        await page.waitForSelector('.game-area');
        await language('فارسی');
        assert.equal(await page.locator('html').getAttribute('dir'), 'rtl');
        assert.match(await page.locator('.room-note').innerText(), /پیش‌گویی نمی‌کند/, id);
        await fits(id + ' in Farsi');
        await language('English');
      }
      assert.deepEqual(errors, []);
      console.log(engine.name(), 'five hearth rounds and six readings passed');
    } finally { await browser.close(); }
  }
} finally { server.close(); }

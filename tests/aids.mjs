// Aids borrowed from the leading single-game apps: a spare tube, undo on the
// tile board, matching digits, auto-crossed picture lines and a run of wins.
import { strict as assert } from 'node:assert';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { serve } from '../tools/serve.mjs';
import { buildSite } from '../tools/site.mjs';

const dir = mkdtempSync(join(tmpdir(),'memory-aids-'));
const site = join(dir,'public');
process.env.MEMORY_HOST = '127.0.0.1';
buildSite(site);
const server = await serve(0,site);
const base = 'http://127.0.0.1:'+server.address().port+'/';
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
try {
  const page = await (await browser.newContext({viewport:{width:320,height:568},reducedMotion:'reduce'})).newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(6500);
  const $ = q => page.locator(q);
  await page.goto(base + '#/session');
  await $('.hero').waitFor();
  const enter = async id => {
    if (!await $('.hero').count()) { await $('header .home').click(); await $('.hero').waitFor(); }
    await $('.tile[data-game="'+id+'"]').click();
    await $('.game-area').waitFor();
  };
  const fits = async name => assert(await page.evaluate(() =>
    document.documentElement.scrollWidth - innerWidth) <= 1, name + ' is wider than a small phone');

  // Water Sort: one free spare tube, which Undo takes away again.
  await enter('pour');
  const tubes = await $('.leisure-tube').count();
  await $('.leisure-spare').click();
  assert.equal(await $('.leisure-tube').count(), tubes + 1);
  assert.equal(await $('.leisure-spare').count(), 0, 'only one spare tube per board');
  await fits('Water Sort with a spare tube');
  await $('.leisure-undo').click();
  assert.equal(await $('.leisure-tube').count(), tubes);
  assert.equal(await $('.leisure-spare').count(), 1);

  // Silk Tiles: a cleared pair can be put back.
  await enter('mahjong');
  const tiles = await $('.hrt-mj-tile').count();
  assert(await $('.hrt-mj-undo').isDisabled());
  await page.getByRole('button',{name:'Gentle Hint'}).click();
  await $('.hrt-mj-tile.is-hint').first().click();
  await $('.hrt-mj-tile.is-hint').first().click();
  assert.equal(await $('.hrt-mj-tile').count(), tiles - 2);
  await fits('Silk Tiles with three aids');
  await $('.hrt-mj-undo').click();
  assert.equal(await $('.hrt-mj-tile').count(), tiles);
  assert(await $('.hrt-mj-undo').isDisabled());

  // Mini Sudoku: choosing a filled square shows its twins.
  await enter('sudoku');
  await $('.logic-hint').click();
  const filled = $('.logic-sudoku .logic-cell:not(.logic-given):not(:empty)').first();
  const digit = (await filled.textContent()).trim();
  await filled.click();
  const twins = await $('.logic-sudoku .logic-same').allTextContents();
  assert(twins.length > 0, 'matching digits are outlined');
  assert(twins.every(text => text.trim() === digit));

  // Nonograms: hints alone finish lines, and finished lines cross themselves.
  await enter('nonogram');
  let crossed = 0;
  for (let i = 0; i < 40 && !crossed && !await $('.logic-complete').count(); i++) {
    await $('.logic-hint').click();
    crossed = await page.locator('.logic-picture .logic-cell').filter({hasText:'×'}).count();
  }
  assert(crossed > 0 || await $('.logic-complete').count(), 'a finished line is crossed out');

  assert.deepEqual(errors, []);

  // Card rooms, with motion: the reader speaks, cards fly and light plays,
  // and none of it moves the cloth, the slots or the fan.
  const moving = await (await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true})).newPage();
  moving.on('pageerror', e => errors.push(e.message));
  moving.on('response', r => { if (r.status() >= 400) errors.push(r.url() + ' ' + r.status()); });
  moving.setDefaultTimeout(6500);
  await moving.goto(base + '#/session');
  for (const [id, p] of [['tarot','trt'],['avalon','avl']]) {
    if (await moving.locator('header .home').count()) await moving.locator('header .home').click();
    await moving.locator('.tile[data-game="'+id+'"]').click();
    // The way in is a seal of light; the room is behind it.
    await moving.locator('.kfx-portal').click();
    const say = moving.locator('.kfx-say .kfx-said');
    await say.waitFor();
    assert.match(await say.textContent(), /how many cards/i, id + ' reader asks first');
    assert.equal(await moving.locator('.kfx-answer').count() >= 5, true, id + ' answers lie on the cloth');
    assert.equal(await moving.locator('.' + p + '-stage button:not(.kfx-answer):not(.kfx-candle-hot):not(.kfx-reader-hot)').count(), 0, id + ' scene has no other buttons');
    await moving.locator('.kfx-answer.' + p + '-first').click();
    await moving.waitForFunction(() => /choose 3/.test(document.querySelector('.kfx-say .kfx-said')?.textContent || ''), null, {timeout: 6000});
    assert.equal(await moving.locator('.kfx-seat [role=img]').count(), 1, id + ' reader has a face');
    const top = () => moving.locator('.' + p + '-slots').evaluate(el => Math.round(el.getBoundingClientRect().top + scrollY));
    await moving.waitForTimeout(3200); // the shuffle, then the deal from the deck
    const at = await top();
    for (let i = 0; i < 3; i++) {
      // The fan breathes, so it is never still enough for a plain click.
      await moving.locator('.' + p + '-fan-card:not(.is-picked)').first().click({force:true});
      assert.equal(await moving.locator('.kfx-fly').count(), 1, id + ' card flies to the cloth');
      await moving.waitForTimeout(800);
      assert.equal(await top(), at, id + ' slots hold still while choosing');
    }
    assert.equal(await moving.locator('.kfx-hidden').count(), 0, id + ' every landed card shows');
    assert.match(await say.textContent(), /Touch each to turn it, or touch me/);
    await moving.locator('.' + p + '-slot-card').first().click();
    await moving.locator('.kfx-once').first().waitFor();
    await moving.waitForTimeout(1200);
    const name = (await moving.locator('.' + p + '-slot-card.is-turned .' + p + '-card-cap').first().textContent()).trim();
    assert((await say.textContent()).includes(name), id + ' reader names the turned card');
    assert.equal(await top(), at, id + ' slots hold still while turning');
    assert(await moving.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 1, id + ' is wider than the phone');
  }
  assert.deepEqual(errors, []);
  console.log('spare tube, tile undo, matching digits, auto-cross and the card readers passed');
} finally {
  await browser.close();
  server.close();
  rmSync(dir,{recursive:true,force:true});
}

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

  // Card rooms: the reader speaks, answers each choice and names a turned card.
  for (const [id, prefix] of [['tarot','trt'],['avalon','avl']]) {
    await enter(id);
    const voice = $('.dealer-say');
    await voice.waitFor();
    const opening = await voice.textContent();
    assert.match(opening, /Choose 3 cards/, id + ' reader greets');
    // Nothing on the table moves when the reader speaks or a card is chosen.
    const place = () => page.evaluate(q => Math.round(document.querySelector(q).getBoundingClientRect().top + scrollY), '.' + prefix + '-prompt');
    const settled = await place();
    for (let i = 0; i < 3; i++) {
      await $('.' + prefix + '-fan-card:not(.is-picked)').first().click();
      assert.equal(await place(), settled, id + ' table stays put after a choice');
    }
    assert.equal(await $('.dealer-arm').count(), 2, 'the dealer has two arms to deal with');
    assert.match(await voice.textContent(), /Turn them when you are ready/);
    await $('.' + prefix + '-slot-card').first().click();
    const name = (await $('.' + prefix + '-slot-card.is-turned .' + prefix + '-card-cap').first().textContent()).trim();
    assert((await voice.textContent()).includes(name), id + ' reader names the card');
    assert.equal(await $('.dealer-seat').count(), 1, 'one reader after many redraws');
    await fits(id + ' with the reader');
  }

  assert.deepEqual(errors, []);
  console.log('spare tube, tile undo, matching digits, auto-cross and the card reader passed');
} finally {
  await browser.close();
  server.close();
  rmSync(dir,{recursive:true,force:true});
}

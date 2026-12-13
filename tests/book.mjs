import { hiddenWord } from '../js/puzzles.js';
import { crossword } from '../js/en-cross.js';
import { wordSearch, linkPuzzle } from '../js/en-groups.js';
import { cipher, covered, ladder, wordBoard } from '../js/classics.js';
import { chromium, webkit } from 'playwright';
import { serve } from '../tools/serve.mjs';
import { buildSite } from '../tools/site.mjs';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const temp = mkdtempSync(join(tmpdir(), 'memory-site-'));
const site = join(temp, 'public');
buildSite(site);
const server = await serve(0, site);
const browser = process.env.WEBKIT
  ? await webkit.launch({ executablePath: webkit.executablePath() })
  : await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const context = await browser.newContext({
  viewport: { width: 375, height: 640 },
  reducedMotion: 'reduce',
});
const p = await context.newPage();
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
p.setDefaultTimeout(5000);
const base = 'http://localhost:' + server.address().port + '/';
const edition = process.env.BOOK;
const click = (name) => p.getByText(name, { exact: true }).first().click();
// Playwright scrolls automatically before clicking. Check the initial layout first.
async function checkControls() {
  const hidden = await p.evaluate(async () => {
    await document.fonts.ready;
    const background = getComputedStyle(document.body, '::before').backgroundImage;
    const reading = document.querySelector('#app:is(.dictionary, .reading, .collection, .welcome)');
    if (reading && !document.documentElement.classList.contains('contrast')) {
      if (!background.includes('radial-gradient')) throw new Error('Missing reading background');
    } else if (!/art\/(scenes|bg)\/(?!tiles)/.test(background)) throw new Error('Missing painted setting');
    const buttons = document.querySelectorAll(
      '.playing .primary, .play-actions button, .board button, .shelves button, .recent-grid button, .missing-choices button, .phrase-pair button, .say-word, .say-example, .save-word, .kept-word, .hunt-cell, .cross-cell, .cross-bank button, .letter-bank button, .link-word, .board-size, .place, .shelf-tab, .porcelain',
    );
    return [...buttons]
      .filter((button) => {
        const { left, right, top, bottom } = button.getBoundingClientRect();
        const center = document.elementFromPoint((left + right) / 2, (top + bottom) / 2);
        return (
          top < 0 || bottom > innerHeight || left < 0 || right > innerWidth || !button.contains(center)
        );
      })
      .map((button) => button.innerText || button.className);
  });
  assert.deepEqual(hidden, [], 'Controls must be reachable before any scrolling');
}
const primary = async () => {
  await checkControls();
  await p.locator('.primary').click();
};
const check = async () => {
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  if (!(await p.evaluate(() => !!window.axe)))
    await p.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
  const issues = await p.evaluate(async () =>
    (await axe.run(document)).violations
      .filter((x) => ['critical', 'serious'].includes(x.impact))
      .map((x) => x.id + ' ' + x.nodes[0].target),
  );
  errors.push(...issues);
};
try {
  await p.goto(edition ? pathToFileURL(edition).href : base);
  const locationOfPairs = () =>
    p.locator('.pair-link').evaluate((b) => b.getBoundingClientRect().x > innerWidth * 0.45);
  const side = await locationOfPairs();
  if (!edition) {
    assert.equal(await p.locator('html').getAttribute('lang'), 'en');
    for (const [width, height] of [[320,568], [844,390], [1440,900]]) {
      await p.setViewportSize({width,height});
      assert(await p.evaluate(() => [...document.querySelectorAll('.shortcuts button, .hero .primary')].every(b => {
        const r = b.getBoundingClientRect();
        return r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth;
      })), 'Home actions should fit at ' + width + ' by ' + height);
    }
    await p.setViewportSize({width:375,height:640});
    await p.locator('header [lang=fa].plain').click();
    assert.equal(await p.locator('html').getAttribute('lang'), 'fa');
  }
  if ((await p.locator('html').getAttribute('lang')) === 'fa') await click('English');
  assert.equal(await locationOfPairs(), side);
  await check();
  await click('Find a word');
  await checkControls();
  assert.equal(await p.locator('.picture-index .card').count(), 16);
  await check();
  assert.equal(await p.locator('.picture-label:visible').count(), 16);
  assert(
    await p.locator('.picture-index .tile').evaluateAll((tiles) => tiles.every((t) => t.offsetWidth >= 28)),
  );
  if (!edition) {
    const tile = p.locator('.picture-index .word-tile').first();
    await tile.locator('.word-flip').click();
    assert.equal(await tile.locator('.picture-label:visible').innerText(), 'گلابی');
    assert.equal(await p.locator('.picture-label:visible[lang=en]').count(), 15);
    await tile.locator('.word-flip').click();
  }
  // The larger picture grid scrolls independently of search and navigation.
  const grid = p.locator('.results');
  await grid.evaluate(el => { el.scrollTop = el.scrollHeight; });
  const bottom = await grid.evaluate(el => el.scrollTop);
  assert(bottom > 0);
  await p.locator('.picture-index .card').last().click();
  await click('All pictures');
  assert.equal(await grid.evaluate(el => el.scrollTop), bottom);
  await grid.evaluate(el => { el.scrollTop = 0; });
  await p.locator('.picture-index .card').first().click();
  const name = p.locator('.say-word .answer [lang=en]');
  const firstName = await name.innerText();
  if (!edition) {
    const flip = p.locator('.say-word + .word-flip');
    await flip.click();
    assert.equal(await name.isVisible(), false);
    assert.equal(await p.locator('.say-word [lang=fa]').innerText(), 'گلابی');
    assert.equal(await p.locator('html').getAttribute('lang'), 'en');
    assert(await p.locator('.say-example .english-line').isVisible());
    await flip.click();
    assert.equal(await name.innerText(), firstName);
  }
  await click('Next word');
  await checkControls();
  assert.notEqual(await name.innerText(), firstName);
  await p.locator('.previous-word').click();
  assert.equal(await name.innerText(), firstName);
  await checkControls();
  await check();
  await click('All pictures');
  await click('Recent words');
  await checkControls();
  assert.equal(await p.locator('.recent-grid button:not(.word-flip)').count(), 3);
  await p.locator('.recent-grid button').first().click();
  await p.locator('.play-actions').getByText('Recent words').click();
  await click('Find a word');
  const search = p.getByRole('searchbox');
  await search.fill('كفش');
  await p.locator('.result').first().waitFor();
  await search.fill('sTeTh');
  await p.locator('.result').first().click();
  await p.getByText('Stethoscope', { exact: true }).waitFor();
  await click('Results');
  assert.equal(await search.inputValue(), 'sTeTh');
  await search.fill('a');
  const results = p.locator('.results');
  const offset = await results.evaluate((el) => {
    el.scrollTop = 180;
    return el.scrollTop;
  });
  assert(offset > 0);
  await p.locator('.result').nth(4).click();
  await click('Results');
  assert.equal(await results.evaluate((el) => el.scrollTop), offset);
  await search.fill('');
  await click('Browse by topic');
  await checkControls();
  await check();
  assert.equal(await p.locator('.topic').count(), 8);
  await click('Out and about');
  await checkControls();
  await click('At the clinic');
  await checkControls();
  await p.locator('.card').first().click();
  await p.getByText('Stethoscope', { exact: true }).waitFor();
  await click('All pictures');
  await click('Back');
  await click('Topics');
  await click('Find a word');
  await click('Home');
  await p.locator('header .icon').click();
  await click('10 min');
  await click('Home');
  await primary();
  await check();
  const sizes = await p
    .locator('.preview .tile')
    .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().width));
  assert.equal(sizes.length, 3);
  assert(sizes.every((w) => w >= 60));
  const positions = () =>
    p.locator('.preview > *').evaluateAll((rows) =>
      rows.map((row) => {
        const { x, y, width, height } = row.getBoundingClientRect();
        return [x, y, width, height].map(Math.round);
      }),
    );
  const before = await positions();
  await p.locator('.preview button').first().click();
  await primary();
  await p.reload();
  await click('Continue playing');
  await checkControls();
  assert.deepEqual(await positions(), before);
  const choices = await p
    .locator('.missing-choices .tile')
    .evaluateAll((tiles) => tiles.map((tile) => tile.getBoundingClientRect().width));
  assert.equal(choices.length, 4);
  assert(choices.every((w) => w >= 60));
  const original = await p.locator('.tray').innerHTML();
  await click('Home');
  await p.locator('.pair-link').click();
  await p.locator('.pairs').waitFor();
  await p.reload();
  await click('Continue playing');
  assert.equal(await p.locator('.tray').innerHTML(), original);
  await click('Home');
  await click('All games');
  await p.locator('[data-place="2"]').click();
  await click('Farsi hint');
  await click('Home');
  await p.reload();
  await p.locator('.more').click();
  await p.locator('.today-link').click();
  assert.equal(await p.locator('.tray').innerHTML(), original);
  await click('Home');
  await click('All games');
  await p.locator('[data-place="2"] .bookmark').waitFor();
  await p.locator('[data-place="2"]').click();
  await p.getByText('First sound', { exact: true }).waitFor();
  await click('Home');
  await p.locator('.more').click();
  await p.locator('.today-link').click();
  await click('Look again');
  assert.equal(await p.locator('.tray .tile').count(), 3);
  await primary();
  assert.equal(await p.locator('.tray').innerHTML(), original);
  await click('Show me');
  await p.getByText('Here it is', { exact: true }).waitFor();
  await click('Look again');
  assert.equal(await p.locator('.tray').innerHTML(), original);
  await click('Show me');
  await primary();
  await click('Farsi hint');
  assert.equal(await p.locator('.sentence-clue .blank').count(), 1);
  await click('First sound');
  await primary();
  await check();
  await p.reload();
  await click('Continue playing');
  await p.setViewportSize({ width: 320, height: 568 });
  await checkControls();
  // A personal practice pass is separate from the daily game and its score.
  const savedWord = await name.innerText();
  const save = p.locator('.save-word');
  await save.click();
  assert.equal(await save.getAttribute('aria-pressed'), 'true');
  const progress = () =>
    p.evaluate(() =>
      localStorage.getItem(Object.keys(localStorage).find((k) => k.startsWith('story-v1-'))),
    );
  const paused = await progress();
  await p.reload();
  await p.locator('.hero').waitFor();
  assert.equal(await p.locator('.shortcuts button').count(), 4);
  await p.locator('.word-link').click();
  await p.locator('.saved-link').click();
  await checkControls();
  await check();
  assert.equal(await p.locator('.kept-word').count(), 1);
  await click('Practise');
  assert.equal(await name.count(), 0);
  await checkControls();
  await click('Show the word');
  assert.equal(await name.innerText(), savedWord);
  await save.click();
  assert.equal(await save.getAttribute('aria-pressed'), 'false');
  await primary();
  await p.locator('.picture-index').waitFor();
  assert.equal(await p.locator('.saved-link').count(), 0);
  assert.equal(await progress(), paused);
  await click('Home');
  await click('Continue playing');
  await click('Next');
  await p.setViewportSize({ width: 375, height: 640 });
  await p.locator('.phrase-pair').waitFor();
  await checkControls();
  await check();
  const options = p.locator('.phrase-pair .card');
  const labels = await options.allTextContents();
  const optionFlip = p.locator('.phrase-pair .word-flip').first();
  await optionFlip.click();
  assert(await options.first().locator('[lang=fa]').isVisible());
  await optionFlip.click();
  assert.equal(labels.length, 4);
  const widths = await options
    .locator('.tile')
    .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().width));
  assert(widths.every((w) => w > 70));
  assert.equal(await p.locator('.sentence-clue .blank').count(), 1);
  await click('Show me');
  await p.locator('.say-example + .word-flip').click();
  assert(await p.locator('.say-example [lang="fa"]').isVisible());
  await p.locator('.say-example + .word-flip').click();
  assert.equal(await p.locator('.english-line strong').innerText(), 'grapes');
  await click('Look again');
  assert.deepEqual(await options.allTextContents(), labels);
  await click('Grapes');
  await p.locator('.say-word').click();
  await p.locator('.say-example').click();
  await primary();
  let finished = false;
  for (let i = 0; i < 80; i++) {
    await checkControls();
    const t = await p.locator('main').innerText();
    if (t.includes('Back home')) {
      await check();
      await primary();
      finished = true;
      break;
    }
    if (t.includes('Find the matching pairs')) {
      await click('Reveal all cards');
      assert.equal(await p.locator('.pairs .tile').count(), 12);
      await checkControls();
      await click('Keep playing');
      assert.equal(await p.locator('.pairs .motif').count(), 12);
      const deck = await p.evaluate(
        () =>
          JSON.parse(
            localStorage.getItem(Object.keys(localStorage).find((k) => k.startsWith('story-v1-'))),
          ).trip.tasks.find((t) => t.deck && t.found.length < t.deck.length / 2).deck,
      );
      for (const id of new Set(deck)) {
        await p.locator('.card').nth(deck.indexOf(id)).click();
        await p.locator('.card').nth(deck.lastIndexOf(id)).click();
      }
    } else if (t.includes('Play the tune') && !t.includes('Next')) {
      await primary();
      await click('Rises');
    } else if (await p.locator('.primary').count()) await primary();
    else await p.locator('.card').first().click();
  }
  assert(finished);
  // Each puzzle should work on its own without replacing the daily bookmark.
  const switchTo = (lang) => p.locator('header .plain[lang=' + lang + ']').click();
  const checkScript = async (selector, lang, count = 1) => {
    const english = lang === 'en';
    const script = english ? '[lang=en][dir=ltr]' : '[lang=fa][dir=rtl]';
    const samples = await p.locator(selector + script + ':visible').allInnerTexts();
    assert.equal(samples.length, count, selector + ' in ' + lang);
    for (const sample of samples) {
      assert.match(sample, english ? /[a-z0-9]/i : /\p{Script=Arabic}/u);
      assert.doesNotMatch(sample, english ? /\p{Script=Arabic}/u : /[a-z0-9]/i);
    }
  };
  const visit = async (id) => {
    await p.locator('.more').click();
    await p
      .locator('[data-shelf="' + (['cross', 'hunt', 'hidden', 'links'].includes(id) ? 1 : 2) + '"]')
      .click();
    await checkControls();
    if (id === 'cross' || id === 'rack') {
      const covers = '.puzzle-cover .mini';
      const count = id === 'cross' ? 4 : 6;
      const paintings = await p.locator('.puzzle-cover .cover-art:visible').evaluateAll((tiles) =>
        Promise.all(
          tiles.map(async (tile) => {
            const { backgroundImage, backgroundPosition } = getComputedStyle(tile);
            const image = new Image();
            image.src = backgroundImage.match(/^url\(["']?(.+?)["']?\)$/)[1];
            await image.decode();
            return image.src + '#' + backgroundPosition;
          }),
        ),
      );
      assert.equal(new Set(paintings).size, count, 'Each game needs its own picture');
      await checkScript(covers, 'en', count);
      await switchTo('fa');
      await checkScript(covers, 'fa', count);
      await checkControls();
      await switchTo('en');
      await checkScript(covers, 'en', count);
    }
    await p.locator('[data-puzzle="' + id + '"]').click();
    await checkControls();
  };
  const pick = (sel, c) => p.locator(sel).getByText(c, { exact: true }).first().click();
  for (const mode of [
    'cross',
    'hunt',
    'hidden',
    'links',
    'rack',
    'trail',
    'duet',
    'covered',
    'ladder',
    'cipher',
  ]) {
    await p.setViewportSize({ width: 320, height: 568 });
    await visit(mode);
    const board = ':is(.cross-bank, .hunt-grid, .letter-bank, .word-bank, .keys)';
    await checkScript(board, 'en');
    assert.equal(await p.locator('header .progress-label').innerText(), 'Round 1');
    await switchTo('fa');
    await checkScript(board, 'fa');
    assert.equal(await p.locator('header .progress-label').innerText(), 'دور ۱');
    await checkControls();
    await switchTo('en');
    await check();
    await p.setViewportSize({ width: 667, height: 320 });
    await checkControls();
    await p.setViewportSize({ width: 375, height: 640 });
    if (mode === 'cross') {
      const entries = crossword(0);
      const wrong = entries[0].bank.find((c) => !entries[0].word.includes(c));
      for (const c of entries[0].word) await pick('.cross-bank', wrong);
      await primary();
      assert(await p.locator('.primary').isDisabled());
      await click('Show letter');
      assert.equal(await p.locator('.cross-cell.filled').innerText(), entries[0].word[0]);
      const known = new Set([entries[0].cells[0]]);
      for (const entry of entries) {
        for (const [j, i] of entry.cells.entries())
          if (!known.has(i)) {
            await pick('.cross-bank', entry.word[j]);
            known.add(i);
          }
        await primary();
      }
    } else if (mode === 'hunt') {
      for (const [i, line] of wordSearch(0).lines.entries()) {
        const cells = p.locator('.hunt-cell');
        if (i === 1) {
          await click('Hint');
          assert.equal(await p.locator('.targets .seeking').innerText(), line.word);
          await click('Show word');
          assert.equal(await p.locator('.targets .found').count(), 2);
          continue;
        }
        await cells.nth(line.path[0]).click();
        if (!i) {
          await p.reload();
          await p.locator('.pair-link').click();
          await p.locator('header .home').click();
          await visit('links');
          const tile = p.locator('.link-word').first();
          await tile.click();
          await tile.click();
          await p.locator('header .home').click();
          assert.equal(await p.locator('.hero .heading [lang=en]').innerText(), 'Word search');
          await primary();
          assert.equal(await cells.nth(line.path[0]).getAttribute('aria-pressed'), 'true');
        }
        await cells.nth(line.path.at(-1)).click();
      }
    } else if (mode === 'hidden') {
      const { answer } = hiddenWord(0, true);
      assert.equal(answer, 'DOLPHIN');
      await pick('.letter-bank', answer[0]);
      await switchTo('fa');
      assert.equal(await p.locator('.spelling[lang=fa][dir=rtl] .letter-cell').count(), 5);
      await pick('.letter-bank', 'د');
      await switchTo('en');
      assert.equal(await p.locator('.spelling[lang=en][dir=ltr] .letter-cell').count(), 7);
      await click('Hint');
      assert.equal(await p.locator('.letter-cell').first().innerText(), 'D');
      for (const c of answer.slice(1)) await pick('.letter-bank', c);
      await primary();
      await p.locator('.say-word').waitFor();
    } else if (mode === 'links') {
      const groups = linkPuzzle(0).groups;
      for (const word of [...groups[0].words.slice(0, 3), groups[1].words[0]]) await pick('.word-bank', word);
      await primary();
      assert(await p.locator('.primary').isDisabled());
      await click('Hint');
      assert.equal(await p.locator('.link-word[aria-pressed=true]').count(), 3);
      await click('Show word');
      await primary();
      for (const { words } of groups.slice(1)) {
        for (const word of words) await pick('.word-bank', word);
        await primary();
      }
    } else if (mode === 'covered') {
      for (const c of new Set(covered(0, true).word)) await pick('.keys', c);
    } else if (mode === 'cipher') {
      for (const c of cipher(0, true).letters) await pick('.keys', c);
      await primary();
    } else if (mode === 'ladder') {
      const g = { round: 0, steps: [] };
      for (let j = 0; j < 4; j++) {
        const next = ladder(g, true).tip;
        await pick('.keys', next);
        g.steps.push(next);
      }
    } else {
      for (const { path } of wordBoard(mode, 0, true).solutions.slice(0, mode === 'duet' ? 6 : 5)) {
        for (const i of path) await p.locator('.keys button').nth(i).click();
        await primary();
      }
      if (mode !== 'duet') await click('Finish');
    }
    await checkControls();
    await p.getByText(mode === 'hidden' ? 'Next word' : 'Next round', { exact: true }).waitFor();
    await primary();
    assert.equal(await p.locator('header .progress-label').innerText(), 'Round 2');
    await checkScript(board, 'en');
    await p.locator('header .home').click();
    if (mode === 'hidden') {
      // Solving the English word should leave the Farsi bookmark intact.
      await switchTo('fa');
      assert.equal(await p.locator('.hero .heading [lang=fa]').innerText(), 'واژهٔ پنهان');
      await primary();
      assert.equal(await p.locator('.letter-cell').first().innerText(), 'د');
      await p.locator('header .home').click();
      await switchTo('en');
    }
  }
  await p.locator('.pair-link').click();
  assert.equal(await p.locator('.pairs .card').count(), 12);
  for (const size of [8, 16]) {
    await click(String(size));
    assert.equal(await p.locator('.pairs .card').count(), size);
    await p.setViewportSize({ width: 667, height: 320 });
    await checkControls();
    await p.setViewportSize({ width: 320, height: 568 });
    await checkControls();
  }
  const shoeDeck = await p.evaluate(
    () =>
      JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.startsWith('story-v1-'))))
        .trip.tasks[0].deck,
  );
  for (const id of new Set(shoeDeck)) {
    await p.locator('.pairs .card').nth(shoeDeck.indexOf(id)).click();
    await p.locator('.pairs .card').nth(shoeDeck.lastIndexOf(id)).click();
  }
  await click('Play again');
  assert.equal(await p.locator('.pairs .motif').count(), 16);
  await p.locator('header .home').click();

  await p.setViewportSize({ width: 320, height: 680 });
  await p.locator('header .icon').click();
  await click('Larger text');
  assert.equal(await p.locator('[data-preference=large]').getAttribute('aria-pressed'), 'true');
  assert(await p.locator('[data-preference=large]').evaluate(b => b === document.activeElement));
  await click('High contrast');
  await check();
  await click('Home');
  await check();
  await click('All games');
  await p.locator('[data-place="2"]').click();
  await checkControls();
  await check();
  if (edition) {
    await p.goto(base + '#family');
    await p
      .locator('input[type=file]')
      .setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
    await p.getByText('The book could not be opened.', { exact: false }).waitFor();
    await p.locator('input[type=file]').last().setInputFiles(edition);
    await p.waitForSelector('.hero span.scene');
    await p.reload();
    await p.waitForSelector('.hero span.scene');
  }
  // A single CDN failure must not strand a new installation.
  let attempts = 0;
  if (!process.env.WEBKIT) {
    await context.route('**/assets/art/scenes/theme-nowruz.webp', route => {
      if (route.request().serviceWorker() && ++attempts === 1)
        return route.fulfill({status:503, body:'Temporary outage'});
      return route.continue();
    });
  }
  await p.evaluate(async () => {
    await navigator.serviceWorker.register('sw.js', { type: 'module' });
    await Promise.race([
      navigator.serviceWorker.ready,
      new Promise((_, reject) => setTimeout(() => reject(Error('Offline install timed out')), 30000)),
    ]);
  });
  if (process.env.WEBKIT) {
    server.close();
    server.closeAllConnections();
  } else {
    assert.equal(attempts, 2);
    await context.unroute('**/assets/art/scenes/theme-nowruz.webp');
    await context.setOffline(true);
  }
  await p.reload();
  await p.waitForSelector('.hero');
  // Use the real narration pipeline offline. A successful fallback to
  // platform speech must not make this test pass.
  assert.equal(await p.evaluate(async () => {
    const {speak, stopSpeech} = await import('./js/narration.js');
    const original = HTMLMediaElement.prototype.play;
    try {
      return await new Promise(resolve => {
        const timeout = setTimeout(() => resolve(false), 5000);
        HTMLMediaElement.prototype.play = function () {
          this.addEventListener('playing', () => {
            clearTimeout(timeout);
            resolve(this.duration > 0 && this.src.startsWith('blob:'));
          }, {once:true});
          return original.call(this);
        };
        speak('Pear');
      });
    } finally {
      HTMLMediaElement.prototype.play = original;
      stopSpeech();
    }
  }), true);
  await primary();
  await p.locator('main').waitFor();
  assert.deepEqual(errors, []);
  console.log('Tour, reload, narrow viewport, axe, and offline checks passed.');
} finally {
  await browser.close();
  server.close();
  rmSync(temp, {recursive:true, force:true});
}

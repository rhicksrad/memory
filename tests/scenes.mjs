import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { serve } from '../tools/serve.mjs';
import { sample } from '../js/chapters.js';

const server = await serve(0);
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const errors = [];
try {
  const p = await browser.newPage({ viewport: { width: 375, height: 640 }, reducedMotion: 'reduce' });
  p.on('pageerror', err => errors.push(err.message));
  p.setDefaultTimeout(4000);
  const click = (s, i = 0) => p.locator(s).nth(i).click();
  const text = label => p.getByText(label, { exact: true }).first().click();
  const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('story-v1-garden')));
  const step = async () => {
    const { trip } = await state();
    return trip.tasks[trip.at];
  };
  const check = async (selector) => {
    await p.evaluate(() => document.fonts.ready);
    const hidden = await p.locator(selector).evaluateAll(els => els.filter(el => {
      const { x, y, width, height } = el.getBoundingClientRect();
      return x < 0 || y < 0 || x + width > innerWidth + 1 || y + height > innerHeight + 1 ||
        !el.contains(document.elementFromPoint(x + width / 2, y + height / 2));
    }).map(el => el.className + ' ' + el.innerText));
    assert.deepEqual(hidden, [], 'Unreachable ' + selector + ' at ' + JSON.stringify(p.viewportSize()));
  };
  const home = () => click('header .home');
  const game = async i => {
    await click('.more');
    await click('[data-place="' + i + '"]');
    assert.equal(await p.locator('h1 span[lang=en]').textContent(), sample.titles[i][1]);
  };
  const finish = async () => {
    assert.equal(await p.locator('h1 span[lang=en]').textContent(), 'Game complete');
    await check('.play-actions button');
    await click('.primary');
  };
  await p.goto('http://localhost:' + server.address().port + '/');
  await click('header .icon');
  await click('[data-preference=sound]');
  await home();
  // Album page navigation must not consume a lesson.
  await click('.album-button');
  await click('.primary');
  await home();
  await p.reload();
  await click('.album-button');
  assert.equal(await p.locator('.progress-label').innerText(), 'Page 2 of 2');
  await text('Previous page');
  await text('Next page');
  await text('Back home');
  await click('.album-button');
  assert.equal(await p.locator('.progress-label').innerText(), 'Page 1 of 2');
  await home();

  for (const scene of [0, 1, 2]) {
    await game(scene);
    // Ask to see the first recalled word again, and check that this adds just one retry.
    let repeated;
    for (let i = 0; i < 4; i++) {
      const task = await step();
      if (task.type === 'word') {
        await click('.primary');
        assert.equal(await p.locator('.say-word [lang=en]').innerText(), sample.words[task.id][1]);
        if (repeated == null) {
          repeated = task.id;
          await text('Practise again');
        } else if (task.retry) {
          assert.equal(task.id, repeated);
          await text('Review tomorrow');
        } else await click('.primary');
      } else {
        if (task.type === 'tray') await click('.primary');
        const { order, items, missing } = await step();
        const target = items ? items[missing] : sample.questions[scene][2];
        const index = order.indexOf(target);
        assert(index >= 0);
        await click('.board .card', (index + 1) % order.length);
        await p.getByText('Here it is', { exact: true }).waitFor();
        await text('Look again');
        assert.deepEqual((await step()).order, order);
        await click('.board .card', index);
        await p.getByText('That’s the one!', { exact: true }).waitFor();
        await click('.primary');
      }
    }
    assert.equal((await state()).history[repeated].help, true);
    await finish();
  }
  for (let i = 0; i < 4; i++) {
    await game(4);
    await text('Play the tune');
    const notes = await p.locator('.melody .note').evaluateAll(els => els.map(el => el.offsetHeight));
    assert.equal(notes.length, 4);
    assert.equal(notes[0] < notes[3], i % 2 === 0);
    await text(i < 2 ? 'Rises' : 'Falls');
    await p.getByText(i % 2 ? 'The notes fall.' : 'The notes rise.', { exact: true }).waitFor();
    await click('.primary');
    await finish();
  }
  await click('.pair-link');
  for (const size of [8, 12, 16]) {
    await text(String(size));
    const { deck } = await step();
    assert.equal(deck.length, size);
    await click('.pairs .card');
    await click('.pairs .card', deck.findIndex(x => x !== deck[0]));
    await text('Turn both back');
    await text('Reveal all cards');
    assert.equal(await p.locator('.pairs .tile').count(), size);
    await text('Keep playing');
    for (const id of new Set(deck)) {
      await click('.pairs .card', deck.indexOf(id));
      await click('.pairs .card', deck.lastIndexOf(id));
    }
    await text(size === 16 ? 'Back home' : 'Play again');
  }
  assert.equal((await state()).round, 0);

  // Short and long sessions, including rotated devices and a language change mid-tray.
  for (const [i, minutes] of [3, 5, 10].entries()) {
    await click('header .icon');
    await text(minutes + ' min');
    const before = (await state()).round;
    await home();
    await click('.primary');
    if (!i) {
      await p.setViewportSize({ width: 667, height: 320 });
      await check('.preview .flip-row button, .primary');
      await click('.primary');
      await check('.missing-choices button, .play-actions button');
      const order = (await step()).order;
      await click('.language');
      assert.equal(await p.locator('.progress-label').innerText(), 'مرحلهٔ ۱ از ۶');
      await click('.language');
      assert.deepEqual((await step()).order, order);
      await text('Show me');
      await check('.save-word, .say-word, .say-example, .word-flip, .play-actions button');
      await click('.primary');
      await p.setViewportSize({ width: 375, height: 640 });
    }
    for (let n = 0; n < 60 && (await state()).trip; n++) {
      if (await p.locator('.pairs').count()) await text('Skip');
      else if (await p.locator('.primary').count()) await click('.primary');
      else await text('Show me');
    }
    assert.equal((await state()).round, before + i + 1);
    await finish();
  }

  // Preserve the order when paging through a saved collection and practising a single page.
  await click('.word-link');
  await click('.picture-index .card');
  for (let i = 0; i < 7; i++) {
    await click('.save-word');
    if (i < 6) await click('.next-word');
  }
  await click('.back-grid');
  await click('.saved-link');
  await click('.more-words');
  assert.equal(await p.locator('.progress-label').innerText(), 'Page 2 of 2');
  await click('.earlier-words');
  await text('Practise');
  for (let n = 0; n < 6; n++) {
    assert.equal(await p.locator('.progress-label').innerText(), 'Word ' + (n + 1) + ' of 6');
    await text('Show the word');
    await click('.primary');
  }
  await p.locator('.kept-word').first().waitFor();
  assert.deepEqual(errors, []);
  console.log('Scenes, retries, all four tunes, all pair sizes, session lengths and saved pages passed.');
} finally {
  await browser.close();
  server.close();
}

import { backdropFiles } from '../js/chapters.js';
import { chromium, webkit } from 'playwright';
import { resolve, sep } from 'node:path';
import { readFileSync as read, existsSync } from 'node:fs';
import http from 'node:http';
import assert from 'node:assert/strict';
const dir = resolve(process.argv[2]);
const secret = read(process.argv[3], 'utf8').trim();
const headers = Object.fromEntries(
  read(dir + '/_headers', 'utf8')
    .split('\n')
    .slice(1)
    .filter(Boolean)
    .map((line) => line.trim().split(': ')),
);
for (const engine of [chromium, webkit]) {
  const server = http.createServer((req, res) => {
    if (req.url === '/index.html') {
      res.writeHead(308, { Location: '/' });
      res.end();
      return;
    }
    const path = resolve(dir, req.url.split('?')[0] === '/' ? 'index.html' : req.url.slice(1));
    assert(path.startsWith(dir + sep) && !req.url.includes(secret));
    try {
      const body = read(path);
      assert(!body.includes(secret));
      res.writeHead(200, {
        ...headers,
        'Content-Type':
          {
            js: 'text/javascript',
            css: 'text/css',
            html: 'text/html',
            woff2: 'font/woff2',
            webp: 'image/webp',
            webmanifest: 'application/manifest+json',
          }[path.split('.').at(-1)] || 'application/octet-stream',
      });
      res.end(body);
    } catch (e) {
      res.writeHead(404);
      res.end();
    }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port + '/';
  const browser = await engine.launch({
    executablePath: engine === webkit ? webkit.executablePath() : process.env.CHROMIUM_PATH,
  });
  try {
    const p = await browser.newPage({
      viewport: { width: 375, height: 640 },
      isMobile: true,
      hasTouch: true,
    });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.setDefaultTimeout(8000);
    await p.goto(base);
    await p.waitForSelector('#invite');
    await p.fill('#invite', '#pair=' + 'A'.repeat(43));
    await p.locator('button').click();
    await p.getByText('This device needs', { exact: false }).waitFor();
    assert.equal(await p.locator('.hero').count(), 0);
    await p.goto(base + '?open#pair=' + secret);
    await p.waitForSelector('.hero');
    assert(!p.url().includes('#'));
    assert.equal(await p.locator('html').getAttribute('lang'), 'en');
    await p.locator('.more').getByText('All games').waitFor();
    assert.equal(await p.locator('.pillbox-link').count(), 0);
    if (existsSync(dir + '/reminders.js')) {
      await p.locator('#pillbox').waitFor({ state: 'attached' });
      for (const [hour, slot] of [
        [16, '.box-day'],
        [2, '.box-night'],
      ]) {
        await p.evaluate((hour) => {
          const stamp = Date.UTC(2026, 10, 18, hour, 1);
          const real = Date.now;
          try {
            Date.now = () => stamp;
            navigator.serviceWorker.dispatchEvent(
              new MessageEvent('message', { data: { type: 'open-reminder', receivedAt: stamp - 1000 } }),
            );
          } finally {
            Date.now = real;
          }
        }, hour);
        const reminder = p.locator('#pillbox[open]');
        await reminder.locator(slot).waitFor();
        assert.equal(await reminder.locator('.box-row').count(), 1);
        assert.equal(await reminder.locator('button').count(), 1);
        await reminder.locator('.box-back').click();
      }
    }
    await p.goto(base + '?games=1');
    await p.locator('[data-puzzle="links"]').waitFor();
    await p.locator('header .home').click();
    await p.locator('.primary').click();
    await p.waitForSelector('.tray');
    await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    server.close();
    server.closeAllConnections();
    await p.reload();
    // Visit every setting for the first time without a network connection.
    await p.evaluate(
      (paths) =>
        Promise.all(
          paths.map(async (src) => {
            const image = new Image();
            image.src = src;
            await image.decode();
          }),
        ),
      backdropFiles,
    );
    // A picture lookup works offline without disturbing a paused game.
    const progress = () =>
      p.evaluate(() =>
        localStorage.getItem(Object.keys(localStorage).find((k) => k.startsWith('story-v1-'))),
      );
    const saved = await progress();
    await p.locator('.word-link').click();
    const pictures = p.locator('.picture-index button');
    assert.equal(await pictures.count(), 16);
    for (const i of [0, 4, 15]) {
      await pictures.nth(i).click();
      await p.locator('.answer [lang=en]').waitFor();
      const link = p.locator('.memory-link');
      if (await link.count()) {
        const word = await p.locator('.answer [lang=en]').innerText();
        await link.click();
        await p.locator('.photo-line .phrase').waitFor();
        const detail = p.locator('.detail');
        if (await detail.count()) {
          const image = detail.locator('img');
          await image.evaluate((img) => img.decode());
          await detail.click();
          assert(
            await image.evaluate(
              (img) =>
                img.clientWidth > img.parentElement.clientWidth ||
                img.clientHeight > img.parentElement.clientHeight,
            ),
          );
          await detail.click();
          assert.equal(await p.locator('.close-up').count(), 0);
        }
        await p.getByText('Back to word', { exact: true }).click();
        assert.equal(await p.locator('.answer [lang=en]').innerText(), word);
        assert.equal(await progress(), saved);
      }
      await p.getByText('All pictures', { exact: true }).click();
    }
    await p.locator('header .home').click();
    assert.equal(await progress(), saved);
    await p.locator('.word-link').click();
    await p.locator('.recent-link').click();
    await p.locator('.recent-grid button').first().click();
    await p.locator('.play-actions').getByText('Recent words').click();
    await p.getByText('Find a word', { exact: true }).click();
    await p.getByText('Browse by topic').click();
    assert.equal(await p.locator('.topic').count(), 8);
    await p.evaluate(async () => {
      await Promise.all(
        Array.from({ length: 8 }, (_, i) => {
          const image = new Image();
          image.src = 'assets/art/everyday/' + (i + 1) + '.webp';
          return image.decode();
        }),
      );
    });
    await p.locator('.topic').last().click();
    await p.locator('.topic').last().click();
    await p.locator('.spread button').last().click();
    await p.getByText('Piano', { exact: true }).waitFor();
    await p.locator('.say-example [lang="fa"]').waitFor();
    await p.locator('.say-example .english-line strong').waitFor();
    await p.locator('header .home').click();
    assert.equal(await progress(), saved);
    // A visit to the album, including zoom, must preserve the paused game offline.
    await p.locator('.album-button').click();
    const allPhotos = p.locator('.photo-index-link');
    if (await allPhotos.count()) {
      await allPhotos.click();
      const prints = p.locator('.print-button');
      await prints.last().click();
      const title = await p.locator('.snapshot img').getAttribute('alt');
      await p.locator('header .home').click();
      await p.reload();
      await p.locator('.album-button').click();
      assert.equal(await p.locator('.snapshot img').getAttribute('alt'), title);
      await allPhotos.click();
      assert.equal(await prints.last().getAttribute('aria-current'), 'true');
      await prints.first().click();
      assert.equal(await progress(), saved);
    }
    if (await p.getByText('Photo words', { exact: true }).count()) {
      await p.locator('button').filter({ hasText: 'Photo words' }).click();
      const photoName = await p.locator('.photo-line .answer [lang=en]').innerText();
      await p.locator('.save-word').click();
      await p.reload();
      await p.locator('.hero').waitFor();
      assert.equal(await p.locator('.shortcuts button').count(), 4);
      await p.locator('.word-link').click();
      await p.locator('.saved-link').click();
      await p.locator('.kept-word').click();
      assert.equal(await p.locator('.photo-line .answer [lang=en]').innerText(), photoName);
      await p.locator('.save-word').click();
      await p.locator('header .home').click();
      await p.locator('.album-button').click();
      assert.equal(await progress(), saved);
    }
    const pin = p.locator('.photo-pin').first();
    if (await pin.count()) {
      const label = await pin.getAttribute('aria-label');
      const title = await p.locator('.snapshot img').getAttribute('alt');
      await pin.click();
      await p.waitForSelector('.detail.close-up');
      assert.equal(await p.locator('.photo-line .answer span').first().textContent(), label);
      await p.locator('.play-actions .primary').click();
      assert.equal(await p.locator('.snapshot img').getAttribute('alt'), title);
      assert.equal(await progress(), saved);
    }
    await p.locator('.snapshot svg').click();
    await p.locator('.viewer[open] button').click();
    await p.locator('.viewer').waitFor({ state: 'detached' });
    for (const [width, height] of [
      [320, 568],
      [667, 320],
      [375, 640],
    ]) {
      await p.setViewportSize({ width, height });
      const box = await p.locator('.play-actions .primary').boundingBox();
      assert(box && box.y >= 0 && box.y + box.height <= height, 'Album navigation out of view');
    }
    await p.locator('header .home').click();
    for (const [game, selector] of Object.entries({
      hidden: '.letter-bank',
      links: '.word-bank',
      cross: '.cross-grid',
      hunt: '.hunt-grid',
      rack: '.rack',
      trail: '.trail',
      duet: '.duet',
      ladder: '.ladder',
      covered: '.covered',
      cipher: '.cipher',
    })) {
      await p.locator('.more').click();
      await p.locator('[data-shelf="' + (selector === '.' + game ? 2 : 1) + '"]').click();
      await p.locator('[data-puzzle="' + game + '"]').click();
      await p.waitForSelector(selector);
      await p.locator('header .home').click();
    }
    await p.locator('.hero .primary').click();
    await p.waitForSelector('.tray');
    assert.deepEqual(errors, []);
    console.log(engine.name(), 'reject, pair, remember, offline resume passed');
  } finally {
    server.close();
    await browser.close();
  }
}

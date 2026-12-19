import { chromium, webkit } from 'playwright';
import { games } from '../js/game-list.js';
import { resolve, sep } from 'node:path';
import { readFileSync as read } from 'node:fs';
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
for (const engine of process.argv.includes('--chromium-only') ? [chromium] : [chromium, webkit]) {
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
            mp3: 'audio/mpeg',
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
    // Reject any external request, including companion traffic on a real
    // edition. The test only needs the local static server and its worker.
    await p.route(/^https?:/, route => route.request().url().startsWith(base)
      ? route.continue() : route.abort());
    const $ = selector => p.locator(selector);
    const home = async () => {
      await $('header .home').click();
      await $('.hero').waitFor();
    };
    const game = async name => {
      await $('.tile[data-game="' + name + '"]').first().click();
      await $('.game-area').waitFor();
    };
    await p.goto(base);
    await p.waitForSelector('#invite');
    await p.fill('#invite', '#pair=' + 'A'.repeat(43));
    await p.locator('button').click();
    await p.getByText('This device needs', { exact: false }).waitFor();
    assert.equal(await p.locator('.hero').count(), 0);
    await p.goto(base + '?open#pair=' + secret);
    await p.waitForSelector('.hero');
    assert(!p.url().includes('#'));
    // A non-winning move, plus a favorite, should survive any number of
    // offline launches and visits to other parts of the book.
    await game('lanterns');
    const lanternState = () => $('.logic-cell').evaluateAll(cells => cells.map(c => c.getAttribute('aria-pressed')));
    assert.equal(await $('#edition').count(),0,'The private book must not be serialized into the DOM');
    const before = await lanternState();
    assert.equal(before.length, 9);
    await $('.logic-cell[data-index="0"]').click();
    const saved = await lanternState();
    assert.notDeepEqual(saved, before);
    const favorite = $('.game-tools .favorite');
    await favorite.click();
    assert.equal(await favorite.getAttribute('aria-pressed'), 'true');
    await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    server.close();
    server.closeAllConnections();
    await p.reload();
    await $('.hero').waitFor();
    assert.equal(await $('#invite').count(), 0);

    // Verify the release actually fetches the packed George file and plays
    // a decoded clip offline. A device speech fallback isn't a passing result.
    await $('header .icon').click();
    await $('.words').click();
    const cards = $('.fw-card');
    assert.equal(await cards.count(), 16);
    const pear = cards.filter({ hasText: /^Pear$/ });
    const usePear = !!(await pear.count());
    if (!usePear) await $('.fw-search').fill('Piano');
    await p.evaluate(() => {
      const audio = window.audioEvents = { packed: [], played: 0, fallback: 0 };
      const request = window.fetch;
      window.fetch = async (...args) => {
        const response = await request(...args);
        if (response.ok && response.url.includes('/assets/george/')) audio.packed.push(new URL(response.url).pathname.split('/').pop());
        return response;
      };
      const original = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        // WebKit can report playing before the MP3 duration is available.
        // Observe both signals on this same local player, in either order.
        if (!this.loop && this.src.startsWith('blob:')) {
          const status = audio.media = { started:false, duration:0, error:null };
          let confirmed = false;
          const observe = event => {
            if (event.type === 'playing') status.started = true;
            if (event.type === 'error') status.error = this.error?.code;
            status.duration = this.duration;
            if (!confirmed && status.started && this.duration > 0 && this.currentSrc.startsWith('blob:')) {
              confirmed = true;
              audio.played++;
            }
          };
          for (const type of ['playing','durationchange','timeupdate','error'])
            this.addEventListener(type,observe);
        }
        return original.call(this);
      };
      if (window.speechSynthesis) speechSynthesis.speak = () => { audio.fallback++; };
    });
    async function george(control, line) {
      await p.evaluate(() => { Object.assign(window.audioEvents, { packed: [], played: 0, fallback: 0 }); });
      await control.click();
      try {
        await p.waitForFunction(() => window.audioEvents.played || window.audioEvents.fallback);
      } catch (err) {
        console.error('Playback failed', engine.name(), line, await p.evaluate(()=>window.audioEvents));
        throw err;
      }
      const result = await p.evaluate(async key => {
        const { default: index } = await import(new URL('js/george-index.js', location.href).href);
        const entry = index[key];
        const { packed, played, fallback } = window.audioEvents;
        return { packed: Array.isArray(entry) && packed.includes(entry[0]), played, fallback };
      }, line.toLowerCase());
      assert.deepEqual(result, { packed: true, played: 1, fallback: 0 }, line);
    }
    await george((usePear ? pear : cards.filter({ hasText: /^Piano$/ })).first(), usePear ? 'Pear' : 'Piano');
    await $('.fw-word + .fw-flip').click();
    await $('.fw-word [lang=fa]').waitFor();
    await $('.fw-word + .fw-flip').click();
    await $('.fw-word [lang=en]').waitFor();
    await home();

    for (const { id, help } of games) {
      await game(id);
      // Hafez and the other reading rooms open as a full-screen scene; the
      // page's controls sit in the scene's menu.
      const book = await $('.fg-op-menu').count() > 0;
      const pass = async (selector, label) => {
        if (book) {
          if (!await $('.fg-menu').count()) await $('.fg-op-menu').evaluate(el => el.click());
          return $('.fg-menu .fg-menu-row').filter({ hasText: label }).first().evaluate(el => el.click());
        }
        if (id !== 'hafez') return $(selector).click();
        await $('.hfz-menu-btn').click();
        await $('.hfz-menu .hfz-pass').getByText(label, { exact: true }).click();
      };
      await pass('.game-tools .help', 'How to play');
      await george($('.game-dialog .listen'), help[1]);
      await $('.game-dialog .primary').click();
      if (id === 'hafez' || book) { await pass('header .home', 'Home'); await $('.hero').waitFor(); }
      else await home();
    }

    // Eight original topics (and optional photo words) remain searchable.
    await $('header .icon').click();
    await $('.words').click();
    await $('.fw-topics').click();
    const topics = $('.fw-topic');
    assert.ok([8, 9].includes(await topics.count()));
    await p.evaluate(() => Promise.all(Array.from({ length: 8 }, async (_, i) => {
      const image = new Image();
      image.src = 'assets/art/everyday/' + (i + 1) + '.webp';
      await image.decode();
    })));
    await topics.nth(7).click();
    assert.equal(await cards.count(), 36);
    await cards.filter({ hasText: /^Piano$/ }).click();
    await $('.fw-word').getByText('Piano', { exact: true }).waitFor();
    await home();

    await $('header .icon').click();
    await $('.album').click();
    await $('.fa-all').click();
    const prints = $('.fa-thumb');
    await prints.last().click();
    const title = await $('.fa-photo img').getAttribute('alt');
    await home();
    await p.reload();
    await $('header .icon').click();
    await $('.album').click();
    assert.equal(await $('.fa-photo img').getAttribute('alt'), title);
    await $('.fa-all').click();
    assert.equal(await prints.last().getAttribute('aria-current'), 'true');
    await prints.first().click();
    if (await $('.fa-words').count()) {
      await $('.fa-words').click();
      const photoName = await $('.fa-speak [lang=en]').first().innerText();
      await $('.fa-save').click();
      await p.reload();
      await $('.hero').waitFor();
      await $('header .icon').click();
      await $('.words').click();
      await $('.fw-saved').click();
      await $('.fw-tile[data-word="photo-0-0"] .fw-card').click();
      assert.equal(await $('.fw-word [lang=en]').innerText(), photoName);
      await $('.fw-save').click();
      assert.equal(await $('.fw-save').getAttribute('aria-pressed'), 'false');
      await home();
      await $('header .icon').click();
      await $('.album').click();
    }
    const pin = $('.fa-pin').first();
    if (await pin.count()) {
      const label = await pin.getAttribute('aria-label');
      const caption = await $('.fa-photo img').getAttribute('alt');
      await pin.click();
      await $('.fa-detail.fa-zoomed').waitFor();
      assert.equal(await $('.fa-speak [lang=en]').first().textContent(), label);
      const image = $('.fa-detail img');
      await image.evaluate(img => img.decode());
      assert(await image.evaluate(img => img.getBoundingClientRect().width > img.clientWidth));
      await $('.fa-detail').click();
      assert.equal(await $('.fa-zoomed').count(), 0);
      await $('.fa-back').click();
      assert.equal(await $('.fa-photo img').getAttribute('alt'), caption);
    }
    await $('.fa-photo').click();
    await $('.fa-viewer[open] .fa-close').click();
    await $('.fa-viewer').waitFor({ state: 'detached' });
    for (const [width, height] of [[320, 568], [667, 320], [375, 640]]) {
      await p.setViewportSize({ width, height });
      const next = $('.fa-next');
      await next.scrollIntoViewIfNeeded();
      const box = await next.boundingBox();
      assert(box && box.x >= 0 && box.x + box.width <= width && box.y >= 0 && box.y + box.height <= height,
        'Album navigation must be reachable on a small screen');
    }
    await home();
    for (const [name, selector] of [['maze', '.garden-board'], ['nonogram', '.logic-picture'], ['sudoku', '.logic-sudoku']]) {
      await game(name);
      await $('.game-area ' + selector).waitFor();
      await home();
    }
    await game('lanterns');
    assert.deepEqual(await lanternState(), saved);
    assert.equal(await favorite.getAttribute('aria-pressed'), 'true');
    await favorite.click();
    assert.equal(await favorite.getAttribute('aria-pressed'), 'false');
    await $('.logic-undo').click();
    assert.deepEqual(await lanternState(), before);
    assert.deepEqual(errors, []);
    console.log(engine.name(), 'reject, pair, offline George, photos and game resume passed');
  } finally {
    server.close();
    await browser.close();
  }
}

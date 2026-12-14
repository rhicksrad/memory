// Real browser controls, isolated from the library and narration. The page
// clock advances computer turns and physical motion without waiting for them.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { chromium, webkit } from 'playwright';
import { clubGames } from '../js/club-list.js';
import { clubAct, clubAdvice, clubRound } from '../js/club.js';
import { serve } from '../tools/serve.mjs';

const sports = ['rally', 'pockets', 'curls'];
const axe = createRequire(import.meta.url).resolve('axe-core/axe.min.js');
const template = `<!doctype html><html lang="en"><head><title>Club test</title>
<link rel="stylesheet" href="css/book.css"><link rel="stylesheet" href="css/club.css"></head>
<body><main style="padding:10px"><h1>Club test</h1><div class="game-area"></div></main></body></html>`;

function winningSeed(id) {
  for (let i = 1; i < 50; i++) {
    const s = clubRound(id, 1, () => i / 50);
    while (s.result == null && s.ply < 200) clubAct(s, clubAdvice(s, s.turn === 2));
    if (s.result === 1) return i / 50;
  }
  throw Error('No winning game for ' + id);
}

async function setup(page, url) {
  await page.route('**/club-test', route => route.fulfill({ contentType: 'text/html', body: template }));
  await page.goto(url + '/club-test');
  await page.addScriptTag({ path: axe });
  await page.evaluate(async () => {
    const club = await import('./js/club.js');
    const root = document.querySelector('.game-area');
    window.mount = ([id, level, seed, fa, restore]) => {
      window.cleanup?.();
      document.documentElement.lang = fa ? 'fa' : 'en';
      document.documentElement.dir = fa ? 'rtl' : 'ltr';
      document.documentElement.className = fa ? 'large dark' : '';
      if (!restore) window.saved = null;
      window.won = 0;
      window.cleanup = club[id]({
        root, t: pair => pair[fa ? 0 : 1], num: n => n.toLocaleString(fa ? 'fa' : 'en'),
        state: window.saved, level, rng: () => seed, save: s => { window.saved = structuredClone(s); },
        win: () => { window.won++; },
      });
    };
  });
}

async function smoke(page) {
  for (const [id] of clubGames) {
    for (const level of [1, 12]) {
      await page.evaluate(args => window.mount(args), [id, level, .32, level !== 1]);
      const width = await page.evaluate(() => document.documentElement.scrollWidth);
      assert.ok(width <= 320, id + ' overflows the page at ' + width + 'px');
      const errors = await page.evaluate(async () => (await window.axe.run()).violations
        .filter(v => ['serious', 'critical'].includes(v.impact)).map(v => [v.id, v.nodes.map(n => n.target)]));
      assert.deepEqual(errors, [], id + ' level ' + level + ' ' + JSON.stringify(errors));
      await page.locator('.club-first:enabled').click();
      const saved = await page.evaluate(() => window.saved);
      assert.equal(saved.position.id, id);
      await page.evaluate(args => window.mount(args), [id, level, .91, level === 1, true]);
      assert.equal(await page.locator('.club-game').count(), 1);
      if (sports.includes(id)) assert.equal(await page.locator('.club-first').count(), 1);
      await page.evaluate(() => window.cleanup());
    }
  }
}

async function finish(page) {
  await page.clock.install();
  for (const [id] of clubGames) {
    const physical = sports.includes(id);
    const seed = physical ? .1 : winningSeed(id);
    await page.evaluate(args => window.mount(args), [id, 1, seed, false]);
    if (id === 'rally') await page.keyboard.press('ArrowLeft');
    for (let i = 0; i < 160; i++) {
      const progress = await page.evaluate(() => ({ won: window.won, s: window.saved?.position }));
      if (progress.won || progress.s?.result != null) break;
      if (progress.s?.active || progress.s?.turn === 2) {
        await page.clock.runFor(physical ? 1200 : 550);
      } else if (physical) {
        await page.locator('.club-first').click();
      } else {
        await page.evaluate(() => {
          document.querySelector('.club-hint').click();
          document.querySelector('[data-advice]').click();
          document.querySelector('[data-advice]')?.click();
        });
      }
    }
    const result = await page.evaluate(() => [window.won, window.saved?.position.result]);
    assert.deepEqual(result, [1, 1], id + ' did not reach its win screen');
  }
}

const server = await serve(0);
try {
  const url = 'http://127.0.0.1:' + server.address().port;
  for (const engine of process.env.WEBKIT === '1' ? [chromium, webkit] : [chromium]) {
    const browser = await engine.launch({ executablePath: engine === chromium ? process.env.CHROMIUM_PATH : undefined });
    try {
      const page = await browser.newPage({ viewport: { width: 320, height: 670 } });
      const errors = [];
      page.setDefaultTimeout(5000);
      page.on('pageerror', e => errors.push(e.message));
      await setup(page, url);
      await smoke(page);
      await finish(page);
      assert.deepEqual(errors, []);
      console.log(engine.name(), '15 club games passed English/Farsi, save, resume, accessibility and a full winning playthrough');
    } finally {
      await browser.close();
    }
  }
} finally {
  server.close();
  server.closeAllConnections();
}

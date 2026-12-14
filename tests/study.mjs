// Optional complete browser playthrough. WEBKIT=1 includes the Safari engine.
import { chromium, webkit } from 'playwright';
import assert from 'node:assert/strict';
import { serve } from '../tools/serve.mjs';
import { studyGames } from '../js/study-list.js';

process.env.MEMORY_HOST = '127.0.0.1';
const server = await serve(0);
try {
  for (const engine of process.env.WEBKIT === '1' ? [chromium, webkit] : [chromium]) {
    const browser = await engine.launch({ executablePath: engine === chromium ? process.env.CHROMIUM_PATH : undefined });
    try {
      const p = await browser.newPage({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true });
      const errors = [];
      p.on('pageerror', e => errors.push(e.message));
      p.setDefaultTimeout(5000);
      await p.route('**/study-fixture', route => route.fulfill({
        contentType: 'text/html', body: `<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1">
          <link rel="stylesheet" href="css/book.css"><link rel="stylesheet" href="css/study.css">
          <div id="app" class="playing"><main class="game-area"></main></div>`,
      }));
      await p.goto('http://127.0.0.1:' + server.address().port + '/study-fixture');
      await p.evaluate(async () => {
        const games = await import('./js/study.js');
        window.openRound = (id, level, lang, state = null) => {
          let seed = level;
          for (const c of id) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
          const root = document.querySelector('main');
          root.replaceChildren();
          document.documentElement.dir = lang ? 'ltr' : 'rtl';
          document.documentElement.lang = lang ? 'en' : 'fa';
          window.saved = state;
          window.wins = 0;
          games[id]({
            root, level, state,
            t: pair => pair[lang], num: n => n.toLocaleString(lang ? 'en' : 'fa'),
            rng: () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
            save: value => { window.saved = JSON.parse(JSON.stringify(value)); },
            win: () => window.wins++,
          });
        };
      });
      for (const [id] of studyGames) {
        await p.evaluate(id => window.openRound(id, 1, 1), id);
        await p.tap('.study-hint');
        assert.equal(await p.evaluate(() => window.saved.moves.length), 1, id);
        await p.tap('.study-undo');
        assert.equal(await p.evaluate(() => window.saved.moves.length), 0, id);
        for (const level of [1, 12, 25]) {
          for (const lang of [0, 1]) {
            const result = await p.evaluate(async ([id, level, lang]) => {
              const query = s => document.querySelector(s);
              const tiles = () => [...document.querySelectorAll('.study-board button,.study-tile')];
              const snapshot = () => tiles().map(b => [b.textContent, b.disabled, b.getAttribute('aria-pressed')]);
              window.openRound(id, level, lang);
              await document.fonts.ready;
              const initial = JSON.stringify(snapshot());
              const overflow = document.documentElement.scrollWidth > innerWidth ||
                tiles().some(b => b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1);
              const hint = () => query('.study-hint').click();
              hint();
              const first = JSON.stringify(snapshot());
              const after = window.saved;
              query('.study-undo').click();
              if (initial !== JSON.stringify(snapshot())) return 'undo';
              window.openRound(id, level, lang, after);
              if (first !== JSON.stringify(snapshot())) return 'restore';
              window.openRound(id, level, 1 - lang, after);
              let count = 0;
              while (!window.wins && count++ < 80) hint();
              if (window.wins !== 1 || !query('.study-game').inert) return 'finish';
              return overflow ? 'overflow' : 'ok';
            }, [id, level, lang]);
            assert.equal(result, 'ok', id + ' level ' + level + ' language ' + lang + ' ' + result);
          }
        }
      }
      assert.deepEqual(errors, []);
      console.log(engine.name(), 'study games, 90 bilingual playthroughs at 320px passed');
    } finally {
      await browser.close();
    }
  }
} finally {
  server.close();
}

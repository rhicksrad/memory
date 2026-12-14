// Run with WEBKIT=1 to include the Safari engine.
import { chromium, webkit } from 'playwright';
import assert from 'node:assert/strict';
import { serve } from '../tools/serve.mjs';

process.env.MEMORY_HOST = '127.0.0.1';
const server = await serve(0);
try {
  for (const engine of process.env.WEBKIT === '1' ? [chromium, webkit] : [chromium]) {
    const browser = await engine.launch({ executablePath: engine === chromium ? process.env.CHROMIUM_PATH : undefined });
    try {
      const page = await browser.newPage({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true });
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.route('**/continuity', route => route.fulfill({ contentType: 'text/html', body:
        '<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="css/book.css"><main></main>' }));
      await page.goto('http://127.0.0.1:' + server.address().port + '/continuity');
      await page.evaluate(async () => {
        const games = await import('./js/parlor.js');
        const root = document.querySelector('main');
        let cleanup, saved, wins, assists;
        const q = selector => root.querySelector(selector);
        const all = selector => [...root.querySelectorAll(selector)];
        const hint = () => q('.pl-hint').click();
        const undo = () => q('.pl-undo').click();
        function open(id, seed, state = null, lang = 0) {
          cleanup?.();
          let x = seed * 19054;
          wins = assists = 0;
          saved = state;
          document.documentElement.dir = lang ? 'ltr' : 'rtl';
          cleanup = games[id]({ root, state, level: 26, t: pair => pair[lang], num: String,
            rng: () => ((x = Math.imul(x, 1664525) + 1013904223) >>> 0) / 2 ** 32,
            sound: () => {}, assist: () => assists++, win: () => wins++,
            save: data => { saved = structuredClone(data); },
          });
          if (wins || assists) throw Error('Opening ' + id + ' counted a move');
        }

        for (const seed of [1, 23, 57]) {
          open('gammon', seed);
          hint(); hint();
          const checkpoint = saved;
          hint(); hint();
          const direct = JSON.stringify(saved.s);
          undo(); hint();
          if (JSON.stringify(saved.s) !== direct) throw Error('Undo changed an opponent roll');
          open('gammon', seed, checkpoint, 1);
          hint(); hint();
          if (JSON.stringify(saved.s) !== direct) throw Error('Reload changed an opponent roll');
        }

        for (const id of ['hearts', 'spades', 'colors']) {
          let replayed = false;
          const action = () => q('.pl-board > .pl-row:last-child button:enabled:not(.pl-undo)');
          for (let seed = 1; seed <= 20 && !replayed; seed++) {
            open(id, seed);
            if (id === 'spades') all('.pl-felt button:enabled').at(-1).click();
            for (let k = 0; k < 80 && !wins; k++) {
              (q('.pl-felt button:enabled') || action()).click();
              if (wins || !(saved.s.over || saved.s.hands?.[0].length === 0)) continue;
              action().click();
              const direct = JSON.stringify(saved.s);
              undo();
              action().click();
              if (JSON.stringify(saved.s) !== direct) throw Error('Undo changed the next ' + id + ' deal');
              replayed = true;
              break;
            }
          }
          if (!replayed) throw Error('No redeal tested for ' + id);
        }

        for (const id of ['finder', 'guess', 'letters', 'jumble']) {
          for (const seed of [1, 9, 17, 23]) {
            open(id, seed);
            hint();
            open(id, seed, saved, 1);
            const { word, lang } = saved.s;
            const [first, second] = all('.pl-word .pl-tiles button');
            if (lang !== 0 || !word.every(c => /\p{Script=Arabic}/u.test(c)) ||
                first.getBoundingClientRect().x <= second.getBoundingClientRect().x) throw Error(id + ' lost its Persian order');
            for (let i = 0; i < word.length && !wins; i++) hint();
            if (wins !== 1) throw Error('Unsolvable ' + id);
          }
        }

        open('pairs', 3);
        all('.pl-petal')[0].click();
        all('.pl-petal')[saved.s.deck.findIndex(c => c !== saved.s.deck[0])].click();
        if (assists) throw Error('A first reveal counted as a mistake');
        const reveal = saved;
        open('pairs', 3, reveal, 1);
        if (all('.pl-up').length !== 2) throw Error('Lost the reveal on restore');
      });
      await page.locator('.pl-up').first().waitFor({ state: 'detached', timeout: 3000 });
      assert.deepEqual(errors, []);
      console.log(engine.name(), 'restored dice, redeals, Farsi word order and pair timers passed');
    } finally { await browser.close(); }
  }
} finally { server.close(); }

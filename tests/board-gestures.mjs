// Use real pointer drags, then restore each stroke in the other language.
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { serve } from '../tools/serve.mjs';

process.env.MEMORY_HOST = '127.0.0.1';
const server = await serve(0);
try {
  for (const engine of process.env.WEBKIT === '1' ? [chromium, webkit] : [chromium]) {
    const browser = await engine.launch({ executablePath: engine === chromium ? process.env.CHROMIUM_PATH : undefined });
    try {
      const page = await browser.newPage({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      page.setDefaultTimeout(3000);
      await page.route('**/touch-board', route => route.fulfill({ contentType: 'text/html', body:
        '<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="css/book.css"><main class="game-area"></main>' }));
      await page.goto('http://127.0.0.1:' + server.address().port + '/touch-board');
      await page.evaluate(async () => {
        const games = Object.assign({}, ...await Promise.all(['garden', 'study', 'logic', 'paths'].map(id => import('./js/' + id + '.js'))));
        const root = document.querySelector('main');
        const random = () => {
          let x = 3845;
          return () => ((x = Math.imul(x, 1664525) + 1013904223) >>> 0) / 2 ** 32;
        };
        window.openBoard = (id, lang = 1, state = null) => {
          root.replaceChildren();
          document.documentElement.dir = lang ? 'ltr' : 'rtl';
          window.saved = state;
          window.sounds = [];
          window.signals = [];
          games[id]({ root, level: 14, adaptive: true, state, t: v => v[lang], num: n => n.toLocaleString(lang ? 'en' : 'fa'),
            rng: random(), sound: x => sounds.push(x), assist: x => signals.push(x),
            win: () => { throw Error('Unexpected finish'); }, save: data => { window.saved = structuredClone(data); },
          });
          if (id === 'nonogram') return [1, 2, 3];
          if (['chain', 'wires', 'regions', 'bridges'].includes(id)) {
            const g = games.studyRound(id, 14, random());
            if (id === 'regions') return [g.groups[0][0], g.groups[0].at(-1)];
            if (id === 'bridges') return g.edges[g.hint(g.start).edge];
            let s = g.start;
            return Array.from({ length: 3 }, () => { const a = g.hint(s); s = g.move(s, a); return a; });
          }
          if (id === 'escape') {
            const g = games.pathsRound(id, 14, random());
            const slide = g.moves(g.start.at).find(step => g.move(g.move(g.start, step), step));
            return { ...slide, vertical: g.blocks[slide.i].vertical, n: g.n };
          }
          if (id === 'spools') {
            const g = games.pathsRound(id, 14, random());
            const { from, to } = g.hint(g.start);
            return [from, to];
          }
          if (id === 'maze') {
            const g = games.gardenLevel(id, 14, random());
            return [0, games.gardenView(g).tip];
          }
        };
      });
      const open = id => page.evaluate(id => openBoard(id), id);
      const move = async selector => {
        const { x, y, width, height } = await page.locator(selector).boundingBox();
        await page.mouse.move(x + width / 2, y + height / 2, { steps: 6 });
      };
      for (const id of ['nonogram', 'wires', 'chain', 'regions', 'bridges', 'spools', 'maze']) {
        const path = await open(id);
        const attr = id === 'spools' ? 'spindle' : id === 'maze' ? 'cell' : 'index';
        const target = i => '[data-' + attr + '="' + i + '"]';
        await move(target(path[0]));
        await page.mouse.down();
        for (const i of path.slice(1)) await move(target(i));
        await page.mouse.up();
        const state = await page.evaluate(() => ({ saved, sounds, signals }));
        assert.equal(state.sounds.length, 1, id + ' should make only one sound per gesture');
        assert.ok(state.saved, id + ' did not save');
        if (id === 'nonogram') assert.deepEqual(state.saved.values.slice(0, 5), [0, 1, 1, 1, 0]);
        else if (id === 'spools') assert.deepEqual(state.saved.steps, [{ from: path[0], to: path[1] }]);
        else if (id === 'maze') assert.deepEqual(state.saved.path, path);
        else assert.deepEqual(state.saved.moves, [{ stroke: path }]);
        await page.evaluate(id => openBoard(id, 0, saved), id);
        const undo = page.locator('.logic-undo,.study-undo,.garden-undo,.paths-undo');
        await undo.click();
        assert.ok(await undo.isDisabled(), id + ' one undo should reverse the complete stroke');
        assert.deepEqual(await page.evaluate(() => signals), ['undo']);
      }
      for (const id of ['streams', 'flood']) {
        await open(id);
        if (id === 'flood') await page.locator('.garden-patch:enabled').first().click();
        else await page.locator('.garden-stream:enabled').first().click();
        const initial = await page.evaluate(() => saved.history[0]);
        await page.evaluate(id => openBoard(id, 0, saved), id);
        await page.locator('.garden-undo').click();
        assert.deepEqual(await page.evaluate(() => saved.cells), initial);
      }
      const slide = await open('escape');
      const block = page.locator('[data-block="' + slide.i + '"]');
      const start = await block.boundingBox();
      const size = await page.locator('.paths-board').evaluate(el => el.clientWidth);
      const shift = slide.by * 2 * size / slide.n;
      const x = start.x + start.width / 2, y = start.y + start.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + (slide.vertical ? 0 : shift), y + (slide.vertical ? shift : 0), { steps: 7 });
      await page.mouse.up();
      const end = await block.boundingBox();
      assert.ok(Math.abs((slide.vertical ? end.y - start.y : end.x - start.x) - shift) < 1);
      assert.equal(await page.evaluate(() => saved.steps.length), 1);
      await page.locator('.paths-undo').click();
      assert.deepEqual(await block.boundingBox(), start);

      await open('sudoku');
      await page.locator('.logic-cell:enabled').first().focus();
      const n = await page.evaluate(() => {
        const i = +document.querySelector('.logic-cell[aria-pressed=true]').dataset.index;
        const digits = [...document.querySelectorAll('.logic-cell')].map(b => +b.textContent);
        return [1, 2, 3, 4].find(d => !digits.some((v, j) => v === d && (i % 4 === j % 4 || (i >> 2) === (j >> 2)
          || (i >> 3) === (j >> 3) && (i % 4 >> 1) === (j % 4 >> 1))));
      });
      await page.keyboard.press(String(n));
      assert.equal(await page.evaluate(() => saved.edits.length), 1);
      await page.locator('.logic-undo').click();
      assert.equal(await page.evaluate(() => saved.edits.length), 0);
      await page.locator('.logic-notes').click();
      await page.locator('.logic-digit[data-value="2"]').click();
      await page.locator('.logic-digit[data-value="4"]').click();
      assert.equal(await page.locator('.logic-pencil').textContent(), '24');
      await page.evaluate(() => openBoard('sudoku', 0, saved));
      assert.equal(await page.locator('.logic-pencil').textContent(), '۲۴');
      await page.locator('.logic-undo').click();
      assert.equal(await page.locator('.logic-pencil').textContent(), '۲');
      await page.locator('.logic-undo').click();
      assert.equal(await page.locator('.logic-pencil').count(), 0);
      await open('locks');
      await page.locator('.study-keypad button').first().focus();
      await page.keyboard.press('1');
      await page.keyboard.press('2');
      await page.keyboard.press('3');
      await page.keyboard.press('4');
      await page.keyboard.press('5');
      assert.deepEqual(await page.evaluate(() => saved.moves), [1, 2, 3, 4, 5]);
      await page.keyboard.press('Enter');
      assert.equal(await page.evaluate(() => saved.moves.at(-1)), 'check');
      assert.deepEqual(errors, []);
      console.log(engine.name(), 'phone gestures, language changes, keyboard and undo passed');
    } finally { await browser.close(); }
  }
} finally { server.close(); }

// Offline fixtures, real phone controls. Use known legal moves through the
// visible buttons so a broken keypad or disabled square cannot hide behind Hint.
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { serve } from '../tools/serve.mjs';
import { studyGames } from '../js/study-list.js';

process.env.MEMORY_HOST = '127.0.0.1';
const server = await serve(0);
const all = [...studyGames.map(([id]) => id), 'streams', 'flood', 'maze', 'cats',
  'escape', 'pointers', 'spools', 'nonogram', 'sudoku', 'lanterns'];
try {
  for (const engine of process.env.WEBKIT === '1' ? [chromium, webkit] : [chromium]) {
    const browser = await engine.launch({ executablePath: engine === chromium ? process.env.CHROMIUM_PATH : undefined });
    try {
      const p = await browser.newPage({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
      p.setDefaultTimeout(4000);
      const errors = [];
      p.on('pageerror', e => errors.push(e.message));
      await p.route('**/detours', r => r.fulfill({ contentType: 'text/html', body:
        '<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="css/book.css"><main class="game-area"></main>' }));
      await p.goto('http://127.0.0.1:' + server.address().port + '/detours');
      await p.evaluate(async () => {
        const games = Object.assign({}, ...await Promise.all(['study', 'paths', 'cats', 'logic', 'garden'].map(k => import('./js/' + k + '.js'))));
        const root = document.querySelector('main');
        window.round = (id, level = 14, lang = 1, seed = 1, state = null) => {
          const random = () => {
            let x = seed;
            return () => ((x = Math.imul(x, 1664525) + 1013904223) >>> 0) / 2 ** 32;
          };
          root.replaceChildren();
          document.documentElement.dir = lang ? 'ltr' : 'rtl';
          document.documentElement.lang = lang ? 'en' : 'fa';
          window.saved = state;
          window.wins = 0;
          window.sounds = [];
          window.signals = [];
          games[id]({ root, level, stage: level, adaptive: true, state, rng: random(),
            t: pair => pair[lang], num: n => n.toLocaleString(lang ? 'en' : 'fa'),
            save: next => { window.saved = structuredClone(next); }, win: () => window.wins++,
            assist: x => signals.push(x), sound: x => sounds.push(x), burst: () => {},
          });
          return random();
        };
        const click = selector => {
          const el = root.querySelector(selector);
          if (!el || el.disabled || el.closest('[inert]')) throw Error('Cannot play ' + selector);
          el.click();
        };
        const pick = (key, i) => click('[data-' + key + '="' + i + '"]');
        const cell = i => pick('index', i);
        const cat = i => click('.cat-grid button:nth-of-type(' + (i + 1) + ')');
        window.play = ([id, level, lang]) => {
          const rng = round(id, level, lang, 87 + level);
          if (id === 'cats') {
            const g = games.catGarden(level, rng);
            const solution = games.catSolutions(g)[0];
            cat(solution[0]); cat(solution[0]);
            [...solution].reverse().forEach(cat);
          } else if (id === 'nonogram') {
            const { answer } = games.nonogramBoard(level, rng, level);
            click('.logic-mark'); cell(answer.indexOf(1)); click('.logic-undo'); click('.logic-paint');
            answer.forEach((v, i) => { if (v) cell(i); });
          } else if (id === 'sudoku') {
            const { answer, given } = games.sudokuBoard(level, rng, true);
            const first = given.indexOf(0);
            const duplicate = given.find((v, i) => v && (i % 4 === first % 4 || (i >> 2) === (first >> 2)));
            if (duplicate) { cell(first); pick('value', duplicate); }
            answer.forEach((v, i) => { if (!given[i]) { cell(i); pick('value', v); } });
          } else if (id === 'lanterns') {
            const { values, n } = games.lanternBoard(level, rng);
            cell(0); games.toggleLanterns(values, n, 0);
            games.lanternSolution(values, n).forEach(cell);
          } else if (['maze', 'streams', 'flood'].includes(id)) {
            let s = games.gardenLevel(id, level, rng);
            for (let k = 0; k < 125 && !wins; k++) {
              const v = games.gardenView(s);
              const i = id === 'flood' ? v.choices.at(-1) : k === 0 ? v.choices[0] : id === 'maze' && k === 1 ? 0 : v.tip;
              pick(id === 'flood' ? 'colour' : 'cell', i);
              s = v.move(i);
            }
          } else if (['escape', 'pointers', 'spools'].includes(id)) {
            const g = games.pathsRound(id, level, rng);
            let s = g.start;
            if (id === 'escape') {
              const step = g.moves(s.at).at(-1);
              pick('block', step.i); pick('by', step.by);
              s = g.move(s, step);
            }
            if (id === 'pointers') {
              const blocked = g.arrows.findIndex((_, i) => g.blocker(s, i) != null);
              if (blocked >= 0) {
                pick('arrow', blocked);
                if (!root.querySelector('.paths-obstacle')) throw Error('Missing obstruction');
              }
            }
            if (id === 'spools') {
              const from = s.stacks.findIndex(a => a.length);
              pick('spindle', from); pick('spindle', from);
            }
            for (let k = 0; k < 90 && !wins; k++) {
              let a = g.hint(s);
              if (id === 'escape') { pick('block', a.i); pick('by', a.by); }
              if (id === 'spools') { pick('spindle', a.from); pick('spindle', a.to); }
              if (id === 'pointers') {
                a = g.arrows.findLastIndex((_, i) => g.move(s, i));
                pick('arrow', a);
              }
              s = g.move(s, a);
            }
          } else {
            const g = games.studyRound(id, level, rng);
            if (g.given) {
              const first = g.given.indexOf(0);
              cell(first);
              if (id === 'binary') { cell(first); cell(first); }
              else pick('key', g.digits.find(d => d !== g.answer[first]));
              for (let i = g.answer.length - 1; i >= 0; i--) if (!g.given[i]) {
                cell(i);
                if (id !== 'binary') pick('key', g.answer[i]);
                else if (g.answer[i] === 2) cell(i);
              }
            } else if (id === 'safe') {
              click('.study-flag');
              const flag = g.start.tiles.findIndex((v, i) => !v && !g.rocks.includes(i));
              cell(flag); cell(flag);
              g.rocks.forEach(cell);
              click('.study-flag');
              for (let k = 0; k < g.n * g.n && !wins; k++) click('.study-hidden:enabled[aria-pressed=false]');
            } else if (id === 'regions') {
              cell(g.tags[0]); cell(g.tags[1]); cell(g.tags[0]);
              for (const group of [...g.groups].reverse()) { cell(group.at(-1)); cell(group[0]); }
            } else if (id === 'bridges') {
              g.edges[0].forEach(cell);
              click('.study-undo'); click('.study-undo');
              g.answer.forEach((n, i) => { for (let j = 0; j < n; j++) g.edges[i].forEach(cell); });
            } else if (id === 'wires') {
              cell(g.paths[0][0]); cell(g.paths[0][1]); cell(g.paths[0][0]);
              for (const path of [...g.paths].reverse()) [...path].reverse().forEach(cell);
            } else if (id === 'loops') {
              const outside = g.answer.indexOf(0);
              cell(outside); cell(outside);
              g.answer.forEach((v, i) => { if (v) cell(i); });
            } else if (id === 'stars') {
              const outside = g.areas.findIndex((_, i) => !g.solutions.at(-1).includes(i));
              cell(outside); cell(outside);
              [...g.solutions.at(-1)].reverse().forEach(cell);
            } else if (id === 'locks') {
              [...g.secret].reverse().forEach(cell); click('.study-check');
              g.secret.forEach(cell); click('.study-check');
            } else {
              let s = g.start;
              if (g.cards) {
                const other = g.cards.findIndex((_, j) => j % 2 && !g.match(0, j));
                cell(0); cell(other); cell(0);
              }
              if (id === 'chain') { cell(0); cell(0); }
              if (id === 'doubles') {
                const alternative = [0, 1, 2, 3].find(i => i !== g.hint(s) && g.move(s, i));
                if (alternative != null) {
                  pick('key', alternative);
                  s = g.move(s, alternative);
                }
              }
              for (let k = 0; k < 80 && !wins; k++) {
                const i = g.cards && s.from < 0 ? g.cards.findLastIndex((_, j) => !s.gone.includes(j)) : g.hint(s);
                if (id === 'doubles') pick('key', i);
                else cell(i);
                s = g.move(s, i);
              }
            }
          }
          if (wins !== 1 || signals.includes('hint')) throw Error('Did not win once using ordinary controls');
        };
      });
      const open = (id, level = 14, seed = 1) => p.evaluate(([id, level, seed]) => { round(id, level, 1, seed); }, [id, level, seed]);
      const drag = async (key, path) => {
        for (const [k, i] of path.entries()) {
          const r = await p.locator('[data-' + key + '="' + i + '"]').boundingBox();
          await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2, { steps: 5 });
          if (!k) await p.mouse.down();
        }
        await p.mouse.up();
      };
      await open('chain', 1);
      await drag('index', [4, 7]);
      assert.deepEqual(await p.evaluate(() => [wins, saved.moves, sounds]), [1, [{ stroke: [4, 5, 6] }], ['good']]);
      await open('wires');
      await drag('index', [32, 26, 25, 31, 30]);
      assert.deepEqual(await p.evaluate(() => saved.moves), [{ stroke: [32, 26, 25, 31] }]);
      await open('maze');
      await drag('cell', [0, 6]);
      assert.equal(await p.evaluate(() => saved), null);
      await drag('cell', [0, 2, 8, 7]);
      assert.deepEqual(await p.evaluate(() => [saved.path, saved.history, sounds]), [[0, 1, 2, 8, 7], [[0]], ['tap']]);
      await p.evaluate(() => { round('maze', 14, 0, 1, saved); });
      await p.tap('.garden-undo');
      assert.deepEqual(await p.evaluate(() => saved.path), [0]);
      await open('flood', 14, 2);
      await p.locator('.garden-patch').nth(15).tap();
      assert.equal(await p.evaluate(() => saved.cells[0]), 2);

      await open('sudoku');
      for (const [i, v] of [[5, 4], [13, 3]]) {
        await p.tap('[data-index="' + i + '"]');
        await p.tap('[data-value="' + v + '"]');
      }
      assert.deepEqual(await p.evaluate(() => [saved.values[5], saved.values[13]]), [4, 3]);
      await p.tap('.logic-hint');
      assert.deepEqual(await p.evaluate(() => [saved.values[5], saved.values[13]]), [0, 3]);
      await p.tap('.logic-hint');
      assert.deepEqual(await p.evaluate(() => [saved.values[5], saved.values[13]]), [0, 4]);
      await open('escape');
      const red = await p.locator('[data-block="0"]').boundingBox();
      const x = red.x + red.width / 2, y = red.y + red.height / 2;
      await p.mouse.move(x, y);
      await p.mouse.down();
      await p.mouse.move(x - 30, y, { steps: 5 });
      await p.mouse.up();
      assert.deepEqual(await p.evaluate(() => [saved, signals]), [null, ['miss']]);
      assert.match(await p.locator('.paths-status').textContent(), /blocked/);
      await open('spools');
      for (const i of [3, 4, 1, 6, 0]) await p.tap('[data-spindle="' + i + '"]');
      await p.tap('.paths-hint');
      assert.deepEqual(await p.evaluate(() => saved.steps), [3, 4, 1]);
      await open('cats');
      await p.locator('.cat-grid button').nth(31).tap();
      assert.match(await p.locator('[role=status]').textContent(), /no space left/);
      await p.tap('.cats-first');
      assert.deepEqual(await p.evaluate(() => saved.placed), []);
      for (const id of all) for (const level of [1, 26]) for (const lang of [1, 0]) {
        await p.evaluate(args => play(args), [id, level, lang]).catch(err => { throw Error([id, level, lang, err.message].join(' ')); });
      }
      assert.deepEqual(errors, []);
      console.log(engine.name(), '25 games × two languages × two levels passed, plus detour and gesture checks');
    } finally { await browser.close(); }
  }
} finally { server.close(); }

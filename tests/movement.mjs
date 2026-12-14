// Exercise each discrete game with its real engine and controls, without the
// shell's deal sounds, victory confetti or page transitions in the results.
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { serve } from '../tools/serve.mjs';

const ids = [
  'solitaire freecell spider hearts spades colors pyramid pairs',
  'royal chess draughts mill pegs capture frogs knights queens noughts',
  'gammon sow race dice bones spools escape',
  'letters guess jumble finder portraits',
  'nonogram sudoku lanterns boxes cats',
  'cages sums towers binary regions stars loops safe matchnum balance chain wires bridges locks doubles',
].join(' ').split(' ');

async function exercise({ ids, fa, level, reduced }) {
  const { observeMoves } = await import('/js/movement.js');
  const games = {};
  for (const name of ['parlor', 'club', 'table', 'royal', 'paths', 'study', 'logic', 'cats']) {
    Object.assign(games, await import('/js/' + name + '.js'));
  }
  document.documentElement.dir = fa ? 'rtl' : 'ltr';
  const root = document.querySelector('.game-area');
  const q = selector => root.querySelector(selector);
  const running = () => root.getAnimations({ subtree: true }).filter(a => a.constructor === Animation);
  function next(id, i) {
    if (id === 'royal') return q(i ? '[data-square="36"]' : '[data-square="52"]'); // e2 to e4
    if (id === 'spades' && !i) return q('.pl-felt .pl-row button:enabled');
    if (['hearts', 'spades', 'colors'].includes(id)) {
      return q('.pl-felt .pl-tiles button:enabled') || q('.pl-action:enabled') || q('.pl-first');
    }
    if (id === 'dice') return q('.club-primary:enabled');
    if (q('.club-game')) return q('[data-advice]:enabled') || q('.club-hint:enabled');
    return q('.table-boxes button:enabled, .cats-first, .study-hint, .logic-hint, .paths-hint, .pl-hint');
  }
  for (const id of ids) {
    let seed = 312, saved = false, won = false;
    root.replaceChildren();
    const stop = games[id]({
      root, level, state: null, t: pair => pair[Number(!fa)],
      num: n => fa ? String(n).replace(/[0-9]/g, v => '۰۱۲۳۴۵۶۷۸۹'[v]) : String(n),
      save() { saved = true; }, win() { won = true; }, sound() {},
      rng: () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
    });
    const disconnect = observeMoves(root, id);
    let animated = false, traveled = false;
    // Multi-tap moves include selecting a source or rolling before moving.
    for (let i = 0; i < 7 && !won; i++) {
      const control = next(id, i);
      if (!control) break;
      control.click();
      await Promise.resolve(); // deliver the DOM replacement to the observer
      for (const motion of running()) {
        const { target } = motion.effect;
        if (target.matches('.mv-copy') && (!target.inert || getComputedStyle(target).pointerEvents !== 'none')) {
          throw new Error(id + ' left an interactive illustration');
        }
        animated = true;
        const first = motion.effect.getKeyframes()[0];
        if (first.transform?.startsWith('translate(')) traveled = true;
      }
      if (document.documentElement.scrollWidth > innerWidth) throw new Error(id + ' overflow');
      if (animated && (id !== 'race' || traveled)) break;
    }
    if (!saved || animated === reduced) throw new Error(id + ' save or motion failed');
    if (!reduced && ['royal', 'chess', 'draughts', 'pegs', 'race', 'frogs', 'escape', 'bones'].includes(id) && !traveled) {
      throw new Error(id + ' piece did not travel');
    }
    disconnect();
    if (root.matches('.mv-surface') || q('.mv-raised, .mv-copy') || running().length) {
      throw new Error(id + ' animation cleanup failed');
    }
    stop?.();
  }
}

process.env.MEMORY_HOST = '127.0.0.1';
const server = await serve(0);
try {
  for (const engine of process.env.WEBKIT === '1' ? [chromium, webkit] : [chromium]) {
    const browser = await engine.launch({ executablePath: engine === chromium ? process.env.CHROMIUM_PATH : undefined });
    try {
      const page = await browser.newPage({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true });
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.route('**/movement-test', route => route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1">' +
          '<link rel="stylesheet" href="/css/book.css"><main id="app" class="playing"><div class="game-area"></div></main>',
      }));
      await page.goto('http://127.0.0.1:' + server.address().port + '/movement-test');
      for (const [fa, level, reduced] of [[false, 1, false], [true, 7, false], [false, 1, true]]) {
        await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
        await page.evaluate(exercise, { ids, fa, level, reduced });
        assert.deepEqual(errors, []);
      }
      console.log(engine.name(), ids.length, 'games passed phone motion, cleanup and reduced-motion checks');
    } finally {
      await browser.close();
    }
  }
} finally {
  server.close();
}

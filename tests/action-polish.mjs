// Exercise the actual touch surfaces and saved game controllers independently
// from the shell's transitions, music and victory dialog.
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { serve } from '../tools/serve.mjs';

async function setup() {
  const games = { ...await import('/js/leisure.js'), ...await import('/js/pier.js'), ...await import('/js/fair.js') };
  const root = document.querySelector('.game-area');
  let stop;
  window.mountGame = (id, level = 1, fa = false, resume = false, adaptive = true) => {
    stop?.();
    root.replaceChildren();
    let seed = 987;
    const state = resume ? window.saved : null;
    window.saved = null;
    window.won = false;
    document.documentElement.dir = fa ? 'rtl' : 'ltr';
    document.documentElement.lang = fa ? 'fa' : 'en';
    stop = games[id]({
      root, state, level, adaptive,
      t: pair => pair[fa ? 0 : 1],
      num: n => fa ? String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]) : String(n),
      rng: () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296),
      save: value => { window.saved = structuredClone(value); },
      win: () => { window.won = true; },
    });
  };
  const list = [...(await import('/js/pier-list.js')).pierGames, ...(await import('/js/fair-list.js')).fairGames];
  for (const id of [...list.map(game => game[0]), 'bounce', 'pour', 'slide']) {
    for (const [level, fa, adaptive] of [[1,false,true],[26,true,true],[14,false,false]]) {
      mountGame(id,level,fa,false,adaptive);
      if (document.documentElement.scrollWidth > innerWidth) throw Error(id + ' overflow');
      root.querySelector('.fair-first:enabled,.pier-first:enabled,.leisure-left,.leisure-hint').click();
      if (id === 'slide' || id === 'pour') root.querySelector('.leisure-tip').click();
      if (id === 'pour') root.querySelector('.leisure-tip').click();
      if (!window.won && !window.saved) throw Error(id + ' lost move');
      if (!window.won) mountGame(id,level,fa,true,adaptive);
    }
  }
}

async function play(page) {
  const q = selector => page.locator(selector);
  const mount = id => page.evaluate(name => mountGame(name), id);
  const saved = () => page.evaluate(() => window.saved);
  async function drag(selector, dx, dy) {
    const { x, y, width, height } = await q(selector).boundingBox();
    await page.mouse.move(x + width / 2, y + height / 2);
    await page.mouse.down();
    await page.mouse.move(x + width / 2 + dx, y + height / 2 + dy, { steps:5 });
    await page.mouse.up();
  }

  await mount('orchard');
  await drag('.fair-stage', 65, 0);
  await q('.fair-pause').tap();
  assert.equal((await saved()).body[0],26);
  assert.equal((await saved()).running,false);

  await mount('slide');
  const before = await q('.leisure-tile').allTextContents();
  const side = Number(await q('.leisure-space span').first().getAttribute('data-side'));
  const dx = Math.abs(side) === 1 ? -side : 0;
  const dy = Math.abs(side) === 3 ? -side/3 : 0;
  await drag('.leisure-slider',dx*50,dy*50);
  assert.equal((await saved()).history.length,1);
  await q('.leisure-undo').tap();
  assert.deepEqual(await q('.leisure-tile').allTextContents(),before);
  await page.keyboard.press({ '-1':'ArrowLeft', '1':'ArrowRight', '-3':'ArrowUp', '3':'ArrowDown' }[dx+3*dy]);
  assert.equal((await saved()).history.length,1);

  await mount('pour');
  await q('.leisure-tube:enabled').first().tap();
  assert.equal(await q('[data-receive]').count(),2);
  await q('[data-receive]').first().tap();
  assert.equal((await saved()).history.length,1);

  await mount('bounce');
  await page.setViewportSize({ width:390, height:844 });
  await page.waitForFunction(() => {
    const scene = document.querySelector('.leisure-aim svg');
    const view = scene.viewBox.baseVal, box = scene.getBoundingClientRect();
    return view.height > 520 && Math.abs(view.height / view.width - box.height / box.width) < .005;
  });
  assert.equal(await q('.leisure-target').count(),1);
  await drag('.leisure-aim',60,-50);
  assert.ok((await saved()).angle > 0);
  await q('.leisure-hint').tap();
  assert.equal(await q('.leisure-target').count(),1);
  await q('.leisure-launch').tap();
  await q('.leisure-launch').tap();
  assert.equal(await q('.leisure-launch').innerText(),'Resume');
  // A resize mid-flight must not move the origin or change the shot.
  const paused = await q('.leisure-aim').innerHTML();
  await page.setViewportSize({ width:320, height:568 });
  await page.waitForTimeout(120);
  assert.equal(await q('.leisure-aim').innerHTML(), paused);
  await q('.leisure-launch').tap();
  await page.waitForFunction(() => window.saved.bricks.length < 3);

  await mount('harbor');
  await q('.pier-water:enabled').first().focus();
  assert.equal(await q('.pier-clue.pier-lit').count(),2);
  await mount('football');
  await drag('.pier-scene',-55,-30);
  assert.ok((await saved()).angle < 0);
  assert.ok((await q('.pier-scene polyline').getAttribute('points')).split(' ').length > 2);
  await mount('bullseye');
  await q('.pier-pad').tap();
  for (let i=0; i<6; i++) await q('.pier-pause').tap();
  await q('.pier-pad').tap();
  assert.equal((await saved()).last,5);
}

process.env.MEMORY_HOST = '127.0.0.1';
const server = await serve(0);
try {
  for (const engine of process.env.WEBKIT === '1' ? [chromium, webkit] : [chromium]) {
    const browser = await engine.launch({ executablePath: engine === chromium ? process.env.CHROMIUM_PATH : undefined });
    try {
      const page = await browser.newPage({ viewport:{ width:320,height:568 }, hasTouch:true, isMobile:true, reducedMotion:'reduce' });
      page.setDefaultTimeout(5000);
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.route('**/action-test', route => route.fulfill({
        contentType:'text/html',
        body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1">' +
          '<link rel="stylesheet" href="/css/book.css"><main id="app" class="playing"><div class="game-area"></div></main>',
      }));
      await page.goto('http://127.0.0.1:' + server.address().port + '/action-test');
      await page.evaluate(setup);
      await play(page);
      assert.deepEqual(errors,[]);
      console.log(engine.name() + ' passed 21 boards, adaptive and legacy saves, gestures, aiming and pause.');
    } finally { await browser.close(); }
  }
} finally { server.close(); }

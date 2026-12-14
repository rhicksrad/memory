// A real checkmate opens the victory miniature. Exercise its lifetime on
// a small phone, including a player who leaves before the flowers open.
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { serve } from '../tools/serve.mjs';

process.env.MEMORY_HOST = '127.0.0.1';
const server = await serve(0);
try {
  for (const engine of process.env.WEBKIT === '1' ? [chromium,webkit] : [chromium]) {
    const browser = await engine.launch({executablePath:engine===chromium?process.env.CHROMIUM_PATH:undefined});
    try {
      const page = await browser.newPage({
        viewport:{width:320,height:568}, isMobile:true, hasTouch:true, reducedMotion:'no-preference',
      });
      const errors = [];
      page.setDefaultTimeout(6500);
      page.on('pageerror',e=>errors.push(e.message));
      await page.goto('http://127.0.0.1:'+server.address().port+'/');
      await page.tap('.tile[data-game="chess"]');
      const art=page.locator('dialog[open] .miniature');
      const bloom=art.locator('.bloom');
      async function win() {
        await page.tap('.pl-hint');
        await page.tap('.pl-hint');
        await art.waitFor();
      }
      await win();
      await bloom.waitFor();
      const picture=await art.evaluate(el=>{
        const overlay=el.querySelector('.bloom');
        return {
          inert:overlay.getAttribute('aria-hidden')==='true' && getComputedStyle(overlay).pointerEvents==='none',
          clipped:overlay.clientWidth<=el.clientWidth+1 && overlay.clientHeight<=el.clientHeight+1,
          image:getComputedStyle(el).backgroundImage,
        };
      });
      assert(picture.inert && picture.clipped);
      assert.match(picture.image,/\.webp/);
      await bloom.waitFor({state:'detached',timeout:3500});
      assert.equal(await art.evaluate(el=>getComputedStyle(el).backgroundImage),picture.image);
      await page.tap('.game-dialog .primary');
      await win();
      await bloom.waitFor();
      const overlay=await bloom.elementHandle();
      await page.tap('.game-dialog .primary');
      assert(await overlay.evaluate(el=>!el.isConnected));
      await page.emulateMedia({reducedMotion:'reduce'});
      await win();
      assert.equal(await bloom.count(),0);
      assert.deepEqual(errors,[]);
      console.log(engine.name(),'miniature animation, cleanup and reduced motion passed');
    } finally {
      await browser.close();
    }
  }
} finally {
  server.close();
}

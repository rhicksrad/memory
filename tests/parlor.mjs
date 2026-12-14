// Real 320px card and word boards. Set WEBKIT=1 for both browser engines.
import { chromium, webkit } from 'playwright';
import assert from 'node:assert/strict';
import { serve } from '../tools/serve.mjs';
import { parlorGames } from '../js/parlor-list.js';

process.env.MEMORY_HOST = '127.0.0.1';
const server = await serve(0);
try {
  for (const engine of process.env.WEBKIT === '1' ? [chromium, webkit] : [chromium]) {
    const browser = await engine.launch({ executablePath: engine === chromium ? process.env.CHROMIUM_PATH : undefined });
    try {
      const page = await browser.newPage({viewport:{width:320,height:568},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      page.setDefaultTimeout(5000);
      await page.route('**/parlor-fixture', route => route.fulfill({
        contentType:'text/html', body:`<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1">
          <link rel="stylesheet" href="css/book.css"><div id="app" class="playing"><main class="game-area"></main></div>`,
      }));
      await page.goto('http://127.0.0.1:'+server.address().port+'/parlor-fixture');
      await page.evaluate(async () => {
        const games = await import('./js/parlor.js');
        const root = document.querySelector('main');
        let cleanup;
        window.deal = (id, level, lang, state=null) => {
          cleanup?.();
          let seed=level;
          for(const c of id) seed=Math.imul(seed ^ c.charCodeAt(0),16777619);
          document.documentElement.dir=lang?'ltr':'rtl';
          document.documentElement.lang=lang?'en':'fa';
          window.saved=state;
          window.wins=0;
          cleanup=games[id]({
            root,level,state,t:pair=>pair[lang],num:n=>n.toLocaleString(lang?'en':'fa'),
            rng:()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/2**32,
            save:data=>{ window.saved=structuredClone(data); },
            win:()=>window.wins++,sound:()=>{},
          });
        };
      });

      for (const [id] of parlorGames) {
        await page.evaluate(id => window.deal(id,1,1),id);
        await page.tap('.pl-first:enabled');
        assert(await page.evaluate(()=>window.saved?.s), id+' should persist the first move');
        for (const level of [1,5,12,25]) for (const lang of [0,1]) {
          const result = await page.evaluate(async ([id,level,lang]) => {
            const get = selector=>document.querySelector(selector);
            const snapshot = ()=>JSON.stringify([...document.querySelectorAll('main button')]
              .map(b=>[b.textContent,b.disabled,b.getAttribute('aria-label'),b.className]));
            window.deal(id,level,lang);
            await document.fonts.ready;
            if(document.documentElement.scrollWidth>innerWidth) return 'horizontal overflow';
            if(id==='finder' && getComputedStyle(get('.pl-word .pl-tiles')).direction!==document.documentElement.dir)
              return 'word grid reads backwards';
            const initial=snapshot();
            get('.pl-first').click();
            const first=snapshot(), saved=window.saved;
            if(get('.pl-undo:enabled')){
              get('.pl-undo').click();
              if(snapshot()!==initial) return 'undo';
            }
            window.deal(id,level,lang,saved);
            if(first!==snapshot()) return 'restore';
            // Continue in the opposite interface language. A running word round
            // retains the alphabet of the original deal until the next level.
            window.deal(id,level,1-lang,saved);
            for(let i=0;i<160&&!window.wins;i++){
              const next=get('.pl-hint:enabled') ||
                get('.pl-felt button:enabled') ||
                get('.pl-board > .pl-row:last-child button:enabled:not(.pl-undo)');
              if(!next) return 'no available move';
              next.click();
            }
            if(window.wins!==1||!get('.pl-board').inert) return 'unfinished '+get('.pl-prompt').textContent;
            return 'ok';
          },[id,level,lang]);
          assert.equal(result,'ok',id+' level '+level+' language '+lang+' '+result);
        }
      }
      assert.deepEqual(errors,[]);
      console.log(engine.name(),'parlor games, 120 bilingual playthroughs at 320px passed');
    } finally {
      await browser.close();
    }
  }
} finally {
  server.close();
}

// Swipes, taps, key navigation, safe interruption and a complete garden.
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { serve } from '../tools/serve.mjs';
import { gardenHint, gardenSwap } from '../js/shiraz-engine.js';

process.env.MEMORY_HOST='127.0.0.1';
const server=await serve(0);
try {
  for(const engine of process.env.WEBKIT==='1'?[chromium,webkit]:[chromium]){
    const browser=await engine.launch({executablePath:engine===chromium?process.env.CHROMIUM_PATH:undefined});
    try {
      const page=await browser.newPage({viewport:{width:320,height:568},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.setDefaultTimeout(5000);
      await page.addInitScript(()=>localStorage.setItem('story-v1-garden',JSON.stringify({music:false,effects:false,lang:1})));
      await page.goto('http://127.0.0.1:'+server.address().port+'/');
      const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('arcade-v1-garden-shiraz'))?.state);
      const play=async()=>{
        await page.locator('.tile[data-game=shiraz]').evaluate(el=>el.click());
        await page.waitForSelector('.shz-grid');
      };
      await play();
      const cell=i=>page.locator('.shz-piece').nth(i);
      const tap=i=>cell(i).tap();
      const point=async i=>{
        const box=await cell(i).boundingBox();
        const minimum=await page.locator('.shz-piece').count()===81?29:43.9;
        assert.ok(box.width>=minimum&&box.height>=minimum);
        return [box.x+box.width/2,box.y+box.height/2];
      };
      const fit=async()=>{
        const dims=await page.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight]);
        assert.ok(dims[0]<=320&&dims[1]<=569,dims.join(' x '));
      };
      await fit();
      await page.tap('.shz-hint');
      const goal=await saved(), start=goal.s, [a,b]=goal.hint;
      assert.deepEqual([a,b],gardenHint(start));
      const expected=gardenSwap(start,a,b).state;
      assert.equal(await page.locator('.shz-piece').count(),81);
      const undo=async()=>{
        await page.tap('.shz-undo');
        assert.deepEqual((await saved()).s,start);
      };
      await page.mouse.move(...await point(a));
      await page.mouse.down();
      await page.mouse.move(...await point(b),{steps:7});
      await page.mouse.up();
      assert.deepEqual((await saved()).s,expected);
      await page.tap('.shz-size');
      const small=(await saved()).s;
      assert.equal(small.tiles.length,42);
      assert.equal(expected.collected,small.collected);
      assert.equal(expected.score,small.score);
      assert.equal(expected.moves,small.moves);
      assert.equal(await page.locator('.shz-piece').count(),42);
      await point(2);
      await fit();
      await page.tap('header .language');
      assert.deepEqual((await saved()).s,small);
      await page.tap('.shz-undo');
      assert.equal(await page.locator('.shz-piece').count(),81);
      assert.equal(await page.locator('html').getAttribute('dir'),'rtl');
      await fit();
      assert.deepEqual((await saved()).s,expected);
      await undo();
      await tap(a);await tap(b);
      assert.deepEqual((await saved()).s,expected);
      await undo();
      const bad=start.tiles.findIndex((_,i)=>i%start.cols!==start.cols-1&&!gardenSwap(start,i,i+1));
      await tap(bad);await tap(bad+1);
      assert.deepEqual((await saved()).s,start);
      await page.tap('.shz-mix');
      const mixed=(await saved()).s;
      assert.equal(mixed.score,0);
      assert.equal(mixed.moves,0);
      assert.notDeepEqual(mixed.tiles,start.tiles);
      await undo();
      await cell(a).focus();
      await page.keyboard.press('Enter');
      await page.keyboard.press(b===a+1?'ArrowRight':'ArrowDown');
      await page.keyboard.press('Enter');
      assert.deepEqual((await saved()).s,expected);
      await undo();
      await page.emulateMedia({reducedMotion:'no-preference'});
      await tap(a);await tap(b);
      await page.waitForSelector('.shz-grid[aria-busy=true]');
      await page.locator('header .home').evaluate(b=>b.click());
      await play();
      assert.deepEqual((await saved()).s,expected);
      await undo();
      await tap(a);await tap(b);
      await page.waitForSelector('.shz-reward',{state:'attached'});
      await page.waitForSelector('.shz-toast b');
      await undo();
      assert.equal(await page.locator('.shz-reward,.shz-grid[aria-busy]').count(),0);
      await tap(a);await tap(b);
      await tap(0); // Settle, without using the same tap to start a new move.
      assert.equal(await page.locator('.shz-grid[aria-busy],.shz-piece[aria-pressed=true]').count(),0);
      assert.deepEqual((await saved()).s,expected);
      await undo();
      await tap(a);await tap(b);
      await page.waitForSelector('.shz-grid:not([aria-busy])');
      assert.equal(await page.locator('.shz-reward').count(),0);
      await fit();
      assert.deepEqual(await page.locator('.shz-piece').evaluateAll(nodes=>nodes.map(n=>+n.dataset.kind)),expected.tiles);
      await page.emulateMedia({reducedMotion:'reduce'});
      await page.waitForFunction(()=>matchMedia('(prefers-reduced-motion:reduce)').matches);
      const wins=await page.evaluate(()=>{
        const ask=document.querySelector('.shz-hint');
        for(let k=0;k<60&&!document.querySelector('.game-area').inert;k++)ask.click();
        return JSON.parse(localStorage.getItem('arcade-v1-garden-shiraz')).level;
      });
      assert.equal(wins,2);
      await page.waitForSelector('.game-dialog[open]');
      assert.deepEqual(errors,[]);
      // Play a full six-symbol garden at the highest challenge using taps.
      await page.locator('.game-dialog .primary').click();
      await page.locator('.level').click();
      await page.locator('.level-picker button').last().click();
      await page.locator('.shz-grid').waitFor();
      const count=await page.evaluate(async()=>{
        const {gardenHint}=await import('./js/shiraz-engine.js');
        const nodes=[...document.querySelectorAll('.shz-piece')];
        let turns=0;
        while(turns++<40){
          const tiles=nodes.map(p=>+p.dataset.kind);
          const [i,j]=gardenHint({cols:9,tiles});
          nodes[i].click();nodes[j].click();
          if(document.querySelector('.game-area').inert)return turns;
        }
        return 0;
      });
      assert.ok(count>0);
      assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('arcade-v1-garden-shiraz')).level),26);
      console.log(engine.name(),'Shiraz Garden gestures, shuffle, interrupted cascade, undo and full win passed');
    }finally{await browser.close();}
  }
}finally{server.close();}

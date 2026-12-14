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

      // Exercise real pointer capture and hit testing, including the wrong suit.
      await page.evaluate(()=>window.deal('solitaire',1,1));
      const drag = async to => {
        const from = await page.locator('[data-options~="11"]').first().boundingBox();
        const target = await page.locator('.pl-home[data-target="'+to+'"]').boundingBox();
        await page.mouse.move(from.x+from.width/2,from.y+from.height/2);
        await page.mouse.down();
        await page.mouse.move(target.x+target.width/2,target.y+target.height/2,{steps:8});
        await page.mouse.up();
      };
      await drag(10);
      assert.equal(await page.evaluate(()=>window.saved),null);
      await drag(11);
      const banked=await page.evaluate(()=>window.saved?.s);
      assert.equal(banked?.home[3],1);
      assert.equal(banked.moves,1);
      assert.equal(await page.locator('.pl-points b').innerText(),'15');
      await page.tap('.pl-undo');
      assert.equal(await page.evaluate(()=>window.saved.s.moves),0);
      await page.tap('.kl-redo');
      assert.deepEqual(await page.evaluate(()=>window.saved.s),banked);
      // A legal detour that used to make Hint cycle the pack forever.
      // A rewind needs a second tap and every move can still be redone.
      const recovery=await page.evaluate(async()=>{
        const {klondikeDeal,playCard}=await import('./js/klondike.js');
        let seed=92235;
        const s=klondikeDeal(2,()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
        const history=[];
        const moves=[[4,4,3],[0,0,1],[3,3,0],[3,2,1],[6,6,3],[6,5,9],'draw','draw',
          [7,1,10],'draw','draw',[7,2,2],[4,3,2],[6,4,4],[6,3,5],[6,2,2],[5,6,4],'draw'];
        for(const move of moves){
          history.push(structuredClone(s));
          if(!playCard(s,move))throw Error('Invalid test move');
        }
        deal('solitaire',2,1,{level:2,id:'solitaire',history,s});
        const click=sel=>document.querySelector(sel).click();
        click('.pl-hint');
        const unchanged=JSON.stringify(saved.s)===JSON.stringify(s);
        click('.pl-hint');
        const back=saved.s.moves;
        for(let i=0;i<5;i++)click('.kl-redo');
        return {unchanged,back,restored:JSON.stringify(saved.s)===JSON.stringify(s)};
      });
      assert.deepEqual(recovery,{unchanged:true,back:13,restored:true});
      // Drag an entire face-up Klondike run. Its last card has no legal
      // destination by itself, but must be lifted with the head.
      const point=async (selector,top=false)=>{
        const {x,y,width,height}=await page.locator(selector).first().boundingBox();
        return [x+width/2,y+(top?8:height/2)];
      };
      const moveCards=async (from,to,count=1)=>{
        await page.mouse.move(...await point(from,true));
        await page.mouse.down();
        await page.mouse.move(...await point(to),{steps:8});
        assert.equal(await page.locator('.kl-lift').count(),count);
        assert.equal(await page.locator('.kl-aim').count()>0,true);
        await page.mouse.up();
        assert.equal(await page.locator('.kl-lift,.kl-aim').count(),0);
      };
      await page.evaluate(()=>deal('solitaire',1,1,{level:1,id:'solitaire',history:[],
        s:{stacks:[[5,17,3],[19],[],[],[],[],[]],home:[0,0,0,0],hidden:[0,0,0,0,0,0,0],
          pack:Array.from({length:52},(_,i)=>i).filter(c=>![5,17,3,19].includes(c)),waste:[],moves:0}}));
      await moveCards('[data-from="0"][data-index="0"]','[data-target="1"]',3);
      assert.deepEqual(await page.evaluate(()=>saved.s.stacks[1]),[19,5,17,3]);
      for(const id of ['spider','freecell']){
        await page.evaluate(id=>deal(id,1,0),id);
        let from,to;
        if(id==='spider'){
          await page.tap('.pl-hint');
          from='.pl-chosen';
          to='.kl-drop button:last-child';
        }else{
          from='[data-options~="6"]:not(.pl-ready)';
          to='[data-target="6"]';
        }
        const count=await page.locator(from).first().evaluate(node=>{
          let size=1;
          while((node=node.nextElementSibling))size++;
          return size;
        });
        await moveCards(from,to,count);
        assert.equal(await page.evaluate(()=>saved.s.moves),1,id);
        assert.equal(await page.evaluate(()=>saved.s.selected),null);
        await page.tap('.pl-undo');
        assert.equal(await page.evaluate(()=>saved.s.moves||0),0,id);
        assert.equal(await page.locator('.pl-chosen').count(),0);
      }
      for(const lang of [0,1]){
        // In Farsi a horizontal stroke begins on the right. Test either end.
        for(const reverse of [false,true]){
          const ends=await page.evaluate(async lang=>{
            const {wordDeal}=await import('./js/parlor.js');
            const s=wordDeal('finder',1,()=>.25,lang);
            deal('finder',1,lang,{id:'finder',level:1,s,history:[]});
            return [s.start,s.start+(s.word.length-1)*s.step];
          },lang);
          if(reverse)ends.reverse();
          const [a,b]=ends.map(i=>'.pl-word .pl-tiles button:nth-child('+(i+1)+')');
          await page.mouse.move(...await point(a));await page.mouse.down();
          await page.mouse.move(...await point(b),{steps:7});
          assert.ok(await page.locator('.pl-tracing').count()>=3);
          await page.mouse.up();
          assert.equal(await page.evaluate(()=>wins),1);
        }
      }
      // A full party has 12 different outfits. Each set of clues must
      // narrow to exactly one guest and work after a mistaken guess.
      for(const lang of [0,1]) {
        const checked=await page.evaluate(lang=>{
          window.deal('portraits',25,lang);
          const all=sel=>Array.from(document.querySelectorAll(sel));
          const match=()=>{
            const clues=all('.pl-clue').map(b=>b.textContent).join(' · ');
            return all('.pl-guest').filter(b=>b.getAttribute('aria-label').endsWith(' · '+clues));
          };
          if(new Set(all('.pl-guest').map(b=>b.getAttribute('aria-label').split(' · ').slice(1).join())).size!==12)return 'outfits';
          all('.pl-guest').find(b=>!match().includes(b)).click();
          if(all('.pl-guest:disabled').length!==1)return 'miss';
          document.querySelector('.pl-undo').click();
          if(all('.pl-guest:disabled').length)return 'undo';
          document.querySelector('.pl-hint').click();
          if(!all('.pl-guest:disabled').length)return 'hint';
          for(let k=0;k<4;k++){
            const answer=match();
            if(answer.length!==1||answer[0].disabled)return 'clues';
            answer[0].click();
          }
          return window.wins;
        },lang);
        assert.equal(checked,1);
      }

      for (const [id] of parlorGames) {
        await page.evaluate(id => window.deal(id,1,1),id);
        await page.tap('.pl-first:enabled');
        assert(await page.evaluate(()=>window.saved?.s), id+' should persist the first move');
        for (const level of [1,5,12,25,26]) for (const lang of [0,1]) {
          const result = await page.evaluate(async ([id,level,lang]) => {
            const get = selector=>document.querySelector(selector);
            const snapshot = ()=>JSON.stringify([...document.querySelectorAll('main button:not(.kl-redo)')]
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
              if(id==='solitaire'){
                if(!get('.kl-redo:enabled'))return 'missing redo';
                get('.kl-redo').click();
                if(snapshot()!==first)return 'redo';
              }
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
      console.log(engine.name(),'parlor games, 150 bilingual playthroughs at 320px passed');
    } finally {
      await browser.close();
    }
  }
} finally {
  server.close();
}

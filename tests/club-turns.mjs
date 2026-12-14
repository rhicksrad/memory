// Legal pointer play, canceled gestures and undo across a mid-turn reload.
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { serve } from '../tools/serve.mjs';

async function exercise(page) {
  const mount = (id,level=1,state=null,seed=.34)=>page.evaluate(args=>openRound(...args),[id,level,state,seed]);
  const saved = ()=>page.evaluate(()=>window.saved);
  const click = selector=>page.locator(selector).first().evaluate(el=>el.click());
  const tap = async selector=>{
    const point=await page.locator(selector).first().evaluate(el=>{
      el.scrollIntoView({block:'center'});
      const r=el.getBoundingClientRect();
      return {x:r.left+r.width/2,y:r.top+r.height/2};
    });
    await page.touchscreen.tap(point.x,point.y);
  };
  const move = async locator=>{
    const {x,y,width,height}=await locator.boundingBox();
    await page.mouse.move(x+width/2,y+height/2,{steps:4});
  };
  const drag = async (from,to)=>{
    await move(from);
    await page.mouse.down();
    await move(to);
    await page.mouse.up();
  };

  for (const level of [1,26]) {
    for (const id of ['noughts','sow','capture','knights','queens','bones','frogs','race','dice']) {
      await mount(id,level);
      await tap(id==='dice'?'.club-category':'.club-first');
      const moved=await saved();
      assert.equal(moved?.position.ply,1,id+' tap');
      assert.equal(moved.history.length,1);
      await mount(id,level,moved);
      await page.clock.runFor(550);
      await tap('.club-undo');
      assert.deepEqual((await saved()).position,moved.history[0],id+' restore then undo');
    }
    for (const id of ['draughts','pegs','mill']) {
      const {from,to,position}=await mount(id,level);
      const cell=i=>page.locator('[data-cell="'+i+'"]');
      await drag(cell(from),cell(position.board.findIndex((v,i)=>v&&i!==from)));
      assert.equal(await saved(),null,id+' invalid drag must not select or move');
      await drag(cell(from),cell(to));
      const moved=await saved();
      assert.equal(moved?.position.ply,position.ply+1,id+' drag');
      assert.equal(moved.history.length,1);
      await mount(id,level,moved);
      await click('.club-undo');
      await page.clock.runFor(600);
      assert.deepEqual((await saved()).position,position,id+' must cancel the delayed move');
    }
    for (const id of ['four','reversi','boxes']) {
      await mount(id,level);
      if (id==='boxes') {
        const dot=i=>page.locator('.table-dot').nth(i);
        const n=level===1?3:5;
        await drag(dot(0),dot(n+1));
        assert.equal(await saved(),null);
        await drag(dot(n),dot(0));
        assert.deepEqual((await saved())?.moves,[n*(n-1)]);
        await click('.table-undo');
        await drag(dot(1),dot(0));
        assert.deepEqual((await saved()).moves,[0]);
      } else {
        await click('.table-suggest');
        await click('[data-suggested]');
      }
      const pending=await saved();
      assert.equal(pending.moves.length,1);
      await page.clock.runFor(540);
      const response=await saved();
      assert.equal(response.moves.length,2);
      await mount(id,level,pending,.99);
      await page.clock.runFor(540);
      assert.deepEqual(await saved(),response,id+' resume rerolled a reply');
      await click('.table-undo');
      assert.deepEqual((await saved()).moves,[]);
      await click('[data-index="'+pending.moves[0]+'"]');
      await page.clock.runFor(540);
      assert.deepEqual(await saved(),response,id+' undo rerolled a reply');
    }

    await mount('royal',level);
    const square=i=>page.locator('[data-square="'+i+'"]');
    await drag(square(52),square(28));
    assert.equal(await saved(),null);
    await drag(square(52),square(36));
    assert.equal((await saved()).positions.length,2);
    await page.clock.runFor(150);
    assert.equal((await saved()).positions.length,3);
    await click('.royal-undo');
    assert.equal((await saved()).positions.length,1);

    await mount('rally',level);
    const table=await page.locator('.club-field').boundingBox();
    await page.touchscreen.tap(table.x+table.width*.8,table.y+table.height*.75);
    assert.ok((await saved()).position.bottom>220,'touch should position the paddle');
    await click('.club-left');
    const before=await saved();
    await click('.club-first');
    await click('.club-first');
    assert.equal(await page.locator('.club-right').isDisabled(),true);
    await page.keyboard.press('ArrowRight');
    await click('.club-first');
    assert.equal((await saved()).position.bottom,before.position.bottom);

    for (const id of ['pockets','curls']) {
      await mount(id,level);
      const field=page.locator('.club-field');
      const rect=await field.boundingBox();
      await page.touchscreen.tap(rect.x+rect.width*.35,rect.y+rect.height*.4);
      const aim=await saved();
      assert.ok(aim.position.angle<0);
      await click('.club-first');
      await page.clock.runFor(190);
      await click('.club-first');
      const paused=await saved();
      assert.equal(paused.position.active,true);
      await mount(id,level,paused);
      await click('.club-first');
      await page.clock.runFor(id==='curls'?5200:3200);
      assert.equal((await saved()).position.active,false);
      if (!(await saved()).position.result) {
        await click('.club-undo');
        assert.deepEqual((await saved()).position,aim.position);
      }
    }
  }
}

process.env.MEMORY_HOST='127.0.0.1';
const server=await serve(0);
try {
  for (const engine of process.env.WEBKIT==='1'?[chromium,webkit]:[chromium]) {
    const browser=await engine.launch({executablePath:engine===chromium?process.env.CHROMIUM_PATH:undefined});
    try {
      const page=await browser.newPage({viewport:{width:320,height:568},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
      page.setDefaultTimeout(2500);
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      await page.route('**/turn-test',route=>route.fulfill({contentType:'text/html',body:
        '<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/css/book.css"><main class="game-area"></main>'}));
      await page.goto('http://127.0.0.1:'+server.address().port+'/turn-test');
      await page.clock.install({time:new Date('2025-01-01T12:00:00Z')});
      await page.clock.pauseAt(new Date('2025-01-01T12:00:01Z'));
      await page.evaluate(async()=>{
        const games=Object.assign({},...await Promise.all(['club','table','royal'].map(id=>import('/js/'+id+'.js'))));
        const root=document.querySelector('main');
        let stop;
        window.openRound=(id,level,state,seed)=>{
          stop?.();
          window.saved=null;
          const fa=level>1;
          document.documentElement.dir=fa?'rtl':'ltr';
          let start;
          if (!state&&['draughts','mill','pegs'].includes(id)) {
            const position=games.clubRound(id,level,()=>seed);
            if(id==='mill') for(const move of [0,1,2,4,3,5]) games.clubAct(position,move);
            const [from,to]=games.clubMoves(position)[0];
            start={from,to,position};
            state={position,history:[]};
          }
          stop=games[id]({root,level,state,rng:()=>seed,t:p=>p[fa?0:1],num:n=>n.toLocaleString(fa?'fa':'en'),
            save:value=>{window.saved=structuredClone(value);},win(){}});
          scrollTo(0,0);
          return start;
        };
      });
      await exercise(page);
      assert.deepEqual(errors,[]);
      console.log(engine.name(),'club, table and chess turns passed at levels 1 and 26');
    } finally {await browser.close();}
  }
} finally {server.close();}

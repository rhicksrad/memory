// Play both the first and hardest variants through the actual controllers.
// Advance frames manually so a slow CI runner can't change the player's timing.
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { serve } from '../tools/serve.mjs';
import { fairGames } from '../js/fair-list.js';
import { pierGames } from '../js/pier-list.js';

async function setup() {
  const games = { ...await import('/js/leisure.js'), ...await import('/js/pier.js'), ...await import('/js/fair.js') };
  const root = document.querySelector('.game-area');
  const q = selector => root.querySelector(selector);
  const frames = new Map();
  let now = 0, seq = 0;
  window.requestAnimationFrame = f => { frames.set(++seq,f); return seq; };
  window.cancelAnimationFrame = i => frames.delete(i);
  function tick(n=1) {
    for (let i=0; i<n; i++) {
      now += 50;
      const callbacks = [...frames.values()];
      frames.clear();
      for (const f of callbacks) f(now);
    }
  }
  window.playRound = ({id,level}) => {
    let stop, saved, wins=0, actions=0;
    const fa = level > 1;
    const fail = message => { throw Error(id+' '+level+' '+message+' '+root.innerText); };
    function press(key) {
      const button = q(String(key).startsWith('.') ? key : '[data-move="'+key+'"]');
      if (!button || button.hidden || button.disabled) fail('unavailable '+key);
      if (++actions>500) fail('too many actions');
      button.click();
    }
    function rng() {
      let x = level;
      for (const c of id) x = Math.imul(x ^ c.charCodeAt(0),16777619);
      return () => ((x = Math.imul(x,1664525)+1013904223) >>> 0)/2**32;
    }
    function open(state=null) {
      stop?.();
      if (frames.size) fail('leaked frames');
      saved=null;
      root.replaceChildren();
      document.documentElement.dir=fa?'rtl':'ltr';
      document.documentElement.lang=fa?'fa':'en';
      stop=games[id]({
        root,level,state,adaptive:true,rng:rng(),
        t:p=>p[fa?0:1],num:n=>n.toLocaleString(fa?'fa':'en'),
        save:value=>{ saved=JSON.parse(JSON.stringify(value)); },
        win:()=>wins++,
      });
      if (document.documentElement.scrollWidth>innerWidth) fail('overflow');
    }
    function checkpoint() { window.dispatchEvent(new Event('pagehide')); }
    function until(condition,limit=200) {
      for (let i=0; i<limit && !wins && !condition(); i++) tick();
      if (!wins && !condition()) fail('stalled');
    }
    function resume(key, position) {
      const start = position(saved);
      tick(6);
      document.querySelector('.language').click();
      const before = position(saved);
      if (before===start) fail('stale position at checkpoint');
      open(saved);
      tick(8);
      if (saved) fail('moved during restore');
      press(key);
      if (position(saved)!==before) fail('position changed across reload');
    }
    open();
    const g=q('.fair') && games.fairRound(id,level,rng());
    switch (id) {
      case 'bounce':
        press('.leisure-launch'); tick(5); press('.leisure-hint');
        if (saved.shot || q('.leisure-left').disabled) fail('failed to recall');
        for (let n=0;n<18 && !wins;n++) {
          press('.leisure-hint');
          const count=saved.bricks.length;
          press('.leisure-launch');
          if (!n) resume('.leisure-launch',s=>JSON.stringify(s.shot.body));
          until(()=>!q('.leisure-left').disabled,700);
          if (!wins && saved.bricks.length>=count) fail('hint missed');
        }
        break;
      case 'pour':
        // A long unsolved detour can exhaust the bounded undo history.
        open({kind:id,level,history:[],plan:null,tubes:[
          [0,1,1,1],[0,5],[1,3,3,3],[2,2,2],[4,3,2],[4,5,5,5],[4,4],[0,0],
        ]});
        press('.leisure-hint');
        if (q('.leisure-tip') || !q('.leisure-status').textContent.includes(fa?'از نو':'Restart')) fail('unusable undo hint');
        open();
        // Fall through to solve the generated puzzle using normal hints.
      case 'slide':
        while(!wins) press('.leisure-hint');
        break;
      case 'harbor':
        while(!wins) { press('.pier-hint'); press('.pier-water[data-hint]'); }
        break;
      case 'football':
        press('.pier-plus');
        const angle=saved.angle;
        press('.pier-minus');
        if (saved.angle!==angle-1) fail('angle nudge');
        press('.pier-hint'); press('.pier-main');
        resume('.pier-main',s=>s.traveled);
        tick(140);
        break;
      case 'bullseye':
        press('.pier-step'); press('.pier-main');
        resume('.pier-main',s=>s.phase);
        until(()=>q('.pier-main').dataset.points==='5');
        press('.pier-main'); press('.pier-step');
        while(!wins) {
          press('.pier-main');
          for(let i=0;i<6;i++) press('.pier-pause');
          press('.pier-main');
          if (saved.last!==5) fail('gold center');
        }
        break;
      case 'sails': case 'catch':
        for (const [score,lanes] of g.routes.entries()) {
          press(lanes[0]);
          if (!score) resume('pause',s=>s.y);
          until(()=>saved.score>score);
        }
        break;
      case 'stack': case 'orbit':
        press('go');
        while(!wins) { until(()=>q('.fair-ready')); press('go'); }
        break;
      case 'roll':
        press(1);
        until(()=>{ checkpoint(); return saved.x>=g.mid; });
        press('brake'); press(2);
        until(()=>!saved.running);
        if (!wins) { press(1); tick(100); }
        break;
      case 'flutter':
        press('go');
        for(let n=0;n<1400 && !wins;n++){
          tick(); checkpoint();
          if (!wins && saved.y>g.centres[saved.score]+19 && saved.vy>-60) press('go');
        }
        break;
      case 'clouds':
        for (const row of g.rows.slice(1)) { press(row[0]); tick(10); }
        break;
      case 'sand':
        for (const target of g.targets) {
          let col=0;
          for(let i=0;i<g.route(g.initial).length-1;i++) {
            const k=i*(i+1)/2+col;
            if ((saved||g.initial).gates[k]!==Number(col<target)) press(k);
            col+=(saved||g.initial).gates[k];
          }
          press('release'); until(()=>!saved.running);
        }
        break;
      case 'orchard':
        // Follow a loop which visits every cell, never crossing the tail.
        const path=[0,1,2,3,4,5,6,7];
        for(let x=7;x>=0;x--) for(let i=1;i<=6;i++) path.push(x+8*(x%2?i:7-i));
        while(!wins) {
          const head=(saved||g.initial).body[0];
          press([-8,1,8,-1].indexOf(path[(path.indexOf(head)+1)%56]-head));
        }
        break;
      case 'paint':
        while(!wins) { press('hint'); press('.fair-tip'); }
        break;
      case 'shapes':
        press(23);
        while(!wins) {
          const cells=g.shape(saved);
          const plan=cells.length===2?[20,22]:cells[2][1]?[15,17,18]:[20,23];
          for(const cell of plan) if(!wins) press(cell);
        }
        break;
      case 'fruit':
        while(!wins) {
          const {bins,turn}=saved||g.initial;
          const fruit=g.order[turn%g.order.length];
          let i=bins.findIndex(b=>b.at(-1)===fruit);
          if(i<0)i=bins.findIndex(b=>b.length<5 && b.at(-1)>fruit);
          if(i<0)i=bins.findIndex(b=>!b.length);
          press(i);
        }
        break;
      case 'chimes':
        press('play'); tick(4); open(saved);
        press('play'); tick(190);
        for(const key of g.melody) press(key);
        break;
      case 'echo':
        for(let i=0;i<g.goal;i++) { press(g.cards.indexOf(i)); press(g.cards.lastIndexOf(i)); }
        break;
      case 'balloons':
        for(let i=1;i<=g.goal;i++) press(g.values.indexOf(i));
        break;
    }
    tick(3);
    if (wins!==1) fail('expected one win, saw '+wins);
    stop?.();
    if (frames.size) fail('frames after unmount');
  };
}

const ids=[...fairGames,...pierGames].map(([id])=>id).concat('slide','pour','bounce');
process.env.MEMORY_HOST='127.0.0.1';
const server=await serve(0);
try {
  for(const engine of process.env.WEBKIT==='1'?[chromium,webkit]:[chromium]) {
    const browser=await engine.launch({ executablePath:engine===chromium?process.env.CHROMIUM_PATH:undefined });
    try {
      const page=await browser.newPage({viewport:{width:320,height:568},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      await page.route('**/rounds',route=>route.fulfill({
        contentType:'text/html',
        body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1">'+
          '<link rel="stylesheet" href="/css/book.css"><div id="app" class="playing">'+
          '<header><button class="language">English</button></header><main><div class="game-area"></div></main></div>',
      }));
      await page.goto('http://127.0.0.1:'+server.address().port+'/rounds');
      await page.evaluate(setup);
      for(const level of [1,26]) {
        if(level===26) await page.setViewportSize({width:390,height:844});
        for(const id of ids) await page.evaluate(args=>playRound(args),{id,level});
        assert.deepEqual(errors,[]);
        console.log(engine.name(),ids.length,'games won at challenge',level);
      }
    } finally { await browser.close(); }
  }
} finally { server.close(); }

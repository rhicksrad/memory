import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fairGames} from '../js/fair-list.js';
import * as fair from '../js/fair.js';

const random=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/2**32;
const round=(id,level)=>fair.fairRound(id,level,random(33*level+17));
const levels=[1,2,3,4,5,6,7,8,9,10,12,14,16,17,20,21,23,25,30,38,50,100,222,999];
const travel=(game,s,steer=()=>{})=>{
  for(let i=0;i<3200&&s.score<game.goal;i++){
    steer(i);
    if(!s.running)break;
    game.tick(s,.04);
  }
};

test('every fair game has a bilingual entry and a reproducible, serializable board',()=>{
  assert.equal(new Set(fairGames.map(([id])=>id)).size,15);
  for(const [id,title,help] of fairGames){
    assert.equal(typeof fair[id],'function');
    assert(title.every(Boolean)&&help.every(Boolean));
    for(const n of [1,5,25,127]){
      const game=round(id,n);
      assert.deepEqual(JSON.parse(JSON.stringify(game)),JSON.parse(JSON.stringify(round(id,n))));
    }
  }
});

function shortestTurn(s){
  const paths=new Map([[s.body[0],null]]);
  for(const [i,first] of paths){
    for(const [d,j] of [i-8,i%8===7?-1:i+1,i+8,i%8===0?-1:i-1].entries()){
      if(j<0||j>=56||s.body.slice(0,-1).includes(j)||paths.has(j))continue;
      if(j===s.apple)return first??d;
      paths.set(j,first??d);
    }
  }
  // Follow the opening left by the moving tail in a temporary pocket.
  return [...paths.values()][1];
}

test('orchard grows only when fed and can back out of a blocked turn',()=>{
  for(const n of levels){
    const g=round('orchard',n),s=g.initial;
    g.press(s,0);g.press(s,'undo');
    assert.deepEqual(s.body,[25,24]);
    for(let i=0;i<150&&s.score<g.goal;i++){
      const d=shortestTurn(s);
      assert(d!==undefined);
      g.press(s,d);
      assert.equal(s.body.length,s.score+2);
      assert.equal(new Set(s.body).size,s.body.length);
    }
    assert.equal(s.score,g.goal);
  }
});

test('all generated paint paths are coverable from every stopping place',()=>{
  for(let n=1;n<=120;n++){
    const g=round('paint',n),s=g.initial;
    const first=g.hint(s);
    g.press(s,first);g.press(s,'undo');
    assert.deepEqual(s.painted,[0]);
    for(let i=0;i<260&&s.score<g.goal;i++){
      g.press(s,'hint');
      assert(Number.isInteger(s.tip));
      g.press(s,s.tip);
      assert(!s.miss);
    }
    assert.equal(s.score,g.goal);
  }
});

test('each cloud course and sand gate tree has a route to every target',()=>{
  for(const n of levels){
    const g=round('clouds',n),s=g.initial;
    for(let i=1;i<=g.goal;i++)g.press(s,g.rows[i][0]);
    assert.equal(s.score,g.goal);
    const sand=round('sand',n),a=sand.initial;
    sand.press(a,'release');travel(sand,a);assert(a.miss&&a.score===0);
    for(const j of sand.targets){
      let at=0;
      for(let i=0;i<sand.route(a).length-1;i++){
        const k=i*(i+1)/2+at;
        if(a.gates[k]!==Number(at<j))sand.press(a,k);
        at+=a.gates[k];
      }
      assert.equal(sand.route(a).at(-1),j);
      sand.press(a,'release');travel(sand,a);
    }
    assert.equal(a.score,sand.goal);
  }
});

test('every fruit recipe can merge to its goal and all shape packets can clear lines',()=>{
  for(let n=1;n<=100;n++){
    const fruit=round('fruit',n),s=fruit.initial;
    fruit.press(s,0);fruit.press(s,'undo');
    assert.deepEqual(s.bins,[[0],[],[],[],[]]);
    while(s.score<fruit.goal&&s.turn<70){
      const v=fruit.order[s.turn%fruit.order.length];
      let i=s.bins.findIndex(b=>b.at(-1)===v);
      if(i<0)i=s.bins.findIndex(b=>b.length<5&&b.at(-1)>v);
      if(i<0)i=s.bins.findIndex(b=>!b.length);
      assert(i>=0);
      fruit.press(s,i);
    }
    assert.equal(s.score,fruit.goal);
    const shape=round('shapes',n),a=shape.initial;
    assert(!shape.fit(a,24));
    shape.press(a,'turn');
    assert(shape.fit(a,4));
    for(let i=0;i<3;i++)shape.press(a,'turn');
    shape.press(a,23);shape.press(a,'undo');shape.press(a,23);
    for(let i=0;i<10&&a.score<shape.goal;i++){
      const cells=shape.shape(a);
      const plan=cells.length===2?[20,22]:cells[2][1]?[15,17,18]:[20,23];
      for(const cell of plan){
        assert(shape.fit(a,cell));
        shape.press(a,cell);
      }
    }
    assert.equal(a.score,shape.goal);
  }
});

test('chimes play their exact melody, wrong taps preserve progress, pairs and balloons finish',()=>{
  for(const n of levels){
    const g=round('chimes',n),s=g.initial;
    const tones=[g.press(s,'play').sound];
    while(s.running){
      const note=g.tick(s,.05);
      if(note?.sound)tones.push(note.sound);
    }
    assert.deepEqual(tones,g.melody.map(v=>'note'+v));
    g.press(s,(g.melody[0]+1)%3);
    assert(s.miss&&s.score===0);
    for(const i of g.melody)g.press(s,i);
    assert.equal(s.score,g.goal);
    const echo=round('echo',n),a=echo.initial;
    for(let i=0;i<echo.goal;i++){
      const first=echo.cards.indexOf(i),last=echo.cards.lastIndexOf(i);
      assert.notEqual(first,last);
      assert.equal(echo.press(a,first).sound,echo.press(a,last).sound);
    }
    assert.equal(a.score,echo.goal);
    const balloons=round('balloons',n),b=balloons.initial;
    balloons.press(b,balloons.values.indexOf(2));assert(b.miss&&b.score===0);
    for(let i=1;i<=balloons.goal;i++)balloons.press(b,balloons.values.indexOf(i));
    assert.equal(b.score,balloons.goal);
  }
});

test('every speed tier gives time to steer, align or jump without missing',()=>{
  for(const n of levels){
    for(const id of ['catch','sails']){
      const g=round(id,n),s=g.initial;
      travel(g,s,()=>{if(!s.running||s.lane!==g.routes[s.score][0])g.press(s,g.routes[s.score][0]);});
      assert.equal(s.score,g.goal);
    }
    const stack=round('stack',n),a=stack.initial;
    stack.press(a,'go');
    travel(stack,a,()=>{if(Math.abs(Math.sin(a.phase))<.09)stack.press(a,'go');});
    assert.equal(a.score,stack.goal);
    const orbit=round('orbit',n),b=orbit.initial;
    orbit.press(b,'go');
    travel(orbit,b,()=>{if(orbit.ready(b))orbit.press(b,'go');});
    assert.equal(b.score,orbit.goal);
    const roll=round('roll',n),m=roll.initial;
    roll.press(m,1);
    travel(roll,m,()=>{if(m.x>=roll.mid)roll.press(m,'brake');});
    roll.press(m,2);travel(roll,m);
    if(!m.score){roll.press(m,1);travel(roll,m);}
    assert.equal(m.score,1);
    const bird=round('flutter',n),f=bird.initial;
    bird.press(f,'go');
    travel(bird,f,()=>{if(f.y>bird.centres[f.score]+19&&f.vy>-60)bird.press(f,'go');});
    assert.equal(f.score,bird.goal);
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { cardDeal, pyramidDeal, pyramidHint, grades, wordDeal, chessDeal, chessMoves, checkmate,
  legalTrick, trickWinner, trickDeal, heartsPossible, colorMatch, raceMoves, raceStep } from '../js/parlor.js';
import { games, shelves } from '../js/game-list.js';
import { sceneProperties, endpaper } from '../js/illumination.js';
import { publicFiles } from '../js/site-files.js';

const random = seed => () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);

test('Each game has exactly one shelf and a bilingual title and guide',()=>{
  const ids=games.map(g=>g.id);
  assert.equal(new Set(ids).size,ids.length);
  assert.deepEqual(shelves.flatMap(s=>s.items).sort(),ids.sort());
  for (const {title,help} of games) {
    for(const [fa,en] of [title,help]){
      assert.match(fa,/\p{Script=Arabic}/u);
      assert.match(en,/[A-Za-z]/);
    }
  }
});

test('All 120 Persian scenes and their tiled surrounds work offline',()=>{
  const positions=new Set();
  for(let n=0;n<120;n++){
    const frame=sceneProperties(n);
    assert.ok(publicFiles.includes(frame['--art'].split("'")[1].slice(2)));
    positions.add(JSON.stringify(frame));
    assert.match(endpaper(n),/^url\("data:image\/svg\+xml,/);
  }
  assert.equal(positions.size,120);
});

test('Pyramid hints leave a path to clear every last card',()=>{
  for(let level=1;level<=200;level++) {
    const deal=pyramidDeal(level,random(level*22351));
    const {cards,reserve,n}=deal;
    while(cards.some(Boolean)){
      const pair=pyramidHint(deal);
      assert.ok(pair,'No match at level '+level);
      let total=0;
      for(const i of pair) {
        if(i<0){total+=reserve.splice(-i-1,1)[0];continue;}
        const r=Math.floor((Math.sqrt(8*i+1)-1)/2);
        if(r<n-1)assert.ok(!cards[i+r+1]&&!cards[i+r+2]);
        total+=cards[i];cards[i]=0;
      }
      assert.equal(total,10);
    }
    assert.ok(!reserve.length || (reserve.length===2 && reserve[0]+reserve[1]===10));
  }
});

test('All patience decks conserve their cards, suits and rank counts',()=>{
  for (const kind of ['solitaire','freecell','spider'])for(let level=1;level<=80;level++){
    const {n,stacks,pack}=cardDeal(kind,level,random(level));
    const all=stacks.flat().concat(pack);
    if(kind==='spider'){
      for(let k=0;k<n;k++)assert.equal(all.filter(c=>c===k).length,3);
    } else {
      assert.equal(new Set(all).size,4*n);
      for(let s=0;s<4;s++)for(let k=0;k<n;k++)assert.ok(all.includes(13*s+k));
    }
  }
});

test('Hands can meet the goal and must follow suit even when trump wins',()=>{
  const trick=[{p:0,card:14},{p:1,card:18},{p:2,card:6},{p:3,card:39}];
  assert.deepEqual(legalTrick([4,15,42],trick),[15]);
  assert.equal(trickWinner(trick,false),1);
  assert.equal(trickWinner(trick,true),3);
  for(let i=0;i<200;i++){
    const n=4+i%4;
    const s=trickDeal(n,false,random(i*213541));
    assert.ok(heartsPossible(s, Math.ceil(n/3)));
    const trump=trickDeal(n,true,random(i*213541));
    assert.ok(trump.hands[0].includes(39+n-1));
  }
  assert.equal(colorMatch(4,7),true);
  assert.equal(colorMatch(6,10),true);
  assert.equal(colorMatch(6,11),false);
});

test('Word grids contain the target in the declared direction, including repeated letters',()=>{
  for(let i=1;i<=90;i++)for(const lang of [0,1])for(const kind of ['guess','jumble','letters','finder']){
    const {word,start,step,grid,n,deck}=wordDeal(kind,i,random(i*54321),lang);
    assert.ok(word.length>=3&&word.length<=6);
    assert.ok(word.every((c,j)=>deck.includes(c)&&grid[start+step*j]===c));
    if(step===1)assert.ok(start%n+word.length<=n);
    if(kind==='jumble')assert.deepEqual(word.slice().sort(),deck.slice().sort());
  }
  assert.deepEqual(grades([...'APPLE'],[...'PPPPP']),[0,2,2,0,0]);
  assert.deepEqual(grades([...'APPLE'],[...'PAPER']),[1,1,2,1,0]);
});

test('Chess boards start out of check and have a legal mate in one',()=>{
  for(let i=0;i<200;i++){
    const s=chessDeal(random(i*3000));
    assert.equal(checkmate(s),false);
    assert.ok(chessMoves(s,s.queen).includes(s.target));
    assert.ok(checkmate({...s,queen:s.target}));
  }
});

test('Oversize rolls bear off only the backmost racing piece',()=>{
  const p=[0,1,0,1,0,0];
  assert.deepEqual(raceMoves(p,[6,2]),[[0,3],[1,1],[1,3]]);
  raceStep(p,3,2);
  assert.deepEqual(p,[0,2,0,0,0,0]);
  raceStep(p,1,6);raceStep(p,1,2);
  assert(!p.some(Boolean));
});

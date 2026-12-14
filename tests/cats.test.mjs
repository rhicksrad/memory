import test from 'node:test';
import assert from 'node:assert/strict';
import {catGarden,catProblem,catSolutions} from '../js/cats.js';

test('A single arrangement fits the houses, row and column clues',()=>{
  for (let level=1;level<=250;level++) {
    let seed=level*48143;
    const game=catGarden(level,()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const answers=catSolutions(game);
    assert.equal(answers.length,1,'level '+level);
    const cats=answers[0];
    assert.equal(cats.length,game.houses.length);
    assert.equal(new Set(cats.concat(game.houses)).size,cats.length*2);
    for(const [i,c] of cats.entries()){
      assert.equal(catProblem(game,cats.slice(0,i),c),null);
      const distance=h=>[Math.abs(Math.floor(h/game.n)-Math.floor(c/game.n)),Math.abs(h%game.n-c%game.n)];
      assert.ok(cats.every(j=>j===c || Math.max(...distance(j))>1));
      assert.equal(game.houses.filter(h=>distance(h).reduce((a,b)=>a+b)===1).length,1);
    }
    for(let i=0;i<game.n;i++){
      assert.equal(game.rows[i],cats.filter(c=>Math.floor(c/game.n)===i).length);
      assert.equal(game.cols[i],cats.filter(c=>c%game.n===i).length);
    }
  }
});

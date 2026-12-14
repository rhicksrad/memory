import {test} from 'node:test';
import assert from 'node:assert/strict';
import {currentRound,recordAssist,easierRound,advanceRound,replayRound} from '../js/game-difficulty.js';
import {nonogramBoard,sudokuBoard,lanternBoard,lanternSolution} from '../js/logic.js';
import {bounceHint,bounceLevel,bounceStep,launchBall,slideLevel,pourLevel} from '../js/leisure.js';
import {gardenLevel,gardenView} from '../js/garden.js';

function seeded(seed) {
  return () => (seed = (Math.imul(seed,1664525)+1013904223)>>>0)/2**32;
}
const assist=(round,...kinds)=>kinds.reduce(recordAssist,round);
test('A winning streak accelerates progressively, one game at a time, with a finite ceiling',()=>{
  let active = currentRound({level:1});
  const untouched = currentRound({level:1});
  for(const expected of [1,3,6,10,14,18,22,26,26,26]){
    assert.equal(active.challenge,expected);
    active = advanceRound(active);
  }
  assert.deepEqual(untouched,{challenge:1,streak:0});
  assert.equal(currentRound({level:12}).challenge,12);
});
test('Saved games from the old edition retain their exact generator and challenge',()=>{
  const old = currentRound({level:87,state:{moves:[4,2]}});
  assert.equal(old.challenge,87);
  assert.equal(old.legacy,true);
  assert.equal(advanceRound(old).legacy,undefined);
  const round = assist({challenge:14,streak:2},'hint','undo');
  assert.deepEqual(currentRound(JSON.parse(JSON.stringify({level:9,adapt:round}))),round);
});
test('Mistaps are tolerated, a hint holds, repeated trouble eases the next round',()=>{
  const round = {challenge:14,streak:2};
  for (const kind of ['undo','miss']) assert.equal(advanceRound(assist(round,kind)).challenge,18);
  for (const kind of ['hint','retry']) assert.deepEqual(advanceRound(assist(round,kind)),{challenge:14,streak:0});
  for (const signals of [['retry','retry'],['hint','hint','hint'],Array(7).fill('undo'),Array(7).fill('miss')]) {
    const helped = assist(round,...signals);
    assert.equal(helped.challenge,14);
    assert.equal(easierRound(helped).challenge,10);
    assert.deepEqual(advanceRound(helped),easierRound(helped));
  }
  assert.deepEqual(round,{challenge:14,streak:2});
  assert.equal(advanceRound(assist(currentRound({level:1}),'hint')).challenge,2);
  assert.equal(easierRound(assist(currentRound({level:1}),'retry','retry')),null);
});
test('Practice is stable even through multiple replays, hints, reloads and retries',()=>{
  let round={challenge:6,streak:2};
  for(let i=0;i<10;i++){
    round=JSON.parse(JSON.stringify(replayRound(round)));
    round=assist(round,'hint','hint','retry','retry');
    assert.equal(easierRound(round),null);
    assert.equal(round.challenge,6);
    assert.deepEqual(advanceRound(round),{challenge:10,streak:3});
  }
  assert.equal(round.replay.replay,undefined);
});
test('Later boards have more to solve and a full-strength brick field can still be cleared',()=>{
  for (let stage=1;stage<=30;stage++) {
    const early = nonogramBoard(1,seeded(stage),stage);
    const later = nonogramBoard(18,seeded(stage),stage);
    assert.equal(early.n,5);
    assert.equal(later.n,7);
    const hard = sudokuBoard(26,seeded(stage),true);
    assert.ok(hard.given.filter(Boolean).length <= 6);
    const lamps = lanternBoard(26,seeded(stage));
    assert.ok(lanternSolution(lamps.values,lamps.n).length >= 6);
    const field = bounceLevel(26,seeded(stage));
    assert.ok(field[0].w < bounceLevel(9,seeded(stage))[0].w);
    while (field.length) {
      const before = field.length, shot = launchBall(bounceHint(field));
      for(let frame=0;frame<300 && field.length;frame++) {
        if (bounceStep(shot,field,.125).returned) break;
      }
      assert.ok(field.length<before);
    }
    assert.ok(pourLevel(26,seeded(stage)).plan.length>5);
    assert.ok(slideLevel(26,seeded(stage)).filter((v,i)=>v!==((i+1)%9)).length>3);
    let maze=gardenLevel('maze',26,seeded(stage)),length=0;
    while(!gardenView(maze).done && length<36){
      const view=gardenView(maze);
      maze=view.move(view.tip);
      length++;
    }
    assert.ok(length>=10 && length<36);
  }
});

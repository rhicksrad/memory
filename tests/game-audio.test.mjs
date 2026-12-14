import { test } from 'node:test';
import assert from 'node:assert/strict';
import {effectLevel} from '../js/game-audio.js';

function mix(id,events) {
  const history=new Map(),heard=[];
  let last=-Infinity;
  for(const [cue,time] of events) {
    const level=effectLevel(id,cue,time,history.get(cue)??-Infinity,last);
    if (!level) continue;
    history.set(cue,time);
    last=time;
    heard.push({cue,time,level});
  }
  return heard;
}
test('Opening a game, switching language and computer turns are quiet',()=>{
  assert.deepEqual(mix('royal',[['open',0],['turn',1],['open',2]]),[]);
});
test('Multi-ball collisions, drags and fast taps leave space between sounds',()=>{
  const barrage=Array.from({length:100},(_,i)=>[i%2?'wall':'brick',i*.01]);
  const hits=mix('bounce',barrage);
  assert.ok(hits.length>0 && hits.length<=6);
  assert.ok(hits.every((e,i)=>e.level<=.22&&(!i||e.time-hits[i-1].time>=.19)));
  const taps=mix('nonogram',barrage.map(([,t])=>['tap',t]));
  assert.ok(taps.length>0 && taps.length<=4 && taps.every(e=>e.level<=.28));
  const win=mix('cats',[['good',0],['win',.01],['tap',.03]]);
  assert.deepEqual(win.map(e=>e.cue),['good','win']);
  assert.ok(win.every(e=>e.level<=.4));
});
test('The final note and repeated notes are preserved in the musical games',()=>{
  for(const id of ['chimes','echo']){
    const melody=mix(id,[['note2',0],['note2',.12],['note3',.25],['good',.26],['win',.27]]);
    assert.deepEqual(melody.map(e=>e.cue),['note2','note2','note3']);
    assert.ok(melody.every(e=>e.level>.4));
  }
});

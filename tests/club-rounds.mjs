// Full engine rounds independent of browser timing. Run with node tests/club-rounds.mjs.
import assert from 'node:assert/strict';
import { clubRound, clubAct, clubMoves, clubAdvice, clubSport, launchClub, tickClub, poolAim } from '../js/club.js';
import { royalStart, royalMoves, royalChoice, royalStep, royalResult, royalKey, royalCheck } from '../js/royal.js';
import { newTable } from '../js/table.js';

const boards = ['draughts','mill','sow','capture','race','noughts','dice','pegs','knights','queens','bones','frogs'];
const tables = ['four','reversi','boxes'];
const sports = ['rally','pockets','curls'];

function chess(level, rng) {
  let p=royalStart();
  const prior=[];
  while (!royalResult(p,prior)) {
    assert.ok(prior.length<280,'Chess failed to finish');
    const move=royalChoice(p,p.turn===1 || level>=12 ? 2 : 0,p.turn===1 ? ()=>.5 : rng,prior,level);
    assert.ok(royalMoves(p).some(m=>m.from===move.from && m.to===move.to && m.promote===move.promote));
    prior.push(royalKey(p));
    p=royalStep(p,move);
    assert.ok(!royalCheck({...p,turn:-p.turn}),'Left own king in check');
  }
  return royalResult(p,prior)+' in '+prior.length;
}

function table(id, level, rng) {
  const game=newTable(id,level);
  while (game.winner==null) {
    const move=game.turn===1 ? game.suggest() : game.pick(rng);
    assert.ok(game.play(move),id+' illegal move');
    const replay=newTable(id,level,game.moves);
    for (const key of ['turn','board','owners','winner']) assert.deepEqual(game[key],replay[key]);
  }
  return game.moves.length;
}

function sport(id, level, rng) {
  const s=clubSport(id,level,rng);
  while (s.result==null) {
    assert.ok(s.shots<20,id+' too many shots');
    if (id==='pockets') Object.assign(s,poolAim(s));
    if (id==='curls' && s.turn===1) Object.assign(s,{angle:0,power:65});
    launchClub(s);
    for (let step=0;step<14400 && s.active;step++) {
      if (id==='rally' && s.balls[0].vy>0) s.bottom=Math.min(257,Math.max(43,s.balls[0].x));
      tickClub(s);
    }
    assert.equal(s.active,false,id+' did not settle');
  }
  if (id==='curls') assert.equal(s.shots,6);
  else assert.equal(s.result,1);
  return s.shots;
}

function board(id, level, rng) {
  let s=clubRound(id,level,rng);
  while (s.result==null) {
    assert.ok(s.ply<250,id+' failed to finish');
    const move=clubAdvice(s,s.turn===2);
    assert.ok(clubMoves(s).some(m=>String(m)===String(move)),id+' illegal move');
    clubAct(s,move);
    s=JSON.parse(JSON.stringify(s));
  }
  assert.deepEqual(clubMoves(s),[]);
  if (['pegs','knights','queens','bones','frogs'].includes(id)) assert.equal(s.result,1);
  return s.ply;
}

for (const level of [1,26]) {
  const totals={};
  for (const id of [...boards,...tables,...sports,'royal']) {
    let n=49;
    const rng=()=>((n=Math.imul(n,1664525)+1013904223)>>>0)/4294967296;
    totals[id]=id==='royal'?chess(level,rng):tables.includes(id)?table(id,level,rng)
      :sports.includes(id)?sport(id,level,rng):board(id,level,rng);
  }
  console.log('Level',level,Object.keys(totals).length,'full rounds. Plies or shots',totals);
}

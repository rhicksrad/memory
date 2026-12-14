import test from 'node:test';
import assert from 'node:assert/strict';
import { clubRound, clubAct, clubMoves, clubAdvice, clubSport, launchClub, tickClub, poolAim } from '../js/club.js';
import { royalStep, royalCheck, royalKey, royalChoice, royalResult, royalMoves } from '../js/royal.js';
import { newTable } from '../js/table.js';

test('Four defends against the best human reply, including a center fork', () => {
  for (const level of [6,10,14,18,22,26]) {
    const threat = newTable('four',level,[3,2,3,2,3]);
    assert.equal(threat.pick(()=>.5),3,'block a winning vertical');
    const fork = newTable('four',level,[3,3,2]);
    assert.ok([1,4].includes(fork.pick(()=>.5)),'block one end before both can win');
    assert.deepEqual(fork.moves,[3,3,2]);
  }
});

test('Dice hints do not lock in a losing final score when a better roll can still win', () => {
  for (const [board,card,held] of [
    [[2,3,4,5,6], [null,10,16,25,0,0], [4,5,6]],
    [[1,1,5,6,4], [20,null,15,25,0,0], [6]],
    [[1,1,1,6,6], [18,12,null,25,0,0], [6,6]],
  ]) {
    const s = clubRound('dice',26,()=>.4);
    Object.assign(s,{board,card,rolls:2});
    s.held.fill(1);
    for (let i=0;i<6;i++) {
      const move = clubAdvice(s);
      if (move === 'roll') break;
      assert.match(move,/^hold/);
      clubAct(s,move);
    }
    assert.deepEqual(board.filter((_,i)=>s.held[i]),held);
    assert.equal(clubAdvice(s),'roll');
    assert.ok(clubMoves(s).includes('roll'));
    clubAct(s,'roll');
    assert.equal(clubAdvice(s),card.indexOf(null));
  }
});

test('A Home Stretch computer decision cannot change the following human roll', () => {
  for (const level of [1,26]) for (let i=1;i<=20;i++) {
    const s=clubRound('race',level,()=>i/21);
    Object.assign(s,{turn:2,die:3,board:[7,4,3,0]});
    const reference=structuredClone(s);
    const choice=clubAdvice(s,true);
    assert.deepEqual(s,reference);
    assert.ok(clubMoves(s).includes(choice));
    for(const position of [s,reference]) {
      clubAct(position,choice);
      clubAct(position,'roll');
    }
    assert.equal(s.die,reference.die);
  }
});

test('Strong chess advice brings the king up to finish a lone king ending', () => {
  for (const piece of ['Q','r']) {
    const cells=Array(64).fill('.');
    cells[4]='k';cells[60]='K';
    cells[piece==='Q'?59:3]=piece;
    let p={board:cells.join(''),half:0,ep:-1,turn:piece==='Q'?1:-1,rights:''};
    const earlier=[];
    for (let ply=0;ply<40 && !royalResult(p,earlier);ply++) {
      const move=royalChoice(p,2,()=>.5,earlier,26);
      assert.ok(royalMoves(p).some(m=>m.from===move.from && m.to===move.to));
      earlier.push(royalKey(p));
      p=royalStep(p,move);
      assert.ok(!royalCheck({...p,turn:-p.turn}));
    }
    assert.equal(royalResult(p,earlier),'mate');
    assert.equal(p.turn,piece==='Q'?-1:1);
  }
});

test('Complete opening and late sports matches settle after legal player input', () => {
  for (const id of ['rally','curls','pockets']) for (const level of [1,26]) {
    const s=clubSport(id,level,()=>.37);
    while (s.result==null && s.shots<18) {
      if (id==='pockets') Object.assign(s,poolAim(s));
      if (id==='curls' && s.turn===1) Object.assign(s,{angle:0,power:65});
      launchClub(s);
      for (let i=0;i<14400 && s.active;i++) {
        if (id==='rally' && s.balls[0].vy>0) s.bottom=Math.min(257,Math.max(43,s.balls[0].x));
        tickClub(s);
      }
      assert.equal(s.active,false,id);
    }
    if (id==='curls') {
      assert.equal(s.shots,6);
      const distances=[1,2].map(side=>Math.round(Math.min(...s.balls.filter(b=>b.side===side).map(b=>Math.hypot(b.x-150,b.y-82)))));
      assert.equal(s.result,distances[0]===distances[1]?0:distances[0]<distances[1]?1:2);
    } else assert.equal(s.result,1,id);
  }
});

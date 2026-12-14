import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  royalStart, royalStep, royalCheck, royalMoves, royalKey, royalResult, royalChoice,
} from '../js/royal.js';

const at = coord => 'abcdefgh'.indexOf(coord[0])+8*(8-Number(coord[1]));
function position(rows,turn=1,rights='',ep=-1) {
  const board=rows.replace(/[1-8]/g,n=>'.'.repeat(Number(n))).replaceAll('/','');
  assert.equal(board.length,64);
  return {board,turn,rights,ep,half:0};
}
const find = (p,move)=>royalMoves(p).find(m=>m.from===at(move) && m.to===at(move.slice(2)) && m.promote===move[4]);
function play(p,notation) {
  for (const move of notation.split(' ')) {
    const chosen=find(p,move);
    assert(chosen,move+' must be legal');
    p=royalStep(p,chosen);
  }
  return p;
}

function perft(p,depth) {
  const moves=royalMoves(p);
  if (depth===1) return moves.length;
  return moves.reduce((count,m)=>count+perft(royalStep(p,m),depth-1),0);
}

test('move trees include all legal replies, captures, pins and checks',()=>{
  assert.deepEqual([1,2,3,4].map(d=>perft(royalStart(),d)),[20,400,8902,197281]);
  const castle=position('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R',1,'KQkq');
  assert.deepEqual([1,2,3].map(d=>perft(castle,d)),[48,2039,97862]);
  assert.equal(perft(position('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8'),4),43238);
});

test('castling moves both pieces, cannot cross check, and rights never grow back',()=>{
  const start=position('r3k2r/8/8/8/8/8/8/R3K2R',1,'KQkq');
  const castled=play(start,'e1g1 e8c8');
  assert.equal(castled.board.slice(0,8),'..kr...r');
  assert.equal(castled.board.slice(56),'R....RK.');
  assert.equal(castled.rights,'');
  assert.equal(play(start,'a1a8').rights,'Kk');
  assert.equal(play(start,'h1h2 h8h7 h2h1 h7h8').rights,'Qq');
  const pass=position('k4r2/8/8/8/8/8/8/R3K2R',1,'KQ');
  assert(!find(pass,'e1g1'));
  assert(find(pass,'e1c1'));
  const check=position('k3r3/8/8/8/8/8/8/R3K2R',1,'KQ');
  assert(!find(check,'e1g1')&&!find(check,'e1c1'));
});

test('en passant lasts one reply, removes the right pawn and cannot expose the king',()=>{
  const start=play(royalStart(),'e2e4 a7a5 e4e5 d7d5');
  assert.equal(start.ep,at('d6'));
  const capture=play(start,'e5d6');
  assert.equal(capture.board[at('d5')],'.');
  assert.equal(capture.board[at('d6')],'P');
  assert(!find(play(start,'b1c3 b8c6'),'e5d6'));
  const pinned=position('k7/8/8/r4pPK/8/8/8/8',1,'',at('f6'));
  assert(!find(pinned,'g5f6'));
  assert.equal(royalKey(pinned),royalKey({...pinned,ep:-1}));
  assert.notEqual(royalKey(start),royalKey({...start,ep:-1}));
});

test('both sides can promote to queen, rook, bishop or knight, including on capture',()=>{
  const start=position('1r5k/P7/8/8/8/8/p7/4K3');
  for (const piece of 'QRBN') {
    for (const dest of ['a8','b8']) {
      const next=play(start,'a7'+dest+piece);
      assert.equal(next.board[at(dest)],piece);
    }
    const black=play({...start,turn:-1},'a2a1'+piece);
    assert.equal(black.board[at('a1')],piece.toLowerCase());
  }
});

test('mate, stalemate, insufficient material and automatic draws are distinct',()=>{
  const mate=play(royalStart(),'f2f3 e7e5 g2g4 d8h4');
  assert(royalCheck(mate));
  assert.equal(royalResult({...mate,half:100}),'mate');
  assert.equal(royalResult(position('7k/5Q2/6K1/8/8/8/8/8',-1)),'stalemate');
  for (const pieces of ['8','2B5','4N3','2B1b3'])
    assert.equal(royalResult(position('7k/8/8/8/8/8/'+pieces+'/K7')),'material');
  assert.equal(royalResult(position('7k/8/8/8/8/8/2B2b2/K7')),null);
  assert.equal(royalResult({...royalStart(),half:100}),'fifty');
  const prior=[];
  let p=royalStart();
  for (let i=0;i<2;i++) {
    for (const move of ['g1f3','g8f6','f3g1','f6g8']) {
      prior.push(royalKey(p));
      p=play(p,move);
    }
    assert.equal(royalResult(p,prior),i===0?null:'repeat');
  }
});

test('each opponent setting chooses legal moves and sees mate in one for either color',()=>{
  for (const strength of [0,1,2]) {
    const rng=()=>.42;
    const start=royalStart();
    const choice=royalChoice(start,strength,rng);
    assert(royalMoves(start).some(m=>m.from===choice.from&&m.to===choice.to));
    for (const p of [position('7k/5Q2/6K1/8/8/8/8/8'),play(start,'f2f3 e7e5 g2g4')]) {
      const best=royalChoice(p,strength,rng);
      assert.equal(royalResult(royalStep(p,best)),'mate');
    }
  }
});

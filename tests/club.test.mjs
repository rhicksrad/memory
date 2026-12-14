import test from 'node:test';
import assert from 'node:assert/strict';
import { clubGames } from '../js/club-list.js';
import { clubRound, clubMoves, clubAct, clubAdvice, clubSport, launchClub, tickClub, poolAim } from '../js/club.js';

const start = (id, level = 1, seed = .45) => clubRound(id, level, () => seed);
const sports = ['rally', 'pockets', 'curls'];
const solitary = ['bones', 'knights', 'queens', 'pegs', 'frogs'];
const jsonCopy = s => JSON.parse(JSON.stringify(s));
const can = (s, move) => clubMoves(s).some(option => JSON.stringify(option) === JSON.stringify(move));

test('All board positions can be resumed, advised and finished, including higher levels', () => {
  for (const [id] of clubGames) {
    if (sports.includes(id)) continue;
    let wins = 0;
    for (const level of [1, 2, 5, 8, 12, 25]) {
      for (const seed of [.14, .37, .82]) {
        let s = start(id, level, seed);
        while (s.result == null) {
          const saved = jsonCopy(s);
          const move = clubAdvice(s, s.turn === 2);
          if (s.turn === 1) assert.deepEqual(s, saved, id + ' hint changed the game');
          assert.ok(can(s, move), id + ' offered an illegal move');
          clubAct(s, move);
          assert.ok(s.ply < 320, id + ' failed to finish');
          s = jsonCopy(s);
        }
        assert.deepEqual(clubMoves(s), []);
        if (solitary.includes(id)) assert.equal(s.result, 1, id);
        if (s.result === 1) wins++;
      }
    }
    assert.ok(wins > 0, id + ' should be winnable');
  }
});

test('Tic Tac Toe can draw. Mill then switches from placement to adjacent slides', () => {
  const cross = start('noughts');
  for (const i of [0,1,2,4,3,5,7,6,8]) clubAct(cross, i);
  assert.equal(cross.result, 0);
  const mill = start('mill');
  for (const i of [0,1,2,4,3,5]) clubAct(mill, i);
  assert.deepEqual(clubMoves(mill), [[3,6]]);
  clubAct(mill, [3,6]);
  assert.equal(mill.board[3], 0);
  assert.equal(mill.board[6], 1);
});

test('Checkers requires successive captures, crowns a king and allows backwards travel', () => {
  const s = start('draughts');
  s.board.fill(0);
  for (const i of [25, 29]) s.board[i] = 1;
  for (const i of [20, 10, 34]) s.board[i] = 2;
  assert.deepEqual(clubMoves(s), [[25, 15]]);
  clubAct(s, [25, 15]);
  assert.equal(s.turn, 1);
  assert.deepEqual(clubMoves(s), [[15, 5]]);
  clubAct(s, [15, 5]);
  assert.equal(s.board[5], 4);
  assert.equal(s.board[20] + s.board[10], 0);
  s.turn = 1;
  s.result = null;
  assert.ok(can(s, [5, 10]));
});

test('Seeds remain conserved, with an extra turn in the store and opposite captures', () => {
  const s = start('sow');
  clubAct(s, 1);
  assert.equal(s.turn, 1);
  assert.equal(s.board[4], 1);
  assert.equal(s.board.reduce((a, b) => a + b), 24);
  s.board = [1,0,1,1,0,1,1,3,1,0];
  clubAct(s, 0);
  assert.equal(s.taken, 4);
  assert.equal(s.board[4], 4);
  assert.equal(s.board[1] + s.board[7], 0);
});

test('An enclosed group is removed together. Suicide is illegal', () => {
  const s = start('capture');
  s.board[0] = s.board[5] = 2;
  s.board[1] = s.board[6] = 1;
  clubAct(s, 10);
  assert.equal(s.score[0], 2);
  assert.equal(s.board[0] + s.board[5], 0);
  assert.equal(s.result, 1);
  const blocked = start('capture');
  blocked.board[1] = blocked.board[5] = 2;
  assert.equal(can(blocked, 0), false);
});

test('Dice holds survive rolling. A category is scored once per game', () => {
  const s = start('dice');
  const first = s.board[0];
  clubAct(s, 'hold0');
  clubAct(s, 'roll');
  clubAct(s, 'roll');
  assert.equal(s.board[0], first);
  assert.equal(can(s, 'roll'), false);
  s.board = [2, 2, 2, 6, 6];
  clubAct(s, 4);
  assert.equal(s.card[4], 30);
  assert.equal(can(s, 4), false);
  assert.equal(s.rolls, 1);
  assert.deepEqual(s.held, [0, 0, 0, 0, 0]);
});

test('Runners send opponents back to start and can finish with a surplus roll', () => {
  const s = start('race');
  s.board = [2, 0, 5, 7];
  s.die = 3;
  clubAct(s, 0);
  assert.deepEqual(s.board, [5, 0, 0, 7]);
  s.turn = 1;
  s.board[0] = s.goal;
  s.board[1] = s.goal - 1;
  s.die = 4;
  assert.deepEqual(clubMoves(s), [1]);
  clubAct(s, 1);
  assert.equal(s.result, 1);
});

test('Physical games settle, score and resume from mid-shot without divergence', () => {
  for (const id of sports) {
    let wins = 0;
    for (const level of [1, 2, 5, 12, 25]) {
      const s = clubSport(id, level, () => .37);
      while (s.result == null) {
        assert.ok(s.shots < 18, id + ' did not end');
        if (id === 'pockets') Object.assign(s, poolAim(s));
        if (id === 'curls' && s.turn === 1) s.power = 65;
        launchClub(s);
        for (let i = 0; i < 32; i++) tickClub(s);
        const restored = jsonCopy(s);
        let frames = 0;
        while (s.active) {
          assert.ok(++frames < 5000, id + ' did not settle');
          if (id === 'rally' && s.balls[0].vy > 0) {
            const x = s.balls[0].x;
            s.bottom = restored.bottom = Math.min(257, Math.max(43, x + (x < 150 ? 26 : -26)));
          }
          tickClub(s);
          tickClub(restored);
        }
        assert.deepEqual(jsonCopy(restored), jsonCopy(s)); // JSON normalizes signed zero.
      }
      if (s.result === 1) wins++;
      if (id === 'curls') assert.equal(s.shots, 6);
      if (id === 'pockets') assert.equal(s.balls.length, 1);
    }
    assert.ok(wins, id + ' should be winnable');
  }
});

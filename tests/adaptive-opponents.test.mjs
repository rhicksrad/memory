import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clubRound, clubAdvice, clubAct, clubMoves, clubSport, launchClub, tickClub, poolAim } from '../js/club.js';
import { royalStart, royalMoves, royalStep, royalChoice, royalResult } from '../js/royal.js';
import { newTable } from '../js/table.js';

const fixed = () => .37;
const tiers = [1, 3, 6, 10, 14, 18, 22, 26];

test('Solo boards grow within phone-sized limits and retain a route to the finish', () => {
  for (const [id, size, first, last] of [
    ['knights', s => s.route.length, 8, 49], ['pegs', s => s.route.length, 4, 20],
    ['queens', s => s.n, 4, 8], ['bones', s => s.board.length, 4, 14],
    ['frogs', s => s.n, 5, 11], ['dice', s => s.target, 24, 72],
  ]) {
    for (const seed of [.025, .37, .5, .82]) {
      let previous = first;
      for (const level of [...tiers, 1000]) {
        const s = clubRound(id, level, () => seed);
        assert.ok(size(s) >= previous && size(s) <= last, id + ' ' + level);
        if (level === 1) assert.equal(size(s), first);
        previous = size(s);
        if (id === 'dice') continue; // The score depends on rolls.
        while (s.result == null) {
          const move = clubAdvice(s);
          assert.ok(clubMoves(s).some(m => String(m) === String(move)), id + ' ' + level);
          clubAct(s, move);
          assert.ok(s.ply < 60);
        }
        assert.equal(s.result, 1);
      }
      assert.equal(previous, last);
    }
  }
});

test('Higher club opponents defend forks, protect connected stones and consider possible rolls', () => {
  const cross = clubRound('noughts', 26, fixed);
  for (const move of [0, 4, 8]) clubAct(cross, move);
  assert.ok([1, 3, 5, 7].includes(clubAdvice(cross)), 'answer opposite corners with an edge');
  const stones = clubRound('capture', 26, fixed);
  Object.assign(stones, { score: [4, 0], turn: 2 });
  stones.board[0] = stones.board[7] = 2;
  stones.board[1] = stones.board[8] = 1;
  assert.equal(clubAdvice(stones), 14, 'extend the group at the only free point');
  const race = clubRound('race', 26, fixed);
  Object.assign(race, { board: [9, 6, 5, 8], die: 3, turn: 2 });
  assert.equal(clubAdvice(race), 2, 'keep both runners beyond the reach of the runner on 9');
});

test('Tactical advice is reproducible, legal and independent of player hint requests', () => {
  for (const id of ['noughts', 'mill', 'sow', 'draughts', 'capture', 'race']) {
    const s = clubRound(id, 26, fixed);
    for (let i = 0; i < 8 && s.result == null; i++) {
      const snapshot = structuredClone(s);
      const hint = clubAdvice(s);
      assert.deepEqual(s, snapshot);
      const move = s.turn === 1 ? hint : clubAdvice(s, true);
      assert.deepEqual(move, clubAdvice(snapshot, s.turn === 2));
      assert.deepEqual(s, snapshot);
      assert.ok(clubMoves(s).some(m => String(m) === String(move)));
      clubAct(s, move);
    }
  }
});

test('Four finds a forced follow-up win without mutating the live board', () => {
  const moves = [2,0,2,2,6,0,4,3,0,4,4,3,2,4,3,3,4,0,5,1,2,0,1,3,0];
  const game = newTable('four', 26, moves);
  const before = game.board.slice();
  const move = game.pick(fixed);
  assert.deepEqual(game.board, before);
  assert.equal(move, 6);
  game.play(move);
  for (const reply of game.choices()) {
    const next = newTable('four', 26, [...game.moves, reply]);
    assert.ok(next.play(next.pick(fixed)));
    assert.equal(next.winner, 2);
  }
});

test('Reversi wins a five-square endgame and Boxes gives away the shorter chain', () => {
  const game = newTable('reversi', 26, [19,34,45,21,20,37,46,13,33,42,12,18,6,38,10,24,14,
    52,9,4,29,15,50,41,47,22,11,39,43,55,54,26,7,3,31,25,30,62,63,59,61,1,5,53,32,51,
    44,23,49,40,48,0,17,57,8]);
  const forceWin = g => {
    if (g.winner !== null) return g.winner === 2;
    const options = g.turn === 2 ? [g.pick(fixed)] : g.choices(1);
    return options.every(move => forceWin(newTable('reversi', 26, [...g.moves, move])));
  };
  assert.ok(forceWin(game));
  const boxes = newTable('boxes', 26, [9,10,11,12,13,14,15,16,17,18,25,26,27,28,29,30,31,
    32,33,34,35,36,37,38,0,1,2,3,4,5,6,7,8]);
  assert.deepEqual(boxes.choices(), [19,20,21,22,23,24,39]);
  let tie = 0;
  assert.ok([19,39].includes(boxes.pick(() => ++tie === 2 ? .95 : .1)));
  assert.deepEqual(boxes.choices(), [19,20,21,22,23,24,39]);
});

test('The strongest chess tier keeps legal moves and takes a forced mate', () => {
  let p = royalStart();
  for (const [from, to] of [[53,45],[12,28],[54,38]]) p = royalStep(p, { from, to });
  const saved = structuredClone(p);
  const reply = royalChoice(p, 2, fixed, [], 26);
  assert.deepEqual(p, saved);
  assert.ok(royalMoves(p).some(m => m.from === reply.from && m.to === reply.to));
  assert.equal(royalResult(royalStep(p, reply)), 'mate');
});

test('Physical tables increase speed, accuracy and ball count without breaking shots', () => {
  const serve = level => {
    const s = clubSport('rally', level, fixed);
    launchClub(s);
    return -s.balls[0].vy;
  };
  assert.ok(serve(1) < serve(10) && serve(10) < serve(26));
  const error = level => {
    const s = clubSport('curls', level, fixed);
    s.turn = 2;
    launchClub(s);
    while (s.active) tickClub(s);
    return Math.hypot(s.balls[0].x - 150, s.balls[0].y - 82);
  };
  assert.ok(error(26) < error(1));
  assert.equal(clubSport('pockets', 1, fixed).balls.length, 2);
  const table = clubSport('pockets', 26, fixed);
  assert.equal(table.balls.length, 7);
  while (table.result == null && table.shots < 15) {
    Object.assign(table, poolAim(table));
    launchClub(table);
    while (table.active) tickClub(table);
  }
  assert.equal(table.result, 1);
});

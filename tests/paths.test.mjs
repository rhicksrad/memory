import test from 'node:test';
import assert from 'node:assert/strict';
import { pathsRound } from '../js/paths.js';
import { pathsGames } from '../js/paths-list.js';

function seeded(id, level) {
  let x = level;
  for (const c of id) x = Math.imul(x ^ c.charCodeAt(0), 16777619);
  return () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296;
}
const pick = (a, rng) => a[Math.floor(rng() * a.length)];
const seq = n => Array.from({ length: n }, (_, i) => i);

function checkBlocks(g, state) {
  const occupied = [];
  for (const [i, block] of g.blocks.entries()) {
    assert.ok(state.at[i] >= 0 && state.at[i] + block.size <= g.n);
    for (let j = 0; j < block.size; j++) {
      const pos = state.at[i] + j;
      occupied.push(block.vertical ? pos * g.n + block.lane : block.lane * g.n + pos);
    }
  }
  assert.equal(occupied.length, new Set(occupied).size);
}

function checkSpools(g, state) {
  assert.ok(state.stacks.every(stack => stack.length <= g.capacity));
  for (const color of seq(g.colors)) {
    assert.equal(state.stacks.flat().filter(v => v === color).length, g.capacity);
  }
}

function solve(g, opening) {
  let s = opening, count = 0;
  while (!g.solved(s)) {
    assert.ok(count++ < 75, g.id + ' hint cycle');
    const a = g.hint(s);
    assert.ok(a != null);
    if (g.id === 'escape') {
      assert.equal(Math.abs(a.by), 1);
      const selected = g.move(s, a.i);
      s = g.move(selected, { i: selected.selected, by: a.by });
      checkBlocks(g, s);
    } else if (g.id === 'spools' && a !== 'undo') {
      const from = s.stacks[a.from], to = s.stacks[a.to];
      assert.ok(from.length && a.from !== a.to && to.length < g.capacity);
      assert.ok(!to.length || from.at(-1) === to.at(-1));
      if (s.selected !== -1) s = g.move(s, s.selected);
      s = g.move(g.move(s, a.from), a.to);
      assert.equal(s.stacks[a.from].length, from.length - 1);
      assert.equal(s.stacks[a.to].length, to.length + 1);
      checkSpools(g, s);
    } else s = g.move(s, a);
    assert.ok(s);
  }
  if (g.id === 'escape') assert.equal(s.at[0] + g.blocks[0].size, g.n);
  if (g.id === 'pointers') assert.equal(new Set(s).size, g.arrows.length);
  if (g.id === 'spools') assert.ok(s.stacks.every(a => !a.length || (a.length === g.capacity && new Set(a).size === 1)));
  return count;
}

for (const [id] of pathsGames) {
  test(id + ' has reproducible boards solvable through ordinary controls', () => {
    for (let level = 1; level <= 30; level++) {
      const game = pathsRound(id, level, seeded(id, level));
      if ([1, 5, 12, 25].includes(level)) {
        const again = pathsRound(id, level, seeded(id, level));
        assert.deepEqual(JSON.parse(JSON.stringify(game)), JSON.parse(JSON.stringify(again)));
      }
      if (id === 'escape') {
        assert.ok(game.blocks.length >= 4);
        assert.ok(game.moves(game.start.at).some(m => m.i === game.start.selected));
        checkBlocks(game, game.start);
      }
      assert.ok(solve(game, game.start) >= 2, id + ' level ' + level);
    }
  });
}

test('the block solver still works after arbitrary reversible slides', () => {
  for (const level of [1, 3, 6, 12, 13, 15, 19, 22, 25, 32]) {
    const rng = seeded('detour', level), g = pathsRound('escape', level, rng);
    let s = g.start;
    for (let j = 0; j < 35; j++) {
      const a = pick(g.moves(s.at), rng);
      const next = g.move(s, a);
      checkBlocks(g, next);
      assert.deepEqual(g.move(next, { i: a.i, by: -a.by }).at, s.at);
      if (!g.solved(next)) s = next;
    }
    solve(g, s);
  }
});

test('arrow shafts never overlap, and only unobstructed arrows can leave', () => {
  for (let level = 1; level <= 50; level++) {
    const rng = seeded('arrows', level), g = pathsRound('pointers', level, rng);
    const cells = g.arrows.flatMap(a => a.path);
    assert.equal(new Set(cells).size, cells.length);
    const n = g.n, step = [-n, 1, n, -1];
    for (const { path, dir } of g.arrows) {
      if (path.length > 1) assert.equal(path[0] - path[1], step[dir]);
      for (let i = 1; i < path.length; i++) {
        const a = path[i - 1], b = path[i];
        assert.equal(Math.abs(a % n - b % n) + Math.abs(Math.floor(a / n) - Math.floor(b / n)), 1);
      }
    }
    let removed = [];
    while (!g.solved(removed)) {
      const options = [];
      g.arrows.forEach(({ path, dir }, k) => {
        if (removed.includes(k)) return;
        let i = path[0], blocked = false;
        while (i >= 0 && i < n * n) {
          if ((dir === 1 && i % n === n - 1) || (dir === 3 && i % n === 0)) break;
          i += step[dir];
          if (g.slots[i] >= 0 && !removed.includes(g.slots[i])) blocked = true;
        }
        assert.equal(!!g.move(removed, k), !blocked);
        if (!blocked) options.push(k);
      });
      assert.ok(options.length);
      removed = g.move(removed, pick(options, rng));
    }
  }
});

test('spool colors survive legal detours and dead ends have an undo hint', () => {
  let rescues = 0;
  for (let seed = 1; seed <= 30; seed++) {
    let x = seed;
    const rng = () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296;
    const g = pathsRound('spools', seed % 30 + 1, rng);
    let s = g.start;
    for (let j = 0; j < 20 && !g.solved(s); j++) {
      const options = s.stacks.flatMap((from, a) => from.length ? s.stacks.flatMap((to, b) =>
        a !== b && to.length < g.capacity && (!to.length || from.at(-1) === to.at(-1)) ? [{ from: a, to: b }] : []) : []);
      if (!options.length) {
        assert.equal(g.hint(s), 'undo');
        rescues++;
        break;
      }
      s = g.move(s, pick(options, rng));
      checkSpools(g, s);
    }
    solve(g, s);
  }
  assert.ok(rescues > 0);
});

test('repetitive random sources still produce playable boards', () => {
  for (const [id] of pathsGames) {
    for (const n of [0, .5, .9999]) {
      const g = pathsRound(id, 25, () => n);
      assert.ok(solve(g, g.start) >= 2);
    }
  }
});

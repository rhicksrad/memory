// The seed travels with the board, so previews, replays and restoring a save
// never consume the randomness reserved for a later fall.
function geometry(cols, rows) {
  const size = cols * rows;
  const cells = Array.from({ length: size }, (_, i) => i);
  const across = Array.from({ length: rows }, (_, y) => cells.slice(y * cols, (y + 1) * cols));
  const down = Array.from({ length: cols }, (_, x) => cells.filter(i => i % cols === x));
  const lines = [...across, ...down];
  const edges = lines.flatMap(line => line.slice(1).map((j, k) => [line[k], j]));
  return { cols, rows, size, cells, across, lines, edges };
}
const boards = { 6: geometry(6, 7), 9: geometry(9, 9) };

function draw(s, n) {
  s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0;
  return Math.floor(s.seed * n / 4294967296);
}

function matches({ cols, cells, lines }, tiles, a, b) {
  const cleared = new Set(), horizontal = new Set();
  let bonus = null, touchesSwap = a == null;
  for (const line of lines) {
    for (let start = 0, end; start < line.length; start = end) {
      const color = tiles[line[start]];
      end = start + 1;
      while (end < line.length && tiles[line[end]] === color) end++;
      const length = end - start;
      if (length < 3) continue;
      for (let k = start; k < end; k++) {
        const i = line[k];
        if (i === a || i === b) touchesSwap = true;
        cleared.add(i);
        if (line[1] - line[0] === 1) horizontal.add(i);
        else if (horizontal.has(i)) {
          // Only actual crossing runs blossom. A sweep crossing a separate
          // match must not accidentally trigger a second burst.
          if (bonus !== 'color') bonus = 'burst';
          for (const j of cells) {
            if (Math.abs(j % cols - i % cols) <= 1 && Math.abs(Math.floor(j / cols) - Math.floor(i / cols)) <= 1)
              cleared.add(j);
          }
        }
      }
      if (length >= 4) {
        bonus ??= 'line';
        for (const i of line) cleared.add(i);
      }
      if (length >= 5) {
        bonus = 'color';
        for (const i of cells) if (tiles[i] === color) cleared.add(i);
      }
    }
  }
  return touchesSwap && cleared.size ? { cleared, bonus } : null;
}

function exchange(tiles, i, j) {
  [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
}

function bestMove(shape, board, first = false) {
  const tiles = board.slice();
  let best = null, count = 0;
  for (const pair of shape.edges) {
    const [i, j] = pair;
    if (tiles[i] === tiles[j]) continue;
    exchange(tiles, i, j);
    const hit = matches(shape, tiles, i, j);
    exchange(tiles, i, j);
    if (hit && hit.cleared.size > count) {
      best = pair;
      count = hit.cleared.size;
      if (first) break;
    }
  }
  return best?.slice() ?? null;
}

export function gardenHint(s) {
  return bestMove(boards[s.cols], s.tiles);
}

// Fill left to right. Two possible forbidden colors leave at least two
// choices. On a remix, draw from the existing tiles without replacement.
function deal(s, previous) {
  const shape = boards[s.cols];
  const { cols, cells, size } = shape;
  const colors = cells.slice(0, s.kinds);
  for (let attempt = 0; attempt < 32; attempt++) {
    const pool = previous?.slice();
    const tiles = [];
    while (tiles.length < size) {
      const i = tiles.length;
      const choices = (pool || colors).filter(c =>
        !(i % cols >= 2 && tiles[i - 1] === c && tiles[i - 2] === c) &&
        !(tiles[i - cols] === c && tiles[i - 2 * cols] === c));
      if (!choices.length) break;
      const color = choices[draw(s, choices.length)];
      tiles.push(color);
      if (pool) pool.splice(pool.indexOf(color), 1);
    }
    if (tiles.length === size && bestMove(shape, tiles, true) &&
      (!previous || tiles.some((c, i) => c !== previous[i]))) return tiles;
  }
  return stripedDeal(s, previous);
}

// A lopsided bag can strand the last few tiles. Split the board into three
// equal diagonal stripes. Every horizontal or vertical triple visits
// all three stripes. Lay down the most common colors first so each occupies
// at most two stripes (only the first two colors can exceed a stripe).
function stripedDeal(s, previous) {
  const { cols, cells, size, across } = boards[s.cols];
  const length = size / 3;
  const bag = previous?.slice() ?? cells.map(i => i % s.kinds);
  const counts = Array(s.kinds).fill(0);
  for (const c of bag) counts[c]++;
  bag.sort((a, b) => counts[b] - counts[a] || a - b);
  const most = counts[bag[0]];
  if (most > 2 * length) return stripedDeal(s); // Impossible on a match-free board.
  const stripes = [0, 1, 2].map(n => cells.filter(i => (i % cols + Math.floor(i / cols)) % 3 === n));
  // Give the most common color the positions at the end of stripe 0
  // (including 0 and cols + 2) and the start of stripe 1 (including 1).
  // Swapping 2 with cols + 2 then completes the top run.
  stripes[0].reverse();
  const slots = stripes.flat();
  const offset = most > length ? 0 : length - (cols / 3 + 1);
  const tiles = [];
  bag.forEach((color, k) => { tiles[slots[(k + offset) % size]] = color; });
  if (previous?.every((c, i) => c === tiles[i])) return across.flatMap(line => line.map(i => tiles[i]).reverse());
  return tiles;
}

export function createGarden(level, rng, cols = 9) {
  const { rows } = boards[cols];
  const kinds = level < 5 ? 4 : level < 12 ? 5 : 6;
  const seed = (Math.floor(rng() * 4294967296) ^ Math.imul(level, 0x9e3779b1)) >>> 0;
  const goal = Math.min(110, 24 + 4 * (level - 1));
  const s = { cols, rows, kinds, tiles: [], seed, score: 0, moves: 0, collected: 0, goal };
  s.tiles = deal(s);
  return s;
}

export function resizeGarden(s, cols) {
  if (s.cols === cols) return s;
  const state = { ...s, cols, rows: boards[cols].rows };
  state.tiles = deal(state);
  return state;
}

export function remixGarden(s) {
  const state = { ...s };
  state.tiles = deal(state, s.tiles);
  return state;
}

function fall(state, cleared) {
  const { cols, size } = boards[state.cols];
  const tiles = [], from = [];
  for (let x = 0; x < cols; x++) {
    let dest = size - cols + x;
    for (let i = dest; i >= 0; i -= cols) {
      if (cleared.has(i)) continue;
      tiles[dest] = state.tiles[i];
      from[dest] = i;
      dest -= cols;
    }
    // Virtual row -1 spans indices -cols through -1. Every tile above the
    // column drops by the same distance, even when several gaps close.
    for (let source = x - cols; dest >= 0; source -= cols, dest -= cols) {
      tiles[dest] = draw(state, state.kinds);
      from[dest] = source;
    }
  }
  return { tiles, from };
}

export function gardenSwap(s, i, j) {
  const shape = boards[s.cols];
  const { cols, size, cells } = shape;
  if (!Number.isInteger(i) || !Number.isInteger(j) || i < 0 || j < 0 || i >= size || j >= size) return null;
  const gap = Math.abs(i - j);
  if (s.tiles[i] === s.tiles[j] || !(gap === cols || gap === 1 && Math.floor(i / cols) === Math.floor(j / cols))) return null;
  const state = { ...s, tiles: s.tiles.slice(), moves: s.moves + 1 };
  exchange(state.tiles, i, j);
  let hit = matches(shape, state.tiles, i, j);
  if (!hit) return null;
  const waves = [];
  while (hit) {
    // A rare eighth cascade blooms across the entire garden. A clean
    // refill also places a hard bound on the animation for any seed.
    const finale = waves.length === 7;
    const { cleared, bonus } = finale ? { cleared: new Set(cells), bonus: 'burst' } : hit;
    const { tiles, from } = finale ? { tiles: deal(state), from: cells.map(k => k - size) } : fall(state, cleared);
    const points = 10 * cleared.size * (waves.length + 1);
    waves.push({ tiles, from, cleared: [...cleared].sort((a, b) => a - b), bonus, points });
    state.tiles = tiles;
    state.collected += cleared.size;
    state.score += points;
    hit = matches(shape, tiles);
  }
  const remixed = !bestMove(shape, state.tiles, true);
  return { state: remixed ? remixGarden(state) : state, waves, remixed };
}

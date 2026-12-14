import { h } from './ui.js';

// Physical compass directions stay fixed when the surrounding language changes.
const directions = [['بالا', 'Up'], ['راست', 'Right'], ['پایین', 'Down'], ['چپ', 'Left']];
const arrows = ['↑', '→', '↓', '←'];
const adjacent = (i, n) => [
  i >= n ? i - n : -1, i % n < n - 1 ? i + 1 : -1,
  i < n * (n - 1) ? i + n : -1, i % n ? i - 1 : -1,
];
const choose = (items, rng) => items[Math.floor(rng() * items.length)];
const turn = mask => ((mask << 1) & 15) | (mask >> 3);
const flower = (mask, i) => i !== 0 && (mask & (mask - 1)) === 0;
const canTurn = (mask, i) => i !== 0 && !flower(mask, i) && mask !== 15;

// Grow a spanning tree. Random frontiers make branching streams, and a stack
// gives the maze longer corridors. Each edge has one bit at each end.
function tree(n, rng, maze) {
  const cells = Array(n * n).fill(0), frontier = [0];
  while (frontier.length) {
    const i = maze ? frontier.at(-1) : choose(frontier, rng);
    const sides = adjacent(i, n);
    const options = sides.filter(j => j > 0 && !cells[j]);
    if (!options.length) {
      frontier.splice(frontier.indexOf(i), 1);
      continue;
    }
    const j = choose(options, rng), d = sides.indexOf(j);
    cells[i] |= 1 << d;
    cells[j] = 1 << ((d + 2) % 4);
    frontier.push(j);
  }
  return cells;
}

function connections(cells, n, i) {
  return adjacent(i, n).filter((j, d) => j >= 0 && (cells[i] & (1 << d)) &&
    (cells[j] & (1 << ((d + 2) % 4))));
}

// Walking outward from the goal also gives a shortest route back from every cell.
function walk(start, neighbours) {
  const parent = new Map([[start, start]]);
  for (const i of parent.keys())
    for (const j of neighbours(i)) if (!parent.has(j)) parent.set(j, i);
  return parent;
}

function pool(cells, n) {
  return walk(0, i => adjacent(i, n).filter(j => j >= 0 && cells[j] === cells[0]));
}

// These two pure helpers also let the offline tests replay any generated level.
export function gardenLevel(kind, level, rng) {
  const n = kind === 'flood' ? Math.min(7, 4 + Math.floor((level - 1) / 4))
    : Math.min(6, 3 + Math.floor((level + 1) / 4));
  const base = { kind, level, n };
  if (kind === 'flood') {
    const colours = Math.min(5, 3 + Math.floor((level - 1) / 5));
    const cells = Array.from({ length: n * n }, () => Math.floor(rng() * colours));
    // Start with a visible patch and at least one neighbouring colour.
    cells[1] = cells[0];
    cells[n] = (cells[0] + 1) % colours;
    return { ...base, cells, colours };
  }
  if (kind === 'maze') {
    // Prefer a longer path with real forks at higher settings, without
    // shrinking any controls or putting a clock on the player.
    let cells, best = -1;
    for (let attempt=0;attempt<Math.min(10,1+Math.floor(level/3));attempt++) {
      const candidate = tree(n,rng,true);
      const goal = candidate.length-1;
      const route = walk(goal,i=>connections(candidate,n,i));
      let score = 0;
      for (let i=0;i!==goal;i=route.get(i)) {
        score += connections(candidate,n,i).length>2 ? 3 : 1;
      }
      if (score>best) { cells = candidate; best = score; }
    }
    return { ...base,cells,path:[0] };
  }

  const target = tree(n, rng, false), cells = target.slice();
  const movable = cells.flatMap((mask, i) => canTurn(mask, i) ? [i] : []);
  const count = Math.min(level, movable.length);
  for (let k = 0; k < count; k++) {
    const i = movable.splice(Math.floor(rng() * movable.length), 1)[0];
    // Turn backwards so the first level is exactly one tap away.
    const steps = level <= 2 ? 1 : 1 + Math.floor(rng() * 3);
    for (let j = 0; j < steps; j++) cells[i] = turn(turn(turn(cells[i])));
    if (cells[i] === target[i]) cells[i] = turn(cells[i]);
  }
  const state = { ...base, target, cells };
  if (gardenView(state).done) {
    const i = target.findIndex(canTurn);
    state.cells = target.slice();
    state.cells[i] = turn(target[i]);
  }
  return state;
}

export function gardenView(state) {
  const { kind, cells, n } = state;
  if (kind === 'maze') {
    const { path } = state, at = path.at(-1), goal = cells.length - 1;
    const route = walk(goal, i => connections(cells, n, i));
    let distance = 0;
    for (let i = at; i !== goal; i = route.get(i)) distance++;
    return {
      at, goal, distance, tip: route.get(at), choices: connections(cells, n, at), done: at === goal,
      move: i => ({ ...state, path: i === path.at(-2) ? path.slice(0, -1) : [...path, i] }),
    };
  }
  if (kind === 'flood') {
    const joined = pool(cells, n);
    const move = colour => ({ ...state, cells: cells.map((c, i) => joined.has(i) ? colour : c) });
    // Only offer colours that grow the patch. The largest gain is a gentle hint.
    const choices = [], reachable = new Set();
    let best = joined.size, tip;
    for (let colour = 0; colour < state.colours; colour++) {
      const expanded = pool(move(colour).cells, n);
      if (expanded.size <= joined.size) continue;
      choices.push(colour);
      // The entire connected patch is a target, including its far side.
      for (const i of expanded.keys()) if (!joined.has(i)) reachable.add(i);
      if (expanded.size > best) { best = expanded.size; tip = colour; }
    }
    return { joined, reachable, choices, tip, move, done: joined.size === cells.length };
  }
  const joined = walk(0, i => connections(cells, n, i));
  const flowers = cells.flatMap((mask, i) => flower(mask, i) ? [i] : []);
  const wet = flowers.filter(i => joined.has(i)).length;
  const choices = cells.flatMap((mask, i) => canTurn(mask, i) ? [i] : []);
  // A backwards bend can be completely dry. Follow the intended route from
  // the spring to find the first break, even when the water stops before it.
  const route = walk(0, i => connections(state.target, n, i));
  const tip = [...route.keys()].find(i => cells[i] !== state.target[i]);
  return {
    joined, wet, total: flowers.length, choices, tip, done: wet === flowers.length,
    move: id => ({ ...state, cells: cells.map((mask, i) => i === id ? turn(mask) : mask) }),
  };
}

// All artwork is local and uses a fixed palette and paths.
const drop = `
  <circle cx="50" cy="52" r="41" fill="#135564" stroke="#ffdc80" stroke-width="4"/>
  <path fill="#079ece" stroke="#fff" stroke-width="3" d="M50 18C44 29 26 46 26 59a24 24 0 0 0 48 0C74 46 56 29 50 18Z"/>
  <path fill="#8be2fc" d="M50 22Q23 54 30 64Q32 49 54 42Z"/>
  <path d="M35 60q0 9 10 13" fill="none" stroke="white" stroke-width="5" stroke-linecap="round"/>`;
const bloom = `<g class="garden-bloom">
  <path d="M50 50Q-4 65 14 88Q43 93 50 50Q92 97 97 64Q86 46 50 50" fill="#427645" stroke="#174a32" stroke-width="2"/>
  ${Array.from({ length: 8 }, (_, i) => '<g transform="rotate(' + (45 * i) + ' 50 50)">' +
    '<path d="M50 47C13 14 49 1 50 10C62 0 79 22 50 47Z" stroke="#8f3e26" stroke-width="1.8"/>' +
    '<path d="M42 16Q38 21 44 27" fill="none" stroke="#fff5bc" stroke-linecap="round" stroke-width="3"/>' +
    '<path d="M50 42L48 26L53 40" fill="#8b322888"/></g>').join('')}
  <circle cx="50" cy="50" r="17" fill="#ffc854" stroke="#93451b" stroke-width="3"/>
  <circle cx="46" cy="45" r="8" fill="#ffe590"/>
  <path d="M44 50h1m5 -5h1m4 7h1m-8 5h1" stroke="#955c28" stroke-width="4" stroke-linecap="round"/></g>`;
const bug = `<g transform="translate(4 4) scale(.92)">
  <g stroke="#243134" stroke-width="4" stroke-linecap="round" fill="none">
    <path d="M46 26 33 13M54 26 67 13M26 46 12 39 14 31M21 60H9M25 72 13 81 16 86M74 46 88 39 86 31M79 60H91M75 72 87 81 84 86"/>
    <circle cx="50" cy="31" r="18" fill="#243134"/>
    <ellipse cx="50" cy="59" rx="31" ry="32" fill="#ea4a31"/>
    <path d="M50 27v64"/></g>
  <g fill="#243134"><circle cx="36" cy="47" r="6"/><circle cx="64" cy="47" r="6"/><circle cx="34" cy="69" r="7"/><circle cx="66" cy="69" r="7"/></g>
  <g fill="#fff8d9"><circle cx="44" cy="22" r="3"/><circle cx="56" cy="22" r="3"/>
    <path d="M23 61Q18 36 46 30Q27 39 23 61Z"/></g></g>`;
const palette = [
  [['دایرهٔ آبی', 'Blue circle'], '#176b98', '#cee8f6', 'M50 15a35 35 0 1 0 .01 0Z'],
  [['لوزی نارنجی', 'Orange diamond'], '#a85012', '#ffe1b4', 'M50 8 90 50 50 92 10 50Z'],
  [['مثلث سبز', 'Green triangle'], '#1d7254', '#cee9ca', 'M50 10 92 84 8 84Z'],
  [['قلب صورتی', 'Pink heart'], '#a42955', '#ffd6e4', 'M50 88 16 53C-9 22 32 1 50 29 68 1 109 22 84 53Z'],
  [['ستارهٔ بنفش', 'Purple star'], '#68499c', '#e8ddfc', 'M50 4 63 34 97 36 70 58 79 91 50 72 21 91 30 58 3 36 37 34Z'],
];
function art(markup) {
  const span = h('span', { class: 'garden-art', 'aria-hidden': true });
  span.innerHTML = '<svg viewBox="0 0 100 100">' + markup + '</svg>';
  return span;
}
function water(mask, i, n, parent) {
  const ends = ['50 0', '100 50', '50 100', '0 50'];
  const incoming = adjacent(i, n).indexOf(parent);
  const path = ends.map((end, d) => !(mask & (1 << d)) ? ''
    : d === incoming ? 'M' + end + 'L50 50' : 'M50 50L' + end).join('');
  return art(`
    <g fill="#7fa758"><path d="M17 19Q0 20 6 7Q15 6 17 19M17 19Q19 6 29 10Q30 18 17 19"/>
      <path d="M83 81Q100 80 94 93Q85 94 83 81M83 81Q81 94 71 90Q70 82 83 81"/></g>
    <g fill="none" stroke-linecap="round">
      <path d="${path}" stroke="#87503142" stroke-width="36" transform="translate(0 2)"/>
      <path d="${path}" stroke="var(--bank)" stroke-width="32"/>
      <path d="${path}" stroke="var(--water)" stroke-width="23"/>
      <path d="${path}" stroke="#ffffff57" stroke-width="12"/>
      <path d="${path}" class="garden-current" stroke="white" stroke-width="3.5" stroke-dasharray="8 22"/>
    </g>${!i ? drop : flower(mask, i) ? bloom : canTurn(mask, i) ?
      '<circle cx="50" cy="50" r="11" fill="#fff0bb" stroke="#79552a" stroke-width="1.5"/><path d="M56 50a6 6 0 1 0-2 5M51 48l5 2 1-5" fill="none" stroke="#77431d" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.6"/>' : ''}`);
}

// Small clusters of leaves follow the closed edges, leaving every opening clear.
function hedge(mask) {
  const leaves = directions.map((_, i) => mask & (1 << i) ? '' :
    '<g transform="rotate(' + (90 * i) + ' 50 50)"><path d="M28 0Q39 15 47 0M47 0Q57 12 64 0M74 0Q79 9 90 0" fill="#589046"/>' +
    '<path d="M12 0Q21 11 30 0M55 0Q66 14 79 0" fill="#93b652"/></g>').join('');
  if (!leaves) return null;
  const plant = art(leaves);
  plant.classList.add('garden-hedge');
  return plant;
}
function garden(ctx, kind) {
  const { root, t, num, level, rng, save, sound, win } = ctx;
  let state = ctx.state?.kind === kind && ctx.state.level === level
    ? ctx.state : gardenLevel(kind, level, rng);
  // Cells and maze paths are immutable snapshots. Store only the changing
  // part of each board and keep the original save shape for existing rounds.
  const history = [...(state.history || [])];
  const keyName = kind === 'maze' ? 'path' : 'cells';
  const store = () => save({ ...state, history: [...history] });
  let help = false;
  function render(focus, previous, moved) {
    const view = gardenView(state);
    const { n, cells } = state;
    const board = h('div', { class: 'garden-board', dir: 'ltr', style: { gridTemplateColumns: 'repeat(' + n + ', 1fr)' } });
    const actions = h('div', { class: 'garden-actions' });
    const commit = (next, id, previewed = false) => {
      history.push(state[keyName]);
      if (history.length > 40) history.shift();
      state = next;
      help = false;
      store();
      const done = render(kind === 'streams' ? '[data-cell="' + id + '"]' : '.garden-hint', previewed ? null : view, id);
      sound?.(done ? 'good' : 'tap');
      if (done) win();
    };
    const play = id => {
      if (!view.done && view.choices.includes(id)) commit(view.move(id), id);
    };
    const tile = (id, label, cls, content, props = {}) => h('button', {
      type: 'button', class: cls + (help && view.tip === id && !cls.startsWith('garden-square') ? ' garden-tip' : ''),
      'aria-label': label, disabled: view.done || !view.choices.includes(id), onClick: () => play(id), ...props,
    }, content);
    const position = i => t([
      'ردیف ' + num(1 + Math.floor(i / n)) + '، ستون ' + num(i % n + 1),
      'Row ' + num(1 + Math.floor(i / n)) + ', column ' + num(i % n + 1),
    ]);
    let prompt, progress;
    if (kind === 'streams') {
      prompt = help ? ['مسیر مشخص‌شده را بچرخانید', 'Turn the outlined path']
        : ['مسیرها را بچرخانید تا گل‌ها آب بخورند', 'Turn the paths to water every flower'];
      progress = num(view.wet) + ' / ' + num(view.total);
      cells.forEach((mask, i) => {
        const wet = view.joined.has(i);
        const name = !i ? ['چشمه', 'Spring'] : flower(mask, i) ? ['گل', 'Flower']
          : canTurn(mask, i) ? ['چرخش مسیر', 'Rotate path'] : ['چهارراه', 'Crossing'];
        const sides = directions.flatMap((pair, d) => mask & (1 << d) ? [t(pair)] : []);
        const label = [position(i), t(name), ...sides, t(wet ? ['آب دارد', 'Water flowing'] : ['خشک', 'Dry'])];
        const cell = tile(i, label.join(' · '), 'garden-stream' + (wet ? ' garden-wet' : ''),
          water(mask, i, n, view.joined.get(i)), { 'data-cell': i });
        if (wet && flower(mask, i)) cell.style.fill = ['#fa7454', '#f2af35', '#e66a95', '#a990eb'][i % 4];
        board.append(cell);
      });
    } else if (kind === 'maze') {
      prompt = help ? ['فلش مشخص‌شده را بزنید', 'Tap the outlined arrow']
        : ['کفشدوزک را به گل برسانید', 'Guide the ladybug to the flower'];
      progress = t([num(view.distance) + ' گام', num(view.distance) + (view.distance === 1 ? ' step' : ' steps')]);
      const sides = adjacent(view.at, n);
      // A swipe anywhere takes one step. Starting on the ladybug also
      // lets a finger follow an entire corridor, with one undo per stroke.
      let swipe;
      const squareAt = e => {
        const rect = board.getBoundingClientRect();
        const x = Math.floor((e.clientX - rect.left) * n / rect.width);
        const y = Math.floor((e.clientY - rect.top) * n / rect.height);
        return x >= 0 && x < n && y >= 0 && y < n ? y * n + x : -1;
      };
      board.addEventListener('pointerdown', e => {
        if (!e.isPrimary || e.button || view.done) return;
        swipe = { x: e.clientX, y: e.clientY, id: e.pointerId, trace: squareAt(e) === view.at, path: state.path };
      });
      board.addEventListener('pointermove', e => {
        if (swipe?.id !== e.pointerId) return;
        if (!swipe.drag && Math.hypot(e.clientX - swipe.x, e.clientY - swipe.y) > 14) {
          board.setPointerCapture(e.pointerId);
          swipe.drag = true;
        }
        if (!swipe.drag || !swipe.trace) return;
        let at = swipe.path.at(-1);
        const next = squareAt(e);
        if (at === view.goal || next < 0 || at === next) return;
        if (at % n !== next % n && Math.floor(at / n) !== Math.floor(next / n)) return;
        const by = Math.sign(next - at) * (at % n === next % n ? n : 1);
        while (at !== next && connections(cells, n, at).includes(at + by)) {
          at += by;
          swipe.path = swipe.path.at(-2) === at ? swipe.path.slice(0, -1) : [...swipe.path, at];
          swipe.traced = true;
          if (at === view.goal) break;
        }
        const origin = board.children[view.at], end = board.children[at];
        const bug = origin.querySelector('.garden-art:not(.garden-hedge)');
        bug.style.translate = (end.offsetLeft - origin.offsetLeft) + 'px ' + (end.offsetTop - origin.offsetTop) + 'px';
        for (const [i, el] of [...board.children].entries()) el.classList.toggle('garden-trail', swipe.path.includes(i));
      });
      const release = e => {
        if (swipe?.id !== e.pointerId) return;
        const { x, y, path, traced } = swipe;
        swipe = null;
        if (traced) {
          if (e.type === 'pointerup' && path.at(-1) !== view.at) commit({ ...state, path }, path.at(-1), true);
          else render();
          return;
        }
        const dx = e.clientX - x, dy = e.clientY - y;
        if (e.type === 'pointerup' && Math.max(Math.abs(dx), Math.abs(dy)) > 18)
          play(sides[Math.abs(dx) > Math.abs(dy) ? dx > 0 ? 1 : 3 : dy > 0 ? 2 : 0]);
      };
      board.addEventListener('pointerup', release);
      board.addEventListener('pointercancel', release);
      const pad = h('div', { class: 'garden-pad', dir: 'ltr' });
      directions.forEach((pair, d) => pad.append(tile(sides[d], t(pair), 'garden-arrow', arrows[d], { 'data-dir': d })));
      actions.append(pad);
      cells.forEach((mask, i) => {
        const player = i === view.at, goal = i === view.goal;
        const label = (player ? t(['کفشدوزک', 'Ladybug']) : goal ? t(['گل', 'Flower']) : '') + ' ' + position(i);
        const cls = 'garden-square' + (state.path.includes(i) ? ' garden-trail' : '') + (player ? ' garden-player' : goal ? ' garden-goal' : '');
        const walls = directions.map((_, d) => mask & (1 << d) ? '0' : '3px').join(' ');
        board.append(tile(i, label, cls, [hedge(mask), player ? art(bug) : goal ? art(bloom) : null],
          { 'data-cell': i, style: { borderWidth: walls } }));
      });
    } else {
      prompt = help ? ['نشانهٔ مشخص‌شده را بزنید', 'Tap the outlined symbol']
        : ['از گوشهٔ بالا سمت چپ، یک رنگ را گسترش دهید', 'Grow one colour from the top left'];
      progress = num(view.joined.size) + ' / ' + num(cells.length);
      const symbol = index => {
        const shape = '<path d="' + palette[index][3] + '"/>';
        return art('<g fill="currentColor">' + shape + '</g><g transform="translate(9 9) scale(.82)" fill="none" stroke="var(--light)" stroke-width="3" opacity=".47">' + shape + '</g>');
      };
      const paint = (node, index) => {
        node.style.setProperty('--tone', palette[index][1]);
        node.style.setProperty('--light', palette[index][2]);
        return node;
      };
      board.setAttribute('role', 'group');
      board.setAttribute('aria-label', t(palette[cells[0]][0]) + ' · ' + progress);
      cells.forEach((colour, i) => {
        const grown = view.joined.has(i);
        const tile = h('button', {
          type: 'button', class: 'garden-patch' + (grown ? ' garden-grown' : ''),
          'aria-label': position(i) + ' · ' + t(palette[colour][0]),
          disabled: view.done || !view.reachable.has(i), onClick: () => play(colour),
        }, symbol(colour));
        board.append(paint(tile, colour));
      });
      const bar = h('div', { class: 'garden-palette', dir: 'ltr' });
      for (let i = 0; i < state.colours; i++)
        bar.append(paint(tile(i, t(palette[i][0]), 'garden-colour', symbol(i), { 'data-colour': i }), i));
      actions.append(bar);
    }
    const hint = h('button', {
      type: 'button', class: 'garden-hint', disabled: view.done,
      onClick: () => {
        if (help) return play(view.tip);
        ctx.assist?.('hint');
        help = true;
        render('.garden-hint');
      },
    }, t(help ? ['نشانم بده', 'Show me'] : ['راهنما', 'Hint']));
    const undo = h('button', {
      type: 'button', class: 'garden-undo', disabled: !history.length || view.done,
      onClick: () => {
        if (!history.length || view.done) return;
        state = { ...state, [keyName]: history.pop() };
        help = false;
        ctx.assist?.('undo');
        store();
        render(history.length ? '.garden-undo' : '.garden-hint');
        sound?.('undo');
      },
    }, t(['برگردان', 'Undo']));
    actions.append(h('div', { class: 'garden-tools' }, undo, hint));
    const key = event => {
      if (kind !== 'maze') return;
      const d = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'].indexOf(event.key);
      if (d === -1) return;
      event.preventDefault();
      play(adjacent(view.at, n)[d]);
    };
    const box = h('div', { class: 'garden', 'data-game': kind, onKeydown: key },
      h('div', { class: 'garden-prompt', role: 'status' }, h('span', {}, t(prompt)),
        progress && h('strong', { dir: kind === 'maze' ? 'auto' : 'ltr' }, progress)),
      board, actions,
    );
    root.replaceChildren(box);
    if (previous && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      if (kind === 'maze') {
        const a = board.children[previous.at].getBoundingClientRect();
        const b = board.children[view.at].getBoundingClientRect();
        const bug = board.querySelector('.garden-player .garden-art:not(.garden-hedge)');
        bug.animate([
          { transform: 'translate(' + (a.x - b.x) + 'px,' + (a.y - b.y) + 'px)' },
          { transform: 'translate(' + (a.x - b.x) / 2 + 'px,' + (a.y - b.y) / 2 + 'px) rotate(-7deg) scale(1.09)' },
          { transform: 'none' },
        ], { duration: 200, easing: 'ease-out' });
      } else {
        if (kind === 'streams') {
          board.children[moved].querySelector('.garden-art').animate(
            [{ transform: 'rotate(-90deg)' }, { transform: 'none' }], { duration: 155, easing: 'ease-out' });
        }
        let delay = 0;
        for (const i of view.joined.keys()) {
          const item = board.children[i];
          if (kind === 'flood') {
            const scale = previous.joined.has(i) ? .94 : .76;
            item.animate([{ transform: 'scale(' + scale + ')' }, { transform: 'scale(1.04)' },
              { transform: 'none' }], { delay, duration: 215, fill: 'backwards' });
          } else if (!previous.joined.has(i) || i === moved) {
            item.querySelector('.garden-current').animate(
              [{ strokeDashoffset: 60 }, { strokeDashoffset: 0 }], { delay, duration: 760 });
            const blossom = item.querySelector('.garden-bloom');
            if (blossom) {
              blossom.animate([{ transform: 'scale(.6)' }, { transform: 'scale(1.12)' }, { transform: 'none' }],
                { delay, duration: 270, fill: 'backwards' }).onfinish = () => {
                  if (!item.isConnected) return;
                  const box = item.getBoundingClientRect();
                  ctx.burst?.(box.x + box.width / 2, box.y + box.height / 2, 'flower');
                };
            }
          }
          delay = Math.min(195, delay + 13);
        }
      }
    }
    if (focus && !view.done) box.querySelector(focus)?.focus({ preventScroll: true });
    return view.done;
  }
  render();
}

export const streams = ctx => garden(ctx, 'streams');
export const maze = ctx => garden(ctx, 'maze');
export const flood = ctx => garden(ctx, 'flood');

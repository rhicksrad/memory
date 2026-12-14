// Board engines may rebuild the whole DOM on a turn. Compare physical slots
// and piece identities across those redraws, independently of game state.
// Only subscribe to discrete boards. The continuously rendered games and
// games with their own complete motion (water, garden, sliding tiles etc.)
// never enter this observer.
const groups = {
  cards: 'solitaire freecell spider hearts spades colors pyramid',
  pieces: 'royal chess draughts mill pegs capture frogs knights queens noughts',
  piles: 'gammon sow race dice bones spools escape',
  words: 'letters guess jumble finder portraits pairs',
  logic: 'nonogram sudoku lanterns',
  study: 'cages sums towers binary regions stars loops safe matchnum balance chain wires bridges locks doubles',
  extras: 'boxes cats',
};
const families = new Map(Object.entries(groups).flatMap(([group, ids]) => ids.split(' ').map(id => [id, group])));
const all = (root, css) => Array.from(root.querySelectorAll(css));
const text = node => node.textContent;
const numbered = node => ({ node, value: text(node) });
const at = (x, y) => 'translate(' + x + 'px,' + y + 'px)';
const offset = (from, to) => [from.x - to.x, from.y - to.y];
const changed = (a, b) => !a || a.value !== b.value;
const active = node => node.getAttribute('aria-pressed') === 'true';

// No detached buttons, cloned listeners or changes to the hit area. Where a
// piece disappears completely, an inert illustration finishes its journey.
function animator(root) {
  const live = new Set();
  const hosts = new Map();
  function animate(node, frames, duration, delay = 0, host) {
    if (!node || !root.contains(node)) return;
    if (host) {
      host.classList.add('mv-raised');
      hosts.set(host, (hosts.get(host) || 0) + 1);
    }
    const motion = node.animate(frames, { duration, delay, fill: 'backwards' });
    function clear() {
      motion.onfinish = motion.oncancel = null;
      live.delete(cancel);
      if (host) {
        if (hosts.get(host) === 1) {
          hosts.delete(host);
          host.classList.remove('mv-raised');
        } else hosts.set(host, hosts.get(host) - 1);
      }
      if (node.classList.contains('mv-copy')) node.remove();
    }
    function cancel() { motion.cancel(); clear(); }
    live.add(cancel);
    motion.onfinish = motion.oncancel = clear;
  }
  function clear() {
    for (const cancel of live) cancel();
  }
  function copy(pos, style, label = '', color) {
    const layer = document.createElement('span');
    layer.className = 'mv-copy mv-' + style;
    layer.setAttribute('aria-hidden', 'true');
    layer.inert = true;
    layer.dataset.face = label;
    Object.assign(layer.style, {
      left: pos.x - pos.w / 2 + 'px', top: pos.y - pos.h / 2 + 'px',
      width: pos.w + 'px', height: pos.h + 'px',
    });
    if (color) layer.style.setProperty('--mv-color', color);
    root.append(layer);
    return layer;
  }
  function enter(node, delay = 0) {
    animate(node, [
      { transform: 'translateY(-7px) scale(.89)', opacity: 0, easing: 'ease-in' },
      { transform: 'translateY(1px) scale(1.015)', opacity: 1, offset: .68, easing: 'ease-out' },
      { transform: 'none' },
    ], 175, delay);
  }
  function turn(node, delay = 0) {
    animate(node, [
      { transform: 'perspective(400px) rotateY(-82deg)', opacity: .25, easing: 'ease-out' },
      { transform: 'perspective(400px) rotateY(5deg)', opacity: 1, offset: .76 },
      { transform: 'none' },
    ], 205, delay);
  }
  function fly(node, from, to, { lift = 10, delay = 0, angle = 0, duration, fade = false } = {}) {
    const [x, y] = offset(from, to);
    const distance = Math.hypot(x, y);
    const time = duration ?? Math.min(310, 144 + distance * .5);
    const liftAt = Math.min(lift, distance * .33);
    const host = node.closest('button, .pl-home, .pl-played, .club-step, .pl-other')
      || (node.matches('.study-tile,.club-domino,.pl-color') ? node : null);
    animate(node, [
      { transform: at(x, y) + ' rotate(' + angle + 'deg)', easing: 'cubic-bezier(.32,.04,.62,.49)' },
      { transform: at(x * .55, y * .55 - liftAt) + ' rotate(' + angle / 2 + 'deg)', offset: .38, easing: 'cubic-bezier(.25,.5,.49,1)' },
      { transform: 'none', opacity: 1, offset: .8 },
      { transform: at(0, -Math.min(2.5, lift * .16)), offset: .9 },
      { transform: 'none', opacity: fade ? 0 : 1 },
    ], time, delay, host);
  }
  function vanish(item, to, style, delay = 0) {
    const sprite = copy(to, style, item.value, item.color);
    fly(sprite, item, to, { lift: 16, duration: 235, delay, fade: true });
  }
  function flash(node, delay = 0) {
    animate(node, [{ opacity: .45 }, { opacity: 1, easing: 'ease-out' }], 160, delay);
  }
  return { animate, clear, copy, enter, turn, fly, vanish, flash };
}

// Centers are relative to the game, so scrolling never looks like a move.
// Rectangles are read together before any animation is started.
function measure(root) {
  const origin = root.getBoundingClientRect();
  return (node, extra) => {
    const { left, top, width: w, height: h } = node.getBoundingClientRect();
    return { node, x: left - origin.left + w / 2, y: top - origin.top + h / 2, w, h, ...extra };
  };
}

function readCards(root, id) {
  const pos = measure(root);
  if (id === 'pyramid') {
    return all(root, '.pl-number,.pl-void').map(node => pos(node, { value: text(node) }));
  }
  if (id === 'colors') {
    const info = node => pos(node, { value: text(node), color: getComputedStyle(node).backgroundColor });
    return { hand: all(root, '.pl-color-btn .pl-color').map(info), top: info(root.querySelector('.pl-row > .pl-color')),
      opponent: pos(root.querySelector('.pl-goal')) };
  }
  const cards = [];
  const scores = new Map();
  for (const node of all(root, '.pl-score')) scores.set(node.firstChild.textContent, pos(node));
  if (scores.size) {
    for (const [i, node] of all(root, '.pl-card').entries()) {
      const seat = node.closest('.pl-played');
      const source = seat && scores.get(seat.firstChild.textContent);
      cards.push(pos(node, { value: text(node), slot: (seat ? 'trick' : 'hand') + i, source }));
    }
  } else {
    const slots = all(root, '.pl-home,.pl-column,.pl-stock');
    slots.forEach((column, i) => {
      all(column, '.pl-card').forEach((node, j) => {
        cards.push(pos(node, { value: text(node), slot: i + '/' + j,
          stock: column.classList.contains('pl-stock') }));
      });
    });
  }
  const goal = root.querySelector('.pl-goal');
  return { cards, goal: goal && pos(goal) };
}

function cards(id, old, now, a) {
  if (id === 'pyramid') {
    const removed = old.filter((item, i) => item.value && changed(now[i], item));
    const reserve = now.at(-1);
    if (removed.length === 2) {
      const x = (removed[0].x + removed[1].x) / 2, y = (removed[0].y + removed[1].y) / 2;
      for (const card of removed) a.vanish(card, { ...card, x, y }, 'rank');
    }
    if (reserve?.value && changed(old.at(-1), reserve)) a.flash(reserve.node);
    now.forEach((item, i) => {
      if (item.value && old[i] && !old[i].value) a.flash(item.node);
    });
    return;
  }
  if (id === 'colors') {
    const unpaired = old.hand.slice();
    for (const card of now.hand) {
      const i = unpaired.findIndex(c => c.value === card.value);
      if (i >= 0) unpaired.splice(i, 1);
      else a.enter(card.node);
    }
    const played = unpaired[0];
    if (old.hand.length !== now.hand.length + 1 || !played) return;
    if (played.value === now.top.value) {
      a.fly(now.top.node, played, now.top, { angle: -7 });
    } else {
      // Both players may play in one render. Show the person's card first.
      a.vanish(played, { ...played, x: now.top.x, y: now.top.y }, 'color');
      a.fly(now.top.node, now.opponent, now.top, { delay: 175, angle: 6, duration: 195 });
    }
    return;
  }

  // Match unchanged slots before equal ranks. Spider has three copies of
  // each rank, so matching by face alone would send the wrong stack flying.
  const outgoing = old.cards.slice(), arrivals = [];
  for (const card of now.cards) {
    const i = outgoing.findIndex(c => c.slot === card.slot && c.value === card.value);
    if (i >= 0) outgoing.splice(i, 1);
    else arrivals.push(card);
  }
  let stagger = 0;
  for (const card of arrivals) {
    const i = outgoing.findIndex(c => c.value === card.value);
    const source = i >= 0 ? outgoing.splice(i, 1)[0] : null;
    if (source && Math.hypot(...offset(source, card)) > 2) {
      const handShift = (id === 'hearts' || id === 'spades') && !card.source && !source.source;
      a.fly(card.node, source, card, {
        lift: handShift ? 0 : 15, duration: handShift ? 130 : undefined, delay: handShift ? 0 : stagger,
      });
      if (!handShift) stagger += 22;
    } else if (!source && card.source) {
      a.fly(card.node, card.source, card, { angle: 9, delay: stagger += 55, duration: 186 });
    } else if (!source && (card.stock || id==='solitaire')) a.turn(card.node);
  }
  if (id === 'spider' && outgoing.length && now.goal) {
    outgoing.slice(-6).forEach((card, i) => a.vanish(card, { ...card, x: now.goal.x, y: now.goal.y }, 'rank', i * 18));
    a.enter(now.goal.node, 190);
  }
}

const squareSelectors = {
  royal: '.royal-cell', chess: '.pl-check', frogs: '.club-pad',
};
function readPieces(root, id) {
  const pos = measure(root);
  const squares = all(root, squareSelectors[id] || '.club-cell');
  return squares.map((node, i) => {
    const figure = node.querySelector('svg,.club-frog,.club-counter');
    let value;
    if (id === 'royal') value = figure?.getAttribute('class');
    else if (id === 'chess') value = figure && 'piece';
    else if (id === 'knights') value = node.hasAttribute('data-last') ? 'knight' : null;
    else if (id === 'queens' || id === 'noughts') value = text(node) === '·' ? '' : text(node);
    else if (figure) value = node.dataset.side;
    return value ? pos(node, { value, figure, i }) : null;
  });
}

function pieces(id, old, now, a) {
  const incoming = now.filter(p => p && changed(old[p.i], p));
  const removed = old.filter(p => p && changed(now[p.i], p));
  if (!incoming.length) return;
  if (id === 'royal' && !incoming.some(p => p.node.classList.contains('royal-land'))) return;
  for (const target of incoming) {
    const candidates = removed.filter(p => p.value === target.value);
    let from = candidates[0];
    if (id === 'royal' && candidates.length === 2) {
      // Castling redraws the king and rook together.
      const king = target.node.classList.contains('royal-land');
      from = candidates.find(p => (p.i % 8 === 4) === king);
    }
    if (id === 'pegs' && candidates.length === 2) {
      // The nearer peg is being jumped over.
      from = candidates.sort((p, q) => Math.abs(q.i - target.i) - Math.abs(p.i - target.i))[0];
    }
    if (target.figure) {
      if (from) a.fly(target.figure, from, target, {
        lift: id === 'frogs' ? 31 : id === 'pegs' || id === 'draughts' ? 17 : 5,
      });
      else a.enter(target.figure);
    } else {
      moveInk(a, target, from);
    }
  }
}

const boards = {
  cards: [readCards, cards], pieces: [readPieces, pieces], piles: [readPiles, piles],
  words: [readWords, words], logic: [readCells, cells], study: [readStudy, study],
  extras: [readCells, cells],
};

export function observeMoves(root, id) {
  const group = families.get(id);
  if (!group || !root.animate || !globalThis.MutationObserver || !globalThis.matchMedia) return () => {};
  const [read, play] = boards[group];
  const a = animator(root);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const inPlace = group === 'logic';
  // Observe only the engine's redraw boundary. Ignore confetti, temporary
  // artwork, and status messages that can change independently of the game.
  const container = root.querySelector('.club-stage,.paths-board,.study-board,.table-board,.logic-grid') || root;
  let previous, marker;
  const observer = new MutationObserver(() => {
    if (!root.isConnected || reduced.matches || (!inPlace && marker === container.firstElementChild)) return;
    marker = container.firstElementChild;
    if (!marker) return;
    a.clear();
    const next = read(root, id);
    play(id, previous, next, a);
    previous = next;
  });
  function stop() {
    observer.disconnect();
    a.clear();
    root.classList.remove('mv-surface');
    previous = marker = null;
  }
  function start() {
    if (reduced.matches) return stop();
    root.classList.add('mv-surface');
    marker = container.firstElementChild;
    previous = read(root, id);
    observer.observe(container, inPlace
      ? { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-pressed', 'data-color'] }
      : { childList: true });
  }
  start();
  reduced.addEventListener?.('change', start);
  return () => {
    reduced.removeEventListener?.('change', start);
    stop();
  };
}

function readPiles(root, id) {
  const pos = measure(root);
  if (id === 'escape') return all(root, '.paths-block').map(node => pos(node, {
    value: text(node), color: node.style.getPropertyValue('--piece'), slot: node.style.gridArea,
  }));
  if (id === 'bones') return all(root, '.club-domino').map(node => pos(node, {
    value: node.getAttribute('aria-label'), inHand: !!node.closest('.club-hand'),
  }));
  if (id === 'race' || id === 'dice') {
    const steps = all(root, '.club-step').map(node => pos(node));
    const runners = new Map();
    steps.forEach(({ node }, i) => {
      for (const runner of all(node, '.club-counter')) {
        runners.set(runner.dataset.side + text(runner), pos(runner, { i }));
      }
    });
    const dice = all(root, '.club-pips').map(node => ({
      node, value: node.childElementCount, held: active(node.parentElement),
    }));
    return { steps, runners, dice };
  }
  const [slot, piece] = {
    sow: ['.club-pit', '.club-seeds i'], spools: ['.paths-spindle', '.paths-reel'],
    gammon: ['.pl-point', '.pl-discs span'],
  }[id];
  const slots = all(root, slot);
  if (id === 'sow') slots.sort((p, q) => p.dataset.move - q.dataset.move);
  const stacks = slots.map((node, i) => {
    const items = all(node, piece).map(item => pos(item));
    const count = id === 'sow' ? Number(text(node).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))) : items.length;
    return pos(node, { i, count, items });
  });
  const home = root.querySelector('.pl-race > .pl-row');
  return { stacks, home: home && pos(home) };
}

function race(old, now, a) {
  for (const [key, target] of now.runners) {
    const from = old.runners.get(key);
    if (!from || target.i === from.i) continue;
    // Follow the actual track around corners. A displaced runner returns
    // home in one hop instead of backtracking all the way round.
    if (target.i < from.i) {
      a.fly(target.node, from, target, { lift: 23, delay: 115 });
      continue;
    }
    const stops = [from, ...now.steps.slice(from.i + 1, target.i), target];
    const frames = [];
    stops.forEach((p, i) => {
      const [x, y] = offset(p, target);
      frames.push({ transform: at(x, y), easing: 'ease-out' });
      if (p !== target) {
        const q = stops[i + 1];
        frames.push({ transform: at(x + (q.x - p.x) / 2, y + (q.y - p.y) / 2 - 7), easing: 'ease-in' });
      }
    });
    a.animate(target.node, frames, 108 + 51 * (target.i - from.i), 0, target.node.closest('.club-step'));
  }
  if (now.dice.some((die, i) => changed(old.dice[i], die))) {
    now.dice.forEach(({ node, held }, i) => {
      if (!held) a.animate(node, [
        { transform: 'translateY(-2px) rotate(-28deg)' },
        { transform: 'translateY(-7px) rotate(15deg)', offset: .39, easing: 'ease-in' },
        { transform: 'translateY(1px) rotate(-3deg)', offset: .72 },
        { transform: 'none' },
      ], 215, i * 19);
    });
  }
}

function piles(id, old, now, a) {
  if (id === 'race' || id === 'dice') return race(old, now, a);
  if (id === 'escape') {
    now.forEach((block, i) => {
      const from = old[i];
      if (!from || from.slot === block.slot) return;
      // Keep the drag target at the new square throughout the slide.
      const sprite = a.copy(block, 'block', block.value, block.color);
      if (block.h > block.w) sprite.classList.add('mv-block-tall');
      a.fly(sprite, from, block, { lift: 0, duration: 163 });
      a.animate(block.node, [{ opacity: 0 }, { opacity: 0 }], 163);
    });
    return;
  }
  if (id === 'bones') {
    for (const item of now) {
      const reverse = item.value.split(' · ').reverse().join(' · ');
      const from = old.find(d => d.value === item.value || d.value === reverse);
      if (from && from.inHand !== item.inHand) {
        a.fly(item.node, from, item, { angle: item.value === from.value ? -6 : 180, lift: 17 });
      }
    }
    return;
  }
  const stacks = now.stacks;
  const lost = old.stacks.filter(p => p.count > stacks[p.i].count);
  if (!lost.length) return;
  const gained = stacks.filter(p => p.count > old.stacks[p.i].count);
  if (id === 'sow') {
    const pit = lost.find(p => !p.node.disabled) || lost[0];
    for (const to of gained) {
      const order = (to.i - pit.i + stacks.length) % stacks.length;
      const delay = Math.min(125, order * 23);
      const seed = to.items.at(-1);
      if (seed && to.count <= 8) a.fly(seed.node, pit, seed, { delay, duration: 190, lift: 14 });
      else a.flash(to.node, delay);
    }
  } else if (id === 'spools') {
    const from = lost[0].items.at(-1);
    const to = gained[0]?.items.at(-1);
    if (!from || !to) return;
    const [x, y] = offset(from, to);
    const up = Math.min(lost[0].y - lost[0].h / 2, gained[0].y - gained[0].h / 2) - to.y - 5;
    a.animate(to.node, [
      { transform: at(x, y), easing: 'ease-out' },
      { transform: at(x, up), offset: .23, easing: 'ease-in-out' },
      { transform: at(0, up), offset: .61, easing: 'ease-in' },
      { transform: 'none', offset: .86 },
      { transform: at(0, -2) },
      { transform: 'none' },
    ], 328, 0, gained[0].node);
  } else {
    // Both sides can finish a move in a single redraw.
    const coins = lost.flatMap(p => p.items.slice(stacks[p.i].count).map(item => ({ ...item, other: p.i < 6 })));
    let delay = 0;
    for (const stack of gained) {
      for (const to of stack.items.slice(old.stacks[stack.i].count)) {
        const index = coins.findIndex(c => c.other === (stack.i < 6));
        if (index >= 0) a.fly(to.node, coins.splice(index, 1)[0], to, { delay: delay += 37, lift: 18 });
      }
    }
    if (now.home) {
      for (const coin of coins) {
        coin.color = coin.other ? '#b64137' : '#11837d';
        a.vanish(coin, { ...coin, x: now.home.x, y: now.home.y }, 'coin', delay += 37);
      }
    }
  }
}

function readWords(root, id) {
  if (id === 'pairs') return all(root, '.pl-petal').map(node => ({
    node, face: node.querySelector('svg'), found: node.classList.contains('pl-found'),
  }));
  if (id === 'finder' || id === 'portraits') {
    return all(root, id === 'finder' ? '.pl-tiles button' : '.pl-guest').map(node => ({
      node, value: node.disabled || node.matches('.pl-ready,.pl-chosen'),
    }));
  }
  const pos = measure(root);
  const letter = node => pos(node, { value: text(node) });
  return {
    keys: all(root, '.pl-word .pl-tiles button').map(letter),
    answer: all(root, '.pl-word > .pl-row .pl-letter').map(letter),
    trials: all(root, '.pl-trials > .pl-row').map(numbered),
  };
}

function words(id, old, now, a) {
  if (id === 'pairs') return now.forEach((p, i) => {
    if (p.face && !old[i]?.face) a.turn(p.face);
    else if (p.found && !old[i]?.found) a.flash(p.node);
  });
  if (id === 'finder' || id === 'portraits') {
    let delay = 0;
    return now.forEach((p, i) => {
      if (p.value && changed(old[i], p)) a.flash(p.node, delay += 35);
    });
  }
  if (now.trials.length && changed(old.trials.at(-1), now.trials.at(-1))) {
    all(now.trials.at(-1).node, '.pl-letter').forEach((node, i) => a.turn(node, i * 38));
  }
  now.answer.forEach((item, i) => {
    if (item.value === '_' || !changed(old.answer[i], item)) return;
    const from = old.keys.find((k, j) => k.value === item.value && !k.node.disabled && now.keys[j]?.node.disabled)
      || old.keys.find(k => k.value === item.value);
    if (from) moveInk(a, item, from);
  });
}

function moveInk(a, target, from) {
  // Shift the ink of a label rather than the focus ring or hit target.
  const [x, y] = from ? offset(from, target) : [0, -9];
  const color = getComputedStyle(target.node).color;
  const ink = (dx, dy) => ({ color: 'transparent', textShadow: dx + 'px ' + dy + 'px 0 ' + color });
  a.animate(target.node, [ink(x, y), ink(x * .47, y * .47 - (from ? 15 : 0)), ink(0, 1), ink(0, 0)],
    from ? 240 : 160, 0, target.node);
}

function readCells(root, id) {
  if (id === 'boxes') {
    return all(root, '.table-boxes [data-owner]').map(node => ({ node, value: node.dataset.owner }));
  }
  if (id === 'cats') {
    return all(root, '.cat-grid button').map(node => ({ node, value: node.classList.contains('kitten') }));
  }
  return all(root, '.logic-cell').map(node => ({
    node, value: id === 'lanterns' ? active(node) : node.dataset.color || text(node),
  }));
}

function cells(id, old, now, a) {
  let count = 0;
  now.forEach((p, i) => {
    if (!changed(old[i], p) || ++count > 12) return;
    const { node } = p;
    if (id === 'cats') {
      if (p.value) a.enter(node.querySelector('svg'));
    } else if (id === 'boxes') {
      if (p.value === '0') return;
      if (node.matches('.table-piece')) a.enter(node, 120);
      else {
        const scale = node.matches('.table-v') ? 'scaleY' : 'scaleX';
        a.animate(node, [{ transform: scale + '(0)', transformOrigin: 'top left' },
          { transform: scale + '(1)', transformOrigin: 'top left' }], 145);
      }
    } else if (id === 'lanterns') {
      a.animate(node.querySelector('.logic-lantern'),
        [-7, 5, -2, 0].map(deg => ({ transformOrigin: '50% 0%', transform: 'rotate(' + deg + 'deg)' })),
        277, count * 10);
    } else if (id === 'sudoku' && p.value) moveInk(a, p);
    else a.flash(node, count * 12);
  });
}

function readStudy(root, id) {
  const selectors = {
    doubles: '.study-tile', stars: '.study-region', loops: '.study-edge', safe: '.study-cell',
    regions: '.study-cell', balance: '.study-pair', matchnum: '.study-pair', locks: '.study-slot',
    bridges: '.study-paths polyline', chain: '.study-paths polyline', wires: '.study-paths polyline',
  };
  if (id === 'locks') {
    const pos = measure(root);
    const keys = all(root, '.study-keypad button').map(node => pos(node, numbered(node)));
    const slots = all(root, '.study-slot').map(node => pos(node, numbered(node)));
    return { keys, slots, guesses: all(root, '.study-entry') };
  }
  const pos = id === 'doubles' && measure(root);
  return all(root, selectors[id] || '.study-value').map(node => {
    if (id === 'doubles') return pos(node, { value: +node.dataset.value, color: getComputedStyle(node).backgroundColor });
    if (node.matches('polyline')) return { node, value: node.getAttribute('points'),
      width: node.getAttribute('stroke-width'), length: node.getTotalLength?.() };
    if (id === 'loops') return { node, value: active(node) };
    if (id === 'regions') return { node, value: node.classList.contains('study-filled') };
    if (id === 'safe') return { node, value: node.matches('.study-open') ? 'open' : text(node) };
    return numbered(node);
  });
}

// Find the direction that accounts for every visible number. No new tiles
// are dealt during Doubles, so the old line can be matched in order.
function tileMoves(old, now) {
  const n = Math.sqrt(now.length);
  const axis = Array.from({ length: n }, (_, i) => i);
  direction: for (let d = 0; d < 4; d++) {
    const moves = [];
    for (const i of axis) {
      const slots = axis.map(j => d % 2 ? i * n + j : j * n + i);
      if (d >= 2) slots.reverse();
      const line = slots.map(k => old[k]).filter(p => p.value);
      for (const k of slots) {
        const to = now[k];
        if (!to.value && !line.length) break;
        const from = line.shift();
        if (!from || !to.value) continue direction;
        if (from.value === to.value) {
          if (old[k] !== from) moves.push({ to, from });
        } else {
          const pair = line.shift();
          if (pair?.value !== from.value || to.value !== 2 * from.value) continue direction;
          moves.push({ to, from, pair });
        }
      }
    }
    return moves;
  }
}

function slideNumbers(old, now, a) {
  const moves = tileMoves(old, now);
  if (!moves) { // Undo can split a tile into two again.
    now.forEach((p, i) => { if (p.value && changed(old[i], p)) a.enter(p.node); });
    return;
  }
  for (const { to, from, pair } of moves) {
    if (!pair) {
      a.fly(to.node, from, to, { lift: 0, duration: 174 });
      continue;
    }
    for (const p of [from, pair]) {
      const sprite = a.copy(to, 'number', text(p.node), p.color);
      a.fly(sprite, p, to, { lift: 0, duration: 165, fade: true });
    }
    a.enter(to.node, 117);
  }
}

function drawLines(old, now, a) {
  for (const line of now) {
    if (old.some(p => p.value === line.value && p.width === line.width)) continue;
    const { node, value } = line;
    if (!line.length) continue;
    // Already connected segments stay visible. Only draw the extension.
    const length = line.length;
    const previous = old.find(p => value.startsWith(p.value + ' '));
    if (old.some(p => p.value.startsWith(value + ' '))) continue;
    const start = previous?.length || 0;
    const dash = length + 'px ' + length + 'px';
    a.animate(node, [
      { strokeDasharray: dash, strokeDashoffset: (length - start) + 'px', easing: 'ease-out' },
      { strokeDasharray: dash, strokeDashoffset: '0px' },
    ], 179);
  }
}

function study(id, old, now, a) {
  if (id === 'doubles') return slideNumbers(old, now, a);
  if (id === 'bridges' || id === 'wires' || id === 'chain') return drawLines(old, now, a);
  if (id === 'locks') {
    if (now.guesses.length > old.guesses.length) a.enter(now.guesses[0]);
    now.slots.forEach((p, i) => {
      if (p.value !== '·' && changed(old.slots[i], p)) moveInk(a, p, old.keys.find(k => k.value === p.value));
    });
    return;
  }
  let count = 0;
  now.forEach((p, i) => {
    if (!changed(old[i], p) || ++count > 12) return;
    if (id === 'stars') {
      if (p.value === '★') moveInk(a, p);
    } else if (p.node.matches('.study-value')) {
      if (p.value) a.enter(p.node);
    } else if ((id === 'balance' || id === 'matchnum') && p.node.disabled) a.turn(p.node, count * 27);
    else a.flash(p.node, count * 14);
  });
}

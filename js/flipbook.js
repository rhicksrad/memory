// Twelve inked frames per strip. Each effect uses one cached local SVG
// and one compositor animation, with no per-frame timers or DOM updates.
const frames = 12;
const travel = [.08, .22, .37, .52, .65, .76, .84, .90, .94, .97, .99, 1];
const pop = [.19, .42, .73, .96, 1.08, 1, .94, .85, .72, .54, .33, .12];
const fade = [.65, .92, 1, 1, 1, 1, .98, .93, .83, .65, .39, .13];
const repeat = (n, draw) => Array.from({ length: n }, (_, j) => draw(j)).join('');
const round = n => Math.round(n * 100) / 100;
const group = (transform, shapes) => `<g transform="${transform}">${shapes}</g>`;
const rotate = (a, shapes) => group(`rotate(${round(a)})`, shapes);
const place = (x, y, s, shapes) => group(`translate(${round(x)} ${round(y)}) scale(${round(s)})`, shapes);
const path = (d, fill, stroke = 'none', w = 1) => `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`;
const dot = (x, y, r, color) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;
const glint = path('M0 -7Q1 -1 5 0Q1 1 0 7Q-1 1 -5 0Q-1 -1 0 -7', '#fffbd0', '#f2ad33', .8);
const colors = ['#fa5779', '#ffbc37', '#3fdac5', '#9a84ff'];

function flower(i, t, size) {
  const shape = [
    'M0 0Q-4 -7 0 -17Q4 -8 0 0',
    'M0 0C-6 -9 -5 -21 1 -20Q7 -15 0 0',
    'M0 0C-14 -19 0 -30 6 -20Q11 -12 0 0',
    'M0 0C-19 -19 -5 -32 1 -25C13 -29 15 -10 0 0',
  ][Math.min(3, i)];
  const petals = repeat(7, j => rotate(j * 360 / 7 + 42 * t,
    place(0, -Math.max(0, i - 5) * 4, size,
      path(shape, j % 2 ? '#fa5377' : '#ff7562', '#fff0da', 1.3) +
      (i > 1 ? path('M0 -3Q-6 -12 -3 -18Q1 -14 0 -3', '#ffb198') : ''))));
  return repeat(7, j => rotate(j * 360 / 7, place(0, -42 * t, size * .7, glint))) +
    petals + place(0, 0, size, dot(0, 0, 10, '#ffb62b') + dot(0, -1, 8, '#ffe974') +
      repeat(6, j => rotate(j * 60, dot(0, -5, 1.25, '#e68b2a'))));
}

function spark(i, t, size) {
  const gem = path('M-21 -6L-11 -16H11L21 -6L0 20Z', '#3dc5f7', '#fff', 2.8) +
    path('M-21 -6H-8L0 20', '#147fb9') + path('M-8 -6H8L0 20', '#21dbc7') +
    path('M8 -6H21L0 20', '#2260ad') + path('M-21 -6L-11 -16L-8 -6H8L11 -16L21 -6', '#97f5ff') +
    path('M-8 -6L0 -16L8 -6', '#f7ffff') +
    path('M-14 -9L-10 -13M-13 -3L-6 6', 'none', '#fff', 1.6);
  return dot(0, 0, round(46 * size), 'url(#glow)') +
    repeat(8, j => rotate(j * 45 + 24 * t, place(0, -40 * t, size * (j % 2 ? 1 : .58), glint))) +
    place(0, 0, size, rotate(-25 + t * 37, gem + place(26 * t - 13, -10, 1.4, glint)));
}

function splash(i, t, size) {
  const ring = (r, color, w) => `<ellipse rx="${round(r)}" ry="${round(.51 * r)}" fill="none" stroke="${color}" stroke-width="${round(w)}"/>`;
  const water = path('M0 7Q-9 -5 0 -7Q9 -5 0 7', '#23b9ea', '#d9fbff', 1.2) + dot(-1, -3, 1.5, '#fff');
  return place(0, 5, 1, ring(43 * t, '#19b3c5', 3.4 * size) +
    ring(41 * t, '#e1ffff', 1.5 * size) + ring(28 * t, '#65e6ff', 2.8 * size)) +
    repeat(9, j => {
      const a = j * 2 * Math.PI / 9;
      const lift = (j % 2 ? 29 : 20) * Math.sin(i * Math.PI / 11);
      return place(39 * t * Math.sin(a), 5 - 20 * t * Math.cos(a) - lift + i, size,
        rotate(67 * Math.sin(a) + 11 * i, water));
    });
}

function star(i, t, size) {
  const shape = path('M0 -19L6 -6L20 -5L10 5L12 18L0 11L-12 18L-10 5L-20 -5L-6 -6Z', '#ffcf34', '#fff8d2', 2) +
    path('M0 0L20 -5L10 5L12 18ZM0 0L0 11L-12 18ZM0 0L-20 -5L-6 -6Z', '#ff8c30') +
    path('M0 -16V0L-6 -6Z', '#fff8bc');
  return repeat(16, j => rotate(j * 22.5 + 7,
    place(0, -(j % 2 ? 42 : 34) * t, size, j % 2
      ? path('M0 11Q-4 -4 0 -4Q4 -4 0 11', colors[(j >> 1) % 4], '#fff', .7)
      : rotate(90 * t, glint)))) +
    place(0, 0, size, rotate(42 * t - 34, shape));
}

function paper(i, t, size) {
  const flap = [.35, .78, 1, .65, .19, .62, .97, .72, .28, .53, 1, .62];
  return repeat(6, j => rotate(j * 60, place(0, -34 * t, size * .52, glint))) +
    repeat(3, j => {
      const spread = flap[(i + j * 3) % frames];
      const wing = path('M0 0L15 -11L11 2L6 9L0 3Z', colors[j], '#fff6e3', .85) +
        path('M0 0L11 2L6 9Z', ['#c53368', '#ed7434', '#188ba5'][j]) +
        path('M0 0L15 -11L7 -2Z', '#fff7d1');
      const wings = group(`scale(${spread} 1)`, wing + group('scale(-1 1)', wing)) +
        path('M0 4V-3L-2 -6M0 -3L2 -6', 'none', '#383151', 1.2);
      return place((j - 1) * 31 * t, 10 - [19, 44, 26][j] * t + 2 * Math.sin(i), .55 + .47 * size,
        rotate((j - 1) * 31 - 9 + 15 * t, wings));
    });
}

const draw = { flower, spark, splash, star, paper };
const strips = new Map();
const live = new Set();

function strip(type) {
  if (strips.has(type)) return strips.get(type);
  const cells = repeat(frames, i => `<g transform="translate(${50 + 100 * i} 50)" opacity="${fade[i]}">${draw[type](i, travel[i], pop[i])}</g>`);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${100 * frames} 100" stroke-linecap="round" stroke-linejoin="round">
    <defs><radialGradient id="glow"><stop stop-color="#faffdb"/><stop offset="1" stop-color="#87fbff" stop-opacity="0"/></radialGradient></defs>${cells}</svg>`;
  const uri = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  strips.set(type, uri);
  return uri;
}

export function burst(root, x, y, type = 'spark') {
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Object.hasOwn(draw, type) ||
      document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (live.size >= 5) live.values().next().value();
  const frame = document.createElement('span');
  frame.className = 'fb-burst';
  frame.dataset.type = type;
  frame.setAttribute('aria-hidden', 'true');
  frame.style.left = Math.round(x) + 'px';
  frame.style.top = Math.round(y) + 'px';
  frame.style.setProperty('--fb-count', frames);
  const img = new Image();
  img.alt = '';
  img.src = strip(type);
  frame.append(img);
  const remove = () => {
    clearTimeout(timeout);
    live.delete(remove);
    frame.remove();
  };
  const timeout = setTimeout(remove, 950); // Also clean up interrupted animations.
  live.add(remove);
  frame.addEventListener('animationend', remove, { once: true });
  (root?.closest('dialog[open]') || document.body).append(frame);
}

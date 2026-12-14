// A different geometric endpaper for every lesson. One tile is drawn from
// its center and its four corners, so matching edges meet without seams.
const pigments = [
  ["#092f53", "#096c83", "#e6b454", "#ae4431", "#fbefd7"],
  ["#124742", "#23998b", "#efbf61", "#b03343", "#f6e3bb"],
  ["#4a1c2c", "#943249", "#eeb657", "#118077", "#fff2d2"],
  ["#1e2b62", "#1558a0", "#e1ab53", "#179b9b", "#f8e8b9"],
  ["#342242", "#784875", "#f2c367", "#157478", "#f6e8d9"],
  ["#0b4253", "#02727c", "#deae53", "#ce6635", "#fff5d6"],
  ["#273747", "#4e6982", "#fad37a", "#b53933", "#f6e2be"],
  ["#531e21", "#ae4132", "#ffc267", "#248988", "#f7e1bc"],
  ["#12233d", "#163e61", "#e49c46", "#9c3457", "#f2dfb7"],
  ["#253d33", "#547247", "#f4c364", "#a34a39", "#f8e9cc"],
  ["#1e2651", "#2759a4", "#f4d392", "#a6423a", "#f8f3ce"],
  ["#242e51", "#43737e", "#eebc5d", "#cd663d", "#f6e8d4"],
];
const ring = (n, path) =>
  Array.from(
    { length: n },
    (_, i) => `<g transform="rotate(${(360 * i) / n})">${path}</g>`,
  ).join("");
const star = (n, outer, inner) =>
  Array.from({ length: 2 * n }, (_, i) => {
    const angle = (Math.PI * i) / n,
      r = i % 2 ? inner : outer;
    return (
      (r * Math.cos(angle)).toFixed(2) + "," + (r * Math.sin(angle)).toFixed(2)
    );
  }).join(" ");
export function endpaper(id) {
  const [base, petal, gold, red, ivory] =
    pigments[(Math.floor(id / 5) * 5 + (id % 5) * 7) % pigments.length];
  const n = [8, 12, 10, 16, 6][id % 5];
  const style = Math.floor(id / 5);
  const x = [24, 17, 19, 12, 30][id % 5];
  const tip =
    style % 3 === 0
      ? `M0 0 Q${x} -22 0 -60 Q-${x} -22 0 0Z`
      : style % 3 === 1
        ? `M0 -9 L${x * 0.57} -36 L0 -59 L-${x * 0.57} -36 Z`
        : `M0 -8 C${x} -32 0 -36 0 -58 C0 -36 -${x} -32 0 -8Z`;
  const petals = `<path d="${tip}" fill="${petal}"/><path d="M0 -20 Q-7 -28 0 -47 Q7 -28 0 -20" fill="${style % 2 ? red : ivory}"/><circle cy="-31" r="1.9" fill="${base}"/>`;
  const rosette = `<polygon points="${star(n, 62, 39)}" fill="${base}" stroke-width="1.7"/>
 ${ring(n, petals)}<polygon points="${star(n, 23, 15)}" fill="${red}"/><polygon points="${star(n, 14, 8)}" fill="${ivory}"/><circle r="5" fill="${petal}"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160">
 <rect width="160" height="160" fill="${base}"/>
 <defs><g id="rose">${rosette}</g></defs>
 <g stroke="${gold}" stroke-width=".85" stroke-linejoin="round">
 <g transform="translate(80 80)">${ring(4, `<path d="M0 -80 L80 0 L0 -52 L-80 0Z" fill="${petal}"/><path d="M0 -58 Q-21 -99 -36 -64 T0 -58 M0 -58 Q21 -99 36 -64 T0 -58" fill="${base}"/><circle cy="-74" r="4" fill="${red}"/>`)}
 <use href="#rose" transform="rotate(${style >= 12 ? 180 / n : 0})"/></g>
 ${[
   [0, 0],
   [0, 160],
   [160, 160],
   [160, 0],
 ]
   .map(
     ([a, b]) =>
       `<use href="#rose" transform="translate(${a} ${b}) scale(${0.72 + (style % 4) * 0.05})"/>`,
   )
   .join("")}
 </g></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

// The two-column chapter sheets are arranged in reading order, left to right.
export function scene(id, root) {
  return Object.entries(sceneProperties(id, root))
    .map(([key, value]) => key + ":" + value)
    .join(";");
}
export function sceneProperties(id, root = "./assets/art/ketab/") {
  const sheet = Math.floor(id / 10) + 1;
  const slot = id % 10,
    y = Math.floor(slot / 2);
  const src = root + String(sheet).padStart(2, "0") + ".webp";
  const [left, top, right, bottom] = bounds(slot % 2, y);
  const width = right - left,
    height = bottom - top;
  const pos = (start, size) => ((100 * start) / (1 - size)).toFixed(3) + "%";
  return {
    "--art": "url('" + src + "')",
    "--x": pos(left, width),
    "--y": pos(top, height),
    "--w": (100 / width).toFixed(3) + "%",
    "--h": (100 / height).toFixed(3) + "%",
  };
}
function bounds(x, y) {
  return [
    x / 2 + 0.015,
    y / 5 + 0.012,
    (x + 1) / 2 - 0.015,
    (y + 1) / 5 - 0.012,
  ];
}

// Choose from related book illustrations without consuming a game’s random seed.
// Portrait action scenes have their own full-height painted playing fields.
const tables = [
  ['royal chess knights queens', [5,16]],
  ['mill pegs draughts capture noughts four reversi', [4,12,1,11,10]],
  ['freecell spider hearts spades colors gammon pyramid pairs dice bones race sow', [12,1,10,15,4,11]],
  ['portraits cats lanterns', [20,8]],
  ['paint shapes orchard streams maze flood pour', [4,11,2,12,20,10,1]],
  ['letters guess finder jumble', [15,21,6,22]],
  ['sudoku nonogram matchnum cages sums binary towers', [15,21,9,6,11]],
  ['harbor locks pointers escape slide safe regions wires bridges loops stars', [4,8,3,7,11,6]],
  ['rally curls pockets roll', [4,11,12,10]],
  ['football', [17]],
  ['fruit doubles balance chain spools boxes', [18,13,2,10,15,1]],
];
const byTable = new Map(tables.flatMap(([titles,folio])=>titles.split(' ').map((id,k)=>[id,{k,folio}])));
export function tableScene(id,level) {
  const entry=byTable.get(id);
  if(!entry)return null;
  const {k,folio}=entry;
  const number=folio[(k+Math.floor((level-1)/3))%folio.length];
  return 'url("'+new URL('../assets/art/folio/'+number+'.webp',import.meta.url).href+'")';
}

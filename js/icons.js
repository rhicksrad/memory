// Keep in Mind's own icon set: flat, friendly, adult. Every icon is drawn on
// a 64×64 grid with the same outline weight and palette, so screens look like
// one product rather than a mix of platform emoji.
const INK = '#24364d';
const C = {
  ink: INK,
  blue: '#5b8fd6',
  navy: '#1f3b63',
  sky: '#cfe0f5',
  sun: '#f2c14e',
  cream: '#fff7e6',
  wood: '#c98b52',
  woodDark: '#9c6435',
  green: '#5aa36b',
  leaf: '#8cc38f',
  red: '#d9604c',
  rose: '#e98aa0',
  grey: '#aab4c0',
  white: '#ffffff',
  plum: '#8a63b8',
  teal: '#3aa6a0',
  orange: '#e8893a',
};
const S = `stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;

const ICONS = {
  // ---------- brand ----------
  logo: `<g ${S}>
    <circle cx="32" cy="17" r="11" fill="${C.blue}"/>
    <circle cx="47" cy="28" r="11" fill="${C.blue}"/>
    <circle cx="41" cy="45" r="11" fill="${C.blue}"/>
    <circle cx="23" cy="45" r="11" fill="${C.blue}"/>
    <circle cx="17" cy="28" r="11" fill="${C.blue}"/>
    <circle cx="32" cy="32" r="8" fill="${C.sun}"/></g>`,

  // ---------- places ----------
  drawer: `<g ${S}>
    <rect x="10" y="12" width="44" height="42" rx="4" fill="${C.wood}"/>
    <line x1="10" y1="26" x2="54" y2="26"/><line x1="10" y1="40" x2="54" y2="40"/>
    <line x1="27" y1="19" x2="37" y2="19"/><line x1="27" y1="33" x2="37" y2="33"/><line x1="27" y1="47" x2="37" y2="47"/>
    <line x1="14" y1="54" x2="14" y2="58"/><line x1="50" y1="54" x2="50" y2="58"/></g>`,
  bookshelf: `<g ${S}>
    <rect x="8" y="8" width="48" height="48" rx="3" fill="${C.woodDark}"/>
    <line x1="8" y1="32" x2="56" y2="32"/>
    <rect x="14" y="13" width="6" height="19" fill="${C.red}"/><rect x="20" y="15" width="6" height="17" fill="${C.blue}"/>
    <rect x="26" y="12" width="6" height="20" fill="${C.sun}"/><path d="M36 32 L42 15 L47 17 L41 32 Z" fill="${C.green}"/>
    <rect x="14" y="40" width="7" height="16" fill="${C.plum}"/><rect x="21" y="38" width="6" height="18" fill="${C.teal}"/>
    <rect x="40" y="42" width="11" height="14" rx="2" fill="${C.cream}"/></g>`,
  basket: `<g ${S}>
    <path d="M18 30 C18 12 46 12 46 30" fill="none"/>
    <path d="M8 30 H56 L50 54 H14 Z" fill="${C.sun}"/>
    <line x1="11" y1="38" x2="53" y2="38"/><line x1="13" y1="46" x2="51" y2="46"/>
    <line x1="24" y1="30" x2="26" y2="54"/><line x1="40" y1="30" x2="38" y2="54"/></g>`,
  coat: `<g ${S}>
    <path d="M24 8 L32 16 L40 8 L52 14 L56 56 H8 L12 14 Z" fill="${C.navy}"/>
    <path d="M24 8 L32 16 L40 8" fill="none"/>
    <line x1="32" y1="16" x2="32" y2="56"/>
    <rect x="38" y="36" width="12" height="9" rx="2" fill="${C.blue}"/>
    <circle cx="28" cy="27" r="1.5" fill="${INK}"/><circle cx="28" cy="38" r="1.5" fill="${INK}"/></g>`,
  bowl: `<g ${S}>
    <circle cx="24" cy="28" r="8" fill="${C.red}"/><circle cx="38" cy="26" r="9" fill="${C.orange}"/>
    <path d="M31 19 C33 14 37 13 40 14" fill="none"/>
    <path d="M6 32 H58 C58 46 46 54 32 54 C18 54 6 46 6 32 Z" fill="${C.sky}"/>
    <line x1="24" y1="54" x2="40" y2="54"/></g>`,
  nightstand: `<g ${S}>
    <path d="M24 8 H40 L44 22 H20 Z" fill="${C.sun}"/><line x1="32" y1="22" x2="32" y2="28"/>
    <rect x="12" y="28" width="40" height="24" rx="3" fill="${C.wood}"/>
    <line x1="12" y1="38" x2="52" y2="38"/><line x1="28" y1="33" x2="36" y2="33"/><line x1="28" y1="45" x2="36" y2="45"/>
    <line x1="16" y1="52" x2="16" y2="58"/><line x1="48" y1="52" x2="48" y2="58"/></g>`,
  handbag: `<g ${S}>
    <path d="M22 24 C22 10 42 10 42 24" fill="none"/>
    <path d="M10 24 H54 L50 56 H14 Z" fill="${C.rose}"/>
    <line x1="10" y1="32" x2="54" y2="32"/><rect x="28" y="29" width="8" height="7" rx="1.5" fill="${C.sun}"/></g>`,
  window: `<g ${S}>
    <rect x="12" y="6" width="40" height="40" rx="2" fill="${C.sky}"/>
    <line x1="32" y1="6" x2="32" y2="46"/><line x1="12" y1="26" x2="52" y2="26"/>
    <rect x="6" y="46" width="52" height="6" rx="2" fill="${C.cream}"/>
    <path d="M25 46 L27 58 H37 L39 46" fill="${C.orange}"/>
    <path d="M32 46 C26 40 26 34 30 32 M32 46 C38 40 38 34 34 32" fill="${C.leaf}"/></g>`,

  // ---------- objects ----------
  keys: `<g ${S}>
    <circle cx="20" cy="22" r="11" fill="${C.sun}"/><circle cx="20" cy="22" r="4" fill="${C.cream}"/>
    <path d="M28 30 L50 52 M42 44 L47 39 M47 49 L52 44" fill="none"/></g>`,
  glasses: `<g ${S}>
    <circle cx="18" cy="36" r="11" fill="${C.sky}"/><circle cx="46" cy="36" r="11" fill="${C.sky}"/>
    <path d="M29 34 C31 31 33 31 35 34" fill="none"/>
    <path d="M7 34 L4 24 M57 34 L60 24" fill="none"/></g>`,
  wallet: `<g ${S}>
    <rect x="8" y="16" width="48" height="36" rx="5" fill="${C.woodDark}"/>
    <path d="M40 28 H56 V42 H40 A7 7 0 0 1 40 28 Z" fill="${C.wood}"/>
    <circle cx="42" cy="35" r="2" fill="${INK}"/></g>`,
  phone: `<g ${S}>
    <rect x="18" y="6" width="28" height="52" rx="5" fill="${C.navy}"/>
    <rect x="22" y="12" width="20" height="36" rx="1.5" fill="${C.sky}"/>
    <circle cx="32" cy="53" r="2" fill="${C.white}"/></g>`,
  watch: `<g ${S}>
    <rect x="24" y="4" width="16" height="14" rx="2" fill="${C.woodDark}"/>
    <rect x="24" y="46" width="16" height="14" rx="2" fill="${C.woodDark}"/>
    <circle cx="32" cy="32" r="16" fill="${C.cream}"/>
    <path d="M32 22 V32 L39 36" fill="none"/></g>`,
  letter: `<g ${S}>
    <rect x="6" y="14" width="52" height="36" rx="3" fill="${C.white}"/>
    <path d="M6 16 L32 36 L58 16" fill="none"/>
    <rect x="44" y="20" width="9" height="10" fill="${C.red}"/></g>`,
  pen: `<g ${S}>
    <path d="M44 8 L56 20 L22 54 L8 58 L12 44 Z" fill="${C.blue}"/>
    <path d="M12 44 L22 54" fill="none"/><path d="M38 14 L50 26" fill="none"/>
    <path d="M8 58 L10 50 L16 56 Z" fill="${INK}"/></g>`,
  umbrella: `<g ${S}>
    <path d="M6 32 C6 16 18 8 32 8 C46 8 58 16 58 32 C54 28 48 28 45 32 C41 28 36 28 32 32 C28 28 23 28 19 32 C16 28 10 28 6 32 Z" fill="${C.plum}"/>
    <path d="M32 32 V52 C32 58 24 58 24 52" fill="none"/></g>`,

  // ---------- goals and menu ----------
  person: `<g ${S}>
    <circle cx="32" cy="22" r="12" fill="${C.sun}"/>
    <path d="M10 58 C10 42 20 36 32 36 C44 36 54 42 54 58 Z" fill="${C.blue}"/></g>`,
  calendar: `<g ${S}>
    <rect x="8" y="12" width="48" height="44" rx="5" fill="${C.white}"/>
    <path d="M8 24 H56 V17 A5 5 0 0 0 51 12 H13 A5 5 0 0 0 8 17 Z" fill="${C.red}"/>
    <line x1="20" y1="6" x2="20" y2="16"/><line x1="44" y1="6" x2="44" y2="16"/>
    <rect x="16" y="32" width="8" height="7" fill="${C.sky}"/><rect x="28" y="32" width="8" height="7" fill="${C.sun}"/>
    <rect x="40" y="32" width="8" height="7" fill="${C.sky}"/><rect x="16" y="44" width="8" height="7" fill="${C.sky}"/>
    <rect x="28" y="44" width="8" height="7" fill="${C.sky}"/></g>`,
  note: `<g ${S}>
    <path d="M12 6 H42 L52 16 V58 H12 Z" fill="${C.cream}"/><path d="M42 6 V16 H52" fill="none"/>
    <line x1="20" y1="28" x2="44" y2="28"/><line x1="20" y1="37" x2="44" y2="37"/><line x1="20" y1="46" x2="34" y2="46"/></g>`,
  sun: `<g ${S}>
    <circle cx="32" cy="32" r="12" fill="${C.sun}"/>
    <path d="M32 4 V12 M32 52 V60 M4 32 H12 M52 32 H60 M12 12 L18 18 M46 46 L52 52 M12 52 L18 46 M46 18 L52 12" fill="none"/></g>`,
  faces: `<g ${S}>
    <rect x="6" y="10" width="52" height="44" rx="6" fill="${C.sky}"/>
    <circle cx="24" cy="28" r="7" fill="${C.sun}"/><path d="M12 48 C12 40 18 37 24 37 C30 37 36 40 36 48" fill="${C.blue}"/>
    <line x1="40" y1="26" x2="52" y2="26"/><line x1="40" y1="34" x2="50" y2="34"/></g>`,
  words: `<g ${S}>
    <rect x="6" y="10" width="24" height="24" rx="4" fill="${C.sun}"/><rect x="34" y="10" width="24" height="24" rx="4" fill="${C.sky}"/>
    <rect x="20" y="36" width="24" height="22" rx="4" fill="${C.leaf}"/>
    <text x="18" y="29" font-family="Atkinson Hyperlegible, Verdana, sans-serif" font-size="17" font-weight="700" text-anchor="middle" fill="${INK}" stroke="none">A</text>
    <text x="46" y="29" font-family="Atkinson Hyperlegible, Verdana, sans-serif" font-size="17" font-weight="700" text-anchor="middle" fill="${INK}" stroke="none">b</text>
    <text x="32" y="53" font-family="Atkinson Hyperlegible, Verdana, sans-serif" font-size="17" font-weight="700" text-anchor="middle" fill="${INK}" stroke="none">c</text></g>`,
  house: `<g ${S}>
    <path d="M8 30 L32 8 L56 30" fill="none"/>
    <path d="M14 26 V56 H50 V26 L32 10 Z" fill="${C.cream}"/>
    <rect x="27" y="38" width="10" height="18" fill="${C.wood}"/>
    <rect x="18" y="30" width="7" height="7" fill="${C.sky}"/><rect x="39" y="30" width="7" height="7" fill="${C.sky}"/></g>`,
  search: `<g ${S}>
    <circle cx="26" cy="26" r="16" fill="${C.sky}"/>
    <line x1="38" y1="38" x2="56" y2="56" stroke-width="7"/></g>`,
  plus: `<g ${S}>
    <circle cx="32" cy="32" r="24" fill="${C.leaf}"/>
    <path d="M32 20 V44 M20 32 H44" fill="none" stroke-width="5"/></g>`,
  list: `<g ${S}>
    <rect x="10" y="6" width="44" height="52" rx="5" fill="${C.white}"/>
    <circle cx="20" cy="20" r="3" fill="${C.blue}"/><line x1="28" y1="20" x2="46" y2="20"/>
    <circle cx="20" cy="32" r="3" fill="${C.blue}"/><line x1="28" y1="32" x2="46" y2="32"/>
    <circle cx="20" cy="44" r="3" fill="${C.blue}"/><line x1="28" y1="44" x2="42" y2="44"/></g>`,
  gear: `<g ${S}>
    <path d="M28 6 H36 L37 13 L43 16 L49 12 L54 18 L50 24 L52 30 L58 31 V37 L52 38 L50 44 L54 50 L49 55 L43 51 L37 54 L36 60 H28 L27 54 L21 51 L15 55 L10 50 L14 44 L12 38 L6 37 V31 L12 30 L14 24 L10 18 L15 12 L21 16 L27 13 Z" fill="${C.grey}"/>
    <circle cx="32" cy="33" r="8" fill="${C.white}"/></g>`,
  speaker: `<g ${S}>
    <path d="M8 24 H18 L32 12 V52 L18 40 H8 Z" fill="${C.sky}"/>
    <path d="M40 24 C44 28 44 36 40 40 M46 18 C54 26 54 38 46 46" fill="none"/></g>`,
  check: `<g ${S}><circle cx="32" cy="32" r="24" fill="${C.green}"/><path d="M20 33 L28 41 L45 24" fill="none" stroke="${C.white}" stroke-width="5"/></g>`,
  leafy: `<g ${S}><path d="M12 52 C12 26 30 10 54 10 C54 34 38 52 12 52 Z" fill="${C.leaf}"/><path d="M12 52 L40 24" fill="none"/></g>`,
};

// Quick find uses shapes that differ in outline as well as color, so they're
// easy to tell apart with any kind of color vision.
const SHAPES = {
  'blue circle': `<circle cx="32" cy="32" r="22" fill="${C.blue}" ${S}/>`,
  'yellow square': `<rect x="11" y="11" width="42" height="42" rx="4" fill="${C.sun}" ${S}/>`,
  'green triangle': `<path d="M32 8 L57 54 H7 Z" fill="${C.green}" ${S}/>`,
  'orange star': `<path d="M32 6 L39 24 L58 24 L43 36 L49 56 L32 44 L15 56 L21 36 L6 24 L25 24 Z" fill="${C.orange}" ${S}/>`,
  'red heart': `<path d="M32 56 C10 40 6 28 10 19 C15 9 28 9 32 20 C36 9 49 9 54 19 C58 28 54 40 32 56 Z" fill="${C.red}" ${S}/>`,
  'purple diamond': `<path d="M32 5 L56 32 L32 59 L8 32 Z" fill="${C.plum}" ${S}/>`,
  'navy moon': `<path d="M42 8 C24 10 14 22 14 34 C14 48 26 58 40 56 C28 50 24 40 26 30 C28 20 34 12 42 8 Z" fill="${C.navy}" ${S}/>`,
  'teal plus': `<path d="M24 8 H40 V24 H56 V40 H40 V56 H24 V40 H8 V24 H24 Z" fill="${C.teal}" ${S}/>`,
  'pink hexagon': `<path d="M20 9 H44 L56 32 L44 55 H20 L8 32 Z" fill="${C.rose}" ${S}/>`,
  'sky-blue drop': `<path d="M32 6 C40 20 50 30 50 40 C50 50 42 58 32 58 C22 58 14 50 14 40 C14 30 24 20 32 6 Z" fill="${C.sky}" ${S}/>`,
  'green leaf': `<path d="M10 54 C10 26 28 10 54 10 C54 36 38 54 10 54 Z" fill="${C.leaf}" ${S}/><path d="M10 54 L40 24" fill="none" ${S}/>`,
  'grey ring': `<circle cx="32" cy="32" r="22" fill="${C.grey}" ${S}/><circle cx="32" cy="32" r="10" fill="${C.white}" ${S}/>`,
};

export const SHAPE_NAMES = Object.keys(SHAPES);

function svg(inner, label, size) {
  const span = document.createElement('span');
  span.className = 'ico';
  if (size) span.style.setProperty('--ico', size);
  // Static markup from this file only; never player text.
  span.innerHTML = `<svg viewBox="0 0 64 64" width="64" height="64" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true" focusable="false"'}>${inner}</svg>`;
  return span;
}

export function icon(name, { label = '', size = '' } = {}) {
  return svg(ICONS[name] ?? ICONS.note, label, size);
}

export function shape(name, { label = '', size = '' } = {}) {
  return svg(SHAPES[name], label, size);
}

export function iconMarkup(name) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${ICONS[name]}</svg>`;
}

// Painted art. Every image here comes from docs/art/briefs.json and is
// recorded in assets/art/PROVENANCE.json.
import { h } from './ui.js';
import { bi } from './i18n.js';

export function artPath(id) {
  const [kind, name] = id.split('/');
  return `assets/art/${kind}/${name}.webp`;
}

const SIZES = { scenes: [1920, 1080], rooms: [1920, 1080], bg: [1920, 1080], cards: [1200, 900] };

// alt: '' for decoration, or a description when the picture carries meaning.
export function painting(id, { alt = '', cls = '', eager = false } = {}) {
  const [w, hgt] = SIZES[id.split('/')[0]] || [1024, 1024];
  return h('img', { src: artPath(id), alt, class: `art ${cls}`.trim(), width: w, height: hgt, decoding: 'async', loading: eager ? 'eager' : 'lazy' });
}

export function seasonOf(date = new Date()) {
  const m = date.getMonth();
  return m < 2 || m === 11 ? 'winter' : m < 5 ? 'spring' : m < 8 ? 'summer' : 'autumn';
}

// Each day has its own theme from Iranian life, like a cognitive stimulation
// session, so the daily session never feels like the same test twice.
export const THEMES = [
  { id: 'nowruz', fa: 'یاد نوروز', en: 'Remembering Nowruz', words: ['nature', 'food'] },
  { id: 'teahouse', fa: 'در چایخانه', en: 'In the teahouse', words: ['home', 'food'] },
  { id: 'caspian', fa: 'کنار دریای خزر', en: 'By the Caspian Sea', words: ['outdoors', 'wardrobe'] },
  { id: 'bazaar', fa: 'در بازار', en: 'At the bazaar', words: ['food', 'home'] },
  { id: 'yalda', fa: 'شب یلدا', en: 'Yalda night', words: ['wardrobe', 'food'] },
  { id: 'garden', fa: 'باغ ایرانی', en: 'A Persian garden', words: ['nature', 'outdoors'] },
];

export function themeOfDay(date = new Date()) {
  const day = Math.floor(new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime() / 864e5);
  return THEMES[((day % THEMES.length) + THEMES.length) % THEMES.length];
}

export const VIGNETTES = ['teapot', 'songbird', 'forgetmenots', 'sunrise'];

// A calm, centered moment between cards, with a small painting.
let vi = 0;
export function praiseBlock(title, vignette) {
  const v = vignette || VIGNETTES[vi++ % VIGNETTES.length];
  return h('div', { class: 'praise' }, h('span', { class: 'vignette' }, painting(`vignettes/${v}`)), bi(title[0], title[1], { tag: 'h1' }));
}

// title and eyebrow: [fa, en]
export function sceneBanner(id, title, eyebrow) {
  return h(
    'section',
    { class: 'scene-banner' },
    painting(id, { eager: true }),
    h('div', { class: 'scene-banner-text' }, eyebrow ? bi(eyebrow[0], eyebrow[1], { tag: 'p', cls: 'eyebrow' }) : null, bi(title[0], title[1], { tag: 'h1' })),
  );
}

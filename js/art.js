// Painted art. Every image here comes from docs/art/briefs.json and is
// recorded in assets/art/PROVENANCE.json.
import { h } from './ui.js';

export function artPath(id) {
  const [kind, name] = id.split('/');
  return `assets/art/${kind}/${name}.webp`;
}

const SIZES = { scenes: [1920, 1080], rooms: [1920, 1080], cards: [1200, 900] };

// alt: '' for decoration, or a description when the picture carries meaning.
export function painting(id, { alt = '', cls = '', eager = false } = {}) {
  const [w, hgt] = SIZES[id.split('/')[0]] || [1024, 1024];
  return h('img', { src: artPath(id), alt, class: `art ${cls}`.trim(), width: w, height: hgt, decoding: 'async', loading: eager ? 'eager' : 'lazy' });
}

export function seasonOf(date = new Date()) {
  const m = date.getMonth();
  return m < 2 || m === 11 ? 'winter' : m < 5 ? 'spring' : m < 8 ? 'summer' : 'autumn';
}

// Each day has its own theme, like a cognitive stimulation session, so the
// daily session never feels like the same test twice.
export const THEMES = [
  { id: 'garden', title: 'In the garden', words: ['nature', 'food'] },
  { id: 'kitchen', title: 'In the kitchen', words: ['food', 'home'] },
  { id: 'seaside', title: 'A day by the sea', words: ['outdoors', 'wardrobe'] },
  { id: 'market', title: 'Market day', words: ['food', 'nature'] },
  { id: 'music', title: 'An evening of music', words: ['outdoors', 'home'] },
  { id: 'countryside', title: 'A country walk', words: ['nature', 'wardrobe'] },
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
  return h('div', { class: 'praise' }, h('span', { class: 'vignette' }, painting(`vignettes/${v}`)), h('h1', {}, title));
}

export function sceneBanner(id, title, eyebrow) {
  return h('section', { class: 'scene-banner' }, painting(id, { eager: true }), h('div', { class: 'scene-banner-text' }, eyebrow ? h('p', { class: 'eyebrow' }, eyebrow) : null, h('h1', {}, title)));
}

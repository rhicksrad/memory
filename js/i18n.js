// Two languages, side by side. Keep in Mind is made for a native Farsi
// speaker who is learning English, so every line is shown in both: the
// player's first language on top, the other just under it. Which one comes
// first is a setting (English by default).
import { flipButton } from './flip.js';
import * as store from './store.js';
import { h } from './ui.js';

export const first = () => (store.get().settings.lang === 'en' ? 'en' : 'fa');

export function applyDir() {
  const fa = first() === 'fa';
  document.documentElement.lang = fa ? 'fa' : 'en';
  document.documentElement.dir = fa ? 'rtl' : 'ltr';
}

// Persian digits for the Farsi line.
const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
export function faNum(v) {
  return String(v).replace(/[0-9]/g, (d) => FA_DIGITS[d]);
}

function line(lang, text, cls) {
  return h('span', { class: `${cls} t-${lang}`, lang, dir: lang === 'fa' ? 'rtl' : 'ltr' }, lang === 'fa' ? faNum(text) : text);
}

// A bilingual block: <tag class="bi"><span lang=fa/><span lang=en/></tag>.
export function bi(fa, en, { tag = 'span', cls = '', attrs = {} } = {}) {
  const order = first() === 'fa' ? [['fa', fa], ['en', en]] : [['en', en], ['fa', fa]];
  const parts = order.filter(([, t]) => t !== null && t !== undefined && t !== '');
  return h(tag, { class: `bi ${cls}`.trim(), ...attrs }, parts.map(([lang, t], i) => line(lang, t, i === 0 ? 'l1' : 'l2')));
}

// For attributes such as aria-label, where only plain text fits.
export function tx(fa, en) {
  return first() === 'fa' ? `${faNum(fa)} · ${en}` : `${en} · ${faNum(fa)}`;
}

// One-language text, marked up so screen readers and fonts get it right.
export const fa = (text, cls = '') => h('span', { lang: 'fa', dir: 'rtl', class: `t-fa ${cls}`.trim() }, faNum(text));
export const en = (text, cls = '') => h('span', { lang: 'en', dir: 'ltr', class: `t-en ${cls}`.trim() }, text);

export const PRAISE = [
  ['آفرین.', 'Well done.'],
  ['عالی بود.', 'Lovely.'],
  ['درست است.', 'That’s it.'],
  ['خوب به یاد آوردید.', 'Nicely remembered.'],
  ['خیلی خوب.', 'Very good.'],
];

// Today's date the Iranian way, with the English date under it.
export function todayLine(date = new Date()) {
  let faDate = '';
  let enDate = '';
  try {
    faDate = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { weekday: 'long', day: 'numeric', month: 'long' }).format(date);
    enDate = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' }).format(date);
  } catch {
    /* older browsers: no date line */
  }
  return { fa: faDate, en: enDate };
}

// Keep the language choice local to this vocabulary item.
export function wordFlip(english, farsi) {
  return h('div', { class: 'word-switch' }, english, farsi, flipButton(english, farsi, first() === 'fa'));
}

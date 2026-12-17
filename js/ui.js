import { narrate, stopSpeech } from './narration.js';
import * as store from './store.js';
import { icon } from './icons.js';
import { bi, first, applyDir } from './i18n.js';

// Build DOM without innerHTML, so text the player types is always safe.
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'style' && typeof v === 'object') {
      // Custom properties ('--cols') are ignored by plain assignment. Without this
      // every grid sized by one fell back to its default width.
      for (const [name, value] of Object.entries(v)) {
        if (name.startsWith('--')) el.style.setProperty(name, value);
        else el.style[name] = value;
      }
    }
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

// label: a node, a string, or [fa, en] for a bilingual button.
export function button(label, onClick, cls = '', attrs = {}) {
  const content = Array.isArray(label) ? bi(label[0], label[1]) : label;
  return h('button', { type: 'button', class: `btn ${cls}`.trim(), onClick, ...attrs }, content);
}

// A link styled as a button, with a bilingual label.
export function linkBtn(href, label, cls = '', attrs = {}) {
  const content = Array.isArray(label) ? bi(label[0], label[1]) : label;
  return h('a', { class: `btn ${cls}`.trim(), href, ...attrs }, content);
}

// ---- Sound (Kenney Interface Sounds, CC0) --------------------------------
const SOUND_FILES = {
  good: 'assets/sounds/confirmation_001.ogg',
  tap: 'assets/sounds/select_001.ogg',
  reveal: 'assets/sounds/open_001.ogg',
  soft: 'assets/sounds/switch_002.ogg',
};
const cache = {};
export function play(name) {
  if (!store.get().settings.sound) return;
  try {
    const a = cache[name] ?? (cache[name] = new Audio(SOUND_FILES[name]));
    a.volume = 0.5;
    a.currentTime = 0;
    a.play().catch(() => {});
  } catch {
    /* sound is a nice-to-have */
  }
}

// ---- Read aloud ----------------------------------------------------------
// Keep the selected language order, including optional device Farsi.
export function speakParts(parts, { force = false, rate = 0.9 } = {}) {
  if (!force && !store.get().settings.readAloud) return;
  narrate(parts.map(([lang, text]) => [lang, text, lang === 'en' ? rate * 0.92 : rate]));
}

export function speak(fa, en, force = false) {
  const order = first() === 'fa' ? [['fa', fa], ['en', en]] : [['en', en], ['fa', fa]];
  speakParts(order, { force });
}

export function speakButton(fa, en) {
  return h('button', { type: 'button', class: 'btn btn-quiet speak', onClick: () => speak(fa, en, true) }, icon('speaker', { size: '1.6rem' }), bi('بلند بخوان', 'Read this out loud'));
}

// Say one English word, slowly, for learning.
export function sayEnglish(word) {
  speakParts([['en', word]], { force: true, rate: 0.75 });
}

// ---- Screen frame --------------------------------------------------------
const app = () => document.getElementById('app');

// Every page sits on a soft painted background: garden, tiles, paper or night.
export function setBg(name) {
  document.documentElement.dataset.bg = name || 'tiles';
}

export function render(...children) {
  stopSpeech();
  const root = app();
  root.replaceChildren(...children.flat(Infinity).filter(Boolean));
  window.scrollTo(0, 0);
  const title = root.querySelector('h1 .l1');
  document.title = title ? `${title.textContent} · Keep in Mind` : 'Keep in Mind';
  const focus = root.querySelector('[data-autofocus]') || root.querySelector('h1');
  if (focus) {
    if (focus.matches('h1')) focus.tabIndex = -1;
    focus.focus({ preventScroll: true });
  }
}

export function topBar() {
  const settings = location.hash.startsWith('#/settings');
  return h('header', { class: 'topbar' },
    h('nav', { 'aria-label': first() === 'fa' ? 'فهرست' : 'Main' },
      linkBtn('./', ['خانه', 'Home']),
      linkBtn('#/things', ['کارت‌های من', 'My cards'], '', { 'aria-current': settings ? null : 'page' }),
      linkBtn('#/settings', ['تنظیمات', 'Settings'], '', { 'aria-current': settings ? 'page' : null }),
    ),
  );
}

export function screen(opts, ...body) {
  setBg(opts.bg || 'paper');
  return [topBar(), h('main', { class: 'screen', id: 'main' }, ...body)];
}

export function announce(text) {
  const live = document.getElementById('live');
  if (live) {
    live.textContent = '';
    setTimeout(() => (live.textContent = text), 50);
  }
}

export function applySettings() {
  const s = store.get().settings;
  document.documentElement.style.setProperty('--scale', String(s.textSize));
  document.documentElement.dataset.contrast = s.contrast;
  applyDir();
}

export function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}


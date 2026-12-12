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
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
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
// Reads in Farsi where the device has a Farsi voice, and always in English,
// so the player hears how English words sound.
function voiceFor(lang) {
  const vs = window.speechSynthesis.getVoices();
  return vs.find((v) => v.lang.toLowerCase().replace('_', '-').startsWith(lang)) || null;
}

export function hasVoice(lang) {
  return 'speechSynthesis' in window && !!voiceFor(lang);
}

// parts: [[lang, text], ...]
export function speakParts(parts, { force = false, rate = 0.9 } = {}) {
  if (!force && !store.get().settings.readAloud) return;
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  for (const [lang, text] of parts) {
    if (!text) continue;
    const v = voiceFor(lang);
    if (lang === 'fa' && !v) continue; // no Farsi voice on this device
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang === 'fa' ? 'fa-IR' : 'en-US';
    if (v) u.voice = v;
    u.rate = lang === 'en' ? rate * 0.92 : rate;
    window.speechSynthesis.speak(u);
  }
}

export function speak(fa, en, force = false) {
  const order = first() === 'fa' ? [['fa', fa], ['en', en]] : [['en', en], ['fa', fa]];
  speakParts(order, { force });
}

export function speakButton(fa, en) {
  if (!('speechSynthesis' in window)) return null;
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
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  const root = app();
  root.replaceChildren(...children.flat(Infinity).filter(Boolean));
  window.scrollTo(0, 0);
  const focus = root.querySelector('[data-autofocus]') || root.querySelector('h1');
  if (focus) {
    if (!focus.hasAttribute('tabindex') && focus.tagName === 'H1') focus.setAttribute('tabindex', '-1');
    focus.focus({ preventScroll: true });
  }
}

// Every screen but home has the same top bar: a way back to the start and a
// clear way to stop.
export function topBar({ title, showDone = true } = {}) {
  const back = first() === 'fa' ? '→' : '←';
  return h(
    'header',
    { class: 'topbar' },
    h('a', { class: 'btn btn-quiet', href: '#/' }, h('span', { 'aria-hidden': 'true', class: 'arrow' }, back), bi('خانه', 'Start')),
    title ? bi(title[0], title[1], { cls: 'topbar-title' }) : h('span'),
    showDone ? h('a', { class: 'btn btn-quiet', href: '#/done' }, bi('برای امروز کافی است', 'Done for today')) : h('span'),
  );
}

// opts: { title: [fa, en], showDone, bg }
export function screen(opts, ...body) {
  setBg(opts.bg || 'tiles');
  return [topBar(opts), h('main', { class: 'screen', id: 'main' }, ...body)];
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


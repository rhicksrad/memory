import * as store from './store.js';
import { icon } from './icons.js';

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

export function button(label, onClick, cls = '', attrs = {}) {
  return h('button', { type: 'button', class: `btn ${cls}`.trim(), onClick, ...attrs }, label);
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
export function speak(text, force = false) {
  if (!force && !store.get().settings.readAloud) return;
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.rate = 0.9;
  window.speechSynthesis.speak(u);
}

export function speakButton(text) {
  if (!('speechSynthesis' in window)) return null;
  return h('button', { type: 'button', class: 'btn btn-quiet speak', onClick: () => speak(text, true) }, icon('speaker', { size: '1.6rem' }), 'Read this out loud');
}

// ---- Screen frame --------------------------------------------------------
const app = () => document.getElementById('app');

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
  return h(
    'header',
    { class: 'topbar' },
    h('a', { class: 'btn btn-quiet', href: '#/' }, '← Start'),
    title ? h('span', { class: 'topbar-title' }, title) : h('span'),
    showDone ? h('a', { class: 'btn btn-quiet', href: '#/done' }, 'Done for today') : h('span'),
  );
}

export function screen(opts, ...body) {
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

// A calm, centered moment between cards.
export function praiseBlock(title, ic = 'check') {
  return h('div', { class: 'praise' }, icon(ic, { size: '4rem' }), h('h1', {}, title));
}

export const PRAISE = ['Well done.', 'Lovely.', 'That’s it.', 'Nicely remembered.', 'Good.'];

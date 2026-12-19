// The five reading rooms beside Hafez, set as the Hafez book is: one painted
// scene edge to edge, the object in it to touch, and the verse and reading on
// typeset book spreads. The room code is shared with Ketâb and Hossein's book
// (oracle-book/*), so a change there is copied here as is. This file only
// fits it into the arcade: language, the other rooms, the way home and the
// reading service.
import { mountKhayyam } from './khayyam-view.js';
import { mountRumi } from './rumi-view.js';
import { mountIChing } from './iching-view.js';
import { mountTarot } from './tarot-view.js';
import { mountAvalon } from './avalon-view.js';

const LIVE_ORACLE = typeof location !== 'undefined' && location.protocol === 'https:'
  ? (document.querySelector('meta[name="oracle-origin"]')?.content || '')
  : '';
const ORACLE_KEY = 'N6On9JmeEkhr4ICdcl2kMx8P8rCCyq31';

const ORACLES = [
  { id: 'hafez', en: 'Hāfez', fa: 'حافظ', accent: '#e6c274' },
  { id: 'khayyam', en: 'Khayyām', fa: 'خیام', accent: '#5fd3cf' },
  { id: 'rumi', en: 'Rūmī', fa: 'مولانا', accent: '#e8b45c' },
  { id: 'avalon', en: 'Avalon', fa: 'آوالون', accent: '#7adbb0' },
  { id: 'tarot', en: 'Tarot', fa: 'تاروت', accent: '#e4959e' },
  { id: 'iching', en: 'I Ching', fa: 'ای‌چینگ', accent: '#95d3bd' },
];

// Without a reading service (the public site has none) every room falls back
// to the reading written into its deck.
function request(path, init) {
  if (!LIVE_ORACLE || navigator.onLine === false) return Promise.reject(new Error('offline'));
  return fetch(LIVE_ORACLE + path, { ...init, headers: { ...(init?.headers || {}), 'X-Oracle-Key': ORACLE_KEY } });
}

function room(id, mount) {
  return (ctx) => {
    const fa = document.documentElement.dir === 'rtl';
    // Both languages, led by the one the site is in; the room's menu can
    // change it for this visit.
    try { localStorage.setItem('oracle-hub-lang-v1', 'both'); } catch {}
    const host = document.createElement('div');
    host.className = 'oh-host';
    ctx.root.append(host);
    // A touch in the room marks it as one to come back to on the shelf.
    host.addEventListener('click', () => ctx.save?.({ id, opened: true }), { once: true });
    const here = new Set([...(ctx.rooms || []).map((r) => r.id)]);
    const dispose = mount(host, {
      langDefault: fa ? 'fa' : 'en',
      request,
      oracles: ORACLES.filter((o) => here.has(o.id) || o.id === 'hafez'),
      close: () => document.querySelector('header.bar .home, header .home')?.click(),
      switchOracle: (id) => ctx.openRoom?.(id),
      // The scene covers the page, so its controls are reached from the menu.
      page: [
        { en: 'Home', fa: 'خانه', selector: 'header .home', icon: 'back' },
        { en: 'How to play', fa: 'راهنما', selector: '.game-tools .help, .help', icon: 'book' },
        { en: 'Favourite', fa: 'برگزیده', selector: '.favorite', icon: 'star' },
        { en: 'فارسی', fa: 'English', selector: 'header .language', icon: 'next' },
      ],
    });
    return () => {
      dispose?.();
      host.remove();
    };
  };
}

export const khayyam = room('khayyam', mountKhayyam);
export const rumi = room('rumi', mountRumi);
export const iching = room('iching', mountIChing);
export const tarot = room('tarot', mountTarot);
export const avalon = room('avalon', mountAvalon);

// Everything is kept on this device, in localStorage. Nothing is sent anywhere.
import { newSchedule, dayKey } from './scheduler.js';

const KEY = 'keep-in-mind-v1';

const DEFAULTS = {
  version: 1,
  profile: { name: '', goals: [], reason: '', playTime: '', onboarded: false },
  settings: { textSize: 1, contrast: 'normal', sound: true, readAloud: false, showTimes: false, lang: 'en', english: 'advanced', difficulty: 'easy' },
  items: [],
  playedDays: [], // 'YYYY-MM-DD'
  places: { level: 0, history: [] },
  words: { level: 0, history: [] },
  speed: { level: 0, best: null, history: [] },
  today: { day: '', games: [] }, // games played today, for the chooser
  vocab: { level: 0, history: [], cards: {} }, // English word deck: id -> schedule
  log: [], // { day, kind, remembered } for weekly progress
};

let state = load();
const listeners = new Set();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return structuredClone(DEFAULTS);
    return migrate(JSON.parse(raw));
  } catch {
    return structuredClone(DEFAULTS);
  }
}

function migrate(data) {
  const s = structuredClone(DEFAULTS);
  for (const k of Object.keys(DEFAULTS)) {
    if (data[k] === undefined) continue;
    if (typeof DEFAULTS[k] === 'object' && !Array.isArray(DEFAULTS[k])) {
      s[k] = { ...DEFAULTS[k], ...data[k] };
    } else {
      s[k] = data[k];
    }
  }
  return s;
}

export function get() {
  return state;
}

// Returns true if saved, false if the device storage is full.
export function update(fn) {
  const next = structuredClone(state);
  fn(next);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    return false;
  }
  state = next;
  listeners.forEach((l) => l(state));
  return true;
}

export function onChange(fn) {
  listeners.add(fn);
}

let counter = 0;
function newId() {
  counter += 1;
  return `${Date.now().toString(36)}-${counter}-${Math.random().toString(36).slice(2, 6)}`;
}

// kind: 'person' | 'place' | 'routine' | 'fact'
export function addItem({ kind, prompt, answer, detail = '', photo = null, deck = null, extra = null }) {
  const now = Date.now();
  const item = { id: newId(), kind, prompt, answer, detail, photo, deck, ...(extra || {}), created: now, schedule: newSchedule(now) };
  const ok = update((s) => {
    s.items.push(item);
  });
  return ok ? item : null;
}

export function removeItem(id) {
  return update((s) => {
    s.items = s.items.filter((it) => it.id !== id);
  });
}

export function markGamePlayed(id, now = Date.now()) {
  const key = dayKey(now);
  update((s) => {
    if (!s.playedDays.includes(key)) s.playedDays = [...s.playedDays, key].slice(-400);
    if (s.today.day !== key) s.today = { day: key, games: [] };
    if (!s.today.games.includes(id)) s.today.games.push(id);
  });
}

export function logRecall(item, remembered, now = Date.now()) {
  update((s) => {
    s.log.push({ day: dayKey(now), t: now, id: item.id, kind: item.kind, remembered });
    s.log = s.log.slice(-2000);
  });
}

export function exportData() {
  return JSON.stringify(state, null, 1);
}

export function importData(text) {
  const data = JSON.parse(text);
  if (!data || typeof data !== 'object' || !Array.isArray(data.items)) {
    throw new Error('not a backup');
  }
  const next = migrate(data);
  localStorage.setItem(KEY, JSON.stringify(next));
  state = next;
  listeners.forEach((l) => l(state));
}

export function resetAll() {
  localStorage.removeItem(KEY);
  state = structuredClone(DEFAULTS);
  listeners.forEach((l) => l(state));
}

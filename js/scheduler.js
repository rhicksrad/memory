// Spaced retrieval with errorless learning.
//
// Across days: an item moves up one level each time it is remembered and
// back one level ("the last interval that worked") when it is not. Items are
// never retired: gains fade without practice, so even well-known items keep
// coming back, just less often.
//
// Within a session: a new item is first shown with its answer (a "learn"
// card), then asked again after a short gap, then after a longer gap. Gaps are
// counted in cards, which at a calm pace is roughly 30 seconds, 1 and 2
// minutes. If the player is not sure, the answer is shown straight away and
// the item comes back sooner.

export const DAY_INTERVALS = [1, 1, 3, 7, 14, 30, 60]; // days, by level
export const MAX_LEVEL = DAY_INTERVALS.length - 1;
export const IN_SESSION_GAPS = [2, 4]; // cards between in-session recalls
export const MAX_NEW_PER_SESSION = 3;
export const MAX_ITEMS_PER_SESSION = 8;
const DAY_MS = 24 * 60 * 60 * 1000;

export function startOfDay(ts) {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function addDays(ts, days) {
  const d = new Date(startOfDay(ts));
  d.setDate(d.getDate() + days);
  return d.getTime();
}

export function dayKey(ts) {
  const d = new Date(ts);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

export function newSchedule(now) {
  return { level: 0, due: startOfDay(now), reviews: 0, remembered: 0, lastSeen: null };
}

export function isNew(s) {
  return s.reviews === 0;
}

export function isDue(s, now) {
  return s.due <= now;
}

// Apply the result of one recall to an item's schedule.
export function review(s, remembered, now) {
  const level = remembered ? Math.min(s.level + 1, MAX_LEVEL) : Math.max(0, s.level - 1);
  return {
    level,
    due: addDays(now, DAY_INTERVALS[level]),
    reviews: s.reviews + 1,
    remembered: s.remembered + (remembered ? 1 : 0),
    lastSeen: now,
  };
}

// Pick today's items: due reviews first (most overdue first), then a few new
// ones. Returns item ids.
export function pickSessionItems(items, now, opts = {}) {
  const maxItems = opts.maxItems ?? MAX_ITEMS_PER_SESSION;
  const maxNew = opts.maxNew ?? MAX_NEW_PER_SESSION;
  const due = items
    .filter((it) => !isNew(it.schedule) && isDue(it.schedule, now))
    .sort((a, b) => a.schedule.due - b.schedule.due);
  const fresh = items.filter((it) => isNew(it.schedule)).sort((a, b) => a.created - b.created);
  const newCount = Math.min(maxNew, fresh.length, Math.max(0, maxItems - Math.min(due.length, maxItems - 1)));
  const picked = [...fresh.slice(0, newCount), ...due].slice(0, maxItems);
  return picked.map((it) => it.id);
}

// The queue of cards inside one session.
export class SessionQueue {
  constructor(entries) {
    // entries: [{ id, isNew }]
    this.cards = [];
    this.results = new Map(); // id -> first recall outcome (boolean)
    this.step = new Map(); // id -> in-session recall step reached
    this.retries = new Map();
    for (const e of entries) {
      this.cards.push({ id: e.id, mode: e.isNew ? 'learn' : 'recall' });
    }
  }

  get done() {
    return this.cards.length === 0;
  }

  get current() {
    return this.cards[0] ?? null;
  }

  get remaining() {
    return this.cards.length;
  }

  _insert(card, gap) {
    const at = Math.min(gap, this.cards.length);
    this.cards.splice(at, 0, card);
  }

  // Call after a learn card has been seen.
  learned() {
    const card = this.cards.shift();
    this.step.set(card.id, 0);
    this._insert({ id: card.id, mode: 'recall' }, IN_SESSION_GAPS[0]);
  }

  // Call after a recall card. remembered: did the player know it?
  answer(remembered) {
    const card = this.cards.shift();
    const id = card.id;
    if (!this.results.has(id)) this.results.set(id, remembered);
    if (remembered) {
      const step = (this.step.get(id) ?? IN_SESSION_GAPS.length) + 1;
      this.step.set(id, step);
      if (step < IN_SESSION_GAPS.length) {
        this._insert({ id, mode: 'recall' }, IN_SESSION_GAPS[step]);
      }
    } else {
      // Errorless: the answer has been shown. Bring it back soon, a couple
      // of times at most, so the session never turns into a loop.
      const tries = (this.retries.get(id) ?? 0) + 1;
      this.retries.set(id, tries);
      if (tries <= 2) {
        this.step.set(id, 0);
        this._insert({ id, mode: 'recall' }, IN_SESSION_GAPS[0]);
      }
    }
  }
}

// Adaptive difficulty for the other games: aim for about 80% success.
// history: recent booleans (newest last). Returns -1, 0 or +1.
export function adjustLevel(history, { window = 5, up = 0.8, down = 0.6 } = {}) {
  if (history.length < window) return 0;
  const recent = history.slice(-window);
  const rate = recent.filter(Boolean).length / recent.length;
  if (rate >= up && recent[recent.length - 1]) return 1;
  if (rate < down) return -1;
  return 0;
}

export { DAY_MS };

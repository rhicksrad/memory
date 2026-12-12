// Progress the player sees: their own goals, in their own words. No points,
// badges, brain scores or anything that reads as a measure of decline.
import { dayKey, startOfDay, addDays } from './scheduler.js';
import { GOALS } from './content.js';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

// Monday-to-Sunday of the current week, with whether they played that day.
export function thisWeek(playedDays, now = Date.now()) {
  const today = new Date(startOfDay(now));
  const mondayOffset = (today.getDay() + 6) % 7;
  const monday = addDays(today.getTime(), -mondayOffset);
  const names = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  return names.map((name, i) => {
    const ts = addDays(monday, i);
    return { name, played: playedDays.includes(dayKey(ts)), isToday: dayKey(ts) === dayKey(now), future: ts > now };
  });
}

export function daysSinceLastPlay(playedDays, now = Date.now()) {
  if (!playedDays.length) return null;
  const last = playedDays.slice().sort().at(-1);
  const [y, m, d] = last.split('-').map(Number);
  const lastTs = new Date(y, m - 1, d).getTime();
  return Math.round((startOfDay(now) - lastTs) / (24 * 60 * 60 * 1000));
}

export function playedToday(playedDays, now = Date.now()) {
  return playedDays.includes(dayKey(now));
}

// "This week you remembered 12 of your 15 people."
export function goalLines(state, now = Date.now()) {
  const since = now - WEEK_MS;
  const rememberedIds = new Set(state.log.filter((e) => e.t >= since && e.remembered).map((e) => e.id));
  const lines = [];
  for (const goal of GOALS) {
    const items = state.items.filter((it) => it.kind === goal.id && !it.deck);
    if (!items.length) continue;
    const n = items.filter((it) => rememberedIds.has(it.id)).length;
    const unit = items.length === 1 ? goal.unit[0] : goal.unit[1];
    if (n === 0) {
      lines.push({ goal, text: `You have ${items.length} ${unit} to practice.` });
    } else {
      lines.push({ goal, text: `This week you remembered ${n} of your ${items.length} ${unit}.` });
    }
  }
  return lines;
}

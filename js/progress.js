// Progress the player sees: their own goals, in their own words. No points,
// badges, brain scores or anything that reads as a measure of decline.
import { dayKey, startOfDay, addDays } from './scheduler.js';
import { GOALS } from './content.js';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

// Saturday to Friday, the Iranian week, with whether they played that day.
const DAYS = [
  ['ش', 'Sat'], ['ی', 'Sun'], ['د', 'Mon'], ['س', 'Tue'], ['چ', 'Wed'], ['پ', 'Thu'], ['ج', 'Fri'],
];
export function thisWeek(playedDays, now = Date.now()) {
  const today = new Date(startOfDay(now));
  const satOffset = (today.getDay() + 1) % 7; // getDay: 0 Sunday … 6 Saturday
  const saturday = addDays(today.getTime(), -satOffset);
  return DAYS.map(([fa, name], i) => {
    const ts = addDays(saturday, i);
    return { fa, name, played: playedDays.includes(dayKey(ts)), isToday: dayKey(ts) === dayKey(now), future: ts > now };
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

// "This week you remembered 12 of your 15 people." In both languages.
// Returns [{ goal, fa, en }].
export function goalLines(state, now = Date.now()) {
  const since = now - WEEK_MS;
  const rememberedIds = new Set(state.log.filter((e) => e.t >= since && e.remembered).map((e) => e.id));
  const lines = [];
  const practicedWords = Object.values(state.vocab?.cards || {}).filter((c) => c.lastSeen && c.lastSeen >= since).length;
  const knownWords = Object.values(state.vocab?.cards || {}).filter((c) => c.level >= 2).length;
  if (practicedWords > 0) {
    lines.push({
      goal: GOALS[0],
      fa: `این هفته ${practicedWords} کلمهٔ انگلیسی را تمرین کردید.`,
      en: `This week you practiced ${practicedWords} English ${practicedWords === 1 ? 'word' : 'words'}.`,
    });
    if (knownWords >= 3) lines.push({ goal: GOALS[0], fa: `${knownWords} کلمه دیگر خوب در یادتان مانده است.`, en: `${knownWords} words are well in mind now.` });
  }
  for (const goal of GOALS.slice(1)) {
    const items = state.items.filter((it) => it.kind === goal.id && !it.deck);
    if (!items.length) continue;
    const n = items.filter((it) => rememberedIds.has(it.id)).length;
    const unit = items.length === 1 ? goal.unit[0] : goal.unit[1];
    if (n === 0) {
      lines.push({ goal, fa: `${items.length} ${goal.faUnit} برای تمرین دارید.`, en: `You have ${items.length} ${unit} to practice.` });
    } else {
      lines.push({ goal, fa: `این هفته ${n} از ${items.length} ${goal.faUnit} را به یاد آوردید.`, en: `This week you remembered ${n} of your ${items.length} ${unit}.` });
    }
  }
  return lines;
}

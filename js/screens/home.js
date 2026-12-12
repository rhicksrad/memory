import * as store from '../store.js';
import { h, render, speakButton } from '../ui.js';
import { thisWeek, daysSinceLastPlay, playedToday, goalLines } from '../progress.js';
import { isDue, isNew } from '../scheduler.js';

function greeting(name) {
  const hr = new Date().getHours();
  const part = hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
  return name ? `${part}, ${name}.` : `${part}.`;
}

function menuButton(href, icon, title, sub, primary = false) {
  return h(
    'a',
    { class: `btn btn-block btn-big ${primary ? 'btn-primary' : ''}`, href },
    h('span', { class: 'icon', 'aria-hidden': 'true' }, icon),
    h('span', {}, title, sub ? h('span', { class: 'sub' }, sub) : null),
  );
}

export function showHome() {
  const s = store.get();
  const now = Date.now();
  const gap = daysSinceLastPlay(s.playedDays, now);
  const doneToday = playedToday(s.playedDays, now);
  const week = thisWeek(s.playedDays, now);
  const playedCount = week.filter((d) => d.played).length;
  const ownItems = s.items.filter((it) => !it.deck);
  const dueCount = s.items.filter((it) => isNew(it.schedule) || isDue(it.schedule, now)).length;

  let welcome = null;
  if (gap !== null && gap >= 3) {
    welcome = h('p', { class: 'note' }, 'Welcome back. It’s good to see you. We’ll start gently today.');
  } else if (doneToday) {
    welcome = h('p', { class: 'note' }, 'You’ve done today’s session. Well done. You’re welcome to play more.');
  }

  const sessionSub = [s.profile.playTime, 'about 10 minutes'].filter(Boolean).join(' · ');

  const lines = goalLines(s, now);

  render(
    h('h1', {}, greeting(s.profile.name)),
    welcome,
    s.profile.reason && !doneToday ? h('p', { class: 'muted' }, `Why you play: “${s.profile.reason}”`) : null,
    h(
      'div',
      { class: 'stack home-menu' },
      menuButton('#/session', '☀️', doneToday ? 'Play today’s session again' : 'Start today’s session', sessionSub, true),
    ),

    h('h2', {}, 'Your week'),
    h(
      'div',
      { class: 'week', role: 'img', 'aria-label': `You have played ${playedCount} ${playedCount === 1 ? 'day' : 'days'} this week.` },
      week.map((d) => h('div', { class: 'day' }, d.isToday ? h('strong', {}, d.name) : d.name, h('span', { class: `dot ${d.played ? 'on' : ''}` }))),
    ),
    h('p', {}, playedCount === 0 ? 'A new week. Any day you play counts.' : `You’ve played ${playedCount} ${playedCount === 1 ? 'day' : 'days'} this week.`),
    lines.length ? h('div', { class: 'stack' }, lines.map((l) => h('p', { class: 'card' }, h('span', { 'aria-hidden': 'true' }, `${l.goal.icon} `), l.text))) : null,

    h('h2', {}, 'Or choose a game'),
    h(
      'div',
      { class: 'stack home-menu' },
      menuButton('#/practice', '🧠', 'My people and things', ownItems.length ? `${dueCount} ready to practice` : 'Practice remembering what matters to you'),
      menuButton('#/words', '🔤', 'Word sort', 'Put words into groups'),
      menuButton('#/places', '🏠', 'Where did it go?', 'Remember where things were put'),
      menuButton('#/speed', '👀', 'Quick find', 'Spot the matching picture'),
    ),

    h('h2', {}, 'Your things'),
    h(
      'div',
      { class: 'stack home-menu' },
      menuButton('#/add', '➕', 'Add a person or thing', 'A photo and a name, a place, or a routine'),
      menuButton('#/things', '📋', 'See everything I’ve added', `${ownItems.length} added so far`),
      menuButton('#/settings', '⚙️', 'Settings', 'Text size, sound, reminders, backup'),
    ),
    speakButton(`${greeting(s.profile.name)} Press Start today's session to begin.`),
    h(
      'footer',
      { class: 'wellness' },
      'Keep in Mind is for enjoyment and everyday practice. It is not a medical product and does not diagnose, treat, slow or prevent any condition.',
    ),
  );
}

import * as store from '../store.js';
import { h, render, speakButton } from '../ui.js';
import { icon } from '../icons.js';
import { painting, seasonOf, themeOfDay } from '../art.js';
import { thisWeek, daysSinceLastPlay, playedToday, goalLines } from '../progress.js';
import { isDue, isNew } from '../scheduler.js';

function greeting(name) {
  const hr = new Date().getHours();
  const part = hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
  return name ? `${part}, ${name}.` : `${part}.`;
}

function gameTile(href, art, title, sub) {
  return h('a', { class: 'game-card', href }, painting(`cards/${art}`, { eager: true }), h('span', { class: 'game-card-text' }, h('span', { class: 'game-title' }, title), sub ? h('span', { class: 'game-sub' }, sub) : null));
}

function rowLink(href, ic, title, sub) {
  return h('a', { class: 'row-link', href }, icon(ic, { size: '2.6rem' }), h('span', {}, h('span', { class: 'row-title' }, title), sub ? h('span', { class: 'row-sub' }, sub) : null), h('span', { class: 'chev', 'aria-hidden': 'true' }, '›'));
}

export function brandBar() {
  return h('header', { class: 'brand' }, icon('logo', { size: '2.4rem' }), h('span', { class: 'brand-name' }, 'Keep in Mind'));
}

export function showHome() {
  const s = store.get();
  const now = Date.now();
  const gap = daysSinceLastPlay(s.playedDays, now);
  const doneToday = playedToday(s.playedDays, now);
  const week = thisWeek(s.playedDays, now);
  const playedCount = week.filter((d) => d.played).length;
  const ownItems = s.items.filter((it) => !it.deck);
  const readyCount = s.items.filter((it) => isNew(it.schedule) || isDue(it.schedule, now)).length;
  const lines = goalLines(s, now);

  let note = null;
  if (gap !== null && gap >= 3) note = 'Welcome back. It’s good to see you. We’ll start gently today.';
  else if (doneToday) note = 'You’ve done today’s session. Well done. You’re welcome to play more.';

  const theme = themeOfDay();
  const hero = h(
    'section',
    { class: 'scene-hero' },
    h('div', { class: 'scene-hero-pic' },
      painting(`scenes/hero-${seasonOf()}`, { eager: true }),
      h('div', { class: 'scene-hero-text' }, h('p', { class: 'eyebrow' }, `Today: ${theme.title.toLowerCase()}`), h('h1', {}, greeting(s.profile.name))),
    ),
    h('div', { class: 'scene-hero-actions' },
      h('a', { class: 'btn btn-primary btn-big hero-cta', href: '#/session' }, doneToday ? 'Play today’s session again' : 'Start today’s session'),
      h('p', { class: 'hero-sub' }, [s.profile.playTime, 'About 10 minutes'].filter(Boolean).join(' · ')),
    ),
  );

  render(
    brandBar(),
    h('main', { class: 'screen', id: 'main' },
      hero,
      note ? h('p', { class: 'note' }, note) : null,
      s.profile.reason && !note ? h('p', { class: 'reason' }, `Why you play: “${s.profile.reason}”`) : null,

      h('section', { class: 'panel', 'aria-labelledby': 'week-h' },
        h('h2', { id: 'week-h' }, 'Your week'),
        h('div', { class: 'week', role: 'img', 'aria-label': `You have played ${playedCount} ${playedCount === 1 ? 'day' : 'days'} this week.` },
          week.map((d) => h('div', { class: `day ${d.isToday ? 'today' : ''}` }, h('span', {}, d.name), h('span', { class: `dot ${d.played ? 'on' : ''}` })))),
        h('p', { class: 'week-text' }, playedCount === 0 ? 'A new week. Any day you play counts.' : `You’ve played ${playedCount} ${playedCount === 1 ? 'day' : 'days'} this week.`),
        lines.length ? h('ul', { class: 'goal-lines' }, lines.map((l) => h('li', {}, h('span', { class: 'goal-pic' }, painting(l.goal.art)), h('span', {}, l.text)))) : null,
      ),

      h('h2', {}, 'Or choose a game'),
      h('div', { class: 'game-grid' },
        gameTile('#/practice', 'practice', 'My people and things', ownItems.length ? `${readyCount} ready` : 'Your own photos and notes'),
        gameTile('#/words', 'words', 'Word sort', 'Put words in groups'),
        gameTile('#/places', 'places', 'Where did it go?', 'Remember where things are'),
        gameTile('#/speed', 'find', 'Quick find', 'Spot the match'),
      ),

      h('h2', {}, 'Your things'),
      h('nav', { class: 'row-links', 'aria-label': 'Your things' },
        rowLink('#/add', 'plus', 'Add a person or thing', 'A photo and a name, a place, or a routine'),
        rowLink('#/things', 'list', 'See what I’ve added', `${ownItems.length} so far`),
        rowLink('#/settings', 'gear', 'Settings', 'Text size, sound, reminder, backup'),
      ),
      speakButton(`${greeting(s.profile.name)} Press Start today's session to begin.`),
      h('footer', { class: 'wellness' },
        h('p', {}, 'Keep in Mind is for enjoyment and everyday practice. It is not a medical product and does not diagnose, treat, slow or prevent any condition.'),
        h('p', {}, h('a', { href: 'about.html' }, 'About Keep in Mind and your privacy')),
      ),
    ),
  );
}

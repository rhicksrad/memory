// Today: the day starts with choosing a game. Each game comes back here when
// it ends, with what's been played today ticked, until "Done for today".
// After a few days away the games start a step easier, without comment.
import * as store from '../store.js';
import { h, render, screen, setBg, returnToGames } from '../ui.js';
import { bi } from '../i18n.js';
import { gameCovers } from '../classic-art.js';
import { painting, sceneBanner, themeOfDay } from '../art.js';
import { daysSinceLastPlay } from '../progress.js';
import { dayKey } from '../scheduler.js';
import { difficultyPicker } from '../difficulty.js';
import { runPractice } from './practice.js';
import { runPairs } from './pairs.js';
import { runWords } from './words.js';
import { runPlaces } from './places.js';
import { runSpeed } from './speed.js';

const TITLE = ['بازی امروز', 'Today’s games'];

export const GAMES = [
  { id: 'pairs', fa: 'دو زبان', en: 'Two languages', subFa: 'اصطلاح‌ها و کلمه‌های انگلیسی', subEn: 'English idioms and words', run: (done, ease) => runPairs({ onFinish: done, maxItems: ease ? 4 : 6 }) },
  { id: 'practice', fa: 'آدم‌ها و چیزهای من', en: 'My people and things', subFa: 'عکس‌ها و یادداشت‌های خودتان', subEn: 'Your own photos and notes', run: (done, ease) => runPractice({ onFinish: done, maxItems: ease ? 4 : 6 }) },
  { id: 'places', fa: 'کجا رفت؟', en: 'Where did it go?', subFa: 'جای وسایل را به یاد بیاورید', subEn: 'Remember where things are', run: (done, ease) => runPlaces({ rounds: 2, onFinish: done, easeOff: ease }) },
  { id: 'words', fa: 'دسته‌بندی کلمه‌ها', en: 'Word sort', subFa: 'هر کلمه را در گروهش بگذارید', subEn: 'Put words in groups', run: (done, ease) => runWords({ rounds: 6, onFinish: done, easeOff: ease }) },
  { id: 'speed', fa: 'پیدا کن', en: 'Quick find', subFa: 'جفتش را پیدا کنید', subEn: 'Spot the match', run: (done) => runSpeed({ rounds: 8, onFinish: done }) },
];

function playedToday(s) {
  return s.today?.day === dayKey(Date.now()) ? s.today.games : [];
}

export function runSession(gameId) {
  const s = store.get();
  const gap = daysSinceLastPlay(s.playedDays);
  const ease = gap !== null && gap >= 3;
  const selected = GAMES.find((g) => g.id === gameId);
  if (selected) return selected.run(returnToGames, ease);
  const theme = themeOfDay();
  const played = playedToday(s);

  const card = (g) => {
    const done = played.includes(g.id);
    return h(
      'button',
      { type: 'button', class: `game-card choose-card ${done ? 'is-done' : ''}`, 'data-game': g.id, onClick: () => {
        history.pushState({ fromGames: true }, '', `#/session/${g.id}`);
        runSession(g.id);
      } },
      painting(gameCovers[g.id], { eager: true }),
      h('span', { class: 'game-card-text' },
        bi(g.fa, g.en, { cls: 'game-title' }),
        g.id === 'pairs' && s.settings.english === 'basic'
          ? bi('کلمه‌های روزمره با تصویر', 'Everyday words with pictures', { cls: 'game-sub' })
          : bi(g.subFa, g.subEn, { cls: 'game-sub' }),
        done ? bi('امروز بازی شد ✓', 'Played today ✓', { cls: 'game-done' }) : null,
      ),
    );
  };

  setBg('tiles');
  render(
    screen(
      { title: TITLE },
      sceneBanner(`scenes/theme-${theme.id}`, played.length ? ['یکی دیگر؟', 'Another one?'] : ['یک بازی انتخاب کنید', 'Choose a game'], ease && !played.length ? ['خوش برگشتید. آرام شروع می‌کنیم.', 'Welcome back. We’ll start gently.'] : [`امروز: ${theme.fa}`, `Today: ${theme.en}`]),
      difficultyPicker(runSession),
      h('div', { class: 'game-grid' }, GAMES.map(card)),
      played.length
        ? h('div', { class: 'stack', style: { marginTop: '1.2rem' } }, h('a', { class: 'btn btn-primary btn-big', href: '#/done' }, bi('برای امروز کافی است', 'That’s enough for today')))
        : bi('هر کدام حدود ۳ تا ۵ دقیقه است. هر چند تا که دوست دارید بازی کنید.', 'Each takes about 3 to 5 minutes. Play as many as you like.', { tag: 'p', cls: 'muted', attrs: { style: 'margin-top:1rem' } }),
    ),
  );
}

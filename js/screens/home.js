import * as store from '../store.js';
import { h, render, speakButton, setBg, linkBtn } from '../ui.js';
import { icon } from '../icons.js';
import { bi, first, todayLine } from '../i18n.js';
import { painting, seasonOf, themeOfDay } from '../art.js';
import { thisWeek, daysSinceLastPlay, playedToday, goalLines } from '../progress.js';
import { isDue, isNew } from '../scheduler.js';
import { reasonText, playTime } from '../content.js';
import { currentDeck } from './pairs.js';

export function greeting(name) {
  const hr = new Date().getHours();
  const [fa, en] = hr < 12 ? ['صبح بخیر', 'Good morning'] : hr < 17 ? ['روز بخیر', 'Good afternoon'] : ['عصر بخیر', 'Good evening'];
  return name ? [`${fa}، ${name}.`, `${en}, ${name}.`] : [`${fa}.`, `${en}.`];
}

function gameTile(href, art, fa, en, subFa, subEn) {
  return h(
    'a',
    { class: 'game-card', href },
    painting(`cards/${art}`, { eager: true }),
    h('span', { class: 'game-card-text' }, bi(fa, en, { cls: 'game-title' }), subEn ? bi(subFa, subEn, { cls: 'game-sub' }) : null),
  );
}

function rowLink(href, ic, title, sub) {
  const chev = first() === 'fa' ? '‹' : '›';
  return h('a', { class: 'row-link', href }, icon(ic, { size: '2.6rem' }), h('span', {}, bi(title[0], title[1], { cls: 'row-title' }), sub ? bi(sub[0], sub[1], { cls: 'row-sub' }) : null), h('span', { class: 'chev', 'aria-hidden': 'true' }, chev));
}

export function brandBar() {
  return h('header', { class: 'brand' }, icon('logo', { size: '2.4rem' }), bi('به خاطر بسپار', 'Keep in Mind', { cls: 'brand-name' }));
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
  const deck = currentDeck(s.settings);
  const fresh = deck.filter((v) => !s.vocab.cards[v.id]).length;
  const wordsDue = deck.filter((v) => s.vocab.cards[v.id] && isDue(s.vocab.cards[v.id], now)).length + Math.min(3, fresh);
  const lines = goalLines(s, now);
  const reason = reasonText(s.profile.reason);
  const time = playTime(s.profile.playTime);

  let note = null;
  if (gap !== null && gap >= 3) note = ['خوش برگشتید. از دیدنتان خوشحالیم. امروز آرام شروع می‌کنیم.', 'Welcome back. It’s good to see you. We’ll start gently today.'];
  else if (doneToday) note = ['جلسهٔ امروز را انجام دادید. آفرین. اگر دوست دارید، باز هم بازی کنید.', 'You’ve done today’s session. Well done. You’re welcome to play more.'];

  const theme = themeOfDay();
  const today = todayLine();
  const hello = greeting(s.profile.name);
  const hero = h(
    'section',
    { class: 'scene-hero' },
    h('div', { class: 'scene-hero-pic' },
      painting(`scenes/hero-${seasonOf()}`, { eager: true }),
      h('div', { class: 'scene-hero-text' },
        today.fa ? bi(today.fa, today.en, { tag: 'p', cls: 'eyebrow date' }) : null,
        bi(hello[0], hello[1], { tag: 'h1' }),
      ),
    ),
    h('div', { class: 'scene-hero-actions' },
      linkBtn('#/session', doneToday ? ['دوباره جلسهٔ امروز', 'Play today’s session again'] : ['شروع جلسهٔ امروز', 'Start today’s session'], 'btn-primary btn-big hero-cta'),
      h('div', { class: 'hero-sub' },
        bi(`امروز: ${theme.fa}`, `Today: ${theme.en}`),
        bi(['حدود ۱۰ دقیقه', time?.fa].filter(Boolean).join(' · '), ['About 10 minutes', time?.en].filter(Boolean).join(' · ')),
      ),
    ),
  );

  setBg('garden');
  render(
    brandBar(),
    h('main', { class: 'screen', id: 'main' },
      hero,
      note ? bi(note[0], note[1], { tag: 'p', cls: 'note' }) : null,
      reason && !note ? h('p', { class: 'reason' }, bi(`چرا بازی می‌کنید: «${reason.fa}»`, reason.en ? `Why you play: “${reason.en}”` : '')) : null,

      h('section', { class: 'panel', 'aria-labelledby': 'week-h' },
        bi('هفتهٔ شما', 'Your week', { tag: 'h2', attrs: { id: 'week-h' } }),
        h('div', { class: 'week', role: 'img', 'aria-label': `You have played ${playedCount} ${playedCount === 1 ? 'day' : 'days'} this week.` },
          week.map((d) => h('div', { class: `day ${d.isToday ? 'today' : ''}` }, h('span', { lang: 'fa', class: 't-fa' }, d.fa), h('span', { class: 'day-en' }, d.name), h('span', { class: `dot ${d.played ? 'on' : ''}` })))),
        playedCount === 0
          ? bi('هفتهٔ تازه. هر روزی که بازی کنید، حساب است.', 'A new week. Any day you play counts.', { tag: 'p', cls: 'week-text' })
          : bi(`این هفته ${playedCount} روز بازی کرده‌اید.`, `You’ve played ${playedCount} ${playedCount === 1 ? 'day' : 'days'} this week.`, { tag: 'p', cls: 'week-text' }),
        lines.length ? h('ul', { class: 'goal-lines' }, lines.map((l) => h('li', {}, h('span', { class: 'goal-pic' }, painting(l.goal.art)), bi(l.fa, l.en)))) : null,
      ),

      bi('یا یک بازی انتخاب کنید', 'Or choose a game', { tag: 'h2' }),
      h('div', { class: 'game-grid' },
        gameTile('#/pairs', 'pairs', 'دو زبان', 'Two languages', `امروز ${wordsDue} مورد`, `${wordsDue} for today`),
        gameTile('#/practice', 'practice', 'آدم‌ها و چیزهای من', 'My people and things', ownItems.length ? `${readyCount} مورد آماده است` : 'عکس‌ها و یادداشت‌های خودتان', ownItems.length ? `${readyCount} ready` : 'Your own photos and notes'),
        gameTile('#/words', 'words', 'دسته‌بندی کلمه‌ها', 'Word sort', 'هر کلمه را در گروهش بگذارید', 'Put words in groups'),
        gameTile('#/places', 'places', 'کجا رفت؟', 'Where did it go?', 'جای وسایل را به یاد بیاورید', 'Remember where things are'),
        gameTile('#/speed', 'find', 'پیدا کن', 'Quick find', 'جفتش را پیدا کنید', 'Spot the match'),
      ),

      bi('چیزهای شما', 'Your things', { tag: 'h2' }),
      h('nav', { class: 'row-links', 'aria-label': 'Your things' },
        rowLink('#/add', 'plus', ['اضافه کردن آدم یا چیزی تازه', 'Add a person or thing'], ['یک عکس و یک نام، یک جا، یک برنامه، یا یک کلمه', 'A photo and a name, a place, a routine, or a word']),
        rowLink('#/things', 'list', ['چیزهایی که اضافه کرده‌ام', 'See what I’ve added'], [`تا حالا ${ownItems.length} مورد`, `${ownItems.length} so far`]),
        rowLink('#/settings', 'gear', ['تنظیمات', 'Settings'], ['زبان، اندازهٔ نوشته، صدا، یادآور، پشتیبان', 'Language, text size, sound, reminder, backup']),
      ),
      speakButton(`${hello[0]} برای شروع، دکمهٔ شروع جلسهٔ امروز را بزنید.`, `${hello[1]} Press Start today's session to begin.`),
      h('footer', { class: 'wellness' },
        bi('«به خاطر بسپار» برای لذت و تمرین روزانه است. محصول پزشکی نیست و هیچ بیماری‌ای را تشخیص نمی‌دهد، درمان نمی‌کند، کند نمی‌کند و از آن پیشگیری نمی‌کند.',
          'Keep in Mind is for enjoyment and everyday practice. It is not a medical product and does not diagnose, treat, slow or prevent any condition.', { tag: 'p' }),
        h('p', {}, h('a', { href: 'about.html' }, bi('دربارهٔ برنامه و حریم خصوصی شما', 'About Keep in Mind and your privacy'))),
      ),
    ),
  );
}

import * as store from '../store.js';
import { h, button, render, screen, applySettings, announce, play } from '../ui.js';
import { bi, tx } from '../i18n.js';
import { difficultyPicker } from '../difficulty.js';
import { GOALS, PLAY_TIMES, playTime, reasonText } from '../content.js';

function toggle(label, key, help) {
  const s = store.get().settings;
  const cb = h('input', { type: 'checkbox', checked: !!s[key] });
  cb.addEventListener('change', () => {
    store.update((st) => (st.settings[key] = cb.checked));
    applySettings();
  });
  return h('label', { class: 'choice' }, cb, h('span', {}, bi(label[0], label[1]), help ? bi(help[0], help[1], { cls: 'help' }) : null));
}

// A daily calendar reminder the player adds to their own calendar app. No
// server and no account needed; the reminder carries their own reason.
export function reminderIcs({ time, reason, now = new Date() }) {
  const [hh, mm] = time.split(':');
  const d = new Date(now);
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const why = reason ? `You said: ${reason}` : 'About 10 minutes of practice.';
  // Calendar apps show this text as is, so it carries both languages.
  const esc = (t) => t.replace(/\\/g, '\\\\').replace(/[,;]/g, (c) => `\\${c}`).replace(/\n/g, '\\n');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Keep in Mind//EN',
    'BEGIN:VEVENT',
    `UID:keep-in-mind-daily-${ymd}@local`,
    `DTSTAMP:${ymd}T000000`,
    `DTSTART:${ymd}T${hh}${mm}00`,
    'DURATION:PT15M',
    'RRULE:FREQ=DAILY',
    `SUMMARY:${esc('Keep in Mind: today’s session')}`,
    `DESCRIPTION:${esc(why)}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${esc('Time for Keep in Mind. ' + why)}`,
    'TRIGGER:PT0M',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}

function download(name, text, type) {
  const blob = new Blob([text], { type });
  const a = h('a', { href: URL.createObjectURL(blob), download: name, hidden: true });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function showSettings(restored = false) {
  const s = store.get();
  const msg = h('p', { class: 'feedback', role: 'status' });

  const sizes = [[['معمولی', 'Normal'], 1], [['بزرگ‌تر', 'Bigger'], 1.2], [['خیلی بزرگ', 'Biggest'], 1.4]];
  const sizeRow = h(
    'div',
    { class: 'row' },
    sizes.map(([label, v]) =>
      button(label, () => {
        store.update((st) => (st.settings.textSize = v));
        applySettings();
        showSettings();
      }, s.settings.textSize === v ? 'btn-primary' : '', { 'aria-pressed': String(s.settings.textSize === v) }),
    ),
  );

  const contrast = h('input', { type: 'checkbox', checked: s.settings.contrast === 'high' });
  contrast.addEventListener('change', () => {
    store.update((st) => (st.settings.contrast = contrast.checked ? 'high' : 'normal'));
    applySettings();
  });

  const cur = playTime(s.profile.playTime);
  const timeSel = h('select', { id: 'playtime' }, h('option', { value: '' }, tx('وقت مشخصی ندارم', 'No set time')), PLAY_TIMES.map((t) => h('option', { value: t.id, selected: cur?.id === t.id }, tx(t.fa, t.en))));
  timeSel.addEventListener('change', () => store.update((st) => (st.profile.playTime = timeSel.value)));

  const goalBoxes = GOALS.map((g) => {
    const cb = h('input', { type: 'checkbox', checked: s.profile.goals.includes(g.id) });
    cb.addEventListener('change', () =>
      store.update((st) => {
        st.profile.goals = GOALS.filter((x) => (x.id === g.id ? cb.checked : st.profile.goals.includes(x.id))).map((x) => x.id);
      }),
    );
    return h('label', { class: 'choice' }, cb, bi(g.fa, g.en));
  });

  const nameInput = h('input', { type: 'text', id: 'name', dir: 'auto', value: s.profile.name });
  nameInput.addEventListener('change', () => store.update((st) => (st.profile.name = nameInput.value.trim())));
  const rt = reasonText(s.profile.reason);
  const reasonInput = h('input', { type: 'text', id: 'reason', dir: 'auto', value: rt ? (rt.en ? `${rt.fa} / ${rt.en}` : rt.fa) : '' });
  reasonInput.addEventListener('change', () => store.update((st) => (st.profile.reason = reasonInput.value.trim())));

  const fileIn = h('input', { type: 'file', accept: 'application/json,.json', id: 'restore', class: 'sr-only' });
  fileIn.addEventListener('change', async () => {
    const f = fileIn.files[0];
    if (!f) return;
    try {
      store.importData(await f.text());
      applySettings();
      play('good');
      showSettings(true);
      announce('Your backup has been restored.');
    } catch {
      msg.replaceChildren(bi('این فایل، پشتیبان «به خاطر بسپار» نیست.', 'That file is not a Keep in Mind backup.'));
    }
  });

  let resetArmed = false;
  const resetBtn = button(['از نو شروع کن و همه چیز را پاک کن', 'Start over and delete everything'], () => {
    if (!resetArmed) {
      resetArmed = true;
      resetBtn.replaceChildren(bi('بله، همه چیز را از این دستگاه پاک کن', 'Yes, delete everything on this device'));
      return;
    }
    store.resetAll();
    applySettings();
    location.hash = '#/';
  }, 'btn-quiet');

  const langRow = h('div', { class: 'row language-options' },
    [['fa', ['اول فارسی', 'Farsi first']], ['en', ['اول انگلیسی', 'English first']]].map(([v, label]) => {
      const on = (s.settings.lang === 'en' ? 'en' : 'fa') === v;
      return button(label, () => {
        store.update((st) => (st.settings.lang = v));
        applySettings();
        showSettings();
      }, on ? 'btn-primary' : '', { 'aria-pressed': String(on) });
    }),
  );

  const levelRow = h('div', { class: 'stack' },
    [['advanced', ['اصطلاح‌ها، فعل‌های دوکلمه‌ای و کلمه‌های سخت‌تر', 'Idioms, phrasal verbs and harder words']], ['basic', ['کلمه‌های روزمره با تصویر', 'Everyday words with pictures']]].map(([v, label]) => {
      const on = (s.settings.english === 'basic' ? 'basic' : 'advanced') === v;
      return button(label, () => {
        store.update((st) => (st.settings.english = v));
        showSettings();
      }, on ? 'btn-primary' : '', { 'aria-pressed': String(on) });
    }),
  );

  render(
    screen(
      { title: ['تنظیمات', 'Settings'], bg: 'paper' },
      bi('تنظیمات', 'Settings', { tag: 'h1' }),
      restored ? bi('پشتیبان شما بازگردانده شد.', 'Your backup has been restored.', { tag: 'p', cls: 'feedback good' }) : null,

      bi('زبان', 'Language', { tag: 'h2' }),
      bi('کدام زبان اول بیاید؟', 'Which language should come first?', { tag: 'p' }),
      langRow,
      bi('بازی', 'Games', { tag: 'h2' }),
      difficultyPicker(showSettings),
      bi('سطح انگلیسی در «دو زبان»', 'English level in Two languages', { tag: 'p', attrs: { style: 'font-weight:700;margin-top:1rem' } }),
      levelRow,

      bi('خواندن', 'Reading', { tag: 'h2' }),
      bi('اندازهٔ نوشته', 'Text size', { tag: 'p' }),
      sizeRow,
      h('label', { class: 'choice' }, contrast, bi('تضاد خیلی زیاد (زرد روی سیاه)', 'Extra-high contrast (yellow on black)')),
      toggle(['سؤال‌ها را بلند بخوان', 'Read questions out loud'], 'readAloud', ['جورج انگلیسی را می‌خواند. فارسی با صدای دستگاه، در صورت وجود، خوانده می‌شود.', 'George reads English. Farsi uses your device’s voice when available.']),
      toggle(['صداها', 'Sounds'], 'sound', ['صدای آرام وقتی درست می‌زنید، و تلفظ کلمه‌های انگلیسی.', 'Soft sounds when you get one, and English words said out loud.']),
      toggle(['زمان‌هایم را در «پیدا کن» نشان بده', 'Show my times in Quick find'], 'showTimes', ['فقط سریع‌ترین زمانتان نشان داده می‌شود.', 'Only your quickest time is shown.']),

      bi('دربارهٔ شما', 'About you', { tag: 'h2' }),
      h('label', { for: 'name' }, bi('نام کوچک شما', 'Your first name')),
      nameInput,
      h('label', { for: 'reason' }, bi('چرا بازی می‌کنید', 'Why you play'), bi('در صفحهٔ اول و در یادآور نشان داده می‌شود.', 'Shown on the start screen and in your reminder.', { cls: 'help' })),
      reasonInput,
      bi('چه چیزی را می‌خواهید بهتر به خاطر بسپارید', 'What you want to remember better', { tag: 'p', attrs: { style: 'font-weight:700;margin-top:1rem' } }),
      goalBoxes,

      bi('یادآور روزانه', 'Daily reminder', { tag: 'h2' }),
      h('label', { for: 'playtime' }, bi('چه وقتی دوست دارید بازی کنید', 'When you like to play')),
      timeSel,
      bi('یک یادآور روزانه به تقویم خودتان اضافه می‌شود. هر وقت خواستید، همان‌جا پاکش کنید.', 'This adds a daily reminder to your own calendar. You can remove it there at any time.', { tag: 'p', cls: 'muted', attrs: { style: 'margin-top:0.6rem' } }),
      button(['اضافه کردن یادآور به تقویمم', 'Add a reminder to my calendar'], () => {
        const pt = playTime(store.get().profile.playTime);
        const r = reasonText(store.get().profile.reason);
        download('keep-in-mind-reminder.ics', reminderIcs({ time: pt ? pt.time : '10:00', reason: r ? [r.fa, r.en].filter(Boolean).join(' / ') : '' }), 'text/calendar');
      }, 'btn-block'),

      bi('اطلاعات شما', 'Your data', { tag: 'h2' }),
      bi('همه چیز فقط روی همین دستگاه نگه داشته می‌شود. برای بردن به دستگاه دیگر، یا برای اینکه یکی از خانواده برایتان عکس اضافه کند، یک فایل پشتیبان ذخیره کنید.',
        'Everything is kept on this device only. Save a backup to move it to another device, or so a family member can add photos for you.', { tag: 'p' }),
      h(
        'div',
        { class: 'stack' },
        button(['ذخیرهٔ فایل پشتیبان', 'Save a backup file'], () => download(`keep-in-mind-backup-${new Date().toISOString().slice(0, 10)}.json`, store.exportData(), 'application/json'), 'btn-block'),
        h('label', { class: 'btn btn-block' }, bi('برگرداندن از فایل پشتیبان', 'Restore from a backup file'), fileIn),
        bi('برگرداندن، هر چه را الان روی این دستگاه است جایگزین می‌کند.', 'Restoring replaces what is on this device now.', { tag: 'p', cls: 'muted small' }),
        msg,
        resetBtn,
      ),

      bi('درباره', 'About', { tag: 'h2' }),
      bi('«به خاطر بسپار» برای لذت و تمرین روزانهٔ چیزهایی است که برایتان مهم‌اند. محصول پزشکی نیست و هیچ بیماری‌ای را تشخیص نمی‌دهد، درمان نمی‌کند، کند نمی‌کند و از آن پیشگیری نمی‌کند. اگر نگران حافظه‌تان هستید، با پزشکتان صحبت کنید.',
        'Keep in Mind is for enjoyment and everyday practice of the things that matter to you. It is not a medical product and does not diagnose, treat, slow or prevent any condition. If you are worried about your memory, talk to your doctor.', { tag: 'p' }),
      h('p', { class: 'muted small' }, 'Sounds by Kenney (kenney.nl), CC0. Fonts: Vazirmatn, Noto Naskh Arabic, Fraunces, Atkinson Hyperlegible (SIL OFL).'),
    ),
  );
}

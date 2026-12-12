import * as store from '../store.js';
import { h, button, render, screen, applySettings, announce, play } from '../ui.js';
import { GOALS, PLAY_TIMES } from '../content.js';

const TIME_FOR = {
  'After breakfast': '09:00',
  'Late morning': '11:00',
  'After lunch': '13:30',
  'Mid-afternoon': '15:30',
  'In the evening': '18:30',
};

function toggle(label, key, help) {
  const s = store.get().settings;
  const cb = h('input', { type: 'checkbox', checked: !!s[key] });
  cb.addEventListener('change', () => {
    store.update((st) => (st.settings[key] = cb.checked));
    applySettings();
  });
  return h('label', { class: 'choice' }, cb, h('span', {}, label, help ? h('span', { class: 'help' }, help) : null));
}

// A daily calendar reminder the player adds to their own calendar app. No
// server and no account needed; the reminder carries their own reason.
export function reminderIcs({ time, reason, now = new Date() }) {
  const [hh, mm] = time.split(':');
  const d = new Date(now);
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const why = reason ? `You said: ${reason}` : 'About 10 minutes of practice.';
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
  const a = h('a', { href: URL.createObjectURL(blob), download: name });
  document.body.append(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 1000);
}

export function showSettings() {
  const s = store.get();
  const msg = h('p', { class: 'feedback', role: 'status' });

  const sizes = [
    ['Normal', 1],
    ['Bigger', 1.2],
    ['Biggest', 1.4],
  ];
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

  const timeSel = h('select', { id: 'playtime' }, h('option', { value: '' }, 'No set time'), PLAY_TIMES.map((t) => h('option', { value: t, selected: s.profile.playTime === t }, t)));
  timeSel.addEventListener('change', () => store.update((st) => (st.profile.playTime = timeSel.value)));

  const goalBoxes = GOALS.map((g) => {
    const cb = h('input', { type: 'checkbox', checked: s.profile.goals.includes(g.id) });
    cb.addEventListener('change', () =>
      store.update((st) => {
        st.profile.goals = GOALS.filter((x) => (x.id === g.id ? cb.checked : st.profile.goals.includes(x.id))).map((x) => x.id);
      }),
    );
    return h('label', { class: 'choice' }, cb, g.label);
  });

  const nameInput = h('input', { type: 'text', id: 'name', value: s.profile.name });
  nameInput.addEventListener('change', () => store.update((st) => (st.profile.name = nameInput.value.trim())));
  const reasonInput = h('input', { type: 'text', id: 'reason', value: s.profile.reason });
  reasonInput.addEventListener('change', () => store.update((st) => (st.profile.reason = reasonInput.value.trim())));

  const fileIn = h('input', { type: 'file', accept: 'application/json,.json', id: 'restore', class: 'sr-only' });
  fileIn.addEventListener('change', async () => {
    const f = fileIn.files[0];
    if (!f) return;
    try {
      store.importData(await f.text());
      applySettings();
      play('good');
      showSettings();
      announce('Your backup has been restored.');
    } catch {
      msg.textContent = 'That file is not a Keep in Mind backup.';
    }
  });

  let resetArmed = false;
  const resetBtn = button('Start over and delete everything', () => {
    if (!resetArmed) {
      resetArmed = true;
      resetBtn.textContent = 'Yes, delete everything on this device';
      return;
    }
    store.resetAll();
    applySettings();
    location.hash = '#/';
  }, 'btn-quiet');

  render(
    screen(
      { title: 'Settings' },
      h('h1', {}, 'Settings'),

      h('h2', {}, 'Reading'),
      h('p', {}, 'Text size'),
      sizeRow,
      h('label', { class: 'choice' }, contrast, 'Extra-high contrast (yellow on black)'),
      toggle('Read questions out loud', 'readAloud', 'Uses your device’s voice.'),
      toggle('Sounds', 'sound', 'Soft sounds when you get one.'),
      toggle('Show my times in Quick find', 'showTimes', 'Only your quickest time is shown.'),

      h('h2', {}, 'About you'),
      h('label', { for: 'name' }, 'Your first name'),
      nameInput,
      h('label', { for: 'reason' }, 'Why you play', h('span', { class: 'help' }, 'Shown on the start screen and in your reminder.')),
      reasonInput,
      h('p', { style: { fontWeight: 700, marginTop: '1rem' } }, 'What you want to remember better'),
      goalBoxes,

      h('h2', {}, 'Daily reminder'),
      h('label', { for: 'playtime' }, 'When you like to play'),
      timeSel,
      h('p', { class: 'muted', style: { marginTop: '0.6rem' } }, 'This adds a daily reminder to your own calendar. You can remove it there at any time.'),
      button('Add a reminder to my calendar', () => {
        const time = TIME_FOR[store.get().profile.playTime] || '10:00';
        download('keep-in-mind-reminder.ics', reminderIcs({ time, reason: store.get().profile.reason }), 'text/calendar');
      }, 'btn-block'),

      h('h2', {}, 'Your data'),
      h('p', {}, 'Everything is kept on this device only. Save a backup to move it to another device, or so a family member can add photos for you.'),
      h(
        'div',
        { class: 'stack' },
        button('Save a backup file', () => download(`keep-in-mind-backup-${new Date().toISOString().slice(0, 10)}.json`, store.exportData(), 'application/json'), 'btn-block'),
        h('label', { class: 'btn btn-block' }, 'Restore from a backup file', fileIn),
        h('p', { class: 'muted small' }, 'Restoring replaces what is on this device now.'),
        msg,
        resetBtn,
      ),

      h('h2', {}, 'About'),
      h('p', {}, 'Keep in Mind is for enjoyment and everyday practice of the things that matter to you. It is not a medical product and does not diagnose, treat, slow or prevent any condition. If you are worried about your memory, talk to your doctor.'),
      h('p', { class: 'muted small' }, 'Sounds by Kenney (kenney.nl), CC0.'),
    ),
  );
}

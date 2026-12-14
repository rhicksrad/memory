import { h } from './js/ui.js';
import { reminderClient } from './reminder-client.js';

// Keep the journal on this device, separate from push and the game save.
// Vancouver has used UTC-7 year-round since March 2026. Some phones still
// have the old winter rules. Use the same civil day as the scheduler.
const zone = 'Etc/GMT+7';
const dayKey = () => new Date(Date.now() - 7 * 3600000).toISOString().slice(0, 10);
const key = (i) => 'today-box-v1-' + i;
const labels = [
  ['داروهای صبح', 'Morning meds'],
  ['ویتامین‌های شب', 'Evening vitamins'],
];
const title = ['جعبهٔ داروی امروز', 'Today’s pillbox'];
const phone = ['یادآوری روی گوشی', 'Phone reminders'];
const reminderLabels = {
  off: ['یادآوری خاموش است', 'Reminders off'],
  pending: ['تکمیل تنظیمات', 'Finish setup'],
  on: ['یادآوری روشن است', 'Reminders on'],
  check: ['بررسی یادآوری‌ها', 'Check reminders'],
};
const t = (pair) => pair[document.documentElement.lang === 'en' ? 1 : 0];
const button = (label, onClick, cls = '') => h('button', { type: 'button', class: cls, onClick }, label);
const note = (fa, en) => h('p', {}, t([fa, en]));
const paths = {
  sun: 'M16 4V1 M16 31V28 M4 16H1 M31 16H28 M5.4 5.4L7.5 7.5 M24.5 24.5L26.6 26.6 M5.4 26.6L7.5 24.5 M24.5 7.5L26.6 5.4 M24 16a8 8 0 1 1-16 0a8 8 0 1 1 16 0Z',
  moon: 'M27 21A13 13 0 0 1 11 4A13 13 0 1 0 27 21Z',
  bell: 'M4 23c7-6 0-17 12-17s5 11 12 17H4Z M13 27q3 4 6 0 M16 3v2',
  check: 'M5 16l7 7L27 8',
};
function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 32 32');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'box-' + name);
  const path = document.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', paths[name]);
  svg.append(path);
  return svg;
}

export function mountReminders(config) {
  const client = reminderClient(config);
  const automatic = config.automatic === true;
  const dialog = h('dialog', { id: 'pillbox', 'aria-labelledby': 'box-title' });
  document.body.append(dialog);
  let mode,
    generation = 0,
    statusCheck = 0,
    retry,
    day,
    timer,
    fromHome = false,
    state = client.hasDevice() ? 'check' : 'off';
  const back = () => button(t(['بازگشت', 'Back']), () => today(), 'box-back');
  const photo = h('img', { class: 'box-photo', src: config.photo, alt: '' });
  function label(control, lang = document.documentElement.lang === 'en' ? 1 : 0) {
    control.dataset.state = state;
    const action = {
      off: ['تنظیم کنید', 'Set up'],
      pending: reminderLabels.off,
      on: ['۹ صبح و ۷ شب', '9 AM and 7 PM'],
    }[state];
    control.replaceChildren(
      icon('bell'),
      h('span', {}, h('strong', {}, reminderLabels[state][lang]), action && h('small', {}, action[lang])),
    );
  }
  function showState(value) {
    state = value;
    document.querySelectorAll('.box-phone').forEach((control) => label(control));
  }
  function phoneButton(home, lang) {
    const control = button('', () => {
      fromHome = home;
      setup();
    }, 'box-phone');
    label(control, lang);
    return control;
  }
  // Only revisit an existing device. On automatic editions, finish the
  // schedule in the background without opening a dialog or prompting.
  async function checkState(onLaunch = false, attempts = 0) {
    if (dialog.open && mode === 'setup') return;
    clearTimeout(retry);
    if (!client.hasDevice()) return showState('off');
    const request = ++statusCheck;
    showState('check');
    try {
      const { times, unfinished } = await client.sync();
      if (request !== statusCheck) return;
      if (automatic) return showState(times.length ? 'on' : 'off');
      showState(times.length ? 'on' : client.hasPending() ? 'pending' : 'off');
      // Give a phone left midway through the old flow one direct invitation
      // to finish. Never interrupt a game, a check-in or a fresh installation.
      const notice = 'daily-reminder-setup-shown-v1';
      if (onLaunch && unfinished && !generation && document.querySelector('.box-shortcuts') &&
          !localStorage.getItem(notice)) {
        localStorage.setItem(notice, '1');
        fromHome = true;
        setup();
      }
    } catch (error) {
      // Leave the status unverified on failure and retry transient outages.
      if (automatic && request === statusCheck && attempts < 3 &&
          ['unavailable', 'offline'].includes(error.message)) {
        retry = setTimeout(() => checkState(false, attempts + 1), [5000, 15000, 60000][attempts]);
      }
    }
  }
  function render(screen, heading, close, ...children) {
    mode = screen;
    generation++;
    dialog.dataset.screen = mode;
    const head = h('h2', { id: 'box-title', tabindex: -1 }, heading);
    dialog.replaceChildren(
      h('div', { class: 'box-top' }, head, close),
      h('section', { class: 'box-content' }, ...children),
    );
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    head.focus({ preventScroll: true });
  }
  function dateLine() {
    const format = (lang, opts) =>
      new Intl.DateTimeFormat(lang, { timeZone: zone, ...opts }).format(new Date());
    const tag = h('b', { lang: 'en', dir: 'ltr' }, format('en-US', { weekday: 'short' }));
    const dayName = format(t(['fa-IR-u-ca-gregory', 'en-US']), {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    });
    return h('div', { class: 'box-date' }, tag, dayName);
  }
  function read(i) {
    try {
      const value = localStorage.getItem(key(i));
      if (value && !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
      return value === day;
    } catch {
      return null;
    }
  }
  function today(message) {
    day = dayKey();
    const rows = labels.map((label, i) => {
      const marked = read(i);
      const status =
        marked === null
          ? ['در دسترس نیست', 'Unavailable']
          : marked
            ? ['ثبت شد', 'Marked as taken']
            : ['ثبت نشده', 'No entry'];
      const row = button(
        [
          icon(i ? 'moon' : 'sun'),
          h('span', {}, h('strong', {}, t(label)), h('small', {}, t(status))),
          h('span', { class: 'box-mark' }, marked && icon('check')),
        ],
        () => confirmEntry(i, marked),
        'box-row ' + (i ? 'box-night' : 'box-day'),
      );
      row.disabled = marked === null;
      return row;
    });
    const error =
      message ||
      (rows.some((row) => row.disabled) && ['ذخیره‌سازی در دسترس نیست.', 'Storage is unavailable.']);
    render(
      'today',
      t(title),
      button(t(['بستن', 'Close']), () => dialog.close(), 'box-back'),
      photo,
      dateLine(),
      ...rows,
      error
        ? h('p', { role: 'alert' }, t(error))
        : note('علامت‌ها فقط روی همین گوشی می‌مانند.', 'Checkmarks stay on this phone.'),
      phoneButton(false),
    );
  }
  function confirmEntry(i, marked) {
    if (day !== dayKey() || read(i) !== marked) return today();
    const action = button(
      t(marked ? ['پاک کردن علامت', 'Remove checkmark'] : ['بله، خوردم', 'Yes, I took them']),
      () => {
        if (day !== dayKey() || read(i) !== marked) return today();
        try {
          if (marked) localStorage.removeItem(key(i));
          else localStorage.setItem(key(i), day);
          if (read(i) !== !marked) throw Error();
          today();
        } catch {
          today(['ذخیره نشد. جعبه را بررسی کنید.', 'Couldn’t save. Check your pillbox.']);
        }
      },
      'box-primary',
    );
    // A double tap on a row cannot also confirm it.
    action.disabled = true;
    setTimeout(() => {
      action.disabled = false;
    }, 600);
    render(
      'confirm',
      t(labels[i]),
      back(),
      photo,
      dateLine(),
      h(
        'strong',
        {},
        t(
          marked
            ? ['علامت امروز پاک شود؟', 'Remove today’s checkmark?']
            : i
              ? ['ویتامین‌های امشب را خوردید؟', 'Did you take your vitamins this evening?']
              : ['داروهای امروز صبح را خوردید؟', 'Did you take your meds this morning?'],
        ),
      ),
      marked
        ? note('این کار فقط علامت را پاک می‌کند.', 'This only changes the checkmark.')
        : note(
            'اگر مطمئن نیستید، با خانواده جعبه را بررسی کنید.',
            'If unsure, check your pillbox with family.',
          ),
      action,
      button(t(['انصراف', 'Cancel']), () => today()),
    );
  }
  const schedule = () =>
    h(
      'div',
      { class: 'box-times' },
      h('strong', {}, t(['۹ صبح و ۷ شب', '9 AM and 7 PM'])),
      h('span', {}, t(['هر روز به وقت ونکوور', 'Every day, Vancouver time'])),
    );
  function settings(...parts) {
    const leave = button(t(['بازگشت', 'Back']), exitSetup, 'box-back');
    render('setup', t(phone), leave, schedule(), ...parts);
  }
  function exitSetup() {
    if (fromHome) dialog.close();
    else today();
  }
  const errors = {
    install: [
      'از منوی اشتراک‌گذاری در سافاری، برنامه را به صفحهٔ اصلی اضافه کنید و از آنجا باز کنید.',
      'In Safari, tap Share, then Add to Home Screen. Open the app from that icon.',
    ],
    unsupported: ['این دستگاه از اعلان پشتیبانی نمی‌کند.', 'This device does not support notifications.'],
    denied: [
      'اعلان‌ها را در تنظیمات گوشی برای این برنامه روشن کنید.',
      'Allow notifications for this app in your phone settings.',
    ],
    storage: ['ابتدا ذخیره‌سازی را روی گوشی فعال کنید.', 'Enable storage on this phone first.'],
    offline: ['اینترنت قطع است. دوباره وصل شوید.', 'You’re offline. Reconnect to check reminders.'],
    stale: automatic ? [
      'اتصال قبلی کار نمی‌کند. یادآوری‌ها را خاموش کنید و دوباره روشن کنید.',
      'The connection changed. Turn reminders off, then turn them back on.',
    ] : [
      'اتصال قبلی کار نمی‌کند. یادآوری‌ها را خاموش کنید و دوباره آزمایش کنید.',
      'The previous connection needs resetting. Turn off reminders and test again.',
    ],
    retest: ['آزمایش را دوباره انجام دهید. یادآوری روشن نشد.', 'Setup didn’t finish. Send a new test.'],
    unavailable: [
      'وضعیت یادآوری‌ها مشخص نیست. دوباره تلاش کنید.',
      'Couldn’t verify reminders. Please try again.',
    ],
  };
  function failure(error) {
    const code = error.message;
    showState('check');
    settings(
      h('p', { role: 'alert' }, t(errors[code] || errors.unavailable)),
      code === 'stale'
        ? offButton()
        : !['unsupported', 'install'].includes(code) && button(t(['تلاش دوباره', 'Try again']), setup),
    );
  }
  async function run(operation, success) {
    // Start the subscription synchronously inside the original tap.
    const job = operation();
    settings(h('p', { role: 'status' }, t(['لطفاً صبر کنید…', 'One moment…'])));
    const request = generation;
    try {
      const result = await job;
      if (dialog.open && generation === request) success(result);
      else checkState();
    } catch (error) {
      if (dialog.open && generation === request) failure(error);
      else checkState();
    }
  }
  function offButton() {
    return button(t(['خاموش کردن یادآوری‌ها', 'Turn off reminders']), () => settings(
      h('strong', {}, t(['هر دو یادآوری روزانه خاموش شود؟', 'Turn off both daily reminders?'])),
      button(t(['انصراف', 'Cancel']), setup, 'box-primary'),
      button(t(['بله، خاموش کنید', 'Yes, turn off']), () => run(client.disable, setup)),
    ));
  }
  function enabled() {
    showState('on');
    settings(
      h('strong', { role: 'status' }, t(['یادآوری‌های روزانه روشن است.', 'Daily reminders are on.'])),
      note('ممکن است اعلان‌ها با تأخیر برسند یا نرسند.', 'Alerts may be delayed or missed.'),
      button(t(['تمام', 'Done']), exitSetup, 'box-primary'),
      offButton(),
    );
  }
  function received() {
    showState('pending');
    const enable = button(
      t(['روشن کردن یادآوری روزانه', 'Turn on daily reminders']),
      () => run(async () => {
        await client.enable();
        if (!(await client.status()).times.length) throw Error('unavailable');
      }, enabled),
      'box-primary',
    );
    enable.disabled = true;
    setTimeout(() => {
      enable.disabled = false;
    }, 1000);
    settings(
      h('strong', { role: 'status' }, t([
        'مرحلهٔ ۲ از ۲ · یادآوری هنوز خاموش است',
        'Step 2 of 2 · Reminders are still off',
      ])),
      note(
        'اعلان آزمایشی را دیدید؟ برای روشن کردن یادآوری هر روز، دکمهٔ زیر را بزنید.',
        'Did you see the test alert? Tap below to start both daily reminders.',
      ),
      enable,
      button(t(['هنوز نه، آزمایش دوباره', 'No, test again']), sendTest),
    );
  }
  function sendTest() {
    run(client.test, received);
  }
  function setup() {
    statusCheck++;
    clearTimeout(retry);
    run(
      async () => {
        const { times } = automatic ? await client.sync() : await client.status();
        if (times.length) return 'on';
        await client.prepare();
        if (automatic) return 'off';
        return (await client.resume()) ? 'pending' : 'off';
      },
      (result) => {
        if (result === 'on') return enabled();
        if (result === 'pending') return received();
        showState('off');
        if (automatic) return settings(
          h('strong', { role: 'status' }, t(reminderLabels.off)),
          note(
            'اگر گوشی اجازه خواست، اعلان‌ها را مجاز کنید. نام داروها در اعلان نمی‌آید.',
            'Allow notifications if asked. Alerts won’t mention medication.',
          ),
          button(
            t(['روشن کردن یادآوری روزانه', 'Turn on daily reminders']),
            () => run(client.turnOn, enabled),
            'box-primary',
          ),
        );
        settings(
          h('strong', { role: 'status' }, t([
            'مرحلهٔ ۱ از ۲ · یادآوری خاموش است',
            'Step 1 of 2 · Reminders are off',
          ])),
          note(
            'اجازهٔ ارسال اعلان را بدهید. بعد از دیدن اعلان آزمایشی، به برنامه برگردید و یادآوری روزانه را روشن کنید.',
            'Allow notifications. After the test alert, come back here to turn on daily reminders.',
          ),
          button(t(['ارسال اعلان آزمایشی', 'Send a test']), sendTest, 'box-primary'),
          note('نام داروها در اعلان نمی‌آید.', 'Alerts won’t mention medication.'),
        );
      },
    );
  }
  function refresh() {
    if (dialog.open && mode !== 'setup' && day !== dayKey()) today();
  }
  function openToday() {
    fromHome = false;
    today();
    clearInterval(timer);
    timer = setInterval(refresh, 15000);
  }
  function open() {
    if (dialog.open && mode === 'setup') return;
    if (automatic || !client.hasPending()) return openToday();
    fromHome = true;
    setup();
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      refresh();
      checkState();
    }
  });
  if (automatic) window.addEventListener('online', () => checkState());
  window.addEventListener('storage', (e) => {
    if (dialog.open && mode !== 'setup' && (!e.key || [key(0), key(1)].includes(e.key))) today();
  });
  dialog.addEventListener('close', () => {
    // A notification can reopen setup before the prior close event runs.
    if (dialog.open) return;
    clearInterval(timer);
    generation++;
  });
  if (!automatic && client.hasPending()) open();
  else checkState(true);
  return {
    open,
    shortcut: (lang) => h(
      'div', { class: 'box-shortcuts' },
      button([icon('sun'), title[lang]], openToday, 'plain pillbox-link'),
      phoneButton(true, lang),
    ),
  };
}

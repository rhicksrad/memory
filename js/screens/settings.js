import * as store from '../store.js';
import { h, button, linkBtn, render, screen, applySettings, announce } from '../ui.js';
import { bi, tx } from '../i18n.js';

function downloadBackup() {
  const url = URL.createObjectURL(new Blob([store.exportData()], { type: 'application/json' }));
  const a = h('a', { href: url, download: 'keep-in-mind-backup-' + new Date().toISOString().slice(0, 10) + '.json', hidden: true });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function validateCards(text) {
  const { items } = JSON.parse(text);
  if (!Array.isArray(items)) throw new Error('Missing cards');
  const ids = new Set();
  for (const item of items) {
    if (!item || typeof item.id !== 'string' || !item.id || ids.has(item.id) ||
        typeof item.prompt !== 'string' || typeof item.answer !== 'string') throw new Error('Invalid card');
    ids.add(item.id);
  }
}

export function showSettings(restored = false) {
  const { settings } = store.get();
  const msg = h('p', { class: 'feedback', role: 'status' });
  const error = () => msg.replaceChildren(bi('ذخیره نشد. فضای دستگاه را بررسی کنید.', 'Couldn’t save. Check that this browser has space to store cards.'));

  function set(key, value) {
    if (!store.update((st) => { st.settings[key] = value; })) {
      error();
      msg.scrollIntoView({ block: 'nearest' });
      return false;
    }
    applySettings();
    return true;
  }

  function options(key, values) {
    return h('div', { class: 'row ' + (key === 'lang' ? 'language-options' : '') },
      values.map(([value, label]) => button(label, () => {
        if (set(key, value)) {
          showSettings();
          document.getElementById(key + '-' + value).focus({ preventScroll: true });
        }
      }, '', { id: key + '-' + value, 'aria-pressed': String(settings[key] === value) })),
    );
  }

  const contrast = h('input', { type: 'checkbox', checked: settings.contrast === 'high' });
  contrast.addEventListener('change', () => {
    if (!set('contrast', contrast.checked ? 'high' : 'normal')) contrast.checked = !contrast.checked;
  });

  const file = h('input', { type: 'file', accept: 'application/json,.json', id: 'restore', class: 'sr-only' });
  file.addEventListener('change', async () => {
    const backup = file.files[0];
    if (!backup) return;
    file.value = '';
    let text;
    try {
      text = await backup.text();
      validateCards(text);
    } catch {
      msg.replaceChildren(bi('این فایل پشتیبان «به خاطر بسپار» نیست.', 'That file is not a Keep in Mind backup.'));
      return;
    }
    if (!file.isConnected) return;
    try {
      store.importData(text);
    } catch {
      error();
      return;
    }
    applySettings();
    showSettings(true);
    announce(tx('پشتیبان شما بازگردانده شد.', 'Your backup has been restored.'));
  });

  const reset = button(['حذف کارت‌ها و تنظیمات', 'Delete cards and settings'], () => {
    reset.hidden = true;
    confirmation.hidden = false;
    cancel.focus();
  }, 'btn-quiet');
  const cancel = button(['انصراف', 'Cancel'], () => {
    confirmation.hidden = true;
    reset.hidden = false;
    reset.focus();
  });
  const confirmation = h('div', { class: 'stack', hidden: true },
    bi('همهٔ کارت‌ها، عکس‌ها و تنظیمات این مرورگر حذف می‌شود.', 'This will erase all cards, photos and card settings in this browser.', { tag: 'p' }),
    button(['بله، حذف کن', 'Yes, delete cards and settings'], () => {
      try { store.resetAll(); } catch { error(); return; }
      applySettings();
      location.hash = '#/things';
    }, 'danger'),
    cancel,
  );

  render(screen({},
    bi('تنظیمات', 'Settings', { tag: 'h1' }),
    restored && bi('پشتیبان شما بازگردانده شد.', 'Your backup has been restored.', { tag: 'p', cls: 'feedback' }),
    h('section', { class: 'card' },
      bi('زبان کارت‌ها', 'Card language', { tag: 'h2' }),
      options('lang', [['en', ['اول انگلیسی', 'English first']], ['fa', ['اول فارسی', 'Farsi first']]]),
      bi('اندازهٔ نوشته', 'Text size', { tag: 'h2' }),
      options('textSize', [[1, ['معمولی', 'Normal']], [1.2, ['بزرگ‌تر', 'Bigger']], [1.4, ['خیلی بزرگ', 'Biggest']]]),
      h('label', { class: 'choice' }, contrast, bi('تضاد زیاد (زرد روی سیاه)', 'Extra-high contrast (yellow on black)')),
    ),
    h('section', { class: 'card' },
      bi('پشتیبان کارت‌ها', 'Card backups', { tag: 'h2' }),
      bi('کارت‌ها و عکس‌ها در همین مرورگر می‌مانند. برای انتقال آن‌ها فایل پشتیبان را ذخیره کنید و آن را خصوصی نگه دارید.',
        'Cards and photos stay in this browser. Save a backup to move them to another device. Keep the file private.', { tag: 'p' }),
      h('div', { class: 'stack' },
        button(['ذخیرهٔ فایل پشتیبان', 'Save a backup file'], downloadBackup, 'btn-primary'),
        bi('بازیابی، کارت‌ها و تنظیمات فعلی را جایگزین می‌کند.', 'Restoring replaces your current cards and card settings.', { tag: 'p' }),
        h('label', { class: 'btn' }, bi('برگرداندن از فایل پشتیبان', 'Restore from a backup file'), file),
        msg, reset, confirmation,
      ),
    ),
    linkBtn('about.html', ['دربارهٔ به خاطر بسپار', 'About Keep in Mind'], 'btn-quiet'),
  ));
}

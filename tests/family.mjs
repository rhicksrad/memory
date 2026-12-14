// A self-contained synthetic edition. WEBKIT=1 adds Safari's engine to the CI Chromium run.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, webkit } from 'playwright';
import { sample } from '../js/chapters.js';
import clips from '../js/george-index.js';
import { serve } from '../tools/serve.mjs';
import { buildSite } from '../tools/site.mjs';

const temp = mkdtempSync(join(tmpdir(), 'memory-fixture-'));
const source = join(temp, 'example.html');
const keyPath = join(temp, 'pairing-key');
const release = join(temp, 'release');
const automatic = join(temp, 'automatic');
const site = join(temp, 'public');
const engines = process.env.WEBKIT === '1' ? [chromium, webkit] : [chromium];
const executable = (engine) => engine === webkit ? webkit.executablePath() : process.env.CHROMIUM_PATH;
const run = (...args) => execFileSync(process.execPath, args, { stdio: 'inherit', timeout: 420000 });

async function fixture() {
  // Generate stand-in JPEGs with known dimensions. Never read family files or settings.
  const browser = await chromium.launch({ executablePath: executable(chromium) });
  try {
    const page = await browser.newPage();
    const [landscape, portrait] = await page.evaluate(() => [[320, 180], [180, 320]].map(([w, h]) => {
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#146e73';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#fed570';
      ctx.fillRect(w / 5, h / 3, w / 4, h / 3);
      ctx.fillStyle = '#e88069';
      ctx.fillRect(w * 0.55, h / 3, w / 4, h / 3);
      return canvas.toDataURL('image/jpeg');
    }));
    const line = (i) => [sample.words[i][0], sample.words[i][1], sample.examples[i], sample.words[i][3]];
    return {
      ...sample,
      id: 'book-fixture',
      title: ['کتاب آزمایشی', 'Synthetic photo book'],
      greeting: ['خوش آمدید', 'Welcome to the photo test'],
      notes: sample.titles.map(([fa, en]) => [fa, 'A memory of ' + en]),
      cover: portrait, tiles: landscape, scenes: landscape,
      album: [
        ['درخت', 'Orchard', landscape, ['میوه‌های باغ', 'The orchard in spring']],
        ['چای', 'Tea party', portrait, ['چای و خرما', 'Tea and dates']],
      ],
      albumLabels: [['باغ', 'Garden'], ['چای', 'Tea']],
      photoWords: [[line(0), line(1)], [line(15)]],
      photoFocus: [[[32, 50, 3], [68, 50, 3]], [[50, 55, 3]]],
      photoPins: [[0, 1], [0]],
      reminders: { origin: 'https://reminders.invalid', capability: 'F'.repeat(43), photo: landscape },
    };
  } finally {
    await browser.close();
  }
}

async function testImport(page, base, book) {
  const $ = (selector) => page.locator(selector);
  const click = (text) => page.getByText(text, { exact: true }).click();
  const upload = (value) => $('input[type=file]').setInputFiles({
    name: 'example.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(value)),
  });
  const mediaKeys = () => page.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open('kim-story-media');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const request = db.transaction('files').objectStore('files').getAllKeys();
    db.close();
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  });
  await page.goto(base + '#family');
  for (const invalid of [{}, { ...book, photoPins: [[9], [0]] }, { ...book, cover: 'data:image/png;base64,AAAA' }]) {
    await upload(invalid);
    await page.getByText('The book could not be opened.', { exact: false }).waitFor();
    assert.equal(await $('.hero').count(), 0);
  }
  await upload(book);
  await $('.hero').waitFor();
  assert.ok((await page.title()).includes(book.title[1]));
  assert.deepEqual(await mediaKeys(), ['book']);
  await page.goto(base);
  await page.reload();
  await $('.hero').waitFor();
  assert.match(await page.title(), /Synthetic photo book/);
  assert.equal(await $('.pillbox-link').count(), 0, 'Only the gated edition installs reminders');

  await $('header .icon').click();
  await $('.album').click();
  await $('.fa-story summary').click();
  await $('.fa-story[open]').getByText('The orchard in spring').waitFor();
  await $('.fa-pin[data-detail="0"]').click();
  await $('.fa-detail.fa-zoomed').waitFor();
  assert.equal(await $('.fa-speak [lang=en]').first().textContent(), 'Pear');
  await $('.fa-flip').first().click();
  assert.equal(await $('.fa-speak [lang=fa]').innerText(), 'گلابی');
  await $('.fa-back').click();
  await $('.fa-words').click();
  await $('.fa-next').click();
  assert.equal(await $('.fa-speak [lang=en]').first().textContent(), 'Apple');
  await $('.fa-save').click();
  await $('.fa-save[aria-pressed=true]').waitFor();
  await $('.fa-back').click();
  await $('.fa-next').click();
  await $('.fa-photo img[alt="Tea party"]').waitFor();
  await $('header .home').click();
  await $('header .icon').click();
  await $('.words').click();
  await $('.fw-saved').click();
  await $('.fw-tile[data-word="photo-0-1"] .fw-card').click();
  assert.equal(await $('.fw-word [lang=en]').innerText(), 'Apple');
  await $('header .home').click();
  await $('header .icon').click();

  const inputs = $('input[accept="audio/*"]');
  assert.equal(await inputs.count(), 3);
  await inputs.first().setInputFiles({ name: 'not-audio.txt', mimeType: 'text/plain', buffer: Buffer.from('test') });
  await page.getByText('Couldn’t save.', { exact: false }).waitFor();
  for (const [i, name] of ['pear', 'apple', 'tea'].entries()) {
    await inputs.nth(i).setInputFiles({
      name: name + '.mp3', mimeType: 'audio/mpeg',
      buffer: readFileSync('assets/george/' + clips[name] + '.mp3'),
    });
    await page.waitForFunction((i) => !document.querySelectorAll('input[accept="audio/*"]')[i].files.length, i);
    await page.getByText(/^Saved\.?$/).waitFor();
  }
  assert.deepEqual(await mediaKeys(), ['book', 'book-fixture-second', 'book-fixture-song', 'book-fixture-voice']);
  await page.reload();
  await $('header .icon').click();
  await $('.note').click();
  await page.getByText(book.greeting[1], { exact: true }).waitFor();
  await page.getByText(book.notes[4][1]).waitFor();
  await page.getByText(book.closing[1], { exact: true }).waitFor();
  // Record actual playback, even if the player is created off the document.
  await page.evaluate(() => {
    window.recordingsPlayed = 0;
    const original = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      this.addEventListener('playing', () => {
        if (this.currentSrc.startsWith('blob:') && this.duration > 0) window.recordingsPlayed++;
      }, { once: true });
      return original.call(this);
    };
  });
  const play = async (label) => {
    const before = await page.evaluate(() => window.recordingsPlayed);
    await click(label);
    await page.waitForFunction(previous => window.recordingsPlayed > previous, before);
  };
  await play('First recording');
  await play('Second recording');
  await play('A family message');
  await $('header .home').click();
  await $('header .icon').click();
  page.once('dialog', (dialog) => dialog.dismiss());
  await click('Remove imported book');
  assert.equal((await mediaKeys()).length, 4);
  page.once('dialog', (dialog) => dialog.accept());
  await click('Remove imported book');
  await $('.hero').waitFor();
  assert.deepEqual(await mediaKeys(), []);
  assert.equal(await page.evaluate(() => Object.keys(localStorage).some((key) => key.includes('book-fixture'))), false);
  await page.reload();
  await $('.hero').waitFor();
  assert(!((await page.title()).includes(book.title[1])));
  await $('header .icon').click();
  await click('Import family edition');
  await $('input[type=file]').setInputFiles(source);
  await $('.hero').waitFor();
  assert.ok((await page.title()).includes(book.title[1]));
}

async function openReminders(page, base, { device, permission = 'granted', notification = false } = {}) {
  // Keep the real reminder UI and client, but replace both notification APIs
  // and the reminder worker. Keep their state across a cold notification tap.
  await page.clock.setFixedTime(new Date('2026-06-12T20:00:00Z'));
  const calls = [];
  const service = {};
  await page.exposeFunction('mockReminderService', (operation, body) => {
    calls.push(operation);
    if (operation === 'config') return { key: 'BA' + 'A'.repeat(85) };
    if (operation === 'save') service.schedule = body;
    if (operation === 'remove') service.schedule = null;
    if (operation === 'status') {
      if (service.failStatus) return null;
      const { schedule } = service;
      if (!schedule || schedule.device !== body.device) return { times: [] };
      return { times: schedule.times, current: schedule.endpoint === body.endpoint };
    }
    return { ok: true };
  });
  const writes = () => calls.filter(op => ['test', 'save', 'remove'].includes(op));
  await page.addInitScript(({ device, permission }) => {
    // Seed only the initial pairing. Reloads must observe opt-out and unsubscribe.
    if (device && location.hash.startsWith('#pair=')) {
      localStorage.setItem('daily-reminder-device-v1', device);
      sessionStorage.setItem('mock-push', '1');
    }
    Object.defineProperty(window, 'Notification', {
      value: { permission: sessionStorage.getItem('mock-push') ? 'granted' : permission },
    });
    const subscription = {
      endpoint: 'https://push.invalid/test',
      async unsubscribe() { sessionStorage.removeItem('mock-push'); return true; },
    };
    const pushManager = {
      getSubscription: async () => sessionStorage.getItem('mock-push') ? subscription : null,
      async subscribe() {
        Notification.permission = 'granted';
        sessionStorage.setItem('mock-push', '1');
        return subscription;
      },
    };
    Object.defineProperty(navigator, 'serviceWorker', {
      value: Object.assign(new EventTarget(), { register: async () => ({}), ready: Promise.resolve({ pushManager }) }),
    });
    const request = window.fetch;
    window.fetch = async (url, options) => {
      if (!String(url).startsWith('https://reminders.invalid/')) return request(url, options);
      const operation = new URL(url).pathname.slice(1);
      const result = await window.mockReminderService(operation, JSON.parse(options.body));
      return new Response(JSON.stringify(result), { status: result ? 200 : 503 });
    };
  }, { device, permission });
  await page.goto(base + (notification ? '?reminder=1' : '') + '#pair=' + readFileSync(keyPath, 'utf8').trim());
  const box = page.locator('#pillbox[open]');
  const homePhone = page.locator('.box-shortcuts .box-phone');
  const click = (name) => box.getByText(name, { exact: true }).click();
  return { calls, writes, service, box, homePhone, click };
}

async function testReminders(page, base) {
  const { calls, writes, service, box, homePhone, click } = await openReminders(page, base, { notification: true });
  const pending = () => box.getByText('Step 2 of 2 · Reminders are still off').waitFor();
  const notificationTap = () => page.evaluate(() => navigator.serviceWorker.dispatchEvent(
    new MessageEvent('message', { data: { type: 'open-reminder' } }),
  ));
  await box.getByText('Today’s pillbox').waitFor();
  assert.equal(page.url(), base);
  await box.locator('.box-photo').evaluate((image) => image.decode());
  await box.locator('.box-night').click();
  await click('Cancel');
  assert.equal(await box.getByText('No entry').count(), 2);
  await box.locator('.box-day').click();
  await click('Yes, I took them');
  await box.getByText('Marked as taken').waitFor();
  await page.reload();
  await page.locator('.pillbox-link').click();
  await box.locator('.box-day').getByText('Marked as taken').click();
  await click('Remove checkmark');
  assert.equal(await box.getByText('No entry').count(), 2);
  assert.deepEqual(calls, [], 'Opening the pillbox alone should not register a device');
  await box.locator('.box-phone').click();
  await box.getByText('Step 1 of 2 · Reminders are off').waitFor();
  await click('Send a test');
  await pending();
  await click('Back');
  await box.locator('.box-phone').getByText('Finish setup').click();
  await pending();
  await click('Back');
  await click('Close');
  await homePhone.getByText('Finish setup').click();
  await pending();
  await click('Back');
  await box.waitFor({ state: 'hidden' });

  // A warm tap, ordinary relaunch and cold tap must each resume confirmation
  // without sending a second test, saving, or logging a dose.
  await notificationTap();
  await pending();
  await page.reload();
  await pending();
  await page.goto(base + '?reminder=1');
  await pending();
  assert.equal(page.url(), base);
  assert.deepEqual(writes(), ['test']);
  await click('Turn on daily reminders');
  await box.getByText('Daily reminders are on.').waitFor();
  assert.deepEqual(writes(), ['test', 'save']);
  assert.deepEqual(Object.keys(service.schedule).sort(), ['device', 'endpoint', 'times']);
  assert.deepEqual(service.schedule.times, ['09:00', '19:00']);
  assert(calls.slice(calls.indexOf('save')).includes('status'), 'Verify the saved schedule');
  await click('Done');
  await homePhone.getByText('Reminders on').waitFor();
  await notificationTap();
  await box.getByText('Today’s pillbox').waitFor();
  assert.equal(await box.getByText('No entry').count(), 2);
  await click('Close');

  await homePhone.getByText('Reminders on').click();
  await click('Turn off reminders');
  await click('Cancel');
  await box.getByText('Daily reminders are on.').waitFor();
  assert.deepEqual(writes(), ['test', 'save']);
  await click('Turn off reminders');
  await click('Yes, turn off');
  await box.getByText('Step 1 of 2 · Reminders are off').waitFor();
  assert.deepEqual(writes(), ['test', 'save', 'remove']);
  assert.equal(await page.evaluate(() => sessionStorage.getItem('mock-push')), null);
  await click('Back');
  await homePhone.getByText('Reminders off').waitFor();

  // A save alone cannot put either the dialog or the home button in the on state.
  await page.locator('header .plain[lang=fa]').click();
  await homePhone.getByText('یادآوری خاموش است').click();
  await click('ارسال اعلان آزمایشی');
  await box.getByText('مرحلهٔ ۲ از ۲ · یادآوری هنوز خاموش است').waitFor();
  service.failStatus = true;
  await click('روشن کردن یادآوری روزانه');
  await box.getByRole('alert').waitFor();
  assert.equal(await box.getByText('یادآوری‌های روزانه روشن است.').count(), 0);
  assert.equal(await homePhone.getAttribute('data-state'), 'check');
  service.failStatus = false;
  await click('تلاش دوباره');
  await box.getByText('یادآوری‌های روزانه روشن است.').waitFor();
  assert.deepEqual(writes(), ['test', 'save', 'remove', 'test', 'save']);
  await click('تمام');
  await homePhone.getByText('یادآوری روشن است').waitFor();
  await page.locator('.pillbox-link').click();
  await box.getByText('جعبهٔ داروی امروز').waitFor();

  // A previous version could leave a subscribed phone with no daily schedule.
  // Invite the user once, without sending anything or treating silence as consent.
  const before = writes();
  const device = service.schedule.device;
  service.schedule = null;
  await page.reload();
  await box.getByText('ارسال اعلان آزمایشی').waitFor();
  await click('بازگشت');
  await box.waitFor({ state: 'hidden' });
  await page.reload();
  await homePhone.getByText('یادآوری خاموش است').waitFor();
  assert.equal(await homePhone.getAttribute('data-state'), 'off');
  assert.equal(await box.count(), 0);
  assert.equal(await page.evaluate(() => sessionStorage.getItem('mock-push')), '1');
  assert.equal(await page.evaluate(() => localStorage.getItem('daily-reminder-device-v1')), device);
  assert.deepEqual(writes(), before);
}

async function testAutomaticReminders(page, base) {
  const device = 'D'.repeat(43);
  const { calls, writes, service, box, homePhone, click } = await openReminders(page, base, { device });
  const on = async () => {
    await homePhone.getByText('Reminders on').waitFor();
    assert.equal(await homePhone.getAttribute('data-state'), 'on');
    assert.equal(await box.count(), 0, 'An existing subscription should not interrupt the reader');
  };
  await on();
  assert.deepEqual(calls.slice(0, 2).sort(), ['config', 'status']);
  assert.deepEqual(calls.slice(2), ['save', 'status']);
  assert.deepEqual(service.schedule, {
    device, endpoint: 'https://push.invalid/test', times: ['09:00', '19:00'],
  });
  await page.reload();
  await on();
  assert.deepEqual(writes(), ['save']);

  await homePhone.click();
  await click('Turn off reminders');
  await click('Yes, turn off');
  await homePhone.getByText('Reminders off').waitFor();
  assert.equal(await page.evaluate(() => sessionStorage.getItem('mock-push')), null);
  // A browser reporting the old endpoint again must not undo an explicit opt-out.
  await page.evaluate(() => sessionStorage.setItem('mock-push', '1'));
  await page.reload();
  await homePhone.getByText('Reminders off').waitFor();
  assert.equal(await homePhone.getAttribute('data-state'), 'off');
  assert.equal(await box.count(), 0);
  assert.deepEqual(writes(), ['save', 'remove']);
}

async function testNewPhone(page, base) {
  const { calls, writes, box, homePhone, click } = await openReminders(page, base, { permission: 'default' });
  await homePhone.getByText('Reminders off').click();
  await box.getByText('Turn on daily reminders').waitFor();
  assert.equal(await page.evaluate(() => Notification.permission), 'default');
  assert.deepEqual(writes(), []);
  await click('Turn on daily reminders');
  await box.getByText('Daily reminders are on.').waitFor();
  assert.deepEqual(writes(), ['save']);
  assert.deepEqual(calls.slice(-2), ['save', 'status']);
  await click('Done');
  await homePhone.getByText('Reminders on').waitFor();
  assert.equal(await homePhone.getAttribute('data-state'), 'on');
}

function buildEdition(book, input, output) {
  writeFileSync(input, '<script id="edition" type="application/json">' + JSON.stringify(book) + '</script>');
  run('deploy/build.mjs', input, keyPath, output);
}

process.env.MEMORY_HOST = '127.0.0.1';
try {
  const book = await fixture();
  buildEdition(book, source, release);
  run('deploy/check.mjs', release, keyPath, ...(engines.length === 1 ? ['--chromium-only'] : []));
  buildEdition({ ...book, reminders: { ...book.reminders, automatic: true } }, join(temp, 'automatic.html'), automatic);
  buildSite(site);
  for (const engine of engines) {
    // WebKit's private contexts reject Files in IndexedDB. Use a fresh,
    // temporary browser profile to test normal on-device recording storage.
    const browser = await engine.launchPersistentContext(join(temp, engine.name()), {
      executablePath: executable(engine), viewport: { width: 375, height: 640 }, reducedMotion: 'reduce',
    });
    try {
      for (const [root, test] of [
        [site, testImport], [release, testReminders],
        [automatic, testAutomaticReminders], [automatic, testNewPhone],
      ]) {
        const server = await serve(0, root);
        const page = await browser.newPage();
        const errors = [];
        page.setDefaultTimeout(6000);
        page.on('pageerror', (error) => errors.push(error.message));
        const base = 'http://127.0.0.1:' + server.address().port + '/';
        // Keep on-device blob: playback outside WebKit's network interceptor.
        await page.route(/^https?:\/\//, (route) => {
          const url = route.request().url();
          if (url === base + 'api/george') return route.fulfill({ status: 204 });
          if (url.startsWith(base)) return route.continue();
          errors.push('Unexpected external request');
          return route.abort();
        });
        try {
          await test(page, base, book);
          assert.deepEqual(errors, []);
          console.log(engine.name(), test.name, 'passed');
        } finally {
          await page.close();
          server.close();
          server.closeAllConnections();
        }
      }
    } finally {
      await browser.close();
    }
  }
} finally {
  rmSync(temp, { recursive: true, force: true });
}

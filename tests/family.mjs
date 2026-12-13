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
const site = join(temp, 'public');
const engines = process.env.WEBKIT === '1' ? [chromium, webkit] : [chromium];
const executable = (engine) => engine === webkit ? webkit.executablePath() : process.env.CHROMIUM_PATH;
const run = (...args) => execFileSync(process.execPath, args, { stdio: 'inherit', timeout: 120000 });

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
  await page.getByText(book.greeting[1], { exact: true }).waitFor();
  assert.deepEqual(await mediaKeys(), ['book']);
  await page.goto(base);
  await page.reload();
  await $('.hero').waitFor();
  assert.match(await page.title(), /Synthetic photo book/);
  assert.equal(await $('.pillbox-link').count(), 0, 'Only the gated edition installs reminders');

  await $('.album-button').click();
  await click('The story behind it');
  await click('The orchard in spring');
  await $('.photo-pin[data-detail="0"]').click();
  await $('.detail.close-up').waitFor();
  assert.equal(await $('.photo-line .answer [lang=en]').textContent(), 'Pear');
  await $('.photo-line .word-flip').first().click();
  assert.equal(await $('.photo-line .answer [lang=fa]:visible').innerText(), 'گلابی');
  await $('.play-actions .primary').click();
  await click('Photo words');
  await click('Next word');
  assert.equal(await $('.photo-line .answer [lang=en]').textContent(), 'Apple');
  await $('.save-word').click();
  await click('Back to album');
  await $('.play-actions .primary').click();
  await $('.snapshot img[alt="Tea party"]').waitFor();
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
    await $('[role=status]').getByText('Saved', { exact: true }).waitFor();
  }
  assert.deepEqual(await mediaKeys(), ['book', 'book-fixture-second', 'book-fixture-song', 'book-fixture-voice']);
  await page.reload();
  await $('.more').click();
  await $('[data-place="4"]').click();
  await page.getByText(book.notes[4][1]).waitFor();
  const play = async (label) => {
    await click(label);
    await page.waitForFunction(() => {
      const audio = document.querySelector('.flow audio');
      return audio?.src.startsWith('blob:') && audio.readyState >= 2 && audio.duration > 0;
    });
  };
  await play('First recording');
  await play('Second recording');
  await click('Rises');
  await $('.play-actions .primary').click();
  await $('.note-link').click();
  assert.equal(await $('.letter .prompt [lang=en]').innerText(), book.closing[1]);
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
  await page.getByText(book.greeting[1], { exact: true }).waitFor();
}

async function testReminders(page, base) {
  // Keep the real reminder UI and client, but replace both notification APIs
  // and all communication with the reminder worker with in-memory fakes.
  await page.clock.setFixedTime(new Date('2026-06-12T20:00:00Z'));
  await page.addInitScript(() => {
    Object.defineProperty(window, 'Notification', { value: { permission: 'granted' } });
    const endpoint = 'https://push.invalid/test';
    let subscription;
    const pushManager = {
      getSubscription: async () => subscription,
      subscribe: async () => (subscription = {
        endpoint, unsubscribe: async () => { subscription = null; return true; },
      }),
    };
    Object.defineProperty(navigator, 'serviceWorker', {
      value: Object.assign(new EventTarget(), { register: async () => ({}), ready: Promise.resolve({ pushManager }) }),
    });
    const request = window.fetch;
    let times = [];
    window.mockCalls = [];
    window.fetch = async (url, options) => {
      if (!String(url).startsWith('https://reminders.invalid/')) return request(url, options);
      const operation = new URL(url).pathname.slice(1);
      const body = JSON.parse(options.body);
      window.mockCalls.push({ operation, fields: Object.keys(body).sort() });
      if (operation === 'save') times = body.times;
      if (operation === 'remove') times = [];
      const result = operation === 'config' ? { key: 'BA' + 'A'.repeat(85) }
        : operation === 'status' ? { times } : { ok: true };
      return new Response(JSON.stringify(result), { headers: { 'Content-Type': 'application/json' } });
    };
  });
  await page.goto(base + '?reminder=1#pair=' + readFileSync(keyPath, 'utf8').trim());
  const box = page.locator('#pillbox[open]');
  const click = (name) => box.getByText(name, { exact: true }).click();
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
  await box.locator('.box-phone').click();
  await click('Send a test');
  await box.getByText('Did you see the test alert?').waitFor();
  assert.deepEqual(await page.evaluate(() => window.mockCalls.map((c) => c.operation)), ['status', 'config', 'test']);
  await click('Turn on daily reminders');
  await box.getByText('Daily reminders are on.').waitFor();
  await click('Turn off reminders');
  await box.getByText('Daily reminders are off.').waitFor();
  const calls = await page.evaluate(() => window.mockCalls);
  assert.deepEqual(calls.map((c) => c.operation), ['status', 'config', 'test', 'save', 'remove', 'status', 'config']);
  assert.deepEqual(calls[3].fields, ['device', 'endpoint', 'times']);
  await click('Back');
  await click('Close');
  await page.locator('header .plain[lang=fa]').click();
  await page.locator('.pillbox-link').click();
  await box.getByText('جعبهٔ داروی امروز').waitFor();
}

process.env.MEMORY_HOST = '127.0.0.1';
try {
  const book = await fixture();
  writeFileSync(source, '<script id="edition" type="application/json">' + JSON.stringify(book) + '</script>');
  run('deploy/build.mjs', source, keyPath, release);
  run('deploy/check.mjs', release, keyPath, ...(engines.length === 1 ? ['--chromium-only'] : []));
  buildSite(site);
  for (const engine of engines) {
    // WebKit's private contexts reject Files in IndexedDB. Use a fresh,
    // temporary browser profile to test normal on-device recording storage.
    const browser = await engine.launchPersistentContext(join(temp, engine.name()), {
      executablePath: executable(engine), viewport: { width: 375, height: 640 }, reducedMotion: 'reduce',
    });
    try {
      for (const [root, test] of [[site, testImport], [release, testReminders]]) {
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

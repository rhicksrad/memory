// Exercise the public release in a fresh browser with synthetic cards only.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, webkit } from 'playwright';
import { serve } from '../tools/serve.mjs';
import { buildSite } from '../tools/site.mjs';

const axe = createRequire(import.meta.url).resolve('axe-core/axe.min.js');
const temp = mkdtempSync(join(tmpdir(), 'memory-cards-'));
const site = join(temp, 'public');

async function cards(page, base) {
  const $ = (selector) => page.locator(selector);
  const nav = (href) => $('.topbar a[href="' + href + '"]').click();
  const click = (text) => page.getByText(text, { exact: true }).click();
  async function checkPage() {
    await page.evaluate(() => document.fonts.ready.then(() => true));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Horizontal overflow at ' + page.url());
    if (!await page.evaluate(() => !!window.axe)) await page.addScriptTag({ path: axe });
    const errors = await page.evaluate(async () => (await window.axe.run()).violations
      .filter((v) => ['critical', 'serious'].includes(v.impact))
      .map((v) => [v.id, v.nodes.map((n) => n.target)]));
    assert.deepEqual(errors, [], page.url());
  }

  // A retired bookmark must go straight to the library without setup.
  await page.goto(base + '?classic#/pairs');
  await page.getByRole('heading', { name: 'My cards' }).waitFor();
  assert.equal(new URL(page.url()).hash, '#/things');
  await checkPage();
  for (const [kind, a, b] of [
    ['person', 'Mina'], ['place', 'Keys', 'Front hall'], ['routine', 'Friday', 'Take a walk'],
    ['word', 'خانه', 'House'], ['fact', 'Shopping', 'Tea and bread'],
  ]) {
    await click('Add a card');
    await $('a[href="#/add/' + kind + '"]').click();
    await click('Save');
    await $('.feedback').waitFor();
    await $('#a').fill(a);
    if (kind === 'person') {
      await $('#photo').setInputFiles(join(site, 'assets/icons/apple-touch-icon.png'));
      await $('img.photo').waitFor();
      await $('#rel').selectOption('3');
      await checkPage();
    } else await $('#b').fill(b);
    await click('Save');
    await click('View my cards');
    await $('li.thing').getByText(b || a, { exact: true }).waitFor();
  }
  assert.equal(await $('li.thing').count(), 5);
  await checkPage();
  await $('li.thing a').first().click();
  await $('#a').fill('Maryam');
  await click('Save changes');
  await $('li.thing').getByText('Maryam').waitFor();
  await nav('#/settings');
  await click('Farsi first');
  await $('[id="textSize-1.4"]').click();
  await $('input[type=checkbox]').check();
  await $('html[dir=rtl][data-contrast=high]').waitFor();
  await checkPage();

  const download = page.waitForEvent('download');
  await click('ذخیرهٔ فایل پشتیبان');
  const backup = await (await download).path();
  const { items } = JSON.parse(readFileSync(backup, 'utf8'));
  assert.equal(items.length, 5);
  assert.equal(items[0].answer, 'Maryam');
  assert.match(items[0].photo, /^data:image\/jpeg/);
  await $('#restore').setInputFiles({
    name: 'invalid.json', mimeType: 'application/json', buffer: Buffer.from('{"items":[null]}'),
  });
  await $('.feedback').waitFor();
  await nav('#/things');
  await $('li.thing').getByText('Maryam').waitFor();
  await nav('#/settings');
  await click('حذف کارت‌ها و تنظیمات');
  await click('بله، حذف کن');
  await $('main a[href="#/add"]').waitFor();
  assert.equal(await $('li.thing').count(), 0);

  await nav('#/settings');
  await $('#restore').setInputFiles(backup);
  await $('main > .feedback').waitFor();
  await page.reload();
  await $('html[dir=rtl][data-contrast=high]').waitFor();
  await nav('#/things');
  await $('li.thing').getByText('Maryam').waitFor();
  assert.equal(await $('li.thing').count(), 5);
  assert.ok(await $('li.thing img').evaluate((img) => img.naturalWidth > 0));
  await checkPage();
  await $('li.thing button').first().click();
  await click('انصراف');
  assert.equal(await $('li.thing').count(), 5);
  await $('li.thing button').first().click();
  await click('بله، پاکش کن');
  assert.equal(await $('li.thing').count(), 4);

  await nav('#/settings');
  await $('a[href="about.html"]').click();
  await $('h1').waitFor();
  await checkPage();
  assert.ok(await $('main img').evaluate((img) => img.naturalWidth > 0));
  await page.goto(base + '#/things');
  await $('li.thing').first().waitFor();
  assert.equal(await $('li.thing').count(), 4);
  await nav('./');
  await $('[data-game]').first().waitFor();
  assert.equal(page.url(), base);
}

try {
  buildSite(site);
  for (const engine of process.env.WEBKIT === '1' ? [chromium, webkit] : [chromium]) {
    const browser = await engine.launch({ executablePath: engine === chromium ? process.env.CHROMIUM_PATH : undefined });
    const server = await serve(0, site);
    try {
      const base = 'http://127.0.0.1:' + server.address().port + '/';
      const page = await browser.newPage({ viewport: { width: 320, height: 650 } });
      page.setDefaultTimeout(6000);
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('response', (response) => {
        if (response.status() >= 400) errors.push(response.url());
      });
      await page.route(/^https?:\/\//, (route) => {
        if (route.request().url().startsWith(base)) return route.continue();
        errors.push('Unexpected external request');
        return route.abort();
      });
      await cards(page, base);
      assert.deepEqual(errors, []);
      console.log(engine.name(), 'card management, backups, settings and About passed');
    } finally {
      server.close();
      server.closeAllConnections();
      await browser.close();
    }
  }
} finally {
  rmSync(temp, { recursive: true, force: true });
}

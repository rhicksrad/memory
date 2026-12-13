// End-to-end walk-through plus an axe accessibility check on every main
// screen, at phone size. Fails on any page error or on serious/critical axe
// findings. Run with: npm run test:e2e
import { chromium } from 'playwright';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { serve } from '../tools/serve.mjs';
import { buildSite } from '../tools/site.mjs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkClassicRounds } from './classic-rounds.mjs';

const require = createRequire(import.meta.url);
const axeSource = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const shots = process.env.SHOTS; // optional folder for screenshots

const temp = fs.mkdtempSync(join(tmpdir(), 'classic-tour-'));
const site = join(temp, 'public');
buildSite(site);
const server = await serve(0, site);
const base = `http://localhost:${server.address().port}/?classic`;
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const page = await browser.newPage({ viewport: { width: 400, height: 860 } });
await page.addInitScript(() => { window.__kimFast = true; }); // short pause in Where did it go?
const errors = [];
const findings = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

let n = 0;
async function check(name) {
  await page.waitForTimeout(260);
  await page.evaluate(() => { for (const img of document.images) img.loading = 'eager'; });
  await page.waitForFunction(() => [...document.images].every((i) => i.complete), null, { timeout: 4000 }).catch(() => {});
  n += 1;
  if (await page.locator('.progress-text').count()) {
    assert(await page.locator('.topbar-title').isVisible(), `${name} has no game name`);
    assert(await page.locator('.topbar .btn').first().isVisible(), `${name} has no way back`);
  }
  const clipped = await page.evaluate(() => [...document.querySelectorAll('h1, h2, .bi > span, button, .btn, .art')]
    .filter(el => el.offsetWidth && !el.closest('.sr-only') && (el.getBoundingClientRect().right > innerWidth + 1
      || el.getBoundingClientRect().left < -1 || el.getBoundingClientRect().top + scrollY < -1))
    .map(el => el.textContent.slice(0, 30) || el.getAttribute('src')));
  if (clipped.length) errors.push(`${name}: clipped ${clipped.join(', ')}`);
  const broken = await page.evaluate(() => [...document.images].filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.getAttribute('src')));
  for (const src of broken) errors.push(`${name}: image failed to load: ${src}`);
  if (shots) await page.screenshot({ path: `${shots}/${String(n).padStart(2, "0")}-${name}.png`, fullPage: true });
  if (!await page.evaluate(() => !!window.axe)) await page.addScriptTag({ content: axeSource });
  const res = await page.evaluate(() => window.axe.run(document, { resultTypes: ['violations'] }));
  for (const v of res.violations) {
    if (v.impact === 'serious' || v.impact === 'critical') findings.push(`${name}: ${v.id} (${v.impact}) ${v.nodes.map((x) => x.target.join(' ')).slice(0, 3).join(', ')}`);
  }
}
// English can precede or follow a Farsi label.
const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const en = (name) => (name instanceof RegExp ? name : new RegExp(`(^|\\s)${esc(name)}(?=$|\\s[آ-ی])`));
const click = (name) => page.getByRole('button', { name: en(name) }).first().click();
const link = (name) => page.getByRole('link', { name: en(name) }).first().click();
const NEXT = /(^|\s)(Next|Finish)$/;

// Plays through card games (own practice and Two languages) until they end.
async function playCards(prefix) {
  const seen = new Set();
  const shot = async (name) => { if (!seen.has(name)) { seen.add(name); await check(`${prefix}-${name}`); } };
  for (let guard = 0; guard < 80; guard++) {
    const text = await page.locator('main').innerText();
    if (/Got it/.test(text)) { await shot('learn'); await click('Got it'); continue; }
    if (/Show me the answer/.test(text)) { await shot('recall'); await click('Give me a hint'); await click('Show me the answer'); continue; }
    if (/Did you remember it/.test(text)) { await shot('reveal'); await click(guard % 3 ? 'Yes, I remembered' : 'With the hint, or not quite'); continue; }
    const hint = page.getByRole('button', { name: /(Show hint|Show the choices)$/ });
    if (await hint.count()) { await shot('hidden-choices'); await hint.first().click(); continue; }
    const choice = page.locator('.tile-word:not([disabled]), .tile[data-word]:not([disabled]), .tile-meaning:not([disabled])');
    if (await choice.count()) { await shot((await page.locator('.tile-phrase').count()) ? 'ask-gap' : (await page.locator('.tile-meaning').count()) ? 'ask-meaning' : (await page.locator('.tile-word').count()) ? 'ask-english' : 'ask-picture'); await choice.nth(guard % 2).click(); await shot('answered'); }
    const nextBtn = page.getByRole('button', { name: NEXT });
    if (await nextBtn.count()) { await nextBtn.first().click(); continue; }
    break;
  }
}

try {
  await page.goto(base);
  if (await page.locator('html').getAttribute('lang') !== 'en') throw Error('Expected English first');
  await check('welcome');
  await click('Let’s begin');
  await check('language');
  await click('Farsi first');
  await check('language-farsi');
  await click('English first');
  await click('Next');
  await page.fill('#name', 'Maryam');
  await check('name');
  await click('Next');
  await page.getByText('Where I keep things').click();
  await page.getByText('My own word pairs').click();
  await check('goals');
  await click('Next');
  await page.getByText('To get better at English').click();
  await check('reason');
  await click('Next');
  await page.getByText('After breakfast').click();
  await check('time');
  await click('Next');
  await click('Bigger');
  await check('size');
  await click('This is good');
  await check('all-set');
  await link('Add my first one');
  await click('Save');
  assert.match(await page.locator('.feedback').innerText(), /enter their name/);
  await page.setInputFiles('input[type=file]', new URL('./fixtures/photo.png', import.meta.url).pathname);
  await page.waitForTimeout(300);
  await page.fill('#a', 'Sara');
  await page.selectOption('#rel', '5');
  await check('add-person');
  await click('Save');
  await check('saved');
  await link('Add something else');
  await check('add-chooser');
  await link('Where I keep something');
  await page.fill('#a', 'کلیدهایم');
  await page.fill('#b', 'توی کاسهٔ کنار در');
  await check('add-place');
  await click('Save and add another');
  await page.fill('#a', 'my glasses');
  await page.fill('#b', 'on the bedside table');
  await click('Save');
  await page.goto(base + '#/add/word');
  await page.fill('#a', 'نوه');
  await page.fill('#b', 'grandchild');
  await check('add-word');
  await click('Save');
  for (const [kind, q, a] of [['routine', 'Monday morning', 'Visit a friend'], ['fact', 'Where did we meet?', 'Shiraz']]) {
    await link('Add something else');
    await page.locator(`[href="#/add/${kind}"]`).click();
    await page.fill('#a', q);
    await page.fill('#b', a);
    await check('add-' + kind);
    await click('Save');
  }
  await link('Add something else');
  await click('Add Persian sayings');
  await page.goto(base + '#/');
  await check('home');

  // The day starts with choosing a game; each game comes back to the chooser.
  const game = async (id) => { await page.locator(`[data-game="${id}"]`).click(); };
  async function playWords(n, prefix) {
    for (let i = 0; i < n; i++) {
      const hint = page.getByRole('button', { name: /(Show hint|Show the choices)$/ });
      if (i === 0 && prefix !== 'easy') {
        await click('Show me');
        assert(await page.locator('.tile.is-right').isVisible());
        assert.equal(await hint.count(), 0);
      } else {
        while (await hint.count()) await hint.first().click();
        await page.locator('.tile:not([disabled])').nth(i % 2).click();
      }
      if (i === 0) await check(`${prefix}-words`);
      await page.getByRole('button', { name: /(Next word|Finish)$/ }).click();
    }
  }
  async function playPlaces(rounds, prefix) {
    for (let r = 0; r < rounds; r++) {
      await click('I’m ready');
      if (r === 0) await check(`${prefix}-places-wait`);
      for (;;) {
        await page.locator('.room .spot').first().waitFor();
        if (r === 0) await check(`${prefix}-places-ask`);
        if (prefix === 'hard') {
          await click('Show hint');
          await click('Show the places');
          await page.locator('.place-choices button').first().click();
        } else if (prefix === 'medium') await click('Show me');
        else await page.locator('.room .spot:enabled').first().click();
        const b = page.getByRole('button', { name: /(^|\s)(Next item|Next round|Finish)$/ });
        const label = await b.innerText();
        await b.click();
        if (!/Next item/.test(label)) break;
      }
    }
  }

  await link('Start: choose a game');
  await check('choose');
  await game('practice');
  await playCards('practice');
  await check('choose-after-one');
  await game('pairs');
  await playCards('pairs');
  await game('words');
  await playWords(6, 'easy');
  await game('places');
  await check('places-look');
  await playPlaces(2, 'easy');
  await game('speed');
  await page.locator('.word-flip').click();
  await check('quick-find-farsi');
  await page.locator('.word-flip').click();
  const find = await page.locator('[data-target]').getAttribute('data-target');
  await page.locator(`.tile:not([data-find="${find}"])`).first().click();
  await check('quick-find-try-again');
  await page.locator(`.tile[data-find="${find}"]`).click();
  await click('Games');
  await page.waitForTimeout(1000);
  assert(await page.locator('[data-game=speed]').isVisible(), 'Quick find restarted after leaving');
  await game('speed');
  await check('quick-find');
  for (let i = 0; i < 8; i++) {
    const target = await page.locator('.target [data-target]').getAttribute('data-target');
    await page.locator(`.tile[data-find="${target}"]`).click();
    await page.waitForTimeout(1000);
  }
  await check('choose-all-played');
  assert.equal(await page.locator('.choose-card.is-done').count(), 5);

  // Medium: choices hidden until "Show hint". Hard: a clue first.
  await click('Medium');
  await game('pairs');
  await playCards('medium-pairs');
  await game('words');
  await playWords(6, 'medium');
  await game('places');
  await playPlaces(2, 'medium');
  await click('Hard');
  await game('words');
  await playWords(6, 'hard');
  await game('places');
  await playPlaces(2, 'hard');
  await game('pairs');
  await playCards('hard-pairs');
  await click('Easy');
  await link('That’s enough for today');
  await check('session-done');
  await page.goto(base + '#/pairs');
  await playCards('pairs-again');
  await page.goto(base + '#/things');
  await check('things');
  await page.getByRole('link', { name: /Change$/ }).first().click();
  await page.fill('#q', 'Who is in the picture?');
  await page.fill('#d', 'lives in Shiraz');
  await check('edit');
  await click('Save changes');
  await page.getByText('Who is in the picture?', { exact: true }).waitFor();
  await page.goto(base + '#/done');
  await check('done');
  await page.goto(base + '#/settings');
  await check('settings');
  const download = async label => {
    const saved = page.waitForEvent('download');
    await click(label);
    return fs.readFileSync(await (await saved).path(), 'utf8');
  };
  const backup = await download('Save a backup file');
  assert.equal(JSON.parse(backup).profile.name, 'Maryam');
  const calendar = await download('Add a reminder to my calendar');
  assert.match(calendar, /RRULE:FREQ=DAILY/);
  assert.match(calendar, /DTSTART:\d{8}T090000/);
  await page.locator('#restore').setInputFiles({ name: 'wrong.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
  await page.getByText(/not a Keep in Mind backup/).waitFor();
  await page.locator('#name').fill('Changed');
  await page.locator('#name').blur();
  await page.locator('#restore').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(backup) });
  await page.waitForFunction(() => document.querySelector('#name')?.value === 'Maryam');
  await page.getByText('Your backup has been restored.', { exact: true }).first().waitFor();
  await click('Everyday words with pictures');
  await page.goto(base + '#/pairs');
  await playCards('pairs-basic');
  await page.goto(base + '#/settings');
  await page.getByText('English first', { exact: true }).click();
  await page.goto(base + '#/');
  await check('home-english-first');
  await page.goto(base + '#/settings');
  await page.getByText('Extra-high contrast').click();
  await page.goto(base + '#/');
  await check('home-high-contrast');
  await page.goto(base + '#/done');
  await check('done-high-contrast');
  await page.goto(base + '#/settings');
  await click('Biggest');
  await click('Farsi first');
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto(base + '#/session');
  await check('choose-farsi-large');
  await game('speed');
  await page.reload();
  await page.locator('.skip').focus();
  await page.keyboard.press('Enter');
  assert.equal(page.url(), base + '#/session/speed');
  await page.locator('[data-target]').waitFor();
  await check('quick-find-farsi-large');
  await page.goBack();
  await page.locator('[data-game=speed]').waitFor();
  await page.goto(base + '#/settings');
  await check('settings-farsi-large');
  await page.goto(base + '#/');
  await check('home-farsi-large');
  await page.goto(new URL('about.html',base).href);
  await check('about');
  await link('Open Classic games');
  await page.locator('.hero-cta').waitFor();
  assert.equal(await page.locator('html').getAttribute('lang'), 'fa');
  await checkClassicRounds(browser, base);
} catch (e) {
  errors.push(`Walk-through stopped: ${e.stack}`);
}

await browser.close();
server.close();
fs.rmSync(temp, { recursive: true, force: true });
console.log(`Checked ${n} screens.`);
if (findings.length) console.log('Accessibility findings:\n  ' + findings.join('\n  '));
if (errors.length) console.log('Errors:\n  ' + errors.join('\n  '));
process.exit(findings.length || errors.length ? 1 : 0);

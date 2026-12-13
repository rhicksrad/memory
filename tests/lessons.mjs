// Exercise the real rendered controls for every finite lesson rotation.
// Run related clicks inside the browser to keep the complete tour practical in CI.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { serve } from '../tools/serve.mjs';
import { sample } from '../js/chapters.js';
import { sets, vocabulary } from '../js/everyday.js';

const server = await serve(0);
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 375, height: 640 }, reducedMotion: 'reduce' });
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('response', (response) => {
    if (response.status() >= 400) errors.push(response.url());
  });
  await page.goto('http://localhost:' + server.address().port + '/');
  await page.locator('.word-link').waitFor();
  await page.locator('header .icon').click();
  await page.locator('[data-preference=sound]').click();
  await page.locator('.home').click();
  const words = [...sample.words, ...vocabulary];
  const counts = await page.evaluate(async ({ sets, words }) => {
    const counts = { words: 0, lessons: 0, steps: 0, pairs: 0 };
    let context = 'dictionary';
    const all = (s) => [...document.querySelectorAll(s)];
    const get = (s) => document.querySelector(s);
    const verify = (ok, message) => {
      if (!ok) throw Error(context + ' — ' + message + '\n' + document.body.innerText);
    };
    const click = (sel, index = 0) => {
      const el = all(sel)[index];
      verify(el && !el.disabled, 'Missing control ' + sel + ' ' + index);
      el.click();
    };
    const state = () => JSON.parse(localStorage.getItem('story-v1-garden'));
    const answer = (id) => {
      const [fa, en] = words[id];
      verify(get('.say-word [lang=en]')?.textContent === en, 'Expected ' + en);
      verify(get('.say-word [lang=fa]')?.textContent === fa, 'Expected ' + fa);
    };
    const read = (ids) => {
      click('.word-tile .card');
      for (const [i, id] of ids.entries()) {
        answer(id);
        for (const selector of ['.say-word', '.say-example']) {
          const en = get(selector + ' [lang=en]');
          const fa = get(selector + ' [lang=fa]');
          verify(!en.hidden && fa.hidden, 'Expected English');
          click(selector + ' + .word-flip');
          verify(en.hidden && !fa.hidden && fa.textContent, 'Expected a Farsi translation');
          click(selector + ' + .word-flip');
          verify(!en.hidden && fa.hidden, 'Expected English again');
        }
        verify(get('.word-position').textContent === 'Word ' + (i + 1) + ' of ' + ids.length, 'Position');
        counts.words++;
        if (i < ids.length - 1) click('.next-word');
      }
      click('.back-grid');
    };
    click('.word-link');
    read(Array.from({length: 16}, (_, i) => i));
    click('.home');
    for (let pass = 0; pass < 6; pass++) {
      for (const [n, set] of sets.entries()) {
        context = set.title[1] + ', visit ' + (pass + 1);
        click('.word-link');
        click('.primary');
        click('.topic', Math.floor(n / 6));
        click('.topic', n % 6);
        verify(get('h1 [lang=en]').textContent === set.title[1], 'Wrong page');
        if (!pass) read(set.ids);
        click('.primary');
        const length = pass % 2 ? 7 : 6;
        for (let i = 0; i < length; i++) {
          const trip = state().trip;
          verify(trip && trip.at === i && trip.tasks.length === length, 'Unexpected step ' + i);
          const { id, type, deck, set: current } = trip.tasks[i];
          verify(current === n, 'Unexpected lesson');
          verify(get('h1 .progress-label')?.textContent === 'Step ' + (i + 1) + ' of ' + length, 'Progress');
          if (type === 'match') {
            verify(new Set(deck).size === 6, 'Pair count');
            for (const card of new Set(deck)) {
              click('.pairs .card', deck.indexOf(card));
              click('.pairs .card', deck.lastIndexOf(card));
            }
            verify(all('.paired').length === 12, 'Unmatched cards');
            counts.pairs++;
          } else {
            if (type === 'word') {
              click('.primary');
            } else {
              if (type === 'tray') click('.primary');
              const order = state().trip.tasks[i].order;
              verify(order.length === 4 && new Set(order).size === 4, 'Choice count');
              const index = order.indexOf(id);
              verify(index >= 0, 'No correct option');
              const card = all('main .card')[index];
              const label = card.querySelector('.tile').getAttribute('aria-label') ??
                card.querySelector('[lang=en]:not(.tile)')?.textContent;
              verify(label === words[id][1], 'Wrong choice label ' + label);
              click('main .card', index);
              verify(get('.prompt [lang=en]')?.textContent === 'That’s the one!', 'Feedback');
            }
            answer(id);
          }
          click('.primary');
          counts.steps++;
        }
        verify(get('h1 [lang=en]')?.textContent === 'Game complete', 'Missing ending');
        verify(state().visits['set' + n] === pass + 1 && state().round === 0, 'Wrong saved position');
        click('.primary');
        counts.lessons++;
        if (n % 6 === 5) await new Promise((resolve) => setTimeout(resolve, 0));
      }
    }
    return counts;
  }, { sets, words });
  assert.deepEqual(counts, { words: 304, lessons: 288, steps: 1872, pairs: 144 });
  assert.deepEqual(errors, []);
  console.log('Lesson tour passed', counts);
} finally {
  await browser.close();
  server.close();
}

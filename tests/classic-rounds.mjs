// Exhaust the finite decks separately from the pointer + accessibility tour.
// This isolated page runs actual game buttons, with timers advanced locally.
export async function checkClassicRounds(browser, base) {
  const page = await browser.newPage({ viewport: { width: 360, height: 760 }, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  // Start online in the storybook and make a first-ever classic visit offline.
  await page.goto(new URL('./', base).href);
  await page.evaluate(async () => {
    await navigator.serviceWorker.register('sw.js', { type: 'module' });
    await Promise.race([
      navigator.serviceWorker.ready,
      new Promise((_, reject) => setTimeout(() => reject(Error('Offline install timed out')), 30000)),
    ]);
  });
  await page.context().setOffline(true);
  await page.goto(base);
  await page.locator('#main').waitFor();
  const report = await page.evaluate(async () => {
    const { classicArtFiles } = await import('./js/classic-art.js');
    for (const path of classicArtFiles) {
      const image = new Image();
      image.src = path;
      await image.decode().catch(() => { throw Error('Missing offline artwork ' + path); });
    }
    const store = await import('./js/store.js');
    const { applySettings } = await import('./js/ui.js');
    const { currentDeck, runPairs } = await import('./js/screens/pairs.js');
    const { runPractice } = await import('./js/screens/practice.js');
    const { runWords, WORD_LEVELS } = await import('./js/screens/words.js');
    const { runSpeed, SPEED_LEVELS } = await import('./js/screens/speed.js');
    const { runPlaces, PLACE_LEVELS } = await import('./js/screens/places.js');
    const { ROOMS, SAYINGS, WORD_GROUPS, FINDS } = await import('./js/content.js');
    const { newSchedule } = await import('./js/scheduler.js');
    const el = selector => document.querySelector(selector);
    const all = selector => [...document.querySelectorAll(selector)];
    function check(condition, message) {
      if (!condition) throw Error(message + '\n' + el('main').innerText.slice(0, 500));
    }
    function press(button) {
      check(button && !button.disabled && !button.closest('[hidden]'), 'Missing or disabled button');
      button.click();
    }
    function reveal(difficulty) {
      if (difficulty !== 'easy') press(el('.hint-btn'));
      if (difficulty === 'hard') press(el('.hint-btn'));
      check(!el('.hint-btn') && !el('.clue'), 'Hint was left behind');
    }
    const categories = Object.values(WORD_GROUPS).flatMap(group => Object.entries(group));
    const words = categories.flatMap(([, entries]) => entries.map(([word]) => word));
    const sounds = { sound: false, readAloud: false };
    // Fixed shuffle sequence so a coverage gap is reproducible.
    let seed = 47;
    Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    const totals = { pictures: classicArtFiles.length, cards: 0, sayings: 0, rooms: 0, sorts: 0, finds: 0 };
    window.__kimFast = true;
    // Advance only the room countdown and the next-image delay.
    const timeout = window.setTimeout.bind(window);
    const interval = window.setInterval.bind(window);
    let tick;
    window.setInterval = (fn, ms) => ms === 1000 ? (tick = fn, 0) : interval(fn, ms);
    window.setTimeout = (fn, ms) => ms === 900 ? (tick = fn, 0) : timeout(fn, ms);
    for (const lang of ['en', 'fa']) {
      store.update(s => Object.assign(s.settings, sounds, { lang }));
      applySettings();
      store.update(s => { s.items = []; });
      runPractice();
      check(el('h1').textContent.includes('Nothing to practice yet') && el('[href="#/add"]'), 'Empty practice needs an add link');
      for (const english of ['basic', 'advanced']) {
        const deck = currentDeck({ english });
        for (const [index, v] of deck.entries()) {
          const difficulty = ['easy', 'medium', 'hard'][index % 3];
          store.update(s => {
            Object.assign(s.settings, { english, difficulty });
            s.vocab.level = index % 4;
            s.vocab.cards = Object.fromEntries(deck.filter(x => x !== v)
              .map(x => [x.id, { ...newSchedule(0), reviews: 1, due: Date.now() + 86400000 }]));
          });
          let done = false;
          runPairs({ maxItems: 1, onFinish: () => { done = true; } });
          check(el('.word-switch .t-en').textContent === v.en, 'Wrong learning card for ' + v.id);
          press(el('.word-flip'));
          check(!el(`.word-switch > [lang="${lang === 'en' ? 'fa' : 'en'}"]`).hidden, 'Translation did not flip');
          press(el('.btn-primary'));
          for (const step of [0, 1]) {
            reveal(difficulty);
            const answers = all('.tile').filter(b => v.ex ? b.textContent === (step ? v.fa : v.ans)
              : step ? b.dataset.word === v.id : b.textContent === v.en);
            check(answers.length === 1, 'Ambiguous answer for ' + v.id);
            press(answers[0]);
            check(answers[0].classList.contains('is-right'), 'Correct answer rejected for ' + v.id);
            press(el('.btn-primary'));
          }
          check(done && store.get().vocab.cards[v.id].reviews === 1, 'Incomplete review for ' + v.id);
          totals.cards++;
        }
        runPairs();
        check(el('h1').textContent.includes('All caught up'), 'Completed deck still has cards');
      }
      for (const [start, answer, detail] of SAYINGS) {
        store.update(s => { s.items = []; });
        store.addItem({ kind: 'fact', prompt: 'Finish the saying', answer, detail, deck: 'sayings-fa', extra: { promptFa: start } });
        let done = false;
        runPractice({ onFinish: () => { done = true; } });
        check(el('.prompt').textContent.includes(start), 'Missing beginning of saying');
        press(el('.btn-primary'));
        for (let i = 0; i < 3; i++) {
          press(el('.stack button:not(.btn-primary)'));
          press(el('.btn-primary'));
          check(el('.answer').textContent.includes(answer), 'Wrong end of saying');
          press(el('.stack button:not(.btn-primary)'));
          check(el('.answer').textContent.includes(i < 2 ? 'in a moment' : 'another day'), 'Misleading replay cue');
          press(el('.btn-primary'));
        }
        check(done, 'Practice did not stop after two retries');
        totals.sayings++;
      }
      runPractice();
      check(el('h1').textContent.includes('All caught up'), 'Practice did not release the finished card');
      const unsorted = new Set(words);
      const unmatched = new Set(FINDS.map(f => f.id));
      for (const difficulty of ['easy', 'medium', 'hard']) {
        store.update(s => { s.settings.difficulty = difficulty; });
        // Every level in each mode, plus enough rounds to see every prompt.
        for (let game = 0; game < WORD_LEVELS.length || (difficulty === 'hard' && unsorted.size); game++) {
          check(game < 800, 'Missing word sort coverage');
          const level = game % WORD_LEVELS.length;
          store.update(s => { s.words.level = level; });
          let done = false;
          runWords({ rounds: 6, onFinish: () => { done = true; } });
          for (let i = 0; i < 6; i++) {
            reveal(difficulty);
            const word = el('.w-en').textContent.toLowerCase();
            unsorted.delete(word);
            const [name] = categories.find(([, words]) => words.some(([en]) => en === word));
            const tiles = all('.tile');
            check(tiles.length === WORD_LEVELS[level].cats, 'Wrong number of categories');
            press(tiles.find(b => b.querySelector('.t-en').textContent === name));
            check(el('.feedback.good'), 'Wrong category for ' + word);
            press(el('.btn-primary'));
            totals.sorts++;
          }
          check(done, 'Word sort did not finish');
        }
        for (let game = 0; game < SPEED_LEVELS.length || (difficulty === 'hard' && unmatched.size); game++) {
          check(game < 200, 'Missing Quick find coverage');
          const level = game % SPEED_LEVELS.length;
          store.update(s => { s.speed.level = level; });
          let done = false;
          runSpeed({ rounds: 1, onFinish: () => { done = true; } });
          const target = el('[data-target]').dataset.target;
          unmatched.delete(target);
          check(all('[data-find]').length === SPEED_LEVELS[level], 'Wrong number of pictures');
          press(el(`[data-find="${target}"]`));
          tick();
          check(done, 'Quick find did not finish');
          totals.finds++;
        }
        for (const [level, cfg] of PLACE_LEVELS.entries()) {
          for (const [roomIndex, room] of ROOMS.entries()) {
            store.update(s => { s.places = { level, history: [] }; });
            let done = false;
            const random = Math.random;
            Math.random = () => (roomIndex + 0.5) / ROOMS.length;
            runPlaces({ rounds: 1, onFinish: r => { done = r.allFound === 1; } });
            Math.random = random;
            check(el('.room > img').src.endsWith(room.id + '.webp'), 'Wrong room');
            const positions = new Map(all('.spot').map(spot => [
              spot.querySelector('.token img').src, spot.querySelector('.spot-label .t-en').textContent,
            ]));
            check(positions.size === cfg.objects, 'Missing object');
            press(el('.btn-primary'));
            tick();
            for (let i = 0; i < cfg.objects; i++) {
              const where = positions.get(el('.target .token img').src);
              if (difficulty !== 'easy') press(el('.stack button:not([hidden])'));
              if (difficulty === 'hard') press(el('.stack button:not([hidden])'));
              check(!el('.room.spots-hidden'), 'Room still hidden after hint');
              press(all('.spot').find(spot => spot.querySelector('.spot-label .t-en').textContent === where));
              check(el('.feedback.good') && !el('.place-choices'), 'Wrong room feedback');
              press(el('.btn-primary'));
            }
            check(done, 'Could not complete ' + room.id);
            totals.rooms++;
          }
        }
      }
      // Timings are optional but must also be visible from the game picker.
      store.update(s => { s.settings.showTimes = true; });
      let returned = false;
      runSpeed({ rounds: 1, onFinish: () => { returned = true; } });
      press(el(`[data-find="${el('[data-target]').dataset.target}"]`));
      tick();
      check(el('main').textContent.includes('quickest find this game') && !returned, 'Quickest time missing');
      press(el('.btn-primary'));
      check(returned, 'Quick find result did not return to games');
      store.update(s => { s.settings.showTimes = false; });
    }
    return totals;
  });
  await page.close();
  if (errors.length) throw Error(errors.join('\n'));
  console.log('Classic rounds checked', report);
}

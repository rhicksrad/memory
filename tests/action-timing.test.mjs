import assert from 'node:assert/strict';
import { test } from 'node:test';
import { actionClock, bounceLevel, bounceStep, launchBall } from '../js/leisure.js';
import { fairRound } from '../js/fair.js';

test('Modal dialogs and hidden tabs stop frame requests and never advance the clock on return', t => {
  const frames = new Map();
  let seq = 0, watch, dialog = false;
  const page = Object.assign(new EventTarget(), {
    body: {}, hidden: false,
    querySelector: selector => selector === 'dialog[open]' && dialog,
  });
  const globals = {
    document: page,
    requestAnimationFrame(fn) { frames.set(++seq, fn); return seq; },
    cancelAnimationFrame(id) { frames.delete(id); },
    MutationObserver: class {
      constructor(fn) { this.fn = fn; }
      observe() { watch = this.fn; }
      disconnect() { watch = null; }
    },
  };
  for (const [key, value] of Object.entries(globals)) {
    const original = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => {
      if (original) Object.defineProperty(globalThis, key, original);
      else delete globalThis[key];
    });
  }
  function frame(time) {
    assert.equal(frames.size, 1);
    const [id, fn] = frames.entries().next().value;
    frames.delete(id);
    fn(time);
  }
  const elapsed = [];
  const clock = actionClock(dt => elapsed.push(dt));
  clock.start();
  clock.start();
  frame(0);
  frame(20);
  dialog = true;
  frame(40);
  assert.equal(frames.size, 0);
  assert.deepEqual(elapsed, [0, .02]);
  dialog = false;
  watch();
  frame(45000);
  frame(45040);
  page.hidden = true;
  page.dispatchEvent(new Event('visibilitychange'));
  assert.equal(frames.size, 0);
  page.hidden = false;
  page.dispatchEvent(new Event('visibilitychange'));
  frame(90000);
  assert.deepEqual(elapsed, [0, .02, 0, .04, 0]);
  dialog = true;
  frame(90020);
  clock.stop();
  assert.equal(watch, null);
  page.dispatchEvent(new Event('visibilitychange'));
  assert.equal(frames.size, 0);
});

test('Corner deflections hit the same bricks at preview and display frame rates', () => {
  function path(level, angle, hz) {
    const tiles = bounceLevel(level, () => .5);
    const ball = launchBall(angle), hits = [];
    for (let frame = 0; frame < 30 * hz; frame++) {
      const result = bounceStep(ball, tiles, 1/hz);
      hits.push(...result.hits);
      if (result.returned || !tiles.length) return hits;
    }
    assert.fail('The ball should return or clear the board');
  }
  for (const [level, angle] of [[2,-8], [8,-68], [12,-59], [26,-65], [26,65]]) {
    const expected = path(level, angle, 55);
    assert.ok(expected.length);
    for (const hz of [20,30,60,120,144]) assert.deepEqual(path(level,angle,hz), expected);
  }
});

test('Flutter covers the same distance and Chimes keeps its beat across refresh rates', () => {
  for (const hz of [20,30,60,120,144]) {
    const bird = fairRound('flutter', 1, () => .5), s = bird.initial;
    bird.press(s,'go');
    for (let i=0; i<hz; i++) bird.tick(s, 1/hz);
    assert.ok(Math.abs(s.y - (150 - 109 + 169/2)) < 1e-6);
    const bells = fairRound('chimes', 26, () => .5), song = bells.initial;
    bells.press(song, 'play');
    let n = 0;
    while (song.running && n++ < hz*10) bells.tick(song, 1/hz);
    assert.equal(song.running, false);
    assert.ok(Math.abs(n/hz - .685 * bells.goal) <= 1/hz + 1e-6);
  }
});

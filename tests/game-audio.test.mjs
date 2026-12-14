import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGameAudio, effectLevel } from '../js/game-audio.js';
import { games } from '../js/game-list.js';

const silent = ['open', 'turn', 'tap', 'star', 'good', 'hint', 'undo', 'launch', 'wall', 'brick',
  'pour', 'note', 'note6', 'note01', 'unknown', '', null, undefined];

test('Only six musical clues or one quiet finish are permitted in each game', () => {
  for (const { id } of games) {
    const musical = id === 'chimes' || id === 'echo';
    for (const cue of silent) assert.equal(effectLevel(id, cue), 0, id + ' ' + cue);
    for (let n = 0; n < 6; n++) assert.equal(effectLevel(id, 'note' + n), musical ? .6 : 0);
    assert.equal(effectLevel(id, 'win'), musical ? 0 : .2);
  }
});

// Observe the scheduled sound without depending on a speaker or wall time.
function instrument(t) {
  const stats = { contexts: 0, nodes: 0, reads: 0, time: 0, waves: [] };
  const param = () => ({
    setValueAtTime(value) { this.value = value; },
    linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {},
  });
  function node() {
    stats.nodes++;
    return { connect() {}, disconnect() {} };
  }
  const original = globalThis.AudioContext;
  t.after(() => {
    if (original) globalThis.AudioContext = original;
    else delete globalThis.AudioContext;
  });
  globalThis.AudioContext = class {
    state = 'running';
    sampleRate = 8000;
    constructor() { stats.contexts++; }
    get currentTime() { stats.reads++; return stats.time; }
    createBuffer(n, length) { return { getChannelData: () => new Float32Array(length) }; }
    createGain() { return { ...node(), gain: param() }; }
    createConvolver() { return node(); }
    createBiquadFilter() { return { ...node(), frequency: param(), Q: param() }; }
    createOscillator() {
      return { ...node(), frequency: param(),
        start(time) { this.at = time; stats.waves.push(this); },
        stop(time) { this.end = time; } };
    }
  };
  return { ...createGameAudio(), stats };
}

test('Routine play allocates no nodes and never reads the audio clock, even after unlock', t => {
  const { play, unlock, stop, stats } = instrument(t);
  play('cats', 'win');
  assert.equal(stats.contexts, 0);
  unlock();
  assert.equal(stats.contexts, 1);
  for (const { id } of games) for (const cue of silent) play(id, cue);
  stop();
  assert.equal(stats.nodes, 0);
  assert.equal(stats.reads, 0);
});

test('The two-note finish plays once until the next round, even after all tails end', t => {
  const { play, unlock, stop, stats } = instrument(t);
  unlock();
  play('royal', 'win');
  const waves = stats.waves;
  assert.equal(waves.length, 6);
  assert.equal(new Set(waves.map(w => w.at)).size, 2);
  assert.ok(Math.abs(waves[3].at - waves[0].at - .14) < 1e-6);
  assert.ok(waves[3].frequency.value > waves[0].frequency.value);
  for (const wave of waves) wave.onended();
  stats.time = 20;
  play('royal', 'win');
  assert.equal(waves.length, 6);
  stop();
  play('royal', 'win');
  assert.equal(waves.length, 12);
  stop();
  assert.ok(waves.slice(6).every(w => w.end <= stats.time + .02));
});

test('Each musical game keeps all six pitches, repeats and the last note at victory', t => {
  const { play, unlock, stop, stats } = instrument(t);
  unlock();
  for (const id of ['chimes', 'echo']) {
    const tones = [];
    for (const n of [0, 1, 2, 3, 4, 5, 5]) {
      const before = stats.waves.length;
      play(id, 'note' + n);
      assert.equal(stats.waves.length, before + 6);
      tones.push(stats.waves[before].frequency.value);
      stats.time += .1;
    }
    assert.equal(new Set(tones).size, 6);
    assert.equal(tones[5], tones[6]);
    const ends = stats.waves.map(w => w.end);
    play(id, 'win');
    assert.deepEqual(stats.waves.map(w => w.end), ends);
    stop();
  }
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import clips from '../js/george-index.js';
import { speak, stopSpeech, useEditionVoices } from '../js/narration.js';

test('every built-in George line has a corresponding clip', () => {
  execFileSync(process.execPath, ['tools/george.mjs', '--check']);
});

test('George plays without device speech and cancels earlier clips', async () => {
  const players = [];
  globalThis.window = {};
  globalThis.Audio = class {
    constructor(src) { this.src = src; players.push(this); }
    play() { return Promise.resolve(); }
    pause() { this.paused = true; }
  };
  try {
    speak(' Pear ', 0.64);
    assert.equal(players[0].src, 'assets/george/' + clips.pear + '.mp3');
    assert.ok(players[0].playbackRate < 1);
    speak('A ripe pear');
    assert.ok(players[0].paused);
    assert.equal(players[1].src, 'assets/george/' + clips['a ripe pear'] + '.mp3');
    const lines = Object.keys(clips).filter(k => k.startsWith('the keys are ')).slice(0,2);
    assert.equal(lines.length, 2);
    speak(lines.join(' '));
    players[2].onended();
    assert.equal(players[3].src, 'assets/george/' + clips[lines[1]] + '.mp3');
    useEditionVoices({george:{'family test':'YWJj'}});
    speak('Family test');
    assert.match(players[4].src, /^blob:/);
    stopSpeech();
    assert.ok(players[4].paused);
  } finally {
    useEditionVoices({});
    delete globalThis.window;
    delete globalThis.Audio;
  }
});

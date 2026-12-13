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

test('published recordings round-trip byte for byte with fewer than 60 downloads', async t => {
  const {packVoices} = await import('../tools/site.mjs');
  const {audioFile, extractAudio} = await import('../js/voice-files.js');
  const {mkdtempSync, rmSync, readFileSync} = await import('node:fs');
  const {tmpdir} = await import('node:os');
  const {join} = await import('node:path');
  const dir = mkdtempSync(join(tmpdir(),'memory-audio-'));
  t.after(() => rmSync(dir, {recursive:true,force:true}));
  const index = packVoices(dir);
  const groups = new Map();
  for (const [text,id] of Object.entries(clips)) {
    const entry = index[text];
    const path = audioFile(entry);
    if (!groups.has(path)) groups.set(path, Uint8Array.from(readFileSync(join(dir,path))).buffer);
    const blob = extractAudio(groups.get(path), entry);
    assert.deepEqual(Buffer.from(await blob.arrayBuffer()), readFileSync(audioFile(id)), text);
  }
  assert(groups.size < 60);
  assert.throws(() => extractAudio(new ArrayBuffer(1), index.pear), /Incomplete/);
});

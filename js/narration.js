import { audioFile, extractAudio } from './voice-files.js';
import clips from './george-index.js';

let generation = 0;
let current;
let privateClips = {};
let missing;

export function useEditionVoices(book, onUnavailable) {
  missing = onUnavailable;
  stopSpeech();
  privateClips = book.george || {};
}

export function stopSpeech() {
  generation++;
  current?.();
  current = null;
  window.speechSynthesis?.cancel();
}

function device(lang, text, rate, next) {
  const synth = window.speechSynthesis;
  if (!synth) return next();
  const voices = synth.getVoices().filter(v => v.lang.toLowerCase().startsWith(lang));
  if (lang === 'fa' && !voices.length) return next();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang === 'fa' ? 'fa-IR' : 'en-GB';
  const voice = voices.find(v => v.localService && v.lang === u.lang) ||
    voices.find(v => v.localService) || voices[0];
  if (voice) u.voice = voice;
  u.rate = rate;
  u.onend = u.onerror = next;
  synth.speak(u);
}

function play(src, rate, next, fallback) {
  const player = new Audio(src);
  player.playbackRate = rate / 0.9;
  let done = false;
  function finish(action) {
    if (done) return;
    done = true;
    current = null;
    player.onended = player.onerror = null;
    player.pause();
    if (src.startsWith('blob:')) URL.revokeObjectURL(src);
    action?.();
  }
  current = () => finish();
  player.onended = () => finish(next);
  player.onerror = () => finish(fallback);
  player.play().catch(() => finish(fallback));
}

function key(text) {
  const exact = text.trim().toLowerCase();
  if (exact.endsWith('.') && !Object.hasOwn(clips, exact) && Object.hasOwn(clips, exact.slice(0, -1)))
    return exact.slice(0, -1);
  return exact;
}
function source(text) {
  const k = key(text);
  if (Object.hasOwn(clips, k)) return audioFile(clips[k]);
  if (Object.hasOwn(privateClips, k) && typeof privateClips[k] === 'string') {
    const bytes = Uint8Array.from(atob(privateClips[k]), c => c.charCodeAt(0));
    return URL.createObjectURL(new Blob([bytes], {type:'audio/mpeg'}));
  }
}

export function narrate(parts) {
  stopSpeech();
  const id = generation;
  const queue = parts.slice();
  function next() {
    if (id !== generation || !queue.length) return;
    const [lang, text, rate] = queue.shift();
    if (!text?.trim()) return next();
    if (lang !== 'en') return device(lang, text, rate, next);
    const fallback = () => {
      if (id !== generation) return;
      if (missing) {
        missing();
        return next();
      }
      device(lang, text, rate, next);
    };
    let src;
    try { src = source(text); } catch { return fallback(); }
    if (src) {
      // Read each short MP3 in full so a media range request can never
      // bypass the offline copy. Standalone books still use file URLs.
      if (src.startsWith('blob:') || !window.location?.protocol.startsWith('http'))
        return play(src, rate, next, fallback);
      const controller = new AbortController();
      current = () => controller.abort();
      fetch(src, {signal: controller.signal}).then(async response => {
        if (!response.ok) throw Error('Clip unavailable');
        const bytes = await response.arrayBuffer();
        if (id !== generation) return;
        const blob = extractAudio(bytes, clips[key(text)]);
        play(URL.createObjectURL(blob), rate, next, fallback);
      }).catch(fallback);
      return;
    }
    // The classic room game joins up to four independently recorded lines.
    const sentences = text.trim().split(/(?<=[.!?])\s+/);
    if (sentences.length > 1 && sentences.every(s => Object.hasOwn(clips, key(s)))) {
      queue.unshift(...sentences.map(s => [lang, s, rate]));
      return next();
    }
    // Never send custom text to a hosted site. Only the local dev server
    // offers a same-origin bridge to the laptop's George generator.
    if (!['localhost','127.0.0.1'].includes(location.hostname)) return fallback();
    const controller = new AbortController();
    current = () => controller.abort();
    fetch('./api/george', {
      method: 'POST', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({text}), signal: controller.signal,
    }).then(response => {
      if (!response.ok || response.status === 204) throw Error('George unavailable');
      return response.blob();
    }).then(blob => {
      if (id === generation) play(URL.createObjectURL(blob), rate, next, fallback);
    }).catch(fallback);
  }
  next();
}

export function speak(text, rate = 0.84) {
  narrate([['en', text, rate]]);
}

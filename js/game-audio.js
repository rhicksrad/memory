// Only musical clues and the end of a round need sound. Reject every other
// cue before reading the audio clock or allocating any audio nodes.
const pitches = [60, 62, 64, 67, 69, 72].map(midi => 440 * 2 ** ((midi - 69) / 12));
export function effectLevel(id, cue) {
  if (id === 'chimes' || id === 'echo') return typeof cue === 'string' && /^note[0-5]$/.test(cue) ? .6 : 0;
  return cue === 'win' ? .2 : 0;
}

// Short, quiet stereo reflections with the same energy at every sample rate.
function room(ctx) {
  const rate = ctx.sampleRate;
  const buffer = ctx.createBuffer(2, Math.ceil(rate * .21), rate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    let energy = 0;
    for (let i = Math.ceil(rate * .012); i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-26 * i / rate);
      energy += data[i] ** 2;
    }
    const scale = .115 / Math.sqrt(energy || 1);
    for (let i = 0; i < data.length; i++) data[i] *= scale;
  }
  return buffer;
}

function output(ctx, impulse) {
  const input = ctx.createGain(), mix = ctx.createGain();
  const reflections = ctx.createConvolver();
  reflections.normalize = false;
  reflections.buffer = impulse;
  input.connect(mix);
  input.connect(reflections);
  reflections.connect(mix);
  const lowpass = ctx.createBiquadFilter();
  lowpass.frequency.value = 5300;
  lowpass.Q.value = -.5;
  mix.connect(lowpass);
  lowpass.connect(ctx.destination);
  return { input, mix };
}

function phrase(ctx, bus, cue, start, done) {
  const sources = new Set();
  function tone(at, pitch, length, volume, attack = .002, endPitch = pitch) {
    const wave = ctx.createOscillator(), amp = ctx.createGain();
    const t = start + at, end = t + length;
    wave.frequency.setValueAtTime(pitch, t);
    if (pitch !== endPitch) wave.frequency.exponentialRampToValueAtTime(endPitch, t + length * .42);
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(volume, t + attack);
    amp.gain.exponentialRampToValueAtTime(.0001, end - .003);
    amp.gain.linearRampToValueAtTime(0, end);
    wave.connect(amp);
    amp.connect(bus);
    sources.add(wave);
    wave.onended = () => {
      sources.delete(wave);
      if (!sources.size) {
        bus.disconnect();
        done();
      }
    };
    wave.start(t);
    wave.stop(end);
  }

  function pluck(at, pitch, length, volume) {
    tone(at, pitch, length, volume, .006);
    tone(at, pitch * 2.003, length * .58, volume * .31, .004, pitch * 2);
    tone(at, pitch * 3, length * .26, volume * .12);
  }

  if (cue === 'win') {
    pluck(0, pitches[0], .36, .13);
    pluck(.14, pitches[3], .48, .112);
  } else {
    // The same glass partials and low pluck for each occurrence of a clue.
    const f = pitches[Number(cue.at(-1))];
    tone(0, f, .41, .185, .004);
    tone(0, f * 2.66, .17, .185 * .21);
    tone(0, f * 4.12, .073, .185 * .085);
    pluck(.01, f / 2, .45, .079);
  }
  return now => {
    bus.gain.setValueAtTime(bus.gain.value, now);
    bus.gain.linearRampToValueAtTime(0, now + .018);
    for (const wave of sources) wave.stop(now + .02);
  };
}

export function createGameAudio() {
  let ctx, pending, impulse, scene, won = false;
  const active = new Set();

  function unlock() {
    try {
      if (!ctx || ctx.state === 'closed') {
        const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!Audio) return;
        ctx = new Audio({ latencyHint: 'interactive' });
        impulse = scene = null;
        active.clear();
      }
      if (ctx.state !== 'running' && !pending) {
        pending = ctx.resume().catch(() => {}).finally(() => { pending = null; });
      }
      return pending;
    } catch { /* A silent game is still playable. */ }
  }

  function play(id, cue) {
    const level = effectLevel(id, cue);
    if (!level || won || !ctx || ctx.state === 'closed') return;
    if (cue === 'win') won = true;
    const now = ctx.currentTime;
    impulse ??= room(ctx);
    scene ??= output(ctx, impulse);
    // Allow repeated notes. Fade the oldest tail before a third can overlap.
    if (active.size >= 2) {
      const oldest = active.values().next().value;
      oldest(now);
      active.delete(oldest);
    }
    const bus = ctx.createGain();
    bus.gain.value = level / Math.sqrt(1 + .5 * active.size);
    bus.connect(scene.input);
    const fade = phrase(ctx, bus, cue, now + .003, () => active.delete(fade));
    active.add(fade);
  }

  // The shell leaves a round before starting another, including replays.
  function stop() {
    won = false;
    if (!scene) return;
    const now = ctx.currentTime;
    scene.mix.gain.setValueAtTime(1, now);
    scene.mix.gain.linearRampToValueAtTime(0, now + .025);
    for (const fade of active) fade(now);
    active.clear();
    scene = null;
  }

  return { unlock, play, stop };
}

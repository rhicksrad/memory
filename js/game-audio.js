// Procedural one-shots. Times are in seconds on the audio clock. Each game
// has a home note so its materials and the reward phrases sound related.
const roots = {
  bounce: 60, nonogram: 62, pour: 64, four: 55, streams: 57, sudoku: 60,
  maze: 55, slide: 57, reversi: 62, flood: 60, lanterns: 64, boxes: 57,
};
const hz = midi => 440 * 2 ** ((midi - 69) / 12);
// Rate-limit the whole mix as well as each cue. A drag across a grid
// or several bouncing balls should make one quiet gesture, not a drum roll.
// Chimes and Sound Pairs use the notes as clues, including repeated notes.
const gap = { wall:.4, brick:.29, pour:.41, good:.35, win:.7, tap:.26 };
const musical = cue => /^note[0-5]$/.test(cue);
export function effectLevel(id,cue,now,previous,last) {
  if (cue === 'open' || cue === 'turn') return 0;
  if (musical(cue)) return .72;
  if (id === 'chimes' || id === 'echo') return 0;
  if (now - previous < (gap[cue] ?? .25)) return 0;
  if (cue === 'win') return .4;
  if (now - last < .19) return 0;
  if (cue === 'wall' || cue === 'brick') return .22;
  return cue === 'tap' ? .28 : .35;
}

// The noise for brushes, water and impacts doubles as a short stereo room
// response. Normalizing the energy keeps its level stable across sample rates.
function materials(ctx) {
  const rate = ctx.sampleRate;
  const noise = ctx.createBuffer(1, Math.ceil(rate * .6), rate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  const room = ctx.createBuffer(2, Math.ceil(rate * .21), rate);
  for (let channel = 0; channel < 2; channel++) {
    const data = room.getChannelData(channel);
    let energy = 0;
    for (let i = Math.ceil(rate * .012); i < data.length; i++) {
      data[i] = samples[channel * data.length + i] * Math.exp(-26 * i / rate);
      energy += data[i] ** 2;
    }
    const scale = .115 / Math.sqrt(energy);
    for (let i = 0; i < data.length; i++) data[i] *= scale;
  }
  return { noise, room };
}

function output(ctx) {
  const lowpass = ctx.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.value = 5300;
  lowpass.Q.value = -.5;
  // Smooth saturation caps the combined signal below half-scale, including
  // when several bouncing balls hit a wall and a brick at the same instant.
  const limiter = ctx.createWaveShaper();
  limiter.curve = Float32Array.from({ length: 2049 }, (_, i) => .48 * Math.tanh((i - 1024) / 490));
  lowpass.connect(limiter);
  limiter.connect(ctx.destination);
  return lowpass;
}

function space(ctx, destination, room) {
  const input = ctx.createGain();
  const mix = ctx.createGain();
  const reflections = ctx.createConvolver();
  reflections.normalize = false;
  reflections.buffer = room;
  input.connect(mix);
  input.connect(reflections);
  reflections.connect(mix);
  mix.connect(destination);
  return { input, mix };
}

function synth(ctx, noise, group, start) {
  // Every source starts and stops at silence. No JS timers are needed for
  // the individual particles, even when a game is interrupted mid-phrase.
  function voice(source, node, at, length, volume, attack, sustain = 0) {
    const amp = ctx.createGain();
    const t = start + at, end = t + length;
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(volume, t + attack);
    if (sustain) amp.gain.setValueAtTime(volume * .8, t + sustain);
    amp.gain.exponentialRampToValueAtTime(.0001, end - .003);
    amp.gain.linearRampToValueAtTime(0, end);
    node.connect(amp);
    amp.connect(group.bus);
    group.sources.add(source);
    source.onended = () => {
      group.sources.delete(source);
      if (!group.sources.size) group.bus.disconnect();
    };
    if (source === node) source.start(t);
    else source.start(t, Math.random() * .2);
    source.stop(end);
    group.end = Math.max(group.end, end);
  }

  function tone(at, pitch, length, volume, endPitch = pitch, attack = .002) {
    const wave = ctx.createOscillator();
    wave.frequency.setValueAtTime(pitch, start + at);
    if (pitch !== endPitch) wave.frequency.exponentialRampToValueAtTime(endPitch, start + at + length * .42);
    voice(wave, wave, at, length, volume, attack);
  }

  function brush(at, from, to, length, volume) {
    const sample = ctx.createBufferSource();
    sample.buffer = noise;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = .82;
    band.frequency.setValueAtTime(from, start + at);
    band.frequency.exponentialRampToValueAtTime(to, start + at + length);
    sample.connect(band);
    voice(sample, band, at, length, volume, Math.min(.022, length * .14), length * .51);
  }

  function wood(at, pitch, volume) {
    tone(at, pitch * 1.08, .135, volume, pitch);
    tone(at, pitch * 2.72, .064, volume * .4);
    brush(at, 1960, 640, .023, volume * .54);
  }
  function glass(at, pitch, volume) {
    tone(at, pitch, .41, volume, pitch, .004);
    tone(at, pitch * 2.66, .17, volume * .21);
    tone(at, pitch * 4.12, .073, volume * .085);
  }
  function drop(at, pitch, volume) {
    tone(at, pitch * .73, .126, volume, pitch * 1.62, .006);
    tone(at, pitch * 1.46, .075, volume * .23, pitch * 2.6);
  }
  function pluck(at, pitch, volume, length = .45) {
    tone(at, pitch, length, volume, pitch, .006);
    tone(at, pitch * 2.003, length * .58, volume * .31, pitch * 2, .004);
    tone(at, pitch * 3, length * .26, volume * .12);
  }
  return { tone, brush, wood, glass, drop, pluck };
}

function perform(id, cue, step, instruments) {
  const { tone, brush, wood, glass, drop, pluck } = instruments;
  const root = roots[id] ?? 60;
  const note = offset => hz(root + offset);
  const pitch = note(0) * (1 + Math.random() * .05 - .025);
  if (musical(cue)) {
    const frequency = hz(60 + [0,2,4,7,9,12][Number(cue.at(-1))]);
    glass(0,frequency,.185);
    pluck(.01,frequency/2,.079);
    return;
  }
  switch (cue) {
    case 'star':
      glass(0, note(12), .094);
      glass(.075, note(19), .065);
      return;
    case 'hint':
      pluck(0, note(7), .098, .3);
      return;
    case 'undo':
      pluck(0, note(0), .092, .26);
      return;
    case 'good':
      pluck(0, note(4), .116, .34);
      return;
    case 'win':
      pluck(0, note(0), .13, .36);
      pluck(.14, note(7), .112, .48);
      return;
    case 'launch':
      brush(0, 480, 2000, .17, .078);
      tone(.003, 156, .23, .164, 482, .012);
      tone(.009, 320, .13, .035, 760);
      return;
    case 'wall':
      tone(0, 320, .11, .135, 143);
      brush(0, 1480, 570, .03, .062);
      return;
    case 'brick':
      wood(0, pitch * .78, .105);
      glass(.006, note([7, 9, 12, 14, 16][Math.min(step, 4)]), .091);
      return;
    case 'pour':
      glass(0, pitch * 1.48, .04);
      brush(0, 670, 1580, .32, .091);
      [0, .056, .094, .153, .19, .261].forEach((time, i) => {
        drop(.024 + time, pitch * (.83 + i * .14 + Math.random() * .28), i % 2 ? .055 : .09);
      });
      return;
  }

  const f = pitch;
  switch (id) {
    case 'bounce':
      tone(0, f * 1.68, .147, .155, f * .73);
      brush(0, 1330, 490, .035, .059);
      break;
    case 'nonogram':
      brush(0, 2240, 680, .089, .123);
      tone(.003, f * 1.43, .092, .105, f);
      break;
    case 'pour':
      glass(0, f * 1.92, .11);
      tone(.001, f * .95, .103, .061);
      break;
    case 'four':
      wood(0, f * 1.18, .18);
      wood(.049, f * 1.63, .086);
      wood(.082, f * 1.41, .035);
      break;
    case 'streams':
      wood(0, f * 1.36, .105);
      drop(.032, f * 1.85, .113);
      break;
    case 'sudoku':
      brush(0, 1320, 2560, .056, .081);
      wood(.016, f * 1.64, .128);
      break;
    case 'maze':
      brush(0, 760, 390, .092, .096);
      tone(0, f * (step % 2 ? 1.5 : 1.2), .125, .157, f * .7, .006);
      break;
    case 'slide':
      brush(0, 590, 1410, .094, .108);
      wood(.055, f * 1.21, .149);
      tone(.059, f * 2.64, .16, .048);
      break;
    case 'reversi':
      wood(0, f * 1.45, .135);
      wood(.062, f * .91, .123);
      break;
    case 'flood':
      drop(0, f * .95, .145);
      drop(.038, f * 1.32, .089);
      drop(.076, f * 1.77, .054);
      break;
    case 'lanterns':
      glass(0, note([0, 4, 7, 12, 7, 4][step % 6]), .116);
      pluck(.03, note(-12), .068);
      break;
    case 'boxes':
      wood(0, f * 2.15, .062);
      brush(0, 2250, 1080, .108, .117);
      wood(.073, f * 1.18, .097);
      break;
    case 'solitaire': case 'freecell': case 'spider': case 'pyramid':
    case 'colors': case 'hearts': case 'spades': case 'pairs':
      brush(0,2250,670,.115,.12);
      wood(.048,f*.71,.095);
      break;
    case 'escape': case 'royal': case 'chess': case 'gammon': case 'mill': case 'draughts': case 'knights':
    case 'sow': case 'pegs': case 'queens': case 'bones':
      wood(0,f*1.14,.144);
      wood(.032,f*.78,.072);
      break;
    case 'spools':
      wood(0,f*1.33,.14);
      wood(.066,f*1.84,.07);
      break;
    case 'pointers':
      brush(0,750,2300,.08,.145);
      glass(.045,f*2,.06);
      break;
    case 'football': case 'bullseye':
      wood(0,f*.57,.14);
      brush(0,820,320,.1,.068);
      break;
    case 'harbor': case 'flutter': case 'clouds': case 'orbit': case 'balloons': case 'fruit':
      drop(0,f*1.84,.12);
      break;
    case 'finder': case 'guess': case 'letters': case 'jumble': case 'portraits':
      pluck(0,note([0,2,4,7,9][step%5]),.135);
      break;
    default:
      wood(0, f, .128);
  }
}

export function createGameAudio() {
  let ctx, buffers, master, scene, pending;
  const recent = new Map();
  let active = [], last = -Infinity;

  function unlock() {
    try {
      if (!ctx || ctx.state === 'closed') {
        const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!Audio) return;
        ctx = new Audio({ latencyHint: 'interactive' });
        buffers = materials(ctx);
        master = output(ctx);
        scene = null;
      }
      if (ctx.state !== 'running' && !pending) {
        pending = ctx.resume().catch(() => {}).finally(() => { pending = null; });
      }
      return pending;
    } catch { /* A silent game is still playable. */ }
  }

  function fade(group, now) {
    const gain = group.bus.gain;
    gain.setValueAtTime(gain.value, now);
    gain.linearRampToValueAtTime(0, now + .018);
    for (const source of group.sources) source.stop(now + .02);
  }

  function stop() {
    recent.clear();
    last = -Infinity;
    if (!scene) return;
    const now = ctx.currentTime;
    scene.mix.gain.setValueAtTime(1, now);
    scene.mix.gain.linearRampToValueAtTime(0, now + .025);
    for (const group of active) fade(group, now);
    scene = null;
    active = [];
  }

  function play(id, cue) {
    if (!ctx || !master || ctx.state === 'closed') return;
    const now = ctx.currentTime;
    const previous = recent.get(cue);
    const level = effectLevel(id,cue,now,previous?.time ?? -Infinity,last);
    if (!level) return;
    last = now;
    const step = previous?.id === id && now - previous.time < .66 ? previous.step + 1 : 0;
    recent.set(cue, { time: now, step, id });

    active = active.filter(group => group.end > now);
    if (cue === 'win') {
      for (const group of active) fade(group, now);
      active = [];
    }
    if (active.length >= 2) fade(active.shift(), now);
    scene ??= space(ctx, master, buffers.room);
    const bus = ctx.createGain();
    bus.gain.value = level / Math.sqrt(1 + .5 * active.length);
    bus.connect(scene.input);
    const group = { bus, sources: new Set(), end: now };
    active.push(group);
    perform(id, cue, step, synth(ctx, buffers.noise, group, now + .003));
  }

  return { unlock, play, stop };
}

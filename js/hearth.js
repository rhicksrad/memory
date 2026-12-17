import { h } from './ui.js';

// Five warm, gentle, dignity-preserving calm Persian hearth games:
// tahdig (Saffron Kitchen), mahjong (Silk Tiles), carpet (Persian Loom),
// proverbs (Sweet Proverbs), teatable (Tea Tray).

function makeWarmAudio() {
  let ac = null;
  function ensure() {
    const Ctor = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Ctor) return null;
    if (!ac) ac = new Ctor();
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    return ac;
  }
  function note(freq, delay = 0, dur = 0.28, vol = 0.06, type = 'sine') {
    try {
      const ctx = ensure();
      if (!ctx) return;
      const t0 = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(vol, t0 + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch { /* silent fallback */ }
  }
  return {
    tap() { note(440, 0, 0.11, 0.04, 'triangle'); },
    soft() { note(349.23, 0, 0.18, 0.04, 'sine'); },
    chime() {
      note(523.25, 0, 0.26, 0.055, 'sine');
      note(659.25, 0.07, 0.32, 0.05, 'triangle');
    },
    sparkle() {
      note(523.25, 0, 0.28, 0.055, 'sine');
      note(659.25, 0.08, 0.30, 0.055, 'triangle');
      note(783.99, 0.16, 0.38, 0.06, 'sine');
      note(1046.5, 0.24, 0.45, 0.045, 'triangle');
    },
    close() {
      try { ac?.close(); } catch { /* ignore */ }
      ac = null;
    },
  };
}

function svgArt(viewBox, cls, markup) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  el.setAttribute('viewBox', viewBox);
  el.setAttribute('class', cls);
  el.setAttribute('aria-hidden', 'true');
  el.setAttribute('focusable', 'false');
  el.innerHTML = markup;
  return el;
}

function shuffleWith(list, rng) {
  const arr = list.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function isRtl() {
  return typeof document !== 'undefined' && document.documentElement.dir === 'rtl';
}

function burstEl(ctx, el, kind = 'spark') {
  if (!el || !ctx.burst) return;
  const r = el.getBoundingClientRect();
  if (r.width && r.height) ctx.burst(r.x + r.width / 2, r.y + r.height / 2, kind);
}

// ============================================================================
// 1. TAHDIG — Saffron Kitchen / آشپزخانهٔ زعفرانی
// ============================================================================

const INGREDIENTS = {
  rice: {
    fa: 'برنج', en: 'Rice',
    svg: '<ellipse cx="24" cy="28" rx="15" ry="9" fill="#f7eed7" stroke="#8a6232" stroke-width="2"/><path d="M10 27c2 8 26 8 28 0" fill="#176d66" stroke="#104944" stroke-width="2"/><ellipse cx="19" cy="25" rx="3" ry="1.4" fill="#fff"/><ellipse cx="25" cy="23" rx="3" ry="1.4" fill="#fff"/><ellipse cx="29" cy="26" rx="3" ry="1.4" fill="#fff"/><circle cx="24" cy="21" r="2.2" fill="#e5a324"/>',
  },
  saffron: {
    fa: 'زعفران', en: 'Saffron',
    svg: '<path d="M24 38c-1-10-4-18-11-23M24 38c0-11 0-19 0-26M24 38c1-10 4-18 11-23" stroke="#b92727" stroke-width="3" stroke-linecap="round" fill="none"/><circle cx="13" cy="14" r="3" fill="#e69d1f"/><circle cx="24" cy="11" r="3" fill="#e69d1f"/><circle cx="35" cy="14" r="3" fill="#e69d1f"/><path d="M16 38h16" stroke="#8a5a18" stroke-width="2.5" stroke-linecap="round"/>',
  },
  yogurt: {
    fa: 'ماست', en: 'Yogurt',
    svg: '<path d="M9 24h30c-1 10-7 15-15 15S10 34 9 24z" fill="#1b6b84" stroke="#114658" stroke-width="2"/><ellipse cx="24" cy="24" rx="15" ry="5.5" fill="#fffdf6" stroke="#8a7455" stroke-width="1.8"/><path d="M18 23c3-3 9-3 12 0" stroke="#e4d6b5" stroke-width="2" fill="none" stroke-linecap="round"/>',
  },
  butter: {
    fa: 'کره', en: 'Butter',
    svg: '<rect x="10" y="19" width="28" height="16" rx="4" fill="#f5ca4c" stroke="#996b14" stroke-width="2"/><path d="M10 25l8-6h20v6z" fill="#ffe285" opacity=".7"/><line x1="29" y1="19" x2="29" y2="35" stroke="#996b14" stroke-width="1.8"/>',
  },
  herbs: {
    fa: 'سبزی تازه', en: 'Fresh Herbs',
    svg: '<path d="M24 39V15" stroke="#1c6438" stroke-width="2.6" stroke-linecap="round"/><path d="M24 32c-9-1-13-7-11-14 6 0 11 5 11 14z" fill="#2d8a4e" stroke="#18522d" stroke-width="1.8"/><path d="M24 28c9-1 13-7 11-14-6 0-11 5-11 14z" fill="#3aa15d" stroke="#18522d" stroke-width="1.8"/><path d="M24 20c-5-4-6-9-1-12 5 3 4 8 1 12z" fill="#4cb56e" stroke="#18522d" stroke-width="1.6"/>',
  },
  beans: {
    fa: 'لوبیا قرمز', en: 'Kidney Beans',
    svg: '<path d="M14 29c-4-4-3-11 2-13 4-2 7 1 6 5-1 3 1 5 4 4 3-1 6 2 4 6-3 6-12 4-16-2z" fill="#8f242c" stroke="#571217" stroke-width="2"/><path d="M26 20c-2-3-1-8 3-10 4-1 7 2 6 7-1 5-6 6-9 3z" fill="#a8323b" stroke="#571217" stroke-width="1.8"/>',
  },
  limoo: {
    fa: 'لیمو عمانی', en: 'Dried Lime',
    svg: '<circle cx="24" cy="25" r="13" fill="#b8843b" stroke="#6c4918" stroke-width="2"/><circle cx="24" cy="25" r="8.5" fill="#7c521c" opacity=".45"/><path d="M24 12v26M11 25h26M15 16l18 18M33 16L15 34" stroke="#e9c88a" stroke-width="1.2" opacity=".7"/>',
  },
  onion: {
    fa: 'پیاز', en: 'Onion',
    svg: '<path d="M24 11c0 5-11 8-11 18 0 6 5 10 11 10s11-4 11-10c0-10-11-13-11-18z" fill="#d99b52" stroke="#855119" stroke-width="2"/><path d="M24 12c-3 6-4 16 0 26M24 12c3 6 4 16 0 26" stroke="#b3722b" stroke-width="1.5" fill="none"/><path d="M21 11l3-4 3 4" fill="none" stroke="#3c7a42" stroke-width="2.2" stroke-linecap="round"/>',
  },
  walnuts: {
    fa: 'گردو', en: 'Walnuts',
    svg: '<ellipse cx="24" cy="25" rx="14" ry="12" fill="#a86d38" stroke="#5c3614" stroke-width="2"/><path d="M24 13v24M14 21c4 1 7 1 10 0M24 21c3 1 6 1 10 0M14 29c4-1 7-1 10 0M24 29c3-1 6-1 10 0" stroke="#6d4119" stroke-width="1.8" fill="none"/>',
  },
  pompaste: {
    fa: 'رب انار', en: 'Pomegranate Paste',
    svg: '<rect x="14" y="16" width="20" height="23" rx="6" fill="#6f1428" stroke="#420a16" stroke-width="2"/><rect x="17" y="11" width="14" height="6" rx="2" fill="#d6a34a" stroke="#7d5918" stroke-width="1.6"/><circle cx="24" cy="28" r="5.5" fill="#c92d46" stroke="#ffdf9b" stroke-width="1.4"/>',
  },
  barberries: {
    fa: 'زرشک', en: 'Barberries',
    svg: '<ellipse cx="16" cy="24" rx="4.5" ry="6.5" transform="rotate(-18 16 24)" fill="#c91f37" stroke="#780e1d" stroke-width="1.6"/><ellipse cx="26" cy="20" rx="4.5" ry="6.5" transform="rotate(14 26 20)" fill="#db2b44" stroke="#780e1d" stroke-width="1.6"/><ellipse cx="24" cy="31" rx="4.5" ry="6.5" transform="rotate(-10 24 31)" fill="#b8182e" stroke="#780e1d" stroke-width="1.6"/><ellipse cx="33" cy="29" rx="4" ry="5.5" transform="rotate(24 33 29)" fill="#d62840" stroke="#780e1d" stroke-width="1.6"/>',
  },
  fava: {
    fa: 'باقالی', en: 'Fava Beans',
    svg: '<path d="M11 31c3-11 13-18 26-17-2 12-11 21-26 17z" fill="#3a9147" stroke="#1e5927" stroke-width="2"/><circle cx="19" cy="27" r="3.4" fill="#82cf65"/><circle cx="26" cy="23" r="3.4" fill="#82cf65"/><circle cx="32" cy="19" r="2.8" fill="#82cf65"/>',
  },
  noodles: {
    fa: 'رشته آش', en: 'Noodles',
    svg: '<path d="M11 17c6 3 20 3 26 0M11 23c6 3 20 3 26 0M11 29c6 3 20 3 26 0M11 35c6 3 20 3 26 0" stroke="#d8a855" stroke-width="3.2" stroke-linecap="round" fill="none"/><path d="M13 17c6 3 18 3 22 0M13 29c6 3 18 3 22 0" stroke="#f5dc9b" stroke-width="1.2" fill="none"/>',
  },
  kashk: {
    fa: 'کشک', en: 'Kashk',
    svg: '<path d="M12 24h24c0 9-5 14-12 14s-12-5-12-14z" fill="#fff9eb" stroke="#856e4d" stroke-width="2"/><path d="M14 23c4-5 16-5 20 0" fill="#efe2c3" stroke="#856e4d" stroke-width="1.6"/><path d="M19 23c3-2 7-2 10 0" stroke="#2d8a4e" stroke-width="2" fill="none" stroke-linecap="round"/>',
  },
  rosewater: {
    fa: 'گلاب', en: 'Rosewater',
    svg: '<path d="M21 10h6v8l6 7v11a4 4 0 0 1-4 4H19a4 4 0 0 1-4-4V25l6-7z" fill="#f7d7e2" stroke="#993456" stroke-width="2"/><rect x="20" y="7" width="8" height="4" rx="1.5" fill="#d9a13b"/><circle cx="24" cy="30" r="4.5" fill="#d6416c"/>',
  },
  cinnamon: {
    fa: 'دارچین', en: 'Cinnamon',
    svg: '<rect x="11" y="18" width="26" height="7" rx="3.5" transform="rotate(-22 24 21)" fill="#9c5124" stroke="#5c2b0e" stroke-width="1.8"/><rect x="11" y="25" width="26" height="7" rx="3.5" transform="rotate(14 24 28)" fill="#b3612e" stroke="#5c2b0e" stroke-width="1.8"/>',
  },
  eggs: {
    fa: 'تخم‌مرغ', en: 'Eggs',
    svg: '<ellipse cx="19" cy="26" rx="9" ry="12" transform="rotate(-10 19 26)" fill="#fff5e0" stroke="#96744c" stroke-width="2"/><ellipse cx="30" cy="28" rx="8.5" ry="11" transform="rotate(14 30 28)" fill="#f5e2be" stroke="#96744c" stroke-width="2"/>',
  },
  cucumber: {
    fa: 'خیار', en: 'Cucumber',
    svg: '<rect x="10" y="18" width="28" height="12" rx="6" transform="rotate(-25 24 24)" fill="#2e8b48" stroke="#165226" stroke-width="2"/><circle cx="31" cy="29" r="7" fill="#d9f2cc" stroke="#2e8b48" stroke-width="2"/><circle cx="31" cy="29" r="2.2" fill="#7ec26b"/>',
  },
  tomato: {
    fa: 'گوجه', en: 'Tomato',
    svg: '<circle cx="24" cy="27" r="12" fill="#d93829" stroke="#851b12" stroke-width="2"/><path d="M24 15l-4-4m4 4l4-4m-4 4v-5m-6 5l6 1 6-1" stroke="#2a7d3b" stroke-width="2.2" stroke-linecap="round" fill="none"/><ellipse cx="19" cy="23" rx="2.5" ry="1.5" transform="rotate(-30 19 23)" fill="#ff9e8f" opacity=".7"/>',
  },
  mintlime: {
    fa: 'نعناع و آبلیمو', en: 'Mint & Lime',
    svg: '<circle cx="27" cy="27" r="10.5" fill="#74b83b" stroke="#3c6e15" stroke-width="2"/><circle cx="27" cy="27" r="7" fill="#d9f08d"/><path d="M12 24c0-7 6-11 12-9-1 6-6 10-12 9z" fill="#258049" stroke="#134f2b" stroke-width="1.6"/>',
  },
  tea: {
    fa: 'چای سیاه', en: 'Tea Leaves',
    svg: '<path d="M14 14h20l-2 15c0 5-4 9-8 9s-8-4-8-9z" fill="#a8341c" stroke="#5e1b0d" stroke-width="2"/><ellipse cx="24" cy="14" rx="10" ry="3" fill="#d97136" stroke="#5e1b0d" stroke-width="1.6"/><path d="M10 38h28" stroke="#c89438" stroke-width="3" stroke-linecap="round"/>',
  },
  cardamom: {
    fa: 'هل', en: 'Cardamom',
    svg: '<ellipse cx="18" cy="26" rx="5.5" ry="9" transform="rotate(-24 18 26)" fill="#6da352" stroke="#365c24" stroke-width="2"/><ellipse cx="30" cy="24" rx="5.5" ry="9" transform="rotate(20 30 24)" fill="#82ba65" stroke="#365c24" stroke-width="2"/><path d="M16 19l4 14M31 17l-2 14" stroke="#477331" stroke-width="1.4"/>',
  },
  pistachios: {
    fa: 'پسته', en: 'Pistachios',
    svg: '<ellipse cx="19" cy="26" rx="7" ry="10" transform="rotate(-20 19 26)" fill="#e8d6b3" stroke="#7a623c" stroke-width="2"/><ellipse cx="19" cy="26" rx="3.4" ry="6.5" transform="rotate(-20 19 26)" fill="#4d9941"/><ellipse cx="31" cy="25" rx="7" ry="9.5" transform="rotate(22 31 25)" fill="#e8d6b3" stroke="#7a623c" stroke-width="2"/><ellipse cx="31" cy="25" rx="3.2" ry="6" transform="rotate(22 31 25)" fill="#5cab4e"/>',
  },
  honey: {
    fa: 'عسل', en: 'Honey',
    svg: '<path d="M14 18h20v14a8 8 0 0 1-8 8h-4a8 8 0 0 1-8-8z" fill="#e69d1e" stroke="#855106" stroke-width="2"/><rect x="16" y="12" width="16" height="6" rx="2.5" fill="#fff3cc" stroke="#855106" stroke-width="1.8"/><path d="M18 25c3 2 9 2 12 0" stroke="#ffe17d" stroke-width="2" fill="none" stroke-linecap="round"/>',
  },
  eggplant: {
    fa: 'بادمجان', en: 'Eggplant',
    svg: '<path d="M30 14c5 4 7 13 2 20-5 7-15 7-19 1-4-5 1-12 7-16 4-3 7-6 10-5z" fill="#52266b" stroke="#2d103d" stroke-width="2"/><path d="M27 14c2-4 5-5 8-3-1 3-3 5-6 6" fill="#2e7d3b" stroke="#184a20" stroke-width="1.6"/>',
  },
  garlic: {
    fa: 'سیر', en: 'Garlic',
    svg: '<path d="M24 11c0 6-12 9-12 18 0 5 5 9 12 9s12-4 12-9c0-9-12-12-12-18z" fill="#fbf4e6" stroke="#99826a" stroke-width="2"/><path d="M24 14v24M19 19c-2 6-1 13 1 18M29 19c2 6 1 13-1 18" stroke="#c9b49c" stroke-width="1.5" fill="none"/>',
  },
};

const DISHES = [
  {
    id: 'tahdig', fa: 'ته‌دیگ زعفرانی', en: 'Tahdig-e Za‘ferāni',
    noteFa: 'برنج طلایی و ترد با عطر زعفران', noteEn: 'Crisp golden saffron rice',
    need: ['rice', 'saffron', 'yogurt', 'butter'],
    extra: ['eggplant', 'beans', 'cinnamon'],
  },
  {
    id: 'ghormeh', fa: 'قرمه‌سبزی', en: 'Ghormeh Sabzi',
    noteFa: 'خورش معطر سبزی و لیمو عمانی', noteEn: 'Fragrant Persian herb stew',
    need: ['herbs', 'beans', 'limoo', 'onion'],
    extra: ['rosewater', 'honey', 'rice'],
  },
  {
    id: 'fesenjan', fa: 'فسنجان', en: 'Fesenjān',
    noteFa: 'خورش گردو و رب انار ملس', noteEn: 'Velvety walnut & pomegranate stew',
    need: ['walnuts', 'pompaste', 'onion', 'saffron'],
    extra: ['cucumber', 'noodles', 'kashk'],
  },
  {
    id: 'zereshk', fa: 'زرشک‌پلو', en: 'Zereshk Polow',
    noteFa: 'برنج زعفرانی با زرشک یاقوتی', noteEn: 'Ruby barberry & saffron rice',
    need: ['rice', 'barberries', 'saffron', 'butter'],
    extra: ['garlic', 'eggplant', 'beans'],
  },
  {
    id: 'baghali', fa: 'باقالی‌پلو', en: 'Bāghāli Polow',
    noteFa: 'پلو باقالی و شوید خوش‌عطر', noteEn: 'Dill & fava bean fragrant rice',
    need: ['rice', 'fava', 'herbs', 'saffron'],
    extra: ['honey', 'tomato', 'pompaste'],
  },
  {
    id: 'ash', fa: 'آش رشته', en: 'Āsh-e Reshteh',
    noteFa: 'آش گرم سبزی، رشته و کشک', noteEn: 'Warm noodle, herb & kashk soup',
    need: ['noodles', 'herbs', 'beans', 'kashk'],
    extra: ['pistachios', 'cinnamon', 'rosewater'],
  },
  {
    id: 'sholehzard', fa: 'شله‌زرد', en: 'Sholeh Zard',
    noteFa: 'دسر شیرین زعفران، گلاب و دارچین', noteEn: 'Golden saffron & rosewater pudding',
    need: ['rice', 'saffron', 'rosewater', 'cinnamon'],
    extra: ['garlic', 'onion', 'limoo'],
  },
  {
    id: 'kuku', fa: 'کوکوسبزی', en: 'Kuku Sabzi',
    noteFa: 'کوکوی سبز بهاری با گردو و زرشک', noteEn: 'Spring herb frittata with walnuts',
    need: ['herbs', 'eggs', 'walnuts', 'barberries'],
    extra: ['tea', 'honey', 'noodles'],
  },
  {
    id: 'shirazi', fa: 'سالاد شیرازی', en: 'Sālād Shirāzi',
    noteFa: 'خیار، گوجه، پیاز و نعناع تازه', noteEn: 'Crisp cucumber, tomato & mint salad',
    need: ['cucumber', 'tomato', 'onion', 'mintlime'],
    extra: ['butter', 'cinnamon', 'rice'],
  },
  {
    id: 'chai', fa: 'چای هل‌دار', en: 'Chāy-e Hel-dār',
    noteFa: 'چای تازه‌دم با عطر هل و گلاب', noteEn: 'Fresh-brewed cardamom & rose tea',
    need: ['tea', 'cardamom', 'rosewater', 'saffron'],
    extra: ['beans', 'garlic', 'eggplant'],
  },
  {
    id: 'baghlava', fa: 'باقلوا', en: 'Bāghlāvā',
    noteFa: 'شیرینی پسته، گلاب، هل و عسل', noteEn: 'Pistachio, rosewater & honey pastry',
    need: ['pistachios', 'rosewater', 'cardamom', 'honey'],
    extra: ['onion', 'tomato', 'limoo'],
  },
  {
    id: 'mirza', fa: 'میرزا قاسمی', en: 'Mirzā Qāsemi',
    noteFa: 'بادمجان کبابی، گوجه، سیر و تخم‌مرغ', noteEn: 'Smoky eggplant, tomato & garlic',
    need: ['eggplant', 'tomato', 'garlic', 'eggs'],
    extra: ['pistachios', 'rosewater', 'barberries'],
  },
];

export function tahdig(ctx) {
  const { root, level, rng, t, num, save, win } = ctx;
  const audio = makeWarmAudio();
  const saved = ctx.state?.kind === 'tahdig' && ctx.state.level === level ? ctx.state : null;

  // Depth grows with the player: three dishes at first, then four and five,
  // and from the middle stages the pantry tray carries more look-alikes.
  const dishCount = level <= 5 ? 3 : level <= 13 ? 4 : 5;
  const strangers = level <= 9 ? 0 : level <= 17 ? 2 : 3;

  function makePlan() {
    return shuffleWith(DISHES.map(d => d.id), rng).slice(0, dishCount);
  }

  function makeTray(dish) {
    const known = new Set([...dish.need, ...dish.extra]);
    const more = shuffleWith(Object.keys(INGREDIENTS).filter(id => !known.has(id)), rng).slice(0, strangers);
    return shuffleWith([...dish.need, ...dish.extra, ...more], rng);
  }

  const order = saved?.order || makePlan();
  let dishIdx = saved?.dishIdx ?? 0;
  let dish = DISHES.find(d => d.id === order[dishIdx]) || DISHES[0];
  let tray = saved?.tray || makeTray(dish);
  let added = saved?.added ? saved.added.slice() : [];
  let setAside = saved?.setAside ? saved.setAside.slice() : [];
  let hintId = null;
  let msg = null;
  let dishDone = added.length >= dish.need.length;
  let won = false;

  const shell = h('div', { class: 'hrt-shell hrt-tahdig', 'data-game': 'tahdig' });
  root.replaceChildren(shell);

  function persist() {
    save({ kind: 'tahdig', level, order, dishIdx, tray, added, setAside });
  }

  function render() {
    const remaining = dish.need.filter(id => !added.includes(id));
    const potSvg = svgArt('0 0 180 76', 'hrt-pot-svg',
      '<path d="M16 32h148c-4 28-24 38-74 38S20 60 16 32z" fill="#b8602c" stroke="#6c3110" stroke-width="3"/>' +
      '<ellipse cx="90" cy="32" rx="74" ry="12" fill="#e08d4f" stroke="#6c3110" stroke-width="2.5"/>' +
      '<ellipse cx="90" cy="32" rx="64" ry="8" fill="#5e2a0e"/>' +
      '<path d="M8 30c-4 0-5 9 4 11M172 30c4 0 5 9-4 11" fill="none" stroke="#6c3110" stroke-width="4" stroke-linecap="round"/>' +
      (added.length > 0
        ? '<path class="hrt-steam" d="M64 19c-3-6 4-9 1-15M90 16c-3-6 4-9 1-14M116 19c-3-6 4-9 1-15" fill="none" stroke="#c88d3a" stroke-width="2.4" stroke-linecap="round" opacity=".75"/>'
        : ''));

    const slots = h('div', { class: 'hrt-slots' },
      ...dish.need.map((needId, idx) => {
        const filledId = added[idx];
        if (filledId && INGREDIENTS[filledId]) {
          const ing = INGREDIENTS[filledId];
          return h('div', { class: 'hrt-slot is-filled' },
            svgArt('0 0 48 48', 'hrt-ing-svg', ing.svg),
            h('span', { class: 'hrt-slot-name' }, t([ing.fa, ing.en])),
          );
        }
        return h('div', { class: 'hrt-slot is-empty' },
          h('span', { class: 'hrt-slot-dot', 'aria-hidden': 'true' }, '+'),
          h('span', { class: 'hrt-slot-name' }, t(['مادهٔ ', 'Item ']) + num(idx + 1)),
        );
      }),
    );

    const statusText = msg
      ? t(msg)
      : dishDone
        ? t(['عالی شد! ' + dish.fa + ' آماده است!', 'Wonderful! ' + dish.en + ' is ready!'])
        : t([
          `${num(remaining.length)} مادهٔ دیگر برای ${dish.fa} انتخاب کنید.`,
          `Choose ${num(remaining.length)} more ${remaining.length === 1 ? 'ingredient' : 'ingredients'} for ${dish.en}.`,
        ]);

    let firstAssigned = false;
    const pantryBtns = tray.map(ingId => {
      const ing = INGREDIENTS[ingId];
      const inPot = added.includes(ingId);
      const aside = setAside.includes(ingId);
      const isNeeded = dish.need.includes(ingId);
      const isFirst = !dishDone && !inPot && isNeeded && !firstAssigned;
      if (isFirst) firstAssigned = true;

      return h('button', {
        type: 'button',
        class: 'hrt-pantry-btn'
          + (isFirst ? ' hrt-first' : '')
          + (inPot ? ' is-in-pot' : '')
          + (aside ? ' is-aside' : '')
          + (hintId === ingId ? ' is-hint' : ''),
        disabled: dishDone || inPot || aside,
        onClick: (ev) => {
          if (won || dishDone || inPot || aside) return;
          hintId = null;
          if (isNeeded) {
            added.push(ingId);
            audio.chime();
            burstEl(ctx, ev.currentTarget, 'spark');
            if (added.length >= dish.need.length) {
              dishDone = true;
              audio.sparkle();
              msg = ['به به! ' + dish.fa + ' با عطر و طعم عالی آماده شد!', 'Delicious! ' + dish.en + ' is simmering away!'];
              persist();
              render();
              if (dishIdx >= order.length - 1) {
                won = true;
                win({ score: order.length * 10 });
              }
            } else {
              msg = [ing.fa + ' داخل قابلمه ریخته شد!', ing.en + ' added to the copper pot!'];
              persist();
              render();
            }
          } else {
            setAside.push(ingId);
            ctx.assist?.('miss');
            audio.soft();
            msg = [
              ing.fa + ' را برای غذای دیگری نگه می‌داریم! یکی دیگر امتحان کنید.',
              `Save ${ing.en} for another dish! Try another from the tray.`,
            ];
            persist();
            render();
          }
        },
      },
        svgArt('0 0 48 48', 'hrt-ing-svg', ing.svg),
        h('span', { class: 'hrt-ing-label' }, t([ing.fa, ing.en])),
      );
    });

    const footerActions = [];
    if (dishDone && dishIdx < order.length - 1) {
      footerActions.push(h('button', {
        type: 'button',
        class: 'hrt-btn hrt-btn-primary hrt-first',
        onClick: () => {
          dishIdx += 1;
          dish = DISHES.find(d => d.id === order[dishIdx]) || DISHES[0];
          tray = makeTray(dish);
          added = [];
          setAside = [];
          hintId = null;
          msg = null;
          dishDone = false;
          audio.tap();
          persist();
          render();
        },
      }, t(['غذای بعدی', 'Cook Next Dish'])));
    } else if (!dishDone) {
      footerActions.push(h('button', {
        type: 'button',
        class: 'hrt-btn hrt-btn-ghost',
        onClick: () => {
          const next = dish.need.find(id => !added.includes(id));
          if (!next) return;
          hintId = next;
          ctx.assist?.('hint');
          audio.tap();
          const ing = INGREDIENTS[next];
          msg = ['راهنما: ' + ing.fa + ' در این غذا لازم است.', 'Hint: ' + ing.en + ' goes into this dish.'];
          render();
        },
      }, t(['راهنما', 'Gentle Hint'])));
    }

    shell.replaceChildren(
      h('div', { class: 'hrt-dish-card' + (dishDone ? ' is-done' : '') },
        h('div', { class: 'hrt-meta-row' },
          h('span', { class: 'hrt-pill' }, t(['غذا ', 'Dish ']) + num(dishIdx + 1) + ' / ' + num(order.length)),
          h('span', { class: 'hrt-pill hrt-pill-warm' }, num(added.length) + ' / ' + num(dish.need.length)),
        ),
        h('h2', { class: 'hrt-dish-title' }, t([dish.fa, dish.en])),
        h('p', { class: 'hrt-dish-sub' }, t([dish.noteFa, dish.noteEn])),
        h('div', { class: 'hrt-pot-wrap' }, potSvg),
        slots,
      ),
      h('p', { class: 'hrt-status', role: 'status' }, statusText),
      h('div', { class: 'hrt-pantry', role: 'group', 'aria-label': t(['سینی مواد غذایی', 'Pantry tray']) }, ...pantryBtns),
      h('div', { class: 'hrt-actions' }, ...footerActions),
    );
  }

  render();
  return () => audio.close();
}

// ============================================================================
// 2. MAHJONG — Silk Tiles / کاشی ابریشم
// ============================================================================

const SILK_MOTIFS = [
  {
    id: 'pomegranate', fa: 'انار', en: 'Pomegranate', accent: '#a81f36',
    svg: '<path d="M21 11l3-4 3 4 4-2-2 5H19l-2-5z" fill="#a81f36"/><circle cx="24" cy="27" r="12.5" fill="#c92942" stroke="#751022" stroke-width="2"/><path d="M18 25c2-4 5-6 8-5" stroke="#ff9aa8" stroke-width="2" stroke-linecap="round" fill="none"/><circle cx="27" cy="29" r="2" fill="#ffe1a8"/><circle cx="22" cy="31" r="1.8" fill="#ffe1a8"/>',
  },
  {
    id: 'rose', fa: 'گل سرخ', en: 'Rose', accent: '#b82d5e',
    svg: '<path d="M24 31v10M24 37c-6-1-9-4-8-8 4 0 7 3 8 8zM24 37c6-1 9-4 8-8-4 0-7 3-8 8z" fill="#2d7d47" stroke="#184d2a" stroke-width="1.6"/><circle cx="24" cy="21" r="10" fill="#d93b6b" stroke="#851b3b" stroke-width="2"/><path d="M19 20c1-4 8-5 9-1 1 4-4 6-7 4-2-2-1-5 2-5" fill="none" stroke="#ffd4e2" stroke-width="2" stroke-linecap="round"/>',
  },
  {
    id: 'samovar', fa: 'سماور', en: 'Samovar', accent: '#9e6814',
    svg: '<rect x="19" y="8" width="10" height="5" rx="2" fill="#e6b042" stroke="#784b09" stroke-width="1.8"/><path d="M15 15h18l2 12c0 6-5 9-11 9s-11-3-11-9z" fill="#e8b648" stroke="#784b09" stroke-width="2"/><path d="M13 18c-4 1-4 7 0 8M35 18c4 1 4 7 0 8" fill="none" stroke="#784b09" stroke-width="2.4" stroke-linecap="round"/><path d="M17 36h14l2 5H15z" fill="#c28922" stroke="#784b09" stroke-width="1.8"/>',
  },
  {
    id: 'star', fa: 'ستاره', en: 'Star', accent: '#0f7370',
    svg: '<rect x="13" y="13" width="22" height="22" rx="2" fill="#188c87" stroke="#0c4d4a" stroke-width="2"/><rect x="13" y="13" width="22" height="22" rx="2" transform="rotate(45 24 24)" fill="#22a6a0" stroke="#0c4d4a" stroke-width="2"/><circle cx="24" cy="24" r="5" fill="#f5c954" stroke="#8a5c0c" stroke-width="1.6"/>',
  },
  {
    id: 'cypress', fa: 'سرو', en: 'Cypress', accent: '#1d6b3c',
    svg: '<path d="M24 7c5 7 9 16 9 23 0 5-4 8-9 8s-9-3-9-8c0-7 4-16 9-23z" fill="#237a46" stroke="#114526" stroke-width="2"/><path d="M24 38v5" stroke="#6e4219" stroke-width="3.2" stroke-linecap="round"/><path d="M24 14v18M20 23l4-4 4 4M19 29l5-4 5 4" stroke="#7cd49b" stroke-width="1.6" fill="none" stroke-linecap="round"/>',
  },
  {
    id: 'nightingale', fa: 'بلبل', en: 'Bird', accent: '#8f4b23',
    svg: '<path d="M10 35l28-8" stroke="#6b4423" stroke-width="2.6" stroke-linecap="round"/><path d="M14 27c2-9 10-14 17-12 3 1 5 3 7 4-3 1-4 2-5 3-1 6-6 10-14 10-4 0-7 2-9 3 1-3 2-6 4-8z" fill="#c26b32" stroke="#693310" stroke-width="2"/><circle cx="29" cy="18" r="1.8" fill="#1c1108"/><path d="M20 26c4 0 7-2 9-5" stroke="#f5d393" stroke-width="2" fill="none" stroke-linecap="round"/>',
  },
  {
    id: 'saffron', fa: 'زعفران', en: 'Saffron', accent: '#6b3fa0',
    svg: '<path d="M24 36c-9-2-13-11-9-19 5 3 8 9 9 19z" fill="#8957c2" stroke="#4a2475" stroke-width="1.8"/><path d="M24 36c9-2 13-11 9-19-5 3-8 9-9 19z" fill="#8957c2" stroke="#4a2475" stroke-width="1.8"/><path d="M24 36c-5-8-5-17 0-24 5 7 5 16 0 24z" fill="#a272db" stroke="#4a2475" stroke-width="1.8"/><path d="M24 27l-5-10M24 27v-12M24 27l5-10" stroke="#d92929" stroke-width="2.4" stroke-linecap="round"/>',
  },
  {
    id: 'crescent', fa: 'ماه نو', en: 'Moon', accent: '#1d477a',
    svg: '<circle cx="24" cy="24" r="14" fill="#1a3e6b" stroke="#0e2542" stroke-width="2"/><path d="M27 14a10 10 0 1 0 0 20 8 8 0 1 1 0-20z" fill="#f7cb52"/><polygon points="31,19 32.2,22 35.5,22 32.8,24 33.8,27 31,25.2 28.2,27 29.2,24 26.5,22 29.8,22" fill="#ffe89e"/>',
  },
  {
    id: 'almond', fa: 'شکوفه', en: 'Blossom', accent: '#b84b68',
    svg: '<circle cx="24" cy="14" r="6" fill="#ffd9e3" stroke="#9e3955" stroke-width="1.8"/><circle cx="33" cy="21" r="6" fill="#ffd9e3" stroke="#9e3955" stroke-width="1.8"/><circle cx="30" cy="32" r="6" fill="#ffd9e3" stroke="#9e3955" stroke-width="1.8"/><circle cx="18" cy="32" r="6" fill="#ffd9e3" stroke="#9e3955" stroke-width="1.8"/><circle cx="15" cy="21" r="6" fill="#ffd9e3" stroke="#9e3955" stroke-width="1.8"/><circle cx="24" cy="24" r="5" fill="#e8a427" stroke="#8a5908" stroke-width="1.6"/>',
  },
  {
    id: 'teaglass', fa: 'چای', en: 'Tea', accent: '#9c361c',
    svg: '<path d="M16 12h16l-2 10 2 11H16l2-11z" fill="#fffaf0" stroke="#7d4a1e" stroke-width="2"/><path d="M17.5 19h13l-1 4 1.5 9H17l1.5-9z" fill="#b8371a"/><ellipse cx="24" cy="36" rx="14" ry="3.5" fill="#e6b653" stroke="#7d4a1e" stroke-width="1.8"/>',
  },
];

// Larger boards need more than ten kinds of tile. Each motif can also be woven
// with a turquoise or a lapis thread, marked by a rim colour and a corner sign,
// which gives thirty kinds. Every kind appears exactly twice on a board, so
// taking any free pair can never block the game.
const SILK_THREADS = {
  t: { fa: 'فیروزه‌ای', en: 'Turquoise', color: '#0f8f89', sign: '◆' },
  l: { fa: 'لاجوردی', en: 'Lapis', color: '#2f4fb5', sign: '●' },
};
function silkTile(kind) {
  const [id, thread] = String(kind).split('~');
  const base = SILK_MOTIFS.find(m => m.id === id) || SILK_MOTIFS[0];
  const woven = SILK_THREADS[thread];
  return woven
    ? { ...base, thread: woven, fullFa: base.fa + ' ' + woven.fa, fullEn: woven.en + ' ' + base.en }
    : { ...base, thread: null, fullFa: base.fa, fullEn: base.en };
}
function silkDeck(pairCount, rng) {
  const ids = SILK_MOTIFS.map(m => m.id);
  const kinds = [...shuffleWith(ids, rng), ...shuffleWith(ids, rng).map(id => id + '~t'), ...shuffleWith(ids, rng).map(id => id + '~l')];
  return kinds.slice(0, pairCount);
}

function mahjongLayout(level) {
  if (level <= 2) {
    // 12 tiles (6 pairs): 4x2 base + 2x2 top
    return {
      cols: 8, rows: 4,
      slots: [
        [0, 0, 0], [2, 0, 0], [4, 0, 0], [6, 0, 0],
        [0, 2, 0], [2, 2, 0], [4, 2, 0], [6, 2, 0],
        [2, 0, 1], [4, 0, 1], [2, 2, 1], [4, 2, 1],
      ],
    };
  }
  if (level <= 5) {
    // 16 tiles (8 pairs): 4x3 base + 2x2 centered top
    return {
      cols: 8, rows: 6,
      slots: [
        [0, 0, 0], [2, 0, 0], [4, 0, 0], [6, 0, 0],
        [0, 2, 0], [2, 2, 0], [4, 2, 0], [6, 2, 0],
        [0, 4, 0], [2, 4, 0], [4, 4, 0], [6, 4, 0],
        [2, 1, 1], [4, 1, 1], [2, 3, 1], [4, 3, 1],
      ],
    };
  }
  if (level > 9) {
    const grid = (xs, ys, z) => ys.flatMap(y => xs.map(x => [x, y, z]));
    const five = [0, 2, 4, 6, 8];
    if (level <= 13) {
      // 28 tiles: 5x4 base with two raised columns
      return { cols: 10, rows: 8, slots: [...grid(five, [0, 2, 4, 6], 0), ...grid([2, 6], [0, 2, 4, 6], 1)] };
    }
    if (level <= 17) {
      // 36 tiles in three layers: 5x4 base, 3x4 middle, a spine of four on top
      return { cols: 10, rows: 8, slots: [...grid(five, [0, 2, 4, 6], 0), ...grid([2, 4, 6], [0, 2, 4, 6], 1), ...grid([4], [0, 2, 4, 6], 2)] };
    }
    // 48 tiles in three layers: 5x6 base, 3x4 middle, a spine and two wings on top
    return {
      cols: 10, rows: 12,
      slots: [...grid(five, [0, 2, 4, 6, 8, 10], 0), ...grid([2, 4, 6], [2, 4, 6, 8], 1), ...grid([4], [2, 4, 6, 8], 2), [2, 5, 2], [6, 5, 2]],
    };
  }
  // 20 tiles (10 pairs): 14 base + 6 centered top
  return {
    cols: 8, rows: 8,
    slots: [
      [0, 0, 0], [2, 0, 0], [4, 0, 0], [6, 0, 0],
      [0, 2, 0], [2, 2, 0], [4, 2, 0], [6, 2, 0],
      [0, 4, 0], [2, 4, 0], [4, 4, 0], [6, 4, 0],
      [2, 6, 0], [4, 6, 0],
      [2, 1, 1], [4, 1, 1], [2, 3, 1], [4, 3, 1], [2, 5, 1], [4, 5, 1],
    ],
  };
}

function isTileFree(tile, activeTiles) {
  let leftBlocked = false;
  let rightBlocked = false;
  for (const other of activeTiles) {
    if (other.id === tile.id) continue;
    // Anything on top blocks immediately
    if (other.z > tile.z && Math.abs(other.x - tile.x) < 2 && Math.abs(other.y - tile.y) < 2) {
      return false;
    }
    if (other.z === tile.z && Math.abs(other.y - tile.y) < 2) {
      if (other.x === tile.x - 2) leftBlocked = true;
      if (other.x === tile.x + 2) rightBlocked = true;
    }
  }
  return !leftBlocked || !rightBlocked;
}

// Deal the board backwards: keep taking two tiles that are free right now and
// give them one motif. Playing those pairs in the same order always clears it.
// If a deal ever runs out of free pairs (a tile left sitting on its own partner),
// throw it away and deal again, so no board is ever impossible.
function assignSolvableMotifs(slots, motifIds, rng) {
  let assigned = new Map();
  for (let attempt = 0; attempt < 200; attempt++) {
    const remaining = slots.map((s, idx) => ({ id: idx, x: s[0], y: s[1], z: s[2] }));
    assigned = new Map();
    let pairIdx = 0;
    let stuck = false;
    while (remaining.length >= 2) {
      const free = remaining.filter(t => isTileFree(t, remaining));
      if (free.length < 2) {
        stuck = true;
        break;
      }
      const [a, b] = shuffleWith(free, rng);
      const motif = motifIds[pairIdx % motifIds.length];
      pairIdx += 1;
      assigned.set(a.id, motif);
      assigned.set(b.id, motif);
      for (const pick of [a, b]) remaining.splice(remaining.findIndex(r => r.id === pick.id), 1);
    }
    if (!stuck) break;
  }

  return slots.map((s, idx) => ({
    id: idx, x: s[0], y: s[1], z: s[2],
    motif: assigned.get(idx) || motifIds[0],
    cleared: false,
  }));
}

export function mahjong(ctx) {
  const { root, level, rng, t, num, save, win } = ctx;
  const audio = makeWarmAudio();
  const layout = mahjongLayout(level);
  const saved = ctx.state?.kind === 'mahjong' && ctx.state.level === level ? ctx.state : null;

  function buildBoard() {
    const pairCount = layout.slots.length / 2;
    return assignSolvableMotifs(layout.slots, silkDeck(pairCount, rng), rng);
  }

  let tiles = saved?.tiles ? saved.tiles.map(item => ({ ...item })) : buildBoard();
  let selectedId = saved?.selectedId ?? null;
  // Pairs in the order they were taken, so any of them can be put back.
  let taken = Array.isArray(saved?.taken) ? saved.taken.filter(pair => Array.isArray(pair) &&
    pair.length === 2 && pair.every(id => tiles.some(item => item.id === id && item.cleared))) : [];
  let hintPair = null;
  let msg = null;
  let won = false;

  const shell = h('div', { class: 'hrt-shell hrt-mahjong', 'data-game': 'mahjong' });
  root.replaceChildren(shell);

  function persist() {
    save({ kind: 'mahjong', level, tiles, selectedId, taken });
  }

  function undo() {
    const pair = taken.pop();
    if (!pair || won) return;
    for (const item of tiles) if (pair.includes(item.id)) item.cleared = false;
    selectedId = null;
    hintPair = null;
    ctx.assist?.('undo');
    audio.tap();
    msg = ['آخرین جفت به صفحه برگشت.', 'The last pair is back on the board.'];
    persist();
    render();
  }

  function findMatchingFreePair() {
    const active = tiles.filter(item => !item.cleared);
    const free = active.filter(item => isTileFree(item, active));
    for (let i = 0; i < free.length; i++) {
      for (let j = i + 1; j < free.length; j++) {
        if (free[i].motif === free[j].motif) return [free[i].id, free[j].id];
      }
    }
    return null;
  }

  function shuffleRemaining() {
    const active = tiles.filter(item => !item.cleared);
    if (active.length < 2) return;
    const motifs = [];
    const counts = new Map();
    for (const item of active) counts.set(item.motif, (counts.get(item.motif) || 0) + 1);
    for (const [m, c] of counts.entries()) {
      for (let k = 0; k < Math.floor(c / 2); k++) motifs.push(m);
    }
    const shuffledMotifs = shuffleWith(motifs, Math.random);
    const fresh = assignSolvableMotifs(active.map(a => [a.x, a.y, a.z]), shuffledMotifs, Math.random);
    active.forEach((orig, idx) => { orig.motif = fresh[idx].motif; });
    selectedId = null;
    hintPair = null;
    audio.tap();
    msg = ['کاشی‌ها با نظم تازه چیده شدند!', 'Tiles gently reshuffled into a fresh layout!'];
    persist();
    render();
  }

  function render() {
    const active = tiles.filter(item => !item.cleared);
    const freeIds = new Set(active.filter(item => isTileFree(item, active)).map(item => item.id));
    const pairAvail = findMatchingFreePair();
    const pairsLeft = Math.floor(active.length / 2);

    const statusText = msg
      ? t(msg)
      : !pairAvail && active.length > 0
        ? t(['دیگر جفت آزادی نمانده — دکمهٔ چیدمان تازه را بزنید.', 'No open pairs left — tap Shuffle for a fresh layout.'])
        : selectedId != null
          ? t(['حالا کاشی هم‌نقش آزاد آن را انتخاب کنید.', 'Now tap its matching free silk tile.'])
          : t(['دو کاشی هم‌نقش با لبهٔ آزاد را لمس کنید.', 'Tap two matching silk tiles with a free edge.']);

    const board = h('div', {
      class: 'hrt-mj-board',
      dir: 'ltr',
      style: {
        '--mj-cols': String(layout.cols),
        '--mj-rows': String(layout.rows),
      },
      role: 'group',
      'aria-label': t(['صفحهٔ کاشی‌های ابریشم', 'Silk tiles board']),
    });

    let firstAssigned = false;
    // Sort by layer z then y then x so painting order is naturally 3D
    const sorted = active.slice().sort((a, b) => a.z - b.z || a.y - b.y || a.x - b.x);
    for (const tile of sorted) {
      const motif = silkTile(tile.motif);
      const free = freeIds.has(tile.id);
      const isSelected = selectedId === tile.id;
      const isHint = hintPair && hintPair.includes(tile.id);
      const isFirst = free && !firstAssigned;
      if (isFirst) firstAssigned = true;

      const leftPct = (tile.x / layout.cols) * 100;
      const topPct = (tile.y / layout.rows) * 100;
      const widthPct = (2 / layout.cols) * 100;
      const heightPct = (2 / layout.rows) * 100;

      const btn = h('button', {
        type: 'button',
        class: 'hrt-mj-tile'
          + (tile.z > 0 ? ' is-upper' : '')
          + (tile.z > 1 ? ' is-top' : '')
          + (motif.thread ? ' has-thread' : '')
          + (free ? ' is-free' : ' is-locked')
          + (isSelected ? ' is-selected' : '')
          + (isHint ? ' is-hint' : '')
          + (isFirst ? ' hrt-first' : ''),
        style: {
          left: leftPct + '%',
          top: topPct + '%',
          width: widthPct + '%',
          height: heightPct + '%',
          '--motif-accent': motif.accent,
          ...(motif.thread ? { '--thread': motif.thread.color } : {}),
        },
        'aria-pressed': free ? String(isSelected) : undefined,
        onClick: (ev) => {
          if (won) return;
          if (!free) {
            audio.soft();
            msg = ['این کاشی زیر یا بین کاشی‌های دیگر است — کاشی آزادتر را امتحان کنید.', 'That tile is tucked in — pick a bright tile with an open edge.'];
            render();
            return;
          }
          if (selectedId === tile.id) {
            selectedId = null;
            hintPair = null;
            audio.tap();
            msg = null;
            persist();
            render();
            return;
          }
          if (selectedId == null) {
            selectedId = tile.id;
            hintPair = hintPair && hintPair.includes(tile.id) ? hintPair.filter(id => id !== tile.id) : null;
            audio.tap();
            msg = [motif.fa + ' انتخاب شد — جفت آن را پیدا کنید.', `${motif.en} selected — now tap its match.`];
            persist();
            render();
            return;
          }
          hintPair = null;
          const prev = tiles.find(item => item.id === selectedId && !item.cleared);
          if (prev && prev.motif === tile.motif) {
            prev.cleared = true;
            tile.cleared = true;
            taken.push([prev.id, tile.id]);
            selectedId = null;
            audio.chime();
            burstEl(ctx, ev.currentTarget, 'spark');
            const leftCount = tiles.filter(item => !item.cleared).length;
            if (leftCount === 0) {
              won = true;
              audio.sparkle();
              msg = ['آفرین! همهٔ کاشی‌های ابریشم جمع شدند!', 'Wonderful! Every silk tile has been cleared!'];
              render();
              win({ score: layout.slots.length * 5 });
            } else {
              msg = ['جفت ' + motif.fa + ' برداشته شد!', `${motif.en} pair cleared!`];
              persist();
              render();
            }
          } else {
            selectedId = tile.id;
            ctx.assist?.('miss');
            audio.soft();
            msg = ['نقش‌ها متفاوت بودند — اکنون ' + motif.fa + ' انتخاب شده است.', `Different motifs — now ${motif.en} is selected.`];
            persist();
            render();
          }
        },
      },
        svgArt('0 0 48 48', 'hrt-mj-svg', motif.svg),
        h('span', { class: 'hrt-mj-name' }, t([motif.fa, motif.en])),
        motif.thread && h('span', { class: 'hrt-mj-thread', 'aria-hidden': 'true' }, motif.thread.sign),
        motif.thread && h('span', { class: 'sr-only' }, t([motif.thread.fa, motif.thread.en])),
      );
      board.append(btn);
    }

    shell.replaceChildren(
      h('div', { class: 'hrt-meta-row' },
        h('span', { class: 'hrt-pill' }, t(['جفت‌های باقی‌مانده: ', 'Pairs left: ']) + num(pairsLeft)),
      ),
      h('p', { class: 'hrt-status', role: 'status' }, statusText),
      board,
      h('div', { class: 'hrt-actions' },
        h('button', {
          type: 'button',
          class: 'hrt-btn hrt-btn-ghost',
          onClick: () => {
            const pair = findMatchingFreePair();
            if (pair) {
              hintPair = pair;
              selectedId = null;
              ctx.assist?.('hint');
              audio.tap();
              const m = silkTile(tiles.find(y => y.id === pair[0])?.motif);
              msg = ['راهنما: جفت ' + (m ? m.fa : '') + ' با حاشیهٔ طلایی مشخص شد.', `Hint: Matching ${m ? m.en : ''} pair highlighted in gold.`];
              render();
            } else {
              shuffleRemaining();
            }
          },
        }, t(['راهنما', 'Gentle Hint'])),
        h('button', {
          type: 'button',
          class: 'hrt-btn hrt-btn-ghost',
          onClick: shuffleRemaining,
        }, t(['چیدمان تازه', 'Shuffle'])),
        h('button', {
          type: 'button',
          class: 'hrt-btn hrt-btn-ghost hrt-mj-undo',
          disabled: !taken.length || won,
          onClick: undo,
        }, t(['برگردان', 'Undo'])),
      ),
    );
  }

  render();
  return () => audio.close();
}

// ============================================================================
// 3. CARPET — Persian Loom / قالیبافی شیراز
// ============================================================================

const YARNS = [
  { id: 'crimson', fa: 'اناری', en: 'Crimson', bg: '#a62639', fg: '#ffffff', mark: '◆' },
  { id: 'lapis', fa: 'لاجوردی', en: 'Lapis', bg: '#1c4b82', fg: '#ffffff', mark: '●' },
  { id: 'turquoise', fa: 'فیروزه‌ای', en: 'Turquoise', bg: '#127875', fg: '#ffffff', mark: '✦' },
  { id: 'saffron', fa: 'زعفرانی', en: 'Saffron', bg: '#e3ad32', fg: '#241400', mark: '▲' },
  { id: 'cream', fa: 'ابریشمی', en: 'Cream', bg: '#efe1be', fg: '#241400', mark: '○' },
];

function carpetConfig(level) {
  if (level <= 2) return { rows: 4, cols: 4, colorCount: 3 };
  if (level <= 5) return { rows: 5, cols: 4, colorCount: 4 };
  if (level <= 9) return { rows: 6, cols: 6, colorCount: 5 };
  if (level <= 13) return { rows: 8, cols: 6, colorCount: 5, knots: 4 };
  if (level <= 17) return { rows: 8, cols: 8, colorCount: 5, knots: 6 };
  return { rows: 10, cols: 8, colorCount: 5, knots: 9 };
}

function buildCarpetPattern(rows, cols, palette, rng, knots = 2) {
  const half = cols / 2;
  const grid = Array.from({ length: rows }, () => Array(half).fill(palette[0]));
  const style = Math.floor(rng() * 3);
  const c0 = palette[0], c1 = palette[1], c2 = palette[2 % palette.length];
  const c3 = palette[3 % palette.length], c4 = palette[4 % palette.length];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < half; c++) {
      const border = r === 0 || r === rows - 1 || c === 0;
      const distCenter = Math.abs(r - (rows - 1) / 2) + Math.abs(c - (half - 0.5));
      if (style === 0) {
        // Classic Shiraz medallion + frame
        if (border) grid[r][c] = (r + c) % 2 === 0 ? c0 : c1;
        else if (distCenter < 1.2) grid[r][c] = c2;
        else grid[r][c] = c3;
      } else if (style === 1) {
        // Stepped chevron bands
        const idx = (r + c) % palette.length;
        grid[r][c] = palette[idx];
      } else {
        // Garden tiles & jewel center
        if (r === 0 || r === rows - 1) grid[r][c] = c === 0 ? c1 : c2;
        else if (c === half - 1) grid[r][c] = r % 2 === 0 ? c0 : c4;
        else grid[r][c] = (r + c) % 2 === 0 ? c3 : c1;
      }
    }
  }
  // Vary a few inner knots so no two carpets match. Larger carpets get more,
  // which keeps the mirror from being read off a simple repeating rule.
  for (let k = 0; k < knots; k++) {
    const r = Math.floor(rng() * rows);
    const c = Math.floor(rng() * half);
    grid[r][c] = palette[Math.floor(rng() * palette.length)];
  }
  return grid;
}

export function carpet(ctx) {
  const { root, level, rng, t, num, save, win } = ctx;
  const audio = makeWarmAudio();
  const cfg = carpetConfig(level);
  const half = cfg.cols / 2;
  const saved = ctx.state?.kind === 'carpet' && ctx.state.level === level ? ctx.state : null;

  const palette = saved?.palette || shuffleWith(YARNS.map(y => y.id), rng).slice(0, cfg.colorCount);
  const leftPattern = saved?.leftPattern || buildCarpetPattern(cfg.rows, cfg.cols, palette, rng, cfg.knots);
  const woven = saved?.woven
    ? saved.woven.map(row => row.slice())
    : Array.from({ length: cfg.rows }, () => Array(half).fill(null));
  let activeYarn = saved?.activeYarn || palette[0];
  let hintCell = null;
  let msg = null;
  let won = false;

  const shell = h('div', { class: 'hrt-shell hrt-carpet', 'data-game': 'carpet' });
  root.replaceChildren(shell);

  function targetFor(r, rightCol) {
    return leftPattern[r][half - 1 - rightCol];
  }

  function countCorrect() {
    let good = 0;
    for (let r = 0; r < cfg.rows; r++) {
      for (let c = 0; c < half; c++) {
        if (woven[r][c] === targetFor(r, c)) good += 1;
      }
    }
    return good;
  }

  function persist() {
    save({ kind: 'carpet', level, palette, leftPattern, woven, activeYarn });
  }

  function render() {
    const total = cfg.rows * half;
    const matched = countCorrect();
    const complete = matched === total;

    const statusText = msg
      ? t(msg)
      : complete
        ? t(['آفرین! قالی زیبای شما کامل بافته شد!', 'Magnificent! Your Persian carpet is woven in harmony!'])
        : t([
          'رنگی را برگزینید و خانه‌های سمت راست را قرینهٔ سمت چپ ببافید.',
          'Pick a yarn spool or tap right-side squares to mirror the left side.',
        ]);

    const loomGrid = h('div', {
      class: 'hrt-loom-grid',
      dir: 'ltr',
      style: { '--loom-cols': String(cfg.cols), '--loom-half': String(half) },
    });

    let firstAssigned = false;
    for (let r = 0; r < cfg.rows; r++) {
      for (let c = 0; c < cfg.cols; c++) {
        const isLeft = c < half;
        if (isLeft) {
          const yId = leftPattern[r][c];
          const yarn = YARNS.find(y => y.id === yId) || YARNS[0];
          loomGrid.append(h('div', {
            class: 'hrt-knot is-model' + (c === half - 1 ? ' is-seam-left' : ''),
            style: { backgroundColor: yarn.bg, color: yarn.fg },
            'aria-hidden': 'true',
          }, h('span', { class: 'hrt-knot-mark' }, yarn.mark)));
        } else {
          const rc = c - half;
          const curId = woven[r][rc];
          const yarn = curId ? YARNS.find(y => y.id === curId) : null;
          const isMatch = curId != null && curId === targetFor(r, rc);
          const isHint = hintCell && hintCell[0] === r && hintCell[1] === rc;
          const isFirst = !firstAssigned;
          if (isFirst) firstAssigned = true;

          const cellLabel = yarn
            ? t([yarn.fa, yarn.en])
            : t(['خالی', 'Empty']);
          loomGrid.append(h('button', {
            type: 'button',
            class: 'hrt-knot is-weave'
              + (rc === 0 ? ' is-seam-right' : '')
              + (yarn ? ' is-woven' : ' is-empty')
              + (isMatch ? ' is-matched' : '')
              + (isHint ? ' is-hint' : '')
              + (isFirst ? ' hrt-first' : ''),
            style: yarn ? { backgroundColor: yarn.bg, color: yarn.fg } : {},
            onClick: (ev) => {
              if (won) return;
              hintCell = null;
              let nextColor = activeYarn;
              if (woven[r][rc] === activeYarn) {
                const idx = palette.indexOf(activeYarn);
                nextColor = palette[(idx + 1) % palette.length];
              }
              woven[r][rc] = nextColor;
              const nowMatch = nextColor === targetFor(r, rc);
              if (nowMatch) {
                audio.chime();
                burstEl(ctx, ev.currentTarget, 'spark');
              } else {
                audio.tap();
              }
              const newCount = countCorrect();
              if (newCount === total) {
                won = true;
                audio.sparkle();
                msg = ['آفرین! قالی زیبای شیراز کامل شد!', 'Beautiful! Your symmetrical Persian carpet is complete!'];
                persist();
                render();
                win({ score: total * 5 });
              } else {
                msg = nowMatch
                  ? ['گرهٔ زیبا و هماهنگ بافته شد!', 'A lovely mirrored knot!']
                  : ['نخ بافته شد — دوباره لمس کنید تا رنگ بعدی بیاید.', 'Thread woven — tap again or choose another yarn spool.'];
                persist();
                render();
              }
            },
          },
            h('span', { class: 'hrt-knot-mark', 'aria-hidden': 'true' }, yarn ? yarn.mark : '·'),
            h('span', { class: 'sr-only' }, t([`ردیف ${num(r + 1)} ستون ${num(rc + 1)} `, `Row ${num(r + 1)} Column ${num(rc + 1)} `]) + cellLabel),
          ));
        }
      }
    }

    const spools = h('div', {
      class: 'hrt-spools',
      role: 'group',
      'aria-label': t(['دوک‌های نخ رنگارنگ', 'Yarn spools']),
    }, ...palette.map(yId => {
      const yarn = YARNS.find(y => y.id === yId) || YARNS[0];
      const active = activeYarn === yId;
      return h('button', {
        type: 'button',
        class: 'hrt-spool' + (active ? ' is-active' : ''),
        'aria-pressed': String(active),
        onClick: () => {
          activeYarn = yId;
          audio.tap();
          persist();
          render();
        },
      },
        h('span', {
          class: 'hrt-spool-swatch',
          style: { backgroundColor: yarn.bg, color: yarn.fg },
          'aria-hidden': 'true',
        }, yarn.mark),
        h('span', { class: 'hrt-spool-name' }, t([yarn.fa, yarn.en])),
      );
    }));

    shell.replaceChildren(
      h('div', { class: 'hrt-meta-row' },
        h('span', { class: 'hrt-pill' }, t(['گره‌های هماهنگ: ', 'Woven: ']) + num(matched) + ' / ' + num(total)),
      ),
      h('p', { class: 'hrt-status', role: 'status' }, statusText),
      h('div', { class: 'hrt-loom-frame' + (complete ? ' is-complete' : '') },
        h('div', { class: 'hrt-loom-fringe', 'aria-hidden': 'true' }),
        loomGrid,
        h('div', { class: 'hrt-loom-fringe', 'aria-hidden': 'true' }),
      ),
      spools,
      h('div', { class: 'hrt-actions' },
        h('button', {
          type: 'button',
          class: 'hrt-btn hrt-btn-ghost',
          disabled: won,
          onClick: () => {
            if (won) return;
            for (let r = 0; r < cfg.rows; r++) {
              for (let c = 0; c < half; c++) {
                const need = targetFor(r, c);
                if (woven[r][c] !== need) {
                  woven[r][c] = need;
                  activeYarn = need;
                  hintCell = [r, c];
                  ctx.assist?.('hint');
                  audio.chime();
                  if (countCorrect() === total) {
                    won = true;
                    audio.sparkle();
                    msg = ['آفرین! قالی زیبای شما کامل شد!', 'Wonderful! Your Persian carpet is complete!'];
                    persist();
                    render();
                    win({ score: total * 5 });
                  } else {
                    const y = YARNS.find(x => x.id === need);
                    msg = ['یک گرهٔ ' + (y ? y.fa : '') + ' برای شما بافته شد.', `Wove one ${y ? y.en : ''} thread for you.`];
                    persist();
                    render();
                  }
                  return;
                }
              }
            }
          },
        }, t(['بافتن یک گره (راهنما)', 'Weave One Thread (Hint)'])),
      ),
    );
  }

  render();
  return () => audio.close();
}

// ============================================================================
// 4. PROVERBS — Sweet Proverbs / ضرب‌المثل‌های شیرین
// ============================================================================

const PROVERBS = [
  {
    startFa: 'قطره قطره جمع گردد', endFa: 'وانگهی دریا شود',
    startEn: 'Drop by drop it gathers', endEn: 'until it becomes a sea.',
    wrong: [['بهار نمی‌شود', 'spring does not arrive.'], ['صدا ندارد', 'makes no sound.']],
    noteFa: 'کارهای کوچک و پیوسته، آرام‌آرام نتیجهٔ بزرگ می‌سازند.',
    noteEn: 'Small, steady acts gently build something vast.',
  },
  {
    startFa: 'با یک گل', endFa: 'بهار نمی‌شود',
    startEn: 'With a single flower', endEn: 'spring does not arrive.',
    wrong: [['وانگهی دریا شود', 'until it becomes a sea.'], ['می‌شمارند', 'they count them all.']],
    noteFa: 'یک نشانهٔ کوچک به‌تنهایی بس نیست؛ همه‌چیز در کنار هم زیباست.',
    noteEn: 'One sign alone is just the beginning of the season.',
  },
  {
    startFa: 'از تو حرکت', endFa: 'از خدا برکت',
    startEn: 'From you the effort', endEn: 'from God the blessing.',
    wrong: [['برفش بیشتر', 'the more snow it holds.'], ['می‌گندد', 'it grows stale.']],
    noteFa: 'وقتی با دلِ روشن گام برداریم، برکت هم همراه ما می‌شود.',
    noteEn: 'When we take a hopeful step, blessings meet us on the way.',
  },
  {
    startFa: 'پشت هر شبِ سیاه', endFa: 'سپیده‌ای هست',
    startEn: 'Behind every dark night', endEn: 'there is a dawn.',
    wrong: [['صدا ندارد', 'there is no sound.'], ['به مسجد حرام است', 'belongs at home first.']],
    noteFa: 'سختی‌ها همیشگی نیستند و همیشه روشنایی در راه است.',
    noteEn: 'Every quiet night opens gently into morning light.',
  },
  {
    startFa: 'جوجه را آخر پاییز', endFa: 'می‌شمارند',
    startEn: 'They count the chicks', endEn: 'at the end of autumn.',
    wrong: [['وانگهی دریا شود', 'until it becomes a sea.'], ['توانستن است', 'is to be able.']],
    noteFa: 'ارزش هر کار را در پایان و ثمره‌اش می‌سنجند.',
    noteEn: 'Wait patiently to see the full harvest of your care.',
  },
  {
    startFa: 'کوه به کوه نمی‌رسد', endFa: 'آدم به آدم می‌رسد',
    startEn: 'Mountain never meets mountain', endEn: 'but person meets person.',
    wrong: [['بهار نمی‌شود', 'spring does not come.'], ['برِ شیرین دارد', 'bears sweet fruit.']],
    noteFa: 'دنیا کوچک است و دل‌های مهربان دوباره به هم می‌رسند.',
    noteEn: 'The world is small, and paths gently cross again.',
  },
  {
    startFa: 'دیر رسیدن', endFa: 'بهتر از هرگز نرسیدن است',
    startEn: 'Arriving late', endEn: 'is better than never arriving.',
    wrong: [['آدم به آدم می‌رسد', 'person meets person.'], ['می‌گندد', 'grows stale.']],
    noteFa: 'آرام و با طمأنینه رفتن بهتر از عجله است.',
    noteEn: 'Unrushed steps still bring us safely home.',
  },
  {
    startFa: 'صبر تلخ است', endFa: 'ولیکن برِ شیرین دارد',
    startEn: 'Patience is bitter', endEn: 'yet its fruit is sweet.',
    wrong: [['صدا ندارد', 'makes no sound.'], ['تشنه لبان می‌گردیم', 'we wander thirsty.']],
    noteFa: 'شکیبایی در نهایت شیرین‌ترین میوه‌ها را به بار می‌آورد.',
    noteEn: 'Gentle patience ripens into the sweetest reward.',
  },
  {
    startFa: 'یک دست', endFa: 'صدا ندارد',
    startEn: 'One hand alone', endEn: 'makes no sound.',
    wrong: [['سپیده‌ای هست', 'there is a dawn.'], ['از خدا برکت', 'from God the blessing.']],
    noteFa: 'همدلی و همکاری کارها را آسان و دلنشین می‌کند.',
    noteEn: 'Together, our hands create warmth and harmony.',
  },
  {
    startFa: 'هر که بامش بیش', endFa: 'برفش بیشتر',
    startEn: 'The wider the roof', endEn: 'the more snow it holds.',
    wrong: [['بهار نمی‌شود', 'spring does not arrive.'], ['می‌شمارند', 'they count them.']],
    noteFa: 'هرچه دارایی و مسئولیت بیشتر باشد، رسیدگی بیشتری می‌طلبد.',
    noteEn: 'Greater abundance naturally brings greater care.',
  },
  {
    startFa: 'آب که یک جا بماند', endFa: 'می‌گندد',
    startEn: 'Water that stands still', endEn: 'grows stale.',
    wrong: [['وانگهی دریا شود', 'becomes a sea.'], ['گنج میسر نمی‌شود', 'no treasure is won.']],
    noteFa: 'پویایی، حرکت و تازگی جان را زنده نگه می‌دارد.',
    noteEn: 'Gentle movement keeps both streams and spirits fresh.',
  },
  {
    startFa: 'چراغی که به خانه رواست', endFa: 'به مسجد حرام است',
    startEn: 'The lamp needed at home', endEn: 'should not be given away first.',
    wrong: [['برفش بیشتر', 'holds more snow.'], ['آدم به آدم می‌رسد', 'meets another person.']],
    noteFa: 'نخست باید هوای خانه و عزیزان خود را داشت.',
    noteEn: 'Begin your kindness with those closest to your hearth.',
  },
  {
    startFa: 'نابرده رنج', endFa: 'گنج میسر نمی‌شود',
    startEn: 'Without taking pains', endEn: 'treasure is never won.',
    wrong: [['صدا ندارد', 'makes no sound.'], ['سپیده‌ای هست', 'a dawn appears.']],
    noteFa: 'ارزش هر دستاورد زیبا در مهر و کوششی است که برایش گذاشته‌ایم.',
    noteEn: 'Every lasting treasure is shaped by patient care.',
  },
  {
    startFa: 'تا نباشد چیزکی', endFa: 'مردم نگویند چیزها',
    startEn: 'Where there is not a spark', endEn: 'people do not speak of fire.',
    wrong: [['بهار نمی‌شود', 'spring does not come.'], ['تا کامروا باشی', 'you will prosper.']],
    noteFa: 'در پسِ هر گفت‌وگویی، ردی کوچک از واقعیت نهفته است.',
    noteEn: 'Every rumor usually begins from a tiny ember.',
  },
  {
    startFa: 'از دل برود', endFa: 'هر آنکه از دیده برفت',
    startEn: 'Out of sight', endEn: 'gently slips from the heart.',
    wrong: [['برِ شیرین دارد', 'has sweet fruit.'], ['از پر کردن است', 'comes from practice.']],
    noteFa: 'دیدار و احوال‌پرسی، مهر میان عزیزان را همیشه زنده نگه می‌دارد.',
    noteEn: 'A visit or warm call keeps loved ones close.',
  },
  {
    startFa: 'کار نیکو کردن', endFa: 'از پر کردن است',
    startEn: 'Doing a craft well', endEn: 'comes from steady practice.',
    wrong: [['از خدا برکت', 'from God the blessing.'], ['نشانهٔ نزدن است', 'means not throwing it.']],
    noteFa: 'با تمرین آرام و تکرار، دست‌ها به استادی می‌رسند.',
    noteEn: 'Skill blooms naturally through calm repetition.',
  },
  {
    startFa: 'خواستن', endFa: 'توانستن است',
    startEn: 'To truly wish it', endEn: 'is to be able.',
    wrong: [['می‌گندد', 'grows stale.'], ['می‌شمارند', 'they count them.']],
    noteFa: 'همت و امید دل، راه را هموار می‌کند.',
    noteEn: 'A willing heart finds its gentle way forward.',
  },
  {
    startFa: 'مهمان حبیب', endFa: 'خداست',
    startEn: 'A guest is the beloved', endEn: 'friend of God.',
    wrong: [['سپیده‌ای هست', 'dawn of morning.'], ['وانگهی دریا شود', 'stream to the sea.']],
    noteFa: 'در فرهنگ ایرانی، آمدن مهمان مایهٔ شادی و برکت خانه است.',
    noteEn: 'In Persian hospitality, every guest brings warmth and blessing.',
  },
  {
    startFa: 'پایت را به اندازهٔ', endFa: 'گلیمت دراز کن',
    startEn: 'Stretch your feet', endEn: 'to the length of your rug.',
    wrong: [['برفش بیشتر', 'for a wider roof.'], ['گنج میسر نمی‌شود', 'for hidden treasure.']],
    noteFa: 'قناعت و اندازه‌نگه‌داشتن مایهٔ آرامش خیال است.',
    noteEn: 'Living within your cozy rug brings peace of mind.',
  },
  {
    startFa: 'هر که طاووس خواهد', endFa: 'جور هندوستان کشد',
    startEn: 'Whoever desires the peacock', endEn: 'bears the journey to India.',
    wrong: [['صدا ندارد', 'makes no sound.'], ['آدم به آدم می‌رسد', 'meets another friend.']],
    noteFa: 'برای رسیدن به چیزهای ارزشمند، سختیِ راه را به جان می‌خریم.',
    noteEn: 'Wondrous beauty is worth the long, patient journey.',
  },
  {
    startFa: 'دوست آن باشد که گیرد', endFa: 'دست دوست در پریشان‌حالی',
    startEn: 'A true friend is one who', endEn: 'holds your hand in hard times.',
    wrong: [['بهار نمی‌شود', 'brings spring alone.'], ['به مسجد حرام است', 'stays by the lamp.']],
    noteFa: 'دوست راستین در روزهای سخت کنار ما می‌ایستد (سعدی).',
    noteEn: 'True friendship shines brightest when we need comfort most (Sa‘di).',
  },
  {
    startFa: 'سنگ بزرگ', endFa: 'نشانهٔ نزدن است',
    startEn: 'Picking too huge a stone', endEn: 'means you will not throw it.',
    wrong: [['توانستن است', 'is to be able.'], ['از پر کردن است', 'comes from practice.']],
    noteFa: 'وعده‌های کوچک و شدنی بهتر از حرف‌های بزرگِ ناتمام است.',
    noteEn: 'Simple, honest promises beat grand ones never kept.',
  },
  {
    startFa: 'آب در کوزه و ما', endFa: 'تشنه لبان می‌گردیم',
    startEn: 'Water is in the pitcher', endEn: 'while we wander thirsty.',
    wrong: [['می‌شمارند', 'as autumn ends.'], ['جور هندوستان کشد', 'on a distant road.']],
    noteFa: 'گاهی آنچه می‌جوییم همین نزدیکی، در خانهٔ خودمان است (حافظ).',
    noteEn: 'Often what we seek is resting right beside us (Hafez).',
  },
  {
    startFa: 'سحرخیز باش', endFa: 'تا کامروا باشی',
    startEn: 'Rise with the dawn', endEn: 'and fortune will greet you.',
    wrong: [['گلیمت دراز کن', 'and stretch your rug.'], ['مردم نگویند چیزها', 'before people speak.']],
    noteFa: 'صبح زود و هوای تازه، روز را پر از آرامش و برکت می‌کند.',
    noteEn: 'Early morning quiet brings clarity and good cheer.',
  },
  {
    startFa: 'کار امروز را', endFa: 'به فردا میفکن',
    startEn: 'Today’s work', endEn: 'do not leave for tomorrow.',
    wrong: [['به باد بسپار', 'leave to the wind.'], ['از یاد ببر', 'put out of mind.']],
    noteFa: 'کاری را که امروز می‌توان کرد، امروز باید کرد.',
    noteEn: 'What can be done today is best done today.',
  },
  {
    startFa: 'زبان سرخ', endFa: 'سرِ سبز می‌دهد بر باد',
    startEn: 'A red tongue', endEn: 'costs the green head.',
    wrong: [['دل را شاد می‌کند', 'gladdens the heart.'], ['راه را کوتاه می‌کند', 'shortens the road.']],
    noteFa: 'سخنِ نسنجیده می‌تواند برای گوینده‌اش دردسر بسازد.',
    noteEn: 'Careless words can bring trouble on the one who speaks them.',
  },
  {
    startFa: 'عجله', endFa: 'کارِ شیطان است',
    startEn: 'Haste', endEn: 'is the devil’s work.',
    wrong: [['کلیدِ هر در است', 'is the key to every door.'], ['نشانهٔ دانایی است', 'is a sign of wisdom.']],
    noteFa: 'کارِ خوب آرامش و حوصله می‌خواهد.',
    noteEn: 'Good work asks for calm and patience.',
  },
  {
    startFa: 'از این ستون به آن ستون', endFa: 'فرج است',
    startEn: 'From this pillar to that pillar', endEn: 'there is relief.',
    wrong: [['راه دراز است', 'the way is long.'], ['سایه نیست', 'there is no shade.']],
    noteFa: 'تا لحظهٔ آخر امیدِ گشایش هست.',
    noteEn: 'Until the very last moment there is hope of a way through.',
  },
  {
    startFa: 'ماهی را هر وقت از آب بگیری', endFa: 'تازه است',
    startEn: 'Whenever you take a fish from the water', endEn: 'it is fresh.',
    wrong: [['شور است', 'it is salty.'], ['خواب است', 'it is asleep.']],
    noteFa: 'برای شروعِ کارِ خوب هیچ‌وقت دیر نیست.',
    noteEn: 'It is never too late to begin something good.',
  },
  {
    startFa: 'شنیدن', endFa: 'کی بود مانندِ دیدن',
    startEn: 'Hearing', endEn: 'is never the same as seeing.',
    wrong: [['همیشه بس است', 'is always enough.'], ['کارِ گوش نیست', 'is not the ear’s work.']],
    noteFa: 'هیچ تعریفی جای دیدن با چشمِ خود را نمی‌گیرد.',
    noteEn: 'No description takes the place of seeing with your own eyes.',
  },
  {
    startFa: 'هر سخن وقتی و', endFa: 'هر نکته مکانی دارد',
    startEn: 'Every word has its time', endEn: 'and every point its place.',
    wrong: [['هر کوچه نامی دارد', 'and every lane its name.'], ['هر شب ماهی دارد', 'and every night its moon.']],
    noteFa: 'سخنِ خوب را باید در جا و زمانِ درست گفت.',
    noteEn: 'Even a good word wants the right moment and the right place.',
  },
  {
    startFa: 'آشپز که دو تا شد', endFa: 'آش یا شور می‌شود یا بی‌نمک',
    startEn: 'When there are two cooks', endEn: 'the soup turns out too salty or with no salt at all.',
    wrong: [['سفره رنگین‌تر می‌شود', 'the table grows richer.'], ['آش زودتر می‌پزد', 'the soup cooks sooner.']],
    noteFa: 'هر کار یک مسئولِ روشن می‌خواهد.',
    noteEn: 'Every job needs one person clearly in charge.',
  },
  {
    startFa: 'با حلوا حلوا گفتن', endFa: 'دهان شیرین نمی‌شود',
    startEn: 'Saying “halva, halva”', endEn: 'does not sweeten the mouth.',
    wrong: [['مهمان سیر می‌شود', 'fills the guest.'], ['دیگ به جوش می‌آید', 'brings the pot to the boil.']],
    noteFa: 'حرف زدن جای عمل کردن را نمی‌گیرد.',
    noteEn: 'Talking about a thing is not the same as doing it.',
  },
  {
    startFa: 'گر صبر کنی', endFa: 'ز غوره حلوا سازی',
    startEn: 'If you are patient', endEn: 'you will make halva from sour grapes.',
    wrong: [['باران می‌بارد', 'the rain will fall.'], ['راه گم می‌شود', 'the road is lost.']],
    noteFa: 'با شکیبایی، حتی چیزِ ترش هم شیرین می‌شود.',
    noteEn: 'With patience, even what is sour turns sweet.',
  },
  {
    startFa: 'ادبِ مرد', endFa: 'به ز دولتِ اوست',
    startEn: 'A person’s courtesy', endEn: 'is worth more than their wealth.',
    wrong: [['در جیبِ اوست', 'is in their pocket.'], ['از همسایهٔ اوست', 'comes from their neighbour.']],
    noteFa: 'رفتارِ نیک از دارایی ارزشمندتر است.',
    noteEn: 'Good manners are worth more than riches.',
  },
  {
    startFa: 'تو نیکی می‌کن و در دجله انداز', endFa: 'که ایزد در بیابانت دهد باز',
    startEn: 'Do a kindness and cast it into the Tigris', endEn: 'for God will return it to you in the desert.',
    wrong: [['که ماهی آن را می‌برد', 'for a fish will carry it off.'], ['که آب از سرچشمه گل‌آلود است', 'for the water is muddy at the spring.']],
    noteFa: 'نیکیِ بی‌چشمداشت روزی به خودِ آدم بازمی‌گردد.',
    noteEn: 'A kindness done without counting comes back when it is needed most.',
  },
  {
    startFa: 'مرغِ همسایه', endFa: 'غاز است',
    startEn: 'The neighbour’s hen', endEn: 'is a goose.',
    wrong: [['بی‌پر است', 'has no feathers.'], ['همیشه خواب است', 'is always asleep.']],
    noteFa: 'آنچه دیگران دارند اغلب بهتر از آنچه هست به چشم می‌آید.',
    noteEn: 'What others have often looks better than it really is.',
  },
  {
    startFa: 'کبوتر با کبوتر', endFa: 'باز با باز',
    startEn: 'Pigeon with pigeon', endEn: 'hawk with hawk.',
    wrong: [['شب با ماه', 'night with the moon.'], ['کوه با باد', 'mountain with the wind.']],
    noteFa: 'هر کس با هم‌فکر و هم‌دلِ خود خوش‌تر است.',
    noteEn: 'People are happiest among those who are like them.',
  },
  {
    startFa: 'دو صد گفته', endFa: 'چون نیم کردار نیست',
    startEn: 'Two hundred words', endEn: 'are not worth half a deed.',
    wrong: [['چون یک لبخند نیست', 'are not worth one smile.'], ['در یک دفتر نیست', 'do not fit in one notebook.']],
    noteFa: 'یک کارِ کوچک از حرف‌های بسیار باارزش‌تر است.',
    noteEn: 'One small deed outweighs a great many words.',
  },
  {
    startFa: 'دانا هم داند و هم پرسد', endFa: 'نادان نداند و نپرسد',
    startEn: 'The wise know and still ask', endEn: 'the foolish neither know nor ask.',
    wrong: [['نادان همیشه خندد', 'the foolish always laugh.'], ['دریا هرگز نخشکد', 'the sea never runs dry.']],
    noteFa: 'پرسیدن نشانهٔ دانایی است، نه نادانی.',
    noteEn: 'Asking is a sign of wisdom, never of ignorance.',
  },
];

export function proverbs(ctx) {
  const { root, level, rng, t, num, save, win } = ctx;
  const audio = makeWarmAudio();
  const saved = ctx.state?.kind === 'proverbs' && ctx.state.level === level ? ctx.state : null;

  // Three stages. First: five sayings with three endings each. Then six sayings
  // with a fourth ending borrowed from a real proverb. Last: seven sayings, and
  // every other one is turned round, so the ending is given and the opening is
  // recalled from four real openings.
  const tier = level <= 5 ? 0 : level <= 13 ? 1 : 2;
  const turned = index => tier === 2 && index % 2 === 1;

  function makeOrder() {
    return shuffleWith(PROVERBS.map((_, i) => i), rng).slice(0, 5 + tier);
  }

  function makeChoices(pIdx, backwards) {
    const p = PROVERBS[pIdx];
    const others = shuffleWith(PROVERBS.map((_, i) => i).filter(i => i !== pIdx), rng);
    if (backwards) {
      return shuffleWith([
        { id: 'right', fa: p.startFa, en: p.startEn, correct: true },
        ...others.slice(0, 3).map((i, k) => ({ id: 'w' + k, fa: PROVERBS[i].startFa, en: PROVERBS[i].startEn, correct: false })),
      ], rng);
    }
    const items = [
      { id: 'right', fa: p.endFa, en: p.endEn, correct: true },
      { id: 'w0', fa: p.wrong[0][0], en: p.wrong[0][1], correct: false },
      { id: 'w1', fa: p.wrong[1][0], en: p.wrong[1][1], correct: false },
    ];
    if (tier > 0) items.push({ id: 'w2', fa: PROVERBS[others[0]].endFa, en: PROVERBS[others[0]].endEn, correct: false });
    return shuffleWith(items, rng);
  }

  const order = saved?.order || makeOrder();
  let step = saved?.step ?? 0;
  // A board saved before this stage existed keeps the kind of question it had.
  let backwards = saved ? !!saved.backwards : turned(step);
  let choices = saved?.choices || makeChoices(order[step], backwards);
  let tried = saved?.tried ? saved.tried.slice() : [];
  let solved = !!saved?.solved;
  let msg = null;
  let won = false;

  const shell = h('div', { class: 'hrt-shell hrt-proverbs', 'data-game': 'proverbs' });
  root.replaceChildren(shell);

  function persist() {
    save({ kind: 'proverbs', level, order, step, choices, tried, solved, backwards });
  }

  function render() {
    const p = PROVERBS[order[step]];
    const rtl = isRtl();

    const statusText = msg
      ? t(msg)
      : solved
        ? t([p.noteFa, p.noteEn])
        : backwards
          ? t(['این ضرب‌المثل با کدام آغاز شروع می‌شود؟', 'Which opening begins this proverb?'])
          : t(['کدام پایان این ضرب‌المثل شیرین را کامل می‌کند؟', 'Which ending completes this beloved Persian proverb?']);

    const card = h('div', { class: 'hrt-proverb-card' + (solved ? ' is-solved' : '') },
      h('div', { class: 'hrt-meta-row' },
        h('span', { class: 'hrt-pill' }, t(['ضرب‌المثل ', 'Proverb ']) + num(step + 1) + ' / ' + num(order.length)),
      ),
      h('p', { class: 'hrt-proverb-fa', lang: 'fa', dir: 'rtl' },
        solved ? '«' + p.startFa + '، ' + p.endFa + '»' : backwards ? '«… ' + p.endFa + '»' : '«' + p.startFa + ' …»'),
      !rtl && h('p', { class: 'hrt-proverb-en', lang: 'en', dir: 'ltr' },
        solved ? '“' + p.startEn + ' — ' + p.endEn + '”' : backwards ? '“… ' + p.endEn + '”' : '“' + p.startEn + ' …”'),
      solved && h('p', { class: 'hrt-proverb-note' }, t([p.noteFa, p.noteEn])),
    );

    let firstAssigned = false;
    const choiceBtns = choices.map(ch => {
      const wasTried = tried.includes(ch.id);
      const isRightShown = solved && ch.correct;
      const isFirst = !solved && !wasTried && !firstAssigned;
      if (isFirst) firstAssigned = true;

      return h('button', {
        type: 'button',
        class: 'hrt-choice-btn'
          + (isFirst ? ' hrt-first' : '')
          + (isRightShown ? ' is-correct' : '')
          + (wasTried ? ' is-tried' : ''),
        disabled: solved || wasTried,
        onClick: (ev) => {
          if (won || solved || wasTried) return;
          if (ch.correct) {
            solved = true;
            audio.chime();
            burstEl(ctx, ev.currentTarget, 'spark');
            msg = [p.noteFa, p.noteEn];
            persist();
            render();
            if (step >= order.length - 1) {
              won = true;
              audio.sparkle();
              win({ score: order.length * 10 });
            }
          } else {
            tried.push(ch.id);
            ctx.assist?.('miss');
            audio.soft();
            msg = backwards
              ? ['نزدیک بود! آغاز دیگری را امتحان کنید.', 'Not quite that saying — try another opening!']
              : ['نزدیک بود! پایان دیگری را امتحان کنید.', 'Not quite that saying — try another ending!'];
            persist();
            render();
          }
        },
      },
        h('span', { class: 'hrt-choice-main' }, t([ch.fa, ch.en])),
        !rtl && h('span', { class: 'hrt-choice-sub', lang: 'fa', dir: 'rtl' }, ch.fa),
      );
    });

    const footerActions = [];
    if (solved && step < order.length - 1) {
      footerActions.push(h('button', {
        type: 'button',
        class: 'hrt-btn hrt-btn-primary hrt-first',
        onClick: () => {
          step += 1;
          backwards = turned(step);
          choices = makeChoices(order[step], backwards);
          tried = [];
          solved = false;
          msg = null;
          audio.tap();
          persist();
          render();
        },
      }, t(['ضرب‌المثل بعدی', 'Next Proverb'])));
    } else if (!solved && tried.length < choices.length - 1) {
      footerActions.push(h('button', {
        type: 'button',
        class: 'hrt-btn hrt-btn-ghost',
        onClick: () => {
          const wrong = choices.find(c => !c.correct && !tried.includes(c.id));
          if (!wrong) return;
          tried.push(wrong.id);
          ctx.assist?.('hint');
          audio.tap();
          msg = ['یک گزینه کنار گذاشته شد تا انتخاب آسان‌تر شود.', 'Set one option aside to make it easier.'];
          persist();
          render();
        },
      }, t(['راهنما', 'Gentle Hint'])));
    }

    shell.replaceChildren(
      card,
      h('p', { class: 'hrt-status', role: 'status' }, statusText),
      h('div', { class: 'hrt-choices', role: 'group', 'aria-label': t(['گزینه‌های پایان ضرب‌المثل', 'Proverb endings']) }, ...choiceBtns),
      h('div', { class: 'hrt-actions' }, ...footerActions),
    );
  }

  render();
  return () => audio.close();
}

// ============================================================================
// 5. TEATABLE — Tea Tray / سفرهٔ چای و شیرینی
// ============================================================================

const TREATS = [
  {
    id: 'chai', fa: 'استکان چای', en: 'Estekān Chāy',
    svg: '<path d="M16 11h16l-2 10 2 11H16l2-11z" fill="#fffaf0" stroke="#78461d" stroke-width="2"/><path d="M17.5 18h13l-1 4 1.5 9H17l1.5-9z" fill="#b83418"/><ellipse cx="24" cy="35" rx="14" ry="3.5" fill="#e5b34c" stroke="#78461d" stroke-width="1.8"/>',
  },
  {
    id: 'qand', fa: 'حبه قند', en: 'Sugar Cubes',
    svg: '<rect x="11" y="23" width="13" height="12" rx="2.5" fill="#ffffff" stroke="#8596a6" stroke-width="2"/><rect x="24" y="23" width="13" height="12" rx="2.5" fill="#f3f7fa" stroke="#8596a6" stroke-width="2"/><rect x="17" y="12" width="13" height="12" rx="2.5" fill="#ffffff" stroke="#8596a6" stroke-width="2"/><path d="M9 36h30" stroke="#187875" stroke-width="2.6" stroke-linecap="round"/>',
  },
  {
    id: 'peste', fa: 'پسته', en: 'Pistachios',
    svg: '<ellipse cx="18" cy="25" rx="7.5" ry="10.5" transform="rotate(-18 18 25)" fill="#ebdab8" stroke="#7a6038" stroke-width="2"/><ellipse cx="18" cy="25" rx="3.5" ry="6.8" transform="rotate(-18 18 25)" fill="#49963e"/><ellipse cx="31" cy="26" rx="7" ry="10" transform="rotate(20 31 26)" fill="#ebdab8" stroke="#7a6038" stroke-width="2"/><ellipse cx="31" cy="26" rx="3.2" ry="6.2" transform="rotate(20 31 26)" fill="#59ab4c"/>',
  },
  {
    id: 'nokhodchi', fa: 'نان نخودچی', en: 'Nān-e Nokhodchi',
    svg: '<circle cx="24" cy="17" r="6.5" fill="#f2cf7e" stroke="#996e20" stroke-width="1.8"/><circle cx="31" cy="24" r="6.5" fill="#f2cf7e" stroke="#996e20" stroke-width="1.8"/><circle cx="24" cy="31" r="6.5" fill="#f2cf7e" stroke="#996e20" stroke-width="1.8"/><circle cx="17" cy="24" r="6.5" fill="#f2cf7e" stroke="#996e20" stroke-width="1.8"/><circle cx="24" cy="24" r="7" fill="#f5d58c"/><circle cx="24" cy="24" r="2.6" fill="#46913a"/>',
  },
  {
    id: 'anar', fa: 'انار', en: 'Pomegranate',
    svg: '<path d="M21 12l3-4 3 4 4-2-2 5H19l-2-5z" fill="#a81f36"/><circle cx="24" cy="27" r="12" fill="#c92942" stroke="#751022" stroke-width="2"/><path d="M18 25c2-4 5-6 8-5" stroke="#ff9aa8" stroke-width="2" stroke-linecap="round" fill="none"/>',
  },
  {
    id: 'bamiyeh', fa: 'بامیه', en: 'Bāmiyeh',
    svg: '<ellipse cx="19" cy="27" rx="7" ry="11" transform="rotate(-15 19 27)" fill="#d68624" stroke="#7a4308" stroke-width="2"/><ellipse cx="30" cy="24" rx="6.5" ry="10" transform="rotate(20 30 24)" fill="#e39732" stroke="#7a4308" stroke-width="2"/><path d="M17 19l3 16M31 16l-2 15" stroke="#ffdf8e" stroke-width="1.6" stroke-linecap="round"/>',
  },
  {
    id: 'hel', fa: 'هل', en: 'Cardamom',
    svg: '<ellipse cx="18" cy="26" rx="5.5" ry="9.5" transform="rotate(-22 18 26)" fill="#6da352" stroke="#365c24" stroke-width="2"/><ellipse cx="30" cy="24" rx="5.5" ry="9.5" transform="rotate(20 30 24)" fill="#82ba65" stroke="#365c24" stroke-width="2"/><path d="M16 19l4 14M31 17l-2 14" stroke="#477331" stroke-width="1.4"/>',
  },
  {
    id: 'golab', fa: 'گلاب', en: 'Rosewater',
    svg: '<path d="M21 10h6v8l6 7v11a4 4 0 0 1-4 4H19a4 4 0 0 1-4-4V25l6-7z" fill="#f7d7e2" stroke="#993456" stroke-width="2"/><rect x="20" y="7" width="8" height="4" rx="1.5" fill="#d9a13b"/><circle cx="24" cy="30" r="4.5" fill="#d6416c"/>',
  },
  {
    id: 'gerdu', fa: 'گردو', en: 'Walnuts',
    svg: '<ellipse cx="24" cy="25" rx="14" ry="11.5" fill="#a86d38" stroke="#5c3614" stroke-width="2"/><path d="M24 14v22M14 21c4 1 7 1 10 0M24 21c3 1 6 1 10 0M14 29c4-1 7-1 10 0M24 29c3-1 6-1 10 0" stroke="#6d4119" stroke-width="1.8" fill="none"/>',
  },
  {
    id: 'anjir', fa: 'انجیر', en: 'Figs',
    svg: '<path d="M20 12c0 6-9 9-9 17 0 5 4 9 9 9s9-4 9-9c0-8-9-11-9-17z" fill="#6b3461" stroke="#3b1635" stroke-width="2"/><circle cx="31" cy="29" r="8" fill="#8f4a73" stroke="#3b1635" stroke-width="1.8"/><circle cx="31" cy="29" r="5" fill="#d9596c"/><circle cx="30" cy="28" r="1" fill="#ffe7a3"/><circle cx="33" cy="30" r="1" fill="#ffe7a3"/>',
  },
];

const NAPKIN_SVG =
  '<path d="M8 15l16-6 16 6 2 21-18 6-18-6z" fill="#188782" stroke="#0c4d4a" stroke-width="2.2" stroke-linejoin="round"/>' +
  '<path d="M12 18l12-4 12 4 1 15-13 4-13-4z" fill="none" stroke="#f5cb5c" stroke-width="1.8" stroke-dasharray="3 2"/>' +
  '<polygon points="24,18 27,24 24,30 21,24" fill="#f5cb5c"/>';

export function teatable(ctx) {
  const { root, level, rng, t, num, save, win } = ctx;
  const audio = makeWarmAudio();
  // Six stages. The tray grows from four treats to eight. From the fourth stage
  // the treats change places once the napkin is down, so the answer has to be
  // remembered rather than read from the gap. The last stage hides two at once.
  const cfg = level <= 2 ? { tray: 4, choices: 3, hidden: 1, mix: false, rounds: 3 }
    : level <= 5 ? { tray: 5, choices: 3, hidden: 1, mix: false, rounds: 3 }
    : level <= 9 ? { tray: 6, choices: 4, hidden: 1, mix: false, rounds: 3 }
    : level <= 13 ? { tray: 7, choices: 4, hidden: 1, mix: true, rounds: 3 }
    : level <= 17 ? { tray: 8, choices: 3, hidden: 1, mix: true, rounds: 4 }
    : { tray: 8, choices: 4, hidden: 2, mix: true, rounds: 4 };
  const trayCount = cfg.tray;
  const totalRounds = cfg.rounds;
  const saved = ctx.state?.kind === 'teatable' && ctx.state.level === level ? ctx.state : null;

  function makeRound() {
    const picked = shuffleWith(TREATS.map(x => x.id), rng);
    const tray = picked.slice(0, trayCount);
    const hidden = shuffleWith(tray.map((_, i) => i), rng).slice(0, cfg.hidden);
    const distractors = picked.slice(trayCount, trayCount + cfg.choices - cfg.hidden);
    const choices = shuffleWith([...hidden.map(i => tray[i]), ...distractors], rng);
    // Where each treat sits once the napkin is down.
    const places = cfg.mix ? shuffleWith(tray.map((_, i) => i), rng) : null;
    return { tray, hidden, choices, places };
  }
  // A tray saved by an earlier version names its one hidden treat differently.
  const hiddenOf = data => data.hidden || [data.hiddenIdx];

  let roundNum = saved?.roundNum ?? 0;
  let roundData = saved?.roundData || makeRound();
  let phase = saved?.phase || 'study'; // 'study' | 'guess' | 'found'
  let tried = saved?.tried ? saved.tried.slice() : [];
  let found = saved?.found ? saved.found.slice() : [];
  let peeking = false;
  let peekTimer = null;
  let msg = null;
  let won = false;

  const shell = h('div', { class: 'hrt-shell hrt-teatable', 'data-game': 'teatable' });
  root.replaceChildren(shell);

  function persist() {
    save({ kind: 'teatable', level, roundNum, roundData, phase, tried, found });
  }

  function render() {
    const hiddenIdx = hiddenOf(roundData);
    const hiddenIds = hiddenIdx.map(i => roundData.tray[i]);
    const hiddenTreats = hiddenIds.map(id => TREATS.find(x => x.id === id) || TREATS[0]);
    const two = hiddenIds.length > 1;
    const namesFa = hiddenTreats.map(x => x.fa).join(' و ');
    const namesEn = hiddenTreats.map(x => x.en).join(' and ');

    const statusText = msg
      ? t(msg)
      : phase === 'study'
        ? t(['تا هر چقدر دوست دارید به خوراکی‌های سینی نگاه کنید، سپس «آماده‌ام» را بزنید.', 'Study the treats on the silver tray for as long as you like, then tap Ready.'])
        : phase === 'guess'
          ? two
            ? t(['کدام دو خوراکی زیر دستمال‌های ابریشمی پنهان شده‌اند؟', 'Which two treats were tucked under the silk napkins?'])
            : t(['کدام خوراکی زیر دستمال ابریشمی فیروزه‌ای پنهان شده است؟', 'Which treat was tucked under the turquoise silk napkin?'])
          : t(['آفرین! ' + namesFa + ' زیر دستمال بود!', `Yes! ${namesEn} ${two ? 'were' : 'was'} tucked under the napkin!`]);

    const trayGrid = h('div', {
      class: 'hrt-tray',
      role: 'group',
      'aria-label': t(['سینی نقره‌ای چای', 'Silver tea tray']),
    }, ...(phase !== 'study' && roundData.places ? roundData.places : roundData.tray.map((_, i) => i)).map((idx) => {
      const treatId = roundData.tray[idx];
      const treat = TREATS.find(x => x.id === treatId) || TREATS[0];
      const isHidden = hiddenIdx.includes(idx);
      const covered = phase === 'guess' && isHidden && !found.includes(treatId) && !peeking;
      const revealed = isHidden && (phase === 'found' || found.includes(treatId));

      if (covered) {
        return h('div', { class: 'hrt-treat is-covered' },
          svgArt('0 0 48 48', 'hrt-treat-svg', NAPKIN_SVG),
          h('span', { class: 'hrt-treat-label' }, t(['زیر دستمال', 'Under Napkin'])),
        );
      }
      return h('div', { class: 'hrt-treat' + (revealed ? ' is-revealed' : '') },
        svgArt('0 0 48 48', 'hrt-treat-svg', treat.svg),
        h('span', { class: 'hrt-treat-label' }, t([treat.fa, treat.en])),
      );
    }));

    const lowerParts = [];
    if (phase === 'study') {
      lowerParts.push(h('div', { class: 'hrt-actions' },
        h('button', {
          type: 'button',
          class: 'hrt-btn hrt-btn-primary hrt-first',
          onClick: () => {
            phase = 'guess';
            tried = [];
            found = [];
            msg = two
              ? ['دو خوراکی زیر دستمال رفتند و بقیه جابه‌جا شدند!', 'Two treats are under napkins now, and the rest have changed places!']
              : roundData.places
                ? ['یکی زیر دستمال رفت و بقیه جابه‌جا شدند!', 'One treat is under the napkin now, and the rest have changed places!']
                : ['یکی از خوراکی‌ها زیر دستمال ابریشمی پنهان شد!', 'One treat is now tucked beneath the silk napkin!'];
            audio.tap();
            persist();
            render();
          },
        }, t(['آماده‌ام — یکی را بپوشان', 'Ready — Cover One Treat'])),
      ));
    } else if (phase === 'guess') {
      let firstAssigned = false;
      const choiceBtns = roundData.choices.map(cid => {
        const treat = TREATS.find(x => x.id === cid) || TREATS[0];
        const wasTried = tried.includes(cid) || found.includes(cid);
        const isFirst = !wasTried && !firstAssigned;
        if (isFirst) firstAssigned = true;

        return h('button', {
          type: 'button',
          class: 'hrt-treat-choice' + (isFirst ? ' hrt-first' : '') + (tried.includes(cid) ? ' is-tried' : '') + (found.includes(cid) ? ' is-found' : ''),
          disabled: wasTried,
          onClick: (ev) => {
            if (won || wasTried) return;
            if (hiddenIds.includes(cid) && found.length + 1 < hiddenIds.length) {
              found.push(cid);
              audio.chime();
              msg = ['آفرین! ' + treat.fa + ' یکی از آن دو بود. دیگری کدام است؟', `Yes, ${treat.en} was one of them. Which is the other?`];
              persist();
              render();
            } else if (hiddenIds.includes(cid)) {
              found.push(cid);
              phase = 'found';
              peeking = false;
              clearTimeout(peekTimer);
              audio.chime();
              burstEl(ctx, ev.currentTarget, 'spark');
              msg = ['آفرین! ' + treat.fa + ' زیر دستمال ابریشمی بود!', `Well spotted! ${treat.en} was under the silk napkin!`];
              persist();
              render();
              if (roundNum >= totalRounds - 1) {
                won = true;
                audio.sparkle();
                win({ score: totalRounds * 10 });
              }
            } else {
              tried.push(cid);
              ctx.assist?.('miss');
              audio.soft();
              msg = [treat.fa + ' نبود — گزینهٔ دیگری را امتحان کنید!', `Not ${treat.en} — try another treat!`];
              persist();
              render();
            }
          },
        },
          svgArt('0 0 48 48', 'hrt-ing-svg', treat.svg),
          h('span', { class: 'hrt-choice-main' }, t([treat.fa, treat.en])),
        );
      });

      lowerParts.push(
        h('div', { class: 'hrt-treat-choices', role: 'group', 'aria-label': t(['انتخاب خوراکی پنهان', 'Choose the hidden treat']) }, ...choiceBtns),
        h('div', { class: 'hrt-actions' },
          h('button', {
            type: 'button',
            class: 'hrt-btn hrt-btn-ghost',
            onClick: () => {
              ctx.assist?.('hint');
              peeking = true;
              audio.tap();
              msg = ['نگاه کوتاهی زیر دستمال انداختیم!', 'Taking a gentle peek under the napkin!'];
              render();
              clearTimeout(peekTimer);
              peekTimer = setTimeout(() => {
                peeking = false;
                msg = ['حالا بگویید کدام خوراکی بود؟', 'Now pick the treat you spotted!'];
                render();
              }, 1600);
            },
          }, t(['نگاه کوتاه زیر دستمال (راهنما)', 'Gentle Peek (Hint)'])),
        ),
      );
    } else if (phase === 'found' && roundNum < totalRounds - 1) {
      lowerParts.push(h('div', { class: 'hrt-actions' },
        h('button', {
          type: 'button',
          class: 'hrt-btn hrt-btn-primary hrt-first',
          onClick: () => {
            roundNum += 1;
            roundData = makeRound();
            phase = 'study';
            tried = [];
            found = [];
            peeking = false;
            msg = null;
            audio.tap();
            persist();
            render();
          },
        }, t(['سینی بعدی', 'Next Tea Tray'])),
      ));
    }

    shell.replaceChildren(
      h('div', { class: 'hrt-meta-row' },
        h('span', { class: 'hrt-pill' }, t(['دور ', 'Round ']) + num(roundNum + 1) + ' / ' + num(totalRounds)),
      ),
      h('p', { class: 'hrt-status', role: 'status' }, statusText),
      h('div', { class: 'hrt-tray-rim' }, trayGrid),
      ...lowerParts,
    );
  }

  render();
  return () => {
    clearTimeout(peekTimer);
    audio.close();
  };
}

// The rules behind the boards, for the unit tests.
export const hearthRules = { silkDeck, silkTile, mahjongLayout, isTileFree, assignSolvableMotifs, carpetConfig, buildCarpetPattern, PROVERBS, DISHES, INGREDIENTS, TREATS, SILK_MOTIFS };

import { h } from './ui.js';
import { AVALON_DECK } from './avalon-deck.js';
import { tableFx, dealerSeat, ambience, seal, aura, fanGestures } from './dealer-fx.js';

const JOURNAL_KEY = 'keep-in-mind-avalon-journal-v1';
const QUIZ_KEY = 'keep-in-mind-avalon-academy-v1';
const FACE_KEY = 'keep-in-mind-avalon-face-v1';

const AVALON_COUNCIL = [
  { file: 'keeper.webp', focus: [650, 175], name: ['نگهبان گذرگاه آوالون', 'The Keeper of the Causeway'] },
  { file: 'faces/merlin.webp', focus: [650, 130], name: ['مرلینِ بلوط و ستارگان', 'Merlin of the Oak'] },
  { file: 'faces/viviane.webp', focus: [320, 115], name: ['ویویان، بانوی دریاچه', 'Viviane, Lady of the Lake'] },
  { file: 'faces/morgan.webp', focus: [340, 140], name: ['مورگان، بانوی درمان', 'Morgan, Sister of Healing'] },
  { file: 'faces/taliesin.webp', focus: [320, 140], name: ['تالیسین، چنگ‌نواز', 'Taliesin the Bard'] },
  { file: 'faces/arthur.webp', focus: [550, 105], name: ['آرتور در آرامش گرگ‌ومیش', 'Arthur in Twilight Rest'] },
];

const LIVE_ORACLE = typeof location !== 'undefined' && location.protocol === 'https:' && navigator.onLine !== false ? (document.querySelector('meta[name="oracle-origin"]')?.content || '') : '';
const ORACLE_KEY = 'N6On9JmeEkhr4ICdcl2kMx8P8rCCyq31';

const SPREADS = [
  {
    id: 'single',
    count: 1,
    name: ['تک‌کارت روز', 'Daily Omen'],
    short: ['۱ کارت', '1 Card'],
    positions: [
      { label: ['۱ · نشانهٔ امروز', 'I · Daily Omen'] },
    ],
  },
  {
    id: 'two',
    count: 2,
    name: ['دو ساحل', 'Two Shores'],
    short: ['۲ کارت', '2 Cards'],
    positions: [
      { label: ['۱ · ساحل سنگ', 'I · This Shore'] },
      { label: ['۲ · ساحل آب', 'II · Far Shore'] },
    ],
  },
  {
    id: 'causeway',
    count: 3,
    name: ['گذرگاه آوالون', 'Causeway'],
    short: ['۳ کارت', '3 Cards'],
    positions: [
      { label: ['۱ · چشمه', 'I · The Well'] },
      { label: ['۲ · گذرگاه', 'II · The Crossing'] },
      { label: ['۳ · تپهٔ آوالون', 'III · The Tor'] },
    ],
  },
  {
    id: 'star',
    count: 5,
    name: ['ستارهٔ سلتیک', 'Celtic Star'],
    short: ['۵ کارت', '5 Cards'],
    positions: [
      { label: ['۱ · اجاق (مرکز)', 'I · Hearth'] },
      { label: ['۲ · مه (آزمون)', 'II · Mist'] },
      { label: ['۳ · ریشه‌ها', 'III · Roots'] },
      { label: ['۴ · تاج (آرمان)', 'IV · Crown'] },
      { label: ['۵ · افق پیش رو', 'V · Horizon'] },
    ],
  },
  {
    id: 'horseshoe',
    count: 7,
    name: ['نعل آوالون', 'Horseshoe'],
    short: ['۷ کارت', '7 Cards'],
    positions: [
      { label: ['۱ · ریشه', 'I · Roots'] },
      { label: ['۲ · اکنون', 'II · Present'] },
      { label: ['۳ · راز پنهان', 'III · Hidden'] },
      { label: ['۴ · آزمون', 'IV · Obstacle'] },
      { label: ['۵ · یاران', 'V · Allies'] },
      { label: ['۶ · پند', 'VI · Counsel'] },
      { label: ['۷ · ساحل پیش رو', 'VII · Horizon'] },
    ],
  },
  {
    id: 'celtic-cross',
    count: 10,
    name: ['صلیب سلتیک', 'Celtic Cross'],
    short: ['۱۰ کارت', '10 Cards'],
    positions: [
      { label: ['۱ · قلب ماجرا', 'I · Heart'] },
      { label: ['۲ · گذر', 'II · Crossing'] },
      { label: ['۳ · بنیاد', 'III · Roots'] },
      { label: ['۴ · گذشته', 'IV · Passing'] },
      { label: ['۵ · چشم‌انداز', 'V · Crown'] },
      { label: ['۶ · نزدیک‌ترین گام', 'VI · Near Mist'] },
      { label: ['۷ · جایگاه شما', 'VII · Stance'] },
      { label: ['۸ · پیرامون', 'VIII · Hall'] },
      { label: ['۹ · امید و بیم', 'IX · Hopes'] },
      { label: ['۱۰ · فرجام', 'X · The Tor'] },
    ],
  },
];

const REALMS = [
  { id: 'all', label: ['همه ۷۸ کارت', 'All 78'] },
  { id: 'Great Mysteries', label: ['رازهای کهن', 'Great Mysteries'] },
  { id: 'Waters', label: ['آب‌های آوالون', 'Waters'] },
  { id: 'Iron', label: ['تیغ و آهن', 'Iron'] },
  { id: 'Wildwood', label: ['جنگل کهن', 'Wildwood'] },
  { id: 'Hearth & Stone', label: ['سنگ و اجاق', 'Hearth & Stone'] },
];

// Offline astronomical synodic moon phase calculation
function getMoonPhase(date = new Date()) {
  const synodic = 29.530588853;
  const knownNew = Date.UTC(2000, 0, 6, 18, 14, 0);
  const days = (date.getTime() - knownNew) / 86400000;
  const phase = (((days % synodic) + synodic) % synodic) / synodic;
  const illum = Math.round(((1 - Math.cos(phase * 2 * Math.PI)) / 2) * 100);
  const idx = Math.floor(phase * 8 + 0.5) % 8;
  const names = [
    { fa: 'ماه نو', en: 'New Moon', omen: ['دانهٔ خاموش زیر آب تاریک', 'Quiet seed beneath dark water'] },
    { fa: 'هلال فزاینده', en: 'Waxing Crescent', omen: ['نخستین لبهٔ نقره‌ای نیت', 'First silver edge of intention'] },
    { fa: 'تربیع اول', en: 'First Quarter', omen: ['گذر قاطع در میانهٔ جزر و مد', 'Decisive crossing at mid-tide'] },
    { fa: 'محدب فزاینده', en: 'Waxing Gibbous', omen: ['گرد آمدن نیرو پیش از بدر', 'Gathering strength before fullness'] },
    { fa: 'ماه کامل (بدر)', en: 'Full Moon', omen: ['روشنی تابان بر سطح دریاچه', 'Luminous clarity over the lake'] },
    { fa: 'محدب کاهنده', en: 'Waning Gibbous', omen: ['برداشت و پند مشترک', 'Harvest and shared counsel'] },
    { fa: 'تربیع آخر', en: 'Last Quarter', omen: ['بر زمین گذاشتن آنچه پایان یافته', 'Setting down what is finished'] },
    { fa: 'هلال کاهنده', en: 'Waning Crescent', omen: ['آرامش، رؤیا و سکوت', 'Rest, dream, and stillness'] },
  ];
  return { ...names[idx], illum, idx };
}

function svgEl(tag, attrs = {}, ...children) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  for (const child of children) {
    if (child) el.append(child);
  }
  return el;
}

function buildMoonIcon(idx) {
  const parts = {
    0: [svgEl('circle', { cx: 12, cy: 12, r: 9, fill: 'none', stroke: '#f6dea0', 'stroke-width': 1.7 })],
    1: [svgEl('path', { d: 'M13 3a9 9 0 1 0 0 18 6.5 9 0 1 1 0-18Z', fill: '#f6dea0' })],
    2: [
      svgEl('path', { d: 'M12 3a9 9 0 0 1 0 18Z', fill: '#f6dea0' }),
      svgEl('circle', { cx: 12, cy: 12, r: 9, fill: 'none', stroke: '#f6dea0', 'stroke-width': 1.4 }),
    ],
    3: [
      svgEl('circle', { cx: 12, cy: 12, r: 9, fill: '#f6dea0' }),
      svgEl('path', { d: 'M12 3a4.5 9 0 0 0 0 18Z', fill: '#0b211d' }),
    ],
    4: [svgEl('circle', { cx: 12, cy: 12, r: 9, fill: '#f6dea0' })],
    5: [
      svgEl('circle', { cx: 12, cy: 12, r: 9, fill: '#f6dea0' }),
      svgEl('path', { d: 'M12 3a4.5 9 0 0 1 0 18Z', fill: '#0b211d' }),
    ],
    6: [
      svgEl('path', { d: 'M12 3a9 9 0 0 0 0 18Z', fill: '#f6dea0' }),
      svgEl('circle', { cx: 12, cy: 12, r: 9, fill: 'none', stroke: '#f6dea0', 'stroke-width': 1.4 }),
    ],
    7: [svgEl('path', { d: 'M11 3a9 9 0 1 1 0 18 6.5 9 0 1 0 0-18Z', fill: '#f6dea0' })],
  };
  return svgEl('svg', { class: 'avl-moon-svg', viewBox: '0 0 24 24', 'aria-hidden': 'true' }, ...(parts[idx] || parts[1]));
}

function isRtlMode() {
  return typeof document !== 'undefined' && document.documentElement.dir === 'rtl';
}

function shuffleIds(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function spreadById(id) {
  return SPREADS.find((s) => s.id === id) || SPREADS[2];
}

function spreadByCount(count) {
  return SPREADS.find((s) => s.count === count) || SPREADS[2];
}

function fanSizeFor(spread) {
  return Math.max(9, Math.min(15, spread.count + 5));
}

function cardById(id) {
  return AVALON_DECK.find((c) => c.id === id) || AVALON_DECK[0];
}

function cardUrl(id) {
  return new URL(`../assets/art/avalon/cards/${id}.webp`, import.meta.url).href;
}

function cardBackUrl() {
  return new URL('../assets/art/avalon/card-back.webp', import.meta.url).href;
}

function loadJournal() {
  try {
    const raw = JSON.parse(localStorage.getItem(JOURNAL_KEY) || '[]');
    return Array.isArray(raw) ? raw.slice(0, 48) : [];
  } catch {
    return [];
  }
}

function saveJournal(entries) {
  try {
    localStorage.setItem(JOURNAL_KEY, JSON.stringify(entries.slice(0, 48)));
  } catch { /* ignore quota */ }
}

function loadQuizStats() {
  try {
    const raw = JSON.parse(localStorage.getItem(QUIZ_KEY) || '{}');
    return {
      right: Number(raw?.right) || 0,
      total: Number(raw?.total) || 0,
      streak: Number(raw?.streak) || 0,
    };
  } catch {
    return { right: 0, total: 0, streak: 0 };
  }
}

function saveQuizStats(stats) {
  try {
    localStorage.setItem(QUIZ_KEY, JSON.stringify(stats));
  } catch { /* ignore quota */ }
}

function makeCardSynth() {
  let ac = null;
  function ensure() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!ac) ac = new AC();
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    return ac;
  }
  return {
    play(kind = 'flip') {
      try {
        const audioCtx = ensure();
        if (!audioCtx) return;
        const rate = audioCtx.sampleRate;
        const dur = kind === 'shuffle' ? 0.65 : 0.12;
        const buf = audioCtx.createBuffer(1, Math.ceil(rate * dur), rate);
        const ch = buf.getChannelData(0);
        const brush = (at, d, gain) => {
          let s = 0;
          const start = Math.round(at * rate);
          const len = Math.min(ch.length - start, Math.round(d * rate));
          for (let i = 0; i < len; i++) {
            const u = i / Math.max(1, len);
            s += 0.42 * (Math.random() * 2 - 1 - s);
            ch[start + i] += gain * s * Math.min(1, u * 14) * (1 - u) * (1 - u);
          }
        };
        if (kind === 'shuffle') {
          for (let i = 0; i < 10; i++) brush(0.02 + i * 0.052, 0.055, 0.24);
        } else {
          brush(0.01, 0.1, 0.3);
        }
        const node = audioCtx.createBufferSource();
        node.buffer = buf;
        node.connect(audioCtx.destination);
        node.start();
      } catch { /* silent fallback */ }
    },
    close() {
      try { ac?.close(); } catch { /* ignore */ }
      ac = null;
    },
  };
}

export function avalon(ctx) {
  const { root, level, num, t, win, save } = ctx;
  const saved = ctx.state?.id === 'avalon' ? ctx.state : null;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const synth = makeCardSynth();
  const moon = getMoonPhase();

  let spreadId = saved?.spreadId && SPREADS.some((s) => s.id === saved.spreadId)
    ? saved.spreadId
    : 'causeway';
  let view = saved?.view || 'table'; // table | reading | gallery | academy | journal
  let wish = saved?.wish || '';
  const initialFanSize = fanSizeFor(spreadById(spreadId));
  let fanIds = Array.isArray(saved?.fanIds) && saved.fanIds.length >= spreadById(spreadId).count
    ? saved.fanIds
    : shuffleIds(AVALON_DECK.map((c) => c.id)).slice(0, initialFanSize);
  let picked = Array.isArray(saved?.picked)
    ? saved.picked.map((p) => ({ ...p, justTurned: false }))
    : []; // [{ fanIdx, id, turned, justTurned }]
  let spreadCount = saved?.spreadCount || 0;
  let inspectId = null;
  let shuffling = false;
  let lastTurned = -1; // the slot the keeper names

  // Gallery state
  let galleryRealm = 'all';
  let galleryQuery = '';

  // Lore Academy Quiz state
  let quizStats = loadQuizStats();
  let quizCard = null;
  let quizOpts = [];
  let quizAnswer = null;

  // Journal state
  let journal = loadJournal();

  // Live bilingual AI state (strictly gated on LIVE_ORACLE)
  let aiReading = saved?.aiReading || null;
  let aiLoading = false;
  let aiSeq = 0;
  let aiAbort = null;
  let followUpDraft = '';
  let followUpBusy = false;
  let followUpError = false;

  let timers = [];
  let left = false;

  // Real CC BY 4.0 acoustic Celtic harp & lute (Medieval Dream by Frank Schröter)
  let harpAudio = null;
  let harpOn = false;

  function currentSpread() {
    return spreadById(spreadId);
  }

  function stopHarp() {
    if (harpAudio) {
      harpAudio.pause();
      harpAudio.currentTime = 0;
    }
    harpOn = false;
  }

  function clearTimers() {
    for (const id of timers) clearTimeout(id);
    timers = [];
  }

  function abortAi() {
    aiSeq += 1;
    try { aiAbort?.abort(); } catch { /* ignore */ }
    aiAbort = null;
    aiLoading = false;
    followUpBusy = false;
  }

  function toggleHarp(btn) {
    if (!harpAudio) {
      harpAudio = new Audio(new URL('../assets/audio/harp.mp3', import.meta.url).href);
      harpAudio.loop = true;
      harpAudio.volume = 0.5;
    }
    if (harpOn) {
      harpAudio.pause();
      harpOn = false;
    } else {
      harpOn = true;
      harpAudio.play().catch(() => { harpOn = false; syncHarpBtn(btn); });
    }
    syncHarpBtn(btn);
  }

  function syncHarpBtn(btn) {
    if (!btn) return;
    btn.setAttribute('aria-pressed', String(harpOn));
    btn.textContent = harpOn
      ? t(['توقف چنگ', 'Pause Harp'])
      : t(['نوای چنگ', 'Play Harp']);
  }

  function persist() {
    save({
      id: 'avalon',
      level,
      view: view === 'reading' ? 'reading' : 'table',
      spreadId,
      wish,
      fanIds,
      picked: picked.map(({ fanIdx, id, turned }) => ({ fanIdx, id, turned })),
      spreadCount,
      aiReading,
    });
  }

  function newQuizRound() {
    quizAnswer = null;
    const pool = shuffleIds(AVALON_DECK);
    quizCard = pool[0];
    quizOpts = shuffleIds([quizCard, pool[1], pool[2], pool[3]]);
  }

  function answerQuiz(id) {
    if (quizAnswer !== null || !quizCard) return;
    quizAnswer = id;
    quizStats.total += 1;
    if (id === quizCard.id) {
      quizStats.right += 1;
      quizStats.streak += 1;
    } else {
      quizStats.streak = 0;
    }
    saveQuizStats(quizStats);
    render();
  }

  function triggerShuffleDeal(animate = true) {
    clearTimers();
    abortAi();
    const sp = currentSpread();
    fanIds = shuffleIds(AVALON_DECK.map((c) => c.id)).slice(0, fanSizeFor(sp));
    picked = [];
    aiReading = null;
    followUpDraft = '';
    followUpError = false;
    view = 'table';
    synth.play('shuffle');
    lastTurned = -1;
    fx.reset();
    if (animate && !reduceMotion) {
      shuffling = true;
      persist();
      fx.shuffle();
      render();
      const tid = setTimeout(() => {
        if (!left) {
          shuffling = false;
          fx.deal();
          render();
        }
      }, 1350);
      timers.push(tid);
    } else {
      shuffling = false;
      persist();
      render();
    }
  }

  function selectSpread(nextId) {
    if (nextId === spreadId && picked.length === 0) return;
    spreadId = nextId;
    triggerShuffleDeal(true);
  }

  function pickFanCard(fanIdx) {
    const sp = currentSpread();
    if (shuffling || picked.length >= sp.count) return;
    if (picked.some((p) => p.fanIdx === fanIdx)) return;
    const id = fanIds[fanIdx];
    if (!id) return;
    synth.play('flip');
    fx.pick(fanIdx, picked.length);
    picked = [...picked, { fanIdx, id, turned: false, justTurned: false }];
    persist();
    render();
  }

  function turnSlot(slotIdx) {
    const sp = currentSpread();
    if (picked.length < sp.count) return;
    if (!picked[slotIdx] || picked[slotIdx].turned) return;
    synth.play('flip');
    lastTurned = slotIdx;
    fx.turn(slotIdx, cardById(picked[slotIdx].id)?.realm?.[1] === 'Great Mysteries');
    picked = picked.map((item, i) => (i === slotIdx ? { ...item, turned: true, justTurned: !reduceMotion } : item));
    persist();
    render();
    if (!reduceMotion) {
      const tid = setTimeout(() => {
        if (left) return;
        picked = picked.map((item, i) => (i === slotIdx ? { ...item, justTurned: false } : item));
        const btn = shell.querySelector(`[data-slot="${slotIdx}"]`);
        if (btn) btn.classList.remove('just-turned');
      }, 900);
      timers.push(tid);
    }
  }

  function turnAll() {
    const sp = currentSpread();
    if (picked.length < sp.count) return;
    const unturned = picked.map((p, i) => ({ p, i })).filter(({ p }) => !p.turned);
    if (!unturned.length) return;
    if (reduceMotion) {
      lastTurned = picked.length - 1;
      picked = picked.map((p) => ({ ...p, turned: true, justTurned: false }));
      synth.play('flip');
      persist();
      render();
      return;
    }
    unturned.forEach(({ i }, order) => {
      const tid = setTimeout(() => {
        if (!left) turnSlot(i);
      }, order * 190);
      timers.push(tid);
    });
  }

  function idsKeyFor(ids) {
    return ids.join('-');
  }

  async function requestLiveAvalon(cards) {
    if (!LIVE_ORACLE || navigator.onLine === false || !cards.length) return;
    const ids = cards.map((c) => c.id);
    const key = idsKeyFor(ids);
    const trimmedWish = wish.trim();
    if (aiReading && aiReading.key === key && (aiReading.wish || '') === trimmedWish) return;

    abortAi();
    const seq = ++aiSeq;
    const controller = new AbortController();
    aiAbort = controller;
    aiLoading = true;
    followUpError = false;
    render();

    const sp = currentSpread();
    const timeout = setTimeout(() => controller.abort(), 42000);
    try {
      const res = await fetch(LIVE_ORACLE + '/api/avalon', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Oracle-Key': ORACLE_KEY,
        },
        body: JSON.stringify({
          ids,
          wish: trimmedWish,
          moonPhase: `${moon.en} (${moon.illum}%)`,
          spread: sp.name[1],
        }),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error('oracle');
      const data = await res.json();
      if (!data?.live || (!data.readingFa && !data.readingEn && !Array.isArray(data.paragraphsEn))) {
        throw new Error('empty');
      }
      if (left || seq !== aiSeq) return;
      const pEn = Array.isArray(data.paragraphsEn)
        ? data.paragraphsEn
        : (data.readingEn || data.reading || '').split(/\n{2,}/).filter(Boolean);
      const pFa = Array.isArray(data.paragraphsFa)
        ? data.paragraphsFa
        : (data.readingFa || '').split(/\n{2,}/).filter(Boolean);
      aiReading = {
        key,
        wish: trimmedWish,
        omenEn: data.omenEn || data.omen || '',
        omenFa: data.omenFa || '',
        paragraphsEn: pEn,
        paragraphsFa: pFa,
        readingEn: data.readingEn || data.reading || pEn.join('\n\n'),
        readingFa: data.readingFa || pFa.join('\n\n'),
        followUpQ: '',
        replyEn: '',
        replyFa: '',
      };
      aiLoading = false;
      persist();
      render();
    } catch {
      if (left || seq !== aiSeq) return;
      aiLoading = false;
      render();
    } finally {
      clearTimeout(timeout);
      if (aiAbort === controller) aiAbort = null;
    }
  }

  async function askFollowUp(e) {
    e.preventDefault();
    if (!LIVE_ORACLE || navigator.onLine === false || !aiReading || aiReading.followUpQ || followUpBusy) return;
    const q = followUpDraft.trim().slice(0, 400);
    if (!q) return;
    const ids = picked.map((p) => p.id);
    if (!ids.length) return;

    const seq = aiSeq;
    const controller = new AbortController();
    aiAbort = controller;
    followUpBusy = true;
    followUpError = false;
    render();

    const timeout = setTimeout(() => controller.abort(), 36000);
    try {
      const res = await fetch(LIVE_ORACLE + '/api/avalon', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Oracle-Key': ORACLE_KEY,
        },
        body: JSON.stringify({
          ids,
          wish: wish.trim(),
          priorReading: aiReading.readingEn || aiReading.readingFa,
          followUp: q,
          moonPhase: `${moon.en} (${moon.illum}%)`,
        }),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error('oracle');
      const data = await res.json();
      if (!data?.live || (!data.replyFa && !data.replyEn && !data.reply)) throw new Error('empty');
      if (left || seq !== aiSeq) return;
      aiReading = {
        ...aiReading,
        followUpQ: q,
        replyEn: data.replyEn || data.reply || '',
        replyFa: data.replyFa || data.reply || '',
      };
      followUpDraft = '';
      followUpBusy = false;
      persist();
      render();
    } catch {
      if (left || seq !== aiSeq) return;
      followUpBusy = false;
      followUpError = true;
      render();
    } finally {
      clearTimeout(timeout);
      if (aiAbort === controller) aiAbort = null;
    }
  }

  function openReading() {
    const sp = currentSpread();
    if (picked.length < sp.count || !picked.every((p) => p.turned)) return;
    spreadCount += 1;
    aiReading = null;
    followUpDraft = '';
    followUpError = false;
    view = 'reading';
    persist();
    fx.open();
    render();
    if (LIVE_ORACLE && navigator.onLine !== false) {
      requestLiveAvalon(picked.map((p) => cardById(p.id)));
    }
  }

  const shell = h('div', { class: 'avl-shell', 'data-game': 'avalon' });
  root.replaceChildren(shell);
  const fx = tableFx({ shell, prefix: 'avl', theme: 'moon', back: cardBackUrl() });

  // What the keeper says at each moment of the table. It is also the
  // table's status line, so screen readers hear the same words.
  function keeperLine() {
    const sp = currentSpread();
    const n = sp.count;
    const remaining = n - picked.length;
    const turned = picked.filter((p) => p.turned).length;
    if (shuffling) return t(['بگذارید کارت‌ها را برایتان بُر بزنم. پرسش‌تان را در دل نگه دارید.', 'Let me shuffle the cards for you. Hold your question in mind.']);
    if (!picked.length) {
      return n === 1
        ? t(['انگشت‌تان را روی کارت‌ها بکشید و روی کارتی که صدایتان می‌زند رها کنید.', 'Run your finger along the cards. Let go on the one that calls to you.'])
        : t([`انگشت‌تان را روی کارت‌ها بکشید و ${num(n)} کارت بردارید. عجله‌ای نیست.`, `Run your finger along the cards and choose ${num(n)}. There is no hurry.`]);
    }
    if (remaining > 0) {
      return remaining === 1
        ? t(['انتخاب خوبی بود. فقط یک کارت دیگر.', 'A good choice. Just one more.'])
        : t([`انتخاب خوبی بود. ${num(remaining)} کارت دیگر.`, `A good choice. ${num(remaining)} more.`]);
    }
    if (!turned) return t(['این کارت‌ها مال شماست. هر وقت آماده بودید، برشان گردانید.', 'These cards are yours. Turn them over when you are ready.']);
    const last = picked[lastTurned]?.turned ? picked[lastTurned] : null;
    const card = last && cardById(last.id);
    const named = card ? `${t(card.name)}: ${t(card.epithet)}. ` : '';
    if (turned < n) return named || t(['کارت بعدی را برگردانید.', 'Turn the next one when you like.']);
    return named + (n > 1
      ? t(['بیایید با هم بخوانیمشان.', 'Shall we read them together?'])
      : t(['بیایید با هم بخوانیمش.', 'Shall we read it together?']));
  }
  function seat(say) {
    const guide = AVALON_COUNCIL[councilIdx % AVALON_COUNCIL.length];
    return dealerSeat({
      face: new URL(`../assets/art/avalon/${guide.file}`, import.meta.url).href,
      focus: guide.focus,
      name: t(guide.name),
      say,
      theme: 'moon',
      sayClass: 'avl-prompt',
    });
  }

  function renderTopBar() {
    const sp = currentSpread();
    const harpBtn = h('button', {
      type: 'button',
      class: 'avl-chip',
      'aria-pressed': String(harpOn),
      onClick: () => toggleHarp(harpBtn),
    }, harpOn ? t(['توقف چنگ', 'Pause Harp']) : t(['نوای چنگ', 'Play Harp']));

    const tableBtn = h('button', {
      type: 'button',
      class: 'avl-chip' + (view === 'table' || view === 'reading' ? ' is-active' : ''),
      'aria-pressed': String(view === 'table' || view === 'reading'),
      onClick: () => {
        view = picked.length === sp.count && picked.every((p) => p.turned) ? 'reading' : 'table';
        render();
      },
    }, t(['میز کارت‌ها', 'Spread']));

    const galleryBtn = h('button', {
      type: 'button',
      class: 'avl-chip' + (view === 'gallery' ? ' is-active' : ''),
      'aria-pressed': String(view === 'gallery'),
      onClick: () => { view = 'gallery'; render(); },
    }, t(['۷۸ کارت', '78 Cards']));

    const academyBtn = h('button', {
      type: 'button',
      class: 'avl-chip' + (view === 'academy' ? ' is-active' : ''),
      'aria-pressed': String(view === 'academy'),
      onClick: () => {
        if (!quizCard) newQuizRound();
        view = 'academy';
        render();
      },
    }, t(['آکادمی', 'Academy']));

    const journalBtn = h('button', {
      type: 'button',
      class: 'avl-chip' + (view === 'journal' ? ' is-active' : ''),
      'aria-pressed': String(view === 'journal'),
      onClick: () => { view = 'journal'; render(); },
    }, t(['دفترچه', 'Journal']) + (journal.length ? ' (' + num(journal.length) + ')' : ''));

    return h('div', { class: 'avl-bar', role: 'toolbar', 'aria-label': t(['بخش‌های کارت‌های آوالون', 'Cards of Avalon views']) },
      tableBtn, galleryBtn, academyBtn, journalBtn, harpBtn);
  }

  function renderMoonPill() {
    return h('div', { class: 'avl-moon-pill' },
      buildMoonIcon(moon.idx),
      h('span', { class: 'avl-moon-text' },
        t([moon.fa, moon.en]),
        ' · ',
        num(moon.illum) + '%',
        ' · ',
        t(moon.omen),
      ),
    );
  }

  let councilIdx = (() => {
    try {
      const prev = Number(localStorage.getItem(FACE_KEY));
      const next = Number.isInteger(prev) && prev >= 0 ? (prev + 1) % AVALON_COUNCIL.length : 0;
      localStorage.setItem(FACE_KEY, String(next));
      return next;
    } catch {
      return 0;
    }
  })();

  function nextGuide() {
    councilIdx = (councilIdx + 1) % AVALON_COUNCIL.length;
    try { localStorage.setItem(FACE_KEY, String(councilIdx)); } catch {}
  }

  function renderTableView() {
    const sp = currentSpread();
    const donePicking = picked.length >= sp.count;
    const doneTurning = donePicking && picked.every((p) => p.turned);
    const guide = AVALON_COUNCIL[councilIdx % AVALON_COUNCIL.length];

    const banner = h('div', { class: 'avl-keeper-art' },
      h('img', {
        src: new URL(`../assets/art/avalon/${guide.file}`, import.meta.url).href,
        alt: t(guide.name),
      }),
      h('button', {
        type: 'button',
        class: 'avl-face-cycle',
        onClick: () => {
          nextGuide();
          render();
        },
      }, `✦ ${t(guide.name)} (${num((councilIdx % AVALON_COUNCIL.length) + 1)}/${num(AVALON_COUNCIL.length)}) ↻`),
    );

    const wishId = 'avl-wish-input';
    const wishInput = h('input', {
      id: wishId,
      type: 'text',
      class: 'avl-wish-input',
      dir: 'auto',
      value: wish,
      maxlength: '180',
      placeholder: t(['پرسش یا نیت خود را بنویسید (دلخواه)…', 'Write a question to hold in mind (optional)…']),
      onInput: () => { wish = wishInput.value; },
    });

    const spreadBar = h('div', {
      class: 'avl-spread-bar',
      role: 'group',
      'aria-label': t(['انتخاب چیدمان کارت‌ها', 'Choose card spread']),
    },
      ...SPREADS.map((opt) =>
        h('button', {
          type: 'button',
          class: 'avl-spread-pill' + (opt.id === sp.id ? ' is-active' : ''),
          'aria-pressed': String(opt.id === sp.id),
          onClick: () => selectSpread(opt.id),
        },
          h('span', { class: 'avl-spread-count' }, t(opt.short)),
          h('strong', {}, t(opt.name)),
        ),
      ),
    );

    const prompt = seat(keeperLine());

    const slotsCls = 'avl-slots avl-slots-' + sp.count;
    const slots = h('div', { class: slotsCls },
      ...sp.positions.map((pos, idx) => {
        const item = picked[idx];
        const card = item ? cardById(item.id) : null;
        if (!item) {
          return h('div', { class: 'avl-slot-col' },
            h('span', { class: 'avl-slot-label' }, t(pos.label)),
            h('div', { class: 'avl-slot-empty' }, seal('moon'), num(idx + 1)),
          );
        }
        const slotBtnAttrs = {
          type: 'button',
          class: 'avl-slot-card' + (item.turned ? ' is-turned' : '') + (item.justTurned ? ' just-turned' : ''),
          'data-slot': String(idx),
          onClick: () => {
            if (!item.turned) turnSlot(idx);
            else { inspectId = card.id; render(); }
          },
        };
        if (!item.turned) {
          slotBtnAttrs['aria-label'] = t([`برگرداندن کارت ${num(idx + 1)}`, `Turn card ${num(idx + 1)}`]);
        }
        return h('div', { class: 'avl-slot-col' },
          h('span', { class: 'avl-slot-label' }, t(pos.label)),
          h('button', slotBtnAttrs,
            !item.turned ? aura('moon') : null,
            h('span', { class: 'avl-flip-inner' },
              h('span', { class: 'avl-side avl-card-back', 'aria-hidden': item.turned ? 'true' : null },
                h('img', { src: cardBackUrl(), alt: '' }),
                donePicking && !item.turned ? h('span', { class: 'avl-tap-pill', 'aria-hidden': 'true' }, t(['برگردان', 'Turn'])) : null,
              ),
              h('span', { class: 'avl-side avl-card-face', 'aria-hidden': item.turned ? null : 'true' },
                h('img', { src: cardUrl(card.id), alt: '' }),
                h('span', { class: 'avl-card-cap' }, h('strong', {}, t(card.name))),
              ),
            ),
          ),
        );
      }),
    );

    const actionRow = h('div', { class: 'avl-actions' });
    if (donePicking && !doneTurning) {
      actionRow.append(
        h('button', { type: 'button', class: 'avl-btn-primary avl-first', onClick: turnAll },
          sp.count === 1
            ? t(['برگرداندن کارت ✦', 'Turn Card ✦'])
            : t([`برگرداندن هر ${num(sp.count)} کارت ✦`, `Turn All ${num(sp.count)} Cards ✦`])),
      );
    } else if (doneTurning) {
      actionRow.append(
        h('button', { type: 'button', class: 'avl-btn-primary avl-first', onClick: openReading },
          t([`خواندن ${sp.name[0]} →`, `Read the ${sp.name[1]} →`])),
      );
    }

    const firstUnpickedIdx = fanIds.findIndex((_, i) => !picked.some((p) => p.fanIdx === i));
    const fanSection = !donePicking
      ? h('div', { class: 'avl-fan-section' },
        shuffling
          ? h('div', { class: 'avl-riffle-stage', 'aria-hidden': 'true' },
            ...Array.from({ length: 12 }, (_, i) =>
              h('div', {
                class: 'avl-riffle-leaf',
                style: `--i:${i};--side:${i % 2 ? 1 : -1}`,
              }, h('img', { src: cardBackUrl(), alt: '' })),
            ),
          )
          : h('div', { class: 'avl-fan' },
            ...fanIds.map((id, i) => {
              const isPicked = picked.some((p) => p.fanIdx === i);
              return h('button', {
                type: 'button',
                class: 'avl-fan-card' + (isPicked ? ' is-picked' : '') + (i === firstUnpickedIdx ? ' avl-first' : ''),
                'data-fan': String(i),
                style: { '--k': String(i - (fanIds.length - 1) / 2), '--step': (56 / Math.max(1, fanIds.length - 1)).toFixed(2) + 'deg' },
                disabled: isPicked,
                'aria-label': t([`انتخاب کارت ${num(i + 1)}`, `Pick card ${num(i + 1)}`]),
                onClick: () => pickFanCard(i),
              }, h('img', { src: cardBackUrl(), alt: '' }));
            }),
          ),
        h('div', { class: 'avl-actions' },
          h('button', {
            type: 'button',
            class: 'avl-btn-ghost' + (shuffling || firstUnpickedIdx === -1 ? ' avl-first' : ''),
            disabled: shuffling,
            onClick: () => {
              const avail = fanIds.map((_, i) => i).filter((i) => !picked.some((p) => p.fanIdx === i));
              if (avail.length) pickFanCard(avail[0]);
            },
          }, t(['انتخاب با سرنوشت ✦', 'Let Fate Pick Next ✦'])),
          h('button', {
            type: 'button',
            class: 'avl-btn-ghost',
            disabled: shuffling,
            onClick: () => triggerShuffleDeal(true),
          }, t(['بُر زدن ۷۸ کارت', 'Reshuffle 78 Cards'])),
        ),
      )
      : null;

    // The cards come first. Everything optional waits below them.
    return h('div', { class: 'avl-stage' },
      ambience('moon'),
      prompt,
      slots,
      actionRow.childElementCount ? actionRow : null,
      fanSection,
      // The question is optional, so it waits below the cards.
      h('div', { class: 'avl-wish-wrap' },
        h('label', { class: 'sr-only', for: wishId }, t(['پرسش شما', 'Your question'])),
        wishInput,
      ),
      h('details', { class: 'room-more avl-more', ...(sp.id !== 'causeway' ? { open: '' } : {}) },
        h('summary', {}, t(['چیدمان‌های دیگر', 'More spreads'])),
        spreadBar,
        renderMoonPill(),
      ),
      banner,
    );
  }

  function renderReadingView() {
    const cards = picked.map((p) => cardById(p.id));
    if (!cards.length) {
      view = 'table';
      return renderTableView();
    }
    const sp = spreadByCount(cards.length).id === spreadId ? currentSpread() : spreadByCount(cards.length);
    const ids = cards.map((c) => c.id);
    const idsKey = idsKeyFor(ids);
    const inJournal = journal.some((j) => (j.ids || []).join('-') === idsKey && (j.wish || '') === wish.trim());
    const rtl = isRtlMode();

    const hasLive = !!(aiReading && aiReading.key === idsKey && (aiReading.readingFa || aiReading.readingEn));
    const liveParas = hasLive
      ? (rtl
        ? (aiReading.paragraphsFa?.length ? aiReading.paragraphsFa : (aiReading.readingFa || aiReading.readingEn || '').split(/\n{2,}/).filter(Boolean))
        : (aiReading.paragraphsEn?.length ? aiReading.paragraphsEn : (aiReading.readingEn || aiReading.readingFa || '').split(/\n{2,}/).filter(Boolean)))
      : [];
    const readingHeadline = hasLive && (rtl ? aiReading.omenFa : aiReading.omenEn)
      ? (rtl ? aiReading.omenFa : aiReading.omenEn)
      : cards.length === 1
        ? t(cards[0].name)
        : t(cards[0].name) + ' · ' + t(cards[cards.length - 1].name);

    const chamberBanner = h('div', { class: 'avl-keeper-art avl-chamber-sm' },
      h('img', {
        src: new URL('../assets/art/avalon/chamber.webp', import.meta.url).href,
        alt: t(['تالار شمع‌آجین آوالون در مهتاب', 'Candlelit reading chamber of Avalon under moonlight']),
      }),
    );

    const triptychCls = 'avl-triptych' + (cards.length === 1 ? ' is-single' : cards.length === 2 ? ' is-two' : '');
    const triptych = h('div', { class: triptychCls },
      ...cards.map((card, i) =>
        h('button', {
          type: 'button',
          class: 'avl-trip-card',
          onClick: () => { inspectId = card.id; render(); },
        },
          h('img', { src: cardUrl(card.id), alt: '' }),
          h('div', { class: 'avl-trip-meta' },
            h('small', {}, sp.positions[i] ? t(sp.positions[i].label) : card.numeral),
            h('strong', {}, t(card.name)),
            h('span', {}, t(card.epithet)),
          ),
        ),
      ),
    );

    const proseNodes = [];
    if (aiLoading || hasLive) {
      proseNodes.push(
        h('div', { class: 'avl-ai-bar' },
          h('span', { class: 'avl-ai-kicker' },
            hasLive
              ? t(['تعبیر زندهٔ نگهبان آوالون', 'Live Reflection from the Keeper'])
              : t(['خوانش نوشتاری آوالون', 'Written Guide of Avalon'])),
          aiLoading
            ? h('span', { class: 'avl-ai-status', role: 'status' }, t(['نگهبان آوالون در حال خوانش است…', 'Asking the Keeper…']))
            : h('span', { class: 'avl-ai-status is-live' }, t(['✦ زنده', '✦ Live'])),
        ),
      );
    }

    if (hasLive && liveParas.length) {
      liveParas.forEach((para, idx) => {
        if (idx === liveParas.length - 1 && liveParas.length > 1) {
          proseNodes.push(
            h('div', { class: 'avl-step-box', dir: rtl ? 'rtl' : 'ltr' },
              h('strong', {}, t(['گام کوچک برای امروز:', 'Carry this with you:'])),
              h('p', {}, para),
            ),
          );
        } else {
          proseNodes.push(h('p', { dir: rtl ? 'rtl' : 'ltr' }, para));
        }
      });

      if (LIVE_ORACLE) {
        if (aiReading.followUpQ && (aiReading.replyFa || aiReading.replyEn)) {
          const replyText = rtl
            ? (aiReading.replyFa || aiReading.replyEn)
            : (aiReading.replyEn || aiReading.replyFa);
          proseNodes.push(
            h('div', { class: 'avl-followup-answer' },
              h('p', { class: 'avl-followup-q', dir: 'auto' },
                h('strong', {}, t(['پرسش پایانی شما: ', 'Your clarification: '])), aiReading.followUpQ),
              h('p', { dir: rtl ? 'rtl' : 'ltr' }, replyText),
            ),
          );
        } else if (navigator.onLine !== false) {
          const fqId = 'avl-followup-input';
          const suggested = cards[cards.length - 1]?.question
            ? t(cards[cards.length - 1].question)
            : t(['کدام جزئیات در این کارت‌ها را نادیده گرفته‌ام؟', 'What detail here deserves a second look?']);
          const fqInput = h('textarea', {
            id: fqId,
            class: 'avl-followup-input',
            rows: '2',
            maxlength: '400',
            dir: 'auto',
            readonly: followUpBusy,
            placeholder: t(['پیش از فرود آمدن مه، یک پرسش پایانی بپرسید…', 'Ask one final clarification before the mist closes…']),
            onInput: () => { followUpDraft = fqInput.value; },
          });
          fqInput.value = followUpDraft;

          proseNodes.push(
            h('form', { class: 'avl-followup-form', onSubmit: askFollowUp },
              h('label', { class: 'avl-followup-label', for: fqId },
                t(['یک پرسش پایانی از نگهبان آوالون', 'Ask the Keeper one clarification'])),
              fqInput,
              !followUpDraft.trim()
                ? h('button', {
                  type: 'button',
                  class: 'avl-suggest-btn',
                  onClick: () => { followUpDraft = suggested; render(); },
                }, '✦ ' + suggested)
                : null,
              followUpError
                ? h('p', { class: 'avl-followup-err', role: 'status' },
                  t(['ارتباط قطع شد — دوباره تلاش کنید.', 'The mist broke the connection — try asking once more.']))
                : null,
              h('div', { class: 'avl-followup-actions' },
                h('button', {
                  type: 'submit',
                  class: 'avl-btn-primary',
                  disabled: followUpBusy,
                }, followUpBusy
                  ? t(['در حال شنیدن…', 'Listening by the water…'])
                  : t(['بپرس ✦', 'Ask Once ✦'])),
              ),
            ),
          );
        }
      }
    } else {
      cards.forEach((card, i) => {
        const posLabel = sp.positions[i] ? t(sp.positions[i].label) : (t(['کارت ', 'Card ']) + num(i + 1));
        proseNodes.push(
          h('h3', { class: 'avl-subhead' }, posLabel + ' — ' + t(card.name)),
          h('p', {}, t(card.reading)),
        );
      });
      proseNodes.push(
        h('div', { class: 'avl-step-box' },
          h('strong', {}, t(['گام کوچک برای امروز:', 'Carry this with you:'])),
          h('p', {}, t(cards[cards.length - 1].step)),
        ),
      );
    }

    const saveBtn = h('button', {
      type: 'button',
      class: 'avl-btn-ghost',
      disabled: inJournal,
      onClick: () => {
        journal = [
          {
            ids,
            spreadId: sp.id,
            wish: wish.trim(),
            moon: [moon.fa, moon.en],
            aiReading: hasLive ? aiReading : null,
            at: Date.now(),
          },
          ...journal,
        ].slice(0, 48);
        saveJournal(journal);
        render();
      },
    }, inJournal ? t(['در دفترچه ذخیره شد ✓', 'Saved in Journal ✓']) : t(['ذخیره در دفترچه', 'Save to Journal']));

    const newDrawBtn = h('button', {
      type: 'button',
      class: 'avl-btn-primary avl-first',
      onClick: () => triggerShuffleDeal(true),
    }, t(['چیدمان و فال تازه', 'Draw a New Spread']));

    const finishBtn = h('button', {
      type: 'button',
      class: 'avl-btn-ghost',
      onClick: () => win({ score: Math.max(1, spreadCount) }),
    }, t(['پایان و ثبت یادگاری', 'Finish & Collect Keepsake']));

    return h('article', { class: 'avl-paper' },
      ambience('moon'),
      chamberBanner,
      seat(t(['این است آنچه در کارت‌هایتان می‌بینم. با آرامش بخوانید.', 'Here is what I see in your cards. Read at your own pace.'])),
      renderMoonPill(),
      h('h2', { class: 'avl-reading-title' }, readingHeadline),
      wish.trim()
        ? h('p', { class: 'avl-wish-echo' },
          h('strong', {}, t(['پرسش شما: ', 'Your question: '])), wish.trim())
        : null,
      triptych,
      h('div', { class: 'avl-prose' }, ...proseNodes),
      h('div', { class: 'avl-actions' }, saveBtn, newDrawBtn, finishBtn),
      h('p', { class: 'avl-credit' },
        t(['۷۸ کارت نقاشی‌شدهٔ آوالون · موسیقی چنگ: فرانک شروتر (CC BY 4.0)', '78 Illuminated Cards of Avalon · Harp: Medieval Dream by Frank Schröter (CC BY 4.0)'])),
    );
  }

  function renderGalleryView() {
    function buildCards() {
      const q = galleryQuery.trim().toLowerCase();
      const filtered = AVALON_DECK.filter((card) => {
        if (galleryRealm !== 'all' && card.realm[1] !== galleryRealm) return false;
        if (!q) return true;
        return card.name[1].toLowerCase().includes(q)
          || card.name[0].includes(q)
          || card.epithet[1].toLowerCase().includes(q)
          || card.epithet[0].includes(q)
          || card.element[1].toLowerCase().includes(q)
          || card.element[0].includes(q)
          || card.realm[1].toLowerCase().includes(q)
          || card.realm[0].includes(q)
          || card.numeral.toLowerCase() === q
          || String(card.id) === q;
      });
      if (!filtered.length) {
        return [h('p', { class: 'avl-empty' }, t(['کارتی با این جست‌وجو پیدا نشد.', 'No matching Avalon card found.']))];
      }
      return filtered.map((card) =>
        h('button', {
          type: 'button',
          class: 'avl-trip-card',
          onClick: () => { inspectId = card.id; render(); },
        },
          h('img', { src: cardUrl(card.id), alt: '', loading: 'lazy' }),
          h('div', { class: 'avl-trip-meta' },
            h('small', {}, card.numeral + ' · ' + t(card.element)),
            h('strong', {}, t(card.name)),
          ),
        ),
      );
    }

    const searchInput = h('input', {
      type: 'search',
      class: 'avl-wish-input',
      dir: 'auto',
      value: galleryQuery,
      'aria-label': t(['جست‌وجو در ۷۸ کارت آوالون', 'Search 78 cards of Avalon']),
      placeholder: t(['جست‌وجو با نام، عنصر یا شماره کارت…', 'Search 78 cards by name, element, or number…']),
      onInput: () => {
        galleryQuery = searchInput.value;
        const grid = shell.querySelector('.avl-gallery-grid');
        if (grid) grid.replaceChildren(...buildCards());
      },
    });

    const filterBar = h('div', {
      class: 'avl-filter-bar',
      role: 'group',
      'aria-label': t(['فیلتر بر اساس قلمرو', 'Filter cards by realm']),
    },
      ...REALMS.map((r) =>
        h('button', {
          type: 'button',
          class: 'avl-filter-pill' + (galleryRealm === r.id ? ' is-active' : ''),
          'aria-pressed': String(galleryRealm === r.id),
          onClick: () => { galleryRealm = r.id; render(); },
        }, t(r.label)),
      ),
    );

    return h('div', { class: 'avl-panel' },
      h('h2', { class: 'avl-reading-title' }, t(['۷۸ کارت نقاشی‌شدهٔ آوالون', 'The 78 Painted Cards of Avalon'])),
      filterBar,
      searchInput,
      h('div', { class: 'avl-gallery-grid' }, ...buildCards()),
    );
  }

  function renderAcademyView() {
    if (!quizCard) newQuizRound();
    const answered = quizAnswer !== null;
    const isCorrect = answered && quizAnswer === quizCard.id;

    return h('div', { class: 'avl-panel' },
      h('p', { class: 'avl-academy-kicker' },
        t([
          `آکادمی آوالون · پیاپی ${num(quizStats.streak)} · امتیاز ${num(quizStats.right)} از ${num(quizStats.total)}`,
          `Avalon Lore Academy · Streak ${num(quizStats.streak)} · Score ${num(quizStats.right)}/${num(quizStats.total)}`,
        ])),
      h('h2', { class: 'avl-reading-title' }, t(['این نقاشی کدام کارت آوالون است؟', 'Which Card Speaks Here?'])),
      h('div', { class: 'avl-quiz-box' },
        h('img', {
          class: 'avl-quiz-art',
          src: cardUrl(quizCard.id),
          alt: t(['نقاشی معمایی از دستهٔ کارت‌های آوالون', 'Mystery illuminated painting from the Avalon deck']),
        }),
        h('p', { class: 'avl-quiz-clue' }, '«' + t(quizCard.epithet) + '»'),
        h('div', { class: 'avl-quiz-opts' },
          ...quizOpts.map((opt) => {
            const cls = !answered
              ? ''
              : opt.id === quizCard.id
                ? ' is-correct'
                : opt.id === quizAnswer
                  ? ' is-wrong'
                  : '';
            return h('button', {
              type: 'button',
              class: 'avl-quiz-opt' + cls,
              disabled: answered,
              onClick: () => answerQuiz(opt.id),
            }, t(opt.name));
          }),
        ),
        answered
          ? h('div', { class: 'avl-quiz-feedback', role: 'status' },
            h('p', { class: 'avl-quiz-verdict' },
              isCorrect
                ? t(['آفرین! درست شناختید ✦', 'Well seen! Correct ✦'])
                : t([`این کارت «${quizCard.name[0]}» بود.`, `That card is ${quizCard.name[1]}.`])),
            h('p', { class: 'avl-quiz-lore' }, t(quizCard.detail)),
            h('div', { class: 'avl-actions' },
              h('button', {
                type: 'button',
                class: 'avl-btn-primary avl-first',
                onClick: () => { newQuizRound(); render(); },
              }, t(['کارت بعدی →', 'Next Card →'])),
              h('button', {
                type: 'button',
                class: 'avl-btn-ghost',
                onClick: () => { view = 'gallery'; render(); },
              }, t(['تماشای ۷۸ کارت', 'Browse 78 Cards'])),
            ),
          )
          : null,
      ),
    );
  }

  function renderJournalView() {
    const elemCounts = new Map();
    const cardCounts = new Map();
    let totalDrawn = 0;
    for (const entry of journal) {
      for (const id of entry.ids || []) {
        const card = cardById(id);
        if (!card) continue;
        totalDrawn += 1;
        const elemKey = card.element[1];
        const prev = elemCounts.get(elemKey) || { pair: card.element, count: 0 };
        prev.count += 1;
        elemCounts.set(elemKey, prev);
        cardCounts.set(card.id, (cardCounts.get(card.id) || 0) + 1);
      }
    }
    const sortedElems = [...elemCounts.values()].sort((a, b) => b.count - a.count);
    const maxElem = sortedElems[0]?.count || 1;
    const topCardEntry = [...cardCounts.entries()].sort((a, b) => b[1] - a[1])[0];
    const topCard = topCardEntry ? cardById(topCardEntry[0]) : null;

    const statsGrid = h('div', { class: 'avl-stats-grid' },
      h('div', { class: 'avl-stat-box' },
        h('strong', {}, num(journal.length)),
        h('span', {}, t(['خوانش‌ها', 'Spreads'])),
      ),
      h('div', { class: 'avl-stat-box' },
        h('strong', {}, num(totalDrawn)),
        h('span', {}, t(['کارت‌ها', 'Cards Drawn'])),
      ),
      h('div', { class: 'avl-stat-box' },
        h('strong', {}, topCard ? t(topCard.name) : '—'),
        h('span', {}, t(['پرتکرارترین کارت', 'Frequent Card'])),
      ),
      h('div', { class: 'avl-stat-box' },
        h('strong', {}, num(quizStats.right) + '/' + num(quizStats.total)),
        h('span', {}, t(['امتیاز آکادمی', 'Academy Score'])),
      ),
    );

    const elemSection = sortedElems.length
      ? h('div', { class: 'avl-elem-panel' },
        h('h3', { class: 'avl-elem-head' }, t(['تحلیل عناصر در خوانش‌های شما', 'Elemental Balance'])),
        h('div', { class: 'avl-bars' },
          ...sortedElems.map(({ pair, count }) =>
            h('div', { class: 'avl-bar-row' },
              h('span', { class: 'avl-bar-name' }, t(pair)),
              h('div', { class: 'avl-bar-track', 'aria-hidden': 'true' },
                h('div', { class: 'avl-bar-fill', style: `width:${Math.round((count / maxElem) * 100)}%` }),
              ),
              h('span', { class: 'avl-bar-val' }, num(count)),
            ),
          ),
        ),
      )
      : null;

    if (!journal.length) {
      return h('div', { class: 'avl-panel' },
        h('h2', { class: 'avl-reading-title' }, t(['دفترچه و تحلیل آوالون', 'Avalon Chronicle'])),
        statsGrid,
        h('p', { class: 'avl-empty' },
          t(['هنوز خوانشی ذخیره نکرده‌اید. کارت‌هایتان را بکشید و روی ذخیره در دفترچه بزنید.',
            'No spreads saved yet. Draw cards and tap Save to Journal to keep them and track your elemental balance here.'])),
        h('div', { class: 'avl-actions' },
          h('button', { type: 'button', class: 'avl-btn-primary avl-first', onClick: () => { view = 'table'; render(); } },
            t(['بازگشت به میز کارت‌ها', 'Return to the Table']))),
      );
    }

    return h('div', { class: 'avl-panel' },
      h('h2', { class: 'avl-reading-title' }, t(['دفترچه و تحلیل آوالون', 'Avalon Chronicle'])),
      statsGrid,
      elemSection,
      h('div', { class: 'avl-journal-list' },
        ...journal.map((entry, idx) => {
          const cs = (entry.ids || []).map(cardById);
          const thumbs = cs.slice(0, 3);
          const titleLabel = cs.length <= 3
            ? cs.map((c) => t(c.name)).join(' · ')
            : t(cs[0].name) + ' → ' + t(cs[cs.length - 1].name) + ' (' + num(cs.length) + ')';
          return h('div', { class: 'avl-journal-row' },
            h('button', {
              type: 'button',
              class: 'avl-journal-btn',
              onClick: () => {
                abortAi();
                spreadId = entry.spreadId && SPREADS.some((s) => s.id === entry.spreadId)
                  ? entry.spreadId
                  : spreadByCount(cs.length).id;
                wish = entry.wish || '';
                picked = (entry.ids || []).map((id, i) => ({ fanIdx: i, id, turned: true, justTurned: false }));
                aiReading = entry.aiReading || null;
                followUpDraft = '';
                followUpError = false;
                view = 'reading';
                render();
              },
            },
              h('span', { class: 'avl-j-thumbs' },
                ...thumbs.map((c) => h('img', { src: cardUrl(c.id), alt: '' })),
              ),
              h('span', { class: 'avl-j-copy' },
                h('strong', {}, titleLabel),
                entry.moon ? h('small', { class: 'avl-j-moon' }, t(entry.moon)) : null,
                entry.wish ? h('span', {}, entry.wish) : null,
              ),
            ),
            h('button', {
              type: 'button',
              class: 'avl-del-btn',
              'aria-label': t(['حذف از دفترچه', 'Remove from journal']),
              onClick: () => {
                journal.splice(idx, 1);
                saveJournal(journal);
                render();
              },
            }, '×'),
          );
        }),
      ),
    );
  }

  function renderInspectModal() {
    if (!inspectId) return null;
    const card = cardById(inspectId);
    return h('div', {
      class: 'avl-modal',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': t(card.name),
      onClick: (e) => { if (e.target === e.currentTarget) { inspectId = null; render(); } },
    },
      h('div', { class: 'avl-modal-card' },
        h('img', { src: cardUrl(card.id), alt: t(card.name) }),
        h('span', { class: 'avl-modal-kicker' },
          card.numeral + ' · ' + t(card.realm) + ' · ' + t(card.element)),
        h('h3', {}, t(card.name)),
        h('p', { class: 'avl-modal-ep' }, t(card.epithet)),
        h('p', {}, t(card.detail)),
        h('p', {}, t(card.reading)),
        h('button', { type: 'button', class: 'avl-btn-primary', onClick: () => { inspectId = null; render(); } },
          t(['بستن', 'Close'])),
      ),
    );
  }

  function render() {
    const body = view === 'reading'
      ? renderReadingView()
      : view === 'gallery'
        ? renderGalleryView()
        : view === 'academy'
          ? renderAcademyView()
          : view === 'journal'
            ? renderJournalView()
            : renderTableView();
    const modal = renderInspectModal();
    shell.replaceChildren(renderTopBar(), body, ...(modal ? [modal] : []));
    fx.after();
    const fan = shell.querySelector('.avl-fan');
    if (fan) fanGestures(fan, 'avl', pickFanCard);
  }

  // The keeper deals a fresh fan when the table opens.
  if (view === 'table' && !picked.length && !reduceMotion) triggerShuffleDeal(true);
  else render();

  if (view === 'reading' && picked.length && !aiReading && LIVE_ORACLE && navigator.onLine !== false) {
    requestLiveAvalon(picked.map((p) => cardById(p.id)));
  }

  return () => {
    left = true;
    abortAi();
    clearTimers();
    stopHarp();
    synth.close();
  };
}

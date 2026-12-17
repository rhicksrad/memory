import { h } from './ui.js';
import { TAROT_DECK } from './tarot-deck.js';
import { tableFx, dealerSeat, ambience, seal, aura, fanGestures } from './dealer-fx.js';

const JOURNAL_KEY = 'keep-in-mind-tarot-journal-v1';
const QUIZ_KEY = 'keep-in-mind-tarot-academy-v1';
const FACE_KEY = 'keep-in-mind-tarot-face-v1';
const REV_KEY = 'keep-in-mind-tarot-reversals-v1';

const TAROT_COUNCIL = [
  { file: 'faces/face-01.webp', focus: [550, 140], name: ['آرشیودار رازهای کهن', 'The Archivist of the Arcana'] },
  { file: 'faces/face-02.webp', focus: [300, 125], name: ['اخترشناس ونیزی', 'The Venetian Stargazer'] },
  { file: 'faces/face-03.webp', focus: [280, 140], name: ['وقایع‌نگار فلورانسی', 'The Florentine Chronicler'] },
];

const LIVE_ORACLE = typeof location !== 'undefined'
  && location.protocol === 'https:'
  && navigator.onLine !== false
  ? (document.querySelector('meta[name="oracle-origin"]')?.content || '')
  : '';
const ORACLE_KEY = 'N6On9JmeEkhr4ICdcl2kMx8P8rCCyq31';

const SPREADS = [
  {
    id: 'single',
    count: 1,
    name: ['تک‌کارت روز', 'Single Card'],
    short: ['۱ کارت', '1 Card'],
    positions: [
      { label: ['۱ · کارت لحظه', 'I · Card of the Hour'] },
    ],
  },
  {
    id: 'two-paths',
    count: 2,
    name: ['دو مسیر', 'Two Paths'],
    short: ['۲ کارت', '2 Cards'],
    positions: [
      { label: ['۱ · مسیر نخست', 'I · First Path'] },
      { label: ['۲ · مسیر دوم', 'II · Second Path'] },
    ],
  },
  {
    id: 'past-present-future',
    count: 3,
    name: ['گذشته · اکنون · آینده', 'Past · Present · Future'],
    short: ['۳ کارت', '3 Cards'],
    positions: [
      { label: ['۱ · گذشته', 'I · Past'] },
      { label: ['۲ · اکنون', 'II · Present'] },
      { label: ['۳ · آینده', 'III · Future'] },
    ],
  },
  {
    id: 'elemental-cross',
    count: 5,
    name: ['صلیب عناصر', 'Elemental Cross'],
    short: ['۵ کارت', '5 Cards'],
    positions: [
      { label: ['۱ · روح (مرکز)', 'I · Spirit (Center)'] },
      { label: ['۲ · آتش (انگیزه)', 'II · Fire (Drive)'] },
      { label: ['۳ · آب (احساس)', 'III · Water (Heart)'] },
      { label: ['۴ · هوا (اندیشه)', 'IV · Air (Mind)'] },
      { label: ['۵ · خاک (عمل)', 'V · Earth (Ground)'] },
    ],
  },
  {
    id: 'horseshoe',
    count: 7,
    name: ['نعل هفت‌گانه', 'The Horseshoe'],
    short: ['۷ کارت', '7 Cards'],
    positions: [
      { label: ['۱ · ریشه', 'I · Past Roots'] },
      { label: ['۲ · اکنون', 'II · Present'] },
      { label: ['۳ · نهان', 'III · Hidden'] },
      { label: ['۴ · آزمون', 'IV · Challenge'] },
      { label: ['۵ · پیرامون', 'V · Others'] },
      { label: ['۶ · پند', 'VI · Counsel'] },
      { label: ['۷ · افق', 'VII · Horizon'] },
    ],
  },
  {
    id: 'celtic-cross',
    count: 10,
    name: ['صلیب سلتیک', 'Celtic Cross'],
    short: ['۱۰ کارت', '10 Cards'],
    positions: [
      { label: ['۱ · اکنون', 'I · Present'] },
      { label: ['۲ · چالش', 'II · Crossing'] },
      { label: ['۳ · بنیاد', 'III · Foundation'] },
      { label: ['۴ · گذشته', 'IV · Recent Past'] },
      { label: ['۵ · چشم‌انداز', 'V · Crown'] },
      { label: ['۶ · گام بعدی', 'VI · Near Future'] },
      { label: ['۷ · جایگاه تو', 'VII · Stance'] },
      { label: ['۸ · محیط', 'VIII · World'] },
      { label: ['۹ · امید و بیم', 'IX · Hopes & Fears'] },
      { label: ['۱۰ · فرجام', 'X · Outcome'] },
    ],
  },
];

const SUITS = [
  { id: 'all', label: ['همه ۷۸ کارت', 'All 78'] },
  { id: 'Major Arcana', label: ['رازهای بزرگ', 'Major Arcana'] },
  { id: 'Wands', label: ['چوب‌دست‌ها', 'Wands'] },
  { id: 'Cups', label: ['جام‌ها', 'Cups'] },
  { id: 'Swords', label: ['شمشیرها', 'Swords'] },
  { id: 'Pentacles', label: ['سکه‌ها', 'Pentacles'] },
];

function getMoonPhase(date = new Date()) {
  const synodic = 29.530588853;
  const knownNew = Date.UTC(2000, 0, 6, 18, 14, 0);
  const days = (date.getTime() - knownNew) / 86400000;
  const phase = (((days % synodic) + synodic) % synodic) / synodic;
  const illum = Math.round(((1 - Math.cos(phase * 2 * Math.PI)) / 2) * 100);
  const idx = Math.floor(phase * 8 + 0.5) % 8;
  const names = [
    { fa: 'ماه نو', en: 'New Moon', omen: ['آغاز خاموش بر مخمل شب', 'Quiet seed upon dark velvet'] },
    { fa: 'هلال فزاینده', en: 'Waxing Crescent', omen: ['نخستین باریکهٔ نیت', 'First silver thread of intention'] },
    { fa: 'تربیع اول', en: 'First Quarter', omen: ['زمان انتخاب روشن', 'Moment of clear decision'] },
    { fa: 'محدب فزاینده', en: 'Waxing Gibbous', omen: ['بالیدن و شکل‌گیری', 'Gathering form before fullness'] },
    { fa: 'ماه کامل (بدر)', en: 'Full Moon', omen: ['وضوح کامل بر میز تاروت', 'Luminous clarity across the cloth'] },
    { fa: 'محدب کاهنده', en: 'Waning Gibbous', omen: ['برداشت و تأمل', 'Reflection and shared insight'] },
    { fa: 'تربیع آخر', en: 'Last Quarter', omen: ['رها کردن آنچه به پایان رسیده', 'Setting down what is complete'] },
    { fa: 'هلال کاهنده', en: 'Waning Crescent', omen: ['سکوت، شهود و آرامش', 'Stillness, intuition, and rest'] },
  ];
  return { ...names[idx], illum, idx };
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
  return TAROT_DECK.find((c) => c.id === id) || TAROT_DECK[0];
}

function cardUrl(id) {
  return new URL(`../assets/art/tarot/cards/${id}.webp`, import.meta.url).href;
}

function cardBackUrl() {
  return new URL('../assets/art/tarot/card-back.webp', import.meta.url).href;
}

function loadReversalsPref() {
  try {
    const raw = localStorage.getItem(REV_KEY);
    if (raw === null) return true; // ON by default
    return raw !== 'false';
  } catch {
    return true;
  }
}

function saveReversalsPref(enabled) {
  try {
    localStorage.setItem(REV_KEY, String(Boolean(enabled)));
  } catch { /* ignore */ }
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

export function tarot(ctx) {
  const { root, level, num, t, win, save } = ctx;
  const saved = ctx.state?.id === 'tarot' ? ctx.state : null;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const synth = makeCardSynth();
  const moon = getMoonPhase();

  let spreadId = saved?.spreadId && SPREADS.some((s) => s.id === saved.spreadId)
    ? saved.spreadId
    : 'past-present-future';
  let view = saved?.view || 'table'; // table | reading | gallery | academy | journal
  let wish = saved?.wish || '';
  let reversalsOn = typeof saved?.reversalsOn === 'boolean' ? saved.reversalsOn : loadReversalsPref();

  const initialFanSize = fanSizeFor(spreadById(spreadId));
  let fanIds = Array.isArray(saved?.fanIds) && saved.fanIds.length >= spreadById(spreadId).count
    ? saved.fanIds
    : shuffleIds(TAROT_DECK.map((c) => c.id)).slice(0, initialFanSize);
  let picked = Array.isArray(saved?.picked)
    ? saved.picked.map((p) => ({ ...p, reversed: Boolean(p.reversed), justTurned: false }))
    : []; // [{ fanIdx, id, reversed, turned, justTurned }]
  let spreadCount = saved?.spreadCount || 0;
  let inspectCard = null; // { id, reversed }
  let shuffling = false;
  let lastTurned = -1; // the slot the reader names

  // Gallery state
  let gallerySuit = 'all';
  let galleryQuery = '';

  // Academy Quiz state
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

  // Erik Satie, Gymnopédie No. 1 (CC0)
  let musicAudio = null;
  let musicOn = false;

  let councilIdx = (() => {
    try {
      const prev = Number(localStorage.getItem(FACE_KEY));
      const next = Number.isInteger(prev) && prev >= 0 ? (prev + 1) % TAROT_COUNCIL.length : 0;
      localStorage.setItem(FACE_KEY, String(next));
      return next;
    } catch {
      return 0;
    }
  })();

  function nextGuide() {
    councilIdx = (councilIdx + 1) % TAROT_COUNCIL.length;
    try { localStorage.setItem(FACE_KEY, String(councilIdx)); } catch { /* ignore */ }
  }

  function currentSpread() {
    return spreadById(spreadId);
  }

  function stopMusic() {
    if (musicAudio) {
      musicAudio.pause();
      musicAudio.currentTime = 0;
    }
    musicOn = false;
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

  function syncMusicBtn(btn) {
    if (!btn) return;
    btn.setAttribute('aria-pressed', String(musicOn));
    btn.textContent = musicOn
      ? t(['توقف پیانو', 'Pause Nocturne'])
      : t(['نوای پیانو', 'Play Nocturne']);
  }

  function toggleMusic(btn) {
    if (!musicAudio) {
      musicAudio = new Audio(new URL('../assets/audio/tarot-nocturne.mp3', import.meta.url).href);
      musicAudio.loop = true;
      musicAudio.volume = 0.5;
    }
    if (musicOn) {
      musicAudio.pause();
      musicOn = false;
    } else {
      musicOn = true;
      musicAudio.play().catch(() => {
        musicOn = false;
        syncMusicBtn(btn);
      });
    }
    syncMusicBtn(btn);
  }

  function persist() {
    save({
      id: 'tarot',
      level,
      view: view === 'reading' ? 'reading' : 'table',
      spreadId,
      wish,
      reversalsOn,
      fanIds,
      picked: picked.map(({ fanIdx, id, reversed, turned }) => ({
        fanIdx,
        id,
        reversed: Boolean(reversed),
        turned: Boolean(turned),
      })),
      spreadCount,
      aiReading,
    });
  }

  function newQuizRound() {
    quizAnswer = null;
    const pool = shuffleIds(TAROT_DECK);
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
    fanIds = shuffleIds(TAROT_DECK.map((c) => c.id)).slice(0, fanSizeFor(sp));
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
    const reversed = reversalsOn ? Math.random() < 0.28 : false;
    synth.play('flip');
    fx.pick(fanIdx, picked.length);
    picked = [...picked, { fanIdx, id, reversed, turned: false, justTurned: false }];
    persist();
    render();
  }

  function turnSlot(slotIdx) {
    const sp = currentSpread();
    if (picked.length < sp.count) return;
    if (!picked[slotIdx] || picked[slotIdx].turned) return;
    synth.play('flip');
    lastTurned = slotIdx;
    fx.turn(slotIdx, cardById(picked[slotIdx].id)?.suit === 'Major Arcana');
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

  function spreadKeyFor(items) {
    return items.map((p) => `${p.id}:${p.reversed ? 'r' : 'u'}`).join('-');
  }

  async function requestLiveTarot(items) {
    if (!LIVE_ORACLE || navigator.onLine === false || !items.length) return;
    const ids = items.map((p) => p.id);
    const reversed = items.map((p) => Boolean(p.reversed));
    const key = spreadKeyFor(items);
    const trimmedWish = wish.trim();
    if (aiReading && aiReading.key === key && (aiReading.wish || '') === trimmedWish) return;

    abortAi();
    const seq = ++aiSeq;
    const controller = new AbortController();
    aiAbort = controller;
    aiLoading = true;
    followUpError = false;
    render();

    const sp = spreadByCount(ids.length).id === spreadId ? currentSpread() : spreadByCount(ids.length);
    const timeout = setTimeout(() => controller.abort(), 42000);
    try {
      const res = await fetch(LIVE_ORACLE + '/api/tarot', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Oracle-Key': ORACLE_KEY,
        },
        body: JSON.stringify({
          ids,
          reversed,
          spread: sp.name[1],
          positions: sp.positions.map((pos) => pos.label[1]),
          wish: trimmedWish,
          moonPhase: `${moon.en} (${moon.illum}%)`,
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
    if (!q || !picked.length) return;

    const sp = spreadByCount(picked.length).id === spreadId ? currentSpread() : spreadByCount(picked.length);
    const seq = aiSeq;
    const controller = new AbortController();
    aiAbort = controller;
    followUpBusy = true;
    followUpError = false;
    render();

    const timeout = setTimeout(() => controller.abort(), 36000);
    try {
      const res = await fetch(LIVE_ORACLE + '/api/tarot', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Oracle-Key': ORACLE_KEY,
        },
        body: JSON.stringify({
          ids: picked.map((p) => p.id),
          reversed: picked.map((p) => Boolean(p.reversed)),
          spread: sp.name[1],
          positions: sp.positions.map((pos) => pos.label[1]),
          wish: wish.trim(),
          priorReading: aiReading.readingEn || aiReading.readingFa,
          followUp: true,
          question: q,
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
      requestLiveTarot(picked);
    }
  }

  const shell = h('div', { class: 'trt-shell', 'data-game': 'tarot' });
  root.replaceChildren(shell);
  const fx = tableFx({ shell, prefix: 'trt', theme: 'gold', back: cardBackUrl() });

  // What the reader says at each moment of the table. It is also the
  // table's status line, so screen readers hear the same words.
  function readerLine() {
    const sp = currentSpread();
    const n = sp.count;
    const remaining = n - picked.length;
    const turned = picked.filter((p) => p.turned).length;
    if (shuffling) return t(['بگذارید برایتان بُر بزنم. پرسش‌تان را در دل نگه دارید.', 'Let me shuffle for you. Hold your question in mind.']);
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
    const tone = card && (last.reversed ? t([card.reversedFa, card.reversedEn]) : t([card.uprightFa, card.uprightEn])).split(/[،,]/)[0].trim();
    const named = card ? `${t([card.nameFa, card.name])}: ${tone}. ` : '';
    if (turned < n) return named || t(['کارت بعدی را برگردانید.', 'Turn the next one when you like.']);
    return named + (n > 1
      ? t(['بیایید با هم بخوانیمشان.', 'Shall we read them together?'])
      : t(['بیایید با هم بخوانیمش.', 'Shall we read it together?']));
  }
  function seat(say) {
    const guide = TAROT_COUNCIL[councilIdx % TAROT_COUNCIL.length];
    return dealerSeat({
      face: new URL(`../assets/art/tarot/${guide.file}`, import.meta.url).href,
      focus: guide.focus,
      name: t(guide.name),
      say,
      theme: 'gold',
      sayClass: 'trt-prompt',
    });
  }

  function renderTopBar() {
    const sp = currentSpread();
    const musicBtn = h('button', {
      type: 'button',
      class: 'trt-chip',
      'aria-pressed': String(musicOn),
      onClick: () => toggleMusic(musicBtn),
    }, musicOn ? t(['توقف پیانو', 'Pause Nocturne']) : t(['نوای پیانو', 'Play Nocturne']));

    const tableBtn = h('button', {
      type: 'button',
      class: 'trt-chip' + (view === 'table' || view === 'reading' ? ' is-active' : ''),
      'aria-pressed': String(view === 'table' || view === 'reading'),
      onClick: () => {
        view = picked.length === sp.count && picked.every((p) => p.turned) ? 'reading' : 'table';
        render();
      },
    }, t(['میز تاروت', 'Spread']));

    const galleryBtn = h('button', {
      type: 'button',
      class: 'trt-chip' + (view === 'gallery' ? ' is-active' : ''),
      'aria-pressed': String(view === 'gallery'),
      onClick: () => { view = 'gallery'; render(); },
    }, t(['۷۸ کارت', '78 Cards']));

    const academyBtn = h('button', {
      type: 'button',
      class: 'trt-chip' + (view === 'academy' ? ' is-active' : ''),
      'aria-pressed': String(view === 'academy'),
      onClick: () => {
        if (!quizCard) newQuizRound();
        view = 'academy';
        render();
      },
    }, t(['آکادمی', 'Academy']));

    const journalBtn = h('button', {
      type: 'button',
      class: 'trt-chip' + (view === 'journal' ? ' is-active' : ''),
      'aria-pressed': String(view === 'journal'),
      onClick: () => { view = 'journal'; render(); },
    }, t(['دفترچه', 'Journal']) + (journal.length ? ' (' + num(journal.length) + ')' : ''));

    return h('div', {
      class: 'trt-bar',
      role: 'toolbar',
      'aria-label': t(['بخش‌های تاروت کلاسیک', 'Classical Tarot views']),
    }, tableBtn, galleryBtn, academyBtn, journalBtn, musicBtn);
  }

  function renderTableView() {
    const sp = currentSpread();
    const donePicking = picked.length >= sp.count;
    const doneTurning = donePicking && picked.every((p) => p.turned);
    const guide = TAROT_COUNCIL[councilIdx % TAROT_COUNCIL.length];

    const banner = h('div', { class: 'trt-reader-art' },
      h('img', {
        src: new URL(`../assets/art/tarot/${guide.file}`, import.meta.url).href,
        alt: t(guide.name),
      }),
      h('button', {
        type: 'button',
        class: 'trt-face-cycle',
        onClick: () => {
          nextGuide();
          render();
        },
      }, `✦ ${t(guide.name)} (${num((councilIdx % TAROT_COUNCIL.length) + 1)}/${num(TAROT_COUNCIL.length)}) ↻`),
    );

    const revToggle = h('button', {
      type: 'button',
      class: 'trt-rev-pill' + (reversalsOn ? ' is-active' : ''),
      'aria-pressed': String(reversalsOn),
      onClick: () => {
        reversalsOn = !reversalsOn;
        saveReversalsPref(reversalsOn);
        persist();
        render();
      },
    }, reversalsOn
      ? t(['کارت‌های وارونه: روشن ⇅', 'Reversals: ON ⇅'])
      : t(['کارت‌های وارونه: خاموش', 'Reversals: OFF']));

    const wishId = 'trt-wish-input';
    const wishInput = h('input', {
      id: wishId,
      type: 'text',
      class: 'trt-wish-input',
      dir: 'auto',
      value: wish,
      maxlength: '180',
      placeholder: t(['پرسش یا نیت خود را بنویسید (دلخواه)…', 'Hold a question in mind (optional)…']),
      onInput: () => { wish = wishInput.value; },
    });

    const spreadBar = h('div', {
      class: 'trt-spread-bar',
      role: 'group',
      'aria-label': t(['انتخاب چیدمان تاروت', 'Choose Tarot spread']),
    },
      ...SPREADS.map((opt) =>
        h('button', {
          type: 'button',
          class: 'trt-spread-pill' + (opt.id === sp.id ? ' is-active' : ''),
          'aria-pressed': String(opt.id === sp.id),
          onClick: () => selectSpread(opt.id),
        },
          h('span', { class: 'trt-spread-count' }, t(opt.short)),
          h('strong', {}, t(opt.name)),
        ),
      ),
    );

    const prompt = seat(readerLine());

    const slotsCls = 'trt-slots trt-slots-' + sp.count;
    const slots = h('div', { class: slotsCls },
      ...sp.positions.map((pos, idx) => {
        const item = picked[idx];
        const card = item ? cardById(item.id) : null;
        if (!item) {
          return h('div', { class: 'trt-slot-col' },
            h('span', { class: 'trt-slot-label' }, t(pos.label)),
            h('div', { class: 'trt-slot-empty' }, seal('gold'), num(idx + 1)),
          );
        }
        const slotBtnAttrs = {
          type: 'button',
          class: 'trt-slot-card' + (item.turned ? ' is-turned' : '') + (item.justTurned ? ' just-turned' : ''),
          'data-slot': String(idx),
          onClick: () => {
            if (!item.turned) turnSlot(idx);
            else { inspectCard = { id: card.id, reversed: item.reversed }; render(); }
          },
        };
        if (!item.turned) {
          slotBtnAttrs['aria-label'] = t([`برگرداندن کارت ${num(idx + 1)}`, `Turn card ${num(idx + 1)}`]);
        }
        return h('div', { class: 'trt-slot-col' },
          h('span', { class: 'trt-slot-label' }, t(pos.label)),
          h('button', slotBtnAttrs,
            !item.turned ? aura('gold') : null,
            h('span', { class: 'trt-flip-inner' },
              h('span', { class: 'trt-side trt-card-back', 'aria-hidden': item.turned ? 'true' : null },
                h('img', { src: cardBackUrl(), alt: '' }),
                donePicking && !item.turned ? h('span', { class: 'trt-tap-pill', 'aria-hidden': 'true' }, t(['برگردان', 'Turn'])) : null,
              ),
              h('span', { class: 'trt-side trt-card-face', 'aria-hidden': item.turned ? null : 'true' },
                h('img', {
                  src: cardUrl(card.id),
                  alt: '',
                  class: item.reversed ? 'is-reversed' : '',
                }),
                item.reversed
                  ? h('span', { class: 'trt-rev-badge' }, t(['وارونه', 'Reversed']))
                  : null,
                h('span', { class: 'trt-card-cap' }, h('strong', {}, t([card.nameFa, card.name]))),
              ),
            ),
          ),
        );
      }),
    );

    const actionRow = h('div', { class: 'trt-actions' });
    if (donePicking && !doneTurning) {
      actionRow.append(
        h('button', { type: 'button', class: 'trt-btn-primary trt-first', onClick: turnAll },
          sp.count === 1
            ? t(['برگرداندن کارت ✦', 'Turn Card ✦'])
            : t([`برگرداندن هر ${num(sp.count)} کارت ✦`, `Turn All ${num(sp.count)} Cards ✦`])),
      );
    } else if (doneTurning) {
      actionRow.append(
        h('button', { type: 'button', class: 'trt-btn-primary trt-first', onClick: openReading },
          t([`خواندن ${sp.name[0]} →`, `Read ${sp.name[1]} →`])),
      );
    }

    const firstUnpickedIdx = fanIds.findIndex((_, i) => !picked.some((p) => p.fanIdx === i));
    const fanSection = !donePicking
      ? h('div', { class: 'trt-fan-section' },
        shuffling
          ? h('div', { class: 'trt-riffle-stage', 'aria-hidden': 'true' },
            ...Array.from({ length: 12 }, (_, i) =>
              h('div', {
                class: 'trt-riffle-leaf',
                style: `--i:${i};--side:${i % 2 ? 1 : -1}`,
              }, h('img', { src: cardBackUrl(), alt: '' })),
            ),
          )
          : h('div', { class: 'trt-fan' },
            ...fanIds.map((id, i) => {
              const isPicked = picked.some((p) => p.fanIdx === i);
              return h('button', {
                type: 'button',
                class: 'trt-fan-card' + (isPicked ? ' is-picked' : '') + (i === firstUnpickedIdx ? ' trt-first' : ''),
                'data-fan': String(i),
                style: { '--k': String(i - (fanIds.length - 1) / 2), '--step': (56 / Math.max(1, fanIds.length - 1)).toFixed(2) + 'deg' },
                disabled: isPicked,
                'aria-label': t([`انتخاب کارت ${num(i + 1)}`, `Pick card ${num(i + 1)}`]),
                onClick: () => pickFanCard(i),
              }, h('img', { src: cardBackUrl(), alt: '' }));
            }),
          ),
        h('div', { class: 'trt-actions' },
          h('button', {
            type: 'button',
            class: 'trt-btn-ghost' + (shuffling || firstUnpickedIdx === -1 ? ' trt-first' : ''),
            disabled: shuffling,
            onClick: () => {
              const avail = fanIds.map((_, i) => i).filter((i) => !picked.some((p) => p.fanIdx === i));
              if (avail.length) pickFanCard(avail[0]);
            },
          }, t(['انتخاب با سرنوشت ✦', 'Let Fate Pick Next ✦'])),
          h('button', {
            type: 'button',
            class: 'trt-btn-ghost',
            disabled: shuffling,
            onClick: () => triggerShuffleDeal(true),
          }, t(['بُر زدن ۷۸ کارت', 'Reshuffle 78 Cards'])),
        ),
      )
      : null;

    // The cards come first. Everything optional waits below them.
    return h('div', { class: 'trt-stage' },
      ambience('gold'),
      prompt,
      slots,
      actionRow.childElementCount ? actionRow : null,
      fanSection,
      // The question is optional, so it waits below the cards.
      h('div', { class: 'trt-wish-wrap' },
        h('label', { class: 'sr-only', for: wishId }, t(['پرسش شما', 'Your question'])),
        wishInput,
      ),
      h('details', { class: 'room-more trt-more', ...(sp.id !== 'past-present-future' ? { open: '' } : {}) },
        h('summary', {}, t(['چیدمان‌های دیگر', 'More spreads'])),
        spreadBar,
        h('div', { class: 'trt-meta-row' },
          h('span', { class: 'trt-moon-pill' }, `${t([moon.fa, moon.en])} · ${num(moon.illum)}%`),
          revToggle,
        ),
      ),
      banner,
      h('p', { class: 'trt-credit' },
        t([
          '۷۸ کارت تاروت کلاسیک · موسیقی: اریک ساتی، ژیمنوپدی شماره ۱ (CC0)',
          '78 Classical Tarot Paintings · Music: Erik Satie, Gymnopédie No. 1 · CC0',
        ])),
    );
  }

  function renderReadingView() {
    if (!picked.length) {
      view = 'table';
      return renderTableView();
    }
    const items = picked.map((p) => ({ ...p, card: cardById(p.id) }));
    const sp = spreadByCount(items.length).id === spreadId ? currentSpread() : spreadByCount(items.length);
    const key = spreadKeyFor(picked);
    const inJournal = journal.some((j) => j.key === key && (j.wish || '') === wish.trim());
    const rtl = isRtlMode();

    const hasLive = !!(aiReading && aiReading.key === key && (aiReading.readingFa || aiReading.readingEn));
    const liveParas = hasLive
      ? (rtl
        ? (aiReading.paragraphsFa?.length ? aiReading.paragraphsFa : (aiReading.readingFa || aiReading.readingEn || '').split(/\n{2,}/).filter(Boolean))
        : (aiReading.paragraphsEn?.length ? aiReading.paragraphsEn : (aiReading.readingEn || aiReading.readingFa || '').split(/\n{2,}/).filter(Boolean)))
      : [];
    const readingHeadline = hasLive && (rtl ? aiReading.omenFa : aiReading.omenEn)
      ? (rtl ? aiReading.omenFa : aiReading.omenEn)
      : items.length === 1
        ? t([items[0].card.nameFa, items[0].card.name])
        : t([items[0].card.nameFa, items[0].card.name]) + ' · ' + t([items[items.length - 1].card.nameFa, items[items.length - 1].card.name]);

    const clothBanner = h('div', { class: 'trt-reader-art trt-cloth-sm' },
      h('img', {
        src: new URL('../assets/art/tarot/backdrop.webp', import.meta.url).href,
        alt: t(['میز مخمل ارغوانی تاروت در نور شمع', 'Candlelit burgundy velvet Tarot table']),
      }),
    );

    const triptychCls = 'trt-triptych' + (items.length === 1 ? ' is-single' : items.length === 2 ? ' is-two' : '');
    const triptych = h('div', { class: triptychCls },
      ...items.map(({ card, reversed }, i) =>
        h('button', {
          type: 'button',
          class: 'trt-trip-card',
          onClick: () => { inspectCard = { id: card.id, reversed }; render(); },
        },
          h('div', { class: 'trt-trip-art' },
            h('img', { src: cardUrl(card.id), alt: '', class: reversed ? 'is-reversed' : '' }),
            reversed ? h('span', { class: 'trt-rev-badge' }, t(['وارونه', 'Reversed'])) : null,
          ),
          h('div', { class: 'trt-trip-meta' },
            h('small', {}, sp.positions[i] ? t(sp.positions[i].label) : card.numeral),
            h('strong', {}, t([card.nameFa, card.name])),
            h('span', {}, reversed ? t([card.reversedFa, card.reversedEn]) : t([card.uprightFa, card.uprightEn])),
          ),
        ),
      ),
    );

    const proseNodes = [];
    if (aiLoading || hasLive) {
      proseNodes.push(
        h('div', { class: 'trt-ai-bar' },
          h('span', { class: 'trt-ai-kicker' },
            hasLive
              ? t(['تعبیر زندهٔ آرشیودار تاروت', 'Live Reflection from the Archivist'])
              : t(['خوانش نوشتاری تاروت', 'Classical Tarot Guide'])),
          aiLoading
            ? h('span', { class: 'trt-ai-status', role: 'status' }, t(['در حال خوانش کارت‌ها…', 'Reading the spread…']))
            : h('span', { class: 'trt-ai-status is-live' }, t(['✦ زنده', '✦ Live'])),
        ),
      );
    }

    if (hasLive && liveParas.length) {
      liveParas.forEach((para, idx) => {
        if (idx === liveParas.length - 1 && liveParas.length > 1) {
          proseNodes.push(
            h('div', { class: 'trt-step-box', dir: rtl ? 'rtl' : 'ltr' },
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
            h('div', { class: 'trt-followup-answer' },
              h('p', { class: 'trt-followup-q', dir: 'auto' },
                h('strong', {}, t(['پرسش پایانی شما: ', 'Your clarification: '])), aiReading.followUpQ),
              h('p', { dir: rtl ? 'rtl' : 'ltr' }, replyText),
            ),
          );
        } else if (navigator.onLine !== false) {
          const fqId = 'trt-followup-input';
          const lastCard = items[items.length - 1].card;
          const suggested = t([lastCard.questionFa, lastCard.questionEn]);
          const fqInput = h('textarea', {
            id: fqId,
            class: 'trt-followup-input',
            rows: '2',
            maxlength: '400',
            dir: 'auto',
            readonly: followUpBusy,
            placeholder: t(['یک پرسش پایانی دربارهٔ این چیدمان بپرسید…', 'Ask one brief clarification about this spread…']),
            onInput: () => { followUpDraft = fqInput.value; },
          });
          fqInput.value = followUpDraft;

          proseNodes.push(
            h('form', { class: 'trt-followup-form', onSubmit: askFollowUp },
              h('label', { class: 'trt-followup-label', for: fqId },
                t(['یک پرسش تکمیلی از خوانندهٔ تاروت', 'Ask the Archivist one clarification'])),
              fqInput,
              !followUpDraft.trim()
                ? h('button', {
                  type: 'button',
                  class: 'trt-suggest-btn',
                  onClick: () => { followUpDraft = suggested; render(); },
                }, '✦ ' + suggested)
                : null,
              followUpError
                ? h('p', { class: 'trt-followup-err', role: 'status' },
                  t(['ارتباط قطع شد — دوباره تلاش کنید.', 'Could not reach the table just now — please try again.']))
                : null,
              h('div', { class: 'trt-followup-actions' },
                h('button', {
                  type: 'submit',
                  class: 'trt-btn-primary',
                  disabled: followUpBusy,
                }, followUpBusy
                  ? t(['در حال پاسخ…', 'Listening…'])
                  : t(['بپرس ✦', 'Ask Once ✦'])),
              ),
            ),
          );
        }
      }
    } else {
      items.forEach(({ card, reversed }, i) => {
        const posLabel = sp.positions[i] ? t(sp.positions[i].label) : (t(['کارت ', 'Card ']) + num(i + 1));
        const orient = reversed ? t([' (وارونه)', ' (Reversed)']) : '';
        proseNodes.push(
          h('h3', { class: 'trt-subhead' }, `${posLabel} — ${t([card.nameFa, card.name])}${orient}`),
          h('p', { class: 'trt-kw-line' },
            h('strong', {}, reversed ? t(['کلیدواژهٔ وارونه: ', 'Reversed tone: ']) : t(['کلیدواژه: ', 'Keynote: '])),
            reversed ? t([card.reversedFa, card.reversedEn]) : t([card.uprightFa, card.uprightEn])),
          h('p', {}, t([card.detailFa, card.detailEn])),
        );
      });
      const closingCard = items[items.length - 1].card;
      proseNodes.push(
        h('div', { class: 'trt-step-box' },
          h('strong', {}, t(['پرسشی برای همراهیِ امروز:', 'Question to sit with today:'])),
          h('p', {}, t([closingCard.questionFa, closingCard.questionEn])),
        ),
      );
    }

    const saveBtn = h('button', {
      type: 'button',
      class: 'trt-btn-ghost',
      disabled: inJournal,
      onClick: () => {
        journal = [
          {
            key,
            ids: picked.map((p) => p.id),
            reversed: picked.map((p) => Boolean(p.reversed)),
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
      class: 'trt-btn-primary trt-first',
      onClick: () => triggerShuffleDeal(true),
    }, t(['چیدمان تازه', 'Draw a New Spread']));

    const finishBtn = h('button', {
      type: 'button',
      class: 'trt-btn-ghost',
      onClick: () => win({ score: Math.max(1, spreadCount) }),
    }, t(['پایان و ثبت یادگاری', 'Finish & Collect Keepsake']));

    return h('article', { class: 'trt-paper' },
      ambience('gold'),
      clothBanner,
      seat(t(['این است آنچه در کارت‌هایتان می‌بینم. با آرامش بخوانید.', 'Here is what I see in your cards. Read at your own pace.'])),
      h('h2', { class: 'trt-reading-title' }, readingHeadline),
      wish.trim()
        ? h('p', { class: 'trt-wish-echo', dir: 'auto' },
          h('strong', {}, t(['پرسش شما: ', 'Your question: '])), wish.trim())
        : null,
      triptych,
      h('div', { class: 'trt-prose' }, ...proseNodes),
      h('div', { class: 'trt-actions' }, saveBtn, newDrawBtn, finishBtn),
      h('p', { class: 'trt-credit' },
        t([
          '۷۸ کارت تاروت کلاسیک · موسیقی: اریک ساتی، ژیمنوپدی شماره ۱ (CC0)',
          '78 Classical Tarot Paintings · Music: Erik Satie, Gymnopédie No. 1 · CC0',
        ])),
    );
  }

  function renderGalleryView() {
    function buildCards() {
      const q = galleryQuery.trim().toLowerCase();
      const filtered = TAROT_DECK.filter((card) => {
        if (gallerySuit !== 'all' && card.suit !== gallerySuit) return false;
        if (!q) return true;
        return card.name.toLowerCase().includes(q)
          || card.nameFa.includes(q)
          || card.suit.toLowerCase().includes(q)
          || card.suitFa.includes(q)
          || card.element.toLowerCase().includes(q)
          || card.elementFa.includes(q)
          || card.uprightEn.toLowerCase().includes(q)
          || card.uprightFa.includes(q)
          || card.numeral.toLowerCase() === q
          || String(card.id) === q;
      });
      if (!filtered.length) {
        return [h('p', { class: 'trt-empty' }, t(['کارتی با این جست‌وجو پیدا نشد.', 'No matching Tarot card found.']))];
      }
      return filtered.map((card) =>
        h('button', {
          type: 'button',
          class: 'trt-trip-card',
          onClick: () => { inspectCard = { id: card.id, reversed: false }; render(); },
        },
          h('div', { class: 'trt-trip-art' },
            h('img', { src: cardUrl(card.id), alt: '', loading: 'lazy' }),
          ),
          h('div', { class: 'trt-trip-meta' },
            h('small', {}, card.numeral + ' · ' + t([card.elementFa, card.element])),
            h('strong', {}, t([card.nameFa, card.name])),
          ),
        ),
      );
    }

    const searchInput = h('input', {
      type: 'search',
      class: 'trt-wish-input',
      dir: 'auto',
      value: galleryQuery,
      'aria-label': t(['جست‌وجو در ۷۸ کارت تاروت', 'Search 78 Tarot cards']),
      placeholder: t(['جست‌وجو با نام، عنصر، گروه یا شماره کارت…', 'Search 78 cards by name, suit, element, or number…']),
      onInput: () => {
        galleryQuery = searchInput.value;
        const grid = shell.querySelector('.trt-gallery-grid');
        if (grid) grid.replaceChildren(...buildCards());
      },
    });

    const filterBar = h('div', {
      class: 'trt-filter-bar',
      role: 'group',
      'aria-label': t(['فیلتر بر اساس گروه کارت', 'Filter cards by suit']),
    },
      ...SUITS.map((s) =>
        h('button', {
          type: 'button',
          class: 'trt-filter-pill' + (gallerySuit === s.id ? ' is-active' : ''),
          'aria-pressed': String(gallerySuit === s.id),
          onClick: () => { gallerySuit = s.id; render(); },
        }, t(s.label)),
      ),
    );

    return h('div', { class: 'trt-panel' },
      h('h2', { class: 'trt-reading-title' }, t(['۷۸ کارت نقاشی‌شدهٔ تاروت کلاسیک', 'The 78 Classical Tarot Cards'])),
      filterBar,
      searchInput,
      h('div', { class: 'trt-gallery-grid' }, ...buildCards()),
    );
  }

  function renderAcademyView() {
    if (!quizCard) newQuizRound();
    const answered = quizAnswer !== null;
    const isCorrect = answered && quizAnswer === quizCard.id;

    return h('div', { class: 'trt-panel' },
      h('p', { class: 'trt-academy-kicker' },
        t([
          `آکادمی تاروت · پیاپی ${num(quizStats.streak)} · امتیاز ${num(quizStats.right)} از ${num(quizStats.total)}`,
          `Tarot Academy · Streak ${num(quizStats.streak)} · Score ${num(quizStats.right)}/${num(quizStats.total)}`,
        ])),
      h('h2', { class: 'trt-reading-title' }, t(['این نقاشی کدام کارت تاروت است؟', 'Which Classical Card Is This?'])),
      h('div', { class: 'trt-quiz-box' },
        h('img', {
          class: 'trt-quiz-art',
          src: cardUrl(quizCard.id),
          alt: t(['نقاشی معمایی از دستهٔ تاروت کلاسیک', 'Mystery Renaissance painting from the Classical Tarot deck']),
        }),
        h('p', { class: 'trt-quiz-clue' }, '«' + t([quizCard.uprightFa, quizCard.uprightEn]) + '»'),
        h('div', { class: 'trt-quiz-opts' },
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
              class: 'trt-quiz-opt' + cls,
              disabled: answered,
              onClick: () => answerQuiz(opt.id),
            }, t([opt.nameFa, opt.name]));
          }),
        ),
        answered
          ? h('div', { class: 'trt-quiz-feedback', role: 'status' },
            h('p', { class: 'trt-quiz-verdict' },
              isCorrect
                ? t(['آفرین! درست شناختید ✦', 'Well seen! Correct ✦'])
                : t([`این کارت «${quizCard.nameFa}» بود.`, `That card is ${quizCard.name}.`])),
            h('p', { class: 'trt-quiz-lore' }, t([quizCard.detailFa, quizCard.detailEn])),
            h('div', { class: 'trt-actions' },
              h('button', {
                type: 'button',
                class: 'trt-btn-primary trt-first',
                onClick: () => { newQuizRound(); render(); },
              }, t(['کارت بعدی →', 'Next Card →'])),
              h('button', {
                type: 'button',
                class: 'trt-btn-ghost',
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
        const prev = elemCounts.get(card.element) || { pair: [card.elementFa, card.element], count: 0 };
        prev.count += 1;
        elemCounts.set(card.element, prev);
        cardCounts.set(card.id, (cardCounts.get(card.id) || 0) + 1);
      }
    }
    const sortedElems = [...elemCounts.values()].sort((a, b) => b.count - a.count);
    const maxElem = sortedElems[0]?.count || 1;
    const topCardEntry = [...cardCounts.entries()].sort((a, b) => b[1] - a[1])[0];
    const topCard = topCardEntry ? cardById(topCardEntry[0]) : null;

    const statsGrid = h('div', { class: 'trt-stats-grid' },
      h('div', { class: 'trt-stat-box' },
        h('strong', {}, num(journal.length)),
        h('span', {}, t(['خوانش‌ها', 'Spreads'])),
      ),
      h('div', { class: 'trt-stat-box' },
        h('strong', {}, num(totalDrawn)),
        h('span', {}, t(['کارت‌ها', 'Cards Drawn'])),
      ),
      h('div', { class: 'trt-stat-box' },
        h('strong', {}, topCard ? t([topCard.nameFa, topCard.name]) : '—'),
        h('span', {}, t(['پرتکرارترین کارت', 'Frequent Card'])),
      ),
      h('div', { class: 'trt-stat-box' },
        h('strong', {}, num(quizStats.right) + '/' + num(quizStats.total)),
        h('span', {}, t(['امتیاز آکادمی', 'Academy Score'])),
      ),
    );

    const elemSection = sortedElems.length
      ? h('div', { class: 'trt-elem-panel' },
        h('h3', { class: 'trt-elem-head' }, t(['توازن عناصر در خوانش‌های شما', 'Elemental Balance'])),
        h('div', { class: 'trt-bars' },
          ...sortedElems.map(({ pair, count }) =>
            h('div', { class: 'trt-bar-row' },
              h('span', { class: 'trt-bar-name' }, t(pair)),
              h('div', { class: 'trt-bar-track', 'aria-hidden': 'true' },
                h('div', { class: 'trt-bar-fill', style: `width:${Math.round((count / maxElem) * 100)}%` }),
              ),
              h('span', { class: 'trt-bar-val' }, num(count)),
            ),
          ),
        ),
      )
      : null;

    if (!journal.length) {
      return h('div', { class: 'trt-panel' },
        h('h2', { class: 'trt-reading-title' }, t(['دفترچهٔ تاروت', 'Tarot Journal'])),
        statsGrid,
        h('p', { class: 'trt-empty' },
          t(['هنوز خوانشی ذخیره نکرده‌اید. کارت‌هایتان را بکشید و روی ذخیره در دفترچه بزنید.',
            'No spreads saved yet. Draw cards and tap Save to Journal to keep them and track your elemental balance here.'])),
        h('div', { class: 'trt-actions' },
          h('button', { type: 'button', class: 'trt-btn-primary trt-first', onClick: () => { view = 'table'; render(); } },
            t(['بازگشت به میز تاروت', 'Return to the Table']))),
      );
    }

    return h('div', { class: 'trt-panel' },
      h('h2', { class: 'trt-reading-title' }, t(['دفترچهٔ تاروت', 'Tarot Journal'])),
      statsGrid,
      elemSection,
      h('div', { class: 'trt-journal-list' },
        ...journal.map((entry, idx) => {
          const cs = (entry.ids || []).map(cardById);
          const revs = Array.isArray(entry.reversed) ? entry.reversed : cs.map(() => false);
          const thumbs = cs.slice(0, 3);
          const titleLabel = cs.length <= 3
            ? cs.map((c) => t([c.nameFa, c.name])).join(' · ')
            : t([cs[0].nameFa, cs[0].name]) + ' → ' + t([cs[cs.length - 1].nameFa, cs[cs.length - 1].name]) + ' (' + num(cs.length) + ')';
          return h('div', { class: 'trt-journal-row' },
            h('button', {
              type: 'button',
              class: 'trt-journal-btn',
              onClick: () => {
                abortAi();
                spreadId = entry.spreadId && SPREADS.some((s) => s.id === entry.spreadId)
                  ? entry.spreadId
                  : spreadByCount(cs.length).id;
                wish = entry.wish || '';
                picked = (entry.ids || []).map((id, i) => ({
                  fanIdx: i,
                  id,
                  reversed: Boolean(revs[i]),
                  turned: true,
                  justTurned: false,
                }));
                aiReading = entry.aiReading || null;
                followUpDraft = '';
                followUpError = false;
                view = 'reading';
                render();
              },
            },
              h('span', { class: 'trt-j-thumbs' },
                ...thumbs.map((c, ti) => h('img', {
                  src: cardUrl(c.id),
                  alt: '',
                  class: revs[ti] ? 'is-reversed' : '',
                })),
              ),
              h('span', { class: 'trt-j-copy' },
                h('strong', {}, titleLabel),
                entry.moon ? h('small', { class: 'trt-j-moon' }, t(entry.moon)) : null,
                entry.wish ? h('span', {}, entry.wish) : null,
              ),
            ),
            h('button', {
              type: 'button',
              class: 'trt-del-btn',
              'aria-label': t(['حذف از دفترچه', 'Remove from journal']),
              onClick: () => {
                journal.splice(idx, 1);
                saveJournal(journal);
                render();
              },
            }, h('span', { 'aria-hidden': 'true' }, '×')),
          );
        }),
      ),
    );
  }

  function renderInspectModal() {
    if (!inspectCard) return null;
    const card = cardById(inspectCard.id);
    const rev = Boolean(inspectCard.reversed);
    return h('div', {
      class: 'trt-modal',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': t([card.nameFa, card.name]),
      onClick: (e) => { if (e.target === e.currentTarget) { inspectCard = null; render(); } },
    },
      h('div', { class: 'trt-modal-card' },
        h('img', {
          src: cardUrl(card.id),
          alt: t([card.nameFa, card.name]),
          class: rev ? 'is-reversed' : '',
        }),
        h('span', { class: 'trt-modal-kicker' },
          `${card.numeral} · ${t([card.suitFa, card.suit])} · ${t([card.elementFa, card.element])}${rev ? t([' · وارونه', ' · Reversed']) : ''}`),
        h('h3', {}, t([card.nameFa, card.name])),
        h('p', { class: 'trt-modal-kw' },
          h('strong', {}, t(['رو به بالا: ', 'Upright: '])), t([card.uprightFa, card.uprightEn])),
        h('p', { class: 'trt-modal-kw' },
          h('strong', {}, t(['وارونه: ', 'Reversed: '])), t([card.reversedFa, card.reversedEn])),
        h('p', {}, t([card.detailFa, card.detailEn])),
        h('p', { class: 'trt-modal-q' }, '«' + t([card.questionFa, card.questionEn]) + '»'),
        h('button', {
          type: 'button',
          class: 'trt-btn-primary',
          onClick: () => { inspectCard = null; render(); },
        }, t(['بستن', 'Close'])),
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
    const fan = shell.querySelector('.trt-fan');
    if (fan) fanGestures(fan, 'trt', pickFanCard);
  }

  // The reader deals a fresh fan when the table opens.
  if (view === 'table' && !picked.length && !reduceMotion) triggerShuffleDeal(true);
  else render();

  if (view === 'reading' && picked.length && !aiReading && LIVE_ORACLE && navigator.onLine !== false) {
    requestLiveTarot(picked);
  }

  return () => {
    left = true;
    abortAi();
    clearTimers();
    stopMusic();
    synth.close();
  };
}

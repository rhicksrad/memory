import { h } from './ui.js';
import {
  TRIGRAMS,
  ICHING_SAGES,
  HEXAGRAMS,
  hexagramByNumber,
  castCoinThrow,
  linesToHexagram,
} from './iching-deck.js';

const JOURNAL_KEY = 'keep-in-mind-iching-journal-v1';
const SAGE_KEY = 'keep-in-mind-iching-sage-v1';

const LIVE_ORACLE = typeof location !== 'undefined'
  && location.protocol === 'https:'
  && navigator.onLine !== false
  ? (document.querySelector('meta[name="oracle-origin"]')?.content || '')
  : '';
const ORACLE_KEY = 'N6On9JmeEkhr4ICdcl2kMx8P8rCCyq31';

const LINE_POS_NAMES = [
  ['خط ۱ · بنیاد', 'Line 1 · Foundation'],
  ['خط ۲ · مرکز درون', 'Line 2 · Inner Center'],
  ['خط ۳ · آستانه', 'Line 3 · Threshold'],
  ['خط ۴ · ورود به بیرون', 'Line 4 · Outer Gate'],
  ['خط ۵ · کانون راهبری', 'Line 5 · Sovereign Center'],
  ['خط ۶ · تاج و فرجام', 'Line 6 · Crown'],
];

function sageUrl(sage) {
  const file = String(sage.src || 'sage-01.webp').split('/').pop();
  return new URL(`../assets/art/iching/${file}`, import.meta.url).href;
}

function loadJournal() {
  try {
    const raw = JSON.parse(localStorage.getItem(JOURNAL_KEY) || '[]');
    return Array.isArray(raw) ? raw.slice(0, 36) : [];
  } catch {
    return [];
  }
}

function saveJournal(entries) {
  try {
    localStorage.setItem(JOURNAL_KEY, JSON.stringify(entries.slice(0, 36)));
  } catch { /* ignore quota */ }
}

function makeBronzeCoinSynth() {
  let ctx = null;

  function ensure() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!ctx) ctx = new AC();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  return {
    clink(count = 3) {
      try {
        const ac = ensure();
        if (!ac) return;
        const t0 = ac.currentTime;
        const baseFreqs = [1840, 2320, 2790];
        for (let i = 0; i < count; i++) {
          const offset = i * 0.068;
          const osc = ac.createOscillator();
          const over = ac.createOscillator();
          const gain = ac.createGain();
          osc.type = 'triangle';
          over.type = 'sine';
          const f = baseFreqs[i % baseFreqs.length] + (Math.random() * 140 - 70);
          osc.frequency.setValueAtTime(f, t0 + offset);
          over.frequency.setValueAtTime(f * 2.13, t0 + offset);
          gain.gain.setValueAtTime(0.0001, t0 + offset);
          gain.gain.linearRampToValueAtTime(0.052, t0 + offset + 0.008);
          gain.gain.exponentialRampToValueAtTime(0.0001, t0 + offset + 0.24);
          osc.connect(gain);
          over.connect(gain);
          gain.connect(ac.destination);
          osc.start(t0 + offset);
          over.start(t0 + offset);
          osc.stop(t0 + offset + 0.28);
          over.stop(t0 + offset + 0.28);
        }
      } catch { /* silent fallback */ }
    },
    gong() {
      try {
        const ac = ensure();
        if (!ac) return;
        const t0 = ac.currentTime;
        [220, 329.63, 440, 659.25].forEach((f, idx) => {
          const osc = ac.createOscillator();
          const gain = ac.createGain();
          osc.type = idx === 0 ? 'sine' : 'triangle';
          osc.frequency.setValueAtTime(f, t0 + idx * 0.05);
          gain.gain.setValueAtTime(0.0001, t0 + idx * 0.05);
          gain.gain.linearRampToValueAtTime(0.055 / (idx * 0.65 + 1), t0 + idx * 0.05 + 0.03);
          gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.9 + idx * 0.12);
          osc.connect(gain).connect(ac.destination);
          osc.start(t0 + idx * 0.05);
          osc.stop(t0 + 2.2);
        });
      } catch { /* silent fallback */ }
    },
    close() {
      try { ctx?.close(); } catch { /* ignore */ }
      ctx = null;
    },
  };
}

function stableLinesForHexagram(hex) {
  return hex.bits.split('').map((b) => (b === '1' ? 7 : 8));
}

function coinObjectsFromSums(sums) {
  return sums.map((sum) => {
    if (sum === 6) return castCoinThrow([2, 2, 2]);
    if (sum === 7) return castCoinThrow([3, 2, 2]);
    if (sum === 8) return castCoinThrow([3, 3, 2]);
    return castCoinThrow([3, 3, 3]);
  });
}

export function iching(ctx) {
  const { root, level, num, t, win, save } = ctx;
  const saved = ctx.state?.id === 'iching' ? ctx.state : null;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const synth = makeBronzeCoinSynth();

  let throws = Array.isArray(saved?.throws) && saved.throws.length <= 6
    ? saved.throws
    : [];
  let view = saved?.view === 'reading' && throws.length === 6 ? 'reading' : 'cast';
  let wish = saved?.wish || '';
  let reflectionLang = ['en', 'fa', 'both'].includes(saved?.reflectionLang) ? saved.reflectionLang : 'both';
  let castCount = saved?.castCount || 0;
  let journal = loadJournal();
  let tossing = false;
  let lastCoins = throws.length ? throws[throws.length - 1].coins : [3, 2, 3];

  // Index filters
  let indexTrigram = 'all';
  let indexQuery = '';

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

  // Guzheng Morning by Antti Luode (CC BY 3.0)
  let guzhengAudio = null;
  let guzhengOn = false;

  // Rotating 2 Song-Dynasty Sage portraits
  let sageIdx = (() => {
    try {
      const prev = Number(localStorage.getItem(SAGE_KEY));
      const next = Number.isInteger(prev) && prev >= 0 ? (prev + 1) % ICHING_SAGES.length : 0;
      localStorage.setItem(SAGE_KEY, String(next));
      return next;
    } catch {
      return 0;
    }
  })();

  function nextSage() {
    sageIdx = (sageIdx + 1) % ICHING_SAGES.length;
    try { localStorage.setItem(SAGE_KEY, String(sageIdx)); } catch { /* ignore */ }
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

  function stopGuzheng() {
    if (guzhengAudio) {
      guzhengAudio.pause();
      guzhengAudio.currentTime = 0;
    }
    guzhengOn = false;
  }

  function syncGuzhengBtn(btn) {
    if (!btn) return;
    btn.setAttribute('aria-pressed', String(guzhengOn));
    btn.textContent = guzhengOn
      ? t(['توقف گوژنگ', 'Pause Guzheng'])
      : t(['نوای گوژنگ', 'Play Guzheng']);
  }

  function toggleGuzheng(btn) {
    if (!guzhengAudio) {
      guzhengAudio = new Audio(new URL('../assets/audio/guzheng.mp3', import.meta.url).href);
      guzhengAudio.loop = true;
      guzhengAudio.volume = 0.5;
    }
    if (guzhengOn) {
      guzhengAudio.pause();
      guzhengOn = false;
    } else {
      guzhengOn = true;
      guzhengAudio.play().catch(() => {
        guzhengOn = false;
        syncGuzhengBtn(btn);
      });
    }
    syncGuzhengBtn(btn);
  }

  function currentCast() {
    if (throws.length !== 6) return null;
    return linesToHexagram(throws);
  }

  function linesKeyFor(list) {
    return list.map((x) => x.sum).join('-');
  }

  function persist() {
    save({
      id: 'iching',
      level,
      view: view === 'reading' && throws.length === 6 ? 'reading' : 'cast',
      throws,
      wish,
      reflectionLang,
      castCount,
      aiReading,
    });
  }

  async function requestLiveIChing(cast, lineSums) {
    if (!LIVE_ORACLE || navigator.onLine === false || !cast) return;
    const key = lineSums.join('-');
    const trimmedWish = wish.trim();
    if (aiReading && aiReading.key === key && (aiReading.wish || '') === trimmedWish) return;

    abortAi();
    const seq = ++aiSeq;
    const controller = new AbortController();
    aiAbort = controller;
    aiLoading = true;
    followUpError = false;
    render();

    const timeout = setTimeout(() => controller.abort(), 40000);
    try {
      const res = await fetch(LIVE_ORACLE + '/api/iching', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Oracle-Key': ORACLE_KEY,
        },
        body: JSON.stringify({
          primary: cast.primary.number,
          primaryNumber: cast.primary.number,
          relating: cast.relating ? cast.relating.number : null,
          relatingNumber: cast.relating ? cast.relating.number : null,
          changingLines: cast.changingLines,
          lines: lineSums,
          wish: trimmedWish,
        }),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error('oracle');
      const data = await res.json();
      if (!data?.live || (!data.readingFa && !data.readingEn && !Array.isArray(data.paragraphsEn))) {
        throw new Error('empty');
      }
      if (left || seq !== aiSeq) return;
      const pEn = Array.isArray(data.paragraphsEn) && data.paragraphsEn.length
        ? data.paragraphsEn
        : (data.readingEn || data.reading || '').split(/\n{2,}/).filter(Boolean);
      const pFa = Array.isArray(data.paragraphsFa) && data.paragraphsFa.length
        ? data.paragraphsFa
        : (data.readingFa || '').split(/\n{2,}/).filter(Boolean);
      aiReading = {
        key,
        wish: trimmedWish,
        omenEn: data.omenEn || '',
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
    const cast = currentCast();
    if (!LIVE_ORACLE || navigator.onLine === false || !cast || !aiReading || aiReading.followUpQ || followUpBusy) {
      return;
    }
    const question = followUpDraft.trim().slice(0, 400);
    if (!question) return;

    const lineSums = throws.map((x) => x.sum);
    const seq = aiSeq;
    const controller = new AbortController();
    aiAbort = controller;
    followUpBusy = true;
    followUpError = false;
    render();

    const timeout = setTimeout(() => controller.abort(), 36000);
    try {
      const res = await fetch(LIVE_ORACLE + '/api/iching', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Oracle-Key': ORACLE_KEY,
        },
        body: JSON.stringify({
          primary: cast.primary.number,
          primaryNumber: cast.primary.number,
          relating: cast.relating ? cast.relating.number : null,
          relatingNumber: cast.relating ? cast.relating.number : null,
          changingLines: cast.changingLines,
          lines: lineSums,
          wish: wish.trim(),
          followUp: true,
          question,
          priorReading: aiReading.readingEn || aiReading.readingFa,
        }),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error('oracle');
      const data = await res.json();
      if (!data?.live || (!data.replyFa && !data.replyEn && !data.reply)) throw new Error('empty');
      if (left || seq !== aiSeq) return;
      aiReading = {
        ...aiReading,
        followUpQ: question,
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

  function openReading(fromCast = false) {
    const cast = currentCast();
    if (!cast) return;
    clearTimers();
    abortAi();
    tossing = false;
    aiReading = null;
    followUpDraft = '';
    followUpError = false;
    view = 'reading';
    if (fromCast) {
      castCount += 1;
      synth.gong();
    }
    persist();
    render();
    if (LIVE_ORACLE && navigator.onLine !== false) {
      requestLiveIChing(cast, throws.map((x) => x.sum));
    }
  }

  function castOneThrow() {
    if (tossing || throws.length >= 6) return;
    const nextThrow = castCoinThrow();
    lastCoins = nextThrow.coins;
    synth.clink(3);
    if (reduceMotion) {
      throws = [...throws, nextThrow];
      persist();
      render();
      return;
    }
    tossing = true;
    throws = [...throws, nextThrow];
    persist();
    render();
    const tid = setTimeout(() => {
      if (!left) {
        tossing = false;
        render();
      }
    }, 520);
    timers.push(tid);
  }

  function castRemaining() {
    if (tossing || throws.length >= 6) return;
    clearTimers();
    const needed = 6 - throws.length;
    if (reduceMotion) {
      const added = Array.from({ length: needed }, () => castCoinThrow());
      throws = [...throws, ...added];
      lastCoins = throws[throws.length - 1].coins;
      synth.clink(3);
      persist();
      render();
      return;
    }
    for (let i = 0; i < needed; i++) {
      const tid = setTimeout(() => {
        if (left || throws.length >= 6) return;
        const tr = castCoinThrow();
        lastCoins = tr.coins;
        throws = [...throws, tr];
        synth.clink(2);
        persist();
        render();
      }, i * 210);
      timers.push(tid);
    }
  }

  function resetCasting() {
    clearTimers();
    abortAi();
    tossing = false;
    throws = [];
    aiReading = null;
    followUpDraft = '';
    followUpError = false;
    view = 'cast';
    nextSage();
    persist();
    render();
  }

  function openHexagramFromIndex(hex) {
    clearTimers();
    abortAi();
    tossing = false;
    throws = coinObjectsFromSums(stableLinesForHexagram(hex));
    lastCoins = throws[throws.length - 1].coins;
    aiReading = null;
    followUpDraft = '';
    followUpError = false;
    view = 'reading';
    persist();
    render();
    if (LIVE_ORACLE && navigator.onLine !== false) {
      requestLiveIChing(currentCast(), throws.map((x) => x.sum));
    }
  }

  const shell = h('div', { class: 'ich-shell', 'data-game': 'iching' });
  root.replaceChildren(shell);

  function renderTopBar() {
    const castBtn = h('button', {
      type: 'button',
      class: 'ich-chip' + (view === 'cast' || view === 'reading' ? ' is-active' : ''),
      'aria-pressed': String(view === 'cast' || view === 'reading'),
      onClick: () => {
        view = throws.length === 6 && view === 'reading' ? 'reading' : 'cast';
        render();
      },
    }, t(['انداختن سکه‌ها', 'Cast Coins']));

    const indexBtn = h('button', {
      type: 'button',
      class: 'ich-chip' + (view === 'index' ? ' is-active' : ''),
      'aria-pressed': String(view === 'index'),
      onClick: () => { view = 'index'; render(); },
    }, t(['۶۴ شش‌خطی', '64 Hexagrams']));

    const journalBtn = h('button', {
      type: 'button',
      class: 'ich-chip' + (view === 'journal' ? ' is-active' : ''),
      'aria-pressed': String(view === 'journal'),
      onClick: () => { view = 'journal'; render(); },
    }, t(['دفترچه', 'Journal']) + (journal.length ? ' (' + num(journal.length) + ')' : ''));

    const musicBtn = h('button', {
      type: 'button',
      class: 'ich-chip',
      'aria-pressed': String(guzhengOn),
      onClick: () => toggleGuzheng(musicBtn),
    }, guzhengOn ? t(['توقف گوژنگ', 'Pause Guzheng']) : t(['نوای گوژنگ', 'Play Guzheng']));

    return h('div', {
      class: 'ich-bar',
      role: 'toolbar',
      'aria-label': t(['بخش‌های کتاب دگرگونی‌ها', 'I Ching views']),
    }, castBtn, indexBtn, journalBtn, musicBtn);
  }

  function sageHero(idx, small = false) {
    const s = ICHING_SAGES[idx % ICHING_SAGES.length];
    const label = t([s.titleFa, s.titleEn]);
    return h('div', { class: 'ich-hero-art' + (small ? ' ich-hero-sm' : '') },
      h('img', {
        src: sageUrl(s),
        alt: t(['فرزانهٔ ای‌چینگ — ', 'I Ching Sage — ']) + label,
      }),
      h('button', {
        type: 'button',
        class: 'ich-sage-cycle',
        onClick: () => {
          nextSage();
          render();
        },
      }, `☯ ${label} (${num((idx % ICHING_SAGES.length) + 1)}/${num(ICHING_SAGES.length)}) ↻`),
    );
  }

  function renderHexagramFigure(linesList, { showChanging = true, small = false, titleText = '' } = {}) {
    // Render top (Line 6) down to bottom (Line 1)
    const rows = [];
    for (let i = 5; i >= 0; i--) {
      const item = linesList[i];
      if (!item) {
        rows.push(
          h('div', { class: 'ich-line-row is-empty' },
            h('span', { class: 'ich-line-num' }, num(i + 1)),
            h('div', { class: 'ich-bar-empty' }),
            h('span', { class: 'ich-line-mark' }, ''),
          ),
        );
        continue;
      }
      const isYang = typeof item === 'string' ? item === '1' : item.bit === '1';
      const isChanging = showChanging && typeof item === 'object' && item.changing;
      const mark = isChanging ? (item.sum === 9 ? '○' : '×') : '';
      rows.push(
        h('div', { class: 'ich-line-row' + (isChanging ? ' is-changing' : '') },
          h('span', { class: 'ich-line-num' }, num(i + 1)),
          isYang
            ? h('div', { class: 'ich-bar-yang', 'aria-hidden': 'true' })
            : h('div', { class: 'ich-bar-yin', 'aria-hidden': 'true' },
              h('span', { class: 'ich-yin-seg' }),
              h('span', { class: 'ich-yin-seg' }),
            ),
          h('span', { class: 'ich-line-mark', 'aria-hidden': 'true' }, mark),
        ),
      );
    }
    return h('div', { class: 'ich-hex-figure' + (small ? ' is-small' : '') },
      titleText ? h('span', { class: 'ich-hex-fig-label' }, titleText) : null,
      ...rows,
    );
  }

  function renderCastView() {
    const done = throws.length === 6;
    const cast = done ? currentCast() : null;
    const lastThrow = throws.length ? throws[throws.length - 1] : null;

    const wishId = 'ich-wish-input';
    const wishInput = h('input', {
      id: wishId,
      type: 'text',
      class: 'ich-wish-input',
      dir: 'auto',
      value: wish,
      maxlength: '180',
      placeholder: t(['پرسش خود را در دل یا اینجا بنویسید (دلخواه)…', 'Hold a question in mind (optional)…']),
      onInput: () => { wish = wishInput.value; },
    });

    const coinsTray = h('div', { class: 'ich-coin-stage' },
      h('div', { class: 'ich-coins-row' + (tossing ? ' is-tossing' : '') },
        ...lastCoins.map((val, idx) => {
          const isYang = val === 3;
          return h('div', {
            class: 'ich-coin' + (isYang ? ' is-yang' : ' is-yin'),
            style: `--ci:${idx}`,
          },
            h('span', { class: 'ich-coin-rim' },
              h('span', { class: 'ich-coin-char', 'aria-hidden': 'true' }, isYang ? '陽' : '陰'),
              h('span', { class: 'ich-coin-hole', 'aria-hidden': 'true' }),
              h('span', { class: 'ich-coin-val' }, num(val)),
            ),
          );
        }),
      ),
      h('p', { class: 'ich-throw-status', role: 'status' },
        done
          ? t([
            `شش‌خطی ${num(cast.primary.number)} کامل شد: ${cast.primary.nameFa}${cast.relating ? ` ← دگرگونی به ${num(cast.relating.number)}: ${cast.relating.nameFa}` : ''}`,
            `Hexagram ${num(cast.primary.number)} complete: ${cast.primary.nameEn}${cast.relating ? ` → Transforms to #${num(cast.relating.number)} ${cast.relating.nameEn}` : ''}`,
          ])
          : lastThrow
            ? t([
              `خط ${num(throws.length)} از ۶: ${lastThrow.labelFa}`,
              `Line ${num(throws.length)} of 6: ${lastThrow.labelEn}`,
            ])
            : t([
              'سه سکهٔ برنجی را شش بار بیندازید تا شش‌خطی شما از پایین به بالا ساخته شود.',
              'Cast the three antique bronze coins six times to build your hexagram from bottom to top.',
            ]),
      ),
    );

    const actions = h('div', { class: 'ich-actions' });
    if (!done) {
      actions.append(
        h('button', {
          type: 'button',
          class: 'ich-btn-primary ich-first',
          disabled: tossing,
          onClick: castOneThrow,
        }, t([`انداختن سکه‌ها (${num(throws.length + 1)} از ۶)`, `Cast Coins (${num(throws.length + 1)} of 6)`])),
        h('button', {
          type: 'button',
          class: 'ich-btn-ghost',
          disabled: tossing,
          onClick: castRemaining,
        }, throws.length === 0
          ? t(['انداختن هر ۶ خط', 'Cast All 6 Lines'])
          : t(['انداختن باقی سکه‌ها', 'Cast All Remaining'])),
      );
    } else {
      actions.append(
        h('button', {
          type: 'button',
          class: 'ich-btn-primary ich-first',
          onClick: () => openReading(true),
        }, t(['خوانش شش‌خطی →', 'Read Your Hexagram →'])),
        h('button', {
          type: 'button',
          class: 'ich-btn-ghost',
          onClick: resetCasting,
        }, t(['انداختن دوباره', 'Cast Again'])),
      );
    }

    return h('div', { class: 'ich-stage' },
      sageHero(sageIdx, false),
      h('p', { class: 'ich-invocation' },
        t([
          '«تغییر تنها قانونِ استوارِ جهان است؛ با آرامش به آبِ جاری بنگر.»',
          '“Change is the one constant beneath heaven; look calmly into the moving water.”',
        ])),
      h('div', { class: 'ich-wish-wrap' },
        h('label', { class: 'sr-only', for: wishId }, t(['پرسش شما', 'Your question'])),
        wishInput,
      ),
      coinsTray,
      h('div', { class: 'ich-builder-wrap' },
        renderHexagramFigure(throws, {
          showChanging: true,
          titleText: t(['شش‌خطی شما (از خط ۱ پایین تا خط ۶ بالا)', 'Your Hexagram (Line 1 bottom → Line 6 top)']),
        }),
      ),
      actions,
      h('p', { class: 'ich-credit' },
        t([
          'موسیقی گوژنگ: Antti Luode — Guzheng Morning (CC BY 3.0)',
          'Guzheng music: Antti Luode, Guzheng Morning · CC BY 3.0',
        ])),
    );
  }

  function renderReflectionSection(cast) {
    const key = linesKeyFor(throws);
    const hasLive = !!(aiReading && aiReading.key === key && (aiReading.readingFa || aiReading.readingEn));
    const showEn = reflectionLang === 'en' || reflectionLang === 'both';
    const showFa = reflectionLang === 'fa' || reflectionLang === 'both';

    const langToggle = h('div', {
      class: 'ich-lang-seg',
      role: 'group',
      'aria-label': t(['زبان تفسیر', 'Reflection language']),
    },
      ...[
        ['en', 'EN'],
        ['fa', 'فارسی'],
        ['both', t(['هر دو', 'Both'])],
      ].map(([code, label]) =>
        h('button', {
          type: 'button',
          class: 'ich-lang-btn' + (reflectionLang === code ? ' is-active' : ''),
          'aria-pressed': String(reflectionLang === code),
          onClick: () => {
            reflectionLang = code;
            persist();
            render();
          },
        }, label),
      ),
    );

    const nodes = [
      h('div', { class: 'ich-ref-head' },
        h('h3', { class: 'ich-subhead' },
          hasLive
            ? t(['رایزنی زندهٔ فرزانهٔ سونگ', 'Live Counsel from the Pavilion'])
            : t(['پند و تفسیر کتاب دگرگونی‌ها', 'Classical Counsel & Commentary'])),
        aiLoading
          ? h('span', { class: 'ich-ai-pill', role: 'status' }, t(['در حال تأمل بر خطوط…', 'Contemplating the lines…']))
          : hasLive
            ? h('span', { class: 'ich-ai-pill is-live' }, t(['☯ زنده', '☯ Live']))
            : null,
      ),
      langToggle,
    ];

    if (hasLive) {
      if (showEn && aiReading.paragraphsEn?.length) {
        nodes.push(
          h('div', { class: 'ich-ref-block', lang: 'en', dir: 'ltr' },
            aiReading.omenEn ? h('p', { class: 'ich-ai-omen' }, aiReading.omenEn) : null,
            ...aiReading.paragraphsEn.map((para, idx) =>
              idx === aiReading.paragraphsEn.length - 1 && aiReading.paragraphsEn.length > 1
                ? h('div', { class: 'ich-step-box' },
                  h('strong', {}, 'Grounded step for today:'),
                  h('p', {}, para))
                : h('p', { class: 'ich-ref-para' }, para),
            ),
          ),
        );
      }
      if (showFa && aiReading.paragraphsFa?.length) {
        nodes.push(
          h('div', { class: 'ich-ref-block', lang: 'fa', dir: 'rtl' },
            aiReading.omenFa ? h('p', { class: 'ich-ai-omen' }, aiReading.omenFa) : null,
            ...aiReading.paragraphsFa.map((para, idx) =>
              idx === aiReading.paragraphsFa.length - 1 && aiReading.paragraphsFa.length > 1
                ? h('div', { class: 'ich-step-box' },
                  h('strong', {}, 'گام سنجیده برای امروز:'),
                  h('p', {}, para))
                : h('p', { class: 'ich-ref-para ich-ref-fa' }, para),
            ),
          ),
        );
      }

      if (LIVE_ORACLE) {
        if (aiReading.followUpQ && (aiReading.replyFa || aiReading.replyEn)) {
          nodes.push(
            h('div', { class: 'ich-followup-answer' },
              h('p', { class: 'ich-followup-q', dir: 'auto' },
                h('strong', {}, t(['پرسش شما: ', 'Your question: '])), aiReading.followUpQ),
              showEn && aiReading.replyEn
                ? h('p', { class: 'ich-ref-para', lang: 'en', dir: 'ltr' }, aiReading.replyEn)
                : null,
              showFa && aiReading.replyFa
                ? h('p', { class: 'ich-ref-para ich-ref-fa', lang: 'fa', dir: 'rtl' }, aiReading.replyFa)
                : null,
            ),
          );
        } else if (navigator.onLine !== false) {
          const fqId = 'ich-followup-input';
          const fqInput = h('textarea', {
            id: fqId,
            class: 'ich-followup-input',
            rows: '2',
            maxlength: '400',
            dir: 'auto',
            readonly: followUpBusy,
            placeholder: t(['یک پرسش کوتاه دربارهٔ این شش‌خطی بپرسید…', 'Ask one brief follow-up about this hexagram…']),
            onInput: () => { followUpDraft = fqInput.value; },
          });
          fqInput.value = followUpDraft;

          nodes.push(
            h('form', { class: 'ich-followup-form', onSubmit: askFollowUp },
              h('label', { class: 'ich-followup-label', for: fqId },
                t(['یک پرسش تکمیلی از فرزانه', 'Ask the Sage one follow-up question'])),
              fqInput,
              followUpError
                ? h('p', { class: 'ich-followup-err', role: 'status' },
                  t(['پاسخ آماده نشد — دوباره تلاش کنید.', 'Could not reach the pavilion just now — please try again.']))
                : null,
              h('div', { class: 'ich-followup-actions' },
                h('button', {
                  type: 'submit',
                  class: 'ich-btn-ghost',
                  disabled: followUpBusy,
                }, followUpBusy
                  ? t(['در حال پاسخ…', 'Listening…'])
                  : t(['بپرس ☯', 'Ask Once ☯'])),
              ),
            ),
          );
        }
      }
    } else {
      const p = cast.primary;
      const r = cast.relating;
      if (showEn) {
        nodes.push(h('p', { class: 'ich-ref-para', lang: 'en', dir: 'ltr' }, p.counselEn));
      }
      if (showFa) {
        nodes.push(h('p', { class: 'ich-ref-para ich-ref-fa', lang: 'fa', dir: 'rtl' }, p.counselFa));
      }
      if (r) {
        nodes.push(
          h('div', { class: 'ich-step-box' },
            h('strong', {}, t([
              `دگرگونی به شش‌خطی ${num(r.number)} · ${r.nameFa} (${r.zh})`,
              `Transforming toward #${num(r.number)} · ${r.nameEn} (${r.zh})`,
            ])),
            showEn ? h('p', { lang: 'en', dir: 'ltr' }, r.counselEn) : null,
            showFa ? h('p', { lang: 'fa', dir: 'rtl', class: 'ich-ref-fa' }, r.counselFa) : null,
          ),
        );
      }
      if (Array.isArray(p.prompts) && p.prompts.length) {
        nodes.push(
          h('div', { class: 'ich-prompts' },
            h('strong', { class: 'ich-prompts-head' }, t(['پرسش‌هایی برای درنگ:', 'Questions for reflection:'])),
            ...p.prompts.map((pr) =>
              h('div', { class: 'ich-prompt-item' },
                showEn ? h('p', { lang: 'en', dir: 'ltr' }, '• ' + pr.en) : null,
                showFa ? h('p', { lang: 'fa', dir: 'rtl' }, '• ' + pr.fa) : null,
              ),
            ),
          ),
        );
      }
    }

    return h('section', { class: 'ich-reflection' }, ...nodes);
  }

  function renderReadingView() {
    const cast = currentCast();
    if (!cast) {
      view = 'cast';
      return renderCastView();
    }
    const { primary, relating, changingLines } = cast;
    const lowTri = TRIGRAMS[primary.lower];
    const upTri = TRIGRAMS[primary.upper];
    const key = linesKeyFor(throws);
    const inJournal = journal.some((j) => j.key === key && (j.wish || '') === wish.trim());

    const pavilionBanner = h('div', { class: 'ich-hero-art ich-hero-sm' },
      h('img', {
        src: new URL('../assets/art/iching/pavilion.webp', import.meta.url).href,
        alt: t(['کوشک بامبو در مه کوهستان سونگ', 'Bamboo mountain pavilion in Song ink mist']),
      }),
    );

    const figuresGrid = h('div', { class: 'ich-figures-pair' + (relating ? ' has-relating' : '') },
      h('div', { class: 'ich-fig-card' },
        h('span', { class: 'ich-fig-kicker' }, t(['شش‌خطی اصلی', 'Primary Hexagram'])),
        h('div', { class: 'ich-fig-glyph', 'aria-hidden': 'true' }, primary.unicode),
        renderHexagramFigure(throws, { showChanging: true, small: true }),
        h('strong', { class: 'ich-fig-name' }, `${num(primary.number)} · ${t([primary.nameFa, primary.nameEn])}`),
        h('span', { class: 'ich-fig-zh' }, `${primary.zh} (${primary.pinyin})`),
        h('span', { class: 'ich-fig-tri' },
          `${t(['بالا: ', 'Upper: '])}${upTri.glyph} ${t([upTri.fa, upTri.en])} · ${t(['پایین: ', 'Lower: '])}${lowTri.glyph} ${t([lowTri.fa, lowTri.en])}`),
      ),
      relating
        ? (() => {
          const rLow = TRIGRAMS[relating.lower];
          const rUp = TRIGRAMS[relating.upper];
          return h('div', { class: 'ich-fig-card is-relating' },
            h('span', { class: 'ich-fig-kicker' }, t(['شش‌خطی دگرگون‌شده', 'Relating Hexagram'])),
            h('div', { class: 'ich-fig-glyph', 'aria-hidden': 'true' }, relating.unicode),
            renderHexagramFigure(relating.bits.split(''), { showChanging: false, small: true }),
            h('strong', { class: 'ich-fig-name' }, `${num(relating.number)} · ${t([relating.nameFa, relating.nameEn])}`),
            h('span', { class: 'ich-fig-zh' }, `${relating.zh} (${relating.pinyin})`),
            h('span', { class: 'ich-fig-tri' },
              `${t(['بالا: ', 'Upper: '])}${rUp.glyph} ${t([rUp.fa, rUp.en])} · ${t(['پایین: ', 'Lower: '])}${rLow.glyph} ${t([rLow.fa, rLow.en])}`),
          );
        })()
        : null,
    );

    const changingBox = changingLines.length
      ? h('div', { class: 'ich-changing-box' },
        h('strong', {}, t(['خطوط دگرگون‌شونده (۶ و ۹):', 'Changing Lines (6 & 9):'])),
        h('ul', { class: 'ich-changing-list' },
          ...changingLines.map((pos) => {
            const tr = throws[pos - 1];
            return h('li', {},
              `${t(LINE_POS_NAMES[pos - 1])} — ${t([tr.labelFa, tr.labelEn])}`);
          }),
        ),
      )
      : h('p', { class: 'ich-stable-note' },
        t(['هیچ خط دگرگون‌شونده‌ای نیامد؛ این شش‌خطی در ثبات و آرامش کامل است.', 'No changing lines cast — this hexagram rests in unbroken stillness.']));

    const classicScroll = h('div', { class: 'ich-scroll-card' },
      h('div', { class: 'ich-scroll-sec' },
        h('h3', {}, t(['داوری (حکم)', 'The Judgement'])),
        h('p', { dir: 'ltr', lang: 'en' }, primary.judgementEn),
        h('p', { dir: 'rtl', lang: 'fa', class: 'ich-fa-prose' }, primary.judgementFa),
      ),
      h('div', { class: 'ich-scroll-sec' },
        h('h3', {}, t(['تصویر (تمثیل)', 'The Image'])),
        h('p', { dir: 'ltr', lang: 'en' }, primary.imageEn),
        h('p', { dir: 'rtl', lang: 'fa', class: 'ich-fa-prose' }, primary.imageFa),
      ),
    );

    const saveBtn = h('button', {
      type: 'button',
      class: 'ich-btn-ghost',
      disabled: inJournal,
      onClick: () => {
        journal = [
          {
            key,
            lines: throws.map((x) => x.sum),
            primaryNumber: primary.number,
            relatingNumber: relating ? relating.number : null,
            changingLines,
            wish: wish.trim(),
            at: Date.now(),
          },
          ...journal,
        ].slice(0, 36);
        saveJournal(journal);
        render();
      },
    }, inJournal ? t(['در دفترچه ذخیره شد ✓', 'Saved in Journal ✓']) : t(['ذخیره در دفترچه', 'Save to Journal']));

    const againBtn = h('button', {
      type: 'button',
      class: 'ich-btn-primary ich-first',
      onClick: resetCasting,
    }, t(['فال و انداختن تازه', 'Cast Again']));

    const finishBtn = h('button', {
      type: 'button',
      class: 'ich-btn-ghost',
      onClick: () => win({ score: Math.max(1, castCount) }),
    }, t(['پایان و ثبت یادگاری', 'Finish & Collect Keepsake']));

    return h('article', { class: 'ich-page' },
      pavilionBanner,
      wish.trim()
        ? h('p', { class: 'ich-wish-echo', dir: 'auto' },
          h('strong', {}, t(['پرسش شما: ', 'Your question: '])), wish.trim())
        : null,
      figuresGrid,
      changingBox,
      classicScroll,
      renderReflectionSection(cast),
      h('div', { class: 'ich-actions' }, saveBtn, againBtn, finishBtn),
      h('p', { class: 'ich-credit' },
        t([
          'موسیقی گوژنگ: Antti Luode — Guzheng Morning (CC BY 3.0)',
          'Guzheng music: Antti Luode, Guzheng Morning · CC BY 3.0',
        ])),
    );
  }

  function renderIndexView() {
    const searchInput = h('input', {
      type: 'search',
      class: 'ich-wish-input',
      dir: 'auto',
      value: indexQuery,
      'aria-label': t(['جست‌وجو در ۶۴ شش‌خطی ای‌چینگ', 'Search 64 I Ching hexagrams']),
      placeholder: t(['جست‌وجو با شماره، نام، سه‌خطی یا کلیدواژه…', 'Search by number, name, pinyin, or trigram…']),
      onInput: () => {
        indexQuery = searchInput.value;
        const grid = shell.querySelector('.ich-index-grid');
        if (grid) grid.replaceChildren(...buildItems());
      },
    });

    const triFilters = h('div', {
      class: 'ich-tri-row',
      role: 'group',
      'aria-label': t(['فیلتر بر اساس سه‌خطی', 'Filter by trigram']),
    },
      h('button', {
        type: 'button',
        class: 'ich-tri-pill' + (indexTrigram === 'all' ? ' is-active' : ''),
        'aria-pressed': String(indexTrigram === 'all'),
        onClick: () => { indexTrigram = 'all'; render(); },
      }, t(['همه (۶۴)', 'All (64)'])),
      ...TRIGRAMS.map((tr) =>
        h('button', {
          type: 'button',
          class: 'ich-tri-pill' + (indexTrigram === tr.key ? ' is-active' : ''),
          'aria-pressed': String(indexTrigram === tr.key),
          onClick: () => { indexTrigram = tr.key; render(); },
        }, `${tr.glyph} ${t([tr.fa, tr.en])}`),
      ),
    );

    function buildItems() {
      const term = indexQuery.trim().toLowerCase();
      const filtered = HEXAGRAMS.filter((hx) => {
        if (indexTrigram !== 'all' && hx.lower !== indexTrigram && hx.upper !== indexTrigram) return false;
        if (!term) return true;
        const low = TRIGRAMS[hx.lower];
        const up = TRIGRAMS[hx.upper];
        return String(hx.number) === term
          || String(hx.number).includes(term)
          || hx.nameEn.toLowerCase().includes(term)
          || hx.nameFa.includes(term)
          || hx.pinyin.toLowerCase().includes(term)
          || hx.zh.includes(term)
          || low.en.toLowerCase().includes(term)
          || low.fa.includes(term)
          || up.en.toLowerCase().includes(term)
          || up.fa.includes(term);
      });
      if (!filtered.length) {
        return [h('p', { class: 'ich-empty' }, t(['شش‌خطی‌ای با این عبارت پیدا نشد.', 'No matching hexagram found.']))];
      }
      return filtered.map((hx) => {
        const low = TRIGRAMS[hx.lower];
        const up = TRIGRAMS[hx.upper];
        return h('button', {
          type: 'button',
          class: 'ich-index-card',
          onClick: () => openHexagramFromIndex(hx),
        },
          h('div', { class: 'ich-idx-top' },
            h('span', { class: 'ich-idx-glyph', 'aria-hidden': 'true' }, hx.unicode),
            h('span', { class: 'ich-idx-num' }, `#${num(hx.number)} · ${hx.zh} (${hx.pinyin})`),
          ),
          h('strong', { class: 'ich-idx-name' }, t([hx.nameFa, hx.nameEn])),
          h('span', { class: 'ich-idx-tri' }, `${up.glyph} ${t([up.fa, up.en])} / ${low.glyph} ${t([low.fa, low.en])}`),
        );
      });
    }

    return h('div', { class: 'ich-panel' },
      triFilters,
      searchInput,
      h('div', { class: 'ich-index-grid' }, ...buildItems()),
    );
  }

  function renderJournalView() {
    if (!journal.length) {
      return h('div', { class: 'ich-panel' },
        h('p', { class: 'ich-empty' },
          t([
            'هنوز خوانشی ذخیره نکرده‌اید. پس از انداختن سکه‌ها می‌توانید شش‌خطی خود را اینجا نگه دارید.',
            'No saved consultations yet. After casting the coins, tap Save to Journal to keep a hexagram here.',
          ])),
        h('div', { class: 'ich-actions' },
          h('button', {
            type: 'button',
            class: 'ich-btn-primary ich-first',
            onClick: () => { view = 'cast'; render(); },
          }, t(['بازگشت به انداختن سکه‌ها', 'Return to Coin Casting']))),
      );
    }

    return h('div', { class: 'ich-panel' },
      h('div', { class: 'ich-index-grid' },
        ...journal.map((entry, idx) => {
          const primary = hexagramByNumber(entry.primaryNumber) || HEXAGRAMS[0];
          const relating = entry.relatingNumber ? hexagramByNumber(entry.relatingNumber) : null;
          return h('div', { class: 'ich-journal-row' },
            h('button', {
              type: 'button',
              class: 'ich-index-card',
              onClick: () => {
                abortAi();
                wish = entry.wish || '';
                const sums = Array.isArray(entry.lines) && entry.lines.length === 6
                  ? entry.lines
                  : stableLinesForHexagram(primary);
                throws = coinObjectsFromSums(sums);
                lastCoins = throws[throws.length - 1].coins;
                aiReading = null;
                view = 'reading';
                persist();
                render();
              },
            },
              h('div', { class: 'ich-idx-top' },
                h('span', { class: 'ich-idx-glyph', 'aria-hidden': 'true' },
                  relating ? `${primary.unicode}→${relating.unicode}` : primary.unicode),
                h('span', { class: 'ich-idx-num' },
                  relating ? `#${num(primary.number)} → #${num(relating.number)}` : `#${num(primary.number)}`),
              ),
              h('strong', { class: 'ich-idx-name' },
                t([primary.nameFa, primary.nameEn]) + (relating ? ` → ${t([relating.nameFa, relating.nameEn])}` : '')),
              entry.wish
                ? h('span', { class: 'ich-journal-wish', dir: 'auto' }, entry.wish)
                : h('span', { class: 'ich-idx-tri' }, `${primary.zh} (${primary.pinyin})`),
            ),
            h('button', {
              type: 'button',
              class: 'ich-del-btn',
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

  function render() {
    const body = view === 'reading'
      ? renderReadingView()
      : view === 'index'
        ? renderIndexView()
        : view === 'journal'
          ? renderJournalView()
          : renderCastView();
    shell.replaceChildren(renderTopBar(), body);
  }

  render();

  if (view === 'reading' && throws.length === 6 && !aiReading && LIVE_ORACLE && navigator.onLine !== false) {
    requestLiveIChing(currentCast(), throws.map((x) => x.sum));
  }

  return () => {
    left = true;
    abortAi();
    clearTimers();
    stopGuzheng();
    synth.close();
  };
}

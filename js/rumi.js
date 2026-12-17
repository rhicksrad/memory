import { h } from './ui.js';
import {
  RUMI_POEMS,
  RUMI_REALMS,
  RUMI_PORTRAITS,
  detectRumiSymbols,
} from './rumi-deck.js';

const JOURNAL_KEY = 'keep-in-mind-rumi-journal-v1';
const PORTRAIT_KEY = 'keep-in-mind-rumi-portrait-v1';
const STEP_DEG = 360 / RUMI_POEMS.length; // 5.625° per passage

const LIVE_ORACLE = typeof location !== 'undefined'
  && location.protocol === 'https:'
  && navigator.onLine !== false
  ? (document.querySelector('meta[name="oracle-origin"]')?.content || '')
  : '';
const ORACLE_KEY = 'N6On9JmeEkhr4ICdcl2kMx8P8rCCyq31';

function isRtlMode() {
  return typeof document !== 'undefined' && document.documentElement.dir === 'rtl';
}

function normDeg(deg) {
  return ((deg % 360) + 360) % 360;
}

function poemById(id) {
  return RUMI_POEMS.find((p) => p.id === id) || RUMI_POEMS[0];
}

function poemForAngle(angle) {
  const az = normDeg(360 - angle);
  const idx = Math.floor(((az + STEP_DEG / 2) % 360) / STEP_DEG) % RUMI_POEMS.length;
  return { poem: RUMI_POEMS[idx], azimuth: Math.round(az) % 360, sector: idx };
}

function portraitUrl(portrait) {
  const file = String(portrait.src || 'rumi-01.webp').split('/').pop();
  return new URL(`../assets/art/rumi/${file}`, import.meta.url).href;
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
  } catch { /* ignore storage quota */ }
}

function makeBronzeSynth() {
  let ctx = null;
  let lastTickAt = 0;

  function ensure() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!ctx) ctx = new AC();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  return {
    tick(speed = 1) {
      const nowMs = performance.now();
      if (nowMs - lastTickAt < 34) return;
      lastTickAt = nowMs;
      try {
        const ac = ensure();
        if (!ac) return;
        const t0 = ac.currentTime;
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = 'triangle';
        const baseFreq = 1240 + Math.min(440, Math.abs(speed) * 22);
        osc.frequency.setValueAtTime(baseFreq, t0);
        osc.frequency.exponentialRampToValueAtTime(460, t0 + 0.024);
        gain.gain.setValueAtTime(0.055, t0);
        gain.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.028);
        osc.connect(gain).connect(ac.destination);
        osc.start(t0);
        osc.stop(t0 + 0.032);
      } catch { /* silent fallback */ }
    },
    chime() {
      try {
        const ac = ensure();
        if (!ac) return;
        const t0 = ac.currentTime;
        // Warm bronze Konya courtyard bell harmonics (D4, A4, D5, F#5)
        const freqs = [293.66, 440.0, 587.33, 739.99, 1174.66];
        freqs.forEach((f, idx) => {
          const osc = ac.createOscillator();
          const gain = ac.createGain();
          osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
          osc.frequency.setValueAtTime(f, t0 + idx * 0.04);
          const peak = 0.062 / (idx * 0.6 + 1);
          gain.gain.setValueAtTime(0.0001, t0 + idx * 0.04);
          gain.gain.linearRampToValueAtTime(peak, t0 + idx * 0.04 + 0.025);
          gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.85 + idx * 0.14);
          osc.connect(gain).connect(ac.destination);
          osc.start(t0 + idx * 0.04);
          osc.stop(t0 + 2.15);
        });
      } catch { /* silent fallback */ }
    },
    close() {
      try { ctx?.close(); } catch { /* ignore */ }
      ctx = null;
    },
  };
}

export function rumi(ctx) {
  const { root, level, num, t, win, save, rng } = ctx;
  const saved = ctx.state?.id === 'rumi' ? ctx.state : null;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const synth = makeBronzeSynth();

  let view = saved?.poemId ? 'reading' : 'courtyard';
  let wish = saved?.wish || '';
  let currentPoem = saved?.poemId ? poemById(saved.poemId) : null;
  let realmFocus = 'all';
  let showTranslit = !!saved?.showTranslit;
  let reflectionLang = ['en', 'fa', 'both'].includes(saved?.reflectionLang) ? saved.reflectionLang : 'both';
  let drawCount = saved?.drawCount || 0;
  let journal = loadJournal();

  // Index view filters
  let indexRealm = 'all';
  let indexQuery = '';

  // 16-Ray Shams Medallion state
  const startIdx = Math.floor((rng ? rng() : Math.random()) * RUMI_POEMS.length);
  let sunAngle = currentPoem
    ? normDeg(360 - currentPoem.degree)
    : normDeg(360 - RUMI_POEMS[startIdx].degree);
  let sunSpinning = false;
  let sunLocked = false;
  let spinRaf = null;
  let settleTimer = null;
  let lastTickSector = -1;
  let left = false;

  // Live bilingual AI state (strictly gated on LIVE_ORACLE)
  let aiReading = saved?.aiReading
    && currentPoem
    && saved.aiReading.poemId === currentPoem.id
    && (saved.aiReading.wish || '') === wish.trim()
    ? saved.aiReading
    : null;
  let aiLoading = false;
  let aiSeq = 0;
  let aiAbort = null;
  let followUpDraft = '';
  let followUpBusy = false;
  let followUpError = false;

  // Real Persian Tar music (CC BY-SA 4.0 by Salman Mohammadi)
  let tarAudio = null;
  let tarOn = false;

  // Rotating 3 Rūmī portraits
  let portraitIdx = (() => {
    try {
      const prev = Number(localStorage.getItem(PORTRAIT_KEY));
      const next = Number.isInteger(prev) && prev >= 0 ? (prev + 1) % RUMI_PORTRAITS.length : 0;
      localStorage.setItem(PORTRAIT_KEY, String(next));
      return next;
    } catch {
      return 0;
    }
  })();

  function nextPortrait() {
    portraitIdx = (portraitIdx + 1) % RUMI_PORTRAITS.length;
    try { localStorage.setItem(PORTRAIT_KEY, String(portraitIdx)); } catch { /* ignore */ }
  }

  function cancelSpin() {
    if (spinRaf) {
      cancelAnimationFrame(spinRaf);
      spinRaf = null;
    }
    clearTimeout(settleTimer);
    settleTimer = null;
    sunSpinning = false;
  }

  function abortAi() {
    aiSeq += 1;
    try { aiAbort?.abort(); } catch { /* ignore */ }
    aiAbort = null;
    aiLoading = false;
    followUpBusy = false;
  }

  function stopTar() {
    if (tarAudio) {
      tarAudio.pause();
      tarAudio.currentTime = 0;
    }
    tarOn = false;
  }

  function syncTarBtn(btn) {
    if (!btn) return;
    btn.setAttribute('aria-pressed', String(tarOn));
    btn.textContent = tarOn
      ? t(['توقف تار', 'Pause Tar'])
      : t(['نوای تار', 'Play Tar']);
  }

  function toggleTar(btn) {
    if (!tarAudio) {
      tarAudio = new Audio(new URL('../assets/audio/rumi-tar.mp3', import.meta.url).href);
      tarAudio.loop = true;
      tarAudio.volume = 0.5;
    }
    if (tarOn) {
      tarAudio.pause();
      tarOn = false;
    } else {
      tarOn = true;
      tarAudio.play().catch(() => {
        tarOn = false;
        syncTarBtn(btn);
      });
    }
    syncTarBtn(btn);
  }

  function persist() {
    save({
      id: 'rumi',
      level,
      poemId: currentPoem?.id || null,
      wish,
      showTranslit,
      reflectionLang,
      drawCount,
      aiReading,
    });
  }

  function pickPoem(realm = realmFocus, excludeId = currentPoem?.id) {
    const pool = realm && realm !== 'all'
      ? RUMI_POEMS.filter((p) => p.realm === realm)
      : RUMI_POEMS;
    const filtered = pool.length > 1 ? pool.filter((p) => p.id !== excludeId) : pool;
    const idx = Math.floor(Math.random() * filtered.length);
    return filtered[idx] || pool[0] || RUMI_POEMS[0];
  }

  async function requestLiveRumi(p) {
    if (!LIVE_ORACLE || navigator.onLine === false || !p) return;
    const trimmedWish = wish.trim();
    if (aiReading && aiReading.poemId === p.id && (aiReading.wish || '') === trimmedWish) return;

    abortAi();
    const seq = ++aiSeq;
    const controller = new AbortController();
    aiAbort = controller;
    aiLoading = true;
    followUpError = false;
    render();

    const timeout = setTimeout(() => controller.abort(), 38000);
    try {
      const res = await fetch(LIVE_ORACLE + '/api/rumi', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Oracle-Key': ORACLE_KEY,
        },
        body: JSON.stringify({
          poemId: p.id,
          fa: p.fa,
          en: p.en,
          realm: p.realm,
          source: `${p.sourceEn} · ${p.sourceFa}`,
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
        poemId: p.id,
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
    if (!LIVE_ORACLE || navigator.onLine === false || !currentPoem || !aiReading || aiReading.followUpQ || followUpBusy) {
      return;
    }
    const question = followUpDraft.trim().slice(0, 400);
    if (!question) return;

    const seq = aiSeq;
    const controller = new AbortController();
    aiAbort = controller;
    followUpBusy = true;
    followUpError = false;
    render();

    const timeout = setTimeout(() => controller.abort(), 35000);
    try {
      const res = await fetch(LIVE_ORACLE + '/api/rumi', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Oracle-Key': ORACLE_KEY,
        },
        body: JSON.stringify({
          poemId: currentPoem.id,
          fa: currentPoem.fa,
          en: currentPoem.en,
          realm: currentPoem.realm,
          source: `${currentPoem.sourceEn} · ${currentPoem.sourceFa}`,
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

  function openPoem(p, fromSpin = false) {
    cancelSpin();
    abortAi();
    currentPoem = p;
    sunAngle = normDeg(360 - p.degree);
    sunLocked = true;
    aiReading = null;
    followUpDraft = '';
    followUpError = false;
    view = 'reading';
    if (fromSpin) {
      drawCount += 1;
      synth.chime();
    }
    persist();
    render();
    if (LIVE_ORACLE && navigator.onLine !== false) {
      requestLiveRumi(p);
    }
  }

  const shell = h('div', { class: 'rum-shell', 'data-game': 'rumi' });
  root.replaceChildren(shell);

  function renderTopBar() {
    const courtBtn = h('button', {
      type: 'button',
      class: 'rum-chip' + (view === 'courtyard' || view === 'reading' ? ' is-active' : ''),
      'aria-pressed': String(view === 'courtyard' || view === 'reading'),
      onClick: () => {
        cancelSpin();
        view = 'courtyard';
        render();
      },
    }, t(['حیاط قونیه', 'Courtyard']));

    const indexBtn = h('button', {
      type: 'button',
      class: 'rum-chip' + (view === 'index' ? ' is-active' : ''),
      'aria-pressed': String(view === 'index'),
      onClick: () => {
        cancelSpin();
        view = 'index';
        render();
      },
    }, t(['۶۴ قطعه', '64 Passages']));

    const journalBtn = h('button', {
      type: 'button',
      class: 'rum-chip' + (view === 'journal' ? ' is-active' : ''),
      'aria-pressed': String(view === 'journal'),
      onClick: () => {
        cancelSpin();
        view = 'journal';
        render();
      },
    }, t(['دفترچه', 'Journal']) + (journal.length ? ' (' + num(journal.length) + ')' : ''));

    const tarBtn = h('button', {
      type: 'button',
      class: 'rum-chip',
      'aria-pressed': String(tarOn),
      onClick: () => toggleTar(tarBtn),
    }, tarOn ? t(['توقف تار', 'Pause Tar']) : t(['نوای تار', 'Play Tar']));

    return h('div', {
      class: 'rum-bar',
      role: 'toolbar',
      'aria-label': t(['بخش‌های مولانا رومی', 'Mowlana Rumi views']),
    }, courtBtn, indexBtn, journalBtn, tarBtn);
  }

  function portraitHero(idx, small = false) {
    const p = RUMI_PORTRAITS[idx % RUMI_PORTRAITS.length];
    const label = t([p.titleFa, p.titleEn]);
    const cycleBtn = h('button', {
      type: 'button',
      class: 'rum-portrait-cycle',
      onClick: () => {
        nextPortrait();
        render();
      },
    }, `☀ ${label} (${num((idx % RUMI_PORTRAITS.length) + 1)}/${num(RUMI_PORTRAITS.length)}) ↻`);

    return h('div', { class: 'rum-hero-art' + (small ? ' rum-hero-sm' : '') },
      h('img', {
        src: portraitUrl(p),
        alt: t(['مولانا جلال‌الدین رومی — ', 'Mowlana Rumi — ']) + label,
      }),
      cycleBtn,
    );
  }

  function renderCourtyardView() {
    const info = poemForAngle(sunAngle);
    const medUrl = new URL('../assets/art/rumi/medallion.webp', import.meta.url).href;

    const rayReadout = h('span', { class: 'rum-readout-ray' },
      `${t(['پرتو ', 'Ray '])}${num(info.poem.ray)} · ${num(info.azimuth)}° · ${t([info.poem.realmFa, info.poem.realm])}`);
    const srcReadout = h('span', { class: 'rum-readout-src' },
      `${t(['قطعهٔ ', '#'])}${num(info.poem.id)} · ${t([info.poem.sourceFa, info.poem.sourceEn])}`);
    const verseReadout = h('p', { class: 'rum-whisper', dir: 'rtl', lang: 'fa', 'aria-live': 'polite' },
      info.poem.fa[0]);

    const rotor = h('div', {
      class: 'rum-rotor',
      style: { transform: `rotate(${sunAngle.toFixed(2)}deg)` },
    },
      h('img', {
        class: 'rum-disc-img',
        src: medUrl,
        alt: t(['خورشید برنجی شانزده‌پرتو شمس تبریزی', 'Sixteen-ray brass sun medallion of Shams']),
        draggable: 'false',
      }),
    );

    const dialStage = h('div', { class: 'rum-dial-stage' + (sunLocked ? ' is-locked' : '') },
      h('span', { class: 'rum-zenith-needle', 'aria-hidden': 'true' }),
      h('div', { class: 'rum-dial-ring' }, rotor),
    );

    function syncDialDom() {
      rotor.style.transform = `rotate(${sunAngle.toFixed(2)}deg)`;
      const cur = poemForAngle(sunAngle);
      if (cur.sector !== lastTickSector) {
        if (lastTickSector !== -1) synth.tick(1);
        lastTickSector = cur.sector;
      }
      rayReadout.textContent = `${t(['پرتو ', 'Ray '])}${num(cur.poem.ray)} · ${num(cur.azimuth)}° · ${t([cur.poem.realmFa, cur.poem.realm])}`;
      srcReadout.textContent = `${t(['قطعهٔ ', '#'])}${num(cur.poem.id)} · ${t([cur.poem.sourceFa, cur.poem.sourceEn])}`;
      verseReadout.textContent = cur.poem.fa[0];
    }

    function launchSpinAndOpen() {
      cancelSpin();
      const target = pickPoem(realmFocus, currentPoem?.id);
      if (reduceMotion) {
        openPoem(target, true);
        return;
      }
      sunLocked = false;
      sunSpinning = true;
      dialStage.classList.remove('is-locked');

      const targetMod = normDeg(360 - target.degree);
      const currentMod = normDeg(sunAngle);
      const delta = normDeg(targetMod - currentMod);
      const fullTurns = (3 + Math.floor(Math.random() * 2)) * 360;
      const startAngle = sunAngle;
      const totalDelta = fullTurns + delta;
      const duration = 1550;
      const tStart = performance.now();

      function step(now) {
        if (left) return;
        const u = Math.min(1, (now - tStart) / duration);
        const ease = 1 - Math.pow(1 - u, 4);
        sunAngle = startAngle + totalDelta * ease;
        syncDialDom();
        if (u < 1) {
          spinRaf = requestAnimationFrame(step);
        } else {
          sunAngle = startAngle + totalDelta;
          sunSpinning = false;
          sunLocked = true;
          dialStage.classList.add('is-locked');
          settleTimer = setTimeout(() => {
            if (!left) openPoem(target, true);
          }, 260);
        }
      }
      spinRaf = requestAnimationFrame(step);
    }

    // Tactile pointer drag / flick physics on the 16-ray brass medallion
    let dragging = false;
    let prevDeg = 0;
    let velocity = 0;
    let lastTime = 0;
    let movedDeg = 0;

    function pointerAngle(ev) {
      const rect = rotor.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      return (Math.atan2(ev.clientY - cy, ev.clientX - cx) * 180) / Math.PI;
    }

    function shortestDelta(next, prev) {
      let d = next - prev;
      while (d > 180) d -= 360;
      while (d < -180) d += 360;
      return d;
    }

    rotor.addEventListener('pointerdown', (ev) => {
      cancelSpin();
      dragging = true;
      sunLocked = false;
      dialStage.classList.remove('is-locked');
      movedDeg = 0;
      velocity = 0;
      prevDeg = pointerAngle(ev);
      lastTime = performance.now();
      try { rotor.setPointerCapture(ev.pointerId); } catch { /* ignore */ }
    });

    rotor.addEventListener('pointermove', (ev) => {
      if (!dragging) return;
      const now = performance.now();
      const cur = pointerAngle(ev);
      const d = shortestDelta(cur, prevDeg);
      const dt = Math.max(4, now - lastTime);
      sunAngle += d;
      movedDeg += Math.abs(d);
      velocity = velocity * 0.45 + (d / dt) * 0.55;
      prevDeg = cur;
      lastTime = now;
      syncDialDom();
    });

    function endDrag() {
      if (!dragging) return;
      dragging = false;
      if (movedDeg < 5) {
        launchSpinAndOpen();
        return;
      }
      if (reduceMotion || Math.abs(velocity) < 0.08) {
        const landed = poemForAngle(sunAngle).poem;
        openPoem(landed, true);
        return;
      }
      sunSpinning = true;
      let vel = Math.max(-1.6, Math.min(1.6, velocity));
      let prevTs = performance.now();

      function coast(now) {
        if (left) return;
        const dt = Math.min(40, Math.max(4, now - prevTs));
        prevTs = now;
        sunAngle += vel * dt;
        vel *= Math.pow(0.955, dt / 16);
        syncDialDom();
        if (Math.abs(vel) > 0.018) {
          spinRaf = requestAnimationFrame(coast);
        } else {
          sunSpinning = false;
          sunLocked = true;
          dialStage.classList.add('is-locked');
          const landed = poemForAngle(sunAngle).poem;
          settleTimer = setTimeout(() => {
            if (!left) openPoem(landed, true);
          }, 220);
        }
      }
      spinRaf = requestAnimationFrame(coast);
    }

    rotor.addEventListener('pointerup', endDrag);
    rotor.addEventListener('pointercancel', endDrag);

    const wishId = 'rum-wish-input';
    const wishInput = h('input', {
      id: wishId,
      type: 'text',
      class: 'rum-wish-input',
      dir: 'auto',
      value: wish,
      maxlength: '180',
      placeholder: t(['نیتی یا اندیشه‌ای در دل بنویسید (دلخواه)…', 'Hold a thought or longing in your heart (optional)…']),
      onInput: () => { wish = wishInput.value; },
    });

    const realmRow = h('div', {
      class: 'rum-realm-row',
      role: 'group',
      'aria-label': t(['انتخاب ساحت حیاط قونیه', 'Choose Konya courtyard realm']),
    },
      h('button', {
        type: 'button',
        class: 'rum-realm-pill' + (realmFocus === 'all' ? ' is-active' : ''),
        'aria-pressed': String(realmFocus === 'all'),
        onClick: () => { realmFocus = 'all'; render(); },
      }, t(['همهٔ حیاط (۶۴)', 'Open Courtyard (64)'])),
      ...RUMI_REALMS.map((r) =>
        h('button', {
          type: 'button',
          class: 'rum-realm-pill' + (realmFocus === r.id ? ' is-active' : ''),
          'aria-pressed': String(realmFocus === r.id),
          onClick: () => { realmFocus = r.id; render(); },
        }, t([r.fa, r.en])),
      ),
    );

    const spinBtn = h('button', {
      type: 'button',
      class: 'rum-btn-primary rum-first',
      onClick: launchSpinAndOpen,
    }, t(['چرخاندن خورشید شمس', 'Turn the Sun of Shams']));

    const readBtn = h('button', {
      type: 'button',
      class: 'rum-btn-ghost',
      onClick: () => openPoem(poemForAngle(sunAngle).poem, true),
    }, t(['خواندن این قطعه', 'Read This Passage']));

    return h('div', { class: 'rum-stage' },
      h('p', { class: 'rum-invocation', dir: 'rtl', lang: 'fa' },
        'بشنو این نی چون شکایت می‌کند · از جدایی‌ها حکایت می‌کند'),
      h('div', { class: 'rum-wish-wrap' },
        h('label', { class: 'sr-only', for: wishId }, t(['اندیشه یا پرسش شما', 'Your thought or longing'])),
        wishInput,
      ),
      dialStage,
      h('div', { class: 'rum-readout' },
        rayReadout,
        srcReadout,
        verseReadout,
      ),
      h('p', { class: 'rum-hint-line', role: 'status' },
        t([
          'خورشید برنجی شمس را با دست بچرخانید یا دکمهٔ زیر را بزنید.',
          'Drag or flick the golden medallion of Shams, or tap Turn the Sun of Shams.',
        ])),
      h('div', { class: 'rum-actions' }, spinBtn, readBtn),
      h('details', { class: 'room-more rum-more', ...(realmFocus !== 'all' ? { open: '' } : {}) },
        h('summary', {}, t(['ساحت‌های حیاط', 'Choose a theme'])),
        realmRow,
      ),
      portraitHero(portraitIdx, false),
      h('p', { class: 'rum-credit' },
        t([
          'نوای تار: سلمان محمدی (CC BY-SA 4.0)',
          'Persian Tar music: Salman Mohammadi (CC BY-SA 4.0)',
        ])),
    );
  }

  function renderSymbolsGuide(p) {
    const hits = detectRumiSymbols(p);
    if (!hits.length) return null;

    return h('details', { class: 'rum-symbols' },
      h('summary', { class: 'rum-symbols-summary' },
        h('span', { class: 'rum-symbols-title' },
          h('span', { class: 'rum-symbols-main' }, t(['نمادهای عرفانی این قطعه', 'Classical Rūmī Symbols'])),
          h('span', {
            class: 'rum-symbols-sub',
            lang: isRtlMode() ? 'en' : 'fa',
            dir: isRtlMode() ? 'ltr' : 'rtl',
          }, isRtlMode() ? 'Classical Rūmī Symbols' : 'نمادهای عرفانی این قطعه'),
        ),
        h('em', { class: 'rum-symbols-count' }, num(hits.length)),
      ),
      h('div', { class: 'rum-symbol-grid' },
        ...hits.map((s) =>
          h('section', { class: 'rum-symbol-card' },
            h('header', { class: 'rum-symbol-head' },
              h('b', { lang: 'fa', dir: 'rtl' }, s.word),
              h('span', { class: 'rum-symbol-say', dir: 'ltr' }, s.say),
              h('span', { class: 'rum-symbol-lit' },
                h('span', { dir: 'ltr' }, s.litEn),
                h('span', { class: 'rum-bi-dot', 'aria-hidden': 'true' }, '·'),
                h('span', { lang: 'fa', dir: 'rtl' }, s.litFa),
              ),
            ),
            h('div', { class: 'rum-symbol-layers' },
              h('div', { class: 'rum-symbol-layer' },
                h('span', { class: 'rum-symbol-tag' },
                  h('span', { dir: 'ltr' }, 'Earthly'),
                  h('span', { class: 'rum-bi-dot', 'aria-hidden': 'true' }, '·'),
                  h('span', { lang: 'fa', dir: 'rtl' }, 'زمینی'),
                ),
                h('p', { lang: 'en', dir: 'ltr' }, s.earthEn),
                h('p', { lang: 'fa', dir: 'rtl' }, s.earthFa),
              ),
              h('div', { class: 'rum-symbol-layer rum-symbol-spirit' },
                h('span', { class: 'rum-symbol-tag' },
                  h('span', { dir: 'ltr' }, 'Spirit'),
                  h('span', { class: 'rum-bi-dot', 'aria-hidden': 'true' }, '·'),
                  h('span', { lang: 'fa', dir: 'rtl' }, 'عرفانی'),
                ),
                h('p', { lang: 'en', dir: 'ltr' }, s.spiritEn),
                h('p', { lang: 'fa', dir: 'rtl' }, s.spiritFa),
              ),
            ),
          ),
        ),
      ),
    );
  }

  function renderReflectionSection(p) {
    const hasLive = !!(aiReading && aiReading.poemId === p.id && (aiReading.readingFa || aiReading.readingEn));
    const showEn = reflectionLang === 'en' || reflectionLang === 'both';
    const showFa = reflectionLang === 'fa' || reflectionLang === 'both';

    const langToggle = h('div', {
      class: 'rum-lang-seg',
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
          class: 'rum-lang-btn' + (reflectionLang === code ? ' is-active' : ''),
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
      h('div', { class: 'rum-ref-head' },
        h('h3', { class: 'rum-subhead' },
          hasLive
            ? t(['تأمل زندهٔ مولانا', 'Live Reflection from Mowlānā'])
            : t(['تأمل و روشناییِ شعر', 'Reflection & Commentary'])),
        aiLoading
          ? h('span', { class: 'rum-ai-pill', role: 'status' }, t(['در حیاط قونیه گوش می‌سپاریم…', 'Listening in the courtyard…']))
          : hasLive
            ? h('span', { class: 'rum-ai-pill is-live' }, t(['☀ زنده', '☀ Live']))
            : null,
      ),
      langToggle,
    ];

    if (hasLive) {
      if (showEn && aiReading.paragraphsEn?.length) {
        nodes.push(
          h('div', { class: 'rum-ref-block', lang: 'en', dir: 'ltr' },
            aiReading.omenEn ? h('p', { class: 'rum-ai-omen' }, aiReading.omenEn) : null,
            ...aiReading.paragraphsEn.map((para, idx) =>
              idx === aiReading.paragraphsEn.length - 1 && aiReading.paragraphsEn.length > 1
                ? h('div', { class: 'rum-step-box' },
                  h('strong', {}, 'Carry this from the courtyard:'),
                  h('p', {}, para))
                : h('p', { class: 'rum-ref-para' }, para),
            ),
          ),
        );
      }
      if (showFa && aiReading.paragraphsFa?.length) {
        nodes.push(
          h('div', { class: 'rum-ref-block', lang: 'fa', dir: 'rtl' },
            aiReading.omenFa ? h('p', { class: 'rum-ai-omen' }, aiReading.omenFa) : null,
            ...aiReading.paragraphsFa.map((para, idx) =>
              idx === aiReading.paragraphsFa.length - 1 && aiReading.paragraphsFa.length > 1
                ? h('div', { class: 'rum-step-box' },
                  h('strong', {}, 'رهتوشهٔ امشب از حیاط قونیه:'),
                  h('p', {}, para))
                : h('p', { class: 'rum-ref-para rum-ref-fa' }, para),
            ),
          ),
        );
      }

      if (LIVE_ORACLE) {
        if (aiReading.followUpQ && (aiReading.replyFa || aiReading.replyEn)) {
          nodes.push(
            h('div', { class: 'rum-followup-answer' },
              h('p', { class: 'rum-followup-q', dir: 'auto' },
                h('strong', {}, t(['پرسش شما: ', 'Your question: '])), aiReading.followUpQ),
              showEn && aiReading.replyEn
                ? h('p', { class: 'rum-ref-para', lang: 'en', dir: 'ltr' }, aiReading.replyEn)
                : null,
              showFa && aiReading.replyFa
                ? h('p', { class: 'rum-ref-para rum-ref-fa', lang: 'fa', dir: 'rtl' }, aiReading.replyFa)
                : null,
            ),
          );
        } else if (navigator.onLine !== false) {
          const fqId = 'rum-followup-input';
          const fqInput = h('textarea', {
            id: fqId,
            class: 'rum-followup-input',
            rows: '2',
            maxlength: '400',
            dir: 'auto',
            readonly: followUpBusy,
            placeholder: t(['یک پرسش کوتاه دربارهٔ این قطعه بپرسید…', 'Ask one brief follow-up question about this passage…']),
            onInput: () => { followUpDraft = fqInput.value; },
          });
          fqInput.value = followUpDraft;

          nodes.push(
            h('form', { class: 'rum-followup-form', onSubmit: askFollowUp },
              h('label', { class: 'rum-followup-label', for: fqId },
                t(['یک پرسش تکمیلی از مولانا', 'Ask Mowlānā one follow-up question'])),
              fqInput,
              followUpError
                ? h('p', { class: 'rum-followup-err', role: 'status' },
                  t(['پاسخ آماده نشد — دوباره تلاش کنید.', 'Could not reach the courtyard just now — please try again.']))
                : null,
              h('div', { class: 'rum-followup-actions' },
                h('button', {
                  type: 'submit',
                  class: 'rum-btn-ghost',
                  disabled: followUpBusy,
                }, followUpBusy
                  ? t(['در حال پاسخ…', 'Listening…'])
                  : t(['بپرس ☀', 'Ask Once ☀'])),
              ),
            ),
          );
        }
      }
    } else {
      if (showEn && p.noteEn) {
        nodes.push(h('p', { class: 'rum-ref-para', lang: 'en', dir: 'ltr' }, p.noteEn));
      }
      if (showFa && p.noteFa) {
        nodes.push(h('p', { class: 'rum-ref-para rum-ref-fa', lang: 'fa', dir: 'rtl' }, p.noteFa));
      }
      if (Array.isArray(p.prompts) && p.prompts.length) {
        nodes.push(
          h('div', { class: 'rum-prompts' },
            h('strong', { class: 'rum-prompts-head' }, t(['پرسش‌هایی برای درنگ:', 'Questions to sit with:'])),
            ...p.prompts.map((pr) =>
              h('div', { class: 'rum-prompt-item' },
                showEn ? h('p', { lang: 'en', dir: 'ltr' }, '• ' + pr.en) : null,
                showFa ? h('p', { lang: 'fa', dir: 'rtl' }, '• ' + pr.fa) : null,
              ),
            ),
          ),
        );
      }
    }

    return h('section', { class: 'rum-reflection' }, ...nodes);
  }

  function renderReadingView() {
    const p = currentPoem || RUMI_POEMS[0];
    const inJournal = journal.some((j) => j.id === p.id && (j.wish || '') === wish.trim());

    const poemCard = h('div', { class: 'rum-poem-card' },
      h('div', { class: 'rum-fa-lines', dir: 'rtl', lang: 'fa' },
        ...p.fa.map((line) => h('p', { class: 'rum-fa-line' }, line)),
      ),
      showTranslit && Array.isArray(p.translit)
        ? h('div', { class: 'rum-say-lines', dir: 'ltr' },
          ...p.translit.map((line) => h('p', { class: 'rum-say-line' }, line)),
        )
        : null,
      h('div', { class: 'rum-en-lines', dir: 'ltr', lang: 'en' },
        ...p.en.map((line) => h('p', { class: 'rum-en-line' }, line)),
      ),
    );

    const translitBtn = h('button', {
      type: 'button',
      class: 'rum-btn-ghost',
      'aria-pressed': String(showTranslit),
      onClick: () => {
        showTranslit = !showTranslit;
        persist();
        render();
      },
    }, showTranslit
      ? t(['پنهان کردن آوانویسی', 'Hide pronunciation'])
      : t(['نمایش آوانویسی', 'Show pronunciation']));

    const saveJournalBtn = h('button', {
      type: 'button',
      class: 'rum-btn-ghost',
      disabled: inJournal,
      onClick: () => {
        journal = [
          {
            id: p.id,
            firstLine: p.fa[0],
            realm: p.realm,
            realmFa: p.realmFa,
            sourceEn: p.sourceEn,
            sourceFa: p.sourceFa,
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
      class: 'rum-btn-primary rum-first',
      onClick: () => {
        abortAi();
        nextPortrait();
        view = 'courtyard';
        render();
      },
    }, t(['چرخش تازهٔ خورشید', 'Turn Again']));

    const finishBtn = h('button', {
      type: 'button',
      class: 'rum-btn-ghost',
      onClick: () => win({ score: Math.max(1, drawCount) }),
    }, t(['پایان و ثبت یادگاری', 'Finish & Collect Keepsake']));

    return h('article', { class: 'rum-page' },
      portraitHero((portraitIdx + 1) % RUMI_PORTRAITS.length, true),
      h('header', { class: 'rum-page-head' },
        h('div', { class: 'rum-badges' },
          h('span', { class: 'rum-badge' }, t(['قطعهٔ ', 'Passage #']) + num(p.id)),
          h('span', { class: 'rum-badge rum-badge-realm' }, t([p.realmFa, p.realm])),
        ),
        h('p', { class: 'rum-src-line' },
          `☀ ${t([p.sourceFa, p.sourceEn])} · ${t(['پرتو ', 'Ray '])}${num(p.ray)}`),
      ),
      wish.trim()
        ? h('p', { class: 'rum-wish-echo', dir: 'auto' },
          h('strong', {}, t(['اندیشهٔ شما: ', 'Your thought: '])), wish.trim())
        : null,
      poemCard,
      renderReflectionSection(p),
      renderSymbolsGuide(p),
      h('div', { class: 'rum-tools-row' }, translitBtn, saveJournalBtn),
      h('div', { class: 'rum-actions' }, againBtn, finishBtn),
      h('p', { class: 'rum-credit' },
        t([
          'نوای تار: سلمان محمدی (CC BY-SA 4.0)',
          'Persian Tar music: Salman Mohammadi (CC BY-SA 4.0)',
        ])),
    );
  }

  function renderIndexView() {
    const searchInput = h('input', {
      type: 'search',
      class: 'rum-wish-input',
      dir: 'auto',
      value: indexQuery,
      'aria-label': t(['جست‌وجو در ۶۴ قطعهٔ مولانا', 'Search 64 passages of Mowlana Rumi']),
      placeholder: t(['جست‌وجو با واژه، منبع یا شمارهٔ قطعه…', 'Search by word, source, or passage number…']),
      onInput: () => {
        indexQuery = searchInput.value;
        const grid = shell.querySelector('.rum-index-grid');
        if (grid) grid.replaceChildren(...buildIndexItems());
      },
    });

    const realmFilters = h('div', {
      class: 'rum-realm-row',
      role: 'group',
      'aria-label': t(['فیلتر بر اساس ساحت', 'Filter by realm']),
    },
      h('button', {
        type: 'button',
        class: 'rum-realm-pill' + (indexRealm === 'all' ? ' is-active' : ''),
        'aria-pressed': String(indexRealm === 'all'),
        onClick: () => { indexRealm = 'all'; render(); },
      }, t(['همه (۶۴)', 'All (64)'])),
      ...RUMI_REALMS.map((r) =>
        h('button', {
          type: 'button',
          class: 'rum-realm-pill' + (indexRealm === r.id ? ' is-active' : ''),
          'aria-pressed': String(indexRealm === r.id),
          onClick: () => { indexRealm = r.id; render(); },
        }, t([r.fa, r.en])),
      ),
    );

    function buildIndexItems() {
      const term = indexQuery.trim().toLowerCase();
      const filtered = RUMI_POEMS.filter((p) => {
        if (indexRealm !== 'all' && p.realm !== indexRealm) return false;
        if (!term) return true;
        return String(p.id).includes(term)
          || p.realm.toLowerCase().includes(term)
          || p.realmFa.includes(term)
          || p.sourceEn.toLowerCase().includes(term)
          || p.sourceFa.includes(term)
          || p.fa.some((l) => l.includes(term))
          || p.en.some((l) => l.toLowerCase().includes(term))
          || (p.translit && p.translit.some((l) => l.toLowerCase().includes(term)));
      });
      if (!filtered.length) {
        return [h('p', { class: 'rum-empty' }, t(['قطعه‌ای با این عبارت پیدا نشد.', 'No matching passage found.']))];
      }
      return filtered.map((p) =>
        h('button', {
          type: 'button',
          class: 'rum-index-card',
          onClick: () => openPoem(p, false),
        },
          h('span', { class: 'rum-index-num' },
            `${t(['قطعهٔ ', '#'])}${num(p.id)} · ${t([p.realmFa, p.realm])}`),
          h('strong', { class: 'rum-index-fa', dir: 'rtl', lang: 'fa' }, p.fa[0]),
          h('span', { class: 'rum-index-en', dir: 'ltr', lang: 'en' }, p.en[0]),
        ),
      );
    }

    return h('div', { class: 'rum-panel' },
      realmFilters,
      searchInput,
      h('div', { class: 'rum-index-grid' }, ...buildIndexItems()),
    );
  }

  function renderJournalView() {
    if (!journal.length) {
      return h('div', { class: 'rum-panel' },
        h('p', { class: 'rum-empty' },
          t([
            'هنوز قطعه‌ای ذخیره نکرده‌اید. پس از چرخاندن خورشید شمس می‌توانید هر خوانش را اینجا نگه دارید.',
            'No saved readings yet. After turning the medallion of Shams, tap Save to Journal to keep a passage here.',
          ])),
        h('div', { class: 'rum-actions' },
          h('button', {
            type: 'button',
            class: 'rum-btn-primary rum-first',
            onClick: () => { view = 'courtyard'; render(); },
          }, t(['بازگشت به حیاط قونیه', 'Return to Courtyard']))),
      );
    }

    return h('div', { class: 'rum-panel' },
      h('div', { class: 'rum-index-grid' },
        ...journal.map((entry, idx) => {
          const p = poemById(entry.id);
          return h('div', { class: 'rum-journal-row' },
            h('button', {
              type: 'button',
              class: 'rum-index-card',
              onClick: () => { wish = entry.wish || ''; openPoem(p, false); },
            },
              h('span', { class: 'rum-index-num' },
                `${t(['قطعهٔ ', '#'])}${num(p.id)} · ${t([p.realmFa, p.realm])}`),
              h('strong', { class: 'rum-index-fa', dir: 'rtl', lang: 'fa' }, entry.firstLine || p.fa[0]),
              entry.wish
                ? h('span', { class: 'rum-journal-wish', dir: 'auto' }, entry.wish)
                : h('span', { class: 'rum-index-en', dir: 'ltr' }, p.en[0]),
            ),
            h('button', {
              type: 'button',
              class: 'rum-del-btn',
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
          : renderCourtyardView();
    shell.replaceChildren(renderTopBar(), body);
  }

  render();

  if (view === 'reading' && currentPoem && !aiReading && LIVE_ORACLE && navigator.onLine !== false) {
    requestLiveRumi(currentPoem);
  }

  return () => {
    left = true;
    abortAi();
    cancelSpin();
    stopTar();
    synth.close();
  };
}

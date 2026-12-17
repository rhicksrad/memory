import { h } from './ui.js';
import {
  KHAYYAM_QUATRAINS,
  KHAYYAM_REALMS,
  KHAYYAM_PORTRAITS,
  detectKhayyamSymbols,
} from './khayyam-deck.js';

const JOURNAL_KEY = 'keep-in-mind-khayyam-journal-v1';
const PORTRAIT_KEY = 'keep-in-mind-khayyam-portrait-v1';
const STEP_DEG = 360 / KHAYYAM_QUATRAINS.length; // 5.625° per star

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

function quatrainById(id) {
  return KHAYYAM_QUATRAINS.find((q) => q.id === id) || KHAYYAM_QUATRAINS[0];
}

function quatrainForAngle(angle) {
  const az = normDeg(360 - angle);
  const idx = Math.floor(((az + STEP_DEG / 2) % 360) / STEP_DEG) % KHAYYAM_QUATRAINS.length;
  return { quatrain: KHAYYAM_QUATRAINS[idx], azimuth: Math.round(az) % 360, sector: idx };
}

function portraitUrl(portrait) {
  const file = String(portrait.src || 'khayyam-01.webp').split('/').pop();
  return new URL(`../assets/art/khayyam/${file}`, import.meta.url).href;
}

function loadJournal() {
  try {
    const raw = JSON.parse(localStorage.getItem(JOURNAL_KEY) || '[]');
    return Array.isArray(raw) ? raw.slice(0, 32) : [];
  } catch {
    return [];
  }
}

function saveJournal(entries) {
  try {
    localStorage.setItem(JOURNAL_KEY, JSON.stringify(entries.slice(0, 32)));
  } catch { /* ignore storage quota */ }
}

function makeBrassSynth() {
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
        const baseFreq = 1460 + Math.min(460, Math.abs(speed) * 24);
        osc.frequency.setValueAtTime(baseFreq, t0);
        osc.frequency.exponentialRampToValueAtTime(520, t0 + 0.022);
        gain.gain.setValueAtTime(0.06, t0);
        gain.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.026);
        osc.connect(gain).connect(ac.destination);
        osc.start(t0);
        osc.stop(t0 + 0.03);
      } catch { /* silent fallback */ }
    },
    chime() {
      try {
        const ac = ensure();
        if (!ac) return;
        const t0 = ac.currentTime;
        const freqs = [587.33, 880.0, 1174.66, 1479.98];
        freqs.forEach((f, idx) => {
          const osc = ac.createOscillator();
          const gain = ac.createGain();
          osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
          osc.frequency.setValueAtTime(f, t0 + idx * 0.045);
          const peak = 0.065 / (idx * 0.65 + 1);
          gain.gain.setValueAtTime(0.0001, t0 + idx * 0.045);
          gain.gain.linearRampToValueAtTime(peak, t0 + idx * 0.045 + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.7 + idx * 0.14);
          osc.connect(gain).connect(ac.destination);
          osc.start(t0 + idx * 0.045);
          osc.stop(t0 + 1.95);
        });
      } catch { /* silent fallback */ }
    },
    close() {
      try { ctx?.close(); } catch { /* ignore */ }
      ctx = null;
    },
  };
}

export function khayyam(ctx) {
  const { root, level, num, t, win, save, rng } = ctx;
  const saved = ctx.state?.id === 'khayyam' ? ctx.state : null;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const synth = makeBrassSynth();

  let view = saved?.quatrainId ? 'reading' : 'astrolabe';
  let wish = saved?.wish || '';
  let currentQuatrain = saved?.quatrainId ? quatrainById(saved.quatrainId) : null;
  let realmFocus = 'all';
  let showTranslit = !!saved?.showTranslit;
  let reflectionLang = ['en', 'fa', 'both'].includes(saved?.reflectionLang) ? saved.reflectionLang : 'both';
  let drawCount = saved?.drawCount || 0;
  let journal = loadJournal();

  // Index view filters
  let indexRealm = 'all';
  let indexQuery = '';

  // Astrolabe wheel state
  const startIdx = Math.floor((rng ? rng() : Math.random()) * KHAYYAM_QUATRAINS.length);
  let astroAngle = currentQuatrain
    ? normDeg(360 - currentQuatrain.degree)
    : normDeg(360 - KHAYYAM_QUATRAINS[startIdx].degree);
  let astroSpinning = false;
  let astroLocked = false;
  let spinRaf = null;
  let settleTimer = null;
  let lastTickSector = -1;
  let left = false;

  // Live bilingual AI state (strictly gated on LIVE_ORACLE)
  let aiReading = saved?.aiReading
    && currentQuatrain
    && saved.aiReading.quatrainId === currentQuatrain.id
    && (saved.aiReading.wish || '') === wish.trim()
    ? saved.aiReading
    : null;
  let aiLoading = false;
  let aiSeq = 0;
  let aiAbort = null;
  let followUpDraft = '';
  let followUpBusy = false;
  let followUpError = false;

  // Real Persian Santur audio (CC BY-SA 4.0 by Prof. Mohammad Reza Azadehfar)
  let santurAudio = null;
  let santurOn = false;

  // Rotating Khayyām portraits
  let portraitIdx = (() => {
    try {
      const prev = Number(localStorage.getItem(PORTRAIT_KEY));
      const next = Number.isInteger(prev) && prev >= 0 ? (prev + 1) % KHAYYAM_PORTRAITS.length : 0;
      localStorage.setItem(PORTRAIT_KEY, String(next));
      return next;
    } catch {
      return 0;
    }
  })();

  function nextPortrait() {
    portraitIdx = (portraitIdx + 1) % KHAYYAM_PORTRAITS.length;
    try { localStorage.setItem(PORTRAIT_KEY, String(portraitIdx)); } catch { /* ignore */ }
  }

  function cancelSpin() {
    if (spinRaf) {
      cancelAnimationFrame(spinRaf);
      spinRaf = null;
    }
    clearTimeout(settleTimer);
    settleTimer = null;
    astroSpinning = false;
  }

  function abortAi() {
    aiSeq += 1;
    try { aiAbort?.abort(); } catch { /* ignore */ }
    aiAbort = null;
    aiLoading = false;
    followUpBusy = false;
  }

  function stopSantur() {
    if (santurAudio) {
      santurAudio.pause();
      santurAudio.currentTime = 0;
    }
    santurOn = false;
  }

  function syncSanturBtn(btn) {
    if (!btn) return;
    btn.setAttribute('aria-pressed', String(santurOn));
    btn.textContent = santurOn
      ? t(['توقف سنتور', 'Pause Santur'])
      : t(['نوای سنتور', 'Play Santur']);
  }

  function toggleSantur(btn) {
    if (!santurAudio) {
      santurAudio = new Audio(new URL('../assets/audio/santur.mp3', import.meta.url).href);
      santurAudio.loop = true;
      santurAudio.volume = 0.5;
    }
    if (santurOn) {
      santurAudio.pause();
      santurOn = false;
    } else {
      santurOn = true;
      santurAudio.play().catch(() => {
        santurOn = false;
        syncSanturBtn(btn);
      });
    }
    syncSanturBtn(btn);
  }

  function persist() {
    save({
      id: 'khayyam',
      level,
      quatrainId: currentQuatrain?.id || null,
      wish,
      showTranslit,
      reflectionLang,
      drawCount,
      aiReading,
    });
  }

  function pickQuatrain(realm = realmFocus, excludeId = currentQuatrain?.id) {
    const pool = realm && realm !== 'all'
      ? KHAYYAM_QUATRAINS.filter((q) => q.realm === realm)
      : KHAYYAM_QUATRAINS;
    const filtered = pool.length > 1 ? pool.filter((q) => q.id !== excludeId) : pool;
    const idx = Math.floor(Math.random() * filtered.length);
    return filtered[idx] || pool[0] || KHAYYAM_QUATRAINS[0];
  }

  async function requestLiveKhayyam(q) {
    if (!LIVE_ORACLE || navigator.onLine === false || !q) return;
    const trimmedWish = wish.trim();
    if (aiReading && aiReading.quatrainId === q.id && (aiReading.wish || '') === trimmedWish) return;

    abortAi();
    const seq = ++aiSeq;
    const controller = new AbortController();
    aiAbort = controller;
    aiLoading = true;
    followUpError = false;
    render();

    const timeout = setTimeout(() => controller.abort(), 38000);
    try {
      const res = await fetch(LIVE_ORACLE + '/api/khayyam', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Oracle-Key': ORACLE_KEY,
        },
        body: JSON.stringify({
          quatrainId: q.id,
          fa: q.fa,
          en: q.en,
          realm: q.realm,
          star: `${q.starEn} · ${q.starFa}`,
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
        quatrainId: q.id,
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
    if (!LIVE_ORACLE || navigator.onLine === false || !currentQuatrain || !aiReading || aiReading.followUpQ || followUpBusy) {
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
      const res = await fetch(LIVE_ORACLE + '/api/khayyam', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Oracle-Key': ORACLE_KEY,
        },
        body: JSON.stringify({
          quatrainId: currentQuatrain.id,
          fa: currentQuatrain.fa,
          en: currentQuatrain.en,
          realm: currentQuatrain.realm,
          star: `${currentQuatrain.starEn} · ${currentQuatrain.starFa}`,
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

  function openQuatrain(q, fromSpin = false) {
    cancelSpin();
    abortAi();
    currentQuatrain = q;
    astroAngle = normDeg(360 - q.degree);
    astroLocked = true;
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
      requestLiveKhayyam(q);
    }
  }

  const shell = h('div', { class: 'khy-shell', 'data-game': 'khayyam' });
  root.replaceChildren(shell);

  function renderTopBar() {
    const obsBtn = h('button', {
      type: 'button',
      class: 'khy-chip' + (view === 'astrolabe' || view === 'reading' ? ' is-active' : ''),
      'aria-pressed': String(view === 'astrolabe' || view === 'reading'),
      onClick: () => {
        cancelSpin();
        view = 'astrolabe';
        render();
      },
    }, t(['اسطرلاب', 'Astrolabe']));

    const indexBtn = h('button', {
      type: 'button',
      class: 'khy-chip' + (view === 'index' ? ' is-active' : ''),
      'aria-pressed': String(view === 'index'),
      onClick: () => {
        cancelSpin();
        view = 'index';
        render();
      },
    }, t(['۶۴ رباعی', '64 Rubāiyāt']));

    const journalBtn = h('button', {
      type: 'button',
      class: 'khy-chip' + (view === 'journal' ? ' is-active' : ''),
      'aria-pressed': String(view === 'journal'),
      onClick: () => {
        cancelSpin();
        view = 'journal';
        render();
      },
    }, t(['دفترچه', 'Journal']) + (journal.length ? ' (' + num(journal.length) + ')' : ''));

    const santurBtn = h('button', {
      type: 'button',
      class: 'khy-chip',
      'aria-pressed': String(santurOn),
      onClick: () => toggleSantur(santurBtn),
    }, santurOn ? t(['توقف سنتور', 'Pause Santur']) : t(['نوای سنتور', 'Play Santur']));

    return h('div', {
      class: 'khy-bar',
      role: 'toolbar',
      'aria-label': t(['بخش‌های رباعیات خیام', 'Omar Khayyam views']),
    }, obsBtn, indexBtn, journalBtn, santurBtn);
  }

  function portraitHero(idx, small = false) {
    const p = KHAYYAM_PORTRAITS[idx % KHAYYAM_PORTRAITS.length];
    const label = t([p.titleFa, p.titleEn]);
    const cycleBtn = h('button', {
      type: 'button',
      class: 'khy-portrait-cycle',
      onClick: () => {
        nextPortrait();
        render();
      },
    }, `✦ ${label} (${num((idx % KHAYYAM_PORTRAITS.length) + 1)}/${num(KHAYYAM_PORTRAITS.length)}) ↻`);

    return h('div', { class: 'khy-hero-art' + (small ? ' khy-hero-sm' : '') },
      h('img', {
        src: portraitUrl(p),
        alt: t(['حکیم عمر خیام نیشابوری — ', 'Omar Khayyam of Nishapur — ']) + label,
      }),
      cycleBtn,
    );
  }

  function renderAstrolabeView() {
    const info = quatrainForAngle(astroAngle);
    const discUrl = new URL('../assets/art/khayyam/astrolabe-disc.webp', import.meta.url).href;

    const degReadout = h('span', { class: 'khy-readout-deg' },
      `${num(info.azimuth)}° · ${t([info.quatrain.realmFa, info.quatrain.realm])}`);
    const starReadout = h('span', { class: 'khy-readout-star' },
      `${t(['رباعی ', '#'])}${num(info.quatrain.id)} · ${t([info.quatrain.starFa, info.quatrain.starEn])}`);
    const verseReadout = h('p', { class: 'khy-whisper', dir: 'rtl', lang: 'fa', 'aria-live': 'polite' },
      info.quatrain.fa[0]);

    const rotor = h('div', {
      class: 'khy-rotor',
      style: { transform: `rotate(${astroAngle.toFixed(2)}deg)` },
    },
      h('img', {
        class: 'khy-disc-img',
        src: discUrl,
        alt: t(['اسطرلاب برنجی نیشابور', 'Brass Persian astrolabe of Nishapur']),
        draggable: 'false',
      }),
    );

    const dialStage = h('div', { class: 'khy-dial-stage' + (astroLocked ? ' is-locked' : '') },
      h('span', { class: 'khy-zenith-needle', 'aria-hidden': 'true' }),
      h('div', { class: 'khy-dial-ring' }, rotor),
    );

    function syncDialDom() {
      rotor.style.transform = `rotate(${astroAngle.toFixed(2)}deg)`;
      const cur = quatrainForAngle(astroAngle);
      if (cur.sector !== lastTickSector) {
        if (lastTickSector !== -1) synth.tick(1);
        lastTickSector = cur.sector;
      }
      degReadout.textContent = `${num(cur.azimuth)}° · ${t([cur.quatrain.realmFa, cur.quatrain.realm])}`;
      starReadout.textContent = `${t(['رباعی ', '#'])}${num(cur.quatrain.id)} · ${t([cur.quatrain.starFa, cur.quatrain.starEn])}`;
      verseReadout.textContent = cur.quatrain.fa[0];
    }

    function launchSpinAndOpen() {
      cancelSpin();
      const target = pickQuatrain(realmFocus, currentQuatrain?.id);
      if (reduceMotion) {
        openQuatrain(target, true);
        return;
      }
      astroLocked = false;
      astroSpinning = true;
      dialStage.classList.remove('is-locked');

      const targetMod = normDeg(360 - target.degree);
      const currentMod = normDeg(astroAngle);
      const delta = normDeg(targetMod - currentMod);
      const fullTurns = (3 + Math.floor(Math.random() * 2)) * 360;
      const startAngle = astroAngle;
      const totalDelta = fullTurns + delta;
      const duration = 1550;
      const tStart = performance.now();

      function step(now) {
        if (left) return;
        const u = Math.min(1, (now - tStart) / duration);
        const ease = 1 - Math.pow(1 - u, 4);
        astroAngle = startAngle + totalDelta * ease;
        syncDialDom();
        if (u < 1) {
          spinRaf = requestAnimationFrame(step);
        } else {
          astroAngle = startAngle + totalDelta;
          astroSpinning = false;
          astroLocked = true;
          dialStage.classList.add('is-locked');
          settleTimer = setTimeout(() => {
            if (!left) openQuatrain(target, true);
          }, 260);
        }
      }
      spinRaf = requestAnimationFrame(step);
    }

    // Tactile pointer drag / flick physics on the brass rotor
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
      astroLocked = false;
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
      astroAngle += d;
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
        const landed = quatrainForAngle(astroAngle).quatrain;
        openQuatrain(landed, true);
        return;
      }
      astroSpinning = true;
      let vel = Math.max(-1.6, Math.min(1.6, velocity));
      let prevTs = performance.now();

      function coast(now) {
        if (left) return;
        const dt = Math.min(40, Math.max(4, now - prevTs));
        prevTs = now;
        astroAngle += vel * dt;
        vel *= Math.pow(0.955, dt / 16);
        syncDialDom();
        if (Math.abs(vel) > 0.018) {
          spinRaf = requestAnimationFrame(coast);
        } else {
          astroSpinning = false;
          astroLocked = true;
          dialStage.classList.add('is-locked');
          const landed = quatrainForAngle(astroAngle).quatrain;
          settleTimer = setTimeout(() => {
            if (!left) openQuatrain(landed, true);
          }, 220);
        }
      }
      spinRaf = requestAnimationFrame(coast);
    }

    rotor.addEventListener('pointerup', endDrag);
    rotor.addEventListener('pointercancel', endDrag);

    const wishId = 'khy-wish-input';
    const wishInput = h('input', {
      id: wishId,
      type: 'text',
      class: 'khy-wish-input',
      dir: 'auto',
      value: wish,
      maxlength: '180',
      placeholder: t(['اندیشه یا پرسشی در دل بنویسید (دلخواه)…', 'Hold a question or thought in mind (optional)…']),
      onInput: () => { wish = wishInput.value; },
    });

    const realmRow = h('div', {
      class: 'khy-realm-row',
      role: 'group',
      'aria-label': t(['انتخاب ساحت آسمان', 'Choose celestial realm']),
    },
      h('button', {
        type: 'button',
        class: 'khy-realm-pill' + (realmFocus === 'all' ? ' is-active' : ''),
        'aria-pressed': String(realmFocus === 'all'),
        onClick: () => { realmFocus = 'all'; render(); },
      }, t(['همه آسمان (۶۴)', 'Open Sky (64)'])),
      ...KHAYYAM_REALMS.map((r) =>
        h('button', {
          type: 'button',
          class: 'khy-realm-pill' + (realmFocus === r.id ? ' is-active' : ''),
          'aria-pressed': String(realmFocus === r.id),
          onClick: () => { realmFocus = r.id; render(); },
        }, t([r.fa, r.en])),
      ),
    );

    const spinBtn = h('button', {
      type: 'button',
      class: 'khy-btn-primary khy-first',
      onClick: launchSpinAndOpen,
    }, t(['چرخاندن اسطرلاب', 'Spin the Astrolabe']));

    const readBtn = h('button', {
      type: 'button',
      class: 'khy-btn-ghost',
      onClick: () => openQuatrain(quatrainForAngle(astroAngle).quatrain, true),
    }, t(['خواندن این اختر', 'Read This Star']));

    return h('div', { class: 'khy-stage' },
      h('p', { class: 'khy-invocation', dir: 'rtl', lang: 'fa' },
        'این قافلهٔ عمر عجب می‌گذرد · دریاب دمی که با طرب می‌گذرد'),
      h('div', { class: 'khy-wish-wrap' },
        h('label', { class: 'sr-only', for: wishId }, t(['اندیشه یا پرسش شما', 'Your thought or question'])),
        wishInput,
      ),
      dialStage,
      h('div', { class: 'khy-readout' },
        degReadout,
        starReadout,
        verseReadout,
      ),
      h('p', { class: 'khy-hint-line', role: 'status' },
        t([
          'صفحهٔ برنجی اسطرلاب را با دست بچرخانید یا دکمهٔ زیر را بزنید.',
          'Drag or flick the brass astrolabe wheel, or tap Spin the Astrolabe.',
        ])),
      h('div', { class: 'khy-actions' }, spinBtn, readBtn),
      h('details', { class: 'room-more khy-more', ...(realmFocus !== 'all' ? { open: '' } : {}) },
        h('summary', {}, t(['ساحت‌های آسمان', 'Choose a theme'])),
        realmRow,
      ),
      portraitHero(portraitIdx, false),
      h('p', { class: 'khy-credit' },
        t([
          'نوای سنتور: استاد محمدرضا آزاده فر (CC BY-SA 4.0)',
          'Santur music: Prof. Mohammad Reza Azadehfar (CC BY-SA 4.0)',
        ])),
    );
  }

  function renderSymbolsGuide(q) {
    const hits = detectKhayyamSymbols(q);
    if (!hits.length) return null;

    return h('details', { class: 'khy-symbols' },
      h('summary', { class: 'khy-symbols-summary' },
        h('span', { class: 'khy-symbols-title' },
          h('span', { class: 'khy-symbols-main' }, t(['نمادهای کهن این رباعی', 'Classical Khayyām Symbols'])),
          h('span', {
            class: 'khy-symbols-sub',
            lang: isRtlMode() ? 'en' : 'fa',
            dir: isRtlMode() ? 'ltr' : 'rtl',
          }, isRtlMode() ? 'Classical Khayyām Symbols' : 'نمادهای کهن این رباعی'),
        ),
        h('em', { class: 'khy-symbols-count' }, num(hits.length)),
      ),
      h('div', { class: 'khy-symbol-grid' },
        ...hits.map((s) =>
          h('section', { class: 'khy-symbol-card' },
            h('header', { class: 'khy-symbol-head' },
              h('b', { lang: 'fa', dir: 'rtl' }, s.word),
              h('span', { class: 'khy-symbol-say', dir: 'ltr' }, s.say),
              h('span', { class: 'khy-symbol-lit' },
                h('span', { dir: 'ltr' }, s.litEn),
                h('span', { class: 'khy-bi-dot', 'aria-hidden': 'true' }, '·'),
                h('span', { lang: 'fa', dir: 'rtl' }, s.litFa),
              ),
            ),
            h('div', { class: 'khy-symbol-layers' },
              h('div', { class: 'khy-symbol-layer' },
                h('span', { class: 'khy-symbol-tag' },
                  h('span', { dir: 'ltr' }, 'Earthly'),
                  h('span', { class: 'khy-bi-dot', 'aria-hidden': 'true' }, '·'),
                  h('span', { lang: 'fa', dir: 'rtl' }, 'زمینی'),
                ),
                h('p', { lang: 'en', dir: 'ltr' }, s.earthEn),
                h('p', { lang: 'fa', dir: 'rtl' }, s.earthFa),
              ),
              h('div', { class: 'khy-symbol-layer khy-symbol-phil' },
                h('span', { class: 'khy-symbol-tag' },
                  h('span', { dir: 'ltr' }, 'Philosophy'),
                  h('span', { class: 'khy-bi-dot', 'aria-hidden': 'true' }, '·'),
                  h('span', { lang: 'fa', dir: 'rtl' }, 'حکمت'),
                ),
                h('p', { lang: 'en', dir: 'ltr' }, s.philEn),
                h('p', { lang: 'fa', dir: 'rtl' }, s.philFa),
              ),
            ),
          ),
        ),
      ),
    );
  }

  function renderReflectionSection(q) {
    const hasLive = !!(aiReading && aiReading.quatrainId === q.id && (aiReading.readingFa || aiReading.readingEn));
    const showEn = reflectionLang === 'en' || reflectionLang === 'both';
    const showFa = reflectionLang === 'fa' || reflectionLang === 'both';

    const langToggle = h('div', {
      class: 'khy-lang-seg',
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
          class: 'khy-lang-btn' + (reflectionLang === code ? ' is-active' : ''),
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
      h('div', { class: 'khy-ref-head' },
        h('h3', { class: 'khy-subhead' },
          hasLive
            ? t(['تأمل زندهٔ خیام', 'Live Reflection from Khayyām'])
            : t(['اندیشه و تأمل رباعی', 'Reflection & Commentary'])),
        aiLoading
          ? h('span', { class: 'khy-ai-pill', role: 'status' }, t(['در حال رصد ستارگان…', 'Consulting the stars…']))
          : hasLive
            ? h('span', { class: 'khy-ai-pill is-live' }, t(['✦ زنده', '✦ Live']))
            : null,
      ),
      langToggle,
    ];

    if (hasLive) {
      if (showEn && aiReading.paragraphsEn?.length) {
        nodes.push(
          h('div', { class: 'khy-ref-block', lang: 'en', dir: 'ltr' },
            aiReading.omenEn ? h('p', { class: 'khy-ai-omen' }, aiReading.omenEn) : null,
            ...aiReading.paragraphsEn.map((p, idx) =>
              idx === aiReading.paragraphsEn.length - 1 && aiReading.paragraphsEn.length > 1
                ? h('div', { class: 'khy-step-box' },
                  h('strong', {}, 'Tonight under the sky:'),
                  h('p', {}, p))
                : h('p', { class: 'khy-ref-para' }, p),
            ),
          ),
        );
      }
      if (showFa && aiReading.paragraphsFa?.length) {
        nodes.push(
          h('div', { class: 'khy-ref-block', lang: 'fa', dir: 'rtl' },
            aiReading.omenFa ? h('p', { class: 'khy-ai-omen' }, aiReading.omenFa) : null,
            ...aiReading.paragraphsFa.map((p, idx) =>
              idx === aiReading.paragraphsFa.length - 1 && aiReading.paragraphsFa.length > 1
                ? h('div', { class: 'khy-step-box' },
                  h('strong', {}, 'امشب زیر آسمان:'),
                  h('p', {}, p))
                : h('p', { class: 'khy-ref-para' }, p),
            ),
          ),
        );
      }

      if (LIVE_ORACLE) {
        if (aiReading.followUpQ && (aiReading.replyFa || aiReading.replyEn)) {
          nodes.push(
            h('div', { class: 'khy-followup-answer' },
              h('p', { class: 'khy-followup-q', dir: 'auto' },
                h('strong', {}, t(['پرسش شما: ', 'Your question: '])), aiReading.followUpQ),
              showEn && aiReading.replyEn
                ? h('p', { class: 'khy-ref-para', lang: 'en', dir: 'ltr' }, aiReading.replyEn)
                : null,
              showFa && aiReading.replyFa
                ? h('p', { class: 'khy-ref-para', lang: 'fa', dir: 'rtl' }, aiReading.replyFa)
                : null,
            ),
          );
        } else if (navigator.onLine !== false) {
          const fqId = 'khy-followup-input';
          const fqInput = h('textarea', {
            id: fqId,
            class: 'khy-followup-input',
            rows: '2',
            maxlength: '400',
            dir: 'auto',
            readonly: followUpBusy,
            placeholder: t(['یک پرسش کوتاه دربارهٔ این رباعی بپرسید…', 'Ask one brief follow-up question about this quatrain…']),
            onInput: () => { followUpDraft = fqInput.value; },
          });
          fqInput.value = followUpDraft;

          nodes.push(
            h('form', { class: 'khy-followup-form', onSubmit: askFollowUp },
              h('label', { class: 'khy-followup-label', for: fqId },
                t(['یک پرسش تکمیلی از خیام', 'Ask Khayyām one follow-up question'])),
              fqInput,
              followUpError
                ? h('p', { class: 'khy-followup-err', role: 'status' },
                  t(['پاسخ آماده نشد — دوباره تلاش کنید.', 'Could not reach the observatory just now — please try again.']))
                : null,
              h('div', { class: 'khy-followup-actions' },
                h('button', {
                  type: 'submit',
                  class: 'khy-btn-ghost',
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
      if (showEn && q.noteEn) {
        nodes.push(h('p', { class: 'khy-ref-para', lang: 'en', dir: 'ltr' }, q.noteEn));
      }
      if (showFa && q.noteFa) {
        nodes.push(h('p', { class: 'khy-ref-para khy-ref-fa', lang: 'fa', dir: 'rtl' }, q.noteFa));
      }
      if (Array.isArray(q.prompts) && q.prompts.length) {
        nodes.push(
          h('div', { class: 'khy-prompts' },
            h('strong', { class: 'khy-prompts-head' }, t(['پرسش‌هایی برای درنگ:', 'Questions to sit with:'])),
            ...q.prompts.map((pr) =>
              h('div', { class: 'khy-prompt-item' },
                showEn ? h('p', { lang: 'en', dir: 'ltr' }, '• ' + pr.en) : null,
                showFa ? h('p', { lang: 'fa', dir: 'rtl' }, '• ' + pr.fa) : null,
              ),
            ),
          ),
        );
      }
    }

    return h('section', { class: 'khy-reflection' }, ...nodes);
  }

  function renderReadingView() {
    const q = currentQuatrain || KHAYYAM_QUATRAINS[0];
    const inJournal = journal.some((j) => j.id === q.id && (j.wish || '') === wish.trim());

    const poemCard = h('div', { class: 'khy-rubai-card' },
      h('div', { class: 'khy-fa-lines', dir: 'rtl', lang: 'fa' },
        ...q.fa.map((line) => h('p', { class: 'khy-fa-line' }, line)),
      ),
      showTranslit && Array.isArray(q.translit)
        ? h('div', { class: 'khy-say-lines', dir: 'ltr' },
          ...q.translit.map((line) => h('p', { class: 'khy-say-line' }, line)),
        )
        : null,
      h('div', { class: 'khy-en-lines', dir: 'ltr', lang: 'en' },
        ...q.en.map((line) => h('p', { class: 'khy-en-line' }, line)),
      ),
    );

    const translitBtn = h('button', {
      type: 'button',
      class: 'khy-btn-ghost',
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
      class: 'khy-btn-ghost',
      disabled: inJournal,
      onClick: () => {
        journal = [
          {
            id: q.id,
            firstLine: q.fa[0],
            realm: q.realm,
            realmFa: q.realmFa,
            starEn: q.starEn,
            starFa: q.starFa,
            wish: wish.trim(),
            at: Date.now(),
          },
          ...journal,
        ].slice(0, 32);
        saveJournal(journal);
        render();
      },
    }, inJournal ? t(['در دفترچه ذخیره شد ✓', 'Saved in Journal ✓']) : t(['ذخیره در دفترچه', 'Save to Journal']));

    const againBtn = h('button', {
      type: 'button',
      class: 'khy-btn-primary khy-first',
      onClick: () => {
        abortAi();
        nextPortrait();
        view = 'astrolabe';
        render();
      },
    }, t(['چرخش تازهٔ اسطرلاب', 'Draw Again']));

    const finishBtn = h('button', {
      type: 'button',
      class: 'khy-btn-ghost',
      onClick: () => win({ score: Math.max(1, drawCount) }),
    }, t(['پایان و ثبت یادگاری', 'Finish & Collect Keepsake']));

    return h('article', { class: 'khy-page' },
      portraitHero((portraitIdx + 1) % KHAYYAM_PORTRAITS.length, true),
      h('header', { class: 'khy-page-head' },
        h('div', { class: 'khy-badges' },
          h('span', { class: 'khy-badge' }, t(['رباعی ', 'Rubā‘i #']) + num(q.id)),
          h('span', { class: 'khy-badge khy-badge-realm' }, t([q.realmFa, q.realm])),
        ),
        h('p', { class: 'khy-star-line' },
          `✦ ${t([q.starFa, q.starEn])} · ${num(Math.round(q.degree))}°`),
      ),
      wish.trim()
        ? h('p', { class: 'khy-wish-echo', dir: 'auto' },
          h('strong', {}, t(['اندیشهٔ شما: ', 'Your thought: '])), wish.trim())
        : null,
      poemCard,
      renderReflectionSection(q),
      renderSymbolsGuide(q),
      h('div', { class: 'khy-tools-row' }, translitBtn, saveJournalBtn),
      h('div', { class: 'khy-actions' }, againBtn, finishBtn),
      h('p', { class: 'khy-credit' },
        t([
          'نوای سنتور: استاد محمدرضا آزاده فر (CC BY-SA 4.0)',
          'Santur music: Prof. Mohammad Reza Azadehfar (CC BY-SA 4.0)',
        ])),
    );
  }

  function renderIndexView() {
    const searchInput = h('input', {
      type: 'search',
      class: 'khy-wish-input',
      dir: 'auto',
      value: indexQuery,
      'aria-label': t(['جست‌وجو در ۶۴ رباعی خیام', 'Search 64 Rubaiyat of Omar Khayyam']),
      placeholder: t(['جست‌وجو بر اساس واژه، ستاره یا شمارهٔ رباعی…', 'Search by word, star, or quatrain number…']),
      onInput: () => {
        indexQuery = searchInput.value;
        const grid = shell.querySelector('.khy-index-grid');
        if (grid) grid.replaceChildren(...buildIndexItems());
      },
    });

    const realmFilters = h('div', {
      class: 'khy-realm-row',
      role: 'group',
      'aria-label': t(['فیلتر بر اساس ساحت', 'Filter by realm']),
    },
      h('button', {
        type: 'button',
        class: 'khy-realm-pill' + (indexRealm === 'all' ? ' is-active' : ''),
        'aria-pressed': String(indexRealm === 'all'),
        onClick: () => { indexRealm = 'all'; render(); },
      }, t(['همه (۶۴)', 'All (64)'])),
      ...KHAYYAM_REALMS.map((r) =>
        h('button', {
          type: 'button',
          class: 'khy-realm-pill' + (indexRealm === r.id ? ' is-active' : ''),
          'aria-pressed': String(indexRealm === r.id),
          onClick: () => { indexRealm = r.id; render(); },
        }, t([r.fa, r.en])),
      ),
    );

    function buildIndexItems() {
      const term = indexQuery.trim().toLowerCase();
      const filtered = KHAYYAM_QUATRAINS.filter((q) => {
        if (indexRealm !== 'all' && q.realm !== indexRealm) return false;
        if (!term) return true;
        return String(q.id).includes(term)
          || q.realm.toLowerCase().includes(term)
          || q.realmFa.includes(term)
          || q.starEn.toLowerCase().includes(term)
          || q.starFa.includes(term)
          || q.fa.some((l) => l.includes(term))
          || q.en.some((l) => l.toLowerCase().includes(term))
          || (q.translit && q.translit.some((l) => l.toLowerCase().includes(term)));
      });
      if (!filtered.length) {
        return [h('p', { class: 'khy-empty' }, t(['رباعی‌ای با این عبارت پیدا نشد.', 'No matching quatrain found.']))];
      }
      return filtered.map((q) =>
        h('button', {
          type: 'button',
          class: 'khy-index-card',
          onClick: () => openQuatrain(q, false),
        },
          h('span', { class: 'khy-index-num' },
            `${t(['رباعی ', '#'])}${num(q.id)} · ${t([q.realmFa, q.realm])}`),
          h('strong', { class: 'khy-index-fa', dir: 'rtl', lang: 'fa' }, q.fa[0]),
          h('span', { class: 'khy-index-en', dir: 'ltr', lang: 'en' }, q.en[0]),
        ),
      );
    }

    return h('div', { class: 'khy-panel' },
      realmFilters,
      searchInput,
      h('div', { class: 'khy-index-grid' }, ...buildIndexItems()),
    );
  }

  function renderJournalView() {
    if (!journal.length) {
      return h('div', { class: 'khy-panel' },
        h('p', { class: 'khy-empty' },
          t([
            'هنوز رباعی‌ای ذخیره نکرده‌اید. پس از چرخاندن اسطرلاب می‌توانید هر خوانش را اینجا نگه دارید.',
            'No saved readings yet. After spinning the astrolabe, tap Save to Journal to keep a quatrain here.',
          ])),
        h('div', { class: 'khy-actions' },
          h('button', {
            type: 'button',
            class: 'khy-btn-primary khy-first',
            onClick: () => { view = 'astrolabe'; render(); },
          }, t(['بازگشت به اسطرلاب', 'Return to Astrolabe']))),
      );
    }

    return h('div', { class: 'khy-panel' },
      h('div', { class: 'khy-index-grid' },
        ...journal.map((entry, idx) => {
          const q = quatrainById(entry.id);
          return h('div', { class: 'khy-journal-row' },
            h('button', {
              type: 'button',
              class: 'khy-index-card',
              onClick: () => { wish = entry.wish || ''; openQuatrain(q, false); },
            },
              h('span', { class: 'khy-index-num' },
                `${t(['رباعی ', '#'])}${num(q.id)} · ${t([q.realmFa, q.realm])}`),
              h('strong', { class: 'khy-index-fa', dir: 'rtl', lang: 'fa' }, entry.firstLine || q.fa[0]),
              entry.wish
                ? h('span', { class: 'khy-journal-wish', dir: 'auto' }, entry.wish)
                : h('span', { class: 'khy-index-en', dir: 'ltr' }, q.en[0]),
            ),
            h('button', {
              type: 'button',
              class: 'khy-del-btn',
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
          : renderAstrolabeView();
    shell.replaceChildren(renderTopBar(), body);
  }

  render();

  if (view === 'reading' && currentQuatrain && !aiReading && LIVE_ORACLE && navigator.onLine !== false) {
    requestLiveKhayyam(currentQuatrain);
  }

  return () => {
    left = true;
    abortAi();
    cancelSpin();
    stopSantur();
    synth.close();
  };
}

// Shared helpers for the Combined 6-Sanctuary Hub views (Khayyām, Rūmī, Avalon, Tarot, I Ching).

export function esc(s) {
  return String(s ?? "").replace(
    /[&<>"']/g,
    (x) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        x
      ],
  );
}

export function shuffle(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function getLang(defaultLang = "en") {
  try {
    const v = localStorage.getItem("oracle-hub-lang-v1");
    if (v === "en" || v === "fa" || v === "both") return v;
  } catch {}
  return defaultLang;
}

export function setLang(lang) {
  try {
    localStorage.setItem("oracle-hub-lang-v1", lang);
  } catch {}
}

export function createAmbientAudio(src) {
  const audio = new Audio();
  audio.src = src;
  audio.loop = true;
  audio.preload = "none";
  audio.volume = 0.42;
  let playing = false;

  return {
    isPlaying: () => playing,
    async toggle() {
      if (playing) {
        audio.pause();
        playing = false;
        return false;
      }
      try {
        await audio.play();
        playing = true;
        return true;
      } catch {
        playing = false;
        return false;
      }
    },
    stop() {
      playing = false;
      try {
        audio.pause();
        audio.currentTime = 0;
        audio.removeAttribute("src");
        audio.load();
      } catch {}
    },
  };
}

export function getMoonPhase(date = new Date()) {
  const synodic = 29.530588853;
  const knownNew = Date.UTC(2000, 0, 6, 18, 14, 0);
  const days = (date.getTime() - knownNew) / 86400000;
  const phase = (((days % synodic) + synodic) % synodic) / synodic;
  const illumination = Math.round(
    ((1 - Math.cos(phase * 2 * Math.PI)) / 2) * 100,
  );
  const idx = Math.floor(phase * 8 + 0.5) % 8;
  const names = [
    { en: "New Moon", fa: "ماه نو", glyph: "🌑" },
    { en: "Waxing Crescent", fa: "هلال فزاینده", glyph: "🌒" },
    { en: "First Quarter", fa: "تربیع اول", glyph: "🌓" },
    { en: "Waxing Gibbous", fa: "محدب فزاینده", glyph: "🌔" },
    { en: "Full Moon", fa: "ماه کامل (بدر)", glyph: "🌕" },
    { en: "Waning Gibbous", fa: "محدب کاهنده", glyph: "🌖" },
    { en: "Last Quarter", fa: "تربیع آخر", glyph: "🌗" },
    { en: "Waning Crescent", fa: "هلال کاهنده", glyph: "🌘" },
  ];
  return { ...names[idx], illumination, idx };
}

export async function requestOracle(requestFn, path, payload, signal) {
  const res = await requestFn(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal,
  });
  if (!res || !res.ok) {
    throw new Error(`HTTP ${res?.status ?? 0}`);
  }
  return res.json();
}

export function splitParas(text) {
  return String(text || "")
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
}

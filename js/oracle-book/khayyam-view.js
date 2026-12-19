import { KHAYYAM_QUATRAINS, KHAYYAM_PORTRAITS, KHAYYAM_REALMS, detectKhayyamSymbols } from "../khayyam-deck.js";
import { mountVerseRoom } from "./verse-room.js";

// Where the astrolabe is in each painting: [left, top, width, height] in %.
const TOUCH = {
  observatory: [42, 15, 16, 28],
  potter: [44, 43, 16, 28],
  garden: [50, 55, 10, 30],
  mathematician: [3, 42, 13, 36],
};
const CUE = {
  observatory: ["Touch the astrolabe in his hand", "اسطرلاب را در دستش لمس کن"],
  potter: ["Touch the jug in his hands", "کوزه را در دستانش لمس کن"],
  garden: ["Touch the ewer beside him", "تنگ کنار او را لمس کن"],
  mathematician: ["Touch the brass sphere", "کرهٔ برنجی را لمس کن"],
};
// Paintings with an outpainted 2.4:1 version (NAME-wide.webp beside them).
const WIDE = new Set(["observatory", "potter", "garden", "mathematician"]);

const PORTRAITS = KHAYYAM_PORTRAITS.map((p) => {
  const src = p.src.replace(/^\/khayyam\//, "assets/art/khayyam/");
  return {
    ...p,
    src,
    wide: WIDE.has(p.id) ? src.replace(/\.webp$/, "-wide.webp") : "",
    touch: TOUCH[p.id] || [40, 40, 20, 20],
    touchEn: CUE[p.id][0],
    touchFa: CUE[p.id][1],
  };
});

export function mountKhayyam(container, ctx = {}) {
  return mountVerseRoom(container, ctx, {
    id: "khayyam",
    cmd: "data-kh",
    api: "/api/khayyam",
    idKey: "quatrainId",
    poems: KHAYYAM_QUATRAINS,
    realms: KHAYYAM_REALMS,
    portraits: PORTRAITS,
    symbols: detectKhayyamSymbols,
    disc: "assets/art/khayyam/astrolabe-disc.webp",
    music: "assets/audio/santur.mp3",
    musicName: { en: "Santur music", fa: "نوای سنتور" },
    title: { en: "An evening with Khayyām", fa: "شبی با خیام" },
    name: { en: "Khayyām", fa: "خیام" },
    book: { en: "The Rubāiyāt of Khayyām", fa: "رباعیات خیام" },
    unit: { en: "Quatrain", fa: "رباعی" },
    indexName: { en: "The 64 quatrains", fa: "۶۴ رباعی" },
    turning: { en: "The astrolabe turns to a star…", fa: "اسطرلاب به سوی ستاره‌ای می‌چرخد…" },
    ask: { en: "Ask Khayyām one question", fa: "یک پرسش از خیام" },
    askHint: { en: "Which line was meant for tonight?", fa: "کدام مصراع برای امشب بود؟" },
    askSend: { en: "Ask Khayyām once", fa: "از خیام بپرس" },
    lastWord: {
      en: "The terrace lamp dims; sit with this quatrain tonight and trust what feels plainest.",
      fa: "چراغِ ایوان کم‌سو می‌شود؛ امشب با همین رباعی بمان و به روشن‌ترین حسِ دلت اعتماد کن.",
    },
    source: () => ({ en: "Rubāʿī", fa: "رباعی" }),
    mark: (q, fa) => (fa ? `★ ${q.starFa}` : `★ ${q.starEn} · ${q.degree.toFixed(1)}°`),
    omen: (q) => ({ en: `${q.realm} · ${q.starEn}`, fa: `${q.realmFa} · ${q.starFa}` }),
    fallback: (q) => ({
      live: false,
      omenEn: `${q.realm} · ${q.starEn}`,
      omenFa: `${q.realmFa} · ${q.starFa}`,
      readingEn: `${q.noteEn}\n\n${q.prompts?.[0]?.en || ""}`,
      readingFa: `${q.noteFa}\n\n${q.prompts?.[0]?.fa || ""}`,
    }),
  });
}

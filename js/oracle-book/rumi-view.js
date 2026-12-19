import { RUMI_POEMS, RUMI_PORTRAITS, RUMI_REALMS, detectRumiSymbols } from "../rumi-deck.js";
import { mountVerseRoom } from "./verse-room.js";

// What Mowlānā holds in each painting: [left, top, width, height] in %.
const TOUCH = {
  masnavi: [43, 59, 16, 21],
  "dawn-ney": [44, 44, 13, 38],
  "cypress-moon": [42, 45, 17, 21],
};
// Paintings with an outpainted 2.4:1 version (NAME-wide.webp beside them).
const WIDE = new Set(["masnavi", "dawn-ney", "cypress-moon"]);

const PORTRAITS = RUMI_PORTRAITS.map((p) => {
  const src = p.src.replace(/^\/rumi\//, "assets/art/rumi/");
  const ney = p.id === "dawn-ney";
  return {
    ...p,
    src,
    wide: WIDE.has(p.id) ? src.replace(/\.webp$/, "-wide.webp") : "",
    touch: TOUCH[p.id] || [40, 40, 20, 20],
    touchEn: ney ? "Touch the ney in his hands" : "Touch the Masnavi in his hands",
    touchFa: ney ? "نی را در دستانش لمس کن" : "مثنوی را در دستانش لمس کن",
    cueEn: ney ? "Touch the ney in his hands" : "Touch the book in his hands",
    cueFa: ney ? "نی را در دستانش لمس کن" : "کتاب را در دستانش لمس کن",
  };
});

export function mountRumi(container, ctx = {}) {
  return mountVerseRoom(container, ctx, {
    id: "rumi",
    cmd: "data-rm",
    api: "/api/rumi",
    idKey: "poemId",
    poems: RUMI_POEMS,
    realms: RUMI_REALMS,
    portraits: PORTRAITS,
    symbols: detectRumiSymbols,
    disc: "assets/art/rumi/medallion.webp",
    music: "assets/audio/rumi-tar.mp3",
    musicName: { en: "Tar music", fa: "نوای تار" },
    title: { en: "An evening with Rūmī", fa: "شبی با مولانا" },
    name: { en: "Rūmī", fa: "مولانا" },
    book: { en: "Rūmī · Masnavi & Divan-e Shams", fa: "مولانا · مثنوی و دیوان شمس" },
    unit: { en: "Passage", fa: "پاره" },
    indexName: { en: "The 64 passages", fa: "۶۴ پاره" },
    turning: { en: "The sixteen rays of the shamsa turn…", fa: "شانزده پرتو شمسه می‌چرخد…" },
    ask: { en: "Ask Mowlānā one question", fa: "یک پرسش از مولانا" },
    askHint: { en: "What is the reed asking of me?", fa: "نی از من چه می‌خواهد؟" },
    askSend: { en: "Ask Mowlānā once", fa: "از مولانا بپرس" },
    lastWord: {
      en: "Khāmush — let the courtyard fountain answer softly where words pause.",
      fa: "خاموش — بگذار آبِ حوضِ قونیه آنجا که سخن درنگ می‌کند، آرام پاسخ دهد.",
    },
    source: (p) => ({ en: p.sourceEn, fa: p.sourceFa }),
    mark: (p, fa) => (fa ? `پرتو ${p.ray.toLocaleString("fa-IR")}` : `Ray ${p.ray} of 16`),
    omen: (p) => ({ en: `${p.realm} · Ray ${p.ray}`, fa: `${p.realmFa} · پرتو ${p.ray}` }),
    fallback: (p) => ({
      live: false,
      omenEn: `${p.realm} · Ray ${p.ray}`,
      omenFa: `${p.realmFa} · پرتو ${p.ray}`,
      readingEn: `${p.noteEn}\n\n${p.prompts?.[0]?.en || ""}`,
      readingFa: `${p.noteFa}\n\n${p.prompts?.[0]?.fa || ""}`,
    }),
  });
}

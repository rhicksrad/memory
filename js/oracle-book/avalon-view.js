import { AVALON_DECK } from "../avalon-deck.js";
import { mountCardRoom } from "./card-room.js";

const THEME = "moon";
// Faces with an outpainted 2.4:1 version (NAME-wide.webp beside them).
const WIDE = new Set(["arthur", "merlin", "morgan", "taliesin", "viviane"]);

const AVALON_COUNCIL = [
  {
    id: "keeper",
    touch: [40, 64, 34, 18],
    focus: [650, 175],
    img: "assets/art/avalon/keeper.webp",
    moonAt: [26, 18, 26],
    candle: [82.5, 73],
    poses: "assets/art/avalon/poses/keeper",
    nameEn: "The Keeper of the Causeway",
    nameFa: "نگهبان گذرگاه آوالون",
    roleEn: "Lantern-bearer at the emerald cloth.",
    roleFa: "فانوس‌دار کنار مخمل سبز آوالون.",
  },
  {
    id: "merlin",
    touch: [44, 64, 30, 18],
    focus: [650, 130],
    img: "assets/art/avalon/faces/merlin.webp",
    moonAt: [37, 15, 22],
    candle: [5, 39],
    poses: "assets/art/avalon/poses/merlin",
    nameEn: "Merlin of the Oak",
    nameFa: "مرلینِ بلوط و ستارگان",
    roleEn: "Druid, counsel & stargazer of the ancient abbey.",
    roleFa: "ستاره‌شناس و پیرِ اندیشه‌ورز صومعه.",
  },
  {
    id: "viviane",
    touch: [50, 62, 26, 18],
    focus: [320, 115],
    img: "assets/art/avalon/faces/viviane.webp",
    moonAt: [88, 14, 22],
    candle: [57.5, 49],
    poses: "assets/art/avalon/poses/viviane",
    nameEn: "Viviane, Lady of the Lake",
    nameFa: "ویویان، بانوی دریاچه",
    roleEn: "Guardian of the mist & still mirror-waters.",
    roleFa: "نگهبان مه و آب‌های آرام آینه‌گون.",
  },
  {
    id: "morgan",
    touch: [32, 64, 32, 18],
    focus: [340, 140],
    img: "assets/art/avalon/faces/morgan.webp",
    moonAt: [67, 30, 22],
    candle: [86.7, 60],
    poses: "assets/art/avalon/poses/morgan",
    nameEn: "Morgan, Sister of Healing",
    nameFa: "مورگان، بانوی درمان",
    roleEn: "Herbalist of hawthorn & twilight orchards.",
    roleFa: "درمانگرِ باغ‌های سیب و گیاهان کوهی.",
  },
  {
    id: "taliesin",
    touch: [42, 60, 32, 18],
    focus: [320, 140],
    img: "assets/art/avalon/faces/taliesin.webp",
    poses: "assets/art/avalon/poses/taliesin",
    moonAt: [66, 24, 18],
    candle: [78, 41],
    nameEn: "Taliesin the Bard",
    nameFa: "تالیسین، چنگ‌نواز",
    roleEn: "Singer of the bog-oak harp & silver memory.",
    roleFa: "سرایندهٔ چنگ بلوط و یادهای کهن.",
  },
  {
    id: "arthur",
    touch: [34, 64, 32, 18],
    focus: [550, 105],
    img: "assets/art/avalon/faces/arthur.webp",
    poses: "assets/art/avalon/poses/arthur",
    moonAt: [82.5, 16, 24],
    candle: [71, 36],
    nameEn: "Arthur in Twilight Rest",
    nameFa: "آرتور در آرامش گرگ‌ومیش",
    roleEn: "Weathered king at peace beneath the Tor.",
    roleFa: "پادشاه خسته در آرامش تپهٔ آوالون.",
  },
];

const SPREADS = [
  {
    id: "single",
    count: 1,
    name: "Single Omen",
    nameFa: "تک‌کارت روز",
    desc: "One sharp image for today",
    descFa: "یک نشانهٔ روشن برای امروز",
    positions: [{ en: "I · The Omen", fa: "۱ · نشانه" }],
  },
  {
    id: "two",
    count: 2,
    name: "The Two Shores",
    nameFa: "دو ساحل",
    desc: "Weighing two paths side by side",
    descFa: "سنجیدن دو راه در کنار هم",
    positions: [
      { en: "I · Shore of Stone", fa: "۱ · ساحل سنگ" },
      { en: "II · Shore of Water", fa: "۲ · ساحل آب" },
    ],
  },
  {
    id: "causeway",
    count: 3,
    name: "The Causeway",
    nameFa: "گذرگاه آوالون",
    desc: "Well · Crossing · Tor",
    descFa: "چشمه · گذرگاه · تپه",
    positions: [
      { en: "I · The Well", fa: "۱ · چشمه" },
      { en: "II · The Crossing", fa: "۲ · گذرگاه" },
      { en: "III · The Tor", fa: "۳ · تپهٔ آوالون" },
    ],
  },
  {
    id: "moon",
    count: 4,
    name: "Four Winds",
    nameFa: "چهار سوی ماه",
    desc: "Water · Iron · Earth · Mist",
    descFa: "آب · آهن · خاک · مه",
    positions: [
      { en: "I · North · Stillness", fa: "۱ · شمال · آرامش" },
      { en: "II · East · Dawn", fa: "۲ · شرق · سپیده" },
      { en: "III · South · Flame", fa: "۳ · جنوب · شعله" },
      { en: "IV · West · Tide", fa: "۴ · غرب · جزر و مد" },
    ],
  },
  {
    id: "star",
    count: 5,
    name: "Celtic Star",
    nameFa: "ستارهٔ سلتیک",
    desc: "Cruciform 5-card sanctuary",
    descFa: "چیدمان پنج‌کارت صلیبی",
    positions: [
      { en: "I · The Hearth (Center)", fa: "۱ · اجاق (مرکز)" },
      { en: "II · The Mist (Crossing)", fa: "۲ · مه (چالش)" },
      { en: "III · The Roots (Below)", fa: "۳ · ریشه‌ها" },
      { en: "IV · The Crown (Above)", fa: "۴ · تاج (آرمان)" },
      { en: "V · The Horizon (Next)", fa: "۵ · افق پیش رو" },
    ],
  },
  {
    id: "horseshoe",
    count: 7,
    name: "Avalon Horseshoe",
    nameFa: "نعل آوالون",
    desc: "Seven-step arc of counsel",
    descFa: "هفت گام از گذشته تا فرجام",
    positions: [
      { en: "I · Roots", fa: "۱ · ریشه" },
      { en: "II · Present", fa: "۲ · اکنون" },
      { en: "III · Hidden Mist", fa: "۳ · راز پنهان" },
      { en: "IV · Obstacle", fa: "۴ · آزمون" },
      { en: "V · Allies", fa: "۵ · یاران" },
      { en: "VI · Counsel", fa: "۶ · پند" },
      { en: "VII · Shore Ahead", fa: "۷ · ساحل پیش رو" },
    ],
  },
  {
    id: "celtic-cross",
    count: 10,
    name: "Celtic Cross",
    nameFa: "صلیب سلتیک",
    desc: "Full 10-card Glastonbury spread",
    descFa: "چیدمان کامل ده‌کارت",
    positions: [
      { en: "I · Heart", fa: "۱ · قلب ماجرا" },
      { en: "II · Crossing", fa: "۲ · آنچه می‌گذرد" },
      { en: "III · Foundation", fa: "۳ · بنیاد" },
      { en: "IV · Passing", fa: "۴ · گذشته" },
      { en: "V · Crown", fa: "۵ · چشم‌انداز" },
      { en: "VI · Approaching", fa: "۶ · نزدیک‌ترین گام" },
      { en: "VII · Your Stance", fa: "۷ · جایگاه شما" },
      { en: "VIII · Hall Around You", fa: "۸ · پیرامون" },
      { en: "IX · Hopes & Fears", fa: "۹ · امید و بیم" },
      { en: "X · The Tor", fa: "۱۰ · فرجام" },
    ],
  },
];

const REALMS = [
  { id: "all", en: "All 78", fa: "همه ۷۸ کارت" },
  { id: "Great Mysteries", en: "Great Mysteries", fa: "رازهای کهن" },
  { id: "Waters", en: "Waters", fa: "آب‌های آوالون" },
  { id: "Iron", en: "Iron", fa: "تیغ و آهن" },
  { id: "Wildwood", en: "Wildwood", fa: "جنگل کهن" },
  { id: "Hearth & Stone", en: "Hearth & Stone", fa: "سنگ و اجاق" },
];

const withWide = (r) => {
  const stem = r.img.replace(/^.*\/|\.webp$/g, "");
  return { ...r, wide: WIDE.has(stem) ? r.img.replace(/\.webp$/, "-wide.webp") : "" };
};

export function mountAvalon(container, ctx = {}) {
  return mountCardRoom(container, ctx, {
    id: "avalon",
    cmd: "data-av",
    theme: THEME,
    council: AVALON_COUNCIL.map(withWide),
    spreads: SPREADS,
    defaultSpread: "causeway",
    deck: AVALON_DECK,
    reversals: false,
    back: "assets/art/avalon/card-back.webp",
    cardSrc: (c) => `assets/art/avalon/cards/${c.id}.webp`,
    music: "assets/audio/harp.mp3",
    musicName: { en: "Harp music", fa: "نوای چنگ" },
    name: { en: "Avalon", fa: "آوالون" },
    book: { en: "The Book of Avalon", fa: "کتاب آوالون" },
    galleryName: { en: "The 78 cards", fa: "۷۸ کارت" },
    groups: REALMS,
    api: "/api/avalon",
    ask: { en: "Ask the reader one question", fa: "یک پرسش از فالگیر" },
    askSend: { en: "Ask once", fa: "بپرس" },
    card: {
      name: (c, fa) => (fa ? c.nameFa : c.name),
      sub: (c, fa) => (fa ? c.epithetFa : c.epithet),
      key: (e, fa) => (fa ? e.card.readingFa : e.card.reading),
      detail: (c, fa) => (fa ? c.detailFa : c.detail),
      question: (c, fa) => (fa ? c.questionFa : c.question),
      major: (c) => c.realm === "Great Mysteries",
      group: (c) => c.realm,
      numeral: (c) => c.numeral,
    },
    payload: ({ picked, spread, wish, moon, question, prior }) => ({
      ids: picked.map((p) => p.card.id),
      spread: spread.name,
      wish,
      moonPhase: { name: moon.en, illumination: moon.illumination },
      ...(question ? { followUp: question, priorReading: prior } : {}),
    }),
    fallback: (entries) => {
      const cards = entries.map((e) => e.card);
      const first = cards[0];
      const last = cards[cards.length - 1];
      return {
        live: false,
        omenEn: `${first.name} → ${last.name}`,
        omenFa: `${first.nameFa} ← ${last.nameFa}`,
        readingEn: `${first.detail}\n\n${cards.map((c) => c.reading).slice(0, 2).join(" ")}\n\n${last.step}`,
        readingFa: `${first.detailFa}\n\n${cards.map((c) => c.readingFa).slice(0, 2).join(" ")}\n\n${last.stepFa}`,
      };
    },
  });
}

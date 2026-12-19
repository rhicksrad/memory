import { TAROT_DECK } from "../tarot-deck.js";
import { mountCardRoom } from "./card-room.js";

const THEME = "gold";
// Faces with an outpainted 2.4:1 version (NAME-wide.webp beside them).
const WIDE = new Set(["face-01", "face-02", "face-03"]);

const ARCANA_COUNCIL = [
  {
    id: "archivist",
    touch: [40, 64, 34, 18],
    focus: [550, 140],
    img: "assets/art/tarot/faces/face-01.webp",
    moonAt: null,
    candle: [15, 43],
    poses: "assets/art/tarot/poses/face-01",
    nameEn: "The Archivist of the Arcana",
    nameFa: "آرشیودار رازهای کهن",
    roleEn: "Keeper of the gilded vault & burgundy velvet table.",
    roleFa: "نگهبان گنجینهٔ زرین و میز مخمل ارغوانی.",
  },
  {
    id: "stargazer",
    touch: [44, 62, 32, 18],
    focus: [300, 125],
    img: "assets/art/tarot/faces/face-02.webp",
    moonAt: [61, 12, 20],
    candle: [77.5, 33],
    poses: "assets/art/tarot/poses/face-02",
    nameEn: "The Venetian Stargazer",
    nameFa: "اخترشناس ونیزی",
    roleEn: "Watcher of lunar tides & Prussian-blue celestial charts.",
    roleFa: "راصد جزر و مد ماه و نقشه‌های آسمانی.",
  },
  {
    id: "chronicler",
    touch: [48, 62, 32, 18],
    focus: [280, 140],
    img: "assets/art/tarot/faces/face-03.webp",
    moonAt: [89, 12, 26],
    candle: [62.5, 33],
    poses: "assets/art/tarot/poses/face-03",
    nameEn: "The Florentine Chronicler",
    nameFa: "وقایع‌نگار فلورانسی",
    roleEn: "Scribe of illuminated folios & quiet human craft.",
    roleFa: "کاتب برگ‌های تذهیب‌شده و سرگذشت‌های زنده.",
  },
];

const SPREADS = [
  {
    id: "single",
    count: 1,
    name: "Single Card",
    nameFa: "تک‌کارت روز",
    desc: "One luminous lens for today",
    descFa: "یک آینهٔ روشن برای امروز",
    positions: [{ en: "I · Card of the Hour", fa: "۱ · کارت لحظه" }],
  },
  {
    id: "two-paths",
    count: 2,
    name: "Two Paths",
    nameFa: "دو مسیر",
    desc: "Weighing two roads side by side",
    descFa: "سنجیدن دو انتخاب در کنار هم",
    positions: [
      { en: "I · First Path", fa: "۱ · مسیر نخست" },
      { en: "II · Second Path", fa: "۲ · مسیر دوم" },
    ],
  },
  {
    id: "past-present-future",
    count: 3,
    name: "Past · Present · Future",
    nameFa: "گذشته · اکنون · آینده",
    desc: "The classic three-card arc",
    descFa: "چیدمان کلاسیک سه‌کارتی",
    positions: [
      { en: "I · Past", fa: "۱ · گذشته" },
      { en: "II · Present", fa: "۲ · اکنون" },
      { en: "III · Future", fa: "۳ · آینده" },
    ],
  },
  {
    id: "relationship-mirror",
    count: 4,
    name: "Relationship Mirror",
    nameFa: "آینهٔ پیوند",
    desc: "You · Other · Bridge · Counsel",
    descFa: "تو · دیگری · پل میانی · پند",
    positions: [
      { en: "I · Your Heart", fa: "۱ · دلِ تو" },
      { en: "II · Their Mirror", fa: "۲ · آینهٔ او" },
      { en: "III · The Bridge", fa: "۳ · پلِ میان شما" },
      { en: "IV · Counsel", fa: "۴ · رهنمود" },
    ],
  },
  {
    id: "elemental-cross",
    count: 5,
    name: "Elemental Cross",
    nameFa: "صلیب عناصر",
    desc: "Spirit, Fire, Water, Air & Earth",
    descFa: "روح، آتش، آب، هوا و خاک",
    positions: [
      { en: "I · Spirit (Center)", fa: "۱ · روح (مرکز)" },
      { en: "II · Fire (Drive)", fa: "۲ · آتش (انگیزه)" },
      { en: "III · Water (Heart)", fa: "۳ · آب (احساس)" },
      { en: "IV · Air (Mind)", fa: "۴ · هوا (اندیشه)" },
      { en: "V · Earth (Ground)", fa: "۵ · خاک (عمل)" },
    ],
  },
  {
    id: "horseshoe",
    count: 7,
    name: "The Horseshoe",
    nameFa: "نعل هفت‌گانه",
    desc: "Seven-step arc of deep counsel",
    descFa: "هفت گام از ریشه تا فرجام",
    positions: [
      { en: "I · Past Roots", fa: "۱ · ریشه" },
      { en: "II · Present", fa: "۲ · اکنون" },
      { en: "III · Hidden", fa: "۳ · نهان" },
      { en: "IV · Challenge", fa: "۴ · آزمون" },
      { en: "V · Others", fa: "۵ · پیرامون" },
      { en: "VI · Counsel", fa: "۶ · پند" },
      { en: "VII · Horizon", fa: "۷ · افق" },
    ],
  },
  {
    id: "celtic-cross",
    count: 10,
    name: "Celtic Cross",
    nameFa: "صلیب سلتیک",
    desc: "Full 10-card classical spread",
    descFa: "چیدمان کامل ده‌کارتی",
    positions: [
      { en: "I · Present", fa: "۱ · اکنون" },
      { en: "II · Crossing", fa: "۲ · چالش" },
      { en: "III · Foundation", fa: "۳ · بنیاد" },
      { en: "IV · Recent Past", fa: "۴ · گذشته" },
      { en: "V · Crown", fa: "۵ · چشم‌انداز" },
      { en: "VI · Near Future", fa: "۶ · گام بعدی" },
      { en: "VII · Stance", fa: "۷ · جایگاه تو" },
      { en: "VIII · World", fa: "۸ · محیط" },
      { en: "IX · Hopes & Fears", fa: "۹ · امید و بیم" },
      { en: "X · Outcome", fa: "۱۰ · فرجام" },
    ],
  },
];

const SUITS = [
  { id: "all", en: "All 78", fa: "همه ۷۸ کارت" },
  { id: "Major Arcana", en: "Major Arcana", fa: "رازهای بزرگ" },
  { id: "Wands", en: "Wands", fa: "چوب‌دست‌ها" },
  { id: "Cups", en: "Cups", fa: "جام‌ها" },
  { id: "Swords", en: "Swords", fa: "شمشیرها" },
  { id: "Pentacles", en: "Pentacles", fa: "سکه‌ها" },
];

const withWide = (r) => {
  const stem = r.img.replace(/^.*\/|\.webp$/g, "");
  return { ...r, wide: WIDE.has(stem) ? r.img.replace(/\.webp$/, "-wide.webp") : "" };
};

export function mountTarot(container, ctx = {}) {
  return mountCardRoom(container, ctx, {
    id: "tarot",
    cmd: "data-tr",
    theme: THEME,
    council: ARCANA_COUNCIL.map(withWide),
    spreads: SPREADS,
    defaultSpread: "past-present-future",
    deck: TAROT_DECK,
    reversals: true,
    back: "assets/art/tarot/card-back.webp",
    cardSrc: (c) => `assets/art/tarot/cards/${c.id}.webp`,
    music: "assets/audio/tarot-nocturne.mp3",
    musicName: { en: "Satie nocturne", fa: "نوکتورن ساتی" },
    name: { en: "Tarot", fa: "تاروت" },
    book: { en: "The Book of the Arcana", fa: "کتاب رازهای کهن" },
    galleryName: { en: "The 78 cards", fa: "۷۸ کارت" },
    groups: SUITS,
    api: "/api/tarot",
    ask: { en: "Ask the reader one question", fa: "یک پرسش از فالگیر" },
    askSend: { en: "Ask once", fa: "بپرس" },
    card: {
      name: (c, fa) => (fa ? c.nameFa : c.name),
      sub: (c, fa) => (fa ? c.suitFa : c.suit),
      key: (e, fa) => (fa ? (e.reversed ? e.card.reversedFa : e.card.uprightFa) : e.reversed ? e.card.reversedEn : e.card.uprightEn),
      detail: (c, fa) => (fa ? c.detailFa : c.detailEn),
      question: (c, fa) => (fa ? c.questionFa : c.questionEn),
      major: (c) => c.suit === "Major Arcana",
      group: (c) => c.suit,
      numeral: (c) => c.numeral,
    },
    payload: ({ picked, spread, wish, moon, question, prior }) => ({
      ids: picked.map((p) => p.card.id),
      reversed: picked.map((p) => p.reversed),
      spread: spread.name,
      wish,
      moonPhase: { name: moon.en, illumination: moon.illumination },
      ...(question ? { followUp: true, question, priorReading: prior } : {}),
    }),
    fallback: (entries) => {
      const first = entries[0];
      const last = entries[entries.length - 1];
      const kEn = (e) => (e.reversed ? e.card.reversedEn : e.card.uprightEn);
      const kFa = (e) => (e.reversed ? e.card.reversedFa : e.card.uprightFa);
      return {
        live: false,
        omenEn: `${first.card.name} · ${last.card.name}`,
        omenFa: `${first.card.nameFa} · ${last.card.nameFa}`,
        readingEn: `${first.card.detailEn}\n\n${entries.slice(0, 3).map((e) => `${e.card.name}${e.reversed ? " (reversed)" : ""}: ${kEn(e)}.`).join(" ")}\n\n${last.card.questionEn}`,
        readingFa: `${first.card.detailFa}\n\n${entries.slice(0, 3).map((e) => `${e.card.nameFa}${e.reversed ? " (وارونه)" : ""}: ${kFa(e)}.`).join(" ")}\n\n${last.card.questionFa}`,
      };
    },
  });
}

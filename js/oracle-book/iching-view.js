// The I Ching pavilion, on the Hafez book's pages. The sage sits edge to edge
// in his painting; the three brass coins on his table are what you touch.
// They rise out of the dimmed scene and fall six times while the hexagram is
// brushed in line by line, from the bottom up. Then the book opens: the
// figure in ink on the left page, the judgement and image on the right. The
// reading is the next spread.

import { HEXAGRAMS, TRIGRAMS, ICHING_SAGES, castCoinThrow, linesToHexagram } from "../iching-deck.js";
import { getLang, setLang, createAmbientAudio, requestOracle, esc } from "./shared.js";
import { bookKit, roomRoot, setRootLang, wireRoom, faDigits } from "./book-room.js";

// Where the coins lie in each painting: [left, top, width, height] in %.
const TOUCH = {
  "bamboo-pavilion": [55, 68, 25, 18],
  "plum-blossoms": [20, 64, 22, 18],
};
// Paintings with an outpainted 2.4:1 version (NAME-wide.webp beside them).
const WIDE = new Set(["bamboo-pavilion", "plum-blossoms"]);
const SAGES = ICHING_SAGES.map((s) => {
  const src = s.src.replace(/^\/iching\//, "assets/art/iching/");
  return { ...s, src, wide: WIDE.has(s.id) ? src.replace(/\.webp$/, "-wide.webp") : "", touch: TOUCH[s.id] || [40, 60, 20, 16] };
});
const dayIndex = (n) => {
  const d = new Date();
  return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000) % n;
};

// Six lines in ink, the top line first. `changing` holds line numbers 1..6.
function figure(bits, changing = new Set(), cls = "") {
  const rows = [];
  for (let i = 5; i >= 0; i--) {
    const b = bits[i];
    const n = i + 1;
    if (b === undefined) rows.push(`<i class="oh-hx-line is-empty"></i>`);
    else rows.push(`<i class="oh-hx-line ${b === "1" ? "is-yang" : "is-yin"}${changing.has(n) ? " is-changing" : ""}" style="--n:${n}"><b></b><b></b></i>`);
  }
  return `<span class="oh-hx ${cls}" aria-hidden="true">${rows.join("")}</span>`;
}

export function mountIChing(container, ctx = {}) {
  const { langDefault = "en", request = fetch } = ctx;
  const cmd = "data-ic";
  let lang = getLang(langDefault);
  const sage = SAGES[dayIndex(SAGES.length)];
  let stage = "scene"; // scene | cast | verse | reading | index
  let side = lang === "en" ? "en" : "fa";
  let throws = [];
  let result = null;
  let wish = "";
  let reading = null;
  let readingLoading = false;
  let followUpSent = false;
  let followUpLoading = false;
  let followUpReply = null;
  let menuOpen = false;
  let bookQuery = "";
  let abortCtrl = null;
  let timer = 0;
  let disposed = false;

  const audio = createAmbientAudio("assets/audio/guzheng.mp3");
  const root = roomRoot(container, "iching");
  const kit = bookKit({ cmd, ctx });
  const fa = () => (lang === "both" ? langDefault === "fa" : lang === "fa");
  const t = (en, ir) => (fa() ? ir : en);
  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const num = (n) => (fa() ? faDigits(n) : String(n));

  function localFallback(cast) {
    const p = cast.primary;
    const rel = cast.relating;
    const low = TRIGRAMS[p.lower];
    const up = TRIGRAMS[p.upper];
    return {
      live: false,
      omenEn: `${p.nameEn}${rel ? ` → ${rel.nameEn}` : ""}`,
      omenFa: `${p.nameFa}${rel ? ` ← ${rel.nameFa}` : ""}`,
      readingEn: `${up.en} over ${low.en}. ${p.imageEn}${rel ? ` The changing lines carry this figure toward ${rel.nameEn}: ${rel.judgementEn}` : " All six lines are steady; hold this figure without forcing haste."}\n\n${p.counselEn}\n\n${p.prompts?.[0]?.en || ""}`,
      readingFa: `${up.fa} بر فرازِ ${low.fa}. ${p.imageFa}${rel ? ` خطوطِ دگرگون‌شونده این شکل را به سوی ${rel.nameFa} می‌برند: ${rel.judgementFa}` : " هر شش خط استوارند؛ بدون شتاب در همین جایگاه بمان."}\n\n${p.counselFa}\n\n${p.prompts?.[0]?.fa || ""}`,
    };
  }

  async function fetchReading(cast) {
    abortCtrl?.abort();
    abortCtrl = new AbortController();
    readingLoading = true;
    reading = null;
    followUpSent = false;
    followUpReply = null;
    render();
    try {
      const payload =
        throws.length === 6
          ? { lines: throws.map((x) => x.sum), wish: wish.trim() }
          : { primaryNumber: cast.primary.number, changingLines: cast.changingLines, wish: wish.trim() };
      const data = await requestOracle(request, "/api/iching", payload, abortCtrl.signal);
      if (disposed) return;
      reading = {
        live: Boolean(data.live),
        omenEn: data.omenEn || cast.primary.nameEn,
        omenFa: data.omenFa || cast.primary.nameFa,
        readingEn: data.readingEn || "",
        readingFa: data.readingFa || "",
      };
      if (!reading.readingEn && !reading.readingFa) reading = localFallback(cast);
    } catch (err) {
      if (disposed || err?.name === "AbortError") return;
      reading = localFallback(cast);
    } finally {
      if (!disposed) {
        readingLoading = false;
        render();
      }
    }
  }

  async function sendFollowUp(question) {
    if (!result || !reading?.live) return;
    abortCtrl?.abort();
    abortCtrl = new AbortController();
    followUpLoading = true;
    render();
    try {
      const data = await requestOracle(
        request,
        "/api/iching",
        { primaryNumber: result.primary.number, changingLines: result.changingLines, wish: wish.trim(), followUp: true, question: question.trim(), priorReading: reading.readingEn || reading.readingFa },
        abortCtrl.signal,
      );
      if (disposed) return;
      followUpSent = true;
      followUpReply = { replyEn: data.replyEn || "", replyFa: data.replyFa || "" };
    } catch (err) {
      if (disposed || err?.name === "AbortError") return;
      followUpSent = true;
      followUpReply = { replyEn: result.primary.counselEn, replyFa: result.primary.counselFa };
    } finally {
      if (!disposed) {
        followUpLoading = false;
        render();
      }
    }
  }

  // One touch casts all six lines: the coins fall, a line is brushed in,
  // and they rise again, from the bottom line to the top.
  function cast() {
    if (stage === "cast") return;
    nav.enter();
    clearTimeout(timer);
    stage = "cast";
    menuOpen = false;
    throws = [];
    result = null;
    render();
    const gap = reduced() ? 260 : 1150;
    const next = () => {
      if (disposed || stage !== "cast") return;
      throws.push(castCoinThrow());
      render();
      if (throws.length < 6) timer = setTimeout(next, gap);
      else timer = setTimeout(() => open(linesToHexagram(throws)), reduced() ? 500 : 1500);
    };
    timer = setTimeout(next, reduced() ? 200 : 900);
  }
  function open(r) {
    result = r;
    stage = "verse";
    kit.turnFwd();
    render();
    fetchReading(r);
  }

  function sceneView() {
    let over = "";
    if (stage === "cast") {
      const last = throws[throws.length - 1];
      const coins = [0, 1, 2]
        .map((i) => {
          const v = last?.coins?.[i];
          return `<span class="oh-coin2${v ? (v === 3 ? " is-yang" : " is-yin") : ""}" style="--i:${i}" data-k="${throws.length}"><b>${v === 3 ? "陽" : v === 2 ? "陰" : "易"}</b></span>`;
        })
        .join("");
      const bits = throws.map((x) => x.bit).join("");
      const changing = new Set(throws.map((x, i) => (x.changing ? i + 1 : 0)).filter(Boolean));
      over = `<div class="oh-cast"><div class="oh-coins2">${coins}</div><div class="oh-cast-paper">${figure(bits, changing, "oh-hx-cast")}</div></div>`;
    }
    const last = throws[throws.length - 1];
    const cue =
      stage === "cast"
        ? last
          ? t(`Line ${throws.length} of 6 · ${last.labelEn}`, `خط ${faDigits(throws.length)} از ۶ · ${last.labelFa}`)
          : t("The coins rise…", "سکه‌ها برمی‌خیزند…")
        : t("Touch the three coins on his table", "سه سکه روی میز او را لمس کن");
    const menu = kit.menu({
      fa: fa(),
      here: "iching",
      groups: [
        [t("Sound & look", "صدا و نما"), [["music", "note", t("Guzheng music", "نوای گوژنگ"), audio.isPlaying() ? t("On", "روشن") : t("Off", "خاموش"), audio.isPlaying()], ["lang/cycle", "next", t("Language", "زبان"), lang === "both" ? "EN · فا" : lang === "fa" ? "فارسی" : "English"]]],
        [t("I Ching", "ای‌چینگ"), [["index", "book", t("The 64 hexagrams", "۶۴ شش‌خطی")], result ? ["toVerse", "star", t("Return to your hexagram", "بازگشت به شش‌خطیِ تو")] : null]],
      ],
    });
    return kit.scene({
      fa: fa(),
      label: t("The Book of Changes", "کتاب دگرگونی‌ها"),
      img: sage.src,
      wide: sage.wide,
      touch: sage.touch,
      touchLabel: t("Cast the three coins", "سه سکه را بینداز"),
      cue,
      wish,
      menuOpen,
      menu,
      over,
      busy: stage === "cast",
    });
  }

  function verseView() {
    const p = result.primary;
    const rel = result.relating;
    const changing = new Set(result.changingLines);
    const isEn = side === "en";
    const low = TRIGRAMS[p.lower];
    const up = TRIGRAMS[p.upper];
    const T = (en, ir) => (isEn ? en : ir);
    const left = `<div class="fg-sp-art oh-sp-figure">
        <div class="oh-fig"><span class="oh-fig-zh" lang="zh">${esc(p.zh)}</span>${figure(p.bits, changing, "oh-hx-page")}<small>${esc(up.glyph)} ${esc(t(up.en, up.fa))} · ${esc(low.glyph)} ${esc(t(low.en, low.fa))}</small></div>
        ${rel ? `<span class="oh-fig-to" aria-hidden="true">${fa() ? "←" : "→"}</span><div class="oh-fig oh-fig-rel"><span class="oh-fig-zh" lang="zh">${esc(rel.zh)}</span>${figure(rel.bits, new Set(), "oh-hx-page")}<small>${num(rel.number)} · ${esc(t(rel.nameEn, rel.nameFa))}</small></div>` : ""}
      </div>
      ${kit.caption({ title: t(p.nameEn, p.nameFa), small: `${t("Hexagram", "شش‌خطی")} ${num(p.number)} · ${p.pinyin}`, next: t("Interpret", "تعبیر"), nextCmd: "toReading" })}`;
    const lines = result.changingLines.length
      ? `<p class="oh-hx-note">${T(`Changing line${result.changingLines.length > 1 ? "s" : ""} ${result.changingLines.join(", ")}: this figure is turning into ${rel ? rel.nameEn : "another"}.`, `خط${result.changingLines.length > 1 ? "‌های" : ""} دگرگون‌شونده ${result.changingLines.map(faDigits).join("، ")}: این شکل به سوی ${rel ? rel.nameFa : "شکلی دیگر"} می‌گردد.`)}</p>`
      : `<p class="oh-hx-note">${T("All six lines are steady.", "هر شش خط استوارند.")}</p>`;
    const right = `${kit.ribbon(side)}
     <div class="fg-sp-head"><span>${T("The Book of Changes", "کتاب دگرگونی‌ها")}</span><span>${T("Hexagram " + p.number, "شش‌خطی " + faDigits(p.number))}</span></div>
     <div class="fg-sp-titlebar"><span></span><h2>${esc(T(p.nameEn, p.nameFa))}</h2><span></span></div>
     <div class="fg-sp-poem oh-hx-text">
      <h3>${T("The Judgement", "داوری")}</h3><p>${esc(T(p.judgementEn, p.judgementFa))}</p>
      <h3>${T("The Image", "تصویر")}</h3><p>${esc(T(p.imageEn, p.imageFa))}</p>
      ${lines}
     </div>
     <div class="fg-sp-notes"><span><b>${esc(up.glyph)}</b> ${esc(T(`Above: ${up.en}, ${up.qualityEn}`, `بالا: ${up.fa}، ${up.qualityFa}`))}</span><span><b>${esc(low.glyph)}</b> ${esc(T(`Below: ${low.en}, ${low.qualityEn}`, `پایین: ${low.fa}، ${low.qualityFa}`))}</span></div>`;
    return kit.spread({ fa: fa(), label: t(p.nameEn, p.nameFa), back: "toScene", backLabel: t("Back to the pavilion", "بازگشت به کوشک"), left, right, rightLang: isEn ? "en" : "fa" });
  }

  function readingView() {
    const p = result.primary;
    return kit.readingSpread({
      fa: fa(),
      lang,
      reading,
      loading: readingLoading,
      wish,
      title: t(p.nameEn, p.nameFa),
      quote: { fa: lang === "en" ? [] : [p.judgementFa], en: lang === "fa" ? [] : [p.judgementEn] },
      vig: figure(p.bits, new Set(result.changingLines), "oh-hx-vig"),
      book: t("The Book of Changes", "کتاب دگرگونی‌ها"),
      folio: p.number * 2 + 40,
      back: "toVerse",
      followUpSent,
      followUpLoading,
      followUpReply,
      askLabel: t("Ask the sage one question", "یک پرسش از فرزانه"),
      askPlaceholder: t("Which line should I watch most closely?", "به کدام خط بیشتر بنگرم؟"),
      askSend: t("Ask the sage once", "از فرزانه بپرس"),
      offline: t("From the written commentary on this hexagram; the live reader was away.", "از شرح نوشته‌شدهٔ این شش‌خطی؛ تعبیر زنده در دسترس نبود."),
      again: t("Gather the coins and begin again", "سکه‌ها را جمع کن و از نو آغاز کن"),
    });
  }

  function indexView() {
    const q = bookQuery.trim().toLowerCase();
    const list = HEXAGRAMS.filter((h) => !q || String(h.number) === q || h.nameEn.toLowerCase().includes(q) || h.nameFa.includes(q) || h.pinyin.toLowerCase().includes(q) || h.zh.includes(q));
    const left = `${kit.band(t("Contents", "فهرست"))}
      <div class="oh-ix-intro"><p>${t("Sixty-four figures in the King Wen order. Touch one to open it without casting.", "شصت‌وچهار شکل به ترتیب کینگ ون. یکی را لمس کن تا بی‌انداختن سکه گشوده شود.")}</p>
      <div class="oh-ix-tri">${TRIGRAMS.map((g) => `<span><b>${g.glyph}</b>${esc(t(g.en, g.fa))}</span>`).join("")}</div></div>
      <label class="oh-ix-search"><span class="fg-sr">${t("Search", "جستجو")}</span><input type="search" ${cmd}-search dir="auto" value="${esc(bookQuery)}" placeholder="${t("Find a hexagram…", "یافتن شش‌خطی…")}"></label>`;
    const right = `${kit.band(t("The 64 hexagrams", "۶۴ شش‌خطی"))}
      <div class="fg-sp-scroll oh-ix-list">${list.map((h) => kit.btn("pick/" + h.number, `<b>${num(h.number)}</b><span lang="${fa() ? "fa" : "en"}">${figure(h.bits, new Set(), "oh-hx-mini")} ${esc(t(h.nameEn, h.nameFa))}</span><small dir="ltr">${esc(h.zh)} · ${esc(h.pinyin)}</small>`, "oh-ix-item oh-ix-hex")).join("")}</div>`;
    return kit.spread({ fa: fa(), label: t("The 64 hexagrams", "۶۴ شش‌خطی"), back: "toScene", left, right, leftCls: "fg-rd-page oh-ix-page", rightCls: "fg-rd-page oh-ix-page", cls: "fg-sp-reading oh-ix" });
  }

  function render() {
    setRootLang(root, fa());
    root.dataset.stage = stage;
    const scrollTop = root.querySelector(".fg-sp-scroll")?.scrollTop || 0;
    root.innerHTML = stage === "scene" || stage === "cast" ? sceneView() : stage === "verse" ? verseView() : stage === "reading" ? readingView() : indexView();
    if (stage === "reading" && scrollTop) root.querySelector(".fg-sp-scroll")?.scrollTo(0, scrollTop);
  }
  function toScene() {
    clearTimeout(timer);
    stage = "scene";
    menuOpen = false;
    render();
  }

  const nav = wireRoom(root, {
    cmd,
    ctx,
    isHome: () => stage === "scene",
    onBack: () => {
      if (stage === "reading") {
        kit.turnBack();
        stage = "verse";
        render();
      } else toScene();
    },
    onWish: (v) => (wish = v),
    onAsk: (q) => sendFollowUp(q),
    onCmd: async (c, arg) => {
      if (c === "touch") cast();
      else if (c === "menu") {
        menuOpen = !menuOpen;
        render();
      } else if (c === "music") {
        await audio.toggle();
        render();
      } else if (c === "lang") {
        lang = arg === "cycle" ? (lang === "en" ? "fa" : lang === "fa" ? "both" : "en") : arg;
        setLang(lang);
        if (arg === "cycle") side = lang === "en" ? "en" : "fa";
        render();
      } else if (c === "side") {
        side = arg;
        render();
      } else if (c === "toReading") {
        kit.turnFwd();
        stage = "reading";
        render();
      } else if (c === "toVerse" && result) {
        if (stage === "scene") nav.enter();
        kit.turnBack();
        stage = "verse";
        menuOpen = false;
        render();
      } else if (c === "toScene" || c === "again") toScene();
      else if (c === "reread" && result) fetchReading(result);
      else if (c === "index") {
        nav.enter();
        menuOpen = false;
        stage = "index";
        render();
      } else if (c === "pick") {
        const hex = HEXAGRAMS.find((h) => h.number === Number(arg));
        if (hex) {
          throws = [];
          open({ primary: hex, relating: null, changingLines: [], bits: hex.bits, transformedBits: hex.bits });
        }
      }
    },
  });
  root.addEventListener("input", (e) => {
    if (!e.target.hasAttribute(`${cmd}-search`)) return;
    bookQuery = e.target.value;
    const pos = e.target.selectionStart;
    render();
    const inp = root.querySelector(`[${cmd}-search]`);
    inp?.focus();
    inp?.setSelectionRange(pos, pos);
  });

  render();

  return () => {
    disposed = true;
    clearTimeout(timer);
    abortCtrl?.abort();
    audio.stop();
    nav.dispose();
    root.remove();
  };
}

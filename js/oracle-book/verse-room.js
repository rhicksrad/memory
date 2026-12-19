// Khayyam and Rumi: one room, two books. The poet sits edge to edge in his
// painting; the brass instrument in the scene (the astrolabe, the Masnavi,
// the ney) is what you touch. It lifts out of the dimmed scene and turns, and
// where it stops the book falls open: the instrument and its star on the left
// page, the poem on the right, set like a printed Divan. The reading is the
// next spread.

import { getLang, setLang, createAmbientAudio, requestOracle, esc } from "./shared.js";
import { bookKit, roomRoot, setRootLang, wireRoom, faDigits, icon } from "./book-room.js";

const dayIndex = (n) => {
  const d = new Date();
  return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000) % n;
};

export function mountVerseRoom(container, ctx = {}, cfg) {
  const { langDefault = "en", request = fetch } = ctx;
  const cmd = cfg.cmd;
  let lang = getLang(langDefault);
  // The poet changes with the day, as the readers at the card tables do.
  const portrait = cfg.portraits[dayIndex(cfg.portraits.length)];
  let stage = "scene"; // scene | spin | verse | reading | index
  let side = lang === "en" ? "en" : "fa";
  let angle = 0;
  let rafId = null;
  let current = null;
  let wish = "";
  let reading = null;
  let readingLoading = false;
  let followUpSent = false;
  let followUpLoading = false;
  let followUpReply = null;
  let problem = false;
  let menuOpen = false;
  let indexFilter = "all";
  let indexQuery = "";
  let abortCtrl = null;
  let disposed = false;
  let timer = 0;

  const audio = createAmbientAudio(cfg.music);
  const root = roomRoot(container, cfg.id);
  const kit = bookKit({ cmd, ctx });
  const fa = () => (lang === "both" ? langDefault === "fa" : lang === "fa");
  const t = (en, ir) => (fa() ? ir : en);
  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  async function fetchReading(p) {
    abortCtrl?.abort();
    abortCtrl = new AbortController();
    readingLoading = true;
    reading = null;
    followUpSent = false;
    followUpReply = null;
    problem = false;
    render();
    try {
      const data = await requestOracle(request, cfg.api, { [cfg.idKey]: p.id, wish: wish.trim() }, abortCtrl.signal);
      if (disposed) return;
      reading = {
        live: Boolean(data.live),
        omenEn: data.omenEn || cfg.omen(p).en,
        omenFa: data.omenFa || cfg.omen(p).fa,
        readingEn: data.readingEn || "",
        readingFa: data.readingFa || "",
      };
      if (!reading.readingEn && !reading.readingFa) reading = cfg.fallback(p);
    } catch (err) {
      if (disposed || err?.name === "AbortError") return;
      reading = cfg.fallback(p);
    } finally {
      if (!disposed) {
        readingLoading = false;
        render();
      }
    }
  }

  async function sendFollowUp(question) {
    if (!current || !reading?.live) return;
    abortCtrl?.abort();
    abortCtrl = new AbortController();
    followUpLoading = true;
    problem = false;
    render();
    try {
      const data = await requestOracle(
        request,
        cfg.api,
        { [cfg.idKey]: current.id, wish: wish.trim(), followUp: true, question: question.trim(), priorReading: reading.readingEn || reading.readingFa },
        abortCtrl.signal,
      );
      if (disposed) return;
      followUpSent = true;
      followUpReply = { replyEn: data.replyEn || "", replyFa: data.replyFa || "" };
    } catch (err) {
      if (disposed || err?.name === "AbortError") return;
      followUpSent = true;
      followUpReply = { replyEn: current.prompts?.[1]?.en || cfg.lastWord.en, replyFa: current.prompts?.[1]?.fa || cfg.lastWord.fa };
    } finally {
      if (!disposed) {
        followUpLoading = false;
        render();
      }
    }
  }

  // The instrument lifts out of the scene and turns; where it stops, the
  // book opens.
  function spin() {
    if (stage === "spin") return;
    nav.enter();
    stage = "spin";
    menuOpen = false;
    const target = cfg.poems[Math.floor(Math.random() * cfg.poems.length)];
    const start = angle;
    const targetMod = (360 - target.degree) % 360;
    const delta = (3 + Math.floor(Math.random() * 2)) * 360 + ((targetMod - (((start % 360) + 360) % 360) + 360) % 360);
    render();
    if (reduced()) {
      angle = start + delta;
      timer = setTimeout(() => open(target), 600);
      return;
    }
    const duration = 2600;
    const t0 = performance.now();
    const step = (now) => {
      if (disposed) return;
      const k = Math.min(1, (now - t0) / duration);
      angle = start + delta * (1 - Math.pow(1 - k, 3));
      const disc = root.querySelector(".oh-spin-disc");
      if (disc) disc.style.transform = `rotate(${angle.toFixed(2)}deg)`;
      if (k < 1) rafId = requestAnimationFrame(step);
      else {
        rafId = null;
        timer = setTimeout(() => open(target), 650);
      }
    };
    rafId = requestAnimationFrame(step);
  }
  function open(p) {
    current = p;
    stage = "verse";
    kit.turnFwd();
    reading = null;
    followUpSent = false;
    followUpReply = null;
    render();
    fetchReading(p);
  }

  const sceneCue = () => t(portrait.cueEn || portrait.touchEn, portrait.cueFa || portrait.touchFa);
  function sceneView() {
    const over =
      stage === "spin"
        ? `<div class="oh-spin" aria-hidden="true"><span class="oh-spin-pointer"></span><img class="oh-spin-disc" src="${cfg.disc}" alt="" style="transform:rotate(${angle.toFixed(2)}deg)"></div>`
        : "";
    const menu = kit.menu({
      fa: fa(),
      here: cfg.id,
      groups: [
        [t("Sound & look", "صدا و نما"), [["music", "note", t(cfg.musicName.en, cfg.musicName.fa), audio.isPlaying() ? t("On", "روشن") : t("Off", "خاموش"), audio.isPlaying()], ["lang/cycle", "next", t("Language", "زبان"), lang === "both" ? "EN · فا" : lang === "fa" ? "فارسی" : "English"]]],
        [t(cfg.name.en, cfg.name.fa), [["index", "book", t(cfg.indexName.en, cfg.indexName.fa)], current ? ["toVerse", "star", t("Return to your poem", "بازگشت به شعرت")] : null]],
      ],
    });
    return kit.scene({
      fa: fa(),
      label: t(cfg.title.en, cfg.title.fa),
      img: portrait.src,
      wide: portrait.wide || "",
      touch: portrait.touch,
      touchLabel: t(portrait.touchEn, portrait.touchFa),
      cue: stage === "spin" ? t(cfg.turning.en, cfg.turning.fa) : sceneCue(),
      wish,
      menuOpen,
      menu,
      over,
      busy: stage === "spin",
    });
  }

  function verseView() {
    const p = current;
    const isEn = side === "en";
    const motifs = cfg.symbols(p);
    const notes = motifs
      .map((m, i) => `<span><b>${isEn ? i + 1 : faDigits(i + 1)}</b> <span lang="fa" dir="rtl">${esc(m.word)}</span> <i dir="ltr">${esc(m.say)}</i> · <span ${isEn ? 'dir="ltr"' : 'lang="fa" dir="rtl"'}>${esc(isEn ? m.earthEn : m.earthFa)}</span></span>`)
      .join("");
    const realm = t(p.realm, p.realmFa);
    const left = `<div class="fg-sp-art oh-sp-instrument"><figure class="oh-instrument"><span class="oh-spin-pointer"></span><img src="${cfg.disc}" alt="" style="transform:rotate(${angle.toFixed(2)}deg)"></figure></div>
      ${kit.caption({ title: realm, small: cfg.mark(p, fa()), next: t("Interpret", "تعبیر"), nextCmd: "toReading" })}`;
    const right = `${kit.ribbon(side)}
     <div class="fg-sp-head"><span>${isEn ? cfg.book.en : cfg.book.fa}</span><span>${isEn ? cfg.unit.en + " " + p.id : cfg.unit.fa + " " + faDigits(p.id)}</span></div>
     <div class="fg-sp-titlebar"><span></span><h2>${esc(isEn ? cfg.source(p).en : cfg.source(p).fa)}</h2><span></span></div>
     <div class="fg-sp-poem oh-sp-poem">${kit.verseRows({ side, fa: p.fa, en: p.en, say: p.translit })}</div>
     ${isEn ? "" : `<p class="oh-sp-gloss" lang="en" dir="ltr">${p.en.map(esc).join(" ")}</p>`}
     ${notes ? `<div class="fg-sp-notes">${notes}</div>` : ""}`;
    return kit.spread({ fa: fa(), label: realm, back: "toScene", backLabel: t("Back to the room", "بازگشت به اتاق"), left, right, rightLang: isEn ? "en" : "fa" });
  }

  function readingView() {
    const p = current;
    const [l1, l2] = p.fa;
    return kit.readingSpread({
      fa: fa(),
      lang,
      reading,
      loading: readingLoading,
      wish,
      title: t(p.realm, p.realmFa),
      quote: { fa: [l1, l2].filter(Boolean), en: lang === "fa" ? [] : p.en.slice(0, 2) },
      vig: `<img class="oh-vig-disc" src="${cfg.disc}" alt="" style="transform:rotate(${angle.toFixed(2)}deg)">`,
      book: t(cfg.book.en, cfg.book.fa),
      folio: p.id * 2,
      back: "toVerse",
      followUpSent,
      followUpLoading,
      followUpReply,
      problem,
      askLabel: t(cfg.ask.en, cfg.ask.fa),
      askPlaceholder: t(cfg.askHint.en, cfg.askHint.fa),
      askSend: t(cfg.askSend.en, cfg.askSend.fa),
      offline: t("From the written notes to this poem; the live reader was away.", "از یادداشت‌های نوشته‌شدهٔ این شعر؛ تعبیر زنده در دسترس نبود."),
      again: t("Close the book and begin again", "کتاب را ببند و از نو آغاز کن"),
    });
  }

  // The book's index: realms down the left page, first lines on the right.
  function indexView() {
    const q = indexQuery.trim().toLowerCase();
    const list = cfg.poems.filter((item) => {
      if (indexFilter !== "all" && item.realm !== indexFilter) return false;
      if (!q) return true;
      return String(item.id) === q || item.fa.join(" ").includes(q) || item.en.join(" ").toLowerCase().includes(q) || item.realm.toLowerCase().includes(q) || item.realmFa.includes(q);
    });
    const left = `${kit.band(t("Contents", "فهرست"))}
      <div class="oh-ix-realms">
        ${kit.btn("filter/all", t("All " + cfg.poems.length, "همه " + faDigits(cfg.poems.length)), "oh-ix-realm", `aria-pressed="${indexFilter === "all"}"`)}
        ${cfg.realms.map((r) => kit.btn("filter/" + r.id, `<span>${esc(t(r.en, r.fa))}</span><small>${esc(t(r.taglineEn, r.taglineFa))}</small>`, "oh-ix-realm", `aria-pressed="${indexFilter === r.id}"`)).join("")}
      </div>
      <label class="oh-ix-search"><span class="fg-sr">${t("Search", "جستجو")}</span><input type="search" ${cmd}-search dir="auto" value="${esc(indexQuery)}" placeholder="${t("Find a word…", "یافتن واژه…")}"></label>`;
    const right = `${kit.band(t(cfg.indexName.en, cfg.indexName.fa))}
      <div class="fg-sp-scroll oh-ix-list">${list.map((item) => kit.btn("pick/" + item.id, `<b>${fa() ? faDigits(item.id) : item.id}</b><span lang="fa" dir="rtl">${esc(item.fa[0])}</span><small dir="ltr">${esc(item.en[0])}</small>`, "oh-ix-item")).join("") || `<p class="oh-ix-none">${t("No poem has that word.", "هیچ شعری این واژه را ندارد.")}</p>`}</div>`;
    return kit.spread({ fa: fa(), label: t(cfg.indexName.en, cfg.indexName.fa), back: "toScene", left, right, leftCls: "fg-rd-page oh-ix-page", rightCls: "fg-rd-page oh-ix-page", cls: "fg-sp-reading oh-ix" });
  }

  function render() {
    setRootLang(root, fa());
    root.dataset.stage = stage;
    const scrollTop = root.querySelector(".fg-sp-scroll")?.scrollTop || 0;
    root.innerHTML =
      stage === "scene" || stage === "spin" ? sceneView() : stage === "verse" ? verseView() : stage === "reading" ? readingView() : indexView();
    if (stage === "reading" && scrollTop) root.querySelector(".fg-sp-scroll")?.scrollTo(0, scrollTop);
  }

  function toScene() {
    clearTimeout(timer);
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;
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
      if (c === "touch") spin();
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
      } else if (c === "toVerse" && current) {
        if (stage === "scene") nav.enter();
        kit.turnBack();
        stage = "verse";
        menuOpen = false;
        render();
      } else if (c === "toScene" || c === "again") toScene();
      else if (c === "reread" && current) fetchReading(current);
      else if (c === "index") {
        nav.enter();
        menuOpen = false;
        stage = "index";
        render();
      } else if (c === "filter") {
        indexFilter = arg;
        render();
      } else if (c === "pick") {
        const found = cfg.poems.find((q) => q.id === Number(arg));
        if (found) {
          angle = (360 - found.degree) % 360;
          open(found);
        }
      }
    },
  });
  root.addEventListener("input", (e) => {
    if (!e.target.hasAttribute(`${cmd}-search`)) return;
    indexQuery = e.target.value;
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
    if (rafId) cancelAnimationFrame(rafId);
    abortCtrl?.abort();
    audio.stop();
    nav.dispose();
    root.remove();
  };
}

export { icon };

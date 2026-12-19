// The Tarot and Avalon tables, on the Hafez book's pages.
//
// The reader of the day sits edge to edge in their painting, tonight's moon
// in their window. A seal of light is the way in. Then the cloth in front of
// them is what you touch: they ask how many cards, shuffle (on film), deal a
// fan across the foot of the scene and wait while you choose. Chosen cards
// fly to glowing places; touched, they turn and the reader names them. When
// the last card is turned the book opens: the cards laid on the left page,
// each one named and read on the right. The reading is the next spread.

import { esc, shuffle, getLang, setLang, createAmbientAudio, getMoonPhase, requestOracle } from "./shared.js";
import { portalHtml, moonHtml, arcStyle, auraHtml, sealHtml, swirlHtml, tableFx } from "./table-fx.js";
import { bookKit, roomRoot, setRootLang, wireRoom, faDigits } from "./book-room.js";

const dayIndex = (n) => {
  const d = new Date();
  return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000) % n;
};

export function mountCardRoom(container, ctx = {}, cfg) {
  const { langDefault = "en", request = fetch } = ctx;
  const cmd = cfg.cmd;
  let lang = getLang(langDefault);
  // The reader is not chosen: a different one keeps the table each day.
  const reader = cfg.council[dayIndex(cfg.council.length)];
  let spreadId = cfg.defaultSpread;
  let allowReversed = cfg.reversals;
  let wish = "";
  const fanSize = (id) => Math.max(13, (spreadOf(id).count || 3) + 5);
  let fanDeck = [];
  let picked = []; // { card, reversed }
  let turned = new Set();
  let entered = false;
  let phase = "table"; // table | ask | pick | turn | verse | reading | gallery
  let side = lang === "en" ? "en" : "fa";
  let reading = null;
  let readingLoading = false;
  let followUpSent = false;
  let followUpLoading = false;
  let followUpReply = null;
  let menuOpen = false;
  let galleryGroup = "all";
  let inspected = null;
  let abortCtrl = null;
  let disposed = false;
  let shuffling = false;
  let lastTurned = -1;
  let shuffleTimer = 0;
  const turnTimers = [];

  const moon = getMoonPhase();
  const audio = createAmbientAudio(cfg.music);
  const root = roomRoot(container, cfg.id);
  root.classList.add(cfg.theme === "gold" ? "oh-theme-tarot" : "oh-theme-avalon");
  const kit = bookKit({ cmd, ctx });
  const fx = tableFx(root, { theme: cfg.theme, choose: (i) => pickIdx(i), back: cfg.back, poses: reader.poses });
  const fa = () => (lang === "both" ? langDefault === "fa" : lang === "fa");
  const t = (en, ir) => (fa() ? ir : en);
  const num = (n) => (fa() ? faDigits(n) : String(n));
  function spreadOf(id) {
    return cfg.spreads.find((s) => s.id === id) || cfg.spreads[2];
  }
  const sp = () => spreadOf(spreadId);
  const C = cfg.card;
  const cardName = (e, f = fa()) => C.name(e.card, f) + (e.reversed ? (f ? " (وارونه)" : " (reversed)") : "");

  function resetTable(newSpreadId = spreadId, ask = false) {
    abortCtrl?.abort();
    spreadId = newSpreadId;
    fanDeck = shuffle(cfg.deck).slice(0, fanSize(newSpreadId));
    picked = [];
    turned = new Set();
    fx.reset();
    lastTurned = -1;
    turnTimers.splice(0).forEach(clearTimeout);
    reading = null;
    readingLoading = false;
    followUpSent = false;
    followUpReply = null;
    menuOpen = false;
    if (ask) {
      phase = "ask";
      shuffling = false;
      clearTimeout(shuffleTimer);
      render();
    } else {
      phase = "pick";
      startShuffle();
    }
  }
  function startShuffle() {
    shuffling = true;
    fx.deal();
    render();
    clearTimeout(shuffleTimer);
    shuffleTimer = setTimeout(() => {
      if (disposed) return;
      shuffling = false;
      render();
    }, 2300);
  }

  // What the reader says now: one short line, in the reader's language.
  function readerLine() {
    const n = sp().count;
    const rem = n - picked.length;
    if (!entered) return t("Touch the seal to enter", "مُهر را لمس کن و وارد شو");
    if (phase === "table") return t(`Good evening. Touch the cloth and I will lay out the cards.`, "شب بخیر. پارچهٔ میز را لمس کن تا کارت‌ها را بچینم.");
    if (phase === "ask") return t("How many cards shall I lay out? Touch a seal.", "چند کارت برایت بچینم؟ یکی از مُهرها را لمس کن.");
    if (shuffling) return t("Let me shuffle them for you. Hold your question in mind.", "بگذار برایت بُر بزنم. پرسشت را در دل نگه دار.");
    if (phase === "pick") {
      if (!picked.length) return t(`Run your finger along the cards and choose ${n === 1 ? "one" : n}. Or touch me, and I will choose.`, `انگشتت را روی کارت‌ها بکش و ${n === 1 ? "یک" : faDigits(n)} کارت برگزین. یا مرا لمس کن تا من برگزینم.`);
      return rem === 1 ? t("A good choice. Just one more.", "انتخاب خوبی بود. فقط یکی دیگر.") : t(`A good choice. ${rem} more.`, `انتخاب خوبی بود. ${faDigits(rem)} کارت دیگر.`);
    }
    if (lastTurned >= 0 && turned.has(lastTurned)) {
      const e = picked[lastTurned];
      const all = turned.size === picked.length;
      return `${cardName(e)}: ${C.key(e, fa()).split(/[,;،]/)[0].trim()}.` + (all ? t(" Let us open the book.", " بیا کتاب را بگشاییم.") : "");
    }
    return t("These cards are yours. Touch each to turn it, or touch me.", "این کارت‌ها مال توست. هر کدام را لمس کن تا برگردد، یا مرا لمس کن.");
  }

  function pickIdx(i) {
    if (shuffling || phase !== "pick") return;
    const card = fanDeck[i];
    if (!card) return;
    const existing = picked.findIndex((p) => p.card.id === card.id);
    if (existing !== -1) picked.splice(existing, 1);
    else if (picked.length < sp().count) {
      fx.pick(i, picked.length);
      picked.push({ card, reversed: allowReversed ? Math.random() < 0.3 : false });
      if (picked.length === sp().count) phase = "turn";
    }
    render();
  }
  function turnOne(i) {
    if (phase === "pick") {
      if (picked[i] && !shuffling) {
        picked.splice(i, 1);
        render();
      }
      return;
    }
    if (phase !== "turn" || turned.has(i) || !picked[i]) return;
    turned.add(i);
    lastTurned = i;
    fx.turn(i, C.major(picked[i].card));
    render();
    if (turned.size === picked.length) {
      fetchReading();
      turnTimers.push(setTimeout(() => {
        if (disposed || phase !== "turn") return;
        phase = "verse";
        kit.turnFwd();
        render();
      }, 2400));
    }
  }

  async function fetchReading() {
    if (!picked.length) return;
    abortCtrl?.abort();
    abortCtrl = new AbortController();
    readingLoading = true;
    reading = null;
    followUpSent = false;
    followUpReply = null;
    try {
      const data = await requestOracle(request, cfg.api, cfg.payload({ picked, spread: sp(), wish: wish.trim(), moon }), abortCtrl.signal);
      if (disposed) return;
      reading = {
        live: Boolean(data.live),
        omenEn: data.omenEn || data.omen || sp().name,
        omenFa: data.omenFa || sp().nameFa,
        readingEn: data.readingEn || data.reading || "",
        readingFa: data.readingFa || "",
      };
      if (!reading.readingEn && !reading.readingFa) reading = cfg.fallback(picked);
    } catch (err) {
      if (disposed || err?.name === "AbortError") return;
      reading = cfg.fallback(picked);
    } finally {
      if (!disposed) {
        readingLoading = false;
        if (phase === "verse" || phase === "reading") render();
      }
    }
  }
  async function sendFollowUp(question) {
    if (!picked.length || !reading?.live) return;
    abortCtrl?.abort();
    abortCtrl = new AbortController();
    followUpLoading = true;
    render();
    try {
      const data = await requestOracle(
        request,
        cfg.api,
        cfg.payload({ picked, spread: sp(), wish: wish.trim(), moon, question: question.trim(), prior: reading.readingEn || reading.readingFa }),
        abortCtrl.signal,
      );
      if (disposed) return;
      followUpSent = true;
      followUpReply = { replyEn: data.replyEn || data.reply || "", replyFa: data.replyFa || "" };
    } catch (err) {
      if (disposed || err?.name === "AbortError") return;
      followUpSent = true;
      const last = picked[picked.length - 1].card;
      followUpReply = { replyEn: C.question(last, false), replyFa: C.question(last, true) };
    } finally {
      if (!disposed) {
        followUpLoading = false;
        render();
      }
    }
  }

  // ---- The scene ----------------------------------------------------------
  function readerArt() {
    const rest = !entered || shuffling || phase === "ask" || phase === "table" ? "idle" : phase === "pick" || (phase === "turn" && !turned.size) ? "offer" : "speak";
    const still = reader.poses && rest !== "idle" ? `${reader.poses}-${rest}.webp` : reader.img;
    return `<div class="tfx-stage oh-reader-stage"><div class="tfx-stage-art oh-reader" role="img" aria-label="${esc(t(reader.nameEn, reader.nameFa))}" data-poses="${esc(reader.poses)}" ${cmd}="reader" style="background-image:url('${esc(still)}')">
      ${moonHtml(moon, reader.moonAt)}
    </div>
      ${reader.candle ? `<span class="tfx-candle-hot" ${cmd}="reset" role="button" tabindex="0" aria-label="${t("Start again", "از نو")}" style="left:${reader.candle[0]}%;top:${reader.candle[1]}%"><span class="tfx tfx-loop tfx-flame" aria-hidden="true" style="--fx-n:16;--fx-ms:1500ms;background-image:url('assets/art/fx/candle-flame.webp')"></span></span>` : ""}</div>`;
  }
  function tableOver() {
    if (!entered) return portalHtml({ theme: cfg.theme, cmd, fa: fa(), say: "", label: t("Touch the seal to enter", "مُهر را لمس کن و وارد شو") });
    if (phase === "ask")
      return `<div class="tfx-answers oh-seals" ${fa() ? 'dir="rtl"' : ""}>${cfg.spreads
        .map(
          (s, i) => `<div class="tfx-answer" role="button" tabindex="0" style="--i:${i}" ${cmd}="spread/${s.id}">
            <span class="tfx-answer-seal">${sealHtml(cfg.theme)}<b>${num(s.count)}</b></span>
            <span class="tfx-answer-name">${esc(t(s.name, s.nameFa))}</span></div>`,
        )
        .join("")}</div>`;
    if (phase !== "pick" && phase !== "turn") return "";
    const s = sp();
    const slots = s.positions
      .map((pos, idx) => {
        const e = picked[idx];
        if (!e) return `<article class="tfx-slot is-empty"><div class="tfx-slot-art">${sealHtml(cfg.theme)}<span class="tfx-slot-n">${num(idx + 1)}</span></div></article>`;
        const open = turned.has(idx);
        return `<article class="tfx-slot ${open ? "is-open" : "is-filled"}">
          <div class="tfx-slot-art oh-drawn-art" ${cmd}="turn/${idx}" data-slot="${idx}" role="button" tabindex="0" aria-label="${esc(open ? cardName(e) : t("Face-down card", "کارت پشت‌رو"))}">
            ${open || phase === "pick" ? "" : auraHtml(cfg.theme)}
            <img class="${open && e.reversed ? "reversed" : ""}" src="${open ? cfg.cardSrc(e.card) : cfg.back}" alt="">
          </div></article>`;
      })
      .join("");
    const fan =
      phase === "pick"
        ? `<div class="tfx-arc oh-fan">${shuffling ? swirlHtml(cfg.theme) : ""}${fanDeck
            .map((c, idx) => {
              const isPicked = picked.some((p) => p.card.id === c.id);
              return `<button type="button" class="oh-fan-card ${isPicked ? "picked" : ""}" ${cmd}="pick/${idx}" data-idx="${idx}" style="${arcStyle(idx, fanDeck.length)}" ${isPicked ? 'tabindex="-1" aria-hidden="true"' : ""} aria-label="${t("Card " + (idx + 1), "کارت " + faDigits(idx + 1))}"><img src="${cfg.back}" alt=""></button>`;
            })
            .join("")}</div>`
        : "";
    return `<div class="oh-table oh-table-${phase}" style="--n:${s.count}"><div class="tfx-slots oh-slots" ${fa() ? 'dir="rtl"' : ""}>${slots}</div>${fan}</div>`;
  }
  function sceneView() {
    const over = tableOver();
    const menu = kit.menu({
      fa: fa(),
      here: cfg.id,
      groups: [
        [
          t("Sound & look", "صدا و نما"),
          [
            ["music", "note", t(cfg.musicName.en, cfg.musicName.fa), audio.isPlaying() ? t("On", "روشن") : t("Off", "خاموش"), audio.isPlaying()],
            ["lang/cycle", "next", t("Language", "زبان"), lang === "both" ? "EN · فا" : lang === "fa" ? "فارسی" : "English"],
            cfg.reversals ? ["toggleRev", "star", t("Reversed cards", "کارت‌های وارونه"), allowReversed ? t("On", "روشن") : t("Off", "خاموش"), allowReversed] : null,
          ],
        ],
        [t(cfg.name.en, cfg.name.fa), [["gallery", "book", t(cfg.galleryName.en, cfg.galleryName.fa)], entered && phase !== "table" ? ["reset", "back", t("Start over", "از نو")] : null, reading ? ["toVerse", "star", t("Return to your cards", "بازگشت به کارت‌هایت")] : null]],
      ],
    });
    // The pick and turn happen on the cloth over the painting, so the
    // painting is not dimmed then; the portal and the seals dim it.
    const dim = !entered || phase === "ask";
    return kit.scene({
      fa: fa(),
      label: t(reader.nameEn, reader.nameFa),
      img: reader.img,
      wide: reader.wide || "",
      touch: entered && phase === "table" ? reader.touch : null,
      touchLabel: t("Touch the cloth", "پارچهٔ میز را لمس کن"),
      cueHtml: `<span class="tfx-said">${esc(readerLine())}</span>`,
      cueCls: "tfx-say",
      wish,
      menuOpen,
      menu,
      inner: readerArt(),
      over,
      overCls: dim ? "" : "is-clear",
      busy: shuffling,
      cls: `oh-cards is-${entered ? phase : "outside"}`,
    });
  }

  // ---- The book -----------------------------------------------------------
  function verseView() {
    const s = sp();
    const isEn = side === "en";
    const T = (en, ir) => (isEn ? en : ir);
    const plate = picked
      .map((e, i) => `<figure class="oh-plate-card"><img class="${e.reversed ? "reversed" : ""}" src="${cfg.cardSrc(e.card)}" alt="${esc(C.name(e.card, false))}"><figcaption>${esc(t(s.positions[i].en, s.positions[i].fa))}</figcaption></figure>`)
      .join("");
    const left = `<div class="fg-sp-art oh-plate" style="--n:${picked.length}">${plate}</div>
      ${kit.caption({ title: t(s.name, s.nameFa), small: t(reader.nameEn, reader.nameFa), next: t("Interpret", "تعبیر"), nextCmd: "toReading" })}`;
    const entries = picked
      .map((e, i) => {
        const f = !isEn;
        const detail = picked.length <= 3 ? `<p class="oh-cd-detail">${esc(C.detail(e.card, f))}</p>` : "";
        return `<section class="oh-cd"><h3>${esc(T(s.positions[i].en, s.positions[i].fa))}</h3><p class="oh-cd-name"><b>${esc(cardName(e, f))}</b>${C.sub(e.card, f) ? ` · <i>${esc(C.sub(e.card, f))}</i>` : ""}</p><p class="oh-cd-key">${esc(C.key(e, f))}</p>${detail}</section>`;
      })
      .join("");
    const right = `${kit.ribbon(side)}
     <div class="fg-sp-head"><span>${esc(T(cfg.book.en, cfg.book.fa))}</span><span>${esc(T(s.name, s.nameFa))}</span></div>
     <div class="fg-sp-poem oh-cd-list">${entries}</div>`;
    return kit.spread({ fa: fa(), label: t(s.name, s.nameFa), back: "toScene", backLabel: t("Back to the table", "بازگشت به میز"), left, right, rightLang: isEn ? "en" : "fa" });
  }
  function readingView() {
    const s = sp();
    const first = picked[0];
    return kit.readingSpread({
      fa: fa(),
      lang,
      reading,
      loading: readingLoading,
      wish,
      title: t(s.name, s.nameFa),
      quote: { fa: lang === "en" ? [] : [cardName(first, true) + " · " + C.key(first, true)], en: lang === "fa" ? [] : [cardName(first, false) + " · " + C.key(first, false)] },
      vig: picked.slice(0, 5).map((e) => `<img class="oh-vig-card ${e.reversed ? "reversed" : ""}" src="${cfg.cardSrc(e.card)}" alt="">`).join(""),
      book: t(cfg.book.en, cfg.book.fa),
      folio: (first?.card.id || 1) * 2 + 10,
      back: "toVerse",
      followUpSent,
      followUpLoading,
      followUpReply,
      askLabel: t(cfg.ask.en, cfg.ask.fa),
      askPlaceholder: t("Which card should I watch most closely?", "به کدام کارت بیشتر بنگرم؟"),
      askSend: t(cfg.askSend.en, cfg.askSend.fa),
      offline: t("From the written notes to these cards; the live reader was away.", "از یادداشت‌های نوشته‌شدهٔ این کارت‌ها؛ تعبیر زنده در دسترس نبود."),
      again: t("Gather the cards and begin again", "کارت‌ها را جمع کن و از نو آغاز کن"),
    });
  }
  // The whole deck as the book's plates: groups down the left page, cards
  // on the right; touching one reads it on the left.
  function galleryView() {
    const list = cfg.deck.filter((c) => galleryGroup === "all" || C.group(c) === galleryGroup);
    const c = inspected;
    const left = c
      ? `${kit.band(esc(C.numeral(c)))}
        <div class="oh-gl-card"><img src="${cfg.cardSrc(c)}" alt=""><div><p class="oh-cd-name"><b>${esc(C.name(c, fa()))}</b></p>${C.sub(c, fa()) ? `<p class="oh-cd-sub">${esc(C.sub(c, fa()))}</p>` : ""}<p class="oh-cd-key">${esc(C.key({ card: c, reversed: false }, fa()))}</p><p class="oh-cd-detail">${esc(C.detail(c, fa()))}</p></div></div>`
      : `${kit.band(t("Contents", "فهرست"))}
        <div class="oh-ix-realms">${cfg.groups.map((g) => kit.btn("group/" + g.id, `<span>${esc(t(g.en, g.fa))}</span>`, "oh-ix-realm", `aria-pressed="${galleryGroup === g.id}"`)).join("")}</div>`;
    const right = `${kit.band(t(cfg.galleryName.en, cfg.galleryName.fa))}
      <div class="fg-sp-scroll oh-gl-grid">${list.map((x) => kit.btn("inspect/" + x.id, `<img loading="lazy" decoding="async" src="${cfg.cardSrc(x)}" alt=""><small>${esc(C.name(x, fa()))}</small>`, "oh-gl-item", `aria-pressed="${inspected?.id === x.id}"`)).join("")}</div>`;
    return kit.spread({ fa: fa(), label: t(cfg.galleryName.en, cfg.galleryName.fa), back: c ? "closeInspect" : "toScene", left, right, leftCls: "fg-rd-page oh-ix-page", rightCls: "fg-rd-page oh-ix-page", cls: "fg-sp-reading oh-ix oh-gl" });
  }

  function render() {
    setRootLang(root, fa());
    root.dataset.stage = phase;
    const scroll = root.querySelector(".fg-sp-scroll")?.scrollTop || 0;
    root.innerHTML = phase === "verse" ? verseView() : phase === "reading" ? readingView() : phase === "gallery" ? galleryView() : sceneView();
    if ((phase === "reading" || phase === "gallery") && scroll) root.querySelector(".fg-sp-scroll")?.scrollTo(0, scroll);
    if (phase !== "verse" && phase !== "reading" && phase !== "gallery") fx.after();
  }
  function toTable() {
    turnTimers.splice(0).forEach(clearTimeout);
    menuOpen = false;
    if (reading || readingLoading || turned.size) {
      // Leaving the book closes the reading: the table is laid fresh.
      phase = "table";
      picked = [];
      turned = new Set();
      reading = null;
      readingLoading = false;
      abortCtrl?.abort();
      fx.reset();
    } else if (phase === "gallery") phase = picked.length ? (picked.length === sp().count ? "turn" : "pick") : "table";
    render();
  }

  const nav = wireRoom(root, {
    cmd,
    ctx,
    isHome: () => !["verse", "reading", "gallery"].includes(phase),
    onBack: () => {
      if (phase === "reading") {
        kit.turnBack();
        phase = "verse";
        render();
      } else toTable();
    },
    onWish: (v) => (wish = v),
    onAsk: (q) => sendFollowUp(q),
    onCmd: async (c, arg) => {
      if (c === "enter") {
        entered = true;
        render();
      } else if (c === "touch") {
        if (phase === "table") {
          phase = "ask";
          render();
        }
      } else if (c === "reader") {
        if (shuffling || !entered) return;
        if (phase === "table") {
          phase = "ask";
          render();
        } else if (phase === "pick") autodraw();
        else if (phase === "turn" && turned.size < picked.length) turnAll();
      } else if (c === "spread") resetTable(arg);
      else if (c === "reset") {
        nav.enter();
        resetTable(spreadId, true);
      } else if (c === "pick") pickIdx(Number(arg));
      else if (c === "turn") turnOne(Number(arg));
      else if (c === "menu") {
        menuOpen = !menuOpen;
        render();
      } else if (c === "music") {
        await audio.toggle();
        render();
      } else if (c === "toggleRev") {
        allowReversed = !allowReversed;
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
        nav.enter();
        kit.turnFwd();
        phase = "reading";
        render();
      } else if (c === "toVerse" && picked.length && turned.size === picked.length) {
        nav.enter();
        kit.turnBack();
        phase = "verse";
        menuOpen = false;
        render();
      } else if (c === "toScene" || c === "again") toTable();
      else if (c === "reread") fetchReading().then(() => render());
      else if (c === "gallery") {
        nav.enter();
        menuOpen = false;
        inspected = null;
        phase = "gallery";
        render();
      } else if (c === "group") {
        galleryGroup = arg;
        render();
      } else if (c === "inspect") {
        inspected = cfg.deck.find((x) => x.id === Number(arg)) || null;
        render();
      } else if (c === "closeInspect") {
        inspected = null;
        render();
      }
    },
  });
  function autodraw() {
    if (shuffling || phase !== "pick") return;
    const pool = shuffle(fanDeck.map((_, i) => i).filter((i) => !picked.some((p) => p.card.id === fanDeck[i].id)));
    while (picked.length < sp().count && pool.length) {
      const i = pool.shift();
      fx.pick(i, picked.length);
      picked.push({ card: fanDeck[i], reversed: allowReversed ? Math.random() < 0.3 : false });
    }
    if (picked.length === sp().count) phase = "turn";
    render();
  }
  function turnAll() {
    picked
      .map((_, i) => i)
      .filter((i) => !turned.has(i))
      .forEach((i, k) => turnTimers.push(setTimeout(() => !disposed && turnOne(i), k * 700)));
  }
  root.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const el = e.target.closest(`[role="button"][${cmd}]`);
    if (!el) return;
    e.preventDefault();
    el.click();
  });

  render();

  return () => {
    disposed = true;
    clearTimeout(shuffleTimer);
    turnTimers.forEach(clearTimeout);
    abortCtrl?.abort();
    audio.stop();
    fx.reset();
    nav.dispose();
    root.remove();
  };
}

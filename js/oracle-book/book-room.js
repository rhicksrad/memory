// The other oracle rooms, built to the Hafez book's standard (hafez.css).
//
// Each room is three things, as Hafez is:
//  1. One scene, edge to edge. The painting fills the screen and the object
//     in it (the astrolabe, the Masnavi, the coins, the reader's table) is
//     what you touch. Nothing is drawn over the art but a shadow along the
//     bottom with the cue, the optional intention and two gold marks.
//  2. A spread of a book: the verse, the hexagram or the cards on two cream
//     pages.
//  3. The reading as the next spread, typeset: a head band, the omen, an
//     illuminated initial, the key lines between gold rules, folios, and the
//     one question set as back matter.
// The stage is drawn for landscape; on an upright phone hafez.css turns it on
// its side, so it reads correctly once the phone is turned.
//
// The rooms reuse the Hafez classes (fg-*), so the two always look alike, and
// add only what Hafez does not have (book-room.css).

import { esc, splitParas } from "./shared.js";

const PATHS = {
  back: "M19 12H4m7-7-7 7 7 7",
  next: "M4 12h16m-7-7 7 7-7 7",
  x: "m5 5 14 14 M5 19 19 5",
  burger: "M4 7h16M4 12h16M4 17h16",
  note: "M9 17V5l12-3v12 M9 6v11a3.6 2.9 0 1 1-1-2 M21 3v11a3.6 2.9 0 1 1-1-2",
  book: "M12 6q-5-4-10-2v15q5-2 10 2 5-4 10-2V4q-5-2-10 2v15",
  star: "M12 1q0 11 11 11-11 0-11 11 0-11-11-11 11 0 11-11Z",
};
export const icon = (k) =>
  `<svg aria-hidden="true" class="fg-icon fg-${k}" viewBox="0 0 24 24" width="20" height="20"><path d="${PATHS[k]}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

export const faDigits = (n) => String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[d]);

// One room's helpers. `cmd` is the room's command attribute (data-kh, …).
export function bookKit({ cmd, ctx = {} }) {
  const btn = (c, label, cls = "", attr = "") =>
    `<button type="button" class="${cls}" ${cmd}="${c}" ${attr}>${label}</button>`;

  // The way in. `img` is the room's painting (960×560); `wide` its outpainted
  // 2.4:1 version when there is one. `touch` is [left, top, width, height] in
  // % of the painting: the object you touch. `inner` is laid over the painting
  // (the reader's poses, the moon); `over` comes up over the dimmed scene.
  // A custom property's url() resolves against the stylesheet that reads it,
  // so the painting's address is made absolute first.
  const abs = (u) => {
    try {
      return new URL(u, document.baseURI).href;
    } catch {
      return u;
    }
  };
  function scene({ fa, label, img, wide = "", touch, touchLabel, touchCmd = "touch", cue = "", cueHtml = "", cueCls = "", wish, wishLabel, wishCmd = "wish", menuOpen, menu = "", inner = "", over = "", overCls = "", busy = false, cls = "" }) {
    const t = (en, ir) => (fa ? ir : en);
    const exit = ctx.close
      ? btn("exit", icon("back"), "fg-sp-icon", `aria-label="${t("Back to the book", "بازگشت به کتاب")}"`)
      : ctx.switchOracle
        ? btn("exit", icon("back"), "fg-sp-icon", `aria-label="${t("Back to Hafez", "بازگشت به حافظ")}"`)
        : "<span></span>";
    return `<div class="fg-sp-stage fg-op oh-op${busy ? " is-busy" : ""} ${cls}" role="dialog" aria-label="${esc(label)}">
    <div class="fg-op-main">
     <div class="fg-op-canvas oh-op-canvas${wide ? " has-wide" : ""}" style="--fill:url('${esc(abs(img))}')${wide ? `;background-image:url('${esc(wide)}')` : ""}">
      <div class="fg-op-scene oh-op-scene"><img src="${esc(img)}" alt="" draggable="false">${inner}${touch && !over ? `<button type="button" class="fg-op-touch" ${cmd}="${touchCmd}" style="left:${touch[0]}%;top:${touch[1]}%;width:${touch[2]}%;height:${touch[3]}%" aria-label="${esc(touchLabel)}"></button>` : ""}</div>
     </div>
     ${over ? `<div class="oh-op-over ${overCls}">${over}</div>` : ""}
    </div>
    <div class="fg-op-bar">${exit}<p class="fg-op-cue ${cueCls}" role="status">${cueHtml || esc(cue)}</p>${wishCmd ? `<form class="fg-op-wish" ${cmd}-form="${wishCmd}"><input dir="auto" name="wish" maxlength="380" autocomplete="off" value="${esc(wish)}" placeholder="${t("Your intention · optional", "نیت تو · اختیاری")}" aria-label="${esc(wishLabel || t("Your intention, optional. Written words go to the AI reader.", "نیت تو، اختیاری. نوشته‌ات برای تعبیر به هوش مصنوعی می‌رسد."))}"></form>` : ""}${btn("menu", icon(menuOpen ? "x" : "burger"), "fg-sp-icon fg-op-menu", `aria-label="${t("Menu", "منو")}" aria-expanded="${!!menuOpen}"`)}</div>
    ${menuOpen ? menu : ""}
   </div>`;
  }

  // Everything that isn't the scene: the other oracles, sound, language and
  // the room's own index. `rows` are [cmd, iconKey, label, em?].
  function menu({ fa, here, groups }) {
    const t = (en, ir) => (fa ? ir : en);
    const oracles = (ctx.oracles || []).filter((o) => o.id !== here);
    const row = ([c, i, label, em, pressed]) =>
      btn(c, icon(i) + `<span>${esc(label)}</span>${em != null ? `<em>${esc(em)}</em>` : ""}`, "fg-menu-row", pressed != null ? `aria-pressed="${pressed}"` : "");
    // The host page's own controls (help, favourite, language, home) when
    // the scene covers them.
    const page = (ctx.page || []).map((p, i) => [p, i]).filter(([p]) => document.querySelector(p.selector));
    return `<div class="fg-menu" role="dialog" aria-label="${t("Menu", "منو")}">
   <div class="fg-menu-sheet">
    ${page.length ? `<h2>${t("This page", "این صفحه")}</h2>${page.map(([p, i]) => row(["page/" + i, p.icon || "next", t(p.en, p.fa)])).join("")}` : ""}
    ${oracles.length ? `<h2>${t("Other oracles", "فال‌های دیگر")}</h2><div class="fg-menu-oracles">${oracles.map((o) => btn("oracle/" + o.id, `<i style="--dot:${o.accent}"></i><span>${o.en}</span><b lang="fa">${o.fa}</b>`, "fg-menu-oracle")).join("")}</div>` : ""}
    ${groups.map(([title, rows]) => `<h2>${esc(title)}</h2>${rows.filter(Boolean).map(row).join("")}`).join("")}
   </div></div>`;
  }

  // Which way the page is turning on the next draw: "fwd", "back" or "".
  let turn = "";
  const turning = () => {
    const c = turn ? " fg-turn-" + turn : "";
    turn = "";
    return c;
  };
  let inked = "";
  const band = (inner, lang = "") => `<div class="fg-rd-band"><i></i><span${lang}>${inner}</span><i></i></div>`;

  // A spread of the book. `left` and `right` are whole <section>s' insides.
  function spread({ fa, label, back = "back", backLabel, left, right, leftCls = "", rightCls = "", rightLang, cls = "" }) {
    const t = (en, ir) => (fa ? ir : en);
    const rl = rightLang || (fa ? "fa" : "en");
    return `<div class="fg-sp-stage ${cls}${turning()}" role="dialog" aria-label="${esc(label)}">
   <div class="fg-sp-controls">${btn(back, icon("back"), "fg-sp-icon", `aria-label="${esc(backLabel || t("Back", "بازگشت"))}"`)}</div>
   <div class="fg-spread" dir="ltr">
    <section class="fg-sp-left ${leftCls}" dir="${t("ltr", "rtl")}" lang="${t("en", "fa")}">${left}</section>
    <section class="fg-sp-right ${rightCls}" dir="${rl === "fa" ? "rtl" : "ltr"}" lang="${rl}">${right}</section>
   </div></div>`;
  }

  // The verse page's language ribbon, and the half-lines set two to a row
  // as a printed Divan sets them (EN: line over its sound guide).
  const ribbon = (side) =>
    btn(side === "en" ? "side/fa" : "side/en", side === "en" ? "فا" : "EN", "fg-sp-ribbon", `aria-label="${side === "en" ? "فارسی" : "English"}"`);
  function verseRows({ side, fa = [], en = [], say = [] }) {
    const rows = [];
    for (let i = 0; i < fa.length; i += 2) rows.push([i, i + 1].filter((k) => k < fa.length));
    if (side === "fa")
      return rows.map((r) => `<div class="fg-sp-bayt">${r.map((k) => `<span class="fg-sp-say"><span lang="fa" dir="rtl">${esc(fa[k])}</span></span>`).join("")}</div>`).join("");
    return rows
      .map((r) => `<div class="fg-sp-en">${r.map((k) => `<span class="fg-sp-say"><span>${esc(en[k] || "")}</span>${say[k] ? `<small>${esc(say[k])}</small>` : ""}</span>`).join("")}</div>`)
      .join("");
  }

  // The commentary language switch, set in type: EN · فارسی · Both.
  function langBar(lang) {
    return `<div class="fg-bilingual-bar" role="group">${btn("lang/en", "EN", "", `aria-pressed="${lang === "en"}" dir="ltr"`)}${btn("lang/fa", "فارسی", "", `aria-pressed="${lang === "fa"}" lang="fa" dir="rtl"`)}${btn("lang/both", `<span>Both</span><span class="fg-bi-dot" aria-hidden="true">·</span><span lang="fa" dir="rtl">دوزبانه</span>`, "", `aria-pressed="${lang === "both"}"`)}</div>`;
  }

  // The reading spread. `reading` is { live, omenEn, omenFa, readingEn,
  // readingFa }. `quote` is { fa:[], en:[] }, the lines set between rules on
  // the left page. `vig` is a small picture for the foot of the left page.
  function readingSpread(o) {
    const { fa, lang, reading, loading, wish, title, quote, vig = "", book, folio = 1, back = "toVerse", followUpSent, followUpLoading, followUpReply, askLabel, askPlaceholder, askSend, offline, again, problem = false } = o;
    const t = (en, ir) => (fa ? ir : en);
    const key = (reading ? (reading.readingEn || reading.readingFa || "").slice(0, 40) : "wait") + "/" + lang + "/" + (followUpReply ? 1 : 0);
    const fresh = key !== inked;
    inked = key;
    const en = splitParas(reading?.readingEn);
    const faP = splitParas(reading?.readingFa);
    const has = { en: en.length > 0, fa: faP.length > 0 };
    const mode = has.en && has.fa ? lang : has.fa ? "fa" : "en";
    const paras = mode === "fa" ? faP : en;
    const p = (text, f, cls = "") => `<p class="${cls}" lang="${f ? "fa" : "en"}" dir="${f ? "rtl" : "ltr"}">${esc(text)}</p>`;
    const omenEn = reading?.omenEn || "";
    const omenFa = reading?.omenFa || "";
    const omen = mode === "both" ? (fa ? omenFa || omenEn : omenEn || omenFa) : mode === "fa" ? omenFa || omenEn : omenEn || omenFa;
    // The lead paragraph sits on the left page behind the initial; the rest
    // run on across the gutter.
    let lead = "";
    let rest = "";
    const close = (list, f) =>
      list.map((s, i) => `${i === list.length - 1 && list.length > 1 ? `<h2 lang="${f ? "fa" : "en"}" dir="${f ? "rtl" : "ltr"}">${f ? "با خودت ببر" : "Take this with you"}</h2>` : ""}${p(s, f)}`);
    if (reading && !loading) {
      if (mode === "both") {
        lead = p(fa ? faP[0] : en[0], fa, "fg-rd-lead") + p(fa ? en[0] : faP[0], !fa, "fg-rd-alt");
        rest = `<div class="fg-bilingual-cols"><div class="fg-bi-col" lang="en" dir="ltr">${close(en, false).slice(1).join("")}</div><div class="fg-bi-col" lang="fa" dir="rtl">${close(faP, true).slice(1).join("")}</div></div>`;
      } else {
        const f = mode === "fa";
        lead = paras.length ? p(paras[0], f, "fg-rd-lead") : "";
        rest = `<div class="fg-commentary-single" lang="${f ? "fa" : "en"}" dir="${f ? "rtl" : "ltr"}">${close(paras, f).slice(1).join("")}</div>`;
      }
    }
    const quoteHtml = quote && (quote.fa?.length || quote.en?.length)
      ? `<blockquote class="fg-rd-quote">${quote.fa?.length ? `<p lang="fa" dir="rtl">${quote.fa.map(esc).join("<br>")}</p>` : ""}${quote.en?.length ? `<p lang="en" dir="ltr">${quote.en.map(esc).join(" ")}</p>` : ""}</blockquote>`
      : "";
    const replyHtml = followUpReply
      ? (() => {
          const rEn = followUpReply.replyEn || "";
          const rFa = followUpReply.replyFa || "";
          const m = rEn && rFa ? mode : rFa ? "fa" : "en";
          const body = m === "both" ? p(rEn, false) + p(rFa, true) : p(m === "fa" ? rFa : rEn, m === "fa");
          return `<h2 class="oh-rd-sub">${t("The last word", "آخرین سخن")}</h2><div class="fg-commentary-single oh-rd-reply">${body}</div>`;
        })()
      : "";
    const ask =
      reading?.live && !followUpSent && !loading
        ? `<form class="fg-rd-ask" ${cmd}-form="ask">
       <label class="fg-input"><span>${esc(askLabel)}</span>
        <textarea dir="auto" maxlength="380" name="question" rows="2" required placeholder="${esc(askPlaceholder)}" ${followUpLoading ? "readonly" : ""}></textarea></label>
       ${problem ? `<p role="alert">${t("No answer came through. Try again.", "پاسخ نرسید. دوباره بپرس.")}</p>` : ""}
       <div class="fg-tools"><button type="submit" class="fg-rd-send" ${followUpLoading ? "disabled" : ""}>${followUpLoading ? t("Listening…", "گوش می‌دهد…") : esc(askSend)}</button></div>
      </form>`
        : "";
    const waiting = `<p class="oh-rd-wait" role="status"><span class="oh-ink-dots" aria-hidden="true"><i></i><i></i><i></i></span>${t("The ink is still wet. The reading is being written…", "مرکب هنوز تر است. تعبیر در حال نوشته شدن است…")}</p>`;
    const head = t("Your reading", "تعبیر تو");
    const left = `
       ${band(fa ? "تعبیر" : "your reading", fa ? ' lang="fa" dir="rtl"' : "")}
       <div class="fg-rd-body">
        <h1 class="fg-rd-title">${t("Your reading of", "تعبیرِ")} <b>${esc(title)}</b></h1>
        ${wish ? `<p class="fg-rd-wish" dir="auto">${esc(wish)}</p>` : ""}
        ${omen && omen !== title ? p(omen, mode === "fa" || (mode === "both" && fa), "fg-rd-omen") : ""}
        ${lead}
        ${quoteHtml}
        ${vig ? `<div class="fg-rd-vig oh-rd-vig" aria-hidden="true">${vig}</div>` : ""}
       </div>
       <div class="fg-rd-foot"><span lang="fa">${faDigits(folio)}</span><span>${esc(book)}</span></div>
       ${btn(back, "", "fg-rd-corner", `aria-label="${t("Turn back a page", "ورق را برگردان")}"`)}`;
    const right = `
       ${band(`<span lang="en" dir="ltr">for you</span> · <span lang="fa" dir="rtl">برای تو</span>`)}
       <div class="fg-sp-scroll"><article class="fg-paper fg-story fg-rd-text">
        ${has.en && has.fa && !loading ? langBar(mode) : ""}
        ${loading || !reading ? waiting : rest}
        ${reading && !loading ? `<span class="fg-rd-tail" aria-hidden="true"></span>` : ""}
        ${reading && !loading && !reading.live ? `<p class="fg-rd-note">${esc(offline)} ${btn("reread", t("Ask again", "دوباره بپرس"), "fg-rd-link")}</p>` : ""}
        ${replyHtml}
        ${ask}
        ${reading && !loading ? `<p class="oh-rd-again">${btn("again", esc(again), "fg-rd-link")}</p>` : ""}
        <small class="fg-rd-colophon">${t("An imagined reading", "تعبیری خیالی")} · ${reading?.live ? t("AI interpretation", "تعبیر هوش مصنوعی") : t("Written guide", "راهنمای نوشته")}</small>
       </article></div>
       <div class="fg-rd-foot"><span>${esc(head)}</span><span lang="fa">${faDigits(folio + 1)}</span></div>`;
    return `<div class="fg-sp-stage fg-sp-reading${fresh ? " fg-inked" : ""}${turning()}" role="dialog" aria-label="${esc(head)}">
     <div class="fg-sp-controls">${btn(back, icon("back"), "fg-sp-icon", `aria-label="${t("Back", "بازگشت")}"`)}</div>
     <div class="fg-spread" dir="ltr">
      <section class="fg-sp-left fg-rd-page" dir="${t("ltr", "rtl")}" lang="${t("en", "fa")}">${left}</section>
      <section class="fg-sp-right fg-sp-text fg-rd-page" dir="${mode === "fa" ? "rtl" : "ltr"}" lang="${mode === "fa" ? "fa" : "en"}">${right}</section>
     </div></div>`;
  }

  // The caption under a picture page, with the mark that turns the page.
  function caption({ title, small, next, nextCmd = "next", prev = "" }) {
    return `<div class="fg-sp-caption"><div><b>${esc(title)}</b>${small ? `<small>${esc(small)}</small>` : ""}</div>
     <div class="fg-sp-turn">${prev}${next ? btn(nextCmd, `<span>${esc(next)}</span>` + icon("next"), "fg-sp-next") : ""}</div></div>`;
  }

  return {
    btn,
    scene,
    menu,
    spread,
    band,
    ribbon,
    verseRows,
    readingSpread,
    caption,
    turnFwd: () => (turn = "fwd"),
    turnBack: () => (turn = "back"),
  };
}

// The room's root: a Hafez page (.fg) in the reader's language.
export function roomRoot(container, id) {
  const root = document.createElement("section");
  root.className = `fg oh-room oh-room-${id}`;
  container.replaceChildren(root);
  return root;
}
export function setRootLang(root, fa) {
  root.lang = fa ? "fa" : "en";
  root.dir = fa ? "rtl" : "ltr";
}

// Shared behaviour for every room: the bar's intention input, the menu, the
// exit and oracle switch, and the history entry so the phone's back gesture
// steps back inside the room instead of leaving it.
export function wireRoom(root, { cmd, ctx, onCmd, onWish, onAsk, onBack, isHome }) {
  const name = cmd.replace(/^data-/, "");
  const camel = name.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
  root.addEventListener("click", (e) => {
    const b = e.target.closest(`[${cmd}]`);
    if (!b || !root.contains(b)) return;
    const [c, ...args] = b.dataset[camel].split("/");
    const arg = args.join("/");
    if (c === "exit") {
      if (ctx.close) ctx.close();
      else ctx.switchOracle?.("hafez");
      return;
    }
    if (c === "oracle") {
      ctx.switchOracle?.(arg);
      return;
    }
    if (c === "page") {
      onCmd("menu", "", b, e); // the row sits in the open menu: close it
      document.querySelector(ctx.page?.[+arg]?.selector)?.click();
      return;
    }
    onCmd(c, arg, b, e);
  });
  root.addEventListener("submit", (e) => {
    const f = e.target.closest(`[${cmd}-form]`);
    if (!f) return;
    e.preventDefault();
    const kind = f.getAttribute(`${cmd}-form`);
    if (kind === "ask") {
      const q = f.querySelector("textarea")?.value || "";
      if (q.trim()) onAsk(q);
    } else onCmd("touch", "", f, e);
  });
  root.addEventListener("input", (e) => {
    if (e.target.name === "wish") onWish(e.target.value);
  });
  const onPop = () => {
    if (!root.isConnected || isHome()) return;
    onBack();
    if (!isHome()) history.pushState({ ...history.state, oh: 1 }, "");
  };
  addEventListener("popstate", onPop);
  return {
    // Call when leaving the scene for a page of the book.
    enter() {
      if (!history.state?.oh) history.pushState({ ...history.state, oh: 1 }, "");
    },
    dispose() {
      removeEventListener("popstate", onPop);
    },
  };
}

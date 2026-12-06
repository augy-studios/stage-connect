// Page tours (docs/page-tour-spec.md). The engine is shared; each app passes
// its own pages and tours to Tour.init:
//
//   Tour.init({
//     tours: { id: { label: 'i18n key', steps: [{ el: 'selector', text: 'i18n key' }] } },
//     start: () => 'home',            // the start page, whose tour is the welcome
//     pages: { active: () => id, open: (id) => {} },
//     ready: (id) => true,            // whether a page that loads content has drawn
//   });
//
// The app fires a "pagechange" event on window after each page switch.

(function () {
  const WELCOME_KEY = "tour.welcome";
  const PAGES_KEY = "tour.pages";
  const PAD = 8;
  const M = 12;
  const EDGE = 20;
  const GAP_MIN = 36;
  const GAP_MAX = 70;
  const CARD_MIN = 220;
  const clamp = (lo, v, hi) => Math.max(lo, Math.min(v, Math.max(lo, hi)));

  let cfg = null;
  let steps = [];
  let at = 0;
  let root = null; // the layer, or true while a tour is getting ready
  let page = null;
  let began = null;
  let waiting = null;

  function seen(id) {
    try {
      const list = JSON.parse(localStorage.getItem(PAGES_KEY) || "[]");
      if (id === cfg.start()) return localStorage.getItem(WELCOME_KEY) === "done" && list.includes(id);
      return list.includes(id);
    } catch {
      return true;
    }
  }

  function markSeen(id) {
    try {
      if (id === cfg.start()) localStorage.setItem(WELCOME_KEY, "done");
      const list = JSON.parse(localStorage.getItem(PAGES_KEY) || "[]");
      if (!list.includes(id)) localStorage.setItem(PAGES_KEY, JSON.stringify([...list, id]));
    } catch {
      /* shown again next time */
    }
  }

  function visible(el) {
    if (!el || el.closest("[hidden]") || el.closest(".hidden")) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden";
  }
  const target = (s) => [...document.querySelectorAll(s.el)].find(visible) || null;

  function blocked() {
    return !!document.querySelector(".modal-backdrop:not(.hidden), .modal-overlay:not([hidden]), .name-prompt-overlay:not([hidden])");
  }

  function build() {
    root = document.createElement("div");
    root.className = "tour";
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-labelledby", "tourText");
    root.innerHTML =
      '<div class="tourHole"></div>' +
      '<svg class="tourArrow" aria-hidden="true"><defs><filter id="tourChalk"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="2.5"/></filter></defs>' +
      '<path class="tourLine" filter="url(#tourChalk)"/><path class="tourHead" filter="url(#tourChalk)"/></svg>' +
      '<button class="tourSkip" type="button"></button>' +
      '<div class="tourCard"><p id="tourText" class="tourText" aria-live="polite"></p>' +
      '<div class="tourFoot"><span class="tourDots" aria-hidden="true"></span><button class="tourNext" type="button"></button></div></div>';
    document.body.appendChild(root);
    root.querySelector(".tourSkip").textContent = t("tour.skip");
    root.querySelector(".tourSkip").addEventListener("click", end);
    root.querySelector(".tourNext").addEventListener("click", next);
    root.addEventListener("keydown", (e) => {
      if (e.key === "Escape") end();
      if (e.key === "ArrowRight") next();
    });
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
  }

  function show(i) {
    at = i;
    const el = steps[i].target;
    const tall = el.getBoundingClientRect().height > innerHeight * 0.6;
    el.scrollIntoView({ block: tall ? "start" : "center", behavior: "instant" });
    root.querySelector(".tourText").textContent = t(steps[i].text);
    root.querySelector(".tourDots").innerHTML = steps.map((_, n) => `<span${n === i ? ' class="on"' : ""}></span>`).join("");
    root.querySelector(".tourNext").textContent = i === steps.length - 1 ? t("tour.done") : t("tour.next");
    requestAnimationFrame(place);
    root.querySelector(".tourNext").focus({ preventScroll: true });
  }

  function place() {
    if (!root || root === true) return;
    const el = steps[at] && steps[at].target;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const vw = innerWidth;
    const vh = innerHeight;
    const hole = root.querySelector(".tourHole");
    Object.assign(hole.style, {
      left: `${r.left - PAD}px`,
      top: `${r.top - PAD}px`,
      width: `${r.width + PAD * 2}px`,
      height: `${r.height + PAD * 2}px`,
    });

    const v = {
      left: Math.max(r.left, 0),
      right: Math.min(r.right, vw),
      top: Math.max(r.top, 0),
      bottom: Math.min(r.bottom, vh),
    };
    const card = root.querySelector(".tourCard");
    card.classList.remove("solid");
    card.style.width = "";
    let cw = card.offsetWidth;
    let ch = card.offsetHeight;
    const room = {
      below: vh - v.bottom - PAD - M,
      above: v.top - PAD - M,
      right: vw - v.right - PAD - M,
      left: v.left - PAD - M,
    };
    let side = null;
    if (Math.max(room.below, room.above) >= ch + GAP_MIN) side = room.below >= room.above ? "below" : "above";
    else {
      const s = room.right >= room.left ? "right" : "left";
      const fit = room[s] - GAP_MIN;
      if (fit >= Math.min(cw, CARD_MIN)) {
        if (fit < cw) {
          card.style.width = `${fit}px`;
          cw = card.offsetWidth;
          ch = card.offsetHeight;
        }
        if (ch <= vh - M * 2) side = s;
        else card.style.width = "";
      }
    }

    const line = root.querySelector(".tourLine");
    const head = root.querySelector(".tourHead");
    let left;
    let top;
    if (!side) {
      card.classList.add("solid");
      cw = card.offsetWidth;
      ch = card.offsetHeight;
      left = (vw - cw) / 2;
      top = (v.top + v.bottom) / 2 > vh / 2 ? M : vh - ch - M;
      Object.assign(card.style, { left: `${left}px`, top: `${top}px` });
      line.setAttribute("d", "");
      head.setAttribute("d", "");
      return;
    }

    const midX = (v.left + v.right) / 2;
    const midY = (v.top + v.bottom) / 2;
    let sx;
    let sy;
    let tx;
    let ty;
    if (side === "below" || side === "above") {
      const gap = clamp(GAP_MIN, room[side] - ch, GAP_MAX);
      left = clamp(M, midX - cw / 2, vw - cw - M);
      top = side === "below" ? v.bottom + PAD + gap : v.top - PAD - gap - ch;
      top = clamp(M, top, vh - ch - M);
      tx = clamp(v.left + 12, midX, v.right - 12);
      ty = side === "below" ? v.bottom + PAD + 4 : v.top - PAD - 4;
      sx = clamp(left + 24, tx, left + cw - 24);
      sy = side === "below" ? top - 6 : top + ch + 6;
    } else {
      const gap = clamp(GAP_MIN, room[side] - cw, GAP_MAX);
      left = side === "right" ? v.right + PAD + gap : v.left - PAD - gap - cw;
      left = clamp(M, left, vw - cw - M);
      top = clamp(M, midY - ch / 2, vh - ch - M);
      tx = side === "right" ? v.right + PAD + 4 : v.left - PAD - 4;
      ty = clamp(v.top + 12, midY, v.bottom - 12);
      sx = side === "right" ? left - 6 : left + cw + 6;
      sy = clamp(top + 16, ty, top + ch - 16);
    }
    Object.assign(card.style, { left: `${left}px`, top: `${top}px` });

    const inX = (x) => clamp(EDGE, x, vw - EDGE);
    const inY = (y) => clamp(EDGE, y, vh - EDGE);
    tx = inX(tx);
    ty = inY(ty);
    sx = inX(sx);
    sy = inY(sy);
    const dx = tx - sx;
    const dy = ty - sy;
    const mx = inX((sx + tx) / 2 - dy * 0.2);
    const my = inY((sy + ty) / 2 + dx * 0.2);

    root.querySelector(".tourArrow").setAttribute("viewBox", `0 0 ${vw} ${vh}`);
    line.setAttribute("d", `M${sx},${sy} Q${mx},${my} ${tx},${ty}`);
    line.style.setProperty("--len", Math.ceil(line.getTotalLength()) + 10);
    const ang = Math.atan2(ty - my, tx - mx);
    const a1 = ang + Math.PI * 0.8;
    const a2 = ang - Math.PI * 0.8;
    const len = 14;
    head.setAttribute("d", `M${tx + Math.cos(a1) * len},${ty + Math.sin(a1) * len} L${tx},${ty} L${tx + Math.cos(a2) * len},${ty + Math.sin(a2) * len}`);
  }

  function next() {
    if (at < steps.length - 1) show(at + 1);
    else end();
  }

  function end() {
    if (page) markSeen(page);
    removeEventListener("resize", place);
    removeEventListener("scroll", place, true);
    if (root && root !== true) root.remove();
    root = null;
    page = null;
    document.body.classList.remove("touring");
    const back = began;
    began = null;
    scrollTo({ top: 0, behavior: "instant" });
    if (back && cfg.pages.active() !== back) cfg.pages.open(back);
    else setTimeout(forPage, 600);
  }

  function start(id) {
    if (id === undefined) id = cfg.start();
    if (root || !cfg.tours[id]) return;
    const from = cfg.pages.active();
    if (from !== id) cfg.pages.open(id);
    root = true;
    setTimeout(() => {
      root = null;
      steps = cfg.tours[id].steps.map((s) => ({ ...s, target: target(s) })).filter((s) => s.target);
      if (!steps.length) {
        markSeen(id);
        if (cfg.pages.active() !== from) cfg.pages.open(from);
        return;
      }
      page = id;
      began = from;
      document.body.classList.add("touring");
      build();
      show(0);
    }, from === id ? 0 : 400);
  }

  function forPage() {
    const id = cfg.pages.active();
    if (!id || root || seen(id) || !cfg.tours[id]) return;
    clearInterval(waiting);
    let tries = 0;
    waiting = setInterval(() => {
      tries++;
      if (cfg.pages.active() !== id || root) return clearInterval(waiting);
      if (cfg.ready(id) ? tries < 2 : tries <= 16) return;
      clearInterval(waiting);
      if (!blocked()) start(id);
      // A dialog is up (the live page's name prompt): try again once it closes.
      else setTimeout(forPage, 1500);
    }, 500);
  }

  function init(options) {
    cfg = Object.assign({ ready: () => true }, options);
    addEventListener("pagechange", forPage);
    window.addEventListener("i18n:change", () => {
      if (root && root !== true) {
        root.querySelector(".tourSkip").textContent = t("tour.skip");
        show(at);
      }
    });
    // A deep link came for that thing, not a tour.
    if (location.hash.length > 1 || (location.search && !cfg.allowSearch)) return;
    forPage();
  }

  // Settings' "Show me around": a button per tour this page can show.
  function pickers(filter) {
    return Object.entries(cfg.tours)
      .filter(([id]) => !filter || filter(id))
      .map(([id, tour]) => `<button class="btn btn-secondary btn-sm" type="button" data-tour="${id}">${escHtml(t(tour.label))}</button>`)
      .join("");
  }

  window.Tour = { init, start, end, pickers };
})();

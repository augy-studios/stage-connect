// Phone remote, guest side (docs/STUN-p2p-spec.md). Joins the editor that
// shows the code, draws its snapshots and sends intentions back. Nothing is
// shown as done until a snapshot says so.

(function () {
  const LAST_KEY = "stageconnect.remoteLast";
  const DEVICE_KEY = "stageconnect.remoteDevice";
  const STALE_MS = 2000;
  const BUSY_MS = 4000;

  let guest = null;
  let code = "";
  let snap = null;
  let lastAt = 0;
  let wakeLock = null;
  const busy = new Map(); // "poll:12" -> { was, at }

  const $ = (id) => document.getElementById(id);

  function deviceId() {
    try {
      let id = localStorage.getItem(DEVICE_KEY);
      if (!id) {
        id = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, "0")).join("");
        localStorage.setItem(DEVICE_KEY, id);
      }
      return id;
    } catch {
      return "";
    }
  }

  function remember(value) {
    try {
      if (value) localStorage.setItem(LAST_KEY, value);
      else localStorage.removeItem(LAST_KEY);
    } catch {
      // Typed again next time.
    }
  }

  function formatCode(value) {
    return value.length > 3 ? `${value.slice(0, 3)} ${value.slice(3)}` : value;
  }

  // ───── STATUS ─────
  function statusText(detail) {
    if (detail.message) return detail.message;
    if (detail.status === "connected" && !snap) return t("remote.awaiting");
    return t(`p2p.status.${detail.status}`);
  }

  function renderStatus(detail) {
    const s = detail.status;
    const joined = s === "connected" || s === "dropped" || (s === "connecting" && snap);
    $("remote-join").hidden = joined;
    $("remote-controls").hidden = !joined;
    const text = statusText(detail);
    $("remote-join-status").textContent = s === "idle" ? "" : text;
    $("remote-join-status").dataset.status = s;
    $("remote-status").textContent = text;
    $("remote-status").dataset.status = s;
    $("remote-reconnect").hidden = s !== "dropped";
    $("remote-reconnect-text").textContent = t("remote.dropped-note");
    if (s === "connected") keepAwake();
    else releaseWake();
    renderBody();
  }

  // ───── JOIN / LEAVE ─────
  async function join(input) {
    code = P2P.normaliseCode(input);
    if (!P2P.isValidCode(code)) {
      renderStatus({ status: "error", message: t("remote.bad-code", { count: P2P.CODE_LENGTH }) });
      return;
    }
    if (guest) guest.close();
    snap = null;
    guest = new P2P.Guest();
    guest.addEventListener("status", ({ detail }) => renderStatus(detail));
    guest.addEventListener("message", ({ detail: { message } }) => {
      if (message.type === "state") applySnapshot(message);
    });
    try {
      await guest.connect(code, { deviceId: deviceId() });
      remember(code);
    } catch {
      renderStatus({ status: "error", message: t("remote.load-failed") });
    }
  }

  function leave() {
    if (guest) guest.leave();
    guest = null;
    snap = null;
    remember(null);
    $("remote-code-input").value = "";
    renderStatus({ status: "idle" });
  }

  function sendInput(action, extra) {
    if (!guest || guest.status !== "connected") return;
    guest.send(Object.assign({ type: "input", action }, extra));
  }

  // ───── SNAPSHOTS ─────
  function applySnapshot(message) {
    if (!message.stage || typeof message.stage !== "object") {
      snap = { stage: null };
    } else {
      snap = {
        stage: { title: String(message.stage.title || ""), live: !!message.stage.live },
        panels: Array.isArray(message.panels) ? message.panels.filter((p) => typeof p === "string").slice(0, 8) : [],
        activePanel: typeof message.activePanel === "string" ? message.activePanel : null,
        polls: list(message.polls, (p) => ({ id: p.id, text: String(p.question || ""), active: !!p.active, n: num(p.votes) })),
        quiz: list(message.quiz, (q) => ({ id: q.id, text: String(q.question || ""), active: !!q.active, n: num(q.answers) })),
        surveys: list(message.surveys, (s) => ({ id: s.id, text: String(s.title || ""), active: !!s.active, n: num(s.responses) })),
        qa: list(message.qa, (q) => ({ id: q.id, text: String(q.question || ""), score: num(q.score, true), pinned: !!q.pinned, answered: !!q.answered })),
        reactions: list(message.reactions, (r) => ({ name: String(r.name || "").slice(0, 80), n: num(r.count) })),
      };
    }
    const first = !lastAt;
    lastAt = Date.now();
    $("remote-controls").classList.remove("is-stale");
    if (first && guest) renderStatus({ status: guest.status });
    else renderBody();
  }

  function list(value, map) {
    return Array.isArray(value) ? value.filter((v) => v && typeof v === "object").slice(0, 20).map(map) : [];
  }

  function num(value, signed) {
    const n = Number(value);
    if (!Number.isFinite(n)) return 0;
    return Math.max(signed ? -1e6 : 0, Math.min(1e6, Math.round(n)));
  }

  // ───── DRAWING ─────
  let lastHtml = "";

  function renderBody() {
    const body = $("remote-body");
    if (!snap) {
      if (lastHtml) body.innerHTML = lastHtml = "";
      return;
    }
    if (!snap.stage) {
      const html = `<p class="panel-note">${escHtml(t("remote.no-stage"))}</p>`;
      if (html !== lastHtml) body.innerHTML = lastHtml = html;
      return;
    }
    $("remote-stage-title").textContent = snap.stage.title;
    const parts = [];
    if (snap.panels.length) {
      parts.push(`<section class="panel-card remote-section">
        <h2 class="panel-subtitle">${escHtml(t("remote.panels"))}</h2>
        <div class="remote-panels">${snap.panels.map((p) => `
          <button type="button" class="remote-panel-btn${p === snap.activePanel ? " active" : ""}" aria-pressed="${p === snap.activePanel}" data-act="panel" data-panel="${escHtml(p)}">
            <span data-icon="${escHtml(p)}"></span><span>${escHtml(t(`feature.${p}`))}</span>
          </button>`).join("")}</div>
      </section>`);
    }
    parts.push(toggleSection("poll", "feature.poll", snap.polls, "poll.votes"));
    parts.push(toggleSection("quiz", "feature.quiz", snap.quiz, "quiz.answers"));
    parts.push(toggleSection("survey", "feature.survey", snap.surveys, "survey.responses"));
    if (snap.panels.includes("qa")) {
      parts.push(`<section class="panel-card remote-section">
        <h2 class="panel-subtitle">${escHtml(t("feature.qa"))}</h2>
        ${snap.qa.length ? snap.qa.map((q) => `
          <div class="remote-row${q.pinned ? " is-pinned" : ""}">
            <span class="remote-score">${formatNumber(q.score)}</span>
            <span class="remote-row-text">${escHtml(q.text)}</span>
            <div class="remote-row-actions">
              <button type="button" class="toggle-pill${q.pinned ? " on" : ""}" aria-pressed="${q.pinned}" ${isBusy("qa-pin", q.id, q.pinned) ? "disabled" : ""} data-act="qa-pin" data-id="${escHtml(q.id)}">${escHtml(t(q.pinned ? "qa.unpin" : "qa.pin"))}</button>
              <button type="button" class="toggle-pill${q.answered ? " on" : ""}" aria-pressed="${q.answered}" ${isBusy("qa-answer", q.id, q.answered) ? "disabled" : ""} data-act="qa-answer" data-id="${escHtml(q.id)}">${escHtml(t(q.answered ? "qa.answered" : "qa.mark-done"))}</button>
            </div>
          </div>`).join("") : `<p class="panel-note">${escHtml(t("qa.empty"))}</p>`}
      </section>`);
    }
    if (snap.panels.includes("reaction") && snap.reactions.length) {
      parts.push(`<section class="panel-card remote-section">
        <h2 class="panel-subtitle">${escHtml(t("feature.reaction"))}</h2>
        <div class="remote-reactions">${snap.reactions.map((r) => `
          <span class="remote-reaction" title="${escHtml(reactionLabel(r.name))}">
            <span class="reaction-icon" data-icon="${escHtml(r.name)}"></span>
            <span class="reaction-count">${formatNumber(r.n)}</span>
          </span>`).join("")}</div>
      </section>`);
    }
    const html = parts.join("");
    // Snapshots arrive 20 times a second: only touch the page when it changed.
    if (html === lastHtml) return;
    const focused = document.activeElement && document.activeElement.closest("#remote-body [data-act]");
    const focusKey = focused ? `${focused.dataset.act}:${focused.dataset.id || focused.dataset.panel}` : null;
    body.innerHTML = lastHtml = html;
    hydrateIcons(body);
    if (focusKey) {
      const again = [...body.querySelectorAll("[data-act]")].find((b) => `${b.dataset.act}:${b.dataset.id || b.dataset.panel}` === focusKey);
      if (again) again.focus({ preventScroll: true });
    }
  }

  function toggleSection(kind, titleKey, items, countKey) {
    if (!snap.panels.includes(kind)) return "";
    const rows = items.length ? items.map((it) => `
      <div class="remote-row">
        <span class="remote-row-text">${escHtml(it.text)}<small>${escHtml(t(countKey, { count: it.n }))}</small></span>
        <button type="button" class="toggle-pill${it.active ? " on" : ""}" aria-pressed="${it.active}" ${isBusy(`${kind}-toggle`, it.id, it.active) ? "disabled" : ""} data-act="${kind}-toggle" data-id="${escHtml(it.id)}">${escHtml(t(it.active ? "common.active" : "common.inactive"))}</button>
      </div>`).join("") : `<p class="panel-note">${escHtml(t(`${kind}.empty`))}</p>`;
    return `<section class="panel-card remote-section"><h2 class="panel-subtitle">${escHtml(t(titleKey))}</h2>${rows}</section>`;
  }

  // A button waits for a snapshot that shows its change, or gives up.
  function isBusy(action, id, now) {
    const key = `${action}:${id}`;
    const entry = busy.get(key);
    if (!entry) return false;
    if (entry.was !== now || Date.now() - entry.at > BUSY_MS) {
      busy.delete(key);
      return false;
    }
    return true;
  }

  function onAction(btn) {
    const act = btn.dataset.act;
    if (act === "panel") {
      sendInput("panel", { panel: btn.dataset.panel });
      return;
    }
    const id = btn.dataset.id;
    const pressed = btn.getAttribute("aria-pressed") === "true";
    busy.set(`${act}:${id}`, { was: pressed, at: Date.now() });
    btn.disabled = true;
    sendInput(act, { id: /^\d+$/.test(id) ? Number(id) : id });
  }

  // ───── STAYING AWAKE AND IN TOUCH ─────
  async function keepAwake() {
    if (wakeLock || !("wakeLock" in navigator) || document.visibilityState !== "visible") return;
    try {
      wakeLock = await navigator.wakeLock.request("screen");
      wakeLock.addEventListener("release", () => { wakeLock = null; });
    } catch {
      wakeLock = null;
    }
  }

  function releaseWake() {
    if (wakeLock) wakeLock.release().catch(() => {});
    wakeLock = null;
  }

  setInterval(() => {
    if (!guest || guest.status !== "connected") return;
    guest.send({ type: "ping" });
    if (snap && Date.now() - lastAt > STALE_MS) {
      $("remote-controls").classList.add("is-stale");
      $("remote-status").textContent = t("remote.stale");
    }
  }, 1000);

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    if (guest && guest.status === "dropped" && code) join(code);
    else if (guest && guest.status === "connected") keepAwake();
  });

  // ───── WIRING ─────
  document.addEventListener("DOMContentLoaded", () => {
    const input = $("remote-code-input");
    input.addEventListener("input", () => {
      const v = P2P.normaliseCode(input.value);
      input.value = formatCode(v);
    });
    $("remote-form").addEventListener("submit", (e) => {
      e.preventDefault();
      join(input.value);
    });
    $("remote-leave").addEventListener("click", leave);
    $("remote-retry").addEventListener("click", () => join(code));
    $("remote-body").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-act]");
      if (btn && !btn.disabled) onAction(btn);
    });
    window.addEventListener("i18n:change", () => {
      lastHtml = "";
      renderStatus({ status: guest ? guest.status : "idle" });
    });

    let remembered = "";
    try {
      remembered = localStorage.getItem(LAST_KEY) || "";
    } catch {
      // Nothing remembered.
    }
    const fromLink = P2P.normaliseCode(new URLSearchParams(location.search).get("id"));
    const initial = fromLink || P2P.normaliseCode(remembered);
    if (initial) input.value = formatCode(initial);
    renderStatus({ status: "idle" });
    // A scanned QR code means "connect": no need to tap again.
    if (fromLink && P2P.isValidCode(fromLink)) join(fromLink);
  });
})();

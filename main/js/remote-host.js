// Phone remote, host side (docs/STUN-p2p-spec.md). The presenter's editor
// hosts; a phone opens /remote?id=CODE and joins. Joining grants control, so
// each new phone is approved once per browser session.
//
// The phone sends intentions ("input"); this page applies them through the
// same API calls as the editor and sends full snapshots back, 20 a second.

(function () {
  const CODE_KEY = "stageconnect.remoteCode";
  const APPROVED_KEY = "stageconnect.remoteApproved";
  const SILENT_MS = 8000;
  const REFRESH_MS = 5000;
  const INPUTS = new Set(["panel", "poll-toggle", "quiz-toggle", "survey-toggle", "qa-pin", "qa-answer"]);

  let host = null;
  let retriedTaken = false;
  let guestId = null; // the approved phone
  let pending = null; // { id, deviceId } waiting for Allow
  let lastHeard = 0;
  let lastStatus = { status: "idle" };
  let refreshTimer = null;
  const data = { polls: [], quiz: [], surveys: [], qa: [], reactions: [] };

  const $ = (id) => document.getElementById(id);

  function readStored() {
    try {
      const code = localStorage.getItem(CODE_KEY);
      return P2P.isValidCode(code) ? code : null;
    } catch {
      return null;
    }
  }

  function writeStored(code) {
    try {
      if (code) localStorage.setItem(CODE_KEY, code);
      else localStorage.removeItem(CODE_KEY);
    } catch {
      // Kept for this page view only.
    }
  }

  function approved() {
    try {
      const list = JSON.parse(sessionStorage.getItem(APPROVED_KEY) || "[]");
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  }

  function approve(deviceId) {
    if (!deviceId) return;
    try {
      sessionStorage.setItem(APPROVED_KEY, JSON.stringify([...new Set([...approved(), deviceId])].slice(-8)));
    } catch {
      // Asked again next time.
    }
  }

  function joinUrl(code) {
    return `${location.origin}/remote?id=${code}`;
  }

  // ───── UI ─────
  function showCode(code) {
    const qr = $("remote-qr");
    qr.innerHTML = "";
    if (code) renderQr(qr, joinUrl(code), 200);
    $("remote-code").textContent = code ? t("remote.code", { code: code.replace(/(...)(...)/, "$1 $2") }) : "";
    const link = $("remote-link");
    link.textContent = code ? joinUrl(code).replace(/^https?:\/\//, "") : "";
    link.href = code ? joinUrl(code) : "#";
    link.hidden = !code;
  }

  function renderStatus(detail) {
    lastStatus = detail || lastStatus;
    const s = lastStatus.status;
    let text = lastStatus.message || t(`p2p.status.${s}`);
    if (s === "connected" && !guestId) text = t("p2p.status.waiting");
    if (s === "connected" && guestId) text = t("p2p.status.connected");
    $("remote-status").textContent = text;
    $("remote-status").dataset.status = s;
    const on = s === "connected" && !!guestId;
    $("remote-dot").hidden = !on;
    $("remote-btn").classList.toggle("is-paired", on);
    $("remote-request").hidden = !pending;
  }

  // ───── HOSTING ─────
  async function start() {
    if (host) return;
    if (!navigator.onLine) {
      renderStatus({ status: "error", message: t("remote.offline") });
      return;
    }
    let code = readStored();
    if (!code) {
      code = P2P.generateCode();
      writeStored(code);
    }
    showCode(code);
    host = new P2P.Host();
    host.addEventListener("status", ({ detail }) => {
      if (detail.taken && !retriedTaken) {
        retriedTaken = true;
        newCode();
        return;
      }
      if (detail.status === "waiting") retriedTaken = false;
      renderStatus(detail);
    });
    host.addEventListener("join", ({ detail }) => onJoin(detail));
    host.addEventListener("leave", ({ detail }) => {
      if (detail.id === guestId) guestId = null;
      if (pending && pending.id === detail.id) pending = null;
      stopRefreshing();
      renderStatus();
    });
    host.addEventListener("message", ({ detail: { message, from } }) => onMessage(message, from));
    try {
      await host.start(code);
    } catch {
      host = null;
      renderStatus({ status: "error", message: t("remote.load-failed") });
    }
  }

  function stop() {
    if (host) host.close();
    host = null;
    guestId = null;
    pending = null;
    stopRefreshing();
    if ($("remote-status")) renderStatus({ status: "idle" });
  }

  async function newCode() {
    stop();
    writeStored(null);
    await start();
  }

  function onJoin({ id, metadata }) {
    const deviceId = metadata && typeof metadata.deviceId === "string" ? metadata.deviceId.slice(0, 64) : "";
    lastHeard = Date.now();
    guestId = null;
    if (deviceId && approved().includes(deviceId)) {
      accept(id, deviceId);
      return;
    }
    pending = { id, deviceId };
    openModal("remoteModal");
    renderStatus();
    $("remote-allow").focus({ preventScroll: true });
  }

  function accept(id, deviceId) {
    pending = null;
    guestId = id;
    approve(deviceId);
    renderStatus();
    startRefreshing();
    send();
    toast(t("remote.paired"), "success");
  }

  function onMessage(message, from) {
    if (from === guestId || (pending && pending.id === from)) lastHeard = Date.now();
    if (from !== guestId) return; // nothing from a phone that is not allowed yet
    switch (message.type) {
      case "hello":
        send();
        break;
      case "bye":
        // Leaving on purpose: retire the code shown to the room.
        newCode();
        break;
      case "input":
        applyInput(message);
        break;
      default:
        break; // ping and unknown types
    }
  }

  // ───── INPUTS ─────
  const validId = (v) => (typeof v === "string" || typeof v === "number") && String(v).length <= 64;

  async function applyInput(message) {
    const stage = state.currentStage;
    if (!stage || !INPUTS.has(message.action)) return;
    const id = message.id;
    try {
      switch (message.action) {
        case "panel":
          if ((stage.features || []).includes(message.panel)) activatePanel(message.panel);
          break;
        case "poll-toggle":
          if (!validId(id)) return;
          await apiPost("/api/interactions/poll", { action: "toggle", pollId: id, stageId: stage.id }, true);
          break;
        case "quiz-toggle":
          if (!validId(id)) return;
          await apiPost("/api/interactions/quiz", { action: "toggle", quizId: id, stageId: stage.id }, true);
          break;
        case "survey-toggle": {
          if (!validId(id)) return;
          const survey = data.surveys.find((s) => String(s.id) === String(id));
          if (!survey) return;
          await apiPost("/api/interactions/survey", { action: "toggle", survey_id: id, is_active: !survey.is_active, stage_id: stage.id }, true);
          break;
        }
        case "qa-pin":
        case "qa-answer":
          if (!validId(id)) return;
          await apiPost("/api/interactions/qa", { action: message.action === "qa-pin" ? "pin" : "answer", qaId: id, stageId: stage.id }, true);
          break;
      }
    } catch {
      return;
    }
    if (message.action !== "panel") {
      await refresh();
      redrawEditorPanel(message.action.split("-")[0]);
    }
    send();
  }

  // The editor shows the same data: redraw its panel if it is the one open.
  function redrawEditorPanel(feature) {
    const stage = state.currentStage;
    const panel = document.querySelector(`.editor-panel[data-panel="${feature}"]`);
    if (!panel || panel.querySelector("[data-creation-form]")) return;
    const fn = panelRefreshers(panel, stage)[feature];
    if (fn) fn();
  }

  // ───── DATA ─────
  async function refresh() {
    const stage = state.currentStage;
    if (!stage) return;
    const has = (f) => (stage.features || []).includes(f);
    const jobs = [];
    if (has("poll")) jobs.push(apiGet(`/api/interactions/poll?stageId=${stage.id}`, true).then((d) => { data.polls = d.polls || []; }));
    if (has("quiz")) jobs.push(apiGet(`/api/interactions/quiz?stageId=${stage.id}`, true).then((d) => { data.quiz = d.questions || []; }));
    if (has("qa")) jobs.push(apiGet(`/api/interactions/qa?stageId=${stage.id}`, true).then((d) => { data.qa = d.questions || []; }));
    if (has("reaction")) jobs.push(apiGet(`/api/interactions/reaction?stageId=${stage.id}`, true).then((d) => { data.reactions = d.reactions || []; }));
    if (has("survey")) {
      jobs.push(apiGet(`/api/interactions/survey?action=list&stage_id=${stage.id}`, true).then((d) => {
        // Response counts come from the editor's panel when it has drawn.
        const counts = new Map(data.surveys.map((s) => [s.id, s.responses]));
        data.surveys = (d.surveys || []).map((s) => Object.assign({}, s, { responses: counts.get(s.id) || 0 }));
      }));
    }
    await Promise.allSettled(jobs);
  }

  function startRefreshing() {
    stopRefreshing();
    refresh().then(send);
    refreshTimer = setInterval(() => refresh().then(send), REFRESH_MS);
  }

  function stopRefreshing() {
    clearInterval(refreshTimer);
    refreshTimer = null;
  }

  function setData(kind, list) {
    if (!(kind in data) || !Array.isArray(list)) return;
    data[kind] = list;
    send();
  }

  // ───── SNAPSHOT ─────
  function snapshot() {
    const stage = state.currentStage;
    if (!stage) return { type: "state", at: Date.now(), stage: null };
    const score = (q) => (q.upvotes || 0) - (q.downvotes || 0);
    const counts = {};
    data.reactions.forEach((r) => { counts[r.reaction_type] = r.count; });
    return {
      type: "state",
      at: Date.now(),
      stage: { id: stage.id, title: stage.title, live: !!stage.is_live, slug: stage.slug || null },
      panels: (stage.features || []).filter((f) => FEATURE_META[f]),
      activePanel: state.activePanel,
      polls: data.polls.slice(0, 20).map((p) => ({
        id: p.id,
        question: p.question,
        active: !!p.is_active,
        votes: (p.options || []).reduce((s, o) => s + (o.votes || 0), 0),
      })),
      quiz: data.quiz.slice(0, 20).map((q) => ({
        id: q.id,
        question: q.question,
        active: !!q.is_active,
        answers: Object.values(q.answer_counts || {}).reduce((s, n) => s + n, 0),
      })),
      surveys: data.surveys.slice(0, 20).map((s) => ({ id: s.id, title: s.title, active: !!s.is_active, responses: s.responses || 0 })),
      qa: data.qa.slice().sort((a, b) => score(b) - score(a)).slice(0, 10).map((q) => ({
        id: q.id,
        question: q.question,
        score: score(q),
        pinned: !!q.is_pinned,
        answered: !!q.is_answered,
      })),
      reactions: stageReactionSet(stage).map((name) => ({ name, count: counts[name] || 0 })),
    };
  }

  function send() {
    if (host && guestId) host.send(snapshot(), guestId);
  }

  // The steady beat that doubles as the heartbeat; also drops silent phones.
  setInterval(() => {
    if (!host) return;
    const watched = guestId || (pending && pending.id);
    if (watched && Date.now() - lastHeard > SILENT_MS) {
      host.dropId(watched);
      return;
    }
    send();
  }, 50);

  // ───── WIRING ─────
  document.addEventListener("DOMContentLoaded", () => {
    $("remote-btn").addEventListener("click", () => {
      openModal("remoteModal");
      start();
      renderStatus();
    });
    $("remote-allow").addEventListener("click", () => {
      if (pending) accept(pending.id, pending.deviceId);
    });
    $("remote-deny").addEventListener("click", () => {
      if (!pending) return;
      const id = pending.id;
      pending = null;
      if (host) host.dropId(id);
      renderStatus();
    });
    $("remote-new-code").addEventListener("click", newCode);
    $("remote-stop").addEventListener("click", () => {
      stop();
      closeModal("remoteModal");
    });
    window.addEventListener("i18n:change", () => {
      if (host) showCode(host.code);
      renderStatus();
    });
  });

  window.RemoteHost = {
    stop,
    changed: send,
    setData,
  };
})();

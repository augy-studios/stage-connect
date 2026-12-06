// The icon picker: search and browse every icon library in js/icon-sets/,
// the same libraries gftv-linktree's link picker uses. Opened with
//
//   openIconPicker({ title, onPick(name), exclude: [names] })
//
// The service worker precaches the libraries, so the picker keeps working
// offline once the site has been opened online.

(function () {
  const PAGE = 120;
  // Tabs in order. "emoji" is IconOven's face and hand icons, the natural
  // reactions; "recent" only shows when something has been picked before.
  const TABS = [
    { id: "recent", i18n: "picker.lib.recent" },
    { id: "emoji", prefix: "io", i18n: "picker.lib.emoji" },
    { id: "io", prefix: "io", i18n: "picker.lib.io" },
    { id: "lu", prefix: "lu", i18n: "picker.lib.lu" },
    { id: "tb", prefix: "tb", i18n: "picker.lib.tb" },
    { id: "an", prefix: "an", i18n: "picker.lib.an" },
    { id: "ll", prefix: "ll", i18n: "picker.lib.ll" },
  ];

  let modal = null;
  let options = null;
  let tab = "emoji";
  let shown = PAGE;
  let opener = null;
  const library = {}; // prefix -> { names: [], tags: {} }

  async function loadLibrary(prefix) {
    if (library[prefix]) return library[prefix];
    const [drawings, tagModule] = await Promise.all([
      loadIconSet(prefix, "all"),
      ICON_SETS[prefix].tags(),
    ]);
    const tags = {};
    for (const [name, words] of Object.entries(tagModule.TAGS || {})) {
      tags[name] = String(Array.isArray(words) ? words.join(" ") : words).toLowerCase();
    }
    library[prefix] = { names: Object.keys(drawings).sort(), tags };
    return library[prefix];
  }

  function build() {
    modal = document.createElement("div");
    modal.className = "modal-backdrop hidden";
    modal.id = "iconPickerModal";
    modal.innerHTML = `
      <div class="modal glass icon-picker-modal" role="dialog" aria-modal="true" aria-labelledby="iconPickerTitle">
        <div class="modal-head">
          <h2 id="iconPickerTitle"></h2>
          <button class="icon-btn small" type="button" data-picker-close><span data-icon="close"></span></button>
        </div>
        <label class="picker-search">
          <span data-icon="search"></span>
          <input type="search" class="form-input" id="iconPickerSearch" autocomplete="off" spellcheck="false" />
        </label>
        <div class="picker-tabs" role="tablist"></div>
        <p class="picker-status" aria-live="polite"></p>
        <div class="picker-grid" role="listbox" aria-labelledby="iconPickerTitle"></div>
        <button class="btn btn-ghost btn-sm picker-more" type="button" hidden></button>
        <p class="picker-note"></p>
      </div>`;
    document.body.appendChild(modal);
    hydrateIcons(modal);

    modal.addEventListener("click", (e) => {
      if (e.target === modal || e.target.closest("[data-picker-close]")) return close();
      const tabBtn = e.target.closest("[data-tab]");
      if (tabBtn) {
        tab = tabBtn.dataset.tab;
        shown = PAGE;
        render();
        return;
      }
      const pick = e.target.closest("[data-name]");
      if (pick) {
        const name = pick.dataset.name;
        rememberReaction(name);
        const done = options && options.onPick;
        close();
        if (done) done(name);
      }
    });
    modal.querySelector(".picker-more").addEventListener("click", () => {
      shown += PAGE;
      render();
    });
    let typing = null;
    modal.querySelector("#iconPickerSearch").addEventListener("input", () => {
      clearTimeout(typing);
      typing = setTimeout(() => {
        shown = PAGE;
        render();
      }, 150);
    });
    // Arrow keys move through the grid.
    modal.querySelector(".picker-grid").addEventListener("keydown", (e) => {
      const buttons = [...modal.querySelectorAll(".picker-grid [data-name]")];
      const i = buttons.indexOf(document.activeElement);
      if (i < 0) return;
      const cols = Math.max(1, Math.round(modal.querySelector(".picker-grid").clientWidth / buttons[0].offsetWidth));
      const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[e.key];
      if (!step) return;
      e.preventDefault();
      const next = buttons[Math.max(0, Math.min(buttons.length - 1, i + step))];
      next.focus();
    });
    window.addEventListener("i18n:change", () => {
      if (!modal.classList.contains("hidden")) render();
    });
  }

  function tabs() {
    const recent = recentReactions();
    return TABS.filter((tb) => tb.id !== "recent" || recent.length);
  }

  function renderTabs() {
    const el = modal.querySelector(".picker-tabs");
    el.innerHTML = tabs().map((tb) => `<button type="button" role="tab" class="picker-tab${tb.id === tab ? " active" : ""}" aria-selected="${tb.id === tab}" data-tab="${tb.id}">${escHtml(t(tb.i18n))}</button>`).join("");
  }

  function matches(query, name, tags) {
    if (!query) return true;
    const hay = `${name.replace(/-/g, " ")} ${tags || ""}`;
    return query.split(/\s+/).every((word) => hay.includes(word));
  }

  async function render() {
    const status = modal.querySelector(".picker-status");
    const grid = modal.querySelector(".picker-grid");
    const more = modal.querySelector(".picker-more");
    const query = modal.querySelector("#iconPickerSearch").value.trim().toLowerCase();
    const exclude = new Set((options && options.exclude) || []);
    if (!tabs().some((tb) => tb.id === tab)) tab = "emoji";
    renderTabs();
    modal.querySelector("#iconPickerTitle").textContent = (options && options.title) || t("picker.title");
    modal.querySelector("[data-picker-close]").setAttribute("aria-label", t("common.close"));
    modal.querySelector("#iconPickerSearch").placeholder = t("picker.search");
    modal.querySelector("#iconPickerSearch").setAttribute("aria-label", t("picker.search"));
    modal.querySelector(".picker-note").textContent = t("picker.offline-note");

    let names;
    const current = tab;
    if (tab === "recent") {
      const recent = recentReactions();
      await loadIconsFor(recent).catch(() => {});
      names = recent.filter((n) => matches(query, n.slice(3), ""));
    } else {
      const def = TABS.find((tb) => tb.id === tab);
      status.textContent = t("picker.loading");
      grid.replaceChildren();
      more.hidden = true;
      let lib;
      try {
        lib = await loadLibrary(def.prefix);
      } catch {
        if (current !== tab) return;
        status.textContent = t("picker.failed");
        return;
      }
      if (current !== tab) return;
      let list = lib.names;
      if (tab === "emoji") list = list.filter((n) => /\bemoji\b/.test(lib.tags[n] || ""));
      names = list.filter((n) => matches(query, n, lib.tags[n])).map((n) => `${def.prefix}-${n}`);
    }
    names = names.filter((n) => !exclude.has(n));

    const page = names.slice(0, shown);
    grid.innerHTML = page.map((name) => {
      const label = escHtml(iconSetTitle(name));
      return `<button type="button" class="picker-icon" role="option" aria-selected="false" data-name="${name}" title="${label}" aria-label="${label}">${icon(name)}</button>`;
    }).join("");
    more.hidden = names.length <= shown;
    more.textContent = t("picker.more");
    status.textContent = names.length ? t("picker.found", { count: names.length }) : t("picker.none");
  }

  function open(opts) {
    if (!modal) build();
    options = opts || {};
    opener = document.activeElement;
    shown = PAGE;
    tab = "emoji";
    modal.querySelector("#iconPickerSearch").value = "";
    openModal("iconPickerModal");
    render();
    setTimeout(() => modal.querySelector("#iconPickerSearch").focus({ preventScroll: true }), 50);
  }

  function close() {
    if (!modal) return;
    closeModal("iconPickerModal");
    options = null;
    if (opener && opener.focus) opener.focus({ preventScroll: true });
  }

  window.openIconPicker = open;
})();

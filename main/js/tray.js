// Edge tray (docs/edge-tray-spec.md): a floating column of icon buttons at
// the top right that slides off the edge, leaving only its tab. The open or
// collapsed state is remembered per browser.
//
// Markup: #tray > #trayTab + #trayButtons (> .tray-views + .tray-rule +
// action buttons). The views are an ARIA tab list the page fills with
// Tray.setViews().

(function () {
  const TRAY_KEY = "stageconnect.trayOpen";
  let views = [];
  let current = null;
  let onSelect = null;

  function els() {
    return {
      tray: document.getElementById("tray"),
      tab: document.getElementById("trayTab"),
      buttons: document.getElementById("trayButtons"),
      list: document.querySelector(".tray-views"),
    };
  }

  function setTray(open, { save = true } = {}) {
    const { tray, tab, buttons } = els();
    if (!tray) return;
    tray.classList.toggle("collapsed", !open);
    tab.setAttribute("aria-expanded", String(open));
    tab.setAttribute("aria-label", t(open ? "tray.hide" : "tray.show"));
    tab.title = t(open ? "tray.hide" : "tray.show");
    // Off-screen buttons must not take focus or clicks.
    buttons.inert = !open;
    document.body.classList.toggle("tray-open", open);
    if (save) {
      try {
        localStorage.setItem(TRAY_KEY, open ? "1" : "0");
      } catch {
        // Remembered for this page view only.
      }
    }
  }

  // The update bar sits above the tray: publish its height as --banner-h.
  function watchBanner() {
    const sizer = new ResizeObserver(() => {
      const bar = document.querySelector(".update-notice");
      document.documentElement.style.setProperty("--banner-h", `${bar ? bar.offsetHeight : 0}px`);
    });
    const observe = () => {
      const bar = document.querySelector(".update-notice");
      sizer.disconnect();
      if (bar) sizer.observe(bar);
      else document.documentElement.style.setProperty("--banner-h", "0px");
    };
    new MutationObserver(observe).observe(document.body, { childList: true });
    observe();
  }

  function init() {
    const { tray, tab, list } = els();
    if (!tray) return;
    let open = true;
    try {
      open = localStorage.getItem(TRAY_KEY) !== "0";
    } catch {
      // Open, the default.
    }
    setTray(open, { save: false });
    requestAnimationFrame(() => document.documentElement.classList.remove("tray-start-collapsed"));
    tab.addEventListener("click", () => setTray(tray.classList.contains("collapsed")));
    if (list) {
      list.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-view]");
        if (btn) select(btn.dataset.view);
      });
      list.addEventListener("keydown", (e) => {
        const ids = views.map((v) => v.id);
        const i = ids.indexOf(current);
        const nextIndex = { ArrowUp: i - 1, ArrowLeft: i - 1, ArrowDown: i + 1, ArrowRight: i + 1, Home: 0, End: ids.length - 1 }[e.key];
        if (nextIndex === undefined) return;
        e.preventDefault();
        select(ids[(nextIndex + ids.length) % ids.length], { focus: true });
      });
    }
    window.addEventListener("i18n:change", () => {
      setTray(!tray.classList.contains("collapsed"), { save: false });
      renderViews();
    });
    watchBanner();
  }

  // views: [{ id, icon, label (i18n key), panel (element id) }]
  function setViews(list, handler) {
    views = list;
    onSelect = handler;
    renderViews();
  }

  function renderViews() {
    const { list } = els();
    if (!list) return;
    list.innerHTML = views.map((v) => {
      const label = escHtml(t(v.label));
      return `<button class="glass-btn" type="button" role="tab" id="tab-${v.id}" data-view="${v.id}" aria-controls="${v.panel}" aria-selected="${v.id === current}" tabindex="${v.id === current ? 0 : -1}" aria-label="${label}" title="${label}"><span data-icon="${v.icon}"></span></button>`;
    }).join("");
    hydrateIcons(list);
  }

  function select(id, { focus = false } = {}) {
    if (!views.some((v) => v.id === id)) return;
    current = id;
    views.forEach((v) => {
      const tab = document.getElementById(`tab-${v.id}`);
      if (!tab) return;
      tab.setAttribute("aria-selected", String(v.id === id));
      tab.tabIndex = v.id === id ? 0 : -1;
    });
    if (focus) document.getElementById(`tab-${id}`).focus();
    if (onSelect) onSelect(id);
  }

  window.Tray = { init, setTray, setViews, select };
})();

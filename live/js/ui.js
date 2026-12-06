// Icon hydration, modal show/hide and the t() the classic scripts use.
// Timing lives in CSS; JS only flips the .hidden class.

// The translation runtime is a module (assets/i18n/boot.js) and publishes
// itself on window.i18n before DOMContentLoaded. Until then, or in a browser
// too old for JSON modules, a key comes back as itself.
function t(key, params) {
  if (window.i18n) return window.i18n.t(key, params);
  return key;
}

function formatNumber(n) {
  if (window.i18n) return window.i18n.formatNumber(n);
  return String(n);
}

function escHtml(str) {
  return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

// Safe to call repeatedly; re-renders when data-icon changes. A library icon
// ("io-party-face") that isn't loaded yet is filled in once it is.
function hydrateIcons(root = document) {
  const pending = [];
  root.querySelectorAll("[data-icon]").forEach((el) => {
    const name = el.dataset.icon;
    if (el.dataset.iconRendered === name) return;
    const svg = icon(name);
    if (svg) {
      el.innerHTML = svg;
      el.dataset.iconRendered = name;
    } else if (window.iconSetOf && iconSetOf(name)) {
      pending.push(el);
    }
  });
  if (!pending.length) return;
  loadIconsFor(pending.map((el) => el.dataset.icon)).then(
    () => pending.forEach((el) => {
      const svg = icon(el.dataset.icon);
      if (svg) {
        el.innerHTML = svg;
        el.dataset.iconRendered = el.dataset.icon;
      }
    }),
    // Offline before the worker saved that library: a neutral face instead.
    () => pending.forEach((el) => { el.innerHTML = icon("reaction"); })
  );
}

function openModal(id) {
  document.getElementById(id).classList.remove("hidden");
  document.body.classList.add("modal-open");
}

function closeModal(id) {
  document.getElementById(id).classList.add("hidden");
  if (!document.querySelector(".modal-backdrop:not(.hidden)")) {
    document.body.classList.remove("modal-open");
  }
}

// Escape closes the topmost open modal.
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  const open = [...document.querySelectorAll(".modal-backdrop:not(.hidden)")].pop();
  if (open && !open.classList.contains("lang-modal")) closeModal(open.id);
});

window.t = t;
window.formatNumber = formatNumber;
window.escHtml = escHtml;
window.hydrateIcons = hydrateIcons;
window.openModal = openModal;
window.closeModal = closeModal;

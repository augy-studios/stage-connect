// What is liquid glass here: the top bar and its menu, the editor sidebar, the
// remote's bar, the windows, the edge tray and the toasts. Cards stay plain.
// Shared by both sites (tools/sync-shared.mjs).

import { startGlass } from "./glass-page.js";

startGlass({
  lens: [
    { select: ".topbar", under: true }, // the account menu hangs inside it
    ".user-menu", ".editor-sidebar", ".remote-bar",
    ".modal", ".modal-box", ".name-card",
    ".tray-tab", ".tray .glass-btn", ".toast",
  ],
  // The homepage has a scene of its own behind it.
  shapes: !document.querySelector(".home-scene"),
});

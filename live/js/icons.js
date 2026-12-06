// Inline SVG icon set. Referenced as data-icon="name" and hydrated by
// hydrateIcons() in ui.js. Icons inherit colour via currentColor.
// Stroke icons: viewBox 0 0 24 24, stroke-width 1.8, round caps and joins.
//
// Besides the app's own icons below, a name can come from one of the icon
// libraries gftv-linktree uses, by prefix: Lucide "lu-", Tabler "tb-",
// IconOven "io-", Lucide Lab "ll-" and Animals "an-". Those load on demand
// from js/icon-sets/ (the service worker keeps them for offline use).

const icons = {
  // ---- theme ----
  sun: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4"/></svg>`,
  moon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>`,
  close: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18M6 6l12 12"/></svg>`,
  clock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/></svg>`,

  // ---- actions ----
  plus: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`,
  check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="20,6 9,17 4,12"/></svg>`,
  "chevron-left": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="15,18 9,12 15,6"/></svg>`,
  "chevron-up": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="18,15 12,9 6,15"/></svg>`,
  "chevron-down": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="6,9 12,15 18,9"/></svg>`,
  "arrow-left": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12,19 5,12 12,5"/></svg>`,
  play: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5z"/></svg>`,
  pause: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="4.5" width="4" height="15" rx="1"/><rect x="14" y="4.5" width="4" height="15" rx="1"/></svg>`,
  "arrow-right": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12,5 19,12 12,19"/></svg>`,
  copy: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`,
  qr: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="5" y="5" width="3" height="3" fill="currentColor" stroke="none"/><rect x="16" y="5" width="3" height="3" fill="currentColor" stroke="none"/><rect x="5" y="16" width="3" height="3" fill="currentColor" stroke="none"/><line x1="14" y1="14" x2="14" y2="14" stroke-width="3"/><line x1="17" y1="14" x2="17" y2="14" stroke-width="3"/><line x1="20" y1="14" x2="20" y2="14" stroke-width="3"/><line x1="14" y1="17" x2="14" y2="17" stroke-width="3"/><line x1="17" y1="17" x2="20" y2="17"/><line x1="20" y1="17" x2="20" y2="20"/><line x1="14" y1="20" x2="17" y2="20"/></svg>`,
  trash: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="3,6 5,6 21,6"/><path d="M19,6l-1,14a2,2,0,0,1-2,2H8a2,2,0,0,1-2-2L5,6"/><path d="M10,11v6"/><path d="M14,11v6"/><path d="M9,6V4a1,1,0,0,1,1-1h4a1,1,0,0,1,1,1V6"/></svg>`,
  stop: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/></svg>`,
  "play-circle": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="10,8 16,12 10,16"/></svg>`,
  "log-out": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16,17 21,12 16,7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>`,
  "user-plus": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/></svg>`,
  coffee: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8h1a4 4 0 0 1 0 8h-1"/><path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"/><line x1="6" y1="1" x2="6" y2="4"/><line x1="10" y1="1" x2="10" y2="4"/><line x1="14" y1="1" x2="14" y2="4"/></svg>`,

  // ---- added for reactions, tours, remote, i18n ----
  "search": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>`,
  "compass": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-1.6 4.8a1 1 0 0 1-.6.6l-4.8 1.6 1.6-4.8a1 1 0 0 1 .6-.6z"/></svg>`,
  "help": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"/><path d="M12 17h.01"/></svg>`,
  "smartphone": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M11 18h2"/></svg>`,
  "sparkles": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg>`,
  "refresh": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 0 0-14.6-4.5L4 8"/><path d="M4 3v5h5"/><path d="M4 13a8 8 0 0 0 14.6 4.5L20 16"/><path d="M20 21v-5h-5"/></svg>`,
  "plus-circle": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></svg>`,
  "x-small": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16 8 8 16M8 8l8 8"/></svg>`,
  "users": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/></svg>`,
  "wifi": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M2 9a15 15 0 0 1 20 0"/><path d="M12 19.5h.01"/></svg>`,
  "arrow-up": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5,12 12,5 19,12"/></svg>`,
  "arrow-down": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><polyline points="19,12 12,19 5,12"/></svg>`,
  "pin": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 3h6l-1 6 3 3v2H7v-2l3-3z"/></svg>`,
  "eye-off": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l18 18"/><path d="M10.6 5.1A9.7 9.7 0 0 1 12 5c6 0 9.5 7 9.5 7a17 17 0 0 1-2.7 3.6M6.6 6.6A17 17 0 0 0 2.5 12S6 19 12 19a9.3 9.3 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>`,
  "chevron-right": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="9,18 15,12 9,6"/></svg>`,

  // ---- features ----
  poll: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>`,
  wordcloud: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9z"/></svg>`,
  qa: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
  quiz: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="9,11 12,14 22,4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>`,
  survey: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14,2 14,8 20,8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10,9 9,9 8,9"/></svg>`,
  reaction: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/></svg>`,
  chat: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`,
  comment: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>`,
  "message-square": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`,
  "chat-lines": `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><line x1="9" y1="9" x2="15" y2="9"/><line x1="9" y1="13" x2="13" y2="13"/></svg>`,
  award: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="6"/><path d="M15.477 12.89L17 22l-5-3-5 3 1.523-9.11"/></svg>`,

  // Fixed-meaning accent: reads as a heart whatever the brand colour is.
  "heart-filled": `<svg viewBox="0 0 24 24" fill="#34c759" stroke="none"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`,

  // ---- illustrations (filled, brand tinted) ----
  "stage-mini": `<svg viewBox="0 0 40 40" fill="none"><rect x="4" y="24" width="32" height="4" rx="2" fill="var(--brand)"/><rect x="8" y="6" width="24" height="16" rx="3" fill="var(--brand)" opacity="0.4"/><circle cx="20" cy="14" r="4" fill="var(--brand)"/></svg>`,
  "stage-empty": `<svg viewBox="0 0 80 80" fill="none"><rect x="10" y="50" width="60" height="8" rx="4" fill="var(--brand)" opacity="0.5"/><rect x="18" y="14" width="44" height="34" rx="6" fill="var(--brand)" opacity="0.2"/><circle cx="40" cy="31" r="8" fill="var(--brand)" opacity="0.5"/></svg>`,
  "stage-notfound": `<svg viewBox="0 0 64 64" fill="none"><rect x="6" y="40" width="52" height="8" rx="4" fill="var(--brand)" opacity="0.4"/><rect x="12" y="8" width="40" height="30" rx="6" fill="var(--brand)" opacity="0.2"/><line x1="24" y1="24" x2="40" y2="24" stroke="var(--brand)" stroke-width="3" stroke-linecap="round"/><line x1="32" y1="16" x2="32" y2="32" stroke="var(--brand)" stroke-width="3" stroke-linecap="round"/></svg>`,
};

// The five original reactions, drawn with IconOven's emoji set (the same
// drawings as io-heart, io-fire, io-clap, io-shocked and io-laugh), kept
// inline so a stage's default reactions draw before any library loads.
const REACTION_DRAWINGS = {
  heart: '<path d="M12 20.25c-.4 0-.8-.15-1.1-.4C7.6 17.1 3.25 13.6 3.25 8.9C3.25 6.2 5.3 4 7.9 4c1.6 0 3 .8 4.1 2.2C13.1 4.8 14.5 4 16.1 4c2.6 0 4.65 2.2 4.65 4.9c0 4.7-4.35 8.2-7.65 10.95c-.3.25-.7.4-1.1.4"/><path d="M7.75 7.5c-1.15.15-2 1.1-2.1 2.3"/>',
  fire: '<path d="M12 21.25a6.75 6.75 0 0 0 6.75-6.75c0-4.25-3-6.5-4.5-11.75c-1 2.75-2.25 4-3.75 5.25c-.5-1-1-1.75-1.75-2.5c-2.25 2.5-3.5 5-3.5 9A6.75 6.75 0 0 0 12 21.25"/><path d="M12 18.75a2.5 2.5 0 0 0 2.5-2.5c0-1.5-1-2.5-2.5-4.25c-1.5 1.75-2.5 2.75-2.5 4.25a2.5 2.5 0 0 0 2.5 2.5"/>',
  clap: '<path d="m8.66 8.42l.29.07q2.17.59 1.59 2.76L8.6 18.49q-.58 2.18-2.76 1.59l-.29-.07q-2.17-.59-1.59-2.76l1.94-7.24q.58-2.18 2.76-1.59m6.39.07l.29-.07q2.18-.59 2.76 1.59l1.94 7.24q.58 2.17-1.59 2.76l-.29.07q-2.18.59-2.76-1.59l-1.94-7.24q-.58-2.17 1.59-2.76M12 2.75v2M8.75 3.5L9.5 5m5.75-1.5L14.5 5"/>',
  wow: '<circle cx="12" cy="12" r="9.25"/><path stroke-width="2" d="M9 10h.01M15 10h.01"/><path d="M7.75 7c.6-.45 1.4-.45 2 0m4.5 0c.6-.45 1.4-.45 2 0"/><circle cx="12" cy="15.5" r="2"/>',
  laugh: '<circle cx="12" cy="12" r="9.25"/><path d="m7.5 8.25l2.25 1.5l-2.25 1.5m9-3l-2.25 1.5l2.25 1.5m-9.5 2h10a5 5 0 0 1-10 0"/>',
};
const REACTION_ALIASES = { heart: 'io-heart', fire: 'io-fire', clap: 'io-clap', wow: 'io-shocked', laugh: 'io-laugh' };

// The libraries, by prefix. stroke is the width the library draws with.
// IconOven is big, so it is split into parts (icon-sets/parts.js) and only
// the parts holding the icons shown are loaded.
const ICON_SETS = {
  io: { title: 'IconOven', stroke: '1.5', part: (first) => import(`/js/icon-sets/iconoven/${first}.js`), tags: () => import('/js/icon-sets/iconoven-tags.js') },
  lu: { title: 'Lucide', icons: () => import('/js/icon-sets/lucide.js'), tags: () => import('/js/icon-sets/lucide-tags.js') },
  tb: { title: 'Tabler', icons: () => import('/js/icon-sets/tabler.js'), tags: () => import('/js/icon-sets/tabler-tags.js') },
  an: { title: 'Animals', icons: () => import('/js/icon-sets/animals.js'), tags: () => import('/js/icon-sets/animals-tags.js') },
  ll: { title: 'Lucide Lab', icons: () => import('/js/icon-sets/lucide-lab.js'), tags: async () => ({ TAGS: {} }) },
};

const loadedSets = {};
const loadingSets = {};

function iconSetOf(name) {
  const match = /^(lu|tb|an|ll|io)-[a-z0-9]/.exec(String(name));
  return match ? match[1] : null;
}

// Load once and reuse; a failed load (offline before the worker saved it)
// can be tried again.
function loadOnce(key, load) {
  if (!loadingSets[key]) {
    loadingSets[key] = load().catch((error) => {
      delete loadingSets[key];
      throw error;
    });
  }
  return loadingSets[key];
}

function keepDrawings(prefix, drawings) {
  loadedSets[prefix] = Object.assign(loadedSets[prefix] || {}, drawings);
  return loadedSets[prefix];
}

async function partOf(prefix, key) {
  const { PARTS } = await loadOnce('parts', () => import('/js/icon-sets/parts.js'));
  let first = PARTS[prefix][0];
  for (const start of PARTS[prefix]) {
    if (start <= key) first = start;
    else break;
  }
  return first;
}

// Load one library's drawings: a library in parts loads only the parts
// holding keys, or every part when keys is "all".
async function loadIconSet(prefix, keys = []) {
  const set = ICON_SETS[prefix];
  if (!set.part) return loadOnce(prefix, async () => keepDrawings(prefix, (await set.icons()).ICONS));
  let firsts;
  if (keys === 'all') {
    firsts = (await loadOnce('parts', () => import('/js/icon-sets/parts.js'))).PARTS[prefix];
  } else {
    firsts = [...new Set(await Promise.all(keys.map((key) => partOf(prefix, key))))];
  }
  await Promise.all(firsts.map((first) => loadOnce(`${prefix}/${first}`, async () => keepDrawings(prefix, (await set.part(first)).ICONS))));
  return keepDrawings(prefix, {});
}

// Load every library, or part of one, that these names use.
async function loadIconsFor(names) {
  const keys = {};
  for (const name of names) {
    const prefix = iconSetOf(name);
    if (prefix) (keys[prefix] = keys[prefix] || []).push(String(name).slice(3));
  }
  await Promise.all(Object.entries(keys).map(([prefix, list]) => loadIconSet(prefix, list)));
}

function setDrawing(name) {
  const set = loadedSets[iconSetOf(name)];
  const key = name.slice(3);
  return set && Object.prototype.hasOwnProperty.call(set, key) ? set[key] : null;
}

// "tb-arrow-big-up" reads as "Arrow big up". The libraries name icons in English only.
function iconSetTitle(name) {
  const words = String(name).replace(/^(lu|tb|an|ll|io)-/, '').replace(/-/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function strokeSvg(body, width) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
}

// An icon's SVG, or "" when it is unknown or its library isn't loaded yet.
function icon(name) {
  if (REACTION_DRAWINGS[name]) return strokeSvg(REACTION_DRAWINGS[name], '1.5');
  if (icons[name]) return icons[name];
  const prefix = iconSetOf(name);
  if (!prefix) return '';
  if (prefix === 'io') {
    const alias = Object.keys(REACTION_ALIASES).find((k) => REACTION_ALIASES[k] === name);
    if (alias) return strokeSvg(REACTION_DRAWINGS[alias], '1.5');
  }
  const body = setDrawing(name);
  if (!body) return '';
  return strokeSvg(body, ICON_SETS[prefix].stroke || '2');
}

window.icons = icons;
window.icon = icon;
window.ICON_SETS = ICON_SETS;
window.iconSetOf = iconSetOf;
window.iconSetTitle = iconSetTitle;
window.loadIconSet = loadIconSet;
window.loadIconsFor = loadIconsFor;
window.REACTION_ALIASES = REACTION_ALIASES;

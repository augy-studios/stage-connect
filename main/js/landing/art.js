// Line drawings for the use-case cards, in the spirit of hand-drawn doodles:
// the lines take the text colour and the fills the pastel swatches
// (.art-1 to .art-6 in css/landing.css), so they suit light and dark mode.

const person = (x, y, fill, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><path class="art-${fill}" d="M-13 34v-9a13 13 0 0 1 26 0v9z"/><circle class="art-${fill}" cx="0" cy="0" r="9"/></g>`;
const bubble = (x, y, w, fill) => `<g transform="translate(${x} ${y})"><path class="art-${fill}" d="M0 0h${w}a6 6 0 0 1 6 6v12a6 6 0 0 1-6 6H14l-8 7v-7H0a6 6 0 0 1-6-6V6a6 6 0 0 1 6-6z"/><path d="M6 9h${w - 12}M6 15h${Math.round((w - 12) * 0.6)}"/></g>`;
const heart = (x, y, fill, s = 1) => `<path class="art-${fill}" transform="translate(${x} ${y}) scale(${s})" d="M0 6C-4 0-12 1-12 8c0 6 12 13 12 13S12 14 12 8C12 1 4 0 0 6z"/>`;
const spark = (x, y) => `<path d="M${x} ${y - 7}v14M${x - 7} ${y}h14"/>`;

const ART = {
  classroom: `
    <rect class="art-3" x="44" y="14" width="150" height="76" rx="6"/>
    <path d="M70 76V58M94 76V40M118 76V50M142 76V30M166 76V46"/>
    <path d="M60 76h120"/>
    ${person(64, 112, 1)}${person(120, 106, 4)}${person(176, 112, 2)}
    ${spark(28, 30)}${spark(212, 22)}`,
  townhall: `
    <path class="art-4" d="M94 70h52l-6 64h-40z"/>
    <path d="M120 70V56"/><circle cx="120" cy="52" r="5"/>
    ${person(120, 24, 3, 0.9)}
    ${bubble(20, 22, 56, 1)}${bubble(166, 40, 52, 5)}
    ${person(40, 110, 2, 0.8)}${person(200, 110, 6, 0.8)}`,
  conference: `
    <rect class="art-5" x="30" y="10" width="180" height="88" rx="6"/>
    <rect class="art-1" x="46" y="26" width="92" height="12" rx="4"/>
    <rect class="art-1" x="46" y="46" width="70" height="12" rx="4"/>
    <rect class="art-1" x="46" y="66" width="82" height="12" rx="4"/>
    <rect x="156" y="30" width="40" height="40" rx="3"/>
    <path d="M164 38h8v8h-8zM180 38h8v8h-8zM164 54h8v8h-8zM182 56h4v4h-4z"/>
    ${person(56, 118, 4, 0.75)}${person(96, 120, 2, 0.75)}${person(136, 118, 3, 0.75)}${person(176, 120, 6, 0.75)}`,
  workshop: `
    <rect class="art-4" x="30" y="20" width="44" height="40" rx="3" transform="rotate(-6 52 40)"/>
    <rect class="art-2" x="84" y="16" width="44" height="40" rx="3" transform="rotate(4 106 36)"/>
    <rect class="art-5" x="138" y="22" width="44" height="40" rx="3" transform="rotate(-3 160 42)"/>
    <rect class="art-1" x="58" y="70" width="44" height="40" rx="3" transform="rotate(5 80 90)"/>
    <rect class="art-3" x="112" y="72" width="44" height="40" rx="3" transform="rotate(-5 134 92)"/>
    <path d="M40 34h22M94 30h22M148 36h22M68 84h20M122 86h22"/>
    ${spark(204, 100)}${spark(206, 24)}`,
  meetup: `
    ${person(60, 70, 1)}${person(104, 60, 4)}${person(148, 66, 2)}${person(190, 74, 5)}
    ${heart(82, 22, 2, 0.9)}${heart(128, 14, 6, 1.1)}${heart(172, 28, 2, 0.8)}
    <path d="M40 124c40-10 120-10 170 0"/>
    ${spark(30, 40)}`,
  party: `
    <path class="art-6" d="M86 82h68v44H86z"/>
    <path class="art-4" d="M94 62h52v20H94z"/>
    <path d="M120 62V48"/><path class="art-2" d="M120 36c4 4 4 8 0 12c-4-4-4-8 0-12z"/>
    <path d="M86 100c11 8 23-8 34 0s23-8 34 0"/>
    ${heart(48, 30, 2, 0.8)}${heart(196, 40, 1, 0.9)}
    <circle class="art-3" cx="40" cy="96" r="5"/><circle class="art-5" cx="204" cy="100" r="6"/><circle class="art-4" cx="180" cy="20" r="4"/>
    ${spark(60, 120)}${spark(176, 126)}`,
};

export function useArt(kind) {
  return `<svg viewBox="0 0 240 150" class="use-art-svg" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${ART[kind] || ''}</svg>`;
}

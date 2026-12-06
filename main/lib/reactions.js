// lib/reactions.js: which reactions a stage offers and which ones it accepts.
//
// A reaction is stored by name in uwustage_reactions.reaction_type: one of
// the five originals, or a library icon ("io-party-face", "lu-flame", ...).
// The presenter's set and the audience switch live in the stage's settings
// jsonb, so no migration is needed:
//   settings.reactions               ordered list of names (max MAX_SET)
//   settings.allowAudienceReactions  whether the audience may add their own
const ICON_NAMES = require('./icon-names');

const DEFAULT_REACTIONS = ['heart', 'fire', 'clap', 'wow', 'laugh'];
const MAX_SET = 16;
// How many distinct reactions the audience may add on top of the set.
const MAX_AUDIENCE_EXTRAS = 24;

function isReactionName(name) {
    if (typeof name !== 'string' || name.length > 64) return false;
    return DEFAULT_REACTIONS.includes(name) || ICON_NAMES.has(name);
}

function stageSet(settings) {
    return cleanSet(settings && settings.reactions) || DEFAULT_REACTIONS.slice();
}

function allowsAudience(settings) {
    return !!(settings && settings.allowAudienceReactions);
}

// A clean set from what a presenter sent: known names, no repeats, capped.
function cleanSet(list) {
    if (!Array.isArray(list)) return null;
    const out = [];
    for (const name of list) {
        if (isReactionName(name) && !out.includes(name)) out.push(name);
        if (out.length >= MAX_SET) break;
    }
    return out.length ? out : null;
}

module.exports = { DEFAULT_REACTIONS, MAX_SET, MAX_AUDIENCE_EXTRAS, isReactionName, stageSet, allowsAudience, cleanSet };

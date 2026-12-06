// Reactions shared by the presenter editor and the live audience page.
//
// A reaction is a name: one of the five originals below, or an icon from one
// of the libraries in js/icon-sets/ ("io-party-face", "lu-flame"). A stage's
// own set and whether its audience may add more are in stage.settings
// (main/lib/reactions.js on the server has the same rules).

const DEFAULT_REACTIONS = ["heart", "fire", "clap", "wow", "laugh"];
const MAX_REACTION_SET = 16;
const RECENT_REACTIONS_KEY = "stageconnect.recentReactions";

function reactionLabel(name) {
  if (DEFAULT_REACTIONS.includes(name)) return t(`reaction.${name}`);
  return iconSetTitle(name);
}

function stageReactionSet(stage) {
  const list = stage && stage.settings && Array.isArray(stage.settings.reactions) ? stage.settings.reactions : [];
  return list.length ? list : DEFAULT_REACTIONS.slice();
}

function stageAllowsAudience(stage) {
  return !!(stage && stage.settings && stage.settings.allowAudienceReactions);
}

// Icons picked lately, newest first, for the picker's Recent row.
function recentReactions() {
  try {
    const list = JSON.parse(localStorage.getItem(RECENT_REACTIONS_KEY) || "[]");
    return Array.isArray(list) ? list.filter((n) => typeof n === "string").slice(0, 24) : [];
  } catch {
    return [];
  }
}

function rememberReaction(name) {
  try {
    const list = [name, ...recentReactions().filter((n) => n !== name)].slice(0, 24);
    localStorage.setItem(RECENT_REACTIONS_KEY, JSON.stringify(list));
  } catch {
    // Not remembered.
  }
}

window.DEFAULT_REACTIONS = DEFAULT_REACTIONS;
window.MAX_REACTION_SET = MAX_REACTION_SET;
window.reactionLabel = reactionLabel;
window.stageReactionSet = stageReactionSet;
window.stageAllowsAudience = stageAllowsAudience;
window.recentReactions = recentReactions;
window.rememberReaction = rememberReaction;

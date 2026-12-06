// Builds main/assets/slug-words.json for the "Suggest a slug" button: one
// friendly adjective and two nouns, as in "sunny-otter-meadow".
//
// The words are picked by hand so a suggestion never lands on something
// awkward for the URL of someone's talk, and each is kept only if it is in
// docs/wordlist.json, 4 to 6 letters long.
//
//   node tools/make-slug-words.mjs

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = JSON.parse(readFileSync(join(root, "docs/wordlist.json"), "utf8"));
const known = new Set(Object.values(source).flat().filter((w) => /^[a-z]{4,6}$/.test(w)));

const ADJECTIVES = `
agile amber azure balmy bold brave breezy bright brisk bubbly calm candid cheery chief civic
clever cosmic cozy crisp curly dapper daring dewy eager early earthy easy epic fair fancy
fleet fluffy fond fresh frisky frosty fuzzy gentle giant glad golden grand happy hardy hearty
honest humble jolly jumbo keen kind lively loyal lucid lucky lunar magic mellow merry mighty
minty misty modest noble olive peppy perky plucky plush polite proud quick quiet rapid ready
regal rosy royal ruby rustic sandy savvy shiny silky silver sleek smart snappy snowy snug
solar sonic spry stellar steady sunny super swift tidy tiny trusty upbeat vivid warm wavy
wise witty zany zesty
`;

const NOUNS = `
acorn alpaca amber anchor apple arrow aspen atlas aurora badge bagel bamboo banjo basil beacon
beaver berry bison blossom breeze brook bubble button cactus camel canoe canyon cedar cello
cherry cinema clover cloud cobalt comet compass coral cosmos cotton crane crayon cricket
crystal daisy delta dingo dolphin dragon dune eagle echo ember falcon fern ferry fiddle
finch fjord flute forest fossil fox galaxy garden gecko geyser ginger glacier globe goose
granite grove guitar harbor harp hazel heron hippo honey island jasmine jelly kayak kettle
kite koala lagoon lantern lark lemon lily lotus lynx magnet mango maple marble meadow melon
meteor mint mocha moose mosaic nectar nickel noodle nova oasis ocean olive orbit orchid otter
owl panda parrot pebble pepper petal piano pickle pigeon pillow pine planet plum pony prism
puffin pumpkin quartz quill rabbit radar raven reef river robin rocket saffron salmon sapphire
sequoia shell sierra sonnet spark sparrow sprout squid summit sunset swan tango teapot thistle
thunder tiger toucan trail tulip tundra turtle valley velvet violet walnut walrus willow
window wombat yeti zebra zephyr
`;

const pick = (text) => [...new Set(text.split(/\s+/).filter((w) => known.has(w)))].sort();
const out = { adjectives: pick(ADJECTIVES), words: pick(NOUNS) };
writeFileSync(join(root, "main/assets/slug-words.json"), JSON.stringify(out));
console.log(`slug-words.json: ${out.adjectives.length} adjectives, ${out.words.length} nouns`);

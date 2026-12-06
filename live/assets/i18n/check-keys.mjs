// node assets/i18n/check-keys.mjs (.mjs: main/ is a CommonJS package for its API routes) [--usage]
//
// Checks every locale file against en.json (docs/i18n-retrofit-spec.md §11.2).
// --usage also scans the site's HTML and JS for keys used but missing from
// en.json, and keys in en.json used nowhere.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const PLURAL = /\.(zero|one|two|few|many|other)$/;
const load = (f) => JSON.parse(readFileSync(join(here, f), 'utf8'));
const placeholders = (s) => [...String(s).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
const baseOf = (k) => k.replace(PLURAL, '');

const en = load('en.json');
const enBases = new Set(Object.keys(en).map(baseOf));
let errors = 0;

for (const file of readdirSync(here).filter((f) => f.endsWith('.json') && f !== 'en.json')) {
  const loc = load(file);
  const report = (msg) => { errors++; console.error(`${file}: ${msg}`); };
  const locBases = new Set(Object.keys(loc).map(baseOf));
  for (const b of enBases) if (!locBases.has(b)) report(`missing ${b}`);
  for (const b of locBases) if (!enBases.has(b)) report(`not in en.json: ${b}`);
  for (const b of locBases) {
    const isPlural = Object.keys(loc).some((k) => k !== b && baseOf(k) === b);
    if (isPlural && loc[`${b}.other`] === undefined) report(`plural ${b} has no .other`);
  }
  for (const [k, v] of Object.entries(loc)) {
    const ref = en[k] ?? en[`${baseOf(k)}.other`];
    if (ref !== undefined && placeholders(ref) !== placeholders(v)) report(`placeholders differ in ${k}`);
    if (v === '') report(`empty value ${k}`);
  }
  const same = Object.keys(loc).filter((k) => en[k] !== undefined && en[k] === loc[k]);
  if (same.length) console.warn(`${file}: ${same.length} values identical to English (check): ${same.slice(0, 12).join(', ')}${same.length > 12 ? ', ...' : ''}`);
}

if (process.argv.includes('--usage')) {
  const siteRoots = [join(here, '../..'), join(here, '../../../live')];
  const used = new Set();
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (['node_modules', 'icon-sets', 'api', 'lib'].includes(name) || name.endsWith('.json')) continue;
      if (statSync(full).isDirectory()) { walk(full); continue; }
      if (!/\.(html|js)$/.test(name)) continue;
      const src = readFileSync(full, 'utf8');
      for (const m of src.matchAll(/data-i18n="([^"]+)"/g)) used.add(m[1]);
      for (const m of src.matchAll(/data-i18n-attr="([^"]+)"/g)) m[1].split(',').forEach((p) => used.add(p.split(':')[1].trim()));
      for (const m of src.matchAll(/\bt\(\s*['"`]([a-z0-9.-]+)['"`]/g)) used.add(m[1]);
      // Keys handed over in objects: tours, tray views, picker tabs.
      for (const m of src.matchAll(/\b(?:i18n|label|text):\s*['"]([a-z0-9-]+\.[a-z0-9.-]+)['"]/g)) used.add(m[1]);
      // Keys passed to the pages' own helpers.
      for (const m of src.matchAll(/\b(?:emptyNote|i18nText|panelHeader|emptyPanel|toggleSection)\(([^)]*)\)/g)) {
        for (const k of m[1].matchAll(/['"]([a-z0-9-]+\.[a-z0-9.-]+)['"]/g)) used.add(k[1]);
      }
      // t(cond ? 'a.b' : 'c.d')
      for (const m of src.matchAll(/\bt\(\s*[^'"`()]+\?\s*['"]([a-z0-9.-]+)['"]\s*:\s*['"]([a-z0-9.-]+)['"]/g)) { used.add(m[1]); used.add(m[2]); }
    }
  };
  siteRoots.forEach(walk);
  if (process.argv.includes('--list')) console.log([...used].sort().join('\n'));
  for (const k of [...used]) if (k.endsWith('.') || k.includes('$')) used.delete(k);
  for (const k of used) if (!enBases.has(k) && en[k] === undefined) { errors++; console.error(`used but missing from en.json: ${k}`); }
  const dynamicPrefixes = ['live.react-', 'live.survey-', 'reaction.', 'feature.', 'theme.swatch.', 'theme.mode-', 'tour.', 'p2p.status.', 'picker.lib.', 'home.strip.', 'home.demo.'];
  const unused = [...enBases].filter((k) => !used.has(k) && !dynamicPrefixes.some((p) => k.startsWith(p)));
  if (unused.length) console.warn(`en.json keys used nowhere (${unused.length}): ${unused.join(', ')}`);
}

if (errors) { console.error(`${errors} problem(s)`); process.exit(1); }
console.log('i18n keys OK');

// Converts measured PoE2 mod weights (rows copied from poe2db's Modifiers Calc, compiled by Krakenbul)
// into site/weights2.json keyed by the simulator's mod ids.
//   node scripts/import_weights2.mjs rows.json
// rows.json: [{ "cls": "Gloves", "text": "+(16—21)% to Fire Resistance", "level": 24, "affix": "Suffix", "weight": 1000 }, ...]
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ctx = { console, Math, JSON, Object, Array, Set, Map, String, Number }; ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(readFileSync(join(root, 'site', 'engine.js'), 'utf8'), ctx);
ctx.Craft.prep('poe2', JSON.parse(readFileSync(join(root, 'site', 'data.json'), 'utf8')).poe2);
const rows = JSON.parse(readFileSync(process.argv[2], 'utf8'));
// normalise mod text: numbers and ranges → #, dashes unified, case/space folded
const norm = t => String(t).replace(/\[([^|\]]*\|)?([^\]]*)\]/g, '$2').replace(/[—–]/g, '-').replace(/\(?[+-]?\d+(\.\d+)?(-\d+(\.\d+)?)?\)?/g, '#').replace(/\s+/g, ' ').trim().toLowerCase();
const mods = ctx.Craft.DB.poe2.modList;
const idx = {};
for (const m of mods) { if (!m.text || !['p', 's'].includes(m.gen)) continue; const k = norm(m.text) + '|' + m.req + '|' + m.gen; (idx[k] = idx[k] || []).push(m); }
const out = {}; const miss = []; let hit = 0;
for (const r of rows) {
  const gen = /^pre/i.test(r.affix) ? 'p' : /^suf/i.test(r.affix) ? 's' : null;
  const cand = (idx[norm(r.text) + '|' + r.level + '|' + gen] || []).filter(m => !m.dom || m.dom === 'i');
  if (!cand.length || !(r.weight >= 0)) { miss.push(r); continue; }
  for (const m of cand) out[(r.cls ? r.cls + '|' : '') + m.id] = +r.weight;
  hit++;
}
const meta = { source: 'poe2db.tw Modifiers Calc — weights compiled by Krakenbul (Prohibited Library)', licence: 'CC BY-NC-SA 3.0', imported: new Date().toISOString().slice(0, 10), rows: rows.length, matched: hit };
writeFileSync(join(root, 'site', 'weights2.json'), JSON.stringify({ meta, weights: out }));
console.log(`matched ${hit}/${rows.length} rows → ${Object.keys(out).length} weights`);
if (miss.length) console.log('unmatched (first 15):', miss.slice(0, 15).map(r => `${r.cls}: ${r.text} (lv ${r.level}, ${r.affix})`).join('\n  '));

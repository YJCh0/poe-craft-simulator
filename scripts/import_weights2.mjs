// Converts measured PoE2 mod weights read from poe2db's Modifiers Calc (compiled by Krakenbul, Prohibited Library)
// into site/weights2.json keyed by the simulator's mod ids.
//   node scripts/import_weights2.mjs names.txt body.txt
// names.txt: space-separated pane names, e.g. "normal1IncreasedLife" (1 = prefix, 2 = suffix, then the mod group)
// body.txt:  one line per poe2db page: "<page> <idx>=<weight>|<idx>=<lvl>:<w>,<lvl>:<w> ..."; a line starting with "~" lists only
//            the differences from the first page of the same class ("-<idx>" = pane absent). Weight 1 means "seen, weight unknown".
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ctx = { console, Math, JSON, Object, Array, Set, Map, String, Number }; ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(readFileSync(join(root, 'site', 'engine.js'), 'utf8'), ctx);
ctx.Craft.prep('poe2', JSON.parse(readFileSync(join(root, 'site', 'data.json'), 'utf8')).poe2);
const mods = ctx.Craft.DB.poe2.modList;
const names = readFileSync(process.argv[2], 'utf8').trim().split(/\s+/);
const input = {}; const baseOf = {};
for (const line of readFileSync(process.argv[3], 'utf8').split('\n')) {
  if (!line.trim()) continue; const diff = line.startsWith('~'); const [page, ...parts] = line.replace(/^~/, '').trim().split(/\s+/);
  const cls = page.replace(/_(str|dex|int)(_(dex|int))*$/, '');
  const panes = diff ? JSON.parse(JSON.stringify(baseOf[cls] || {})) : {};
  for (const p of parts) {
    if (p.startsWith('-')) { delete panes[names[+p.slice(1)]]; continue; }
    const [i, v] = p.split('='); panes[names[+i]] = v.includes(':') ? v.split(',').map(x => x.split(':').map(Number)) : [[null, +v]];
  }
  if (!diff) baseOf[cls] = panes; input[page] = panes;
}

const CLASS = { Gloves: 'Gloves', Boots: 'Boots', Helmets: 'Helmet', Body_Armours: 'Body Armour', Shields: 'Shield', Bucklers: 'Buckler', Foci: 'Focus',
  Quivers: 'Quiver', Amulets: 'Amulet', Rings: 'Ring', Belts: 'Belt', One_Hand_Maces: 'One Hand Mace', Two_Hand_Maces: 'Two Hand Mace', Spears: 'Spear',
  Quarterstaves: 'Warstaff', Wands: 'Wand', Staves: 'Staff', Bows: 'Bow', Crossbows: 'Crossbow', Sceptres: 'Sceptre', Talismans: 'Talisman', Jewels: 'Jewel' };
function variant(page) {
  const m = page.match(/^([A-Za-z_]+?)(?:_((?:str|dex|int)(?:_(?:dex|int))*))?$/); const cls = CLASS[m[1]]; if (!cls) return null;
  if (!m[2]) return cls;
  const shield = /^(Shields|Bucklers)$/.test(m[1]);
  return `${cls}/${m[2]}_${shield ? 'shield' : 'armour'}`;
}
// index our mods by group|gen|level
const idx = new Map(), gmods = new Map();
for (const m of mods) { if (!['p', 's'].includes(m.gen)) continue; for (const g of m.groups) { const k = `${g}|${m.gen}|${m.req}`; if (!idx.has(k)) idx.set(k, []); idx.get(k).push(m); const k2 = `${g}|${m.gen}`; if (!gmods.has(k2)) gmods.set(k2, []); gmods.get(k2).push(m); } }

const weights = {}; const miss = new Set(); let rows = 0, hit = 0;
for (const [page, panes] of Object.entries(input)) {
  const vk = variant(page); if (!vk) { console.log('skip page', page); continue; }
  for (const [pane, list] of Object.entries(panes)) {
    const pm = pane.match(/^(normal|marksman|decay|desecrated)([12])(.+)$/); if (!pm) continue;
    const gen = pm[2] === '1' ? 'p' : 's'; const group = pm[3];
    // the same group and level can hold several mods (e.g. one per element); skip levels whose weights disagree
    const perLvl = new Map(); for (const [lvl, w] of list) { if (!perLvl.has(lvl)) perLvl.set(lvl, new Set()); perLvl.get(lvl).add(w); }
    for (const [lvl, ws] of perLvl) {
      rows++; if (ws.size > 1) { miss.add(`${pane}@${lvl}(mixed)`); continue; }
      const w = [...ws][0]; if (w === 1) continue; // "1" = present on the trade site, weight not measured
      const cand = lvl == null ? (gmods.get(`${group}|${gen}`) || []) : (idx.get(`${group}|${gen}|${lvl}`) || []);
      if (!cand.length) { miss.add(`${pane}@${lvl}`); continue; }
      hit++; for (const m of cand) weights[`${vk}|${m.id}`] = w;
    }
  }
}
// collapse: if every variant of a class agrees, store once under the class
const byCls = {};
for (const [k, w] of Object.entries(weights)) { const [vk, id] = k.split('|'); const cls = vk.split('/')[0]; ((byCls[cls] = byCls[cls] || {})[id] = byCls[cls][id] || new Set()).add(w); }
const out = {};
for (const [k, w] of Object.entries(weights)) { const [vk, id] = k.split('|'); const cls = vk.split('/')[0]; if (byCls[cls][id].size === 1) out[`${cls}|${id}`] = w; else out[k] = w; }
const meta = { source: 'poe2db.tw Modifiers Calc — weights compiled by Krakenbul (Prohibited Library Discord)', url: 'https://poe2db.tw/us/weightings',
  licence: 'CC BY-NC-SA 3.0 (https://creativecommons.org/licenses/by-nc-sa/3.0/)', patch: '0.5', imported: new Date().toISOString().slice(0, 10),
  pages: Object.keys(input).length, rows, matched: hit, entries: Object.keys(out).length };
writeFileSync(join(root, 'site', 'weights2.json'), JSON.stringify({ meta, weights: out }));
console.log(JSON.stringify(meta));
if (miss.size) console.log(`unmatched ${miss.size} (first 25):`, [...miss].slice(0, 25).join(', '));

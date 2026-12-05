// every currency/consumable name the app can show, and its art path from RePoE base_items
const { C } = require('../lib/match2.js'); const fs = require('fs'); const P = global.Prices;
const names = { poe1: new Set(), poe2: new Set() };
for (const a of Object.values(C.A)) { names[a.game].add(a.en); (a.beasts || []).forEach(b => names[a.game].add(b)); }
for (const g of ['poe1', 'poe2']) { for (const k of (P.keys ? P.keys(g) : [])) names[g].add(k); }
for (const e of C.DB.poe1.ess || []) names.poe1.add(e[0]);
for (const f of C.DB.poe1.fos || []) names.poe1.add(f.n);
['Primitive Chaotic Resonator', 'Potent Chaotic Resonator', 'Powerful Chaotic Resonator', 'Prime Chaotic Resonator'].forEach(n => names.poe1.add(n));
for (const o of C.OMENS2) names.poe2.add('Omen of ' + o[2]);
for (const o of C.benchOptions ? [] : []) ;
for (const b of C.DB.poe1.bench || []) for (const [k] of P.parseCost(b[2])) names.poe1.add(k);
for (const k of Object.values(C.LF || {})) names.poe1.add(k);
const out = {};
for (const [g, f] of [['poe1', require('path').join(process.env.REPOE_DIR || 'repoe', 'data/base_items.json')], ['poe2', require('path').join(process.env.REPOE2_DIR || 'repoe2', 'data/base_items.json')]]) {
  const B = JSON.parse(fs.readFileSync(f)); const byName = {};
  for (const v of Object.values(B)) { const dds = (v.visual_identity || {}).dds_file; if (v.name && dds && !byName[v.name]) byName[v.name] = dds; }
  out[g] = {}; const miss = [];
  for (const n of names[g]) { const dds = byName[n]; if (dds) out[g][n] = dds.replace(/^Art\/2DItems\//, '').replace(/\.dds$/, ''); else miss.push(n); }
  console.log(g, 'names', names[g].size, 'with art', Object.keys(out[g]).length, 'missing', miss.length); console.log('  missing:', miss.slice(0, 60).join(' | '));
}
fs.writeFileSync('art.json', JSON.stringify(out, null, 1));

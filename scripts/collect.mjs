// Daily price collector (run by .github/workflows/prices.yml).
// Loads site/market.js — the same code the app uses — fetches poe.ninja once for each game,
// and writes the merged history to data/market.json plus a small data/latest.json.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = join(root, 'data'), file = join(dataDir, 'market.json');
const UA = 'PoECraftSim-collector/1.0 (+https://github.com/YJCh0/poe-craft-simulator)';
const store = {};
const ctx = {
  localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } },
  console, Date, JSON, Math, Object, Array, String, Number, Promise, encodeURIComponent, setTimeout,
};
ctx.window = ctx;
ctx.native = {
  fetchJSON: async url => {
    for (let i = 0; i < 3; i++) {
      const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
      if (r.ok) return r.json();
      if (r.status === 404) throw new Error('404 ' + url);
      await new Promise(s => setTimeout(s, 3000 * (i + 1)));
    }
    throw new Error('failed ' + url);
  },
};
vm.createContext(ctx);
vm.runInContext(readFileSync(join(root, 'site', 'market.js'), 'utf8'), ctx, { filename: 'market.js' });
const M = ctx.Market;
M.config({ remote: '' }); // the collector is the source: always ask poe.ninja directly
if (existsSync(file)) M.importAll(readFileSync(file, 'utf8'));

let ok = 0;
for (const g of ['poe1', 'poe2']) {
  const r = await M.update(g, true);
  console.log(g, JSON.stringify(r));
  if (r.ok) ok++;
}
if (!ok) { console.error('No game updated'); process.exit(1); }
mkdirSync(dataDir, { recursive: true });
const db = M.dump();
writeFileSync(file, JSON.stringify(db));
const latest = { updated: db.updated };
for (const g of ['poe1', 'poe2']) { const ds = Object.keys(db[g].days).sort(); const d = ds[ds.length - 1]; latest[g] = { league: db[g].league, day: d, days: ds.length, prices: d ? db[g].days[d].p : {} }; }
writeFileSync(join(dataDir, 'latest.json'), JSON.stringify(latest, null, 1));
console.log('wrote', file);

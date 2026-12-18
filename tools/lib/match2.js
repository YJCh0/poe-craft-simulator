// Mod matcher v2: special-source mods, influence, value multipliers, affix names, fractured mods.
global.window = global; const store = {}; global.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => store[k] = String(v) }; global.performance = require('perf_hooks').performance;
const R = process.env.SITE || require('path').resolve(__dirname, '../..', 'site') + '/';
for (const f of ['prices-snapshot.js', 'market.js', 'prices.js', 'engine.js', 'advisor.js', 'ev.js', 'recipe.js']) require(R + f);
const C = Craft, fs = require('fs');
const D = JSON.parse(fs.readFileSync(R + 'data.json')); C.prep('poe1', D.poe1); C.prep('poe2', D.poe2);
Market.importAll(fs.readFileSync(require('path').resolve(__dirname, '../..', 'data/market.json'), 'utf8'));
const w2 = JSON.parse(fs.readFileSync(R + 'weights2.json')); C.setWeights2(w2.weights, w2.meta);
const INFL = { shaper: 'shaper', elder: 'elder', crusader: 'crusader', redeemer: 'eyrie', hunter: 'basilisk', warlord: 'adjudicator' };
const clean = t => t.replace(/\[([^|\]]*\|)?([^\]]*)\]/g, '$2');
function rangeLine(l) {
  const ranges = []; let s = clean(l), out = '', last = 0; const tok = /\((-?[\d.]+)-(-?[\d.]+)\)|(-?\d+(?:\.\d+)?)/g; let m;
  while ((m = tok.exec(s))) { out += s.slice(last, m.index).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); out += '(-?[\\d.]+)'; ranges.push(m[1] != null ? [+m[1], +m[2]] : [+m[3], +m[3]]); last = tok.lastIndex; }
  out += s.slice(last).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return { re: new RegExp('^' + out.replace(/^\\\+/, '\\+?') + '$', 'i'), ranges };
}
// a listing line matches a mod line when the text matches and every number fits the range times the value multiplier
function matchLine(modLine, itemLine, mult) {
  const { re, ranges } = rangeLine(modLine); const x = clean(itemLine).match(re); if (!x) return false;
  return ranges.every((r, k) => { const v = +x[k + 1]; let lo = Math.min(r[0], r[1]) * mult.lo, hi = Math.max(r[0], r[1]) * mult.hi; if (lo > hi) [lo, hi] = [hi, lo]; return v >= lo - 1 - 1e-9 && v <= hi + 1 + 1e-9; });
}
function startItem(s) {
  const infl = (s.influences || []).map(x => INFL[x]).filter(Boolean);
  const it = C.newItem(s.game, s.base, s.ilvl, infl.length ? infl : undefined); it.rarity = 'rare';
  if (s.quality && s.quality.tag) it.quality = { tag: s.quality.tag, val: s.quality.val };
  return it;
}
function analyse(s, opt = {}) {
  const g = s.game, d = C.DB[g]; const base = d.bases.find(b => b.name === s.base); if (!base) return { err: 'base not in data: ' + s.base };
  const it = startItem(s);
  const doms = g === 'poe1' ? ['i', 's', 'u', 'd'] : ['i', 's', 'D'];
  const seen = new Set(); const pool = [];
  for (const e of C.pool(it, { ignoreCap: true, ignoreGroups: true, doms })) if (!seen.has(e.m.id)) { seen.add(e.m.id); pool.push({ m: e.m, w: e.w }); }
  // special-source mods with no natural weight (essence-only, delve, veiled, desecrated): matchable; the advisor reaches them with essences, fossils, veiled orbs, bones
  for (const m of d.modList) if (!seen.has(m.id) && ((doms.includes(m.dom) && m.dom !== 'i') || (m.dom === 'i' && /Delve/.test(m.id))) && (m.gen === 'p' || m.gen === 's')) { seen.add(m.id); pool.push({ m, w: 0, special: true }); }
  // elevated (Maven) and other zero-weight influence mods: matchable, not rollable
  if ((s.influences || []).length) for (const m of d.modList) if (!seen.has(m.id) && /Elevated/.test(m.name || '') && (m.gen === 'p' || m.gen === 's')) { seen.add(m.id); pool.push({ m, w: 0, elevated: true }); }
  const lines = s.mods.map(m => m[0]); const meta = s.mods;
  function pass(magFor) {
    const used = new Array(lines.length).fill(false); const cands = [];
    for (const e of pool) {
      const ml = e.m.text.split('\n'); const assign = []; const mult = magFor(e.m);
      for (const l of ml) { const j = lines.findIndex((x, k) => !assign.includes(k) && matchLine(l, x, mult)); if (j < 0) { assign.length = 0; break; } assign.push(j); }
      if (assign.length === ml.length) {
        const mt = meta[assign[0]]; let score = ml.length * 10;
        if (mt[1] && e.m.name === mt[1]) score += 20;         // same affix name as the trade site
        if (mt[3] != null && mt[3] === e.m.req) score += 6;    // same mod level
        if (mt[2] && /^[PS]\d/.test(mt[2]) && (mt[2][0] === 'P') !== (e.m.gen === 'p')) score -= 30;
        cands.push({ e, assign, score });
      }
    }
    cands.sort((a, b) => b.score - a.score);
    const chosen = []; const groups = new Set();
    for (const c of cands) { if (c.assign.some(j => used[j])) continue; if (c.e.m.groups.some(x => groups.has(x))) continue; c.assign.forEach(j => used[j] = true); c.e.m.groups.forEach(x => groups.add(x)); chosen.push(c); }
    return { chosen, used };
  }
  const q = it.quality && it.quality.tag ? it.quality : null;
  const baseMag = m => { const b = C.magnitudeMul(it, null, m) * (q && C.qualityApplies(it, m) ? 1 + q.val / 100 : 1); return { lo: b, hi: b }; };
  let { chosen, used } = pass(baseMag);
  // second pass: magnitude mods found on the item scale the others
  const magMods = chosen.filter(c => /Modifier magnitudes/.test(c.e.m.text));
  if (magMods.length) {
    const tmp = C.clone(it); tmp.base = it.base; tmp.mods = magMods.map(c => ({ id: c.e.m.id, side: c.e.m.gen, r: [0.5] }));
    const lo = m => { const t = C.clone(tmp); t.base = it.base; t.mods.forEach(x => x.r = [0]); return C.magnitudeMul(t, null, m); }, hi = m => { const t = C.clone(tmp); t.base = it.base; t.mods.forEach(x => x.r = [1]); return C.magnitudeMul(t, null, m); };
    ({ chosen, used } = pass(m => { const qq = q && C.qualityApplies(it, m) ? 1 + q.val / 100 : 1; return { lo: lo(m) * qq, hi: hi(m) * qq }; }));
  }
  const unmatched = lines.filter((l, j) => !used[j]);
  const rows = chosen.map(c => {
    const m = c.e.m; const tr = C.tierOf(it, m); const src = meta[c.assign[0]];
    return { lines: c.assign.map(j => lines[j]).join(' / '), id: m.id, gen: m.gen, dom: m.dom, req: m.req, tradeName: src[1], tradeTier: src[2], tradeLevel: src[3], origin: src[4], fractured: c.assign.some(j => meta[j][4] === 'fractured'),
      ourTier: tr ? tr.t : null, ourTiers: tr ? tr.n : null, weight: c.e.w, elevated: !!c.e.elevated, key: m.type + '|' + m.gen, mod: m, assign: c.assign };
  });
  const np = rows.filter(r => r.gen === 'p').length, ns = rows.filter(r => r.gen === 's').length;
  return { it, rows, unmatched, np, ns, legal: !unmatched.length && np <= C.maxAff(it, 'p') && ns <= C.maxAff(it, 's') };
}
module.exports = { analyse, startItem, C, INFL };

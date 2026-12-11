// Validation v4 (simulator 1.4.0): items read with the app's own paste parser (ItemText), look-ahead AI, no price cap.
// MODE=B: blank base -> listing.  MODE=AB: another listing of the same base (A, owned) -> listing (B).
// usage: node run3.js <items.json> <out.json> [shard] [nShards]
const path = require('path'); const fs = require('fs');
const [inF, outF, shard = '0', nSh = '1'] = process.argv.slice(2).map((x, i) => i < 2 ? path.resolve(x) : x);
const { C } = require('../lib/match2.js'); require(require('path').resolve(__dirname, '../..', 'site/itemtext.js'));
const IT = global.ItemText, P = global.Prices, EV = global.EV, A = global.Advisor;
if (process.env.FLUX === '0') A.FX.on = false; // 1.6.14: PoE2 goals may count elemental resistances as the resistance a flux turns them into
const MODE = process.env.MODE || 'B'; const RUNS = +(process.env.RUNS || 30), MAXS = 90, NREP = 20000;
const CUR = { chaos: 'Chaos Orb', divine: 'Divine Orb', exalted: 'Exalted Orb', mirror: 'Mirror of Kalandra', alch: 'Orb of Alchemy', fusing: 'Orb of Fusing', vaal: 'Vaal Orb', alt: 'Orb of Alteration', regal: 'Regal Orb', annul: 'Orb of Annulment', aug: 'Orb of Augmentation', transmute: 'Orb of Transmutation', chance: 'Orb of Chance', scour: 'Orb of Scouring', 'greater-exalted-orb': 'Greater Exalted Orb' };
const priceDiv = (g, pr) => { if (!pr) return null; const k = CUR[pr.c]; if (!k) return null; return pr.a * P.price(g, k) / P.divine(g); };
const S = JSON.parse(fs.readFileSync(inF)).items;
const outRows = fs.existsSync(outF) ? JSON.parse(fs.readFileSync(outF)) : []; const done = new Set(outRows.map(r => r.id));
const items = S.filter((_, i) => i % +nSh === +shard).filter(s => !done.has(s.id));
function coreOf(res) {
  const cand = res.rows.filter(r => !r.frac && !r.bench && r.tier && !/Elevated/.test(C.DB[res.game].mods[r.id].name || ''));
  return cand.slice().sort((x, y) => x.tier / x.tiers - y.tier / y.tiers || x.tier - y.tier).slice(0, 3).map(r => ({ key: r.key, tmax: r.tier, label: r.text }));
}
(async () => {
  for (const s of items) {
    const t0 = Date.now(); const g = s.game; const div = P.divine(g);
    const B = IT.build(s.text, g);
    const row = { id: s.id, game: g, base: s.base, cat: s.cat, band: s.band, ilvl: s.ilvl, rarity: s.rarity, price: s.price, priceDiv: priceDiv(g, s.price), mode: MODE };
    if (B.err) { row.err = 'base not in data: ' + s.base; row.reasons = [row.err]; outRows.push(row); fs.writeFileSync(outF, JSON.stringify(outRows)); continue; }
    row.lines = B.fields.lines.length; row.unmatched = B.unmatched; row.warn = B.warn;
    row.mods = B.rows.map(r => ({ line: r.text, id: r.id, side: r.gen, tier: r.tier, tiers: r.tiers, special: r.special, bench: r.bench, frac: r.frac }));
    const SL = process.env.SLACK || '0'; const core = coreOf(B).map(x => Object.assign({}, x, { tmax: SL === 'any' ? 99 : x.tmax + +SL })); row.slack = SL; row.targets = core.map(t => `${t.label} (T${t.tmax}+)`);
    const reasons = [];
    if (s.corrupted) reasons.push('Corrupted listing'); if (s.mirrored) reasons.push('Mirrored copy');
    if (B.rows.some(r => r.frac)) reasons.push('Fractured mods'); if (B.rows.some(r => r.bench)) reasons.push('Bench-crafted line');
    if (B.unmatched.length) reasons.push('Unmatched lines: ' + B.unmatched.join(' | '));
    if (!core.length) { row.reasons = reasons.concat(['No rollable target mods']); outRows.push(row); fs.writeFileSync(outF, JSON.stringify(outRows)); continue; }
    // start item
    let start;
    if (MODE === 'AB') {
      const Ares = IT.build(s.textA, g); if (Ares.err || Ares.item.base.name !== B.item.base.name) { row.reasons = ['A not usable']; outRows.push(row); continue; }
      start = Ares.item; row.A = { base: s.baseA, price: s.priceA, priceDiv: priceDiv(g, s.priceA), mods: Ares.rows.map(r => r.text), unmatched: Ares.unmatched, corrupted: !!start.corrupted };
      row.A.metAtStart = [...A.metSet(start, core, 99)].length; row.A.ilvl = start.ilvl;
      { const d = C.DB[g], tags = C.itemTags(start); row.A.tooLow = core.filter(t => { const [ty, ge] = t.key.split('|'); const fam = d.modList.filter(m => m.type === ty && m.gen === ge && m.dom === 'i' && C.baseWeight(m, tags) > 0).sort((p, q) => q.req - p.req); return fam.length && fam[Math.min(t.tmax, fam.length) - 1].req > start.ilvl; }).length; }
      if (start.corrupted) { row.reasons = ['A is corrupted']; outRows.push(row); continue; }
    } else {
      start = C.newItem(g, B.item.base.name, B.item.ilvl, B.item.infl && B.item.infl.length ? B.item.infl : undefined, B.item.cj); if (B.item.quality) start.quality = B.item.quality;
      const fr = B.item.mods.filter(m => m.frac && m.id); if (fr.length) { start.rarity = 'rare'; start.mods = C.clone(fr); }
    }
    // repeat methods from the start item
    const run = (id, w) => { C.A[id].run(w, { omens: new Set() }); return [[C.A[id].en, 1]]; };
    const fresh = w => { const n = C.newItem(g, start.base.name, start.ilvl, start.infl, start.cj); n.quality = start.quality; for (const k of Object.keys(w)) delete w[k]; Object.assign(w, n); w.base = start.base; return [['Base item', 1]]; };
    const hasFrac = start.mods.some(m => m.frac);
    const methods = g === 'poe1'
      ? [['Staged + annul repair', w => { if (hasFrac) throw new Error('fractured start'); return EV.stagedTry(w, core, 99); }], ['Staged: magic → Regal → Exalt', w => { if (hasFrac) throw new Error('fractured start'); return EV.stagedTry(w, core, 99, { repair: 0 }); }], ['Scour + Alchemy', w => hasFrac ? run('chaos', w) : [...(w.rarity !== 'normal' ? run('scour', w) : []), ...run('alch', w)]], ['Chaos Orb spam', w => { if (w.rarity !== 'rare') { if (w.rarity !== 'normal') run('scour', w); run('alch', w); } return run('chaos', w); }]]
      : [['Staged + annul repair', w => { if (hasFrac) throw new Error('fractured start'); return EV.stagedTry(w, core, 99); }], ['Staged: magic → Regal → Exalt', w => { if (hasFrac) throw new Error('fractured start'); return EV.stagedTry(w, core, 99, { repair: 0 }); }], ['New base + Alchemy', w => hasFrac ? run('p2_chaos', w) : [...fresh(w), ...run('p2_alch', w)]], ['Chaos Orb spam', w => { if (w.rarity !== 'rare') { fresh(w); run('p2_alch', w); } return run('p2_chaos', w); }]];
    row.baselines = []; let best = null;
    for (const [name, fn] of methods) {
      const s1 = C.clone(start); s1.base = start.base;
      // a blank PoE1 base is alched once, so every loop try pays for Scour + Alchemy (as a real loop does)
      if (g === 'poe1' && s1.rarity === 'normal') run('alch', s1);
      let est; try { est = EV.estimateP(s1, core, fn, { trials: +(process.env.NREP || NREP), maxTrials: +(process.env.MAXT || 200000), minHits: 30 }); } catch (e) { continue; }
      const per = EV.costOf(g, Object.fromEntries(est.consume)) / div;
      // a PoE1 loop reuses one base, which the advisor's runs pay for too (from 1.6.11; before, only the advisor paid it)
      const baseDiv = g === 'poe1' && MODE !== 'AB' ? EV.costOf(g, { 'Base item': 1 }) / div : 0;
      const b = { name, p: est.p, pMethod: est.method, hits: est.hits, trials: est.trials, costPerTryDiv: per, baseDiv, expectedDiv: est.p > 0 ? per / est.p + baseDiv : null };
      row.baselines.push(b); if (b.expectedDiv && (!best || b.expectedDiv < best.b.expectedDiv)) best = { b, est };
    }
    const fallback = best ? { p: best.est.p, consume: best.est.consume, label: best.b.name } : null;
    const pol = await EV.policy(start, core, { tmax: 99, runs: RUNS, maxSteps: MAXS, trials: 40, trace: true, keepRuns: true, priceCap: false, lookahead: true, staged: process.env.STAGED !== '0', fallback, ownItem: MODE === 'AB' });
    const runs = pol.runsOut || []; const okRuns = runs.filter(r => r.ok); const direct = okRuns.filter(r => !r.viaLoop);
    const spentAll = {}; runs.forEach(r => { for (const k in r.spent) spentAll[k] = (spentAll[k] || 0) + r.spent[k]; });
    const perFinished = okRuns.length ? Object.entries(spentAll).map(([k, q]) => ({ k, q: q / okRuns.length, div: q / okRuns.length * P.price(g, k) / div })).sort((x, y) => y.div - x.div) : [];
    const first = {}; for (const r of runs) if (r.steps > 0 && r.trace && r.trace[0]) first[r.trace[0]] = (first[r.trace[0]] || 0) + 1;
    const ex = direct.sort((x, y) => EV.costOf(g, x.spent) - EV.costOf(g, y.spent))[Math.floor(direct.length / 2)] || runs[0];
    row.policy = { runs: RUNS, okRate: okRuns.length / RUNS, directRate: direct.length / RUNS, viaLoop: pol.viaLoop || 0, stopped: pol.stopped || 0,
      contRuns: runs.filter(r => (r.trace || []).some(x => /^Staged: continue/.test(x))).length, expectedDiv: pol.ok ? pol.total / div : null, medianDiv: pol.ok ? pol.median / div : null, perFinished, firstStep: Object.entries(first).sort((x, y) => y[1] - x[1])[0] || null,
      example: ex ? { ok: ex.ok && !ex.viaLoop, steps: ex.steps, costDiv: EV.costOf(g, ex.spent) / div, trace: ex.trace } : null };
    if (!direct.length && best) reasons.push(`AI handed every run to the repeat method (${best.b.name})`);
    if (!best && !direct.length) reasons.push('No method finished (a target needs an essence, veiled orb, fossil or bone)');
    row.reasons = reasons; row.secs = (Date.now() - t0) / 1000; outRows.push(row);
    console.error(`${MODE} ${g} ${s.base} direct ${row.policy.directRate} EV ${row.policy.expectedDiv && row.policy.expectedDiv.toFixed(2)} price ${row.priceDiv && row.priceDiv.toFixed(2)} (${row.secs}s)`);
    fs.writeFileSync(outF, JSON.stringify(outRows));
  }
  fs.writeFileSync(outF, JSON.stringify(outRows)); console.error('DONE', outRows.length);
})();

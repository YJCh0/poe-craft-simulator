// Validation v3 (simulator 1.3.0): price cap off, rare-target fallback, 40 runs, fractured starts, influence, value multipliers.
// usage: node run2.js <samples.json> <out.json> [shard] [nShards]
const path = require('path'); const fs = require('fs');
const [inF, outF, shard = '0', nSh = '1'] = process.argv.slice(2).map((x, i) => i < 2 ? path.resolve(x) : x);
const { analyse, startItem, C } = require('./match2.js');
const P = global.Prices, EV = global.EV, A = global.Advisor;
const RUNS = +(process.env.RUNS || 40), MAXS = 90, NREP = 20000;
const CUR = { chaos: 'Chaos Orb', divine: 'Divine Orb', exalted: 'Exalted Orb', mirror: 'Mirror of Kalandra', alch: 'Orb of Alchemy', fusing: 'Orb of Fusing', vaal: 'Vaal Orb', alt: 'Orb of Alteration', regal: 'Regal Orb', annul: 'Orb of Annulment' };
function priceDiv(g, pr) { if (!pr) return null; const k = CUR[pr.c]; if (!k) return null; return pr.a * P.price(g, k) / P.divine(g); }
const QT = { 'Attack Modifiers': 'attack', 'Caster Modifiers': 'caster', 'Life and Mana Modifiers': 'life|mana', 'Defence Modifiers': 'defences', 'Elemental Damage Modifiers': 'elemental', 'Physical and Chaos Damage Modifiers': 'physical|chaos', 'Resistance Modifiers': 'resistance', 'Attribute Modifiers': 'attribute', 'Speed Modifiers': 'speed', 'Critical Modifiers': 'critical', 'Prefix Modifiers': 'prefix', 'Suffix Modifiers': 'suffix', 'Life Modifiers': 'life', 'Mana Modifiers': 'mana' };
function parseQuality(q) { if (!q) return null; const m = q.match(/^Quality \(([^)]+)\) \+?(\d+)%/); if (!m || !QT[m[1]]) return null; return { tag: QT[m[1]], val: +m[2], label: m[1] }; }
const S = JSON.parse(fs.readFileSync(inF)).items;
const outRows = fs.existsSync(outF) ? JSON.parse(fs.readFileSync(outF)) : []; const done = new Set(outRows.map(r => r.id));
const items = S.filter((_, i) => i % +nSh === +shard).filter(s => !done.has(s.id));
(async () => {
  for (const s0 of items) {
    const s = { ...s0, quality: parseQuality(s0.qualityText) }; const g = s.game; const t0 = Date.now();
    const lines = s.mods.filter(m => m[4] !== 'crafted (bench)');
    const a = analyse({ ...s, mods: lines });
    const row = { id: s.id, game: g, base: s.base, ilvl: s.ilvl, rarity: s.rarity, price: s.price, priceDiv: priceDiv(g, s.price), quality: s.quality, influences: s.influences || [] };
    if (a.err) { row.err = a.err; row.reasons = [a.err]; outRows.push(row); continue; }
    row.mods = a.rows.map(r => ({ line: r.lines, id: r.id, side: r.gen, dom: r.dom, ourTier: r.ourTier, ourTiers: r.ourTiers, tradeTier: r.tradeTier, tradeLevel: r.tradeLevel, tradeName: r.tradeName, fractured: r.fractured, elevated: r.elevated }));
    row.unmatched = a.unmatched; row.legal = a.legal;
    // start: the base (with influence and quality) plus any fractured mods, as the real item began
    const start = startItem(s); start.rarity = 'normal';
    const fr = a.rows.filter(r => r.fractured);
    if (fr.length) { start.rarity = 'rare'; start.mods = fr.map(r => ({ id: r.id, side: r.gen, r: (r.mod.ranges || []).map(() => 0.5), frac: true })); }
    const cand = a.rows.filter(r => !r.fractured && !r.elevated && r.ourTier);
    const core = cand.slice().sort((x, y) => x.ourTier / x.ourTiers - y.ourTier / y.ourTiers || x.ourTier - y.ourTier).slice(0, 3).map(r => ({ key: r.key, tmax: r.ourTier, label: r.lines }));
    row.targets = core.map(t => `${t.label} (T${t.tmax} or better)`); row.fracturedStart = fr.map(r => r.lines);
    const reasons = [];
    if (s.corrupted) reasons.push('Corrupted listing');
    if (s.mirrored) reasons.push('Mirrored copy');
    if (fr.length) reasons.push('Fractured start: ' + fr.map(r => r.lines).join(' | '));
    if (a.rows.some(r => r.elevated)) reasons.push('Elevated (Maven) mods: not rollable, left out of the targets');
    if (s.mods.some(m => m[4] === 'crafted (bench)')) reasons.push('Bench-crafted line (added last, not rolled)');
    if (a.unmatched.length) reasons.push('Lines the simulator could not match: ' + a.unmatched.join(' | '));
    if (!core.length) { row.reasons = reasons.concat(s.rarity === 'Normal' ? ['Normal base: nothing to craft'] : ['No rollable target mods']); outRows.push(row); fs.writeFileSync(outF, JSON.stringify(outRows)); continue; }
    const div = P.divine(g);
    const run = (id, w) => { C.A[id].run(w, { omens: new Set() }); return [[C.A[id].en, 1]]; };
    const reset = w => { const n = C.clone(start); for (const k of Object.keys(w)) delete w[k]; Object.assign(w, n); w.base = start.base; return [['Base item', 1]]; };
    const magic = s.rarity === 'Magic' && core.length <= 2 && !fr.length;
    const methods = magic ? (g === 'poe1' ? [['Transmute + Alteration spam', w => { const c = run('alt', w); if (w.mods.length < 2) { try { c.push(...run('aug', w)); } catch (e) {} } return c; }, 'magic']] : [['Fresh base + Transmute + Augment', w => [...reset(w), ...run('p2_trans', w), ...run('p2_aug', w)], 'normal']])
      : g === 'poe1' ? [['Alchemy + Scour loop', w => fr.length ? [...run('chaos', w)] : [...run('scour', w), ...run('alch', w)], 'rare'], ['Chaos Orb spam', w => run('chaos', w), 'rare']]
      : [[fr.length ? 'Chaos Orb spam (fractured base)' : 'Fresh base + Alchemy loop', w => fr.length ? run('p2_chaos', w) : [...reset(w), ...run('p2_alch', w)], fr.length ? 'rare' : 'normal'], ['Chaos Orb spam', w => run('p2_chaos', w), 'rare']];
    row.baselines = []; let best = null;
    for (const [name, fn, st] of methods) {
      const s1 = C.clone(start); s1.base = start.base;
      if (st === 'rare') { if (fr.length) { try { run(g === 'poe1' ? 'chaos' : 'p2_chaos', s1); } catch (e) {} } else run(g === 'poe1' ? 'alch' : 'p2_alch', s1); }
      if (st === 'magic') run('trans', s1);
      const est = EV.estimateP(s1, core, fn, { trials: NREP });
      const per = EV.costOf(g, Object.fromEntries(est.consume)) / div;
      const b = { name, trials: NREP, p: est.p, pMethod: est.method, costPerTryDiv: per, expectedDiv: est.p > 0 ? per / est.p : null };
      row.baselines.push(b); if (b.expectedDiv && (!best || b.expectedDiv < best.b.expectedDiv)) best = { b, est };
    }
    const fallback = best ? { p: best.est.p, consume: best.est.consume, label: best.b.name } : null;
    const pol = await EV.policy(start, core, { tmax: 99, runs: RUNS, maxSteps: MAXS, trials: 40, trace: true, keepRuns: true, keepFinal: true, priceCap: process.env.CAP === '1', fallback, lookahead: process.env.LA === '1' });
    const runs = pol.runsOut || []; const okRuns = runs.filter(r => r.ok); const direct = okRuns.filter(r => !r.viaLoop);
    const spentAll = {}; runs.forEach(r => { for (const k in r.spent) spentAll[k] = (spentAll[k] || 0) + r.spent[k]; });
    const perFinished = okRuns.length ? Object.entries(spentAll).map(([k, q]) => ({ k, q: q / okRuns.length, div: q / okRuns.length * P.price(g, k) / div })).sort((x, y) => y.div - x.div) : [];
    const ex = direct[0] || runs[0];
    const finalText = ex && ex.final && !ex.viaLoop ? ex.final.mods.filter(m => m.id).map(m => (m.frac ? 'F ' : m.side === 'p' ? 'P ' : 'S ') + C.modText(ex.final, m).replace(/\n/g, ' / ')) : [];
    row.policy = { runs: RUNS, maxSteps: MAXS, okRate: okRuns.length / RUNS, directRate: direct.length / RUNS, viaLoop: runs.filter(r => r.viaLoop).length,
      expectedDiv: pol.ok ? pol.total / div : null, medianDiv: pol.ok ? pol.median / div : null, perFinished,
      example: ex ? { ok: ex.ok && !ex.viaLoop, steps: ex.steps, costDiv: EV.costOf(g, ex.spent) / div, trace: ex.trace, final: finalText } : null };
    if (!direct.length && best) reasons.push(`AI did not finish within ${MAXS} steps in any of ${RUNS} runs; finished with the cheapest repeat method (${best.b.name}, p ≈ ${best.est.p.toExponential(1)}${best.est.method === 'product' ? ', estimated from per-mod chances' : ''})`);
    if (!best && !direct.length) reasons.push('No method finished: AI out of steps, and no repeat method produced every target (a target needs an essence, veiled orb, fossil or bone)');
    row.reasons = reasons; row.secs = (Date.now() - t0) / 1000; outRows.push(row);
    console.error(`${g} ${s.base} ok ${row.policy.okRate} direct ${row.policy.directRate} EV ${row.policy.expectedDiv && row.policy.expectedDiv.toFixed(2)} price ${row.priceDiv && row.priceDiv.toFixed(2)} (${row.secs}s)`);
    fs.writeFileSync(outF, JSON.stringify(outRows));
  }
  fs.writeFileSync(outF, JSON.stringify(outRows)); console.error('DONE', outRows.length);
})();

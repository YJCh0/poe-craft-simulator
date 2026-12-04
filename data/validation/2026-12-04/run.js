// Validation v2: for each sampled trade listing, rebuild it from a blank base with the simulator.
// usage: node run.js <samples.json> <out.json> [shard] [nShards]
const path = require('path');
const ARGV = process.argv.slice(2).map((x, i) => i < 2 ? path.resolve(x) : x); process.chdir(path.join(__dirname, '..', 'val'));
const { analyse, C } = require('../val/match.js');   // loads engine/advisor/ev + data + market prices
const fs = require('fs');
const R = process.env.SITE || '/home/claude/poe-craft-simulator/site/';
const w2 = JSON.parse(fs.readFileSync(R + 'weights2.json')); C.setWeights2(w2.weights, w2.meta);
const [inF, outF, shard = '0', nSh = '1'] = ARGV;
const S = JSON.parse(fs.readFileSync(inF)); const P = global.Prices, EV = global.EV, A = global.Advisor;
const CUR = { poe1: { chaos: 'Chaos Orb', divine: 'Divine Orb', exalted: 'Exalted Orb', mirror: 'Mirror of Kalandra', alch: 'Orb of Alchemy', alt: 'Orb of Alteration', vaal: 'Vaal Orb', fusing: 'Orb of Fusing', chrom: 'Chromatic Orb', regal: 'Regal Orb', annul: 'Orb of Annulment', scour: 'Orb of Scouring', 'gcp': "Gemcutter's Prism", jew: "Jeweller's Orb" },
  poe2: { chaos: 'Chaos Orb', divine: 'Divine Orb', exalted: 'Exalted Orb', mirror: 'Mirror of Kalandra', alch: 'Orb of Alchemy', regal: 'Regal Orb', annul: 'Orb of Annulment', vaal: 'Vaal Orb', transmute: 'Orb of Transmutation', aug: 'Orb of Augmentation', 'greater-exalted-orb': 'Greater Exalted Orb', 'perfect-exalted-orb': 'Perfect Exalted Orb' } };
function priceDiv(g, pr) { if (!pr) return null; const k = CUR[g][pr.c]; if (!k) return null; return pr.a * P.price(g, k) / P.divine(g); }
const N_REPEAT = 20000;

function reasonsFor(s, a, core, res) { if (!s.fractured) s.fractured = []; if (!s.influences) s.influences = [];
  const out = [];
  if (a.err) return [a.err];
  if (s.corrupted) out.push('Corrupted listing: corruption outcomes (implicit/extra mods) are not part of the from-base craft');
  if (s.fractured.length) out.push(`Fractured mod on the listing (${s.fractured.length}) — needs a Fracturing Orb hit on exactly that mod`);
  if (s.influences.length) out.push('Influenced item (' + s.influences.join('/') + ') — influence mods need an influenced base / Awakener-style crafts');
  if (s.fracturedItem) out.push('Fractured item: at least one mod is locked by a Fracturing Orb (the trade data does not say which), so the real item was built on top of a fractured base');
  if (s.mirrored) out.push('Mirrored copy: made with a Mirror of Kalandra, not crafted');
  if (s.synth) out.push('Synthesised base — synthesis implicits are not simulated');
  if (s.desecrated && s.desecrated.length) out.push('Unrevealed or desecrated mods on the listing');
  for (const o of (s.mods || []).map(m => m[4]).filter((v, i, A) => v && A.indexOf(v) === i)) {
    const why = { 'crafted (bench)': 'has a bench-crafted line — added at the end with the crafting bench, not rolled (cost not counted)', 'essence-only': 'has an essence-only mod — only an Essence can give it', 'delve (fossil-only)': 'has a Delve mod — only fossils can give it', 'veiled (unveiled at Jun)': 'has an unveiled Betrayal mod — needs a Veiled Chaos Orb / Jun unveil', 'influence': 'has an influence mod — needs an influenced base', 'desecrated (abyss)': 'has a desecrated (Abyss) mod — needs a bone + reveal', 'special (S0/P0 source)': 'has a special-source mod (S0/P0 tier)', 'elevated influence (Maven)': 'has an elevated influence mod — needs an influenced base and Awakener/Maven crafting', 'breach/eldritch special': 'has a special Breach/Eldritch mod' }[o];
    if (why) out.push('Listing ' + why);
  }
  if (a.unmatched.length) out.push('Lines the simulator could not match to a mod: ' + a.unmatched.join(' | '));
  if (!a.legal && !a.unmatched.length) out.push(`Prefix/suffix count above the cap for this rarity (P${a.np}/S${a.ns})`);
  if (res && !res.policy.okRate) {
    const p = res.marg; const prod = p.reduce((x, y) => x * y.p, 1);
    out.push(`AI policy did not finish within ${res.policy.maxSteps} steps in any of ${res.policy.runs} runs`);
    if (prod < 1e-4) out.push(`Very rare target: chance per Alchemy roll ≈ ${prod.toExponential(1)} (product of the three tier chances: ${p.map(x => (x.p * 100).toFixed(2) + '%').join(' × ')})`);
  }
  return out;
}

const outRows = fs.existsSync(outF) ? JSON.parse(fs.readFileSync(outF)) : []; const doneIds = new Set(outRows.map(r => r.id));
const items = S.items.filter((_, i) => i % +nSh === +shard).filter(s => !doneIds.has(s.id));
(async () => {
  for (const s of items) {
    const g = s.game; const t0 = Date.now();
    const benchLines = s.mods.filter(m => m[4] === 'crafted (bench)');
    const lines = s.mods.filter(m => m[4] !== 'crafted (bench)');
    const a = analyse({ ...s, mods: lines });
    const origins = [...new Set(s.mods.map(m => m[4]).filter(Boolean))];
    const row = { origins: typeof origins !== 'undefined' ? origins : [], bench: s.mods.filter(m => m[4] === 'crafted (bench)').map(m => m[0]), id: s.id, game: g, cat: s.cat, base: s.base, name: s.name, ilvl: s.ilvl, rarity: s.rarity, corrupted: s.corrupted, price: s.price, priceDiv: priceDiv(g, s.price), nMods: lines.length };
    if (a.err) { row.err = a.err; row.reasons = [a.err]; outRows.push(row); console.error('skip', s.base, a.err); continue; }
    row.mods = a.rows.map(r => ({ line: r.lines, id: r.id, side: r.gen, ourTier: r.ourTier, ourTiers: r.ourTiers, tradeTier: r.tradeTier, tradeLevel: r.tradeLevel, req: r.req, w: r.weight }));
    row.unmatched = a.unmatched; row.legal = a.legal;
    // targets: the three best mods relative to their tier ladder ("what the buyer pays for"); need at least that tier
    const core = a.rows.slice().sort((x, y) => x.ourTier / x.ourTiers - y.ourTier / y.ourTiers || x.ourTier - y.ourTier).slice(0, 3).map(r => ({ key: r.key, tmax: r.ourTier, label: r.lines }));
    row.targets = core.map(t => `${t.label} (T${t.tmax} or better)`);
    if (!core.length) { row.reasons = s.rarity === 'Normal' ? ['Normal (white) base: nothing to craft — the price is for the base itself (item level / base type)'] : reasonsFor(s, a, core, null).concat('No craftable explicit mods matched'); outRows.push(row); continue; }
    const div = P.divine(g); const run = (id, w) => { A === A; C.A[id].run(w, { omens: new Set() }); return [[C.A[id].en, 1]]; };
    const fresh = w => { Object.assign(w, C.newItem(g, w.base.name, w.ilvl)); return [['Base item', 1]]; };
    // per-target chance on one fresh Alchemy (used to explain failures)
    const marg = core.map(t => ({ label: t.label, hit: 0 })); let all = 0; const M = 6000;
    for (let i = 0; i < M; i++) { const w = C.newItem(g, s.base, s.ilvl); C.A[g === 'poe1' ? 'alch' : 'p2_alch'].run(w, { omens: new Set() }); const m = A.metSet(w, core, 99); core.forEach((t, k) => { if (m.has(t.key)) marg[k].hit++; }); if (m.size === core.length) all++; }
    marg.forEach(x => x.p = x.hit / M);
    // baselines
    const magic = s.rarity === 'Magic' && a.rows.length <= 2;
    const methods = magic ? (g === 'poe1'
      ? [['Transmute + Alteration spam (+Augment)', w => { const c = run('alt', w); if (w.mods.length < 2) { try { c.push(...run('aug', w)); } catch (e) {} } return c; }, 'magic']]
      : [['Fresh base + Transmute + Augment', w => [...fresh(w), ...run('p2_trans', w), ...run('p2_aug', w)], 'normal']])
      : g === 'poe1'
      ? [['Alchemy + Scour loop', w => [...run('scour', w), ...run('alch', w)], 'rare'], ['Chaos Orb spam', w => run('chaos', w), 'rare']]
      : [['Fresh base + Alchemy loop', w => [...fresh(w), ...run('p2_alch', w)], 'normal'], ['Chaos Orb spam', w => run('p2_chaos', w), 'rare']];
    row.baselines = [];
    for (const [name, fn, st] of methods) {
      const start = C.newItem(g, s.base, s.ilvl); if (st === 'rare') run(g === 'poe1' ? 'alch' : 'p2_alch', start); if (st === 'magic') run('trans', start);
      const r = EV.repeat(start, core, fn, { tmax: 99, trials: N_REPEAT });
      const w = C.clone(start); w.base = start.base; const per = EV.costOf(g, Object.fromEntries(fn(w))) / div;
      row.baselines.push({ name, trials: N_REPEAT, p: r.p, costPerTryDiv: per, expectedDiv: r.p ? r.total / div : null, lowerBoundDiv: r.p ? null : per * N_REPEAT });
    }
    // the program's AI helper, run from a blank base — these are real simulated crafts
    const RUNS = 20, MAXS = 90;
    const pol = await EV.policy(C.newItem(g, s.base, s.ilvl), core, { tmax: 99, runs: RUNS, maxSteps: MAXS, trials: 40, trace: true, keepRuns: true, keepFinal: true });
    const runs = pol.runsOut || []; const okRuns = runs.filter(r => r.ok);
    const spentAll = {}; runs.forEach(r => { for (const k in r.spent) spentAll[k] = (spentAll[k] || 0) + r.spent[k]; });
    const perFinished = okRuns.length ? Object.entries(spentAll).map(([k, q]) => ({ k, q: q / okRuns.length, div: q / okRuns.length * P.price(g, k) / div })).sort((x, y) => y.div - x.div) : [];
    const ex = okRuns[0] || runs[0];
    const finalText = ex && ex.final ? ex.final.mods.filter(m => m.id).map(m => (m.side === 'p' ? 'P ' : 'S ') + C.modText(ex.final, m).replace(/\n/g, ' / ')) : [];
    row.policy = { runs: RUNS, maxSteps: MAXS, okRate: okRuns.length / RUNS, expectedDiv: pol.ok ? pol.total / div : null, medianDiv: pol.ok ? pol.median / div : null, p90Div: pol.ok ? pol.p90 / div : null, avgSteps: pol.ok ? pol.steps : null,
      perFinished, example: ex ? { ok: ex.ok, steps: ex.steps, costDiv: EV.costOf(g, ex.spent) / div, trace: ex.trace, final: finalText } : null };
    row.marg = marg.map(x => ({ label: x.label, p: x.p })); row.allOnAlch = all / M;
    row.reasons = reasonsFor(s, a, core, { policy: row.policy, marg: row.marg });
    row.secs = (Date.now() - t0) / 1000; outRows.push(row);
    console.error(`${g} ${s.cat} ${s.base} ok ${row.policy.okRate} EV ${row.policy.expectedDiv && row.policy.expectedDiv.toFixed(2)} price ${row.priceDiv && row.priceDiv.toFixed(2)} (${row.secs}s)`);
    fs.writeFileSync(outF, JSON.stringify(outRows));
  }
  fs.writeFileSync(outF, JSON.stringify(outRows)); console.error('DONE', outRows.length);
})();

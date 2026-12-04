// ===== Expected cost from item A to target set B =====
(function (root) {
'use strict';
const C = root.Craft, A = root.Advisor;
function addTo(spent, consume, mult = 1) { for (const [k, q] of consume) spent[k] = (spent[k] || 0) + q * mult; }
function costOf(game, spent) { let v = 0; for (const k in spent) v += spent[k] * root.Prices.price(game, k); return v; }
function quant(arr, q) { if (!arr.length) return 0; const s = arr.slice().sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; }
// coarse state signature so the advisor's decision can be reused across runs
function sig(it, targets, tmax) {
  const d = C.DB[it.game]; const met = [...A.metSet(it, targets, tmax)].sort().join(',');
  const junk = s => it.mods.filter(m => m.side === s && m.id && !targets.some(t => t.key === d.mods[m.id].type + '|' + d.mods[m.id].gen)).length;
  return [it.rarity, met, it.mods.filter(m => m.side === 'p').length, it.mods.filter(m => m.side === 's').length, junk('p'), junk('s'), it.mods.some(m => m.crafted) ? 1 : 0, it.mods.some(m => !m.id) ? 1 : 0, it.mods.some(m => m.frac) ? 1 : 0].join('|');
}

// Policy: at every step take the advisor's top pick (decisions cached per state signature)
async function policy(item, targets, opts = {}) {
  const tmax = opts.tmax || 99, runs = opts.runs || 40, maxSteps = opts.maxSteps || 60, trials = opts.trials || 40; if (opts.costK == null) opts.costK = 1.5;
  const cache = new Map(); const out = []; let lastYield = performance.now();
  for (let r = 0; r < runs; r++) {
    const w = C.clone(item); w.base = item.base; const spent = {}; let ok = false, steps = 0; const seen = {}; const trace = opts.trace ? [] : null;
    for (; steps < maxSteps; steps++) {
      if (A.metSet(w, targets, tmax).size === targets.length) { ok = true; break; }
      // hidden mods (veiled / desecrated) are revealed by picking the best option for the targets
      const hi = w.mods.findIndex(m => !m.id);
      if (hi >= 0) { const opt = C.revealOptions(w, hi); if (!opt.length) { w.mods.splice(hi, 1); continue; } const best = opt.find(id => targets.some(t => t.key === C.DB[w.game].mods[id].type + '|' + C.DB[w.game].mods[id].gen)) || opt[0]; C.reveal(w, hi, best); continue; }
      const k = sig(w, targets, tmax); seen[k] = (seen[k] || 0) + 1;
      let c = seen[k] > 6 ? null : cache.get(k), applied = false;
      for (let attempt = 0; attempt < 2 && !applied; attempt++) {
        if (!c || attempt === 1) {
          const ev = A.evaluateSync(w, targets, { tmax, trials, costK: opts.costK }); if (!ev.list.length) break;
          const unit = r => costOf(w.game, Object.fromEntries((r.c.consume || []).map(([n, q]) => [n, q])));
          // price cap: 20x the cheapest available action, at least half a Divine Orb (stops multi-divine omens being spammed on cheap targets)
          const cap = opts.priceCap === false ? Infinity : Math.max(Math.min(...ev.list.map(unit)) * 20, 0.5 * root.Prices.divine(w.game));
          const progress = r => r.gv > 0.01 || r.pAll > 0, affordable = r => unit(r) <= cap;
          let R = ev.list.filter(r => progress(r) && affordable(r));  // affordable actions that move the item forward
          if (!R.length) R = ev.list.filter(affordable);                // none: best-scored affordable move (e.g. start over)
          if (!R.length) R = ev.list;
          c = R[seen[k] > 6 ? (seen[k] - 6) % R.length : 0].c; if (seen[k] <= 6) cache.set(k, c); // stuck in a repeating state: rotate through the candidates
        }
        const before = C.clone(w); before.base = w.base;
        try { c.run(w); applied = true; } catch (e) { if (!(e instanceof C.CraftErr)) throw e; Object.assign(w, before); }
      }
      if (!applied) break;
      addTo(spent, c.consume || []); if (trace) trace.push(c.labelEn || c.label);
      if (performance.now() - lastYield > 40) { if (opts.onProgress) opts.onProgress((r + steps / maxSteps) / runs); await new Promise(res => setTimeout(res, 0)); lastYield = performance.now(); }
    }
    addTo(spent, [['Base item', 1]]);
    // rare targets: a run that runs out of steps finishes with the cheapest repeat method (expected cost = cost per try / p)
    let viaLoop = false;
    if (!ok && opts.fallback && opts.fallback.p > 0) { addTo(spent, opts.fallback.consume, 1 / opts.fallback.p); ok = true; viaLoop = true; if (trace) trace.push(`${opts.fallback.label} (expected ${Math.round(1 / opts.fallback.p)} tries)`); }
    out.push({ ok, viaLoop, spent, steps, trace, final: (opts.debug || opts.keepFinal) ? w : undefined });
  }
  if (opts.debug) opts.debug(out);
  return summarize(item.game, out, 'policy', { maxSteps, runsOut: opts.keepRuns ? out : undefined, viaLoop: out.filter(o => o.viaLoop).length });
}
// Repeat one attempt function from A until success; attempt(w) mutates w and returns its consumption list
function repeat(item, targets, attempt, opts = {}) {
  const tmax = opts.tmax || 99, N = opts.trials || 3000; let hit = 0, n = 0, errs = 0; const per = {};
  for (let i = 0; i < N; i++) {
    const w = C.clone(item); w.base = item.base; let cons;
    try { cons = attempt(w); } catch (e) { if (!(e instanceof C.CraftErr)) throw e; cons = e.consume || []; errs++; }
    n++; addTo(per, cons || []);
    if (A.metSet(w, targets, tmax).size === targets.length) hit++;
  }
  const p = hit / n; for (const k in per) per[k] /= n;
  const game = item.game; const costPer = costOf(game, per);
  if (p === 0) return { mode: 'repeat', p: 0, trials: N, ok: 0, unusable: errs === N };
  const exp = 1 / p; const rows = Object.keys(per).map(k => ({ k, avg: per[k] * exp, unit: root.Prices.price(game, k), est: root.Prices.isEst(game, k) }));
  rows.forEach(r => r.sub = r.avg * r.unit); rows.sort((a, b) => b.sub - a.sub);
  const att = q => Math.max(1, Math.ceil(Math.log(1 - q) / Math.log(1 - p)));
  return { mode: 'repeat', p, trials: N, ok: 1, rows, costPer, perTry: per, total: costPer * exp, median: att(0.5) * costPer, p90: att(0.9) * costPer, attempts: exp };
}
function summarize(game, out, mode, extra) {
  const ok = out.filter(o => o.ok); const okRate = ok.length / out.length;
  if (!ok.length) return Object.assign({ mode, ok: 0, okRate }, extra);
  const sum = {}; ok.forEach(o => addTo(sum, Object.entries(o.spent)));
  const rows = Object.keys(sum).map(k => ({ k, avg: sum[k] / ok.length, unit: root.Prices.price(game, k), est: root.Prices.isEst(game, k) }));
  rows.forEach(r => r.sub = r.avg * r.unit); rows.sort((a, b) => b.sub - a.sub);
  const totals = ok.map(o => costOf(game, o.spent));
  // expected cost per finished item: everything spent by every run (failed runs too) divided by the successes
  const spentAll = out.reduce((a, o) => a + costOf(game, o.spent), 0);
  return Object.assign({ mode, ok: 1, okRate, rows, totals, total: spentAll / ok.length, okOnly: totals.reduce((a, b) => a + b, 0) / totals.length, median: quant(totals, 0.5), p90: quant(totals, 0.9), steps: ok.reduce((a, o) => a + o.steps, 0) / ok.length }, extra);
}

// Chance that one attempt meets every target. When no simulated try hits (very rare targets), estimate it as the product
// of the per-target chances (assumes targets roll independently; good enough to rank methods and size the expected cost).
function estimateP(item, targets, attempt, opts = {}) {
  const tmax = opts.tmax || 99, N = opts.trials || 20000; let hit = 0; const per = targets.map(() => 0); const cons = {};
  for (let i = 0; i < N; i++) {
    const w = C.clone(item); w.base = item.base; let c;
    try { c = attempt(w); } catch (e) { if (!(e instanceof C.CraftErr)) throw e; c = e.consume || []; }
    if (i === 0) for (const [k, q] of c || []) cons[k] = (cons[k] || 0) + q;
    const m = A.metSet(w, targets, tmax); targets.forEach((t, k) => { if (m.has(t.key)) per[k]++; }); if (m.size === targets.length) hit++;
  }
  if (hit) return { p: hit / N, method: 'simulated', consume: Object.entries(cons) };
  // a target this method never produced in N tries (e.g. an essence-only or veiled mod) means the method cannot finish the item
  if (per.some(h => h === 0)) return { p: 0, method: 'unreachable', consume: Object.entries(cons), perTarget: per.map(h => h / N) };
  const prod = per.reduce((a, h) => a * h / N, 1);
  return { p: prod, method: 'product', consume: Object.entries(cons), perTarget: per.map(h => h / N) };
}
root.EV = { policy, repeat, costOf, estimateP };
})(typeof window !== 'undefined' ? window : globalThis);

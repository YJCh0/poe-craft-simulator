// ===== Expected cost from item A to target set B =====
(function (root) {
'use strict';
const C = root.Craft, A = root.Advisor;
// which kind of crafting a move is, for the "methods used" breakdown
function methodOf(c) {
  if (c.kind && c.kind !== 'action') return { ess: 'essence', fos: 'fossil', hv: 'harvest', bench: 'bench', lock: 'lock', beast: 'beast', cata: 'catalyst', combine: 'combine' }[c.kind] || c.kind;
  const id = c.actId || c.id || '';
  if (/^p2_bone_/.test(id)) return 'bone'; if (/^p2_ess|^p2_.*alloy/i.test(id) || c.essSpec) return 'essence'; if (/^eld_|^conflict/.test(id)) return 'eldritch';
  if (/^v(chaos|exalt)/.test(id)) return 'veiled'; if (/^inf_/.test(id)) return 'influence'; if (/^f_/.test(id)) return 'foulborn'; if (id === 'restart') return 'restart';
  return (c.omens && c.omens.length) ? 'omen' : 'currency';
}
function addTo(spent, consume, mult = 1) { for (const [k, q] of consume) spent[k] = (spent[k] || 0) + q * mult; }
function sumCons(cons) { const o = {}; for (const [k, q] of cons) o[k] = (o[k] || 0) + q; return Object.entries(o); }
function costOf(game, spent) { let v = 0; for (const k in spent) v += spent[k] * root.Prices.price(game, k); return v; }
function quant(arr, q) { if (!arr.length) return 0; const s = arr.slice().sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; }
// coarse state signature so the advisor's decision can be reused across runs
function sig(it, targets, tmax) {
  const d = C.DB[it.game]; const met = [...A.metSet(it, targets, tmax)].sort().join(',');
  const junk = s => it.mods.filter(m => m.side === s && m.id && !targets.some(t => t.key === d.mods[m.id].type + '|' + d.mods[m.id].gen)).length;
  return [it.rarity, met, it.mods.filter(m => m.side === 'p').length, it.mods.filter(m => m.side === 's').length, junk('p'), junk('s'), it.mods.some(m => m.crafted) ? 1 : 0, it.mods.some(m => !m.id) ? 1 : 0, it.mods.some(m => m.frac) ? 1 : 0].join('|');
}

// Base decision: the advisor's top pick with the price cap (used by the policy itself and by look-ahead rollouts)
function baseChoice(w, targets, tmax, opts, capOn, seenK) {
  const ev = A.evaluateSync(w, targets, { tmax, trials: opts.trials || 40, costK: opts.costK }); if (!ev.list.length) return { c: null, ev };
  const unit = r => costOf(w.game, Object.fromEntries((r.c.consume || []).map(([n, q]) => [n, q])));
  // price cap: 20x the cheapest available action, at least half a Divine Orb (stops multi-divine omens being spammed on cheap targets)
  const cap = capOn ? Math.max(Math.min(...ev.list.map(unit)) * 20, 0.5 * root.Prices.divine(w.game)) : Infinity;
  const progress = r => r.gv > 0.01 || r.pAll > 0, affordable = r => unit(r) <= cap;
  let R = ev.list.filter(r => progress(r) && affordable(r));  // affordable actions that move the item forward
  if (!R.length) R = ev.list.filter(affordable);                // none: best-scored affordable move (e.g. start over)
  if (!R.length) R = ev.list;
  return { c: R[seenK > 6 ? (seenK - 6) % R.length : 0].c, ev, R, progress, unit };
}
const STOP = { stop: true }, CONT = { cont: true, labelEn: 'Staged: continue (Regal → Exalt)', label: '단계형 계속 (제왕 → 엑잘티드)' };
function tryRun(w, c) { const before = C.clone(w); before.base = w.base; try { c.run(w); return true; } catch (e) { if (!(e instanceof C.CraftErr)) throw e; Object.assign(w, before); return false; } }
function revealHidden(w, targets, tmax = 99) { if (!w.mods.some(m => !m.id && !m.fm)) return false; A.revealBest(w, targets, tmax); return true; }

// Policy: at every step take the advisor's pick (decisions cached per state signature).
// With look-ahead, the top few candidates are compared by simulated cost to finish: apply the candidate, then follow the
// cheap base policy for a few steps and charge the remaining expected cost of the fallback repeat method if unfinished.
// Costs are compared in currency, so an expensive omen only wins when it really shortens the craft (no price cap needed).
async function policy(item, targets, opts = {}) {
  const tmax = opts.tmax || 99, runs = opts.runs || 40, maxSteps = opts.maxSteps || 60; if (opts.costK == null) opts.costK = 1.5;
  const capOn = opts.priceCap !== false;
  const LA = opts.lookahead ? Object.assign({ k: 4, m: 8, l: 60 }, opts.lookahead === true ? {} : opts.lookahead) : null;
  const fbCost = opts.fallback && opts.fallback.p > 0 ? costOf(item.game, Object.fromEntries(opts.fallback.consume)) / opts.fallback.p : null;
  const cache = new Map(), baseCache = new Map(); const out = []; let lastYield = performance.now(); let laStates = 0; const tierAcc = targets.map(() => ({}));
  const yieldNow = async frac => { if (performance.now() - lastYield > 40) { if (opts.onProgress) opts.onProgress(frac); await new Promise(res => setTimeout(res, 0)); lastYield = performance.now(); } };
  // cheap base policy step (always capped) for rollouts
  const baseStep = w => { const k = sig(w, targets, tmax); let c = baseCache.get(k); if (!c) { c = baseChoice(w, targets, tmax, opts, true, 0).c; if (!c) return null; baseCache.set(k, c); } return c; };
  const rollout = (w0, c) => {
    const w = C.clone(w0); w.base = w0.base; const spent = {};
    if (!tryRun(w, c)) return Infinity; addTo(spent, c.consume || []);
    for (let s = 0; s < LA.l; s++) {
      if (A.metSet(w, targets, tmax).size === targets.length) { addTo(spent, A.finishFlux(w, targets, tmax)); return costOf(w.game, spent); }
      if (revealHidden(w, targets, tmax)) continue;
      const b = baseStep(w); if (!b || !tryRun(w, b)) break; addTo(spent, b.consume || []);
    }
    if (A.metSet(w, targets, tmax).size === targets.length) { addTo(spent, A.finishFlux(w, targets, tmax)); return costOf(w.game, spent); }
    return costOf(w.game, spent) + tail(w);
  };
  // value of an unfinished item: the repeat method from scratch, or - when the item already holds a target with room for
  // the rest - the staged method continued from here (and the repeat method if that fails). This lets the look-ahead see
  // the payoff of keeping a lucky start, which a fixed 60-step horizon of single moves cannot.
  const useStage = fbCost != null && opts.staged !== false;
  const contSample = w0 => { const w = C.clone(w0); w.base = w0.base; let r; try { r = stageFrom(w, targets, tmax); } catch (e) { if (!(e instanceof C.CraftErr)) throw e; return fbCost; } const cs = r.done ? r.cons.concat(A.finishFlux(w, targets, tmax)) : r.cons; return costOf(w.game, Object.fromEntries(sumCons(cs))) + (r.done ? 0 : fbCost); };
  const tail = w => fbCost == null ? 50 * root.Prices.divine(w.game) : useStage && stagePromising(w, targets, tmax) ? contSample(w) : fbCost;
  for (let r = 0; r < runs; r++) {
    const w = C.clone(item); w.base = item.base; if (opts.slotB && opts.slotB.game === item.game) w.slotB = C.clone(opts.slotB); const spent = {}; const meth = {}; let ok = false, steps = 0, stopped = false; const seen = {}; const trace = opts.trace ? [] : null; const curve = opts.curve ? [0] : null;
    const runCont = () => { delete w._cont; const r0 = stageFrom(w, targets, tmax); const cs = sumCons(r0.cons); const mm = meth.staged = meth.staged || { n: 0, cost: 0 }; mm.n++; mm.cost += costOf(item.game, Object.fromEntries(cs)); addTo(spent, cs); if (trace) trace.push(opts.traceLabel ? opts.traceLabel(CONT) : CONT.labelEn); if (curve) curve.push(costOf(item.game, spent)); };
    for (; steps < maxSteps; steps++) {
      if (A.metSet(w, targets, tmax).size === targets.length) { ok = true; break; }
      // hidden mods (veiled / desecrated) are revealed by picking the best option for the targets
      if (revealHidden(w, targets, tmax)) continue;
      const k = sig(w, targets, tmax); seen[k] = (seen[k] || 0) + 1;
      let c = seen[k] > 6 ? null : cache.get(k), applied = false;
      if (c === STOP) { stopped = true; break; }
      // staged continuation: compare it with the best single move before anything else
      if (!c && LA && useStage && seen[k] <= 6 && stagePromising(w, targets, tmax)) {
        const s0 = C.getSeed(); let tot = 0; for (let i = 0; i < LA.m; i++) { C.setSeed((s0 + (i + 1) * 0x9e3779b9) >>> 0); tot += contSample(w); } C.setSeed((s0 ^ 0x3c6ef372) >>> 0);
        w._cont = tot / LA.m;
      } else delete w._cont;
      if (c === CONT) { runCont(); continue; }
      for (let attempt = 0; attempt < 2 && !applied; attempt++) {
        if (!c || attempt === 1) {
          // with look-ahead the cheap capped pick is only the reference; expensive moves still compete on simulated cost, so nothing is capped
          const b = baseChoice(w, targets, tmax, opts, capOn || !!LA, seen[k]); if (!b.c) break; c = b.c;
          if (LA && seen[k] <= 6 && attempt === 0) {
            // candidates: top-k forward moves by score (no cap), the base pick, the cheapest forward move
            const fwd = b.ev.list.filter(b.progress); const pool = new Set(fwd.slice(0, LA.k).map(x => x.c)); pool.add(b.c);
            if (fwd.length) pool.add(fwd.reduce((a, x) => b.unit(x) < b.unit(a) ? x : a).c);
            if (pool.size > 1 || fbCost != null) {
              laStates++;
              // common random numbers: every candidate is rolled out on the same seeds, so differences are not luck
              const s0 = C.getSeed(); const seeds = Array.from({ length: LA.m }, (_, i) => (s0 + (i + 1) * 0x9e3779b9) >>> 0);
              const est = cand => { let tot = 0; for (const sd of seeds) { C.setSeed(sd); tot += rollout(w, cand); } return tot / LA.m; };
              const baseAvg = est(b.c); let best = baseAvg; c = b.c;
              // leave the base pick only for a clear saving (guards against picking a candidate that merely got lucky)
              for (const cand of pool) { if (cand === b.c) continue; const avg = est(cand); if (avg < best && avg < baseAvg * 0.85) { best = avg; c = cand; } }
              C.setSeed((s0 ^ 0x6a09e667) >>> 0);
              await yieldNow((r + steps / maxSteps) / runs);
              // stopping rule: when no candidate is expected to beat switching to the repeat method now, switch now
              if (w._cont != null && w._cont < best && w._cont < fbCost) c = CONT;
              // keep crafting only for a clear saving over the repeat method (the best of several noisy estimates looks
              // cheaper than it is; without this margin the advisor overspent on easy goals, 1.6.11)
              else if (fbCost != null && best >= fbCost * (opts.stopMargin || 0.85)) { c = STOP; }
            }
          }
          if (seen[k] <= 6) cache.set(k, c);
        }
        if (c === STOP || c === CONT) break;
        applied = tryRun(w, c);
      }
      if (c === STOP) { stopped = true; break; }
      if (c === CONT) { runCont(); continue; }
      if (!applied) break;
      { const mk = methodOf(c); const mm = meth[mk] = meth[mk] || { n: 0, cost: 0 }; mm.n++; mm.cost += costOf(item.game, Object.fromEntries((c.consume || []).map(([k, q]) => [k, q]))); }
      addTo(spent, c.consume || []); if (trace) trace.push(opts.traceLabel ? opts.traceLabel(c) : (c.labelEn || c.label)); if (curve) curve.push(costOf(item.game, spent));
      await yieldNow((r + steps / maxSteps) / runs);
    }
    if (!opts.ownItem) addTo(spent, [['Base item', 1]]); // a start item the player already owns costs nothing
    // rare targets: a run that runs out of steps finishes with the cheapest repeat method (expected cost = cost per try / p)
    let viaLoop = false;
    if (ok) { const fx = A.finishFlux(w, targets, tmax); if (fx.length) { addTo(spent, fx); const mm = meth.flux = meth.flux || { n: 0, cost: 0 }; mm.n++; mm.cost += costOf(item.game, Object.fromEntries(fx)); if (trace) trace.push(opts.traceLabel ? opts.traceLabel({ labelEn: fx[0][0], label: C.A['p2_flux_' + A.fluxPlan(w.game, targets).to.toLowerCase()].ko }) : fx[0][0]); } }
    if (ok) goalTiers(w, targets).forEach((x, k) => { tierAcc[k][x] = (tierAcc[k][x] || 0) + 1; });
    else if (opts.fallback && opts.fallback.p > 0 && opts.fallback.tiers) opts.fallback.tiers.forEach((h, k) => { const n = Object.values(h).reduce((a, b) => a + b, 0); for (const x in h) tierAcc[k][x] = (tierAcc[k][x] || 0) + h[x] / n; });
    if (!ok && opts.fallback && opts.fallback.p > 0) { addTo(spent, opts.fallback.consume, 1 / opts.fallback.p); ok = true; viaLoop = true; { const mm = meth.loop = meth.loop || { n: 0, cost: 0 }; mm.n += 1 / opts.fallback.p; mm.cost += costOf(item.game, Object.fromEntries(opts.fallback.consume.map(([k, q]) => [k, q / opts.fallback.p]))); } if (trace) trace.push(`${opts.fallback.label} (expected ${Math.round(1 / opts.fallback.p)} tries)`); }
    const rec = { ok, viaLoop, stopped, spent, meth, steps, trace, curve, total: costOf(item.game, spent), final: (opts.debug || opts.keepFinal) ? w : undefined };
    out.push(rec);
    if (opts.onRun) { opts.onRun(rec, r, runs); await new Promise(res => setTimeout(res, 0)); lastYield = performance.now(); } // live view of each finished run
  }
  if (opts.debug) opts.debug(out);
  return summarize(item.game, out, 'policy', { maxSteps, runsOut: opts.keepRuns ? out : undefined, viaLoop: out.filter(o => o.viaLoop).length, stopped: out.filter(o => o.stopped).length, laStates, tiers: tierAcc.some(h => Object.keys(h).length) ? tierAcc : null });
}
// Repeat one attempt function from A until success; attempt(w) mutates w and returns its consumption list.
// Rare targets need many tries before the hit rate means anything: keep going in batches until minHits hits,
// maxTrials tries or the time budget; with no hit at all, fall back to the per-target product estimate.
// tier of the mod that meets each target on a finished item (0 = no tier ladder, e.g. a special-source mod)
function goalTiers(w, targets) {
  const d = C.DB[w.game];
  return targets.map(t => { let best = null; for (const m of w.mods) { if (!m.id) continue; const mod = d.mods[m.id]; if (mod.type + '|' + mod.gen !== t.key) continue; const tr = C.tierOf(w, mod) || A.equivTier(w, mod, m); const v = tr ? tr.t : 0; if (best == null || v < best) best = v; } return best == null ? 0 : best; });
}
function repeat(item, targets, attempt, opts = {}) {
  const tmax = opts.tmax || 99, minHits = opts.minHits || 40, maxN = opts.maxTrials || Math.max(opts.trials || 0, 200000), batch = opts.trials || 3000, budget = opts.budgetMs || 1500;
  let hit = 0, n = 0, errs = 0; const per = {}; const perT = targets.map(() => 0); const t0 = performance.now(); const tiers = targets.map(() => ({}));
  while (n < maxN) {
    for (let i = 0; i < batch && n < maxN; i++) {
      const w = C.clone(item); w.base = item.base; let cons;
      try { cons = attempt(w); } catch (e) { if (!(e instanceof C.CraftErr)) throw e; cons = e.consume || []; errs++; }
      n++; addTo(per, cons || []);
      const m = A.metSet(w, targets, tmax); targets.forEach((t, k) => { if (m.has(t.key)) perT[k]++; }); if (m.size === targets.length) { hit++; addTo(per, A.finishFlux(w, targets, tmax)); goalTiers(w, targets).forEach((x, k) => { tiers[k][x] = (tiers[k][x] || 0) + 1; }); }
    }
    if (hit >= minHits || performance.now() - t0 > budget || errs === n) break;
  }
  for (const k in per) per[k] /= n;
  const game = item.game; const costPer = costOf(game, per);
  let p = hit / n, pMethod = 'simulated';
  if (!hit) { if (perT.some(h => h === 0)) return { mode: 'repeat', p: 0, trials: n, ok: 0, unusable: errs === n, perTry: per }; p = perT.reduce((a, h) => a * h / n, 1); pMethod = 'product'; }
  const exp = 1 / p; const rows = Object.keys(per).map(k => ({ k, avg: per[k] * exp, unit: root.Prices.price(game, k), est: root.Prices.isEst(game, k) }));
  // a PoE1 loop reuses one base: charge it once, as the advisor's runs do (1.6.11)
  const baseOnce = game === 'poe1' && !opts.ownItem && !per['Base item'] ? root.Prices.price(game, 'Base item') : 0;
  if (baseOnce) rows.push({ k: 'Base item', avg: 1, unit: baseOnce, est: root.Prices.isEst(game, 'Base item') });
  rows.forEach(r => r.sub = r.avg * r.unit); rows.sort((a, b) => b.sub - a.sub);
  const att = q => Math.max(1, Math.ceil(Math.log(1 - q) / Math.log(1 - p)));
  return { mode: 'repeat', p, pMethod, hits: hit, trials: n, ok: 1, tiers: hit ? tiers : null, rows, costPer, perTry: per, total: costPer * exp + baseOnce, median: att(0.5) * costPer + baseOnce, p90: att(0.9) * costPer + baseOnce, attempts: exp };
}
function summarize(game, out, mode, extra) {
  const ok = out.filter(o => o.ok); const okRate = ok.length / out.length;
  if (!ok.length) return Object.assign({ mode, ok: 0, okRate }, extra);
  const sum = {}; ok.forEach(o => addTo(sum, Object.entries(o.spent)));
  const rows = Object.keys(sum).map(k => ({ k, avg: sum[k] / ok.length, unit: root.Prices.price(game, k), est: root.Prices.isEst(game, k) }));
  rows.forEach(r => r.sub = r.avg * r.unit); rows.sort((a, b) => b.sub - a.sub);
  const methods = {}; ok.forEach(o => { for (const k in (o.meth || {})) { const m = methods[k] = methods[k] || { k, n: 0, cost: 0 }; m.n += o.meth[k].n; m.cost += o.meth[k].cost; } });
  const mlist = Object.values(methods).map(m => ({ k: m.k, n: m.n / ok.length, cost: m.cost / ok.length })).sort((a, b) => b.cost - a.cost);
  const totals = ok.map(o => costOf(game, o.spent));
  // expected cost per finished item: everything spent by every run (failed runs too) divided by the successes
  const spentAll = out.reduce((a, o) => a + costOf(game, o.spent), 0);
  return Object.assign({ mode, ok: 1, okRate, rows, methods: mlist, totals, total: spentAll / ok.length, okOnly: totals.reduce((a, b) => a + b, 0) / totals.length, median: quant(totals, 0.5), p90: quant(totals, 0.9), steps: ok.reduce((a, o) => a + o.steps, 0) / ok.length }, extra);
}

// Chance that one attempt meets every target. When no simulated try hits (very rare targets), estimate it as the product
// of the per-target chances (assumes targets roll independently; good enough to rank methods and size the expected cost).
function estimateP(item, targets, attempt, opts = {}) {
  const tmax = opts.tmax || 99, N0 = opts.trials || 20000, NMAX = opts.maxTrials || N0, MINH = opts.minHits || 0; let hit = 0; const per = targets.map(() => 0); const cons = {}; const fxc = {};
  let N = N0;
  for (let i = 0; i < N; i++) {
    if (i === N - 1 && hit < MINH && N < NMAX) N = Math.min(NMAX, N * 2);
    const w = C.clone(item); w.base = item.base; let c;
    try { c = attempt(w); } catch (e) { if (!(e instanceof C.CraftErr)) throw e; c = e.consume || []; }
    if (i === 0) for (const [k, q] of c || []) cons[k] = (cons[k] || 0) + q;
    const m = A.metSet(w, targets, tmax); targets.forEach((t, k) => { if (m.has(t.key)) per[k]++; }); if (m.size === targets.length) { hit++; for (const [k, q] of A.finishFlux(w, targets, tmax)) fxc[k] = (fxc[k] || 0) + q; }
  }
  for (const k in fxc) cons[k] = (cons[k] || 0) + fxc[k] / N;
  if (hit) return { p: hit / N, method: 'simulated', hits: hit, trials: N, consume: Object.entries(cons) };
  // a target this method never produced in N tries (e.g. an essence-only or veiled mod) means the method cannot finish the item
  if (per.some(h => h === 0)) return { p: 0, method: 'unreachable', consume: Object.entries(cons), perTarget: per.map(h => h / N) };
  const prod = per.reduce((a, h) => a * h / N, 1);
  return { p: prod, method: 'product', consume: Object.entries(cons), perTarget: per.map(h => h / N) };
}
// Staged repeat method: a fresh magic item (Transmute + Augment), restart unless it already holds a target, Regal,
// then Exalt until the item is full (PoE2: with a side omen when only one side still needs a target), restart as soon as
// the remaining targets no longer fit. One call = one try; returns what it used. Round 4 showed this script beats
// "new base + Alchemy" by 1.5-15x on PoE2 goals, while the AI had matched the plain loop.
function stagedTry(w, targets, tmax = 99, opt = {}) {
  const g = w.game, p2 = g === 'poe2', cons = [];
  if (p2) { const n = C.newItem(g, w.base.name, w.ilvl, w.infl, w.cj); const base = w.base, q = w.quality; for (const k of Object.keys(w)) delete w[k]; Object.assign(w, n); w.base = base; if (q) w.quality = q; cons.push(['Base item', 1]); }
  else if (w.rarity !== 'normal') { C.A.scour.run(w, { omens: new Set() }); cons.push([C.A.scour.en, 1]); }
  return cons.concat(stageFrom(w, targets, tmax, opt).cons);
}
// The staged method continued from the item as it is (no restart): normal -> Transmute + Augment; magic -> stop unless a
// target is on it, else Regal; rare -> Exalt until done or the remaining targets can't fit. done = all targets met.
function stageFrom(w, targets, tmax = 99, opt = {}) {
  const g = w.game, p2 = g === 'poe2', cons = []; const on = opt.on || (() => {}); let stg = 'magic';
  // opt.on(event, info, w) (recipe.js, 1.8.0): stage markers and every currency used, tagged with its stage
  const use = (id, om = []) => { const n0 = cons.length; C.A[id].run(w, { omens: new Set(om) }); cons.push([C.A[id].en, 1]); for (const o of om) { const x = C.OMENS2.find(q => q[0] === o); cons.push(['Omen of ' + x[2], 1]); } on('use', { stage: stg, cons: cons.slice(n0) }, w); };
  const nMet = () => A.metSet(w, targets, tmax).size;
  const all = () => A.metSet(w, targets, tmax).size === targets.length;
  if (all()) return { cons, done: true };
  if (w.corrupted || w.mirrored || w.mods.some(m => !m.id)) return { cons, done: false };
  if (w.rarity === 'normal') { use(p2 ? 'p2_trans' : 'trans'); }
  if (w.rarity === 'magic') {
    if (w.mods.length < 2) try { use(p2 ? 'p2_aug' : 'aug'); } catch (e) {}
    // PoE1 (opt.alt, from 1.6.12): reroll the magic item with Alteration (+ Augment) until a target shows, instead of
    // starting over with Scour + Transmute
    if (!p2 && opt.alt !== false) for (let k = 0; k < 400 && !A.metSet(w, targets, tmax).size; k++) { use('alt'); if (w.mods.length < 2) try { use('aug'); } catch (e) {} }
    const hit = A.metSet(w, targets, tmax).size; on('magic', { hit: hit > 0, n: hit }, w);
    if (!hit) return { cons, done: false };
    stg = 'regal'; const b = nMet(); use(p2 ? 'p2_regal' : 'regal'); on('regal', { added: nMet() > b }, w);
  }
  if (w.rarity !== 'rare') return { cons, done: all() };
  const max = { p: C.maxAff(w, 'p'), s: C.maxAff(w, 's') }; let fixes = 0; const repair = opt.repair == null ? 2 : opt.repair;
  on('rare', { n: nMet() }, w); stg = 'exalt';
  for (let k = 0; k < 10; k++) {
    const met = A.metSet(w, targets, tmax); if (met.size === targets.length) break;
    const need = { p: 0, s: 0 }; for (const t of targets) if (!met.has(t.key)) need[t.key.split('|')[1]]++;
    const used = { p: w.mods.filter(m => m.side === 'p').length, s: w.mods.filter(m => m.side === 's').length };
    if (need.p > max.p - used.p || need.s > max.s - used.s) {
      // repair (up to 2 per try, from 1.6.7): annul a mod on the blocked side instead of restarting (PoE2: the side omen picks the side)
      const side = need.p > max.p - used.p ? 'p' : 's';
      if (!repair || fixes >= repair || (need.p > max.p - used.p && need.s > max.s - used.s)) { on('blocked', {}, w); break; }
      fixes++; stg = 'annul'; const b = nMet(); try { if (p2) use('p2_annul', [side === 'p' ? 'sin_annul' : 'dex_annul']); else use('annul'); } catch (e) { break; }
      on('annul', { lost: nMet() < b }, w); stg = 'exalt';
      if (!A.metSet(w, targets, tmax).size) break; continue;
    }
    // PoE1 (opt.bench, from 1.6.12): the last missing target comes from the crafting bench when it can reach the tier
    if (!p2 && opt.bench !== false && need.p + need.s === 1 && !w.mods.some(m => m.crafted)) {
      const tg = targets.find(t => !met.has(t.key)); const o = benchFor(w, tg, tmax);
      if (o) { try { C.benchCraft(w, o.mod.id); const bc = root.Prices.parseCost(o.cost); for (const c of bc) cons.push(c); on('use', { stage: 'bench', cons: bc }, w); on('bench', { ok: true }, w); } catch (e) {} if (A.metSet(w, targets, tmax).size === targets.length) break; }
    }
    const om = p2 && (!need.p || !need.s) ? [need.p ? 'sin_exalt' : 'dex_exalt'] : [];
    const b = nMet(); try { use(p2 ? 'p2_exalt' : 'exalt', om); } catch (e) { break; } on('exalt', { added: nMet() > b, omen: om[0] || null }, w);
  }
  on('end', { done: all() }, w);
  return { cons, done: all() };
}
// the best bench craft for a target that can reach its tier (null if none)
function benchFor(w, tg, tmax) {
  const lim = tg.tmax != null ? tg.tmax : tmax;
  const os = C.benchOptions(w).filter(o => o.mod.type + '|' + o.mod.gen === tg.key && o.mod.req <= w.ilvl).sort((a, b) => b.mod.req - a.mod.req);
  for (const o of os) { const eq = A.equivTier(w, o.mod, { r: [1] }); if (!eq || eq.t <= lim) return o; }
  return null;
}
// can the staged continuation still reach every target from here (a target on the item and room for the rest)?
function stagePromising(w, targets, tmax = 99) {
  if (w.corrupted || w.mirrored || w.mods.some(m => !m.id || m.crafted)) return false;
  const met = A.metSet(w, targets, tmax); if (!met.size || w.rarity === 'normal') return false;
  const fut = w.rarity === 'magic' ? Object.assign({}, w, { rarity: 'rare' }) : w;
  const need = { p: 0, s: 0 }; for (const t of targets) if (!met.has(t.key)) need[t.key.split('|')[1]]++;
  const used = { p: w.mods.filter(m => m.side === 'p').length, s: w.mods.filter(m => m.side === 's').length };
  return need.p <= C.maxAff(fut, 'p') - used.p && need.s <= C.maxAff(fut, 's') - used.s;
}
root.EV = { policy, repeat, costOf, estimateP, stagedTry, stageFrom, stagePromising, goalTiers };
})(typeof window !== 'undefined' ? window : globalThis);

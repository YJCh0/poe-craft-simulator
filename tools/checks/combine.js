// Stash B item: does the AI use the Recombinator / Awakener's Orb? And Essence of the Breach raising the catalyst cap.
const { C } = require('../lib/match2.js'); const EV = global.EV, A = global.Advisor;
(async () => {
  // PoE1: A has the target prefixes, B (same base) has the target suffixes
  const base = 'Glorious Plate'; const A0 = C.newItem('poe1', base, 86, []); const P = C.pool(A0, { ignoreCap: true }).map(e => e.m);
  const top = re => P.filter(x => re.test(x.text)).sort((a, b) => b.req - a.req)[0];
  const life = top(/to maximum Life$/), arm = top(/increased Armour$/), fire = top(/to Fire Resistance$/), cold = top(/to Cold Resistance$/);
  const mkItem = mods => { const it = C.newItem('poe1', base, 86, []); it.rarity = 'rare'; for (const m of mods) it.mods.push({ id: m.id, side: m.gen, r: m.ranges.map(() => 0.5) }); return it; };
  const a = mkItem([life, arm]), b = mkItem([fire, cold]);
  const T = [life, arm, fire, cold].map(m => ({ key: m.type + '|' + m.gen, tmax: 2 }));
  const cnt = {}; const r = await EV.policy(a, T, { slotB: b, tmax: 2, runs: 12, maxSteps: 80, lookahead: !!process.env.LA, priceCap: false, trace: true, traceLabel: c => c.kind === 'action' ? c.id : c.id.split(':')[0], onRun: rec => { for (const k of rec.trace || []) cnt[k] = (cnt[k] || 0) + 1; } });
  console.log('PoE1 A(life,armour)+B(fire,cold): ok', r.okRate, 'first-move counts', Object.entries(cnt).sort((x, y) => y[1] - x[1]).slice(0, 8));
  const w = C.clone(a); w.base = a.base; w.slotB = C.clone(b); const ev = A.evaluateSync(w, T, { tmax: 2, trials: 200 });
  console.log(' top moves:', ev.list.slice(0, 5).map(x => `${x.c.labelEn || x.c.id} ${x.score.toFixed(2)} pAll ${x.pAll.toFixed(2)}`).join(' | '));
  // PoE2: Essence of the Breach on a ring raises the quality cap to 40
  const ring = C.newItem('poe2', 'Sapphire Ring', 82, []); C.A.p2_alch.run(ring, {});
  const cap0 = C.qualityCap(ring); try { C.A.p2_ess_C_theBreach.run(ring, {}); } catch (e) { console.log('breach essence:', e.message); }
  console.log('PoE2 ring quality cap before/after Essence of the Breach:', cap0, C.qualityCap(ring));
})();

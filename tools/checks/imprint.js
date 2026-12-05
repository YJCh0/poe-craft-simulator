// Beastcraft imprint loop (imprint + Regal, restore until the Regal adds a target).
// Magic boots with T1-2 Movement Speed + Fire Res; goal adds Life, Cold, Lightning Res (T6 or better).
// Prints the per-try hit chance, the one-step rank, and how often the look-ahead policy picks the imprint
// at the market beast price and at a cheap one (it should win when the beast is cheap).
const { C } = require('../lib/match2.js'); const A = global.Advisor, EV = global.EV, P = global.Prices;
const it = C.newItem('poe1', 'Two-Toned Boots (Fire/Cold)', 86, []); it.rarity = 'magic';
const pool = C.pool(it, { ignoreCap: true }).map(e => e.m); const top = re => pool.filter(x => re.test(x.text)).sort((a, b) => b.req - a.req)[0];
const ms = top(/increased Movement Speed$/), fire = top(/to Fire Resistance$/);
for (const m of [ms, fire]) it.mods.push({ id: m.id, side: m.gen, r: m.ranges.map(() => 0.9) });
const T = [ms, fire, top(/to maximum Life$/), top(/to Cold Resistance$/), top(/to Lightning Resistance$/)].map((m, i) => ({ key: m.type + '|' + m.gen, tmax: i < 2 ? 2 : 6 }));
const beast = C.A.imprint.beasts[0];
(async () => {
  for (const pr of [null, 10]) {
    if (pr != null) P.setPrice('poe1', beast, pr);
    const ev = A.evaluateSync(it, T, { tmax: 2, trials: 60 }); const i = ev.list.findIndex(r => r.c.id === 'imp:regal'); const c = ev.list[i].c;
    // every outcome must be a rare with one more target
    let ok = 0; for (let k = 0; k < 200; k++) { const w = C.clone(it); w.base = it.base; c.run(w); if (w.rarity === 'rare' && A.metSet(w, T, 2).size === 3) ok++; }
    console.log(`${beast} ${P.price('poe1', beast)}c | p/try ${c.pTry.toFixed(3)} | one-step rank ${i + 1}/${ev.list.length} | outcomes ok ${ok}/200`);
    // the start state is the same in every run, so the first decision is made once (cached): compare whole-policy cost with and without the imprint
    const imp = C.A.imprint;
    for (const on of [true, false]) {
      if (!on) delete C.A.imprint;
      const cnt = {}; const r = await EV.policy(it, T, { tmax: 2, runs: 24, maxSteps: 80, lookahead: { m: 24 }, ownItem: true, trace: true, traceLabel: x => x.id, onRun: rec => { for (const k of rec.trace || []) cnt[k] = (cnt[k] || 0) + 1; } });
      C.A.imprint = imp;
      console.log(`  imprint ${on ? 'on ' : 'off'} | policy ok ${r.okRate.toFixed(2)} mean ${(r.total / P.divine('poe1')).toFixed(2)} div | first move ${Object.keys(cnt).filter(k => /regal/.test(k)).map(k => k + ' ' + cnt[k]).join(', ')}`);
    }
  }
})();

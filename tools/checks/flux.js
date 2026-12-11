// Resistance fluxes in the AI (1.6.14): goals with chaos resistance, with and without counting elemental
// resistances as "chaos after Void Flux". Prints repeat-method and policy costs (exalted) and how often the flux is used. Staged method without repair (the repair omens cost thousands of exalted).
const { C } = require('../lib/match2.js'); const EV = global.EV, A = global.Advisor;
const goals = [
  ['Ring', [/to maximum Life$/, /to Chaos Resistance$/], 1],
  ['Ring', [/to Chaos Resistance$/], 1],
  ['Amulet', [/to maximum Life$/, /to Chaos Resistance$/, /to Cold Resistance$/], 2],   // cold goal: Void not allowed, Chilling not useful
  ['Body Armour', [/to maximum Life$/, /to Chaos Resistance$/], 2],
];
(async () => {
  for (const [cls, res, tm] of goals) {
    const d = C.DB.poe2; const base = d.byCls[cls].filter(b => b.lvl >= 50).slice(-1)[0].name; const it = C.newItem('poe2', base, 82, []);
    const P = C.pool(it, { ignoreCap: true }).map(e => e.m);
    const T = res.map(r => { const m = P.filter(x => r.test(x.text) && x.dom === 'i').sort((a, b) => b.req - a.req)[0]; return { key: m.type + '|' + m.gen, tmax: tm }; });
    const row = [cls, res.map(r => String(r).slice(4, 18)).join('+'), 'T<=' + tm, 'plan=' + ((A.fluxPlan('poe2', T) || {}).to || '-')];
    for (const on of [false, true]) {
      A.FX.on = on; C.setSeed(12345);
      const rep = EV.repeat(it, T, w => EV.stagedTry(w, T, tm, { repair: 0 }), { tmax: tm, minHits: 60, budgetMs: 4000 });
      const fb = { p: rep.p, consume: Object.entries(rep.perTry), label: 'staged', tiers: rep.tiers };
      let fl = 0, runs = 0;
      const pol = await EV.policy(it, T, { tmax: tm, runs: 10, lookahead: true, fallback: fb, trace: true, traceLabel: c => c.labelEn || c.id, onRun: r => { runs++; if ((r.trace || []).some(x => /Flux/.test(x))) fl++; } });
      row.push(`${on ? 'flux' : 'none'}: staged ${rep.total.toFixed(0)} ex (p=${rep.p.toExponential(1)}${rep.perTry['Void Flux'] ? ', flux/try ' + rep.perTry['Void Flux'].toFixed(4) : ''}), AI ${pol.total.toFixed(0)} ex, flux in ${fl}/${runs}`);
    }
    console.log(row.join(' | '));
  }
  A.FX.on = true;
})();

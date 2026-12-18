// Recipes (1.8.0): build a recipe for a few goals in both games and print its steps.
const { C } = require('../lib/match2.js'); const R = global.Recipe;
const goal = (it, res, tm) => { const P = C.pool(it, { ignoreCap: true }).map(e => e.m); return res.map(r => { const m = P.filter(x => r.test(x.text) && x.dom === 'i').sort((a, b) => b.req - a.req)[0]; return { key: m.type + '|' + m.gen, tmax: tm, label: m.text }; }); };
(async () => {
  for (const [g, base, res, tm] of [['poe2', 'Warlord Cuirass', [/to maximum Life$/, /to Chaos Resistance$/], 2], ['poe2', 'Gold Ring', [/to maximum Life$/, /to Fire Resistance$/, /to Cold Resistance$/], 3], ['poe1', 'Vaal Regalia', [/to maximum Energy Shield$/, /to Cold Resistance$/], 2], ['poe2', 'Gold Ring', [/to Cold Resistance$/], 99]]) {
    const it = C.newItem(g, base, 82); const T = goal(it, res, tm); C.setSeed(3);
    const t0 = Date.now(); const r = await R.build(it, T, tm, { price: 0.1 });
    console.log(`\n${g} ${base} [${T.map(t => t.label).join(' | ')}] T<=${tm}: ${r.method.en} — ${r.totalDiv.toFixed(3)} div, ${r.tries.toFixed(0)} tries, verdict ${r.verdict.buy ? 'BUY' : 'CRAFT'} (${((Date.now() - t0) / 1000).toFixed(1)} s)${r.ai ? ' AI route ' + r.ai.totalDiv.toFixed(3) : ''}`);
    for (const s of r.steps) console.log(`  ${s.n}. ${s.kind} odds ${(s.odds * 100).toFixed(1)}% cost ${s.cost.toFixed(3)} div ok→${s.okTo} fail→${s.failTo || '-'} ${s.each != null ? 'each exalt ' + (s.each * 100).toFixed(0) + '%' : ''} ${s.annuls ? 'annuls ' + s.annuls.toFixed(2) : ''} | ${s.actions.map(a => a[0] + '×' + (+a[1]).toFixed(2)).join(', ')} | item ${s.item ? s.item.mods.length + ' mods' : '-'}`);
    console.log('  others:', r.others.map(o => o.id + ' ' + o.totalDiv.toFixed(3)).join(', '));
  }
})();

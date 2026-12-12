// 1.0 Reforging (Forgemarks): engine rules, and how often the PoE2 AI picks "mark unwanted mods + Reforging Bench".
const { C } = require('../lib/match2.js'); const EV = global.EV, A = global.Advisor;
C.setSeed(5);
const show = x => x.mods.map(m => m.fm ? `[mark ${m.fm.k}${m.fm.lvl}]` : C.modText(x, m) + (m.frac ? ' (F)' : '') + (m.up ? ' (UP)' : '')).join(' | ');
const it = C.newItem('poe2', 'Gold Ring', 82); for (const a of ['p2_trans', 'p2_aug', 'p2_regal', 'p2_exalt', 'p2_exalt']) C.A[a].run(it, { omens: new Set() });
console.log('start   ', show(it));
C.A.p2_forge_eternal_gold.run(it, { idx: 0 }); C.A.p2_forge_bv_rithva.run(it, { idx: C.forgeTargets(it, 'bv_rithva')[0] });
console.log('marked  ', show(it)); C.A.p2_reforge.run(it, {}); console.log('reforged', show(it));
try { C.A.p2_forge_eternal_gold.run(it, { idx: 0 }); } catch (e) { console.log('mark again:', e.message); }
(async () => {
  for (const [base, res, tm] of [['Gold Ring', [/to maximum Life$/, /to Cold Resistance$/, /to Fire Resistance$/], 2], ['Warlord Cuirass', [/to maximum Life$/, /increased Armour$/, /to Fire Resistance$/], 2]]) {
    const w = C.newItem('poe2', base, 82); const P = C.pool(w, { ignoreCap: true }).map(e => e.m);
    const T = res.map(r => { const m = P.filter(x => r.test(x.text) && x.dom === 'i').sort((a, b) => b.req - a.req)[0]; return { key: m.type + '|' + m.gen, tmax: tm }; });
    C.setSeed(11); const rep = EV.repeat(w, T, x => EV.stagedTry(x, T, tm, { repair: 0 }), { tmax: tm, minHits: 60, budgetMs: 5000 });
    const fb = { p: rep.p, consume: Object.entries(rep.perTry), label: 'staged', tiers: rep.tiers };
    let used = 0, runs = 0;
    const pol = await EV.policy(w, T, { tmax: tm, runs: 20, lookahead: true, fallback: fb, trace: true, traceLabel: c => c.kind === 'forge' ? 'FORGE' : (c.labelEn || c.id), onRun: r => { runs++; if ((r.trace || []).includes('FORGE')) used++; } });
    console.log(base, 'staged', rep.total.toFixed(0), 'ex | AI', pol.total.toFixed(0), 'ex | forge used in', used + '/' + runs, '| methods', pol.methods.map(m => m.k + ':' + m.n.toFixed(2)).join(' '));
  }
})();

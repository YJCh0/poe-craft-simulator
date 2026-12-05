const { C } = require('../lib/match2.js'); const A = global.Advisor;
const it = C.newItem('poe2', 'Sapphire Ring', 82, []); const P = C.pool(it, { ignoreCap: true }).map(e => e.m);
const top = re => P.filter(x => re.test(x.text)).sort((a, b) => b.req - a.req)[0];
const L = top(/to Lightning Resistance$/), F = top(/to Fire Resistance$/), Li = top(/to maximum Life$/);
const T = [L, F, Li].map(m => ({ key: m.type + '|' + m.gen, tmax: 2 }));
it.rarity = 'rare'; it.mods.push({ id: Li.id, side: 'p', r: [0.5] }); it.mods.push({ id: F.id, side: 's', r: [0.5] });
const ev = A.evaluateSync(it, T, { tmax: 2, trials: 200 });
console.log(ev.list.slice(0, 8).concat(ev.list.filter(r => /cata/.test(r.c.id))).map(r => `${(r.c.labelEn || r.c.id).slice(0, 70)} score ${r.score.toFixed(2)} pAll ${r.pAll.toFixed(3)} gv ${r.gv.toFixed(2)}`).join('\n'));
// direct hit rate check
let a = 0, b = 0, N = 4000; const k = L.type + '|' + L.gen;
const hit = w => w.mods.some(m => m.id && C.DB.poe2.mods[m.id].type + '|' + C.DB.poe2.mods[m.id].gen === k && C.tierOf(w, C.DB.poe2.mods[m.id]).t <= 2);
for (let i = 0; i < N; i++) { const w = C.clone(it); w.base = it.base; C.A.p2_exalt.run(w, { omens: new Set(['dex_exalt']) }); if (hit(w)) a++; const v = C.clone(it); v.base = it.base; v.quality = { tag: 'lightning', val: 20 }; C.A.p2_exalt.run(v, { omens: new Set(['cata_exalt', 'dex_exalt']) }); if (hit(v)) b++; }
console.log('T2 lightning res: dextral exalt', a / N, ' with 20% Esh catalyst + catalysing', b / N);

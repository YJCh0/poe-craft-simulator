const { C } = require('../lib/match2.js'); const A = global.Advisor, EV = global.EV;
const it = C.newItem('poe1', 'Glorious Plate', 86, []); it.rarity = 'rare';
const P = C.pool(it, { ignoreCap: true }).map(e => e.m); const top = (re, k = 0) => P.filter(x => re.test(x.text)).sort((a, b) => b.req - a.req)[k];
const life = top(/to maximum Life$/), arm = top(/increased Armour$/), fire = top(/to Fire Resistance$/), cold = top(/to Cold Resistance$/), junk = P.filter(x => x.gen === 's' && !/Resistance/.test(x.text))[0];
for (const m of [life, arm]) it.mods.push({ id: m.id, side: m.gen, r: m.ranges.map(() => 0.5) });
it.mods.push({ id: junk.id, side: 's', r: [0.5] }); it.mods.push({ id: P.filter(x => x.gen === 's' && !/Resistance/.test(x.text))[5].id, side: 's', r: [0.5] });
const T = [life, arm, fire, cold].map(m => ({ key: m.type + '|' + m.gen, tmax: 2 }));
console.log(it.mods.map(m => C.modText(it, m)));
const ev = A.evaluateSync(it, T, { tmax: 2, trials: 80 });
console.log(ev.list.slice(0, 12).map(r => `${(r.c.labelEn || r.c.id).slice(0, 60)}  score ${r.score.toFixed(2)} pLose ${r.pLose.toFixed(2)} gv ${r.gv.toFixed(2)}`).join('\n'));
// sanity: lock + chaos keeps prefixes
const w = C.clone(it); w.base = it.base; const lk = ev.list.find(r => /lockp:chaos/.test(r.c.id)); if (lk) { lk.c.run(w); console.log('after lock+chaos:', w.mods.map(m => (m.crafted ? '[c] ' : '') + C.modText(w, m))); }
(async () => {
  const cnt = {}; const r = await EV.policy(it, T, { tmax: 2, runs: 12, maxSteps: 120, lookahead: false, priceCap: false, trace: true, traceLabel: c => c.kind === 'action' ? c.id : (c.id || '').split(':').slice(0, 2).join(':'), onRun: rec => { for (const k of rec.trace || []) cnt[k] = (cnt[k] || 0) + 1; } });
  console.log('ok', r.okRate, 'median div', r.median && (r.median / global.Prices.divine('poe1')).toFixed(1)); console.log(Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 10));
})();

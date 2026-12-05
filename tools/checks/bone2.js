const { C } = require('../lib/match2.js'); const EV = global.EV;
(async () => {
  const it = C.newItem('poe2', 'Dastard Armour', 82, []);
  const D = C.pool(it, { doms: ['D'], sides: ['s'], ignoreCap: true }).map(e => e.m); console.log(D.map(m => m.text.slice(0, 50)).slice(0, 12));
  const life = C.pool(it, { ignoreCap: true }).map(e => e.m).filter(x => /to maximum Life$/.test(x.text)).sort((a, b) => b.req - a.req)[0];
  const dm = D[0]; const T = [{ key: life.type + '|' + life.gen, tmax: 3 }, { key: dm.type + '|' + dm.gen, tmax: 99 }];
  console.log('target:', life.text, '+', dm.text);
  const cnt = {};
  const r = await EV.policy(it, T, { tmax: 3, runs: 12, maxSteps: 120, lookahead: false, priceCap: false, trace: true, traceLabel: c => c.id || c.kind, onRun: rec => { for (const k of rec.trace || []) cnt[k] = (cnt[k] || 0) + 1; } });
  console.log('ok', r.okRate, 'median ex', r.median && r.median.toFixed(0)); console.log(Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 10));
})();

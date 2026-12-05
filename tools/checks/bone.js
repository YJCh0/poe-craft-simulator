const { C } = require('../lib/match2.js'); const EV = global.EV;
(async () => {
  const d = C.DB.poe2; const base = d.byCls['Body Armour'].filter(b => b.lvl >= 65)[0].name;
  const it = C.newItem('poe2', base, 82, []);
  for (const s of ['p', 's']) console.log('desecrated pool', s, C.pool(it, { doms: ['D'], sides: [s], ignoreCap: true }).length);
  const P = C.pool(it, { ignoreCap: true }).map(e => e.m);
  const T = [/to maximum Life$/, /to Fire Resistance$/, /to Cold Resistance$/].map(r => { const m = P.filter(x => r.test(x.text)).sort((a, b) => b.req - a.req)[0]; return { key: m.type + '|' + m.gen, tmax: 2, label: m.text }; });
  const cnt = {}; let steps = 0;
  const r = await EV.policy(it, T, { tmax: 2, runs: 12, maxSteps: 120, lookahead: false, priceCap: false, trace: true, traceLabel: c => c.id || c.kind, onRun: rec => { for (const k of rec.trace || []) { const kk = /bone/.test(k) ? 'bone:' + k.replace(/^.*bone_/, '') : k; cnt[kk] = (cnt[kk] || 0) + 1; steps++; } } });
  console.log(base, 'ok', r.okRate, 'steps', steps); console.log(Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 14));
})();

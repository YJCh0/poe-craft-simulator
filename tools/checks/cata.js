const { C } = require('../lib/match2.js'); const EV = global.EV;
(async () => {
  const base = C.DB.poe2.byCls.Ring.find(b => /Sapphire/.test(b.name)) || C.DB.poe2.byCls.Ring[0];
  const it = C.newItem('poe2', base.name, 82, []); const P = C.pool(it, { ignoreCap: true }).map(e => e.m);
  const top = re => P.filter(x => re.test(x.text)).sort((a, b) => b.req - a.req)[0];
  const T = [top(/to Lightning Resistance$/), top(/to Fire Resistance$/), top(/to maximum Life$/)].map(m => ({ key: m.type + '|' + m.gen, tmax: 2, label: m.text }));
  console.log(base.name, T.map(t => t.label));
  const cnt = {}; const r = await EV.policy(it, T, { tmax: 2, runs: 12, maxSteps: 120, lookahead: false, priceCap: false, trace: true, traceLabel: c => (c.id || '').split('+')[0] + (c.omens && c.omens.length ? '+' + c.omens.join('+') : ''), onRun: rec => { for (const k of rec.trace || []) cnt[k] = (cnt[k] || 0) + 1; } });
  console.log('ok', r.okRate, 'median ex', r.median && r.median.toFixed(0)); console.log(Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 12));
})();

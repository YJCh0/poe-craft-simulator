const { C } = require('../lib/match2.js'); const EV = global.EV, A = global.Advisor;
const goals = [
  ['Ring Fire/Cold: Dex+Life+Chaos T2', 'Two-Stone Ring (Fire/Cold)', [/to Dexterity$/, /to maximum Life$/, /to Chaos Resistance$/], 2],
  ['Body armour: Life + 2 res T2', 'Glorious Plate', [/to maximum Life$/, /to Fire Resistance$/, /to Cold Resistance$/], 2],
  ['Boots: Move speed + Life T2', 'Two-Toned Boots (Fire/Cold)', [/increased Movement Speed$/, /to maximum Life$/], 2],
];
(async () => {
  for (const [lab, base, res, tm] of goals) {
    const it = C.newItem('poe1', base, 86, []); const P = C.pool(it, { ignoreCap: true }).map(e => e.m);
    const T = res.map(r => { const m = P.filter(x => r.test(x.text)).sort((a, b) => b.req - a.req)[0]; return { key: m.type + '|' + m.gen, tmax: tm, label: m.text }; });
    // what bench/harvest options exist, and why skipped
    const bo = C.benchOptions(it).filter(o => T.some(t => t.key === o.mod.type + '|' + o.mod.gen)).map(o => o.mod.text);
    const cnt = {}, avail = {}; let steps = 0;
    const r = await EV.policy(it, T, { tmax: tm, runs: 12, maxSteps: 120, lookahead: false, priceCap: false, trace: true, traceLabel: c => c.kind || c.id, onRun: rec => { for (const k of rec.trace || []) { cnt[k] = (cnt[k] || 0) + 1; steps++; } } });

    // candidate list and ranks at a typical mid state: rare with 1 target met
    const w = C.newItem('poe1', base, 86, []); C.A.alch.run(w, {}); const ev = A.evaluateSync(w, T, { tmax: tm, trials: 60 });
    const rank = ev.list.map((x, i) => [i + 1, x.c.kind || x.c.id, (x.score ?? x.gv ?? 0).toFixed ? +(x.score ?? x.gv).toFixed(3) : x.score]).filter(x => /hv|bench/.test(x[1]));
    console.log('\n' + lab, '| ok', r.okRate, '| steps', steps); console.log(' picks:', JSON.stringify(cnt)); console.log(' bench crafts for targets:', bo.slice(0, 6).join(' ; ')); console.log(' harvest/bench rank after alch (of', ev.list.length + '):', JSON.stringify(rank));
  }
})();

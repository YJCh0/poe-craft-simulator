const { C } = require('../lib/match2.js'); require(require('path').resolve(__dirname, '../..', 'site/itemtext.js'));
const IT = global.ItemText, P = global.Prices, EV = global.EV;
const text = `Item Class: Rings
Rarity: Rare
Blood Knot
Two-Stone Ring
--------
Quality (Resistance Modifiers): +20%
--------
Requirements:
Level: 67
--------
Item Level: 86
--------
+15% to Fire and Cold Resistances (implicit)
--------
+103 to Dexterity
-124 to Evasion Rating
-9 to maximum Energy Shield
+208 to maximum Life
-106% to Lightning Resistance
+79% to Chaos Resistance
--------
Mirrored`;
const R = IT.build(text, 'poe1');
console.log('matched:', R.rows.map(r => `${r.text} -> T${r.tier}/${r.tiers}`)); console.log('unmatched:', R.unmatched, 'warn:', R.warn);
(async () => {
  const it = C.newItem('poe1', 'Two-Stone Ring', 86, []); const d = C.DB.poe1;
  const fam = re => { const m = C.pool(it, { ignoreCap: true }).map(e => e.m).filter(m => re.test(m.text)).sort((a, b) => b.req - a.req)[0]; return { key: m.type + '|' + m.gen, tmax: 1, label: m.text }; };
  const T = [fam(/to Dexterity$/), fam(/to maximum Life$/), fam(/to Chaos Resistance$/)];
  console.log(T.map(t => t.label + ' ' + t.key));
  for (const tm of [1, 2]) {
    const tg = T.map(t => ({ ...t, tmax: tm }));
    const r = await EV.policy(it, tg, { tmax: tm, runs: 40, maxSteps: 500, lookahead: true, priceCap: false });
    const div = P.divine('poe1');
    console.log(`T${tm}+`, JSON.stringify({ok:r.ok, okRate:r.okRate, total:r.total, median:r.median, p90:r.p90, div, totals:r.totals, rows:(r.rows||[]).slice(0,8), viaLoop:r.viaLoop, stopped:r.stopped}).slice(0,1500));
    if (r.top) console.log(JSON.stringify(r.top).slice(0, 600)); if (r.used) console.log(JSON.stringify(r.used).slice(0, 600));
  }
})();

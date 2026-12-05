global.window=global;const fs=require('fs');require(require('path').resolve(__dirname, '../..', 'site/engine.js'));const C=global.Craft;
const D=JSON.parse(fs.readFileSync(require('path').resolve(__dirname, '../..', 'site/data.json')));C.prep('poe1',D.poe1);
const it=C.newItem('poe1','Two-Stone Ring',86,[]);it.rarity='rare';it.quality={val:20,tag:'resistance'};
const P=C.pool(it,{ignoreCap:true,ignoreGroups:true}).map(e=>e.m);
const top=(re,lo)=>P.filter(m=>re.test(m.text)).sort((a,b)=>lo?a.req-b.req:b.req-a.req)[0];
for(const [re,lo] of [[/to Dexterity$/],[/to maximum Life$/],[/to Chaos Resistance$/],[/to Lightning Resistance$/],[/to Evasion Rating$/,1],[/to maximum Energy Shield$/,1]]){const m=top(re,lo);it.mods.push({id:m.id,side:m.gen,r:m.ranges.map(()=>0.6)})}
console.log('BEFORE:\n'+it.mods.map(m=>'  '+C.modText(it,m)).join('\n'));
C.setSeed(7);const ctx={};C.A.mist.run(it,ctx);
console.log('COPY A:\n'+it.mods.map(m=>'  '+C.modText(it,m)+'  ×'+m.mult).join('\n'));
console.log('COPY B:\n'+ctx.twin.mods.map(m=>'  '+C.modText(ctx.twin,m)).join('\n'));
try{C.A.chaos.run(it,{})}catch(e){console.log('chaos after:',e.message)}

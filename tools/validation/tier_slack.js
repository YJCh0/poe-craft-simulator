// usage: node tools/validation/tier_slack.js <shard> <shards>  (SRC=listings.json to use another sample); writes /tmp/slack_<shard>.json
// cheapest repeat method per round-4 listing with the goal tier relaxed: listing tier (+0), +1, +2, any
const path='/home/claude/poe-craft-simulator/';const { C } = require(path+'tools/lib/match2.js'); require(path+'site/itemtext.js');
const IT=global.ItemText,EV=global.EV,P=global.Prices; const [sh,n]=process.argv.slice(2).map(Number);
const S=require(process.env.SRC||path+'data/validation/2026-12-08/round4.json').items.filter((_,i)=>i%n===sh); const out=[];
function coreOf(res){const cand=res.rows.filter(r=>!r.frac&&!r.bench&&r.tier&&!/Elevated/.test(C.DB[res.game].mods[r.id].name||''));return cand.slice().sort((x,y)=>x.tier/x.tiers-y.tier/y.tiers||x.tier-y.tier).slice(0,3).map(r=>({key:r.key,tmax:r.tier,label:r.text}));}
for (const s of S){const g=s.game;const B=IT.build(s.text,g);if(B.err||B.item.mods.some(m=>m.frac))continue;const core0=coreOf(B);if(!core0.length)continue;
 const start=C.newItem(g,B.item.base.name,B.item.ilvl,B.item.infl&&B.item.infl.length?B.item.infl:undefined,B.item.cj);
 const run=(id,w)=>{C.A[id].run(w,{omens:new Set()});return [[C.A[id].en,1]];};
 const fresh=w=>{const nn=C.newItem(g,start.base.name,start.ilvl,start.infl,start.cj);for(const k of Object.keys(w))delete w[k];Object.assign(w,nn);w.base=start.base;return [['Base item',1]];};
 const row={id:s.id,g,price:s.priceDiv,tiers:core0.map(t=>t.tmax)};
 for (const sl of ['0','1','2','any']){const core=core0.map(t=>Object.assign({},t,{tmax:sl==='any'?99:t.tmax+ +sl}));
  const M=[['staged+annul',w=>EV.stagedTry(w,core,99)],['staged',w=>EV.stagedTry(w,core,99,{repair:0})],
   g==='poe1'?['scour+alch',w=>[...(w.rarity!=='normal'?run('scour',w):[]),...run('alch',w)]]:['base+alch',w=>[...fresh(w),...run('p2_alch',w)]]];
  let best=null;for(const [nm,fn] of M){const s1=C.clone(start);s1.base=start.base;
   try{const est=EV.estimateP(s1,core,fn,{trials:6000,maxTrials:80000,minHits:25});if(!(est.p>0))continue;
    const e=EV.costOf(g,Object.fromEntries(est.consume))/est.p/P.divine(g);if(!best||e<best.e)best={e,nm,h:est.hits};}catch(e){}}
  row['s'+sl]=best;}
 out.push(row);require('fs').writeFileSync('/tmp/slack_'+sh+'.json',JSON.stringify(out));}

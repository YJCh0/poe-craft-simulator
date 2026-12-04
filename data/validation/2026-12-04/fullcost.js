process.env.SITE='/home/claude/poe-craft-simulator/site/';
const {analyse,C}=require('/home/claude/build/val/match.js'); const fs=require('fs');
const w2=JSON.parse(fs.readFileSync(process.env.SITE+'weights2.json')); C.setWeights2(w2.weights,w2.meta);
const S=JSON.parse(fs.readFileSync('/home/claude/build/val2/samples_gear.json')).items; const R=JSON.parse(fs.readFileSync('/home/claude/build/val2/gear.json'));
const ids=JSON.parse(process.argv[2]); const out=[];
for(const id of ids){ const s=S.find(x=>x.id==id); const r=R.find(x=>x.id==id); const g=s.game;
  const a=analyse({...s,mods:s.mods.filter(m=>m[4]!=='crafted (bench)')}); if(a.err) continue;
  const all=a.rows.map(x=>({key:x.key,tmax:x.ourTier,label:x.lines}));
  const core=r.targets?r.targets.length:0; const M=20000; const hits=all.map(()=>0); let three=0;
  const coreKeys=new Set(a.rows.slice().sort((x,y)=>x.ourTier/x.ourTiers-y.ourTier/y.ourTiers||x.ourTier-y.ourTier).slice(0,3).map(x=>x.key));
  for(let i=0;i<M;i++){ const w=C.newItem(g,s.base,s.ilvl); C.A[g==='poe1'?'alch':'p2_alch'].run(w,{omens:new Set()}); const met=Advisor.metSet(w,all,99); all.forEach((t,k)=>{if(met.has(t.key))hits[k]++;}); }
  const p=hits.map(h=>Math.max(h,0.5)/M); const prodAll=p.reduce((x,y)=>x*y,1);
  const prod3=all.map((t,k)=>coreKeys.has(t.key)?p[k]:1).reduce((x,y)=>x*y,1);
  const per=(r.baselines||[])[0]?r.baselines[0].costPerTryDiv:0;
  out.push({id,game:g,base:s.base,nmods:all.length,price:r.priceDiv,core3:per/prod3,all:per/prodAll,pAll:prodAll});
}
console.log(JSON.stringify(out));

global.window=global; const store={}; global.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=String(v)}; global.performance=require('perf_hooks').performance;
const R=process.env.SITE||'/home/claude/poe-craft-simulator/site/';
for (const f of ['market.js','prices.js','engine.js','advisor.js','ev.js']) require(R+f);
const C=Craft, fs=require('fs');
const D=JSON.parse(fs.readFileSync(R+'data.json')); C.prep('poe1',D.poe1); C.prep('poe2',D.poe2);
Market.importAll(fs.readFileSync('/home/claude/poe-craft-simulator/data/market.json','utf8'));
const S=JSON.parse(fs.readFileSync(__dirname+'/samples.json'));
if(process.env.W2ON){ const w=JSON.parse(fs.readFileSync(R+'weights2.json')); C.setWeights2(w.weights,w.meta); }
const clean=t=>t.replace(/\[([^|\]]*\|)?([^\]]*)\]/g,'$2');
function lineRe(l){ const parts=[]; let re='^'+clean(l).replace(/[.*+?^${}|\\]/g,'\\$&').replace(/\\\+?\((-?[\d.]+)-(-?[\d.]+)\)|(-?\d+(?:\.\d+)?)/g,(m,a,b,c)=>{ if(a!=null){parts.push([+a,+b]);return '\\+?(-?[\\d.]+)';} parts.push([+c,+c]); return '\\+?(-?[\\d.]+)';})+'$';
  // "(a-b)" after escaping became \(a-b\)
  return {re:new RegExp(re.replace(/\\\(\\\+\?\(-\?\[\\d\.\]\+\)-\\\+\?\(-\?\[\\d\.\]\+\)\\\)/g,'X')),parts}; }
function rangeLine(l){ // returns {re, ranges}
  const ranges=[]; let s=clean(l); let out=''; let i=0;
  const tok=/\((-?[\d.]+)-(-?[\d.]+)\)|(-?\d+(?:\.\d+)?)/g; let m,last=0;
  while((m=tok.exec(s))){ out+=s.slice(last,m.index).replace(/[.*+?^${}()|[\]\\]/g,'\\$&'); out+='(-?[\\d.]+)'; ranges.push(m[1]!=null?[+m[1],+m[2]]:[+m[3],+m[3]]); last=tok.lastIndex; }
  out+=s.slice(last).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  return {re:new RegExp('^'+out.replace(/^\\\+/,'\\+?')+'$','i'),ranges};
}
function matchLine(modLine,itemLine){ const {re,ranges}=rangeLine(modLine); const x=clean(itemLine).replace(/\[([^|\]]*\|)?([^\]]*)\]/g,'$2').match(re); if(!x) return false;
  return ranges.every((r,k)=>{ const v=+x[k+1]; const lo=Math.min(r[0],r[1]), hi=Math.max(r[0],r[1]); return v>=lo-1e-9&&v<=hi+1e-9; }); }
function analyse(s){
  const g=s.game, d=C.DB[g]; const base=d.bases.find(b=>b.name===s.base); if(!base) return {err:'base not in data: '+s.base};
  const it=C.newItem(g,base.name,s.ilvl); it.rarity='rare';
  const pool=C.pool(it,{ignoreCap:true}); // only mods that can roll on this base at this ilvl
  const lines=s.mods.map(m=>m[0]); const used=new Array(lines.length).fill(false); const out=[];
  // candidates per pool mod
  const cands=[];
  for(const e of pool){ const ml=e.m.text.split('\n'); const assign=[];
    for(const l of ml){ const j=lines.findIndex((x,k)=>!assign.includes(k)&&matchLine(l,x)); if(j<0){assign.length=0;break;} assign.push(j); }
    if(assign.length===ml.length){ const lv=s.mods[assign[0]][3]; cands.push({e,assign,score:ml.length*10+(lv!=null&&lv===e.m.req?5:0)}); } }
  cands.sort((a,b)=>b.score-a.score);
  const chosen=[]; const groups=new Set();
  for(const c of cands){ if(c.assign.some(j=>used[j])) continue; if(c.e.m.groups.some(x=>groups.has(x))) continue; c.assign.forEach(j=>used[j]=true); c.e.m.groups.forEach(x=>groups.add(x)); chosen.push(c); }
  const unmatched=lines.filter((l,j)=>!used[j]);
  const rows=chosen.map(c=>{ const m=c.e.m; const tr=C.tierOf(it,m); const src=s.mods[c.assign[0]];
    return {lines:c.assign.map(j=>lines[j]).join(' / '),id:m.id,gen:m.gen,req:m.req,tradeTier:src[2],tradeLevel:src[3],ourTier:tr?tr.t:null,ourTiers:tr?tr.n:null,weight:c.e.w,key:m.type+'|'+m.gen}; });
  const np=rows.filter(r=>r.gen==='p').length, ns=rows.filter(r=>r.gen==='s').length;
  return {it,rows,unmatched,np,ns,legal:!unmatched.length&&np<=C.maxAff(it,'p')&&ns<=C.maxAff(it,'s')};
}
module.exports={analyse,S,C};
if(require.main===module){ for(const s of S.items){ const a=analyse(s); console.log('\n##',s.game,s.cat,s.base,'ilvl',s.ilvl,'| legal',a.legal,'P/S',a.np+'/'+a.ns); if(a.err){console.log(a.err);continue;} for(const r of a.rows) console.log(`  ${r.gen} ${r.id.padEnd(34)} req ${String(r.req).padStart(2)} (trade L${r.tradeLevel}) tier ours T${r.ourTier}/${r.ourTiers} trade ${r.tradeTier} w=${r.weight} :: ${r.lines}`); if(a.unmatched.length) console.log('  UNMATCHED:',a.unmatched); } }

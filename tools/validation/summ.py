import json,glob,statistics as st,math,sys
from collections import Counter
R=[];[R.extend(json.load(open(f))) for f in sorted(glob.glob(sys.argv[1]))]
print('rows',len(R))
for g in ('poe1','poe2'):
    rs=[r for r in R if r['game']==g]
    if not rs: continue
    sim=[r for r in rs if r.get('policy')]; ev=[r['policy']['expectedDiv'] for r in sim if r['policy'].get('expectedDiv')]
    rat=[r['policy']['expectedDiv']/r['priceDiv'] for r in sim if r['policy'].get('expectedDiv') and r.get('priceDiv')]
    lines=sum(r.get('lines',0) for r in rs); um=sum(len(r.get('unmatched') or []) for r in rs)
    print(g,'items',len(rs),'simulated',len(sim),'finished',sum(1 for r in sim if r['policy']['okRate']>0),'direct>0',sum(1 for r in sim if r['policy']['directRate']>0),
      '| lines',lines,'unmatched',um,f'({1-um/max(1,lines):.1%} matched)','| EV median',round(st.median(ev),2) if ev else None,'| EV/price median',round(st.median(rat),1) if rat else None,'cheaper than price',sum(x<1 for x in rat),'/',len(rat))
    by=Counter(); 
    for b in range(5):
        x=[r for r in sim if r.get('band')==b and r['policy'].get('expectedDiv') and r.get('priceDiv')]
        if x: print('   band',b,'n',len(x),'price med',round(st.median(r['priceDiv'] for r in x),2),'EV med',round(st.median(r['policy']['expectedDiv'] for r in x),2),'EV<price',sum(r['policy']['expectedDiv']<r['priceDiv'] for r in x))
    rc=Counter(); 
    for r in rs:
        for z in r.get('reasons') or []: rc[z.split(':')[0].split('(')[0].strip()]+=1
    print('   reasons',rc.most_common(8))

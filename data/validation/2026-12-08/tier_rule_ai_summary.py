# Summary of tier_rule_ai_1610.json (100 round-4 listings, AI with 10 runs, 4 goal tier rules). Expects /tmp/t_<rule>_*.json; see README
import json,glob,math,statistics as st
R={}
for S in ('0','1','2','any'):
    R[S]={r['id']:r for f in glob.glob(f'/tmp/t_{S}_*.json') for r in json.load(open(f))}
ev=lambda r:((r or {}).get('policy') or {}).get('expectedDiv')
best=lambda r:min([b['expectedDiv'] for b in r.get('baselines',[]) if b.get('expectedDiv')] or [None])
print({k:len(v) for k,v in R.items()})
for g in ('poe1','poe2'):
    ids=[i for i,r in R['0'].items() if r['game']==g and r.get('priceDiv') and all(ev(R[S].get(i)) for S in R)]
    print(g,'n',len(ids),'median price %.2f'%st.median(R['0'][i]['priceDiv'] for i in ids))
    for S in ('0','1','2','any'):
        c=[ev(R[S][i]) for i in ids]; rat=[ev(R[S][i])/R['0'][i]['priceDiv'] for i in ids]
        ab=[ev(R[S][i])/best(R[S][i]) for i in ids if best(R[S][i])]
        dr=st.mean(R[S][i]['policy']['directRate'] for i in ids)
        gm=math.exp(st.mean(math.log(ev(R[S][i])/ev(R['0'][i])) for i in ids))
        print(f'  {S:4} median {st.median(c):8.2f} div  vs strict {gm:.3f}x  cost/price med {st.median(rat):7.2f}x  cheaper {sum(x<1 for x in rat)}/{len(rat)}  AI beat/tie/worse {sum(x<0.95 for x in ab)}/{sum(0.95<=x<=1.05 for x in ab)}/{sum(x>1.05 for x in ab)}  direct {100*dr:.0f}%')

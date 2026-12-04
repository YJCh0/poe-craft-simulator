import json,glob,statistics as st,math
AB=[];[AB.extend(json.load(open(f))) for f in glob.glob('res_ab_*.json')]
Bw={};[Bw.update({r['id']:r for r in json.load(open(f))}) for f in glob.glob('res_b_*.json')]
P={p['id']:p for p in json.load(open('pairs.json'))['items']}
e=lambda r:((r or {}).get('policy') or {}).get('expectedDiv')
geo=lambda x: math.exp(st.mean(map(math.log,x))) if x else None
out={}
print('AB rows',len(AB),'skipped',sum(1 for r in AB if not r.get('policy')), [r.get('reasons') for r in AB if not r.get('policy')][:5])
for g in ('poe1','poe2'):
    rs=[r for r in AB if r['game']==g and e(r) and e(Bw.get(r['id']))]
    ok=[r for r in rs if not r['A'].get('tooLow')]; low=[r for r in rs if r['A'].get('tooLow')]
    R=lambda L:[e(r)/e(Bw[r['id']]) for r in L]
    o=dict(n=len(rs),medA=st.median(e(r) for r in rs),medBlank=st.median(e(Bw[r['id']]) for r in rs),geo=geo(R(rs)),cheaper=sum(x<0.95 for x in R(rs)),dearer=sum(x>1.05 for x in R(rs)),
      nOk=len(ok),geoOk=geo(R(ok)),cheaperOk=sum(x<0.95 for x in R(ok)),dearerOk=sum(x>1.05 for x in R(ok)),nLow=len(low),geoLow=geo(R(low)),
      met={k:[len([r for r in rs if r['A']['metAtStart']==k]), geo(R([r for r in rs if r['A']['metAtStart']==k]))] for k in (0,1,2,3)},
      ilvlLower=sum(1 for r in rs if P[r['id']]['ilvlA']<P[r['id']]['ilvl']))
    out[g]=o; print(g,{k:(round(v,3) if isinstance(v,float) else v) for k,v in o.items()})
json.dump(out,open('ab_sum.json','w'))

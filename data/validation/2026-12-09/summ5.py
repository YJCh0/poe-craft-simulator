# Round-5 summary. Reads the run outputs in /tmp (see README); the saved results are results_1612_same_tier.json, results_1612_any_tier.json, results_1610_same_tier.json
import json,glob,math,statistics as st,sys
def load(p): return {r['id']:r for f in glob.glob(p) for r in json.load(open(f))}
S0=load('/tmp/r5_0_*.json'); SA=load('/tmp/r5_any_*.json'); OLD=load('/tmp/r5o_0_*.json')
ev=lambda r:((r or {}).get('policy') or {}).get('expectedDiv')
best=lambda r:min([(b['expectedDiv'],b['name']) for b in (r or {}).get('baselines',[]) if b.get('expectedDiv')] or [(None,None)])
c=lambda v:(sum(x<0.95 for x in v),sum(0.95<=x<=1.05 for x in v),sum(x>1.05 for x in v))
gm=lambda v:math.exp(st.mean(map(math.log,v))) if v else float('nan')
for name,R in (('same tier',S0),('any tier',SA)):
    x=[r for r in R.values() if ev(r) and r.get('priceDiv')]
    rat=[ev(r)/r['priceDiv'] for r in x]; ab=[ev(r)/best(r)[0] for r in x if best(r)[0]]
    import collections; bm=collections.Counter(best(r)[1] for r in x)
    print(f"{name}: n={len(x)} median cost {st.median(ev(r) for r in x):.2f} div, median price {st.median(r['priceDiv'] for r in x):.2f}, cost/price med {st.median(rat):.1f}x, cheaper than price {sum(v<1 for v in rat)}/{len(rat)}, AI vs best beat/tie/worse {c(ab)}, direct {100*st.mean(r['policy']['directRate'] for r in x):.0f}%, best method {dict(bm)}")
    grp=collections.defaultdict(list)
    for r in x: grp[r['id']]
ids=[i for i in S0 if ev(S0[i]) and ev(OLD.get(i))]
if ids:
    v=[ev(S0[i])/ev(OLD[i]) for i in ids]; print('1.6.12 vs 1.6.10 same tier: n',len(ids),'gm %.2f'%gm(v),'cheaper/same/dearer',c(v),'median %.2f -> %.2f'%(st.median(ev(OLD[i]) for i in ids),st.median(ev(S0[i]) for i in ids)))

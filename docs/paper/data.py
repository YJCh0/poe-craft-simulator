import json,glob,statistics as st,math
from collections import Counter
V2='/home/claude/build/val2/'; V3='/home/claude/build/val3/'
L=lambda p: json.load(open(p))
def byid(rows): return {r['id']:r for r in rows}
ev=lambda r: ((r or {}).get('policy') or {}).get('expectedDiv')
OUT={}
# --- versions on the random 120
R={'1.2.4':byid(L(V2+'before.json')),'1.2.7':byid(L(V2+'after.json')),'1.3.0 cap on':byid(L(V2+'after_v3cap.json')),'1.3.0 cap off':byid(L(V2+'after_v3.json')),'1.3.1 look-ahead':byid(L(V2+'after_la.json'))}
OUT['versions']={k:{g:st.median([ev(r) for r in v.values() if r['game']==g and ev(r)]) for g in ('poe1','poe2')} for k,v in R.items()}
OUT['versions_n']={k:{g:sum(1 for r in v.values() if r['game']==g and ev(r)) for g in ('poe1','poe2')} for k,v in R.items()}
def direct(r):
    p=r.get('policy') or {}; return p.get('directRate', p.get('okRate'))
OUT['direct']={k:{g:st.mean([direct(r) for r in v.values() if r['game']==g and r.get('policy')]) for g in ('poe1','poe2')} for k,v in R.items()}
# paired ratios
def pairs(a,b,g): A,B=R[a],R[b]; return [ev(B[i])/ev(A[i]) for i in B if B[i]['game']==g and ev(B[i]) and ev(A.get(i))]
OUT['ratio_capoff_over_on']={g:pairs('1.3.0 cap on','1.3.0 cap off',g) for g in ('poe1','poe2')}
OUT['ratio_la_over_off']={g:pairs('1.3.0 cap off','1.3.1 look-ahead',g) for g in ('poe1','poe2')}
OUT['ratio_la_over_on']={g:pairs('1.3.0 cap on','1.3.1 look-ahead',g) for g in ('poe1','poe2')}
# spending mix PoE2 (and PoE1)
def grp(k):
    if k.startswith('Omen'): return 'omen'
    if k in('Orb of Alchemy','Base item','Orb of Scouring'): return 'loop'
    if 'Chaos' in k: return 'chaos'
    if 'Annulment' in k: return 'annul'
    if 'Exalted' in k or 'Regal' in k or 'Augmentation' in k or 'Transmutation' in k: return 'exalt'
    if 'Essence' in k: return 'ess'
    return 'other'
mix={}
for k in ('1.2.4','1.2.7','1.3.0 cap on','1.3.0 cap off','1.3.1 look-ahead'):
    for g in ('poe1','poe2'):
        c=Counter()
        for r in R[k].values():
            if r['game']!=g or not r.get('policy'): continue
            for x in r['policy'].get('perFinished') or []: c[grp(x['k'])]+=x['div']
        t=sum(c.values()) or 1; mix[k+'|'+g]={a:c[a]/t for a in ('loop','chaos','annul','exalt','ess','omen','other')}
OUT['mix']=mix
# --- third sample
B=[];[B.extend(L(f)) for f in sorted(glob.glob(V3+'res_b_*.json'))]
OUT['third_scatter']=[[r['game'],r['band'],r['priceDiv'],ev(r)] for r in B if ev(r) and r.get('priceDiv')]
hits=Counter()
for r in B:
    bl=[b for b in r.get('baselines',[]) if b.get('expectedDiv')]
    if not bl: continue
    b=min(bl,key=lambda b:b['expectedDiv']); h=b.get('hits') if b.get('pMethod')=='simulated' else 0
    lab='0' if not h else '1–4' if h<5 else '5–9' if h<10 else '10–29' if h<30 else '30–99' if h<100 else '100+'
    hits[(r['game'],lab)]+=1
OUT['hits']={f'{g}|{l}':v for (g,l),v in hits.items()}
AB=[];[AB.extend(L(f)) for f in sorted(glob.glob(V3+'res_ab_*.json'))]
Bw=byid(B); P=byid(L(V3+'pairs.json')['items'])
OUT['ab']=[[r['game'],P[r['id']]['ilvlA']-P[r['id']]['ilvl'],ev(r)/ev(Bw[r['id']]),r['A']['metAtStart']] for r in AB if ev(r) and ev(Bw.get(r['id']))]
# --- match rates
rv3=L(V2+'report_v3.json')
def lines(rows,g): return sum(len(r.get('mods') or [])+len(r.get('unmatched') or []) for r in rows if r['game']==g), sum(len(r.get('unmatched') or []) for r in rows if r['game']==g)
m={}
for g in ('poe1','poe2'):
    tl,um=lines(R['1.2.7'].values(),g); m['무작위 1.2.7|'+g]=1-um/tl
    tl,um=lines(R['1.3.0 cap off'].values(),g); m['무작위 1.3.0|'+g]=1-um/tl
    ex=[v for k,v in rv3['exp'].items() if k.startswith(g)]
    m['고가 1.2.7 방식|'+g]=1-sum(x['um_old'] for x in ex)/sum(x['lines'] for x in ex)
    m['고가 1.3.0|'+g]=1-sum(x['um'] for x in ex)/sum(x['lines'] for x in ex)
    tl=sum(r.get('lines',0) for r in B if r['game']==g); um=sum(len(r.get('unmatched') or []) for r in B if r['game']==g); m['새 표본 1.4.2|'+g]=1-um/tl
OUT['match']=m
# --- expensive tiers gear2: 1.3.0 off vs 1.3.1 LA vs price
SG=byid(L(V2+'samples_gear2.json')['items']); G0=byid(L(V2+'gear_v3.json')); G1=byid(L(V2+'gear_la.json'))
tiers={}
for g in ('poe1','poe2'):
    for t in ('100-1000div','1000div-1mirror','1mirror+'):
        ids=[i for i in SG if SG[i]['game']==g and SG[i]['tier']==t]
        f=lambda D:[ev(D[i]) for i in ids if ev(D.get(i))]
        pr=[G1[i]['priceDiv'] for i in ids if G1.get(i) and G1[i].get('priceDiv')]
        tiers[g+'|'+t]=dict(off=st.median(f(G0)) if f(G0) else None,la=st.median(f(G1)) if f(G1) else None,price=st.median(pr) if pr else None)
OUT['tiers']=tiers
OUT['reasons']=rv3['exp_reasons']
json.dump(OUT,open('figdata.json','w'),ensure_ascii=False,indent=1)
print(json.dumps({k:OUT[k] for k in ('versions','direct','match','tiers')},ensure_ascii=False,indent=0)[:3000])

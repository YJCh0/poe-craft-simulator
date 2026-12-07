import json,glob,statistics as st,collections,sys
import os; D=os.path.dirname(os.path.abspath(__file__))+'/'
def load(pat):
    R=[]; [R.extend(json.load(open(f))) for f in sorted(glob.glob(D+pat))]; return {r['id']:r for r in R}
new=load('results_165.json'); old=load('results_142.json')
ev=lambda r: ((r or {}).get('policy') or {}).get('expectedDiv')
def grp(k):
    if k.startswith('Omen'): return 'omen'
    if 'Lifeforce' in k: return 'harvest'
    if any(b in k for b in ('Alpha','Matron','Croaker','Maw','Mórrigan','Beastcraft','First of')): return 'beast'
    if 'Catalyst' in k: return 'catalyst'
    if any(b in k for b in ('Rib','Jawbone','Collarbone','Cranium')): return 'bone'
    if 'Fossil' in k or 'Resonator' in k: return 'fossil'
    if 'Essence' in k: return 'essence'
    if k in ('Orb of Alchemy','Base item','Orb of Scouring'): return 'loop'
    if k.startswith(('Eldritch','Veiled','Foulborn')) or "'s Exalted" in k or 'Recombination' in k or 'Awakener' in k: return 'special orbs'
    if k=='Divine Orb': return 'bench/divine'
    if 'Chaos' in k: return 'chaos'
    if 'Annulment' in k: return 'annul'
    if any(w in k for w in ('Exalted','Regal','Augmentation','Transmutation','Alteration')): return 'exalt/regal/alt'
    return 'other'
out={}
for g in ('poe1','poe2'):
    rows=[r for r in new.values() if r['game']==g]
    tl=sum(len(r.get('mods') or [])+len(r.get('unmatched') or []) for r in rows); um=sum(len(r.get('unmatched') or []) for r in rows)
    sim=[r for r in rows if r.get('policy')]
    o={'n':len(rows),'simulated':len(sim),'match':1-um/tl if tl else None,'unmatched_lines':um,'lines':tl,
       'direct':st.mean(r['policy']['directRate'] for r in sim) if sim else None,
       'any_direct':sum(1 for r in sim if r['policy']['directRate']>0),
       'ev_median':st.median([ev(r) for r in sim if ev(r)]) if sim else None,
       'ratio_ev_price_median':st.median([ev(r)/r['priceDiv'] for r in sim if ev(r) and r.get('priceDiv')]) if sim else None,
       'reasons':collections.Counter(x.split(':')[0] for r in rows for x in r.get('reasons',[])).most_common(8)}
    mix=collections.Counter()
    for r in sim:
        for x in r['policy'].get('perFinished') or []: mix[grp(x['k'])]+=x['div']
    t=sum(mix.values()) or 1; o['mix']={k:round(v/t,3) for k,v in mix.most_common()}
    pr=[(old[i],r) for i,r in new.items() if r['game']==g and ev(r) and ev(old.get(i))]
    if pr:
        rat=[ev(b)/ev(a) for a,b in pr]
        o['vs_142']={'pairs':len(pr),'median_ratio_new_over_old':st.median(rat),'new_cheaper':sum(1 for x in rat if x<0.95),'new_dearer':sum(1 for x in rat if x>1.05),
                     'direct_old':st.mean(a['policy']['directRate'] for a,b in pr),'direct_new':st.mean(b['policy']['directRate'] for a,b in pr)}
    out[g]=o
json.dump(out,open(D+'summary4.json','w'),indent=1,ensure_ascii=False); print(json.dumps(out,indent=1,ensure_ascii=False))

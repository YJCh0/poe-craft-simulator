"""Figures and blocks for the 1.3.0 re-validation section."""
import json, statistics as st
from collections import Counter
def L(p): return json.load(open(p))
S = {x['id']: x for x in L('samples.json')['items']}
A = {r['id']: r for r in L('after.json')}          # 1.2.7, cap on
V = {r['id']: r for r in L('after_v3.json')}       # 1.3.0, cap off
Cc = {r['id']: r for r in L('after_v3cap.json')}   # 1.3.0, cap on
SG = {x['id']: x for x in L('samples_gear2.json')['items']}
G = {r['id']: r for r in L('gear_v3.json')}
cmpo = L('cmp_old.json')['old']
def st_(R, g, key='okRate'):
    rs = [r for r in R if r['game'] == g]; sim = [r for r in rs if r.get('policy')]
    fin = [r for r in sim if r['policy']['okRate'] > 0]; direct = [r for r in sim if r['policy'].get('directRate', r['policy']['okRate']) > 0]
    ev = [r['policy']['expectedDiv'] for r in fin if r['policy'].get('expectedDiv')]
    rat = [r['policy']['expectedDiv'] / r['priceDiv'] for r in fin if r.get('priceDiv') and r['policy'].get('expectedDiv')]
    sp = Counter()
    for r in fin:
        for x in r['policy']['perFinished']: sp[x['k']] += x['div']
    tot = sum(sp.values()) or 1
    omen = sum(v for k, v in sp.items() if k.startswith('Omen')) / tot
    return dict(sim=len(sim), fin=len(fin), direct=len(direct), rate=st.mean(r['policy'].get('directRate', r['policy']['okRate']) for r in sim),
                ev=st.median(ev) if ev else None, rat=st.median(rat) if rat else None, cheaper=sum(x < 1 for x in rat), nrat=len(rat),
                um=sum(len(r.get('unmatched') or []) for r in rs), omen=omen, top=[(k, v / tot) for k, v in sp.most_common(3)],
                secs=sum(r.get('secs', 0) for r in rs))
def paired(X, Y, g):
    pr = [(X[i]['policy']['expectedDiv'], Y[i]['policy']['expectedDiv']) for i in Y if Y[i]['game'] == g and Y[i].get('policy') and X.get(i, {}).get('policy') and Y[i]['policy'].get('expectedDiv') and X[i]['policy'].get('expectedDiv')]
    return dict(n=len(pr), up=sum(b > a for a, b in pr), geo=st.geometric_mean([b / a for a, b in pr]) if pr else None)
D = {}
for g in ('poe1', 'poe2'):
    D[g] = dict(a127=st_(A.values(), g), v_cap=st_(Cc.values(), g), v_off=st_(V.values(), g),
                cap_effect=paired(Cc, V, g), fix_effect=paired(A, Cc, g))
# expensive
tiers = ['100-1000div', '1000div-1mirror', '1mirror+']
D['exp'] = {}
for g in ('poe1', 'poe2'):
    for t in tiers:
        rs = [r for r in G.values() if SG[r['id']]['game'] == g and SG[r['id']]['tier'] == t]; sim = [r for r in rs if r.get('policy')]
        fin = [r for r in sim if r['policy']['okRate'] > 0]; direct = [r for r in sim if r['policy']['directRate'] > 0]
        lines = sum(len([m for m in SG[r['id']]['mods'] if m[4] != 'crafted (bench)']) for r in rs)
        D['exp'][g + '|' + t] = dict(n=len(rs), sim=len(sim), direct=len(direct), fin=len(fin),
            ev=st.median([r['policy']['expectedDiv'] for r in fin if r['policy'].get('expectedDiv')]) if fin else None,
            price=st.median([r['priceDiv'] for r in rs if r.get('priceDiv')]),
            cheaper=sum(1 for r in fin if r.get('priceDiv') and r['policy']['expectedDiv'] < r['priceDiv']),
            um=sum(len(r.get('unmatched') or []) for r in rs), lines=lines, um_old=cmpo[g + '|' + t]['um'], err_old=cmpo[g + '|' + t]['err'])
rc = Counter()
for r in G.values():
    for x in r.get('reasons') or []: rc[x.split(':')[0].split(';')[0][:60]] += 1
D['exp_reasons'] = dict(rc)
D['exp_frac'] = sum(1 for r in G.values() if r.get('fracturedStart'))
D['exp_q'] = sum(1 for r in G.values() if r.get('quality'))
D['exp_um'] = sum(len(r.get('unmatched') or []) for r in G.values()); D['exp_lines'] = sum(v['lines'] for v in D['exp'].values()); D['exp_um_old'] = sum(v['um_old'] for v in D['exp'].values())
json.dump(D, open('report_v3.json', 'w'), ensure_ascii=False, indent=1)
print(json.dumps(D, ensure_ascii=False, indent=1)[:4000])

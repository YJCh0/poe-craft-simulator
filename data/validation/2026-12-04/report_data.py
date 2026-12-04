"""Collect every figure the report quotes, from the result files."""
import json, statistics as st
from collections import Counter

def load(p): return json.load(open(p))
S = {str(x['idx']): x for x in load('samples.json')['items']}
A = {r['id']: r for r in load('after.json')}
B = {r['id']: r for r in load('before.json')}
SG = {str(x['idx']): x for x in load('samples_gear.json')['items']}
G = {r['id']: r for r in load('gear.json')}
H = load('samples_high.json')['items']
SPECIAL = {'essence-only', 'delve (fossil-only)', 'veiled (unveiled at Jun)', 'influence', 'elevated influence (Maven)', 'desecrated (abyss)', 'breach/eldritch special', 'special (S0/P0 source)'}

def stats(R, game):
    rs = [r for r in R if r['game'] == game]; sim = [r for r in rs if r.get('policy')]; ok = [r for r in sim if r['policy']['okRate'] > 0]
    ev = [r['policy']['expectedDiv'] for r in ok]
    rat = [r['policy']['expectedDiv'] / r['priceDiv'] for r in ok if r.get('priceDiv')]
    test = [r['policy']['example']['costDiv'] / r['priceDiv'] for r in ok if r.get('priceDiv') and r['policy']['example'] and r['policy']['example']['ok']]
    base = [(min(b['expectedDiv'] for b in r['baselines'] if b['expectedDiv']), r['policy']['expectedDiv']) for r in ok if any(b['expectedDiv'] for b in r['baselines'])]
    sp = Counter()
    for r in ok:
        for x in r['policy']['perFinished']: sp[x['k']] += x['div']
    tot = sum(sp.values()) or 1
    return dict(n=len(rs), sim=len(sim), ok=len(ok), rate=st.mean(r['policy']['okRate'] for r in sim) if sim else 0,
                ev=st.median(ev) if ev else None, price=st.median([r['priceDiv'] for r in rs if r.get('priceDiv')]),
                rat=st.median(rat) if rat else None, cheaper=sum(x < 1 for x in rat), nrat=len(rat), test=st.median(test) if test else None,
                vs_base_geo=st.geometric_mean([p / b for b, p in base]) if base else None, vs_base_win=sum(p < b for b, p in base), vs_base_n=len(base),
                spend=[(k, v / tot) for k, v in sp.most_common(4)])

def paired(game):
    pr = [(B[i]['policy']['expectedDiv'], A[i]['policy']['expectedDiv']) for i in A if A[i]['game'] == game and A[i].get('policy') and B[i].get('policy') and A[i]['policy']['expectedDiv'] and B[i]['policy']['expectedDiv']]
    return dict(n=len(pr), lower=sum(b < a for a, b in pr), geo=st.geometric_mean([b / a for a, b in pr]) if pr else None)

def modmatch(Sx, Rx, ids):
    tot = un = same = diff = 0
    for i in ids:
        s, r = Sx[i], Rx[i]
        lines = [m for m in s['mods'] if m[4] != 'crafted (bench)']; tot += len(lines); un += len(r.get('unmatched') or [])
        for m in r.get('mods') or []:
            t = m.get('tradeTier') or ''
            if t[:1] in 'PS' and t[1:].isdigit() and m['ourTier']:
                if int(t[1:]) == m['ourTier']: same += 1
                else: diff += 1
    return dict(lines=tot, unmatched=un, same=same, diff=diff)

D = {}
for g in ('poe1', 'poe2'):
    D[g] = dict(after=stats(A.values(), g), before=stats([B[i] for i in A], g), paired=paired(g),
                mods=modmatch(S, A, [i for i in A if A[i]['game'] == g]))
# failure causes, random set
fc = Counter()
for r in A.values():
    p = r.get('policy')
    if not p: fc['not_sim_' + S[r['id']]['rarity']] += 1
    elif p['okRate'] == 0: fc['rare' if any('Very rare' in x for x in r['reasons']) else 'stuck'] += 1
D['random_fail'] = dict(fc)
# expensive
tiers = ['100-1000div', '1000div-1mirror', '1mirror+']
D['exp'] = {}
for g in ('poe1', 'poe2'):
    for t in tiers:
        rs = [G[i] for i in G if SG[i]['game'] == g and SG[i]['tier'] == t]
        sim = [r for r in rs if r.get('policy')]; ok = [r for r in sim if r['policy']['okRate'] > 0]
        mm = modmatch(SG, G, [r['id'] for r in rs])
        D['exp'][g + '|' + t] = dict(n=len(rs), sim=len(sim), ok=len(ok), rate=st.mean(r['policy']['okRate'] for r in sim) if sim else 0,
            ev=st.median([r['policy']['expectedDiv'] for r in ok]) if ok else None, price=st.median([r['priceDiv'] for r in rs if r.get('priceDiv')]),
            cheaper=sum(1 for r in ok if r.get('priceDiv') and r['policy']['expectedDiv'] < r['priceDiv']), unmatched=mm['unmatched'], lines=mm['lines'])
cat = Counter(); clean = 0
for i, r in G.items():
    s = SG[i]; f = []
    if r.get('err'): f.append('base')
    if s['mirrored']: f.append('mirrored')
    if s['fracturedItem']: f.append('fractured')
    if s['corrupted']: f.append('corrupted')
    if any(m[4] in SPECIAL for m in s['mods']): f.append('special')
    if [u for u in (r.get('unmatched') or []) if not any(m[0] == u and m[4] in SPECIAL for m in s['mods'])]: f.append('range')
    for x in f: cat[x] += 1
    if not f: clean += 1
D['exp_fail'] = dict(cat); D['exp_clean'] = clean
D['raw'] = dict(Counter((i['game'], i['rarity']) for i in H).items().__iter__().__class__ and {f"{k[0]}|{k[1]}": v for k, v in Counter((i['game'], i['rarity']) for i in H).items()})
D['raw_normal'] = dict(Counter(i['base'] for i in H if i['rarity'] == 'Normal'))
json.dump(D, open('report_data.json', 'w'), ensure_ascii=False, indent=1, default=str)
print(json.dumps(D, ensure_ascii=False, indent=1, default=str)[:3000])

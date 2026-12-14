# Round-6 summary (PoE2 1.0, 52 listings). Reads results_171_same_tier.json and results_171_any_tier.json next to this file.
import json, math, statistics as st, collections, os, sys
D = os.path.dirname(os.path.abspath(__file__))
def load(f):
    p = os.path.join(D, f); return {r['id']: r for r in json.load(open(p))} if os.path.exists(p) else {}
ev = lambda r: ((r or {}).get('policy') or {}).get('expectedDiv')
best = lambda r: min([(b['expectedDiv'], b['name']) for b in (r or {}).get('baselines', []) if b.get('expectedDiv')] or [(None, None)])
cmp3 = lambda v: (sum(x < 0.95 for x in v), sum(0.95 <= x <= 1.05 for x in v), sum(x > 1.05 for x in v))
grp = lambda i: ['weapon', 'armour', 'accessory', 'jewel'][int(i.split('-')[1]) % 4]
for name, f in (('same tier', 'results_171_same_tier.json'), ('any tier', 'results_171_any_tier.json')):
    R = load(f); x = [r for r in R.values() if ev(r) and r.get('priceDiv')]
    if not x: continue
    rat = [ev(r) / r['priceDiv'] for r in x]; ab = [ev(r) / best(r)[0] for r in x if best(r)[0]]
    bm = collections.Counter(best(r)[1] for r in x)
    print(f"{name}: n={len(x)} median cost {st.median(ev(r) for r in x):.2f} div, median price {st.median(r['priceDiv'] for r in x):.3f} div, "
          f"crafting cheaper than the price {sum(v < 1 for v in rat)}/{len(rat)}, AI vs best repeat cheaper/tied/dearer {cmp3(ab)}, best repeat method {dict(bm)}")
    # the app charges 1 exalted per fresh base (hand estimate); normal bases mostly drop for free, so also show currency only
    nb = lambda r: ev(r) - sum(p['div'] for p in r['policy'].get('perFinished', []) if p['k'] == 'Base item')
    print(f"   without the base charge: median cost {st.median(nb(r) for r in x):.2f} div, cheaper than the price {sum(nb(r) < r['priceDiv'] for r in x)}/{len(x)}")
    for g in ['weapon', 'armour', 'accessory', 'jewel']:
        y = [r for r in x if grp(r['id']) == g]
        print(f"   {g:9s} n={len(y)} median cost {st.median(ev(r) for r in y):.2f} div (no base charge {st.median(nb(r) for r in y):.2f}), median price {st.median(r['priceDiv'] for r in y):.3f}, cheaper than price {sum(ev(r) < r['priceDiv'] for r in y)}/{len(y)}")
    skipped = [r for r in R.values() if not ev(r)]
    if skipped: print('   no estimate:', [(r['id'], r.get('reasons')) for r in skipped])

import json,re
CUR={'chaos':'chaos','divine':'divine','exalted':'exalted','alch':'alch','fusing':'fusing','vaal':'vaal','mirror':'mirror'}
def origin(name,tier):
    if tier.startswith('R') or name in('of Craft','Upgraded'): return 'crafted (bench)'
    if name in('of the Essence','Essences'): return 'essence-only'
    if name in('Subterranean','of the Underground'): return 'delve (fossil-only)'
    if name in('Chosen','of the Order'): return 'veiled (unveiled at Jun)'
    if name in("The Elder's",'of the Elder',"Hunter's",'of the Hunt',"The Shaper's",'of Shaping',"Warlord's",'of the Conquest',"Crusader's",'of the Crusade',"Redeemer's",'of Redemption'): return 'influence'
    if name in('of Amanamu','of Kurgal','of Ulaman',"Amanamu's","Kurgal's","Ulaman's"): return 'desecrated (abyss)'
    if tier in('S0','P0'): return 'special (S0/P0 source)'
    return ''
items=[]
for ln in open('samples.txt',encoding='utf8'):
    f=ln.rstrip('\n').split(' ¦ ')
    i,g,cat,name,base,ilvl,rar,cor,syn,unr,inf,price,mods=f[:13]
    ms=[]
    if mods!='-':
        for m in mods.split(' ¶ '):
            t,n,tr,lv=m.split('~')
            for k,sub in enumerate(t.split(' // ')):
                ms.append([sub,n,tr,int(lv) if lv else None,origin(n,tr)])
    pr=None
    if price!='-':
        a,c=price.split(' ',1); pr={'a':float(a),'c':c}
    items.append(dict(idx=int(i),id=str(i),game=g,cat=cat,name=None if name=='-' else name,base=base,ilvl=int(ilvl),rarity=rar,corrupted=cor=='1',synth=syn=='1',unrevealed=unr=='1',influences=[] if inf=='-' else inf.split(','),price=pr,mods=ms,fractured=[],crafted=[],desecrated=[]))
json.dump({'taken':'2026-12-03 22:10–22:20 UTC','how':'random category, random ilvl band, random pick among 100 newest listings','items':items},open('samples.json','w'),ensure_ascii=False)
from collections import Counter
print(len(items),Counter(x['game'] for x in items),Counter(x['rarity'] for x in items))
print(Counter(m[4] for x in items for m in x['mods'] if m[4]))
print(sorted(Counter(x['price']['c'] for x in items if x['price']).items()))

import json,sys
from collections import Counter
def origin(name,tier):
    if tier.startswith('R') or name in('of Craft','Upgraded'): return 'crafted (bench)'
    if name in('of the Essence','Essences',"Essence's"): return 'essence-only'
    if name in('Subterranean','of the Underground'): return 'delve (fossil-only)'
    if name in('Chosen','of the Order'): return 'veiled (unveiled at Jun)'
    if 'Elevated' in name: return 'elevated influence (Maven)'
    if name in("The Elder's",'of the Elder',"Hunter's",'of the Hunt',"The Shaper's",'of Shaping',"Warlord's",'of the Conquest',"Crusader's",'of the Crusade',"Redeemer's",'of Redemption'): return 'influence'
    if name in('of Amanamu','of Kurgal','of Ulaman',"Amanamu's","Kurgal's","Ulaman's"): return 'desecrated (abyss)'
    if name in("Chayula's","Xoph's","Esh's","Tul's","Uul-Netol's",'of Esh','of Xoph','of Tul','of Chayula','of Uul-Netol'): return 'breach/eldritch special'
    if tier in('S0','P0'): return 'special (S0/P0 source)'
    return ''
def parse(path,out):
    d=json.load(open(path)); d=d.get('content',d)
    rows=d['sheets'][0]['data'][0]['rowData']
    def val(c):
        u=c.get('userEnteredValue') or {}
        if 'stringValue' in u: return u['stringValue']
        if 'numberValue' in u: v=u['numberValue']; return str(int(v)) if v==int(v) else str(v)
        return c.get('formattedValue','')
    tab=[[val(c) for c in r.get('values',[])] for r in rows]; hdr=tab[0]; items=[]
    for r in tab[1:]:
        r=r+['']*(18-len(r)); x=dict(zip(hdr,r)); ms=[]
        for key,src in (('mods',None),('fracturedMods','F'),('craftedMods','C'),('desecratedMods','D')):
            if x[key] in ('','-'): continue
            for m in x[key].split(' ¶ '):
                t,n,tr,lv=(m.split('~')+['','','',''])[:4]
                for sub in t.split(' // '):
                    o={'F':'fractured','C':'crafted (bench)','D':'desecrated (abyss)'}.get(src) or origin(n,tr)
                    ms.append([sub,n,tr,int(lv) if lv.strip().isdigit() else None,o])
        pr=None
        if x['price'] not in ('','-'): a,c=x['price'].split(' ',1); pr={'a':float(a),'c':c}
        rar={'0':'Normal','1':'Magic','2':'Rare','3':'Unique','4':'Gem','5':'Currency'}.get(x['rarity'],x['rarity'])
        items.append(dict(idx=int(x['idx']),id=x['idx'],game=x['game'],tier=x['tier'],cat=x['cat'],name=None if x['name'] in('-','') else x['name'],base=x['base'],ilvl=int(x['ilvl'] or 0),rarity=rar,corrupted=x['corrupted']=='1',synth=x['synth']=='1',fracturedItem=x['fractured']=='1',mirrored=x['mirrored']=='1',influences=[] if x['influences'] in ('','-') else x['influences'].split(','),price=pr,mods=ms,fractured=[],crafted=[],desecrated=[]))
    json.dump({'items':items},open(out,'w'),ensure_ascii=False); return items
if __name__=='__main__':
    it=parse(sys.argv[1],sys.argv[2])
    print(len(it),it[0]['idx'],it[-1]['idx'],Counter((i['game'],i['tier']) for i in it))
    print(Counter(i['rarity'] for i in it),Counter(m[4] for i in it for m in i['mods'] if m[4]))
    print('corrupted',sum(i['corrupted'] for i in it),'fracturedItem',sum(i['fracturedItem'] for i in it),'synth',sum(i['synth'] for i in it),'mirrored',sum(i['mirrored'] for i in it),'influenced',sum(bool(i['influences']) for i in it))
    print(Counter(i['price']['c'] for i in it if i['price']))

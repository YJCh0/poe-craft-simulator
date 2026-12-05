"""Trade fetch JSON -> the game's Ctrl+Alt+C item text (what a player pastes into the app)."""
import json,re,sys
clean=lambda t: re.sub(r'\[(?:[^|\]]*\|)?([^\]]*)\]', r'\1', t)
INF={'shaper':'Shaper Item','elder':'Elder Item','crusader':'Crusader Item','redeemer':'Redeemer Item','hunter':'Hunter Item','warlord':'Warlord Item'}
def text(it, adv=True):
    rar={0:'Normal',1:'Magic',2:'Rare',3:'Unique'}.get(it['frameType'], it.get('rarity') or 'Rare')
    L=['Item Class: Unknown','Rarity: '+rar]
    if it.get('name'): L.append(it['name'])
    L.append(it['typeLine'] if rar=='Magic' else it['baseType']); L.append('--------')
    q=[p for p in it['properties'] if p[0].startswith('Quality')]
    for p in q: L.append(f"{clean(p[0])}: {p[1][0] if p[1] else ''} (augmented)")
    if q: L.append('--------')
    L+=['Item Level: %d'%it['ilvl'],'--------']
    imp=[clean(x)+' (implicit)' for x in it['implicitMods'] for x in x.split('\n')]
    if imp: L+=imp+['--------']
    ext=it.get('extended') or {}; H=(ext.get('hashes') or {}); M=(ext.get('mods') or {})
    def block(kind, lines, tag):
        out=[]
        for i,l in enumerate(lines):
            hdr=None
            try:
                idx=H[kind][i][1]; m=M[kind if kind in M else 'explicit'][idx[0]] if idx else None
                if m:
                    tr=m.get('tier') or ''; side='Prefix' if tr.startswith('P') else 'Suffix' if tr.startswith('S') else None
                    num=re.sub(r'\D','',tr)
                    if side: hdr='{ '+('Master Crafted ' if kind=='crafted' else 'Fractured ' if kind=='fractured' else '')+side+' Modifier "'+(m.get('name') or '')+'"'+(f' (Tier: {num})' if num and num!='0' else '')+' }'
            except Exception: pass
            for sub in l.split('\n'):
                if adv and hdr: out.append(hdr); hdr=None
                out.append(clean(sub)+tag)
        return out
    body=block('fractured',it['fracturedMods'],' (fractured)')+block('explicit',it['explicitMods'],'')+block('desecrated',it.get('desecratedMods',[]),' (desecrated)')+block('crafted',it['craftedMods'],' (crafted)')
    if body: L+=body
    tail=[INF[k] for k in it['influences'] if k in INF]+(['Corrupted'] if it['corrupted'] else [])+(['Mirrored'] if it.get('mirrored') else [])
    if tail: L+=['--------']+tail
    return '\n'.join(L)
if __name__=='__main__':
    raw=json.load(open(sys.argv[1])); prev=set(json.load(open('prev_fp.json'))); out=[]; dup=0
    for x in raw:
        it=x['item']
        mods=[clean(l) for k in ('explicitMods','fracturedMods','craftedMods','desecratedMods') for m in it.get(k,[]) for l in m.split('\n')]
        fp=x['game']+'|'+it['baseType']+'|'+'|'.join(sorted(mods))
        if fp in prev: dup+=1; continue
        prev.add(fp)
        out.append(dict(id=str(x['idx']),game=x['game'],cat=x['cat'],band=x['band'],listingId=x['listingId'],base=it['baseType'],ilvl=it['ilvl'],rarity={0:'Normal',1:'Magic',2:'Rare',3:'Unique'}.get(it['frameType']),corrupted=it['corrupted'],mirrored=it.get('mirrored',False),price=x['price'],nmods=len(mods),text=text(it),textPlain=text(it,False)))
    json.dump({'items':out},open(sys.argv[2],'w'),ensure_ascii=False,indent=0); print(len(raw),'->',len(out),'dup',dup)

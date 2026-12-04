import json,sys
raw=json.load(open(sys.argv[1])); raw=json.loads(raw[0]['text']) if isinstance(raw,list) else raw
vals=raw['values']; hdr=vals[0]; prev=set(json.load(open('prev_fp.json'))); out=[]; dup=0; seen=set()
old=json.load(open(sys.argv[2]))['items'] if len(sys.argv)>3 else []
for r in vals[1:]:
    r=r+['']*(len(hdr)-len(r)); x=dict(zip(hdr,r))
    if x['fp'] in prev or x['fp'] in seen: dup+=1; continue
    seen.add(x['fp'])
    out.append(dict(id=x['idx'],game=x['game'],cat=x['cat'],band=int(x['band']),listingId=x['listingId'],price={'a':float(x['price_a']),'c':x['price_c']} if x['price_a'] else None,base=x['base'],ilvl=int(x['ilvl']),rarity=x['rarity'],corrupted=x['corrupted']=='1',mirrored=x['mirrored']=='1',text=x['text'].replace(' ¦ ','\n')))
json.dump({'taken':'2026-12-04 17:05-18:30 KST','how':'price-stratified (5 bands), random category and rarity, random position in price-sorted results; dedup against all 372 earlier samples','items':out},open(sys.argv[-1],'w'),ensure_ascii=False)
print(len(vals)-1,'->',len(out),'dup',dup)

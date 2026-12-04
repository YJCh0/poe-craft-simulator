import json, re
S = {str(x['idx']): x for x in json.load(open('samples.json'))['items']}
SG = {str(x['idx']): x for x in json.load(open('samples_gear.json'))['items']}
A = {r['id']: r for r in json.load(open('after.json'))}
G = {r['id']: r for r in json.load(open('gear.json'))}
KO = {'Rare': '레어', 'Magic': '마법', 'Normal': '일반'}
def strip(t): return re.sub(r'\[([^|\]]*\|)?([^\]]*)\]', r'\2', t)
def rle(tr, n=12):
    out = []; prev = None; c = 0
    for t in tr + [None]:
        t = '새 베이스 + 연금술' if t == 'New base + Orb of Alchemy' else t
        if t == prev: c += 1; continue
        if prev is not None: out.append(prev + (f' ×{c}' if c > 1 else ''))
        prev, c = t, 1
    return ' → '.join(out[:n]) + (' → …' if len(out) > n else '')
TR = json.load(open('tr_reasons.json'))
def ko(x):
    for pat, rep in TR:
        if re.match(pat, x): return None if rep is None else re.sub(pat, rep, x)
    return x
def ex(i, src='r'):
    s, r = (S[i], A[i]) if src == 'r' else (SG[i], G[i])
    p = r.get('policy'); pr = s['price']
    lines = [f'매물: {s["base"]} (아이템 레벨 {s["ilvl"]}, {KO.get(s["rarity"], s["rarity"])}), 가격 {pr["a"]:g} {pr["c"]} = {r["priceDiv"]:,.3f} 디바인',
             '목표: ' + ' | '.join(strip(t).replace(' or better)', ' 이상)') for t in r['targets'])]
    if p and p['okRate'] > 0:
        e = p['example']
        lines.append(f'결과: 20번 중 {round(p["okRate"]*20)}번 완성, 기댓값 {p["expectedDiv"]:.2f} 디바인 (중앙값 {p["medianDiv"]:.2f}), ' + (f'가격의 {p["expectedDiv"]/r["priceDiv"]:.1f}배' if p['expectedDiv']/r['priceDiv'] >= 0.1 else f'가격의 {p["expectedDiv"]/r["priceDiv"]*100:.2f}%'))
        lines.append('완성 1개당 쓴 화폐: ' + ', '.join(f"{'베이스 아이템' if x['k']=='Base item' else x['k']} {x['q']:.1f}개" for x in p['perFinished'][:5]))
        lines.append(f'테스트 1회 순서 ({e["steps"]}단계, {e["costDiv"]:.2f} 디바인): ' + rle(e['trace']))
    elif p:
        lines.append('결과: 20번 모두 90단계 안에 완성하지 못함')
        lines.append('테스트 1회 순서 (실패): ' + rle(p['example']['trace']))
    bs = [b for b in r.get('baselines') or []]
    if bs:
        BK = {'Alchemy + Scour loop': '정제+연금술 반복', 'Chaos Orb spam': '카오스 오브 반복', 'Fresh base + Alchemy loop': '새 베이스+연금술 반복', 'Transmute + Alteration spam (+Augment)': '변환+변화 반복', 'Fresh base + Transmute + Augment': '새 베이스+변환+확장'}
        lines.append('기본 방식: ' + ', '.join(f"{BK.get(b['name'], b['name'])} " + (f"{b['expectedDiv']:.1f} 디바인" if b['expectedDiv'] else f"2만 번 중 성공 없음 (최소 {b['lowerBoundDiv']:.0f} 디바인)") for b in bs))
    why = [y for y in (ko(x) for x in r.get('reasons') or []) if y]
    if why: lines.append('원인 · 주의: ' + ' · '.join(strip(w) for w in why))
    return lines
EX = [dict(title='PoE1 성공: Gemini Claw (7 디바인 매물)', lines=ex('7')),
      dict(title='PoE1 실패: Dragonbone Rapier (1 디바인 매물)', lines=ex('13')),
      dict(title='PoE2 성공: Double Belt (10 디바인 매물)', lines=ex('99')),
      dict(title='PoE2 실패: Ashbark Talisman (1 디바인 매물)', lines=ex('62')),
      dict(title='고가 매물: Goliath Greaves (PoE1, 3,773 디바인)', lines=ex('331', 'g'))]
json.dump(EX, open('report_examples.json', 'w'), ensure_ascii=False, indent=1)
for e in EX: print(e['title']); [print('  ', l[:230]) for l in e['lines']]

"""Sheet tables for the 1.3.0 re-validation."""
import json, re, os
def strip(t): return re.sub(r'\[([^|\]]*\|)?([^\]]*)\]', r'\2', t or '')
KO_RAR = {'Rare': '레어', 'Magic': '마법', 'Normal': '일반'}
TK = {'100-1000div': '100~1,000 디바인', '1000div-1mirror': '1,000 디바인~1 미러', '1mirror+': '1 미러 이상'}
BK = {'Alchemy + Scour loop': '정제+연금술 반복', 'Chaos Orb spam': '카오스 오브 반복', 'Fresh base + Alchemy loop': '새 베이스+연금술 반복', 'Transmute + Alteration spam': '변환+변화 반복',
      'Fresh base + Transmute + Augment': '새 베이스+변환+확장', 'Chaos Orb spam (fractured base)': '카오스 오브 반복 (분열 베이스)'}
TR = [(r'^Corrupted listing$', '타락한 매물'), (r'^Mirrored copy$', '거울 복제품'), (r'^Fractured start: (.*)$', r'분열 모드에서 시작: \1'),
      (r'^Elevated \(Maven\) mods.*$', '고양된 영향력(메이븐) 모드: 굴릴 수 없어 목표에서 제외'), (r'^Bench-crafted line.*$', '제작대 모드 (마지막에 붙임, 비용 미포함)'),
      (r'^Lines the simulator could not match: (.*)$', r'맞추지 못한 줄: \1'), (r'^Normal base: nothing to craft$', '흰색 베이스: 굴릴 모드 없음'), (r'^No rollable target mods$', '굴릴 수 있는 목표 모드 없음'),
      (r'^AI did not finish within (\d+) steps in any of (\d+) runs; finished with the cheapest repeat method \((.*), p ≈ ([^,)]+)(, estimated from per-mod chances)?\)$', r'AI가 \2번 모두 \1단계 안에 끝내지 못해 가장 싼 반복 방식(\3, 확률 ≈ \4)으로 마무리'),
      (r'^No method finished.*$', '완성 못 함: AI가 단계를 다 썼고, 반복 방식으로는 정수·베일·화석·뼈로만 붙는 목표를 만들 수 없음')]
def ko(x):
    for p, r in TR:
        if re.match(p, x): return re.sub(p, r, x)
    return x
def rle(tr, maxlen=230):
    out = []; prev = None; c = 0
    for t in (tr or []) + [None]:
        t = '새 베이스 + 연금술' if t == 'New base + Orb of Alchemy' else t
        if t == prev: c += 1; continue
        if prev is not None: out.append(prev + (f' ×{c}' if c > 1 else ''))
        prev, c = t, 1
    s = ' → '.join(out); return s if len(s) <= maxlen else s[:maxlen].rsplit(' → ', 1)[0] + ' → …'
def table(samples, results, tier=False):
    S = {x['id']: x for x in json.load(open(samples))['items']}; R = sorted(json.load(open(results)), key=lambda r: int(r['id']))
    hdr = ['번호', '게임'] + (['가격 구간'] if tier else []) + ['베이스', '아이템 레벨', '희귀도', '품질', '영향력', '가격', '가격 화폐', '가격 (디바인)', '모드 일치', '목표 모드 (같은 티어 이상)',
           'AI 직접 완성률', '반복 방식으로 마무리', '기댓값 (디바인)', '테스트 1회 실제 비용 (디바인)', '테스트 완성 아이템', '사용 화폐 (완성 1개당 평균)', '제작 순서 (테스트 1회)', '기본 방식 최저 기댓값 (디바인)', '기댓값 ÷ 가격', '원인 · 주의']
    rows = [hdr]
    for k, r in enumerate(R):
        s = S[r['id']]; p = r.get('policy'); pr = s.get('price'); n = len(rows) + 1
        lines = [m for m in s['mods'] if m[4] != 'crafted (bench)']
        bl = [b for b in r.get('baselines') or [] if b.get('expectedDiv')]; best = min(bl, key=lambda b: b['expectedDiv']) if bl else None
        ex = p['example'] if p else None
        cP = 'J' if tier else 'I'; cA = 'K' if tier else 'J'; cE = 'P' if tier else 'O'
        row = [int(r['id']), s['game'].upper()] + ([TK.get(s['tier'], s['tier'])] if tier else []) + [s['base'], s['ilvl'], KO_RAR.get(s['rarity'], s['rarity']),
               (r.get('quality') or {}).get('label', '') + (f" {r['quality']['val']}%" if r.get('quality') else ''), ','.join(s.get('influences') or []),
               pr['a'] if pr else '', pr['c'] if pr else '',
               f'=IF({chr(ord(cP)-1)}{n}="","",{chr(ord(cP)-1)}{n}*SUMIFS(시세!$D:$D,시세!$A:$A,B{n},시세!$B:$B,{cP}{n})/SUMIFS(시세!$D:$D,시세!$A:$A,B{n},시세!$B:$B,"divine"))',
               f"{len(lines) - len(r.get('unmatched') or [])}/{len(lines)}" if not r.get('err') else '베이스 없음',
               ' | '.join(strip(t).replace(' or better)', ' 이상)') for t in r.get('targets') or []),
               p['directRate'] if p else '', p['viaLoop'] if p else '',
               round(p['expectedDiv'], 3) if p and p['expectedDiv'] is not None else '',
               round(ex['costDiv'], 3) if ex and ex.get('ok') else '',
               ' / '.join(strip(x) for x in (ex['final'] if ex and ex.get('ok') else []))[:260],
               ', '.join(f"{'베이스 아이템' if x['k']=='Base item' else x['k']} {x['q']:.1f}개" for x in (p['perFinished'][:5] if p else [])),
               rle(ex['trace']) if ex else '',
               f"{BK.get(best['name'], best['name'])}: {best['expectedDiv']:.2f}" + (' (모드별 확률로 추정)' if best.get('pMethod') == 'product' else '') if best else ('목표를 만들 수 없음' if r.get('baselines') else ''),
               f'=IF(OR({cE}{n}="",{cA}{n}="",{cA}{n}=0),"",{cE}{n}/{cA}{n})',
               ' · '.join(strip(ko(x)) for x in r.get('reasons') or [])[:300]]
        rows.append(row)
    return rows
def cmp_table():
    S = {x['id']: x for x in json.load(open('samples.json'))['items']}
    B = {r['id']: r for r in json.load(open('before.json'))}; A = {r['id']: r for r in json.load(open('after.json'))}
    V = {r['id']: r for r in json.load(open('after_v3.json'))}; Cc = {r['id']: r for r in json.load(open('after_v3cap.json'))} if os.path.exists('after_v3cap.json') else {}
    ev = lambda x: round(x['policy']['expectedDiv'], 3) if x and x.get('policy') and x['policy'].get('expectedDiv') is not None else ''
    ok = lambda x: (x['policy'].get('directRate', x['policy']['okRate'])) if x and x.get('policy') else ''
    rows = [['번호', '게임', '베이스', '1.2.4 기댓값', '1.2.7 기댓값 (상한 켬)', '1.3.0 기댓값 (상한 켬)', '1.3.0 기댓값 (상한 끔)', '1.2.7 AI 완성률', '1.3.0 AI 완성률 (상한 켬)', '1.3.0 AI 완성률 (상한 끔)', '상한 끔 ÷ 켬 (1.3.0)']]
    for i in sorted(V, key=int):
        if not V[i].get('policy'): continue
        n = len(rows) + 1
        rows.append([int(i), S[i]['game'].upper(), S[i]['base'], ev(B.get(i)), ev(A.get(i)), ev(Cc.get(i)), ev(V[i]), ok(A.get(i)), ok(Cc.get(i)), ok(V[i]), f'=IF(OR(F{n}="",G{n}="",F{n}=0),"",G{n}/F{n})'])
    return rows
if __name__ == '__main__':
    json.dump(table('samples.json', 'after_v3.json'), open('v3_items.json', 'w'), ensure_ascii=False)
    json.dump(table('samples_gear2.json', 'gear_v3.json', tier=True), open('v3_gear.json', 'w'), ensure_ascii=False)
    json.dump(cmp_table(), open('v3_cmp.json', 'w'), ensure_ascii=False)
    for f in ('v3_items.json', 'v3_gear.json', 'v3_cmp.json'): t = json.load(open(f)); print(f, len(t), t[1][:8])

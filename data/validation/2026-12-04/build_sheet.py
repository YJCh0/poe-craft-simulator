"""Build the sheet tables from samples.json + before.json + after.json (the shipped algorithm)."""
import json, re, sys
from collections import Counter
import os
AFTER = sys.argv[1] if len(sys.argv) > 1 else 'after.json'
SAMPLES = os.environ.get('SAMPLES', 'samples.json'); PREFIX = os.environ.get('PREFIX', 'tab_')
S = {str(x['idx']): x for x in json.load(open(SAMPLES))['items']}
B = {r['id']: r for r in json.load(open(os.environ.get('BEFORE', 'before.json')))}
A = {r['id']: r for r in json.load(open(AFTER))}
ids = sorted(A, key=int)
KO_RAR = {'Rare': '레어', 'Magic': '마법', 'Normal': '일반'}

def strip(t):
    return re.sub(r'\[([^|\]]*\|)?([^\]]*)\]', r'\2', t)

def rle(trace, maxlen=230):
    out = []; prev = None; n = 0
    for t in trace + [None]:
        if t == prev: n += 1; continue
        if prev is not None: out.append(prev + (f' ×{n}' if n > 1 else ''))
        prev, n = t, 1
    s = ' → '.join(out)
    return s if len(s) <= maxlen else s[:maxlen].rsplit(' → ', 1)[0] + ' → …'

TR = [
 (r'^Influenced item.*$', None),
 (r'^Fractured item.*$', '분열 아이템: 분열의 오브로 고정된 모드가 있음 (어느 모드인지는 거래소 데이터에 없음). 실제로는 분열 베이스 위에서 만든 아이템'),
 (r'^Mirrored copy.*$', '거울 복제품: 칼란드라의 거울로 복사한 아이템이라 제작하지 않음'),
 (r'^Listing has an elevated influence mod.*$', '고양된 영향력 모드가 있음: 영향력 베이스와 각성자/메이븐 제작이 필요 (목표에서 제외)'),
 (r'^Listing has a special Breach/Eldritch mod.*$', '균열/엘드리치 특수 모드가 있음 (목표에서 제외)'),
 (r'^Corrupted listing.*$', '타락한 매물: 타락으로 생긴 변화는 베이스에서 만드는 과정에 넣지 않음'),
 (r'^Listing has a bench-crafted line.*$', '제작대 모드가 있음: 마지막에 제작대로 붙이는 모드라 굴리지 않음 (비용 미포함)'),
 (r'^Listing has an essence-only mod.*$', '정수 전용 모드가 있음: 정수로만 붙음 (목표에서 제외)'),
 (r'^Listing has a Delve mod.*$', '탐광 전용 모드가 있음: 화석으로만 붙음 (목표에서 제외)'),
 (r'^Listing has an unveiled Betrayal mod.*$', '베일 모드가 있음: 베일드 카오스 오브와 해제가 필요 (목표에서 제외)'),
 (r'^Listing has an influence mod.*$', '영향력 모드가 있음: 영향력 베이스가 필요 (목표에서 제외)'),
 (r'^Listing has a desecrated.*$', '훼손(심연) 모드가 있음: 뼈와 공개가 필요 (목표에서 제외)'),
 (r'^Listing has a special-source mod.*$', '특수 출처 모드(S0/P0)가 있음 (목표에서 제외)'),
 (r'^Lines the simulator could not match to a mod: (.*)$', r'시뮬레이터 모드와 맞추지 못한 줄: \1'),
 (r'^Prefix/suffix count above the cap.*$', '접두/접미 개수가 칸 수를 넘음'),
 (r'^AI policy did not finish within (\d+) steps in any of (\d+) runs$', r'AI 도우미가 \2회 모두 \1단계 안에 완성하지 못함'),
 (r'^Very rare target: chance per Alchemy roll ≈ ([^ ]+) \(product of the three tier chances: (.*)\)$', r'드문 목표: 연금술 1회에 목표가 모두 붙을 확률 ≈ \1 (모드별 \2)'),
 (r'^Normal \(white\) base.*$', '일반(흰색) 베이스: 굴릴 모드가 없음. 가격은 베이스 종류와 아이템 레벨 값'),
 (r'^No craftable explicit mods matched$', '맞춘 모드가 없어 시뮬레이션하지 않음'),
]
def ko_reason(x):
    for pat, rep in TR:
        if re.match(pat, x): return None if rep is None else re.sub(pat, rep, x)
    return x
BASE_KO = {'Alchemy + Scour loop': '정제+연금술 반복', 'Chaos Orb spam': '카오스 오브 반복', 'Fresh base + Alchemy loop': '새 베이스+연금술 반복',
           'Transmute + Alteration spam (+Augment)': '변환+변화 반복(+확장)', 'Fresh base + Transmute + Augment': '새 베이스+변환+확장'}
def fmt_spend(pf, top=5):
    return ', '.join(f"{'베이스 아이템' if x['k']=='Base item' else x['k']} {x['q']:.1f}개" for x in pf[:top])

items = []
for i in ids:
    r = A[i]; s = S[i]; b = B.get(i, r); p = r.get('policy')
    pr = s['price']
    matched = len(r.get('mods') or []); total = len([m for m in s['mods'] if m[4] != 'crafted (bench)'])
    best_base = None
    for bl in r.get('baselines') or []:
        v = bl['expectedDiv'] if bl['expectedDiv'] is not None else None
        if v is not None and (best_base is None or v < best_base[1]): best_base = (bl['name'], v)
    base_txt = f"{BASE_KO.get(best_base[0], best_base[0])}: {best_base[1]:.2f}" if best_base else ('2만 회 중 성공 없음' if r.get('baselines') else '')
    reasons = [strip(y) for y in (ko_reason(x) for x in (r.get('reasons') or [])) if y]
    ex = p['example'] if p else None
    row = [int(i), s['game'].upper(), s['cat'], s['base'], s['ilvl'], KO_RAR.get(s['rarity'], s['rarity']), s['name'] or '',
           pr['a'] if pr else '', pr['c'] if pr else '', None,  # J = formula
           f"{matched}/{total}" if total else '0/0',
           ' | '.join(strip(t).replace(' or better)', ' 이상)') for t in (r.get('targets') or [])),
           p['okRate'] if p else '',
           round(p['expectedDiv'], 3) if p and p['expectedDiv'] is not None else '',
           round(p['medianDiv'], 3) if p and p['medianDiv'] is not None else '',
           round(ex['costDiv'], 3) if ex and ex['ok'] else '',
           ' / '.join(strip(t) for t in (ex['final'] if ex and ex['ok'] else [])),
           fmt_spend(p['perFinished']) if p and p['perFinished'] else '',
           rle([('새 베이스 + 연금술' if t=='New base + Orb of Alchemy' else t) for t in ex['trace']]) if ex else '',
           base_txt, None, None,
           ' · '.join(reasons) if reasons else '']
    items.append(row)

N = len(items)
# formulas (row r)
for k, row in enumerate(items):
    r = k + 2
    row[9] = f'=IF(H{r}="","",H{r}*SUMIFS(시세!$D:$D,시세!$A:$A,B{r},시세!$B:$B,I{r})/SUMIFS(시세!$D:$D,시세!$A:$A,B{r},시세!$B:$B,"divine"))'
    row[20] = f'=IF(OR(N{r}="",J{r}="",J{r}=0),"",N{r}/J{r})'
    row[21] = f'=IF(OR(P{r}="",J{r}="",J{r}=0),"",P{r}/J{r})'
hdr = ['번호', '게임', '종류', '베이스', '아이템 레벨', '희귀도', '매물 이름', '가격', '가격 화폐', '가격 (디바인)', '모드 일치', '목표 모드 (같은 티어 이상)',
       'AI 성공률 (20회)', '기댓값 (디바인)', '중앙값 (디바인)', '테스트 1회 실제 비용 (디바인)', '테스트 완성 아이템', '사용 화폐 (완성 1개당 평균)', '제작 순서 (테스트 1회)',
       '기본 방식 최저 기댓값 (디바인)', '기댓값 ÷ 가격', '테스트 비용 ÷ 가격', '실패 이유 · 주의']
if os.environ.get('TIER'):
    hdr.insert(2, '가격 구간')
    TK = {'100-1000div': '100~1,000 디바인', '1000div-1mirror': '1,000 디바인~1 미러', '1mirror+': '1 미러 이상'}
    for row in items: row.insert(2, TK.get(S[str(row[0])]['tier'], S[str(row[0])]['tier']))
    import re as _re
    for k, row in enumerate(items):  # formulas shift one column right
        r = k + 2
        row[10] = f'=IF(I{r}="","",I{r}*SUMIFS(시세!$D:$D,시세!$A:$A,B{r},시세!$B:$B,J{r})/SUMIFS(시세!$D:$D,시세!$A:$A,B{r},시세!$B:$B,"divine"))'
        row[21] = f'=IF(OR(O{r}="",K{r}="",K{r}=0),"",O{r}/K{r})'
        row[22] = f'=IF(OR(Q{r}="",K{r}="",K{r}=0),"",Q{r}/K{r})'
json.dump([hdr] + items, open(PREFIX + 'items.json', 'w'), ensure_ascii=False)

# mod comparison
mods = [['번호', '게임', '베이스', '모드 문구', '출처 구분', '거래소 티어', '시뮬레이터 티어', '티어 일치', '상태']]
for i in ids:
    r = A[i]; s = S[i]
    rows = {m['line'].split(' / ')[0]: m for m in (r.get('mods') or [])}
    for m in s['mods']:
        line = strip(m[0]); t = m[2]
        mm = None
        for k, v in rows.items():
            if strip(k) == line: mm = v
        if m[4] == 'crafted (bench)': st = '제작대 모드 (굴리지 않음)'
        elif mm: st = '일치'
        elif any(strip(u) == line for u in (r.get('unmatched') or [])): st = '못 찾음'
        else: st = '일치 (두 줄 모드의 둘째 줄)'
        rr = len(mods) + 1
        ours = mm['ourTier'] if mm else ''
        mods.append([int(i), s['game'].upper(), s['base'], line, m[4] or '일반 모드', t, ours,
                     f'=IF(OR(G{rr}="",F{rr}=""),"",IF(VALUE(MID(F{rr},2,3))=G{rr},"같음","다름"))' if mm and re.match(r'^[PS]\d+$', t or '') else '', st])
json.dump(mods, open(PREFIX + 'mods.json', 'w'), ensure_ascii=False)

# before/after
ba = [['번호', '게임', '베이스', '성공률 (수정 전)', '성공률 (수정 후)', '기댓값 수정 전 (디바인)', '기댓값 수정 후 (디바인)', '수정 후 ÷ 수정 전', '계산 시간 전 (초)', '계산 시간 후 (초)']]
for i in ids:
    a, b = A[i], B.get(i)
    if b is None: continue
    if not a.get('policy'): continue
    r = len(ba) + 1
    ba.append([int(i), S[i]['game'].upper(), S[i]['base'], b['policy']['okRate'], a['policy']['okRate'],
               round(b['policy']['expectedDiv'], 3) if b['policy']['expectedDiv'] is not None else '',
               round(a['policy']['expectedDiv'], 3) if a['policy']['expectedDiv'] is not None else '',
               f'=IF(OR(F{r}="",G{r}=""),"",G{r}/F{r})', round(b.get('secs', 0), 1), round(a.get('secs', 0), 1)])
json.dump(ba, open(PREFIX + 'ba.json', 'w'), ensure_ascii=False)
print(N, len(mods) - 1, len(ba) - 1)
print(Counter(m[8] for m in mods[1:]))

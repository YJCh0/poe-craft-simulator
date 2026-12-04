import json, glob, math, statistics as st
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib import font_manager as fm
from matplotlib.patches import FancyBboxPatch
import numpy as np
for f in ['/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc','/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc']: fm.fontManager.addfont(f)
fam = fm.FontProperties(fname='/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc').get_name()
plt.rcParams.update({'font.family': fam, 'axes.unicode_minus': False, 'font.size': 10.5, 'axes.spines.top': False, 'axes.spines.right': False,
  'axes.edgecolor': '#555', 'axes.labelcolor': '#222', 'xtick.color': '#333', 'ytick.color': '#333', 'axes.grid': True, 'grid.color': '#e4e4e4', 'grid.linewidth': 0.8, 'axes.axisbelow': True,
  'savefig.dpi': 200, 'figure.dpi': 100, 'legend.frameon': False})
C1, C2, GR, AC = '#2f6db5', '#d0682b', '#9a9a9a', '#3c9a5f'
OUT = '/home/claude/poe-craft-simulator/data/validation/2026-12-04/paper/'
L = lambda p: json.load(open(p))
V3 = '/home/claude/build/val3/'
def save(fig, name): fig.tight_layout(); fig.savefig(OUT + name, bbox_inches='tight', facecolor='white'); plt.close(fig)
ev = lambda r: ((r or {}).get('policy') or {}).get('expectedDiv')
geo = lambda x: math.exp(st.mean(map(math.log, x)))

# Fig 1: pipeline
fig, ax = plt.subplots(figsize=(9.2, 2.5)); ax.axis('off'); ax.set_xlim(0, 10); ax.set_ylim(0, 2.4)
steps = [('거래소 매물', '공식 거래소 API\n무작위·가격대별 추출'), ('모드 대조', '게임 텍스트로 변환\n붙여넣기 파서로 읽기'), ('목표 정하기', '티어 순위 상위 3개\n같은 티어 이상'),
         ('시뮬레이션', '반복 방식 최대 20만 번\nAI 도우미 20~40회'), ('비교', '기댓값 ÷ 매물 가격\n실패 원인 분류')]
for i, (h, s) in enumerate(steps):
    x = 0.15 + i * 2.0
    ax.add_patch(FancyBboxPatch((x, 0.35), 1.7, 1.6, boxstyle='round,pad=0.02,rounding_size=0.12', fc='#f2f6fb' if i % 2 == 0 else '#fbf3ee', ec=C1 if i % 2 == 0 else C2, lw=1.4))
    ax.text(x + 0.85, 1.55, h, ha='center', va='center', fontsize=11.5, weight='bold')
    ax.text(x + 0.85, 0.9, s, ha='center', va='center', fontsize=9, color='#333', linespacing=1.4)
    if i < 4: ax.annotate('', xy=(x + 1.98, 1.15), xytext=(x + 1.72, 1.15), arrowprops=dict(arrowstyle='->', color='#555', lw=1.4))
save(fig, 'fig01_pipeline.png')

# Fig 2: samples
rounds = ['무작위\n(1차)', '고가 원본', '고가 장비\n1차', '고가 장비\n2차', '새 표본\n(3차)', 'A 아이템\n(3차)']
p1 = [60, 45, 45, 45, 60, 25]; p2 = [60, 45, 45, 45, 80, 24]
fig, ax = plt.subplots(figsize=(7.6, 3.4)); x = np.arange(len(rounds)); w = 0.38
b1 = ax.bar(x - w/2, p1, w, color=C1, label='PoE1'); b2 = ax.bar(x + w/2, p2, w, color=C2, label='PoE2')
for b in list(b1) + list(b2): ax.text(b.get_x() + b.get_width()/2, b.get_height() + 1, int(b.get_height()), ha='center', fontsize=9)
ax.set_xticks(x, rounds); ax.set_ylabel('매물 수'); ax.legend(loc='upper left'); ax.set_ylim(0, 95); ax.grid(axis='x', visible=False)
save(fig, 'fig02_samples.png')

# Fig 3: mod-line match rate by round
lab = ['무작위\n1.2.7', '무작위\n1.3.0', '고가 장비 2차\n1.2.7 대조', '고가 장비 2차\n1.3.0 대조', '새 표본\n붙여넣기 파서']
v1 = [1 - 20/278, 1 - 4/278, None, None, 1 - 14/258]; v2 = [1 - 10/231, 1 - 5/231, None, None, 1 - 10/393]; both = [None, None, 1 - 159/461, 1 - 49/461, None]
fig, ax = plt.subplots(figsize=(8, 3.5)); x = np.arange(len(lab))
for i in range(len(lab)):
    if both[i] is not None:
        b = ax.bar(x[i], both[i] * 100, 0.55, color=GR); ax.text(x[i], both[i] * 100 + 0.6, f'{both[i]*100:.1f}%', ha='center', fontsize=9)
    else:
        for v, off, c in ((v1[i], -0.19, C1), (v2[i], 0.19, C2)):
            ax.bar(x[i] + off, v * 100, 0.36, color=c); ax.text(x[i] + off, v * 100 + 0.6, f'{v*100:.1f}', ha='center', fontsize=8.5)
ax.set_xticks(x, lab); ax.set_ylim(60, 104); ax.set_ylabel('맞춘 모드 줄 (%)'); ax.grid(axis='x', visible=False)
from matplotlib.patches import Patch
ax.legend(handles=[Patch(color=C1, label='PoE1'), Patch(color=C2, label='PoE2'), Patch(color=GR, label='두 게임 합계')], loc='upper center', bbox_to_anchor=(0.5, -0.2), ncol=3)
save(fig, 'fig03_match.png')

# Fig 4: EV median by version (random sample)
vers = ['1.2.4\n수정 전', '1.2.7\n상한 켬', '1.3.0\n상한 켬', '1.3.0\n상한 끔', '1.3.1\n앞보기·상한 끔']
files = ['before.json', 'after.json', 'after_v3cap.json', 'after_v3.json', 'after_la.json']
med = {g: [] for g in ('poe1', 'poe2')}
for f in files:
    R = L(f)
    for g in med: med[g].append(st.median([ev(r) for r in R if r['game'] == g and ev(r)]))
fig, ax = plt.subplots(figsize=(8, 3.8)); x = np.arange(len(vers)); w = 0.38
for g, off, c in (('poe1', -w/2, C1), ('poe2', w/2, C2)):
    bs = ax.bar(x + off, med[g], w, color=c, label=g.upper().replace('POE', 'PoE'))
    for b, v in zip(bs, med[g]): ax.text(b.get_x() + b.get_width()/2, v * 1.12, f'{v:,.1f}' if v < 100 else f'{v:,.0f}', ha='center', fontsize=8.5)
ax.set_yscale('log'); ax.set_ylim(1, 8000); ax.set_xticks(x, vers); ax.set_ylabel('기댓값 중앙값 (디바인, 로그)'); ax.legend(loc='upper right'); ax.grid(axis='x', visible=False)
save(fig, 'fig04_versions.png')
json.dump(med, open(OUT + 'fig04_values.json', 'w'))

# Fig 5: per-item ratio, look-ahead vs 1.3.0 cap off and cap on (PoE2 and PoE1)
A, B, Cc = {r['id']: r for r in L('after_la.json')}, {r['id']: r for r in L('after_v3.json')}, {r['id']: r for r in L('after_v3cap.json')}
fig, axs = plt.subplots(1, 2, figsize=(9, 3.6), sharey=True)
for ax, g, c in ((axs[0], 'poe1', C1), (axs[1], 'poe2', C2)):
    xs = [ev(B[i]) for i in A if A[i]['game'] == g and ev(A[i]) and ev(B.get(i))]; ys = [ev(A[i]) for i in A if A[i]['game'] == g and ev(A[i]) and ev(B.get(i))]
    ax.scatter(xs, ys, s=22, color=c, alpha=0.75, edgecolor='white', lw=0.5)
    lo, hi = min(xs + ys) * 0.7, max(xs + ys) * 1.4; ax.plot([lo, hi], [lo, hi], color='#666', lw=1, ls='--'); ax.set_xscale('log'); ax.set_yscale('log')
    ax.set_title(f'{g.upper().replace("POE","PoE")} (n={len(xs)}, 기하평균 {geo([y/x for x, y in zip(xs, ys)]):.2f}배)', fontsize=10.5)
    ax.set_xlabel('1.3.0 상한 끔 기댓값 (디바인)')
axs[0].set_ylabel('1.3.1 앞보기 기댓값 (디바인)')
save(fig, 'fig05_lookahead_scatter.png')

# Fig 6: PoE2 spending mix by version
def mix(f, g):
    from collections import Counter
    sp = Counter()
    for r in L(f):
        if r['game'] != g or not r.get('policy'): continue
        for x in r['policy'].get('perFinished') or []: sp[x['k']] += x['div']
    tot = sum(sp.values()); cat = Counter()
    for k, v in sp.items():
        n = '징조' if k.startswith('Omen') else '연금술·새 베이스' if k in ('Orb of Alchemy', 'Base item') else '소멸' if 'Annulment' in k else '카오스' if 'Chaos' in k else '엑잘티드' if 'Exalted' in k else '정제' if 'Scouring' in k else '정수' if 'Essence' in k else '기타'
        cat[n] += v / tot
    return cat
cats = ['연금술·새 베이스', '정제', '카오스', '소멸', '엑잘티드', '정수', '징조', '기타']
cols = ['#3c9a5f', '#8fc79f', '#2f6db5', '#7aa6d8', '#d0a32b', '#a77bc9', '#c8432b', '#bbbbbb']
fig, axs = plt.subplots(1, 2, figsize=(9.4, 3.6), sharey=True)
for ax, g in ((axs[0], 'poe1'), (axs[1], 'poe2')):
    M = [mix(f, g) for f in files]; bottom = np.zeros(len(files))
    for c, col in zip(cats, cols):
        v = np.array([m.get(c, 0) for m in M]) * 100; ax.bar(range(len(files)), v, 0.62, bottom=bottom, color=col, label=c); bottom += v
    ax.set_xticks(range(len(files)), [v.replace('\n', '\n') for v in vers], fontsize=8.5); ax.set_title(g.upper().replace('POE', 'PoE'), fontsize=11); ax.grid(axis='x', visible=False); ax.set_ylim(0, 100)
axs[0].set_ylabel('지출 비중 (%)'); axs[1].legend(loc='center left', bbox_to_anchor=(1.0, 0.5), fontsize=9)
save(fig, 'fig06_spend_mix.png')

# Fig 7: third sample EV vs price (log-log)
T = []; [T.extend(L(f)) for f in glob.glob(V3 + 'res_b_*.json')]
fig, ax = plt.subplots(figsize=(6.4, 5))
for g, c in (('poe1', C1), ('poe2', C2)):
    pts = [(r['priceDiv'], ev(r)) for r in T if r['game'] == g and ev(r) and r.get('priceDiv')]
    ax.scatter([p for p, _ in pts], [e for _, e in pts], s=24, color=c, alpha=0.75, edgecolor='white', lw=0.5, label=f'{g.upper().replace("POE","PoE")} (n={len(pts)})')
ax.plot([1e-3, 1e4], [1e-3, 1e4], color='#555', ls='--', lw=1); ax.text(2e2, 6e1, '기댓값 = 가격', fontsize=9, color='#555', rotation=36)
ax.set_xscale('log'); ax.set_yscale('log'); ax.set_xlim(1e-3, 1e4); ax.set_ylim(1e-2, 1e5)
ax.set_xlabel('매물 가격 (디바인, 로그)'); ax.set_ylabel('빈 베이스에서 만드는 기댓값 (디바인, 로그)'); ax.legend(loc='upper left')
save(fig, 'fig07_ev_vs_price.png')

# Fig 8: EV/price by price band (third sample)
fig, ax = plt.subplots(figsize=(8, 3.8)); pos = []; data = []; colr = []
for b in range(5):
    for j, (g, c) in enumerate((('poe1', C1), ('poe2', C2))):
        x = [ev(r) / r['priceDiv'] for r in T if r['game'] == g and r.get('band') == b and ev(r) and r.get('priceDiv')]
        if x: data.append(np.log10(x)); pos.append(b + (j - 0.5) * 0.36); colr.append(c)
bp = ax.boxplot(data, positions=pos, widths=0.3, patch_artist=True, showfliers=True, medianprops=dict(color='black'), flierprops=dict(marker='o', ms=3, mfc='#888', mec='none'))
for p, c in zip(bp['boxes'], colr): p.set_facecolor(c); p.set_alpha(0.75)
ax.axhline(0, color='#555', ls='--', lw=1); ax.set_xticks(range(5), ['가장 쌈\n(PoE1 1~5c)', '5~50c', '50~500c', '500~5,000c', '가장 비쌈\n(5,000c 이상)'])
ax.set_yticks(range(-3, 7), [f'$10^{{{k}}}$' for k in range(-3, 7)]); ax.set_ylabel('기댓값 ÷ 가격 (로그)')
ax.legend(handles=[Patch(color=C1, label='PoE1'), Patch(color=C2, label='PoE2')], loc='upper right'); ax.grid(axis='x', visible=False)
save(fig, 'fig08_ratio_by_band.png')

# Fig 9: expensive gear tiers (gear2 with look-ahead)
S2 = {x['id']: x for x in L('samples_gear2.json')['items']}; G = L('gear_la.json')
tiers = ['100-1000div', '1000div-1mirror', '1mirror+']; tl = ['100~1,000 디바인', '1,000 디바인~1 미러', '1 미러 이상']
fig, axs = plt.subplots(1, 2, figsize=(9.4, 3.6), sharey=True)
for ax, g in ((axs[0], 'poe1'), (axs[1], 'poe2')):
    pm = [st.median([r['priceDiv'] for r in G if S2[r['id']]['game'] == g and S2[r['id']]['tier'] == t and r.get('priceDiv')]) for t in tiers]
    em = [st.median([ev(r) for r in G if S2[r['id']]['game'] == g and S2[r['id']]['tier'] == t and ev(r)]) for t in tiers]
    x = np.arange(3); ax.bar(x - 0.19, pm, 0.36, color='#555', label='가격 중앙값'); ax.bar(x + 0.19, em, 0.36, color=C1 if g == 'poe1' else C2, label='기댓값 중앙값 (핵심 모드 3개)')
    for i in range(3): ax.text(x[i] - 0.19, pm[i] * 1.15, f'{pm[i]:,.0f}', ha='center', fontsize=8); ax.text(x[i] + 0.19, em[i] * 1.15, f'{em[i]:,.0f}', ha='center', fontsize=8)
    ax.set_yscale('log'); ax.set_xticks(x, tl, fontsize=9); ax.set_title(g.upper().replace('POE', 'PoE'), fontsize=11); ax.grid(axis='x', visible=False); ax.set_ylim(5, 3e6)
axs[0].set_ylabel('디바인 (로그)'); axs[0].legend(loc='upper left', fontsize=8.5)
save(fig, 'fig09_expensive.png')

# Fig 10: failure causes, expensive gear (first and second sample)
c1 = {'분열 아이템': 41, '특수 출처 모드': 39, '정상 범위를 넘는 수치': 34, '타락': 20, '거울 복제': 4, '데이터에 없는 베이스': 4}
c2 = {'제작대 줄': 41, '분열 시작': 30, '어떤 방식도 못 끝냄': 27, '맞추지 못한 줄': 24, 'AI가 단계 안에 못 끝냄': 21, '타락': 12, '거울 복제': 10, '고양된 영향력 모드': 7, '굴릴 목표 없음': 6}
fig, axs = plt.subplots(1, 2, figsize=(10, 3.8))
for ax, d, t, c in ((axs[0], c1, '1차 고가 장비 90개 (1.2.7)', GR), (axs[1], c2, '2차 고가 장비 90개 (1.3.0)', C2)):
    k = list(d)[::-1]; v = [d[x] for x in k]; ax.barh(k, v, color=c)
    for i, x in enumerate(v): ax.text(x + 0.6, i, str(x), va='center', fontsize=9)
    ax.set_title(t, fontsize=10.5); ax.set_xlim(0, 50); ax.set_xlabel('매물 수 (중복 포함)'); ax.grid(axis='y', visible=False)
save(fig, 'fig10_failures.png')

# Fig 11: estimate noise vs hits
H = [b.get('hits') for r in T for b in r.get('baselines', []) if b.get('pMethod') == 'simulated' and b.get('hits')]
fig, axs = plt.subplots(1, 2, figsize=(9.4, 3.5))
h = np.arange(1, 201); rel = 1.96 / np.sqrt(h) * 100
axs[0].fill_between(h, np.maximum(0, 100 - rel), 100 + rel, color=C1, alpha=0.18); axs[0].plot(h, 100 + rel, color=C1); axs[0].plot(h, np.maximum(0, 100 - rel), color=C1)
axs[0].axvline(40, color='#555', ls='--', lw=1); axs[0].text(43, 165, '1.4.1 기준: 적중 40번', fontsize=9)
axs[0].set_xscale('log'); axs[0].set_xlabel('적중 횟수 (로그)'); axs[0].set_ylabel('실제 값 대비 추정치 (%)'); axs[0].set_title('반복 방식 기댓값의 95% 범위', fontsize=10.5); axs[0].set_ylim(0, 300)
bins = [1, 3, 10, 30, 100, 1000, 10000]; cnt = [sum(bins[i] <= x < bins[i+1] for x in H) for i in range(len(bins) - 1)]
lbl = ['1~2', '3~9', '10~29', '30~99', '100~999', '1,000 이상']
axs[1].bar(range(len(cnt)), cnt, color=[ '#c8432b', '#e08a5d', '#e3c07a', '#8fc79f', '#3c9a5f', '#2d7a4a']); axs[1].set_xticks(range(len(cnt)), lbl, fontsize=9)
for i, c in enumerate(cnt): axs[1].text(i, c + 1, str(c), ha='center', fontsize=9)
axs[1].set_xlabel('적중 횟수'); axs[1].set_ylabel('반복 방식 추정 수'); axs[1].set_title('3차 표본의 적중 횟수 분포', fontsize=10.5); axs[1].grid(axis='x', visible=False)
save(fig, 'fig11_noise.png')

# Fig 12: A->B ratio vs item level difference
AB = []; [AB.extend(L(f)) for f in glob.glob(V3 + 'res_ab_*.json')]
Bw = {}; [Bw.update({r['id']: r for r in L(f)}) for f in glob.glob(V3 + 'res_b_*.json')]
P = {p['id']: p for p in L(V3 + 'pairs.json')['items']}
fig, ax = plt.subplots(figsize=(7, 4))
for g, c in (('poe1', C1), ('poe2', C2)):
    pts = [(P[r['id']]['ilvlA'] - P[r['id']]['ilvl'], ev(r) / ev(Bw[r['id']])) for r in AB if r['game'] == g and ev(r) and ev(Bw.get(r['id']))]
    ax.scatter([p for p, _ in pts], [q for _, q in pts], s=36, color=c, alpha=0.8, edgecolor='white', lw=0.6, label=f'{g.upper().replace("POE","PoE")} (n={len(pts)})')
ax.axhline(1, color='#555', ls='--', lw=1); ax.axvline(0, color='#bbb', lw=1); ax.set_yscale('log')
ax.set_xlabel('A의 아이템 레벨 − 목표(B)의 아이템 레벨'); ax.set_ylabel('A에서 비용 ÷ 빈 베이스에서 비용 (로그)')
ax.text(-19, 1.15, '빈 베이스보다 비쌈', fontsize=9, color='#555'); ax.text(-19, 0.8, '빈 베이스보다 쌈', fontsize=9, color='#555', va='top'); ax.legend(loc='lower right')
save(fig, 'fig12_ab_ilvl.png')

# Fig 13: AI direct completion vs repeat handover (third sample)
fig, ax = plt.subplots(figsize=(7, 3.2))
for j, (g, c) in enumerate((('poe1', C1), ('poe2', C2))):
    R = [r for r in T if r['game'] == g and r.get('policy')]
    z = sum(r['policy']['directRate'] == 0 for r in R); some = sum(0 < r['policy']['directRate'] < 0.5 for r in R); most = sum(r['policy']['directRate'] >= 0.5 for r in R)
    left = 0
    for v, col, lb in ((z, '#c8432b', '항상 반복 방식으로 넘김'), (some, '#e3c07a', 'AI가 절반 미만 직접 완성'), (most, AC, 'AI가 절반 이상 직접 완성')):
        ax.barh(j, v / len(R) * 100, left=left, color=col, label=lb if j == 0 else None)
        if v: ax.text(left + v / len(R) * 50, j, f'{v}', ha='center', va='center', color='white' if col != '#e3c07a' else 'black', fontsize=9.5); left += v / len(R) * 100
ax.set_yticks([0, 1], ['PoE1 (57)', 'PoE2 (76)']); ax.set_xlabel('매물 비율 (%)'); ax.set_xlim(0, 100); ax.legend(loc='upper center', bbox_to_anchor=(0.5, -0.32), ncol=3, fontsize=9); ax.grid(axis='y', visible=False)
save(fig, 'fig13_handover.png')
print('done')

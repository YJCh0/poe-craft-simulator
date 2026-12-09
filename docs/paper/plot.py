import json,math,sys,statistics as st
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib import font_manager as fm
from matplotlib.patches import FancyBboxPatch
import numpy as np
LANG=sys.argv[1]; KO=LANG=='ko'; NOTITLE=len(sys.argv)>2 and sys.argv[2]=='--latex'
import os
fm.fontManager.addfont('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'); fm.fontManager.addfont('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc')
plt.rcParams.update({'font.family':'Noto Sans CJK KR','font.size':10.5,'axes.edgecolor':'#bdbdbd','axes.linewidth':0.8,'axes.labelcolor':'#444444','xtick.color':'#555555','ytick.color':'#555555',
  'axes.grid':True,'grid.color':'#ebebeb','grid.linewidth':0.8,'axes.axisbelow':True,'axes.spines.top':False,'axes.spines.right':False,'legend.frameon':False,'figure.dpi':100,'savefig.dpi':200,'text.color':'#191919'})
C1,C2,C3,C4,C5,C6,GR='#257de0','#f47230','#00b894','#f2a600','#ee7fac','#008a17','#9c9c9c'
D=json.load(open('figdata.json')); CAP={}
T=lambda ko,en: ko if KO else en
GN={'poe1':'PoE1','poe2':'PoE2'}; GC={'poe1':C1,'poe2':C2}
def save(fig,name,title,sub=None):
    # figures carry no title: the paper's captions number and describe them (LaTeX PDF and the HTML versions)
    fig.tight_layout(); CAP[name]=sub or ''
    if NOTITLE:
        d='latex/fig' if not KO else 'latex/fig_ko'; os.makedirs(d,exist_ok=True); fig.savefig(f'{d}/{name}.pdf',bbox_inches='tight',facecolor='white'); plt.close(fig); return
    fig.savefig(f'fig/{name}_{LANG}.png',bbox_inches='tight',facecolor='white'); plt.close(fig)
def rbar(ax,x,h,w,color,**k): return ax.bar(x,h,w,color=color,edgecolor='white',linewidth=1.5,**k)

# F1 method pipeline
fig,ax=plt.subplots(figsize=(11,3.1)); ax.axis('off'); ax.set_xlim(0,11); ax.set_ylim(0,3)
steps=[T('거래소 매물\n공식 API','Trade listing\nofficial API'),T('모드 대조\n모드 줄 →\n시뮬레이터 모드','Mod matching\nlines →\nsimulator mods'),T('목표 설정\n핵심 모드 3개\n같은 티어 이상','Goal\ntop 3 mods,\nsame tier or better'),T('비용 추정\n반복 방식\nAI 도우미','Cost estimate\nrepeat loops\nAI advisor'),T('비교\n기댓값 대 가격','Compare\ncost vs price')]
for i,s in enumerate(steps):
    x=0.15+i*2.2; ax.add_patch(FancyBboxPatch((x,0.8),1.8,1.6,boxstyle='round,pad=0.02,rounding_size=0.12',fc='#f3f7fd' if i!=3 else '#fff4ec',ec=C1 if i!=3 else C2,lw=1.3))
    ax.text(x+0.9,1.6,s,ha='center',va='center',fontsize=9.6,linespacing=1.5)
    if i<4: ax.annotate('',xy=(x+2.17,1.6),xytext=(x+1.86,1.6),arrowprops=dict(arrowstyle='->',color='#777777',lw=1.3))
ax.text(5.5,0.3,T('표본 5종 × 시뮬레이터 버전 1.2.4 ~ 1.6.6을 같은 절차로 계산','Five samples × simulator versions 1.2.4–1.6.6, all through the same steps'),ha='center',fontsize=9.5,color='#666666')
save(fig,'f1_pipeline',T('그림 1. 검증 절차','Figure 1. Validation pipeline'))

# F2 samples
fig,ax=plt.subplots(figsize=(9.4,3.8))
S=[(T('1차\n무작위','1. Random'),60,60),(T('2차\n고가 원본','2. Expensive\n(raw)'),45,45),(T('2b차\n고가 장비','2b. Expensive\ngear (×2)'),90,90),(T('3차\n가격대','3. Price\nbands'),60,80),(T('3b\nA→B 쌍','3b. A→B\npairs'),25,24),(T('4차\n최근 24시간','4. Last 24 h'),70,68),(T('5차\nPoE1만','5. Last 24 h\n(PoE1 only)'),52,0)]
x=np.arange(len(S)); w=0.36
for j,(g,c) in enumerate((('poe1',C1),('poe2',C2))):
    b=rbar(ax,x+(j-0.5)*w,[s[1+j] for s in S],w,c,label=GN[g])
    ax.bar_label(b,labels=[str(v) if v else '' for v in [s[1+j] for s in S]],padding=2,fontsize=9,color='#444444')
ax.set_xticks(x,[s[0] for s in S]); ax.set_ylabel(T('매물 수','Listings')); ax.legend(loc='upper left'); ax.grid(axis='x',visible=False)
save(fig,'f2_samples',T('그림 2. 표본 구성','Figure 2. Samples'),T('모두 2026-12-04 공식 거래소에서 수집. 새 표본은 이전 표본 372개와 겹치지 않음','All collected from the official trade site on 2026-12-04; the new sample shares no item with the earlier 372'))

# F3 match rates
labs=[('무작위 1.2.7',T('무작위\n1.2.7','Random\n1.2.7')),('무작위 1.3.0',T('무작위\n1.3.0','Random\n1.3.0')),('고가 1.2.7 방식',T('고가 장비\n1.2.7 대조','Expensive\n1.2.7 matcher')),('고가 1.3.0',T('고가 장비\n1.3.0','Expensive\n1.3.0')),('새 표본 1.4.2',T('새 표본\n1.4.2 붙여넣기','New sample\n1.4.2 paste')),('4차 1.6.5',T('4차\n1.6.5 붙여넣기','Round 4\n1.6.5 paste')),('5차 1.6.12',T('5차\n1.6.12 붙여넣기','Round 5\n1.6.12 paste'))]
fix={'5차 1.6.12|poe1':249/253,'5차 1.6.12|poe2':0,'4차 1.6.5|poe1':289/299,'4차 1.6.5|poe2':328/346,'무작위 1.2.7|poe1':258/278,'무작위 1.2.7|poe2':221/231,'무작위 1.3.0|poe1':274/278,'무작위 1.3.0|poe2':226/231}
fig,ax=plt.subplots(figsize=(10.4,3.7)); x=np.arange(len(labs))
for j,g in enumerate(('poe1','poe2')):
    v=[100*(fix[k+'|'+g] if k+'|'+g in fix else D['match'][k+'|'+g]) for k,_ in labs]; b=rbar(ax,x+(j-0.5)*w,v,w,GC[g],label=GN[g]); ax.bar_label(b,labels=['' if a==0 else f'{a:.0f}%' if a<99.5 else f'{a:.1f}%' for a in v],padding=2,fontsize=8.8,color='#444444')
ax.set_xticks(x,[l for _,l in labs]); ax.set_ylim(0,108); ax.set_ylabel(T('맞춘 모드 줄 (%)','Mod lines matched (%)')); ax.legend(loc='upper left',ncol=2,bbox_to_anchor=(0,1.13)); ax.grid(axis='x',visible=False)
save(fig,'f3_match',T('그림 3. 모드 줄을 시뮬레이터 모드와 맞춘 비율','Figure 3. Share of mod lines matched to simulator mods'),T('고가 장비는 2차 표본 461줄을 옛 대조기와 1.3.0 대조기로 각각 읽은 값','Expensive gear: the second sample (461 lines) read with the old matcher and with 1.3.0'))

# F4 EV vs price scatter (third sample)
fig,ax=plt.subplots(figsize=(7.2,5.6))
for g in ('poe1','poe2'):
    pts=[(p,e) for gg,b,p,e in D['third_scatter'] if gg==g and p>0]
    ax.scatter([p for p,_ in pts],[e for _,e in pts],s=34,color=GC[g],edgecolor='white',linewidth=1.2,label=f"{GN[g]} (n={len(pts)})",alpha=0.9,zorder=3)
lo,hi=1e-3,1e5; ax.plot([lo,hi],[lo,hi],color=GR,lw=1.4,ls='--',zorder=2); ax.text(2e3,6e3,T('기댓값 = 가격','cost = price'),color='#666666',fontsize=9,rotation=37)
ax.set_xscale('log'); ax.set_yscale('log'); ax.set_xlim(lo,hi); ax.set_ylim(1e-2,1e5)
ax.set_xlabel(T('매물 가격 (디바인, 로그)','Listing price (Divine Orbs, log)')); ax.set_ylabel(T('제작 기댓값 (디바인, 로그)','Expected crafting cost (Divine Orbs, log)')); ax.legend(loc='upper left')
ax.text(0.98,0.04,T('선 아래: 직접 만드는 쪽이 싼 매물','Below the line: crafting is cheaper than buying'),transform=ax.transAxes,ha='right',fontsize=9,color='#666666')
save(fig,'f4_scatter',T('그림 4. 매물 가격과 제작 기댓값 (새 표본, 1.4.2)','Figure 4. Listing price vs expected crafting cost (new sample, 1.4.2)'))

# F5 EV/price by band
fig,axs=plt.subplots(1,2,figsize=(10,4),sharey=True)
BL=[T('최저','lowest'),'2','3','4',T('최고','highest')]
for ax,g in zip(axs,('poe1','poe2')):
    data=[[e/p for gg,b,p,e in D['third_scatter'] if gg==g and b==k and p>0] for k in range(5)]
    for k,d in enumerate(data):
        jit=np.random.default_rng(k).uniform(-0.18,0.18,len(d)); ax.scatter(np.full(len(d),k)+jit,d,s=22,color=GC[g],edgecolor='white',linewidth=0.8,alpha=0.85,zorder=3)
        if d: ax.plot([k-0.28,k+0.28],[st.median(d)]*2,color='#191919',lw=2,zorder=4)
    ax.axhline(1,color=GR,ls='--',lw=1.3); ax.set_yscale('log'); ax.set_xticks(range(5),BL); ax.set_title(GN[g],loc='left',fontsize=11,fontweight='bold'); ax.grid(axis='x',visible=False)
    ax.set_xlabel(T('가격대 (5구간)','Price band (5 bands)'))
axs[0].set_ylabel(T('기댓값 ÷ 가격 (로그)','Expected cost ÷ price (log)'))
save(fig,'f5_bands',T('그림 5. 가격대별 기댓값 ÷ 가격','Figure 5. Expected cost ÷ price by price band'),T('점 하나가 매물 하나, 검은 막대는 중앙값. 점선(1) 아래면 직접 만드는 쪽이 쌈','One dot per listing; black bar = median. Below the dashed line (1), crafting is cheaper'))

# F6 versions median EV (log)
ver=['1.2.4','1.2.7','1.3.0 cap on','1.3.0 cap off','1.3.1 look-ahead']; vl=[T('1.2.4\n수정 전','1.2.4\nbefore fixes'),T('1.2.7\n상한 켬','1.2.7\ncap on'),T('1.3.0\n상한 켬','1.3.0\ncap on'),T('1.3.0\n상한 끔','1.3.0\ncap off'),T('1.3.1\n앞보기','1.3.1\nlook-ahead')]
fig,ax=plt.subplots(figsize=(8.8,4)); x=np.arange(len(ver))
for j,g in enumerate(('poe1','poe2')):
    v=[D['versions'][k][g] for k in ver]; b=rbar(ax,x+(j-0.5)*w,v,w,GC[g],label=GN[g]); ax.bar_label(b,labels=[f'{a:,.0f}' if a>=10 else f'{a:.1f}' for a in v],padding=2,fontsize=8.8,color='#444444')
ax.set_yscale('log'); ax.set_ylim(1,6000); ax.set_xticks(x,vl); ax.set_ylabel(T('기댓값 중앙값 (디바인, 로그)','Median expected cost (Divine Orbs, log)')); ax.legend(loc='upper right'); ax.grid(axis='x',visible=False)
save(fig,'f6_versions',T('그림 6. 버전별 기댓값 중앙값 (무작위 매물 120개)','Figure 6. Median expected cost by version (120 random listings)'),T('1.3.0부터는 AI가 못 끝낸 회차의 남은 비용도 더하므로 PoE1 값이 커짐','From 1.3.0 on, runs the AI does not finish are charged their remaining cost, so PoE1 rises'))

# F7 paired ratios PoE2/PoE1
fig,axs=plt.subplots(1,2,figsize=(10,3.9),sharey=True)
for ax,g in zip(axs,('poe1','poe2')):
    sets=[(T('1.3.0 상한 끔\n÷ 상한 켬','1.3.0 cap off\n÷ cap on'),D['ratio_capoff_over_on'][g]),(T('1.3.1 앞보기\n÷ 1.3.0 상한 끔','1.3.1 look-ahead\n÷ 1.3.0 cap off'),D['ratio_la_over_off'][g]),(T('1.3.1 앞보기\n÷ 1.3.0 상한 켬','1.3.1 look-ahead\n÷ 1.3.0 cap on'),D['ratio_la_over_on'][g])]
    for k,(lab,d) in enumerate(sets):
        jit=np.random.default_rng(k+7).uniform(-0.2,0.2,len(d)); ax.scatter(np.full(len(d),k)+jit,d,s=20,color=GC[g],edgecolor='white',linewidth=0.8,alpha=0.85,zorder=3)
        gm=math.exp(st.mean(map(math.log,d))); ax.plot([k-0.3,k+0.3],[gm]*2,color='#191919',lw=2,zorder=4); ax.text(k+0.33,gm,f'{gm:.2f}×',va='center',fontsize=9)
    ax.axhline(1,color=GR,ls='--',lw=1.3); ax.set_yscale('log'); ax.set_xticks(range(3),[s[0] for s in sets],fontsize=9); ax.set_title(GN[g],loc='left',fontsize=11,fontweight='bold'); ax.grid(axis='x',visible=False); ax.set_xlim(-0.5,2.8)
axs[0].set_ylabel(T('매물별 비용 비율 (로그)','Per-listing cost ratio (log)'))
save(fig,'f7_ratios',T('그림 7. 가격 상한과 앞보기의 효과 (매물별 비율)','Figure 7. Effect of the price cap and look-ahead (per listing)'),T('검은 막대와 숫자는 기하평균. 1보다 크면 왼쪽 조건이 더 비쌈','Black bar and label = geometric mean; above 1 the first setting costs more'))

# F8 spending mix stacked 100% (PoE2 + PoE1)
cats=[('loop',T('반복 (연금술·정제·베이스)','Loop (Alchemy, Scour, base)'),C1),('omen',T('징조','Omens'),C2),('chaos',T('카오스 계열','Chaos orbs'),C3),('annul',T('소멸','Annulment'),C4),('exalt',T('엑잘·리갈 등','Exalted, Regal, etc.'),C5),('ess',T('정수','Essences'),C6),('other',T('기타','Other'),GR)]
fig,axs=plt.subplots(1,2,figsize=(10.4,4.2),sharey=True)
for ax,g in zip(axs,('poe1','poe2')):
    left=np.zeros(len(ver))
    for key,lab,c in cats:
        v=np.array([100*D['mix'][k+'|'+g][key] for k in ver]); ax.barh(np.arange(len(ver)),v,left=left,color=c,edgecolor='white',linewidth=1.5,label=lab,height=0.62)
        for i,(l,vv) in enumerate(zip(left,v)):
            if vv>=9: ax.text(l+vv/2,i,f'{vv:.0f}%',ha='center',va='center',fontsize=8.3,color='white' if key in('loop','other') else '#191919')
        left+=v
    ax.set_yticks(np.arange(len(ver)),[l.replace('\n',' ') for l in vl]); ax.invert_yaxis(); ax.set_xlim(0,100); ax.set_title(GN[g],loc='left',fontsize=11,fontweight='bold'); ax.grid(axis='y',visible=False); ax.set_xlabel(T('지출 비중 (%)','Share of spending (%)'))
h,l=axs[1].get_legend_handles_labels(); fig.legend(h,l,loc='lower center',ncol=4,bbox_to_anchor=(0.5,-0.1),fontsize=9)
save(fig,'f8_mix',T('그림 8. 무엇에 돈을 쓰는가 (버전별 지출 구성)','Figure 8. Where the currency goes (spending mix by version)'))

# F9 expensive tiers
tl=[('100-1000div',T('100~1,000 디바인','100–1,000 div')),('1000div-1mirror',T('1,000 디바인~1 미러','1,000 div–1 mirror')),('1mirror+',T('1 미러 이상','1 mirror +'))]
fig,axs=plt.subplots(1,2,figsize=(10.4,4),sharey=True); w3=0.26
for ax,g in zip(axs,('poe1','poe2')):
    x=np.arange(3)
    for j,(key,lab,c) in enumerate((('price',T('가격 중앙값','Median price'),GR),('off',T('1.3.0 상한 끔','1.3.0 cap off'),C4),('la',T('1.3.1 앞보기','1.3.1 look-ahead'),GC[g]))):
        v=[D['tiers'][g+'|'+t][key] or 0 for t,_ in tl]; b=rbar(ax,x+(j-1)*w3,v,w3,c,label=lab); ax.bar_label(b,labels=[f'{a:,.0f}' for a in v],padding=2,fontsize=7.8,color='#444444')
    ax.set_yscale('log'); ax.set_ylim(5,2e6); ax.set_xticks(x,[l for _,l in tl],fontsize=9); ax.set_title(GN[g],loc='left',fontsize=11,fontweight='bold'); ax.legend(loc='upper left',fontsize=8.5); ax.grid(axis='x',visible=False)
axs[0].set_ylabel(T('디바인 (로그)','Divine Orbs (log)'))
save(fig,'f9_tiers',T('그림 9. 고가 장비: 가격 대 핵심 모드 3개의 기댓값','Figure 9. Expensive gear: price vs expected cost of the top three mods'),T('고가 장비 2차 표본 90개, 구간별 중앙값','Second expensive-gear sample (90 items), medians per band'))

# F10 failure reasons
RK={'Bench-crafted line (added last, not rolled)':T('제작대 줄 (마지막에 붙임)','Bench-crafted line'),'Fractured start':T('분열 모드로 시작','Fractured start'),'No method finished':T('어떤 방식도 못 끝냄 (특수 출처 목표)','No method finished (special-source goal)'),'Lines the simulator could not match':T('맞추지 못한 줄','Unmatched lines'),'AI did not finish within 90 steps in any of 20 runs':T('AI가 90단계 안에 못 끝냄','AI out of steps'),'Corrupted listing':T('타락','Corrupted'),'Mirrored copy':T('미러 사본','Mirrored copy'),'Elevated (Maven) mods':T('엘리베이티드 모드','Elevated (Maven) mods'),'No rollable target mods':T('굴릴 목표 없음','No rollable goal')}
it=sorted(D['reasons'].items(),key=lambda x:x[1])
fig,ax=plt.subplots(figsize=(8.4,4.2)); b=ax.barh([RK.get(k,k) for k,_ in it],[v for _,v in it],color=C1,edgecolor='white',height=0.62); ax.bar_label(b,padding=3,fontsize=9); ax.set_xlabel(T('매물 수 (90개 중, 중복 포함)','Listings (of 90, overlapping)')); ax.grid(axis='y',visible=False)
save(fig,'f10_reasons',T('그림 10. 고가 장비를 재현하지 못한 이유','Figure 10. Why expensive gear could not be reproduced'))

# F11 A->B vs ilvl diff
fig,ax=plt.subplots(figsize=(7.6,4.4))
for g in ('poe1','poe2'):
    pts=[(d,r) for gg,d,r,m in D['ab'] if gg==g]; ax.scatter([d for d,_ in pts],[r for _,r in pts],s=40,color=GC[g],edgecolor='white',linewidth=1.2,label=f'{GN[g]} (n={len(pts)})',zorder=3)
ax.axhline(1,color=GR,ls='--',lw=1.3); ax.axvline(0,color='#dddddd',lw=1); ax.set_yscale('log')
ax.set_xlabel(T('A의 아이템 레벨 − 목표(B)의 아이템 레벨','Item level of A − item level of the goal B')); ax.set_ylabel(T('A에서 시작 ÷ 빈 베이스에서 시작 (로그)','From A ÷ from a blank base (log)')); ax.legend(loc='upper right')
ax.text(0.01,0.03,T('점선 아래: 가진 아이템에서 시작하는 쪽이 쌈','Below the dashed line: starting from the owned item is cheaper'),transform=ax.transAxes,fontsize=9,color='#666666')
save(fig,'f11_ab',T('그림 11. 가진 아이템(A)에서 시작할 때의 비용','Figure 11. Cost of starting from an owned item (A)'),T('새 표본에서 A와 빈 베이스 모두 기댓값이 나온 28쌍','28 pairs from the new sample where both routes had an estimate'))

# F12 hits histogram + theoretical spread
bins=['0','1–4','5–9','10–29','30–99','100+']
fig,axs=plt.subplots(1,2,figsize=(10.4,3.9),gridspec_kw={'width_ratios':[1.2,1]})
ax=axs[0]; x=np.arange(len(bins))
for j,g in enumerate(('poe1','poe2')):
    v=[D['hits'].get(f'{g}|{b}',0) for b in bins]; bb=rbar(ax,x+(j-0.5)*w,v,w,GC[g],label=GN[g]); ax.bar_label(bb,padding=2,fontsize=8.5)
ax.set_xticks(x,[T('0 (곱 추정)','0 (product)') if b=='0' else b for b in bins]); ax.set_xlabel(T('가장 싼 반복 방식의 적중 횟수','Hits of the cheapest repeat method')); ax.set_ylabel(T('매물 수','Listings')); ax.legend(); ax.grid(axis='x',visible=False)
ax.set_title(T('적중 횟수 분포 (새 표본)','Hit counts (new sample)'),loc='left',fontsize=10.5)
ax=axs[1]; h=np.arange(1,201); ax.plot(h,100/np.sqrt(h),color=C1,lw=2); ax.set_xscale('log')
for hh in (3,10,40): ax.scatter([hh],[100/math.sqrt(hh)],s=40,color=C1,edgecolor='white',zorder=3); ax.text(hh*1.12,100/math.sqrt(hh)+2,f'{hh}{T("번"," hits")}: ±{100/math.sqrt(hh):.0f}%',fontsize=9)
ax.set_xlabel(T('적중 횟수 (로그)','Hits (log)')); ax.set_ylabel(T('기댓값의 상대 오차 (1σ, %)','Relative error of the estimate (1σ, %)')); ax.set_title(T('적중이 적으면 기댓값이 흔들림','Few hits, unstable estimate'),loc='left',fontsize=10.5)
save(fig,'f12_noise',T('그림 12. 반복 방식 기댓값의 불확실성','Figure 12. Uncertainty of repeat-method estimates'),T('오른쪽 곡선은 포아송 근사 1/√적중','Right: Poisson approximation, 1/√hits'))
(None if NOTITLE else json.dump(CAP,open(f'fig/captions_{LANG}.json','w'),ensure_ascii=False)); print('done',LANG)

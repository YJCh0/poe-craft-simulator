# Round-4 figures (f13, f14). Usage: python3 plot4.py ko|en [--latex]
import json,math,sys,statistics as st,os
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
from matplotlib import font_manager as fm
import numpy as np
LANG=sys.argv[1]; KO=LANG=='ko'; NOTITLE=len(sys.argv)>2 and sys.argv[2]=='--latex'
for f in ('Regular','Bold'):
    p=f'/usr/share/fonts/opentype/noto/NotoSansCJK-{f}.ttc'
    if os.path.exists(p): fm.fontManager.addfont(p)
plt.rcParams.update({'font.family':'Noto Sans CJK KR','font.size':10.5,'axes.edgecolor':'#bdbdbd','axes.linewidth':0.8,'axes.labelcolor':'#444444','xtick.color':'#555555','ytick.color':'#555555',
  'axes.grid':True,'grid.color':'#ebebeb','grid.linewidth':0.8,'axes.axisbelow':True,'axes.spines.top':False,'axes.spines.right':False,'legend.frameon':False,'figure.dpi':100,'savefig.dpi':200})
C1,C2,GR='#257de0','#f47230','#9c9c9c'; T=lambda ko,en: ko if KO else en; GN={'poe1':'PoE1','poe2':'PoE2'}; GC={'poe1':C1,'poe2':C2}
here=os.path.dirname(os.path.abspath(__file__)); V=os.path.join(here,'..','..','data','validation','2026-12-08')
S={x['id']:x for x in json.load(open(os.path.join(V,'round4.json')))['items']}
L=lambda f:{r['id']:r for r in json.load(open(os.path.join(V,f)))}
new,old,mid=L('results_166.json'),L('results_142.json'),L('results_165.json')
ev=lambda r:((r or {}).get('policy') or {}).get('expectedDiv')
def save(fig,name,title):
    fig.tight_layout()
    if NOTITLE: d=os.path.join(here,'latex','fig_ko' if KO else 'fig'); os.makedirs(d,exist_ok=True); fig.savefig(os.path.join(d,name+'.pdf'),bbox_inches='tight',facecolor='white'); plt.close(fig); return
    fig.savefig(os.path.join(here,'fig',f'{name}_{LANG}.png'),bbox_inches='tight',facecolor='white'); plt.close(fig)
# F13: per-listing expected cost, 1.4.2 vs 1.6.x
fig,axs=plt.subplots(1,2,figsize=(10,4.3))
for ax,g in zip(axs,('poe1','poe2')):
    pts=[(ev(old[i]),ev(r)) for i,r in new.items() if r['game']==g and ev(r) and ev(old.get(i))]
    x=np.array([a for a,b in pts]); y=np.array([b for a,b in pts])
    ax.scatter(x,y,s=24,color=GC[g],edgecolor='white',linewidth=0.8,alpha=0.85)
    lo,hi=min(x.min(),y.min())/1.5,max(x.max(),y.max())*1.5; ax.plot([lo,hi],[lo,hi],color=GR,ls='--',lw=1.2)
    ax.set_xscale('log'); ax.set_yscale('log'); ax.set_xlim(lo,hi); ax.set_ylim(lo,hi)
    gm=math.exp(st.mean(math.log(b/a) for a,b in pts))
    ax.set_title(f'{GN[g]}  ·  n={len(pts)}  ·  '+T(f'기하평균 비율 {gm:.2f}×',f'geometric mean ratio {gm:.2f}×'),loc='left',fontsize=10.5,fontweight='bold')
    ax.set_xlabel(T('1.4.2 기댓값 (디바인, 로그)','1.4.2 expected cost (Divine Orbs, log)')); ax.set_ylabel(T('1.6.6 기댓값 (디바인, 로그)','1.6.6 expected cost (Divine Orbs, log)'))
    ax.text(0.97,0.05,T('선 아래: 1.6.6이 더 쌈','Below the line: 1.6.6 is cheaper'),transform=ax.transAxes,ha='right',fontsize=9,color='#555555')
save(fig,'f13_round4_versions',T('그림 13. 4차 표본: 같은 매물에서 1.4.2와 1.6.x의 기댓값','Figure 13. Round 4: expected cost per listing, 1.4.2 vs 1.6.x'))
# F14: by item group — share of runs the AI finished itself, and unmatched lines
G=['weapon','armour','jewellery','jewel']; GL=[T('무기','Weapons'),T('방어구','Armour'),T('장신구','Jewellery'),T('주얼','Jewels')]
fig,axs=plt.subplots(1,2,figsize=(10.4,3.9)); w=0.38; x=np.arange(4)
for j,g in enumerate(('poe1','poe2')):
    d=[]; u=[]
    for grp in G:
        rs=[r for i,r in new.items() if S[i]['game']==g and S[i]['group']==grp]
        sim=[r for r in rs if r.get('policy')]; d.append(100*st.mean(r['policy']['directRate'] for r in sim) if sim else 0)
        tl=sum(len(r.get('mods') or [])+len(r.get('unmatched') or []) for r in rs); um=sum(len(r.get('unmatched') or []) for r in rs)
        nb=sum(1 for r in rs if r.get('err')); u.append(100*(um/tl if tl else 0))
        if nb: axs[1].text(x[G.index(grp)]+(j-0.5)*w,4.5,T(f'베이스 없음\n{nb}개',f'{nb} with\nno base'),ha='center',va='bottom',fontsize=8,color='#191919')
    b=axs[0].bar(x+(j-0.5)*w,d,w,color=GC[g],edgecolor='white',linewidth=1.5,label=GN[g]); axs[0].bar_label(b,labels=[f'{v:.0f}%' for v in d],padding=2,fontsize=8.5)
    b=axs[1].bar(x+(j-0.5)*w,u,w,color=GC[g],edgecolor='white',linewidth=1.5,label=GN[g]); axs[1].bar_label(b,labels=[f'{v:.0f}%' for v in u],padding=2,fontsize=8.5)
axs[0].set_title(T('AI가 반복 없이 끝낸 비율','Runs the AI finished without the repeat method'),loc='left',fontsize=10.5,fontweight='bold'); axs[0].set_ylim(0,40)
axs[1].set_title(T('대조하지 못한 모드 줄','Mod lines not matched'),loc='left',fontsize=10.5,fontweight='bold'); axs[1].set_ylim(0,40)
for ax in axs: ax.set_xticks(x,GL); ax.legend(loc='upper right')
save(fig,'f14_round4_groups',T('그림 14. 4차 표본: 아이템 종류별 결과','Figure 14. Round 4 by item group'))
# F15: listing price vs expected cost (round 4, 1.6.6)
fig,ax=plt.subplots(figsize=(7.2,5.4))
for g in ('poe1','poe2'):
    pts=[(r['priceDiv'],ev(r)) for r in new.values() if r['game']==g and ev(r) and r.get('priceDiv')]
    ax.scatter([a for a,b in pts],[b for a,b in pts],s=30,color=GC[g],edgecolor='white',linewidth=1,alpha=0.9,label=f'{GN[g]} (n={len(pts)})',zorder=3)
lo,hi=1e-3,1e5; ax.plot([lo,hi],[lo,hi],color=GR,ls='--',lw=1.3); ax.set_xscale('log'); ax.set_yscale('log'); ax.set_xlim(lo,1e4); ax.set_ylim(1e-1,1e5)
ax.set_xlabel(T('매물 가격 (디바인, 로그)','Listing price (Divine Orbs, log)')); ax.set_ylabel(T('제작 기댓값 (디바인, 로그)','Expected crafting cost (Divine Orbs, log)')); ax.legend(loc='upper left')
ax.text(0.97,0.04,T('선 아래: 직접 만드는 쪽이 쌈','Below the line: crafting is cheaper'),transform=ax.transAxes,ha='right',fontsize=9,color='#555555')
save(fig,'f15_round4_price','')
# F16: which repeat method is cheapest, and the advisor against it (round 4, 1.6.6)
names=[('Staged: magic → Regal → Exalt',T('단계형 (마법→제왕→엑잘티드)','Staged (magic → Regal → Exalt)'),'#00b894'),('Scour + Alchemy',T('정제 + 연금술','Scour + Alchemy'),C1),('New base + Alchemy',T('새 베이스 + 연금술','New base + Alchemy'),C2),('Chaos Orb spam',T('카오스 반복','Chaos spam'),'#f2a600')]
fig,axs=plt.subplots(1,2,figsize=(10.4,3.6))
for k,g in enumerate(('poe1','poe2')):
    rs=[r for r in new.values() if r['game']==g and ev(r)]; cnt={}; beat=tie=worse=0
    for r in rs:
        bl=[b for b in r.get('baselines',[]) if b.get('expectedDiv')]
        if not bl: continue
        b=min(bl,key=lambda b:b['expectedDiv']); cnt[b['name']]=cnt.get(b['name'],0)+1; e=ev(r)
        if e<b['expectedDiv']*0.95: beat+=1
        elif e<=b['expectedDiv']*1.05: tie+=1
        else: worse+=1
    left=0
    for key,lab,c in names:
        v=cnt.get(key,0)
        if v: axs[0].barh(k,v,left=left,color=c,edgecolor='white',linewidth=1.5,label=lab if k==1 or key not in ('New base + Alchemy',) else None); axs[0].text(left+v/2,k,str(v),ha='center',va='center',fontsize=9,color='white'); left+=v
    left=0
    for v,lab,c in ((beat,T('AI가 더 쌈','AI cheaper'),'#00b894'),(tie,T('같음 (±5%)','Same (±5%)'),GR),(worse,T('AI가 더 비쌈','AI dearer'),'#d63031')):
        if v: axs[1].barh(k,v,left=left,color=c,edgecolor='white',linewidth=1.5,label=lab if k==0 else None); axs[1].text(left+v/2,k,str(v),ha='center',va='center',fontsize=9,color='white'); left+=v
for ax,t in zip(axs,(T('가장 싼 반복 방법','Cheapest repeat method'),T('AI 대 가장 싼 반복 방법','Advisor vs the cheapest repeat method'))):
    ax.set_yticks([0,1],['PoE1','PoE2']); ax.invert_yaxis(); ax.set_title(t,loc='left',fontsize=10.5,fontweight='bold'); ax.grid(axis='y',visible=False); ax.set_xlabel(T('매물 수','Listings'))
h,l=axs[0].get_legend_handles_labels(); seen=set(); hl=[(a,b) for a,b in zip(h,l) if b and not (b in seen or seen.add(b))]
axs[0].legend([a for a,b in hl],[b for a,b in hl],loc='upper center',bbox_to_anchor=(0.5,-0.3),ncol=2,fontsize=8.5); axs[1].legend(loc='upper center',bbox_to_anchor=(0.5,-0.3),ncol=3,fontsize=8.5)
save(fig,'f16_round4_repeat','')
print('ok')
# F17: staged method with annul repair vs without (round 4, staged only, 1.6.7)
rep=json.load(open(os.path.join(V,'staged_repair_167.json')))
fig,axs=plt.subplots(1,2,figsize=(10,4.3))
for ax,g in zip(axs,('poe1','poe2')):
    pts=[(r['r0'],r['r2']) for r in rep if r['g']==g and r.get('r0') and r.get('r2')]
    x=np.array([a for a,b in pts]); y=np.array([b for a,b in pts])
    ax.scatter(x,y,s=24,color=GC[g],edgecolor='white',linewidth=0.8,alpha=0.85)
    lo,hi=min(x.min(),y.min())/1.5,max(x.max(),y.max())*1.5; ax.plot([lo,hi],[lo,hi],color=GR,ls='--',lw=1.2)
    ax.set_xscale('log'); ax.set_yscale('log'); ax.set_xlim(lo,hi); ax.set_ylim(lo,hi)
    gm=math.exp(st.mean(math.log(b/a) for a,b in pts))
    ax.set_title(f'{GN[g]} (n={len(pts)}) · '+T(f'기하평균 {gm:.2f}×',f'geometric mean {gm:.2f}×'),loc='left',fontsize=10.5,fontweight='bold')
    ax.set_xlabel(T('막혀도 소멸 없이 다시 시작 (디바인)','Restart when blocked (Divine Orbs)')); ax.set_ylabel(T('막히면 소멸 최대 2번 (디바인)','Annul up to twice when blocked (Divine Orbs)'))
save(fig,'f17_staged_repair','')
# F18: expected cost / price by goal tier rule (100 round-4 listings, advisor with 10 runs, 1.6.10)
tr=json.load(open(os.path.join(V,'tier_rule_ai_1610.json')))
E={S:{r['id']:r for r in tr[S]} for S in tr}
ev=lambda r:((r or {}).get('policy') or {}).get('expectedDiv')
keys=[('0',T('같은 티어 이상','Same tier\nor better')),('1',T('1단계\n낮은 것까지','Up to 1\ntier lower')),('2',T('2단계\n낮은 것까지','Up to 2\ntiers lower')),('any',T('티어\n상관없음','Any tier'))]
fig,axs=plt.subplots(1,2,figsize=(10.4,4.4),sharey=True)
rng=np.random.default_rng(3)
for ax,g in zip(axs,('poe1','poe2')):
    ids=[i for i,r in E['0'].items() if r['game']==g and r.get('priceDiv') and all(ev(E[k].get(i)) for k,_ in keys)]
    for j,(k,lab) in enumerate(keys):
        v=np.array([ev(E[k][i])/E['0'][i]['priceDiv'] for i in ids]); ax.scatter(j+rng.uniform(-0.18,0.18,len(v)),v,s=16,color=GC[g],alpha=0.65,edgecolor='white',linewidth=0.6)
        m=np.median(v); ax.plot([j-0.28,j+0.28],[m,m],color='#222222',lw=2.2); ax.text(j+0.31,m,f'{m:.1f}×' if m>=1 else f'{m:.2f}×',va='center',fontsize=8.5)
        ax.text(j,2e-4,T(f'{(v<1).sum()}/{len(v)} 쌈',f'{(v<1).sum()}/{len(v)} cheaper'),ha='center',fontsize=8,color='#555555')
    ax.axhline(1,color=GR,ls='--',lw=1.2); ax.set_yscale('log'); ax.set_ylim(1e-4,1e5); ax.set_xticks(range(4),[b for a,b in keys],fontsize=8.5); ax.grid(axis='x',visible=False)
    ax.set_title(f'{GN[g]} (n={len(ids)})',loc='left',fontsize=10.5,fontweight='bold')
axs[0].set_ylabel(T('AI 제작 기댓값 ÷ 매물 가격 (로그)','Advisor expected cost ÷ listing price (log)'))
save(fig,'f18_tier_rule','')

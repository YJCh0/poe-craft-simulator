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
new,old=L('results_165.json'),L('results_142.json')
ev=lambda r:((r or {}).get('policy') or {}).get('expectedDiv')
def save(fig,name,title):
    fig.tight_layout()
    if NOTITLE: os.makedirs(os.path.join(here,'latex','fig'),exist_ok=True); fig.savefig(os.path.join(here,'latex','fig',name+'.pdf'),bbox_inches='tight',facecolor='white'); plt.close(fig); return
    fig.suptitle(title,x=0.012,ha='left',fontsize=13,fontweight='bold',y=1.03); fig.savefig(os.path.join(here,'fig',f'{name}_{LANG}.png'),bbox_inches='tight',facecolor='white'); plt.close(fig)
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
    ax.set_xlabel(T('1.4.2 기댓값 (디바인, 로그)','1.4.2 expected cost (Divine Orbs, log)')); ax.set_ylabel(T('1.6.x 기댓값 (디바인, 로그)','1.6.x expected cost (Divine Orbs, log)'))
    ax.text(0.97,0.05,T('선 아래: 1.6이 더 싼 길을 찾음','Below the line: 1.6 found a cheaper route'),transform=ax.transAxes,ha='right',fontsize=9,color='#555555')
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
axs[1].set_title(T('대조하지 못한 모드 줄 (1.6.5 데이터)','Mod lines not matched (1.6.5 data)'),loc='left',fontsize=10.5,fontweight='bold'); axs[1].set_ylim(0,40)
for ax in axs: ax.set_xticks(x,GL); ax.legend(loc='upper right')
save(fig,'f14_round4_groups',T('그림 14. 4차 표본: 아이템 종류별 결과','Figure 14. Round 4 by item group'))
print('ok')

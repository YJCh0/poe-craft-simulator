# Round-5 figure (f19). Usage: python3 plot5.py ko|en [--latex]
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
C1,C2,GR='#257de0','#f47230','#9c9c9c'; T=lambda ko,en: ko if KO else en
here=os.path.dirname(os.path.abspath(__file__)); V=os.path.join(here,'..','..','data','validation','2026-12-09')
G={x['id']:x['group'] for x in json.load(open(os.path.join(V,'round5.json')))['items']}
L=lambda f:{r['id']:r for r in json.load(open(os.path.join(V,f)))}
new,anyt,old=L('results_1612_same_tier.json'),L('results_1612_any_tier.json'),L('results_1610_same_tier.json')
ev=lambda r:((r or {}).get('policy') or {}).get('expectedDiv')
def save(fig,name):
    fig.tight_layout()
    if NOTITLE: d=os.path.join(here,'latex','fig_ko' if KO else 'fig'); os.makedirs(d,exist_ok=True); fig.savefig(os.path.join(d,name+'.pdf'),bbox_inches='tight',facecolor='white'); plt.close(fig); return
    fig.savefig(os.path.join(here,'fig',f'{name}_{LANG}.png'),bbox_inches='tight',facecolor='white'); plt.close(fig)
fig,axs=plt.subplots(1,2,figsize=(10.6,4.4),gridspec_kw={'width_ratios':[1,1.35]})
ax=axs[0]; pts=[(ev(old[i]),ev(r)) for i,r in new.items() if ev(r) and ev(old.get(i))]
x=np.array([a for a,b in pts]); y=np.array([b for a,b in pts]); ax.scatter(x,y,s=24,color=C1,edgecolor='white',linewidth=0.8,alpha=0.85)
lo,hi=min(x.min(),y.min())/1.5,max(x.max(),y.max())*1.5; ax.plot([lo,hi],[lo,hi],color=GR,ls='--',lw=1.2); ax.set_xscale('log'); ax.set_yscale('log'); ax.set_xlim(lo,hi); ax.set_ylim(lo,hi)
gm=math.exp(st.mean(math.log(b/a) for a,b in pts))
ax.set_title(f'n={len(pts)} · '+T(f'기하평균 {gm:.2f}×',f'geometric mean {gm:.2f}×'),loc='left',fontsize=10.5,fontweight='bold')
ax.set_xlabel(T('1.6.10 기댓값 (디바인)','1.6.10 expected cost (Divine Orbs)')); ax.set_ylabel(T('1.6.12 기댓값 (디바인)','1.6.12 expected cost (Divine Orbs)'))
ax=axs[1]; groups=[('weapon',T('무기','Weapons')),('armour',T('방어구','Armour')),('jewellery',T('장신구','Jewellery')),('jewel',T('주얼','Jewels'))]; rng=np.random.default_rng(5)
for j,(g,lab) in enumerate(groups):
    for k,(R,col,off) in enumerate(((new,C1,-0.18),(anyt,C2,0.18))):
        v=np.array([ev(R[i])/R[i]['priceDiv'] for i in R if G[i]==g and ev(R[i]) and R[i].get('priceDiv')])
        ax.scatter(j+off+rng.uniform(-0.08,0.08,len(v)),v,s=16,color=col,alpha=0.7,edgecolor='white',linewidth=0.5,label=(T('같은 티어 이상','Same tier or better') if k==0 else T('티어 상관없음','Any tier')) if j==0 else None)
        m=np.median(v); ax.plot([j+off-0.12,j+off+0.12],[m,m],color='#222222',lw=2)
        ax.text(j+off,3e-4,f'{(v<1).sum()}/{len(v)}',ha='center',fontsize=8,color='#555555')
ax.axhline(1,color=GR,ls='--',lw=1.2); ax.set_yscale('log'); ax.set_ylim(1.5e-4,1e5); ax.set_xticks(range(4),[b for a,b in groups]); ax.grid(axis='x',visible=False)
ax.set_ylabel(T('기댓값 ÷ 매물 가격 (로그)','Expected cost ÷ price (log)')); ax.legend(loc='upper left',fontsize=8.5)
ax.set_title(T('1.6.12, 그룹별 (아래 숫자: 제작이 더 싼 매물)','1.6.12 by group (numbers: listings cheaper to craft)'),loc='left',fontsize=10.5,fontweight='bold')
save(fig,'f19_round5')

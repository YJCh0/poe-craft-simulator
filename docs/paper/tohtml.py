# Build paper_en.html / paper_ko.html from latex/paper.tex / paper_ko.tex: python3 tohtml.py en latex/paper.tex paper_en.html
import re,subprocess,sys
lang,src,out=sys.argv[1:4]
t=open(src).read()
t=t.replace('tabularx}{\\linewidth}','tabular}').replace('end{tabularx}','end{tabular}').replace('{@{}l l L L@{}}','{llll}').replace('{@{}l L L L@{}}','{llll}')
t=re.sub(r'\\includegraphics\[[^\]]*\]\{(?:fig/)?(f\d+_\w+?)\.pdf\}',lambda m:'\\includegraphics{https://raw.githubusercontent.com/YJCh0/poe-craft-simulator/main/docs/paper/fig/%s_%s.png}'%(m[1],lang),t)
import tempfile,os; D=tempfile.mkdtemp(); TEX,CSS=os.path.join(D,'p.tex'),os.path.join(D,'p.css')
open(TEX,'w').write(t)
css="""body{font-family:Arial,'Noto Sans KR',sans-serif;font-size:11pt;line-height:1.55;max-width:820px;margin:24px auto;padding:0 16px;color:#222}
h1.title{font-size:20pt;text-align:center} p.author,p.date{text-align:center;color:#555}
h1{font-size:15pt;margin-top:22pt} h2{font-size:12.5pt} h3{font-size:11.5pt}
table{border-collapse:collapse;margin:8pt 0;font-size:9.5pt} td,th{border:1px solid #aaa;padding:3pt 6pt;vertical-align:top} th{background:#eee}
figure{margin:14pt 0;text-align:center} figure img{max-width:100%} figcaption{font-size:9.5pt;color:#444;text-align:left}
.abstract{margin:0 24pt;font-size:10.5pt}"""
open(CSS,'w').write(css)
subprocess.run(['pandoc',TEX,'-s','--mathml','--number-sections','-M','lang='+lang,'-o',out,'-c',CSS],check=True)
h=open(out).read()
h=re.sub(r'<link rel="stylesheet" href="'+CSS+'" />','<style>'+css+'</style>',h)
open(out,'w').write(h)
h=open(out).read();n=[0]
fw,tw=('Figure','Table') if lang=='en' else ('그림','표')
def f(m): n[0]+=1; return m[0]+'<b>%s %d.</b> '%(fw,n[0])
h=re.sub(r'<figcaption>',f,h)
k=[0]
def g(m): k[0]+=1; return m[0]+'<b>%s %d.</b> '%(tw,k[0])
h=re.sub(r'<caption>',g,h)
open(out,'w').write(h)

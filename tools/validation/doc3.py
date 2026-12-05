import json
REV="AIABs5-AXUgvN58MiVveQ3h1NkTY36pQYxZzns-Tiylw21DIk6vYbujlq6Ar45b9CjI2fXscU5WesEx-GhLpAYNInS58AYhJjDlp3-tSEi8"
SEC=[("H2","3차 검증: 완전히 다른 표본 (1.4.2)"),
("N","앞의 표본과 겹치지 않는 새 매물로 다시 검증했다. 이번에는 1.4의 새 기능, 즉 지금 가진 아이템(A)에서 원하는 아이템(B)으로 가는 경로 추천도 함께 시험했다. 매물은 앱의 붙여넣기 기능이 읽는 게임 텍스트(Ctrl+Alt+C 형식)로 바꿔서 읽었으므로, 사용자가 실제로 붙여넣을 때와 같은 경로로 처리된다."),
("H3","표본"),
("B","매물 140개: PoE1 Covens 60개, PoE2 Forbidden Rites 80개, 2026-12-04 17:05~18:30 KST에 수집했다."),
("B","뽑는 방법을 바꿨다. 이전에는 최신 매물 100개 안에서 골랐지만, 이번에는 가격대를 5구간(PoE1 1~5, 5~50, 50~500, 500~5,000, 5,000 카오스 이상, PoE2는 엑잘 기준 비슷한 구간)으로 나눴다. 분류와 희귀도(레어 85%, 마법 15%)는 무작위로 정하고, 가격순 결과 안에서 무작위 위치를 골랐다."),
("B","이전 표본 372개와 베이스·모드 구성이 같은 매물은 0개였다."),
("B","A→B용 A: 매물 49개마다 같은 베이스의 싼 레어(타락 제외)를 하나씩 받아 '지금 착용한 아이템'으로 썼다."),
("B","한계: 검색 한 번에 2개씩 뽑아 비슷한 매물이 짝으로 섞였다. 수집 도중 거래소 요청 제한에 걸려 30분 기다렸다."),
("H3","결과: 빈 베이스에서 매물까지"),
("B","모드 줄 읽기: PoE1 258줄 중 244줄(94.6%), PoE2 393줄 중 383줄(97.5%)을 붙여넣기 파서가 맞췄다. 못 읽은 줄은 PoE1의 '젬 지원' 계열 모드, 범위를 넘는 물리 피해 수치, PoE2 보석(Ruby, Emerald) 모드였다."),
("B","기댓값 중앙값: PoE1 72.7 디바인, PoE2 154.5 디바인. 기댓값이 가격보다 낮은 매물은 PoE1 12/57개, PoE2 5/76개였고 대부분 가장 비싼 가격대였다."),
("B","AI가 한 번도 직접 끝내지 못하고 반복 방식으로 넘긴 매물: PoE1 36/57개, PoE2 69/76개. 무작위 매물의 목표 3개를 맞추는 가장 싼 길은 대부분 단순 반복이었다."),
("H3","결과: 가진 아이템(A)에서 매물(B)까지"),
("B","두 쪽 모두 기댓값이 나온 쌍(PoE1 13쌍, PoE2 15쌍)에서 A에서 시작한 비용은 빈 베이스 대비 PoE1 0.64배, PoE2 1.28배(기하평균)였다."),
("B","차이를 만든 것은 주로 아이템 레벨이다. PoE2에서 A의 아이템 레벨이 B 이상이면 0.74배로 쌌고, 더 낮으면 1.84배로 비쌌다. 낮은 레벨에서는 높은 티어가 아예 안 나오거나 드물어진다."),
("B","A에 목표 모드가 이미 있는 쌍은 6쌍뿐이라 그 효과는 이번 표본으로 판단하기 어렵다."),
("H3","검증 중 찾아서 고친 것 (1.4.1~1.4.2)"),
("B","반복 기댓값의 흔들림: 드문 목표는 2만 번 시도에서 1~3번만 맞아, 같은 아이템의 기댓값이 61~185 디바인 사이에서 바뀌었다. 앱은 2,000~3,000번만 시도하던 터라 더 심했다. 이제 적중이 40번 나올 때까지 시간 안에서 계속 시도하고, 한 번도 안 맞으면 모드별 확률의 곱으로 추정한다."),
("B","아이템 레벨 경고: A의 아이템 레벨로는 목표 티어가 굴려서 나오지 않으면 경로 추천에 경고를 띄운다. 정수처럼 고정으로 붙이는 방법은 레벨과 상관없이 쓸 수 있다고 함께 안내한다."),
("B","새 베이스 비교: 목표 아이템을 붙여넣어 목표 레벨을 알면, 그 레벨의 새 베이스에서 반복하는 비용을 계산한다. 그쪽이 10% 이상 싸면 '더 싼 방법'으로 보여 준다."),
("B","검증 스크립트 오류: 첫 실행의 PoE1 빈 베이스 반복 비용에 정제의 오브 값이 빠져 있었다. 고친 뒤 다시 돌렸고, 위 수치는 모두 다시 돌린 결과다."),
("H3","남은 한계"),
("B","적중이 드문 목표는 20만 번까지 시도해도 적중이 10번 미만인 매물이 PoE1 18개, PoE2 23개 남았다. 이런 매물의 기댓값은 몇 배 단위로 흔들릴 수 있다."),
("B","PoE1의 '젬 지원' 계열 모드와 PoE2 보석 모드는 데이터에 없어 읽지 못한다."),
("B","A→B 쌍이 28개로 적어, 아이템 레벨 외의 효과(이미 있는 목표 모드, 막는 모드)는 아직 수치로 말하기 어렵다."),
]
INS=14992
txt="".join(t+"\n" for _,t in SEC); reqs=[{"insertText":{"location":{"index":INS},"text":txt}}]
pos=INS; sty={"H2":"HEADING_2","H3":"HEADING_3","N":"NORMAL_TEXT","B":"NORMAL_TEXT"}; ranges=[]
for k,t in SEC: s,e=pos,pos+len(t)+1; ranges.append((k,s,e)); pos=e
end=pos
reqs+= [{"deleteParagraphBullets":{"range":{"startIndex":INS,"endIndex":end}}},{"updateTextStyle":{"range":{"startIndex":INS,"endIndex":end},"textStyle":{},"fields":"bold,italic,link"}}]
grp=[]
for k,s,e in ranges:
    st=sty[k]
    if grp and grp[-1][0]==st: grp[-1][2]=e
    else: grp.append([st,s,e])
for st,s,e in grp: reqs.append({"updateParagraphStyle":{"range":{"startIndex":s,"endIndex":e},"paragraphStyle":{"namedStyleType":st},"fields":"namedStyleType"}})
run=None
for k,s,e in ranges+[("X",end,end)]:
    if k=="B": run=(run[0],e) if run else (s,e)
    elif run: reqs.append({"createParagraphBullets":{"range":{"startIndex":run[0],"endIndex":run[1]},"bulletPreset":"BULLET_DISC_CIRCLE_SQUARE"}}); run=None
reqs.append({"replaceAllText":{"containsText":{"text":"시뮬레이터 1.2.7, 1.3.0·1.3.1 재검증 ·","matchCase":True},"replaceText":"시뮬레이터 1.2.7, 1.3.0·1.3.1 재검증, 1.4.2 3차 검증(새 표본 140개) ·"}})
json.dump({"requests":reqs,"rev":REV},open('doc3.json','w'),ensure_ascii=False)
print(json.dumps(reqs,ensure_ascii=True))

// Pages (1.8.0): hash routes, the Recipe page and the Reverse-crafting page. The workbench, AI tools, mod pool and
// market keep their code in app.js; this file only shows one page at a time and adds the two new pages.
(function () {
'use strict';
const A = window.App; if (!A) return;
const { S, C, P, I, t, esc, ic } = A; const $ = id => document.getElementById(id);
const ko = () => I.lang === 'ko'; const L = o => (o ? (ko() ? o.ko : o.en) : '');

Object.assign(I.UI, {
  navHome: ['Home', '홈'], navRev: ['Buy or craft?', '살까 만들까'], navRec: ['Recipe', '레시피'],
  homeKick: ['Path of Exile 1 & 2 crafting', '패스 오브 엑자일 1·2 제작'],
  homeH: ['Find the cheapest way to the item you want.', '원하는 아이템까지, 가장 싼 길을 찾아드려요.'],
  homeP: ['Paste an item and see whether crafting it beats buying it. Pick the mods you want and get a numbered recipe: the odds of each step, what it costs, and where to go back to when it misses.', '아이템을 붙여넣으면 직접 만드는 게 사는 것보다 싼지 알려줘요. 원하는 모드를 고르면 번호가 붙은 레시피를 줘요. 단계마다 성공 확률과 비용, 실패하면 어디로 돌아갈지까지요.'],
  doorRevH: ['Buy or craft?', '살까, 만들까?'], doorRevP: ['Paste an item from the game or the trade site. Get a verdict and the recipe.', '게임이나 거래소에서 복사한 아이템을 붙여넣으면 결론과 레시피를 줘요.'],
  doorRecH: ['Get a recipe', '레시피 받기'], doorRecP: ['Choose the mods you want on a base. Get the cheapest way, step by step.', '베이스에 원하는 모드를 고르면 가장 싼 방법을 단계별로 알려줘요.'],
  doorBenchH: ['Practise on the workbench', '작업대에서 연습하기'], doorBenchP: ['Use any currency for free and watch what it does to the item.', '화폐를 공짜로 마음껏 써 보고 아이템이 어떻게 바뀌는지 봐요.'],
  homeSimH: ['How the simulator decides', '시뮬레이터가 판단하는 방법'],
  recH2: ['Recipe', '레시피'], recP2: ['Start from a base, choose the goal mods, and the simulator finds the cheapest way and splits it into steps.', '베이스와 목표 모드를 정하면 시뮬레이터가 가장 싼 방법을 찾아 단계로 나눠줘요.'],
  rcStart: ['Base', '베이스'], rcChange: ['Change on the workbench', '작업대에서 바꾸기'], rcGoal: ['Goal mods', '목표 모드'], rcPick: ['Pick in the mod pool', '모드 풀에서 고르기'],
  rcGoNote: ['Takes a few seconds: every method is simulated thousands of times.', '방법마다 수천 번 시뮬레이션해서 몇 초 걸려요.'], rcGo: ['Make the recipe', '레시피 만들기'],
  rcNoGoal: ['Choose at least one goal mod first: paste the item you want, or star mods in the mod pool.', '먼저 목표 모드를 하나 이상 정하세요. 원하는 아이템을 붙여넣거나 모드 풀에서 별표를 누르면 돼요.'],
  rcBusy: ['Simulating every method…', '방법마다 시뮬레이션하는 중…'],
  rcImpossible: ['None of the methods reached every goal on this base. Check the item level and that the mods can roll together.', '이 베이스에서는 어떤 방법으로도 목표를 모두 채우지 못했어요. 아이템 레벨과 모드끼리 함께 붙을 수 있는지 확인하세요.'],
  rcTotal: ['Average cost per finished item', '완성 1개당 평균 비용'], rcTries: ['about {n} tries', '약 {n}번 시도'], rcMethod: ['Method', '방법'],
  rcOthers: ['Other methods', '다른 방법'], rcTiers: ['Goals came out at', '목표 티어 결과'],
  rcPerTry: ['per try', '시도당'], rcDone: ['to finish', '완성 확률'], rcCertain: ['certain', '확정'], rcCost: ['{c} per item', '완성 1개당 {c}'],
  rcOk: ['{x} → step {n}', '{x} → {n}단계'], rcOkDone: ['{x} → finished', '{x} → 완성'], rcFail: ['{x} ({p}) → step {n}', '{x} ({p}) → {n}단계'],
  rcBonus: ['Adds a goal {p} of the time', '{p} 확률로 목표 추가'], rcEach: ['Each Exalt adds a goal {p} of the time', '엑잘티드 1개가 목표를 붙일 확률 {p}'], rcAnnul: ['{n} annuls per item on average', '아이템당 평균 소멸 {n}번'],
  rcAvg: ['avg {q}', '평균 {q}개'], rcTick: ['Done', '완료'], rcClear: ['Clear ticks', '체크 지우기'],
  rcPrev: ['Item after this step', '이 단계 후 아이템'], rcPrevCap: ['An example from the simulation; your rolls will differ.', '시뮬레이션 중 한 예시예요. 실제 결과는 달라요.'], rcPrevNone: ['Pick a step to see the item after it.', '단계를 누르면 그 뒤의 아이템을 보여줘요.'],
  rcNeed: ['Currency for one finished item (average)', '완성 1개에 드는 화폐 (평균)'],
  rcAi: ['The step-by-step AI found a cheaper route', '단계별 AI가 더 싼 경로를 찾았어요'], rcAiP: ['It decides each step from the result of the last one, so there is no fixed recipe. One run of it:', '매 단계 결과를 보고 다음 수를 정해서 고정된 레시피가 없어요. 한 번의 예시:'],
  rcWB: ['Open on the workbench', '작업대에서 열기'],
  rvH: ['Buy or craft?', '살까, 만들까?'], rvP: ['Paste an item you are thinking of buying. The simulator works out what crafting the same mods would cost and compares it with the price.', '사려는 아이템을 붙여넣으세요. 같은 모드를 직접 만들 때 비용을 계산해서 가격과 비교해 드려요.'],
  rvTxtL: ['Item text (Ctrl+C on the item in game, or "Copy item" on the trade site)', '아이템 텍스트 (게임에서 아이템에 Ctrl+C, 또는 거래소의 "아이템 복사")'],
  rvPriceL: ['Asking price', '판매 가격'], rvUnitL: ['Currency', '화폐'], rvGo: ['Compare', '비교하기'], rvEx: ['Try an example', '예시로 해보기'],
  rvHowH: ['How it works', '이렇게 동작해요'],
  rvHow1: ['Every explicit mod on the item becomes a goal, at its tier or better (change "Tier needed" to relax that).', '아이템의 모든 모드를 그 티어 이상으로 목표로 삼아요("필요한 티어"로 완화할 수 있어요).'],
  rvHow2: ['Each crafting method is simulated from a new base until it reaches every goal, and the cheapest one wins.', '각 제작 방법을 새 베이스부터 목표를 모두 채울 때까지 시뮬레이션해서 가장 싼 방법을 골라요.'],
  rvHow3: ['If the price is lower than the crafting cost, buy it. Otherwise you get the recipe.', '가격이 제작 비용보다 싸면 사는 게 이득이고, 아니면 레시피를 드려요.'],
  rvNeed: ['Paste the item text first.', '먼저 아이템 텍스트를 붙여넣으세요.'], rvBad: ['That text does not look like an item. Copy it again with Ctrl+C on the item.', '아이템 텍스트로 읽히지 않아요. 아이템에서 Ctrl+C로 다시 복사해 주세요.'],
  rvNoGoals: ['No mods to craft were found on this item.', '이 아이템에서 만들 모드를 찾지 못했어요.'],
  rvBuy: ['Buy it', '사세요'], rvCraft: ['Craft it', '만드세요'], rvNoPrice: ['Crafting cost', '제작 비용'],
  rvBuyP: ['Crafting these mods costs about <b>{c}</b> on average, {x}× the asking price of <b>{p}</b>.', '이 모드를 직접 만들면 평균 <b>{c}</b>로, 판매가 <b>{p}</b>의 {x}배예요.'],
  rvCraftP: ['Crafting these mods costs about <b>{c}</b> on average, less than the asking price of <b>{p}</b>. The recipe is below.', '이 모드를 직접 만들면 평균 <b>{c}</b>로, 판매가 <b>{p}</b>보다 싸요. 레시피는 아래에 있어요.'],
  rvNoPriceP: ['Crafting these mods costs about <b>{c}</b> on average. Enter the asking price to get a verdict.', '이 모드를 직접 만들면 평균 <b>{c}</b>예요. 판매가를 넣으면 결론도 알려드려요.'],
  rvGoals: ['Goals read from the item', '아이템에서 읽은 목표'], rvBase: ['Crafted from: a new {b}, item level {l}', '제작 기준: 새 {b}, 아이템 레벨 {l}'],
  rvUm: ['{n} line(s) not recognised and left out: {x}', '인식하지 못해 뺀 줄 {n}개: {x}'],
  rcShare: ['Copy share link', '공유 링크 복사'], rcCopied: ['Link copied. Anyone who opens it gets this recipe built for them.', '링크를 복사했어요. 링크를 연 사람에게 같은 레시피가 만들어져요.'],
  rcShareL: ['Share link', '공유 링크'], rcShared: ['Opened from a shared link: building the same recipe…', '공유 링크로 열었어요. 같은 레시피를 만드는 중…'], rcShareBad: ['This share link is broken or for a base this version does not know.', '공유 링크가 깨졌거나, 이 버전이 모르는 베이스예요.'],
  rcVerdictShared: ['Asking price from the link: {p}', '링크에 담긴 판매가: {p}'],
  helpH: ['Help', '도움말'], helpP: ['What every currency does, and how the simulator models the game.', '화폐별 설명과 시뮬레이터가 게임을 어떻게 재현하는지예요.'],
});

// ---------- share links (1.8.1): #/recipe?s=<base64url JSON> holds game, base, item level, cluster enchant, goals, seed, price ----------
const b64e = str => btoa(unescape(encodeURIComponent(str))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64d = str => decodeURIComponent(escape(atob(str.replace(/-/g, '+').replace(/_/g, '/'))));
function shareCode(r, item, price) {
  const o = { v: 1, g: r.game, b: item.base.name, l: item.ilvl, t: r.targets.map(x => [x.key, x.tmax == null ? r.tmax : x.tmax]), s: r.seed };
  if (item.cj) o.c = item.cj; if (price != null) o.p = +price.toPrecision(4);
  return b64e(JSON.stringify(o));
}
function shareURL(code) {
  const l = location; const here = /^https?:$/.test(l.protocol) && !/claude|anthropic|localhost|127\.0\.0\.1/.test(l.hostname);
  return (here ? l.origin + l.pathname : 'https://yjch0.github.io/poe-craft-simulator/') + '#/recipe?s=' + code;
}
function labelFor(game, key, tm) {
  const [type, gen] = key.split('|'); const top = C.DB[game].modList.filter(m => m.type === type && m.gen === gen).sort((a, b) => b.req - a.req)[0];
  return top ? top.text.split('\n')[0] + (tm < 99 ? ` (T${tm}+)` : '') : key;
}
let shareDone = '';
async function openShare(code) {
  if (code === shareDone) return; shareDone = code;
  let o; try { o = JSON.parse(b64d(code)); } catch (e) { o = null; }
  const ok = o && o.v === 1 && C.DB[o.g] && C.DB[o.g].bases.some(b => b.name === o.b) && Array.isArray(o.t) && o.t.length;
  if (!ok) { $('rcOut').innerHTML = `<p class="msg err">${esc(t('rcShareBad'))}</p>`; return; }
  if (o.g !== S.game) A.setGame(o.g);
  S.item = C.newItem(o.g, o.b, o.l, [], o.c); S.hist = [];
  S.targets = o.t.map(([key, tm]) => ({ key, tmax: tm, label: labelFor(o.g, key, tm) }));
  A.renderTargets(); A.renderPool(); A.render(); setup();
  $('rcOut').innerHTML = `<p class="note">${esc(t('rcShared'))}</p>`;
  await runRecipe({ seed: o.s, price: o.p });
}

// ---------- routes ----------
const OLD = { simHero: 'home', bench: 'bench', aiTools: 'ai', poolSec: 'mods', marketSec: 'prices', helpSec: 'help' };
const pages = () => [...document.querySelectorAll('.page')];
function route() {
  const h = location.hash; let r = (h.match(/^#\/(\w*)/) || [])[1];
  if (r == null) r = OLD[h.slice(1)] || 'home'; if (!r) r = 'home';
  if (!pages().some(p => p.dataset.page === r)) r = 'home';
  for (const p of pages()) p.hidden = p.dataset.page !== r;
  for (const a of document.querySelectorAll('.nav a')) a.classList.toggle('on', a.dataset.route === r);
  const on = document.querySelector('.nav a.on'); if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  if (!/[?&]s=/.test(h) || !shareDone) window.scrollTo(0, 0);
  if (r === 'recipe') { setup(); const q = (h.match(/[?&]s=([\w-]+)/) || [])[1]; if (q) openShare(q); }
  if (r === 'reverse') fillUnits();
  if (r === 'home' && typeof window.dispatchEvent === 'function') window.dispatchEvent(new Event('resize'));   // the simulation canvas sizes itself on resize
}
window.addEventListener('hashchange', route);

// ---------- shared helpers ----------
const CUR = {}; let curGame = null;
function curName(k) {
  if (!ko()) return k;
  if (S.game !== curGame) { curGame = S.game; for (const id in C.A) { const a = C.A[id]; if (a.game === S.game && a.en && a.ko) CUR[a.en] = a.ko; } for (const o of C.OMENS2 || []) CUR['Omen of ' + o[2]] = '징조: ' + o[1]; }
  return CUR[k] || (k === 'Base item' ? '베이스 아이템' : k);
}
const unit = () => (S.game === 'poe1' ? 'chaos' : 'ex');
function money(divs) {
  const dv = P.divine(S.game); const base = divs * dv;
  if (divs >= 1) return `${divs >= 100 ? Math.round(divs).toLocaleString() : divs.toFixed(divs >= 10 ? 1 : 2)} div`;
  return `${base >= 10 ? Math.round(base) : base.toFixed(base >= 1 ? 1 : 2)} ${unit()}${divs >= 0.05 ? ` · ${divs.toFixed(2)} div` : ''}`;
}
const pct = x => (x >= 0.995 ? '100%' : x >= 0.1 ? (x * 100).toFixed(0) + '%' : x >= 0.001 ? (x * 100).toFixed(1) + '%' : (x * 100).toFixed(2) + '%');
function prog(id) { const el = $(id); el.hidden = false; const i = el.firstElementChild; i.style.width = '0'; return { set: p => { i.style.width = (p * 100).toFixed(0) + '%'; }, done: () => { el.hidden = true; } }; }
function modsList(it) { return it.mods.filter(m => m.id).map(m => `<li>${esc(C.modText(it, m))}</li>`).join(''); }
function tierLabel(tm) { return tm >= 99 ? t('anyTier') : tm === 1 ? 'T1' : t('tWithin', { n: tm }); }

// ---------- recipe page: setup ----------
function setup() {
  const it = S.item; if (!it) return;
  const nmB = it.base.name; const cls = I.CLS_KO && ko() ? (I.CLS_KO[it.base.cls] || it.base.cls) : (I.CLS_EN[it.base.cls] || it.base.cls);
  $('rcItem').innerHTML = `<b>${esc(nmB)}</b><div class="sub">${esc(cls)} · ${esc(t('ilvl'))} ${it.ilvl}${it.rarity !== 'normal' ? ' · ' + esc(t(it.rarity + 'R')) : ''}</div>${it.mods.length ? `<ul>${modsList(it)}</ul>` : ''}`;
  $('rcTargets').innerHTML = S.targets.length ? S.targets.map(x => `<button class="chip on" data-x="${esc(x.key)}">${esc(x.label)} ✕</button>`).join('') : `<span class="note">${esc(t('noTargets'))}</span>`;
  const src = $('autoTier'); if (src) { $('rcTier').innerHTML = src.innerHTML; $('rcTier').value = src.value; }
}
$('rcTargets').onclick = e => { const b = e.target.closest('[data-x]'); if (!b) return; S.targets = S.targets.filter(x => x.key !== b.dataset.x); A.renderTargets(); A.renderPool(); };
$('rcTier').onchange = () => { const src = $('autoTier'); src.value = $('rcTier').value; src.dispatchEvent(new Event('change')); };
$('rcPasteA').onclick = () => $('impA').click();
$('rcPasteB').onclick = () => $('impB').click();
A.on(k => { if (!$('rcItem')) return; if (document.querySelector('.page[data-page="recipe"]:not([hidden])')) setup(); if (k === 'static' || k === 'game') { fillUnits(); if (LAST.r) LAST.render(); } });

// ---------- recipe rendering (recipe page and reverse page share it) ----------
const LAST = { r: null, el: null, render: () => {} };
const ticks = new Set();
function stepActs(s) {
  return s.actions.filter(a => a[1] > 0.005).map(([k, q], i) => `${i ? '<span class="plus">+</span>' : ''}<span class="a">${ic(k, 22)}${esc(curName(k))}${Math.abs(q - 1) > 0.02 ? ` <span class="q">${esc(t('rcAvg', { q: q < 10 ? q.toFixed(2) : Math.round(q).toLocaleString() }))}</span>` : ''}</span>`).join(' ');
}
function stepHTML(r, s, sig) {
  const okTxt = L(s.ok); const failP = 1 - s.odds;
  let odds, sub;
  if (s.kind === 'regal' || s.kind === 'bench' || s.kind === 'flux') { odds = t('rcCertain'); sub = ''; }
  else if (s.kind === 'exalt') { odds = pct(s.odds); sub = t('rcDone'); }
  else { odds = pct(s.odds); sub = t('rcPerTry'); }
  const note = L(s.note).replace('{b}', pct(s.bonus || 0)).replace('{t}', Math.round(1 / Math.max(1e-9, s.odds)).toLocaleString());
  const br = [];
  if (okTxt) br.push(`<span class="ok">${esc(s.okTo === 'done' ? t('rcOkDone', { x: okTxt }) : t('rcOk', { x: okTxt, n: s.okTo }))}</span>`);
  if (s.fail && s.odds < 0.995) br.push(`<span class="no2">${esc(t('rcFail', { x: L(s.fail), p: pct(failP), n: s.failTo }))}</span>`);
  if (s.kind === 'regal' && s.bonus) br.push(`<span class="info">${esc(t('rcBonus', { p: pct(s.bonus) }))}</span>`);
  if (s.kind === 'exalt' && s.each) br.push(`<span class="info">${esc(t('rcEach', { p: pct(s.each) }))}</span>`);
  if (s.kind === 'exalt' && s.annuls > 0.01) br.push(`<span class="info">${esc(t('rcAnnul', { n: s.annuls.toFixed(2) }))}</span>`);
  const k = sig + ':' + s.n;
  return `<article class="step${ticks.has(k) ? ' done' : ''}" data-step="${s.n}" id="rcs-${s.n}">
    <div class="no"><span>${s.n}</span></div>
    <div class="acts">${stepActs(s)}</div>
    <div class="odds"><b>${esc(odds)}</b><small>${esc(sub)}</small><div class="c">${esc(t('rcCost', { c: money(s.cost) }))}</div></div>
    <p class="txt">${esc(note)}</p>
    <div class="br">${br.join('')}</div>
    <label class="tick"><input type="checkbox" data-tick="${esc(k)}"${ticks.has(k) ? ' checked' : ''}>${esc(t('rcTick'))}</label>
  </article>`;
}
function needRows(r) {
  const sum = {}; for (const s of r.steps) for (const [k, q] of (s.avg || [])) sum[k] = (sum[k] || 0) + q;
  const rows = Object.entries(sum).map(([k, q]) => ({ k, q, sub: q * P.price(S.game, k) })).filter(x => x.q > 0.005).sort((a, b) => b.sub - a.sub);
  const dv = P.divine(S.game);
  return `<table><tr><th></th><th class="n">${ko() ? '개수' : 'Qty'}</th><th class="n">${ko() ? '비용' : 'Cost'}</th></tr>${rows.map(x => `<tr><td>${ic(x.k, 18)}${esc(curName(x.k))}${P.isEst(S.game, x.k) ? ' <span class="est">*</span>' : ''}</td><td class="n">${x.q < 10 ? x.q.toFixed(2) : Math.round(x.q).toLocaleString()}</td><td class="n">${esc(money(x.sub / dv))}</td></tr>`).join('')}</table>`;
}
function tiersLine(r) {
  if (!r.tiers) return '';
  return r.targets.map((tg, i) => { const h = r.tiers[i] || {}; const n = Object.values(h).reduce((a, b) => a + b, 0) || 1; const best = Object.keys(h).map(Number).sort((a, b) => a - b); const t1 = (h[1] || 0) / n; return `${esc(tg.label.replace(/ \(T\d+\+\)$/, ''))}: T1 ${pct(t1)}${best.length && best[best.length - 1] > 1 ? `, ${ko() ? '최저' : 'worst'} T${best[best.length - 1]}` : ''}`; }).join(' · ');
}
function renderRecipe(r, el, extra) {
  LAST.r = r; LAST.el = el; LAST.render = () => renderRecipe(r, el, extra);
  if (r.impossible) { el.innerHTML = `${extra && extra.head || ''}<p class="msg err">${esc(t('rcImpossible'))}</p>`; return; }
  const sig = r.method.id + '|' + r.targets.map(x => x.key).join(',');
  const verdict = extra && extra.verdict ? extra.verdict(r) : '';
  el.innerHTML = `${extra && extra.head || ''}${verdict}
  <div class="rc-sum">
    <div class="lbl">${esc(t('rcTotal'))}</div>
    <div class="big">${esc(money(r.totalDiv))}</div>
    ${extra && extra.share ? `<div class="share"><button class="btn sm" data-share="1">${esc(t('rcShare'))}</button><input class="shl" readonly aria-label="${esc(t('rcShareL'))}" value="${esc(extra.share)}"></div>` : ''}
    <div class="meta"><b>${esc(L(r.method))}</b><br>${esc(t('rcTries', { n: Math.round(r.tries).toLocaleString() }))} · ${esc(r.targets.every(x => x.tmax != null) ? r.targets.map(x => x.tmax < 99 ? 'T' + x.tmax + '+' : t('anyTier')).join(' / ') : tierLabel(r.tmax))}${r.others.length ? `<br>${esc(t('rcOthers'))}: ${r.others.map(o => `${esc(L(o))} ${esc(money(o.totalDiv))}`).join(' · ')}` : ''}${r.tiers ? `<br>${esc(t('rcTiers'))}: ${tiersLine(r)}` : ''}</div>
  </div>
  ${r.ai ? `<section class="card ai rc-ai"><h3>${esc(t('rcAi'))} · ${esc(money(r.ai.totalDiv))}</h3><p class="note">${esc(t('rcAiP'))}</p><ol>${r.ai.trace.map(x => `<li>${esc(curName(x))}</li>`).join('')}</ol></section>` : ''}
  <div class="rc-body">
    <nav class="rc-nav">${r.steps.map(s => `<button data-go="${s.n}" class="${ticks.has(sig + ':' + s.n) ? 'done' : ''}"><span class="num">${s.n}</span>${esc(curName(s.actions[0] ? s.actions[s.kind === 'magic' && s.actions.length > 1 ? 1 : 0][0] : ''))}</button>`).join('')}<button class="clr" data-clr="1">${esc(t('rcClear'))}</button></nav>
    <div class="steps2">${r.steps.map(s => stepHTML(r, s, sig)).join('')}</div>
    <aside class="rc-prev"><section class="card"><h3>${esc(t('rcPrev'))}</h3><div class="rc-pv"></div><p class="cap">${esc(t('rcPrevCap'))}</p></section>
      <section class="card rc-more"><h3>${esc(t('rcNeed'))}</h3>${needRows(r)}</section></aside>
  </div>`;
  const pv = el.querySelector('.rc-pv');
  const show = n => {
    const s = r.steps.find(x => x.n === n); el.querySelectorAll('.step').forEach(x => x.classList.toggle('on', +x.dataset.step === n)); el.querySelectorAll('.rc-nav [data-go]').forEach(x => x.classList.toggle('on', +x.dataset.go === n));
    let it = s && s.item; if (!it) for (let i = n; i >= 1 && !it; i--) { const z = r.steps.find(x => x.n === i); it = z && z.item; }
    pv.innerHTML = it ? `<div class="tipstage">${A.tipHTML(it, { adv: true })}</div>` : `<p class="note">${esc(t('rcPrevNone'))}</p>`;
  };
  el.onclick = e => {
    const tk = e.target.closest('[data-tick]'); if (tk) { const k = tk.dataset.tick; if (tk.checked) ticks.add(k); else ticks.delete(k); const st = tk.closest('.step'); st.classList.toggle('done', tk.checked); const nb = el.querySelector(`.rc-nav [data-go="${st.dataset.step}"]`); if (nb) nb.classList.toggle('done', tk.checked); return; }
    if (e.target.closest('[data-clr]')) { for (const k of [...ticks]) if (k.startsWith(sig + ':')) ticks.delete(k); renderRecipe(r, el, extra); return; }
    const go = e.target.closest('[data-go]'); if (go) { const n = +go.dataset.go; show(n); const st = $('rcs-' + n); if (st) st.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    const st = e.target.closest('.step'); if (st && !e.target.closest('label')) show(+st.dataset.step);
    const wb = e.target.closest('[data-wb]'); if (wb && extra && extra.toBench) extra.toBench();
    if (e.target.closest('[data-share]')) { const inp = el.querySelector('.shl'); inp.select(); const done = () => { const m = el.querySelector('.share'); m.dataset.ok = t('rcCopied'); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(extra.share).then(done, () => { try { document.execCommand('copy'); done(); } catch (x) {} }); else { try { document.execCommand('copy'); done(); } catch (x) {} } }
    if (e.target.classList && e.target.classList.contains('shl')) e.target.select();
  };
  show(r.steps.length ? r.steps[r.steps.length - 1].n : 1);
}

// ---------- recipe page: run ----------
async function runRecipe(o = {}) {
  if (!S.targets.length) { $('rcOut').innerHTML = `<p class="msg err">${esc(t('rcNoGoal'))}</p>`; return; }
  const it = S.item, tm = +$('autoTier').value || 99; const p = prog('rcProg'); $('rcGo').disabled = true;
  if (!o.seed) $('rcOut').innerHTML = `<p class="note">${esc(t('rcBusy'))}</p>`;
  try {
    await new Promise(z => setTimeout(z, 30));
    const seed = o.seed || ((Math.random() * 0x7fffffff) | 0) + 1; C.setSeed(seed);
    const r = await window.Recipe.build(it, S.targets, tm, { onProgress: p.set, price: o.price }); r.seed = seed;
    const share = shareURL(shareCode(r, it, o.price));
    const verdict = o.price != null ? rr => { const c = rr.ai ? rr.ai.totalDiv : rr.totalDiv; return `<p class="note">${esc(t('rcVerdictShared', { p: money(o.price) }))}</p>` + verdictHTML(c, o.price); } : null;
    renderRecipe(r, $('rcOut'), { share, verdict });
  } catch (e) { console.error(e); $('rcOut').innerHTML = `<p class="msg err">${esc(e.message)}</p>`; }
  finally { p.done(); $('rcGo').disabled = false; }
}
$('rcGo').onclick = () => runRecipe();

function verdictHTML(c, pd) {
  if (pd == null) return `<div class="verdict craft"><span class="vh">${esc(t('rvNoPrice'))}</span><span class="vp">${t('rvNoPriceP', { c: esc(money(c)) })}</span></div>`;
  return c > pd ? `<div class="verdict buy"><span class="vh">${esc(t('rvBuy'))}</span><span class="vp">${t('rvBuyP', { c: esc(money(c)), p: esc(money(pd)), x: (c / pd) >= 10 ? Math.round(c / pd).toLocaleString() : (c / pd).toFixed(1) })}</span></div>`
    : `<div class="verdict craft"><span class="vh">${esc(t('rvCraft'))}</span><span class="vp">${t('rvCraftP', { c: esc(money(c)), p: esc(money(pd)) })}</span></div>`;
}

// ---------- reverse page ----------
function fillUnits() {
  const g = S.game; const cur = $('rvUnit').value;
  const opts = g === 'poe1' ? [['chaos', ko() ? '카오스' : 'Chaos'], ['div', ko() ? '디바인' : 'Divine']] : [['ex', ko() ? '엑잘티드' : 'Exalted'], ['chaos', ko() ? '카오스' : 'Chaos'], ['div', ko() ? '디바인' : 'Divine']];
  $('rvUnit').innerHTML = opts.map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join('');
  if (opts.some(o => o[0] === cur)) $('rvUnit').value = cur;
  if (document.activeElement !== $('rvSlack')) A.syncSlack();
}
function priceDiv(game, v, u) {
  if (!(v > 0)) return null; const dv = P.divine(game);
  if (u === 'div') return v; if (u === 'chaos') return v * P.price(game, 'Chaos Orb') / dv; return v * P.price(game, 'Exalted Orb') / dv;
}
const EX = {
  poe2: `Item Class: Rings\nRarity: Rare\nBehemoth Gyre\nAmethyst Ring\n--------\nItem Level: 82\n--------\n+8% to Chaos Resistance (implicit)\n--------\n{ Prefix Modifier "Blue" (Tier: 2) }\n+158 to maximum Mana\n{ Suffix Modifier "of the Goliath" (Tier: 3) }\n+25 to Strength\n{ Suffix Modifier "of the Walrus" (Tier: 4) }\n+28% to Cold Resistance`,
  poe1: `Item Class: Rings\nRarity: Rare\nDire Loop\nTwo-Stone Ring\n--------\nItem Level: 84\n--------\n+16% to Cold and Lightning Resistances (implicit)\n--------\n{ Prefix Modifier "Rotund" (Tier: 4) }\n+65 to maximum Life\n{ Suffix Modifier "of the Volcano" (Tier: 3) }\n+38% to Fire Resistance`,
};
$('rvEx').onclick = () => { $('rvTxt').value = EX[S.game]; $('rvPrice').value = S.game === 'poe1' ? 20 : 3; fillUnits(); $('rvUnit').value = S.game === 'poe1' ? 'chaos' : 'ex'; };
$('rvGo').onclick = async () => {
  const txt = $('rvTxt').value; const msg = $('rvMsg'); msg.className = 'msg'; msg.textContent = '';
  if (!txt.trim()) { msg.textContent = t('rvNeed'); msg.className = 'msg err'; return; }
  const res = window.ItemText.build(txt, S.game);
  if (res.err) { msg.textContent = t('rvBad'); msg.className = 'msg err'; return; }
  if (res.game !== S.game) { A.setGame(res.game); fillUnits(); }
  const slack = $('rvSlack').value || '0'; S.slack = slack; A.syncSlack();
  const goals = window.ItemText.targetsFrom(res).map(x => { const y = Object.assign({}, x, { t0: x.tmax, base: x.label.replace(/ \(T\d+\+\)$/, '') }); y.tmax = slack === 'any' ? 99 : y.t0 + +slack; y.label = y.base + (y.tmax < 99 ? ` (T${y.tmax}+)` : ''); return y; });
  if (!goals.length) { msg.textContent = t('rvNoGoals'); msg.className = 'msg err'; return; }
  const g = res.game; const base = C.newItem(g, res.item.base.name, res.item.ilvl, res.item.infl, res.item.cj);
  const pd = priceDiv(g, parseFloat($('rvPrice').value), $('rvUnit').value);
  const p = prog('rvProg'); $('rvGo').disabled = true; $('rvOut').innerHTML = `<p class="note">${esc(t('rcBusy'))}</p>`;
  const head = `<div class="rv-item"><div class="tipstage">${A.tipHTML(res.item, { adv: true })}</div><div><h3 class="chiplbl">${esc(t('rvGoals'))}</h3><ul class="goals">${goals.map(x => `<li>${esc(x.base)}<span class="t">${x.tmax < 99 ? 'T' + x.tmax + '+' : esc(t('anyTier'))}</span></li>`).join('')}</ul>
    <p class="note">${esc(t('rvBase', { b: res.item.base.name, l: res.item.ilvl }))}</p>${res.unmatched.length ? `<p class="note">${esc(t('rvUm', { n: res.unmatched.length, x: res.unmatched.slice(0, 3).join(' · ') }))}</p>` : ''}
    <div class="toolbar"><button class="btn sm" data-wb="1">${esc(t('rcWB'))}</button></div></div></div>`;
  const toBench = () => { S.item = C.clone(base); S.item.base = base.base; S.hist = []; S.targets = goals; A.renderTargets(); A.renderPool(); A.render(); location.hash = '#/bench'; };
  try {
    await new Promise(z => setTimeout(z, 30));
    const rvSeed = ((Math.random() * 0x7fffffff) | 0) + 1; C.setSeed(rvSeed);
    const r = await window.Recipe.build(base, goals, 99, { onProgress: p.set, price: pd });
    r.seed = rvSeed;
    renderRecipe(r, $('rvOut'), { head, toBench, share: shareURL(shareCode(r, base, pd)), verdict: rr => rr.impossible ? '' : verdictHTML(rr.ai ? rr.ai.totalDiv : rr.totalDiv, pd) });
  } catch (e) { console.error(e); $('rvOut').innerHTML = `<p class="msg err">${esc(e.message)}</p>`; }
  finally { p.done(); $('rvGo').disabled = false; }
};

// first route once the data has loaded (the loading screen covers the page until then)
const wait = setInterval(() => { if (!$('loading') && S.item) { clearInterval(wait); A.applyStatic(); fillUnits(); route(); } }, 60);
})();

// What's new (1.8.2): the version history shown on the Help page, and a notice for returning visitors listing
// what changed since the version they last opened. The last seen version is kept in localStorage
// ('poecraft.seenVer'); a visitor with no stored version but other saved settings is treated as coming from 1.8.1
// or older, since the key did not exist before.
(function () {
'use strict';
const A = window.App; if (!A) return;
const { I, esc } = A; const $ = id => document.getElementById(id);
const ko = () => I.lang === 'ko';

// Newest first. Only changes a player would notice.
const LOG = [
  { v: '1.8.2', d: '2026-12-19', meta: true,
    en: ['This "What\'s new" notice and the version history on the Help page.'],
    ko: ['이 "새로운 점" 안내와 도움말 페이지의 버전 기록.'] },
  { v: '1.8.1', d: '2026-12-19',
    en: ['Share a recipe as a link: "Copy share link" under the total cost. Whoever opens it gets the same base, goals and verdict.'],
    ko: ['레시피를 링크로 공유: 총 비용 아래 "공유 링크 복사". 링크를 연 사람에게 같은 베이스, 목표, 판정이 다시 계산됩니다.'] },
  { v: '1.8.0', d: '2026-12-18',
    en: ['The site is split into pages: Home, Buy or craft?, Recipe, Workbench, Mods, AI tools, Prices, Help (menu at the top).',
         'New Recipe page: the cheapest method broken into steps, with the odds, cost and what to do on failure at each step.',
         'New "Buy or craft?" page: paste an item from the trade site, enter the asking price, and get a verdict.',
         'New look; works on phones.'],
    ko: ['사이트를 페이지로 나눴습니다: 홈, 살까 만들까, 레시피, 작업대, 모드, AI 도구, 시세, 도움말 (위쪽 메뉴).',
         '새 레시피 페이지: 가장 싼 방법을 단계별로, 단계마다 성공 확률·비용·실패 시 할 일과 함께 보여줍니다.',
         '새 "살까 만들까" 페이지: 거래소 아이템을 붙여넣고 판매가를 입력하면 판정을 내립니다.',
         '새 디자인, 휴대폰 화면 지원.'] },
  { v: '1.7.2', d: '2026-12-15',
    en: ['PoE2: a fresh base now costs 0.05 ex by default (was 1 ex), and you can set it under "Price of a fresh base". Costs for cheap goals are far lower.'],
    ko: ['PoE2: 새 베이스 기본 가격을 1 ex → 0.05 ex로 바꾸고, "새 베이스 1개 가격"에서 직접 정할 수 있게 했습니다. 쉬운 목표의 비용이 크게 줄었습니다.'] },
  { v: '1.7.1', d: '2026-12-12',
    en: ['PoE2 1.0 currency rules: fluxes change one random resistance mod each; Essence of the Breach\'s mod is fractured; Fracturing Orb needs 4 non-crafted mods.'],
    ko: ['PoE2 1.0 화폐 규칙: 플럭스는 저항 모드 하나를 무작위로 바꿈, 균열 에센스 모드는 분열됨, 분열의 오브는 제작 모드가 아닌 모드 4개 필요.'] },
  { v: '1.7.0', d: '2026-12-12',
    en: ['PoE2 1.0 data (Conquerors of Wraeclast): daggers, swords and traps, new shield types.',
         'Reforging: Forgemarks and the Reforging Bench, including Bloodvials; the AI uses them too.'],
    ko: ['PoE2 1.0 데이터 (Conquerors of Wraeclast): 단검, 검, 덫, 새 방패 종류.',
         '재련: 단조 표식과 재련 작업대, 피의 약병 포함. AI도 사용합니다.'] },
  { v: '1.6.14', d: '2026-12-12',
    en: ['The AI and the repeat methods plan with resistance fluxes (e.g. chaos resistance goals got much cheaper).'],
    ko: ['AI와 반복 방법이 저항 플럭스를 계획에 넣습니다 (예: 카오스 저항 목표가 훨씬 싸짐).'] },
  { v: '1.6.13', d: '2026-12-12',
    en: ['PoE2 resistance fluxes (Blazing, Chilling, Crackling, Void) on the workbench.'],
    ko: ['PoE2 저항 플럭스 (작열, 냉각, 번개, 공허)를 작업대에 추가.'] },
  { v: '1.6.12', d: '2026-12-08',
    en: ['PoE1: the step-by-step method rerolls magic items with Alteration and bench-crafts the last goal — about 5× cheaper on tested listings.'],
    ko: ['PoE1: 단계별 방법이 변화의 오브로 마법 아이템을 다시 굴리고 마지막 목표를 작업대로 제작 — 시험한 매물에서 약 5배 저렴.'] },
];

const cmp = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); return 0; };
const CUR = LOG[0].v;
const T = {
  h: ['What\'s new', '새로운 점'], since: ['Changed since your last visit ({v})', '지난 방문({v}) 이후 바뀐 점'],
  first: ['Changed in recent versions', '최근 버전에서 바뀐 점'], all: ['Full version history', '전체 버전 기록'],
  ok: ['Got it', '확인'], hist: ['Version history', '버전 기록'],
};
const tx = (k, o) => { let s = T[k][ko() ? 1 : 0]; for (const n in o || {}) s = s.replace('{' + n + '}', o[n]); return s; };
const items = e => (ko() ? e.ko : e.en).map(s => `<li>${esc(s)}</li>`).join('');
const block = e => `<div class="wn-v"><b>${esc(e.v)}</b> <span>${esc(e.d)}</span></div><ul>${items(e)}</ul>`;

let seen = null, returning = false;
try {
  seen = localStorage.getItem('poecraft.seenVer');
  if (!seen) for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('poecraft.')) { returning = true; break; } }
} catch (e) {}
const save = () => { try { localStorage.setItem('poecraft.seenVer', CUR); } catch (e) {} };
// Returning visitors without a stored version are shown what came since 1.7.2 (the 1.8 rebuild and later).
const from = seen || (returning ? '1.7.2' : null);
const news = () => (from && cmp(CUR, from) > 0 ? LOG.filter(e => !e.meta && cmp(e.v, from) > 0) : []);

let bar = null;
function renderBar() {
  const n = news(); if (!n.length) { if (bar) bar.remove(); bar = null; return; }
  if (!bar) { bar = document.createElement('section'); bar.className = 'wn'; bar.setAttribute('aria-label', 'What\'s new'); document.querySelector('main').prepend(bar); }
  bar.innerHTML = `<div class="wn-h"><h2>${esc(tx('h'))} · ${esc(CUR)}</h2><p>${esc(seen ? tx('since', { v: seen }) : tx('first'))}</p></div>
    <div class="wn-b">${n.map(block).join('')}</div>
    <div class="wn-f"><a href="#/help" id="wnAll">${esc(tx('all'))}</a><button class="btn sm pri" id="wnOk">${esc(tx('ok'))}</button></div>`;
  $('wnOk').onclick = () => { save(); seen = CUR; bar.remove(); bar = null; };
  $('wnAll').onclick = () => { save(); seen = CUR; bar.remove(); bar = null; setTimeout(() => { const d = $('wnHist'); if (d) { d.open = true; d.scrollIntoView({ block: 'start' }); } }, 50); };
}
function renderHist() {
  const host = document.querySelector('#helpSec .cols'); if (!host) return;
  let card = $('wnCard');
  if (!card) { card = document.createElement('section'); card.className = 'card tool'; card.id = 'wnCard'; host.prepend(card); }
  card.innerHTML = `<details id="wnHist"><summary>${esc(tx('hist'))}</summary><div class="wn-b">${LOG.map(block).join('')}</div></details>`;
}
function renderAll() { renderBar(); renderHist(); }
if (!from) save();   // a first visit has nothing to compare with
renderAll();
if (A.on) A.on(k => { if (k === 'static') renderAll(); });
window.Changes = { LOG, current: CUR };
})();

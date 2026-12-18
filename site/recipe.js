// Recipes (1.8.0): turn the simulator's answer into numbered steps, each with its odds, its cost per finished item and
// where to go when it fails. The engine already knows the cheapest way; this only measures each stage of it.
//   Recipe.build(item, targets, tmax, { onProgress, budgetMs, price }) -> recipe
//   recipe = { game, method: {id, en, ko}, total (base unit per finished item), tries, p, steps: [...], tiers, ai, verdict }
//   step = { n, kind, actions: [[currency, qty]], odds, okTo, failTo, failP, cost, avg, note: {en, ko}, item }
(function (root) {
'use strict';
const C = root.Craft, EV = root.EV, A = root.Advisor, P = root.Prices;
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
const tick = () => new Promise(r => setTimeout(r, 0));
const cl = it => { const w = C.clone(it); w.base = it.base; return w; };
const run = (w, id, om) => { C.A[id].run(w, { omens: new Set(om || []) }); return [[C.A[id].en, 1]]; };
const fresh = w => { const n = C.newItem(w.game, w.base.name, w.ilvl, w.infl, w.cj); const b = w.base; for (const k of Object.keys(w)) delete w[k]; Object.assign(w, n); w.base = b; return [['Base item', 1]]; };

// the repeat methods a recipe can be built from (the same families the app's cost card offers)
function methods(item, targets, tmax) {
  const g = item.game, L = [];
  const add = (id, en, ko, kind, attempt, extra) => L.push(Object.assign({ id, en, ko, kind, attempt }, extra || {}));
  if (g === 'poe2') {
    add('p2st', 'Staged: Transmute + Augment → Regal → Exalt (annul when blocked)', '단계식: 변환 + 확장 → 제왕 → 엑잘티드 (막히면 소멸)', 'staged', w => EV.stagedTry(w, targets, tmax), { opt: {} });
    add('p2st0', 'Staged: Transmute + Augment → Regal → Exalt', '단계식: 변환 + 확장 → 제왕 → 엑잘티드', 'staged', w => EV.stagedTry(w, targets, tmax, { repair: 0 }), { opt: { repair: 0 } });
    add('p2al', 'New base → Orb of Alchemy, repeat', '새 베이스 → 연금술의 오브 반복', 'loop', w => [...fresh(w), ...run(w, 'p2_alch')], { acts: [['Base item', 1], ['Orb of Alchemy', 1]] });
    add('p2ta', 'New base → Transmute + Augment, repeat', '새 베이스 → 변환 + 확장 반복', 'loop', w => [...fresh(w), ...run(w, 'p2_trans'), ...run(w, 'p2_aug')], { acts: [['Base item', 1], ['Orb of Transmutation', 1], ['Orb of Augmentation', 1]], magicOnly: true });
  } else {
    add('st', 'Staged: Alteration until a goal shows → Regal → Exalt, bench the last one', '단계식: 목표가 나올 때까지 변화 → 제왕 → 엑잘티드, 마지막은 제작대', 'staged', w => EV.stagedTry(w, targets, tmax), { opt: {} });
    add('st0', 'Staged: Scour → Transmute + Augment → Regal → Exalt', '단계식: 정제 → 변환 + 확장 → 제왕 → 엑잘티드', 'staged', w => EV.stagedTry(w, targets, tmax, { repair: 0, alt: false, bench: false }), { opt: { repair: 0, alt: false, bench: false } });
    add('alch', 'Scour + Alchemy, repeat', '정제 + 연금술 반복', 'loop', w => [...run(w, 'scour'), ...run(w, 'alch')], { acts: [['Orb of Scouring', 1], ['Orb of Alchemy', 1]] });
    add('chaos', 'Chaos Orb, repeat', '카오스 오브 반복', 'loop', w => { if (w.rarity !== 'rare') { if (w.rarity === 'magic') run(w, 'scour'); run(w, 'alch'); } return run(w, 'chaos'); }, { acts: [['Chaos Orb', 1]] });
    add('alt', 'Alteration (+ Augment), repeat', '변화의 오브 (+ 확장) 반복', 'loop', w => { if (w.rarity === 'rare') run(w, 'scour'); if (w.rarity === 'normal') run(w, 'trans'); const c = run(w, 'alt'); if (w.mods.length < 2) try { c.push(...run(w, 'aug')); } catch (e) {} return c; }, { acts: [['Orb of Alteration', 1], ['Orb of Augmentation', 1]], magicOnly: true });
  }
  // a magic item holds at most one prefix and one suffix
  const side = t => t.key.split('|')[1];
  const fitsMagic = targets.filter(t => side(t) === 'p').length <= 1 && targets.filter(t => side(t) === 's').length <= 1;
  return L.filter(m => !m.magicOnly || fitsMagic);
}

// measure every stage of the staged method: how often each step succeeds, what it costs, a sample item after each step
function measureStaged(item, targets, tmax, m, budgetMs, minDone) {
  const S = { tries: 0, hit: 0, regal: 0, regalAdd: 0, rare: 0, exalt: 0, exaltAdd: 0, annul: 0, annulLost: 0, blocked: 0, bench: 0, done: 0, flux: 0, alt: 0 };
  const cost = { base: {}, magic: {}, regal: {}, exalt: {}, annul: {}, bench: {}, flux: {} };
  const addc = (st, cons) => { const o = cost[st] || (cost[st] = {}); for (const [k, q] of cons) o[k] = (o[k] || 0) + q; };
  let story = null; const t0 = now(); const g = item.game;
  while ((S.done < minDone || S.tries < 200) && now() - t0 < budgetMs && S.tries < 400000) {
    const w = cl(item); const snaps = [];
    const on = (ev, info, x) => {
      if (ev === 'use') { addc(info.stage, info.cons); if (info.stage === 'magic' && info.cons.some(c => /Alteration/.test(c[0]))) S.alt++; return; }
      if (ev === 'magic') { if (info.hit) { S.hit++; snaps.push(['magic', cl(x)]); } }
      else if (ev === 'regal') { S.regal++; if (info.added) S.regalAdd++; snaps.push(['regal', cl(x)]); }
      else if (ev === 'rare') S.rare++;
      else if (ev === 'exalt') { S.exalt++; if (info.added) S.exaltAdd++; }
      else if (ev === 'annul') { S.annul++; if (info.lost) S.annulLost++; }
      else if (ev === 'blocked') S.blocked++;
      else if (ev === 'bench') S.bench++;
    };
    // the restart itself (PoE2 new base, PoE1 Scour on a used item) happens in stagedTry before the stages
    let pre = [];
    if (g === 'poe2') pre = fresh(w); else if (w.rarity !== 'normal') pre = run(w, 'scour');
    addc('base', pre); S.tries++;
    let r; try { r = EV.stageFrom(w, targets, tmax, Object.assign({}, m.opt, { on })); } catch (e) { if (!(e instanceof C.CraftErr)) throw e; continue; }
    if (A.metSet(w, targets, tmax).size === targets.length) {
      const fx = A.finishFlux(w, targets, tmax); if (fx.length) { S.flux += fx[0][1]; addc('flux', fx); }
      S.done++; if (!story) { snaps.push(['end', cl(w)]); story = snaps; }
    }
  }
  return { S, cost, story };
}

const div = (game, cons) => EV.costOf(game, Object.fromEntries(cons)) / P.divine(game);
const perDone = (o, d) => Object.entries(o).map(([k, q]) => [k, q / d]);

function stagedSteps(item, targets, tmax, meas) {
  const { S, cost, story } = meas, g = item.game, d = Math.max(1, S.done), p2 = g === 'poe2';
  const snap = k => { const x = story && story.find(s => s[0] === k); return x ? x[1] : null; };
  const steps = []; let n = 0;
  const add = o => { n++; steps.push(Object.assign({ n }, o)); return n; };
  const magicCons = perDone(Object.assign({}, cost.base, cost.magic), d);
  const s1 = add({ kind: 'magic', actions: p2 ? [['Base item', 1], ['Orb of Transmutation', 1], ['Orb of Augmentation', 1]] : (S.alt ? [['Orb of Transmutation', 1], ['Orb of Augmentation', 1], ['Orb of Alteration', S.alt / Math.max(1, S.tries)]] : [['Orb of Scouring', 1], ['Orb of Transmutation', 1], ['Orb of Augmentation', 1]]),
    odds: S.hit / Math.max(1, S.tries), avg: magicCons, cost: div(g, magicCons),
    note: p2 ? { en: 'A white base of the right item level; make it magic with two mods. Keep it only if one of them is a goal mod.', ko: '맞는 아이템 레벨의 노멀 베이스를 마법으로 만들어 모드 2개를 붙여요. 그중 하나가 목표 모드일 때만 다음 단계로 가요.' }
      : (S.alt ? { en: 'Make it magic, then reroll with Alteration (Augment when a slot is free) until a goal mod shows.', ko: '마법 아이템으로 만든 뒤, 목표 모드가 나올 때까지 변화의 오브로 다시 굴려요(자리가 비면 확장).' } : { en: 'Clean the item and make it magic with two mods. Keep it only if one of them is a goal mod.', ko: '아이템을 정화하고 마법으로 만들어 모드 2개를 붙여요. 그중 하나가 목표 모드일 때만 다음 단계로 가요.' }),
    ok: { en: 'A goal mod is on it', ko: '목표 모드가 붙음' }, failTo: p2 ? 'restart' : 1, fail: p2 ? { en: 'No goal mod: start over on a new base', ko: '목표 모드 없음: 새 베이스로 다시' } : { en: 'No goal mod: roll again', ko: '목표 모드 없음: 다시 굴림' }, item: snap('magic') });
  const rc = perDone(cost.regal, d);
  add({ kind: 'regal', actions: [['Regal Orb', 1]], odds: 1, avg: rc, cost: div(g, rc), bonus: S.regal ? S.regalAdd / S.regal : 0,
    note: { en: 'Make it rare. The new mod is a goal mod {b} of the time.', ko: '희귀로 바꿔요. 새 모드가 목표 모드일 확률은 {b}예요.' }, ok: { en: 'Rare item', ko: '희귀 아이템' }, item: snap('regal') });
  const ec = perDone(Object.assign({}, cost.exalt, cost.annul), d);
  const omenUse = Object.keys(cost.exalt).filter(k => /^Omen/.test(k));
  const sx = add({ kind: 'exalt', actions: [[p2 ? 'Exalted Orb' : 'Exalted Orb', (cost.exalt['Exalted Orb'] || 0) / d], ...omenUse.map(k => [k, cost.exalt[k] / d]), ...Object.keys(cost.annul).map(k => [k, cost.annul[k] / d])],
    odds: S.done / Math.max(1, S.rare), avg: ec, cost: div(g, ec), each: S.exalt ? S.exaltAdd / S.exalt : 0, annuls: S.annul / d,
    note: p2 ? { en: 'Exalt until every goal is on it. When only prefixes (or only suffixes) are missing, add the Sinistral (Dextral) Exaltation omen. If the open slots can no longer hold the missing goals, annul an unwanted mod of that side (with the Sinistral/Dextral Annulment omen), at most twice.', ko: '목표가 다 붙을 때까지 엑잘티드를 써요. 접두어만(또는 접미어만) 남으면 좌측(우측) 엑잘티드 징조를 함께 써요. 남은 자리에 목표가 더 들어갈 수 없으면 그쪽의 쓸모없는 모드를 소멸해요(좌측/우측 소멸 징조, 최대 2번).' }
      : { en: 'Exalt until every goal is on it. If the open slots can no longer hold the missing goals, annul (at most twice) or start over.', ko: '목표가 다 붙을 때까지 엑잘티드를 써요. 남은 자리에 목표가 더 들어갈 수 없으면 소멸의 오브(최대 2번)를 쓰거나 처음부터 다시 해요.' },
    ok: { en: 'Every goal is on it', ko: '목표가 모두 붙음' }, failTo: 'restart', fail: { en: 'Slots blocked: start over', ko: '자리가 막힘: 처음부터 다시' }, item: snap('end') });
  if (S.bench) { const bc = perDone(cost.bench, d); add({ kind: 'bench', actions: bc, odds: 1, avg: bc, cost: div(g, bc), note: { en: 'The last missing goal comes from the crafting bench.', ko: '마지막 남은 목표는 제작대에서 붙여요.' }, ok: { en: 'Done', ko: '완성' } }); }
  if (S.flux) { const fc = perDone(cost.flux, d); add({ kind: 'flux', actions: fc, odds: 1, avg: fc, cost: div(g, fc), note: { en: 'A flux turns the resistance mods into the resistance you want (one random mod per flux).', ko: '플럭스로 저항 모드를 원하는 저항으로 바꿔요(플럭스 1개당 무작위 모드 1개).' }, ok: { en: 'Done', ko: '완성' } }); }
  steps.forEach(s => { if (s.okTo == null) s.okTo = s.n < steps.length ? s.n + 1 : 'done'; if (s.failTo === 'restart') s.failTo = 1; });
  return steps;
}

function loopSteps(item, targets, tmax, m, rep) {
  const g = item.game; const avg = (rep.rows || []).map(r => [r.k, r.avg]);
  return [{ n: 1, kind: 'loop', actions: m.acts.map(([k, q]) => [k, q]), odds: rep.p, avg, cost: rep.total / P.divine(g), okTo: 'done', failTo: 1,
    note: { en: 'Repeat until every goal is on the item. Each try is independent: about {t} tries on average.', ko: '목표가 모두 붙을 때까지 반복해요. 매번 독립 시도이고, 평균 약 {t}번 걸려요.' },
    ok: { en: 'Every goal is on it', ko: '목표가 모두 붙음' }, fail: { en: 'Try again', ko: '다시 시도' } }];
}

async function build(item, targets, tmax = 99, o = {}) {
  const g = item.game, prog = o.onProgress || (() => {}), budget = o.budgetMs || 900;
  if (!targets.length) throw new Error('no targets');
  const ms = methods(item, targets, tmax); const est = [];
  for (let i = 0; i < ms.length; i++) {
    prog(0.05 + 0.45 * i / ms.length); await tick();
    let r; try { r = EV.repeat(item, targets, ms[i].attempt, { tmax, minHits: 30, budgetMs: budget }); } catch (e) { if (!(e instanceof C.CraftErr)) throw e; r = null; }
    if (r && r.ok && r.p > 0) est.push([ms[i], r]);
  }
  if (!est.length) return { game: g, impossible: true, targets };
  est.sort((a, b) => a[1].total - b[1].total);
  const [best, rep] = est[0];
  // does the step-by-step advisor beat the method? (it rarely does from a fresh base; when it does, show its route)
  prog(0.55); await tick();
  let ai = null;
  if (o.ai !== false) {
    const fb = { p: rep.p, consume: Object.entries(rep.perTry), label: best.en, tiers: rep.tiers };
    try {
      ai = await EV.policy(item, targets, { tmax, runs: o.aiRuns || 8, maxSteps: 30, lookahead: true, priceCap: false, fallback: fb, trace: true, keepRuns: true, traceLabel: c => c.labelEn || c.id, onProgress: p => prog(0.55 + 0.3 * p) });
    } catch (e) { ai = null; }
  }
  const aiBetter = ai && ai.ok && ai.total < rep.total * 0.9 && (ai.runsOut || []).some(r => r.ok && !r.viaLoop && !r.stopped);
  prog(0.88); await tick();
  let steps;
  if (best.kind === 'staged') steps = stagedSteps(item, targets, tmax, measureStaged(item, targets, tmax, best, o.measureMs || 1500, 60));
  else steps = loopSteps(item, targets, tmax, best, rep);
  prog(1);
  const dv = P.divine(g);
  // for a staged recipe the step costs are measured on their own sample: show their sum, so the steps add up to the total
  const total = best.kind === 'staged' ? steps.reduce((a, s) => a + s.cost, 0) * dv : rep.total;
  const out = { game: g, targets, tmax, method: { id: best.id, en: best.en, ko: best.ko, kind: best.kind }, total, totalDiv: total / dv, p: rep.p, tries: 1 / rep.p, tiers: rep.tiers, rows: rep.rows, steps,
    others: est.slice(1, 4).map(([m, r]) => ({ id: m.id, en: m.en, ko: m.ko, totalDiv: r.total / dv })) };
  if (aiBetter) {
    const ex = (ai.runsOut || []).find(r => r.ok && !r.viaLoop && r.trace && r.trace.length);
    out.ai = { totalDiv: ai.total / dv, trace: ex ? ex.trace.slice(0, 20) : [], rows: ai.rows };
  }
  if (o.price != null) { const pd = o.price; out.verdict = { priceDiv: pd, craftDiv: aiBetter ? ai.total / dv : out.totalDiv, buy: (aiBetter ? ai.total / dv : out.totalDiv) > pd }; }
  return out;
}

root.Recipe = { build, methods };
})(typeof window !== 'undefined' ? window : globalThis);

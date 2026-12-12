// ===== Next-currency advisor: Monte Carlo one-step lookahead =====
(function (root) {
'use strict';
const C = root.Craft;

// rough cost rank 1 (dirt cheap) … 5 (expensive) — for beginners, not market prices
const COST1 = { trans: 1, alt: 1, aug: 1, regal: 2, alch: 2, chaos: 2, exalt: 4, annul: 4, scour: 1, divine: 4, fracture: 5, vchaos: 4, vexalt: 4, f_aug: 3, f_regal: 3, f_exalt: 4 };
function cost2(id) {
  if (/^p2_(trans|aug)$/.test(id)) return 1; if (/^p2_(trans|aug)g$/.test(id)) return 2; if (/^p2_(trans|aug)p$/.test(id)) return 3;
  if (/^p2_(regal|chaos|exalt)$/.test(id)) return 2; if (/^p2_(regal|chaos|exalt)g$/.test(id)) return 3; if (/^p2_(regal|chaos|exalt)p$/.test(id)) return 4;
  if (id === 'p2_alch') return 1; if (id === 'p2_annul') return 3; if (id === 'p2_fracture') return 4;
  if (/_ess_Lesser_/.test(id)) return 1; if (/_ess_N_/.test(id)) return 2; if (/_ess_Greater_/.test(id)) return 3; if (/_ess_Perfect_|_ess_C_/.test(id)) return 4;
  if (/_bone_Gnawed/.test(id)) return 2; if (/_bone_Preserved/.test(id)) return 3; if (/_bone_Ancient/.test(id)) return 4;
  if (/alloy/.test(id)) return 4; return 3;
}
const OMEN_COST = 1.5;

function famKey(mod) { return mod.type + '|' + mod.gen; }
// A mod outside the natural ladder (bench craft and other special sources) has no tier of its own:
// rank it by its rolled value against the natural tiers of the same stat, so a bench craft only meets the tiers it reaches.
const eqCache = {};
function equivTier(it, mod, m) {
  const d = C.DB[it.game]; const key = it.game + '|' + it.base.name + '|' + mod.type + '|' + mod.gen;
  let nat = eqCache[key];
  if (!nat) { const tags = C.itemTags(it); nat = eqCache[key] = d.modList.filter(x => x.type === mod.type && x.gen === mod.gen && x.id !== mod.id && x.dom !== mod.dom && x.ranges && x.ranges[0] && C.baseWeight(x, tags) > 0).sort((a, b) => b.req - a.req); }
  if (!nat.length || !mod.ranges || !mod.ranges[0]) return null;
  const [lo, hi] = mod.ranges[0]; const f = m && m.r && m.r[0] != null ? m.r[0] : 0.5; const v = lo + f * (hi - lo);
  const i = nat.findIndex(x => Math.min(x.ranges[0][0], x.ranges[0][1]) <= v);
  return { t: i < 0 ? nat.length + 1 : i + 1, n: nat.length, equiv: true };
}
// PoE2 resistance fluxes (1.6.14): when a goal is a resistance that a flux produces (e.g. chaos resistance from Void Flux)
// and no goal would be converted by that flux, a fire/cold/lightning resistance mod counts as the mod it becomes after the
// flux. Finishing such an item costs one flux, applied by finishFlux (policy, repeat methods, estimates).
const FX = { on: true }; const fluxFam = {}, fluxMap = {}, planCache = new Map();
function fluxTables(game) {
  if (fluxFam[game]) return fluxFam[game];
  const d = C.DB[game]; const T = fluxFam[game] = {};
  for (const [, , to] of (C.FLUX || [])) {
    const conv = new Set(), prod = new Set(), map = fluxMap[game + '|' + to] = {};
    for (const m of d.modList) { const t = C.fluxTarget(game, m, to); if (t) { map[m.id] = t.id; conv.add(famKey(m)); prod.add(famKey(t)); } }
    T[to] = { conv, prod };
  }
  return T;
}
function fluxPlan(game, targets) {
  if (game !== 'poe2' || !FX.on || !C.FLUX) return null;
  const k = targets.map(t => t.key).join(','); if (planCache.has(k)) return planCache.get(k);
  const T = fluxTables(game); let best = null, bestN = 0;
  for (const [, , to] of C.FLUX) {
    const { conv, prod } = T[to]; if (targets.some(t => conv.has(t.key))) continue;
    const n = targets.filter(t => prod.has(t.key)).length; if (n > bestN) { bestN = n; best = { to, id: 'p2_flux_' + to.toLowerCase(), map: fluxMap[game + '|' + to] }; }
  }
  planCache.set(k, best); return best;
}
function metRaw(it, targets, tmax, map) {
  const d = C.DB[it.game]; const s = new Set();
  for (const m of it.mods) {
    if (!m.id) continue; const id = map && map[m.id] || m.id; const mod = d.mods[id]; const k = famKey(mod);
    const tg = targets.find(t => t.key === k); if (!tg) continue;
    const lim = tg.tmax != null ? tg.tmax : tmax;
    const tr = C.tierOf(it, mod) || equivTier(it, mod, id === m.id ? m : { r: m.r }); if (!tr || tr.t <= lim) s.add(k);
  }
  return s;
}
function metSet(it, targets, tmax, raw) {
  const pl = !raw && (it.rarity === 'magic' || it.rarity === 'rare') && !it.corrupted && fluxPlan(it.game, targets);
  if (pl && it.mods.some(m => m.id && pl.map[m.id])) return metRaw(it, targets, tmax, pl.map);
  return metRaw(it, targets, tmax, null);
}
// the item meets every goal only after a flux: apply it and return what it used ([] when no flux is needed)
function finishFlux(w, targets, tmax) {
  const pl = fluxPlan(w.game, targets); if (!pl || !w.mods.some(m => m.id && pl.map[m.id])) return [];
  // 1.0: each flux turns one random eligible mod, so use fluxes until the goals are met (at most one per convertible mod)
  let n = 0;
  while (metRaw(w, targets, tmax, null).size < targets.length && w.mods.some(m => m.id && pl.map[m.id]) && n < 6) {
    try { C.A[pl.id].run(w, { omens: new Set() }); n++; } catch (e) { if (!(e instanceof C.CraftErr)) throw e; break; }
  }
  return n ? [[C.A[pl.id].en, n]] : [];
}
// mod families that are on the item but not wanted
// state value: targets met + credit for open slots on the sides where unmet targets live
function stateValue(it, targets, tmax) {
  const met = metSet(it, targets, tmax); let v = met.size;
  const cap = it.rarity === 'normal' ? 1 : C.maxAff(it);
  for (const side of ['p', 's']) {
    const needN = targets.filter(t => !met.has(t.key) && t.key.endsWith('|' + side)).length; if (!needN) continue;
    const free = Math.max(0, cap - it.mods.filter(m => m.side === side).length);
    v += 0.35 * Math.min(needN, free);
  }
  return v;
}
function junk(it, targets) { const d = C.DB[it.game]; const pl = fluxPlan(it.game, targets); return it.mods.filter(m => m.id && !m.frac && !targets.some(t => t.key === famKey(d.mods[m.id]) || (pl && pl.map[m.id] && t.key === famKey(d.mods[pl.map[m.id]])))); }

function mk(id, label, cost, run, info, extra) { return Object.assign({ id, label, cost, run }, info || {}, extra || {}); }
function actCand(id, omens = []) {
  const a = C.A[id]; if (!a) return null;
  const om = C.OMENS2.filter(o => omens.includes(o[0]));
  const label = a.ko + (om.length ? ' + ' + om.map(o => '징조: ' + o[1]).join(' + ') : '');
  const base = a.game === 'poe1' ? (COST1[id] || 3) : cost2(id);
  const consume = [[a.en, 1], ...om.map(o => ['Omen of ' + o[2], 1])];
  return mk(id + (omens.length ? '+' + omens.join('+') : ''), label, base + omens.length * OMEN_COST,
    w => a.run(w, { omens: new Set(omens) }), { kind: 'action', actId: id, omens, consume, labelEn: a.en + (om.length ? ' + ' + om.map(o => 'Omen of ' + o[2]).join(' + ') : ''), labelKo: label }, { en: a.en });
}

function candidates(it, targets, S) {
  const g = it.game; const d = C.DB[g]; const out = [];
  const need = targets.filter(t => !metSet(it, targets, S.tmax).has(t.key));
  const needSides = new Set(need.map(t => t.key.split('|')[1]));
  const push = c => c && out.push(c);
  if (g === 'poe1') {
    ['trans', 'alt', 'aug', 'regal', 'alch', 'chaos', 'exalt', 'annul', 'scour', 'f_aug', 'f_regal', 'f_exalt', 'vchaos', 'fracture'].forEach(id => push(actCand(id)));
    // Recombinator / Awakener's Orb with the item saved in Stash B (it.slotB): used at most once, B is consumed
    if (it.slotB) for (const id of ['recomb', 'awaken']) { const a = C.A[id]; if (!a) continue;
      out.push(mk(id + ':B', `${a.en} with the Stash B item`, 8, w => { const B = w.slotB; delete w.slotB; const ctx = { slot: B }; a.run(w, ctx); if (ctx.replace) { const out = ctx.replace; for (const k of Object.keys(w)) delete w[k]; Object.assign(w, out); } },
        { kind: 'combine', actId: id, consume: [[a.en, 1]], labelEn: `${a.en} with the Stash B item`, labelKo: `${a.ko} (보관함 B 아이템 사용)` })); }
    // Veiled Exalted, Eldritch orbs (side chosen by the dominant eldritch implicit), conqueror/Shaper/Elder Exalts for the item's influences
    ['vexalt', 'eld_chaos', 'eld_exalt', 'eld_annul'].forEach(id => push(actCand(id)));
    if (!(it.infl || []).length) for (const tag of d.infl[it.base.cls] || []) {
      const k = tag.split('_').pop(); if (need.some(t => d.modList.some(m => famKey(m) === t.key && m.sw.some(([tg, w]) => tg === tag && w > 0)))) push(actCand('inf_' + k));
    }
    // Harvest beasts: add a suffix and remove a random prefix (or the reverse)
    for (const id of ['beast_lynx', 'beast_wolf']) { const a = C.A[id]; if (!a) continue; const beasts = a.beasts || [];
      out.push(mk(id, a.en, 4, w => a.run(w, {}), { kind: 'beast', actId: id, consume: beasts.map(b => [b, 1]), labelEn: `${a.en} (${beasts.join(', ')})`, labelKo: `야수: ${a.ko}` })); }
    // Beastcraft imprint: on a magic item whose mods are all targets, imprint, Regal, and restore the imprint until the
    // Regal adds a target. One beast + one Regal per try (restoring uses the imprint up), 1/p tries on average, where p is
    // the exact chance that a Regal adds a needed family at the wanted tier. The outcome is the Regal conditioned on a hit.
    if (it.rarity === 'magic' && need.length && it.mods.length && !it.mods.some(m => m.frac) && C.A.imprint && !junk(it, targets).length) {
      const a = C.A.imprint, beasts = a.beasts || [];
      const r = C.clone(it); r.base = it.base; r.rarity = 'rare'; const P = C.pool(r);
      const hits = P.filter(e => { const tg = need.find(t => t.key === famKey(e.m)); if (!tg) return false; const tr = C.tierOf(r, e.m); return !tr || tr.t <= (tg.tmax != null ? tg.tmax : S.tmax); });
      const tot = P.reduce((s, e) => s + e.w, 0), hw = hits.reduce((s, e) => s + e.w, 0), p = tot ? hw / tot : 0;
      if (p >= 0.005) {
        const n = 1 / p, tries = n < 10 ? n.toFixed(1) : Math.round(n);
        out.push(mk('imp:regal', 'Imprint + Regal Orb until a target', 5, w => {
          a.run(w, {}); w.rarity = 'rare';
          let x = C.rnd() * hw, e = hits[hits.length - 1]; for (const h of hits) { x -= h.w; if (x < 0) { e = h; break; } }
          w.mods.push({ id: e.m.id, side: e.m.gen, r: e.m.ranges.map(() => C.rnd()) });
        }, { kind: 'beast', actId: 'imprint', pTry: p, consume: [...beasts.map(b => [b, n]), ['Regal Orb', n]],
          labelEn: `Imprint (${beasts.join(', ')}) + Regal Orb, restore until the Regal adds a target (~${tries} tries)`, labelKo: `야수: 각인 (${beasts.join(', ')}) + 제왕의 오브, 목표가 붙을 때까지 복원 반복 (약 ${tries}회)` }));
      }
    }
    // essences whose guaranteed mod is one of the needed families (best tier per family)
    const cls = it.base.cls; const best = {};
    for (const e of d.ess) { const mid = e[3][cls]; const mod = mid && d.mods[mid]; if (!mod) continue; const k = famKey(mod); if (!need.some(t => t.key === k)) continue; if (!best[k] || e[1] > best[k][1]) best[k] = e; }
    for (const e of Object.values(best)) out.push(mk('ess:' + e[0], e[0], e[1] >= 7 ? 4 : e[1] >= 6 ? 3 : 2, w => C.applyPoe1Essence(w, e), { kind: 'ess', ess: e[0], consume: [[e[0], 1]] }));
    // fossils pushing the needed tags
    const ntags = new Set(); for (const t of need) { const m = d.modList.find(x => famKey(x) === t.key); if (m) m.itags.forEach(x => ntags.add(x)); }
    for (const f of d.fos) { if (Object.keys(f.p).some(t => ntags.has(t)) && !Object.keys(f.q).some(t => ntags.has(t))) out.push(mk('fos:' + f.n, f.n + ' + Primitive Chaotic Resonator', 3, w => C.applyFossils(w, [f]), { kind: 'fos', fos: [f.n], consume: [[f.n, 1], ['Primitive Chaotic Resonator', 1]] })); }
    for (const [t, ko] of C.HARVEST_TAGS) if (ntags.has(t)) out.push(mk('hv:' + t, `Horticrafting: reforge with ${t}`, 3, w => C.harvestReforge(w, t), { kind: 'hv', tag: t, consume: C.harvestCost('tag', t), labelKo: `하베스트 ${ko} 재련` }));
    // bench craft exactly a needed family (deterministic)
    const bo = C.benchOptions(it);
    const seen = new Set();
    for (const o of bo.slice().sort((a, b) => b.mod.req - a.mod.req)) { const k = famKey(o.mod); const tg = need.find(t => t.key === k); if (!tg || seen.has(k)) continue; if (o.mod.req > it.ilvl) continue;
      /* skip if even a perfect bench roll misses the target tier */ { const eq = equivTier(it, o.mod, { r: [1] }); if (eq && eq.t > (tg.tmax != null ? tg.tmax : S.tmax)) continue; } seen.add(k); out.push(mk('bench:' + o.mod.id, `Bench: ${o.mod.text.replace(/\n/g, ' / ')}`, 1, w => C.benchCraft(w, o.mod.id), { kind: 'bench', mid: o.mod.id, note: o.cost, consume: root.Prices ? root.Prices.parseCost(o.cost) : [], labelKo: `벤치 제작: ${o.mod.text.replace(/\n/g, ' / ')}` })); }
    // metacraft: lock the side whose mods are all finished targets, then reroll the other side
    // (Chaos, Scouring, or a Horticrafting reforge with a needed tag). The lock is a crafted mod on the other side,
    // so it needs a free slot there and no other crafted mod; it is rerolled away with that side.
    if (it.rarity === 'rare' && need.length && !it.mods.some(m => m.crafted)) {
      const met = metSet(it, targets, S.tmax); const P = root.Prices;
      for (const side of ['p', 's']) {
        const other = side === 'p' ? 's' : 'p';
        const mine = it.mods.filter(m => m.side === side && m.id && !m.frac);
        if (!mine.length || mine.some(m => !met.has(famKey(d.mods[m.id])))) continue;   // junk on this side: a lock would keep it
        if (!need.some(t => t.key.endsWith('|' + other))) continue;                     // nothing left to find on the other side
        if (it.mods.filter(m => m.side === other).length >= C.maxAff(it, other)) continue; // no room for the lock craft
        const word = side === 'p' ? 'Prefix' : 'Suffix', n = mine.length;
        const re = n <= 2 ? new RegExp('^' + n + ' ' + word + ' Modifiers? cannot be changed', 'i') : new RegExp('^' + word + ' Modifiers cannot be changed', 'i');
        const lk = C.benchOptions(it).find(o => re.test(o.mod.text)); if (!lk) continue;
        const lockCost = P ? P.parseCost(lk.cost) : [];
        const otherTags = new Set(); for (const t of need) if (t.key.endsWith('|' + other)) { const m = d.modList.find(x => famKey(x) === t.key); if (m) m.itags.forEach(x => otherTags.add(x)); }
        const sideKo = side === 'p' ? '접두사' : '접미사', sideEn = side === 'p' ? 'prefixes' : 'suffixes';
        const add = (id, en, ko, run, consume) => out.push(mk('lock' + side + ':' + id, `Lock ${sideEn} + ${en}`, 6, w => { C.benchCraft(w, lk.mod.id); run(w); }, { kind: 'lock', consume: [...lockCost, ...consume], labelEn: `Bench: lock ${sideEn} (${lk.cost}) + ${en}`, labelKo: `제작대: ${sideKo} 고정 (${lk.cost}) + ${ko}` }));
        add('chaos', 'Chaos Orb', '카오스 오브', w => C.A.chaos.run(w, {}), [['Chaos Orb', 1]]);
        add('scour', 'Orb of Scouring', '정제의 오브', w => C.A.scour.run(w, {}), [['Orb of Scouring', 1]]);
        for (const [t, ko] of C.HARVEST_TAGS) if (otherTags.has(t)) add('hv:' + t, `Horticrafting reforge (${t})`, `하베스트 ${ko} 재련`, w => C.harvestReforge(w, t), C.harvestCost('tag', t));
      }
    }
    // removing a bench craft only helps when it blocks a slot a target needs
    if (it.mods.some(m => m.crafted && !metSet(it, targets, S.tmax).has(famKey(d.mods[m.id])))) push(actCand('bench_rm'));
  } else {
    for (const s of ['', 'g', 'p']) { push(actCand('p2_trans' + s)); push(actCand('p2_aug' + s)); push(actCand('p2_regal' + s)); push(actCand('p2_chaos' + s)); push(actCand('p2_exalt' + s)); }
    push(actCand('p2_alch'));
    // PoE2 has no Scour: when an item is full of junk, buying a fresh base and alching it again is often far cheaper than omens
    if (it.mods.length) out.push(mk('restart', 'New base + Orb of Alchemy', 1, w => { const nb = C.newItem(w.game, w.base.name, w.ilvl, w.infl, w.cj); for (const k of Object.keys(w)) delete w[k]; Object.assign(w, nb); C.A.p2_alch.run(w, { omens: new Set() }); },
      { kind: 'restart', consume: [['Base item', 1], ['Orb of Alchemy', 1]], labelEn: 'New base + Orb of Alchemy', labelKo: '새 베이스 + 연금술' }));
    // omen variants aimed at the missing side
    for (const s of ['', 'g', 'p']) {
      if (needSides.has('p')) { push(actCand('p2_exalt' + s, ['sin_exalt'])); push(actCand('p2_regal' + s, ['sin_coro'])); }
      if (needSides.has('s')) { push(actCand('p2_exalt' + s, ['dex_exalt'])); push(actCand('p2_regal' + s, ['dex_coro'])); }
    }
    const jk = junk(it, targets);
    if (jk.some(m => m.side === 'p')) { push(actCand('p2_chaos', ['sin_eras'])); push(actCand('p2_annul', ['sin_annul'])); }
    if (jk.some(m => m.side === 's')) { push(actCand('p2_chaos', ['dex_eras'])); push(actCand('p2_annul', ['dex_annul'])); }
    push(actCand('p2_annul')); push(actCand('p2_chaos', ['whittling']));
    if (it.mods.some(m => m.desec)) push(actCand('p2_annul', ['light']));
    push(actCand('p2_fracture'));
    // 1.0 Reforging: mark every unwanted mod on a side that still needs a target, reforge at the bench (marks → random fractured mods)
    if (C.FORGE && it.rarity === 'rare' && !it.mods.some(m => m.frac)) {
      for (const f of C.FORGE) {
        if (f[3] !== 'f') continue; const ok = new Set(C.forgeTargets(it, f[0])); if (!ok.size) continue;
        const idx = it.mods.map((m, i) => i).filter(i => ok.has(i) && needSides.has(it.mods[i].side) && jk.includes(it.mods[i]));
        if (!idx.length) continue;
        out.push(mk('forge:' + f[0], `${f[1]} ×${idx.length} + Reforging Bench`, 4, w => { for (const i of idx) C.forgeMark(w, f[0], i); C.reforge(w); },
          { kind: 'forge', consume: [[f[1], idx.length]], labelEn: `${f[1]} on ${idx.length} unwanted mod${idx.length > 1 ? 's' : ''} + Reforging Bench`, labelKo: `${f[2]} ×${idx.length} (불필요한 모드에 낙인) + 재련 작업대` }));
      }
    }
    // Breach catalysts on jewellery: build quality of a needed tag, then Exalt with Omen of Catalysing Exaltation
    if (['Ring', 'Amulet'].includes(it.base.cls) && it.rarity === 'rare' && it.mods.length < C.maxTotal(it)) {
      const tagsNeeded = new Set(); for (const t of need) { const m = d.modList.find(x => famKey(x) === t.key && (x.dom === 'i' || x.dom === 's')); if (m) m.itags.forEach(x => tagsNeeded.add(x)); }
      const cap = C.qualityCap(it);
      for (const [n, ko, tag] of C.CATA) {
        if (!tagsNeeded.has(tag)) continue;
        const have = it.quality && it.quality.tag === tag ? it.quality.val : 0; const k = Math.max(0, cap - have);
        out.push(mk('cata:' + tag, `${n} Catalyst ×${k} + Catalysing Exaltation`, 5, w => { w.quality = { tag, val: cap }; C.A.p2_exalt.run(w, { omens: new Set(['cata_exalt']) }); },
          { kind: 'cata', consume: [...(k ? [[n + ' Catalyst', k]] : []), ['Omen of Catalysing Exaltation', 1], ['Exalted Orb', 1]], labelEn: `${n} Catalyst ×${k} (${cap}% quality) + Exalted Orb with Omen of Catalysing Exaltation`, labelKo: `${ko} 촉매 ×${k} (품질 ${cap}%) + 엑잘티드 + 촉매화 승격 징조` }));
      }
    }
    // essences / alloys that hit a needed family
    for (const a of Object.values(C.A)) {
      if (a.game !== 'poe2' || !a.essSpec) continue;
      const ms = C.essMatch(it, a.essSpec); if (!ms.some(m => need.some(t => t.key === famKey(m)))) continue;
      push(actCand(a.id));
      if (/Perfect|_C_|alloy/.test(a.id)) { if (jk.some(m => m.side === 'p')) push(actCand(a.id, ['sin_crys'])); if (jk.some(m => m.side === 's')) push(actCand(a.id, ['dex_crys'])); }
    }
    for (const a of Object.values(C.A)) if (a.game === 'poe2' && /p2_bone_/.test(a.id)) { push(actCand(a.id)); if (needSides.has('s')) push(actCand(a.id, ['dex_necro'])); if (needSides.has('p')) push(actCand(a.id, ['sin_necro'])); }
  }
  return out;
}

// price-aware cost: 0.3·log10(1 + price as % of a Divine); falls back to the rough rank
let COST_K = 0.8; const COST_LIN = 0.15; // score points per Divine Orb
function costPenalty(game, c) {
  const P = root.Prices; if (!P || !c.consume) return 0.12 * c.cost;
  let v = 0; for (const [k, q] of c.consume) v += q * P.price(game, k);
  const dv = v / P.divine(game);
  // log term keeps cheap orbs comparable; the linear term stops multi-divine omens/orbs being used as if they were nearly free
  return COST_K * Math.log10(1 + dv * 100) + COST_LIN * dv;
}
// Evaluate all candidates (sync). Returns sorted list with stats.
function revealBest(w, targets, tmax) {
  const d = C.DB[w.game];
  for (let guard = 0; guard < 3; guard++) {
    const hi = w.mods.findIndex(m => !m.id && !m.fm); if (hi < 0) return;
    const opt = C.revealOptions(w, hi); if (!opt || !opt.length) { w.mods.splice(hi, 1); continue; }
    const rank = id => { const m = d.mods[id]; const tg = targets.find(t => t.key === famKey(m)); if (!tg) return 99; const tt = C.tierOf(w, m); const t = tt ? tt.t : 1; return t <= (tg.tmax != null ? tg.tmax : tmax) ? t : 50 + t; };
    const best = opt.slice().sort((x, y) => rank(x) - rank(y))[0]; C.reveal(w, hi, best);
  }
}
function evaluateOne(item, targets, tmax, before, v0, c, N, opts = {}) {
  let hitAll = 0, lost = 0, gain = 0, gv = 0, sumMet = 0, hidden = 0, bad = 0, lockJunk = 0, lockT = 0;
  const d = C.DB[item.game]; const hadFrac = item.mods.some(m => m.frac);
  for (let i = 0; i < N; i++) {
    const w = C.clone(item); w.base = item.base;
    try { c.run(w); } catch (e) { bad++; continue; }
    // a bone leaves a hidden (desecrated) mod; in game you then pick one of the revealed options, so score it after that pick
    if (opts.reveal !== false) revealBest(w, targets, tmax);
    const after = metSet(w, targets, tmax);
    if (!hadFrac) { const f = w.mods.find(m => m.frac && m.id); if (f) { const mod = d.mods[f.id]; if (targets.some(t => t.key === mod.type + '|' + mod.gen)) lockT++; else lockJunk++; } }
    if (after.size === targets.length) hitAll++;
    if ([...before].some(k => !after.has(k))) lost++;
    gain += after.size - before.size; sumMet += after.size; gv += stateValue(w, targets, tmax) - v0;
    if (w.mods.some(m => !m.id && !m.fm)) hidden++;
  }
  const n = N - bad || 1;
  const r = { c, pAll: hitAll / n, pLose: lost / n, gain: gain / n, gv: gv / n, met: sumMet / n, pHidden: hidden / n, pLockJunk: lockJunk / n, pLockT: lockT / n };
  // a Recombinator/Awakener merges A with the Stash B item: dropping some of A's mods for B's is not a loss the way an Annulment is
  r.score = r.gv + 2 * r.pAll - (c.kind === 'combine' ? 0 : 1.6) * r.pLose - costPenalty(item.game, c) - 1.5 * r.pLockJunk + 0.5 * r.pLockT + (r.pHidden ? 0.15 * (targets.length - before.size > 0 ? 1 : 0) : 0);
  return r;
}
function prepare(item, targets, tmax) {
  const before = metSet(item, targets, tmax); const v0 = stateValue(item, targets, tmax);
  let cands = candidates(item, targets, { tmax });
  cands = cands.filter(c => { const w = C.clone(item); w.base = item.base; try { c.run(w); return true; } catch (e) { if (e instanceof C.CraftErr) return false; throw e; } });
  return { before, v0, cands };
}
function finish(res, before, targets) {
  res.sort((a, b) => b.score - a.score);
  const done = before.size === targets.length;
  if (done) res.forEach(r => r.score -= 5 * (r.pLose > 0 ? 1 : 0));
  if (done) res.sort((a, b) => b.score - a.score);
  return { before: before.size, total: targets.length, list: res, done };
}
function evaluateSync(item, targets, opts = {}) {
  const tmax = opts.tmax || 99, N = opts.trials || 40; const seed = C.getSeed(); const k0 = COST_K; if (opts.costK != null) COST_K = opts.costK;
  const { before, v0, cands } = prepare(item, targets, tmax);
  const res = cands.map(c => evaluateOne(item, targets, tmax, before, v0, c, N)); COST_K = k0;
  C.setSeed(seed ^ 0x2c1b3c6d);
  return finish(res, before, targets);
}
async function advise(item, targets, opts = {}) {
  const tmax = opts.tmax || 99; const N = opts.trials || 300; const seed = C.getSeed();
  const { before, v0, cands } = prepare(item, targets, tmax);
  const res = []; let done = 0;
  for (const c of cands) {
    res.push(evaluateOne(item, targets, tmax, before, v0, c, N));
    if (++done % 4 === 0 && opts.onProgress) { opts.onProgress(done / cands.length); await new Promise(r => setTimeout(r, 0)); }
  }
  C.setSeed(seed ^ 0x5bd1e995);
  return finish(res, before, targets);
}
function needCount(it, targets, before) { return targets.length - before.size > 0 ? 1 : 0; }

root.Advisor = { advise, evaluateSync, metSet, finishFlux, fluxPlan, FX, stateValue, equivTier, revealBest };
})(typeof window !== 'undefined' ? window : globalThis);

// ===== PoE 1/2 Crafting Engine =====
// Data: G = {bases, mods, ...} per game. Item state is plain JSON so it can be cloned.
(function (root) {
'use strict';

// ---------- RNG (seedable so Hinekora's Lock can foresee) ----------
let _seed = (Date.now() ^ 0x9e3779b9) >>> 0;
function rnd() { _seed = (_seed + 0x6D2B79F5) >>> 0; let t = _seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
function getSeed() { return _seed; }
function setSeed(s) { _seed = s >>> 0; }
function pick(arr) { return arr[Math.floor(rnd() * arr.length)]; }
function wpick(list, wfn) { let tot = 0; for (const x of list) tot += wfn(x); if (tot <= 0) return null; let r = rnd() * tot; for (const x of list) { r -= wfn(x); if (r < 0) return x; } return list[list.length - 1]; }
function clone(o) { return JSON.parse(JSON.stringify(o)); }

// ---------- data prep ----------
const DB = {};
function prep(game, G) {
  const mods = {};
  for (const r of G.mods) {
    const [id, gen, groups, req, text, w, itags, dom, type, name] = r;
    const sw = w ? w.split(',').map(s => { const i = s.lastIndexOf(':'); return [s.slice(0, i), +s.slice(i + 1)]; }) : [];
    mods[id] = { id, gen, groups: groups ? groups.split('|') : [], req, text, sw, itags: itags ? itags.split(',') : [], dom, type, name: name || '', ranges: parseRanges(text) };
  }
  const bases = G.bases.map(b => ({ name: b[0], real: (b[5] && b[5].real) || b[0], cls: b[1], tags: b[2].split(','), lvl: b[3], imps: b[4], props: b[5] || {} }));
  const byCls = {};
  for (const b of bases) (byCls[b.cls] = byCls[b.cls] || []).push(b);
  for (const c in byCls) byCls[c].sort((a, b) => a.lvl - b.lvl || a.name.localeCompare(b.name));
  DB[game] = Object.assign({}, G, { mods, bases, byCls, modList: Object.values(mods), tierCache: {} });
  return DB[game];
}

// Parse "(a-b)" ranges in mod text
function parseRanges(text) {
  const out = []; if (!text) return out;
  const re = /\((-?[\d.]+)-(-?[\d.]+)\)/g; let m;
  while ((m = re.exec(text))) { const a = +m[1], b = +m[2]; const dec = Math.max((m[1].split('.')[1] || '').length, (m[2].split('.')[1] || '').length); out.push([a, b, dec]); }
  return out;
}
function rollFracs(mod, lucky) { return mod.ranges.map(() => lucky ? Math.max(rnd(), rnd()) : rnd()); }

// ---------- item helpers ----------
const INFL_NAMES = { shaper: 'Shaper', elder: 'Elder', crusader: 'Crusader', eyrie: 'Redeemer', basilisk: 'Hunter', adjudicator: 'Warlord' };
function itemTags(it) {
  const d = DB[it.game]; const base = it.base;
  const tags = new Set(base.tags);
  if (it.game === 'poe1' && it.infl && it.infl.length) {
    const it2 = (d.infl[base.cls] || []);
    for (const inf of it.infl) { const t = it2.find(x => x.endsWith('_' + inf)); if (t) tags.add(t); }
  }
  // PoE2 0.5 warping runes: Kolr's Hunt (gloves) adds the marksman tag -> Marksman mods can roll
  if (it.game === 'poe2' && (it.runes || []).includes('kolr') && base.cls === 'Gloves') tags.add('marksman');
  if (it.cj) tags.add(it.cj);
  return tags;
}
// PoE2: public data has only 0/1 weights. Craft of Exile's published weights (sampled from a Bow pool)
// fall with required level: <=45 ~1000, ~48-54 ~600-800, ~60 ~400-480, ~65-72 ~300, ~73-79 ~125-300, 80+ ~25-100.
// Attributes / leech / requirement mods stay flat; local physical % is scarcer at the top.
// Measured PoE2 weights (e.g. poe2db / Krakenbul recombinator data) override the level-curve estimate per mod id.
let W2 = {}, W2META = null;
function setWeights2(table, meta) { W2 = table || {}; W2META = meta || null; for (const g of ['poe2']) { const d = DB[g]; if (d) { d.baseCache = {}; if (d.tierCache) d.tierCache = {}; } } }
// weight table keys: "Class/attr_tag|modId" (e.g. "Gloves/str_dex_armour|IncreasedLife7"), then "Class|modId", then "modId"
function variantKey(base) { const a = (base.tags || []).find(t => /_shield$/.test(t)) || (base.tags || []).find(t => /^(str|dex|int)(_(dex|int))*_armour$/.test(t)); return base.cls + (a ? '/' + a : ''); }
function measured(m, base) { if (!base) return W2[m.id]; const v = W2[variantKey(base) + '|' + m.id]; if (v != null) return v; const c = W2[base.cls + '|' + m.id]; return c != null ? c : W2[m.id]; }
function weightSource(m, base) { return measured(m, base) != null ? 'measured' : 'estimate'; }
function p2w(m, base) {
  const mw = measured(m, base); if (mw != null) return mw;
  if (m.dom === 'D') return 1000;
  if (/^(Strength|Dexterity|Intelligence|AllAttributes|.*Leech.*|LocalAttributeRequirements)$/.test(m.type)) return 1000;
  const r = m.req; let w = r <= 45 ? 1000 : r <= 55 ? 700 : r <= 64 ? 450 : r <= 72 ? 300 : r <= 79 ? 200 : 100;
  if (/LocalPhysicalDamagePercent|GlobalSkillGemLevel|SpellGemsLevel|AttackGemsLevel|MinionGemsLevel/.test(m.type) && r >= 70) w *= 0.25;
  return w;
}
function baseWeight(mod, tags) { for (const [t, w] of mod.sw) if (tags.has(t)) return w; return 0; }
function isJewel(it) { return /Jewel/.test(it.base.cls); }
// PoE1 cluster jewels: the enchant (it.cj, a passive tag such as affliction_maximum_life) decides which mods can roll
function isCluster(it) { return !!(it.base.props && it.base.props.cj); }
function isNotable(m) { return m.dom === 'K' && /^1 Added Passive Skill is /.test(m.text); }
function clusterEnchant(it) { return isCluster(it) ? (it.base.props.cj.find(x => x[0] === it.cj) || it.base.props.cj[0]) : null; }

// ---- base implicit effects and modifier magnitudes ----
// Some bases change the rules: "+1 Prefix Modifier allowed", "100% increased Explicit Modifier magnitudes" (PoE1 Focused/Simplex Amulet),
// "+20% to Maximum Quality" (PoE2 Breach Ring). Mods such as "15% increased Explicit Physical Modifier magnitudes" scale other mods.
const baseFxCache = {};
function baseFx(it) {
  const key = it.game + '|' + it.base.name; if (baseFxCache[key]) return baseFxCache[key];
  const fx = { p: 0, s: 0, magAll: 0, magP: 0, magS: 0, qMax: 0 };
  for (const id of (it.base.imps || [])) {
    const m = DB[it.game].mods[id]; if (!m) continue;
    for (const line of m.text.split('\n')) {
      let x;
      if ((x = line.match(/^([+-]\d+) Prefix Modifiers? allowed/))) fx.p += +x[1];
      else if ((x = line.match(/^([+-]\d+) Suffix Modifiers? allowed/))) fx.s += +x[1];
      else if ((x = line.match(/^(\d+)% increased Explicit Modifier magnitudes/))) fx.magAll += +x[1];
      else if ((x = line.match(/^(\d+)% increased Prefix Modifier magnitudes/))) fx.magP += +x[1];
      else if ((x = line.match(/^(\d+)% increased Suffix Modifier magnitudes/))) fx.magS += +x[1];
      else if ((x = line.match(/^\+(\d+)% to Maximum Quality/))) fx.qMax += +x[1];
    }
  }
  return (baseFxCache[key] = fx);
}
// catalyst quality: a tag ('life'), several tags ('life|mana'), or a side ('prefix' / 'suffix', PoE1 3.27 catalysts)
function qualityApplies(it, mod) {
  const q = it.quality; if (!q || !q.tag || !mod) return false;
  return q.tag.split('|').some(t => t === 'prefix' ? mod.gen === 'p' : t === 'suffix' ? mod.gen === 's' : (mod.itags || []).includes(t));
}
// max quality: 20 + base implicit (Breach Ring) + explicit mods such as Essence of the Breach's "+20% to Maximum Quality"
function qualityCap(it) {
  let x = 20 + baseFx(it).qMax;
  for (const m of it.mods || []) { const mod = m.id && DB[it.game].mods[m.id]; const r = mod && mod.text.match(/^\+(\d+)% to Maximum Quality/m); if (r) x += +r[1]; }
  return x;
}
// multiplier on a mod's values from the base and from "increased Explicit <X> Modifier magnitudes" mods on the item
function magnitudeMul(it, m, mod) {
  if (!mod || mod.dom === 'm' || mod.dom === 'z') return 1;
  const fx = baseFx(it); let pct = fx.magAll + (mod.gen === 'p' ? fx.magP : mod.gen === 's' ? fx.magS : 0);
  for (const o of it.mods || []) {
    if (!o.id || o === m) continue; const om = DB[it.game].mods[o.id]; if (!om || !/Modifier magnitudes/.test(om.text)) continue;
    const R = om.ranges[0] || [0, 0]; const v = R[0] + (R[1] - R[0]) * (o.r && o.r[0] != null ? o.r[0] : 0.5);
    for (const line of om.text.split('\n')) {
      const x = line.match(/increased Explicit (\w+(?: \w+)?) Modifier magnitudes/); if (!x) continue;
      const tag = x[1].toLowerCase(); const tags = mod.itags || [];
      if (tags.includes(tag) || tags.some(t => t.startsWith(tag)) || (tag === 'elemental' && tags.some(t => /fire|cold|lightning|elemental/.test(t)))) pct += v;
    }
  }
  return 1 + pct / 100;
}
function maxAff(it, side) {
  let n = it.rarity === 'magic' ? 1 : it.rarity === 'rare' ? (isJewel(it) ? 2 : 3) : 0;
  // Serle's Triumph: +1 Suffix Modifier allowed (local max mods +1) on the socketed equipment
  if (n && side === 's' && (it.runes || []).includes('serle')) n += 1;
  if (n && it.rarity === 'rare') { const fx = baseFx(it); n = Math.max(0, n + (side === 'p' ? fx.p : fx.s)); }
  return n;
}
function maxTotal(it) { return maxAff(it, 'p') + maxAff(it, 's'); }
function runeKey(it) { return (it.runes || []).filter(r => r === 'kolr').join('') + (it.cj ? '#' + it.cj : ''); }
function explicit(it) { return it.mods; }
function sideCount(it, side) { return it.mods.filter(m => m.side === side).length; }
function M(it, m) { return DB[it.game].mods[m.id]; }
function groupsOn(it) { const s = new Set(); for (const m of it.mods) if (m.id) for (const g of M(it, m).groups) s.add(g); return s; }
function craftedCount(it) { return it.mods.filter(m => m.crafted).length; }
function hasMeta(it, re) { return it.mods.some(m => m.crafted && m.id && re.test(M(it, m).text || '')); }
const META = {
  pfxLock: /^(Prefixes Cannot Be Changed|Prefix Modifiers cannot be changed)/i, sfxLock: /^(Suffixes Cannot Be Changed|Suffix Modifiers cannot be changed)/i,
  noAtk: /Cannot roll Attack Modifiers/i, noCast: /Cannot roll Caster Modifiers/i, three: /Can have up to 3 Crafted Modifiers/i,
  nPfx: /^(\d) Prefix Modifiers? cannot be changed/i, nSfx: /^(\d) Suffix Modifiers? cannot be changed/i,
};
// Which explicit mods are protected from removal by meta-crafts (PoE1)
function protectedSet(it) {
  const p = new Set();
  if (it.game !== 'poe1') return p;
  if (hasMeta(it, META.pfxLock)) it.mods.forEach((m, i) => { if (m.side === 'p') p.add(i); });
  if (hasMeta(it, META.sfxLock)) it.mods.forEach((m, i) => { if (m.side === 's') p.add(i); });
  if (hasMeta(it, META.nPfx) || hasMeta(it, META.nSfx)) it.mods.forEach((m, i) => { if (m.locked) p.add(i); });
  return p;
}

// Tier: rank by required level among same type+side+domain on this base
function tierOf(it, mod) {
  const d = DB[it.game]; const key = it.base.name + runeKey(it) + '|' + [...(it.infl || [])].sort().join('') + '|' + mod.type + '|' + mod.gen + '|' + mod.dom;
  let list = d.tierCache[key];
  if (!list) {
    const tags = itemTags(it);
    list = d.modList.filter(x => x.type === mod.type && x.gen === mod.gen && x.dom === mod.dom && baseWeight(x, tags) > 0).sort((a, b) => b.req - a.req).map(x => x.id);
    d.tierCache[key] = list;
  }
  const i = list.indexOf(mod.id); return i < 0 ? null : { t: i + 1, n: list.length };
}

// ---------- mod pool ----------
// opts: {sides:['p','s'], doms:['i'], minLvl, maxLvl, weightMul(mod)->mult, filter(mod)->bool, ignoreGroups}
function pool(it, opts = {}) {
  const d = DB[it.game]; const tags = itemTags(it);
  // PoE1 jewels and abyss jewels draw from their own mod domain
  const doms = (opts.doms || ['i']).map(x => (x === 'i' && it.game === 'poe1' && isJewel(it)) ? (isCluster(it) ? 'K' : 'J') : (x === 'i' && it.base.cls === 'Trinket') ? 'T' : x);
  const ilvl = opts.maxLvl != null ? Math.min(opts.maxLvl, it.ilvl) : it.ilvl;
  const minL = opts.minLvl || 0;
  const capIt = opts.asRarity ? { rarity: opts.asRarity, base: it.base, runes: it.runes } : it;
  const sides = (opts.sides || ['p', 's']).filter(s => opts.ignoreCap || sideCount(it, s) < maxAff(capIt, s));
  const used = opts.ignoreGroups ? new Set() : groupsOn(it);
  const noAtk = it.game === 'poe1' && hasMeta(it, META.noAtk), noCast = it.game === 'poe1' && hasMeta(it, META.noCast);
  // cluster jewels hold at most 3 / 2 / 1 notables (Large / Medium / Small)
  const noNotable = isCluster(it) && !opts.ignoreCap && it.mods.filter(x => x.id && isNotable(d.mods[x.id])).length >= (/Large/.test(it.base.name) ? 3 : /Medium/.test(it.base.name) ? 2 : 1);
  const out = [];
  // per-base cache of mods that can spawn at all (big speed-up for simulations)
  const ck = it.base.name + runeKey(it) + '|' + [...(it.infl || [])].sort().join(',');
  d.baseCache = d.baseCache || {};
  let bl = d.baseCache[ck];
  if (!bl) { bl = d.baseCache[ck] = []; for (const m of d.modList) { let w0 = baseWeight(m, tags); if (w0 <= 0) continue; if (it.game === 'poe2' && w0 === 1) w0 = p2w(m, it.base); bl.push([m, w0]); } }
  for (const [m, w0] of bl) {
    if (!doms.includes(m.dom) || !sides.includes(m.gen)) continue;
    if (m.req > ilvl) continue;
    if (minL && m.req < minL) continue;
    if (m.groups.some(g => used.has(g))) continue;
    if (noNotable && isNotable(m)) continue;
    if (noAtk && m.itags.includes('attack')) continue;
    if (noCast && m.itags.includes('caster')) continue;
    if (opts.filter && !opts.filter(m)) continue;
    let w = w0;
    if (opts.weightMul) w *= opts.weightMul(m);
    if (w <= 0) continue;
    out.push({ m, w });
  }
  // PoE2 "Perfect" floors are not applied if they would remove a mod family entirely
  if (minL && opts.floorSoft) {
    // re-add lower tiers for families that lost all tiers
    const fams = new Set(out.map(x => x.m.type + x.m.gen));
    const extra = pool(it, Object.assign({}, opts, { minLvl: 0, floorSoft: false })).filter(x => !fams.has(x.m.type + x.m.gen));
    out.push(...extra);
  }
  return out;
}
function addMod(it, mod, extra = {}) {
  const m = Object.assign({ id: mod.id, side: mod.gen, r: rollFracs(mod, extra.lucky) }, extra);
  delete m.lucky;
  it.mods.push(m); return m;
}
function addRandom(it, opts = {}) {
  const p = pool(it, opts); const x = wpick(p, e => e.w);
  if (!x) return null; return addMod(it, x.m, opts.extra || {});
}

// ---------- rarity / counts ----------
function rareCount(it) {
  if (it.game === 'poe2') return 4;
  if (isJewel(it)) return wpick([[3, 13], [4, 7]], x => x[1])[0];
  return wpick([[4, 8], [5, 3], [6, 1]], x => x[1])[0];
}
function keepOnReforge(it) { const prot = protectedSet(it); const kept = it.mods.filter((m, i) => m.frac || prot.has(i)); kept.forEach(m => delete m.locked); return kept; }
function noLocks(it) { need(!hasMeta(it, META.pfxLock) && !hasMeta(it, META.sfxLock) && !hasMeta(it, META.nPfx) && !hasMeta(it, META.nSfx), '접두사/접미사 고정 메타 제작이 있으면 사용할 수 없습니다'); }
function fillRare(it, n, opts = {}) {
  let guard = 0;
  while (it.mods.length < n && guard++ < 20) { if (!addRandom(it, opts)) break; }
}
function rollMagic(it, opts = {}) {
  const r = rnd(); const sides = r < 0.5 ? ['p', 's'] : r < 0.75 ? ['p'] : ['s'];
  for (const s of sides) addRandom(it, Object.assign({}, opts, { sides: [s] }));
  if (!it.mods.length) addRandom(it, opts);
}

// ---------- errors ----------
class CraftErr extends Error {}
function need(c, msg) { if (!c) throw new CraftErr(msg); }
function notCorrupt(it) { need(!it.corrupted, '타락한 아이템은 수정할 수 없습니다'); need(!it.sanctified, '신성화된 아이템은 수정할 수 없습니다'); need(!it.mirrored, '반사된(미러) 아이템은 수정할 수 없습니다'); }
function removable(it, filterFn) {
  const prot = protectedSet(it);
  return it.mods.map((m, i) => ({ m, i })).filter(({ m, i }) => !m.frac && !prot.has(i) && (!filterFn || filterFn(m)));
}
function removeIdx(it, i) { return it.mods.splice(i, 1)[0]; }

// ---------- Eldritch (PoE1) ----------
// Ember/Ichor grant exactly their tier (Lesser 1 … Exceptional 4); Exquisite(5)/Perfect(6) only via Orb of Conflict
const ELD_TIER = { Lesser: [1, 1], Greater: [2, 2], Grand: [3, 3], Exceptional: [4, 4] };
const ELD_NAMES = ['', 'Lesser', 'Greater', 'Grand', 'Exceptional', 'Exquisite', 'Perfect'];
function eldritchDominance(it) {
  const ex = it.imps.find(x => x.eld === 'X'), ea = it.imps.find(x => x.eld === 'E');
  const tx = ex ? ex.etier : 0, te = ea ? ea.etier : 0;
  if (tx > te) return 'X'; if (te > tx) return 'E'; return null;
}

// ---------- Actions ----------
// Each action: {id, game, cat, ko, en, run(it, ctx) }
// ctx: { omens:Set, fossils:[...], ...}
const A = {};
function def(id, game, cat, ko, en, run, extra = {}) { A[id] = Object.assign({ id, game, cat, ko, en, run }, extra); }

// ===== PoE1 basic =====
def('trans', 'poe1', '기본', '변환의 오브', 'Orb of Transmutation', (it) => { notCorrupt(it); need(it.rarity === 'normal', '일반 아이템에만 사용'); it.rarity = 'magic'; it.mods = it.mods.filter(m => m.frac); rollMagic(it); });
def('alt', 'poe1', '기본', '변화의 오브', 'Orb of Alteration', (it) => { notCorrupt(it); need(it.rarity === 'magic', '마법 아이템에만 사용'); it.mods = keepOnReforge(it); rollMagic(it); }, { spam: true });
def('aug', 'poe1', '기본', '확장의 오브', 'Orb of Augmentation', (it) => { notCorrupt(it); need(it.rarity === 'magic', '마법 아이템에만 사용'); need(it.mods.length < 2, '빈 자리가 없습니다'); need(addRandom(it), '추가 가능한 모드 없음'); });
def('regal', 'poe1', '기본', '제왕의 오브', 'Regal Orb', (it) => { notCorrupt(it); need(it.rarity === 'magic', '마법 아이템에만 사용'); it.rarity = 'rare'; addRandom(it); });
def('alch', 'poe1', '기본', '연금술의 오브', 'Orb of Alchemy', (it) => { notCorrupt(it); need(it.rarity === 'normal', '일반 아이템에만 사용'); it.rarity = 'rare'; fillRare(it, rareCount(it)); });
def('chaos', 'poe1', '기본', '카오스 오브', 'Chaos Orb', (it) => { notCorrupt(it); need(it.rarity === 'rare', '희귀 아이템에만 사용'); it.mods = keepOnReforge(it); fillRare(it, Math.max(rareCount(it), it.mods.length)); }, { spam: true });
def('exalt', 'poe1', '기본', '엑잘티드 오브', 'Exalted Orb', (it) => { notCorrupt(it); need(it.rarity === 'rare', '희귀 아이템에만 사용'); need(addRandom(it), '빈 자리/추가 가능한 모드 없음'); });
def('annul', 'poe1', '기본', '소멸의 오브', 'Orb of Annulment', (it) => { notCorrupt(it); need(it.rarity !== 'normal', '모드가 없습니다'); const c = removable(it); need(c.length, '제거 가능한 모드 없음'); removeIdx(it, pick(c).i); });
def('scour', 'poe1', '기본', '정제의 오브', 'Orb of Scouring', (it) => {
  notCorrupt(it); const prot = protectedSet(it);
  it.mods = it.mods.filter((m, i) => m.frac || prot.has(i)); it.mods.forEach(m => delete m.locked);
  if (!it.mods.length || it.mods.every(m => m.frac)) it.rarity = 'normal';
});
def('divine', 'poe1', '기본', '신성한 오브', 'Divine Orb', (it) => { notCorrupt(it); need(it.mods.length, '모드가 없습니다'); for (const m of it.mods) if (!m.frac) m.r = rollFracs(M(it, m)); });
def('blessed', 'poe1', '기본', '축복받은 오브', 'Blessed Orb', (it) => { notCorrupt(it); need(it.imps.length, '고유 속성 없음'); for (const m of it.imps) m.r = rollFracs(DB[it.game].mods[m.id]); });
def('fracture', 'poe1', '기본', '분열의 오브', 'Fracturing Orb', (it) => {
  notCorrupt(it); need(it.rarity === 'rare', '희귀 아이템에만 사용'); need(it.mods.length >= 4, '모드 4개 이상 필요'); need(!it.mods.some(m => m.frac), '이미 분열된 모드가 있음');
  const c = it.mods.filter(m => !m.crafted && !m.veiled); pick(c).frac = true;
});
def('vaal', 'poe1', '기본', '바알 오브', 'Vaal Orb', (it, ctx) => {
  notCorrupt(it); const r = rnd(); it.corrupted = true;
  if (r < 0.25) ctx.note = '변화 없음';
  else if (r < 0.5) { const p = pool(it, { doms: ['z'], sides: ['x'], ignoreCap: true, ignoreGroups: true }); const x = wpick(p, e => e.w); if (x) { it.imps = [{ id: x.m.id, r: rollFracs(x.m), corr: true }]; ctx.note = '타락 고유 속성 부여'; } else ctx.note = '변화 없음'; }
  else if (r < 0.75) { ctx.note = '홈/연결 재설정 (시뮬레이터에선 생략)'; }
  else { const keep = it.mods.filter(m => m.frac); it.mods = keep; it.rarity = 'rare'; fillRare(it, rareCount(it)); ctx.note = '희귀 재구성(브릭 가능)'; }
});
// Reflecting Mist (Lake of Kalandra): a rare ring/amulet becomes two mirrored copies. Every explicit mod's values are
// multiplied by one roll of 1.5x-2.1x (steps of 0.025); each mod is randomly positive on one copy and negative on the other.
def('mist', 'poe1', '기본', '반사하는 안개', 'Reflecting Mist', (it, ctx) => {
  notCorrupt(it); need(it.rarity === 'rare', '희귀 아이템에만 사용'); need(['Ring', 'Amulet'].includes(it.base.cls), '반지·목걸이에만 사용');
  need(!(it.infl || []).length, '영향력 아이템에는 사용할 수 없습니다'); need(!it.mods.some(m => m.veiled || !m.id), '베일 모드가 있으면 사용할 수 없습니다');
  const mul = 1.5 + 0.025 * Math.floor(rnd() * 25); const twin = clone(it); twin.base = it.base;
  it.mods.forEach((m, i) => { const s = rnd() < 0.5 ? 1 : -1; m.mult = +((m.mult || 1) * mul * s).toFixed(3); twin.mods[i].mult = +((twin.mods[i].mult || 1) * mul * -s).toFixed(3); });
  it.mirrored = twin.mirrored = true; ctx.twin = twin; ctx.note = '반사: 두 복사본 생성 (다른 하나는 보관함 B)';
}, { mul: true });
// Foulborn (3.27+): higher level modifiers more likely (approximation: weight × (1 + 3·(req/85)²))
const foul = m => 1 + 3 * Math.pow(m.req / 85, 2);
def('f_aug', 'poe1', '파울본', '파울본 확장의 오브', 'Foulborn Orb of Augmentation', (it) => { notCorrupt(it); need(it.rarity === 'magic' && it.mods.length < 2, '빈 자리가 있는 마법 아이템 필요'); need(addRandom(it, { weightMul: foul }), '추가 불가'); });
def('f_regal', 'poe1', '파울본', '파울본 제왕의 오브', 'Foulborn Regal Orb', (it) => { notCorrupt(it); need(it.rarity === 'magic', '마법 아이템에만 사용'); it.rarity = 'rare'; addRandom(it, { weightMul: foul }); });
def('f_exalt', 'poe1', '파울본', '파울본 엑잘티드 오브', 'Foulborn Exalted Orb', (it) => { notCorrupt(it); need(it.rarity === 'rare', '희귀 아이템에만 사용'); need(addRandom(it, { weightMul: foul }), '추가 불가'); });

// ===== PoE1 essences =====
function poe1EssenceMod(it, ess) {
  const cls = it.base.cls === 'Thrusting One Hand Sword' ? 'Thrusting One Hand Sword' : it.base.cls;
  return ess[3][cls] || null;
}
function applyPoe1Essence(it, ess) {
  notCorrupt(it);
  need(it.rarity === 'normal' || it.rarity === 'rare', '일반 또는 희귀 아이템에 사용');
  const mid = poe1EssenceMod(it, ess); need(mid && DB.poe1.mods[mid], '이 아이템 종류에는 사용할 수 없는 정수');
  noLocks(it); const keep = it.mods.filter(m => m.frac);
  it.mods = keep; it.rarity = 'rare';
  const mod = DB.poe1.mods[mid];
  need(!groupsOn(it).has(mod.groups[0]), '분열된 모드와 그룹이 겹침');
  addMod(it, mod, { ess: true });
  fillRare(it, rareCount(it));
}

// ===== PoE1 fossils =====
function fossilWeightFn(fossils) {
  const pos = {}, neg = {};
  for (const f of fossils) { for (const t in f.p) pos[t] = (pos[t] || 1) * (f.p[t] / 100); for (const t in f.q) neg[t] = Math.min(neg[t] == null ? 1e9 : neg[t], f.q[t] / 100); }
  return m => {
    let mul = 1;
    for (const t of m.itags) { if (neg[t] != null) mul *= neg[t]; if (pos[t] != null) mul *= pos[t]; }
    return mul;
  };
}
function applyFossils(it, fossils) {
  notCorrupt(it); need(fossils.length, '화석을 선택하세요'); need(fossils.length <= 4, '최대 4개');
  need(it.rarity === 'normal' || it.rarity === 'rare', '일반 또는 희귀 아이템에 사용');
  const added = new Set(fossils.flatMap(f => f.a));
  const lucky = fossils.some(f => f.lucky); noLocks(it);
  it.mods = it.mods.filter(m => m.frac); it.rarity = 'rare';
  for (const f of fossils) for (const fm of f.f) { const mod = DB.poe1.mods[fm]; if (mod && !groupsOn(it).has(mod.groups[0])) addMod(it, mod, { lucky }); }
  const opts = { doms: ['i', 'd'], weightMul: fossilWeightFn(fossils), filter: m => m.dom !== 'd' || added.has(m.id), extra: { lucky } };
  fillRare(it, Math.max(rareCount(it), it.mods.length), opts);
}

// ===== PoE1 harvest =====
// ===== PoE1 Horticrafting Station (Harvest, 3.30 costs from poedb) =====
// lifeforce keys: W Wild, V Vivid, P Primal, S Sacred, R Crystallised Rancour
const LF = { W: 'Wild Crystallised Lifeforce', V: 'Vivid Crystallised Lifeforce', P: 'Primal Crystallised Lifeforce', S: 'Sacred Crystallised Lifeforce', R: 'Crystallised Rancour' };
const lf = s => s.split(' ').map(x => { const m = /^([WVPSR])(\d+)$/.exec(x); return [LF[m[1]], +m[2]]; });
const HARVEST_TAGS = [['fire', '화염', 'W50'], ['cold', '냉기', 'V50'], ['lightning', '번개', 'P50'], ['physical', '물리', 'V50'], ['life', '생명력', 'W75'], ['defences', '방어', 'P75'], ['chaos', '카오스', 'V100'],
  ['attack', '공격', 'W75'], ['caster', '시전', 'P75'], ['speed', '속도', 'V150'], ['critical', '치명타', 'P150'], ['minion', '소환수', 'P200 R3'], ['elemental', '원소', 'W200 R1'], ['attribute', '능력치', 'V200 R2'], ['mana', '마나', 'P200 R2'], ['drop', '드롭', 'V200 R1']];
const HARVEST_ADD = [['fire', 'W15000 S1'], ['cold', 'V15000 S1'], ['lightning', 'P15000 S1'], ['physical', 'V15000 S1'], ['life', 'W17500 S1'], ['defences', 'P17500 S1'], ['chaos', 'V17500 S1'], ['attack', 'W17500 S1'], ['caster', 'P17500 S1'], ['speed', 'V20000 S1'], ['critical', 'P20000 S1']];
const HARVEST_COST = { more: 'W200', less: 'W200', inflReforge: 'P5000 S1', inflRandom: 'P1000', res: { 'Cold>Fire': 'P300 W300', 'Lightning>Fire': 'V300 W300', 'Fire>Cold': 'W300 P300', 'Lightning>Cold': 'V300 P300', 'Fire>Lightning': 'W300 V300', 'Cold>Lightning': 'P300 V300' } };
function harvestCost(kind, a, b) {
  if (kind === 'tag') return lf(HARVEST_TAGS.find(x => x[0] === a)[2]);
  if (kind === 'add') return lf(HARVEST_ADD.find(x => x[0] === a)[1]);
  if (kind === 'res') return lf(HARVEST_COST.res[a + '>' + b]);
  if (kind === 'dmg') return [...lf(HARVEST_COST.res[a + '>' + b]), [LF.R, 1]];
  return lf(HARVEST_COST[kind]);
}
function harvestReforge(it, tag) {
  notCorrupt(it); need(it.rarity === 'rare', '희귀 아이템에만 사용');
  it.mods = keepOnReforge(it);
  if (!it.mods.some(m => m.id && M(it, m).itags.includes(tag))) need(addRandom(it, { filter: m => m.itags.includes(tag) }), '해당 태그 모드가 이 베이스에 없음');
  fillRare(it, Math.max(rareCount(it), it.mods.length));
}
// "more/less likely to repeat the same modifier types" — modelled as ×10 / ×0.1 weight on the item's current mod types
function harvestSame(it, more) {
  notCorrupt(it); need(it.rarity === 'rare', '희귀 아이템에만 사용');
  const types = new Set(it.mods.filter(m => m.id).map(m => M(it, m).type));
  it.mods = keepOnReforge(it);
  fillRare(it, Math.max(rareCount(it), it.mods.length), { weightMul: m => types.has(m.type) ? (more ? 10 : 0.1) : 1 });
}
function harvestKeep(it, side) {
  notCorrupt(it); need(it.rarity === 'rare', '희귀 아이템에만 사용');
  it.mods = it.mods.filter(m => m.frac || m.side === side);
  const other = side === 'p' ? 's' : 'p';
  const n = Math.max(rareCount(it), it.mods.length + 1);
  let g = 0; while (it.mods.length < n && g++ < 10) if (!addRandom(it, { sides: [other] })) break;
}
// Sacred: add a modifier of the type and remove a random other (non-influenced items)
function harvestAdd(it, tag) {
  notCorrupt(it); need(it.rarity === 'rare' || it.rarity === 'magic', '마법/희귀 아이템에만 사용'); need(!(it.infl || []).length, '영향력 없는 아이템에만 사용');
  const c = removable(it); need(c.length, '제거 가능한 모드 없음');
  const v = pick(c); const removed = removeIdx(it, v.i);
  if (!addRandom(it, { filter: m => m.itags.includes(tag) && m.id !== removed.id })) { it.mods.splice(v.i, 0, removed); need(false, '해당 태그 모드가 이 베이스에 없음'); }
}
function harvestInflReforge(it) {
  notCorrupt(it); need(it.rarity === 'rare', '희귀 아이템에만 사용'); need((it.infl || []).length, '영향력 있는 아이템에만 사용');
  it.mods = it.mods.filter(m => m.frac);
  const tg = it.infl.map(k => (DB.poe1.infl[it.base.cls] || []).find(x => x.endsWith('_' + k))).filter(Boolean);
  need(addRandom(it, { filter: m => m.sw.some(([t, w]) => tg.includes(t) && w > 0) }), '영향력 모드를 추가할 수 없음');
  fillRare(it, Math.max(rareCount(it), it.mods.length));
}
function harvestInflRandom(it) {
  notCorrupt(it); need((it.infl || []).length, '영향력 있는 아이템에만 사용');
  const all = ['shaper', 'elder', 'crusader', 'eyrie', 'basilisk', 'adjudicator'];
  const n = it.infl.length; const pool2 = all.slice(); it.infl = [];
  for (let i = 0; i < n; i++) { const k = pick(pool2); pool2.splice(pool2.indexOf(k), 1); it.infl.push(k); }
  it.mods = it.mods.filter(m => m.frac);
  if (it.rarity === 'normal') return; if (it.rarity === 'magic') rollMagic(it); else fillRare(it, Math.max(rareCount(it), it.mods.length));
}
const RES_SWAP = { Fire: 'Cold', Cold: 'Lightning', Lightning: 'Fire' };
function harvestRes(it, from, to) {
  notCorrupt(it);
  const d = DB[it.game]; let done = false;
  for (const m of it.mods) {
    if (!m.id || m.frac) continue; const mod = M(it, m);
    if (new RegExp(`to ${from} Resistance$`).test(mod.text) && !/and/.test(mod.text)) {
      const tid = mod.id.replace(from, to); const target = d.mods[tid];
      if (target) { m.id = tid; done = true; }
    }
  }
  need(done, `${from} 저항 모드가 없습니다`);
}
// damage swaps: mods whose id contains the element and that deal damage, same tier on the other element
function harvestDmg(it, from, to) {
  notCorrupt(it); const d = DB[it.game]; let done = false;
  for (const m of it.mods) {
    if (!m.id || m.frac) continue; const mod = M(it, m);
    if (!mod.itags.includes('damage') || !mod.id.includes(from) || /Resist/.test(mod.id)) continue;
    const tid = mod.id.split(from).join(to); if (d.mods[tid] && !groupsOn(it).has(d.mods[tid].groups[0])) { m.id = tid; m.r = rollFracs(d.mods[tid]); done = true; }
  }
  need(done, `${from} 피해 모드가 없습니다`);
}
// ===== PoE1 veiled =====
function veilAdd(it, side) { it.mods.push({ id: null, side, veiled: true, r: [] }); }
def('vchaos', 'poe1', '베일', '베일드 카오스 오브', 'Veiled Chaos Orb', (it) => {
  notCorrupt(it); need(it.rarity === 'rare', '희귀 아이템에만 사용');
  it.mods = keepOnReforge(it);
  const side = sideCount(it, 'p') >= 3 ? 's' : sideCount(it, 's') >= 3 ? 'p' : (rnd() < 0.5 ? 'p' : 's');
  veilAdd(it, side); fillRare(it, rareCount(it));
});
def('vexalt', 'poe1', '베일', '베일드 엑잘티드 오브', 'Veiled Exalted Orb', (it) => {
  notCorrupt(it); need(it.rarity === 'rare', '희귀 아이템에만 사용'); need(!it.mods.some(m => m.veiled), '이미 베일 모드가 있음');
  const c = removable(it); if (it.mods.length >= 6 || c.length) { need(c.length, '제거 가능한 모드 없음'); removeIdx(it, pick(c).i); }
  const side = sideCount(it, 'p') >= 3 ? 's' : sideCount(it, 's') >= 3 ? 'p' : (rnd() < 0.5 ? 'p' : 's');
  veilAdd(it, side);
});
// Reveal options. PoE1 veiled: 3 from the unveiled pool. PoE2 desecration: regular mods for that slot plus
// desecrated-exclusive mods; at least one option is exclusive when ilvl ≥ 65 and one exists (poe2wiki).
function revealPool(it, idx) {
  const m = it.mods[idx]; const tmp = clone(it); tmp.base = it.base; tmp.mods.splice(idx, 1);
  if (it.game === 'poe1') return { ex: pool(tmp, { doms: ['u'], sides: [m.side], ignoreCap: true }), reg: [] };
  const minLvl = m.minLvl || 0;
  let ex = pool(tmp, { doms: ['D'], sides: [m.side], ignoreCap: true, minLvl });
  if (m.lord) { const lp = ex.filter(e => e.m.name.includes(m.lord)); if (lp.length) ex = lp; }
  const reg = m.lord ? [] : pool(tmp, { doms: ['i'], sides: [m.side], ignoreCap: true, minLvl });
  return { ex, reg };
}
function revealOptions(it, idx, n = 3) {
  const { ex, reg } = revealPool(it, idx); const res = []; const usedG = new Set();
  const take = list => { const x = wpick(list.filter(e => !e.m.groups.some(g => usedG.has(g)) && !res.includes(e.m.id)), e => e.w); if (!x) return false; res.push(x.m.id); x.m.groups.forEach(g => usedG.add(g)); return true; };
  if (it.game === 'poe2' && ex.length && (it.ilvl >= 65 || /Jewel/.test(it.base.cls))) take(ex);
  const all = [...ex, ...reg];
  while (res.length < n && take(all));
  return res;
}
// chance that each mod shows up among the n options (Monte Carlo), for the reveal UI
function revealChances(it, idx, N = 1500) {
  const cnt = {}; const seed = getSeed();
  for (let i = 0; i < N; i++) for (const id of revealOptions(it, idx)) cnt[id] = (cnt[id] || 0) + 1;
  setSeed(seed ^ 0x3c6ef372);
  const { ex } = revealPool(it, idx); const exs = new Set(ex.map(e => e.m.id));
  return Object.entries(cnt).map(([id, c]) => ({ id, p: c / N, ex: exs.has(id) })).sort((a, b) => b.p - a.p);
}
function reveal(it, idx, modId) {
  const m = it.mods[idx]; const mod = DB[it.game].mods[modId];
  it.mods[idx] = { id: modId, side: m.side, r: rollFracs(mod), unveiled: it.game === 'poe1', desec: it.game === 'poe2' };
}

// ===== PoE1 eldritch =====
for (const [tier, rng] of Object.entries(ELD_TIER)) {
  for (const [kind, ko, en] of [['X', '엠버', 'Eldritch Ember'], ['E', '이코르', 'Eldritch Ichor']]) {
    def(`eld_${kind}_${tier}`, 'poe1', '엘드리치', `${{ Lesser: '하급', Greater: '상급', Grand: '대형', Exceptional: '특출한' }[tier]} 엘드리치 ${ko}`, `${tier} ${en}`, (it) => {
      notCorrupt(it); need(['Body Armour', 'Boots', 'Gloves', 'Helmet'].includes(it.base.cls), '갑옷/장화/장갑/투구에만 사용');
      const tags = itemTags(it);
      const cands = DB.poe1.modList.filter(m => m.dom === kind && baseWeight(m, tags) > 0);
      // group by type, tier = numeric suffix order within type
      const byType = {}; for (const m of cands) (byType[m.type] = byType[m.type] || []).push(m);
      const types = Object.keys(byType); need(types.length, '사용 가능한 고유 속성 없음');
      const ty = pick(types); const list = byType[ty].sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
      const t = rng[0] + Math.floor(rnd() * (rng[1] - rng[0] + 1)); const mod = list[Math.min(t, list.length) - 1];
      it.imps = it.imps.filter(x => x.eld && x.eld !== kind);
      it.imps.push({ id: mod.id, r: rollFracs(mod), eld: kind, etier: Math.min(t, list.length), etype: ty });
    });
  }
}
def('conflict', 'poe1', '엘드리치', '충돌의 오브', 'Orb of Conflict', (it, ctx) => {
  notCorrupt(it); const el = it.imps.filter(x => x.eld); need(el.length >= 2, '엑자크·포식자 고유 속성이 모두 필요');
  const up = pick(el); const down = pick(el.filter(x => x !== up));
  const setTier = (imp, t) => { const list = DB.poe1.modList.filter(m => m.dom === imp.eld && m.type === imp.etype).sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true })); const mod = list[t - 1]; if (mod) { imp.id = mod.id; imp.etier = t; imp.r = rollFracs(mod); } };
  if (up.etier < 6) setTier(up, up.etier + 1); else up.r = rollFracs(DB.poe1.mods[up.id]);
  if (down.etier <= 1) { it.imps.splice(it.imps.indexOf(down), 1); ctx.note = `${up.eld === 'X' ? '엑자크' : '포식자'} ↑${ELD_NAMES[up.etier]}, 하급 속성 제거`; }
  else { setTier(down, down.etier - 1); ctx.note = `↑${ELD_NAMES[up.etier]} / ↓${ELD_NAMES[down.etier]}`; }
});
def('eld_chaos', 'poe1', '엘드리치', '엘드리치 카오스 오브', 'Eldritch Chaos Orb', (it, ctx) => {
  notCorrupt(it); need(it.rarity === 'rare', '희귀 아이템에만 사용'); const dom = eldritchDominance(it); need(dom, '우세한 엘드리치 고유 속성이 없음');
  const side = dom === 'X' ? 'p' : 's'; const n = Math.max(1, sideCount(it, side)); const fr = it.mods.filter(m => m.side === side && m.frac).length;
  it.mods = it.mods.filter(m => m.side !== side || m.frac);
  for (let i = fr; i < n; i++) addRandom(it, { sides: [side] });
  ctx.note = (side === 'p' ? '접두사' : '접미사') + ' 재굴림';
});
def('eld_exalt', 'poe1', '엘드리치', '엘드리치 엑잘티드 오브', 'Eldritch Exalted Orb', (it) => {
  notCorrupt(it); need(it.rarity === 'rare', '희귀 아이템에만 사용'); const dom = eldritchDominance(it); need(dom, '우세한 엘드리치 고유 속성이 없음');
  need(addRandom(it, { sides: [dom === 'X' ? 'p' : 's'] }), '빈 자리 없음');
});
def('eld_annul', 'poe1', '엘드리치', '엘드리치 소멸의 오브', 'Eldritch Orb of Annulment', (it) => {
  notCorrupt(it); const dom = eldritchDominance(it); need(dom, '우세한 엘드리치 고유 속성이 없음');
  const side = dom === 'X' ? 'p' : 's'; const c = removable(it, m => m.side === side); need(c.length, '제거 가능한 모드 없음'); removeIdx(it, pick(c).i);
});

// ===== PoE1 influence =====
for (const [k, ko] of [['crusader', '십자군'], ['eyrie', '구속자'], ['basilisk', '사냥꾼'], ['adjudicator', '전쟁군주'], ['shaper', '쉐이퍼'], ['elder', '엘더']]) {
  const en = { crusader: "Crusader's", eyrie: "Redeemer's", basilisk: "Hunter's", adjudicator: "Warlord's", shaper: "Shaper's", elder: "Elder's" }[k] + ' Exalted Orb';
  def('inf_' + k, 'poe1', '영향력', `${ko}의 엑잘티드 오브`, en, (it) => {
    notCorrupt(it); need(it.rarity === 'rare', '희귀 아이템에만 사용'); need(!(it.infl || []).length, '이미 영향력이 있는 아이템');
    need(!isJewel(it), '장비에만 사용');
    it.infl = [k]; const t = (DB.poe1.infl[it.base.cls] || []).find(x => x.endsWith('_' + k)); need(t, '이 종류는 영향력 불가');
    need(addRandom(it, { filter: m => m.sw.some(([tg, w]) => tg === t && w > 0) }), '빈 자리 없음(영향력 모드 추가 실패)');
  });
}
function inflTag(it, k) { return (DB.poe1.infl[it.base.cls] || []).find(x => x.endsWith('_' + k)); }
function isInflMod(it, m, k) { const t = inflTag(it, k); return m.id && t && M(it, m).sw.some(([tg, w]) => tg === t && w > 0); }
def('awaken', 'poe1', '영향력', '각성자의 오브', "Awakener's Orb", (it, ctx) => {
  notCorrupt(it); const B = ctx.slot; need(B, '보관함에 희생할 아이템(B)을 먼저 저장하세요');
  need(B.base.cls === it.base.cls, '같은 아이템 종류여야 합니다'); need((it.infl || []).length === 1 && (B.infl || []).length === 1, '두 아이템 모두 영향력 1개씩 필요');
  need(it.infl[0] !== B.infl[0], '서로 다른 영향력이어야 합니다');
  const a = it.mods.filter(m => isInflMod(it, m, it.infl[0])); const b = B.mods.filter(m => isInflMod(B, m, B.infl[0]));
  const keep = []; if (a.length) keep.push(clone(pick(a))); if (b.length) { const x = clone(pick(b)); if (!keep.some(k => DB.poe1.mods[k.id].groups.some(g => DB.poe1.mods[x.id].groups.includes(g)))) keep.push(x); }
  it.infl = [it.infl[0], B.infl[0]]; it.rarity = 'rare'; it.mods = keep.map(m => ({ id: m.id, side: m.side, r: m.r }));
  fillRare(it, Math.max(rareCount(it), it.mods.length)); ctx.consumeSlot = true;
  ctx.note = `${INFL_NAMES[it.infl[0]]} + ${INFL_NAMES[it.infl[1]]} — 각 영향력 모드 1개씩 유지`;
});
// Recombinator (3.29/3.30 community-measured odds, Butsicles): final count by pooled count
const RECOMB = { 0: [1], 1: [0.41, 0.59], 2: [0, 0.667, 0.333], 3: [0, 0.4, 0.5, 0.1], 4: [0, 0.1, 0.6, 0.3], 5: [0, 0, 0.43, 0.57], 6: [0, 0, 0.3, 0.7] };
function isExclusive(it, m) { const mod = DB.poe1.mods[m.id]; return m.crafted || m.veiled || m.unveiled || mod.dom === 's' || mod.dom === 'd' || mod.dom === 'u'; }
def('recomb', 'poe1', '재조합기', '재조합 (예측 불가)', 'Unpredictable Recombination', (it, ctx) => {
  const B = ctx.slot; need(B, '보관함에 두 번째 아이템(B)을 먼저 저장하세요');
  need(!it.corrupted && !B.corrupted, '타락한 아이템은 재조합 불가 (3.30)');
  need(B.base.cls === it.base.cls || (/Jewel/.test(B.base.cls) && /Jewel/.test(it.base.cls)) || true, '');
  need(['magic', 'rare'].includes(it.rarity) && ['magic', 'rare'].includes(B.rarity), '마법/희귀 아이템 두 개가 필요');
  const baseFromA = rnd() < 0.5; const out = clone(baseFromA ? it : B); out.base = (baseFromA ? it : B).base;
  // fractured mods only join the pool if their item is chosen as base
  const poolOf = (src, isBase) => src.mods.filter(m => m.id && (!m.frac || isBase)).map(m => ({ id: m.id, side: m.side, r: m.r, frac: m.frac && isBase, crafted: m.crafted, unveiled: m.unveiled, src }));
  const P = [...poolOf(it, baseFromA), ...poolOf(B, !baseFromA)];
  out.mods = []; out.rarity = 'rare'; out.infl = [...new Set([...(it.infl || []), ...(B.infl || [])])].slice(0, 2);
  const tags = itemTags(out);
  const sides = rnd() < 0.5 ? ['p', 's'] : ['s', 'p']; let excl = false;
  for (const s of sides) {
    let cand = P.filter(x => x.side === s); const n0 = Math.min(6, cand.length);
    const dist = RECOMB[n0]; let r = rnd(), k = 0; for (; k < dist.length; k++) { r -= dist[k]; if (r < 0) break; } k = Math.min(k, dist.length - 1, 3);
    for (let i = 0; i < k && cand.length; i++) {
      // native check (NNN mods silently dropped), exclusive rule, group conflict
      cand = cand.filter(x => baseWeight(DB.poe1.mods[x.id], tags) > 0 || x.crafted || x.unveiled || x.frac).filter(x => !(excl && isExclusive(out, x))).filter(x => !DB.poe1.mods[x.id].groups.some(g => groupsOn(out).has(g)));
      if (!cand.length) break; const x = pick(cand); cand.splice(cand.indexOf(x), 1);
      if (isExclusive(out, x)) excl = true;
      out.mods.push({ id: x.id, side: x.side, r: x.r, frac: x.frac || undefined, crafted: x.crafted || undefined, unveiled: x.unveiled || undefined });
    }
  }
  if (!out.mods.length) out.rarity = 'normal'; else if (out.mods.length <= 2 && sideCountOf(out, 'p') <= 1 && sideCountOf(out, 's') <= 1 && rnd() < 0) out.rarity = 'magic';
  ctx.replace = out; ctx.consumeSlot = true;
  ctx.note = `베이스: ${baseFromA ? 'A(현재)' : 'B(보관함)'} · 접두 ${sideCountOf(out, 'p')} / 접미 ${sideCountOf(out, 's')}`;
});
function sideCountOf(it, s) { return it.mods.filter(m => m.side === s).length; }
// ===== PoE1 bench =====
function benchOptions(it) {
  const d = DB.poe1; const tags = itemTags(it);
  const res = [];
  for (const [mid, classes, cost, master] of d.bench) {
    if (!classes.includes(it.base.cls)) continue; const mod = d.mods[mid]; if (!mod) continue;
    res.push({ mod, cost, master });
  }
  return res;
}
function benchCraft(it, mid) {
  notCorrupt(it); need(it.rarity === 'magic' || it.rarity === 'rare', '마법/희귀 아이템에만 사용');
  const mod = DB.poe1.mods[mid];
  const limit = hasMeta(it, META.three) || META.three.test(mod.text) ? 3 : 1;
  need(craftedCount(it) < limit || META.three.test(mod.text) && craftedCount(it) < 1, '제작 모드 한도 초과 (벤치 제작은 1개, 다중 제작 메타 시 3개)');
  need(sideCount(it, mod.gen) < maxAff(it, mod.gen), (mod.gen === 'p' ? '접두사' : '접미사') + ' 자리가 없습니다');
  need(!mod.groups.some(g => groupsOn(it).has(g)), '같은 그룹 모드가 이미 있음');
  const m = addMod(it, mod, { crafted: true });
  const np = META.nPfx.exec(mod.text), ns = META.nSfx.exec(mod.text);
  if (np || ns) { const side = np ? 'p' : 's'; const n = +(np || ns)[1]; const c = it.mods.filter(x => x.side === side && !x.crafted && !x.frac); for (let i = 0; i < n && c.length; i++) { const k = Math.floor(rnd() * c.length); c[k].locked = true; c.splice(k, 1); } }
}
def('bench_rm', 'poe1', '벤치', '제작 모드 제거', 'Remove Crafted Mods', (it) => { notCorrupt(it); need(craftedCount(it), '제작 모드 없음'); it.mods = it.mods.filter(m => !m.crafted); it.mods.forEach(m => delete m.locked); });

// ===== PoE1 Bestiary (3.30 recipes, red beasts only) =====
const BEAST = { imprint: ['Craicic Croaker'], lock: ['Craicic Croaker', 'The Black Mórrigan'], lynx: ['Farric Lynx Alpha'], wolf: ['Farric Wolf Alpha'], meta: ['Wild Bristle Matron'],
  shaper: ['Fenumal Devourer', 'Craicic Maw'], elder: ['Saqawine Blood Viper', 'Craicic Maw'], eyrie: ['Fenumal Queen', 'Craicic Maw'], basilisk: ['Craicic Watcher', 'Craicic Maw'], crusader: ['Farric Goliath', 'Craicic Maw'], adjudicator: ['Fenumal Scrabbler', 'Craicic Maw'],
  cat: ['Farrul, First of the Plains'], bird: ['Saqawal, First of the Sky'], spider: ['Fenumus, First of the Night'], crab: ['Craiceann, First of the Deep'] };
const ASPECT = { cat: 'Cat', bird: 'Avian', spider: 'Spider', crab: 'Crab' };
def('imprint', 'poe1', '야수', '각인 생성 (마법 아이템)', 'Create an Imprint', (it, ctx) => { need(it.rarity === 'magic', '마법 아이템만 각인 가능'); need(!it.mods.some(m => m.frac), '분열된 아이템은 각인 불가'); ctx.setImprint = clone(it); ctx.note = '각인 저장됨'; }, { beasts: BEAST.imprint });
def('imprint_restore', 'poe1', '야수', '각인 복원', 'Restore Imprint', (it, ctx) => { need(ctx.imprint && ctx.imprint.base.name === it.base.name, '저장된 각인이 없음'); ctx.replace = clone(ctx.imprint); ctx.replace.base = it.base; }, { beasts: [] });
def('beast_lock', 'poe1', '야수', '히네코라의 자물쇠 부여 (마법)', "Apply Hinekora's Lock", (it, ctx) => { need(it.rarity === 'magic', '마법 아이템에만 사용'); ctx.setLock = true; ctx.note = '자물쇠 부여: 다음 화폐 결과를 미리 봅니다'; }, { beasts: BEAST.lock });
function lynxWolf(it, addSide) {
  notCorrupt(it); need(it.rarity === 'rare', '희귀 아이템에만 사용');
  need(sideCount(it, addSide) < maxAff(it, addSide), addSide === 's' ? '접미사 빈 자리가 필요' : '접두사 빈 자리가 필요');
  const rmSide = addSide === 's' ? 'p' : 's'; const c = removable(it, m => m.side === rmSide); // respects meta-crafts
  if (c.length) removeIdx(it, pick(c).i);
  need(addRandom(it, { sides: [addSide] }), '추가 가능한 모드 없음');
}
def('beast_lynx', 'poe1', '야수', '접미사 추가 + 접두사 1개 제거', 'Add a Suffix, Remove a Random Prefix', it => lynxWolf(it, 's'), { beasts: BEAST.lynx });
def('beast_wolf', 'poe1', '야수', '접두사 추가 + 접미사 1개 제거', 'Add a Prefix, Remove a Random Suffix', it => lynxWolf(it, 'p'), { beasts: BEAST.wolf });
def('beast_meta', 'poe1', '야수', '메타 제작 속성 추가', 'Add a crafted Meta-modifier', (it, ctx) => {
  notCorrupt(it); need(it.rarity === 'magic' || it.rarity === 'rare', '마법/희귀 아이템에만 사용');
  const metas = benchOptions(it).map(o => o.mod).filter(m => /Cannot Be Changed|Cannot roll|Can have up to 3 Crafted/i.test(m.text) && !/^\d/.test(m.text));
  const ok = metas.filter(m => { const w = clone(it); w.base = it.base; try { benchCraft(w, m.id); return true; } catch (e) { return false; } });
  need(ok.length, '추가 가능한 메타 속성 없음 (빈 자리·제작 한도 확인)'); const m = pick(ok); benchCraft(it, m.id); ctx.note = m.text;
}, { beasts: BEAST.meta });
for (const k of ['shaper', 'elder', 'eyrie', 'basilisk', 'crusader', 'adjudicator']) {
  def('beast_infl_' + k, 'poe1', '야수', `${INFL_NAMES[k]} 아이템에 속성 추가`, `Add a Mod to a ${INFL_NAMES[k]} Item`, it => {
    notCorrupt(it); need(it.rarity === 'rare', '희귀 아이템에만 사용'); need((it.infl || []).includes(k), `${INFL_NAMES[k]} 영향력 아이템이 필요`);
    const t = (DB.poe1.infl[it.base.cls] || []).find(x => x.endsWith('_' + k));
    need(addRandom(it, { filter: m => m.sw.some(([tg, w]) => tg === t && w > 0) }), '빈 자리 없음(영향력 모드 추가 실패)');
  }, { beasts: BEAST[k] });
}
for (const k of ['cat', 'bird', 'spider', 'crab']) for (const lv of [20, 30]) {
  const id = { cat: 'GrantsCatAspectCrafted', bird: 'GrantsBirdAspectCrafted', spider: 'GrantsSpiderAspectCrafted', crab: 'GrantsCrabAspectCrafted' }[k] + (lv === 30 ? '30' : '');
  def(`beast_aspect_${k}${lv}`, 'poe1', '야수', `${lv}레벨 ${ASPECT[k]} 위상`, `Level ${lv} Aspect of the ${ASPECT[k]}`, it => {
    notCorrupt(it); need(it.rarity === 'magic' || it.rarity === 'rare', '마법/희귀 아이템에만 사용'); const mod = DB.poe1.mods[id]; need(mod, '데이터 없음');
    need(sideCount(it, 's') < maxAff(it, 's'), '접미사 빈 자리가 필요'); need(!it.mods.some(m => m.id && /Aspect/.test(m.id)), '이미 위상이 있음');
    need(craftedCount(it) < (hasMeta(it, META.three) ? 3 : 1), '제작 모드 한도 초과 (벤치 제작은 1개, 다중 제작 메타 시 3개)');
    addMod(it, mod, { crafted: true, aspect: `Grants Level ${lv} Aspect of the ${ASPECT[k]} Skill` });
  }, { beasts: lv === 30 ? [...BEAST[k], 'The Black Mórrigan'] : BEAST[k] });
}

// ===== PoE2 =====
const TIERS2 = [['', '', 0], ['g', '상급 ', 1], ['p', '완벽한 ', 2]];
const FLOOR = { trans: [0, 44, 70], aug: [0, 44, 70], regal: [0, 35, 50], chaos: [0, 35, 50], exalt: [0, 35, 50] };
function omen(ctx, name) { if (ctx.omens && ctx.omens.has(name)) { ctx.used = ctx.used || []; ctx.used.push(name); return true; } return false; }
function catalystMul(it) {
  if (!it.quality || !it.quality.tag) return null; const mul = 1 + it.quality.val / 5;
  return m => qualityApplies(it, m) ? mul : 1;
}
function crafted2(it) { return it.mods.filter(m => m.crafted).length; }
function desec2(it) { return it.mods.filter(m => m.desec || m.hiddenD).length; }
for (const [suf, kop, lv] of TIERS2) {
  const fl = k => FLOOR[k][lv];
  const sp = lv ? { floorSoft: true } : {};
  def('p2_trans' + suf, 'poe2', '기본', kop + '변환의 오브', (lv ? ['', 'Greater ', 'Perfect '][lv] : '') + 'Orb of Transmutation', (it) => {
    notCorrupt(it); need(it.rarity === 'normal', '일반 아이템에만 사용'); it.rarity = 'magic'; need(addRandom(it, Object.assign({ minLvl: fl('trans') }, sp)), '추가 가능한 모드 없음');
  });
  def('p2_aug' + suf, 'poe2', '기본', kop + '확장의 오브', (lv ? ['', 'Greater ', 'Perfect '][lv] : '') + 'Orb of Augmentation', (it) => {
    notCorrupt(it); need(it.rarity === 'magic', '마법 아이템에만 사용'); need(it.mods.length < 2, '빈 자리가 없습니다'); need(addRandom(it, Object.assign({ minLvl: fl('aug') }, sp)), '추가 불가');
  });
  def('p2_regal' + suf, 'poe2', '기본', kop + '제왕의 오브', (lv ? ['', 'Greater ', 'Perfect '][lv] : '') + 'Regal Orb', (it, ctx) => {
    notCorrupt(it); need(it.rarity === 'magic', '마법 아이템에만 사용'); it.rarity = 'rare';
    let o = Object.assign({ minLvl: fl('regal') }, sp);
    if (omen(ctx, 'sin_coro')) o.sides = ['p']; else if (omen(ctx, 'dex_coro')) o.sides = ['s'];
    if (omen(ctx, 'homo_coro')) o.filter = homoFilter(it);
    need(addRandom(it, o), '추가 불가');
  });
  def('p2_chaos' + suf, 'poe2', '기본', kop + '카오스 오브', (lv ? ['', 'Greater ', 'Perfect '][lv] : '') + 'Chaos Orb', (it, ctx) => {
    notCorrupt(it); need(it.rarity === 'rare', '희귀 아이템에만 사용');
    let c = removable(it);
    if (omen(ctx, 'sin_eras')) c = c.filter(x => x.m.side === 'p'); else if (omen(ctx, 'dex_eras')) c = c.filter(x => x.m.side === 's');
    need(c.length, '제거 가능한 모드 없음');
    let victim;
    if (omen(ctx, 'whittling')) { const mn = Math.min(...c.map(x => modReq(it, x.m))); victim = pick(c.filter(x => modReq(it, x.m) === mn)); }
    else victim = pick(c);
    const removed = removeIdx(it, victim.i);
    need(addRandom(it, Object.assign({ minLvl: fl('chaos'), filter: m => !(removed.id && m.id === removed.id) }, sp)), '추가 불가');
  }, { spam: true });
  def('p2_exalt' + suf, 'poe2', '기본', kop + '엑잘티드 오브', (lv ? ['', 'Greater ', 'Perfect '][lv] : '') + 'Exalted Orb', (it, ctx) => {
    notCorrupt(it); need(it.rarity === 'rare', '희귀 아이템에만 사용');
    let o = Object.assign({ minLvl: fl('exalt') }, sp);
    if (omen(ctx, 'sin_exalt')) o.sides = ['p']; else if (omen(ctx, 'dex_exalt')) o.sides = ['s'];
    if (omen(ctx, 'homo_exalt')) o.filter = homoFilter(it);
    if (omen(ctx, 'cata_exalt')) { const f = catalystMul(it); need(f, '촉매 품질이 없음 (장신구)'); o.weightMul = f; ctx.after = w => { w.quality = { tag: null, val: 0 }; }; }
    const n = omen(ctx, 'greater_exalt') ? 2 : 1;
    let ok = 0; for (let i = 0; i < n; i++) if (addRandom(it, o)) ok++;
    need(ok, '빈 자리/추가 가능한 모드 없음');
    if (ctx.after) ctx.after(it);
  });
}
function modReq(it, m) { return m.id ? DB[it.game].mods[m.id].req : 0; }
function homoFilter(it) {
  const tags = new Set(); for (const m of it.mods) if (m.id) for (const t of M(it, m).itags) tags.add(t);
  return m => m.itags.some(t => tags.has(t));
}
def('p2_alch', 'poe2', '기본', '연금술의 오브', 'Orb of Alchemy', (it, ctx) => {
  notCorrupt(it); need(it.rarity === 'normal' || it.rarity === 'magic', '일반/마법 아이템에 사용');
  it.rarity = 'rare'; it.mods = it.mods.filter(m => m.frac);
  if (omen(ctx, 'sin_alch')) { while (sideCount(it, 'p') < 3 && addRandom(it, { sides: ['p'] })); }
  else if (omen(ctx, 'dex_alch')) { while (sideCount(it, 's') < 3 && addRandom(it, { sides: ['s'] })); }
  fillRare(it, 4);
});
def('p2_annul', 'poe2', '기본', '소멸의 오브', 'Orb of Annulment', (it, ctx) => {
  notCorrupt(it); need(it.rarity !== 'normal', '모드가 없습니다');
  let c = removable(it);
  if (omen(ctx, 'light')) c = c.filter(x => x.m.desec || x.m.hiddenD);
  else { if (omen(ctx, 'sin_annul')) c = c.filter(x => x.m.side === 'p'); else if (omen(ctx, 'dex_annul')) c = c.filter(x => x.m.side === 's'); }
  need(c.length, '제거 가능한 모드 없음');
  const n = omen(ctx, 'greater_annul') ? 2 : 1;
  for (let k = 0; k < n && c.length; k++) { const x = pick(c); c = c.filter(y => y !== x); it.mods.splice(it.mods.indexOf(x.m), 1); }
});
def('p2_divine', 'poe2', '기본', '신성한 오브', 'Divine Orb', (it, ctx) => {
  notCorrupt(it);
  if (omen(ctx, 'blessed')) { need(it.imps.length, '고유 속성 없음'); for (const m of it.imps) m.r = rollFracs(DB.poe2.mods[m.id]); return; }
  need(it.mods.length, '모드가 없습니다');
  if (omen(ctx, 'sanct')) { need(it.rarity === 'rare', '희귀 아이템 필요'); for (const m of it.mods) if (m.id) m.mult = +(0.78 + rnd() * 0.44).toFixed(3); it.sanctified = true; ctx.note = '신성화: 각 모드 수치 ×78~122%'; return; }
  for (const m of it.mods) if (!m.frac && m.id) m.r = rollFracs(M(it, m));
});
def('p2_fracture', 'poe2', '기본', '분열의 오브', 'Fracturing Orb', (it) => {
  // 1.0: "at least 4 Fracturable modifiers" — assumed to exclude crafted (essence/alloy) mods and unrevealed desecrated mods
  notCorrupt(it); need(it.rarity === 'rare', '희귀 아이템에만 사용'); need(!it.mods.some(m => m.frac), '이미 분열된 모드가 있음');
  const c = it.mods.filter(m => m.id && !m.hiddenD && !m.crafted); need(c.length >= 4, '분열 가능한 모드 4개 이상 필요'); pick(c).frac = true;
});
// ===== PoE2 0.5 sockets & runes (Runes of Aldur) =====
// Artificer's Orb socket cap: body armour / two-handed martial weapons 2, other martial weapons & armour 1;
// Runeforged (exceptional) bases are treated as +1 (assumption: guides use 2-socket exceptional gloves).
const SOCK2 = ['Body Armour', 'Two Hand Mace', 'Warstaff', 'Bow', 'Crossbow', 'Spear', 'Two Hand Sword'];
const NOSOCK = ['Amulet', 'Ring', 'Belt', 'Quiver', 'Wand', 'Staff', 'Sceptre', 'Focus', 'Jewel', 'Talisman'];
function socketCap(it) { if (NOSOCK.includes(it.base.cls)) return 0; return (SOCK2.includes(it.base.cls) ? 2 : 1) + (it.base.tags.includes('runeforged') ? 1 : 0); }
def('p2_artificer', 'poe2', '룬', '세공사의 오브', "Artificer's Orb", (it) => {
  notCorrupt(it); const cap = socketCap(it); need(cap > 0, '무기·갑옷에만 소켓을 낼 수 있음'); need((it.sockets || 0) < cap, `소켓 한도(${cap}) 도달`); it.sockets = (it.sockets || 0) + 1;
});
const RUNES2 = { serle: ["Serle's Triumph", '세를의 승리', null], kolr: ["Kolr's Hunt", '콜르의 사냥', 'Gloves'] };
for (const [rk, [en, ko, cls]] of Object.entries(RUNES2)) def('p2_rune_' + rk, 'poe2', '룬', ko, en, (it) => {
  notCorrupt(it); need(socketCap(it) > 0, '장비(무기·갑옷)에만 사용'); if (cls) need(it.base.cls === cls, '장갑에만 사용');
  it.runes = it.runes || []; need(!it.runes.includes(rk), '아이템당 1개로 제한'); need((it.sockets || 0) > it.runes.length, '빈 소켓이 필요 (세공사의 오브)');
  it.runes.push(rk);
}, { rune: rk });
def('p2_vaal', 'poe2', '기본', '바알 오브', 'Vaal Orb', (it, ctx) => {
  // poe2wiki: non-unique equipment — 25% no change / 25% reroll up to three modifiers / 25% Vaal enchantment / 25% +1 socket (weapons & armour; wand/staff: quality)
  notCorrupt(it); it.corrupted = true;
  const outcomes = omen(ctx, 'corruption') ? [1, 2, 3] : [0, 1, 2, 3]; const o = pick(outcomes);
  if (o === 0) ctx.note = '변화 없음';
  else if (o === 1) {
    const k = 1 + Math.floor(rnd() * 3); let c = removable(it).filter(x => x.m.id); let done = 0;
    for (let i = 0; i < k && c.length; i++) { const x = pick(c); c = c.filter(y => y !== x); const side = x.m.side; it.mods.splice(it.mods.indexOf(x.m), 1); if (addRandom(it, { sides: [side] }) || addRandom(it)) done++; }
    ctx.note = `모드 ${done}개 재굴림`;
  } else if (o === 2) { const p = pool(it, { doms: ['z'], sides: ['x'], ignoreCap: true, ignoreGroups: true }); const x = wpick(p, e => e.w); if (x) { it.imps.push({ id: x.m.id, r: rollFracs(x.m), corr: true }); ctx.note = '바알 인챈트 추가'; } else ctx.note = '변화 없음(인챈트 없음)'; }
  else {
    if (['Wand', 'Staff'].includes(it.base.cls)) { it.quality = { tag: it.quality && it.quality.tag || null, val: Math.min(23, (it.quality ? it.quality.val : 20) + 1 + Math.floor(rnd() * 3)) }; ctx.note = '품질 증가(최대 23%)'; }
    else if (/Ring|Amulet|Belt|Jewel|Quiver/.test(it.base.cls)) ctx.note = '변화 없음(소켓 불가 종류)';
    else { it.sockets = (it.sockets || 0) + 1; ctx.note = '소켓 +1 (한도 무시)'; }
  }
});
def('p2_architect', 'poe2', '기본', '건축가의 오브', "Architect's Orb", (it, ctx) => {
  need(it.corrupted, '타락한 아이템에만 사용'); need(!it.twice, '이미 이중 타락');
  if (rnd() < 0.5) { ctx.destroy = true; ctx.note = '아이템 파괴!'; return; }
  const p = pool(it, { doms: ['z'], sides: ['x'], ignoreCap: true, ignoreGroups: true }).filter(e => !it.imps.some(i => i.id === e.m.id));
  const x = wpick(p, e => e.w); if (x) it.imps.push({ id: x.m.id, r: rollFracs(x.m), corr: true }); it.twice = true; ctx.note = '두 번째 타락 인챈트';
});

// ---------- PoE2 essences (exact poe2db tables) ----------
const G = {
  ARM: ['Body Armour', 'Helmet', 'Gloves', 'Boots', 'Shield', 'Buckler', 'Focus'], JEW: ['Amulet', 'Ring'], BELT: ['Belt'],
  H1: ['One Hand Mace', 'Spear', 'Bow', 'Dagger', 'One Hand Sword'], H2: ['Two Hand Mace', 'Warstaff', 'Crossbow', 'Talisman', 'Two Hand Sword'],
  MELEE: ['One Hand Mace', 'Spear', 'Two Hand Mace', 'Warstaff', 'Talisman', 'Dagger', 'One Hand Sword', 'Two Hand Sword'], BOWS: ['Bow', 'Crossbow'], CAST: ['Focus', 'Wand'], STAFF: ['Staff'],
};
G.MARTIAL = [...G.H1, ...G.H2]; G.EQUIP = [...G.ARM, ...G.JEW, ...G.BELT, ...G.MARTIAL, 'Wand', 'Staff', 'Sceptre', 'Quiver'];
const g = (...k) => k.flatMap(x => G[x] || [x]);
const RE = {
  life: /^\+\(\d+-\d+\) to maximum Life$/, mana: /^\+\(\d+-\d+\) to maximum Mana$/, def: /^\(\d+-\d+\)% increased (Armour|Evasion Rating|Energy Shield|Armour and Evasion|Armour and Energy Shield|Evasion and Energy Shield|Armour, Evasion and Energy Shield)$/,
  phys: /^Adds .* Physical Damage$/, fire: /^Adds .* Fire Damage$/, cold: /^Adds .* Cold Damage$/, light: /^Adds .* Lightning Damage$/,
  chaosR: /to Chaos Resistance$/, fireR: /^\+\(\d+-\d+\)% to Fire Resistance$/, coldR: /^\+\(\d+-\d+\)% to Cold Resistance$/, lightR: /^\+\(\d+-\d+\)% to Lightning Resistance$/,
  acc: /^\+\(\d+-\d+\) to Accuracy Rating$/, spell: /^\(\d+-\d+\)% increased Spell Damage$/, aspd: /^\(\d+-\d+\)% increased Attack Speed$/, cspd: /^\(\d+-\d+\)% increased Cast Speed$/,
  attr: /^\+\(\d+-\d+\) to (Strength|Dexterity|Intelligence)$/, rar: /increased Rarity of Items found$/, cmd: /^Allies in your Presence deal .*increased Damage$/,
  crit: /to Critical Hit Chance$/, scrit: /increased Critical Hit Chance for Spells$/,
};
// [family, ko, {Lesser:[[classes, re, v]], '':[], Greater:[], Perfect:[]}]   v = a range minimum (or literal) the mod must show
const E2 = [
  ['the Body', '육체', { Lesser: [[g('ARM', 'BELT'), 'life', 30], [g('JEW'), 'life', 20]], '': [[['Belt', 'Body Armour', 'Helmet', 'Shield', 'Buckler'], 'life', 85], [['Amulet', 'Boots', 'Gloves', 'Ring', 'Focus'], 'life', 70]], Greater: [[['Belt', 'Body Armour', 'Helmet', 'Shield', 'Buckler'], 'life', 100], [['Amulet', 'Boots', 'Gloves', 'Focus'], 'life', 85]], Perfect: [[['Body Armour'], /increased maximum Life$/, 8]] }],
  ['the Mind', '정신', { Lesser: [[['Belt', 'Boots', 'Gloves', 'Helmet', 'Amulet', 'Ring', 'Focus'], 'mana', 25]], '': [[['Belt', 'Boots', 'Gloves', 'Helmet', 'Focus'], 'mana', 65], [g('JEW'), 'mana', 80]], Greater: [[['Belt', 'Boots', 'Gloves', 'Helmet', 'Focus'], 'mana', 80], [g('JEW'), 'mana', 90]], Perfect: [[['Ring'], /increased maximum Mana$/, 4]] }],
  ['Enhancement', '강화', { Lesser: [[g('ARM'), 'def', 27]], '': [[g('ARM'), 'def', 56]], Greater: [[g('ARM'), 'def', 68]], Perfect: [[['Amulet'], /Global Armour, Evasion and Energy Shield/, 20]] }],
  ['Abrasion', '마모', { Lesser: [[g('H1'), 'phys', 4], [g('H2'), 'phys', 5]], '': [[g('H1'), 'phys', 10], [g('H2'), 'phys', 14]], Greater: [[g('H1'), 'phys', 16], [g('H2'), 'phys', 23]], Perfect: [[g('H1'), /^Gain .*of Damage as Extra Physical Damage$/, 15], [g('H2'), /^Gain .*of Damage as Extra Physical Damage$/, 25]] }],
  ['Flames', '화염', { Lesser: [[g('H1'), 'fire', 4], [g('H2'), 'fire', 6]], '': [[g('H1'), 'fire', 20], [g('H2'), 'fire', 30]], Greater: [[g('H1'), 'fire', 35], [g('H2'), 'fire', 56]], Perfect: [[g('H1'), /^Gain .*of Damage as Extra Fire Damage$/, 15], [g('H2'), /^Gain .*of Damage as Extra Fire Damage$/, 25]] }],
  ['Ice', '얼음', { Lesser: [[g('H1'), 'cold', 3], [g('H2'), 'cold', 5]], '': [[g('H1'), 'cold', 17], [g('H2'), 'cold', 25]], Greater: [[g('H1'), 'cold', 31], [g('H2'), 'cold', 46]], Perfect: [[g('H1'), /^Gain .*of Damage as Extra Cold Damage$/, 15], [g('H2'), /^Gain .*of Damage as Extra Cold Damage$/, 25]] }],
  ['Electricity', '전기', { Lesser: [[g('H1'), 'light', 13], [g('H2'), 'light', 19]], '': [[g('H1'), 'light', 55], [g('H2'), 'light', 80]], Greater: [[g('H1'), 'light', 85], [g('H2'), 'light', 128]], Perfect: [[g('H1'), /^Gain .*of Damage as Extra Lightning Damage$/, 15], [g('H2'), /^Gain .*of Damage as Extra Lightning Damage$/, 25]] }],
  ['Ruin', '파멸', { Lesser: [[g('ARM', 'BELT', 'JEW'), 'chaosR', 4]], '': [[g('ARM', 'BELT', 'JEW'), 'chaosR', 8]], Greater: [[g('ARM', 'BELT', 'JEW'), 'chaosR', 16]], Perfect: [[['Body Armour'], /Physical Damage from Hits taken as Chaos Damage/, 10]] }],
  ['Battle', '전투', { Lesser: [[g('MARTIAL'), 'acc', 61]], '': [[g('MARTIAL'), 'acc', 124]], Greater: [[g('MARTIAL', 'Gloves', 'Quiver'), 'acc', 237]], Perfect: [[g('H1'), /^\+2 to Level of all Attack Skills$/], [g('H2'), /^\+3 to Level of all Attack Skills$/]] }],
  ['Sorcery', '마법', { Lesser: [[g('CAST'), 'spell', 35], [g('STAFF'), 'spell', 69]], '': [[g('CAST'), 'spell', 55], [g('STAFF'), 'spell', 109]], Greater: [[g('CAST'), 'spell', 75], [g('STAFF'), 'spell', 149]], Perfect: [[['Wand'], /^\+3 to Level of all Spell Skills$/], [g('STAFF'), /^\+5 to Level of all Spell Skills$/]] }],
  ['Haste', '가속', { Lesser: [[g('MELEE'), 'aspd', 11], [g('BOWS'), 'aspd', 8]], '': [[g('MELEE'), 'aspd', 17], [g('BOWS'), 'aspd', 11]], Greater: [[g('MELEE'), 'aspd', 23], [g('BOWS'), 'aspd', 14]], Perfect: [[g('MARTIAL'), /Onslaught on Killing Hits/]] }],
  ['the Infinite', '무한', { Lesser: [[g('EQUIP'), 'attr', 9]], '': [[g('EQUIP'), 'attr', 17]], Greater: [[g('EQUIP'), 'attr', 25]], Perfect: [[['Amulet'], /^\(\d+-\d+\)% increased (Strength|Dexterity|Intelligence)$/, 7]] }],
  ['Seeking', '탐색', { Lesser: [[g('MARTIAL'), 'crit', 1.51], [g('CAST'), 'scrit', 34], [g('STAFF'), 'scrit', 50]], '': [[g('MARTIAL'), 'crit', 2.11], [g('CAST'), 'scrit', 40], [g('STAFF'), 'scrit', 60]], Greater: [[g('MARTIAL'), 'crit', 3.11], [g('CAST'), 'scrit', 47], [g('STAFF'), 'scrit', 70]], Perfect: [[['Body Armour'], /reduced Critical Damage Bonus$/, 40]] }],
  ['Insulation', '단열', { Lesser: [[g('ARM', 'BELT', 'JEW'), 'fireR', 11]], '': [[g('ARM', 'BELT', 'JEW'), 'fireR', 21]], Greater: [[g('ARM', 'BELT', 'JEW'), 'fireR', 31]], Perfect: [[['Belt'], /of Fire Damage taken Recouped as Life$/, 26]] }],
  ['Thawing', '해빙', { Lesser: [[g('ARM', 'BELT', 'JEW'), 'coldR', 11]], '': [[g('ARM', 'BELT', 'JEW'), 'coldR', 21]], Greater: [[g('ARM', 'BELT', 'JEW'), 'coldR', 31]], Perfect: [[['Helmet'], /of Cold Damage taken Recouped as Life$/, 26]] }],
  ['Grounding', '접지', { Lesser: [[g('ARM', 'BELT', 'JEW'), 'lightR', 11]], '': [[g('ARM', 'BELT', 'JEW'), 'lightR', 21]], Greater: [[g('ARM', 'BELT', 'JEW'), 'lightR', 31]], Perfect: [[['Gloves'], /of Lightning Damage taken Recouped as Life$/, 26]] }],
  ['Alacrity', '민첩함', { Lesser: [[g('CAST'), 'cspd', 13], [g('STAFF'), 'cspd', 20]], '': [[g('CAST'), 'cspd', 17], [g('STAFF'), 'cspd', 26]], Greater: [[g('CAST'), 'cspd', 25], [g('STAFF'), 'cspd', 38]], Perfect: [[g('CAST'), /Mana Cost Efficiency$/, 18], [g('STAFF'), /Mana Cost Efficiency$/, 28]] }],
  ['Opulence', '풍요', { Lesser: [[['Boots', 'Gloves', 'Helmet', 'Amulet', 'Ring'], 'rar', 6]], '': [[['Boots', 'Gloves', 'Helmet', 'Amulet', 'Ring'], 'rar', 11]], Greater: [[['Boots', 'Gloves', 'Helmet', 'Amulet', 'Ring'], 'rar', 15]], Perfect: [[['Gloves'], /Quantity of Gold Dropped/, 10]] }],
  ['Command', '지휘', { Lesser: [[['Sceptre'], 'cmd', 35]], '': [[['Sceptre'], 'cmd', 55]], Greater: [[['Sceptre'], 'cmd', 75]], Perfect: [[['Sceptre'], /^Aura Skills have .*increased Magnitudes$/, 15]] }],
];
const E2C = [ // corrupted / special essences: rare item, remove random + add
  ['Hysteria', '히스테리아', [[['Helmet'], /^\+1 to Level of all Minion Skills$/], [['Body Armour'], /Physical Thorns damage$/, 64], [['Gloves'], /^\(\d+-\d+\)% increased Critical Damage Bonus$/, 25], [['Boots'], /^30% increased Movement Speed$/], [['Ring'], /increased Mana Regeneration Rate$/, 50], [['Amulet'], /of Damage taken Recouped as Life$/, 19], [['Belt'], /to Stun Threshold$/, 254], [['Shield', 'Buckler'], /increased Block chance$/, 20], [['Quiver'], /Damage with Bow Skills$/, 43], [['Focus'], /Energy Shield Recharge Rate$/, 20]]],
  ['Delirium', '섬망', [[['Body Armour'], 'id:EssenceGrantedPassive']]],
  ['Horror', '공포', [[['Gloves', 'Boots'], 'id:EssenceLocalRuneAndSoulCoreEffect1']]],
  ['Insanity', '광기', [[['Belt'], 'id:EssenceCorruptForTwoEnchantments1']]],
  ['the Breach', '균열', [[['Amulet', 'Ring'], 'id:EssenceBreach']]],
];
function essMatch(it, specs) {
  const cls = it.base.cls; const d = DB.poe2; const out = [];
  for (const [classes, re, v] of specs) {
    if (!classes.includes(cls)) continue;
    if (typeof re === 'string' && re.startsWith('id:')) { const m = d.mods[re.slice(3)]; if (m) out.push(m); continue; }
    const rx = typeof re === 'string' ? RE[re] : re; const tags = itemTags(it);
    for (const m of d.modList) {
      if (m.dom !== 'i' && m.dom !== 's') continue; if (!rx.test(m.text)) continue;
      if (v != null) {
        const R = re === 'light' ? m.ranges[m.ranges.length - 1] : m.ranges[0];
        const ok = R ? Math.abs(Math.min(R[0], R[1]) - v) < 1e-6 : m.text.includes(String(v)); if (!ok) continue;
      }
      // regular tiered mods must be able to spawn on this base; essence-only mods are exempt
      if (m.dom === 'i' && typeof re === 'string' && baseWeight(m, tags) <= 0) continue;
      out.push(m);
    }
  }
  // essence-only versions win over look-alike regular mods
  const ess = out.filter(m => m.dom === 's'); const res = ess.length ? ess : out;
  const seen = new Set(); return res.filter(m => { const k = m.text + m.gen; if (seen.has(k)) return false; seen.add(k); return true; });
}
function applyE2(it, ctx, mods, perfectLike, label) {
  notCorrupt(it);
  need(mods.length, '이 아이템 종류에는 사용할 수 없는 정수');
  const tmp = clone(it); tmp.base = it.base; let removedSide = null;
  if (perfectLike) {
    need(it.rarity === 'rare', '희귀 아이템에만 사용');
    let c = removable(tmp);
    if (omen(ctx, 'sin_crys')) c = c.filter(x => x.m.side === 'p'); else if (omen(ctx, 'dex_crys')) c = c.filter(x => x.m.side === 's');
    need(c.length, '제거 가능한 모드 없음'); const v = pick(c); removedSide = v.m.side; tmp.mods.splice(v.i, 1);
  } else { need(it.rarity === 'magic', '마법 아이템에만 사용 (마법→희귀)'); tmp.rarity = 'rare'; }
  need(tmp.mods.filter(m => m.crafted).length < 1, '제작(정수) 모드는 아이템당 1개만 가능 (0.5)');
  const used = groupsOn(tmp);
  const ok = mods.filter(m => !m.groups.some(x => used.has(x)) && sideCount(tmp, m.gen) < maxAff(tmp, m.gen));
  need(ok.length, mods.some(m => m.groups.some(x => used.has(x))) ? '같은 계열 모드가 이미 있음' : '해당 쪽(접두/접미)에 빈 자리가 없음');
  Object.assign(it, tmp); addMod(it, pick(ok), { crafted: true, ess: true, frac: /the Breach/.test(label) || undefined });   // 1.0: Essence of the Breach's mod is fractured
  ctx.note = removedSide ? `${removedSide === 'p' ? '접두사' : '접미사'} 1개 제거 → ${label}` : '';
}
for (const [fam, ko, T] of E2) for (const [tier, tko] of [['Lesser', '하급 '], ['', ''], ['Greater', '상급 '], ['Perfect', '완벽한 ']]) {
  const en = `${tier ? tier + ' ' : ''}Essence of ${fam}`;
  def('p2_ess_' + (tier || 'N') + '_' + fam.replace(/\s/g, ''), 'poe2', '정수', `${tko}${ko}의 정수`, en, (it, ctx) => applyE2(it, ctx, essMatch(it, T[tier]), tier === 'Perfect', en), { essFam: ko, essTier: tier || 'N', essSpec: T[tier] });
}
for (const [fam, ko, spec] of E2C) def('p2_ess_C_' + fam.replace(/\s/g, ''), 'poe2', '정수', `${ko}의 정수`, `Essence of ${fam}`, (it, ctx) => applyE2(it, ctx, essMatch(it, spec), true, `Essence of ${fam}`), { essFam: ko, essTier: 'C', essSpec: spec });
def('p2_ess_C_Abyss', 'poe2', '정수', '심연의 정수', 'Essence of the Abyss', (it, ctx) => {
  notCorrupt(it); need(it.rarity === 'rare', '희귀 아이템에만 사용'); need(it.mods.filter(m => m.crafted).length < 1, '제작 모드 1개 한도');
  let c = removable(it); if (omen(ctx, 'sin_crys')) c = c.filter(x => x.m.side === 'p'); else if (omen(ctx, 'dex_crys')) c = c.filter(x => x.m.side === 's');
  need(c.length, '제거 가능한 모드 없음'); const v = pick(c); it.mods.splice(v.i, 1);
  const side = v.m.side; addMod(it, DB.poe2.mods[side === 'p' ? 'EssenceAbyssPrefix' : 'EssenceAbyssSuffix'], { crafted: true, ess: true, mark: true });
  ctx.note = '심연 군주의 표식 → 다음 신성모독이 이 표식을 더 높은 티어의 숨겨진 모드로 대체';
}, { essFam: '심연', essTier: 'C' });

// ---------- Alloys (Runes of Aldur, 0.5): remove random, add crafted (shares the 1-crafted slot) ----------
const AL = [
  ['Runic', '룬', [[['Ring'], 'AlloyMaximumRunicWard1'], [['Amulet'], 'AlloyMaximumRunicWardPercent1'], [['Belt'], 'AlloyRunicWardRechargeRate1']]],
  ['Adaptive', '적응형', [[['Staff'], 'AlloyDamageAsExtraFireTwoHandWhileMissingRunicWard1'], [['Wand'], 'AlloyDamageAsExtraFireWhileMissingRunicWard1'], [['Sceptre'], 'AlloyPuppetMasterChance1'], [['Gloves'], 'AlloyAttackSpeedIfMissingWardRecently1']]],
  ['Protective', '보호', [[['Belt'], 'AlloyRecoverRunicWardOnCharmUse1'], [g('MARTIAL', 'Wand', 'Staff', 'Sceptre'), 'AlloyMaximumRunicWardWeapon1'], [['Shield', 'Buckler'], 'AlloyRunicWardOnBlock1']]],
  ['Expansive', '확장형', [[['Gloves'], 'AlloyRemnantPickupRange1'], [['Body Armour'], 'AlloyPresenceAreaOfEffect1'], [['Helmet'], 'AlloyManaCostEfficiency1'], [['Boots'], 'AlloyTemporaryMinionSkillLimit1']]],
  ['Swift', '신속', [[['Gloves'], 'AlloyCastSpeedGloves1'], [['Ring'], 'AlloyAttackSpeedRing1'], [['Belt'], 'AlloyFlaskChargesPerSecond1'], [['Shield', 'Buckler', 'Focus'], 'AlloyTotemPlacementSpeed1']]],
  ['Cyclonic', '회오리', [[['Body Armour'], 'AlloyReducedSlowPotency1'], [['Boots'], 'AlloySkillEffectDuration1'], [['Gloves'], 'AlloyDamagingAilmentDuration1'], [['Helmet'], 'AlloyArchonDuration1']]],
  ['Prismatic', '프리즘', [[['Gloves'], 'AlloyElementalPenetration1'], [g('MARTIAL'), 'AlloyAilmentMagnitude1'], [['Focus', 'Staff', 'Wand'], 'AlloyExposureEffect1'], [['Sceptre'], 'AlloyMinionDamagingAilmentMagnitude1']]],
  ['Mystic', '신비', [[['Helmet'], 'AlloySpellAreaOfEffect1'], [['Gloves'], 'AlloyAttackAreaOfEffect1'], [['Boots'], 'AlloySpiritOnBoots1'], [['Quiver'], 'AlloyChanceToChain1'], [['Wand', 'Staff'], 'AlloyMaximumElementalInfusions1']]],
  ['Sovereign', '군주', [[g('MARTIAL', 'Wand', 'Staff', 'Sceptre'), 'AlloyEffectOfSocketedAugments1'], [g('ARM'), 'AlloyLocalWardIncreasePercent1'], [['Amulet', 'Ring', 'Belt'], 'AlloyEffectOfResistanceMods1']]],
  ['Celestial', '천상', [[['Staff', 'Wand'], 'AlloySpellLevelManaHybrid1'], [g('MARTIAL'), 'AlloyAccuracyAttackSpeedHybrid1'], [['Sceptre'], 'AlloyManaNearbyAllyAttackSpeedHybrid1']]],
  ['Transcendent', '초월', [[['Staff'], 'AlloyCastSpeedDamageAsExtraColdHybrid1'], [['Focus', 'Wand'], 'AlloyCastSpeedDamageAsExtraColdHybridOneHand1'], [g('MARTIAL'), 'AlloyAttributeIncreasedLocalPhysicalDamageHybrid1']]],
  ["The Runebinder's", '룬결속자', [[['Staff'], 'AlloyNaturesArchon1'], [['Wand'], 'AlloyElementalSkillLimit1'], [['Sceptre'], 'AlloyPuppeteerStacks1'], [['Crossbow'], 'AlloyBallistaLimit1'], [['Bow'], 'AlloyMarkEffect']]],
  ["The Runefather's", '룬아버지', [[['One Hand Mace', 'Two Hand Mace'], 'AlloyRetainGlory1'], [['Warstaff'], 'AlloyBellLimit1'], [['Spear'], 'AlloyMeleeStrikeRange1'], [['Talisman'], 'AlloyLightningDamageIgnites1']]],
];
for (const [n, ko, spec] of AL) def('p2_alloy_' + n.replace(/\W/g, ''), 'poe2', '합금', `${ko} 합금`, `${n} Alloy`, (it, ctx) => applyE2(it, ctx, essMatch(it, spec.map(([c, id]) => [c, 'id:' + id])), true, `${n} Alloy`), { essSpec: spec.map(([c, id]) => [c, 'id:' + id]) });

// ---------- Abyssal bones (Desecration) ----------
const BONES = [['Jawbone', '턱뼈', ['Bow', 'Crossbow', 'Spear', 'One Hand Mace', 'Two Hand Mace', 'Warstaff', 'Staff', 'Wand', 'Sceptre', 'Quiver', 'Talisman', 'Dagger', 'One Hand Sword', 'Two Hand Sword', 'TrapTool']],
  ['Collarbone', '쇄골', ['Amulet', 'Ring', 'Belt']], ['Rib', '갈비뼈', ['Body Armour', 'Boots', 'Gloves', 'Helmet', 'Shield', 'Buckler', 'Focus']], ['Cranium', '두개골', ['Jewel']]];
function desecPoolSize(it, side, minLvl) { const t = clone(it); t.base = it.base; return pool(t, { doms: ['D'], sides: [side], ignoreCap: true, minLvl }).length; }
for (const [bn, bko, cls] of BONES) {
  for (const [q, qko] of [['Gnawed', '갉아먹힌 '], ['Preserved', '보존된 '], ['Ancient', '고대 ']]) {
    if (bn === 'Cranium' && q !== 'Preserved') continue;
    def(`p2_bone_${q}_${bn}`, 'poe2', '신성모독', `${qko}${bko}`, `${q} ${bn}`, (it, ctx) => {
      notCorrupt(it); need(it.rarity === 'rare', '희귀 아이템에만 사용'); need(cls.includes(it.base.cls), '이 아이템 종류에 사용할 수 없는 뼈');
      if (q === 'Gnawed') need(it.ilvl <= 64, '갉아먹힌 뼈는 아이템 레벨 64 이하만');
      need(!it.mods.some(m => m.desec || m.hiddenD), '신성모독 모드가 있는 아이템은 다시 신성모독할 수 없음');
      const minLvl = q === 'Ancient' ? 40 : 0;
      const mark = it.mods.findIndex(m => m.mark);
      let side = null;
      if (mark >= 0) { side = it.mods[mark].side; it.mods.splice(mark, 1); ctx.note = '심연 표식을 대체 → '; }
      else {
        let forced = omen(ctx, 'sin_necro') ? 'p' : omen(ctx, 'dex_necro') ? 's' : null;
        const full = it.mods.length >= maxTotal(it);
        if (full) { const c = removable(it); need(c.length, '제거 가능한 모드 없음'); const v = pick(forced ? (c.filter(x => x.m.side === forced).length ? c.filter(x => x.m.side === forced) : c) : c); removeIdx(it, v.i); ctx.note = '모드가 가득 차서 무작위 1개 제거 → '; }
        // armour slots (body/gloves/boots/helmet) have no desecrated prefixes
        const open = ['p', 's'].filter(s => sideCount(it, s) < maxAff(it, s) && desecPoolSize(it, s, minLvl) > 0);
        if (forced) { need(open.includes(forced), forced === 'p' ? '접두사 신성모독 불가(빈 자리 없음 또는 이 종류엔 없음)' : '접미사 쪽 빈 자리 없음'); side = forced; }
        else { need(open.length, '신성모독 모드를 넣을 자리가 없음'); side = pick(open); }
      }
      const m = { id: null, side, hiddenD: true, r: [], minLvl: mark >= 0 ? Math.max(minLvl, 65) : minLvl };
      if (/Jawbone|Collarbone/.test(bn)) { if (omen(ctx, 'sovereign')) m.lord = 'Ulaman'; else if (omen(ctx, 'liege')) m.lord = 'Amanamu'; else if (omen(ctx, 'blackblooded')) m.lord = 'Kurgal'; }
      if (omen(ctx, 'echoes')) m.echo = 1;
      it.mods.push(m); ctx.note = (ctx.note || '') + '숨겨진 신성모독 모드 추가 → 해당 줄을 눌러 공개';
    });
  }
}
// Resistance fluxes (PoE2 0.5; since 1.0 one random mod per flux): transform an explicit Fire/Cold/Lightning resistance mod (single, maximum, "X and Chaos" hybrid,
// jewel radius) to the equivalent mod of one resistance. poe2db "Mod Equivalencies": elements map tier for tier; Void Flux maps
// the ranges below to Chaos. Roll position, fracture and desecration flags are kept. Mods with two elements (ring implicits) are not touched.
const FLUX = [['Blazing', '타오르는', 'Fire'], ['Chilling', '냉각', 'Cold'], ['Crackling', '파지직', 'Lightning'], ['Void', '공허', 'Chaos']];
const VOIDR = { '6-10': '4-7', '11-15': '8-11', '16-20': '12-15', '21-25': '16-19', '26-30': '16-19', '31-35': '20-23', '36-40': '20-23', '41-45': '24-27', '13-17': '24-27', '3-31': '3-41', '5-7': '4-5' };
const ELEM_RE = /\b(Fire|Cold|Lightning)\b/g;
function fluxTarget(game, mod, to) {
  const d = DB[game]; const tx = mod.text || '';
  if (!/Resistance/.test(tx) || /\n/.test(tx) || /all Elemental|Minion|Allies|Penetrat|Enemies/.test(tx)) return null;
  const els = tx.match(ELEM_RE) || []; if (els.length !== 1 || els[0] === to) return null;
  if (!d.fluxIdx) { d.fluxIdx = {}; for (const m of d.modList) { const k = m.gen + '|' + m.text; (d.fluxIdx[k] = d.fluxIdx[k] || []).push(m); } }
  let want;
  if (to !== 'Chaos') want = tx.replace(ELEM_RE, to);
  else {
    want = tx.replace(/\b(Fire|Cold|Lightning) and Chaos Resistances/, 'Chaos Resistance').replace(ELEM_RE, 'Chaos');
    if (!/Maximum/.test(tx)) want = want.replace(/\((\d+)-(\d+)\)/, (s, a, b) => VOIDR[a + '-' + b] ? '(' + VOIDR[a + '-' + b] + ')' : s);
  }
  const c = d.fluxIdx[mod.gen + '|' + want] || []; if (!c.length) return null;
  const twin = mod.id.replace(els[0], to);
  return c.find(m => m.id === twin) || c.find(m => m.dom === mod.dom) || c.find(m => m.dom === 'i') || c[0];
}
for (const [n, ko, to] of FLUX) def('p2_flux_' + to.toLowerCase(), 'poe2', '기본', `${ko} 플럭스`, `${n} Flux`, (it) => {
  notCorrupt(it); need(it.rarity === 'magic' || it.rarity === 'rare', '마법·희귀 아이템에만 사용');
  // 1.0: one random eligible mod per flux (0.5 transformed all of them)
  const c = it.mods.map(m => [m, m.id && fluxTarget(it.game, M(it, m), to)]).filter(x => x[1]);
  need(c.length, '바꿀 저항 모드가 없음'); const [m, t] = pick(c); m.id = t.id; if (m.r.length !== t.ranges.length) m.r = rollFracs(t);
}, { flux: to });
// ---------- PoE2 1.0 Reforging (Conquerors of Wraeclast) ----------
// A Forgemark currency puts a mark in place of a chosen explicit mod (the mod is gone); at the Reforging Bench every mark becomes a
// random mod from the item's normal pool (Greater: mod level 35+, Perfect: 50+), fractured. A Bloodmark (suffix only) becomes one of
// the 'conquerors' mods (domain 'B', level 65). An Upgrading Forgemark keeps the mod and the bench raises it one tier (assumed: one tier,
// and the result is fractured like the others). Items with a fractured mod can't be marked, so an item is reforged once.
// Sources: RePoE 1.0.0.2.4 item texts; outputlag (Greater 35 / Perfect 50, no marking with a fractured mod); u4gm (base metals item level ≤ 64).
const FG_ARM = ['Body Armour', 'Helmet', 'Gloves', 'Boots', 'Shield', 'Buckler', 'Focus'];
const FG_WPN = ['One Hand Mace', 'Two Hand Mace', 'Spear', 'Warstaff', 'Talisman', 'Bow', 'Crossbow', 'Wand', 'Staff', 'Sceptre', 'Dagger', 'One Hand Sword', 'Two Hand Sword', 'TrapTool', 'Quiver'];
const FORGE = [ // id, en, ko, kind (f = Forgemark, u = Upgrading, b = Bloodmark), min mod level, item classes, max item level
  ['crimson_iron', 'Crimson Iron', 'Crimson Iron', 'f', 0, FG_WPN, 64], ['sanguine_iron', 'Sanguine Iron', 'Sanguine Iron', 'f', 35, FG_WPN], ['sovereign_iron', 'Sovereign Iron', 'Sovereign Iron', 'f', 50, FG_WPN],
  ['scarlet_hide', 'Scarlet Hide', 'Scarlet Hide', 'f', 0, [...FG_ARM, 'Belt'], 64], ['incurable_hide', 'Incurable Hide', 'Incurable Hide', 'f', 35, [...FG_ARM, 'Belt']], ['undying_hide', 'Undying Hide', 'Undying Hide', 'f', 50, [...FG_ARM, 'Belt']],
  ['vermilion_gold', 'Vermilion Gold', 'Vermilion Gold', 'f', 0, ['Amulet', 'Ring'], 64], ['auric_gold', 'Auric Gold', 'Auric Gold', 'f', 35, ['Amulet', 'Ring']], ['eternal_gold', 'Eternal Gold', 'Eternal Gold', 'f', 50, ['Amulet', 'Ring']],
  ['raw_bloodstone', 'Raw Bloodstone', 'Raw Bloodstone', 'f', 0, ['Jewel']],
  ['crimson_copper', 'Crimson Copper', 'Crimson Copper', 'u', 0, FG_WPN], ['crimson_leather', 'Crimson Leather', 'Crimson Leather', 'u', 0, [...FG_ARM, 'Belt']], ['crimson_silver', 'Crimson Silver', 'Crimson Silver', 'u', 0, ['Amulet', 'Ring']],
  ['bv_komaki', 'Bloodvial of Komaki', 'Bloodvial of Komaki', 'b', 65, FG_WPN.filter(c => c !== 'Quiver')], ['bv_eldra', 'Bloodvial of Eldra', 'Bloodvial of Eldra', 'b', 65, FG_ARM],
  ['bv_rithva', 'Bloodvial of Rithva', 'Bloodvial of Rithva', 'b', 65, ['Amulet', 'Ring']], ['bv_sevira', 'Bloodvial of Sevira', 'Bloodvial of Sevira', 'b', 65, ['Amulet', 'Belt']],
];
const FORGE_BY = Object.fromEntries(FORGE.map(f => [f[0], f]));
// which mods a mark of this currency may go on (indexes into it.mods)
function forgeTargets(it, fid) {
  const f = FORGE_BY[fid]; if (!f || it.game !== 'poe2') return [];
  if (it.rarity !== 'rare' || it.corrupted || it.sanctified || it.mirrored || !f[5].includes(it.base.cls) || (f[6] && it.ilvl > f[6])) return [];
  if (f[3] === 'b' && it.ilvl < 65) return [];
  if (it.mods.some(m => m.frac)) return [];
  return it.mods.map((m, i) => i).filter(i => { const m = it.mods[i]; return m.id && !m.fm && !m.up && !m.hiddenD && (f[3] !== 'b' || m.side === 's'); });
}
function forgeMark(it, fid, idx) {
  const f = FORGE_BY[fid]; notCorrupt(it); need(it.rarity === 'rare', '희귀 아이템에만 사용');
  need(f[5].includes(it.base.cls), '이 장비 종류에는 사용할 수 없음'); need(!f[6] || it.ilvl <= f[6], '아이템 레벨 64 이하에만 사용');
  need(!it.mods.some(m => m.frac), '분열 모드가 있는 아이템에는 낙인을 찍을 수 없음');
  need(forgeTargets(it, fid).includes(idx), '이 모드에는 낙인을 찍을 수 없음');
  const m = it.mods[idx];
  if (f[3] === 'u') { m.up = 1; return; }
  it.mods[idx] = { id: null, side: m.side, r: [], fm: { k: f[3], lvl: f[4] } };
}
function reforge(it) {
  const d = DB[it.game]; need(it.mods.some(m => m.fm || m.up), '낙인이 찍힌 모드가 없음');
  for (let i = 0; i < it.mods.length; i++) {
    const m = it.mods[i];
    if (m.up) {
      const mod = d.mods[m.id]; const tr = tierOf(it, mod); delete m.up; m.frac = true;
      if (!tr || tr.t <= 1) continue;
      const tags = itemTags(it); const list = d.modList.filter(x => x.type === mod.type && x.gen === mod.gen && x.dom === mod.dom && baseWeight(x, tags) > 0).sort((a, b) => b.req - a.req);
      const nx = list[tr.t - 2]; if (nx && nx.req <= it.ilvl) { m.id = nx.id; if (m.r.length !== nx.ranges.length) m.r = rollFracs(nx); }
      continue;
    }
    if (!m.fm) continue;
    const tmp = clone(it); tmp.base = it.base; tmp.mods = it.mods.filter(x => x.id);
    const p = pool(tmp, { doms: [m.fm.k === 'b' ? 'B' : 'i'], sides: [m.side], ignoreCap: true, minLvl: m.fm.lvl });
    const x = wpick(p, e => e.w);
    if (!x) { it.mods.splice(i, 1); i--; continue; }   // nothing can roll: the mark is lost
    it.mods[i] = { id: x.m.id, side: m.side, r: rollFracs(x.m), frac: true };
  }
}
for (const f of FORGE) def('p2_forge_' + f[0], 'poe2', '재련', f[2], f[1], (it, ctx) => {
  need(ctx && ctx.idx != null, '낙인을 찍을 모드를 고르세요'); forgeMark(it, f[0], ctx.idx);
}, { forge: f[0], pickMod: true });
def('p2_reforge', 'poe2', '재련', '재련 작업대: 재련', 'Reforging Bench: reforge', (it) => { notCorrupt(it); reforge(it); }, { free: true });
// Catalysts (PoE2 jewellery)
const CATA = [['Flesh', '살점', 'life'], ['Neural', '신경', 'mana'], ['Carapace', '갑각', 'defences'], ["Uul-Netol's", '울네톨', 'physical'], ["Xoph's", '조프', 'fire'], ["Tul's", '툴', 'cold'], ["Esh's", '에쉬', 'lightning'], ["Chayula's", '차율라', 'chaos'], ['Reaver', '약탈자', 'attack'], ['Sibilant', '쉿소리', 'caster'], ['Skittering', '종종걸음', 'speed'], ['Adaptive', '적응', 'attribute'], ['Necrotic', '괴사', 'minion']];
for (const [n, ko, tag] of CATA) def('p2_cata_' + tag, 'poe2', '촉매', `${ko} 촉매`, `${n} Catalyst`, (it) => {
  notCorrupt(it); need(['Ring', 'Amulet'].includes(it.base.cls), '반지/목걸이에만 사용');
  if (!it.quality || it.quality.tag !== tag) it.quality = { tag, val: 0 };
  const qc = qualityCap(it); need(it.quality.val < qc, `품질 최대(${qc}%)`); it.quality.val = Math.min(qc, it.quality.val + 1);
});
const OMENS2 = [
  ['sin_exalt', '좌측의 승격', 'Sinistral Exaltation', '엑잘티드: 접두사만'], ['dex_exalt', '우측의 승격', 'Dextral Exaltation', '엑잘티드: 접미사만'],
  ['greater_exalt', '상위 승격', 'Greater Exaltation', '엑잘티드: 모드 2개'], ['homo_exalt', '균질화 승격', 'Homogenising Exaltation', '엑잘티드: 기존 모드와 같은 타입'],
  ['cata_exalt', '촉매화 승격', 'Catalysing Exaltation', '엑잘티드: 촉매 품질을 모두 소모해 해당 태그 확률↑'],
  ['sin_annul', '좌측의 무효화', 'Sinistral Annulment', '소멸: 접두사만'], ['dex_annul', '우측의 무효화', 'Dextral Annulment', '소멸: 접미사만'], ['greater_annul', '상위 무효화', 'Greater Annulment', '소멸: 2개'],
  ['sin_eras', '좌측의 삭제', 'Sinistral Erasure', '카오스: 접두사 제거'], ['dex_eras', '우측의 삭제', 'Dextral Erasure', '카오스: 접미사 제거'], ['whittling', '깎아내기', 'Whittling', '카오스: 최저 레벨 모드 제거'],
  ['sin_coro', '좌측의 즉위', 'Sinistral Coronation', '제왕: 접두사만'], ['dex_coro', '우측의 즉위', 'Dextral Coronation', '제왕: 접미사만'], ['homo_coro', '균질화 즉위', 'Homogenising Coronation', '제왕: 같은 타입'],
  ['sin_alch', '좌측의 연금술', 'Sinistral Alchemy', '연금술: 접두사 최대'], ['dex_alch', '우측의 연금술', 'Dextral Alchemy', '연금술: 접미사 최대'],
  ['sin_crys', '좌측의 결정화', 'Sinistral Crystallisation', '완벽/타락 정수·합금: 접두사 제거'], ['dex_crys', '우측의 결정화', 'Dextral Crystallisation', '완벽/타락 정수·합금: 접미사 제거'],
  ['sin_necro', '좌측의 강령술', 'Sinistral Necromancy', '뼈: 접두사로'], ['dex_necro', '우측의 강령술', 'Dextral Necromancy', '뼈: 접미사로'],
  ['echoes', '심연의 메아리', 'Abyssal Echoes', '공개 선택지 1회 재굴림'], ['light', '빛', 'Light', '소멸: 신성모독 모드만 제거'],
  ['sovereign', '군주', 'the Sovereign', '뼈: 울라만 모드 (무기/장신구)'], ['liege', '영주', 'the Liege', '뼈: 아마나무 모드'], ['blackblooded', '검은 피', 'the Blackblooded', '뼈: 쿠르갈 모드'],
  ['corruption', '타락', 'Corruption', '바알: 무변화 결과 제외'],
  ['sanct', '신성화', 'Sanctification', '신성: 수치×78~122% 후 신성화(잠김)'], ['blessed', '축복', 'the Blessed', '신성: 고유 속성만'],
];

// ---------- create item ----------
function newItem(game, baseName, ilvl, infl, cj) {
  const d = DB[game]; const base = d.bases.find(b => b.name === baseName);
  const it = { game, base, ilvl, rarity: 'normal', mods: [], imps: [], infl: infl || [], corrupted: false, sanctified: false, runes: [], br: rnd() };
  if (game === 'poe2' && base.tags.includes('runeforged')) it.sockets = socketCap(it);
  if (base.props && base.props.cj) { it.cj = base.props.cj.some(x => x[0] === cj) ? cj : base.props.cj[0][0]; it.nsk = base.props.sk[0]; }
  for (const id of base.imps) if (d.mods[id]) it.imps.push({ id, r: rollFracs(d.mods[id]) });
  return it;
}

// ---------- display ----------
function fmtVal(a, b, dec, f, mult) {
  let v = a + (b - a) * f; v *= mult;
  if (dec === 0) { v = Math.round(a + Math.floor((b - a + 1) * f)); v = Math.round(v * mult); if (a <= b) v = Math.max(Math.round(a * mult), Math.min(Math.round(b * mult), v)); }
  else v = +v.toFixed(dec);
  return v;
}
function flipSign(s) {
  if (/\+\d/.test(s)) return s.replace(/\+(\d)/g, '-$1');
  if (/\b(increased|more)\b/.test(s)) return s.replace(/\bincreased\b/g, 'reduced').replace(/\bmore\b/g, 'less');
  if (/\b(reduced|less)\b/.test(s)) return s.replace(/\breduced\b/g, 'increased').replace(/\bless\b/g, 'more');
  return s.replace(/(^|[^\d.-])(\d)/, '$1-$2');
}
function modText(it, m) {
  if (!m.id) return null; if (m.aspect) return m.aspect;
  const mod = DB[it.game].mods[m.id]; let i = 0;
  let mult = (m.mult || 1) * magnitudeMul(it, m, mod);
  if (qualityApplies(it, mod)) mult *= 1 + it.quality.val / 100;
  const neg = mult < 0; mult = Math.abs(mult);
  const s = mod.text.replace(/\((-?[\d.]+)-(-?[\d.]+)\)/g, (s, a, b) => { const R = mod.ranges[i]; const f = m.r[i] != null ? m.r[i] : 0.5; i++; return fmtVal(R[0], R[1], R[2], f, mult); });
  return neg ? s.split('\n').map(flipSign).join('\n') : s;
}

function modTextAdv(it, m) {
  if (!m.id) return null; if (m.aspect) return m.aspect;
  const mod = DB[it.game].mods[m.id]; let i = 0; let mult = (m.mult || 1) * magnitudeMul(it, m, mod);
  if (qualityApplies(it, mod)) mult *= 1 + it.quality.val / 100;
  const neg = mult < 0; mult = Math.abs(mult);
  const s = mod.text.replace(/\((-?[\d.]+)-(-?[\d.]+)\)/g, (s, a, b) => { const R = mod.ranges[i]; const f = m.r[i] != null ? m.r[i] : 0.5; i++; const v = fmtVal(R[0], R[1], R[2], f, mult); return R[0] === R[1] ? String(v) : `${v}(${a}-${b})`; });
  return neg ? s.split('\n').map(flipSign).join('\n') : s;
}
// item properties as the game shows them: base defences / weapon stats with local mods applied, requirements
function itemProps(it) {
  const P = it.base.props || {}; const out = { lines: [], req: null };
  const lines = [];
  for (const m of it.mods.concat(it.imps)) { if (!m.id) continue; const mod = DB[it.game].mods[m.id]; if (!mod || !/Local/i.test(mod.type + mod.id)) continue; for (const l of String(modText(it, m)).split('\n')) lines.push(l); }
  const num = (re) => { let s = 0; for (const l of lines) { const x = l.match(re); if (x) s += +x[1]; } return s; };
  const roll = ab => ab ? Math.round(ab[0] + (ab[1] - ab[0]) * (it.br != null ? it.br : 1)) : 0;
  const DEF = [['ar', 'Armour', /^\+(\d+) to Armour$/, /^(\d+)% increased Armour(?: and | ?, ?)?(?:Evasion|Energy Shield|Evasion and Energy Shield)?(?: Rating)?$/, /Armour/],
               ['ev', 'Evasion Rating', /^\+(\d+) to Evasion Rating$/, /^(\d+)% increased (?:Armour and |Armour, )?Evasion(?: Rating)?(?: and Energy Shield)?$/, /Evasion/],
               ['es', 'Energy Shield', /^\+(\d+) to maximum Energy Shield$/, /^(\d+)% increased (?:Armour and |Evasion and |Armour, Evasion and )?Energy Shield$/, /Energy Shield/],
               ['wd', 'Ward', /^\+(\d+) to Ward$/, /^(\d+)% increased Ward$/, /Ward/]];
  const pctFor = (word) => { let s = 0; for (const l of lines) { const x = l.match(/^(\d+)% increased (.+)$/); if (x && !/Physical|Attack|Critical|Damage|Speed|Rarity|Requirement/.test(x[2]) && new RegExp(word).test(x[2])) s += +x[1]; } return s; };
  for (const [k, label, flat, , word] of DEF) {
    if (!P[k]) continue; const base = roll(P[k]); const add = num(flat); const pct = pctFor(word.source);
    const v = Math.round((base + add) * (1 + pct / 100)); out.lines.push({ k, label, v, aug: add > 0 || pct > 0 });
  }
  if (P.bl) out.lines.push({ k: 'bl', label: 'Chance to Block', v: P.bl + '%', aug: false });
  if (P.pd) {
    let lo = P.pd[0], hi = P.pd[1]; for (const l of lines) { const x = l.match(/^Adds (\d+) to (\d+) Physical Damage$/); if (x) { lo += +x[1]; hi += +x[2]; } }
    const pp = num(/^(\d+)% increased Physical Damage$/); const f = 1 + pp / 100; const aug = lo !== P.pd[0] || pp > 0;
    out.lines.push({ k: 'pd', label: 'Physical Damage', v: `${Math.round(lo * f)}-${Math.round(hi * f)}`, aug });
    const el = []; for (const l of lines) { const x = l.match(/^Adds (\d+) to (\d+) (Fire|Cold|Lightning|Chaos) Damage$/); if (x) el.push([x[3], `${x[1]}-${x[2]}`]); }
    for (const [t, v] of el) out.lines.push({ k: 'el', label: t === 'Chaos' ? 'Chaos Damage' : 'Elemental Damage', v, cls: t.toLowerCase() });
  }
  if (P.cr) { const add = (() => { let s = 0; for (const l of lines) { const x = l.match(/^\+([\d.]+)% to Critical (?:Strike|Hit) Chance$/); if (x) s += +x[1]; } return s; })(); const pc = num(/^(\d+)% increased Critical (?:Strike|Hit) Chance$/);
    const v = (P.cr / 100 + add) * (1 + pc / 100); out.lines.push({ k: 'cr', label: it.game === 'poe2' ? 'Critical Hit Chance' : 'Critical Strike Chance', v: v.toFixed(2) + '%', aug: add > 0 || pc > 0 }); }
  if (P.at) { const as = num(/^(\d+)% increased Attack Speed$/); out.lines.push({ k: 'at', label: 'Attacks per Second', v: (1000 / P.at * (1 + as / 100)).toFixed(2), aug: as > 0 }); }
  if (P.rl) out.lines.push({ k: 'rl', label: 'Reload Time', v: (P.rl / 1000).toFixed(2), aug: false });
  if (P.sp) out.lines.push({ k: 'sp', label: 'Spirit', v: P.sp, aug: false });
  if (P.ms) out.lines.push({ k: 'ms', label: 'Movement Speed', v: (it.game === 'poe2' ? P.ms / 100 : P.ms) + '%', aug: false, neg: true });
  // requirements: base level, raised to 80% of the highest mod level; attributes reduced by local "reduced Attribute Requirements"
  if (P.rq) {
    let lvl = P.rq[0]; for (const m of it.mods) { if (!m.id) continue; const mod = DB[it.game].mods[m.id]; if (mod) lvl = Math.max(lvl, Math.floor(mod.req * 0.8)); }
    const red = (() => { let s = 0; for (const l of lines) { const x = l.match(/^(\d+)% reduced Attribute Requirements$/); if (x) s += +x[1]; } return s; })();
    const at = P.rq.slice(1).map(v => v ? Math.round(v * (1 - red / 100)) : 0);
    out.req = { lvl, str: at[0], dex: at[1], int: at[2], red: red > 0, lvlUp: lvl > P.rq[0] };
  }
  return out;
}
// Probability that the next random add hits a given mod family (for pool table)
function poolTable(it, opts) {
  const p = pool(it, opts || {}); const tot = p.reduce((s, e) => s + e.w, 0);
  const fam = {};
  for (const e of p) { const k = e.m.type + '|' + e.m.gen; (fam[k] = fam[k] || { type: e.m.type, gen: e.m.gen, w: 0, tiers: [] }).w += e.w; fam[k].tiers.push(e); }
  return { tot, fam: Object.values(fam).sort((a, b) => b.w - a.w) };
}

root.Craft = { isCluster, clusterEnchant, baseFx, qualityCap, qualityApplies, magnitudeMul, prep, DB, A, newItem, pool, poolTable, modText, modTextAdv, itemProps, tierOf, clone, CraftErr, applyPoe1Essence, applyFossils, harvestReforge, harvestKeep, harvestRes, benchOptions, benchCraft,
  revealOptions, revealChances, revealPool, reveal, OMENS2, BEAST, HARVEST_TAGS, HARVEST_ADD, harvestCost, harvestSame, harvestAdd, harvestInflReforge, harvestInflRandom, harvestDmg, LF, getSeed, setSeed, rnd, maxAff, maxTotal, socketCap, RUNES2, itemTags, baseWeight, INFL_NAMES, eldritchDominance, protectedSet, CATA, FLUX, fluxTarget, FORGE, forgeTargets, forgeMark, reforge, BONES, E2, essMatch, p2w, RECOMB, setWeights2, weightSource, variantKey, weightsMeta: () => W2META };
})(typeof window !== 'undefined' ? window : globalThis);

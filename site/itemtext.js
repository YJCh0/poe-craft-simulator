// ===== Item text import: the game's Ctrl+C / Ctrl+Alt+C text (PoE1 and PoE2) -> simulator item =====
(function (root) {
'use strict';
const C = root.Craft;
const INFL = { 'Shaper Item': 'shaper', 'Elder Item': 'elder', 'Crusader Item': 'crusader', 'Redeemer Item': 'eyrie', 'Hunter Item': 'basilisk', 'Warlord Item': 'adjudicator' };
const QT = { 'Attack Modifiers': 'attack', 'Caster Modifiers': 'caster', 'Life and Mana Modifiers': 'life|mana', 'Defence Modifiers': 'defences', 'Elemental Damage Modifiers': 'elemental', 'Physical and Chaos Damage Modifiers': 'physical|chaos', 'Resistance Modifiers': 'resistance', 'Attribute Modifiers': 'attribute', 'Speed Modifiers': 'speed', 'Critical Modifiers': 'critical', 'Prefix Modifiers': 'prefix', 'Suffix Modifiers': 'suffix', 'Life Modifiers': 'life', 'Mana Modifiers': 'mana' };
const SKIP = /^(Requirements|Sockets|Item Level|Level|Str|Dex|Int|Quality|Armour|Evasion Rating|Energy Shield|Ward|Spirit|Physical Damage|Elemental Damage|Chaos Damage|Fire Damage|Cold Damage|Lightning Damage|Critical (Strike )?(Chance|Hit Chance)|Attacks per Second|Weapon Range|Reload Time|Chance to Block|Block chance|Stack Size|Radius|Limited to|Note|Item Class|Rarity|Charm Slots|Experience|Map Tier|Talisman Tier|Requires)\b/i;
const FLAGS = /^(Corrupted|Mirrored|Split|Unidentified|Fractured Item|Synthesised Item|Searing Exarch Item|Eater of Worlds Item|Sanctified|Unmodifiable)$/;
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const clean = t => t.replace(/\[([^|\]]*\|)?([^\]]*)\]/g, '$2');
// "+95(90-99) to maximum Life" (Ctrl+Alt+C) -> "+95 to maximum Life"
const stripRanges = l => l.replace(/(\d)\((-?[\d.]+)[-–](-?[\d.]+)\)/g, '$1');

function rangeLine(l) {
  const ranges = []; let s = clean(l), out = '', last = 0; const tok = /\((-?[\d.]+)-(-?[\d.]+)\)|(-?\d+(?:\.\d+)?)/g; let m;
  while ((m = tok.exec(s))) { out += esc(s.slice(last, m.index)); out += '(-?[\\d.]+)'; ranges.push(m[1] != null ? [+m[1], +m[2], true] : [+m[3], +m[3], false]); last = tok.lastIndex; }
  out += esc(s.slice(last));
  return { re: new RegExp('^' + out.replace(/^\\\+/, '\\+?') + '$', 'i'), ranges };
}
// a text line matches a mod line when the words match and every number fits its range times the value multiplier
function matchLine(modLine, itemLine, mult) {
  const { re, ranges } = rangeLine(modLine); const x = clean(itemLine).match(re); if (!x) return null;
  const vals = [];
  for (let k = 0; k < ranges.length; k++) { const r = ranges[k], v = +x[k + 1]; let lo = Math.min(r[0], r[1]) * mult.lo, hi = Math.max(r[0], r[1]) * mult.hi; if (lo > hi) [lo, hi] = [hi, lo]; if (v < lo - 1 - 1e-9 || v > hi + 1 + 1e-9) return null; if (r[2]) vals.push({ v, lo: r[0], hi: r[1] }); }
  return vals;
}

// ---------- text -> fields ----------
function parse(text) {
  const raw = String(text || '').replace(/\r/g, '').split('\n').map(s => s.trim());
  const secs = []; let cur = [];
  for (const l of raw) { if (/^-{4,}$/.test(l)) { if (cur.length) secs.push(cur); cur = []; } else if (l) cur.push(l); }
  if (cur.length) secs.push(cur);
  const out = { cls: null, rarity: null, names: [], ilvl: null, quality: null, infl: [], flags: [], lines: [], skipped: [] };
  if (!secs.length) return out;
  const head = secs[0];
  for (const l of head) {
    let m;
    if ((m = l.match(/^Item Class:\s*(.+)$/i))) out.cls = m[1];
    else if ((m = l.match(/^Rarity:\s*(.+)$/i))) out.rarity = m[1].toLowerCase();
    else out.names.push(l);
  }
  let pending = null; // Ctrl+Alt+C header for the next lines
  for (const sec of secs.slice(1)) {
    for (const l0 of sec) {
      let m;
      if ((m = l0.match(/^Item Level:\s*(\d+)/i))) { out.ilvl = +m[1]; continue; }
      if ((m = l0.match(/^Quality(?: \(([^)]+)\))?:\s*\+?(\d+)%/i))) { out.quality = { label: m[1] || null, tag: m[1] ? QT[m[1]] || null : null, val: +m[2] }; continue; }
      if (INFL[l0]) { out.infl.push(INFL[l0]); continue; }
      if (FLAGS.test(l0)) { out.flags.push(l0.toLowerCase()); continue; }
      if (l0.startsWith('{')) {
        // { Prefix Modifier "Hale" (Tier: 8) — Life }  /  { Master Crafted Suffix Modifier ... }  /  { Implicit Modifier ... }
        const side = /Prefix/i.test(l0) ? 'p' : /Suffix/i.test(l0) ? 's' : null;
        pending = { side, name: (l0.match(/"([^"]+)"/) || [])[1] || null, tier: +((l0.match(/(?:Tier|Rank):\s*(\d+)/i) || [])[1] || 0) || null,
          crafted: /Crafted/i.test(l0), implicit: /Implicit|Enchant|Rune|Eater|Exarch|Searing|Corruption/i.test(l0), fractured: /Fractured/i.test(l0) };
        continue;
      }
      if (/^\(.*\)$/.test(l0)) continue;                 // reminder text
      if (SKIP.test(l0) || /:\s/.test(l0) && !/^Adds|^Gain|^Grants|^Added Small Passive Skills also grant/.test(l0)) { out.skipped.push(l0); continue; }
      let l = stripRanges(l0); const tags = [];
      for (;;) { const t = l.match(/\s*\((implicit|enchant|rune|crafted|fractured|desecrated|augmented|unmet|veiled|corrupted)\)$/i); if (!t) break; tags.push(t[1].toLowerCase()); l = l.slice(0, t.index); }
      if (/^Allocates /.test(l) && !pending) { out.skipped.push(l0); continue; }
      const p = pending || {};
      if (tags.includes('implicit') || tags.includes('enchant') || tags.includes('rune') || p.implicit) { out.skipped.push(l0); continue; }
      if (sec === secs[secs.length - 1] && !/\d/.test(l) && !p.side && secs.length > 3 && l.length > 60) { out.skipped.push(l0); continue; } // flavour text
      // PoE2 Time-Lost jewels: the game words radius mods as "Small/Notable Passive Skills in Radius also grant X"; the data has X
      const rad = l.match(/^(Small|Notable) Passive Skills in Radius also grant (.+)$/i); if (rad) l = rad[2];
      out.lines.push({ text: l, crafted: tags.includes('crafted') || !!p.crafted, fractured: tags.includes('fractured') || !!p.fractured, side: p.side || null, name: p.name || null, tier: p.tier || null, veiled: tags.includes('veiled') || /^Veiled /.test(l), desecrated: tags.includes('desecrated') });
    }
    pending = null;
  }
  return out;
}

// cluster jewels: the enchant line names the passive type; without one (trade text often drops enchants) pick the
// enchant whose mod pool explains the most mod lines
function clusterEnchant(base, f) {
  const cj = base.props && base.props.cj; if (!cj) return undefined;
  const norm = s => s.replace(/\s*\(enchant\)\s*$/i, '').replace(/[\d.+\-%]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
  const gr = f.skipped.map(l => l.match(/^Added Small Passive Skills grant:\s*(.+)$/i)).filter(Boolean).map(m => norm(m[1]));
  if (gr.length) { const hit = cj.find(x => x[2].split('\n').some(s => gr.includes(norm(s)))); if (hit) return hit[0]; }
  let best = null, bestN = -1;
  for (const x of cj) {
    const it = C.newItem('poe1', base.name, Math.min(100, f.ilvl || 86), undefined, x[0]);
    const txt = C.pool(it, { ignoreCap: true, ignoreGroups: true }).map(e => e.m.text);
    const n = f.lines.filter(L => txt.some(t => t.split('\n').some(s => matchLine(s, L.text, { lo: 1, hi: 1 })))).length;
    if (n > bestN) { best = x[0]; bestN = n; }
  }
  return best;
}

function findBase(game, f) {
  const d = C.DB[game]; if (!d) return null;
  const names = f.names.map(n => n.replace(/^(Superior|Synthesised|Exceptional)\s+/i, ''));
  // one in-game name, several variants (Two-Stone Ring: fire/cold, fire/lightning, cold/lightning): pick by the implicit line
  const imp = f.skipped.filter(l => /\(implicit\)/i.test(l)).map(l => l.replace(/\s*\(implicit\)/i, '').replace(/[\d.+\-%()]/g, '').replace(/\s+/g, ' ').trim().toLowerCase());
  const pickVar = list => { if (list.length < 2) return list[0]; for (const b of list) { const txt = b.imps.map(id => (d.mods[id] ? d.mods[id].text : '').replace(/[\d.+\-%()]/g, '').replace(/\s+/g, ' ').trim().toLowerCase()); if (txt.some(x => x && imp.includes(x))) return b; } return list[0]; };
  for (const n of names.slice().reverse()) { const list = d.bases.filter(x => x.name === n || x.real === n); if (list.length) return pickVar(list); }
  // magic items: "Hale Glorious Plate of the Whale" -> longest base name inside the line
  let best = null; for (const n of names) for (const b of d.bases) if (n.includes(b.real) && (!best || b.real.length > best.real.length)) best = b;
  return best ? pickVar(d.bases.filter(x => x.real === best.real)) : null;
}

// ---------- fields -> item ----------
function build(text, game) {
  const f = parse(text); const games = game ? [game, game === 'poe1' ? 'poe2' : 'poe1'] : ['poe1', 'poe2'];
  let g = null, base = null; for (const x of games) { base = findBase(x, f); if (base) { g = x; break; } }
  if (!base) return { err: 'base', fields: f };
  const d = C.DB[g]; const ilvl = f.ilvl || 86;
  const infl = g === 'poe1' ? f.infl : [];
  const it = C.newItem(g, base.name, Math.min(100, ilvl), infl.length ? infl : undefined, clusterEnchant(base, f));
  const nsk = f.skipped.map(l => l.match(/^Adds (\d+) Passive Skills/i)).find(Boolean); if (nsk && it.cj) it.nsk = +nsk[1];
  const rar = f.rarity && /unique|relic/.test(f.rarity) ? 'unique' : f.rarity && /magic/.test(f.rarity) ? 'magic' : f.rarity && /rare/.test(f.rarity) ? 'rare' : 'normal';
  it.rarity = rar === 'unique' ? 'rare' : rar;
  if (f.quality && f.quality.tag) it.quality = { tag: f.quality.tag, val: f.quality.val };
  if (f.flags.includes('corrupted')) it.corrupted = true;
  // candidate mods: natural pool plus special sources (essence, veiled, delve, desecrated) and bench crafts for "(crafted)" lines
  const doms = g === 'poe1' ? ['i', 's', 'u', 'd'] : ['i', 's', 'D'];
  const seen = new Set(), pool = [];
  for (const e of C.pool(it, { ignoreCap: true, ignoreGroups: true, doms })) if (!seen.has(e.m.id)) { seen.add(e.m.id); pool.push({ m: e.m, w: e.w }); }
  for (const m of d.modList) if (!seen.has(m.id) && (m.gen === 'p' || m.gen === 's') && ((doms.includes(m.dom) && m.dom !== 'i') || (m.dom === 'i' && /Delve/.test(m.id)) || (m.dom === 'c') || /Elevated/.test(m.name || '') && infl.length)) { seen.add(m.id); pool.push({ m, w: 0, special: m.dom !== 'c', bench: m.dom === 'c' }); }
  const lines = f.lines;
  const q = it.quality && it.quality.tag ? it.quality : null;
  const magOf = (tmp, m, r) => { const t = C.clone(tmp); t.base = it.base; t.mods.forEach(x => x.r = x.r.map(() => r)); return C.magnitudeMul(t, null, m); };
  function pass(magFor) {
    const used = new Array(lines.length).fill(false); const cands = [];
    for (const e of pool) {
      const ml = e.m.text.split('\n'); const assign = [], vals = []; const mult = magFor(e.m);
      for (const l of ml) { let hit = -1, v = null; for (let k = 0; k < lines.length; k++) { if (assign.includes(k)) continue; if (e.bench && !lines[k].crafted) continue; v = matchLine(l, lines[k].text, mult); if (v) { hit = k; break; } } if (hit < 0) { assign.length = 0; break; } assign.push(hit); vals.push(...v); }
      if (assign.length !== ml.length) continue;
      const L = lines[assign[0]]; let score = ml.length * 10;
      if (L.name && e.m.name === L.name) score += 20;
      if (L.side && L.side !== e.m.gen) score -= 30;
      if (L.tier) { const tr = C.tierOf(it, e.m); if (tr && tr.t === L.tier) score += 8; }
      if (e.special) score -= 2;
      if (L.crafted && e.bench) score += 15;  // "(crafted)" lines prefer bench mods, but PoE2 marks other sources the same way
      cands.push({ e, assign, vals, score, mult });
    }
    cands.sort((a, b) => b.score - a.score);
    const chosen = [], groups = new Set();
    for (const c of cands) { if (c.assign.some(j => used[j])) continue; if (c.e.m.groups.some(x => groups.has(x))) continue; c.assign.forEach(j => used[j] = true); c.e.m.groups.forEach(x => groups.add(x)); chosen.push(c); }
    return { chosen, used };
  }
  const qMul = m => q && C.qualityApplies(it, m) ? 1 + q.val / 100 : 1;
  // Reflecting Mist twins (mirrored ring/amulet): every mod is x1.5-2.1, half of them negative ("-25% to Lightning
  // Resistance"). Read negative lines with the sign flipped and all values with that multiplier.
  const neg = lines.map(L => /^-\d/.test(L.text)); lines.forEach((L, j) => { if (neg[j]) { L.orig = L.text; L.text = '+' + L.text.slice(1); } });
  const mist = f.flags.includes('mirrored') && /Ring|Amulet/.test(it.base.cls) && neg.some(Boolean);
  let res = pass(m => { const b = C.magnitudeMul(it, null, m) * qMul(m); return mist ? { lo: b * 1.5, hi: b * 2.1 } : { lo: b, hi: b }; });
  const magMods = res.chosen.filter(c => /Modifier magnitudes/.test(c.e.m.text));
  if (magMods.length) {
    const tmp = C.clone(it); tmp.base = it.base; tmp.mods = magMods.map(c => ({ id: c.e.m.id, side: c.e.m.gen, r: c.e.m.ranges.map(() => 0.5) }));
    res = pass(m => ({ lo: magOf(tmp, m, 0) * qMul(m), hi: magOf(tmp, m, 1) * qMul(m) }));
  }
  // put the mods on the item with the rolls read from the text
  for (const c of res.chosen) {
    const m = c.e.m; const L = lines[c.assign[0]];
    const r = m.ranges.map((rg, k) => { const v = c.vals[k]; if (!v) return 0.5; const mul = (c.mult.lo + c.mult.hi) / 2; const lo = Math.min(rg[0], rg[1]), hi = Math.max(rg[0], rg[1]); if (hi === lo) return 0.5; const x = (v.v / mul - lo) / (hi - lo); return Math.max(0, Math.min(1, rg[0] > rg[1] ? 1 - x : x)); });
    const mod = { id: m.id, side: m.gen, r }; if (mist) mod.mult = neg[c.assign[0]] ? -1.8 : 1.8; else if (neg[c.assign[0]]) mod.mult = -1; if (L.fractured) mod.frac = true; if (c.e.bench) mod.crafted = true; if (m.dom === 'D' || L.desecrated) mod.desec = true;
    it.mods.push(mod);
  }
  // veiled / unrevealed desecrated lines become hidden mods
  for (const L of lines) if ((L.veiled || /^Unrevealed/i.test(L.text)) && L.side) it.mods.push({ id: null, side: L.side, veiled: !!L.veiled, desec: !L.veiled, r: [] });
  if (mist) it.mirrored = true;
  const unmatched = lines.filter((L, j) => !res.used[j] && !L.veiled && !/^Unrevealed/i.test(L.text)).map(L => L.orig || L.text);
  const rows = res.chosen.map(c => { const m = c.e.m, tr = C.tierOf(it, m); return { id: m.id, key: m.type + '|' + m.gen, gen: m.gen, neg: c.assign.some(j => neg[j]), text: c.assign.map(j => lines[j].orig || lines[j].text).join(' / '), tier: tr ? tr.t : null, tiers: tr ? tr.n : null, special: !!c.e.special, bench: !!c.e.bench, frac: !!lines[c.assign[0]].fractured, w: c.e.w }; });
  const warn = [];
  if (rar === 'unique') warn.push('unique');
  if (mist) warn.push('mist'); else if (neg.some(Boolean)) warn.push('negLine');
  if (rar === 'magic' && (it.mods.filter(m => m.side === 'p').length > 1 || it.mods.filter(m => m.side === 's').length > 1)) warn.push('magicCount');
  for (const s of ['p', 's']) if (it.mods.filter(m => m.side === s).length > C.maxAff(Object.assign({}, it, { rarity: it.rarity === 'normal' ? 'rare' : it.rarity }), s)) warn.push('tooMany');
  if (it.rarity === 'normal' && it.mods.length) it.rarity = it.mods.length > 2 ? 'rare' : 'magic';
  return { game: g, item: it, rows, unmatched, warn, fields: f };
}

// targets for "make this item": every matched non-bench mod, at its tier or better
function targetsFrom(res, label) {
  const out = [];
  for (const r of res.rows) {
    if (r.bench || r.neg) continue;   // a negative roll is a Reflecting Mist side effect, never a crafting goal
    out.push({ key: r.key, tmax: r.tier || null, label: r.text.split(' / ')[0] + (r.tier ? ` (T${r.tier}+)` : ''), special: r.special });
  }
  return out;
}
root.ItemText = { parse, build, targetsFrom, matchLine };
})(typeof window !== 'undefined' ? window : globalThis);

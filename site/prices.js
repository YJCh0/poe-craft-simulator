// ===== Prices (editable) + original currency icons =====
(function (root) {
'use strict';
// [price, estimated?]  PoE1 unit = Chaos Orb, PoE2 unit = Exalted Orb
const P1 = { // poe.ninja Covens of Umbra (3.30), 15 Nov 2026 — others marked as estimates
  'Chaos Orb': [1], 'Divine Orb': [116.7], 'Orb of Annulment': [5.62], 'Orb of Scouring': [0.79], 'Exalted Orb': [0.52], 'Vaal Orb': [0.51], 'Reflecting Mist': [98.7], 'Orb of Chance': [0.45],
  'Regal Orb': [0.30], 'Orb of Fusing': [0.23], 'Orb of Alteration': [0.08], 'Sacred Orb': [10.87], 'Chromatic Orb': [0.63], 'Mirror of Kalandra': [19142],
  'Orb of Transmutation': [0.03, 1], 'Orb of Augmentation': [0.05, 1], 'Orb of Alchemy': [0.3, 1], 'Blessed Orb': [0.6, 1], 'Fracturing Orb': [60, 1],
  'Veiled Chaos Orb': [3, 1], 'Veiled Exalted Orb': [20, 1], 'Foulborn Orb of Augmentation': [1, 1], 'Foulborn Regal Orb': [2, 1], 'Foulborn Exalted Orb': [5, 1],
  'Lesser Eldritch Ember': [0.5, 1], 'Greater Eldritch Ember': [1, 1], 'Grand Eldritch Ember': [4, 1], 'Exceptional Eldritch Ember': [40, 1],
  'Lesser Eldritch Ichor': [0.5, 1], 'Greater Eldritch Ichor': [1, 1], 'Grand Eldritch Ichor': [4, 1], 'Exceptional Eldritch Ichor': [40, 1],
  'Orb of Conflict': [20, 1], 'Eldritch Chaos Orb': [3, 1], 'Eldritch Exalted Orb': [4, 1], 'Eldritch Orb of Annulment': [2, 1],
  "Crusader's Exalted Orb": [15, 1], "Redeemer's Exalted Orb": [15, 1], "Hunter's Exalted Orb": [15, 1], "Warlord's Exalted Orb": [15, 1], "Shaper's Exalted Orb": [10, 1], "Elder's Exalted Orb": [10, 1],
  "Awakener's Orb": [80, 1], 'Unpredictable Recombination': [15, 1], "Hinekora's Lock": [1500, 1], 'Remove Crafted Mods': [0.5, 1], 'Beastcraft Imprint': [3, 1], 'Restore Imprint': [0, 1],
  'Wild Crystallised Lifeforce': [0.03, 1], 'Vivid Crystallised Lifeforce': [0.03, 1], 'Primal Crystallised Lifeforce': [0.03, 1], 'Sacred Crystallised Lifeforce': [30, 1], 'Crystallised Rancour': [5, 1],
  'Primitive Chaotic Resonator': [0.5, 1], 'Potent Chaotic Resonator': [1, 1], 'Powerful Chaotic Resonator': [3, 1], 'Prime Chaotic Resonator': [8, 1],
  'Craicic Croaker': [40, 1], 'The Black Mórrigan': [60, 1], 'Farric Lynx Alpha': [6, 1], 'Farric Wolf Alpha': [6, 1], 'Wild Bristle Matron': [10, 1], 'Craicic Maw': [15, 1],
  'Fenumal Devourer': [1, 1], 'Saqawine Blood Viper': [1, 1], 'Fenumal Queen': [1, 1], 'Craicic Watcher': [1, 1], 'Farric Goliath': [1, 1], 'Fenumal Scrabbler': [1, 1],
  'Farrul, First of the Plains': [80, 1], 'Saqawal, First of the Sky': [20, 1], 'Fenumus, First of the Night': [20, 1], 'Craiceann, First of the Deep': [20, 1],
  'Base item': [1, 1], "Gemcutter's Prism": [1.89], 'Orb of Regret': [1.78], 'Ancient Orb': [2.65],
};
const P2 = { // timesaver.gg PoE2 price check (Forbidden Rites 0.5.x), 2 Dec 2026 — others marked as estimates
  "Flesh Catalyst": [4.3], "Neural Catalyst": [4.3], "Carapace Catalyst": [4.3], "Uul-Netol's Catalyst": [4.3], "Xoph's Catalyst": [4.3], "Tul's Catalyst": [4.3], "Esh's Catalyst": [4.3], "Chayula's Catalyst": [4.3], "Reaver Catalyst": [4.3], "Sibilant Catalyst": [4.3], "Skittering Catalyst": [4.3], "Adaptive Catalyst": [4.3], "Necrotic Catalyst": [4.3], // poe2db exchange, 5 Dec 2026 (Esh's 4.33 ex; others assumed similar)
  'Gnawed Collarbone': [1.13], 'Gnawed Rib': [1], 'Preserved Rib': [2.21], 'Ancient Rib': [1339], // poe2db currency exchange, 5 Dec 2026
  'Exalted Orb': [1], 'Divine Orb': [374], 'Chaos Orb': [29.24], 'Greater Chaos Orb': [104], 'Orb of Annulment': [92.33], 'Fracturing Orb': [3298], 'Crimson Iron': [1, 1], 'Sanguine Iron': [5, 1], 'Sovereign Iron': [20, 1], 'Scarlet Hide': [1, 1], 'Incurable Hide': [5, 1], 'Undying Hide': [20, 1], 'Vermilion Gold': [1, 1], 'Auric Gold': [5, 1], 'Eternal Gold': [20, 1], 'Raw Bloodstone': [5, 1], 'Crimson Copper': [3, 1], 'Crimson Leather': [3, 1], 'Crimson Silver': [3, 1], 'Bloodvial of Komaki': [50, 1], 'Bloodvial of Eldra': [50, 1], 'Bloodvial of Rithva': [50, 1], 'Bloodvial of Sevira': [50, 1], 'Blazing Flux': [9.7, 1], 'Chilling Flux': [13.6, 1], 'Crackling Flux': [10.6, 1], 'Void Flux': [15.8, 1], 'Vaal Orb': [6.32],
  'Orb of Alchemy': [3.94], 'Regal Orb': [2.7], 'Orb of Transmutation': [2.58], 'Orb of Augmentation': [0.78], 'Orb of Chance': [8.08], "Artificer's Orb": [13.25], 'Mirror of Kalandra': [2813938],
  'Perfect Chaos Orb': [2700, 1], 'Greater Exalted Orb': [25, 1], 'Perfect Exalted Orb': [1000, 1], 'Greater Regal Orb': [15, 1], 'Perfect Regal Orb': [150, 1],
  'Greater Orb of Transmutation': [5, 1], 'Perfect Orb of Transmutation': [60, 1], 'Greater Orb of Augmentation': [5, 1], 'Perfect Orb of Augmentation': [60, 1],
  "Hinekora's Lock": [3000, 1], "Architect's Orb": [200, 1], 'Base item': [0.05, 1],
  "Serle's Triumph": [681], "Kolr's Hunt": [374, 1], 'Two-socket base (ilvl 82)': [1122, 1],
  'Omen of Light': [150, 1], 'Omen of Abyssal Echoes': [40, 1], 'Omen of Sinistral Exaltation': [150, 1], 'Omen of Dextral Exaltation': [150, 1], 'Omen of Greater Exaltation': [100, 1],
  'Omen of Homogenising Exaltation': [50, 1], 'Omen of Catalysing Exaltation': [5.89], 'Omen of Sinistral Annulment': [100, 1], 'Omen of Dextral Annulment': [100, 1], 'Omen of Greater Annulment': [50, 1],
  'Omen of Sinistral Erasure': [80, 1], 'Omen of Dextral Erasure': [80, 1], 'Omen of Whittling': [400, 1], 'Omen of Sinistral Coronation': [20, 1], 'Omen of Dextral Coronation': [20, 1], 'Omen of Homogenising Coronation': [20, 1],
  'Omen of Sinistral Alchemy': [20, 1], 'Omen of Dextral Alchemy': [20, 1], 'Omen of Sinistral Crystallisation': [400, 1], 'Omen of Dextral Crystallisation': [400, 1],
  'Omen of Sinistral Necromancy': [50, 1], 'Omen of Dextral Necromancy': [50, 1], 'Omen of the Sovereign': [30, 1], 'Omen of the Liege': [30, 1], 'Omen of the Blackblooded': [30, 1],
  'Omen of Sanctification': [1500, 1], 'Omen of the Blessed': [20, 1], 'Omen of Corruption': [100, 1],
};
const SRC = { poe1: 'poe.ninja (Covens of Umbra, 15 Nov 2026)', poe2: 'timesaver.gg price check (0.5.x, 2 Dec 2026)' };
{ const S = root.PRICE_SNAPSHOT; if (S) for (const g of ['poe1', 'poe2']) if (S[g]) SRC[g] = `poe.ninja (${S[g].league}, ${S[g].day}, built in)`; }
const UNIT = { poe1: 'Chaos Orb', poe2: 'Exalted Orb' };
function patternDefault(game, k) {
  if (game === 'poe1') {
    let m = /^(Whispering|Muttering|Weeping|Wailing|Screaming|Shrieking|Deafening) Essence/.exec(k);
    if (m) return [{ Whispering: 0.05, Muttering: 0.1, Weeping: 0.2, Wailing: 0.3, Screaming: 0.5, Shrieking: 1.5, Deafening: 4 }[m[1]], 1];
    if (/^Essence of /.test(k) || k === 'Remnant of Corruption') return [15, 1];
    if (/ Fossil$/.test(k)) return [{ 'Fractured Fossil': 30, 'Glyphic Fossil': 5, 'Sanctified Fossil': 10, 'Hollow Fossil': 5, 'Faceted Fossil': 10 }[k] || 2, 1];
  } else {
    if (/^Lesser Essence/.test(k)) return [0.5, 1]; if (/^Greater Essence/.test(k)) return [10, 1]; if (/^Perfect Essence/.test(k)) return [300, 1];
    if (/^Essence of (Hysteria|Delirium|Horror|Insanity|the Abyss|the Breach)$/.test(k)) return [150, 1]; if (/^Essence of /.test(k)) return [2, 1];
    if (/^Gnawed /.test(k)) return [3, 1]; if (/^Preserved /.test(k)) return [20, 1]; if (/^Ancient /.test(k)) return [150, 1];
    if (/Alloy$/.test(k)) return [/Sovereign|Celestial|Transcendent|Runebinder|Runefather/.test(k) ? 300 : 50, 1];
    if (/Catalyst$/.test(k)) return [2, 1]; if (/^Omen of /.test(k)) return [50, 1];
  }
  return [1, 1];
}
let OVR = { poe1: {}, poe2: {} };
try { const s = JSON.parse(localStorage.getItem('poecraft.prices') || 'null'); if (s && s.poe1 && s.poe2) OVR = s; } catch (e) {}
function save() { try { localStorage.setItem('poecraft.prices', JSON.stringify(OVR)); } catch (e) {} }
// built-in prices: the poe.ninja snapshot shipped with the app (prices-snapshot.js), then the hand-kept table, then a pattern guess
function snap(game, k) { const S = root.PRICE_SNAPSHOT && root.PRICE_SNAPSHOT[game]; const v = S && S.prices[k]; return v != null ? [v] : null; }
function def(game, k) { const T = game === 'poe1' ? P1 : P2; return snap(game, k) || T[k] || patternDefault(game, k); }
// price layers: your manual override → tracked market snapshot (selected day) → built-in default
function mkt(game, k) { const M = root.Market; if (!M) return null; if (k === UNIT[game]) return null; return M.value(game, k); }
function price(game, k) { const o = OVR[game][k]; if (o != null) return o; const m = mkt(game, k); return m != null ? m : def(game, k)[0]; }
function isEst(game, k) { return OVR[game][k] == null && mkt(game, k) == null && !!def(game, k)[1]; }
function layer(game, k) { return OVR[game][k] != null ? 'manual' : mkt(game, k) != null ? 'market' : 'default'; }
function src(game) { const M = root.Market; const d = M && M.selected(game); if (d) { const i = M.info(game, d); return `${i && i.src || 'poe.ninja'}${M.league(game) ? ' · ' + M.league(game) : ''} · ${d}${i && i.bf ? ' (sparkline)' : ''}`; } return SRC[game]; }
function setPrice(game, k, v) { if (v == null || isNaN(v)) delete OVR[game][k]; else OVR[game][k] = +v; save(); }
function reset(game) { OVR[game] = {}; save(); }
function keys(game) { return Object.keys(game === 'poe1' ? P1 : P2); }
function divine(game) { return price(game, 'Divine Orb'); }
function mirror(game) { return price(game, 'Mirror of Kalandra'); }
// unit ladder — PoE1: Chaos → Divine → Mirror, PoE2: Exalted → Divine → Mirror
const num = x => x >= 100 ? Math.round(x).toLocaleString() : x >= 10 ? x.toFixed(1) : x.toFixed(2);
function fmt(game, v) { // value in base unit → "x c · y div · z mirror"
  const d = divine(game), m = mirror(game); const u = game === 'poe1' ? 'c' : 'ex';
  let s = `${num(v)} ${u}`;
  if (v >= d * 0.05) s += ` · ${num(v / d)} div`;
  if (m > 0 && v >= m * 0.05) s += ` · ${(v / m).toFixed(v / m >= 10 ? 1 : 2)} mirror`;
  return s;
}
// the same value as one figure in the largest unit it reaches (for compact labels)
function fmtTop(game, v) {
  const d = divine(game), m = mirror(game);
  if (m > 0 && v >= m) return `${(v / m).toFixed(v / m >= 10 ? 1 : 2)} mirror`;
  if (v >= d) return `${num(v / d)} div`;
  return `${num(v)} ${game === 'poe1' ? 'c' : 'ex'}`;
}
// bench cost strings like "1× Orb of Alteration + 2× Divine Orb"
function parseCost(s) { const out = []; for (const part of String(s || '').split(' + ')) { const m = /^(\d+)× (.+)$/.exec(part.trim()); if (m) out.push([m[2], +m[1]]); } return out; }

// ----- original icons (not game art): shape by family, colour by currency, monogram -----
const COL = [
  [/Harvest|Wild Crystallised/, '#5fbf5f'], [/Vivid Crystallised/, '#e0c040'], [/Primal Crystallised/, '#40a0e0'], [/Sacred Crystallised/, '#f0f0ff'], [/Rancour/, '#b04040'],
  [/Mirror/, '#bfe9ff'], [/Divine/, '#f3dd8f'], [/Exalted|Exaltation/, '#e9e2cc'], [/Chaos/, '#e0782a'], [/Alchemy/, '#f2c14e'], [/Regal|Coronation/, '#4f7fe0'], [/Annul/, '#8fd3d8'],
  [/Alteration/, '#3f7fd0'], [/Transmutation/, '#78b6e8'], [/Augmentation/, '#a7d8ff'], [/Scouring/, '#d9d9d9'], [/Blessed/, '#b9d9f2'], [/Fractur/, '#b07cff'], [/Vaal|Corrupt|Architect/, '#c0392b'],
  [/Veiled/, '#b25cff'], [/Foulborn/, '#7a9a2a'], [/Ember|Exarch/, '#ff6b35'], [/Ichor|Eater/, '#6a5acd'], [/Conflict/, '#c47bd8'], [/Crusader/, '#f0e6a0'], [/Redeemer/, '#8ad0ff'],
  [/Hunter/, '#6fc46f'], [/Warlord/, '#e09a4a'], [/Shaper/, '#9fb8ff'], [/Elder/, '#a070c0'], [/Awakener/, '#d4c070'], [/Hinekora/, '#46c3a8'], [/Chance/, '#b0b0b0'],
  [/Fire|Flames|Insulation|Xoph/, '#ff6a3d'], [/Cold|Ice|Thawing|Tul/, '#68c7ff'], [/Lightning|Electricity|Grounding|Esh/, '#ffe066'], [/Body|Life|Flesh/, '#e04a5a'], [/Mind|Mana|Neural/, '#5a7bff'],
  [/Triumph$/, '#c9a2ff'], [/Kolr/, '#9ed36a'], [/Light$/, '#fff3c0'], [/Abyss|Echo|Necromancy|Sovereign|Liege|Blackblooded/, '#7d5ba6'], [/Recombin/, '#e0a060'], [/^Craicic/, '#4fb3a8'], [/^Farric|Farrul/, '#d98c3a'], [/^Fenumal|Fenumus|Mórrigan/, '#8a5cc0'], [/^Saqawine|Saqawal/, '#c94b4b'], [/^Wild Bristle/, '#6fae4a'], [/Craiceann/, '#3a8fd0'],
];
function hash(s) { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }
function colorOf(k) { for (const [re, c] of COL) if (re.test(k)) return c; return `hsl(${hash(k) % 360} 45% 62%)`; }
function mono(k) {
  const w = k.replace(/^(Omen of|Essence of)\s+/, '').replace(/\b(Orb|of|the|The|Lesser|Greater|Perfect|Grand|Exceptional|Gnawed|Preserved|Ancient|Eldritch|Essence|Fossil|Catalyst|Alloy|Chaotic|Resonator|Whispering|Muttering|Weeping|Wailing|Screaming|Shrieking|Deafening|Sinistral|Dextral|'s)\b/g, ' ').replace(/[^A-Za-z ]/g, ' ').trim().split(/\s+/).filter(Boolean);
  const s = (w[0] || k).slice(0, 2); return s[0].toUpperCase() + (s[1] || '').toLowerCase();
}
function shapeOf(k) {
  if (/^Omen/.test(k)) return 'omen'; if (/Essence|Remnant/.test(k)) return 'ess'; if (/Fossil/.test(k)) return 'fos'; if (/Resonator/.test(k)) return 'res';
  if (/(Jawbone|Collarbone|Rib|Cranium)$/.test(k)) return 'bone'; if (/Catalyst$/.test(k)) return 'vial'; if (/Alloy$/.test(k)) return 'ingot';
  if (/Harvest|Lifeforce|Rancour/.test(k)) return 'leaf'; if (/^(Craicic|Farric|Fenumal|Saqawine|Wild Bristle|The Black|Farrul|Saqawal|Fenumus|Craiceann)/.test(k)) return 'beast'; if (/Base item|socket base/.test(k)) return 'base'; if (/^(Serle's Triumph|Kolr's Hunt)$|Rune\b/.test(k)) return 'rune'; if (/Crafted|Imprint|Recombin/.test(k)) return 'gear'; return 'orb';
}
const cache = {};
let GAME = 'poe2';
let OFFICIAL = (() => { try { return localStorage.getItem('poecraft.officialIcons') !== '0'; } catch (e) { return true; } })();
function setOfficial(on) { OFFICIAL = !!on; try { localStorage.setItem('poecraft.officialIcons', on ? '1' : '0'); } catch (e) {} }
// official art (linked from GGG's CDN via poe.ninja data) when known; the drawn icon is the fallback
function sprite(k, size) {
  const S = root.CURRENCY_ICONS && root.CURRENCY_ICONS[GAME]; if (!S) return null;
  let i = S.names[k]; if (i == null && / Crystallised Lifeforce$/.test(k)) i = S.names[k.replace(' Crystallised', '')]; if (i == null) return null;
  const x = (i % S.cols) * size, y = Math.floor(i / S.cols) * size;
  // Greater/Perfect/Lesser orbs share one picture in the game files: mark the tier so they can be told apart
  const tier = /^(Greater|Grand)\b/.test(k) ? 'G' : /^(Perfect|Exceptional)\b/.test(k) ? 'P' : /^Lesser\b/.test(k) ? 'L' : /^Ancient\b/.test(k) && GAME === 'poe2' ? 'A' : '';
  const badge = tier ? `<b style="position:absolute;right:-3px;bottom:-3px;font:700 ${Math.max(8, Math.round(size * 0.38))}px/1 system-ui,sans-serif;color:#1a1408;background:${tier === 'P' ? '#f0c46a' : tier === 'G' ? '#cfd6e6' : '#9aa0ad'};border-radius:3px;padding:1px 2px">${tier}</b>` : '';
  return `<span class="ico icosprite" role="img" aria-label="${String(k).replace(/"/g, '&quot;')}" style="position:relative;display:inline-block;width:${size}px;height:${size}px;background:url(icons-${GAME}.webp) -${x}px -${y}px/${S.cols * size}px auto no-repeat;vertical-align:middle;flex:none">${badge}</span>`;
}
function icon(k, size = 22) {
  if (OFFICIAL) { const sp = sprite(k, size); if (sp) return sp; }
  const url = OFFICIAL && root.Market ? root.Market.icon(k, GAME) : null;
  const svg = drawn(k, size);
  if (!url) return svg;
  const a = url.replace(/"/g, '%22');
  // the drawn icon stays visible until the official image has actually loaded (offline / slow CDN → no blank space)
  return `<span class="ico icostack" style="display:inline-grid;width:${size}px;height:${size}px"><img src="${a}" width="${size}" height="${size}" alt="" loading="lazy" referrerpolicy="no-referrer" style="grid-area:1/1;object-fit:contain;opacity:0" onload="this.style.opacity=1;this.nextElementSibling.style.visibility='hidden'" onerror="this.remove()">${svg.replace('<svg class="ico"', '<svg style="grid-area:1/1"')}</span>`;
}
function drawn(k, size) {
  const key = k + size; if (cache[key]) return cache[key];
  const c = colorOf(k), id = 'g' + hash(k); const sh = shapeOf(k); const m = mono(k);
  const tier = /^(Greater|Grand)\b/.test(k) ? 'G' : /^(Perfect|Exceptional)\b/.test(k) ? 'P' : /^Ancient\b/.test(k) ? 'A' : /^Gnawed\b/.test(k) ? '·' : '';
  const grad = `<defs><radialGradient id="${id}" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset=".35" stop-color="${c}"/><stop offset="1" stop-color="#1a130b"/></radialGradient></defs>`;
  const f = `fill="url(#${id})" stroke="#000" stroke-opacity=".6" stroke-width="1"`;
  const body = {
    orb: `<circle cx="12" cy="12" r="10" ${f}/>`,
    ess: `<path d="M12 2 C17 8 19 11 19 15 a7 7 0 0 1-14 0 C5 11 7 8 12 2Z" ${f}/>`,
    fos: `<path d="M12 2 L20.5 7 V17 L12 22 L3.5 17 V7Z" ${f}/>`,
    res: `<circle cx="12" cy="12" r="10" ${f}/><circle cx="12" cy="12" r="4.5" fill="#120d08" stroke="#000" stroke-opacity=".5"/>`,
    omen: `<path d="M12 1.5 L22 12 L12 22.5 L2 12Z" ${f}/>`,
    bone: `<path d="M5 8 a3 3 0 1 1 4-3 L15 11 a3 3 0 1 1 3 4 l-1 4 a3 3 0 1 1-4-1 L7 12 a3 3 0 1 1-2-4Z" ${f}/>`,
    vial: `<path d="M9 2 h6 v2 h-1 v4 l5 9 a3 3 0 0 1-3 5 H8 a3 3 0 0 1-3-5 l5-9 V4 H9Z" ${f}/>`,
    ingot: `<path d="M5 8 H19 L22 18 H2Z" ${f}/>`,
    leaf: `<path d="M4 20 C4 9 11 3 21 3 C21 13 15 20 4 20Z" ${f}/>`,
    base: `<rect x="3" y="3" width="18" height="18" rx="3" ${f}/>`,
    gear: `<rect x="3" y="3" width="18" height="18" rx="9" ${f}/>`,
    rune: `<path d="M12 1.5 L20 6 V18 L12 22.5 L4 18 V6Z" ${f}/><path d="M12 6 V18 M8.5 9 L12 12 L15.5 9" stroke="#140d06" stroke-opacity=".55" stroke-width="1.4" fill="none"/>`,
    beast: `<path d="M4 9 L7 3 L10 8 H14 L17 3 L20 9 V15 C20 19 16 22 12 22 C8 22 4 19 4 15Z" ${f}/>`,
  }[sh];
  const txtY = sh === 'ess' ? 17 : sh === 'ingot' ? 16.5 : 15.5;
  const s = `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${grad}${body}<text x="12" y="${txtY}" text-anchor="middle" font-size="${m.length > 1 ? 8.5 : 10}" font-family="Cinzel,serif" font-weight="700" fill="#140d06" fill-opacity=".85">${m.replace(/[<&]/g, '')}</text>${tier ? `<circle cx="19.5" cy="4.5" r="4" fill="#140d06" stroke="${c}" stroke-width="1"/><text x="19.5" y="7" text-anchor="middle" font-size="6" font-weight="700" fill="${c}">${tier}</text>` : ''}</svg>`;
  cache[key] = s; return s;
}
root.Prices = { mirror, fmtTop, setGame: g => { GAME = g; }, setOfficial, official: () => OFFICIAL, price, isEst, layer, src, mkt, setPrice, reset, keys, divine, fmt, parseCost, icon, SRC, UNIT, def };
})(window);

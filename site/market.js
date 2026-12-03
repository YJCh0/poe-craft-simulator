// Market tracker: daily price snapshots from poe.ninja's economy API, kept locally like a small poe.ninja history.
// - Desktop app: window.native.fetchJSON (Electron main process) fetches at most once per game per UTC day.
// - Web page: browsers can't call poe.ninja directly, so snapshots come from pasted JSON (same parser) instead.
// The last 7 days are back-filled from poe.ninja's sparkline (marked "bf") the first time a game is tracked.
(function (root) {
'use strict';
const KEY = 'poecraft.market.v1';
const KEEP_DAYS = 180;
// Shared history collected once a day by the GitHub Action in the project repository (data/market.json).
const REMOTE_DEFAULT = 'https://raw.githubusercontent.com/YJCh0/poe-craft-simulator/main/data/market.json';
const CFG = { remote: (() => { try { return localStorage.getItem('poecraft.remote') || REMOTE_DEFAULT; } catch (e) { return REMOTE_DEFAULT; } })(), direct: true };
const BASE = { poe1: 'https://poe.ninja/poe1/api/economy/', poe2: 'https://poe.ninja/poe2/api/economy/' };
const UNIT_ID = { poe1: 'chaos', poe2: 'exalted' };
// categories that hold everything the simulator prices
const TYPES = {
  poe1: ['Currency', 'Fragment', 'Essence', 'Fossil', 'Resonator', 'Omen', 'Oil'],
  poe2: ['Currency', 'Essences', 'Runes', 'Ritual', 'Abyss', 'Fragments', 'SoulCores'],
};
let DB = load();
function load() { try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o && o.poe1 && o.poe2) return o; } catch (e) {} return { poe1: { league: '', days: {}, sel: '' }, poe2: { league: '', days: {}, sel: '' } }; }
function save() { try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch (e) {} }
const today = () => new Date().toISOString().slice(0, 10);
const shift = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const isDesktop = () => !!(root.native && root.native.fetchJSON);
const getJSON = url => isDesktop() ? root.native.fetchJSON(url) : fetch(url, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
const canFetch = () => isDesktop() || (!!CFG.remote && typeof fetch === 'function');
const fresh = g => { const ds = Object.keys(DB[g].days).filter(d => !DB[g].days[d].bf).sort(); const last = ds[ds.length - 1]; return !!last && last >= shift(today(), -1); };

// poe.ninja short ids for core currencies (other ids are slugs of the English name)
const ALIAS = { chaos: 'Chaos Orb', divine: 'Divine Orb', exalted: 'Exalted Orb', alch: 'Orb of Alchemy', alt: 'Orb of Alteration', annul: 'Orb of Annulment',
  aug: 'Orb of Augmentation', bauble: "Glassblower's Bauble", blessed: 'Blessed Orb', chance: 'Orb of Chance', fusing: 'Orb of Fusing', jewellers: "Jeweller's Orb",
  regal: 'Regal Orb', regret: 'Orb of Regret', scour: 'Orb of Scouring', scrap: "Armourer's Scrap", transmute: 'Orb of Transmutation', vaal: 'Vaal Orb',
  wisdom: 'Scroll of Wisdom', gcp: "Gemcutter's Prism", mirror: 'Mirror of Kalandra', chrome: 'Chromatic Orb', whetstone: "Blacksmith's Whetstone",
  artificers: "Artificer's Orb", etcher: "Arcanist's Etcher" };
const slug = n => String(n).toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// value of item `name` in a snapshot, whether it was stored by name, by poe.ninja short id or by slug
function lookup(snap, name) {
  if (!snap) return null; if (snap[name] != null) return snap[name];
  const sl = slug(name); if (snap[sl] != null) return snap[sl];
  for (const [id, nm] of Object.entries(ALIAS)) if (nm === name && snap[id] != null) return snap[id];
  if (/ Crystallised Lifeforce$/.test(name)) return lookup(snap, name.replace(' Crystallised', ''));
  return null;
}
// official item art is only ever linked (GGG's CDN, as poe.ninja does), never copied
function iconUrl(u) {
  if (typeof u !== 'string' || !u) return null;
  if (u.startsWith('/')) u = 'https://web.poecdn.com' + u;
  return /^https:\/\/([a-z0-9-]+\.)*(poecdn\.com|pathofexile\.com|poe\.ninja)\//i.test(u) ? u : null;
}
const pretty = k => ALIAS[k] || (/^[a-z0-9-]+$/.test(k) ? k.split('-').map(w => w === 'of' || w === 'the' ? w : w[0].toUpperCase() + w.slice(1)).join(' ') : k);

// poe.ninja exchange overview → { name: value in game unit }, plus back-filled history per day
function parseExchange(game, o) {
  const nameOf = {}, iconOf = {};
  for (const items of [o.items, o.core && o.core.items, o.lines]) if (items) (Array.isArray(items) ? items : Object.values(items)).forEach(x => { if (!x || !x.id) return; if (x.name) nameOf[x.id] = x.name; const u = iconUrl(x.image || x.icon); if (u) iconOf[x.id] = u; });
  const unit = UNIT_ID[game]; const primary = o.core && o.core.primary;
  const lines = o.lines || [];
  const pv = {}; for (const l of lines) if (typeof l.primaryValue === 'number' && l.primaryValue > 0) pv[l.id] = l;
  if (primary && !pv[primary]) pv[primary] = { id: primary, primaryValue: 1, sparkline: { totalChange: 0, data: [0, 0, 0, 0, 0, 0, 0] } };
  // value of one unit currency in primary currency, now and on each sparkline day
  const unitNow = pv[unit] ? pv[unit].primaryValue : (o.core && o.core.rates && o.core.rates[unit] ? 1 / o.core.rates[unit] : null);
  if (!unitNow) return null;
  const hist = (l, now) => { const s = l && l.sparkline; if (!s || !Array.isArray(s.data) || s.data.length < 2 || typeof s.totalChange !== 'number') return null;
    const base = now / (1 + s.totalChange / 100); return s.data.map(v => (v == null ? null : base * (1 + v / 100))); };
  const unitHist = hist(pv[unit], unitNow);
  const now = {}, back = [];
  for (const [id, l] of Object.entries(pv)) {
    const nm = nameOf[id] || ALIAS[id] || id; now[nm] = l.primaryValue / unitNow;
    const h = hist(l, l.primaryValue);
    if (h && unitHist) h.forEach((v, i) => { const u = unitHist[i]; if (v && u) { (back[i] = back[i] || {})[nm] = v / u; } });
  }
  const icons = {}; for (const [id, u] of Object.entries(iconOf)) icons[nameOf[id] || ALIAS[id] || id] = u;
  return { now, back, icons };
}
// PoE1 stash currency overview (chaos) and stash item overview (beasts etc.)
function parseStash(o) {
  const now = {}, icons = {};
  for (const l of o.lines || []) {
    const u = iconUrl(l.icon || l.image); if (u) icons[l.currencyTypeName || l.name] = u;
    if (typeof l.chaosEquivalent === 'number') now[l.currencyTypeName] = l.chaosEquivalent;
    else if (typeof l.chaosValue === 'number') now[l.name] = l.chaosValue;
  }
  for (const d of o.currencyDetails || []) { const u = iconUrl(d.icon); if (u && d.name) icons[d.name] = u; }
  return { now, back: [], icons };
}

function merge(game, parts, opts) {
  const g = DB[game]; const d = opts.day || today();
  const snap = Object.assign({}, g.days[d] && !g.days[d].bf ? g.days[d].p : {});
  const bf = [];
  for (const p of parts) {
    if (!p) continue; Object.assign(snap, p.now); if (p.icons) g.icons = Object.assign(g.icons || {}, p.icons);
    // sparkline: 7 samples ending today → days d-6 … d
    p.back.forEach((m, i) => { if (!m) return; const k = p.back.length - 1 - i; if (k === 0) return; (bf[k] = bf[k] || {}); Object.assign(bf[k], m); });
  }
  if (!Object.keys(snap).length) return 0;
  g.days[d] = { p: round(snap), t: Date.now(), src: opts.src || 'poe.ninja' };
  bf.forEach((m, k) => { if (!m) return; const dd = shift(d, -k); if (!g.days[dd]) g.days[dd] = { p: round(m), t: Date.now(), src: 'poe.ninja sparkline', bf: 1 }; });
  const ds = Object.keys(g.days).sort(); while (ds.length > KEEP_DAYS) delete g.days[ds.shift()];
  if (opts.league) g.league = opts.league;
  g.sel = ''; save(); return Object.keys(snap).length;
}
function round(m) { const o = {}; for (const k in m) o[k] = +(+m[k]).toPrecision(5); return o; }

// pasted JSON (web page) → today's snapshot; returns count
function importJSON(game, o) {
  let part = null;
  if (o && Array.isArray(o.lines) && (o.core || o.items)) part = parseExchange(game, o);
  else if (o && Array.isArray(o.lines)) part = parseStash(o);
  if (!part) return 0;
  if (game === 'poe1' && o.lines && o.lines[0] && 'chaosEquivalent' in o.lines[0]) part.now['Chaos Orb'] = 1;
  return merge(game, [part], { src: 'pasted poe.ninja JSON' });
}

let busy = {};
async function pullRemote(force) {
  if (!CFG.remote) return false;
  if (!force && DB.remoteAt === today()) return false;
  if (busy.remote) return busy.remote;
  busy.remote = (async () => {
    try { const o = await getJSON(CFG.remote + (isDesktop() ? '' : '?d=' + today())); importAll(JSON.stringify(o), true); DB.remoteAt = today(); save(); return true; }
    catch (e) { return false; } finally { busy.remote = null; }
  })();
  return busy.remote;
}
async function update(game, force) {
  if (!canFetch()) return { ok: false, why: 'web' };
  const g = DB[game]; const d = today();
  if (!force && ((g.days[d] && !g.days[d].bf) || (DB.remoteAt === d && fresh(game)))) return { ok: true, cached: true };
  const before = Object.keys(g.days).length;
  const got = await pullRemote(force);
  if (fresh(game) && (got || !force)) return { ok: true, remote: true, n: Object.keys(g.days).length - before, cached: !got };
  if (!isDesktop() || !CFG.direct) return got ? { ok: true, remote: true, n: 0 } : { ok: false, why: 'remote unavailable' };
  if (busy[game]) return busy[game];
  busy[game] = (async () => {
    try {
      const leagues = await root.native.fetchJSON(BASE[game] + 'leagues');
      const list = Array.isArray(leagues) ? leagues : (leagues && (leagues.leagues || leagues.economyLeagues)) || [];
      const lg = list.find(l => !/standard|hardcore|\bhc\b|ruthless|ssf|solo/i.test((l.name || l.id || '') + ' ' + (l.id || ''))) || list[0]; if (!lg) throw new Error('no league');
      const q = t => `${BASE[game]}exchange/current/overview?league=${encodeURIComponent(lg.id)}&type=${t}`;
      const parts = [];
      for (const t of TYPES[game]) { try { parts.push(parseExchange(game, await root.native.fetchJSON(q(t)))); } catch (e) { /* skip a missing category */ } }
      if (game === 'poe1') { try { parts.push(parseStash(await root.native.fetchJSON(`${BASE.poe1}stash/current/item/overview?league=${encodeURIComponent(lg.id)}&type=Beast`))); } catch (e) {} }
      const n = merge(game, parts, { league: lg.name || lg.id, src: 'poe.ninja' });
      return { ok: n > 0, n, league: lg.name || lg.id };
    } catch (e) { return { ok: false, why: String(e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '').replace(/net::ERR_INTERNET_DISCONNECTED|net::ERR_NAME_NOT_RESOLVED/, 'offline') }; }
    finally { busy[game] = null; }
  })();
  return busy[game];
}

function days(game) { return Object.keys(DB[game].days).sort(); }
function selected(game) { const ds = days(game); const s = DB[game].sel; return s && DB[game].days[s] ? s : ds[ds.length - 1] || ''; }
function select(game, d) { DB[game].sel = d; save(); }
function snapshot(game, d) { const x = DB[game].days[d || selected(game)]; return x ? x.p : null; }
function icon(name, game) { const o = game === 'poe1' ? ['poe1', 'poe2'] : ['poe2', 'poe1']; for (const g of o) { const u = lookup(DB[g].icons, name); if (u) return u; } return null; }
function value(game, name, d) { return lookup(snapshot(game, d), name); }
function info(game, d) { return DB[game].days[d || selected(game)] || null; }
function series(game, name, n = 30, upTo) {
  const end = upTo || selected(game); const out = [];
  for (const d of days(game)) { if (d > end) break; const v = lookup(DB[game].days[d].p, name); if (v != null) out.push([d, v]); }
  return out.slice(-n);
}
function change(game, name, n = 1) { const s = series(game, name, n + 1); if (s.length < 2) return null; const a = s[0][1], b = s[s.length - 1][1]; return a ? (b / a - 1) * 100 : null; }
function league(game) { return DB[game].league; }
function clear(game) { DB[game] = { league: '', days: {}, sel: '' }; save(); }
function exportAll() { return JSON.stringify(dump()); }
// remote=true: shared history wins over local back-filled days but never over a local real snapshot of the same day
function importAll(txt, remote) {
  const o = JSON.parse(txt); if (!o.poe1 || !o.poe2) throw new Error('bad');
  for (const g of ['poe1', 'poe2']) {
    DB[g].league = o[g].league || DB[g].league;
    if (o[g].icons) { DB[g].icons = DB[g].icons || {}; for (const [k, u] of Object.entries(o[g].icons)) { const v = iconUrl(u); if (v) DB[g].icons[k] = v; } }
    for (const [d, v] of Object.entries(o[g].days || {})) { const cur = DB[g].days[d]; if (remote && cur && !cur.bf && v.bf) continue; DB[g].days[d] = v; }
    const ds = Object.keys(DB[g].days).sort(); while (ds.length > KEEP_DAYS) delete DB[g].days[ds.shift()];
  }
  save();
}
function config(c) { Object.assign(CFG, c); if ('remote' in c) { try { localStorage.setItem('poecraft.remote', c.remote || ''); } catch (e) {} DB.remoteAt = ''; save(); } return Object.assign({}, CFG); }
// for the collector: plain DB without UI selection state
function dump() { const o = JSON.parse(JSON.stringify(DB)); for (const g of ['poe1', 'poe2']) delete o[g].sel; delete o.remoteAt; o.updated = new Date().toISOString(); return o; }

root.Market = { icon, value, lookup, pretty, slug, canFetch, isDesktop, update, pullRemote, config, dump, REMOTE_DEFAULT, importJSON, days, selected, select, snapshot, info, series, change, league, clear, exportAll, importAll, today, TYPES };
})(typeof window !== 'undefined' ? window : globalThis);

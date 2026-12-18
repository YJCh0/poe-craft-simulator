{
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const C = window.Craft, I = window.I18N, P = window.Prices, t = I.t, tr = I.tr;
const S = { slot: null, lastEss: null, game: 'poe1', item: null, hist: [], omens: new Set(), fossils: [], cat: '기본', lock: false, imprint: null, used: {}, targets: [], log: [] };
const CATS = { poe1: ['기본', '정수', '화석', '하베스트', '벤치', '베일', '엘드리치', '영향력', '재조합기', '파울본', '야수'], poe2: ['기본', '정수', '합금', '신성모독', '촉매', '재련', '룬'] };
const ko = () => I.lang === 'ko';
const nm = a => ko() ? a.ko : a.en;            // action display name
const alt = a => ko() ? a.en : a.ko;           // secondary name
const clsName = c => ko() ? (I.CLS_KO[c] || c) : (I.CLS_EN[c] || c);
const CAT_KO = { '하베스트': '푸르미 제작소', '벤치': '제작대', '신성모독': '훼손 (뼈)', '야수': '야수 제작' };
const catName = c => ko() ? (CAT_KO[c] || c) : (I.CAT[c] || c);
const pct = x => x <= 0 ? '0%' : x < 0.001 ? '<0.1%' : (x * 100).toFixed(x < 0.1 ? 1 : 0) + '%';
const ic = (k, s) => P.icon(k, s);

// ---------- static text ----------
// fresh-base price (1.7.2): the 'Base item' price every repeat method pays when it starts over; shown in the EV card, kept as a manual price
function syncBase() {
  const g = S.game, el = $('evBase'); if (!el) return;
  const lb = document.querySelector('label[for="evBase"]'); if (lb) lb.textContent = t('evBase', { u: g === 'poe1' ? 'chaos' : 'exalted' });
  el.title = t('evBaseT'); if (lb) lb.title = t('evBaseT'); el.value = +P.price(g, 'Base item').toFixed(3);
  if (!el.dataset.bound) { el.dataset.bound = 1; el.addEventListener('change', () => { const v = parseFloat(el.value); P.setPrice(S.game, 'Base item', isNaN(v) || v < 0 ? null : v); syncBase(); }); }
}
function applyStatic() {
  document.documentElement.lang = ko() ? 'ko' : 'en';
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  syncBase(); if (window.App) App.fire('static');
  $('langBtn').textContent = t('langBtn'); $('lockBtn').innerHTML = ic("Hinekora's Lock") + ' ' + esc(t('lock')); $('lockBtn').title = t('lockTip');
  [...$('editRar').options].forEach(o => o.textContent = t(o.value + 'R'));
  $('aiWish').placeholder = t('wishPh'); $('poolQ').placeholder = t('searchPh'); $('priceQ').placeholder = t('priceSearch');
  const tv = $('autoTier').value || '2';
  $('autoTier').innerHTML = `<option value="99">${esc(t('anyTier'))}</option>` + [1, 2, 3].map(n => `<option value="${n}">${esc(n === 1 ? 'T1' : t('tWithin', { n }))}</option>`).join(''); $('autoTier').value = tv;
  const am = $('autoMode').value || 'all'; $('autoMode').innerHTML = `<option value="all">${esc(t('condAll'))}</option><option value="any">${esc(t('condAny'))}</option>`; $('autoMode').value = am;
  const ps = $('poolSide').value || 'all'; $('poolSide').innerHTML = `<option value="all">${esc(t('both'))}</option><option value="p">${esc(t('prefix'))}</option><option value="s">${esc(t('suffix'))}</option>`; $('poolSide').value = ps;
  if (S.ver) $('ver').textContent = t('dataVer', { a: S.ver.poe1, b: S.ver.poe2 });
  $('aiAvail').textContent = SAMPLE ? t('aiOk') : t('aiNo');
  $('rolesT').checked = SHOW_ROLES;
}
$('langBtn').onclick = () => { I.setLang(ko() ? 'en' : 'ko'); applyStatic(); fillPoolSrc(); const cv = $('cls').value; fillClasses(); $('cls').value = cv; renderInfl(); if (!$('cjBox').hidden) fillCj($('cj').value); renderOmens(); renderCats(); render(); renderNotes(); renderGuide(); renderTargets(); syncSlack(); renderSlot(); renderPrices(); renderMarket(); fillEvMethods(); };

// installed app (home screen): offline cache; skipped inside desktop app, artifacts and file:// pages
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !(window.native && window.native.desktop) && !/claude/.test(location.hostname)) navigator.serviceWorker.register('sw.js').catch(() => {});
// bump with every data change: the offline cache keys data files by this version, so a new release never reads stale data
const DATA_VER = '1.8.0';
async function load() {
  applyStatic(); syncSlack();
  const r = await fetch('data.json?v=' + DATA_VER); const total = +r.headers.get('content-length') || 0; const rd = r.body.getReader(); let got = 0; const chunks = [];
  for (;;) { const { done, value } = await rd.read(); if (done) break; chunks.push(value); got += value.length; $('lp').textContent = (got / 1e6).toFixed(1) + ' MB' + (total ? ' / ' + (total / 1e6).toFixed(1) + ' MB' : ''); }
  const buf = new Uint8Array(got); let o = 0; for (const c of chunks) { buf.set(c, o); o += c.length; }
  const D = JSON.parse(new TextDecoder().decode(buf));
  C.prep('poe1', D.poe1); C.prep('poe2', D.poe2); S.ver = D.ver; applyStatic();
  // measured PoE2 weights, when the project ships them (weights2.json); otherwise the level-curve estimate stays
  try { const w = await fetch('weights2.json?v=' + DATA_VER); if (w.ok) { const j = await w.json(); C.setWeights2(j.weights, j.meta); S.w2 = j.meta; } } catch (e) {}
  $('loading').remove(); setGame('poe1');
}
function fillClasses() {
  const d = C.DB[S.game]; const cls = Object.keys(d.byCls).sort((a, b) => clsName(a).localeCompare(clsName(b), I.lang));
  $('cls').innerHTML = cls.map(c => `<option value="${esc(c)}">${esc(clsName(c))}</option>`).join('');
}
function setGame(g) {
  P.setGame(g); S.game = g; syncBase(); if (window.App) setTimeout(() => App.fire('game'), 0); S.item = null; S.slot = null; S.hist = []; S.omens.clear(); S.fossils = []; S.cat = '기본'; S.targets = []; S.used = {}; S.log = [];
  $('g1').classList.toggle('on', g === 'poe1'); $('g2').classList.toggle('on', g === 'poe2');
  $('inflBox').style.display = g === 'poe1' ? '' : 'none'; $('omenCard').style.display = g === 'poe2' ? '' : 'none';
  fillClasses(); const d = C.DB[g]; $('cls').value = d.byCls['Body Armour'] ? 'Body Armour' : Object.keys(d.byCls)[0];
  $('ilvl').value = g === 'poe1' ? 86 : 82;
  if (typeof SIM !== 'undefined') { SIM.runs = []; SIM.res = null; ['simK1', 'simK2', 'simK3'].forEach(k => { $(k).textContent = '—'; $(k + 's').textContent = ''; }); $('simNote').textContent = ''; $('simMeta').textContent = ''; }
  fillPoolSrc(); fillBases(); renderInfl(); renderOmens(); newItem(); renderCats(); renderNotes(); renderGuide(); renderTargets(); renderSlot(); renderPrices(); renderMarket(); fillEvMethods(); $('evOut').innerHTML = ''; if (typeof SIM !== 'undefined') drawSim();
  autoUpdate(g);
}
function fillBases() {
  const list = C.DB[S.game].byCls[$('cls').value] || [];
  $('base').innerHTML = list.map(b => `<option value="${esc(b.name)}">${esc(b.name)} (Lv ${b.lvl})</option>`).join('');
  $('base').value = list.length ? list[list.length - 1].name : '';
  fillCj();
}
// cluster jewels: pick the enchant, which decides the mod pool
function fillCj(cur) {
  const b = C.DB[S.game].bases.find(x => x.name === $('base').value); const cj = b && b.props.cj;
  $('cjBox').hidden = !cj; if (!cj) return;
  const isKo = ko();
  $('cj').innerHTML = cj.map(x => `<option value="${esc(x[0])}">${esc(isKo ? x[3] || x[1] : x[1])}</option>`).join('');
  if (cur && cj.some(x => x[0] === cur)) $('cj').value = cur;
}
$('cj').onchange = () => { if (S.edit && S.item) editItem(w => { w.cj = $('cj').value; }, t('cjLbl')); else newItem(); };
function renderInfl() { const cur = S.inflSel || []; $('infl').innerHTML = Object.keys(C.INFL_NAMES).map(k => `<button class="chip ${cur.includes(k) ? 'on' : ''}" data-k="${k}">${C.INFL_NAMES[k]}</button>`).join(''); }
$('infl').onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; const k = b.dataset.k; S.inflSel = S.inflSel || []; if (S.inflSel.includes(k)) S.inflSel = S.inflSel.filter(x => x !== k); else if (S.inflSel.length < 2) S.inflSel.push(k); renderInfl(); if (S.edit && S.item && S.game === 'poe1') editItem(w => { w.infl = [...S.inflSel]; }, t('editLogInfl')); };
function newItem() {
  const name = $('base').value; if (!name) return;
  S.item = C.newItem(S.game, name, Math.max(1, Math.min(100, +$('ilvl').value || 1)), S.game === 'poe1' ? [...(S.inflSel || [])] : [], $('cjBox').hidden ? undefined : $('cj').value);
  S.hist = []; S.lockPreview = null; setMsg(''); $('recOut').innerHTML = ''; $('aiText').hidden = true; $('evOut').innerHTML = '';
  addLog(t('newItemLog', { n: name, l: S.item.ilvl })); render();
}
$('g1').onclick = () => setGame('poe1'); $('g2').onclick = () => setGame('poe2');
$('cls').onchange = () => { fillBases(); newItem(); renderCats(); };
$('base').addEventListener('change', () => renderCats()); $('base').onchange = () => { fillCj(); newItem(); }; $('ilvl').onchange = () => { if (S.edit && S.item) editItem(w => { w.ilvl = Math.max(1, Math.min(100, +$('ilvl').value || 1)); }, t('editLogIlvl')); else newItem(); }; $('newBtn').onclick = newItem;

// ---------- item tooltip ----------
function tierTag(it, m) { const mod = C.DB[it.game].mods[m.id]; if (!mod) return ''; const tt = C.tierOf(it, mod); return (mod.name ? `<span class="afx">${esc(mod.name)}</span>` : '') + (tt ? `<span class="tierT ${tt.t === 1 ? 't1' : ''}" title="${esc(t('tierOf', { t: tt.t, n: tt.n, l: mod.req }))}">T${tt.t}</span>` : ''); }
// ---------- item tooltip (in-game look; Alt / "상세" shows the game's advanced mod descriptions) ----------
const RN1 = ['Agony','Apocalypse','Armageddon','Beast','Behemoth','Blight','Blood','Bramble','Brimstone','Brood','Carrion','Cataclysm','Chimeric','Corpse','Corruption','Damnation','Death','Demon','Dire','Doom','Dragon','Dread','Dusk','Eagle','Empyrean','Fate','Foe','Gale','Ghoul','Gloom','Glyph','Golem','Grim','Hate','Havoc','Honour','Horror','Hypnotic','Kraken','Loath','Maelstrom','Mind','Miracle','Morbid','Oblivion','Onslaught','Pain','Pandemonium','Phoenix','Plague','Rage','Rapture','Rune','Skull','Sol','Soul','Sorrow','Spirit','Storm','Tempest','Torment','Vengeance','Victory','Viper','Vortex','Woe','Wrath'];
const RN2 = { Gloves: ['Caress','Claw','Clutches','Fist','Grasp','Grip','Hand','Hold','Knuckle','Mitts','Nails','Palm','Paw','Talons','Touch','Vise'],
  Boots: ['Dash','Goad','Hoof','League','March','Pace','Road','Slippers','Sole','Span','Spark','Spur','Stride','Track','Trail','Tread','Urge'],
  Helmet: ['Brow','Corona','Cowl','Crest','Crown','Dome','Glance','Guardian','Halo','Horn','Keep','Peak','Salvation','Shelter','Star','Veil','Visage','Visor','Ward'],
  'Body Armour': ['Carapace','Cloak','Coat','Curtain','Guardian','Hide','Jack','Keep','Mantle','Pelt','Salvation','Sanctuary','Shell','Shelter','Shroud','Skin','Suit','Veil','Ward','Wrap'],
  Shield: ['Aegis','Badge','Barrier','Bastion','Bulwark','Duty','Emblem','Fend','Guard','Mark','Refuge','Rock','Rook','Sanctuary','Span','Tower','Watch','Wing'],
  Ring: ['Band','Circle','Coil','Eye','Finger','Grasp','Grip','Gyre','Hold','Knot','Knuckle','Loop','Nail','Spiral','Turn','Twirl','Whorl'],
  Amulet: ['Beads','Braid','Charm','Choker','Clasp','Collar','Idol','Gorget','Heart','Locket','Medallion','Noose','Pendant','Rosary','Scarab','Talisman','Torc'],
  Belt: ['Bind','Bond','Buckle','Clasp','Cord','Girdle','Harness','Lash','Leash','Lock','Locket','Shackle','Snare','Strap','Tether','Thread','Trap','Twine'],
  Quiver: ['Arrow','Barb','Bite','Bolt','Brand','Dart','Flight','Hail','Impaler','Nock','Point','Quill','Rod','Shaft','Skewer','Splinter','Stinger','Strike'],
  _: ['Bane','Beak','Bite','Edge','Etcher','Fang','Gnash','Gutter','Hunger','Jack','Mangler','Razor','Roar','Scalpel','Sever','Skewer','Slicer','Song','Spike','Spiker','Splitter','Thirst','Wand','Weaver','Branch','Call','Chant','Cry','Gnarl','Mast','Pile','Pillar','Pole','Post','Spire','Stack','Thunder','Tower','Wail','Ward'] };
function rareName(it) {
  if (!it.rname) { const L = RN2[it.base.cls] || RN2._; it.rname = RN1[Math.floor(Math.random() * RN1.length)] + ' ' + L[Math.floor(Math.random() * L.length)]; }
  return it.rname;
}
function magicName(it) {
  const d = C.DB[it.game]; const p = it.mods.find(m => m.side === 'p' && m.id && d.mods[m.id].name), s = it.mods.find(m => m.side === 's' && m.id && d.mods[m.id].name);
  return [p ? d.mods[p.id].name : '', it.base.real || it.base.name, s ? d.mods[s.id].name : ''].filter(Boolean).join(' ');
}
const PROP_KO = { 'Armour': '방어도', 'Evasion Rating': '회피', 'Energy Shield': '에너지 보호막', 'Ward': '수호', 'Chance to Block': '막기 확률', 'Physical Damage': '물리 피해', 'Elemental Damage': '원소 피해', 'Chaos Damage': '카오스 피해', 'Critical Strike Chance': '치명타 확률', 'Critical Hit Chance': '치명타 확률', 'Attacks per Second': '초당 공격 횟수', 'Reload Time': '재장전 시간', 'Spirit': '정신력', 'Movement Speed': '이동 속도' };
const TAG_HIDE = new Set(['default', 'has_attack_mod', 'has_caster_mod']);
const tagLabel = x => x.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
function advHead(it, m, i) {
  const d = C.DB[it.game]; const mod = m.id && d.mods[m.id];
  const side = m.side === 'p' ? 'Prefix' : 'Suffix'; const ko = I18N.lang === 'ko';
  const kind = m.crafted ? (m.ess ? (ko ? '정수' : 'Essence') : (ko ? '제작' : 'Master Crafted')) : m.frac ? (ko ? '분열된' : 'Fractured') : m.desec ? (ko ? '훼손된' : 'Desecrated') : '';
  const sideTxt = ko ? (m.side === 'p' ? '접두어' : '접미어') : side + ' Modifier';
  if (!mod) return `<div class="adv">{ ${esc([kind, sideTxt].filter(Boolean).join(' '))} }</div>`;
  const tt = C.tierOf(it, mod); const tags = [...new Set(mod.itags)].filter(x => !TAG_HIDE.has(x)).map(tagLabel);
  const tierTxt = tt ? (ko ? ` (${tt.n}단계 중 ${tt.t}티어)` : ` (Tier: ${tt.t})`) : '';
  return `<div class="adv">{ ${esc([kind, sideTxt].filter(Boolean).join(' '))}${mod.name ? ` "${esc(mod.name)}"` : ''}${esc(tierTxt)}${tags.length ? ' — ' + esc(tags.join(', ')) : ''} }</div>`;
}
function tipHTML(it, opts = {}) {
  const adv = opts.adv != null ? opts.adv : S.adv; const rar = it.rarity; const prot = C.protectedSet(it); const ko = I18N.lang === 'ko';
  if (rar !== 'rare') it.rname = null;
  const name = rar === 'rare' ? `<div class="nm">${esc(rareName(it))}</div><div class="nm">${esc(it.base.real || it.base.name)}</div>` : rar === 'magic' ? `<div class="nm">${esc(magicName(it))}</div>` : `<div class="nm">${esc(it.base.real || it.base.name)}</div>`;
  const inflBadges = (it.infl || []).map(k => `<span class="infl" title="${esc(C.INFL_NAMES[k])}">${esc(C.INFL_NAMES[k].slice(0, 1))}</span>`).join('');
  let h = `<div class="tip g-${it.game} ${rar} ${adv ? 'is-adv' : ''}"><div class="hd">${inflBadges ? `<span class="inf l">${inflBadges}</span><span class="inf r">${inflBadges}</span>` : ''}${name}</div><div class="bd">`;
  const sep = '<div class="sep"></div>'; const blocks = [];
  // properties
  const pr = C.itemProps(it); const pl = [`<div class="pl cls">${esc(clsName(it.base.cls))}</div>`];
  if (it.quality && it.quality.tag) pl.push(`<div class="pl">${esc(ko ? '품질' : 'Quality')}: <b class="aug">+${it.quality.val}%</b> <span class="dim">(${esc(it.quality.tag)})</span></div>`);
  for (const x of pr.lines) pl.push(`<div class="pl">${esc(ko ? PROP_KO[x.label] || x.label : x.label)}: <b class="${x.cls ? 'el-' + x.cls : x.aug ? 'aug' : x.neg ? 'neg' : ''}">${esc(String(x.v))}</b></div>`);
  if (it.sockets) pl.push(`<div class="pl">${esc(ko ? '소켓' : 'Sockets')}: <b>${Array.from({ length: it.sockets }, (_, k) => `<span class="sock ${(it.runes || [])[k] ? 'full' : ''}" title="${esc((it.runes || [])[k] ? (ko ? C.RUNES2[it.runes[k]][1] : C.RUNES2[it.runes[k]][0]) : '')}"></span>`).join('')}</b></div>`);
  blocks.push(pl.join(''));
  if (pr.req) { const r = pr.req; const parts = [`${ko ? '레벨' : 'Level'} <b class="${r.lvlUp ? 'aug' : ''}">${r.lvl}</b>`]; for (const [k, en, kr] of [['str', 'Str', '힘'], ['dex', 'Dex', '민첩'], ['int', 'Int', '지능']]) if (r[k]) parts.push(`<b class="${r.red ? 'aug' : ''}">${r[k]}</b> ${ko ? kr : en}`); blocks.push(`<div class="pl">${esc(ko ? '요구사항' : 'Requires')} ${parts.join(', ')}</div>`); }
  const meta = [`${esc(ko ? '아이템 레벨' : 'Item Level')}: <b>${it.ilvl}</b>`]; if ((it.runes || []).includes('serle') && rar === 'rare') meta.push(esc(t('affixCap', { p: C.maxAff(it, 'p'), s: C.maxAff(it, 's') })));
  blocks.push(`<div class="pl">${meta.join('<br>')}</div>`);
  const txt = m => esc(adv ? C.modTextAdv(it, m) : C.modText(it, m));
  const impLbl = m => m.eld === 'X' ? t('exarch') : m.eld === 'E' ? t('eater') : m.corr ? t('corrImp') : t('impl');
  const ce = C.clusterEnchant(it);
  if (ce) blocks.push(`<div class="ml row imp ench"><span class="tg i">${esc(t('enchLbl'))}</span><span class="mt">${esc(t('cjAdds', { n: it.nsk }))}<br>${esc(t('cjGrant', { x: (ko ? ce[4] || ce[2] : ce[2]).replace(/\n/g, ', ') }))}</span><span class="tr"></span></div>`);
  if (it.imps.length) blocks.push(it.imps.map(m => adv ? `<div class="adv">{ ${esc(m.eld || m.corr ? impLbl(m) : (ko ? '고유 속성' : 'Implicit Modifier'))} }</div><div class="ml imp ${m.corr ? 'corrimp' : ''}">${txt(m)}</div>` : `<div class="ml row imp ${m.corr ? 'corrimp' : ''}"><span class="tg i">${esc(impLbl(m))}</span><span class="mt">${txt(m)}</span><span class="tr"></span></div>`).join(''));
  const order = it.mods.map((m, i) => ({ m, i })).sort((a, b) => (a.m.side > b.m.side ? 1 : -1) || ((b.m.frac ? 1 : 0) - (a.m.frac ? 1 : 0)));
  blocks.push(order.length ? order.map(({ m, i }) => {
    const cls = m.frac ? 'frac' : m.crafted ? 'craft' : (m.desec || m.hiddenD) ? 'desec' : (m.veiled || m.unveiled) ? 'veil' : '';
    if (m.fm) { const lbl = t(m.fm.k === 'b' ? 'forgeMarkB' : m.fm.lvl >= 50 ? 'forgeMarkP' : m.fm.lvl >= 35 ? 'forgeMarkG' : 'forgeMarkT'); return `<div class="ml ${adv ? '' : 'row'} frac">${adv ? '' : `<span class="tg ${m.side}">${esc(m.side === 'p' ? t('pfx') : t('sfx'))}</span>`}<span class="mt">◇ ${esc(lbl)}</span>${opts.edit ? `<span class="edc"><button data-del="${i}">✕</button></span>` : ''}</div>`; }
    if (!m.id) { const edH = opts.edit ? `<span class="edc"><button data-del="${i}">✕</button></span>` : ''; const lbl = m.veiled ? t('revealVeiled') : t('revealDesec', { l: m.lord ? ' (' + m.lord + ')' : '' }); return `${adv ? advHead(it, m, i) : ''}<div class="ml ${adv ? '' : 'row'} ${cls}">${adv ? '' : `<span class="tg ${m.side}">${esc(m.side === 'p' ? t('pfx') : t('sfx'))}</span>`}<button data-rev="${i}">${esc(lbl)}</button>${edH}</div>`; }
    const flags = [prot.has(i) ? t('protectedT') : '', m.mult ? '×' + m.mult : ''].filter(Boolean);
    const kind = [m.up ? t('forgeUp') : '', m.frac ? t('fractured') : '', m.crafted ? (m.ess ? t('essence') : t('crafted')) : '', m.desec ? t('desec') : '', m.unveiled ? t('veiledT') : ''].filter(Boolean);
    const ed = opts.edit ? `<span class="edc"><button data-roll="${i}" title="${esc(t('editRoll'))}">${Math.round((m.r && m.r.length ? m.r.reduce((x, y) => x + y, 0) / m.r.length : 1) * 100)}%</button><button data-frac="${i}" class="${m.frac ? 'on' : ''}" title="${esc(t('editFrac'))}">F</button><button data-del="${i}" title="${esc(t('editDel'))}">✕</button></span>` : '';
    if (adv) return `${advHead(it, m, i)}<div class="ml ${cls} ${m.locked ? 'lock' : ''}">${txt(m)}${flags.length ? ` <span class="ctag">(${esc(flags.join('·'))})</span>` : ''}${ed}</div>`;
    return `<div class="ml row ${cls} ${m.locked ? 'lock' : ''}"><span class="tg ${m.side}">${esc(m.side === 'p' ? t('pfx') : t('sfx'))}</span><span class="mt">${txt(m)}${kind.concat(flags).length ? ` <span class="ctag">(${esc(kind.concat(flags).join('·'))})</span>` : ''}</span><span class="tr">${tierTag(it, m)}${ed}</span></div>`;
  }).join('') : `<div class="pl dim">${esc(t('noMods'))}</div>`);
  if (it.corrupted || it.sanctified || it.mirrored) blocks.push(`${it.mirrored ? `<div class="sanct" style="color:#8888ff">${esc(t('mirroredT'))}</div>` : ''}${it.corrupted ? `<div class="corr">${esc(t('corrupted'))}</div>` : ''}${it.sanctified ? `<div class="sanct">${esc(t('sanctified'))}</div>` : ''}`);
  if (it.infl && it.infl.length && adv) blocks.push(`<div class="pl dim">${esc(t('inflMeta', { x: it.infl.map(k => C.INFL_NAMES[k]).join(' + ') }))}</div>`);
  h += blocks.join(sep) + `</div></div>`;
  const art = it.game === 'poe1' && it.base.props && it.base.props.art;
  return `<div class="tipwrap">${h}${art ? `<img class="itemart" src="https://web.poecdn.com/image/Art/2DItems/${encodeURI(art)}.png?scale=1" alt="" referrerpolicy="no-referrer" loading="lazy" onerror="this.remove()">` : ''}</div>`;
}
function render() { const it = S.item; if (!it) return; $('tip').innerHTML = tipHTML(it, { edit: S.edit }); $('editBar').hidden = !S.edit; $('editBtn').classList.toggle('pri', !!S.edit); $('editRar').value = it.rarity; $('lockBtn').classList.toggle('pri', S.lock); renderPool(); renderCnt(); updateHero(); }
$('tip').onclick = e => {
  const d = e.target.closest('[data-del],[data-frac],[data-roll]');
  if (d && S.edit) {
    const i = +(d.dataset.del ?? d.dataset.frac ?? d.dataset.roll); const m = S.item.mods[i]; if (!m) return;
    if (d.dataset.del != null) editItem(w => { w.mods.splice(i, 1); }, t('editLogDel'));
    else if (d.dataset.frac != null) editItem(w => { w.mods[i].frac = !w.mods[i].frac; }, t('editLogFrac'));
    else { const cur = m.r && m.r.length ? m.r[0] : 1; const nx = cur >= 0.99 ? 0.5 : cur >= 0.49 ? 0 : 1; editItem(w => { w.mods[i].r = (w.mods[i].r || []).map(() => nx); }, t('editLogRoll')); }
    return;
  }
  const b = e.target.closest('[data-rev]'); if (b) openReveal(+b.dataset.rev);
};
S.adv = (() => { try { return localStorage.getItem('poecraft.adv') === '1'; } catch (e) { return false; } })();
function setAdv(v, keep) { S.adv = v; if (keep) try { localStorage.setItem('poecraft.adv', v ? '1' : '0'); } catch (e) {} $('advBtn').classList.toggle('pri', v); render(); }
$('advBtn').onclick = () => setAdv(!S.adv, true); $('advBtn').classList.toggle('pri', S.adv);
let altHeld = false;
addEventListener('keydown', e => { if (e.key === 'Alt' && !altHeld && !S.adv) { altHeld = true; e.preventDefault(); S.adv = true; render(); } });
addEventListener('keyup', e => { if (e.key === 'Alt' && altHeld) { altHeld = false; S.adv = false; render(); } });
addEventListener('blur', () => { if (altHeld) { altHeld = false; S.adv = false; render(); } });
function setMsg(s, cls) { $('msg').textContent = s; $('msg').className = 'msg ' + (cls || ''); }
// result popup: the item card is often off screen while the currency panel is in view, so show what changed where the player is looking
function toast(label, ok) {
  const it = S.item, el = $('toast'); if (!el || !it) return;
  const mods = it.mods.filter(m => m.id).map(m => { const tx = C.modText(it, m).split('\n')[0]; return `<li class="${m.side}">${esc(tx)}</li>`; }).join('');
  el.className = 'toast show ' + (ok ? 'ok' : 'err') + ' r-' + it.rarity;
  el.innerHTML = ok ? `<b>${esc(label)}</b><div class="tn">${esc(it.base.name)}</div>${mods ? `<ul>${mods}</ul>` : `<div class="tn">${esc(t('noMods'))}</div>`}` : `<b>${esc(label)}</b>`;
  clearTimeout(toast.h); toast.h = setTimeout(() => { el.className = 'toast'; }, ok ? 3200 : 2600);
  if (ok) { const st = document.querySelector('.tipstage'); if (st) { st.classList.remove('flash'); void st.offsetWidth; st.classList.add('flash'); } }
}
function addLog(s, err) { S.log.unshift({ s, err }); S.log = S.log.slice(0, 200); $('log').innerHTML = S.log.map(x => `<div class="${x.err ? 'e' : ''}">${esc(x.s)}</div>`).join(''); }
function renderCnt() {
  const g = S.game; const ent = Object.entries(S.used).sort((a, b) => b[1] * P.price(g, b[0]) - a[1] * P.price(g, a[0]));
  if (!ent.length) { $('cnt').innerHTML = `<span>${esc(t('none'))}</span>`; return; }
  let tot = 0; ent.forEach(([k, v]) => tot += v * P.price(g, k));
  $('cnt').innerHTML = ent.map(([k, v]) => `<span>${ic(k)} ${esc(k)} × ${v.toLocaleString()}</span>`).join('') + `<span style="color:var(--gold2)">${esc(t('usedTotal', { v: P.fmt(g, tot) }))}</span>`;
}

// ---------- apply ----------
// consume: list of [priceKey, qty]
function apply(label, fn, opts = {}) {
  const it = S.item; const before = C.clone(it); before.base = it.base; const seed = C.getSeed();
  const ctx = { omens: S.omens, imprint: S.imprint, slot: S.slot };
  const work = C.clone(it); work.base = it.base;
  try { fn(work, ctx); } catch (e) { C.setSeed(seed); if (e instanceof C.CraftErr) { const m = tr(e.message); setMsg(m, 'err'); addLog(`${label}: ${m}`, true); toast(`${label}: ${m}`, false); return false; } throw e; }
  if (ctx.replace) { Object.assign(work, ctx.replace); work.base = ctx.replace.base || it.base; }
  if (S.lock && !opts.noLock) { const after = C.getSeed(); C.setSeed(seed); S.lockPreview = { label, work, ctx, after, consume: opts.consume }; showForesee(); return false; }
  commit(label, work, ctx, before, opts.consume); return true;
}
function commit(label, work, ctx, before, consume) {
  S.hist.push(before); if (S.hist.length > 80) S.hist.shift();
  if (ctx.destroy) work = C.newItem(S.game, S.item.base.name, S.item.ilvl, S.item.infl, S.item.cj);
  if (ctx.consumeSlot) S.slot = null;
  S.item = work; if (ctx.setImprint) S.imprint = ctx.setImprint; if (ctx.twin) S.slot = ctx.twin;
  const om = (ctx.used || []); om.forEach(o => S.omens.delete(o));
  for (const [k, q] of (consume || [[label, 1]])) S.used[k] = (S.used[k] || 0) + q;
  om.forEach(o => { const k = omenKey(o); S.used[k] = (S.used[k] || 0) + 1; });
  S.lock = !!ctx.setLock;
  const note = ctx.note ? tr(ctx.note) : '';
  setMsg(note || t('used', { x: label }), ctx.destroy ? 'err' : 'ok'); addLog(label + (note ? ' → ' + note : '')); renderOmens(); render(); renderSlot(); toast(note ? `${label}: ${note}` : t('used', { x: label }), true); if (['신성모독', '베일', '야수'].includes(S.cat)) renderCats();
}
function showForesee() {
  const p = S.lockPreview;
  dlg(t('foreseeH'), `<p class="note">${esc(t('foreseeP', { x: p.label }))}</p>${tipHTML(p.work)}<div class="toolbar"><button class="btn pri" id="fsOk">${esc(t('foreseeOk'))}</button></div>`);
  $('fsOk').onclick = () => { C.setSeed(p.after); const before = C.clone(S.item); before.base = S.item.base; S.lockPreview = null; $('dlg').close(); commit(p.label, p.work, p.ctx, before, p.consume); };
}
$('lockBtn').onclick = () => { S.lock = !S.lock; setMsg(S.lock ? t('lockOn') : '', 'ok'); render(); };
$('undo').onclick = () => { if (!S.hist.length) return; S.item = S.hist.pop(); setMsg(t('undone'), 'ok'); render(); };
// copy in the game's Ctrl+C text format (pastes into trade tools and Path of Building)
function itemText(it) {
  const pr = C.itemProps(it); const L = [];
  L.push(`Item Class: ${it.base.cls}${/s$/.test(it.base.cls) ? '' : 's'}`, `Rarity: ${it.rarity[0].toUpperCase() + it.rarity.slice(1)}`);
  if (it.rarity === 'rare') L.push(rareName(it), it.base.real || it.base.name); else if (it.rarity === 'magic') L.push(magicName(it)); else L.push(it.base.real || it.base.name);
  L.push('--------'); if (it.quality && it.quality.tag) L.push(`Quality: +${it.quality.val}% (augmented)`);
  for (const x of pr.lines) L.push(`${x.label}: ${x.v}${x.aug ? ' (augmented)' : ''}`);
  if (pr.req) { L.push('--------', 'Requirements:', `Level: ${pr.req.lvl}`); for (const [k, n] of [['str', 'Str'], ['dex', 'Dex'], ['int', 'Int']]) if (pr.req[k]) L.push(`${n}: ${pr.req[k]}`); }
  if (it.sockets) L.push('--------', 'Sockets: ' + Array(it.sockets).fill('S').join(' '));
  L.push('--------', `Item Level: ${it.ilvl}`);
  const ce = C.clusterEnchant(it); if (ce) L.push('--------', `Adds ${it.nsk} Passive Skills (enchant)`, ...ce[2].split('\n').map(x => `Added Small Passive Skills grant: ${x} (enchant)`));
  if (it.imps.length) L.push('--------', ...it.imps.map(m => C.modText(it, m) + ' (implicit)'));
  if (it.mods.length) L.push('--------', ...it.mods.map(m => m.id ? C.modText(it, m) + (m.crafted ? ' (crafted)' : m.frac ? ' (fractured)' : m.desec ? ' (desecrated)' : '') : '(unrevealed modifier)'));
  if (it.corrupted) L.push('--------', 'Corrupted');
  return L.join('\n');
}
$('copyBtn').onclick = async () => { const s = itemText(S.item); try { await navigator.clipboard.writeText(s); setMsg(t('copied'), 'ok'); } catch (e) { setMsg(t('copyBlocked'), 'err'); } };

// ---------- stash ----------
function renderSlot() { const b = S.slot; $('slotView').innerHTML = b ? `<b>${esc(b.base.name)}</b> · ${esc(t(b.rarity + 'R'))}${(b.infl || []).length ? ' · ' + b.infl.map(k => C.INFL_NAMES[k]).join('+') : ''}<br>${b.mods.map(m => m.id ? esc(C.modText(b, m)).replace(/\n/g, ' / ') : '(hidden)').join('<br>')}` : esc(t('empty')); }
$('slotSave').onclick = () => { S.slot = C.clone(S.item); S.slot.base = S.item.base; renderSlot(); };
$('slotSwap').onclick = () => { if (!S.slot) return; const a = S.item; S.item = S.slot; S.slot = a; render(); renderSlot(); renderCats(); };
$('slotClr').onclick = () => { S.slot = null; renderSlot(); };

// ---------- dialog / reveal ----------
function dlg(title, body) { $('dlgT').textContent = title; $('dlgB').innerHTML = body; if (!$('dlg').open) $('dlg').showModal(); }
$('dlgX').onclick = () => $('dlg').close();
const isTarget = (g, id) => { const m = C.DB[g].mods[id]; return m && S.targets.some(x => x.key === m.type + '|' + m.gen); };
function optCard(it, id, exSet) {
  const d = C.DB[it.game]; const m = d.mods[id]; const tt = C.tierOf(it, m); const ex = exSet.has(id); const tgt = isTarget(it.game, id);
  return `<button class="btn opt" data-pick="${esc(id)}" style="text-align:left;${tgt ? 'border-color:var(--good);' : ''}">
    <span style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:4px"><span class="tg ${m.gen}" style="font-size:10px;padding:0 5px;border-radius:3px;color:#000">${esc(m.gen === 'p' ? t('pfx') : t('sfx'))}</span>${it.game === 'poe2' ? `<span class="stats" style="margin:0"><span style="color:${ex ? 'var(--desec)' : 'var(--dim)'}">${esc(ex ? t('exclusive') : t('regular'))}</span></span>` : ''}${tt ? `<span class="tierT">T${tt.t}</span>` : ''}${tgt ? `<span style="color:var(--good);font-size:12px">★ ${esc(t('isTarget'))}</span>` : ''}</span>
    <span style="color:var(--desec);white-space:pre-line">${esc(m.text)}</span>${m.name ? `<small>${esc(m.name)}</small>` : ''}</button>`;
}
function openForge(a) {
  const it = S.item; const idx = C.forgeTargets(it, a.forge);
  if (!idx.length) { setMsg(t('forgeNone'), 'err'); toast(t('forgeNone'), false); return; }
  dlg(nm(a), `<p class="note">${esc(t('forgePick'))}</p>` + idx.map(i => { const m = it.mods[i]; const tgt = isTarget(it.game, m.id); const tt = C.tierOf(it, C.DB[it.game].mods[m.id]);
    return `<button class="btn opt" data-fi="${i}" style="text-align:left;${tgt ? 'border-color:var(--good);' : ''}"><span class="tg ${m.side}" style="font-size:10px;padding:0 5px;border-radius:3px;color:#000">${esc(m.side === 'p' ? t('pfx') : t('sfx'))}</span>${tt ? ` <span class="tierT">T${tt.t}</span>` : ''}${tgt ? ` <span style="color:var(--good);font-size:12px">★ ${esc(t('isTarget'))}</span>` : ''}<br><span style="white-space:pre-line">${esc(C.modText(it, m))}</span></button>`; }).join(''));
  $('dlgB').onclick = e => { const b = e.target.closest('[data-fi]'); if (!b) return; const i = +b.dataset.fi; $('dlg').close(); apply(nm(a), (w, ctx) => { ctx.idx = i; a.run(w, ctx); }, { consume: [[a.en, 1]] }); };
}
function openReveal(idx, keep) {
  const it = S.item; const m = it.mods[idx];
  const opts = keep || C.revealOptions(it, idx);
  if (!opts.length) { setMsg(t('noReveal'), 'err'); return; }
  const { ex } = C.revealPool(it, idx); const exSet = new Set(ex.map(e => e.m.id));
  const hasT = opts.some(id => isTarget(it.game, id));
  const body = `<p class="note">${esc(it.game === 'poe1' ? t('revealP1') : t('revealP2'))}${it.game === 'poe2' ? ' ' + esc(t('exRule')) : ''}</p>
    ${S.targets.length ? `<p class="note" style="color:${hasT ? 'var(--good)' : 'var(--dim)'}">${esc(hasT ? t('revealHasT') : t('revealNoT'))}</p>` : ''}
    ${opts.map(id => optCard(it, id, exSet)).join('')}
    ${m.echo ? `<button class="btn sm" id="reroll">${ic('Omen of Abyssal Echoes', 16)} ${esc(t('echoes'))}</button>` : ''}
    <details style="margin-top:10px" id="rvPool"><summary>${esc(t('revealAll'))}</summary><div id="rvPoolBody" class="note">${esc(t('calc'))}</div></details>`;
  dlg(it.game === 'poe1' ? t('revealH1') : t('revealH2'), body);
  $('dlgB').onclick = e => { const b = e.target.closest('[data-pick]'); if (!b) return; const id = b.dataset.pick; $('dlg').close(); apply(it.game === 'poe1' ? t('unveilLog') : t('wellLog'), w => C.reveal(w, idx, id), { noLock: true, consume: [] }); };
  if (m.echo) $('reroll').onclick = () => { m.echo = 0; S.used['Omen of Abyssal Echoes'] = (S.used['Omen of Abyssal Echoes'] || 0); openReveal(idx); };
  $('rvPool').ontoggle = () => { if (!$('rvPool').open || $('rvPoolBody').dataset.done) return; setTimeout(() => {
    const ch = C.revealChances(it, idx, 1200); const d = C.DB[it.game]; const anyT = ch.filter(x => isTarget(it.game, x.id)).reduce((a, x) => a + x.p, 0);
    $('rvPoolBody').dataset.done = 1;
    $('rvPoolBody').innerHTML = `${S.targets.length ? `<p style="color:var(--good)">${esc(t('revealPT', { p: pct(Math.min(1, anyT)) }))}</p>` : ''}<p>${esc(t('revealPoolNote'))}</p><div class="scroll"><table><tr><th>${esc(t('modTop'))}</th><th class="n">${esc(t('chance'))}</th></tr>${ch.map(x => `<tr style="${isTarget(it.game, x.id) ? 'color:var(--good)' : ''}"><td>${x.ex ? `<span style="color:var(--desec)">◆</span> ` : ''}${esc(d.mods[x.id].text.replace(/\n/g, ' / '))}${d.mods[x.id].name ? ` <span class="tierT">${esc(d.mods[x.id].name)}</span>` : ''}</td><td class="n">${pct(x.p)}</td></tr>`).join('')}</table></div>`;
  }, 20); };
}
function hiddenList(it) { return it.mods.map((m, i) => ({ m, i })).filter(x => !x.m.id && !x.m.fm); }
// ---------- currency panel ----------
const omenKey = id => { const o = C.OMENS2.find(x => x[0] === id); return o ? 'Omen of ' + o[2] : id; };
function actsIn(cat) { return Object.values(C.A).filter(a => a.game === S.game && a.cat === cat); }
let SHOW_ROLES = true; try { SHOW_ROLES = localStorage.getItem('poecraft.roles') !== '0'; } catch (e) {}
const role = a => { const g = window.Guide && Guide.get(a, I.lang); return g ? g[0] : ''; };
function btnA(a) { const r = SHOW_ROLES ? role(a) : ''; return `<button class="btn" data-a="${a.id}" title="${esc(role(a))}"><span class="ic">${ic(a.en, 32)}<span>${esc(nm(a))}<small>${esc(r || alt(a))}</small></span></span></button>`; }
function guideNote(k) { const g = window.Guide && Guide.raw(k, I.lang); return g && SHOW_ROLES ? `<p class="note" style="border-left:3px solid var(--gold);padding-left:8px">${esc(g[0])} — ${esc(g[1])} ${esc(g[2])}</p>` : ''; }
function renderCats() {
  $('cats').innerHTML = CATS[S.game].map(c => `<button class="${c === S.cat ? 'on' : ''}" data-c="${esc(c)}">${esc(catName(c))}</button>`).join('');
  const it = S.item; if (!it) return; let h = ''; const cat = S.cat;
  if (S.game === 'poe1' && cat === '정수') {
    const cls = $('cls').value; const avail = C.DB.poe1.ess.filter(e => e[3][cls]);
    h = `<label for="essSel">${esc(t('essSel'))}</label><select id="essSel">${avail.map(e => { const mod = C.DB.poe1.mods[e[3][cls]]; return `<option value="${esc(e[0])}">${esc(e[0])} — ${esc(mod ? mod.text.split('\n')[0] : '')}</option>`; }).join('')}</select>
    <div class="toolbar"><button class="btn pri" id="essGo">${esc(t('useEss'))}</button></div>${guideNote('ess1')}<p class="note">${esc(t('essNote1'))}</p>`;
  } else if (S.game === 'poe1' && cat === '화석') {
    h = `${guideNote('fossil')}<p class="note">${esc(t('fosNote'))}</p><div class="chips">${C.DB.poe1.fos.map(f => `<button class="chip ${S.fossils.includes(f.n) ? 'on' : ''}" data-f="${esc(f.n)}">${ic(f.n)} ${esc(f.n.replace(' Fossil', ''))}<small>${esc(f.desc.join(' · '))}</small></button>`).join('')}</div>
    <div class="toolbar"><button class="btn pri" id="fosGo">${ic(resonator(S.fossils.length || 1))} ${esc(t('fosGo', { n: S.fossils.length }))}</button></div>`;
  } else if (S.game === 'poe1' && cat === '하베스트') {
    const tagName = tg => ko() ? (C.HARVEST_TAGS.find(x => x[0] === tg) || [0, tg])[1] : (I.HV_EN[tg] || tg[0].toUpperCase() + tg.slice(1));
    const rn = x => ko() ? I.RES_KO[x] : x;
    const costH = list => `<small>${list.map(([k, q]) => `${ic(k, 14)} ${q.toLocaleString()}`).join(' ')} · ${esc(P.fmt(S.game, EV.costOf(S.game, Object.fromEntries(list))))}</small>`;
    const hb = (data, title, cost) => `<button class="btn" ${data}><span class="ic">${ic('Harvest')}<span>${esc(title)}${costH(cost)}</span></span></button>`;
    h = `${guideNote('harvest')}<p class="note">${esc(t('hvIntro'))}</p>
    <label>${esc(t('hvH1'))}</label><div class="grid">${C.HARVEST_TAGS.map(([tg]) => hb(`data-hv="${tg}"`, t('hvReforge', { x: tagName(tg) }), C.harvestCost('tag', tg))).join('')}</div>
    <label style="margin-top:12px">${esc(t('hvH3'))}</label><div class="grid">${hb('data-hs="1"', t('hvMore'), C.harvestCost('more'))}${hb('data-hs="0"', t('hvLess'), C.harvestCost('less'))}${hb('data-hi="r"', t('hvInfl'), C.harvestCost('inflReforge'))}${hb('data-hi="x"', t('hvInflRand'), C.harvestCost('inflRandom'))}</div>
    <label style="margin-top:12px">${esc(t('hvH4'))}</label><div class="grid">${C.HARVEST_ADD.map(([tg]) => hb(`data-ha="${tg}"`, t('hvAdd', { x: tagName(tg) }), C.harvestCost('add', tg))).join('')}</div>
    <label style="margin-top:12px">${esc(t('hvH2'))}</label><div class="grid">${[['Cold', 'Fire'], ['Lightning', 'Fire'], ['Fire', 'Cold'], ['Lightning', 'Cold'], ['Fire', 'Lightning'], ['Cold', 'Lightning']].map(([a, b]) => hb(`data-hr="${a},${b}"`, t('resSwap', { a: rn(a), b: rn(b) }), C.harvestCost('res', a, b))).join('')}</div>
    <label style="margin-top:12px">${esc(t('hvH5'))}</label><div class="grid">${[['Cold', 'Fire'], ['Lightning', 'Fire'], ['Fire', 'Cold'], ['Lightning', 'Cold'], ['Fire', 'Lightning'], ['Cold', 'Lightning']].map(([a, b]) => hb(`data-hd="${a},${b}"`, t('dmgSwap', { a: rn(a), b: rn(b) }), C.harvestCost('dmg', a, b))).join('')}</div>
    <p class="note">${esc(t('hvNote'))}</p>`;
  } else if (S.game === 'poe1' && cat === '벤치') {
    h = `<div class="row"><div><label for="bq">${esc(t('search'))}</label><input id="bq" value="${esc(S.bq || '')}" placeholder="${esc(t('benchPh'))}"></div>
      <div><label for="bside">${esc(t('view'))}</label><select id="bside"><option value="all">${esc(t('both'))}</option><option value="p">${esc(t('prefix'))}</option><option value="s">${esc(t('suffix'))}</option><option value="meta">${esc(t('benchMeta'))}</option></select></div>
      <div><label><input type="checkbox" id="bnow" ${S.bnow ? 'checked' : ''} style="width:auto;min-height:0"> ${esc(t('benchNow'))}</label></div></div>
      <div class="scroll" style="max-height:520px;overflow:auto"><table id="benchT"></table></div><div class="grid" style="margin-top:8px">${actsIn('벤치').map(btnA).join('')}</div><p class="note">${esc(t('benchNote'))}</p>`;
  } else if (S.game === 'poe2' && (cat === '정수' || cat === '합금')) {
    const rows = {};
    for (const a of actsIn(cat)) { const ms = a.essSpec ? C.essMatch(it, a.essSpec) : [{ text: 'Mark of the Abyssal Lord' }]; if (a.essSpec && !ms.length) continue; const k = cat === '합금' ? a.id : (a.essFam || a.id); (rows[k] = rows[k] || []).push({ a, txt: ms.map(m => m.text.replace(/\n/g, ' / ')).join(' | ') }); }
    const lbl = a => cat === '합금' || a.essTier === 'C' ? t('use') : t({ Lesser: 'tLesser', N: 'tNormal', Greater: 'tGreater', Perfect: 'tPerfect' }[a.essTier]);
    const rowName = list => { const a = (list.find(x => x.a.essTier === 'N') || list[0]).a; return ko() ? a.ko : a.en.replace(/^(Lesser|Greater|Perfect) /, ''); };
    h = `${guideNote(cat === '정수' ? 'ess2' : 'alloy')}<p class="note">${esc((cat === '정수' ? t('ess2Note') : t('alloyNote')) + t('craftSlot'))}</p><div class="scroll"><table>${Object.values(rows).map(list => `<tr><td style="white-space:nowrap">${ic(list[list.length - 1].a.en)} ${esc(rowName(list))}</td><td>${list.map(({ a, txt }) => `<button class="btn sm" data-a="${a.id}" title="${esc(txt)}">${esc(lbl(a))}</button>`).join(' ')}<div class="note" style="margin:2px 0 0">${esc(list[list.length - 1].txt)}</div></td></tr>`).join('') || `<tr><td>${esc(t('noneForClass'))}</td></tr>`}</table></div>`;
  } else {
    h = `<div class="grid">${actsIn(cat).map(btnA).join('')}</div>`;
    if (cat === '신성모독') { const hl = hiddenList(it); h += (hl.length ? `<div class="rec best"><h4>${esc(t('wellH'))}</h4>${hl.map(({ m, i }) => `<button class="btn pri" data-rev2="${i}">${esc(t('revealBtn', { s: m.side === 'p' ? t('prefix') : t('suffix') }))}${m.lord ? ' · ' + esc(m.lord) : ''}${m.echo ? ' · ' + esc(t('echoOn')) : ''}</button>`).join('')}</div>` : '') + `<p class="note">${esc(t('desecNote'))}</p>`; }
    if (cat === '베일') { const hl = hiddenList(it); if (hl.length) h += `<div class="rec best"><h4>${esc(t('junH'))}</h4>${hl.map(({ m, i }) => `<button class="btn pri" data-rev2="${i}">${esc(t('revealBtn', { s: m.side === 'p' ? t('prefix') : t('suffix') }))}</button>`).join('')}</div>`; }
    if (cat === '엘드리치') { const dm = C.eldritchDominance(it); h += `<p class="note">${esc(t('eldDom', { x: dm === 'X' ? t('eldX') : dm === 'E' ? t('eldE') : t('eldNone') }))}</p>`; }
    if (cat === '재조합기') h += `<p class="note">${t('recombNote', { b: S.slot ? 'B: ' + esc(S.slot.base.name) : t('stashEmpty') })}</p>`;
    if (cat === '영향력') h += `<p class="note">${esc(t('awakNote'))}</p>`;
    if (cat === '야수') {
      const groups = [['bImp', ['imprint', 'imprint_restore', 'beast_lock']], ['bMod', ['beast_lynx', 'beast_wolf', 'beast_meta']], ['bInfl', Object.keys(C.A).filter(k => k.startsWith('beast_infl_'))], ['bAsp', Object.keys(C.A).filter(k => k.startsWith('beast_aspect_'))]];
      h = `<p class="note">${esc(t('beastIntro'))}</p>` + groups.map(([gk, ids]) => `<label style="margin-top:10px">${esc(t(gk))}</label><div class="grid">${ids.map(id => { const a = C.A[id]; const bs = a.beasts || [];
        return `<button class="btn" data-a="${a.id}"><span class="ic">${ic(bs[0] || a.en, 32)}<span>${esc(nm(a))}<small>${bs.length ? bs.map(b => esc(b)).join(' + ') + ' · ' + esc(P.fmt(S.game, EV.costOf(S.game, Object.fromEntries(bs.map(b => [b, 1]))))) : esc(alt(a))}</small></span></span></button>`; }).join('')}</div>`).join('') +
        `<p class="note">${esc(t('imprintNote', { s: S.imprint ? t('saved', { n: S.imprint.base.name }) : t('noSave') }))}</p>`;
    }
    if (cat === '촉매') h += guideNote('cata') + `<p class="note">${esc(t('cataNote'))}</p>`;
    if (cat === '신성모독') h += guideNote('bone');
    if (cat === '재련') h += `<p class="note">${esc(t('forgeNote'))}</p>`;
  }
  $('catBody').innerHTML = h; fillAuto();
  if (S.game === 'poe1' && cat === '벤치') { $('bside').value = S.bside || 'all'; renderBench(); $('bq').oninput = () => { S.bq = $('bq').value; renderBench(); }; $('bside').onchange = () => { S.bside = $('bside').value; renderBench(); }; $('bnow').onchange = () => { S.bnow = $('bnow').checked; renderBench(); }; }
}
const META_RE = /cannot be changed|Cannot roll|Can have up to 3 Crafted/i;
function benchOk(it, mod) { const w = C.clone(it); w.base = it.base; try { C.benchCraft(w, mod.id); return true; } catch (e) { return false; } }
function renderBench() {
  const it = S.item; const g = S.game; const q = (S.bq || '').toLowerCase(); const side = S.bside || 'all';
  let list = C.benchOptions(it).filter(o => o.mod.req <= it.ilvl || true);
  if (side === 'meta') list = list.filter(o => META_RE.test(o.mod.text)); else if (side !== 'all') list = list.filter(o => o.mod.gen === side);
  if (q) list = list.filter(o => o.mod.text.toLowerCase().includes(q) || o.master.toLowerCase().includes(q));
  list.sort((a, b) => (META_RE.test(b.mod.text) - META_RE.test(a.mod.text)) || a.mod.type.localeCompare(b.mod.type) || b.mod.req - a.mod.req);
  const rows = []; for (const o of list) { const ok = benchOk(it, o.mod); if (S.bnow && !ok) continue; rows.push([o, ok]); if (rows.length >= 160) break; }
  $('benchT').innerHTML = `<tr><th>${esc(t('benchMod'))}</th><th>${esc(t('benchCost'))}</th><th></th></tr>` + rows.map(([o, ok]) => { const cost = P.parseCost(o.cost);
    return `<tr><td><span class="tg ${o.mod.gen}" style="font-size:10px;padding:0 4px;border-radius:3px;color:#000">${esc(o.mod.gen === 'p' ? t('pfx') : t('sfx'))}</span> ${esc(o.mod.text.replace(/\n/g, ' / '))}<div class="note" style="margin:0">${esc(o.master.split(',')[0])} · Lv ${o.mod.req}</div></td><td style="white-space:nowrap">${cost.map(([k, n]) => `${ic(k, 16)}×${n}`).join(' ')}<div class="note" style="margin:0">${esc(P.fmt(g, EV.costOf(g, Object.fromEntries(cost))))}</div></td><td><button class="btn sm" data-bc="${esc(o.mod.id)}" ${ok ? '' : 'disabled style="opacity:.4"'}>${esc(t('craft'))}</button></td></tr>`; }).join('') || `<tr><td>${esc(t('noneForClass'))}</td></tr>`;
}
const resonator = n => ['Primitive', 'Potent', 'Powerful', 'Prime'][Math.max(1, Math.min(4, n)) - 1] + ' Chaotic Resonator';
$('rolesT').onchange = () => { SHOW_ROLES = $('rolesT').checked; try { localStorage.setItem('poecraft.roles', SHOW_ROLES ? '1' : '0'); } catch (e) {} renderCats(); };
function renderGuide() {
  const g = S.game; const seen = new Set(); const rows = {};
  const famName = (k, a) => ({ ess2: t('gEss2'), ess2p: t('gEss2p'), alloy: t('gAlloy'), bone: t('gBone'), cata: t('gCata'), inf: t('gInf'), beast_infl: t('gBeastInfl'), beast_aspect: t('gAspect'), eld_ember: t('gEmber'), eld_ichor: t('gIchor') }[k] || nm(a));
  for (const a of Object.values(C.A)) {
    if (a.game !== g) continue; const k = Guide.key(a); if (!k || seen.has(k)) continue; seen.add(k);
    (rows[a.cat] = rows[a.cat] || []).push({ k, a, name: famName(k, a) });
  }
  const extra = g === 'poe1' ? [['정수', 'ess1', t('gEss1'), 'Deafening Essence of Greed'], ['화석', 'fossil', t('gFossil'), 'Pristine Fossil'], ['하베스트', 'harvest', t('gHarvest'), 'Wild Crystallised Lifeforce']] : [];
  for (const [c, k, n, icn] of extra) (rows[c] = rows[c] || []).unshift({ k, a: { en: icn }, name: n });
  $('guideBody').innerHTML = `<p class="note">${esc(t('guideIntro'))}</p>` + CATS[g].filter(c => rows[c]).map(c => `<h3 class="cinzel" style="color:var(--gold);font-size:15px;margin:14px 0 6px">${esc(catName(c))}</h3>` + rows[c].map(({ k, a, name }) => { const d = Guide.raw(k, I.lang);
    return `<div style="display:flex;gap:10px;padding:8px 0;border-bottom:1px solid #2a2219">${ic(a.en, 28)}<div><b style="color:var(--gold2)">${esc(name)}</b><div>${esc(d[0])}</div><div class="note" style="margin:2px 0">${esc(t('gWhen'))} ${esc(d[1])}</div><div class="note" style="margin:0">${esc(t('gTip'))} ${esc(d[2])}</div></div></div>`; }).join('')).join('') +
    (g === 'poe2' ? `<h3 class="cinzel" style="color:var(--gold);font-size:15px;margin:14px 0 6px">${esc(t('omenH').split(' — ')[0])}</h3><p class="note">${esc(t('gOmens'))}</p>` : '');
}
$('cats').onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; S.cat = b.dataset.c; renderCats(); };
$('catBody').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; const it = S.item;
  if (b.dataset.a && C.A[b.dataset.a].pickMod) { openForge(C.A[b.dataset.a]); return; }
  if (b.dataset.a) { const a = C.A[b.dataset.a]; if (a.essSpec || a.essTier) S.lastEss = a.id; apply(nm(a), (w, ctx) => a.run(w, ctx), { consume: a.beasts ? a.beasts.map(x => [x, 1]) : a.free ? [] : [[a.en, 1]] }); fillAuto(); if (['엘드리치', '야수', '재조합기', '영향력'].includes(S.cat)) renderCats(); }
  else if (b.id === 'essGo') { const e2 = C.DB.poe1.ess.find(x => x[0] === $('essSel').value); S.lastEss = 'p1:' + e2[0]; apply(e2[0], w => C.applyPoe1Essence(w, e2), { consume: [[e2[0], 1]] }); fillAuto(); }
  else if (b.dataset.rev2) { openReveal(+b.dataset.rev2); }
  else if (b.dataset.f) { const n = b.dataset.f; if (S.fossils.includes(n)) S.fossils = S.fossils.filter(x => x !== n); else if (S.fossils.length < 4) S.fossils.push(n); renderCats(); }
  else if (b.id === 'fosGo') { const fs = C.DB.poe1.fos.filter(f => S.fossils.includes(f.n)); apply(fossilLabel(), w => C.applyFossils(w, fs), { consume: fossilConsume() }); }
  else if (b.dataset.hv) { apply(t('hvReforge', { x: b.dataset.hv }), w => C.harvestReforge(w, b.dataset.hv), { consume: C.harvestCost('tag', b.dataset.hv) }); }
  else if (b.dataset.hs) { const more = b.dataset.hs === '1'; apply(more ? t('hvMore') : t('hvLess'), w => C.harvestSame(w, more), { consume: C.harvestCost(more ? 'more' : 'less') }); }
  else if (b.dataset.hi) { const r = b.dataset.hi === 'r'; apply(r ? t('hvInfl') : t('hvInflRand'), w => r ? C.harvestInflReforge(w) : C.harvestInflRandom(w), { consume: C.harvestCost(r ? 'inflReforge' : 'inflRandom') }); }
  else if (b.dataset.ha) { apply(t('hvAdd', { x: b.dataset.ha }), w => C.harvestAdd(w, b.dataset.ha), { consume: C.harvestCost('add', b.dataset.ha) }); }
  else if (b.dataset.hr) { const [x, y] = b.dataset.hr.split(','); apply(t('resSwap', { a: x, b: y }), w => C.harvestRes(w, x, y), { consume: C.harvestCost('res', x, y) }); }
  else if (b.dataset.hd) { const [x, y] = b.dataset.hd.split(','); apply(t('dmgSwap', { a: x, b: y }), w => C.harvestDmg(w, x, y), { consume: C.harvestCost('dmg', x, y) }); }
  else if (b.dataset.bc) { const id = b.dataset.bc; const o = C.benchOptions(it).find(x => x.mod.id === id); apply(t('benchLog', { x: o.mod.text.split('\n')[0] }), w => C.benchCraft(w, id), { consume: P.parseCost(o.cost) }); renderBench(); }
};
const fossilLabel = () => resonator(S.fossils.length) + ' + ' + S.fossils.join(' + ');
const fossilConsume = () => [[resonator(S.fossils.length), 1], ...S.fossils.map(f => [f, 1])];

// ---------- omens ----------
function renderOmens() { if (S.game !== 'poe2') return; $('omens').innerHTML = C.OMENS2.map(([id, k, en, desc]) => `<button class="chip ${S.omens.has(id) ? 'on' : ''}" data-o="${id}" title="Omen of ${esc(en)}">${ic('Omen of ' + en)} ${esc(ko() ? k : 'Omen of ' + en)}<small>${esc(ko() ? desc : I.OMEN_EN[id] || '')}</small></button>`).join(''); }
$('omens').onclick = e => { const b = e.target.closest('[data-o]'); if (!b) return; const id = b.dataset.o; S.omens.has(id) ? S.omens.delete(id) : S.omens.add(id); renderOmens(); };

// ---------- pool ----------
const POOL_OPEN = new Set();
// other mod sources, listed like poedb does: they do not come from ordinary currency rolls
function poolSources(g) { return g === 'poe1' ? ['nat', 'infl', 'ess', 'bench', 'veil', 'eldX', 'eldE'] : ['nat', 'desec']; }
function fillPoolSrc() { const v = $('poolSrc').value; $('poolSrc').innerHTML = poolSources(S.game).map(k => `<option value="${k}">${esc(t('src_' + k))}</option>`).join(''); $('poolSrc').value = poolSources(S.game).includes(v) ? v : 'nat'; }
function specialMods(src) {
  const it = S.item, g = S.game, d = C.DB[g], tags = C.itemTags(it), out = [];
  const side = (list) => { const tot = { p: 0, s: 0 }; list.forEach(e => { if (tot[e.m.gen] != null) tot[e.m.gen] += e.w; }); return tot; };
  if (src === 'infl') {
    const nat = new Set(C.pool(it, { ignoreCap: true, ignoreGroups: true }).map(e => e.m.id));
    for (const k of Object.keys(C.INFL_NAMES)) {
      const p = C.pool(C.newItem(g, it.base.name, it.ilvl, [k], it.cj), { ignoreCap: true, ignoreGroups: true }); const tot = side(p);
      for (const e of p) if (!nat.has(e.m.id)) out.push({ m: e.m, w: e.w, pct: tot[e.m.gen] ? e.w / tot[e.m.gen] * 100 : null, src: C.INFL_NAMES[k] });
    }
  } else if (src === 'ess') {
    const cls = it.base.cls; const seen = new Set();
    for (const e of d.ess || []) { const mid = e[3] && e[3][cls]; const m = mid && d.mods[mid]; if (!m || seen.has(mid)) continue; seen.add(mid); out.push({ m, src: e[0] }); }
  } else if (src === 'bench') {
    for (const o of C.benchOptions(it)) out.push({ m: o.mod, src: o.cost });
  } else {
    const dom = { veil: 'u', eldX: 'X', eldE: 'E', desec: 'D' }[src]; const list = [];
    for (const m of d.modList) { if (m.dom !== dom) continue; const w = C.baseWeight(m, tags); if (w > 0 && (m.req || 0) <= it.ilvl) list.push({ m, w }); }
    const tot = side(list); list.forEach(e => out.push({ m: e.m, w: e.w, pct: tot[e.m.gen] ? e.w / tot[e.m.gen] * 100 : null, src: '' }));
  }
  return out;
}
function renderPoolSpecial(src) {
  const it = S.item, q = $('poolQ').value.trim().toLowerCase(), sideSel = $('poolSide').value || 'all', all = $('poolAll').checked;
  const fmtP = v => v == null ? '—' : v >= 10 ? v.toFixed(1) + '%' : v >= 0.1 ? v.toFixed(2) + '%' : v > 0 ? v.toPrecision(2) + '%' : '0%';
  let list = specialMods(src).filter(e => (sideSel === 'all' || e.m.gen === sideSel) && (!q || e.m.text.toLowerCase().includes(q) || (e.m.name || '').toLowerCase().includes(q) || String(e.src).toLowerCase().includes(q)));
  const fam = {}; for (const e of list) { const k = e.m.type + '|' + e.m.gen; (fam[k] = fam[k] || { key: k, gen: e.m.gen, items: [], srcs: new Set(), pct: 0 }).items.push(e); if (e.src) fam[k].srcs.add(e.src); if (e.pct) fam[k].pct += e.pct; }
  const fams = Object.values(fam).sort((x, y) => (y.pct - x.pct) || x.key.localeCompare(y.key));
  $('poolNote').textContent = t('poolNoteSrc', { n: fams.length, m: list.length, s: t('src_' + src) }) + ' ' + t('srcHow_' + src);
  const sideTag = gen => gen === 'p' || gen === 's' ? `<span class="tg ${gen}" style="font-size:10px;padding:0 4px;border-radius:3px;color:#000">${esc(gen === 'p' ? t('pfx') : t('sfx'))}</span> ` : '';
  $('poolT').innerHTML = `<tr><th></th><th>${esc(t('modTop'))}</th><th>${esc(t('srcCol'))}</th><th class="n">${esc(src === 'infl' || src === 'veil' || src.startsWith('eld') || src === 'desec' ? t('chanceSide') : '')}</th><th class="n">${esc(t('tiers'))}</th></tr>` + fams.slice(0, 200).map(f => {
    const items = f.items.slice().sort((x, y) => (y.m.req || 0) - (x.m.req || 0)); const top = items[0].m; const on = S.targets.some(x => x.key === f.key); const open = all || POOL_OPEN.has('S:' + f.key);
    const srcs = [...f.srcs]; const srcTxt = srcs.length > 2 ? srcs.slice(0, 2).join(', ') + ` +${srcs.length - 2}` : srcs.join(', ');
    let h = `<tr class="fam" data-f="S:${esc(f.key)}"><td><button class="chip ${on ? 'on' : ''}" data-t="${esc(f.key)}" data-l="${esc(top.text.split('\n')[0])}" aria-label="${esc(t('addTarget'))}">☆</button></td><td><span class="caret">${open ? '▾' : '▸'}</span> ${sideTag(f.gen)}${esc(top.text.replace(/\n/g, ' / '))}</td><td class="note" style="margin:0">${esc(srcTxt)}</td><td class="n">${f.pct ? fmtP(f.pct) : '—'}</td><td class="n">${items.length}</td></tr>`;
    if (open) h += `<tr class="det"><td></td><td colspan="4"><table class="tiers"><tr><th>${esc(t('detName'))}</th><th class="n">${esc(t('detLevel'))}</th><th>${esc(t('detValue'))}</th><th>${esc(t('srcCol'))}</th><th class="n">${esc(t('chanceSide'))}</th></tr>` + items.map(e => `<tr class="${it.ilvl < (e.m.req || 0) ? 'lock' : ''}"><td>${esc(e.m.name || '—')}</td><td class="n">${e.m.req || 0}</td><td>${esc(e.m.text).replace(/\n/g, '<br>')}</td><td>${esc(String(e.src || ''))}</td><td class="n">${fmtP(e.pct)}</td></tr>`).join('') + `</table></td></tr>`;
    return h;
  }).join('') + (fams.length ? '' : `<tr><td colspan="5" class="note">${esc(t('srcNone'))}</td></tr>`);
}
function renderPool() {
  const srcSel = $('poolSrc').value || 'nat'; if (srcSel !== 'nat') return renderPoolSpecial(srcSel);
  const it = S.item; const sideSel = $('poolSide').value || 'all'; const q = $('poolQ').value.trim().toLowerCase();
  const opts = { sides: sideSel === 'all' ? ['p', 's'] : [sideSel], asRarity: it.rarity === 'normal' ? 'rare' : null, ignoreCap: true };
  const pt = C.poolTable(it, opts);
  // per-side totals: a new prefix is drawn from the prefix pool only (and a suffix from the suffix pool)
  const sideTot = { p: 0, s: 0 }; for (const f of pt.fam) sideTot[f.gen] += f.w;
  $('poolNote').textContent = t('poolNote', { n: pt.fam.length, m: pt.fam.reduce((s, f) => s + f.tiers.length, 0), w: Math.round(pt.tot).toLocaleString() }) + (it.game === 'poe2' ? (C.weightsMeta() ? t('poolNoteW2') : t('poolNote2')) : '') + ' ' + t('poolNoteOpen');
  const rows = pt.fam.filter(f => !q || f.tiers.some(x => x.m.text.toLowerCase().includes(q) || (x.m.name || '').toLowerCase().includes(q))).slice(0, 150);
  const fmtP = v => v >= 10 ? v.toFixed(1) + '%' : v >= 0.1 ? v.toFixed(2) + '%' : v > 0 ? v.toPrecision(2) + '%' : '0%';
  $('poolT').innerHTML = `<tr><th></th><th>${esc(t('modTop'))}</th><th class="n" title="${esc(t('chanceSideTip'))}">${esc(t('chanceSide'))}</th><th class="n">${esc(t('chance'))}</th><th class="n">${esc(t('tiers'))}</th></tr>` + rows.map(f => {
    const tiers = f.tiers.slice().sort((a, b) => b.m.req - a.m.req); const top = tiers[0].m;
    const p = pt.tot ? f.w / pt.tot * 100 : 0, ps = sideTot[f.gen] ? f.w / sideTot[f.gen] * 100 : 0;
    const key = f.type + '|' + f.gen; const on = S.targets.some(x => x.key === key); const open = $('poolAll').checked || POOL_OPEN.has(key);
    let html = `<tr class="fam ${open ? 'open' : ''}" data-f="${esc(key)}"><td><button class="chip ${on ? 'on' : ''}" data-t="${esc(key)}" data-l="${esc(top.text.split('\n')[0])}" aria-label="${esc(t('addTarget'))}">☆</button></td><td><span class="caret">${open ? '▾' : '▸'}</span> <span class="tg ${f.gen}" style="font-size:10px;padding:0 4px;border-radius:3px;color:#000">${esc(f.gen === 'p' ? t('pfx') : t('sfx'))}</span> ${esc(top.text.replace(/\n/g, ' / '))}<div class="bar"><i style="width:${Math.min(100, ps * 2).toFixed(1)}%"></i></div></td><td class="n">${fmtP(ps)}</td><td class="n">${fmtP(p)}</td><td class="n">${f.tiers.length}</td></tr>`;
    if (open) {
      const tags = [...new Set(f.tiers.flatMap(x => x.m.itags))].filter(Boolean);
      const src = it.game === 'poe2' ? (C.weightSource(top, it.base) === 'measured' ? t('wMeasured') : t('wEstimate')) : t('wGame');
      html += `<tr class="det"><td></td><td colspan="4"><div class="detmeta">${esc(t('detGroup'))}: <b>${esc(top.groups.join(', ') || '—')}</b> · ${esc(t('detType'))}: ${esc(f.type)}${tags.length ? ' · ' + esc(t('detTags')) + ': ' + tags.map(x => `<span class="mtag">${esc(x)}</span>`).join(' ') : ''} · ${esc(t('detWeight'))}: ${esc(src)}</div>
        <table class="tiers"><tr><th>${esc(t('detTier'))}</th><th>${esc(t('detName'))}</th><th class="n">${esc(t('detLevel'))}</th><th>${esc(t('detValue'))}</th><th class="n">${esc(t('detW'))}</th><th class="n" title="${esc(t('chanceSideTip'))}">${esc(t('chanceSide'))}</th><th class="n">${esc(t('detInFam'))}</th></tr>` +
        tiers.map((x, i) => `<tr class="${it.ilvl < x.m.req ? 'lock' : ''}"><td>${S.edit ? `<button class="chip" data-add="${esc(x.m.id)}" title="${esc(t('editAdd'))}">+</button> ` : ''}<span class="tierT ${i === 0 ? 't1' : ''}">${f.gen === 'p' ? 'P' : 'S'}${i + 1}</span></td><td>${esc(x.m.name || '—')}</td><td class="n">${x.m.req}</td><td>${esc(x.m.text).replace(/\n/g, '<br>')}</td><td class="n">${Math.round(x.w).toLocaleString()}</td><td class="n">${fmtP(sideTot[f.gen] ? x.w / sideTot[f.gen] * 100 : 0)}</td><td class="n">${fmtP(f.w ? x.w / f.w * 100 : 0)}</td></tr>`).join('') + `</table></td></tr>`;
    }
    return html;
  }).join('');
}
$('poolSide').onchange = renderPool; $('poolQ').oninput = renderPool; $('poolSrc').onchange = renderPool; $('poolAll').onchange = renderPool;
$('poolT').onclick = e => { const ad = e.target.closest('[data-add]'); if (ad) { addModEdit(ad.dataset.add); return; } const b = e.target.closest('[data-t]'); if (!b) { const r = e.target.closest('tr.fam'); if (r) { const k = r.dataset.f; if (POOL_OPEN.has(k)) POOL_OPEN.delete(k); else POOL_OPEN.add(k); renderPool(); } return; } const key = b.dataset.t; if (S.targets.some(x => x.key === key)) S.targets = S.targets.filter(x => x.key !== key); else S.targets.push({ key, label: b.dataset.l }); renderTargets(); renderPool(); };
// tier needed for goals taken from a pasted item: the item's tier (t0) + slack, or any tier
function slackOpts() { return ['0', '1', '2', 'any'].map(v => `<option value="${v}"${(S.slack || '0') === v ? ' selected' : ''}>${esc(t(v === 'any' ? 'slackAny' : 'slack' + v))}</option>`).join(''); }
function slackTarget(x) {
  if (x.t0 == null) return x; const s = S.slack || '0';
  x.tmax = s === 'any' ? 99 : x.t0 + +s; x.label = x.base + (x.tmax < 99 ? ` (T${x.tmax}+)` : ''); return x;
}
function syncSlack() { for (const el of document.querySelectorAll('.slackSel')) el.innerHTML = slackOpts(); }
for (const id of ['tierSlack', 'tierSlack2']) $(id).onchange = e => { S.slack = e.target.value; S.targets = S.targets.map(slackTarget); syncSlack(); renderTargets(); renderPool(); };
function renderTargets() { if (window.App) App.fire('targets'); const th = S.targets.length ? S.targets.map(x => `<button class="chip on" data-x="${esc(x.key)}">${esc(x.label)} ✕</button>`).join('') : `<span class="note">${esc(t('noTargets'))}</span>`; $('targets').innerHTML = th; $('targets2').innerHTML = th; $('targets3').innerHTML = th; if (typeof updateHero === 'function' && S.item) updateHero(); }
const untarget = e => { const b = e.target.closest('[data-x]'); if (!b) return; S.targets = S.targets.filter(x => x.key !== b.dataset.x); renderTargets(); renderPool(); };
$('targets').onclick = untarget; $('targets2').onclick = untarget; $('targets3').onclick = untarget;

// ---------- repeatable attempts (auto-craft & expected value) ----------
// each: [id, label, attempt(w) -> consume list]
function attempts() {
  const L = []; const g = S.game; const A = C.A;
  const run = (id, w, o) => { A[id].run(w, { omens: new Set(o || []) }); return [[A[id].en, 1], ...(o || []).map(x => [omenKey(x), 1])]; };
  const fresh = w => { const n = C.newItem(g, w.base.name, w.ilvl, w.infl, w.cj); Object.assign(w, n); return [['Base item', 1]]; };
  const L2 = (id, lab, f) => L.push([id, lab, f]);
  if (g === 'poe1') {
    L2('alt', ko() ? '변화의 오브 (+빈 자리면 확장)' : 'Alteration (+ Augment if a slot is free)', w => { const c = run('alt', w); if (w.mods.length < 2) try { c.push(...run('aug', w)); } catch (e) {} return c; });
    L2('alt1', ko() ? '변화의 오브만' : 'Alteration only', w => run('alt', w));
    L2('chaos', ko() ? '카오스 오브' : 'Chaos Orb', w => run('chaos', w));
    L2('st', ko() ? '변환·확장, 변경 반복 → 제왕 → 엑잘티드, 마지막은 제작대 (막히면 소멸)' : 'Transmute, Augment, Alteration spam → Regal → Exalt, bench the last one (annul when blocked)', w => EV.stagedTry(w, S.targets, +$('autoTier').value || 99));
    L2('st0', ko() ? '정제 → 변환·확장 → 제왕 → 엑잘티드' : 'Scour → Transmute, Augment → Regal → Exalt', w => EV.stagedTry(w, S.targets, +$('autoTier').value || 99, { repair: 0 }));
    L2('alch', ko() ? '정제 + 연금술' : 'Scour + Alchemy', w => [...run('scour', w), ...run('alch', w)]);
    if (S.lastEss && S.lastEss.startsWith('p1:')) { const e = C.DB.poe1.ess.find(x => x[0] === S.lastEss.slice(3)); if (e) L2('ess', (ko() ? '선택한 정수: ' : 'Selected essence: ') + e[0], w => { C.applyPoe1Essence(w, e); return [[e[0], 1]]; }); }
    if (S.fossils.length) { const fs = C.DB.poe1.fos.filter(f => S.fossils.includes(f.n)); const cons = fossilConsume(); L2('fos', (ko() ? '선택한 화석: ' : 'Selected fossils: ') + fossilLabel(), w => { C.applyFossils(w, fs); return cons; }); }
    L2('vchaos', ko() ? '베일드 카오스 오브' : 'Veiled Chaos Orb', w => run('vchaos', w));
    for (const [tg, k] of C.HARVEST_TAGS) L2('hv_' + tg, ko() ? '푸르미 제작소: ' + k + ' 재련' : 'Horticrafting: reforge with ' + (I.HV_EN[tg] || tg), w => { C.harvestReforge(w, tg); return C.harvestCost('tag', tg); });
    L2('hv_more', ko() ? '푸르미 제작소: 같은 유형 우선 재련' : 'Horticrafting: reforge, same types more likely', w => { C.harvestSame(w, true); return C.harvestCost('more'); });
  } else {
    L2('p2c', ko() ? '카오스 오브' : 'Chaos Orb', w => run('p2_chaos', w));
    L2('p2cg', ko() ? '상급 카오스 오브' : 'Greater Chaos Orb', w => run('p2_chaosg', w));
    L2('p2cp', ko() ? '완벽한 카오스 오브' : 'Perfect Chaos Orb', w => run('p2_chaosp', w));
    L2('p2ta', ko() ? '새 베이스 → 변환 + 확장' : 'Fresh base → Transmute + Augment', w => [...fresh(w), ...run('p2_trans', w), ...run('p2_aug', w)]);
    L2('p2al', ko() ? '새 베이스 → 연금술' : 'Fresh base → Alchemy', w => [...fresh(w), ...run('p2_alch', w)]);
    L2('p2st', ko() ? '새 베이스 → 변환·확장 → 제왕 → 엑잘티드 (징조, 막히면 소멸)' : 'Fresh base → Transmute, Augment → Regal → Exalt (omens, annul when blocked)', w => EV.stagedTry(w, S.targets, +$('autoTier').value || 99));
    L2('p2st0', ko() ? '새 베이스 → 변환·확장 → 제왕 → 엑잘티드 (징조)' : 'Fresh base → Transmute, Augment → Regal → Exalt (omens)', w => EV.stagedTry(w, S.targets, +$('autoTier').value || 99, { repair: 0 }));
    L2('p2ex', ko() ? '현재 상태 + 엑잘티드 1회' : 'Current item + one Exalted Orb', w => run('p2_exalt', w));
    L2('p2exp', ko() ? '현재 상태 + 완벽한 엑잘티드 1회' : 'Current item + one Perfect Exalted Orb', w => run('p2_exaltp', w));
    const ea = S.lastEss && C.A[S.lastEss];
    if (ea && ea.game === 'poe2') {
      if (ea.cat === '정수' && !['Perfect', 'C'].includes(ea.essTier)) L2('p2ess', (ko() ? '새 베이스 → 변환 → ' : 'Fresh base → Transmute → ') + nm(ea), w => [...fresh(w), ...run('p2_trans', w), ...run(ea.id, w)]);
      else L2('p2pess', (ko() ? '현재 상태 + ' : 'Current item + ') + nm(ea), w => run(ea.id, w));
    }
  }
  return L;
}
const fromStart = id => /^(p2ex|p2exp|p2pess|p2c|p2cg|p2cp)$/.test(id); // these must restart from A each attempt in auto-craft
function fillAuto() { const cur = $('autoAct').value; $('autoAct').innerHTML = attempts().map(a => `<option value="${a[0]}">${esc(a[1])}</option>`).join(''); if ([...$('autoAct').options].some(o => o.value === cur)) $('autoAct').value = cur; fillEvMethods(); }
function meets(it, tmax, mode) {
  if (!S.targets.length) return false; const d = C.DB[it.game];
  const ok = x => it.mods.some(m => { if (!m.id) return false; const mod = d.mods[m.id]; if (mod.type + '|' + mod.gen !== x.key) return false; const tt = C.tierOf(it, mod) || Advisor.equivTier(it, mod, m); return !tt || tt.t <= (x.tmax != null ? x.tmax : tmax); });
  return mode === 'all' ? S.targets.every(ok) : S.targets.some(ok);
}
$('autoRun').onclick = () => {
  if (!S.targets.length) { $('autoMsg').textContent = t('autoNeed'); $('autoMsg').className = 'msg err'; return; }
  const a = attempts().find(x => x[0] === $('autoAct').value); const max = Math.min(200000, +$('autoMax').value || 1000); const tmax = +$('autoTier').value; const mode = $('autoMode').value;
  const start = C.clone(S.item); start.base = S.item.base; let w = C.clone(start); w.base = start.base; let n = 0, hit = false, fails = 0; const spent = {};
  const t0 = performance.now(); const restart = fromStart(a[0]) || a[0] === 'p2ta' || a[0] === 'p2al' || a[0] === 'p2ess';
  try {
    for (n = 1; n <= max; n++) {
      if (fromStart(a[0])) { w = C.clone(start); w.base = start.base; }
      try { for (const [k, q] of a[2](w)) spent[k] = (spent[k] || 0) + q; }
      catch (e) { if (e instanceof C.CraftErr && restart) { fails++; continue; } throw e; }
      if (meets(w, tmax, mode)) { hit = true; break; }
      if (performance.now() - t0 > 8000) break;
    }
  } catch (e) { if (e instanceof C.CraftErr) { $('autoMsg').textContent = t('autoStop', { m: tr(e.message) }); $('autoMsg').className = 'msg err'; return; } throw e; }
  const runs = Math.min(n, max);
  S.hist.push(C.clone(S.item)); S.item = w; for (const k in spent) S.used[k] = (S.used[k] || 0) + spent[k];
  const msg = (hit ? t('autoHit', { n: runs.toLocaleString() }) : t('autoMiss', { n: runs.toLocaleString(), t: performance.now() - t0 > 8000 ? t('timeLimit') : '' })) + (fails ? t('skipped', { n: fails }) : '') + ' · ' + P.fmt(S.game, EV.costOf(S.game, spent));
  $('autoMsg').textContent = msg; $('autoMsg').className = 'msg ' + (hit ? 'ok' : 'err'); addLog(t('autoLog', { a: a[1], m: msg })); render();
};

// ---------- expected value ----------
function fillEvMethods() { const cur = $('evMethod').value; $('evMethod').innerHTML = `<option value="policy">${esc(t('evPolicy'))}</option>` + attempts().map(a => `<option value="${a[0]}">${esc(a[1])}</option>`).join(''); if ([...$('evMethod').options].some(o => o.value === cur)) $('evMethod').value = cur; }
$('evCmp').onclick = async () => {
  if (!S.targets.length) { $('evOut').innerHTML = `<p class="note" style="color:var(--bad)">${esc(t('needTargets'))}</p>`; return; }
  const g = S.game, it = S.item, tmax = +$('autoTier').value; const runs = Math.max(5, Math.min(200, +$('evRuns').value || 40));
  const bar = $('evProg').firstElementChild; $('evProg').hidden = false; bar.style.width = '0'; $('evCmp').disabled = true; const seed = C.getSeed();
  const methods = [...attempts().map(a => [a[0], a[1], a[2]]), ['policy', t('evPolicy')]]; const res = []; // repeat methods first: the cheapest one finishes advisor runs that run out of steps
  try {
    for (let i = 0; i < methods.length; i++) {
      const [id, label, fn] = methods[i]; $('evOut').innerHTML = `<p class="note">${esc(t('cmpBusy', { x: label, i: i + 1, n: methods.length }))}</p>`;
      let r; try {
        if (id === 'policy') {
          const best = res.filter(x => x.r.ok && x.r.p > 0).sort((a, b) => a.r.total - b.r.total)[0];
          const fallback = best ? { p: best.r.p, consume: Object.entries(best.r.perTry || {}), label: best.label } : null;
          r = await EV.policy(it, S.targets, { slotB: S.slot, tmax, runs, priceCap: $('evCap').checked, lookahead: $('evLA').checked, fallback, onProgress: p => bar.style.width = ((i + p) / methods.length * 100).toFixed(0) + '%' });
        } else r = EV.repeat(it, S.targets, fn, { tmax, trials: 3000 });
      } catch (e) { r = { ok: 0 }; }
      res.push({ id, label, r }); bar.style.width = ((i + 1) / methods.length * 100).toFixed(0) + '%'; await new Promise(z => setTimeout(z, 0));
    }
  } finally { $('evProg').hidden = true; $('evCmp').disabled = false; C.setSeed(seed ^ 0x7654321); }
  const ok = res.filter(x => x.r.ok).sort((a, b) => a.r.total - b.r.total); const bad = res.filter(x => !x.r.ok && !x.r.unusable); const unus = res.filter(x => x.r.unusable);
  if (!ok.length) { $('evOut').innerHTML = `<p class="note" style="color:var(--bad)">${esc(t('evFail', { n: 60 }))}</p>`; return; }
  const mx = Math.max(...ok.map(x => x.r.p90)) || 1;
  $('evOut').innerHTML = `<p class="note">${esc(t('cmpBest', { x: ok[0].label, v: P.fmt(g, ok[0].r.total) }))}</p>
    <div class="scroll"><table><tr><th>${esc(t('evMethod'))}</th><th class="n">${esc(t('evTotal'))}</th></tr>${ok.map((x, i) => `<tr><td>${esc(x.label)}${x.id === 'policy' ? ' · ' + esc(t('evSucc', { p: pct(x.r.okRate) })) + (x.r.viaLoop ? ' · ' + esc(t('evLoop', { n: x.r.viaLoop })) : '') + (x.r.stopped ? ' · ' + esc(t('evStop', { n: x.r.stopped })) : '') : ''}
      <div style="position:relative;height:14px;margin-top:4px;background:#1c160f;border-radius:3px"><i style="position:absolute;left:${(x.r.median / mx * 100).toFixed(1)}%;width:${(Math.max(0.5, (x.r.p90 - x.r.median) / mx * 100)).toFixed(1)}%;top:5px;height:4px;background:#5a4830"></i><i style="position:absolute;left:0;width:${(x.r.total / mx * 100).toFixed(1)}%;top:0;height:14px;background:${i === 0 ? 'var(--good)' : 'var(--gold)'};opacity:.85;border-radius:3px"></i></div>
      <div class="note" style="margin:2px 0 0">${esc(t('evMed', { a: P.fmt(g, x.r.median), b: P.fmt(g, x.r.p90) }))}</div></td><td class="n">${esc(P.fmt(g, x.r.total))}</td></tr>`).join('')}</table></div>
    ${bad.length ? `<p class="note">${esc(t('cmpNever'))} ${esc(bad.map(x => x.label).join(' · '))}</p>` : ''}${unus.length ? `<p class="note">${esc(t('cmpUnusable'))} ${esc(unus.map(x => x.label).join(' · '))}</p>` : ''}
    <h3 class="cinzel" style="color:var(--gold);font-size:15px;margin:14px 0 4px">${esc(t('chartCdf'))}</h3><div class="fig" style="min-height:240px"><svg id="cmpSvg"></svg></div><div class="chips" id="cmpLeg"></div>
    <p class="note">${esc(t('cmpNote'))}</p>${tierBlock(ok[0].r)}`;
  drawCompare(ok.slice(0, 5));
};
const PAL = ['#7fd17f', '#e9d39b', '#68c7ff', '#ff8a65', '#c59bff'];
function drawCompare(list) {
  const svg = $('cmpSvg'); const g = S.game; const series = list.map(x => cdfPoints(x.r));
  $('cmpLeg').innerHTML = list.map((x, i) => `<span class="chip" style="border-color:${PAL[i]}"><span style="display:inline-block;width:10px;height:10px;border-radius:2px;background:${PAL[i]};margin-right:6px"></span>${esc(x.label)}</span>`).join('');
  const draw = () => {
    const W = svg.clientWidth || 360, H = svg.clientHeight || 240; const L = 44, B = 28, T = 10, Rr = 10;
    const maxX = Math.max(...list.map(x => x.r.p90)) * 1.3 || 1; const X = v => L + (W - L - Rr) * Math.min(v, maxX) / maxX, Y = v => T + (H - T - B) * (1 - v);
    let out = [0, 0.25, 0.5, 0.75, 1].map(v => `<line x1="${L}" x2="${W - Rr}" y1="${Y(v)}" y2="${Y(v)}" stroke="#3a3024"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end" font-size="11" fill="#9c8f7b">${Math.round(v * 100)}%</text>`).join('');
    out += (W > 360 ? [0, 0.25, 0.5, 0.75, 1] : [0, 0.5, 1]).map(f => `<text x="${X(f * maxX)}" y="${H - 8}" text-anchor="middle" font-size="11" fill="#9c8f7b">${esc(P.fmtTop(g, f * maxX))}</text>`).join('');
    series.forEach((pts, i) => { const pp = pts.filter(p => p[0] <= maxX); if (!pp.length) return; out += `<path d="${pp.map((p, j) => (j ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join(' ')}" fill="none" stroke="${PAL[i]}" stroke-width="2.2"/>`; });
    svg.innerHTML = out;
  };
  draw(); if (window.ResizeObserver) new ResizeObserver(draw).observe(svg);
}
// how good each goal turned out on finished items: share at T1, T2 or better, ... (useful with "any tier" goals)
function tierBlock(r) {
  if (!r || !r.tiers) return '';
  const rows = S.targets.map((x, k) => {
    const h = r.tiers[k] || {}; const n = Object.values(h).reduce((a, b) => a + b, 0); if (!n) return '';
    const ts = Object.keys(h).map(Number).filter(v => v > 0).sort((a, b) => a - b); const worst = ts.length ? ts[ts.length - 1] : 0;
    let cum = 0; const parts = [];
    for (let v = 1; v <= Math.min(worst, 6); v++) { cum += h[v] || 0; parts.push(`${v === 1 ? 'T1' : t('tWithin', { n: v })} ${pct(cum / n)}`); }
    if (worst > 6) parts.push(t('tierRest', { p: pct((n - cum - (h[0] || 0)) / n) }));
    if (h[0]) parts.push(t('tierNone', { p: pct(h[0] / n) }));
    return `<tr><td>${esc((x.base || x.label).split(' / ')[0])}</td><td>${esc(parts.join(' · '))}</td></tr>`;
  }).join('');
  return rows ? `<h3 class="cinzel" style="color:var(--gold);font-size:15px;margin:14px 0 4px">${esc(t('tierDistH'))}</h3><div class="scroll"><table>${rows}</table></div><p class="note">${esc(t('tierDistNote'))}</p>` : '';
}
// cheapest repeat method: finishes advisor runs that run out of steps and is what look-ahead compares against
function bestFallback(it, tmax) {
  let best = null;
  for (const [, label, fn] of attempts()) { let r; try { r = EV.repeat(it, S.targets, fn, { tmax, trials: 2000, budgetMs: 1000 }); } catch (e) { continue; } if (r.ok && r.p > 0 && (!best || r.total < best.total)) best = { total: r.total, p: r.p, consume: Object.entries(r.perTry || {}), label, tiers: r.tiers }; }
  return best;
}
$('evGo').onclick = async () => {
  if (!S.targets.length) { $('evOut').innerHTML = `<p class="note" style="color:var(--bad)">${esc(t('needTargets'))}</p>`; return; }
  const g = S.game, it = S.item, tmax = +$('autoTier').value, method = $('evMethod').value; const runs = Math.max(5, Math.min(500, +$('evRuns').value || 40));
  const bar = $('evProg').firstElementChild; $('evProg').hidden = false; bar.style.width = '0'; $('evGo').disabled = true;
  const seed = C.getSeed(); let r;
  try {
    if (method === 'policy') r = await EV.policy(it, S.targets, { slotB: S.slot, tmax, runs, priceCap: $('evCap').checked, lookahead: $('evLA').checked, fallback: $('evLA').checked ? bestFallback(it, tmax) : null, onProgress: p => { bar.style.width = (p * 100).toFixed(0) + '%'; $('evOut').innerHTML = `<p class="note">${esc(t('evBusy', { p: (p * 100).toFixed(0) }))}</p>`; } });
    else { const a = attempts().find(x => x[0] === method); await new Promise(res => setTimeout(res, 20)); r = EV.repeat(it, S.targets, a[2], { tmax, trials: Math.max(1000, runs * 50) }); }
  } catch (e) { r = { ok: 0, err: e.message }; }
  finally { $('evProg').hidden = true; $('evGo').disabled = false; C.setSeed(seed ^ 0x1234567); }
  if (!r.ok) { $('evOut').innerHTML = `<p class="note" style="color:var(--bad)">${esc(r.err || (r.unusable ? t('cmpUnusable') : t('evFail', { n: r.maxSteps || 60 })))}</p>`; return; }
  const max = r.rows.reduce((m, x) => Math.max(m, x.sub), 0) || 1;
  $('evOut').innerHTML = `<div class="evtot"><span class="note">${esc(t('evTotal'))}</span><b>${esc(P.fmt(g, r.total))}</b></div>
    <p class="note">${esc(t('evMed', { a: P.fmt(g, r.median), b: P.fmt(g, r.p90) }))}${r.mode === 'policy' ? ' · ' + esc(t('evSucc', { p: pct(r.okRate) })) : ''}</p>
    <div class="scroll"><table><tr><th>${esc(t('evCol'))}</th><th class="n">${esc(t('evAvg'))}</th><th class="n">${esc(t('evUnit'))}</th><th class="n">${esc(t('evSub'))}</th></tr>
    ${r.rows.map(x => `<tr><td>${ic(x.k)}${esc(x.k)}${x.est ? ' <span class="est">*</span>' : ''}<div class="bar"><i style="width:${(x.sub / max * 100).toFixed(1)}%"></i></div></td><td class="n">${x.avg < 10 ? x.avg.toFixed(2) : Math.round(x.avg).toLocaleString()}</td><td class="n">${esc(P.fmt(g, x.unit))}</td><td class="n">${esc(P.fmt(g, x.sub))}</td></tr>`).join('')}</table></div>
    ${(r.methods || []).length ? `<h3 class="cinzel" style="color:var(--gold);font-size:15px;margin:14px 0 4px">${esc(t('evMethods'))}</h3><div class="scroll"><table><tr><th>${esc(t('evMethodCol'))}</th><th class="n">${esc(t('evMethodN'))}</th><th class="n">${esc(t('evSub'))}</th></tr>${r.methods.map(m => `<tr><td>${esc(t('m_' + m.k) || m.k)}</td><td class="n">${m.n < 10 ? m.n.toFixed(1) : Math.round(m.n).toLocaleString()}</td><td class="n">${esc(P.fmt(g, m.cost))}</td></tr>`).join('')}</table></div>` : ''}
    <p class="note">${esc(r.mode === 'policy' ? t('evPolicyNote', { n: r.maxSteps }) : t('evSpamNote', { p: pct(r.p), n: r.trials.toLocaleString() }))}</p>
    <h3 class="cinzel" style="color:var(--gold);font-size:15px;margin:14px 0 4px">${esc(t('chartCdf'))}</h3><div class="fig" style="min-height:220px"><svg id="cdfSvg"></svg></div>
    ${r.mode === 'policy' ? `<h3 class="cinzel" style="color:var(--gold);font-size:15px;margin:14px 0 4px">${esc(t('chartHist'))}</h3><div id="histBox"></div>` : ''}${tierBlock(r)}`;
  drawEvCharts(r);
};

// ---------- charts ----------
function cdfPoints(r) {
  if (r.mode === 'repeat') { const pts = []; const maxX = r.p90 * 1.6; for (let i = 0; i <= 60; i++) { const x = maxX * i / 60; const n = x / r.costPer; pts.push([x, 1 - Math.pow(1 - r.p, n)]); } return pts; }
  const s = r.totals.slice().sort((a, b) => a - b); return s.map((x, i) => [x, (i + 1) / s.length * r.okRate]);
}
function drawEvCharts(r) {
  const svg = $('cdfSvg'); if (!svg) return; const g = S.game; const pts = cdfPoints(r);
  const draw = () => {
    const W = svg.clientWidth || 360, H = svg.clientHeight || 220; const L = 44, B = 28, T = 10, Rr = 10;
    const maxX = Math.max(...pts.map(p => p[0])) || 1; const X = v => L + (W - L - Rr) * v / maxX, Y = v => T + (H - T - B) * (1 - v);
    const yt = [0, 0.25, 0.5, 0.75, 1]; const xt = [0, 0.25, 0.5, 0.75, 1].map(f => f * maxX);
    const path = pts.map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join(' ');
    const step = r.mode === 'policy' ? pts.map((p, i) => (i ? `L${X(p[0]).toFixed(1)} ${Y(pts[i - 1][1]).toFixed(1)} ` : `M${X(0)} ${Y(0)} L${X(p[0]).toFixed(1)} ${Y(0)} `) + `L${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join(' ') : path;
    const med = r.median, p90 = r.p90;
    svg.innerHTML = yt.map(v => `<line x1="${L}" x2="${W - Rr}" y1="${Y(v)}" y2="${Y(v)}" stroke="#3a3024" stroke-width="1"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end" font-size="11" fill="#9c8f7b">${Math.round(v * 100)}%</text>`).join('') +
      (W > 360 ? xt : xt.filter((_, i) => i % 2 === 0)).map(v => `<text x="${X(v)}" y="${H - 8}" text-anchor="middle" font-size="11" fill="#9c8f7b">${esc(P.fmtTop(g, v))}</text>`).join('') +
      [[med, '50%'], [p90, '90%']].map(([v, l]) => `<line x1="${X(v)}" x2="${X(v)}" y1="${T}" y2="${H - B}" stroke="#c8aa6e" stroke-dasharray="3 3" stroke-opacity=".7"/><text x="${X(v) + 4}" y="${T + 12}" font-size="11" fill="#e9d39b">${l}</text>`).join('') +
      `<path d="${step}" fill="none" stroke="#e9d39b" stroke-width="2.2"/>`;
  };
  draw(); if (window.ResizeObserver) { const ro = new ResizeObserver(draw); ro.observe(svg); }
  const hb = $('histBox'); if (!hb || !r.totals) return;
  const s = r.totals; const mx = Math.max(...s) || 1; const nb = 10; const bins = Array(nb).fill(0); s.forEach(v => bins[Math.min(nb - 1, Math.floor(v / mx * nb))]++); const top = Math.max(...bins) || 1;
  hb.innerHTML = bins.map((c, i) => `<div style="display:flex;gap:8px;align-items:center;font-size:12.5px"><span style="width:120px;flex:none;color:var(--dim);text-align:right;white-space:nowrap">≤ ${esc(P.fmtTop(g, mx * (i + 1) / nb))}</span><div class="bar" style="flex:1;height:12px;margin:3px 0"><i style="width:${(c / top * 100).toFixed(1)}%"></i></div><span style="width:28px;text-align:right">${c}</span></div>`).join('');
}

// ---------- price import (poe.ninja / official currency exchange) ----------
const GGG_IDS = { chaos: 'Chaos Orb', divine: 'Divine Orb', exalted: 'Exalted Orb', alch: 'Orb of Alchemy', alt: 'Orb of Alteration', aug: 'Orb of Augmentation', transmute: 'Orb of Transmutation', regal: 'Regal Orb', annul: 'Orb of Annulment', scour: 'Orb of Scouring', blessed: 'Blessed Orb', chance: 'Orb of Chance', vaal: 'Vaal Orb', fusing: 'Orb of Fusing', jew: "Jeweller's Orb", chrome: 'Chromatic Orb', mirror: 'Mirror of Kalandra', 'fracturing-orb': 'Fracturing Orb', 'veiled-chaos-orb': 'Veiled Chaos Orb', sacred: 'Sacred Orb', regret: 'Orb of Regret', gcp: "Gemcutter's Prism", 'greater-chaos-orb': 'Greater Chaos Orb', 'perfect-chaos-orb': 'Perfect Chaos Orb', 'greater-exalted-orb': 'Greater Exalted Orb', 'perfect-exalted-orb': 'Perfect Exalted Orb', 'greater-regal-orb': 'Greater Regal Orb', 'perfect-regal-orb': 'Perfect Regal Orb', artificers: "Artificer's Orb" };
function importPrices(txt) {
  const g = S.game; const base = P.UNIT[g]; let o; try { o = JSON.parse(txt); } catch (e) { return t('impBad'); }
  if (o && Array.isArray(o.lines)) { const n = Market.importJSON(g, o); if (!n) return t('impBad'); renderMarket(); renderPrices(); renderCnt(); return t('impOk', { n }) + ' — ' + t('mktOk', { n, d: Market.today() }); }
  const got = {};
  if (o && Array.isArray(o.lines) && o.core) {           // poe.ninja exchange overview (PoE1 & PoE2)
    const name = id => (o.core.items && o.core.items[id] && o.core.items[id].name) || id;
    for (const l of o.lines) if (typeof l.primaryValue === 'number') got[name(l.id)] = l.primaryValue;
    const primaryName = name(o.core.primary); if (got[primaryName] == null) got[primaryName] = 1;
  } else if (o && Array.isArray(o.lines) && o.lines[0] && 'chaosEquivalent' in o.lines[0]) { // poe.ninja PoE1 stash currency overview (chaos)
    for (const l of o.lines) got[l.currencyTypeName] = l.chaosEquivalent; got['Chaos Orb'] = 1;
  } else if (o && Array.isArray(o.markets)) {             // official currency-exchange hourly feed (ratios per market pair)
    const baseId = Object.keys(GGG_IDS).find(k => GGG_IDS[k] === base);
    for (const m of o.markets) {
      if (!m.market_pair || !m.market_pair.includes(baseId)) continue; const other = m.market_pair.find(x => x !== baseId);
      const lo = m.lowest_ratio || {}, hi = m.highest_ratio || {}; const rb = ((lo[baseId] || 0) + (hi[baseId] || 0)) / 2, ro = ((lo[other] || 0) + (hi[other] || 0)) / 2;
      if (rb > 0 && ro > 0 && GGG_IDS[other]) got[GGG_IDS[other]] = rb / ro;
    }
    got[base] = 1;
  } else return t('impBad');
  const unit = got[base]; if (!unit) return t('impNoBase', { u: base });
  let n = 0; for (const k in got) { if (k === base) continue; P.setPrice(g, k, +(got[k] / unit).toPrecision(5)); priceKeysExtra.add(k); n++; }
  renderPrices(); renderCnt(); return t('impOk', { n });
}

// ---------- prices ----------
let priceKeysExtra = new Set();
function renderPrices() {
  const g = S.game; const u = P.UNIT[g];
  $('pricesNote').textContent = t('pricesNote', { u, d: +P.price(g, 'Divine Orb').toPrecision(4), m: Math.round(P.mirror(g) / P.divine(g)).toLocaleString(), src: P.src(g) });
  $('impHelp').innerHTML = t(g === 'poe1' ? 'impHelp1' : 'impHelp2');
  const ks = new Set([...P.keys(g), ...Object.keys(S.used), ...priceKeysExtra]);

  if (g === 'poe1') { C.DB.poe1.ess.forEach(e => ks.add(e[0])); C.DB.poe1.fos.forEach(f => ks.add(f.n)); }
  else Object.values(C.A).filter(a => a.game === 'poe2').forEach(a => ks.add(a.en)); if (g === 'poe2') C.OMENS2.forEach(o => ks.add('Omen of ' + o[2]));
  const q = $('priceQ').value.trim().toLowerCase();
  $('priceT').innerHTML = [...ks].filter(k => !q || k.toLowerCase().includes(q)).sort().map(k => `<tr><td>${ic(k)}${esc(k)}${P.isEst(g, k) ? ' <span class="est">*</span>' : ''}${P.layer(g, k) !== 'default' ? `<span class="lay ${P.layer(g, k)}">${esc(t(P.layer(g, k) === 'market' ? 'layMarket' : 'layManual'))}</span>` : ''}</td><td class="n"><input type="number" step="any" min="0" data-pk="${esc(k)}" value="${+(+P.price(g, k)).toPrecision(5)}"></td></tr>`).join('');
}
$('priceT').onchange = e => { const i = e.target.closest('[data-pk]'); if (!i) return; P.setPrice(S.game, i.dataset.pk, i.value === '' ? null : +i.value); renderCnt(); $('pricesNote').textContent = t('pricesNote', { u: P.UNIT[S.game], d: +P.price(S.game, 'Divine Orb').toPrecision(4), m: Math.round(P.mirror(S.game) / P.divine(S.game)).toLocaleString(), src: P.src(S.game) }); };
$('priceQ').oninput = renderPrices;
$('impGo').onclick = () => { $('impMsg').textContent = importPrices($('impTxt').value.trim()); };
$('priceReset').onclick = () => { P.reset(S.game); renderPrices(); renderCnt(); };

// ---------- market tracker ----------
const MK_KEYS = {
  poe1: ['Mirror of Kalandra', 'Divine Orb', 'Exalted Orb', 'Orb of Annulment', 'Fracturing Orb', 'Orb of Alteration', 'Orb of Scouring', 'Vaal Orb', 'Regal Orb', 'Orb of Fusing', 'Chromatic Orb', 'Awakener\'s Orb', 'Eldritch Chaos Orb'],
  poe2: ['Mirror of Kalandra', 'Divine Orb', 'Chaos Orb', 'Orb of Annulment', 'Fracturing Orb', 'Greater Exalted Orb', 'Perfect Exalted Orb', 'Greater Chaos Orb', 'Omen of Dextral Exaltation', 'Omen of Sinistral Exaltation', 'Omen of Dextral Annulment', "Serle's Triumph", "Kolr's Hunt"],
};
let MK_SEL = null, MK_REMOTE_OK = null;
function spark(pts, w = 96, h = 26) {
  if (pts.length < 2) return '';
  const vs = pts.map(p => p[1]), lo = Math.min(...vs), hi = Math.max(...vs), r = hi - lo || hi || 1;
  const d = pts.map((p, i) => `${(i / (pts.length - 1) * (w - 4) + 2).toFixed(1)},${(h - 3 - (p[1] - lo) / r * (h - 6)).toFixed(1)}`).join(' ');
  const up = vs[vs.length - 1] >= vs[0];
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline points="${d}" fill="none" stroke="${up ? '#7fc37a' : '#e07a6a'}" stroke-width="1.5" stroke-linejoin="round"/></svg>`;
}
const pctS = v => v == null ? '<span class="est">—</span>' : `<span class="${v >= 0 ? 'up' : 'dn'}">${v >= 0 ? '+' : ''}${v.toFixed(1)}%</span>`;
function renderMarket() {
  const g = S.game; const ds = Market.days(g); const sel = Market.selected(g); const u = P.UNIT[g];
  const info = sel ? Market.info(g, sel) : null;
  const viaRemote = MK_REMOTE_OK !== false;
  $('mktStatus').textContent = (Market.isDesktop() || viaRemote && ds.length) ? t('mktDesk', { n: ds.length, l: Market.league(g) || '—', d: ds[ds.length - 1] || '—', x: Market.isDesktop() && !viaRemote ? t('mktDirect') : '' }) : t('mktWeb', { n: ds.length });
  $('mktUpd').hidden = !Market.canFetch(); $('icoBtn').textContent = t(P.official() ? 'icoOn' : 'icoOff');
  $('mktDay').innerHTML = ds.length ? ds.slice().reverse().map((d, i) => { const x = Market.info(g, d); return `<option value="${d}" ${d === sel ? 'selected' : ''}>${d}${i === 0 ? ' · ' + esc(t('mktLatest')) : ''}${x && x.bf ? ' · ' + esc(t('mktBf')) : ''}</option>`; }).join('') : `<option>${esc(t('mktNone'))}</option>`;
  const snap = Market.snapshot(g) || {}; const q = $('mktQ').value.trim().toLowerCase();
  const val = k => Market.value(g, k);
  let keys = q ? [...new Set(Object.keys(snap).map(Market.pretty))].filter(k => k.toLowerCase().includes(q)).sort((a, b) => (val(b) || 0) - (val(a) || 0)).slice(0, 25) : MK_KEYS[g].filter(k => val(k) != null);
  const [c1, c2, c3, c4, c5] = t('mktCols').split('|');
  $('mktT').innerHTML = keys.length ? `<tr><th style="text-align:left">${c1}</th><th>${c2} (${esc(u.replace(/ Orb$/, ''))})</th><th>${c3}</th><th>${c4}</th><th>${c5}</th></tr>` + keys.map(k => `<tr data-mk="${esc(k)}" class="${k === MK_SEL ? 'on' : ''}"><td>${ic(k)}${esc(k)}</td><td class="n">${fmtN(val(k))}</td><td class="n">${pctS(Market.change(g, k, 1))}</td><td class="n">${pctS(Market.change(g, k, 7))}</td><td>${spark(Market.series(g, k, 30))}</td></tr>`).join('') : '';
  drawMkChart();
}
function fmtN(v) { return v >= 100 ? Math.round(v).toLocaleString() : v >= 1 ? v.toFixed(2) : v.toPrecision(3); }
function drawMkChart() {
  const g = S.game; const k = MK_SEL; const el = $('mktChart'); if (!k) { el.innerHTML = ''; return; }
  const pts = Market.series(g, k, 180); if (pts.length < 2) { el.innerHTML = `<p class="note">${esc(k)}: ${esc(t('mktNone'))}</p>`; return; }
  const W = 360, H = 150, L = 46, B = 22; const vs = pts.map(p => p[1]); const lo = Math.min(...vs), hi = Math.max(...vs), r = hi - lo || hi || 1;
  const X = i => L + i / (pts.length - 1) * (W - L - 6), Y = v => 8 + (1 - (v - lo) / r) * (H - B - 8);
  const line = pts.map((p, i) => `${X(i).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(' ');
  const ticks = [lo, (lo + hi) / 2, hi].map(v => `<text x="${L - 4}" y="${Y(v) + 4}" text-anchor="end" font-size="10" fill="#9a8f7a">${fmtN(v)}</text><line x1="${L}" x2="${W - 6}" y1="${Y(v)}" y2="${Y(v)}" stroke="#3a3326" stroke-width=".5"/>`).join('');
  const dots = pts.map((p, i) => { const bf = (Market.info(g, p[0]) || {}).bf; return `<circle cx="${X(i).toFixed(1)}" cy="${Y(p[1]).toFixed(1)}" r="2.2" fill="${bf ? 'none' : '#c9a25a'}" stroke="#c9a25a"><title>${p[0]}: ${fmtN(p[1])}${bf ? ' (sparkline)' : ''}</title></circle>`; }).join('');
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(k)}">${ticks}<polyline points="${line}" fill="none" stroke="#c9a25a" stroke-width="1.6"/>${dots}<text x="${L}" y="${H - 6}" font-size="10" fill="#9a8f7a">${pts[0][0]}</text><text x="${W - 6}" y="${H - 6}" font-size="10" fill="#9a8f7a" text-anchor="end">${pts[pts.length - 1][0]}</text></svg><p class="note">${esc(k)} · ${esc(P.UNIT[g])}</p>`;
}
$('mktT').onclick = e => { const r = e.target.closest('[data-mk]'); if (!r) return; MK_SEL = MK_SEL === r.dataset.mk ? null : r.dataset.mk; renderMarket(); };
$('mktQ').oninput = renderMarket;
$('icoBtn').onclick = () => { P.setOfficial(!P.official()); location.reload(); };
$('mktDay').onchange = () => { Market.select(S.game, $('mktDay').value); renderMarket(); renderPrices(); renderCnt(); };
$('mktUpd').onclick = async () => { $('mktStatus').textContent = t('mktBusy'); const r = await Market.update(S.game, true); afterUpdate(r); };
$('mktExp').onclick = () => { const b = new Blob([Market.exportAll()], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `poecraft-market-${Market.today()}.json`; document.body.appendChild(a); a.click(); a.remove(); };
$('mktImpF').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { Market.importAll(await f.text()); renderMarket(); renderPrices(); renderCnt(); $('mktStatus').textContent = t('mktImpOk'); } catch (er) { $('mktStatus').textContent = t('mktImpBad'); } e.target.value = ''; };
function afterUpdate(r) {
  if (r) MK_REMOTE_OK = !!(r.remote || (r.cached && Market.days(S.game).length)); if (r && r.why === 'remote unavailable') MK_REMOTE_OK = false;
  renderMarket(); renderPrices(); renderCnt();
  if (!r || r.why === 'web' || (r.why === 'remote unavailable' && !Market.isDesktop())) return;
  $('mktStatus').textContent = (r.ok ? (r.cached ? t('mktCached') : r.remote ? t('mktSync', { n: Market.days(S.game).length, d: Market.days(S.game).slice(-1)[0] || '—' }) : t('mktOk', { n: r.n, d: Market.today() })) : t('mktFail', { e: r.why || '?' })) + ' ' + $('mktStatus').textContent;
}
async function autoUpdate(g) { if (!Market.canFetch()) return; const r = await Market.update(g); if (S.game === g) afterUpdate(r); }
// keep tracking while the app stays open: re-check every hour (fetches only when the UTC day has changed)
setInterval(() => { if (Market.canFetch()) for (const g of ['poe1', 'poe2']) Market.update(g).then(r => { if (S.game === g && r && !r.cached) afterUpdate(r); }); }, 3600e3);


// ---------- start item A (paste / edit) and target B ----------
function editItem(fn, label) {
  const before = C.clone(S.item); before.base = S.item.base; const w = C.clone(S.item); w.base = S.item.base;
  try { fn(w); } catch (e) { if (e instanceof C.CraftErr) { setMsg(tr(e.message), 'err'); return false; } throw e; }
  S.hist.push(before); if (S.hist.length > 80) S.hist.shift(); S.item = w; setMsg(label, 'ok'); addLog(t('editLog', { x: label })); render(); return true;
}
function addModEdit(id) {
  const d = C.DB[S.game]; const mod = d.mods[id]; if (!mod || !S.item) return;
  editItem(w => {
    // a mod of the same group replaces the old one (an item can't hold two of a group)
    w.mods = w.mods.filter(m => !(m.id && d.mods[m.id].groups.some(g => mod.groups.includes(g))));
    const n = w.mods.filter(m => m.side === mod.gen).length;
    if (w.rarity === 'normal') w.rarity = 'magic';
    if (w.rarity === 'magic' && (n >= 1 || w.mods.length >= 2)) w.rarity = 'rare';
    if (n >= C.maxAff(w, mod.gen)) throw new C.CraftErr(t('editFull'));
    const m = { id, side: mod.gen, r: mod.ranges.map(() => 1) }; if (mod.dom === 'c') m.crafted = true; if (mod.dom === 'D') m.desec = true; w.mods.push(m);
  }, t('editLogAdd', { x: mod.text.split('\n')[0] }));
}
$('editBtn').onclick = () => { S.edit = !S.edit; if (S.edit) setMsg(t('editOn'), 'ok'); render(); };
$('editRar').onchange = () => { const r = $('editRar').value; editItem(w => { w.rarity = r; if (r === 'normal') w.mods = []; if (r === 'magic') { const keep = []; for (const s of ['p', 's']) { const x = w.mods.find(m => m.side === s); if (x) keep.push(x); } w.mods = keep; } }, t('editLogRar', { x: t(r + 'R') })); };
$('editClr').onclick = () => editItem(w => { w.mods = []; w.rarity = 'normal'; }, t('editLogClr'));

function pasteDlg(title, help, go) {
  dlg(title, `<p class="note">${esc(help)}</p><textarea id="pasteTxt" style="min-height:220px;font-family:monospace;font-size:12px" placeholder="Item Class: ...&#10;Rarity: Rare&#10;..."></textarea>
    ${go.extra || ''}<div class="toolbar"><button class="btn pri" id="pasteGo">${esc(t('pasteGo'))}</button></div><div id="pasteMsg" class="note"></div>`);
  $('pasteGo').onclick = () => { const txt = $('pasteTxt').value; if (!txt.trim()) return; const res = ItemText.build(txt, S.game); if (res.err) { $('pasteMsg').innerHTML = `<span style="color:var(--bad)">${esc(t('pasteNoBase'))}</span>`; return; } go.fn(res); };
}
function pasteReport(res) {
  const w = res.warn.map(x => t('pasteW_' + x));
  return t('pasteOk', { n: res.rows.length }) + (res.unmatched.length ? ' ' + t('pasteUm', { n: res.unmatched.length, x: res.unmatched.slice(0, 4).join(' · ') }) : '') + (w.length ? ' ' + w.join(' ') : '');
}
$('impA').onclick = () => pasteDlg(t('impA'), t('impAHelp'), { fn: res => {
  if (res.game !== S.game) setGame(res.game);
  const b = res.item.base; $('cls').value = b.cls; fillBases(); $('base').value = b.name; fillCj(res.item.cj); $('ilvl').value = res.item.ilvl; S.inflSel = [...(res.item.infl || [])]; renderInfl(); renderCats();
  S.item = res.item; S.hist = []; S.lockPreview = null; $('recOut').innerHTML = ''; $('routeOut').innerHTML = ''; $('evOut').innerHTML = '';
  const msg = pasteReport(res); setMsg(t('impALog') + ' — ' + msg, res.unmatched.length || res.warn.length ? '' : 'ok'); addLog(t('impALog') + ': ' + b.name + ' — ' + msg); render(); $('dlg').close();
} });
$('impB').onclick = () => pasteDlg(t('impB'), t('impBHelp'), { extra: `<label for="pasteTier">${esc(t('slackLbl'))}</label><select id="pasteTier">${slackOpts()}</select>`, fn: res => {
  if (res.game !== S.game) { $('pasteMsg').innerHTML = `<span style="color:var(--bad)">${esc(t('pasteOtherGame'))}</span>`; return; }
  S.slack = $('pasteTier').value; const tg = ItemText.targetsFrom(res).map(x => slackTarget(Object.assign({}, x, { t0: x.tmax, base: x.label.replace(/ \(T\d+\+\)$/, '') }))); syncSlack();
  if (!tg.length) { $('pasteMsg').textContent = t('pasteNoTargets'); return; }
  S.targets = tg; S.goalIlvl = res.item.ilvl; renderTargets(); renderPool();
  const benchN = res.rows.filter(r => r.bench).length; const other = S.item && res.item.base.name !== S.item.base.name;
  const msg = t('impBLog', { n: tg.length }) + (benchN ? ' ' + t('impBBench', { n: benchN }) : '') + (other ? ' ' + t('impBOther', { a: S.item.base.name, b: res.item.base.name }) : '') + (res.unmatched.length ? ' ' + t('pasteUm', { n: res.unmatched.length, x: res.unmatched.slice(0, 4).join(' · ') }) : '');
  setMsg(msg, 'ok'); addLog(msg); $('routeOut').innerHTML = `<p class="note">${esc(msg)}</p>`; $('dlg').close();
} });

// ---------- route from A to B ----------
const squash = tr => { const out = []; for (const x of tr) { const l = out[out.length - 1]; if (l && l[0] === x) l[1]++; else out.push([x, 1]); } return out; };
$('routeBtn').onclick = async () => {
  if (!S.targets.length) { $('routeOut').innerHTML = `<p class="note" style="color:var(--bad)">${esc(t('needTargets'))}</p>`; return; }
  const it = S.item, g = S.game, tmax = +$('autoTier').value; const d = C.DB[g];
  if (it.corrupted) { $('routeOut').innerHTML = `<p class="note" style="color:var(--bad)">${esc(t('routeCorrupt'))}</p>`; return; }
  const met = Advisor.metSet(it, S.targets, tmax);
  const bar = $('routeProg').firstElementChild; $('routeProg').hidden = false; bar.style.width = '0'; $('routeBtn').disabled = true; const seed = C.getSeed();
  $('routeOut').innerHTML = `<p class="note">${esc(t('routeBusy'))}</p>`;
  let r, fb;
  try {
    await new Promise(z => setTimeout(z, 20));
    fb = bestFallback(it, tmax);
    // a goal pasted from a higher item level: compare with a new base of that level (higher tiers become possible)
    if (S.goalIlvl && S.goalIlvl > it.ilvl) { const nb = C.newItem(g, it.base.name, S.goalIlvl, it.infl, it.cj); var fbNew = bestFallback(nb, tmax); }
    r = await EV.policy(it, S.targets, { slotB: S.slot, tmax, runs: Math.max(10, Math.min(60, +$('evRuns').value || 30)), maxSteps: 60, lookahead: true, priceCap: false, fallback: fb, ownItem: true, trace: true, keepRuns: true, traceLabel: c => candLabel(c), onProgress: p => bar.style.width = (p * 100).toFixed(0) + '%' });
  } catch (e) { r = { ok: 0, err: e.message }; }
  finally { $('routeProg').hidden = true; $('routeBtn').disabled = false; C.setSeed(seed ^ 0x2468ace); }
  const done = met.size === S.targets.length;
  const metList = S.targets.filter(x => met.has(x.key)).map(x => x.label), needList = S.targets.filter(x => !met.has(x.key)).map(x => x.label);
  const junk = it.mods.filter(m => m.id && !m.frac && !S.targets.some(x => { const mod = d.mods[m.id]; return x.key === mod.type + '|' + mod.gen; }));
  // item level: the lowest tier that still counts needs a minimum item level; below it the target cannot roll on this item at all
  const tags = C.itemTags(it); const lowIlvl = [];
  for (const x of S.targets) { if (met.has(x.key)) continue; const [type, gen] = x.key.split('|'); const fam = d.modList.filter(m => m.type === type && m.gen === gen && m.dom === 'i' && C.baseWeight(m, tags) > 0).sort((p, q) => q.req - p.req); const lim = x.tmax != null ? x.tmax : tmax; const need = fam.length ? fam[Math.min(lim, fam.length) - 1].req : 0; if (need > it.ilvl) lowIlvl.push([x.label, need]); }
  let h = `<div class="rec"><h4>${esc(t('routeState'))}</h4><div class="note">${esc(t('routeMet', { n: met.size, t: S.targets.length }))}${metList.length ? ': ' + esc(metList.join(' · ')) : ''}</div>${needList.length ? `<div class="note">${esc(t('routeNeed'))}: ${esc(needList.join(' · '))}</div>` : ''}${lowIlvl.length ? `<div class="note" style="color:var(--bad)">${esc(t('routeIlvl', { l: it.ilvl, n: Math.max(...lowIlvl.map(x => x[1])), x: lowIlvl.map(x => x[0]).join(' · ') }))}</div>` : ''}${junk.length ? `<div class="note">${esc(t('routeJunk', { n: junk.length }))}: ${esc(junk.map(m => C.modText(it, m).split('\n')[0]).join(' · '))}</div>` : ''}</div>`;
  if (done) { $('routeOut').innerHTML = h + `<p class="note" style="color:var(--good)">${esc(t('allDone'))}</p>`; return; }
  if (!r || !r.ok) { $('routeOut').innerHTML = h + `<p class="note" style="color:var(--bad)">${esc(r && r.err ? r.err : t('routeFail'))}</p>`; return; }
  const runs = r.runsOut || []; const cost = o => EV.costOf(g, o.spent);
  const direct = runs.filter(o => o.ok && !o.viaLoop).sort((x, y) => cost(x) - cost(y));
  const stopped0 = runs.filter(o => o.stopped && o.steps === 0).length;
  // first step the AI takes most often
  const first = {}; for (const o of runs) { const f = o.steps > 0 && o.trace && o.trace[0]; if (f) first[f] = (first[f] || 0) + 1; }
  const firstTop = Object.entries(first).sort((x, y) => y[1] - x[1])[0];
  const repeatNow = fb && (stopped0 > runs.length / 2 || !firstTop);
  h += `<div class="rec best"><h4>${esc(t('routeFirst'))}</h4><div>${esc(repeatNow ? t('routeRepeatNow', { x: fb.label, n: Math.ceil(1 / fb.p).toLocaleString() }) : t('routeFirstX', { x: firstTop[0], p: pct(firstTop[1] / runs.length) }))}</div>
    ${!repeatNow && fb && r.viaLoop > runs.length / 2 ? `<div class="note">${esc(t('routeMostlyRepeat', { n: r.viaLoop, t: runs.length, x: fb.label }))}</div>` : ''}
    <div class="toolbar"><button class="btn sm" id="routeRec">${esc(t('routeRecBtn'))}</button></div></div>`;
  // the route itself: the median-cost run that finished without the fallback, steps squashed
  if (direct.length) {
    const ex = direct[Math.floor(direct.length / 2)];
    h += `<div class="rec"><h4>${esc(t('routeEx', { n: direct.length, t: runs.length }))}</h4><ol class="route">${squash(ex.trace).map(([x, n]) => `<li>${esc(x)}${n > 1 ? ` <b>×${n}</b>` : ''}</li>`).join('')}</ol><div class="note">${esc(t('routeExCost', { v: P.fmt(g, cost(ex)) }))}</div></div>`;
  } else if (fb) h += `<div class="rec"><h4>${esc(t('routeEx', { n: 0, t: runs.length }))}</h4><div class="note">${esc(t('routeOnlyRepeat', { x: fb.label }))}</div></div>`;
  if (typeof fbNew !== 'undefined' && fbNew && (!fb || fbNew.total < fb.total * 0.9)) h += `<div class="rec"><h4>${esc(t('routeNewBaseH', { n: S.goalIlvl }))}</h4><div class="note">${esc(t('routeNewBase', { n: S.goalIlvl, x: fbNew.label, v: P.fmt(g, fbNew.total), a: fb ? P.fmt(g, fb.total) : '—' }))}</div></div>`;
  // what it costs
  const rows = (r.rows || []).slice(0, 8);
  h += `<div class="evtot"><span class="note">${esc(t('routeTotal'))}</span><b>${esc(P.fmt(g, r.total))}</b></div><p class="note">${esc(t('evMed', { a: P.fmt(g, r.median), b: P.fmt(g, r.p90) }))}${fb ? ' · ' + esc(t('routeVsRepeat', { x: fb.label, v: P.fmt(g, fb.total) })) : ''}${r.viaLoop ? ' · ' + esc(t('evLoop', { n: r.viaLoop })) : ''}</p>
    <div class="scroll"><table><tr><th>${esc(t('evCol'))}</th><th class="n">${esc(t('evAvg'))}</th><th class="n">${esc(t('evSub'))}</th></tr>${rows.map(x => `<tr><td>${ic(x.k)}${esc(x.k)}</td><td class="n">${x.avg < 10 ? x.avg.toFixed(2) : Math.round(x.avg).toLocaleString()}</td><td class="n">${esc(P.fmt(g, x.sub))}</td></tr>`).join('')}</table></div>
    <p class="note">${esc(t('routeNote'))}</p>`;
  $('routeOut').innerHTML = h;
  $('routeRec').onclick = () => { $('recBtn').scrollIntoView({ behavior: 'smooth', block: 'center' }); $('recBtn').click(); };
};


// ---------- hero: AI crafting simulation console ----------
const SIM = { runs: [], N: 0, busy: false, res: null, fb: null };
function updateHero() {
  const it = S.item; if (!it) return;
  $('stBaseV').textContent = `${it.base.name} (ilvl ${it.ilvl})`; $('stBase').classList.add('done');
  const n = S.targets.length; $('stGoal').classList.toggle('done', n > 0);
  $('stGoalV').innerHTML = n ? esc(t('stGoalN', { n })) : `<a href="#/mods">${esc(t('stGoalPick'))}</a>`;
  $('stSim').classList.toggle('done', !!SIM.res && !SIM.busy);
  $('stSimV').textContent = SIM.busy ? t('simBusy', { a: SIM.runs.length, b: SIM.N }) : SIM.res ? P.fmt(S.game, SIM.res.total) : t('stSimIdle');
}
function drawSim(anim) {
  const cv = $('simCanvas'), box = cv.parentElement, dpr = window.devicePixelRatio || 1;
  const W = box.clientWidth, H = box.clientHeight; cv.width = W * dpr; cv.height = H * dpr; const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
  const runs = SIM.runs; $('simEmpty').hidden = runs.length > 0 || SIM.busy; if (!runs.length) return;
  const div = P.divine(S.game), N = Math.max(SIM.N, runs.length);
  const pad = { l: 14, r: 18, t: 14, b: 30 }, pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
  const tot = runs.map(r => r.sim / div).sort((p, q) => p - q);
  const xMax = Math.max(0.05, tot[Math.min(tot.length - 1, Math.floor(tot.length * 0.95))] * 1.08, SIM.res ? SIM.res.total / div * 1.1 : 0);
  const X = v => pad.l + Math.min(1, v / xMax) * pw; const rowH = ph / N, bh = Math.max(3, Math.min(9, rowH * 0.62));
  // grid
  x.font = '11px "IBM Plex Sans KR", system-ui'; x.fillStyle = '#6b7285'; x.strokeStyle = 'rgba(142,149,167,.12)'; x.lineWidth = 1; x.textAlign = 'center';
  const step = niceStep(xMax / 4);
  for (let v = 0; v <= xMax + 1e-9; v += step) { const px = X(v); x.beginPath(); x.moveTo(px, pad.t); x.lineTo(px, pad.t + ph); x.stroke(); x.textAlign = v === 0 ? 'left' : 'center'; x.fillText(v === 0 ? '0' : fmtDiv(v), px, H - 10); }
  // one bar per simulated craft: teal = currency the AI used, brass = the repeat method it handed over to
  const now = performance.now();
  runs.forEach((r, i) => {
    const y = pad.t + i * rowH + (rowH - bh) / 2; const k = anim && r.t0 ? Math.min(1, (now - r.t0) / 450) : 1, e = 1 - Math.pow(1 - k, 3);
    const ai = r.ai / div, all = r.sim / div; const xa = X(ai * e), xb = X(all * e);
    x.fillStyle = 'rgba(94,224,204,.9)'; if (ai > 0) { x.shadowColor = 'rgba(94,224,204,.55)'; x.shadowBlur = 8; roundBar(x, pad.l, y, Math.max(2, xa - pad.l), bh); x.fill(); x.shadowBlur = 0; }
    if (all > ai) { x.fillStyle = 'rgba(205,174,106,.72)'; roundBar(x, xa + (ai > 0 ? 2 : 0), y, Math.max(2, xb - xa - (ai > 0 ? 2 : 0)), bh); x.fill(); }
    if (all > xMax) { x.fillStyle = '#ebe5d7'; x.textAlign = 'right'; x.fillText('›', W - pad.r + 12, y + bh); }
  });
  // expected cost marker
  if (SIM.res && SIM.res.ok) { const px = X(SIM.res.total / div); x.strokeStyle = 'rgba(168,243,232,.9)'; x.setLineDash([4, 4]); x.beginPath(); x.moveTo(px, pad.t - 4); x.lineTo(px, pad.t + ph); x.stroke(); x.setLineDash([]); }
  if (anim && runs.some(r => r.t0 && now - r.t0 < 450)) requestAnimationFrame(() => drawSim(true));
}
function roundBar(x, px, py, w, h) { const r = Math.min(h / 2, 3, w / 2); x.beginPath(); x.moveTo(px, py); x.lineTo(px + w - r, py); x.quadraticCurveTo(px + w, py, px + w, py + r); x.lineTo(px + w, py + h - r); x.quadraticCurveTo(px + w, py + h, px + w - r, py + h); x.lineTo(px, py + h); x.closePath(); }
function niceStep(v) { const p = Math.pow(10, Math.floor(Math.log10(v))), m = v / p; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p; }
function fmtDiv(v) { return (v >= 100 ? Math.round(v).toLocaleString() : v >= 10 ? v.toFixed(0) : v >= 1 ? v.toFixed(1) : v.toFixed(2)) + ' div'; }
function heroResult() {
  const g = S.game, runs = SIM.runs, r = SIM.res; if (!r || !runs.length) return;
  const direct = runs.filter(o => o.ok && !o.viaLoop).length;
  const ss = runs.map(o => o.sim).sort((p, q) => p - q), q = f => ss[Math.min(ss.length - 1, Math.floor(ss.length * f))];
  $('simK1').textContent = P.fmt(g, r.total); $('simK1s').textContent = t('simK1s', { a: P.fmt(g, q(0.5)), b: P.fmt(g, q(0.9)) });
  $('simK2').textContent = pct(direct / runs.length); $('simK2s').textContent = t('simK2s', { n: r.viaLoop || 0 });
  const first = {}; for (const o of runs) { const f = o.steps > 0 && o.trace && o.trace[0]; if (f) first[f] = (first[f] || 0) + 1; }
  const top = Object.entries(first).sort((p, q) => q[1] - p[1])[0];
  if (top) { $('simK3').textContent = top[0]; $('simK3s').textContent = t('simK3s', { p: pct(top[1] / runs.length) }); }
  else if (SIM.fb) { $('simK3').textContent = SIM.fb.label; $('simK3s').textContent = t('simK3loop'); }
  $('simNote').textContent = SIM.fb && r.viaLoop > runs.length / 2 ? t('simNoteLoop', { n: r.viaLoop, t: runs.length, x: SIM.fb.label }) : t('simNoteOk');
}
async function runHeroSim() {
  if (SIM.busy) return;
  if (!S.targets.length) { $('simNote').textContent = t('simNeedGoal'); $('stGoal').scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
  const it = S.item, g = S.game, tmax = +$('autoTier').value;
  if (it.corrupted) { $('simNote').textContent = t('routeCorrupt'); return; }
  SIM.busy = true; SIM.runs = []; SIM.res = null; SIM.N = 24; $('simConsole').classList.add('running'); $('simRun').disabled = true; $('simNote').textContent = '';
  ['simK1', 'simK2', 'simK3'].forEach(k => { $(k).textContent = '—'; $(k + 's').textContent = ''; }); updateHero(); drawSim();
  const seed = C.getSeed();
  try {
    await new Promise(z => setTimeout(z, 30));
    SIM.fb = bestFallback(it, tmax);
    $('simMeta').textContent = t('simMetaRun', { n: SIM.N });
    SIM.res = await EV.policy(it, S.targets, { slotB: S.slot, tmax, runs: SIM.N, maxSteps: 60, lookahead: $('evLA').checked, priceCap: $('evCap').checked, fallback: SIM.fb, trace: true, keepRuns: true, traceLabel: c => candLabel(c),
      onRun: (rec, i, n) => {
        // a run handed to the repeat method: draw the actual number of tries from the success chance, so the bars show real spread
        const fbExp = SIM.fb ? SIM.fb.total : 0; rec.ai = rec.viaLoop ? Math.max(0, rec.total - fbExp) : rec.total;
        if (rec.viaLoop && SIM.fb) { const per = SIM.fb.total * SIM.fb.p, tries = Math.max(1, Math.ceil(Math.log(1 - Math.random()) / Math.log(1 - Math.min(0.999999, SIM.fb.p)))); rec.sim = rec.ai + tries * per; } else rec.sim = rec.total;
        rec.t0 = performance.now(); SIM.runs.push(rec); drawSim(true); updateHero(); $('simMeta').textContent = t('simMetaProg', { a: SIM.runs.length, b: n }); } });
    $('simMeta').textContent = t('simMetaDone', { n: SIM.runs.length, b: it.base.name });
  } catch (e) { $('simNote').textContent = e.message; }
  finally { SIM.busy = false; $('simConsole').classList.remove('running'); $('simRun').disabled = false; C.setSeed(seed ^ 0x51ed); }
  if (SIM.res && SIM.res.ok) heroResult(); else if (SIM.res) $('simNote').textContent = t('routeFail');
  drawSim(); updateHero();
}
// example goal: the most common prefix and suffix on this base, tier 3 or better
function demoTargets() {
  const it = S.item, d = C.DB[S.game]; const fam = {};
  for (const e of C.pool(it, { ignoreCap: true })) { const k = e.m.type + '|' + e.m.gen; (fam[k] = fam[k] || { k, gen: e.m.gen, w: 0, top: e.m, groups: e.m.groups }).w += e.w; if (e.m.req > fam[k].top.req) fam[k].top = e.m; }
  const pick = (gen, n) => Object.values(fam).filter(f => f.gen === gen && !/Socketed|Minion|Totem/.test(f.top.text)).sort((p, q) => q.w - p.w).slice(0, n);
  const ch = [...pick('p', 1), ...pick('s', 1)];
  S.targets = ch.map(f => ({ key: f.k, tmax: 3, label: f.top.text.split('\n')[0] + ' (T3+)' })); renderTargets(); renderPool();
}
$('simRun').onclick = runHeroSim;
$('simDemo').onclick = () => { demoTargets(); runHeroSim(); };
window.addEventListener('resize', () => { clearTimeout(SIM.rt); SIM.rt = setTimeout(drawSim, 120); });

// ---------- AI advisor ----------
let SAMPLE = null;
(async () => { try { if (window.claude && window.claude.use) SAMPLE = await window.claude.use('sample'); } catch (e) { SAMPLE = null; } $('aiAvail').textContent = SAMPLE ? t('aiOk') : t('aiNo'); $('aiGoal').hidden = !SAMPLE; })();
function itemSummary(it) {
  const d = C.DB[it.game];
  return [`${it.game === 'poe1' ? 'PoE1' : 'PoE2'} ${it.base.name} (${it.base.cls}), ilvl ${it.ilvl}, ${it.rarity}${it.corrupted ? ', corrupted' : ''}${(it.infl || []).length ? ', influence: ' + it.infl.join('+') : ''}`,
    ...it.imps.map(m => 'implicit: ' + C.modText(it, m)),
    ...it.mods.map(m => { if (!m.id) return `${m.side === 'p' ? 'prefix' : 'suffix'}: (hidden ${m.veiled ? 'veiled' : 'desecrated'} mod, needs reveal)`; const mod = d.mods[m.id]; const tt = C.tierOf(it, mod); return `${m.side === 'p' ? 'prefix' : 'suffix'}: ${C.modText(it, m).replace(/\n/g, ' / ')}${tt ? ' (T' + tt.t + ')' : ''}${m.frac ? ' [fractured]' : ''}${m.crafted ? ' [crafted]' : ''}`; })].join('\n');
}
const candLabel = c => ko() ? (c.labelKo || c.label) : (c.labelEn || c.label);
function ruleText(rec) {
  const top = rec.list[0]; if (!top) return t('noCand');
  if (rec.before === rec.total) return t('rule5');
  if (top.pAll === 0 && top.gain <= 0.001) return t('rule4', { x: candLabel(top.c) });
  let s = t('rule1', { x: candLabel(top.c), p: pct(top.pAll), g: (top.gain >= 0 ? '+' : '') + top.gain.toFixed(2) });
  if (top.pLose > 0.001) s += t('rule2', { p: pct(top.pLose) });
  s += '.'; if (top.pAll > 0 && top.pAll < 0.5) s += t('rule3', { n: Math.ceil(1 / top.pAll).toLocaleString() });
  return s;
}
let LAST_REC = null;
function applyCand(c) {
  if (c.kind === 'action') { c.omens.forEach(o => S.omens.add(o)); renderOmens(); const a = C.A[c.actId]; apply(nm(a), (w, ctx) => a.run(w, ctx), { consume: [[a.en, 1]] }); }
  else if (c.kind === 'ess') { const e = C.DB.poe1.ess.find(x => x[0] === c.ess); apply(e[0], w => C.applyPoe1Essence(w, e), { consume: c.consume }); }
  else if (c.kind === 'fos') { const fs = C.DB.poe1.fos.filter(f => c.fos.includes(f.n)); apply(candLabel(c), w => C.applyFossils(w, fs), { consume: c.consume }); }
  else if (c.kind === 'hv') apply(candLabel(c), w => C.harvestReforge(w, c.tag), { consume: c.consume });
  else if (c.kind === 'bench') apply(candLabel(c), w => C.benchCraft(w, c.mid), { consume: c.consume });
  else if (c.kind === 'restart') apply(candLabel(c), w => c.run(w), { consume: c.consume });
  $('recOut').innerHTML = `<p class="note">${esc(t('appliedNext'))}</p>`; $('aiText').hidden = true;
}
$('recBtn').onclick = async () => {
  if (!S.targets.length) { $('recOut').innerHTML = `<p class="note" style="color:var(--bad)">${esc(t('needTargets'))}</p>`; return; }
  const it = S.item; const tmax = +$('autoTier').value; $('recBtn').disabled = true; $('recProg').hidden = false; const bar = $('recProg').firstElementChild; bar.style.width = '0';
  $('recOut').innerHTML = `<p class="note">${esc(t('simming', { n: 300 }))}</p>`; $('aiText').hidden = true;
  let rec; try { rec = await Advisor.advise(it, S.targets, { tmax, trials: 300, onProgress: p => bar.style.width = (p * 100).toFixed(0) + '%' }); } finally { $('recBtn').disabled = false; $('recProg').hidden = true; }
  LAST_REC = rec;
  if (!rec.list.length) { $('recOut').innerHTML = `<p class="note">${esc(t('noCand'))}</p>`; return; }
  const g = S.game; const costOfC = c => EV.costOf(g, Object.fromEntries((c.consume || []).map(([k, q]) => [k, q])));
  const dots = r => { const n = Math.round(Math.min(5, Math.max(1, r.c.cost))); return '●'.repeat(n) + '○'.repeat(5 - n); };
  $('recOut').innerHTML = (rec.done ? `<p class="note" style="color:var(--good)">${esc(t('allDone'))}</p>` : '') + rec.list.slice(0, 3).map((r, i) => `<div class="rec ${i === 0 ? 'best' : ''}"><h4>${(r.c.consume || []).map(([k]) => ic(k)).join('')} ${esc(rec.done ? t('recOpt', { n: i + 1 }) : i === 0 ? t('recBest') : t('recAlt', { n: i }))}${esc(candLabel(r.c))}</h4>
    <div class="stats"><span class="g">${esc(t('pAll', { p: pct(r.pAll) }))}</span><span>${esc(t('gain', { g: (r.gain >= 0 ? '+' : '') + r.gain.toFixed(2) }))}</span><span class="${r.pLose > 0.005 ? 'b' : ''}">${esc(t('lose', { p: pct(r.pLose) }))}</span><span>${esc(t('cost', { c: P.fmt(g, costOfC(r.c)) }))}</span>${r.pAll > 0 && r.pAll < 0.5 ? `<span>${esc(t('repeat', { n: Math.ceil(1 / r.pAll).toLocaleString() }))}</span>` : ''}</div>
    <button class="btn sm" data-rc="${i}">${esc(t('useThis'))}</button></div>`).join('') +
    `<details style="margin-top:8px"><summary>${esc(t('others', { n: Math.max(0, rec.list.length - 3) }))}</summary><div class="scroll"><table><tr><th>${esc(t('cur'))}</th><th class="n">${esc(t('colAll'))}</th><th class="n">${esc(t('colGain'))}</th><th class="n">${esc(t('colLose'))}</th></tr>${rec.list.slice(3, 25).map(r => `<tr><td>${esc(candLabel(r.c))}</td><td class="n">${pct(r.pAll)}</td><td class="n">${r.gain.toFixed(2)}</td><td class="n">${pct(r.pLose)}</td></tr>`).join('')}</table></div></details>`;
  $('aiText').hidden = false; $('aiText').textContent = ruleText(rec);
  if (SAMPLE) explain(it, rec, tmax);
};
$('recOut').onclick = e => { const b = e.target.closest('[data-rc]'); if (!b || !LAST_REC) return; applyCand(LAST_REC.list[+b.dataset.rc].c); };
let aiAbort = null;
async function explain(it, rec, tmax) {
  const box = $('aiText'); const g = S.game;
  const cands = rec.list.slice(0, 6).map((r, i) => `${i + 1}. ${r.c.labelEn || r.c.label} — one use: all targets ${pct(r.pAll)}, avg target progress ${r.gain.toFixed(2)}, chance to lose an existing target ${pct(r.pLose)}, price ≈ ${P.fmt(g, EV.costOf(g, Object.fromEntries(r.c.consume || [])))}`).join('\n');
  const langLine = ko() ? 'Answer in Korean. Write game terms with the Korean name and the English name together.' : 'Answer in English.';
  const fmtLine = ko() ? '추천: / 이유: / 그 다음엔: / 주의:' : 'Pick: / Why: / Then: / Watch out:';
  const prompt = `You are a friendly coach helping a Path of Exile ${it.game === 'poe1' ? '1 (3.30)' : '2 (0.5)'} player who is new to crafting.
Below are simulator results: each candidate currency was test-rolled 300 times. Base your advice only on these numbers and prices; do not invent other prices.

[Current item]
${itemSummary(it)}

[Targets] (tier ${tmax >= 99 ? 'any' : 'T' + tmax + ' or better'})
${S.targets.map(x => '- ' + x.label).join('\n')}
Done so far: ${rec.before}/${rec.total}

[Candidates and simulation results] (#1 has the best score)
${cands}

${langLine} Keep it short (at most 10 lines, no markdown symbols), using exactly these four labels: ${fmtLine}
- Pick: one candidate (usually #1, but you may choose a safer or cheaper one for a beginner, with the reason)
- Why: 1–2 sentences explaining the odds in plain words
- Then: the next 2–3 steps depending on the result, using arrows
- Watch out: one common beginner mistake here`;
  if (aiAbort) aiAbort.abort(); aiAbort = new AbortController();
  box.textContent = ruleText(rec) + '\n\n' + t('aiWriting');
  try { const r = await SAMPLE(prompt, { modelTier: 'default', signal: aiAbort.signal, onText: ({ text }) => { box.textContent = text; } }); box.textContent = r.text; }
  catch (e) { if (e && e.name === 'AbortError') return; box.textContent = ruleText(rec) + (e && e.code === 'rate_limited' ? '\n\n' + t('aiRate') : e && e.code === 'not_granted' ? '' : '\n\n' + t('aiFail')); }
}
$('aiGoal').onclick = async () => {
  const wish = $('aiWish').value.trim(); if (!wish) { $('aiWish').focus(); return; } if (!SAMPLE) return;
  const it = S.item; const tmp = C.clone(it); tmp.base = it.base; tmp.mods = []; tmp.rarity = 'rare';
  const pt = C.poolTable(tmp, { ignoreCap: true });
  const fams = pt.fam.slice(0, 220).map(f => { const top = f.tiers.slice().sort((a, b) => b.m.req - a.m.req)[0].m; return { key: f.type + '|' + f.gen, label: top.text.split('\n')[0] }; });
  const btn = $('aiGoal'); btn.disabled = true; btn.textContent = t('aiGoalBusy');
  try {
    const prompt = `Path of Exile ${it.game === 'poe1' ? '1' : '2'} item crafting. Base: ${it.base.name} (${it.base.cls}).
Player request: "${wish}"
Mod families that can roll on this base (key | top-tier example, p = prefix, s = suffix):
${fams.map(f => f.key + ' | ' + f.label).join('\n')}

Pick 1–4 families that match the request. At most 3 prefixes and 3 suffixes. Use keys exactly as listed.
Output JSON only: {"keys":["..."],"tier":1|2|3|99,"comment":"one sentence on why (${ko() ? 'in Korean' : 'in English'})"}
tier: 1 if they want the best, 2 by default, 3 if they want it cheap.`;
    let out;
    if (SAMPLE.json) out = await SAMPLE.json(prompt, { modelTier: 'default' });
    else { const r = await SAMPLE(prompt, { modelTier: 'default' }); out = JSON.parse((r.text.match(/\{[\s\S]*\}/) || ['{}'])[0]); }
    const D2 = C.DB[it.game]; const grpOf = k => { const m = D2.modList.find(x => x.type + '|' + x.gen === k); return m ? m.groups : []; }; const used = new Set();
    const keys = (out && Array.isArray(out.keys) ? out.keys : []).filter(k => fams.some(f => f.key === k)).filter(k => { const gr = grpOf(k); if (gr.some(x => used.has(x))) return false; gr.forEach(x => used.add(x)); return true; }).slice(0, 6);
    if (!keys.length) { setMsg(t('aiNoMatch'), 'err'); return; }
    S.targets = keys.map(k => ({ key: k, label: fams.find(f => f.key === k).label }));
    if ([1, 2, 3, 99].includes(out.tier)) $('autoTier').value = String(out.tier);
    renderTargets(); renderPool(); setMsg(t('aiTargets', { c: typeof out.comment === 'string' ? out.comment : '' }), 'ok');
  } catch (e) { setMsg(e && e.code === 'rate_limited' ? t('aiRate') : t('aiGoalFail'), 'err'); }
  finally { btn.disabled = false; btn.textContent = t('aiGoal'); }
};

// ---------- notes ----------
const NOTES = {
  en: {
    poe1: `<h3 class="cinzel" style="color:var(--gold)">PoE 1 (3.30 Covens of Umbra data)</h3><ul class="notes">
<li><b>Mod selection</b>: the first spawn weight matching the item's tags (base + influence) from the game files. Item level ≥ required level, one mod per mod group, max 3 prefixes / 3 suffixes (jewels 2), magic 1/1.</li>
<li><b>Rare mod count</b>: 4 mods 8/12, 5 mods 3/12, 6 mods 1/12 (jewels 3–4). Alteration/Transmutation: prefix + suffix 50%, single side 25% each.</li>
<li><b>Fossils</b>: each matching mod tag multiplies the weight by fossil weight/100 (0 removes); fossil-only mods only with that fossil. Sanctified rolls values lucky.</li>
<li><b>Essences</b>: guaranteed mod per class from game data + random rest; on a rare it reforges.</li>
<li><b>Harvest</b>: reforge guaranteeing one mod with the tag, keep-prefix/keep-suffix reforges, same-tier resistance swaps.</li>
<li><b>Meta-crafts</b>: "cannot be changed" protects from Scouring/Annulment, "cannot roll attack/caster" removes those from later adds. 3.30 "N prefixes cannot be changed" is modelled as locking N random prefixes.</li>
<li><b>Eldritch</b>: Ember/Ichor give exactly their tier (Lesser 1 … Exceptional 4); the higher tier dominates; Eldritch Chaos/Exalt/Annul act on prefixes (Exarch) or suffixes (Eater); ties do nothing. Orb of Conflict raises one, lowers another (Lesser is removed), up to Perfect (6).</li>
<li><b>Recombinator</b>: base 50:50; pooled count 1–6 → final count odds (1: 41/59%, 2: 0/67/33%, 3: 0/40/50/10%, 4: 0/10/60/30%, 5: 43/57% for 2/3, 6: 30/70%); fill order 50:50; at most one exclusive mod; mods that can't roll on the base drop.</li>
<li><b>Vaal</b>: 25% no change / corrupted implicit / socket reroll (not simulated) / rare reforge.</li>
<li><b>Approximations</b>: Foulborn "higher level more likely" (weight × (1 + 3·(level/85)²)), 3.30 recombinator tweak for 1–3 pooled mods, no Dominance, sockets/links, uniques or 3.30 item tiers.</li></ul>`,
    poe2: `<h3 class="cinzel" style="color:var(--gold)">PoE 2 (0.5 Return of the Ancients data)</h3><ul class="notes">
<li><b>Weights</b>: not in the PoE2 game files. Fitted to Craft of Exile's published weight samples (a bow pool) as a level curve: required level ≤45 → 1000, ≤55 → 700, ≤64 → 450, ≤72 → 300, ≤79 → 200, 80+ → 100. Attributes/leech/requirements flat; local physical % and +skill levels ×0.25 at the top.</li>
<li><b>Greater/Perfect currency</b>: minimum modifier level — Transmute/Augment 44/70, Regal/Chaos/Exalt 35/50; a family the floor would remove entirely keeps its lower tiers.</li>
<li><b>Essences</b>: poe2db tables — exact mods and ranges per class for Lesser/normal/Greater, Perfect-only mods, corrupted essences. 0.5: essence mods use the single crafted slot.</li>
<li><b>13 Alloys</b>: remove a random mod and add a class-specific crafted mod (shares the crafted slot).</li>
<li><b>Desecration</b>: Jawbone (weapons/quivers), Collarbone (jewellery), Rib (armour), Cranium (jewels); Gnawed = ilvl ≤64, Ancient = min mod level 40; no desecrated prefixes on body/gloves/boots/helmets; a full item loses a random mod; one desecrated mod per item; the Abyssal mark is replaced by a higher tier (approx. min level 65). Reveal 1 of 3, Echoes rerolls once.</li>
<li><b>Vaal (0.5)</b>: 25% no change / reroll up to 3 mods / Vaal enchantment / +1 socket (weapons, armour; wand/staff: quality). Omen of Corruption removes "no change". Architect's Orb: 50% destroy / 50% second enchantment.</li>
<li><b>Omens</b>: sinistral/dextral, greater (2), homogenising, whittling (lowest level), light (desecrated only), catalysing (spends all catalyst quality, tag weight × (1 + quality/5), approx.), sanctification (×78–122% then locked), blessed.</li>
<li><b>Still approximate</b>: the weight curve itself, relative weights inside desecration reveals (equal), runeforging, Genesis Tree and fluxes are not modelled.</li></ul>`,
    ev: `<h3 class="cinzel" style="color:var(--gold)">Advisor and expected cost</h3><ul class="notes">
<li><b>Next currency</b>: every applicable candidate (base orbs, omens aimed at the missing side, essences/fossils/harvest/bench crafts that hit a target) is applied 300 times to copies of your item. Score = progress (targets met + credit for free slots on the side a missing target needs) + 2 × chance to finish − 1.6 × chance to lose a target − price penalty (0.3·log10(1 + price as % of a Divine)) − fracturing an unwanted mod.</li>
<li><b>Expected cost, recommended route</b>: replays the whole craft from A many times, taking the advisor's best useful pick at every step (decisions cached per state, alternatives rotated if a state repeats), up to 60 steps. Averages are over runs that reach B; the success rate is shown.</li>
<li><b>Expected cost, repeat method</b>: estimates the success chance p of one attempt from A, then expected attempts = 1/p; median and 90% use the geometric distribution.</li>
<li><b>Prices</b>: snapshot defaults, * = estimate. Edit any price; it is remembered in this browser.</li></ul>`,
    src: `<p class="note">Sources: RePoE (game data), poe2db/poedb (essences, alloys, omens, desecration rules), poe2wiki (Vaal outcomes), Craft of Exile (PoE2 weight samples and method), community recombinator measurements, poe.ninja and timesaver.gg (price snapshots). Currency icons are original drawings, not game art.</p>`,
  },
  ko: {
    poe1: `<h3 class="cinzel" style="color:var(--gold)">PoE 1 (3.30 Covens of Umbra 데이터)</h3><ul class="notes">
<li><b>모드 선택</b>: 아이템 태그(베이스+영향력)에 맞는 첫 spawn weight(게임 파일 값). ilvl ≥ 요구 레벨, 같은 모드 그룹 중복 불가, 접두/접미 최대 3개(주얼 2개), 마법 1/1.</li>
<li><b>희귀 모드 수</b>: 4개 8/12, 5개 3/12, 6개 1/12 (주얼 3~4개). 변화/변환: 접두+접미 50%, 단일 각 25%.</li>
<li><b>화석</b>: 모드 태그마다 화석 가중치/100을 곱함(0이면 제외), 화석 전용 모드는 해당 화석이 있을 때만.</li>
<li><b>정수</b>: 종류별 보장 모드 + 나머지 무작위. 희귀에 쓰면 재구성.</li>
<li><b>하베스트</b>: 지정 태그 1개 보장 재구성, 접두/접미 유지 재구성, 같은 티어 저항 변환.</li>
<li><b>메타 제작</b>: 변경 불가는 정제·소멸에서 보호, 공격/시전 불가는 이후 풀에서 제외. 3.30 'N개 접두사 변경 불가'는 무작위 N개 잠금으로 근사.</li>
<li><b>엘드리치</b>: 엠버/이코르는 등급 그대로(하급1~특출4), 높은 쪽이 우세, 동급이면 사용 불가. 충돌의 오브: 하나↑, 하나↓(하급이면 제거), 최대 완벽(6).</li>
<li><b>재조합기</b>: 베이스 50:50, 풀 개수별 최종 개수 확률(커뮤니티 실측), 배타 모드 최대 1개.</li>
<li><b>바알</b>: 25% 무변화 / 타락 고유 속성 / 소켓 변경(생략) / 희귀 재구성.</li>
<li><b>근사·생략</b>: 파울본 오브 고레벨 우대, 재조합 1~3개 풀 3.30 조정, 도미넌스·소켓·유니크·3.30 아이템 티어.</li></ul>`,
    poe2: `<h3 class="cinzel" style="color:var(--gold)">PoE 2 (0.5 Return of the Ancients 데이터)</h3><ul class="notes">
<li><b>가중치</b>: 게임 파일에 없음. Craft of Exile 공개 표본에서 맞춘 요구 레벨 곡선(≤45:1000, ≤55:700, ≤64:450, ≤72:300, ≤79:200, 80+:100).</li>
<li><b>상급/완벽 화폐</b>: 최소 모드 레벨 — 변환·확장 44/70, 제왕·카오스·엑잘 35/50.</li>
<li><b>정수</b>: poe2db 표 그대로(하급/일반/상급·완벽 전용·타락 정수). 정수 모드는 제작 모드 1개 한도.</li>
<li><b>합금 13종</b>: 무작위 1개 제거 후 전용 제작 모드.</li>
<li><b>신성모독</b>: 뼈별 대상, 갉아먹힌 ilvl ≤64, 고대 최소 레벨 40, 방어구 4부위 접두 없음, 1개 한도, 심연 표식 대체, 3개 중 택1.</li>
<li><b>바알 (0.5)</b>: 25% 무변화 / 최대 3개 재굴림 / 바알 인챈트 / 소켓 +1. 건축가의 오브: 50% 파괴 / 50% 두 번째 인챈트.</li>
<li><b>징조</b>: 좌/우, 상위, 균질화, 깎아내기, 빛, 촉매화, 신성화, 축복.</li>
<li><b>남은 근사</b>: 가중치 곡선, 신성모독 공개 풀 상대 가중치, 룬 단조·창세 나무·플럭스 미구현.</li></ul>`,
    ev: `<h3 class="cinzel" style="color:var(--gold)">추천과 기댓값</h3><ul class="notes">
<li><b>다음 화폐</b>: 쓸 수 있는 후보를 아이템 사본에 300번씩 적용. 점수 = 진전(달성 목표 + 필요한 쪽 빈 자리 가점) + 2×완성 확률 − 1.6×목표 손실 확률 − 가격 벌점(0.3·log10(1+디바인 대비 %)) − 원치 않는 모드 분열 벌점.</li>
<li><b>기댓값, 추천 경로</b>: A부터 매 단계 도우미의 최선 선택으로 제작 전체를 여러 번 재현(최대 60단계). B에 도달한 경우의 평균이며 성공률을 함께 표시.</li>
<li><b>기댓값, 반복 방식</b>: A에서 시도 1회의 성공 확률 p를 구해 기대 시도 = 1/p, 중앙값·90%는 기하분포.</li>
<li><b>시세</b>: 스냅샷 기본값, * = 추정. 직접 고치면 이 브라우저에 저장됩니다.</li></ul>`,
    src: `<p class="note">참고: RePoE(게임 데이터), poe2db/poedb(정수·합금·징조·신성모독), poe2wiki(바알 결과), Craft of Exile(PoE2 가중치 표본), 재조합기 커뮤니티 실측, poe.ninja·timesaver.gg(시세 스냅샷). 화폐 아이콘은 게임 그림이 아닌 직접 그린 아이콘입니다.</p>`,
  },
};
function renderNotes() { const N = NOTES[I.lang]; $('notes').innerHTML = (S.game === 'poe1' ? N.poe1 + N.poe2 : N.poe2 + N.poe1) + N.ev + N.src; }
// bridge for pages.js (1.8): the app's state and renderers, plus a tiny event hook
window.App = { S, C, P, I, t, tr, esc, ic, ko, nm, tipHTML, render, renderTargets, renderPool, setGame, applyStatic, dlg, setMsg, addLog, pasteReport, slackTarget, slackOpts, syncSlack, fillBases, fillCj, renderInfl, renderCats,
  hooks: [], on(f) { this.hooks.push(f); }, fire(k) { for (const f of this.hooks) try { f(k); } catch (e) { console.error(e); } } };
load().catch(e => { $('lp').textContent = 'Failed to load data: ' + e.message; });
}

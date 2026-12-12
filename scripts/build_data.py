import json, re, sys
D = '/home/claude/data'

def clean(t):
    if not t: return t
    t = re.sub(r'\[([^\]|]+)\|([^\]]+)\]', r'\2', t)
    t = re.sub(r'\[([^\]]+)\]', r'\1', t)
    return t

def wt(sw):
    return ','.join(f"{s['tag']}:{s['weight']}" for s in sw)

def modrow(k, v, dom):
    g = v['generation_type']
    gt = 'p' if g == 'prefix' else 's' if g == 'suffix' else 'x'
    return [k, gt, '|'.join(v['groups']), v['required_level'], clean(v['text']) or k,
            wt(v['spawn_weights']), ','.join(v['implicit_tags']), dom, v.get('type', '')] + ([v['name']] if v.get('name') else [])

def props(v):
    # base item properties shown in the in-game tooltip (defences, weapon stats, requirements)
    P = v.get('properties') or {}; R = v.get('requirements') or {}; o = {}
    for k, ab in (('armour', 'ar'), ('evasion', 'ev'), ('energy_shield', 'es'), ('ward', 'wd')):
        x = P.get(k)
        if x: o[ab] = [x['min'], x['max']] if isinstance(x, dict) else [x, x]
    if P.get('block'): o['bl'] = P['block']
    if P.get('movement_speed'): o['ms'] = P['movement_speed']
    if P.get('physical_damage_max'): o['pd'] = [P['physical_damage_min'], P['physical_damage_max']]
    if P.get('critical_strike_chance'): o['cr'] = P['critical_strike_chance']
    if P.get('attack_time'): o['at'] = P['attack_time']
    if P.get('range'): o['rg'] = P['range']
    if P.get('reload_time'): o['rl'] = P['reload_time']
    if P.get('spirit'): o['sp'] = P['spirit']
    if R: o['rq'] = [R.get('level', 0), R.get('strength', 0), R.get('dexterity', 0), R.get('intelligence', 0)]
    vi = (v.get('visual_identity') or {}).get('dds_file') or ''
    if vi.startswith('Art/2DItems/') and vi.endswith('.dds'): o['art'] = vi[12:-4]
    return o

# bases sold in several variants under one name (Two-Stone Ring: fire/cold, fire/lightning, cold/lightning). Keep each,
# named "Name (Fire/Cold)" so it can be picked; props.real keeps the in-game name for pasting and display.
VARIANTS = {'poe1': {'Two-Stone Ring', 'Two-Toned Boots', 'Shadowed Ring'},
            'poe2': {'Two-Stone Ring', 'Tournament Mail', 'Shrouded Mail', 'Runeforged Tournament Mail', 'Runeforged Shrouded Mail'}}
def variant_label(implicits):
    s = ''.join(implicits); els = [e for e in ('Fire', 'Cold', 'Lightning') if e in s]
    return '/'.join(els)
def add_base(bases, seen, v, game):
    if v['name'] in VARIANTS[game]:
        nm = f"{v['name']} ({variant_label(v['implicits'])})"
        if nm in seen: return
        seen.add(nm); p = props(v); p['real'] = v['name']
        bases.append([nm, v['item_class'], ','.join(v['tags']), v['drop_level'], v['implicits'], p]); return
    if v['name'] in seen: return
    seen.add(v['name'])
    bases.append([v['name'], v['item_class'], ','.join(v['tags']), v['drop_level'], v['implicits'], props(v)])

# ---------------- PoE1 ----------------
def poe1():
    M = json.load(open(f'{D}/repoe/data/mods.json'))
    B = json.load(open(f'{D}/repoe/data/base_items.json'))
    E = json.load(open(f'{D}/repoe/data/essences.json'))
    F = json.load(open(f'{D}/repoe/data/fossils.json'))
    BO = json.load(open(f'{D}/repoe/data/crafting_bench_options.json'))
    CJ = json.load(open(f'{D}/repoe/data/cluster_jewels.json'))   # from repoe-fork.github.io data/cluster_jewels.json
    CJK = json.load(open(f'{D}/repoe/data/cluster_jewels_ko.json'))   # data/Korean/cluster_jewels.json
    IC = json.load(open(f'{D}/repoe/data/item_classes.json'))
    classes = ['Amulet','Ring','Belt','Body Armour','Boots','Gloves','Helmet','Shield','Quiver','Bow','Claw','Dagger','Rune Dagger',
               'One Hand Axe','One Hand Mace','One Hand Sword','Thrusting One Hand Sword','Sceptre','Staff','Warstaff',
               'Two Hand Axe','Two Hand Mace','Two Hand Sword','Wand','Jewel','AbyssJewel','FishingRod','Trinket']
    bases = []
    seen = set()
    for k, v in B.items():
        if v['release_state'] != 'released' or v['item_class'] not in classes or v['domain'] not in ('item', 'abyss_jewel', 'misc', 'jewel', 'heist_trinket', 'affliction_jewel'):
            continue
        if v['domain'] == 'affliction_jewel' and k not in CJ: continue
        add_base(bases, seen, v, 'poe1')
        if k in CJ:   # cluster jewel: the enchant ("Added Small Passive Skills grant: X") adds a tag that decides the mod pool
            c = CJ[k]; p = bases[-1][5]
            ko = {s['tag']: s for s in CJK[k]['passive_skills']}
            p['cj'] = [[s['tag'], s['name'], '\n'.join(s['stat_text']), ko[s['tag']]['name'], '\n'.join(ko[s['tag']]['stat_text'])] for s in c['passive_skills']]
            p['sk'] = [c['min_skills'], c['max_skills']]
    mods = {}
    def add(k, dom):
        v = M[k]
        mods[k] = modrow(k, v, dom)
    for k, v in M.items():
        d, g = v['domain'], v['generation_type']
        if d == 'item' and g in ('prefix', 'suffix'):
            add(k, 's' if v['is_essence_only'] else 'i')
        elif d in ('abyss_jewel', 'jewel') and g in ('prefix', 'suffix'):
            add(k, 'J')
        elif d == 'affliction_jewel' and g in ('prefix', 'suffix'):
            add(k, 'K')   # cluster jewel mods (notables, "Added Small Passive Skills also grant")
        elif d == 'unveiled' and g in ('prefix', 'suffix'):
            add(k, 'u')
        elif d == 'heist_trinket' and g in ('prefix', 'suffix'):
            add(k, 'T')
        elif d == 'item' and g == 'searing_exarch_implicit':
            add(k, 'X')
        elif d == 'item' and g == 'eater_of_worlds_implicit':
            add(k, 'E')
        elif d == 'item' and g == 'corrupted':
            add(k, 'z')
        elif d == 'conquerors' and g in ('prefix', 'suffix'):
            add(k, 'B')   # 1.0 Bloodvial pool: a Bloodmark becomes one of these (fractured) at the Reforging Bench
        elif d == 'misc' and g in ('prefix', 'suffix') and any('jewel' in s['tag'] and s['weight'] for s in v['spawn_weights']):
            add(k, 'i')   # jewel mods (Ruby/Emerald/Sapphire, Time-Lost radius mods) live in the 'misc' domain
    for b in bases:
        for im in b[4]:
            if im in M and im not in mods: add(im, 'm')
    # essences
    ess = []
    for k, v in E.items():
        if not v.get('mods'): continue
        b = B.get(k)
        name = b['name'] if b else k
        for c, mid in v['mods'].items():
            if mid in M and mid not in mods: add(mid, 's')
        ess.append([name, v['level'], v['item_level_restriction'] or 0, v['mods'], v.get('is_corruption_only', False)])
    ess.sort(key=lambda e: (e[1], e[0]))
    # fossils
    fos = []
    for k, v in F.items():
        for mid in v['added_mods'] + v['forced_mods']:
            if mid in M and mid not in mods: add(mid, 'd')
        if not v['name'] or 'Fossil' not in v['name']: continue
        fos.append({'n': v['name'], 'p': {x['tag']: x['weight'] for x in v['positive_mod_weights']},
                    'q': {x['tag']: x['weight'] for x in v['negative_mod_weights']},
                    'a': v['added_mods'], 'f': v['forced_mods'], 'desc': list(v['descriptions'].values()),
                    'cq': v['changes_quality'], 'lucky': v['rolls_lucky'], 'mir': v['mirrors'],
                    'ce': v['corrupted_essence_chance']})
    # bench
    cur_names = {k: v['name'] for k, v in B.items() if v['item_class'] == 'StackableCurrency'}
    bench = []
    for o in BO:
        mid = o['actions'].get('add_explicit_mod')
        if not mid or mid not in M: continue
        if mid not in mods: add(mid, 'c')
        cost = ' + '.join(f"{n}× {cur_names.get(c, c.split('/')[-1])}" for c, n in o['cost'].items())
        bench.append([mid, o['item_classes'], cost, o['master']])
    infl = {c: IC[c].get('influence_tags', []) for c in classes if c in IC}
    return {'bases': bases, 'mods': list(mods.values()), 'ess': ess, 'fos': fos, 'bench': bench, 'infl': infl}

# ---------------- PoE2 ----------------
def poe2():
    M = json.load(open(f'{D}/repoe2/data/mods.json'))
    B = json.load(open(f'{D}/repoe2/data/base_items.json'))
    classes = ['Amulet','Ring','Belt','Body Armour','Boots','Gloves','Helmet','Shield','Buckler','Focus','Quiver','Bow','Crossbow',
               'Spear','Flail','Dagger','Claw','One Hand Mace','Two Hand Mace','One Hand Axe','Two Hand Axe','One Hand Sword',
               'Two Hand Sword','Warstaff','Staff','Wand','Sceptre','Jewel','Talisman']
    # 1.0 (Shadow, Duelist) brings daggers, swords and traps into the game; claws, flails and axes are still not obtainable
    classes = [c for c in classes if c not in ('Flail','Claw','One Hand Axe','Two Hand Axe')] + ['TrapTool']
    # 1.0 splits shields into three item classes; the simulator keeps one 'Shield' class (variant tags str_shield etc. still tell them apart)
    SHIELDS = {'CrestShield', 'TowerShield', 'Targe'}
    bases = []; seen = set()
    for k, v in B.items():
        if v['release_state'] != 'released': continue
        if v['item_class'] in SHIELDS: v = dict(v, item_class='Shield')
        if v['item_class'] not in classes: continue
        add_base(bases, seen, v, 'poe2')
    mods = {}
    def add(k, dom):
        mods[k] = modrow(k, M[k], dom)
    for k, v in M.items():
        d, g = v['domain'], v['generation_type']
        if d == 'item' and g in ('prefix', 'suffix'):
            add(k, 's' if ('Essence' in k or v['is_essence_only']) else 'i')
        elif d == 'desecrated' and g in ('prefix', 'suffix'):
            if any(s['tag'] == 'map' and s['weight'] for s in v['spawn_weights']): continue
            add(k, 'D')
        elif d == 'item' and g == 'corrupted':
            add(k, 'z')
        elif d == 'conquerors' and g in ('prefix', 'suffix'):
            add(k, 'B')   # 1.0 Bloodvial pool: a Bloodmark becomes one of these (fractured) at the Reforging Bench
        elif d == 'misc' and g in ('prefix', 'suffix') and any('jewel' in s['tag'] and s['weight'] for s in v['spawn_weights']):
            add(k, 'i')   # PoE2 jewel mods (Ruby/Emerald/Sapphire, Time-Lost radius mods) live in the 'misc' domain
    for b in bases:
        for im in b[4]:
            if im in M and im not in mods: add(im, 'm')
    return {'bases': bases, 'mods': list(mods.values())}

out = {'poe1': poe1(), 'poe2': poe2(),
       'ver': {'poe1': '3.30.0.6', 'poe2': '1.0.0.2.4'}}
for g in ('poe1', 'poe2'):
    print(g, {k: len(v) for k, v in out[g].items()})
s = json.dumps(out, separators=(',', ':'), ensure_ascii=False)
open('/home/claude/build/data.json', 'w').write(s)
print(len(s) / 1e6, 'MB')

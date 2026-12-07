// PoE1 cluster jewels: the enchant decides the pool; pasted listings without an enchant line get the best-fitting one.
// usage: node tools/checks/cluster.js
const { C } = require('../lib/match2.js'); require('../../site/itemtext.js'); const IT = global.ItemText;
const it = C.newItem('poe1', 'Large Cluster Jewel', 84, undefined, 'affliction_axe_and_sword_damage');
const notables = C.pool(it, { ignoreCap: true }).filter(e => /^1 Added Passive Skill is/.test(e.m.text)).map(e => e.m.text.slice(25));
console.log('enchant', it.cj, 'passives', it.nsk, '| notables:', notables.length, notables.slice(0, 5).join(', '));
console.log('cobalt jewel pool untouched:', C.pool(C.newItem('poe1', 'Cobalt Jewel', 84), { ignoreCap: true }).every(e => e.m.dom === 'J'));
const txt = `Item Class: Jewels\nRarity: Rare\nEmpyrean Star\nLarge Cluster Jewel\n--------\nItem Level: 71\n--------\nAdds 8 Passive Skills (enchant)\n` +
  `Added Small Passive Skills grant: 12% increased Damage with Two Handed Weapons (enchant)\n--------\nAdded Small Passive Skills also grant: 1% increased Attack Speed\n` +
  `1 Added Passive Skill is Graceful Execution\n1 Added Passive Skill is Martial Mastery`;
const r = IT.build(txt, 'poe1');
console.log('paste:', r.item.cj, r.item.nsk, 'mods', r.item.mods.length, 'unmatched', r.unmatched.length);

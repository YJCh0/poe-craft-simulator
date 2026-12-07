# Validation round 4, 2026-12-08

A fresh sample, different from the three earlier rounds:

- **Listings indexed in the last 24 hours** (newest first, random pick among the 100 newest that match), so none of them existed when rounds 1–3 were taken (4 Dec).
- **Rare items only, priced**, PoE1 Covens and PoE2 Forbidden Rites.
- **Equal split by item group**: weapons, armour, jewellery, jewels (18 per group per game, random category within the group, random item-level band).
- **Deduplicated** against all 440 earlier samples by game + base + mod lines (`prev_fp.json`); 141 taken, 138 kept (70 PoE1, 68 PoE2).

Each listing was read with the app's paste parser and rebuilt from a blank base (MODE=B of `tools/validation/run3.js`, 30 AI runs, look-ahead on, no price cap) with:

- `results_165.json`: simulator 1.6.4 code with the 1.6.5 data (PoE2 jewel mods added; only the 17 PoE2 jewels changed),
- `results_142.json`: simulator 1.4.2 (the version the paper's earlier numbers come from), same prices (poe.ninja, 7 Dec).

`summ4.py` → `summary4.json` (match rate, finish rates, cost medians, spending mix, 1.4.2 vs 1.6.x per listing).

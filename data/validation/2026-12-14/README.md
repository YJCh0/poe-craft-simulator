# Validation round 6, 2026-12-14 (PoE2 1.0)

- **PoE2 only**, Conquerors of Wraeclast (1.0 launch league, day 3). 52 rare, priced listings indexed in the last 24 hours (taken 14 Dec 19:59–20:14 KST), random among the 100 newest per search; 13 each of weapons, armour, accessories and jewels; random item-level band 1–64 / 65–79 / 80–100 (jewels any). Collected in Chrome with the trade2 API, ≥ 13 s between searches (the sampler's waits ran on a Web Worker timer, since Chrome throttles timers in background tabs), converted to item text in the page (`round6.json`).
- Simulator 1.7.1 (PoE2 data 1.0.0.2.4, PoE2 prices from poe.ninja for the league, 13 Dec). Mod lines matched: 225/225.
- Runs (`tools/validation/run3.js`, MODE=B, 20 advisor runs): `results_171_same_tier.json` (SLACK=0, up to 200,000 tries per repeat method), `results_171_any_tier.json` (SLACK=any, up to 60,000). Summary: `python3 summ6.py`.

| Goals | Median cost | Median price | Crafting cheaper than the price | Without the base charge |
|---|---|---|---|---|
| Same tier | 12.7 div | 0.051 div | 0/52 | 1.07 div, 1/52 |
| Any tier | 0.79 div | 0.051 div | 3/52 | 0.18 div, 17/52 |

- Prices on day 3 of the league are very low: the median listing asks 0.051 div (about 5 exalted), many 1 chaos.
- The app charges each fresh base 1 exalted (a hand estimate in `prices.js`). Since PoE2 has no Scouring or Alteration, every restart of a repeat method needs a new base, and that charge is about 90% of the cost (jewels: thousands of restarts). Most normal bases drop for free, so the "without the base charge" column (currency only) is the more realistic one for players who pick up their own bases.
- Advisor vs the best repeat method: same tier 0 cheaper / 52 tied / 0 dearer; any tier 4 / 44 / 4. The four cheaper listings are low-level armour and weapons where the advisor marked unwanted mods with a base metal (Scarlet Hide, Sanguine Iron) and reforged; the four dearer ones are within 5–15% (noise around the stop rule).
- A flux was used on 12 any-tier listings (resistance goals).
- Jewels stay the hardest (median 33–35 div with the base charge, about 3 div without): three specific mods from a large pool.

## 1.7.2: PoE2 fresh base at 0.05 exalted

The PoE2 default for "Base item" is now 0.05 exalted (was 1; editable as "Price of a fresh base" in the cost card).
Any-tier rerun (`results_172_any_tier_base005.json`, same settings): median cost 0.125 div, crafting cheaper than the price on
15/52 (weapons 8/13, armour 6/13, accessories 1/13, jewels 0/13; jewel median 3.8 div). Advisor vs best repeat method 0 / 50 / 2.

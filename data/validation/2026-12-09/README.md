# Validation round 5, 2026-12-09

- **PoE1 only** (Covens). The PoE2 trade site lists only Standard and Hardcore since Forbidden Rites closed ahead of the 1.0 launch (11 Dec), so PoE2 waits for the 1.0 league and data.
- 52 rare, priced listings indexed in the last 24 hours (taken 9 Dec 15:55–17:25 KST), random among the 100 newest per search; 13 each of weapons, armour, jewellery (accessories) and jewels; random item-level band (jewels any). No overlap with rounds 1–4.
- Collected in Chrome with the trade API (rate limits: 5/10 s, 15/60 s, 30/300 s per IP; breaking the 300 s rule costs a 30-minute ban), converted to the game's item text in the page (`raw.txt`, crafted/fractured lines tagged), `round5.json`.
- Mod lines matched: 249/253 (98.4%); unmatched: two "Item Rarity" prefixes, one flat Armour line on gloves, "Grants Level 22 Herald of Ash" (Elder).
- Runs (`tools/validation/run3.js`, MODE=B, 20 advisor runs, look-ahead on): `results_1612_same_tier.json` and `results_1612_any_tier.json` (SLACK=0 / any) with 1.6.12; `results_1610_same_tier.json` with 1.6.10 for comparison. The first 25 same-tier listings used up to 200,000 tries per repeat method, the rest 60,000.

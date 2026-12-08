# CLAUDE.md

Path of Exile 1 & 2 crafting simulator with an AI that plans crafts and estimates their cost. Static web page in `site/` (no build step), Electron wrapper in `desktop/`, published to GitHub Pages and as a Windows release. Owner: Youngjun (YJCh0). He writes in Korean or English; reply in the language he used. He prefers direct recommendations over long comparisons.

## Layout

| Path | What |
|---|---|
| `site/engine.js` | Crafting rules (`window.Craft`, also `C`). `prep(game, data)`, `newItem`, `pool(it, {doms, sides, ignoreCap, ignoreGroups})`, `poolTable`, `tierOf`, `modText`, `benchOptions`, `benchCraft`, `harvestReforge`, `revealOptions`/`reveal` (PoE2 desecration), `protectedSet` (bench lock metamods). Every currency/action is `def(id, game, category, ko, en, run, extra)` → `C.A[id]`. Errors: `throw new CraftErr('<Korean message>')`, translated through the table in `i18n.js`. |
| `site/advisor.js` | One-step AI (`window.Advisor`). `candidates()` lists every move the AI may try (actions, essences, fossils, harvest, bench crafts, bench lock + reroll macros, beasts, catalysts, bones with omens…); `evaluateSync` scores each by trials (`evaluateOne`: value gained, chance to finish, chance to lose a target, log cost). `revealBest` picks the best desecration option. |
| `site/ev.js` | Policy simulation (`window.EV`): `policy(item, targets, opts)` runs the advisor step by step (look-ahead with common random numbers, STOP rule, fallback "repeat method"), `repeat()` estimates a fixed method, `methodOf()` groups moves for the "Crafting methods used" table. |
| `site/app.js` | UI. Hero AI simulation (`runHeroSim`, `drawSim`), workbench (`apply` → `commit`, `toast`), mod pool with sources (`renderPool`, `renderPoolSpecial`), A→B planner, EV panel (`evGo`), market. `DATA_VER` is the app version string. |
| `site/i18n.js` | All UI strings `[en, ko]`, plus the Korean→English table for engine messages. |
| `site/prices.js` | Prices (`window.Prices`): lookup order manual override → downloaded market day → `prices-snapshot.js` → hand table → pattern guess. `P1`/`P2` tables in each game's unit (chaos / exalted), `[value]` measured, `[value, 1]` estimate (shown with *). `icon()` uses the bundled sprites (`icons.js` + `icons-poe1.webp`/`icons-poe2.webp`), falls back to drawn SVG. |
| `site/market.js` | poe.ninja import, daily history, `Market.icon` (CDN links, only used if no sprite). |
| `site/itemtext.js` | Paste parser for in-game item text (Ctrl+C) → item + targets. Picks base variants by implicit. |
| `site/guide.js` | Per-currency help text. `site/sw.js` service worker: bump `CACHE` (`poecraft-vN`) and list new files in `SHELL` when shipping. |
| `site/data.json` | Game data built by `scripts/build_data.py` from RePoE (PoE1 3.30.0.6, PoE2 0.5.5.10). `site/weights2.json`: measured PoE2 spawn weights (`scripts/import_weights2.mjs`). |
| `scripts/` | `build_data.py` (RePoE → data.json; same-name base variants kept as "Name (Fire/Cold)" with `props.real`), `collect.mjs` (daily prices, run by Actions). |
| `tools/` | Node/Python dev scripts (see `tools/README.md`). `tools/lib/match2.js` loads the whole site into Node. |
| `data/` | `market.json` price history (Actions commits daily), `validation/` trade-sample results. |
| `docs/paper/` | Validation paper (one document covering rounds 1–4, versions up to 1.6.10, incl. the staged repair (f17) and goal tier rules with the AI on 100 listings (f18, §4.3)): `data.py`, `plot.py` + `plot4.py` (`en|ko --latex` → `latex/fig`, `latex/fig_ko`), `latex/paper.tex` (pdflatex) and `latex/paper_ko.tex` (xelatex; `kolabels-utf.sty` is a stub for TeX installs without kotex-utf), `tohtml.py` builds `paper_en.html`/`paper_ko.html` with pandoc. |

## Run and test

```bash
cd site && python3 -m http.server 8765          # http://localhost:8765
node -e "const {C}=require('./tools/lib/match2.js'); console.log(Object.keys(C.A).length)"   # engine loads
node tools/checks/why.js                         # which methods the PoE1 AI picks for 3 goals
node tools/checks/bone.js                        # PoE2 bones
python3 tools/ui/ui5.py                          # browser: run the EV panel (needs playwright + the server)
cd desktop && npm install && npm start           # desktop app
```

The owner works on Windows. In Git Bash these commands work as written except `python3`, which is `py` (or `python`) on Windows. Playwright for the UI tests: `py -m pip install playwright && py -m playwright install chromium`.

Check every change: `node --check` the edited files, run a quick Node check of the engine/AI path you touched, and a Playwright pass for UI changes (look at the screenshot). For AI changes, count how often the policy actually picks the new move (`trace: true, traceLabel, onRun`) — a move that is listed but never chosen usually means a scoring bug (example: bones were scored with the hidden mod as an empty slot until 1.5.4).

## Releasing

0. `node scripts/snapshot_prices.mjs` refreshes `site/prices-snapshot.js` (built-in prices) from `data/latest.json`.
1. Bump `DATA_VER` in `site/app.js` and `version` in `desktop/package.json` (same number; pushing a new desktop version builds the Windows release), and `CACHE` in `site/sw.js`.
2. Commit with a message that lists the user-visible changes, then `git push origin main`. Pushing `site/**` redeploys GitHub Pages.
3. The claude.ai artifact copy (slug `a1d19d6c-1591-4a8f-ad07-6989d042f506`) can only be updated from a claude.ai chat, not from Claude Code. External images are blocked there, which is why icons are bundled.

Commit trailers used so far: `Co-Authored-By: Claude <noreply@anthropic.com>`.

## Game rules worth remembering

- PoE1 3.30 bench lock text is "Prefix/Suffix Modifiers cannot be changed" (also "1/2 Prefix Modifier(s)…", which lock random mods). Locks are respected by Chaos, Alteration, Veiled Chaos, Scouring, Annulment, Harvest reforges; the lock craft sits on the other side and is removed with it. Essences and fossils can't be used while a lock is on.
- Beastcraft imprint (AI move `imp:regal`): imprint a magic item whose mods are all targets, Regal, restore until the Regal adds a target. Modelled as one move: outcome = Regal conditioned on a hit, cost = (beast + Regal) × 1/p with p computed exactly from the pool. At the poe.ninja Craicic Croaker price (~430c) it rarely pays; at ~10c it wins (`tools/checks/imprint.js`).
- Reflecting Mist (`mist`): rare ring/amulet → two mirrored copies, one roll ×1.5–2.1 (pre-3.29 range; 3.29 lowered it, new range unknown), each mod + on one copy and − on the other; twin goes to Stash B. Not used by the AI.
- Mirrored items can't be modified. Negative values display with flipped wording (`flipSign`). Paste (1.6.9): a line like "-25% to Lightning Resistance" is read with the sign flipped and stored with `mult = -1`; on a mirrored ring/amulet with a negative line (a Reflecting Mist twin) every value is read as ×1.5–2.1 (`mult = ±1.8`, tiers refer to the roll before the Mist). Negative rows (`row.neg`) are never goals; warnings `mist` / `negLine`.
- PoE2 desecration: a bone adds a hidden mod; reveal offers 3 options from that side's pool (regular + Abyss lord mods); one desecrated mod per item until an Omen of Light annul removes it.
- PoE2 catalysts: +quality of one tag on rings/amulets; Omen of Catalysing Exaltation consumes it to weight that tag (modelled as ×(1+q/5) — real formula unknown).

- PoE1 cluster jewels (1.6.7): bases from RePoE `affliction_jewel`, mods in domain `K`; `props.cj` lists the enchants `[tag, name, text, koName, koText]`, `props.sk` the passive-count range. The item's enchant is `it.cj` (its tag joins `itemTags`, so it decides the pool; `runeKey` keys the caches on it) and `it.nsk` the passive count (display only; notable limits per passive count are not modelled). Every fresh-base `newItem` call passes `w.cj`. The paste parser reads "Added Small Passive Skills grant:" or, without it (trade text), picks the enchant whose pool explains the most lines. Data: `data/cluster_jewels.json` + `data/Korean/cluster_jewels.json` from repoe-fork.github.io. Check: `tools/checks/cluster.js`.
- Staged method repair (1.6.7): when the remaining targets can't fit, Annul up to twice (PoE2 with the side omen) before restarting (`stagedTry(w, t, tmax, { repair: 0 })` is the old script; both are repeat methods). Round 4, staged only: geometric mean 0.51× (PoE1, 66 listings, 46 cheaper / 20 dearer) and 0.63× (PoE2, 61; 54 / 7) — `data/validation/2026-12-08/staged_repair_167.json`.
- Advisor staged continuation (1.6.7, `EV.stageFrom`, `CONT` in `policy`): when the item holds a target with room for the rest (`stagePromising`), the look-ahead values it by continuing the staged method from here and may pick that as one macro move; rollout tails use the same value. On 28 round-4 listings it was picked in 8/280 PoE1 runs and 0/280 PoE2 runs and did not change cost beyond noise — the advisor still mostly hands over at step 0, because a fresh start is exactly what the repeat method already prices.
- Tier slack (1.6.8): goals from a pasted item keep the item's tier as `t0`; "Tier needed for pasted goals" (`S.slack`: same / 1 lower / 2 lower / any → `tmax` = t0, t0+1, t0+2, 99) sits in the paste dialog, the A→B planner and the auto-craft card. EV results show "How good the goals came out": the cumulative share of finished items with each goal at T1, T2 or better… (`EV.goalTiers`; `repeat()` and `policy()` return `tiers`). Round 4 (`data/validation/2026-12-08/tier_slack_168.json`, 26 PoE1 + 23 PoE2 listings, cheapest repeat method): relative to "same tier or better", cost is 0.30× / 0.09× / 0.026× (PoE1) and 0.24× / 0.11× / 0.024× (PoE2) for 1 lower / 2 lower / any; crafting beats the price on 6→11→13→19 of 26 PoE1 and 4→5→5→8 of 23 PoE2 listings.
- Tier rules with the AI (1.6.10, `data/validation/2026-12-08/tier_rule_ai_1610.json`; run3 `SLACK=0|1|2|any`, 100 round-4 listings, 10 AI runs): relative to same-tier goals, cost 0.26× / 0.12× / 0.032× (PoE1) and 0.30× / 0.14× / 0.052× (PoE2); crafting beats the price on 6→10→11→19 of 50 PoE1 and 9→12→15→22 of 47 PoE2 listings. With any tier the AI is dearer than the best repeat method on 11/50 PoE1 and 17/47 PoE2 listings (10 runs is noisy, but it is a pattern): for easy goals its moves cost more than a plain loop. This run found the `stagePromising` crash on magic items (fixed in 1.6.10).
- Easy goals (1.6.11): the look-ahead now runs even when the advisor has a single candidate, and it keeps crafting only if its best estimate beats the repeat method by 15% (`opts.stopMargin`, default 0.85): the best of several noisy rollout estimates looks cheaper than it is. PoE1 repeat estimates now charge the base once (`repeat()` → `baseOnce`; run3 `baseDiv`), as the advisor's runs always did — most of the PoE1 "advisor dearer on any-tier goals" result was this accounting gap. On the 48 any-tier listings where the 1.6.10 advisor differed from the best repeat method (`easy_margin_1611.json`), with fair accounting: PoE1 9 cheaper / 15 tied / 2 dearer (was 16/29/5 of 50), PoE2 22/22 tied (was 17/47 dearer).
- PoE2 Time-Lost jewels (1.6.11): the paste parser strips "Small/Notable Passive Skills in Radius also grant" (the data holds the bare mod). "Upgrades Radius to Very Large" stays unmatched (its mod has no spawn weight). PoE1 cluster jewels: at most 3 / 2 / 1 notables on Large / Medium / Small (`isNotable` in `pool`).
- Staged repeat method (`EV.stagedTry`, both games): fresh magic item (PoE1: Scour first) → Transmute + Augment → restart unless a target is on it → Regal → Exalt until full (PoE2: Sinistral/Dextral Exaltation when only one side still needs a target), restart as soon as the remaining targets can't fit. Added as a repeat method in the app (`st`, `p2st`) and in `tools/validation/run3.js`. On round 4 it became the cheapest repeat method for 46/61 PoE1 and 56/62 PoE2 listings; median cost 112→63 div (PoE1), 178→40 div (PoE2) vs 1.6.5. The advisor itself still only ties the best repeat method on PoE2 — its 60-step look-ahead can't see multi-stage loops, so the gain comes from the better fallback.

## Open work

- AI combine moves: with an item saved in Stash B, the AI may use the Recombinator or Awakener's Orb once (`kind: 'combine'`, B is consumed; scored without the lose-a-target penalty, since dropping A's mods for B's is the point). Checked in `tools/checks/combine.js`: A(life, armour) + B(fire res, cold res) → recombine is the top first move, finishes ~12% of the time.
- Harvest "reforge keeping prefixes/suffixes" and "more likely" are removed from the game (wiki: removed; poedb's 3.30 Horticrafting list only has tag reforges) — nothing to add.
- Essence of the Breach now raises the catalyst quality cap (40%); the AI doesn't plan Breach essence → catalysts → Catalysing Exaltation as one chain (not worth it at current prices for tested goals).
- Prices: the app uses the daily poe.ninja data it downloads; offline and in the artifact it uses `site/prices-snapshot.js` (generated from `data/latest.json`), then the hand-kept tables in `prices.js`. Still estimated (*) because poe.ninja doesn't list them: low-tier essences (both games), rarely traded PoE2 omens (Homogenising Exaltation/Coronation, Greater Annulment, Sinistral/Dextral Coronation and Alchemy, Corruption), PoE2 alloys, Unpredictable Recombination, The Black Mórrigan, Remnant of Corruption. Preserved Rib: poe.ninja 14.9 ex vs poe2db ~2–4 ex — the app follows poe.ninja.
- Beasts have no item art (drawn icons). Greater/Perfect/Lesser PoE2 orbs share one picture; a G/P/L badge marks them.
- Validation (`data/validation/`, `docs/paper/`): four rounds against trade listings. Round 4 (`data/validation/2026-12-08/`, 138 listings indexed in the last 24 h, stratified weapon/armour/jewellery/jewel, run with 1.4.2 and 1.6.x): 1.6 is 9% (PoE1) / 4% (PoE2) cheaper on the same listings; most big differences are repeat-method noise. In the paper as §4.4 and figures 13–16 (`plot4.py`); the Google Docs versions of the paper were not updated.
- Data gaps found by round 4: PoE2 Time-Lost jewel radius lines (fixed in 1.6.11 except "Upgrades Radius to Very Large"). PoE1 cluster jewels were added in 1.6.7 (all 8 round-4 cluster listings parse with 0 unmatched lines); PoE2 jewel mods (domain `misc`) in 1.6.5 — `build_data.py` had that import in the PoE1 section by mistake until 1.6.7.

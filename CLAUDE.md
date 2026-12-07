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
| `docs/paper/` | Validation paper (rewritten 8 Dec 2026 to cover rounds 1–4 and 1.6.6 as one document): `data.py`, `plot.py` + `plot4.py` (`en|ko --latex` → `latex/fig`, `latex/fig_ko`), `latex/paper.tex` (pdflatex) and `latex/paper_ko.tex` (xelatex; `kolabels-utf.sty` is a stub for TeX installs without kotex-utf), `tohtml.py` builds `paper_en.html`/`paper_ko.html` with pandoc. |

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
- Mirrored items can't be modified. Negative values display with flipped wording (`flipSign`).
- PoE2 desecration: a bone adds a hidden mod; reveal offers 3 options from that side's pool (regular + Abyss lord mods); one desecrated mod per item until an Omen of Light annul removes it.
- PoE2 catalysts: +quality of one tag on rings/amulets; Omen of Catalysing Exaltation consumes it to weight that tag (modelled as ×(1+q/5) — real formula unknown).

- Staged repeat method (`EV.stagedTry`, both games): fresh magic item (PoE1: Scour first) → Transmute + Augment → restart unless a target is on it → Regal → Exalt until full (PoE2: Sinistral/Dextral Exaltation when only one side still needs a target), restart as soon as the remaining targets can't fit. Added as a repeat method in the app (`st`, `p2st`) and in `tools/validation/run3.js`. On round 4 it became the cheapest repeat method for 46/61 PoE1 and 56/62 PoE2 listings; median cost 112→63 div (PoE1), 178→40 div (PoE2) vs 1.6.5. The advisor itself still only ties the best repeat method on PoE2 — its 60-step look-ahead can't see multi-stage loops, so the gain comes from the better fallback.

## Open work

- AI combine moves: with an item saved in Stash B, the AI may use the Recombinator or Awakener's Orb once (`kind: 'combine'`, B is consumed; scored without the lose-a-target penalty, since dropping A's mods for B's is the point). Checked in `tools/checks/combine.js`: A(life, armour) + B(fire res, cold res) → recombine is the top first move, finishes ~12% of the time.
- Harvest "reforge keeping prefixes/suffixes" and "more likely" are removed from the game (wiki: removed; poedb's 3.30 Horticrafting list only has tag reforges) — nothing to add.
- Essence of the Breach now raises the catalyst quality cap (40%); the AI doesn't plan Breach essence → catalysts → Catalysing Exaltation as one chain (not worth it at current prices for tested goals).
- Prices: the app uses the daily poe.ninja data it downloads; offline and in the artifact it uses `site/prices-snapshot.js` (generated from `data/latest.json`), then the hand-kept tables in `prices.js`. Still estimated (*) because poe.ninja doesn't list them: low-tier essences (both games), rarely traded PoE2 omens (Homogenising Exaltation/Coronation, Greater Annulment, Sinistral/Dextral Coronation and Alchemy, Corruption), PoE2 alloys, Unpredictable Recombination, The Black Mórrigan, Remnant of Corruption. Preserved Rib: poe.ninja 14.9 ex vs poe2db ~2–4 ex — the app follows poe.ninja.
- Beasts have no item art (drawn icons). Greater/Perfect/Lesser PoE2 orbs share one picture; a G/P/L badge marks them.
- Validation (`data/validation/`, `docs/paper/`): four rounds against trade listings. Round 4 (`data/validation/2026-12-08/`, 138 listings indexed in the last 24 h, stratified weapon/armour/jewellery/jewel, run with 1.4.2 and 1.6.x): 1.6 is 9% (PoE1) / 4% (PoE2) cheaper on the same listings; most big differences are repeat-method noise. In the paper as §4.4 and figures 13–16 (`plot4.py`); the Google Docs versions of the paper were not updated.
- Data gaps found by round 4: PoE1 cluster jewels (no bases or enchant-based mod pools; 8 of 18 PoE1 jewels), PoE2 Time-Lost jewel radius lines (text differs from the data). PoE2 jewel mods (domain `misc`) were added in 1.6.5.

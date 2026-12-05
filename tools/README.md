# tools

Scripts used to develop and check the simulator. Run from the repo root unless noted; all paths are relative to the repo.

| Folder | What |
|---|---|
| `lib/match2.js` | Loads `site/` (engine, advisor, ev, prices, market data, PoE2 weights) into Node and exports `{ C, analyse }`. Every other Node script starts with `require('../lib/match2.js')`. `analyse()` matches a trade listing's mod lines to mod ids, tiers and value multipliers. |
| `validation/` | Trade-listing validation. `run2.js` (round 2, simulator 1.3) and `run3.js` (round 3, 1.4: items read with the app's paste parser; MODE=B blank base→listing, MODE=AB listing→listing). Python helpers: `convert.py`/`fromsheet.py` (trade data moved through a Google Sheet → JSON), `summ.py`, `ab.py`, `doc3.py`. Results live in `data/validation/`. |
| `checks/` | Small AI checks: how often the policy picks each method for a goal (`why.js` PoE1, `bone.js`/`bone2.js` PoE2 bones, `lock.js` bench locks, `imprint.js` Beastcraft imprint loop, `cata.js`/`cata2.js` catalysts), `mist.js` Reflecting Mist, `ring.js` Blood Knot paste + cost. |
| `icons/` | `names.js` maps every currency name to its game art path (needs RePoE `base_items.json`: set `REPOE_DIR`, `REPOE2_DIR`). `build_sprite.py` packs the 40px icons into `site/icons-*.webp` + `site/icons.js`. |
| `ui/` | Playwright smoke tests against a local server (`cd site && python3 -m http.server 8765`). |

## Getting the icon images
The shell usually can't reach the CDNs, so the icons were made in a real browser: open any image on `web.poecdn.com`
(PoE1) or `cdn.poe2db.tw` (PoE2), and in that tab fetch each `/image/Art/2DItems/<path>.png?scale=1` (PoE1) or
`.webp` (PoE2), draw it into a 40×40 `OffscreenCanvas`, `convertToBlob({type:'image/webp', quality:.82})`, base64.
Collect `{poe1:{path:b64}, poe2:{...}}` into `icons_b64.json`, then `python3 tools/icons/build_sprite.py icons_b64.json art.json`.

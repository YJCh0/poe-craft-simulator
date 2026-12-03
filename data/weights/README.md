# PoE2 mod weights (measured)

`poe2db-panes.txt` and `poe2db-weights.txt` are a compact transcript of the weight tables on
[poe2db.tw](https://poe2db.tw/us/weightings) "Modifiers Calc" pages (45 item-class pages, patch 0.5),
read on 2026-12-04. poe2db states these weights were compiled by **Krakenbul** (Prohibited Library Discord)
from recombinator experiments, and from trade-site listings for bases that can't be recombined.

`scripts/import_weights2.mjs` turns them into `site/weights2.json`, which the simulator uses in place of its
level-curve estimate. Entries with weight 1 (seen on trade, not measured) are skipped.

Licence: poe2db content is CC BY-NC-SA 3.0 (https://creativecommons.org/licenses/by-nc-sa/3.0/).
These files and `site/weights2.json` are shared under the same licence, with attribution to poe2db.tw and Krakenbul,
and must not be used commercially.

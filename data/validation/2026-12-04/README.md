# Validation run, 2026-12-04

120 random trade listings (60 PoE1 Covens, 60 PoE2 Forbidden Rites), sampled from the official trade site:
a random category per pick, a random item-level band per category (68-74 / 75-81 / 82-86), and random picks among
the 100 newest listings that match. `listings.txt` is the raw sample (hash-checked against the browser copy).

- `run.js` + `match.js`: rebuild each listing from a blank base with the simulator (mod matching, targets,
  baseline loops, 20 runs of the AI helper with step traces). Paths inside are those of the original workspace.
- `results_before.json` / `results_after.json`: AI helper before and after the 1.2.5 fix.
- `items.tsv`, `mods.tsv`, `before_after.tsv`: the tables in the validation Google Sheet.

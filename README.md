# PoE Crafting Simulator

Path of Exile 1 & 2 item crafting simulator with an AI "next currency" helper, expected-cost (EV) calculator per currency, and a daily price tracker. English UI with a Korean toggle.

*Fan-made. Not affiliated with or endorsed by Grinding Gear Games or poe.ninja.*

## What's in here

| Folder | What it is |
|---|---|
| `site/` | The simulator itself: a static web page (no build step). Open `site/index.html` through any local web server. |
| `desktop/` | Electron shell that packages `site/` as a Windows app (`.exe`). |
| `scripts/collect.mjs` | Daily price collector. It uses the same `site/market.js` as the app. |
| `data/` | Price history written by the collector (`market.json` = up to 180 days, `latest.json` = newest day). |
| `.github/workflows/` | `prices.yml` (collects prices every day at 01:23 UTC), `release.yml` (builds the Windows app and publishes it as a release when `desktop/package.json` changes), `pages.yml` (publishes the web page to GitHub Pages when run by hand). |

## How the price tracking works

1. Once a day, **Daily prices** asks poe.ninja for the current challenge league's prices (about 9 requests per game) and commits the result to `data/`.
2. The app downloads `data/market.json` from this repository at most once a day. If the repository can't be reached, the desktop app falls back to asking poe.ninja directly once a day.
3. Pick any saved day under **Price day** to run the EV calculations with that day's prices. Prices you type in by hand always win.

On the first run, the last 7 days are estimated from poe.ninja's sparklines. These days are marked *from sparkline* and are replaced once real snapshots exist.

## First-time setup

1. Nothing is required: **Daily prices** runs on the first push and then every day. Its workflow file grants itself `contents: write` so it can commit to `data/`.
   If a run fails with *Permission denied to github-actions[bot]*, set **Settings → Actions → General → Workflow permissions** to *Read and write permissions*.
2. *(Optional)* To publish the web page at `https://yjch0.github.io/poe-craft-simulator/`, set **Settings → Pages → Source: GitHub Actions**, then run **Actions → Web page → Run workflow** once (and again after changing `site/`). The page reads prices from `data/` on the `main` branch, so it doesn't need redeploying every day.
4. To build the Windows app, bump `version` in `desktop/package.json` and push (or run **Actions → Build Windows app**):
   the workflow publishes the zip as release `v<version>`.

## Mobile

The web page works on phones and can be added to the home screen (it installs as an app and keeps working offline).
It needs GitHub Pages turned on once: **Settings → Pages → Source: GitHub Actions**, then **Actions → Web page → Run workflow**.
After that the address is `https://yjch0.github.io/poe-craft-simulator/`. On iPhone: Safari → Share → Add to Home Screen. On Android: Chrome → ⋮ → Install app.

## Local development

```bash
# web page
cd site && python3 -m http.server 8765      # open http://localhost:8765

# desktop app
cd desktop && npm install
npm start                                   # run
npm run build:win                           # Windows x64 build in desktop/out/
```

## Data sources

- Item, mod and base data: [RePoE](https://github.com/repoe-fork) exports (PoE1 3.30.0.6, PoE2 0.5.5.10).
- PoE2 spawn weights: measured weights from [poe2db.tw](https://poe2db.tw/us/weightings), compiled by Krakenbul (CC BY-NC-SA 3.0, see `data/weights/README.md`). Mods without a measured weight fall back to a level-curve estimate.
- Prices: [poe.ninja](https://poe.ninja) economy API. Built-in fallback prices are dated defaults.
- Currency icons: game art from the PoE CDN (PoE1) and poe2db (PoE2), bundled as sprites in `site/icons-*.webp`; drawn icons where no art exists (beasts).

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
| `.github/workflows/` | `prices.yml` (collects prices every day at 01:23 UTC), `release.yml` (builds the Windows app when a `v*` tag is pushed), `pages.yml` (publishes the web page to GitHub Pages). |

## How the price tracking works

1. Once a day, **Daily prices** asks poe.ninja for the current challenge league's prices (about 9 requests per game) and commits the result to `data/`.
2. The app downloads `data/market.json` from this repository at most once a day. If the repository can't be reached, the desktop app falls back to asking poe.ninja directly once a day.
3. Pick any saved day under **Price day** to run the EV calculations with that day's prices. Prices you type in by hand always win.

On the first run, the last 7 days are estimated from poe.ninja's sparklines. These days are marked *from sparkline* and are replaced once real snapshots exist.

## First-time setup

1. **Settings → Actions → General → Workflow permissions:** choose *Read and write permissions*. The price bot needs this to commit.
2. **Actions → Daily prices → Run workflow** fills `data/` right away instead of waiting for tomorrow.
3. *(Optional)* **Settings → Pages → Source: GitHub Actions** publishes the web page at `https://yjch0.github.io/poe-craft-simulator/`.
4. To build the Windows app, push a tag:
   ```
   git tag v1.0.0 && git push origin v1.0.0
   ```
   The zip is attached to the GitHub release.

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

- Item, mod and base data: [RePoE](https://github.com/repoe-fork) exports (PoE1 3.30.0.6, PoE2 0.5.5.10). PoE2 spawn weights are estimates.
- Prices: [poe.ninja](https://poe.ninja) economy API. Built-in fallback prices are dated defaults.
- Currency icons are original drawings, not game art.

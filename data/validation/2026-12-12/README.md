# Resistance fluxes in the AI (1.6.14)

The 5 PoE2 round-4 listings (`../2026-12-08/round4.json`) whose text mentions chaos resistance, run with
`tools/validation/run3.js` (RUNS=10, NREP=6000, MAXT=60000), with `FLUX=0` (`flux_off_1614.json`) and `FLUX=1` (`flux_on_1614.json`).

Only two of them have a resistance among the goals (the others have chaos resistance as an implicit or outside the three goals,
and their differences are run noise, up to 2x):

| Listing | Goals | Without flux | With flux |
|---|---|---|---|
| Shamanistic Leggings | armour/ES %, movement speed, chaos resistance T3+ | 18.2 div | 0.76 div (Void Flux on 96% of finished items) |
| Tawhoan Tower Shield | armour %, thorns, cold resistance T2+ | 2.35 div | 1.02 div (Chilling Flux on 47%) |

The staged repeat method's hit rate went from 1.7e-4 to 4.1e-3 (leggings) and 1.3e-3 to 3.0e-3 (shield).
`tools/checks/flux.js` shows the same on made-up goals: chaos resistance T1 alone on a ring 1412 → 130 ex (AI 107 ex),
life + chaos resistance on a body armour 26k → 8.5k ex.

## Rerun with PoE2 1.0 data and one-mod fluxes (1.7.1)

In 1.0 a flux transforms one random eligible resistance mod instead of all of them (RePoE 1.0.0.2.4 item text), so
`Advisor.finishFlux` now uses fluxes until the goals are met. Same 5 listings, same settings (`flux_on_171_poe2_1.0.json`,
`flux_off_171_poe2_1.0.json`):

| Listing | Without flux | With flux |
|---|---|---|
| Shamanistic Leggings (chaos resistance goal) | 22.8 div | 0.66 div |
| Tawhoan Tower Shield (cold resistance goal) | 4.17 div | 0.88 div |

The first Amethyst Ring (no resistance goal; three T1 goals) came out 182 vs 2090 div: its staged methods found the goal once or
not at all in 60,000 tries, so that difference is sampling noise, not the flux.

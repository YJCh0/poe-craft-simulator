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

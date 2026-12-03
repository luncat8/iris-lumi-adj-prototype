# plan 0.2 — human-like playability validation

Subject: use the human-like playthrough (`solverHuman`) as a standard acceptance gate for
every skin, complementing the perfect-solver solvability test. Built on plan 0.1 step 8.

## 1. goal

Each skin (plans 1.1, 1.3, 1.4, 1.5) must be not only *solvable* by a perfect solver
(`experiments/solvability.js`) but *playable* by a typical player. This plan defines the
human-like playthrough as that playability gate, its metrics, and its acceptance per skin.

## 2. what the human-like solver does (solver.js, plan 0.1 step 8)

`solverHuman(game)` plays a level the way a player does, from rest to the last point:

- per point `x`, phase order **1st -> 2nd -> 3rd**; each phase picks only that type's controls;
- each type is scored at the point where it acts: **1st/3rd at x, 2nd at x+1** (the engine
  gives 2nd zero same-point authority, so a same-point score leaves a2 at its biased default);
- coarse-to-fine over the type's grid with a **short-sighted score** (no rollout): the player
  is not omniscient and does not plan the far future;
- a **solved** point (loss < 1) is accepted as-is — not ground toward exact zero;
- an unsolved point is **retried once** (a second phase-ordered pass = coordinate descent
  from the now-set state, deterministic yet still improving);
- a **clearly wrong** point (loss >= 2 after the retry) is **repaired at the previous point**
  (back-1) — the only going-back the player does.

## 3. why it complements solvability

| test | question | answers |
|---|---|---|
| `solvability.js` | can a perfect solver reach the target with a given type mask? | is the level *solvable* |
| `human.js` | can a typical player, following phase order and the back-1 rule, reach the target? | is the level *playable* |

A skin that is solvable but not playable (human solved too low) is a difficulty/design
defect. A skin that is playable but barely solvable signals the target is too easy.

## 4. metrics (experiments/human.js, one line per run)

- `solved`: fraction of points with loss < 1 after the playthrough.
- `band1/band2/band3`: mean `|err|` per unlock band.
- `max`: worst point loss.
- optional `retry`/`back1` rates: how often the player retried and went back — direct
  playthrough evidence of the back-1 rule under normal play (`experiments/recovery.js`
  tests it after a forced perturbation; this tests it in the natural flow).

## 5. acceptance per skin

- `solved` in a target band chosen per skin difficulty (e.g. 0.70..0.90 for a normal skin,
  higher for an easy skin). Below the band: too hard / controls too coarse. Above: too easy.
- `band1` mean ~ 0 (1st-only early points are reached by the 1st phase alone).
- no single band mean runaway: a band mean >= 4·tol means that band's levers are not enough
  for a player, even though a perfect solver may reach it.

## 6. extending to skins with non-range controls

`solverHuman` reuses `solverCollect`/`solverCoarse`/`solverFine`/`solverNext`/`solverSet`,
which assume plain ranges (`ctrlSteps`/`ctrlValue`). Plan 1.1 cards (choice) and plan 1.3
simplex need `skin.candidates` (named in plan 0.1 section 6, unimplemented):

- `solverCollect` returns the candidate list per control for the type and point;
- `solverCoarse`/`solverFine`/`solverNext` iterate candidate indices;
- `solverSet` writes candidate values back to `ctrl`.

Without it neither the human-like nor the greedy solver can search card/simplex grids.

## 7. steps

1. implement `skin.candidates` in solver.js so card and simplex controls are searchable.
2. per skin: run `experiments/solvability.js` + `experiments/human.js`; tune target
   generation / control ranges until both pass acceptance.
3. record each skin's `human-*.log` in `experiments/logs/`; conclusions -> findings.

## 8. validation

- L1: `node test/sim_smoke.js && node test/dom_smoke.js` (human-like button clicks clean).
- per skin: solvability + human experiments pass acceptance.
- manual: the human-like button produces a curve a player could realistically have produced —
  phase order visible in the slider grid, small residuals accepted, back-1 only on big gaps.

## 9. open questions

- target `solved` band per skin (difficulty tuning is per-skin, so the band is per-skin).
- expose retry/back-1 rates in `experiments/human.js` output, or keep the solver free of
  counters and read the behaviour off the resulting curve.

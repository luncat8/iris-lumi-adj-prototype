# plan 0.2 — human-like playability validation

Subject: use the human-like playthrough (`solverHuman`) as a standard acceptance gate for
every skin, complementing the perfect-solver solvability test. Built on plan 0.1 step 8.

## 1. goal

Each skin (plans 1.1, 1.3, 1.4, 1.5) must be not only *solvable* by a strong optimizer
(`experiments/solvability.js`) but *playable* by a typical player without being trivial.
This plan defines the human-like playthrough, its metrics, its upper- and lower-bound
acceptance rules, and the `skin.candidates` extension needed for non-range controls.

## 2. what the human-like solver does (`solver.js`)

`solverHuman(game, mask)` plays a level from rest to the last point the way a bounded
player does, never solving at any cost:

- per point `x`, phase order **1st -> 2nd -> 3rd**; each phase touches only open controls
  of that type;
- **one control at a time**, dragged **outward step-by-step** (`0, +1, -1, +2, -2...`) from
  its current value rather than evaluating multi-control Cartesian grids (`a3f × a3t`);
- short-sighted window where each type first acts: **1st/3rd at `[x, x+1)`, 2nd at
  `[x+1, x+2)`** (the engine gives 2nd zero authority at `x`);
- **satisficing**: if the watched window already has loss `< HUMAN_SMALL` (`1.0`), the
  control is left untouched; while dragging outward, probing stops as soon as loss drops
  below `HUMAN_SMALL` instead of grinding points to exact zero;
- **one retry**: if point `x` still has loss `>= HUMAN_SMALL` after the three phases, run
  one more phase-ordered pass at `x`;
- **back-1 repair**: if point `x` still has loss `>= HUMAN_BIG` (`2.0`) and `x > 0`, step
  back to `x - 1` watching `[x - 1, x + 1)` (so repairing `x` does not blow up `x - 1`),
  propagate forward, and re-settle `x` once.

## 3. why both lower and upper bounds matter

| test | question | catches |
|---|---|---|
| `solvability.js` | can `solverAuto` reach the target with each type mask? | broken reachability or bypassable adjustment types |
| `human.js` (lower bound) | does `solverHuman` reach enough points (`solved >= 0.70`)? | opaque mappings, colliding effects, dead controls |
| `human.js` (upper bound) | does `solverHuman` avoid 100% perfection (`win < 0.60`, modest `exact0`)? | over-strong solver or trivial level generator |

If `solverHuman` matches 100% of every point across seeds (`win = 1.00` or `exact0` near
`1.0`), either the solver is cheating (joint grid search, analytical oracle, zero-grinding)
or the game/skin is under-tuned (e.g. wide 1st range or uncapped 3rd bypassing 2nd).

## 4. metrics (`experiments/human.js`, one line per run)

- `solved`: mean fraction of points with loss `< 1` across seeds.
- `win`: fraction of seeds where *every* point has loss `< 1` (`solved === 1`).
- `exact0`: mean fraction of channel-samples with `|err| < 1e-6` (grinding detector).
- `band1/band2/band3`: mean `|err|` per unlock band.
- `max`: mean worst-point error (`|err|`, in tolerance multiples when divided by `tol`).

## 5. acceptance invariants per skin

- `solved` inside the skin's target band (`0.70..0.92` for standard skins): below = too
  hard or under-responsive controls; `win > 0.60` or `solved > 0.96` = too easy.
- `exact0` stays bounded (`< 0.50` on curved targets; near `band1` share on flat baselines).
- `band1` mean `~ 0` (early 1st-only points are reachable by 1st alone), and no band mean
  runs away (`>= 4 * tol`).
- **turn-mode 2nd observability**: because 2nd acts starting at `x + 1` while `turn.js`
  hides future points, every hidden-curve skin must show a 1-step forward cue or outgoing
  subculture/preview state during phase 2 at `x`; otherwise `solverHuman` scores `x + 1`
  using information invisible to a human player.

## 6. extending to skins with non-range or coupled controls

`skin-debug` uses independent linear ranges (`ctrlSteps`/`ctrlValue`), whereas upcoming
skins introduce discrete cards (`plan 1.1`), stateful budgets + coupled simplexes
(`plan 1.3`: 3-coin `purse`, `Th + Pr + Co = 1`), and multi-trait donor cards (`plan 1.5`).
`skin.candidates(game, type, x)` handles all of them uniformly:

- optional `skin.candidates(game, type, x)` returns `{ ids, tuples }`, where `ids` lists
  the control ids owned by `type` and `tuples` lists legal value vectors at `(game, x)`
  (respecting remaining coin budget or seeded per-point donor banks);
- when omitted, `solver.js` falls back to per-control stepped ranges;
- `solverBest` searches `tuples` (coarse-to-fine when large, direct scan when `<= 70`);
- `solverHuman` probes `tuples` outward from the current tuple (or one coupled step at a
  time) and stops on the first tuple with watched loss `< HUMAN_SMALL`.

## 7. steps

1. add `skin.candidates(game, type, x)` support in `solver.js` before `plan 1.1` / `1.3`.
2. per skin: run `experiments/solvability.js`, `experiments/recovery.js`, and
   `experiments/human.js`; tune skin tables and generator weights until both solvability
   separation and human upper/lower bounds hold.
3. save `experiments/logs/human-<id>.log`; record reusable lessons in
   `findings-pitfalls-skills.md`.

## 8. validation

- L0: `node --check` on touched files.
- L1: `node test/sim_smoke.js && node test/dom_smoke.js` + `solvability.js`, `recovery.js`,
  `human.js` per skin.
- manual: `Human-like` produces a realistic curve — phase order visible, small in-tolerance
  residuals left intact, `back-1` triggered only on large misses.

## 9. open questions

- exact `solved` and `win` bands for easy narrative skins (`1.1`) vs 3-channel lab skins (`1.4`).
- for coupled simplex controls (`1.3`), order outward human probes by Manhattan distance on
  `(Th, Pr, Co)` from the current slider triple.

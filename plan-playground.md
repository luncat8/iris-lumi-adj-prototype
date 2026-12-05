# plan-playground — switchable curve laboratory

## 1. Goal and boundaries

A root `index.html`, opened directly with `file://`, compares curve engines behind a
shared GUI. Start with **1-b's layout, wave/filter math and sparse adjustment points**.
Keep the original prototypes runnable. Use classic scripts, local assets and no build.
1-e remains the shared simulation source for future gameplay skins, not the mandatory
first playground engine. The comparison GUI is not a skin renderer.

## 2. Review decisions

- **1-b first:** preserve the aligned chart / influence panel / grouped vertical sliders,
  stage selector, curve/line tasks, seed, ghost solution and keyboard interaction.
- **Evidence is not a boolean.** A successful heuristic is a witness, not a proof of
  impossibility or uniqueness. 1-e's historical solver/human rates are experimental
  evidence only. 1-b proves rejection of **① alone and ①+②**, not every pair:
  it does not establish that ①+③ or ②+③ are impossible, or a unique solution.
- **Proofs belong to the current target and configuration.** Read `complete` and `found`
  from actual searches, including the generator's capped/fallback result. A node cap
  means unknown, never impossible. No engine-wide green “needs all 3” badge.
- **Sparse controls must precede target construction.** Mask the solution, then simulate
  it to build the target/base pair. Recompute evidence for that target; never retain
  the old proof after changing the witness. All editable and automatic paths honor
  the same availability. Turning sparsity on creates a new puzzle and resets play.
- **Native tasks, honest comparisons:** equal seeds reproduce each engine's own puzzle,
  not identical targets or difficulty across different spaces. A common externally
  supplied target is a separate experiment and carries no generation guarantee.
- **Define the numbers:** each slider shows its signed control value in its type color.
  Each adjustment column shows signed `current − target` at its x in loss color.
  Do not call local residual a slider's contribution: filters interact nonlinearly.
- **Load order belongs to HTML.** Adapters do not dynamically inject scripts. Share real
  sources where classic-script globals are compatible; audit names before loading
  additional prototypes. Do not blindly concatenate colliding `main`/`state` globals.

## 3. Engine/session boundary

The stable interface is specified in `playground/contract.md`.

- Engine: `id`, `title`, `description`, option capabilities, `create(seed, options)`,
  `evaluate(session)`, asynchronous `fit(session, mask, strategy, yieldControl)`.
- Session: `N`, `base`, `target`, `result`, three influence buffers, `tolerance`,
  point positions, flat control descriptors, known witness and scoped evidence.
- Each control has an id, type index 0–2, x position, min/max/step, enabled flag,
  current value and witness value. Flat descriptors accommodate multiple channels
  at the same x without imposing 1-b's K×3 representation on 1-e skins.
- Masks are **bitsets**: 1=①, 2=②, 4=③; combinations 3,5,6,7.
- Evaluate writes preallocated buffers. Fitting mutates control values, clears types
  outside the mask, skips locked controls and never reads the witness. The controller
  awaits completion; an optional scheduler callback yields between bounded search chunks
  so large levels stay responsive under `file://`.
- `auto` vs `human` roles are distinct: `auto` is a best-effort whole-curve optimizer;
  `human` emulates a bounded typical player (causal left-to-right, `1st -> 2nd -> 3rd`,
  one control dragged outward from its current value, satisficing as soon as local error
  is inside tolerance rather than grinding toward zero, 1 retry, and `back-1` watching
  `[x-1, x]` on large errors). A `human` solver that matches 100% of every point across
  seeds signals either solver over-strength (joint brute force, oracle derivation,
  zero-grinding) or an under-tuned level generator (e.g. a bypassable adjustment type)
  and must be rebalanced. Unsupported options and fit strategies are disabled, never
  silently emulated.
- Session/controller owns selection, visibility, reset, witness reveal/apply and actions;
  GUI files receive data and callbacks, not prototype state.

## 4. Shared GUI

- **Toolbar:** compact new/reset/reveal/apply; engine, seed (apply on commit), stage,
  curve/line task and point count where supported; seeded “③ at 30%” toggle.
  New level randomizes the seed; other options preserve it. All generation changes
  clear sliders, selection, solution reveal and old solver messages.
- **Auto:** `[①][②][③][①+②][①+③][②+③][all][human-like]`; subset and `all` buttons run
  best-effort global fits, while `human-like` runs the bounded typical-player pass.
  Report actual max error after fitting, not “solved” merely because the solver returned.
- **Main plot:** neutral target, dashed base, loss-colored current curve and error fill.
  Fixed per-level axes prevent moving scales while adjusting; out-of-view results are
  visibly reported. Pointer/keyboard column selection gives numeric x/target/current/Δ.
- **Influence panel:** ① impulse, ② unfiltered wave/trend, ③ filter correction in 1-b;
  each engine supplies meaningful labels. Toggle each influence, base and residual bars.
- **Grid:** three vertical controls per adjustment x, aligned with both plots in one
  horizontal scroller. Locked cells are grey, removed from tab order and labelled.
  Ghost markers preview the witness without applying it. Arrows change one step,
  PageUp/Down three, Home/End extrema, 0/Delete/Backspace or double-click resets.
- **Loss:** signed local residual beside each x and colored per-sample bars. Color is
  redundant with numbers; loss green only when strictly inside the engine tolerance.
- Responsive page; chart and grid retain readable spacing via shared horizontal scroll.
  No fetch, external font or server dependency.

## 5. Subpoints

Construct an independently seeded Fisher–Yates shuffle of naturally eligible ③ points;
retain `max(1, round(0.3 * eligibleCount))` (zero if empty). Other stages/types are
unchanged. Same seed/point count gives the same mask, independent of generator retries.
For 1-b generate the native witness, zero disabled filters and re-simulate; curve mode
retains base, line mode retains the straight target and derives base. Re-run the two
subset proofs. They remain mathematically applicable because both exclude ③ anyway,
but their outcomes may differ for the new target. A reachable witness remains available
regardless of proof status; sparse levels need not satisfy any subset rejection gate.

## 6. Ownership and integration

`index.html` declares real prototype sources before adapters, GUI and composer.

| File | Owns / edit for |
|---|---|
| playground/main.js | composition and boot wiring only |
| playground/session.js | active engine/session, user actions, render orchestration |
| playground/registry.js | available engine descriptors and lookup |
| playground/colors.js | shared loss/type palette and signed-number display |
| playground/subpoints.js | deterministic eligible-point mask |
| playground/engines/e1b.js | native 1-b adapter, exhaustive/witness evidence, human/auto fit |
| playground/engines/e1a.js | native 1-a adapter, heuristic subset evidence, human/auto fit |
| playground/engines/e1e.js | native 1-e debug-skin adapter, experimental evidence, human/auto fit |
| playground/engines/e1c.js | native 1-c A/B/C adapters, witness evidence, human/auto fit |
| playground/engines/eqwen.js | native qwen (`Q3_`) adapter, greedy subset evidence, human/auto fit |
| playground/gui-chart.js | canvas geometry, scales, selection and numeric readout |
| playground/gui-grid.js | aligned control columns and in-place updates |
| playground/gui-slider.js | accessible stepped vertical input and ghost marker |
| playground/gui-toolbar.js | toolbar refs/events, stats and evidence display |
| playground/style.css | root page layout, palette and controls |
| playground/test/* | contract/numerical and browser interaction tests |

The registry contains runnable entries only (`1-b`, `1-a`, `1-e`, `1-cA`, `1-cB`, `1-cC`,
`qwen`). `2-claude-4.6` serves as a palette/button reference; extract its engine only if
its dynamics add a distinct comparison case beyond the seven registered engines.

For 1-e load actual rng/sim/skin/solver/level dependencies, after checking their call
graph (including turn/control helpers). Do not assume a minimal fake `game` suffices.
The adapter flattens controls and translates session buffers, but never copies the
simulation. Gold/photo/petri/lumi remain in 1-e's own skin and turn-flow layer.

## 7. Delivery milestones

### gui.1 — playable 1-b vertical slice

Root host, registry with 1-b, shared session contract, full 1-b-style chart/grid,
local residual readouts, ghost/apply solution, stages, seeds, task modes, all subset
fits and human-like sequential search. Seeded 30% filter availability is enforced at
construction and fitting. Proof text states precisely which subsets were searched.
Original prototype files are unchanged.

### engine.1 — second engine and switching

Add 1-a behind the same contract; make changing engines dispose the old session and
rebuild controls/scales. Validate differing ranges/windows and deterministic round trips.
This is the gate proving the abstraction with a genuinely different stabilizer model.

### engine.2 — shared 1-e spine

Audit and load real dependencies; adapt multichannel controls and native auto/human
solvers. Retain experimental evidence wording. Run native sim smoke and relevant DOM
smoke if shared sources change. Skins remain independent.

### engine.3 — experimental alternatives

Add 1-c A/B/C and qwen one at a time with contract tests. Compare measured behavior
before spending effort on a claude extraction. Display unsupported capabilities honestly.

## 8. Validation and acceptance

L0: `node --check` on changed JS at edit checkpoints.
L1: numerical tests for native/adapted equivalence, deterministic levels/masks, witness
replay (exact, or within a native generator's documented target rounding), finite
buffers, future-only effects, all seven masks and human fits,
locked controls zero on every path, and evidence statuses (capped/found/rejected).
L2 at root handoff: all playground tests plus browser smoke loaded from root HTML,
including keyboard and pointer adjustment, disabled state, reset/reveal/apply, seeds,
stages/modes/sparsity, repeated generation, resize and page errors. Derive script order
from HTML so tests catch missing files, global collisions and boot regressions.
Keep test dependencies development-only; runtime remains build-free.

Manual pass list:
- Wave shape and grouping remain recognizable from 1-b; curves and sliders align at
  wide/narrow widths and after horizontal scrolling; numeric readout matches the plot.
- Drag is continuous without DOM replacement or lost focus/capture; touch scroll remains
  usable outside slider tracks; keyboard limits, ghost markers and locked styling work.
- Influence labels match the active engine; fixed-scale clipping is clearly signalled.
- Applying the witness matches all samples; reset changes no target; regenerating the
  same config replays target and sparse mask. Old evidence/messages never leak levels.
- Test direct `file://` boot without network; test served preview too. Time bounded
  generation/fitting over multiple seeds. Yield between bounded segments/refinement
  sweeps; if an individual chunk still blocks noticeably, move expensive jobs to an
  engine-owned worker rather than hiding a spinner over an unbounded search.

## 9. Multi-engine source sharing and namespace hygiene

- **Keep per-engine math in its native prototype files.** The playground compares distinct
  dynamics (1-b segment waves/filters, 1-a impulse/wave/stabilizer, 1-e multichannel
  damping+trim, 1-c A/B/C linear/damped/variable-speed models, qwen damped beats + IIR
  filter). Unifying them into one simulation core would erase the differences under test
  or add an indirection layer without reducing per-engine logic. Adapters load real
  prototype sources and never copy simulations.
- **Enforce classic-script namespace hygiene when adding engines.** Because `index.html`
  loads prototype math into one global script scope, unprefixed top-level identifiers
  (`N`, `TOL`, `generatePuzzle`) collide across prototypes. `qwen`'s math carries the
  `Q3_` prefix; `1-a` still owns bare `N`/`TOL`/`R1`/`R2`/`R3`/`generatePuzzle`, so
  prefix `1-a` (`A1_`) or any newly added engine before loading another unprefixed file.
- **Keep gameplay skins independent of the comparison playground.** Gameplay skins
  (`1-e` `plan 0.2` and `plan 1.1`–`1.5`) sit on `1-e`'s multichannel engine, turn flow,
  and `skin.candidates` contract; they do not depend on playground adapters.
- **Extract shared adapter helpers only under an explicit owner.** If flat-control or
  outward-satisficing helpers are later factored across `playground/engines/*`, place them
  in a dedicated owned file (e.g. `playground/engines/core.js`) rather than a generic
  `utils.js` drawer.

Process evidence and delivery logs belong in `archive/playground-worklog.md`, not in
standalone plans or in-game help.

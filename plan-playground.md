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
  so large levels stay responsive under `file://`. “Human-like”
  means an engine-labelled heuristic, not proof of playability. Unsupported options
  and fit strategies are disabled, never silently emulated.
- Session/controller owns selection, visibility, reset, witness reveal/apply and actions;
  GUI files receive data and callbacks, not prototype state.

## 4. Shared GUI

- **Toolbar:** compact new/reset/reveal/apply; engine, seed (apply on commit), stage,
  curve/line task and point count where supported; seeded “③ at 30%” toggle.
  New level randomizes the seed; other options preserve it. All generation changes
  clear sliders, selection, solution reveal and old solver messages.
- **Auto:** `[①][②][③][①+②][①+③][②+③][all][human-like]`; explicitly best-effort.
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
| playground/engines/e1b.js | native 1-b adapter, evidence, constrained fitting |
| playground/gui-chart.js | canvas geometry, scales, selection and numeric readout |
| playground/gui-grid.js | aligned control columns and in-place updates |
| playground/gui-slider.js | accessible stepped vertical input and ghost marker |
| playground/gui-toolbar.js | toolbar refs/events, stats and evidence display |
| playground/style.css | root page layout, palette and controls |
| playground/test/* | contract/numerical and browser interaction tests |

Later adapters have their own owners (`e1a.js`, `e1e.js`, `e1c.js`, `eqwen.js`). The
registry contains runnable entries only. 1-c A/B/C are separate entries. 2-claude's
palette/button design is a reference; extract its engine only if its dynamics provide
useful differences, not merely to fill a menu.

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

## 9. Pre-game-examples review: keep per-engine sources, enforce namespace hygiene

Before implementing game examples it is worth one project-wide architecture pass. The
question raised: today each engine adapter reuses the prototype's *own* source files
directly (1-a's `model.js`/`generator.js`, 1-e's `sim`/`solver`/`level`, 1-c's `models`),
and it is unclear whether that "selectors point at prototype files" approach is best, or
whether the puzzle math should be unified into a single architecture. Decision:

- **Do not unify the puzzle math into one architecture.** The playground's purpose is to
  *compare different engines with different math* (1-a stabilizer, 1-e damping+trim, 1-c
  A/B/C, qwen beats). A single core would either force every engine through one model
  (defeating the comparison) or add an indirection layer over N distinct models that
  removes none of the per-engine work. The "reuse real prototype sources, never copy the
  simulation" pattern is intentional and correct for a comparison lab — engine.3a's 1-c
  adapter and engine.3b's audit both rely on it.
- **The real, high-value action is namespace hygiene, not a rewrite.** The page-killing
  collision in engine.3b (`N`/`TOL`/`generatePuzzle` from qwen's `game.js` vs 1-a's
  globals) is a symptom of unprefixed engine globals sharing one classic-script context.
  Adopt a per-engine prefix convention and apply it to engines that still use bare
  globals — at minimum 1-a's `N`/`TOL`/`R1`/`R2`/`R3` and qwen's `N`/`TOL`/`generatePuzzle`
  (see `archive/2026-12-04-engine.3b-name-audit.md` for the `Q3_` map). This removes the
  exact failure mode, keeps "share real sources," and makes every future engine a trivial
  audit instead of a collision hunt.
- **Game examples are independent of this decision.** The example skins (1-e `plan 0.1`
  skin contract; `plan 1.1` gold/photo, `plan 1.3` lab/DNA, `plan 1.4` petri, `plan 1.5`
  lumi breeding) are data tables + renderers over 1-e's *own* engine and skin layer. They
  need no change to the multi-engine playground and are not helped by unifying the other
  engines. Proceed with them in parallel; treat the hygiene pass as a prerequisite for
  *adding more engines* (engine.3b onward), not for the 1-e skins.
- **Optional later dedup: one owned adapter toolkit, not a junk drawer.** `e1a`/`e1b`/`e1e`/
  `e1c` each re-implement flat-control building, bitset-mask iteration, witness replay and
  evidence formatting. If extracted, give it a named owner file (e.g. `engines/core.js`)
  with a header — never a `utils.js`/`common.js` misc drawer (AGENTS architecture rule).
  This is a convenience for adding engines 3b+ and beyond; it is not a precondition for
  game examples.

Outcome of the review: keep the architecture, fix the namespace, decouple the game-example
track. Record any fallout (renamed globals, owner changes) in `archive/playground-worklog.md`.

Process evidence and partial delivery status belong in `archive/playground-worklog.md`,
not this standalone design or in-game help.

# Playground worklog

## balance.2 — 1-b human solver minigame (deferred TODO)
- changed: `playground/engines/e1b.js` — feature/fix; adapter-owned 1-b human pass (was delegating to native `humanStep`), 3rd control emulates a minigame via a deterministic per-(seed, point) miss (~30% share) that settles just above tolerance, less-frequent back-1 (`3*TOL`).
- changed: `playground/contract.md`, `playground/test/contract.js` — design/validation; document 3rd-minigame, drop the 1-b human exact-native-match (other engines never had it; the human solver is now an intentional emulator), add a realism assertion that the 3rd is solved exactly on most but not all seeds.
- validation: `npm test` contract/gold/flight/presets/designer pass (`contract_pass=1 sessions=451 fits=202`); measurement across seeds: 1-b win 52% @N=8 -> 11% @N=24 (was 68%->13%), 3rd leaves a residual > TOL on ~19% of enabled 3rd controls (avg 0.23); other engines unchanged (already realistic).
- decision: only 1-b's solver was over-strong; the other four were already bounded. Tuned 1-b to a realistic typical player and made the 3rd a proper minigame rather than weakening the whole suite (that would have dropped matched% below the contract's 0.5 floor on 1-cB/qwen).
- pitfalls: the 3rd-exact rate barely moved because most 3rd controls are unneeded (segment already solved by 1st/2nd, stay 0) — the minigame miss only engages when the 3rd is actually needed; measure residual > TOL per needed control, not just value != solution.
- next: browser smoke still needs `playwright-core` (dev dep) to run; nothing else blocked.

## balance.1 — human-like solver audit, engine balance, and next-plan review
- changed: `prototype/1/1-e/solver.js`, `experiments/human.js`, `playground/engines/e1e.js` — fix; single-control outward satisficing, early phase skip, `[x-1, x+1)` `back-1` + re-settle `x`, `win`/`exact0` metrics.
- changed: `prototype/1/1-b/src/game/model.js`, `playground/engines/e1b.js` — balance/fix; paced stage-3 `randomParams` (`40/40` proven impossible on `1st` and `1st+2nd`) + outward-satisficing `humanStep`/`humanFit`.
- changed: `prototype/1/1-a/src/game/{model,generator}.js`, `components/aside.js`, `1-a/index.html`, `playground/engines/e1a.js` — balance/fix; `R1=±4 step 0.5`, `R3=0..0.6`, stronger `w2` + `only13` rejection (`0` degraded), preallocated `e1a` buffers, outward-satisficing `human` + suffix-rederiving `auto`.
- changed: `playground/engines/{e1c,eqwen}.js`, `prototype/1/2-qwen-3.8-max/src/game/game.js`, `index.html`, `playground/test/{load,contract,browser}.js` — fix; causal outward-satisficing `human`, downstream gain-cache invalidation (`1-c`), `Q3_simulateTo` zero-alloc kernel (`qwen` 100× faster), tab/comment hygiene.
- changed: `plan-playground.md`, `playground/contract.md`, `AGENTS.md`, `prototype/1/1-e/plan-{0.2,1.1,1.3,1.4,1.5}*.md`, `findings*` — design; upper-bound perfection diagnostic, `a3f <= 0.4` caps, turn-mode 2nd observability, stateful tuple `skin.candidates`.
- validation: `npm test` pass (`contract_pass=1 sessions=435 fits=230`, `browser_pass=1 page_errors=0 external_requests=0`); `1-b/scripts/verify.mjs 40` `40/40` proven; `1-e` smokes + `human.js` (`solved=0.89 win=0.05 exact0=0.321 max=0.598`); all 7 engines `human` matched `0.70..0.90`, `auto >= human`.
- decision: `human` emulates a typical bounded player (outward single-slider satisficing, no grinding, `[x-1, x]` `back-1`), never brute-force optimization; rebalanced `1-a` and `1-b` where 100% solves exposed generator/solver defects.
- pitfalls: `1st+3rd` bypassed `2nd` 50/50 in `1-a` under `R1=±9, R3=0..1`; `back-1` without `[x-1, x]` windowing unsettled `x`; stale `gainsKnown` broke `1-c` `auto` -> findings.
- next: implement `skin.candidates(game, type, x)` (`{ ids, tuples }`) + `cards.js` in `prototype/1/1-e` (`plan 0.2` step 1) to unblock `plan 1.1` Journey skins.

## engine.3a — experimental alternatives: 1-c A/B/C
- changed: `playground/engines/e1c.js` — feature; three adapters over the real 1-c rng/models/model-a/b/c sources: shared flat controls (integer 1st, 0.25-step 2nd from x>=5, 0.05-step 3rd from x>=9, tolerance 0.05), exact witness replay, model-B counterfactual influences with the interaction remainder folded into the 3rd channel, probe-measured fit (per-point response surface, landing-candidate pruning, 1st-suffix re-deriving coordinate sweeps), yields per point and coordinate.
- changed: `index.html`, `playground/registry.js` — feature; load the 1-c native sources and the adapter, three more catalogue entries (6 total). help.js stays unloaded: its descent is private and its multistart uses unseeded Math.random.
- changed: `playground/test/load.js`, `test/contract.js`, `test/browser.js` — validation; per-engine determinism, native target equivalence incl. the masked sparse witness, unlock availability, all 7 masks with from-zero determinism, human fit, solver witness guard, mixed-evaluate equivalence, causality, cooperative yields, engine-switch round trip, browser 1-c section (steps, locked cells, sparse count, reveal/apply).
- changed: `playground/contract.md`, `findings-pitfalls-skills.md` — 1-c fit semantics (probe-measured surfaces, suffix re-derivation, best-effort wording) and reusable pitfalls.
- validation: `npm test` pass — contract sessions=377 fits=138 max_generation_ms=653.7 max_fit_ms=3102.5 (worst: 1-c mask without the 1st on model A); browser file/HTTP boot, page_errors=0 external_requests=0.
- measurement: full-mask auto fit reaches max |Δ| 0.13–1.85 across seeds/models against a 0.05 tolerance; fits bounded 0.8–1.4 s (models A/C) and ~45 ms (B). The stepped-grid search class does not certify this lattice space; 1-c's own difficulty check is approximate and its "Auto all" snaps to the stored solution when the search misses — the adapter reports the actual error instead.
- decision: candidates are pruned from a 6-compute measured local surface (exact for all three models, bilinear cross terms included) and every surviving candidate is scored by a native compute; no adapter-side response matrices (that would be a simulation copy). Native compute cost dominates: 87 µs per model-A compute vs 1 µs for B.
- decision: subpoints offered for 1-c (unlike 1-e) because the adapter-owned search enforces unlock∩mask during enumeration; sparse targets are rebuilt from the masked witness.
- decision: abandoned after measurement — beam search over (2nd, 3rd) ranked by one-step or zeroed-future suffix feasibility (both blind or perverse for the trend-shaping 2nd) and plain coordinate descent on pre-snap distance; coordinate descent with full-suffix re-derivation won on quality per budget.
- next: engine.3b — qwen adapter. Name audit: its game.js declares top-level `const N`, `const TOL` and `function generatePuzzle`, which collide with 1-a's globals (const redeclaration SyntaxError; function shadowing would break the 1-a adapter) — decide rename-in-prototype vs isolated load before adapting; generation uses unseeded Math.random and needs a determinism story.

## engine.2 — shared 1-e spine
- changed: `playground/engines/e1e.js` — feature; adapter over the real 1-e rng/sim/level/solver/skin-debug: flat controls (4 per point, 1-based types mapped to 0-based), availability from unlock windows, evaluate via levelApplyAll, fit drives solverBest/solverHumanPoint point-wise with yields.
- changed: `index.html`, `playground/registry.js` — feature; load 1-e native sources and the adapter, third catalogue entry.
- changed: `playground/test/load.js`, `test/contract.js`, `test/browser.js` — validation; 1-e contract section (determinism, witness replay, 7 masks, human, causality, cooperative yields, witness guard) and browser engine-switch section.
- changed: `playground/contract.md` — 1-e semantics: flat mapping, unlock windows, point-wise solver, experimental evidence, no subpoints.
- audit: 1-e call graph (rng/sim/level/solver/skin + turn helpers) — turn helpers are debug progression UI, not level math; classic-script global-name VM audit clean (only the pre-existing byte-identical mulberry32 duplicate).
- validation: `npm test` pass — contract sessions=337 fits=114 max_generation_ms=435.0 max_fit_ms=1938.4 (worst fit is the 1-b contract-only sparse sweep cap); browser 1-e section, page_errors=0 external_requests=0.
- decision: subpoints not offered — 1-e's 3rd type is a damp+trim pair and the native solver enforces availability only through unlock windows, so the 30% mask cannot be enforced during enumeration without changing the prototype.
- decision: base mode 'flat' (prototype toolbar default); fit re-quantizes Float32 ctrl-buffer reads through the prototype's ctrlValue/ctrlSteps so grid values stay in range.
- decision: human strategy drives the native playthrough over all open types (the prototype solver has no mask); the UI offers it with the full mask only.
- pitfalls: Float32Array control buffers read back with float32 noise (0.3 → 0.3000000119); re-quantize on copy-back. full note in findings.
- next: engine.3 — experimental alternatives (1-c A/B/C, qwen), one at a time with contract tests.

## gui.2 — full-width chart fitting
- changed: `playground/gui-chart.js` — fix; chart dx stretches to the viewport width, floored by DX_MIN and by the per-point slider-row width (colW / point gap) so columns never overlap; right pad = half colW + chart margin. `playground/gui-grid.js` — columns take the geometry colW.
- changed: `playground/test/browser.js` — validation; responsive width expectation 1796px → 1881px at a 390px viewport.
- changed: `findings-pitfalls-skills.md` — note on sampling-density-tuned caps and column-width floors.
- validation: `npm test` pass — contract sessions=337 fits=114 max_generation_ms=435.0 max_fit_ms=1938.4; browser responsive=1, page_errors=0 external_requests=0.
- measurement: 1440px viewport — 1-a canvas 1358px, column spacing 113px (was 300px / 20px, columns overlapping); 1-b 12pts 1358px, 24pts 1881px; 1-e (4 controls/point) 2360px, columns 97px with 8px slider gaps, scrolling as designed.
- decision: no dx cap — the 20px cap was tuned for 1-b's dense N=48…144 and crushed 1-a's N=12 into a 300px sliver; fill the viewport, floor at DX_MIN and the column width, let dense levels scroll.
- pitfalls: a spacing cap tuned for one engine's sample density breaks another engine's layout; the spacing floor must come from the per-point control count, not a fixed constant, or multi-control engines' sliders collide. full note in findings.
- next: engine.2 — audit the 1-e dependency call graph (rng/sim/skin/solver/level) and adapt multichannel controls behind the flat contract.

## engine.1 — 1-a adapter and engine switching
- changed: `playground/engines/e1a.js`, `index.html`, `registry.js` — feature; native 1-a adapter with stepped fitting and heuristic evidence, prototype game sources loaded, second registry entry.
- changed: `playground/session.js`, `gui-toolbar.js`, `gui-slider.js` — feature; capability-driven config sanitize and option controls, float-step quantization at the slider.
- changed: `playground/test/load.js`, `test/contract.js`, `test/browser.js` — validation; both engines in one contract suite, browser engine-switch round trip.
- changed: `contract.md`, `plan §8`, `findings` — rounding-bound witness replay, 1-a fit semantics, redeclaration/float-step lessons.
- review: plan rewrite (3b07342) checked against the pre-rewrite plan — substantive corrections kept (scoped evidence, sparse-before-target, flat contract); fixed "integer controls" message leak and 1-b-only help text in place.
- validation: `node --check` touched files; `npm test` pass — contract sessions=322 fits=106 max_generation_ms=339.8 max_fit_ms=1659.7; browser file/HTTP boot, switching, page_errors=0 external_requests=0.
- decision: dense levels keep the native generator's rounded target so its own checks describe exactly that target; only the subpoints retarget recomputes the three checks (+165 ms, masked creates only).
- decision: 1-a fit derives the 1st from the prefix residual via the engine's 1:1 kernel, never from the witness; refinement sweeps stop on meaningful SSE improvement (1e-7), cap 16.
- measurement: worst contract fit 1.66 s is the mask ①+② sparse case (impossible target, full sweep cap); playable masks ≤0.45 s, human ≤0.21 s; every sweep and construction step yields.
- pitfalls: duplicate function declarations load-order-wins; float-grid descent needs a real convergence threshold — full notes in findings.
- next: engine.2 — audit the 1-e dependency call graph (rng/sim/skin/solver/level) and adapt multichannel controls behind the flat contract.

## review.1 — plan-playground
- changed: `plan-playground.md` — design; 1-b-first delivery, flat controls, scoped evidence, async fitting and validation gates.
- changed: `playground/contract.md` — stable adapter/session specification and constrained fitting semantics.
- review: both comparison reports overstated certification: 1-e rates are experimental, and 1-b's searches exclude only 1st and 1st+2nd, not every pair or duplicate solutions.
- decision: construct sparse targets from masked witnesses; recompute subset evidence instead of disabling inputs against an old target.
- decision: retain native tasks; a shared seed is reproducibility, not equal difficulty between different engines.
- next: use a second, genuinely different engine to validate the contract before integrating multichannel 1-e.

## gui.1 — root 1-b vertical slice
- changed: `index.html`, `playground/style.css` — feature; root host, aligned scrolling plots/vertical controls, compact toolbar and responsive layout.
- changed: `playground/engines/e1b.js`, `subpoints.js`, `registry.js` — feature; real native math adapter, deterministic availability, current-target proof status and runnable catalogue.
- changed: `playground/gui-*.js`, `colors.js` — feature; fixed-scale chart, loss/readouts, accessible stepped controls, solution ghosts, stats and evidence.
- changed: `playground/session.js`, `main.js` — feature; lifecycle/actions, guarded async fitting and composition-only boot.
- changed: `playground/test/*`, `package*.json` — validation; HTML-derived VM contract suite and real Chromium file/HTTP browser smoke, dev-only dependencies.
- changed: `AGENTS.md`, `README.md`, `.gitignore`, `findings-pitfalls-skills.md` — ownership, run/test instructions, scratch exclusion and reusable findings.
- validation: `node --check` all new JS at checkpoints; `npm test` pass; `git diff --check` pass; no prototype source changes.
- validation: 306 sessions, 90 primary fit cases; native equivalence, witnesses, determinism, locked/masked values, causal effects, human parity, capped evidence and no solver access to witnesses.
- validation: real Chromium keyboard/pointer, file/HTTP boot, seed/stage/task/sparsity, all masks, reset/reveal/apply, resize/scroll alignment and cooperative fitting; page_errors=0 external_requests=0. Wide/narrow screenshots reviewed.
- measurement: final Node run max_generation_ms=4.8 max_fit_ms=372.6 without scheduling; browser path yields after segments/sweeps and heartbeat regression passes.
- decision: constrained left-to-right search plus at most 16 refinement sweeps avoids solving through unavailable filters; no stored-solution optimizer starts. Promise scheduler keeps file:// support without worker script loading.
- pitfalls: circled-number glyphs were absent in minimal browser fonts; CSS circles with ASCII digits preserve labels without vendoring a font.
- next: engine.1 — add 1-a and capability-driven option menus; verify engine-switch round trips. Then engine.2 — audit and adapt actual 1-e dependencies. Touch-device feel remains a manual check.

## engine.3b — qwen adapter (Q3_ namespace, real source)
- changed: `prototype/1/2-qwen-3.8-max/src/game/game.js` — decision from `archive/2026-12-04-engine.3b-name-audit.md`: every top-level binding renamed to the `Q3_` prefix (N/WIN/UNLOCK2/UNLOCK3/TOL/SLOPE/WAMP/WFRQ/K1DECAY/BETA_K/zero/computeCurves/computeNo3/metrics/autoFit/clamp/generatePuzzle/rint) and `generatePuzzle(rng = Math.random)` seeded so the shared classic-script context stays collision-free with 1-a's `N`/`TOL`/`R1‑R3`/`generatePuzzle`. 10 `Math.random()` sites plus `rint` now use the passed `rng`. `module.exports` keys also prefixed.
- changed: `prototype/1/2-qwen-3.8-max/src/{app,components/chart,components/overview,components/sliders}.js` — blast-radius reference updates to the `Q3_` names so the qwen prototype keeps running (behavior unchanged beyond the rename).
- new: `playground/engines/eqwen.js` — adapter that loads the real qwen math; flat 40-point controls (1st −3…3 step 1, 2nd −3…3 step 0.1 from x≥5, 3rd 0…0.8 step 0.05 from x≥9); subpoints keeps a seeded 30% of eligible 3rd points (x≥9 → 31 eligible → 9) and rebuilds the target from the masked witness; evidence maps qwen's six subset `autoFit` checks onto contract masks 1/2/4/3/5/6 and states construction-exact witness, "not a proof of impossibility". Fit is a faithful greedy left-to-right port of qwen's `autoFit` over the masked/availability-filtered space, from-zero, witness-free, yields per point, human = 1 round / auto = 2 rounds.
- changed: `index.html` (load qwen `game.js` as native math, then `eqwen.js` after `e1c.js`), `registry.js` (`playgroundQwen` added), `test/load.js` (engines + `oneQwen*` native helpers), `test/contract.js` (dedicated qwen block), `test/browser.js` (7th engine option + qwen interaction block).
- decision: the contract requires `sum(influence) === result − base`. qwen's native `inf3` is a counterfactual `result − no3` buffer (uses the undamped 2nd), so it is not additive when the 3rd damps the 2nd; the adapter maps influence[2] to the additive residual `result − base − inf1 − inf2` (still "3rd's net effect", explicitly allowed as an interaction correction). The qwen prototype's own chart keeps the native `inf3`.
- correction: qwen's `autoFit` 2nd branch computes `target[x+L]` with `L = max(1, min(5, N−1−x))`, so at `x = N−1` `x+L = N` is out of bounds → `NaN` for `a2[N−1]`. Fixed in both `game.js` `Q3_autoFit` and `eqwen.js` (skip the final point, which has no future to influence). Verified no non-finite controls across all seven masks.
- correction: qwen's 3rd type is intentionally non-local (it damps every earlier 2nd via `env[p < own]` and smooths from its own point), so with other controls zero it is inert and does not satisfy the point-locality assertion used for 1-b/1-a/1-c. The qwen contract block asserts locality only for types 0/1 and adds a functional check that the 3rd measurably reshapes a 1st+2nd curve; it does not claim point-locality for type 2.
- validation: `node --check` all touched JS; `npm test` contract suite passes (`contract_pass=1`, sessions=393 fits=146 max_generation_ms=796.8 max_fit_ms=3269.3) covering determinism per seed, exact witness replay, all seven masks, subpoints count = max(1, round(0.3·31)) = 9, from-zero fit, human, cooperative/synchronous equality (yields ≥ 40), witness-read guard, influence invariant and causal effects for types 0/1. Browser smoke updated for qwen but not run here (no Chromium in sandbox).

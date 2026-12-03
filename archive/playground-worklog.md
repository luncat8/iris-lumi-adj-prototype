# Playground worklog

## gui.2 — full-width chart fitting
- changed: `playground/gui-chart.js` — fix; chart dx stretches to the viewport width (DX_MIN floor only, no dx cap), right pad now covers half a 74px grid column so the last column fits.
- changed: `playground/test/browser.js` — validation; responsive width expectation 1796px → 1836px at a 390px viewport.
- changed: `findings-pitfalls-skills.md` — note on sampling-density-tuned caps and half-column right padding.
- validation: `npm test` pass — contract sessions=322 fits=106 max_generation_ms=400.9 max_fit_ms=1547.5; browser responsive=1, page_errors=0 external_requests=0.
- measurement: 1440px viewport — 1-a canvas 1358px, column spacing 113px (was 300px / 20px, columns overlapping); 1-b 12pts 1358px, 24pts 1836px scrolling as designed.
- decision: no dx cap — the 20px cap was tuned for 1-b's dense N=48…144 and crushed 1-a's N=12 into a 300px sliver; fill the viewport, floor at DX_MIN, let dense levels scroll.
- pitfalls: a spacing cap tuned for one engine's sample density breaks another engine's layout; the right pad must include half a grid column, or the last column overflows the scroll viewport. full note in findings.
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

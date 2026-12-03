# Playground worklog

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

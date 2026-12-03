# playground.1 — best-of switchable engine playground

plan: plan-playground.md

changed:
- plan-playground.md — rewrote contract (controls array, gridXs, session API), loading strategy, manual pass list, settled decisions.
- index.html — playground host + load order (1-e/1-b/1-c/2-qwen real modules + adapters + gui).
- playground/colors.js, subpoints.js — loss palette; seeded type-3 availability mask.
- playground/engines/e1e.js — wraps 1-e real sim/solver/level/skin-debug.
- playground/engines/e1a.js — ports 1-a impulse/wave/stabilizer math (collides with 2-qwen on N/TOL/generatePuzzle).
- playground/engines/e1b.js — wraps 1-b real model.js, K=4 (N=24).
- playground/engines/e1c.js — wraps 1-c models A/B/C as three entries.
- playground/engines/eqwen.js — wraps 2-qwen real game.js (N=40), seeded generation.
- playground/engines/eclaude.js — ports 2-claude inline sketch.
- playground/gui-chart.js, gui-grid.js, gui-toolbar.js, registry.js, main.js — shared GUI + composer.
- playground/test/smoke.js, playground/test/dom_smoke.js, playground/experiments/load.js — L1 smokes.

validation:
- L0 node --check on all 15 playground files: pass.
- L1 node playground/test/smoke.js: 33 checks, fails=0 (all 8 engines generate/evaluate/autoFit/solution/subpoints; solution reproduces target within tol; subpoints reproducible per seed).
- L1 node playground/test/dom_smoke.js: 7 checks, fails=0 (boot, toolbar, slider edit, engine switch, subpoints, curve toggles, seed).

decisions and why:
- contract uses a controls array (not one-per-type): 1-e's debug skin has two type-3 sliders; a type may carry several.
- gridXs separate from N: 1-b places controls every S=6 steps over an N=K·S curve; chart plots N, grid renders gridXs.length columns.
- session-based API (generate/evaluate/autoFit/setValue): matches every prototype's persistent-buffer model; avoids passing target/base per call.
- load 1-e/1-b/1-c/2-qwen directly (uniquely-prefixed globals); port 1-a and 2-claude (1-a collides with 2-qwen on N/TOL/generatePuzzle; 2-claude is inline). prototypes untouched.
- 1-b K=4 -> N=24, matches 1-e's length; makeLevel 1ms, bestFit 56ms, proofs complete.
- hover redraws only the chart (cached evaluate), not the grid, to avoid per-mousemove churn.

pitfalls:
- 2-qwen/2-claude controls are plain Arrays (not Float64Array): showSolution copies by slice, not .set.
- five adapters shared an identical top-level rangeArr (global collision pattern): inlined as Array.from to remove the shared global.

next step suggestion:
- run the manual pass list (plan-playground.md section 12) in a browser; then start 1-e skin work (plan 1.1 gold/photo) which reuses the playground's 1-e engine.

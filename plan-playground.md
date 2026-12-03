# plan-playground — best-of switchable engine playground

## 1. goal

A single page at the repo root that lets us switch between the candidate curve engines
(1-a, 1-b, 1-c A/B/C, 1-e, 2-qwen, 2-claude) and play/compare them on the same
curve-matching task, behind one shared GUI built from the best bits of each prototype.

It must stay compatible with the next development step (implementing gameplay example
skins — gold/photo/petri/lumi — on 1-e): the playground never forks 1-e's engine, and
its GUI is engine-agnostic and separate from the skin layer.

## 2. principles (from the request)

- **Switchable engines.** One `<select>` swaps the active engine; the same chart +
  slider grid + toolbar drive all of them.
- **Not every engine must be 100% verifiable.** Each engine carries a `verifiable` flag
  and a one-line `diligence` note. Engines without a formal proof are kept *to play and
  compare* — we never claim a non-certified engine is uniquely solvable. When a config
  (e.g. subpoints) defeats the proof, the badge flips to "not guaranteed for current config".
- **One shared GUI, best-of.** Base layout/GUI from 1-b (wave feel, slider+chart layout);
  add 1-a's color-loss numbers beside sliders and its per-point numeric readout (e.g. the
  x=0 → −1.5 marker); 1-c's per-point loss color bars; 2-claude's compact buttons + clean
  palette; 1-e's full auto-solve suite.
- **Subpoints (from 1-b idea).** Adjustments need not exist at every x. Each engine keeps
  its natural unlock windows; a "subpoints" toggle randomly disables the 3rd-adj at ~70% of
  its window points (only ~30% usable), seeded per level so it is reproducible.
- **1-e is the spine.** The playground's 1-e adapter loads 1-e's *real* sim/solver/level
  modules; the other adapters wrap their prototypes behind a common contract and are
  explicitly experimental. Non-certified engines are retained on purpose: a given game
  example (petri's 3-channel feel, lumi's breeding, …) may fit one engine's math better,
  and the playground is where we discover that.

## 3. common engine contract (what makes them switchable)

Every engine is wrapped by an adapter exposing:

```
Engine = {
  id, title,
  verifiable: bool,            // has a formal/experimental proof of "needs all 3 types"
  diligence: string,           // one line: how the solvable-uniquely claim was (or wasn't) made
  N,                           // number of points
  types: ['1st','2nd','3rd'],
  // per type: range, step, and an availability fn point->bool (window + subpoints)
  controls: {
    '1st':  { min, max, step, avail(x) },
    '2nd':  { ... },
    '3rd':  { ... },
  },
  baseModes: ['flat','random'],
  generate(seed, opts) -> { base, target, solution, checks? },   // checks optional
  evaluate(controls, base) -> { result:[..], infl?:{c1,c2,c3} },
  autoFit(mask, target, base) -> controls,   // mask in {1,2,3}; best-effort for some
  lossColor(err) -> css color,               // shared util; engine may override tol
}
```

- `autoFit` may be heuristic (2-qwen, 2-claude, 1-c) or solver-based (1-a checks, 1-b prove,
  1-e solver). The toolbar shows the same buttons for every engine; for non-verifiable ones
  they are labelled "best-effort".
- `avail(x)` lets 1-b keep its sparse S-spaced points and lets subpoints cut the 3rd to 30%.

## 4. file layout (root; classic scripts; file://-friendly; no build)

```
index.html                     playground host: engine <select>, toolbar, chart, grid, badge
playground/
  contract.md                  the Engine contract (section 3) as a stable spec
  registry.js                  engine list + load order; owns the active-engine switch
  colors.js                    loss palette (from 2-claude) + tol-based lossColor
  subpoints.js                 availability-mask generator (3rd @ random 30%); seeded
  gui-chart.js                 canvas: target/current + influence lines + per-point loss bars
  gui-grid.js                  slider columns; locked cells; 1-a color-loss numbers beside each
  gui-toolbar.js               compact buttons (2-claude) + auto suite (1-e) + engine/seed/badge
  main.js                      composer: $, shared state, boot tail, wires engine <-> gui
  engines/
    e1e.js                     adapter -> loads prototype/1/1-e sim+solver+level (real modules)
    e1a.js                     adapter -> prototype/1/1-a model+generator
    e1b.js                     adapter -> prototype/1/1-b model (prove/makeLevel)
    e1c.js                     adapter -> prototype/1/1-c models A/B/C (3 registry entries)
    eqwen.js                   adapter -> prototype/1/2-qwen-3.8-max game.js
    eclaude.js                 adapter -> 2-claude-opus-5.5-low.html (extracted script)
```

Load order in index.html: colors, subpoints, each engine adapter, gui-*, registry, main.
All classic `<script>` tags; each file keeps the AGENTS header; `module.exports` guard kept
so adapters can still be node-tested. No new globals that collide with element ids.

## 5. GUI composition (best-of)

- **Chart (gui-chart.js):** target line + current line (color-coded by loss per segment);
  toggleable influence lines c1/c2/c3; a thin loss bar under each x (1-c idea). Clean palette
  from 2-claude (target neutral, current blue, 1st/2nd/3rd distinct, green→yellow→red loss).
  Per-point numeric readout (1-a's x=0 → −1.5 style labels) on hover/selection.
- **Slider grid (gui-grid.js):** one column per x, rows = 1st/2nd/3rd. Locked / out-of-window
  / subpoint-disabled cells greyed and uneditable (1-b style). Beside each editable slider, a
  small signed color-loss number (1-a idea) showing that control's contribution to |err| at x.
- **Toolbar (gui-toolbar.js):** compact buttons (2-claude): new, reset, show solution. Auto-solve
  suite from 1-e: `[1st][2nd][3rd][1+2][1+3][2+3][all][human-like]`. Engine `<select>`, seed
  field, base-mode toggle, subpoints toggle, and a **verifiability badge** (green "certified:
  needs all 3" / amber "best-effort, not guaranteed").
- **Badge** text comes from `engine.diligence`.

## 6. subpoints spec

- Toggle in toolbar. When on, for the 3rd type only: take its availability set (window), shuffle
  by level seed, keep the first ~30% as usable, mark the rest disabled. Reproducible: same seed
  → same disabled points.
- Generalize: `controls['3rd'].avail(x)` returns false for disabled points. The grid shows them
  locked; autoFit skips them; evaluate is unchanged (control stays 0 there).
- Effect on verifiability: for certified engines this defeats the proof, so badge →
  "not guaranteed for current config (subpoints on)". Non-certified engines unaffected in labelling.
- Why: matches "some adjustments may not be available each point" and 1-b's subpoints idea; also
  makes 3rd feel like a scarce resource (good for later gameplay).

## 7. compatibility with next development (skins)

- The playground is a **debug/comparison tool**, separate from the **game** (1-e skins). They
  share only 1-e's engine source via e1e.js (which `<script src>`s the real sim/solver/level).
  Improvements to 1-e's engine automatically appear in the playground.
- The playground GUI is NOT the skin renderer. When gameplay skins (gold/photo/petri/lumi) are
  built per plan 1.1 / 1.3 / 1.4 / 1.5, they live in 1-e/ and run under 1-e's own turn flow;
  the playground can later add a "skin" column that points e1e at a skin, but that is optional
  future work and not required for this plan.
- Other engines (1-a/b/c/qwen/claude) are alternatives kept for comparison only; none of them
  block skin work.

## 8. implementation steps (one file per commit; classic scripts)

1. `playground/contract.md` + `colors.js` + `subpoints.js` (pure, no DOM deps). L0 node --check.
2. `engines/e1e.js`: wrap 1-e's real modules (load only sim.js, solver.js, level.js, rng.js,
   skin-debug.js — NOT the gui files). Build a minimal `game` object, reuse `levelStart` /
   `levelApplyAll` / `solverAuto` / `solverHuman`. Smoke in node if feasible.
3. `gui-chart.js`, `gui-grid.js`, `gui-toolbar.js`, `registry.js`, `main.js`, `index.html` —
   first visual with 1-e only. Manual pass: switch types, auto buttons, loss colors, show solution.
4. Add `e1a.js`, `e1b.js`, `e1c.js`, `eqwen.js`, `eclaude.js` one at a time; each passes an L1
   smoke (boot + new level + each auto button, no throw) before the next.
5. Subpoints toggle: wire into registry + grid + badge. Verify reproducible per seed.
6. Badge/diligence strings per engine; mark non-certified.
7. Worklog + findings entry; update root README run instructions.

## 9. engine roles & diligence (proposed)

| engine | role in playground | verifiable | diligence |
|---|---|---|---|
| 1-e | spine; canonical, most up to date; full auto suite + human-like | yes | solver + human experiments (solvable=0.94, human=0.88) |
| 1-b | preferred feel/math + base GUI; sparse S-spaced points | yes | exhaustive DFS proof (only-1 & 1+2 proven impossible; all-3 solvable) |
| 1-a | optional engine; strong stabilizer type-3; color-loss numbers | partial | heuristic checks (only-1 / 1+2 / 1+3), not a formal proof |
| 1-c·A / ·B / ·C | three comparison engines (additive / damping / precision) | no | design harness; no certification |
| 2-qwen | new engine to compare; long N=40 windowed | no | best-effort auto-fit filter, not certified |
| 2-claude | compact buttons + clean palette reference | no | best-effort auto-fit, not certified |

## 10. open questions / decisions to confirm

- **Load 1-e's real modules vs copy:** recommend `<script src>` the real files so engine work
  stays shared (no fork). Confirm.
- **1-c as 3 engines or 1 sub-menu:** recommend 3 registry entries (1-c·A, 1-c·B, 1-c·C) so they
  compare on equal footing.
- **Subpoints scope:** 3rd-only for now (as requested); later extend per-type if a game wants it.
- **Root index.html vs subfolder:** root as requested; prototypes stay under prototype/ untouched.
- **Badge wording:** "certified (exhaustive proof)" for 1-b, "certified (solver+human experiments)"
  for 1-e, "heuristic checks" for 1-a, "best-effort, not certified" for 1-c/qwen/claude.

# plan-playground — best-of switchable engine playground

## 1. goal

A single page at the repo root that switches between the candidate curve engines
(1-a, 1-b, 1-c A/B/C, 1-e, 2-qwen, 2-claude) and plays/compares them on the same
curve-matching task, behind one shared GUI built from the best bits of each prototype.

It stays compatible with the next development step (gameplay example skins —
gold/photo/petri/lumi — on 1-e): the playground never forks 1-e's engine, and its GUI
is engine-agnostic and separate from the skin layer.

## 2. principles (from the request)

- **Switchable engines.** One `<select>` swaps the active engine; the same chart +
  slider grid + toolbar drive all of them.
- **Not every engine must be 100% verifiable.** Each engine carries a `verifiable`
  flag and a one-line `diligence` note. Engines without a formal proof are kept *to
  play and compare* — a non-certified engine is never claimed to be uniquely solvable.
  When a config (subpoints) defeats the proof, the badge flips to "not guaranteed
  for current config".
- **One shared GUI, best-of.** Base layout from 1-b (wave feel, slider+chart); 1-a's
  color-loss numbers beside sliders and per-point numeric readout; 1-c's per-point
  loss color bars; 2-claude's compact buttons + clean palette; 1-e's full auto suite.
- **Subpoints (from 1-b).** Adjustments need not exist at every point. A "subpoints"
  toggle cuts the 3rd type to ~30% usable points, seeded per level so it is
  reproducible.
- **1-e is the spine.** The playground's 1-e adapter uses 1-e's *real* sim/solver/
  level modules; the other adapters wrap their prototypes behind the common contract
  and are explicitly experimental. Non-certified engines are retained on purpose: a
  given game example may fit one engine's math better, and the playground is where we
  discover that.

## 3. common engine contract (what makes them switchable)

Every engine is an adapter exposing:

```
Engine = {
  id, title,
  verifiable: bool,            // has a formal/experimental proof of "needs all 3 types"
  diligence: string,           // one line: how the solvable-uniquely claim was (or wasn't) made
  tol: number,                 // win threshold: |current - target| <= tol counts as solved
  baseModes: [..],             // options for the base-mode select (empty = select hidden)

  N,                           // curve points (set by generate)
  C,                           // channels (v1: C = 1)
  gridXs: [x..],               // x indices where controls sit (slider columns); set by generate
  controls: [                  // one row per control; set by generate
    { id, type, label, min, max, step, def, avail(i) },   // i = column index into gridXs
  ],

  session,                     // { target, base, controls, solution, ...native }; set by generate
  generate(seed, baseMode) -> this,
  evaluate() -> { result, infl: { c1, c2, c3 } },   // recompute from session.controls

  setValue(id, i, v),          // set one control value at column i (snapped to step)
  getValues() -> { id: array },
  resetControls(),             // every control to its def
  showSolution(),              // copy session.solution into controls
  autoFit(mask) -> { solved, maxErr },   // mask bits 1=1st 2=2nd 4=3rd; best-effort for some
  humanLike() -> { solved, maxErr },     // 1-e: real playthrough; others: autoFit(all)
  setSubpoints(on),            // toggle the seeded type-3 availability mask
}
```

Notes:

- `controls` is an **array**, not one-per-type: 1-e's debug skin has two type-3
  controls (damp + trim), so a type may carry several sliders. `avail(i)` is per
  control and column.
- `gridXs` is separate from `N`: 1-b places controls every S=6 steps (K columns) over
  an N=K·S curve; the others place one control per curve point. The chart plots all N
  points, the grid renders `gridXs.length` columns.
- `session` is built once by `generate` and mutated by `setValue`/`autoFit`/
  `showSolution`; `evaluate` always reflects `session.controls`. This matches every
  prototype's persistent-buffer model and avoids passing target/base on every call.
- `autoFit` may be solver-based (1-e, 1-b) or greedy/heuristic (1-a, 1-c, 2-qwen,
  2-claude). The toolbar shows the same buttons for every engine; non-certified ones
  are labelled best-effort via the badge.
- `lossColor` is a shared display util in `colors.js` (normalized by `engine.tol`);
  engines do not carry it.

## 4. loading strategy (why some engines are ported, not script-loaded)

Classic scripts share one global scope. 1-a and 2-qwen both define the globals `N`,
`TOL`, and `generatePuzzle`, and their functions reference those names at call time —
loading both raw would let the later one silently corrupt the earlier. 1-e, 1-b, 1-c,
and 2-qwen use uniquely-prefixed or non-colliding globals, so they load directly.

- **Load directly (real modules, no fork):** 1-e core (`rng, sim, level, solver,
  skin-debug`), 1-b `model.js`, 1-c (`rng, model-a, model-b, model-c, models`),
  2-qwen `game.js`.
- **Port into the adapter:** 1-a (collides with 2-qwen on `N`/`TOL`/`generatePuzzle`)
  and 2-claude (inline sketch, not a loadable module). The ports are faithful copies of
  the prototype math; the prototypes themselves stay untouched.

`index.html` lists the load order; the 1-e core scripts are listed there (not loaded
by the adapter) so the same files work under `file://` and under the node vm loader.

## 5. file layout (root; classic scripts; file://-friendly; no build)

```
index.html                     playground host: engine <select>, toolbar, chart, grid, badge
playground/
  contract.md                  the Engine contract (section 3) as a stable spec
  files.md                     ownership map for the playground
  colors.js                    loss palette + curve colours (shared display util)
  subpoints.js                 seeded availability mask (3rd @ ~30% usable)
  engines/
    e1e.js                     adapter -> 1-e real sim/solver/level/skin-debug
    e1a.js                     adapter -> ported 1-a model (impulse / wave / stabilizer)
    e1b.js                     adapter -> 1-b real model.js (proof oracle)
    e1c.js                     adapter -> 1-c models A/B/C (3 registry entries)
    eqwen.js                   adapter -> 2-qwen real game.js (long N=40)
    eclaude.js                 adapter -> ported 2-claude sketch
  gui-chart.js                 canvas: target/current + influence lines + per-point loss bars + hover readout
  gui-grid.js                  slider columns; locked cells; color-loss value readout
  gui-toolbar.js               compact buttons + auto suite + engine/seed/base/subpoints/badge/status
  registry.js                  engine list + active-engine switch
  main.js                      composer: $, shared state, boot tail, wires engine <-> gui
  experiments/load.js          loads page scripts into one node vm context (for smoke)
  test/smoke.js                L1 smoke: every engine generate/evaluate/autoFit/solution
```

Load order in `index.html`: colors, subpoints, the directly-loaded prototype modules,
each engine adapter, gui-chart, gui-grid, gui-toolbar, registry, main. All classic
`<script>` tags; each file keeps the AGENTS header; `module.exports` guards kept so
adapters stay node-testable. No new globals that collide with element ids.

## 6. GUI composition (best-of)

- **Chart (gui-chart.js):** target line + current line (color-coded by loss per
  segment); toggleable influence lines c1/c2/c3; a thin loss bar under each x (1-c
  idea). Clean palette from 2-claude (target neutral, current blue, 1st/2nd/3rd
  distinct, green→yellow→red loss). Per-point numeric readout (1-a's x=0 → −1.5
  style) on hover.
- **Slider grid (gui-grid.js):** one column per `gridXs` entry, rows = `controls`.
  Locked / out-of-window / subpoint-disabled cells greyed and uneditable (1-b style).
  Beside each slider, a small value readout colored by that point's loss (1-a idea).
- **Toolbar (gui-toolbar.js):** compact buttons (2-claude): new, reset, show solution.
  Auto-solve suite from 1-e: `[1st][2nd][3rd][1+2][1+3][2+3][all][human-like]`.
  Engine `<select>`, seed field, base-mode select (hidden when `baseModes` is empty),
  subpoints toggle, curve toggles, and a **verifiability badge**.
- **Badge** text: green "certified" / amber "best-effort, not certified"; flips to
  "not guaranteed (subpoints on)" for certified engines when subpoints is on. The
  `diligence` line is shown as the badge tooltip.

## 7. subpoints spec

- Toggle in toolbar. When on, for the 3rd type only: take its availability set
  (`gridXs`), shuffle by a seed derived from the level seed, keep the first ~30% as
  usable, mark the rest disabled. Reproducible: same seed → same disabled points.
- `controls['3rd'].avail(i)` returns false for disabled columns. The grid shows them
  locked; `autoFit` skips them (control stays at def there); `evaluate` is unchanged.
- Effect on verifiability: for certified engines this defeats the proof, so the badge
  flips. Non-certified engines are unaffected in labelling.
- Why: matches "some adjustments may not be available each point" and 1-b's subpoints
  idea; also makes 3rd feel like a scarce resource (good for later gameplay).

## 8. compatibility with next development (skins)

- The playground is a **debug/comparison tool**, separate from the **game** (1-e
  skins). They share only 1-e's engine source, loaded directly by `index.html`.
  Improvements to 1-e's engine automatically appear in the playground.
- The playground GUI is NOT the skin renderer. Gameplay skins (gold/photo/petri/lumi)
  live in `1-e/` under 1-e's own turn flow; the playground can later add a "skin"
  column that points e1e at a skin, but that is optional future work.
- Other engines are alternatives kept for comparison only; none block skin work.

## 9. engine roles & diligence

| engine | role in playground | verifiable | diligence |
|---|---|---|---|
| 1-e | spine; canonical; full auto suite + human-like | yes | solver + human experiments (solvable 0.94, human 0.88) |
| 1-b | proof oracle; sparse S-spaced points (K=4, N=24) | yes | exhaustive DFS proof (only-1 & 1+2 impossible; all-3 solvable) |
| 1-a | optional; stabilizer type-3; color-loss numbers | partial | heuristic checks (only-1 / 1+2 / 1+3), not a formal proof |
| 1-c·A / ·B / ·C | three comparison engines (additive / damping / precision) | no | design harness; no certification |
| 2-qwen | long N=40 windowed comparison | no | best-effort auto-fit filter, not certified |
| 2-claude | compact buttons + clean palette reference | no | best-effort auto-fit, not certified |

## 10. settled decisions

- **1-e integration:** load the real modules via `index.html` `<script src>` (no
  fork); e1e.js wraps them. Confirmed.
- **1-c as 3 engines:** three registry entries (1-c·A, 1-c·B, 1-c·C) so they compare
  on equal footing. Confirmed.
- **Subpoints scope:** 3rd-only for now; extendable per-type later. Confirmed.
- **Root index.html:** root as requested; prototypes stay under `prototype/` untouched.
- **Badge wording:** "certified" for 1-b/1-e, "heuristic checks" noted in diligence for
  1-a, "best-effort, not certified" for 1-c/qwen/claude; flips to "not guaranteed
  (subpoints on)" when subpoints is on and the engine is certified.

## 11. implementation steps (one file per commit; classic scripts)

1. `playground/contract.md` + `colors.js` + `subpoints.js` (pure, no DOM deps). L0.
2. `engines/e1e.js`: wrap 1-e's real modules. Smoke in node.
3. `engines/e1a.js`, `e1b.js`, `e1c.js`, `eqwen.js`, `eclaude.js` one at a time; each
   passes the L1 smoke (generate + evaluate + autoFit + solution, no throw).
4. `gui-chart.js`, `gui-grid.js`, `gui-toolbar.js`, `registry.js`, `main.js`,
   `index.html` — first visual with 1-e only. Manual pass (see below).
5. Subpoints toggle wired into registry + grid + badge; verify reproducible per seed.
6. Badge/diligence strings per engine; mark non-certified.
7. Worklog + findings entry; update root README run instructions.

## 12. manual pass list (verify by hand)

- Switch every engine in the `<select>`: chart, grid columns/rows, and badge update.
- New level per engine: target is reachable; "show solution" reproduces the target.
- Each auto button: `[all]` solves certified engines; subsets do not (for 1-e/1-b);
  non-certified engines improve but may not fully solve.
- `human-like` on 1-e plays through; on others it behaves like `[all]`.
- Subpoints on: 3rd row shows locked cells; badge flips for 1-e/1-b; same seed gives
  the same locked cells after "new level".
- Hover the chart: per-point readout (base/target/current/delta) appears.
- Toggle c1/c2/c3 influence lines: only the chosen curves draw.

## 13. validation

- **L0** `node --check` on every touched file, every edit batch.
- **L1** `node playground/test/smoke.js` — every engine generate/evaluate/autoFit(all)/
  showSolution/subpoints, no throw; solution reproduces target within `tol`.
- Shared/boot files touched (`index.html`, load order, composer) → full L1 + manual
  pass list (section 12).

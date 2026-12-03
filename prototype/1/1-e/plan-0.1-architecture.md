# plan 0.1 — core curve engine, debug view, skin architecture

Common base for every example (plans 1.1, 1.3, 1.4, 1.5). One hidden curve engine, one debug view, and a skin contract so that each example is a data table plus a renderer — never a new engine.

## 1. goal

- player matches a hidden **target curve** with a **current curve** over integer points `x = 0..N-1`.
- three adjustment types (1st, 2nd, 3rd), each one or more controls per point.
- every change acts only on the future: 1st from its own point, 2nd from the next point, 3rd from its own point.
- the game can be solved only with all three types; any single type or pair leaves clear loss (checked by experiment, section 11).
- if the current point is solved, the player never has to go back more than 1 point.
- examples differ only in fiction, controls, visual indicator and finale.

## 2. vocabulary

| term | meaning |
|---|---|
| point | integer x. one game step (day, month, generation, dish) |
| channel | one independent curve. a level has `C` channels (1..3). the engine runs channels in parallel with the same rules |
| canonical adj | engine inputs per point and channel: `a1`, `a2`, `a2r`, `a3f`, `a3t` |
| control | what the player touches in a skin: card, slider, dose, minigame |
| map | skin function: controls at a point -> canonical adj for all channels |
| run | preallocated output buffers of one simulation |
| loss | `err = y - target` per point and channel |

## 3. core model (sim.js)

The engine is a sequential state machine, not a sum of fitted functions. Only the points matter; the view connects them with straight lines.

State per channel: `A` (previous point's 1st, not landed yet), `P` (1st decaying pool), `T` (1st permanent tail), `V` (2nd slope), `L` (2nd level), `zr, zi` (2nd oscillator), `T3` (3rd trim sum), plus an undamped shadow `Ps, zrs, zis` used only for the debug decomposition.

Per point x, per channel:

```
P  = P*R1 + A*(1-TAIL)   T += A*TAIL   A = a1          // 1st of x-1 lands in full
P *= 1-a3f   z *= 1-a3f          T3 += a3t             // 3rd: absorbs past transients, then fine trim
y  = base + P + T + ONSET*a1 + L + zr + T3             // 1st of x shows only its onset now
V += G2*a2   L += V                                     // 2nd: slope, visible from x+1
z  = RHO * rotate(z, W)   zr += KICK * a2r * a2*|a2|    // 2nd: self-amplifying beat, quadratic in strength
```

Why each term:
- 1st kernel by distance d: `ONSET` at d=0, 1 at d=1, then `TAIL + (1-TAIL)·R1^(d-1)`. `R1 = 10^(-1/3)` gives exactly "falls 10x in 3 steps"; `TAIL = 0.1` gives the asymptotic 0.1*value. Integer and clamped to ±3, so it is rough (precision limit) and its tail ramps at most 0.3 per point (range limit).
- partial onset is the back-1 mechanic: with a full instant 1st, one opposite impulse cancels an earlier mistake at once (95% of mistakes fixed in 1 point). With `ONSET = 0.3` the next point can show only 30% of a counter-impulse, so a ±2 mistake takes 2 points (median), rarely 1, never more than 4.
- 2nd: slope `G2*a2` follows ramps the 1st cannot. The oscillator kick is `a2*|a2|`: small corrections are clean, strong ones create a beat that grows by `RHO > 1` per point. This is the "strong deviation levels the current optimum but diverges afterwards".
- 3rd: one-shot absorption of the 1st pool and the 2nd oscillator ("only the smoothed line goes to the future") plus a fine trim. Absorption does not touch the same point's fresh onset, so a 1st and a 3rd at one point do not cancel. `a3f ≤ 0.4`: a full absorption would erase any mistake in one point and break the back-1 mechanic. Fine trim is the only way to reach zero loss at late points.
- `a2r` (resonance scale, default 1) lets a skin make the 2nd cleaner or wilder without touching the engine (used by plan 1.3).

Decomposition for the debug view, exact by construction:
`c1 = Ps + T + ONSET·a1`, `c2 = L + zrs`, `c3 = (P + zr) - (Ps + zrs) + T3`, `y = base + c1 + c2 + c3`.

### default constants (level params, overridable per level)

| name | value | note |
|---|---|---|
| N | 24 | view shows a window, curves can be longer |
| R1 | 10^(-1/3) ≈ 0.464 | |
| TAIL | 0.1 | |
| ONSET | 0.3 | 0.5 still lets 43% of ±2 mistakes be fixed in 1 point |
| G2 | 0.5 | |
| W | 2π/6 | beat period 6 points |
| RHO | 1.2 | 1.12 lets 1st+2nd nearly solve late points; 1.2 makes the pair fail clearly |
| KICK | 1.2 | |
| a1 | int −3..3 | |
| a2 | −1..1 step 0.05 | |
| a2r | 0..2, default 1 | skins only |
| a3f | 0..0.4 step 0.2 | 0.6 and 1 allow 1-point repair (35%, 53%) |
| a3t | −0.3..0.3 step 0.02 | |
| tol | 0.05 | point solved when every channel `|err| < tol` |

### unlock windows

| type | default window | meaning |
|---|---|---|
| 1st | 0..N-1 | alone solves 0..3 (highlighted band 1) |
| 2nd | 4..N-1 | needed from 4, alone with 1st solves up to 8 (band 2) |
| 3rd | 9..N-1 | needed from 9 (band 3) |

Target generation uses the same windows, so a "band 1 only 1st" claim is true by construction.

### engine API

```
simCreate(N, C) -> run        // typed arrays: y, c1, c2, c3, err (C*N), state snapshot per point
simRun(run, level, adj, from) // re-simulates from point `from` using the saved snapshot at `from`
```

Because effects are future-only, every edit at x re-simulates only `x..N-1`, and a solver probe at x simulates only `x..x+1` from the snapshot. No allocation inside `simRun`.

`adj` is one object of typed arrays: `a1 Int8Array(C*N)`, `a2, a2r, a3f, a3t Float32Array(C*N)`, index `c*N + x`.

## 4. level and target (level.js)

```
level = { N, C, params, windows, tol, base Float32Array(C*N), target Float32Array(C*N), solution adj }
```

- **target = simulate(map(random controls))**. Random values are drawn at control level and pushed through the skin's `map`, never drawn as canonical values. This guarantees the target is reachable with the controls the skin actually offers (discrete cards, doses, simplex).
- default random policy (debug skin): 1st nonzero at 0..3 always, then with p=0.2; 2nd with p=0.4 inside its window; 3rd with p=0.6 inside its window.
- `base`: flat 0, or seeded random walk (toggle; the draft leaves it open, both are cheap).
- seeded by `rng.js` (mulberry32) so levels are reproducible by seed number shown in the toolbar.
- `solution` keeps the generating controls for the "show solution" button.

## 5. loss and colour code

- `err = y - target` per channel; point loss = max channel `|err| / tol`.
- colour table (flat data, lerp): `<1` green, `1..4` yellow, `>4` red. Used by the debug plot and by skins that want a raw bar.
- level summary: solved fraction, mean `|err|` per band, max `|err|`.

## 6. solver (solver.js)

One local optimizer, reused by four features:

```
solverBest(game, x, mask)       // best controls at x for types in mask
solverIdeal(game, x, mask, out) // same, copied out, game unchanged
solverAuto(game, mask)          // sequential greedy x = 0..N-1 with solverBest
```

- candidates are the skin's own control grids (`min, max, step`; choice controls = option index), so the solver searches the controls a player has, not idealized canonical values. `skin.candidates` is an optional override for controls whose grid is not a plain range.
- score = `|err x|` + rollout: the best `|err x+1|` reachable by the next point's 1st alone. Plain lookahead (`|err x| + |err x+1|` with the next point at rest) ignores the next 1st's onset and misplays band 1 (band1 mean 0.43 instead of 0); lookahead 0 never uses the 2nd (it acts only from x+1). Rollout costs ×7 probes (≈0.15 s per auto-solve in node).
- search is coarse-to-fine: a coarse pass with ~7 values per control over the whole product, then a fine pass at stride 1 around the coarse best. Full grid for the debug skin is 53k probes per point (≈3 s per auto-solve); coarse-to-fine is ≈2k (≈0.1 s node, ≈25 ms browser) with the same solved fraction.
- tiny bias toward control defaults so ties (damping with nothing to damp) stay at rest.
- probes simulate 1–2 points from the snapshot.

Uses:
- toolbar helpers: auto `[1st] [2nd] [3rd] [1st+2nd] [1st+3rd] [2nd+3rd] [all]` — visual proof that one type or a pair is not enough.
- hints (section 8).
- minigame "ideal" value (section 7).
- experiments (section 11).

## 7. minigame contract (minigame.js)

A minigame is any interaction that replaces direct setting of one control (an integer for 1st, a slider for 2nd, a dose for 3rd, or something unrelated like a game of go with a monk).

```
mg = { id, title, open(body, ctx), close() }
ctx = { x, type, difficulty, done(p) }                     // p = performance 0..1, difficulty = x / (N-1)
result = ideal + (current - ideal) * residual(p)          // residual(1)=0, residual(0)=1, curve per level
```

- `ideal` is `solverIdeal` (solverBest restricted to the played adj type, game left unchanged); the host keeps it, the minigame never sees the engine.
- a control picks its minigame with `ct.mg`; default is `stop` (mg-stop.js: stop a needle in a zone, faster and narrower with difficulty).
- `residual(p)` is a flat table per level, e.g. `p=1 -> 0`, `p=0.8 -> 0.12` ("12% from ideal"), `p=0.5 -> 0.5`, `p=0 -> 1`. Result snaps to the control's grid.
- story text for the result is produced from `residual` ("loss is 10x smaller than now").
- host shows one minigame at a time in the overlay (overlay.js, shared with the finale); minigames own their DOM inside it.
- per-frame minigame loops draw on a canvas: no style strings in the frame loop.

## 8. hints (hint.js)

Two modes, chosen per level (the draft keeps both as variants):
- `adj`: direction and rough size from current control to `solverBest` ("much warmer", "slightly less").
- `result`: sign and size of `err` at the current point per channel ("too dense", "colour too pale").
- records are `{ label, sign, size }` with size 0 = ok, 1..3 = small / medium / large (result: |err| in tol units, buckets 1/4/16; adj: |delta| as share of control range, buckets 0.1/0.3). Skins turn records into fiction text with `skin.hintText`; a skin that shows only the sign ignores size.
- adj mode lists only controls editable now (turn mode: phase and back-1 rule).

## 9. turn flow (turn.js)

Two modes, switch in the turn bar:
- **debug**: every point editable, curves visible, focus = last edited point (hints and minigame act on it). Default for prototype testing.
- **turn**: entering it resets the controls. Cursor at x; points > x are hidden (plot shaded, summary counts only seen points). Phase order at the cursor 1st -> 2nd -> 3rd, phases whose window is closed are skipped; at the cursor types ≤ phase are editable, the previous point x−1 is fully editable (redo), older points are frozen. At the last point "finish" opens the finale (`skin.finale(summary)`).

Back-1 goal: a mistake left at x−2 or earlier must be repairable in 2..3 points but not in 1, so the player is never forced to go back. Measured by `experiments/recovery.js` (section 11).

## 10. skin contract

Each example is one skin object in its own file. The debug skin is the canonical one (controls = canonical sliders).

```
skinX = {
	id, title, C, params, windows,            // level overrides
	controls: [ { id, type: 1|2|3, kind: 'int'|'slider'|'choice'|'simplex'|'toggle'|'minigame', ... } ],
	randomControls(rng, x, ctrl),             // used by target generation
	candidates(type, x),                      // optional: solver grid override
	map(ctrl, x, adj),                        // controls -> canonical adj for all channels at x
	render(view, game, x),                    // indicator for point x from y, err, shadow state
	reveal(game, x),                          // partial target information shown to the player
	hintText(hint),
	finale(summary) -> { tier, title, text }
}
```

Rules:
- skins read engine output only through `game.run` and `game.level`; they never touch sim state.
- `ctrl` storage per skin: typed arrays per control id, allocated once at level creation.
- control kinds are rendered by sliders.js (int, slider, simplex, toggle) and cards.js (choice). A skin adds no generic widget code.

## 11. validation

| level | what | when |
|---|---|---|
| L0 | `node --check` touched files | every edit batch |
| L1 | `node test/sim_smoke.js`: engine decomposition `|y - base - c1 - c2 - c3| < 1e-5`, future-only (edit at x leaves `y[<x]` unchanged), snapshot re-sim equals full re-sim | engine/solver touched |
| L1 | `node test/dom_smoke.js` with a minimal DOM stub: boot, new level, each toolbar button, no throw | UI touched |
| L2 | L1 + experiments + manual pass list | boot/index.html/composer touched, plan completion |

Experiments (machine logs, one line per metric, `experiments/load.js` reads script order from index.html and runs files in one vm context):

`experiments/solvability.js` — 20 seeds, `solverAuto` per mask, mean `|err|` per band:
```
mask=a1 band1=0.000 band2=0.197 band3=0.896 solved=0.33
```
acceptance (default constants):
- `all`: solved ≥ 0.9, band3 mean < tol.
- every single type: solved ≤ 0.5.
- every pair: band3 mean ≥ 2·tol or band1 mean ≥ 1 (2nd+3rd cannot make the early jump).
- reference with defaults (experiments/logs/solvability-0.1.log): all 0.93 solved, band3 0.060 (a few greedy outliers, max 0.66; the target itself is reachable by construction); 1st+2nd 0.64 (band3 1.01); 1st+3rd 0.61 (band3 0.63); 2nd+3rd 0.56 (band1 1.19); singles 0.08..0.39. `RHO = 1.15` brings band3 to 0.033 but raises 1-point repair to 0.24.

`experiments/recovery.js` — solve to point k, perturb `a1[k]` by ±2, count points until solved again with all types:
- acceptance: median `recover_steps` in 2..3; `recover_steps=1` in < 20% of cases; never > 4.
- reference (experiments/logs/recovery-0.1.log), mistake ±2: median 2, 1-step 0.18, 2-step 0.65, 3-step 0.10, max 4. Mistake ±3: 1-step 0.08. Mistake ±1: 1-step 0.55 — a small slip is a small repair, by design.
- mechanic: partial 1st onset + capped absorption (section 3). Narrower 3rd ranges alone do not work (1-step ≥ 0.76 while solvability drops); a fully delayed 1st works for recovery but gives the solver no same-point lever and worse late points.

## 12. debug view

- `<canvas id="canv">`: window of 16 points with scroll; lines: target (white), current (colour coded per segment by loss), c1/c2/c3 (thin, toggle each), band backgrounds 0..3 / 4..8 / 9+.
- sliders grid under the points, aligned to x, one column per point, rows per control; locked cells (outside windows) greyed.
- toolbar: seed field, new random, show solution, reset, base flat/walk, auto-solve buttons (section 6), curves on/off; skin select arrives with the second skin.
- turn bar: mode debug/turn, cursor and phase, next/finish, minigame for the current type, hint mode and hint line.
- focus column outlined in plot and header; hidden future shaded.
- shadow oscillator is drawn clamped to the view so runaway beats stay readable.

## 13. file map and load order

| file | owns | edit for |
|---|---|---|
| index.html | load order, static DOM | new files, layout containers |
| rng.js | seeded PRNG | seeding |
| sim.js | engine state machine, run buffers | formulas, constants |
| level.js | level creation, base, target from random controls | random policy, windows |
| solver.js | local optimizer, auto-solve | search, scoring |
| hint.js | hint records, hint mode select, hint line | hint modes |
| plot.js | debug canvas | curve drawing |
| sliders.js | slider/int/simplex/toggle widgets in point grid | widget behaviour |
| toolbar.js | buttons and toggles | debug helpers |
| turn.js | mode, cursor, back-1 rule, phase order, finale, turn bar | progression |
| overlay.js | modal panel for finale and minigames | overlay layout |
| minigame.js | minigame host, residual table, applying the result | contract |
| mg-stop.js | default timing minigame | needle speed, scoring |
| skin-debug.js | canonical sliders skin | debug controls |
| skin-*.js / mg-*.js | one example / one minigame each | per plan 1.x |
| main.js | composer: `$`, `game` shared object, skin list, boot tail. implements nothing | wiring |

Rules carried from AGENTS.md: classic scripts, top-level globals, no IIFE, `module.exports` guard, no definition-time cross-file reads (skin list built inside boot), no global named like an element id (`canv` is taken: plot.js uses `plotCanvas`).

`game` (owned by main.js): `{ skin, level, ctrl, adj, run, mode, cursor, phase }`.

cards.js (choice cards, shuffled within sign groups) is built with its first consumer in plan 1.1.

## 14. implementation steps (one file per commit)

1. index.html: fix `<title>`, containers (`toolbar`, `turnbar`, `status`, `canv`, `grid`, `overlay`), script tags.
2. rng.js, sim.js + test/sim_smoke.js (L0, L1).
3. level.js, skin-debug.js.
4. solver.js + experiments/load.js, experiments/solvability.js; tune constants until acceptance holds; log -> findings.
5. plot.js, sliders.js, toolbar.js, main.js -> first visual check (debug mode).
6. hint.js, turn.js, overlay.js, minigame.js, mg-stop.js -> turn mode visual check.
7. experiments/recovery.js; partial 1st onset, a3f cap, rollout solver; rerun solvability.
8. L2, worklog, AGENTS.md file map.

## 15. manual pass list

- moving a 1st slider at x changes the curve from x, a 2nd slider from x+1, nothing before x.
- auto `[1st]` matches band 1 and drifts away later; auto `[all]` stays green almost everywhere.
- big 2nd values visibly start a growing beat; a 3rd damping at a later point flattens it.
- show solution makes the current curve equal the target.
- new random gives visibly different targets; same seed gives the same level.
- turn mode: points after the cursor hidden, only x and x−1 editable; phase button walks 1st -> 2nd -> 3rd where open; finish shows the finale tier.
- hint result shows ▲/▼ per channel matching the gap to the target; hint adj arrows point toward what auto would choose.
- minigame: a stop in the green zone moves the controls of that type almost to the solver's choice; a stop at the bar end leaves them unchanged.

## 16. open questions

- 1st available at all points (current choice) or only 0..3 plus rare "events"?
- base: flat or random walk as default?
- window width and N per example (long curves: 24 / 40 / 60).

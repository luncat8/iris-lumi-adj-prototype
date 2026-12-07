# Playground engine contract

Classic scripts in `index.html` load native math, adapters, registry, GUI, session and
composer, in that order. No dynamic loading, DOM dependency in engines, or copied native
simulation. Node tests evaluate the HTML-declared scripts in one VM lexical context;
`module.exports` guards support tooling but do not resolve classic-script dependencies.

## Engine descriptor

```js
{
	id: '1-b',
	title: '1-b · Growing wave + filter',
	description: 'Short explanation of the three controls',
	influenceLabels: ['1st impulse', '2nd unfiltered wave + trend', '3rd correction'],
	capabilities: {
		stages: true,
		tasks: ['curve', 'line'],
		pointCounts: [8, 12, 16, 24],
		subpoints: true,
		human: true,
	},
	create(seed, options) {},
	evaluate(session) {},
	fit(session, mask, strategy, yieldControl) {},
}
```

`options = {points, stage, task, subpoints}`; seed is an unsigned 32-bit integer.
`create` is deterministic, returns an independent zero-control session, and records
only evidence for its own target. Native options need not be shared between engines.
Capabilities describe what the UI may offer; adapters must not pretend to support a
native algorithm they lack. Register only runnable engines. Switching rebuilds session,
controls and scales; it does not transfer values between incompatible control spaces.

## Session data

| Field | Meaning |
|---|---|
| N | Number of curve samples, x = 0…N−1 |
| base, target | N-element immutable numeric buffers |
| result | N-element reusable output buffer, including base |
| influence | Three N-element reusable buffers; sum equals result − base |
| points | Ordered unique sample indices with adjustment controls |
| tolerance | Strict max absolute error threshold; equality does not win |
| controls | Flat descriptor array; multiple controls per type/x are allowed |
| evidence | `{kind, title, detail}`, scoped to this level/configuration |

Each control is `{id, type, name, x, min, max, step, enabled, value, solution}`.
`type` is 0, 1 or 2; zero must be representable. Values are stepped and clamped to the
inclusive range. `solution` is a reachable witness, not necessarily unique or optimal.
Disabled controls and their witness values are zero. Adapter-private state may be
stored on the session; no GUI or other adapter reaches into it.

`evaluate` writes result/influence buffers in place and forces disabled controls to zero.
It does not mutate base or target. It is called on input, not in an animation loop.
Each engine defines a meaningful influence decomposition; filtering is an interaction
correction, not necessarily an independent additive control effect.

## Fitting

`fit` returns a Promise. The optional `yieldControl` callback returns a Promise that
lets a UI task run; 1-b awaits it after each segment and each refinement sweep. Search
results are identical with or without yielding. The caller awaits completion before
evaluating the new controls.

`mask` is a bitset: 1 = 1st, 2 = 2nd, 4 = 3rd; 3/5/6 are pairs and 7 is all.
`strategy` is `auto` or `human`. Fit starts from zero, changes only control values,
forces excluded/disabled controls to zero and does **not read `solution`**. The caller
then evaluates and reports actual error. A failed fit never certifies impossibility.

Across all engines, `human` emulates a typical player rather than solving at any cost:
left to right one point at a time, phase order 1st -> 2nd -> 3rd, dragging one control
at a time outward from its current value, stopping as soon as the watched local window
is within tolerance (never grinding solved points toward zero), retrying the point once
if unsolved, and stepping back at most 1 point (`back-1`, scoring `[x-1, x]` then
re-settling `x`) on large errors (`>= 2..3 * tolerance`). Consistently perfect
per-point `human` solves (`win = 1.00` or `exact0` near `1.0`) indicate either an
over-strong solver or an under-tuned level generator. `auto` is the best-effort
whole-curve optimizer (seeded construction plus global refinement sweeps).

For 1-b, `human` runs an adapter-owned six-sample segment pass (1st at own sample, 2nd and
3rd on the segment tail, re-pinning 1st when 3rd shifts own sample); the 3rd control emulates
a minigame and is not guaranteed to resolve exactly — a seeded share of 3rd controls settle
just above tolerance, leaving a bounded residual, so the 3rd is not solved to 100% across
seeds. `auto` seeds with segment-wise exhaustive integer combinations followed by up to 16
coordinate sweeps.
For 1-a, `human` runs outward satisficing over `v1` (-4..4 step 0.5), `v2` (-3..3 step
0.1) and `s` (0..0.6 step 0.1); `auto` constructs left to right and runs up to 16
coordinate sweeps that re-derive the downstream `v1` suffix when testing `v2` or `s`.
For 1-e, the adapter loads the real rng/sim/level/solver/skin-debug sources. Flat
controls map the debug skin's four per-point controls (a1, a2, a3f, a3t); the skin's
1-based types map to 0-based contract types, and availability is the level's unlock
windows (2nd from x>=4, 3rd from x>=9). Fit drives the native solver one point at a
time — `solverBest` per point for `auto`, `solverHumanPoint` for `human` — yielding
between points; the search is the prototype's, never a copy. The 3rd type is a damp+trim
pair, so the 30% subpoints mask (one 3rd control per point) is not offered for 1-e.
Availability is enforced during candidate enumeration, not projected after search.

For 1-c A/B/C, the adapter loads the real rng/models/model-a/model-b/model-c sources
and shares their config: N=16, flat baseline, tolerance 0.05, 1st integer −3…3
everywhere, 2nd −3…3 step 0.25 from x>=5, 3rd −3…3 step 0.05 from x>=9. The target is
generated by simulating the prototype's seeded random controls, so the stored witness
replays exactly. Model B is nonlinear: its influence channels are the counterfactual
single-type responses plus an interaction remainder folded into the 3rd channel, and
the influence label says so. `human` runs causal outward satisficing per point with 1
retry and `back-1`. `auto` seeds causally without early-exit and runs coordinate sweeps
over 2nd and 3rd in which every candidate re-derives the 1st suffix (invalidating the
1st gain cache from `x` onward whenever 3rd changes). Every candidate score is a native
compute; the adapter never rebuilds the engine's response matrices.

For qwen, the adapter loads the `Q3_`-prefixed `prototype/1/2-qwen-3.8-max/src/game/game.js`
source: N=40, constant baseline, tolerance 0.25, 1st integer −3…3 everywhere, 2nd −3…3
step 0.1 from x>=5, 3rd 0…0.8 step 0.05 from x>=9. Because qwen's 3rd damps earlier 2nd
waves and applies an IIR filter, the 3rd influence channel stores the additive residual
`result - base - inf1 - inf2` so the three influence buffers sum to `result - base`.
`human` runs causal outward satisficing per point; `auto` adds coarse-to-fine whole-curve
coordinate sweeps that re-pin downstream 1st impulses.

Bounded chunks keep direct `file://` play responsive without requiring a worker load.
Engines whose individual chunks remain expensive need a cancellable worker boundary
before enabling those actions in the shared GUI.

## Evidence and sparsity

Kinds currently displayed: `exhaustive` (the named subsets were completely rejected),
`witness` (reachable target, no blanket subset rejection claim). Future `experimental`
evidence must name its scope rather than imply certification.

1-b's named searches cover 1st alone and 1st+2nd, at max |Δ| < 0.25, integer ranges
−9…9 / −9…9 / 0…9. A complete rejection implies rejection at the stricter 0.05 win
tolerance. A cap yields unknown; a found setting disproves rejection. Neither these
searches nor a generated witness establish uniqueness or rejection of other pairs.

1-e records `witness` evidence scoped to its method: the target is generated by
simulating the skin's random controls (a stored witness reaches it exactly), and the
greedy solver's solve rates are experimental measurements, not certification. No
exhaustive search runs for 1-e.

1-c A/B/C record `witness` evidence scoped to their method: the target is generated by
simulating the prototype's seeded random controls on the flat baseline, and the
auto-fit is a deterministic approximate search of the same class as the prototype's
difficulty check, which itself claims no proof. No exhaustive search runs for 1-c;
uniqueness and impossibility are not proved.

qwen records `witness` evidence scoped to its generator's six greedy subset checks
(masks 1, 2, 4, 3, 5, 6 required to exceed tolerance multiples under `Q3_autoFit`),
stating each subset's greedy `maxErr` as a heuristic rejection rather than a proof.

The independently seeded 30% mask intersects natural 3rd availability. Retain the
nearest integer count, minimum one when nonempty. Apply it to the generated witness
before simulating the task, and recompute proof results for any changed target. The
mask, witness, target and automatic searches must describe the same control space.

Engines whose native generator rounds targets onto a fixed decimal grid (1-a rounds to
0.001) keep that grid: dense levels reuse the generator's own rounded target so its
checks describe exactly that target, and a stored witness replays within the rounding
bound instead of exactly.

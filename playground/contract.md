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

For 1-b, human = exhaustive integer combinations within each six-sample segment,
left to right; auto = the same seed followed by up to 16 coordinate-refinement sweeps.
For 1-a, human = left-to-right greedy construction on stepped candidate grids, with the
1st control derived from the prefix residual (the engine's 1:1 impulse kernel at its own
point); auto adds whole-curve coordinate sweeps until no stepped move improves the error
meaningfully, capped at 16.
For 1-e, the adapter loads the real rng/sim/level/solver/skin-debug sources. Flat
controls map the debug skin's four per-point controls (a1, a2, a3f, a3t); the skin's
1-based types map to 0-based contract types, and availability is the level's unlock
windows (2nd from x>=4, 3rd from x>=9). Fit drives the native solver one point at a
time — solverBest per point for auto, solverHumanPoint for human — yielding between
points; the search is the prototype's, never a copy. The 3rd type is a damp+trim pair,
so the 30% subpoints mask (one 3rd control per point) is not offered for 1-e. Human
drives the native playthrough over all open types; the UI offers it with the full mask.
Availability is enforced during candidate enumeration, not projected after search.
The stored witness is used only for reveal/apply, never as an optimizer start.
Bounded chunks keep direct `file://` play responsive without requiring a worker load.
Engines whose individual chunks remain expensive need a cancellable worker boundary
before enabling those actions in the shared GUI.

For 1-c A/B/C, the adapter loads the real rng/models/model-a/model-b/model-c sources
and shares their config: N=16, flat baseline, tolerance 0.05, 1st integer −3…3
everywhere, 2nd −3…3 step 0.25 from x>=5, 3rd −3…3 step 0.05 from x>=9. The target is
generated by simulating the prototype's seeded random controls, so the stored witness
replays exactly. Model B is nonlinear: its influence channels are the counterfactual
single-type responses plus an interaction remainder folded into the 3rd channel, and
the influence label says so. Fit is a deterministic stepped-grid search. A
left-to-right construction pass probes the engine once per point (a local response
surface of out[x] to its own three controls, measured, not assumed), derives the 1st
at its own sample from the measured unit response, and chooses (2nd, 3rd) among the
stepped candidates whose derived 1st lands on its grid — without the 1st in the mask,
the candidates closest to a zero own-sample residual — scored by windowed SSE plus a
grid-miss penalty. Auto adds at most 4 coordinate-refinement sweeps in which every
candidate re-derives the whole 1st suffix; human is the construction pass only.
Availability (unlock windows intersected with the 30% mask) is enforced during
candidate enumeration, so the subpoints option is offered. The 1st-unit-response gain
cache is invalidated where the 3rd changes. Searches are best-effort heuristics of the
same class as the prototype's approximate difficulty check; they never read the stored
witness, and a missed fit reports actual error instead of implying impossibility.
Every candidate score is a native compute; the adapter never rebuilds the engine's
response matrices.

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

The independently seeded 30% mask intersects natural 3rd availability. Retain the
nearest integer count, minimum one when nonempty. Apply it to the generated witness
before simulating the task, and recompute proof results for any changed target. The
mask, witness, target and automatic searches must describe the same control space.

Engines whose native generator rounds targets onto a fixed decimal grid (1-a rounds to
0.001) keep that grid: dense levels reuse the generator's own rounded target so its
checks describe exactly that target, and a stored witness replays within the rounding
bound instead of exactly.

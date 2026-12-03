# Curve-matching prototype: implementation options

## Goal and shared scope

Build a minimal, locally runnable HTML/JavaScript prototype for comparing three adjustment mechanisms. The player matches a current curve to a reachable target by setting controls at points along x. Only values at the points matter; connect them with straight segments. This is not a sine-wave fitting exercise.

The prototype is a test instrument, not yet a sequential game. All unlocked controls remain editable. Later gameplay may discourage revisiting earlier points, so measure how often a solution requires it rather than assuming it never does.

### Common rules

- Use 16 points, numbered 0–15, as an initial test size. Show all of them; the model can later be extended without changing the point-based rules.
- Each control at point i affects point i or later, never an earlier point. A control may deliberately have zero immediate effect.
- Unlock type 1 at every point, type 2 from point 5, and type 3 from point 9. Points 0–3 are the introductory region; point 4 is a transition. These are tuning assumptions, not established difficulty guarantees.
- Type 1 uses integers from −3 to +3. Start type 2 and 3 at −3 to +3 with steps of 0.25 and 0.05 respectively. The steps and bounds are prototype parameters, not claims about the final game.
- Generate a target by applying randomly selected valid controls to the same initial curve and model. Retain those controls for **Show solution**. Use a seeded random generator so interesting cases can be repeated. Start with a flat baseline; also offer a random point-based baseline.
- Show initial, target and current curves, plus each adjustment's contribution. Mark the target/current difference per point with color and a numerical error. Use a shared, labeled y-axis and make lines individually toggleable.
- Put controls under their point in a horizontally scrollable panel. Label locked controls and show their ranges and steps. Provide reset, new target, show solution, and automatic adjust buttons for each type. Helpers start from the displayed state, modify only the selected type, and report before/after error; they must not be presented as proofs of impossibility.
- Report maximum absolute point error and root-mean-square error (RMSE). Show a match against a visible tolerance; begin experiments at 0.05 y units, then tune it. A generated solution should reproduce the target within floating-point tolerance regardless of the gameplay tolerance.

For all options, choose and document actual coefficients and random-control distributions by experiment. Random generation alone does not guarantee that every target requires all three types. Retain a fixed set of seeds including targets with nonzero controls of each type, and reject or label targets that fail the selected difficulty criteria.

## Option A: additive causal kernels

**Best for:** the simplest visual/debugging prototype and direct comparison of independent effects.

For point j, define distance d = j − i from control point i. Each control contributes zero for d < 0. Current y is the initial y plus the sum of all control contributions.

Starting candidate kernels, with tunable coefficients:

- Type 1: `K1(d) = 0.1 + 0.9 * exp(-ln(10) * d / 3)`. It starts strong, approaches a persistent 0.1 contribution, and its decaying portion falls tenfold in three steps. A negative control reverses its sign.
- Type 2: `K2(d) = 0.5 * d`. Its effect is zero at its own point and grows later, like a slope. This can be viewed as beginning one point earlier at zero; its first nonzero effect is at i + 1.
- Type 3: `K3(d) = exp(-d / 4)` as a local corrective input. This is a decaying correction, **not** a true smoothing filter; test alternatives if actual damping is important. Its fine step permits finer immediate corrections, subject to range and prior accumulated error.

Display each contribution as the sum of its own controls, so the three effect lines plus baseline exactly reconstruct the current curve. Tune the slope growth and local correction range so all types have a useful role; the formulas themselves do not ensure any type is indispensable.

**Trade-offs:** easy to explain and attribute, fast to calculate and deterministic. Long-range type 2 errors may be hard to undo locally, and additive type 3 does not literally filter earlier effects.

## Option B: causal state and damping

**Best for:** testing the proposed unstable drift and a meaningful smoothing/damping control.

Simulate left to right with a deviation `p` and velocity `v`, both initially zero. Let `a[j]`, `b[j]`, and `c[j]` be the controls at j, or zero if locked. One candidate recurrence is:

1. `v = 1.08 * v + 0.5 * b[j]`
2. `p = p + v + a[j]`
3. `p = p * (1 - 0.08 * c[j])`
4. `current[j] = initial[j] + p`

The first type gives a strong immediate change; the second changes future velocity, which can amplify; the third changes the amount of deviation carried forward. Negative type 3 values increase rather than damp the deviation, so either expose that intentionally or restrict its range after a usability decision. Clamp neither state nor output silently; surface excessive values and tune parameters instead.

This candidate does **not** reproduce the specific type 1 decay-and-tail formula from the draft. If that behavior is essential, replace the immediate impulse with a separate decaying state and test again. Also, type 3 cannot correct a zero deviation by itself and cannot guarantee zero error at each point. Its multiplication makes the model nonlinear.

For debugging, display separate baseline, a-only, b-only and c-only runs as counterfactual curves, plus an interaction remainder so their contributions reconstruct the full result. Label them as counterfactuals, not independent additive physical effects. A c-only run may be flat because damping needs an existing deviation.

**Trade-offs:** closer to the draft's self-amplification and smoothing concept, and naturally causal. Harder to attribute, optimize, and keep stable; a late correction can depend strongly on earlier states.

## Option C: coarse-to-fine range and precision

**Best for:** testing an understandable progression where later controls expand range and precision rather than simulating a physical process.

For each control at i and output point j, with d = j − i >= 0, start with:

- Type 1: `a[i] * (0.1 + 0.9 * exp(-ln(10) * d / 3))`.
- Type 2: `b[i] * 0.5 * d`, adding long-range reach.
- Type 3: `c[i] * 0.2` only at d = 0, providing a bounded, fine local trim.

Sum these contributions with the baseline. The local trim gives an immediate, easily understood adjustment, but its finite range means it cannot repair every possible previous mistake. The selected step sizes yield 1.0-unit type 1, 0.125-unit type 2 slope increments at d = 1, and 0.01-unit type 3 local increments. Because earlier controls combine, these numbers alone do not prove that a target is unreachable without a type.

Design target cohorts explicitly: early coarse adjustments; late targets whose drift stresses type 2; and late residuals intended to stress type 3 precision. Confirm each cohort experimentally. In the UI, emphasize reachable ranges and precision, not physical damping.

**Trade-offs:** easiest to map to equipment, journey choices and tools; its point-local trim can make local correction easier. It is less like the draft's waves and smoothing and risks becoming a numeric puzzle without a compelling theme.

## Gameplay interpretations to test later

Keep the curve model abstract in the first prototype. After mechanics are measurable, try either:

1. **Gold investigation:** outfit or companions set initial capabilities; journey/training changes long-range access; local tools refine observations. Matching represents gathering a useful pattern of evidence, leading to a mineralogy hypothesis rather than a claim that the math simulates geology.
2. **Photography expedition:** character/equipment sets baseline capability; route changes future opportunities; camera settings adjust each scene. Matching represents a desired visual profile, with the album as a result.

These are framing hypotheses, not specified mechanics. Test whether individual curve points represent locations, time, evidence or image properties before binding the adjustment types to narrative decisions.

## Shared implementation and evaluation plan

1. **Agree on the first option and open decisions below.** Implement one model first; retain the other options as comparison designs rather than building three polished games.
2. **Model:** implement pure, deterministic curve calculation and seeded target generation, with causal indexing and preserved solution values. Use a model interface that allows a later alternative without forcing shared internals. Follow the repository's classic scripts, `file://` operation, local assets and no-build conventions.
3. **Interface:** add a canvas plot, point controls and buttons. Recompute on input rather than using an animation loop. Separate ownership of simulation, drawing, controls and boot wiring as described in `AGENTS.md`; give each source file its ownership header and update the file map.
4. **Helpers:** implement bounded, step-aware optimization of the selected control family against the whole curve, leaving other controls unchanged. A simple multi-start coordinate search is acceptable for the prototype, but label its result approximate and show its error. A button sequence is not equivalent to a simultaneous two-family optimum.
5. **Deterministic checks:** verify no control changes earlier points; reset and solution restore expected values; target reproduction works for flat and random baselines; locked controls are absent from generation and helpers; helper search respects bounds, steps and fixed families. Test line attribution, especially the interaction remainder in Option B.
6. **Difficulty experiments:** for a fixed seed set, measure full-solution error and best found errors for each single family and each pair, plus all three. Run the same seeds, error metric and effort budget across options. Record runtime, max error, RMSE and how often the tolerance is met. Use multi-start search for exploration; it provides candidate solutions, **not** proof that omitted types cannot solve a target. For small discretized fixtures, exhaustive search can certify impossibility; for additive models, an independently validated optimization bound or exact solver can certify larger cases. Do not claim unsolvability without a certificate.
7. **Sequential-play experiment:** separately try a left-to-right strategy that freezes points older than one step; record completion rate, residual error, and number and distance of revisits compared with unrestricted search. Classify failures as solver limitations unless independently verified. Tune coefficients or introduce gradual recovery if backtracking is too costly.
8. **Manual pass:** open `index.html` directly, try both baselines, inspect the three curves/effects and error colors, move early and late sliders, run each helper, show and restore a solution, and check usability on a narrow screen. Evaluate whether the controls make their future effects understandable and whether each type feels useful.

## Recommendation and decisions

Start with **Option A** to validate causal effects, reachable targets, helper behavior and difficulty with the least complexity. Compare Option B if genuine damping is more important than transparent attribution, or Option C if range/precision progression and the eventual theme matter most. Do not assert that any option meets the one-type or two-type difficulty requirements until measurements support it.

Decisions for the next implementation:

- Which option should be built first, or should two share one comparison interface?
- Is type 3 required to be an actual filter, or is a local corrective effect acceptable for the first test?
- Should the win criterion require every point within tolerance, or can an aggregate error qualify? The initial plan displays both and proposes maximum error for a win.
- Should the first prototype remain abstract, or should one gameplay framing be visible immediately?
